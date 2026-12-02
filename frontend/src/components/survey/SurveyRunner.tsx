import React, { useState, useRef } from 'react';
import api from '../../lib/api';
import {
  SurveyVersion,
  Question,
} from '../../types/survey';
import {
  Star,
  MapPin,
  Upload,
  Image,
  Calendar,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Send,
} from 'lucide-react';

interface SurveyRunnerProps {
  version: SurveyVersion;
  previewMode?: boolean;
  publicSlug?: string;
  initialAnswers?: Record<string, any>;
  onDraftChange?: (answers: Record<string, any>) => void;
  onSubmitSuccess?: (answers: Record<string, any>) => void;
}

export const SurveyRunner: React.FC<SurveyRunnerProps> = ({
  version,
  previewMode = false,
  publicSlug,
  initialAnswers,
  onDraftChange,
  onSubmitSuccess,
}) => {
  const [answers, setAnswers] = useState<Record<string, any>>(initialAnswers || {});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [gpsLoading, setGpsLoading] = useState<Record<string, boolean>>({});
  const [gpsErrors, setGpsErrors] = useState<Record<string, string>>({});
  const [uploadLoading, setUploadLoading] = useState<Record<string, boolean>>({});
  const [uploadErrors, setUploadErrors] = useState<Record<string, string>>({});
  const startedAtRef = useRef<string>(new Date().toISOString());

  const handleAnswerChange = (questionKey: string, value: any) => {
    setAnswers((prev) => {
      const next = { ...prev, [questionKey]: value };
      if (onDraftChange) onDraftChange(next);
      return next;
    });
    // Clear error on change
    if (errors[questionKey]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[questionKey];
        return next;
      });
    }
  };

  // Helper to evaluate a single condition
  const evalRule = (field: string, operator: string, value: any): boolean => {
    const controllingValue = answers[field];
    switch (operator) {
      case 'equals':
        return String(controllingValue ?? '').toLowerCase() === String(value ?? '').toLowerCase();
      case 'not_equals':
        return String(controllingValue ?? '').toLowerCase() !== String(value ?? '').toLowerCase();
      case 'contains':
        if (Array.isArray(controllingValue)) return controllingValue.includes(value);
        return String(controllingValue || '').toLowerCase().includes(String(value || '').toLowerCase());
      case 'greater_than':
        return Number(controllingValue) > Number(value);
      case 'less_than':
        return Number(controllingValue) < Number(value);
      default:
        return true;
    }
  };

  // Helper to determine if a question should be shown based on conditional logic (supports single or AND/OR)
  const isQuestionVisible = (question: Question): boolean => {
    if (!question.conditional_logic) return true;
    const logic = question.conditional_logic;

    let conditionMet = true;
    if (Array.isArray(logic.conditions) && logic.conditions.length > 0) {
      const results = logic.conditions.map((c) => evalRule(c.field, c.operator, c.value));
      conditionMet = logic.logic === 'OR' ? results.some(Boolean) : results.every(Boolean);
    } else if (logic.field && logic.operator) {
      conditionMet = evalRule(logic.field, logic.operator, logic.value);
    }

    return logic.action === 'show' ? conditionMet : !conditionMet;
  };

  const handleCaptureGps = (questionKey: string) => {
    setGpsErrors((prev) => {
      const next = { ...prev };
      delete next[questionKey];
      return next;
    });

    if (!navigator.geolocation) {
      setGpsErrors((prev) => ({
        ...prev,
        [questionKey]: 'Geolocation is not supported by this browser. Enter coordinates manually below.',
      }));
      return;
    }

    setGpsLoading((prev) => ({ ...prev, [questionKey]: true }));

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)} (Acc: ${Math.round(pos.coords.accuracy)}m)`;
        handleAnswerChange(questionKey, coords);
        setGpsLoading((prev) => ({ ...prev, [questionKey]: false }));
      },
      (err) => {
        const reason =
          err.code === 1
            ? 'Location permission was denied. Enable browser location or enter coordinates manually.'
            : err.code === 3
            ? 'GPS acquisition timed out. Retry outdoors or enter coordinates manually.'
            : 'Unable to determine GPS position. Enter coordinates manually.';
        setGpsErrors((prev) => ({ ...prev, [questionKey]: reason }));
        setGpsLoading((prev) => ({ ...prev, [questionKey]: false }));
      },
      { timeout: 8000, maximumAge: 30000, enableHighAccuracy: true }
    );
  };

  const handleFileUpload = async (questionKey: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadErrors((prev) => {
      const next = { ...prev };
      delete next[questionKey];
      return next;
    });

    if (previewMode) {
      handleAnswerChange(questionKey, `${file.name} (${Math.round(file.size / 1024)} KB) [Preview]`);
      return;
    }

    setUploadLoading((prev) => ({ ...prev, [questionKey]: true }));
    try {
      const formData = new FormData();
      formData.append('file', file);
      const endpoint = publicSlug ? `/uploads/public/${publicSlug}` : '/uploads';
      const res = await api.post<{
        attachment_id: string;
        original_filename: string;
        file_size: number;
        download_url: string;
      }>(endpoint, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      handleAnswerChange(
        questionKey,
        `${res.data.original_filename} (${Math.max(1, Math.round(res.data.file_size / 1024))} KB) [attachment:${res.data.attachment_id}]`
      );
    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        'File upload failed. Check file type and 10 MB limit.';
      setUploadErrors((prev) => ({ ...prev, [questionKey]: detail }));
    } finally {
      setUploadLoading((prev) => ({ ...prev, [questionKey]: false }));
    }
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    version.sections.forEach((section) => {
      section.questions.forEach((q, qIdx) => {
        const qKey = q.id || `q_${section.display_order}_${qIdx}`;

        // Skip validation if question is conditionally hidden
        if (!isQuestionVisible(q)) return;

        const val = answers[qKey];

        // Required check
        if (q.is_required && (val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0))) {
          newErrors[qKey] = 'This field is required';
          return;
        }

        // Specific type validations
        if (val !== undefined && val !== null && val !== '') {
          if (q.question_type === 'NUMBER') {
            const num = Number(val);
            if (isNaN(num)) {
              newErrors[qKey] = 'Must be a valid number';
            } else {
              if (q.validation_rules?.min !== undefined && num < q.validation_rules.min) {
                newErrors[qKey] = `Minimum value is ${q.validation_rules.min}`;
              }
              if (q.validation_rules?.max !== undefined && num > q.validation_rules.max) {
                newErrors[qKey] = `Maximum value is ${q.validation_rules.max}`;
              }
            }
          }

          if (q.question_type === 'SHORT_TEXT' || q.question_type === 'LONG_TEXT') {
            const strVal = String(val);
            if (q.validation_rules?.min_length && strVal.length < q.validation_rules.min_length) {
              newErrors[qKey] = `Minimum ${q.validation_rules.min_length} characters required`;
            }
            if (q.validation_rules?.max_length && strVal.length > q.validation_rules.max_length) {
              newErrors[qKey] = `Maximum ${q.validation_rules.max_length} characters allowed`;
            }
          }
        }
      });
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!validate()) {
      return;
    }

    setIsSubmitting(true);
    try {
      if (!previewMode && publicSlug && !onSubmitSuccess) {
        await api.post(`/surveys/public/${publicSlug}/submit`, {
          answers,
          started_at: startedAtRef.current,
          client_submission_id: `pub-${publicSlug}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        });
      }
      setIsSubmitted(true);
      if (onSubmitSuccess) {
        onSubmitSuccess(answers);
      }
    } catch (err: any) {
      setSubmitError(err.response?.data?.detail || 'Failed to submit survey response');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSubmitted) {
    return (
      <div className="bg-[var(--color-bg-surface)] rounded-xl shadow-sm border border-[var(--color-border-subtle)] p-8 text-center max-w-xl mx-auto my-8">
        <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-[var(--color-text-primary)] mb-2">Survey Submitted Successfully!</h2>
        <p className="text-[var(--color-text-secondary)] mb-6">
          Thank you for taking the time to complete this survey. Your responses have been safely recorded.
        </p>
        {previewMode && (
          <button
            type="button"
            onClick={() => {
              setIsSubmitted(false);
              setAnswers({});
            }}
            className="px-4 py-2 bg-[var(--color-bg-subtle)] hover:bg-slate-200 text-[var(--color-text-primary)] text-sm font-medium rounded-lg transition-colors"
          >
            Reset Preview
          </button>
        )}
      </div>
    );
  }

  const renderQuestionInput = (q: Question, qKey: string) => {
    const val = answers[qKey];

    switch (q.question_type) {
      case 'SHORT_TEXT':
        return (
          <input
            type="text"
            value={val || ''}
            onChange={(e) => handleAnswerChange(qKey, e.target.value)}
            placeholder="Type your answer here..."
            className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border-default)] focus:ring-2 focus:ring-sky-500 focus:border-sky-500 text-sm text-[var(--color-text-primary)] placeholder-slate-400"
          />
        );

      case 'LONG_TEXT':
        return (
          <textarea
            rows={4}
            value={val || ''}
            onChange={(e) => handleAnswerChange(qKey, e.target.value)}
            placeholder="Write your detailed response here..."
            className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border-default)] focus:ring-2 focus:ring-sky-500 focus:border-sky-500 text-sm text-[var(--color-text-primary)] placeholder-slate-400"
          />
        );

      case 'NUMBER':
        return (
          <input
            type="number"
            value={val !== undefined ? val : ''}
            onChange={(e) => handleAnswerChange(qKey, e.target.value)}
            placeholder="Enter a number..."
            className="w-full sm:w-64 px-3.5 py-2.5 rounded-lg border border-[var(--color-border-default)] focus:ring-2 focus:ring-sky-500 focus:border-sky-500 text-sm text-[var(--color-text-primary)]"
          />
        );

      case 'SINGLE_CHOICE':
        return (
          <div className="space-y-2">
            {q.options?.map((opt, idx) => {
              const isChecked = val === opt.option_value;
              return (
                <label
                  key={idx}
                  className={`flex items-center p-3 rounded-lg border transition-all cursor-pointer ${
                    isChecked
                      ? 'border-sky-500 bg-sky-50 text-sky-900 font-medium'
                      : 'border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-subtle)] text-[var(--color-text-primary)]'
                  }`}
                >
                  <input
                    type="radio"
                    name={qKey}
                    value={opt.option_value}
                    checked={isChecked}
                    onChange={() => handleAnswerChange(qKey, opt.option_value)}
                    className="w-4 h-4 text-sky-600 focus:ring-sky-500 border-[var(--color-border-default)] mr-3"
                  />
                  <span className="text-sm">{opt.option_text}</span>
                </label>
              );
            })}
          </div>
        );

      case 'MULTIPLE_CHOICE':
        const selectedArr: string[] = Array.isArray(val) ? val : [];
        return (
          <div className="space-y-2">
            {q.options?.map((opt, idx) => {
              const isChecked = selectedArr.includes(opt.option_value);
              return (
                <label
                  key={idx}
                  className={`flex items-center p-3 rounded-lg border transition-all cursor-pointer ${
                    isChecked
                      ? 'border-sky-500 bg-sky-50 text-sky-900 font-medium'
                      : 'border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-subtle)] text-[var(--color-text-primary)]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={(e) => {
                      if (e.target.checked) {
                        handleAnswerChange(qKey, [...selectedArr, opt.option_value]);
                      } else {
                        handleAnswerChange(
                          qKey,
                          selectedArr.filter((item) => item !== opt.option_value)
                        );
                      }
                    }}
                    className="w-4 h-4 text-sky-600 rounded focus:ring-sky-500 border-[var(--color-border-default)] mr-3"
                  />
                  <span className="text-sm">{opt.option_text}</span>
                </label>
              );
            })}
          </div>
        );

      case 'DROPDOWN':
        return (
          <select
            value={val || ''}
            onChange={(e) => handleAnswerChange(qKey, e.target.value)}
            className="w-full sm:w-80 px-3.5 py-2.5 rounded-lg border border-[var(--color-border-default)] focus:ring-2 focus:ring-sky-500 focus:border-sky-500 text-sm text-[var(--color-text-primary)] bg-[var(--color-bg-surface)]"
          >
            <option value="">-- Please select an option --</option>
            {q.options?.map((opt, idx) => (
              <option key={idx} value={opt.option_value}>
                {opt.option_text}
              </option>
            ))}
          </select>
        );

      case 'RATING':
        const rating = Number(val) || 0;
        return (
          <div className="flex items-center space-x-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                type="button"
                key={star}
                onClick={() => handleAnswerChange(qKey, star)}
                className={`p-2 rounded-lg transition-transform hover:scale-110 ${
                  star <= rating ? 'text-amber-400 bg-amber-50' : 'text-[var(--color-text-tertiary)] hover:text-[var(--color-text-tertiary)]'
                }`}
              >
                <Star className="w-7 h-7 fill-current" />
              </button>
            ))}
            {rating > 0 && (
              <span className="text-xs font-semibold text-[var(--color-text-secondary)] ml-2">
                {rating} out of 5
              </span>
            )}
          </div>
        );

      case 'DATE':
        return (
          <div className="relative w-full sm:w-64">
            <input
              type="date"
              value={val || ''}
              onChange={(e) => handleAnswerChange(qKey, e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border-default)] focus:ring-2 focus:ring-sky-500 focus:border-sky-500 text-sm text-[var(--color-text-primary)]"
            />
            <Calendar className="w-4 h-4 text-[var(--color-text-tertiary)] absolute right-3 top-3.5 pointer-events-none" />
          </div>
        );

      case 'TIME':
        return (
          <div className="relative w-full sm:w-64">
            <input
              type="time"
              value={val || ''}
              onChange={(e) => handleAnswerChange(qKey, e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border-default)] focus:ring-2 focus:ring-sky-500 focus:border-sky-500 text-sm text-[var(--color-text-primary)]"
            />
          </div>
        );

      case 'YES_NO':
        return (
          <div className="flex items-center space-x-4">
            {['yes', 'no'].map((choice) => {
              const isSelected = val === choice;
              return (
                <button
                  type="button"
                  key={choice}
                  onClick={() => handleAnswerChange(qKey, choice)}
                  className={`px-6 py-2.5 rounded-lg text-sm font-semibold border transition-all ${
                    isSelected
                      ? choice === 'yes'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-rose-600 text-white border-rose-600 shadow-sm'
                      : 'bg-[var(--color-bg-surface)] text-[var(--color-text-primary)] border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-subtle)]'
                  }`}
                >
                  {choice === 'yes' ? 'Yes' : 'No'}
                </button>
              );
            })}
          </div>
        );

      case 'IMAGE_UPLOAD':
        return (
          <div className="border-2 border-dashed border-[var(--color-border-default)] rounded-lg p-5 text-center hover:border-[var(--color-accent-primary)] transition-colors bg-[var(--color-bg-subtle)]">
            <Image className="w-8 h-8 text-[var(--color-text-tertiary)] mx-auto mb-2" />
            <div className="text-sm text-[var(--color-text-secondary)]">
              <label className="cursor-pointer text-[var(--color-accent-primary)] font-semibold hover:underline">
                {uploadLoading[qKey] ? 'Uploading image...' : 'Upload image file'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  disabled={uploadLoading[qKey]}
                  onChange={(e) => handleFileUpload(qKey, e)}
                />
              </label>
              <span className="text-[var(--color-text-tertiary)] text-xs block mt-1">
                PNG, JPG, WEBP up to 10MB
              </span>
            </div>
            {uploadErrors[qKey] && (
              <p className="mt-2 text-xs text-[var(--status-error)]">{uploadErrors[qKey]}</p>
            )}
            {val && (
              <div className="mt-3 inline-flex items-center px-3 py-1 bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)] text-xs font-medium rounded-full">
                Uploaded: {val}
              </div>
            )}
          </div>
        );

      case 'FILE_UPLOAD':
        return (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center px-4 py-2 border border-[var(--color-border-default)] rounded-lg shadow-sm text-sm font-medium text-[var(--color-text-primary)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-subtle)] cursor-pointer">
                <Upload className="w-4 h-4 mr-2 text-[var(--color-text-secondary)]" />
                {uploadLoading[qKey] ? 'Uploading...' : 'Choose File'}
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.pdf,.csv,.txt,.xlsx,.docx"
                  className="hidden"
                  disabled={uploadLoading[qKey]}
                  onChange={(e) => handleFileUpload(qKey, e)}
                />
              </label>
              <span className="text-xs text-[var(--color-text-secondary)] truncate max-w-xs">
                {val || 'No file uploaded yet (max 10MB)'}
              </span>
            </div>
            {uploadErrors[qKey] && (
              <p className="text-xs text-[var(--status-error)]">{uploadErrors[qKey]}</p>
            )}
          </div>
        );

      case 'GPS_CAPTURE':
        return (
          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
              <button
                type="button"
                onClick={() => handleCaptureGps(qKey)}
                disabled={gpsLoading[qKey]}
                className="inline-flex items-center px-4 py-2 terrain-btn-primary rounded-lg text-sm font-medium disabled:opacity-60"
              >
                <MapPin className="w-4 h-4 mr-2" />
                {gpsLoading[qKey] ? 'Acquiring GPS...' : 'Capture GPS Coordinates'}
              </button>
              {val ? (
                <span className="text-xs font-terrain-mono bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)] px-3 py-1.5 rounded-md">
                  {val}
                </span>
              ) : (
                <span className="text-xs text-[var(--color-text-tertiary)]">
                  Real device GPS required (no simulated fallback)
                </span>
              )}
            </div>
            {gpsErrors[qKey] && (
              <div className="space-y-2">
                <p className="text-xs text-[var(--status-warning)]">{gpsErrors[qKey]}</p>
                <input
                  type="text"
                  value={val || ''}
                  onChange={(e) => handleAnswerChange(qKey, e.target.value)}
                  placeholder="Manual coordinates: e.g. 30.745800, 76.658700"
                  className="w-full sm:w-80 px-3 py-1.5 rounded-lg text-xs font-terrain-mono terrain-input"
                />
              </div>
            )}
          </div>
        );

      default:
        return <p className="text-sm text-[var(--color-text-tertiary)]">Unsupported question type</p>;
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {submitError && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs px-4 py-3 rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}
      {previewMode && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs px-4 py-2.5 rounded-lg flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <HelpCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span>
              <strong>Preview Mode:</strong> You are viewing Version {version.version_number} ({version.status}). Submitting validates form responses in real-time.
            </span>
          </div>
        </div>
      )}

      {version.sections.map((section, sIdx) => (
        <div
          key={section.id || sIdx}
          className="bg-[var(--color-bg-surface)] rounded-xl shadow-sm border border-[var(--color-border-subtle)] overflow-hidden"
        >
          {/* Section Header */}
          <div className="bg-[var(--color-bg-subtle)]/80 px-6 py-4 border-b border-[var(--color-border-subtle)]">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[var(--color-text-primary)]">{section.title}</h3>
              <span className="text-xs font-medium text-[var(--color-text-tertiary)]">
                Section {sIdx + 1} of {version.sections.length}
              </span>
            </div>
            {section.description && (
              <p className="text-xs text-[var(--color-text-secondary)] mt-1">{section.description}</p>
            )}
          </div>

          {/* Questions Container */}
          <div className="p-6 space-y-6">
            {section.questions.map((q, qIdx) => {
              const qKey = q.id || `q_${section.display_order}_${qIdx}`;
              if (!isQuestionVisible(q)) {
                return null;
              }

              const error = errors[qKey];

              return (
                <div key={qKey} className="space-y-2">
                  <div className="flex items-baseline justify-between">
                    <label className="text-sm font-semibold text-[var(--color-text-primary)]">
                      <span className="text-[var(--color-text-tertiary)] mr-2">{qIdx + 1}.</span>
                      {q.question_text}
                      {q.is_required && (
                        <span className="text-rose-500 ml-1 font-bold" title="Required">
                          *
                        </span>
                      )}
                    </label>
                  </div>

                  <div>{renderQuestionInput(q, qKey)}</div>

                  {error && (
                    <p className="text-xs text-rose-600 flex items-center mt-1">
                      <AlertCircle className="w-3.5 h-3.5 mr-1 flex-shrink-0" />
                      {error}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {/* Submit Action */}
      <div className="flex justify-end pt-4">
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center px-6 py-3 bg-sky-600 hover:bg-sky-700 text-white font-medium text-sm rounded-lg shadow-sm transition-colors disabled:opacity-50"
        >
          <Send className="w-4 h-4 mr-2" />
          {isSubmitting ? 'Submitting Responses...' : previewMode ? 'Test Form Validation' : 'Submit Survey'}
        </button>
      </div>
    </form>
  );
};
