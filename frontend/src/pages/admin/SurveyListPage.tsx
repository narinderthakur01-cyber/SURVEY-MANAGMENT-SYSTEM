import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../lib/api';
import { Survey, SurveyPublicLink } from '../../types/survey';
import { useAuthStore } from '../../store/authStore';
import {
  FileText,
  Plus,
  Search,
  ExternalLink,
  Edit3,
  Copy,
  Check,
  Globe,
  Loader2,
  Calendar,
  Layers,
  Sparkles,
  AlertCircle,
  Archive,
  RotateCcw,
  Trash2,
} from 'lucide-react';

export const SurveyListPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const isAdmin = user?.role?.name === 'ADMIN';
  const surveyBasePath = user?.role?.name === 'SUPERVISOR' ? '/supervisor/surveys' : '/admin/surveys';
  const canAuthor = isAdmin || Boolean(user?.can_create_surveys);

  const [surveys, setSurveys] = useState<Survey[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'PUBLISHED' | 'DRAFT'>('ALL');
  const [showArchived, setShowArchived] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Survey | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // New survey modal state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Public link modal state
  const [selectedSurveyForLink, setSelectedSurveyForLink] = useState<Survey | null>(null);
  const [customSlug, setCustomSlug] = useState('');
  const [publicLinkResult, setPublicLinkResult] = useState<SurveyPublicLink | null>(null);
  const [isGeneratingLink, setIsGeneratingLink] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const fetchSurveys = async () => {
    try {
      setIsLoading(true);
      const res = await api.get<Survey[]>(`/surveys?include_archived=${showArchived}`);
      setSurveys(res.data);
    } catch (err: any) {
      console.error('Failed to fetch surveys', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSurveys();
  }, [showArchived]);

  const handleDuplicateSurvey = async (surveyId: string) => {
    await api.post(`/surveys/${surveyId}/duplicate`);
    await fetchSurveys();
  };

  const handleToggleArchive = async (survey: Survey) => {
    await api.post(`/surveys/${survey.id}/${survey.is_archived ? 'restore' : 'archive'}`);
    await fetchSurveys();
  };

  const handleCreateSurvey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      setCreateError('Survey title is required');
      return;
    }

    try {
      setIsCreating(true);
      setCreateError(null);
      const res = await api.post<Survey>('/surveys', {
        title: newTitle.trim(),
        description: newDescription.trim() || undefined,
      });

      setIsCreateModalOpen(false);
      setNewTitle('');
      setNewDescription('');
      navigate(`${surveyBasePath}/${res.data.id}/builder`);
    } catch (err: any) {
      setCreateError(err.response?.data?.detail || 'Failed to create survey');
    } finally {
      setIsCreating(false);
    }
  };

  const handleGeneratePublicLink = async () => {
    if (!selectedSurveyForLink?.latest_version) return;

    try {
      setIsGeneratingLink(true);
      setLinkError(null);
      const versionId = selectedSurveyForLink.latest_version.id;
      const res = await api.post<SurveyPublicLink>(`/surveys/versions/${versionId}/public-link`, {
        version_id: versionId,
        custom_slug: customSlug.trim() || undefined,
      });
      setPublicLinkResult(res.data);
    } catch (err: any) {
      setLinkError(err.response?.data?.detail || 'Failed to generate public link');
    } finally {
      setIsGeneratingLink(false);
    }
  };

  const copyToClipboard = (slug: string) => {
    const fullUrl = `${window.location.origin}/s/${slug}`;
    navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleConfirmDeleteDraft = async () => {
    if (!deleteTarget) return;
    try {
      setIsDeleting(true);
      setDeleteError(null);
      await api.delete(`/surveys/${deleteTarget.id}`);
      setSurveys((prev) => prev.filter((s) => s.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err: any) {
      setDeleteError(err.response?.data?.detail || 'Failed to delete draft survey.');
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredSurveys = surveys.filter((s) => {
    const matchesSearch =
      s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.description && s.description.toLowerCase().includes(searchQuery.toLowerCase()));

    const latestStatus = s.latest_version?.status || (s.versions[0]?.status as any);
    const matchesStatus =
      filterStatus === 'ALL' ||
      (filterStatus === 'PUBLISHED' && latestStatus === 'PUBLISHED') ||
      (filterStatus === 'DRAFT' && latestStatus === 'DRAFT');

    return matchesSearch && matchesStatus;
  });

  const publishedCount = surveys.filter((s) => s.latest_version?.status === 'PUBLISHED' || s.versions[0]?.status === 'PUBLISHED').length;
  const draftCount = surveys.length - publishedCount;

  return (
    <div className="space-y-6">
      {/* 1. Header and Quick Stats */}
      <div className="terrain-card rounded-2xl p-6 border border-[#2C3E34]/60">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-[#BCE378]/20 text-[#BCE378] border border-[#BCE378]/40 mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#BCE378]" />
              <span>Survey Instrument Repository</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-serif font-bold text-[#F4F1EA] tracking-tight">
              Survey Management & Authoring
            </h1>
            <p className="text-xs font-mono text-[#A7B5AB] mt-1">
              Dynamic survey forms &bull; Immutable cryptographic versions &bull; Public respondent channels
            </p>
          </div>

          {canAuthor && (
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="terrain-btn-primary inline-flex items-center px-4 py-2.5 text-xs rounded-xl shadow-md shrink-0"
            >
              <Plus className="w-4 h-4 mr-1.5" />
              <span>Create Survey</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="terrain-card p-5 rounded-2xl border border-[#2C3E34]/60 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#A7B5AB]">Total Instruments</p>
            <p className="text-2xl font-bold font-mono text-[#F4F1EA] mt-1">{surveys.length}</p>
          </div>
          <div className="p-3 bg-[#14201C] text-[#5BA4A8] rounded-xl border border-[#2C3E34]">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        <div className="terrain-card p-5 rounded-2xl border border-[#2C3E34]/60 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#A7B5AB]">Published & Active</p>
            <p className="text-2xl font-bold font-mono text-[#3EB870] mt-1">{publishedCount}</p>
          </div>
          <div className="p-3 bg-[#14201C] text-[#3EB870] rounded-xl border border-[#2C3E34]">
            <Sparkles className="w-5 h-5" />
          </div>
        </div>

        <div className="terrain-card p-5 rounded-2xl border border-[#2C3E34]/60 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#A7B5AB]">Draft Revisions</p>
            <p className="text-2xl font-bold font-mono text-[#E59F3B] mt-1">{draftCount}</p>
          </div>
          <div className="p-3 bg-[#14201C] text-[#E59F3B] rounded-xl border border-[#2C3E34]">
            <Edit3 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 3. Filter and Search Bar */}
      <div className="terrain-card p-4 rounded-2xl border border-[#2C3E34]/60 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#A7B5AB] absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="text"
            placeholder="Search instruments..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 terrain-input rounded-xl text-xs font-mono"
          />
        </div>

        <div className="flex items-center space-x-2 w-full sm:w-auto font-mono text-xs">
          <span className="text-[#A7B5AB] text-xs">Filter:</span>
          {(['ALL', 'PUBLISHED', 'DRAFT'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilterStatus(status)}
              className={`px-3 py-1.5 rounded-xl font-semibold transition-colors ${
                filterStatus === status
                  ? 'bg-[#BCE378] text-[#0C1311] shadow-md font-bold'
                  : 'terrain-btn-secondary'
              }`}
            >
              {status}
            </button>
          ))}
          <label className="flex items-center gap-1.5 text-[#A7B5AB] ml-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
            />
            <span>Archived</span>
          </label>
        </div>
      </div>

      {/* 4. Survey List */}
      {isLoading ? (
        <div className="terrain-card rounded-2xl p-12 text-center border border-[#2C3E34]/60">
          <Loader2 className="w-7 h-7 text-[#BCE378] animate-spin mx-auto mb-3" />
          <p className="text-xs font-mono text-[#A7B5AB]">Loading surveys...</p>
        </div>
      ) : filteredSurveys.length === 0 ? (
        <div className="terrain-card rounded-2xl p-12 text-center border border-[#2C3E34]/60">
          <FileText className="w-10 h-10 text-[#A7B5AB]/40 mx-auto mb-3" />
          <h3 className="text-sm font-bold font-mono text-[#F4F1EA]">No surveys found</h3>
          <p className="text-xs font-mono text-[#A7B5AB] mt-1 max-w-sm mx-auto">
            {searchQuery
              ? 'No instruments match your search criteria.'
              : 'Create your first survey instrument to begin collecting field telemetry.'}
          </p>
          {isAdmin && !searchQuery && (
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="mt-4 terrain-btn-primary inline-flex items-center px-4 py-2 text-xs rounded-xl shadow-md"
            >
              <Plus className="w-3.5 h-3.5 mr-1.5" />
              <span>Create Survey Now</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredSurveys.map((survey) => {
            const latestV = survey.latest_version || survey.versions[0];
            const isPublished = latestV?.status === 'PUBLISHED';
            const versionNum = latestV?.version_number || 1;

            return (
              <div
                key={survey.id}
                className="terrain-card rounded-2xl border border-[#2C3E34]/60 shadow-lg flex flex-col justify-between overflow-hidden"
              >
                <div className="p-5 font-mono">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                        isPublished
                          ? 'bg-[#3EB870]/20 text-[#3EB870] border-[#3EB870]/40'
                          : 'bg-[#E59F3B]/20 text-[#E59F3B] border-[#E59F3B]/40'
                      }`}
                    >
                      {isPublished ? '● Published' : '○ Draft'}
                    </span>
                    <span className="text-[10px] text-[#A7B5AB] bg-[#14201C] px-2 py-0.5 rounded border border-[#2C3E34]">
                      v{versionNum}
                    </span>
                  </div>

                  <h3 className="font-bold text-[#F4F1EA] text-base line-clamp-1">{survey.title}</h3>
                  <p className="text-xs text-[#A7B5AB] mt-1 line-clamp-2 min-h-[32px]">
                    {survey.description || 'No description provided.'}
                  </p>

                  <div className="mt-4 pt-3 border-t border-[#2C3E34]/60 flex items-center justify-between text-xs text-[#6F8276]">
                    <span className="flex items-center">
                      <Calendar className="w-3.5 h-3.5 mr-1 text-[#BCE378]" />
                      {new Date(survey.created_at).toLocaleDateString()}
                    </span>
                    <span>{survey.versions?.length || 1} revision(s)</span>
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="bg-[#101916]/80 px-5 py-3 border-t border-[#2C3E34]/60 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                  {canAuthor ? (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => navigate(`${surveyBasePath}/${survey.id}/builder`)}
                        className="inline-flex items-center text-xs font-semibold text-[#BCE378] hover:text-[#CFEFA0] transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5 mr-1" />
                        Studio
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateSurvey(survey.id)}
                        className="inline-flex items-center text-xs text-[#A7B5AB] hover:text-[#F4F1EA]"
                        title="Duplicate Survey"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleArchive(survey)}
                        className="inline-flex items-center text-xs text-[#A7B5AB] hover:text-[#E59F3B]"
                        title={survey.is_archived ? 'Restore Survey' : 'Archive Survey'}
                      >
                        {survey.is_archived ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                      </button>
                      {!isPublished && (
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setDeleteTarget(survey);
                          }}
                          className="inline-flex items-center text-xs text-[#A7B5AB] hover:text-rose-400"
                          title="Delete Draft Survey"
                          aria-label={`Delete draft survey ${survey.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs text-[#6F8276]">View Only</span>
                  )}

                  {isPublished && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSurveyForLink(survey);
                        setPublicLinkResult(null);
                        setLinkError(null);
                        setCustomSlug('');
                      }}
                      className="inline-flex items-center text-xs font-semibold text-[#5BA4A8] hover:text-[#BCE378] transition-colors"
                    >
                      <Globe className="w-3.5 h-3.5 mr-1" />
                      Public Link
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Create Survey */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="terrain-card-elevated rounded-2xl max-w-md w-full p-6 animate-fadeInUp font-mono">
            <h2 className="text-base font-bold text-[#F4F1EA] mb-1">Create Survey Instrument</h2>
            <p className="text-xs text-[#A7B5AB] mb-4">
              Enter title and details. You will be directed to the visual builder to add sections and questions.
            </p>

            {createError && (
              <div className="mb-4 p-3 bg-rose-950/40 border border-rose-800 rounded-xl text-xs text-rose-300 flex items-center">
                <AlertCircle className="w-4 h-4 mr-1.5 shrink-0" />
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateSurvey} className="space-y-4">
              <div>
                <label className="block text-xs text-[#A7B5AB] mb-1">
                  Survey Title <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Household Demographics Survey"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-3 py-2 terrain-input rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block text-xs text-[#A7B5AB] mb-1">Description</label>
                <textarea
                  rows={3}
                  placeholder="Operational context or instructions..."
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="w-full px-3 py-2 terrain-input rounded-xl text-xs"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-[#2C3E34]/60">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="terrain-btn-secondary px-4 py-2 rounded-xl text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="terrain-btn-primary px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
                >
                  {isCreating ? 'Creating...' : 'Launch Studio'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Public Respondent Link */}
      {selectedSurveyForLink && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="terrain-card-elevated rounded-2xl max-w-lg w-full p-6 animate-fadeInUp font-mono">
            <h2 className="text-base font-bold text-[#F4F1EA] mb-1 flex items-center">
              <Globe className="w-4 h-4 text-[#BCE378] mr-2" />
              Public Respondent Link
            </h2>
            <p className="text-xs text-[#A7B5AB] mb-4">
              Instrument: <strong>{selectedSurveyForLink.title}</strong> (v
              {selectedSurveyForLink.latest_version?.version_number || 1})
            </p>

            {linkError && (
              <div className="mb-4 p-3 bg-rose-950/40 border border-rose-800 rounded-xl text-xs text-rose-300 flex items-center">
                <AlertCircle className="w-4 h-4 mr-1.5 shrink-0" />
                {linkError}
              </div>
            )}

            {publicLinkResult ? (
              <div className="space-y-4">
                <div className="p-3 bg-[#3EB870]/15 border border-[#3EB870]/40 rounded-xl text-[#3EB870] text-xs">
                  <p className="font-semibold mb-0.5">Public Link Live</p>
                  <p className="text-[#A7B5AB]">Respondents can submit survey records at this secure URL.</p>
                </div>

                <div>
                  <label className="block text-xs text-[#A7B5AB] mb-1">Public Survey URL</label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="text"
                      readOnly
                      value={`${window.location.origin}/s/${publicLinkResult.slug}`}
                      className="w-full px-3 py-2 terrain-input rounded-xl text-xs font-mono text-[#F4F1EA]"
                    />
                    <button
                      type="button"
                      onClick={() => copyToClipboard(publicLinkResult.slug)}
                      className="p-2 terrain-btn-secondary rounded-xl text-xs flex items-center"
                      title="Copy URL"
                    >
                      {copied ? <Check className="w-4 h-4 text-[#3EB870]" /> : <Copy className="w-4 h-4 text-[#A7B5AB]" />}
                    </button>
                    <a
                      href={`/s/${publicLinkResult.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 terrain-btn-secondary rounded-xl text-[#A7B5AB] hover:text-[#F4F1EA]"
                      title="Open in new tab"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedSurveyForLink(null)}
                    className="terrain-btn-secondary px-4 py-2 rounded-xl text-xs font-semibold"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-[#A7B5AB] mb-1">
                    Custom URL Slug (Optional)
                  </label>
                  <div className="flex items-center">
                    <span className="text-xs text-[#6F8276] bg-[#14201C] px-3 py-2 border border-r-0 border-[#2C3E34] rounded-l-xl">
                      /s/
                    </span>
                    <input
                      type="text"
                      placeholder="e.g. census-2026"
                      value={customSlug}
                      onChange={(e) => setCustomSlug(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))}
                      className="w-full px-3 py-2 terrain-input rounded-r-xl text-xs"
                    />
                  </div>
                </div>

                <div className="flex justify-end space-x-2 pt-3 border-t border-[#2C3E34]/60">
                  <button
                    type="button"
                    onClick={() => setSelectedSurveyForLink(null)}
                    className="terrain-btn-secondary px-4 py-2 rounded-xl text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleGeneratePublicLink}
                    disabled={isGeneratingLink}
                    className="terrain-btn-primary px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
                  >
                    {isGeneratingLink ? 'Generating...' : 'Activate Link'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Draft Survey Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Delete draft survey"
        >
          <div className="terrain-card-elevated rounded-2xl w-full max-w-md p-6 border border-[var(--color-border-default)] font-terrain-mono">
            <h3 className="text-base font-bold text-[var(--color-text-primary)] mb-2">
              Delete Draft Survey?
            </h3>
            <p className="text-xs text-[var(--color-text-secondary)] mb-4">
              Permanently remove <strong className="text-[var(--color-text-primary)]">{deleteTarget.title}</strong>? This only works for unreferenced drafts and cannot be undone.
            </p>
            {deleteError && (
              <div className="mb-4 p-3 rounded-xl bg-[var(--status-error-bg)] border border-[var(--status-error-border)] text-xs text-[var(--status-error)]">
                {deleteError}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="terrain-btn-secondary px-4 py-2 rounded-xl text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteDraft}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50"
              >
                {isDeleting ? 'Deleting...' : 'Delete Draft'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
