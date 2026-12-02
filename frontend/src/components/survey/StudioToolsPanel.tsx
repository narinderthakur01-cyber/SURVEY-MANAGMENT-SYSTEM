import React, { useEffect, useState } from 'react';
import api, { downloadBlob } from '../../lib/api';
import { Question, QuestionLibraryItem, SurveySection } from '../../types/survey';
import {
  BookOpen,
  Upload,
  Sparkles,
  Download,
  Loader2,
  X,
  Plus,
  AlertTriangle,
  CheckCircle2,
  Languages,
  Wand2,
  ShieldAlert,
} from 'lucide-react';

interface StudioToolsPanelProps {
  surveyId: string;
  sections: SurveySection[];
  activeSectionIndex: number;
  onAddQuestionsToSection: (questions: Question[], sectionIndex?: number) => void;
  onReplaceSections: (nextSections: SurveySection[]) => void;
  onReloadSurvey: () => Promise<void>;
}

export const StudioToolsPanel: React.FC<StudioToolsPanelProps> = ({
  surveyId,
  sections,
  activeSectionIndex,
  onAddQuestionsToSection,
  onReplaceSections,
  onReloadSurvey,
}) => {
  const [activeModal, setActiveModal] = useState<'NONE' | 'LIBRARY' | 'IMPORT' | 'AI'>('NONE');

  // Library state
  const [libraryItems, setLibraryItems] = useState<QuestionLibraryItem[]>([]);
  const [libSearch, setLibSearch] = useState('');
  const [libCategory, setLibCategory] = useState('ALL');
  const [loadingLib, setLoadingLib] = useState(false);

  // Import state
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPreview, setImportPreview] = useState<any>(null);
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<any>(null);

  // AI state
  const [aiStatus, setAiStatus] = useState<{ configured: boolean; provider?: string; model?: string } | null>(null);
  const [aiTab, setAiTab] = useState<'GENERATE' | 'REVIEW' | 'TRANSLATE' | 'ASSIST'>('GENERATE');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [genTopic, setGenTopic] = useState('');
  const [genObjective, setGenObjective] = useState('');
  const [genCount, setGenCount] = useState(5);
  const [genLang, setGenLang] = useState('English');
  const [genDraft, setGenDraft] = useState<any>(null);

  const [reviewIssues, setReviewIssues] = useState<any[] | null>(null);
  const [transLang, setTransLang] = useState('Hindi');
  const [translations, setTranslations] = useState<any[] | null>(null);
  const [assistInstruction, setAssistInstruction] = useState('');
  const [assistProposal, setAssistProposal] = useState<any>(null);

  const loadLibrary = async () => {
    setLoadingLib(true);
    try {
      const qs = new URLSearchParams({ category: libCategory });
      if (libSearch.trim()) qs.set('search', libSearch.trim());
      const res = await api.get<QuestionLibraryItem[]>(`/question-library?${qs.toString()}`);
      setLibraryItems(res.data);
    } finally {
      setLoadingLib(false);
    }
  };

  const loadAiStatus = async () => {
    try {
      const res = await api.get<{ configured: boolean; provider?: string; model?: string }>('/ai/status');
      setAiStatus(res.data);
    } catch {
      setAiStatus({ configured: false });
    }
  };

  useEffect(() => {
    if (activeModal === 'LIBRARY') loadLibrary();
    if (activeModal === 'AI') loadAiStatus();
  }, [activeModal]);

  const handleCopyFromLibrary = async (item: QuestionLibraryItem) => {
    await api.post(`/surveys/${surveyId}/copy-from-library`, {
      library_item_id: item.id,
      section_index: activeSectionIndex,
    });
    await onReloadSurvey();
    setActiveModal('NONE');
  };

  const handleDownloadTemplate = async (fmt: 'csv' | 'xlsx') => {
    await downloadBlob(`/imports/templates/${fmt}`, `terrain_question_import_template.${fmt}`);
  };

  const handlePreviewImport = async () => {
    if (!importFile) return;
    setImportLoading(true);
    setImportError(null);
    setImportResult(null);
    try {
      const fd = new FormData();
      fd.append('file', importFile);
      const res = await api.post<any>(`/surveys/${surveyId}/import/preview`, fd);
      setImportPreview(res.data);
    } catch (err: any) {
      setImportError(err.response?.data?.detail || err.message || 'Failed to parse uploaded file');
    } finally {
      setImportLoading(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!importPreview) return;
    setImportLoading(true);
    try {
      const res = await api.post(`/surveys/${surveyId}/import/confirm`, {
        job_id: importPreview.job_id,
        rows: importPreview.rows,
      });
      setImportResult(res.data);
      await onReloadSurvey();
    } catch (err: any) {
      setImportError(err.response?.data?.detail || 'Failed to confirm import');
    } finally {
      setImportLoading(false);
    }
  };

  const allQuestionsFlat = sections.flatMap((s) => s.questions);

  const handleRunGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await api.post('/ai/generate-questions', {
        survey_id: surveyId,
        topic: genTopic,
        objective: genObjective,
        num_questions: genCount,
        language: genLang,
      });
      setGenDraft(res.data);
    } catch (err: any) {
      setAiError(err.response?.data?.detail || 'AI generation failed');
    } finally {
      setAiLoading(false);
    }
  };

  const handleRunReview = async () => {
    if (allQuestionsFlat.length === 0) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await api.post<any>('/ai/review-questions', {
        survey_id: surveyId,
        questions: allQuestionsFlat,
      });
      setReviewIssues(res.data.issues || []);
    } catch (err: any) {
      setAiError(err.response?.data?.detail || err.message || 'AI review failed');
    } finally {
      setAiLoading(false);
    }
  };

  const handleRunTranslate = async () => {
    if (allQuestionsFlat.length === 0) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await api.post<any>('/ai/translate-questions', {
        survey_id: surveyId,
        target_language: transLang,
        questions: allQuestionsFlat,
      });
      setTranslations(res.data.translations || []);
    } catch (err: any) {
      setAiError(err.response?.data?.detail || 'AI translation failed');
    } finally {
      setAiLoading(false);
    }
  };

  const handleRunAssist = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await api.post('/ai/form-assist', {
        survey_id: surveyId,
        instruction: assistInstruction,
        current_sections: sections,
      });
      setAssistProposal(res.data);
    } catch (err: any) {
      setAiError(err.response?.data?.detail || 'AI form assist failed');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveModal('LIBRARY')}
          className="inline-flex items-center px-3 py-1.5 border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-subtle)] text-[var(--color-text-primary)] rounded-lg text-xs font-medium"
        >
          <BookOpen className="w-3.5 h-3.5 mr-1.5 text-sky-600" />
          Question Library
        </button>
        <button
          type="button"
          onClick={() => {
            setImportPreview(null);
            setImportResult(null);
            setImportError(null);
            setActiveModal('IMPORT');
          }}
          className="inline-flex items-center px-3 py-1.5 border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-subtle)] text-[var(--color-text-primary)] rounded-lg text-xs font-medium"
        >
          <Upload className="w-3.5 h-3.5 mr-1.5 text-emerald-600" />
          Import Questions
        </button>
        <button
          type="button"
          onClick={() => setActiveModal('AI')}
          className="inline-flex items-center px-3 py-1.5 bg-[var(--color-accent-primary)] text-[var(--color-accent-primary-contrast)] hover:bg-[var(--color-accent-primary-hover)] text-white rounded-lg text-xs font-medium"
        >
          <Sparkles className="w-3.5 h-3.5 mr-1.5 text-amber-300" />
          AI Smart Studio
        </button>
      </div>

      {/* Question Library Modal */}
      {activeModal === 'LIBRARY' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-accent-primary)] text-[var(--color-accent-primary-contrast)]/50 backdrop-blur-sm p-4">
          <div className="bg-[var(--color-bg-surface)] rounded-2xl shadow-xl border border-[var(--color-border-subtle)] max-w-2xl w-full p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--color-border-subtle)]">
              <h3 className="text-base font-bold text-[var(--color-text-primary)] flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-sky-600" /> Reusable Question Library
              </h3>
              <button type="button" onClick={() => setActiveModal('NONE')} className="text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={libSearch}
                onChange={(e) => setLibSearch(e.target.value)}
                placeholder="Search templates..."
                className="flex-1 px-3 py-2 border border-[var(--color-border-default)] rounded-lg text-xs"
              />
              <input
                type="text"
                value={libCategory}
                onChange={(e) => setLibCategory(e.target.value)}
                placeholder="Category (or ALL)"
                className="w-36 px-3 py-2 border border-[var(--color-border-default)] rounded-lg text-xs"
              />
              <button type="button" onClick={loadLibrary} className="px-3 py-2 bg-[var(--color-accent-primary)] text-[var(--color-accent-primary-contrast)] text-white rounded-lg text-xs">
                Filter
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2">
              {loadingLib ? (
                <div className="py-8 text-center text-xs text-[var(--color-text-secondary)]">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" /> Loading library...
                </div>
              ) : libraryItems.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--color-text-secondary)]">
                  No saved templates yet. Use "Save to Library" on any question card in the builder.
                </p>
              ) : (
                libraryItems.map((item) => (
                  <div key={item.id} className="p-3 rounded-xl border border-[var(--color-border-subtle)] flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[var(--color-text-primary)]">{item.question_text}</div>
                      <div className="text-[11px] text-[var(--color-text-secondary)]">
                        {item.category} &bull; {item.question_type}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyFromLibrary(item)}
                      className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-medium inline-flex items-center gap-1 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Copy
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4-Format Import Modal */}
      {activeModal === 'IMPORT' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-accent-primary)] text-[var(--color-accent-primary-contrast)]/50 backdrop-blur-sm p-4">
          <div className="bg-[var(--color-bg-surface)] rounded-2xl shadow-xl border border-[var(--color-border-subtle)] max-w-3xl w-full p-6 space-y-4 max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--color-border-subtle)]">
              <div>
                <h3 className="text-base font-bold text-[var(--color-text-primary)]">Import Questions (CSV, XLSX, DOCX, PDF)</h3>
                <p className="text-xs text-[var(--color-text-secondary)]">Preview, edit, and validate before importing into your draft.</p>
              </div>
              <button type="button" onClick={() => setActiveModal('NONE')} className="text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--color-bg-subtle)] p-3 rounded-xl border border-[var(--color-border-subtle)]">
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  accept=".csv,.xlsx,.docx,.pdf"
                  onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                  className="text-xs"
                />
                <button
                  type="button"
                  disabled={!importFile || importLoading}
                  onClick={handlePreviewImport}
                  className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold disabled:opacity-50"
                >
                  {importLoading ? 'Parsing...' : 'Preview File'}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => handleDownloadTemplate('csv')} className="text-xs text-sky-700 hover:underline inline-flex items-center gap-1">
                  <Download className="w-3.5 h-3.5" /> CSV Template
                </button>
                <button type="button" onClick={() => handleDownloadTemplate('xlsx')} className="text-xs text-sky-700 hover:underline inline-flex items-center gap-1">
                  <Download className="w-3.5 h-3.5" /> XLSX Template
                </button>
              </div>
            </div>

            {importError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" /> {importError}
              </div>
            )}

            {importResult && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Imported {importResult.imported_count} question(s), skipped {importResult.skipped_count}, failed {importResult.failed_count}.
              </div>
            )}

            {importPreview && (
              <div className="flex-1 overflow-y-auto space-y-2">
                {importPreview.rows.map((row: any, idx: number) => (
                  <div key={idx} className="p-3 rounded-xl border border-[var(--color-border-subtle)] text-xs space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2 font-semibold text-[var(--color-text-primary)]">
                        <input
                          type="checkbox"
                          checked={row.selected}
                          onChange={(e) => {
                            const next = [...importPreview.rows];
                            next[idx] = { ...row, selected: e.target.checked };
                            setImportPreview({ ...importPreview, rows: next });
                          }}
                        />
                        <span>Row {row.row_number} &bull; {row.section_title}</span>
                      </label>
                      <span className="px-2 py-0.5 bg-[var(--color-bg-subtle)] rounded text-[11px]">{row.question_type}</span>
                    </div>
                    <input
                      type="text"
                      value={row.question_text}
                      onChange={(e) => {
                        const next = [...importPreview.rows];
                        next[idx] = { ...row, question_text: e.target.value };
                        setImportPreview({ ...importPreview, rows: next });
                      }}
                      className="w-full px-2.5 py-1.5 border border-[var(--color-border-default)] rounded-lg text-xs"
                    />
                    {row.errors?.length > 0 && (
                      <div className="text-[11px] text-rose-600">{row.errors.join('; ')}</div>
                    )}
                    {row.warnings?.length > 0 && (
                      <div className="text-[11px] text-amber-700">{row.warnings.join('; ')}</div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {importPreview && (
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--color-border-subtle)]">
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  disabled={importLoading}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold"
                >
                  Confirm & Import Selected
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* AI Smart Studio Modal */}
      {activeModal === 'AI' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-accent-primary)] text-[var(--color-accent-primary-contrast)]/50 backdrop-blur-sm p-4">
          <div className="bg-[var(--color-bg-surface)] rounded-2xl shadow-xl border border-[var(--color-border-subtle)] max-w-3xl w-full p-6 space-y-4 max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--color-border-subtle)]">
              <h3 className="text-base font-bold text-[var(--color-text-primary)] flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-500" /> AI Smart Survey Assistant
              </h3>
              <button type="button" onClick={() => setActiveModal('NONE')} className="text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)]">
                <X className="w-5 h-5" />
              </button>
            </div>

            {aiStatus && !aiStatus.configured && (
              <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong>AI Provider Not Configured:</strong> Set <code>AI_PROVIDER</code> (openai, gemini, or anthropic) and <code>AI_API_KEY</code> in the backend environment to enable live AI generation, review, and translation.
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2 border-b border-[var(--color-border-subtle)] pb-2">
              {(
                [
                  { id: 'GENERATE', label: 'Generate Questions', icon: Sparkles },
                  { id: 'REVIEW', label: 'Review Quality', icon: ShieldAlert },
                  { id: 'TRANSLATE', label: 'Translate (EN/HI/PA)', icon: Languages },
                  { id: 'ASSIST', label: 'Form Assistant', icon: Wand2 },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setAiTab(t.id);
                      setAiError(null);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                      aiTab === t.id ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-primary-contrast)] text-white' : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-primary)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {t.label}
                  </button>
                );
              })}
            </div>

            {aiError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
                {aiError}
              </div>
            )}

            <div className="flex-1 overflow-y-auto space-y-4">
              {aiTab === 'GENERATE' && (
                <form onSubmit={handleRunGenerate} className="space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Survey topic (e.g. Clean Water Access)"
                      value={genTopic}
                      onChange={(e) => setGenTopic(e.target.value)}
                      className="px-3 py-2 border border-[var(--color-border-default)] rounded-lg"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Objective (e.g. Household audit)"
                      value={genObjective}
                      onChange={(e) => setGenObjective(e.target.value)}
                      className="px-3 py-2 border border-[var(--color-border-default)] rounded-lg"
                    />
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={genCount}
                      onChange={(e) => setGenCount(Number(e.target.value))}
                      className="px-3 py-2 border border-[var(--color-border-default)] rounded-lg"
                    />
                    <select value={genLang} onChange={(e) => setGenLang(e.target.value)} className="px-3 py-2 border border-[var(--color-border-default)] rounded-lg bg-[var(--color-bg-surface)]">
                      <option value="English">English</option>
                      <option value="Hindi">Hindi</option>
                      <option value="Punjabi">Punjabi</option>
                    </select>
                  </div>
                  <button type="submit" disabled={aiLoading || !aiStatus?.configured} className="px-4 py-2 bg-sky-600 text-white rounded-lg font-semibold disabled:opacity-50">
                    {aiLoading ? 'Generating...' : 'Generate Draft Suggestions'}
                  </button>

                  {genDraft?.sections && (
                    <div className="space-y-2 pt-2">
                      {genDraft.sections.flatMap((sec: any) => sec.questions || []).map((q: any, i: number) => (
                        <div key={i} className="p-3 rounded-xl border border-[var(--color-border-subtle)] flex items-center justify-between gap-3">
                          <div>
                            <div className="font-semibold text-[var(--color-text-primary)]">{q.question_text}</div>
                            <div className="text-[11px] text-[var(--color-text-secondary)]">{q.question_type}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onAddQuestionsToSection([{
                              question_text: q.question_text,
                              description: q.description || null,
                              question_type: q.question_type || 'SHORT_TEXT',
                              is_required: Boolean(q.is_required),
                              display_order: 0,
                              options: (q.options || []).map((o: any, oi: number) => ({
                                option_text: o.option_text,
                                option_value: o.option_value || o.option_text,
                                display_order: oi,
                              })),
                            }])}
                            className="px-3 py-1 bg-emerald-600 text-white rounded-lg text-xs"
                          >
                            Approve & Add
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </form>
              )}

              {aiTab === 'REVIEW' && (
                <div className="space-y-3 text-xs">
                  <button type="button" onClick={handleRunReview} disabled={aiLoading || !aiStatus?.configured || allQuestionsFlat.length === 0} className="px-4 py-2 bg-sky-600 text-white rounded-lg font-semibold disabled:opacity-50">
                    {aiLoading ? 'Analyzing...' : `Review ${allQuestionsFlat.length} Question(s)`}
                  </button>
                  {reviewIssues && reviewIssues.map((iss, i) => (
                    <div key={i} className="p-3 rounded-xl border border-amber-200 bg-amber-50 space-y-1">
                      <div className="font-bold text-amber-900">{iss.issue_category} ({iss.severity})</div>
                      <div className="text-[var(--color-text-primary)]">Original: {iss.original_question}</div>
                      <div className="text-[var(--color-text-secondary)]">{iss.explanation}</div>
                      <div className="text-emerald-800 font-semibold">Suggested: {iss.suggested_revision}</div>
                    </div>
                  ))}
                </div>
              )}

              {aiTab === 'TRANSLATE' && (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center gap-2">
                    <select value={transLang} onChange={(e) => setTransLang(e.target.value)} className="px-3 py-2 border border-[var(--color-border-default)] rounded-lg bg-[var(--color-bg-surface)]">
                      <option value="English">English</option>
                      <option value="Hindi">Hindi</option>
                      <option value="Punjabi">Punjabi</option>
                    </select>
                    <button type="button" onClick={handleRunTranslate} disabled={aiLoading || !aiStatus?.configured || allQuestionsFlat.length === 0} className="px-4 py-2 bg-sky-600 text-white rounded-lg font-semibold disabled:opacity-50">
                      {aiLoading ? 'Translating...' : 'Translate All Side-by-Side'}
                    </button>
                  </div>
                  {translations && translations.map((tr, i) => (
                    <div key={i} className="grid grid-cols-2 gap-3 p-3 rounded-xl border border-[var(--color-border-subtle)]">
                      <div>
                        <div className="text-[10px] uppercase text-[var(--color-text-tertiary)]">Original</div>
                        <div className="text-[var(--color-text-primary)]">{tr.original_question_text}</div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase text-sky-600">{transLang}</div>
                        <div className="text-[var(--color-text-primary)] font-semibold">{tr.translated_question_text}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {aiTab === 'ASSIST' && (
                <form onSubmit={handleRunAssist} className="space-y-3 text-xs">
                  <textarea
                    rows={3}
                    required
                    placeholder='e.g. "Add three questions about drinking water quality" or "Make the last question optional"'
                    value={assistInstruction}
                    onChange={(e) => setAssistInstruction(e.target.value)}
                    className="w-full px-3 py-2 border border-[var(--color-border-default)] rounded-lg"
                  />
                  <button type="submit" disabled={aiLoading || !aiStatus?.configured} className="px-4 py-2 bg-sky-600 text-white rounded-lg font-semibold disabled:opacity-50">
                    {aiLoading ? 'Generating Proposal...' : 'Propose Change Set'}
                  </button>
                  {assistProposal && (
                    <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50 space-y-2">
                      <div className="font-semibold text-emerald-900">{assistProposal.summary}</div>
                      {assistProposal.proposed_sections && (
                        <button
                          type="button"
                          onClick={() => {
                            onReplaceSections(assistProposal.proposed_sections);
                            setAssistProposal(null);
                            setActiveModal('NONE');
                          }}
                          className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-semibold"
                        >
                          Approve & Apply Proposed Changes
                        </button>
                      )}
                    </div>
                  )}
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
