import React, { useEffect, useState } from 'react';
import api, { downloadBlob } from '../../lib/api';
import { Survey } from '../../types/survey';
import {
  FileText,
  Flag,
  Search,
  Download,
  Eye,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  X,
  MapPin,
  Clock,
} from 'lucide-react';

interface QualityFlag {
  id: string;
  response_id: string;
  rule_code: string;
  reason: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  evidence?: Record<string, any> | null;
  review_status: 'PENDING_REVIEW' | 'INVESTIGATING' | 'CONFIRMED_ISSUE' | 'DISMISSED';
  review_notes?: string | null;
  reviewed_by_name?: string | null;
  detected_at: string;
}

interface SurveyResponseItem {
  id: string;
  survey_id: string;
  survey_title?: string | null;
  version_number?: number | null;
  worker_name?: string | null;
  team_name?: string | null;
  source: string;
  status: string;
  review_status: string;
  answers: Record<string, any>;
  location_name?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  submitted_at: string;
  duration_seconds?: number | null;
  quality_flags: QualityFlag[];
}

export const ResponsesPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'RESPONSES' | 'FLAGS'>('RESPONSES');
  const [responses, setResponses] = useState<SurveyResponseItem[]>([]);
  const [flags, setFlags] = useState<QualityFlag[]>([]);
  const [surveys, setSurveys] = useState<Survey[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedSurveyId, setSelectedSurveyId] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [reviewFilter, setReviewFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [detailResponse, setDetailResponse] = useState<SurveyResponseItem | null>(null);
  const [reviewingFlag, setReviewingFlag] = useState<QualityFlag | null>(null);
  const [flagStatus, setFlagStatus] = useState<QualityFlag['review_status']>('INVESTIGATING');
  const [flagNotes, setFlagNotes] = useState('');
  const [savingFlag, setSavingFlag] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (selectedSurveyId) qs.set('survey_id', selectedSurveyId);
      if (statusFilter !== 'ALL') qs.set('status', statusFilter);
      if (reviewFilter !== 'ALL') qs.set('review_status', reviewFilter);
      if (searchQuery.trim()) qs.set('search', searchQuery.trim());
      const queryStr = qs.toString() ? `?${qs.toString()}` : '';

      const [respRes, flagRes, survRes] = await Promise.all([
        api.get<SurveyResponseItem[]>(`/responses${queryStr}`),
        api.get<QualityFlag[]>('/quality-flags'),
        api.get<Survey[]>('/surveys'),
      ]);
      setResponses(respRes.data);
      setFlags(flagRes.data);
      setSurveys(survRes.data);
    } catch (err) {
      console.error('Failed to load responses', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedSurveyId, statusFilter, reviewFilter]);

  const handleExportCsv = async () => {
    const params = selectedSurveyId ? `?survey_id=${selectedSurveyId}` : '';
    await downloadBlob(`/responses/export${params}`, 'terrain_responses_export.csv');
  };

  const handleUpdateResponseReview = async (id: string, nextStatus: string) => {
    await api.patch(`/responses/${id}/review`, { review_status: nextStatus });
    await fetchData();
    if (detailResponse?.id === id) {
      setDetailResponse((prev) => (prev ? { ...prev, review_status: nextStatus } : null));
    }
  };

  const handleSubmitFlagReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewingFlag) return;
    try {
      setSavingFlag(true);
      await api.patch(`/quality-flags/${reviewingFlag.id}/review`, {
        review_status: flagStatus,
        review_notes: flagNotes,
      });
      setReviewingFlag(null);
      setFlagNotes('');
      await fetchData();
    } finally {
      setSavingFlag(false);
    }
  };

  const severityBadge = (sev: string) => {
    if (sev === 'HIGH') return 'bg-rose-950/50 text-rose-300 border-rose-800/60';
    if (sev === 'MEDIUM') return 'bg-[#E59F3B]/20 text-[#E59F3B] border-[#E59F3B]/40';
    return 'bg-[#5BA4A8]/20 text-[#5BA4A8] border-[#5BA4A8]/40';
  };

  return (
    <div className="space-y-6 font-mono">
      {/* Header */}
      <div className="terrain-card rounded-2xl p-6 border border-[#2C3E34]/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-xs bg-[#BCE378]/20 text-[#BCE378] border border-[#BCE378]/40 mb-2">
            <span>Response Management & Quality Intelligence</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-serif font-bold text-[#F4F1EA]">
            Submitted Responses & Quality Review
          </h1>
          <p className="text-xs text-[#A7B5AB] mt-1">
            Inspect field and public submissions, review explainable quality indicators, and export authorized records.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="terrain-btn-primary inline-flex items-center px-4 py-2.5 text-xs rounded-xl shrink-0"
        >
          <Download className="w-4 h-4 mr-1.5" />
          Export CSV
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#2C3E34]/60 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('RESPONSES')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 ${
            activeTab === 'RESPONSES' ? 'bg-[#BCE378] text-[#0C1311] font-bold' : 'terrain-btn-secondary'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Submissions ({responses.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('FLAGS')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 ${
            activeTab === 'FLAGS' ? 'bg-[#BCE378] text-[#0C1311] font-bold' : 'terrain-btn-secondary'
          }`}
        >
          <Flag className="w-4 h-4" />
          <span>Quality Indicators ({flags.length})</span>
        </button>
      </div>

      {activeTab === 'RESPONSES' && (
        <>
          {/* Filters */}
          <div className="terrain-card p-4 rounded-2xl border border-[#2C3E34]/60 grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#A7B5AB] absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchData()}
                placeholder="Search answers, worker, location..."
                className="w-full pl-9 pr-3 py-2 terrain-input rounded-xl text-xs"
              />
            </div>

            <select
              value={selectedSurveyId}
              onChange={(e) => setSelectedSurveyId(e.target.value)}
              className="terrain-input rounded-xl px-3 py-2 text-xs"
            >
              <option value="">All Surveys</option>
              {surveys.map((s) => (
                <option key={s.id} value={s.id}>{s.title}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="terrain-input rounded-xl px-3 py-2 text-xs"
            >
              <option value="ALL">All Completion States</option>
              <option value="COMPLETE">Complete</option>
              <option value="INCOMPLETE">Incomplete</option>
            </select>

            <select
              value={reviewFilter}
              onChange={(e) => setReviewFilter(e.target.value)}
              className="terrain-input rounded-xl px-3 py-2 text-xs"
            >
              <option value="ALL">All Review States</option>
              <option value="PENDING">Pending</option>
              <option value="FLAGGED">Flagged</option>
              <option value="APPROVED">Approved</option>
              <option value="DISMISSED">Dismissed</option>
            </select>
          </div>

          {/* Responses Table */}
          <div className="terrain-card rounded-2xl border border-[#2C3E34]/60 overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-xs text-[#A7B5AB]">
                <Loader2 className="w-6 h-6 animate-spin text-[#BCE378] mx-auto mb-2" />
                Loading submissions...
              </div>
            ) : responses.length === 0 ? (
              <div className="p-12 text-center text-xs text-[#A7B5AB]">
                No survey responses match your current filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-[#2C3E34]/60 text-left text-xs">
                  <thead className="bg-[#14201C]/80 text-[#A7B5AB]">
                    <tr>
                      <th className="px-4 py-3">Survey</th>
                      <th className="px-4 py-3">Source / Worker</th>
                      <th className="px-4 py-3">Location</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Review / Flags</th>
                      <th className="px-4 py-3">Submitted</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2C3E34]/40">
                    {responses.map((r) => (
                      <tr key={r.id} className="hover:bg-[#14201C]/50">
                        <td className="px-4 py-3 font-semibold text-[#F4F1EA]">
                          {r.survey_title || 'Survey'}
                          <span className="ml-1.5 text-[10px] text-[#A7B5AB]">v{r.version_number || 1}</span>
                        </td>
                        <td className="px-4 py-3 text-[#A7B5AB]">
                          <div>{r.worker_name || 'Public Respondent'}</div>
                          <div className="text-[10px] text-[#6F8276]">{r.source}</div>
                        </td>
                        <td className="px-4 py-3 text-[#A7B5AB]">
                          {r.location_name || (r.latitude ? `${r.latitude.toFixed(3)}, ${r.longitude?.toFixed(3)}` : '—')}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] border ${
                            r.status === 'COMPLETE'
                              ? 'bg-[#3EB870]/20 text-[#3EB870] border-[#3EB870]/40'
                              : 'bg-[#E59F3B]/20 text-[#E59F3B] border-[#E59F3B]/40'
                          }`}>
                            {r.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-[11px] text-[#F4F1EA]">{r.review_status}</span>
                          {r.quality_flags.length > 0 && (
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-[#E59F3B]/20 text-[#E59F3B] text-[10px]">
                              {r.quality_flags.length} flag(s)
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-[#6F8276]">
                          {new Date(r.submitted_at).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setDetailResponse(r)}
                            className="terrain-btn-secondary px-2.5 py-1 rounded-lg inline-flex items-center gap-1 text-[11px]"
                          >
                            <Eye className="w-3.5 h-3.5" /> Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {activeTab === 'FLAGS' && (
        <div className="space-y-3">
          <div className="p-3 rounded-xl bg-[#14201C]/80 border border-[#2C3E34]/60 text-xs text-[#A7B5AB] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#E59F3B] shrink-0" />
            <span>
              Quality flags are explainable risk indicators for supervisor review—never proof of misconduct or automated enforcement.
            </span>
          </div>
          {flags.length === 0 ? (
            <div className="terrain-card rounded-2xl p-10 text-center text-xs text-[#A7B5AB]">
              No quality flags detected.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {flags.map((f) => (
                <div key={f.id} className="terrain-card rounded-2xl p-5 border border-[#2C3E34]/60 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${severityBadge(f.severity)}`}>
                      {f.severity} &bull; {f.rule_code}
                    </span>
                    <span className="text-[11px] text-[#BCE378]">{f.review_status}</span>
                  </div>
                  <p className="text-xs text-[#F4F1EA]">{f.reason}</p>
                  {f.evidence && (
                    <pre className="text-[10px] bg-[#101916] p-2.5 rounded-lg border border-[#2C3E34]/50 text-[#A7B5AB] overflow-x-auto">
                      {JSON.stringify(f.evidence, null, 2)}
                    </pre>
                  )}
                  <div className="flex items-center justify-between pt-2 border-t border-[#2C3E34]/50 text-[11px] text-[#6F8276]">
                    <span>Detected: {new Date(f.detected_at).toLocaleString()}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setReviewingFlag(f);
                        setFlagStatus(f.review_status);
                        setFlagNotes(f.review_notes || '');
                      }}
                      className="terrain-btn-secondary px-3 py-1 rounded-lg text-xs"
                    >
                      Review Flag
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Detail Modal */}
      {detailResponse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="terrain-card-elevated rounded-2xl max-w-2xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#2C3E34]/60">
              <h2 className="text-sm font-bold text-[#F4F1EA]">
                Submission Detail &bull; {detailResponse.survey_title}
              </h2>
              <button type="button" onClick={() => setDetailResponse(null)} className="text-[#A7B5AB] hover:text-[#F4F1EA]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-2.5 rounded-xl bg-[#101916] border border-[#2C3E34]/60">
                <div className="text-[#6F8276] text-[10px]">Worker / Source</div>
                <div className="text-[#F4F1EA] mt-0.5">{detailResponse.worker_name || detailResponse.source}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#101916] border border-[#2C3E34]/60">
                <div className="text-[#6F8276] text-[10px] flex items-center gap-1"><MapPin className="w-3 h-3" /> Location</div>
                <div className="text-[#F4F1EA] mt-0.5">{detailResponse.location_name || 'Unspecified'}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#101916] border border-[#2C3E34]/60">
                <div className="text-[#6F8276] text-[10px] flex items-center gap-1"><Clock className="w-3 h-3" /> Duration</div>
                <div className="text-[#F4F1EA] mt-0.5">
                  {detailResponse.duration_seconds !== null && detailResponse.duration_seconds !== undefined
                    ? `${detailResponse.duration_seconds}s`
                    : '—'}
                </div>
              </div>
            </div>

            <div className="bg-[#101916] border border-[#2C3E34]/60 rounded-xl p-4 max-h-64 overflow-y-auto">
              <div className="text-[10px] uppercase text-[#6F8276] mb-2">Recorded Answers</div>
              <pre className="text-xs text-[#F4F1EA] whitespace-pre-wrap">
                {JSON.stringify(detailResponse.answers, null, 2)}
              </pre>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#2C3E34]/60">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleUpdateResponseReview(detailResponse.id, 'APPROVED')}
                  className="px-3 py-1.5 rounded-xl bg-[#3EB870]/20 text-[#3EB870] border border-[#3EB870]/40 text-xs flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateResponseReview(detailResponse.id, 'DISMISSED')}
                  className="terrain-btn-secondary px-3 py-1.5 rounded-xl text-xs"
                >
                  Dismiss
                </button>
              </div>
              <button
                type="button"
                onClick={() => setDetailResponse(null)}
                className="terrain-btn-secondary px-4 py-1.5 rounded-xl text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Review Flag Modal */}
      {reviewingFlag && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <form onSubmit={handleSubmitFlagReview} className="terrain-card-elevated rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-sm font-bold text-[#F4F1EA]">Review Quality Indicator</h3>
            <p className="text-xs text-[#A7B5AB]">{reviewingFlag.reason}</p>
            <div>
              <label className="block text-xs text-[#A7B5AB] mb-1">Review Decision</label>
              <select
                value={flagStatus}
                onChange={(e) => setFlagStatus(e.target.value as QualityFlag['review_status'])}
                className="w-full terrain-input rounded-xl px-3 py-2 text-xs"
              >
                <option value="PENDING_REVIEW">Pending Review</option>
                <option value="INVESTIGATING">Investigating</option>
                <option value="CONFIRMED_ISSUE">Confirmed Issue</option>
                <option value="DISMISSED">Dismissed</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#A7B5AB] mb-1">Review Notes</label>
              <textarea
                rows={3}
                value={flagNotes}
                onChange={(e) => setFlagNotes(e.target.value)}
                placeholder="Document findings or context..."
                className="w-full terrain-input rounded-xl px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setReviewingFlag(null)} className="terrain-btn-secondary px-4 py-2 rounded-xl text-xs">
                Cancel
              </button>
              <button type="submit" disabled={savingFlag} className="terrain-btn-primary px-4 py-2 rounded-xl text-xs">
                {savingFlag ? 'Saving...' : 'Save Decision'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
