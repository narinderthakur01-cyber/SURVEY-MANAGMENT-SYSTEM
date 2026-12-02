import React, { useEffect, useState } from 'react';
import api, { downloadBlob } from '../../lib/api';
import { Survey } from '../../types/survey';
import {
  BarChart3,
  Download,
  Sparkles,
  Loader2,
  MapPin,
  Users,
  CheckCircle2,
  AlertTriangle,
  GitCompare,
} from 'lucide-react';

interface AnalyticsOverview {
  summary: {
    total_responses: number;
    complete_responses: number;
    incomplete_responses: number;
    completion_rate_percent: number;
    total_tasks: number;
    overdue_tasks: number;
    total_quality_flags: number;
  };
  response_trends: Array<{ date: string; count: number }>;
  location_distribution: Array<{ location: string; count: number }>;
  question_breakdown: Array<{
    question_id: string;
    question_text: string;
    question_type: string;
    answered_count: number;
    sample_size: number;
    numeric_avg?: number | null;
    distribution: Array<{ label: string; count: number }>;
  }>;
  worker_performance: Array<{
    worker_id: string;
    worker_name: string;
    assigned: number;
    completed: number;
    in_progress: number;
  }>;
}

export const AnalyticsPage: React.FC = () => {
  const [surveys, setSurveys] = useState<Survey[]>([]);
  const [selectedSurveyId, setSelectedSurveyId] = useState('');
  const [compareSurveyId, setCompareSurveyId] = useState('');
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [comparison, setComparison] = useState<any>(null);
  const [insights, setInsights] = useState<any>(null);
  const [insightsError, setInsightsError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingInsights, setLoadingInsights] = useState(false);

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const qs = selectedSurveyId ? `?survey_id=${selectedSurveyId}` : '';
      const [sRes, aRes] = await Promise.all([
        api.get<Survey[]>('/surveys'),
        api.get<AnalyticsOverview>(`/analytics/overview${qs}`),
      ]);
      setSurveys(sRes.data);
      setOverview(aRes.data);
    } catch (err) {
      console.error('Failed to fetch analytics', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, [selectedSurveyId]);

  const handleExport = async (fmt: 'csv' | 'xlsx' | 'pdf') => {
    const params = new URLSearchParams({ format: fmt });
    if (selectedSurveyId) params.set('survey_id', selectedSurveyId);
    await downloadBlob(`/analytics/export?${params.toString()}`, `terrain_analytics_report.${fmt}`);
  };

  const handleGenerateInsights = async () => {
    const targetId = selectedSurveyId || surveys[0]?.id;
    if (!targetId) return;
    setLoadingInsights(true);
    setInsightsError(null);
    try {
      const res = await api.post(`/analytics/ai-insights?survey_id=${targetId}`);
      setInsights(res.data);
    } catch (err: any) {
      setInsightsError(err.response?.data?.detail || 'AI Insights unavailable.');
    } finally {
      setLoadingInsights(false);
    }
  };

  const handleCompare = async () => {
    if (!selectedSurveyId || !compareSurveyId || selectedSurveyId === compareSurveyId) return;
    const res = await api.get<any>(
      `/analytics/compare?survey_a_id=${selectedSurveyId}&survey_b_id=${compareSurveyId}`
    );
    setComparison(res.data);
  };

  return (
    <div className="space-y-6 font-mono">
      {/* Header & Export Actions */}
      <div className="terrain-card rounded-2xl p-6 border border-[#2C3E34]/60 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-xs bg-[#5BA4A8]/20 text-[#5BA4A8] border border-[#5BA4A8]/40 mb-2">
            <span>Database-Backed Operational Analytics</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-serif font-bold text-[#F4F1EA]">
            Analytics, AI Insights & Reporting
          </h1>
          <p className="text-xs text-[#A7B5AB] mt-1">
            Real-time survey completion metrics, question distributions, workforce throughput, and exports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedSurveyId}
            onChange={(e) => setSelectedSurveyId(e.target.value)}
            className="terrain-input rounded-xl px-3 py-2 text-xs"
          >
            <option value="">All Authorized Surveys</option>
            {surveys.map((s) => (
              <option key={s.id} value={s.id}>{s.title}</option>
            ))}
          </select>

          {(['csv', 'xlsx', 'pdf'] as const).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => handleExport(fmt)}
              className="terrain-btn-secondary px-3 py-2 rounded-xl text-xs inline-flex items-center gap-1 uppercase"
            >
              <Download className="w-3.5 h-3.5 text-[#BCE378]" />
              {fmt}
            </button>
          ))}
        </div>
      </div>

      {loading || !overview ? (
        <div className="terrain-card rounded-2xl p-12 text-center text-xs text-[#A7B5AB]">
          <Loader2 className="w-7 h-7 animate-spin text-[#BCE378] mx-auto mb-2" />
          Computing real-time database metrics...
        </div>
      ) : (
        <>
          {/* Summary KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="terrain-card p-5 rounded-2xl border border-[#2C3E34]/60">
              <div className="text-[11px] uppercase text-[#A7B5AB]">Total Responses</div>
              <div className="text-2xl font-bold text-[#F4F1EA] mt-1">{overview.summary.total_responses}</div>
              <div className="text-[10px] text-[#3EB870] mt-1">
                {overview.summary.complete_responses} complete &bull; {overview.summary.incomplete_responses} incomplete
              </div>
            </div>
            <div className="terrain-card p-5 rounded-2xl border border-[#2C3E34]/60">
              <div className="text-[11px] uppercase text-[#A7B5AB]">Completion Rate</div>
              <div className="text-2xl font-bold text-[#BCE378] mt-1">{overview.summary.completion_rate_percent}%</div>
              <div className="text-[10px] text-[#6F8276] mt-1">Sample N = {overview.summary.total_responses}</div>
            </div>
            <div className="terrain-card p-5 rounded-2xl border border-[#2C3E34]/60">
              <div className="text-[11px] uppercase text-[#A7B5AB]">Workforce Tasks</div>
              <div className="text-2xl font-bold text-[#5BA4A8] mt-1">{overview.summary.total_tasks}</div>
              <div className="text-[10px] text-[#E59F3B] mt-1">{overview.summary.overdue_tasks} overdue</div>
            </div>
            <div className="terrain-card p-5 rounded-2xl border border-[#2C3E34]/60">
              <div className="text-[11px] uppercase text-[#A7B5AB]">Quality Flags</div>
              <div className="text-2xl font-bold text-[#E59F3B] mt-1">{overview.summary.total_quality_flags}</div>
              <div className="text-[10px] text-[#6F8276] mt-1">Across authorized scope</div>
            </div>
          </div>

          {/* Trends & Locations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="terrain-card rounded-2xl p-5 border border-[#2C3E34]/60 space-y-3">
              <h2 className="text-xs font-bold uppercase text-[#F4F1EA] flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#BCE378]" /> Response Trends Over Time
              </h2>
              {overview.response_trends.length === 0 ? (
                <p className="text-xs text-[#6F8276]">No responses recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {overview.response_trends.map((t) => (
                    <div key={t.date} className="flex items-center gap-3 text-xs">
                      <span className="w-24 text-[#A7B5AB]">{t.date}</span>
                      <div className="flex-1 bg-[#101916] rounded-full h-2.5 overflow-hidden">
                        <div
                          className="bg-[#BCE378] h-full rounded-full"
                          style={{
                            width: `${Math.min(100, (t.count / Math.max(...overview.response_trends.map((x) => x.count))) * 100)}%`,
                          }}
                        />
                      </div>
                      <span className="w-8 text-right text-[#F4F1EA]">{t.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="terrain-card rounded-2xl p-5 border border-[#2C3E34]/60 space-y-3">
              <h2 className="text-xs font-bold uppercase text-[#F4F1EA] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#5BA4A8]" /> Location Distribution
              </h2>
              {overview.location_distribution.length === 0 ? (
                <p className="text-xs text-[#6F8276]">No location data recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {overview.location_distribution.slice(0, 8).map((loc) => (
                    <div key={loc.location} className="flex items-center justify-between text-xs p-2 rounded-xl bg-[#101916]/70 border border-[#2C3E34]/40">
                      <span className="text-[#F4F1EA] truncate">{loc.location}</span>
                      <span className="text-[#BCE378] font-bold">{loc.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Question Breakdown */}
          {overview.question_breakdown.length > 0 && (
            <div className="terrain-card rounded-2xl p-5 border border-[#2C3E34]/60 space-y-4">
              <h2 className="text-xs font-bold uppercase text-[#F4F1EA] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#3EB870]" /> Question-Wise Results
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {overview.question_breakdown.map((q) => (
                  <div key={q.question_id} className="p-4 rounded-xl bg-[#101916]/80 border border-[#2C3E34]/60 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-[#F4F1EA]">{q.question_text}</span>
                      <span className="text-[10px] text-[#A7B5AB] shrink-0">
                        {q.answered_count}/{q.sample_size}
                      </span>
                    </div>
                    {q.numeric_avg !== null && q.numeric_avg !== undefined && (
                      <div className="text-[11px] text-[#BCE378]">Average: {q.numeric_avg}</div>
                    )}
                    <div className="space-y-1">
                      {q.distribution.slice(0, 5).map((d) => (
                        <div key={d.label} className="flex items-center justify-between text-[11px] text-[#A7B5AB]">
                          <span className="truncate max-w-[75%]">{d.label}</span>
                          <span className="text-[#F4F1EA] font-semibold">{d.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Worker Performance */}
          {overview.worker_performance.length > 0 && (
            <div className="terrain-card rounded-2xl p-5 border border-[#2C3E34]/60 space-y-3">
              <h2 className="text-xs font-bold uppercase text-[#F4F1EA] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#D4B483]" /> Worker Task Performance
              </h2>
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-xs divide-y divide-[#2C3E34]/60">
                  <thead className="text-[#A7B5AB]">
                    <tr>
                      <th className="py-2 pr-4">Worker</th>
                      <th className="py-2 pr-4">Assigned</th>
                      <th className="py-2 pr-4">In Progress</th>
                      <th className="py-2">Completed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2C3E34]/40">
                    {overview.worker_performance.map((w) => (
                      <tr key={w.worker_id}>
                        <td className="py-2.5 pr-4 text-[#F4F1EA] font-semibold">{w.worker_name}</td>
                        <td className="py-2.5 pr-4 text-[#A7B5AB]">{w.assigned}</td>
                        <td className="py-2.5 pr-4 text-[#E59F3B]">{w.in_progress}</td>
                        <td className="py-2.5 text-[#3EB870] font-bold">{w.completed}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* AI Survey Insights & Theme Detection */}
          <div className="terrain-card rounded-2xl p-5 border border-[#2C3E34]/60 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-xs font-bold uppercase text-[#F4F1EA] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#BCE378]" /> AI Survey Insights & Theme Detection
                </h2>
                <p className="text-[11px] text-[#A7B5AB] mt-0.5">
                  Grounded strictly in authorized database statistics and submitted text responses.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerateInsights}
                disabled={loadingInsights || surveys.length === 0}
                className="terrain-btn-primary px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5"
              >
                {loadingInsights ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                Generate AI Summary
              </button>
            </div>

            {insightsError && (
              <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-800/60 text-xs text-rose-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{insightsError}</span>
              </div>
            )}

            {insights && (
              <div className="p-4 rounded-xl bg-[#101916] border border-[#2C3E34]/60 space-y-3 text-xs">
                <p className="text-[#F4F1EA]">{insights.summary || insights.message}</p>
                {Array.isArray(insights.themes) && insights.themes.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] uppercase text-[#BCE378] font-bold">Detected Themes</div>
                    {insights.themes.map((th: any, i: number) => (
                      <div key={i} className="p-3 rounded-lg bg-[#14201C] border border-[#2C3E34]/50">
                        <div className="font-semibold text-[#F4F1EA]">{th.theme} ({th.count})</div>
                        {th.sample_quotes?.length > 0 && (
                          <div className="text-[11px] text-[#A7B5AB] mt-1">
                            &ldquo;{th.sample_quotes[0]}&rdquo;
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Survey Comparison */}
          {surveys.length >= 2 && selectedSurveyId && (
            <div className="terrain-card rounded-2xl p-5 border border-[#2C3E34]/60 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xs font-bold uppercase text-[#F4F1EA] flex items-center gap-2">
                  <GitCompare className="w-4 h-4 text-[#5BA4A8]" /> Survey Schema & Metric Comparison
                </h2>
                <div className="flex items-center gap-2">
                  <select
                    value={compareSurveyId}
                    onChange={(e) => setCompareSurveyId(e.target.value)}
                    className="terrain-input rounded-xl px-3 py-1.5 text-xs"
                  >
                    <option value="">Compare with...</option>
                    {surveys.filter((s) => s.id !== selectedSurveyId).map((s) => (
                      <option key={s.id} value={s.id}>{s.title}</option>
                    ))}
                  </select>
                  <button type="button" onClick={handleCompare} className="terrain-btn-secondary px-3 py-1.5 rounded-xl text-xs">
                    Compare
                  </button>
                </div>
              </div>
              {comparison && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2">
                  <div className="p-3 rounded-xl bg-[#101916] border border-[#2C3E34]/60">
                    <div className="font-bold text-[#F4F1EA]">{comparison.survey_a.title}</div>
                    <div className="text-[#A7B5AB] mt-1">
                      Responses: {comparison.survey_a.summary.total_responses} ({comparison.survey_a.summary.completion_rate_percent}%)
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#101916] border border-[#2C3E34]/60">
                    <div className="font-bold text-[#F4F1EA]">{comparison.survey_b.title}</div>
                    <div className="text-[#A7B5AB] mt-1">
                      Responses: {comparison.survey_b.summary.total_responses} ({comparison.survey_b.summary.completion_rate_percent}%)
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
