import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../lib/api';
import { Task, TaskPriority, TaskStatus } from '../../types/task';
import { useAuthStore } from '../../store/authStore';
import { getOfflineQueue, syncOfflineQueue, QueuedOfflineSubmission } from '../../lib/offlineQueue';
import {
  ClipboardCheck,
  Clock,
  Play,
  HelpCircle,
  Flag,
  MapPin,
  Calendar,
  Send,
  Loader2,
  X,
  FileText,
  WifiOff,
  RefreshCw,
  Route,
} from 'lucide-react';

export const WorkerTaskDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'ALL' | 'ASSIGNED' | 'ACTIVE' | 'COMPLETED'>('ALL');

  // Reject Modal State
  const [rejectingTask, setRejectingTask] = useState<Task | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);

  // Assistance Modal State
  const [assistanceTask, setAssistanceTask] = useState<Task | null>(null);
  const [assistanceMessage, setAssistanceMessage] = useState('');
  const [isSendingAssistance, setIsSendingAssistance] = useState(false);

  // Issue Modal State
  const [issueTask, setIssueTask] = useState<Task | null>(null);
  const [issueType, setIssueType] = useState('ACCESS_DENIED');
  const [issueDescription, setIssueDescription] = useState('');
  const [isReportingIssue, setIsReportingIssue] = useState(false);

  // Completed Responses Modal State
  const [viewingResponsesTask, setViewingResponsesTask] = useState<Task | null>(null);

  // Offline Queue & Route Plan State
  const [offlineQueue, setOfflineQueue] = useState<QueuedOfflineSubmission[]>(() => getOfflineQueue());
  const [isSyncingOffline, setIsSyncingOffline] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [routePlan, setRoutePlan] = useState<any>(null);
  const [isLoadingRoute, setIsLoadingRoute] = useState(false);

  const handleSyncOffline = async () => {
    setIsSyncingOffline(true);
    setSyncMessage(null);
    try {
      const res = await syncOfflineQueue();
      setOfflineQueue(res.remaining);
      setSyncMessage(`Synced ${res.synced}, failed ${res.failed}, conflicts ${res.conflicts}.`);
      await fetchWorkerTasks();
    } catch {
      setSyncMessage('Offline sync failed — queued submissions preserved safely.');
    } finally {
      setIsSyncingOffline(false);
    }
  };

  const handleLoadRoutePlan = async () => {
    setIsLoadingRoute(true);
    try {
      const res = await api.get('/workforce/route-plan');
      setRoutePlan(res.data);
    } finally {
      setIsLoadingRoute(false);
    }
  };

  const fetchWorkerTasks = async () => {
    try {
      setIsLoading(true);
      const res = await api.get<Task[]>('/tasks');
      setTasks(res.data);
    } catch (err: any) {
      console.error('Failed to load worker tasks', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchWorkerTasks();
  }, []);

  const handleAcceptTask = async (taskId: string) => {
    try {
      await api.post(`/tasks/${taskId}/accept`);
      await fetchWorkerTasks();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to accept task');
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingTask || !rejectionReason.trim()) return;

    try {
      setIsRejecting(true);
      await api.post(`/tasks/${rejectingTask.id}/reject`, {
        rejection_reason: rejectionReason.trim(),
      });
      setRejectingTask(null);
      setRejectionReason('');
      await fetchWorkerTasks();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to reject task');
    } finally {
      setIsRejecting(false);
    }
  };

  const handleSendAssistance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assistanceTask || !assistanceMessage.trim()) return;

    try {
      setIsSendingAssistance(true);
      await api.post(`/tasks/${assistanceTask.id}/assistance`, {
        message: assistanceMessage.trim(),
      });
      setAssistanceTask(null);
      setAssistanceMessage('');
      await fetchWorkerTasks();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to send assistance request');
    } finally {
      setIsSendingAssistance(false);
    }
  };

  const handleReportIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueTask || !issueDescription.trim()) return;

    try {
      setIsReportingIssue(true);
      await api.post(`/tasks/${issueTask.id}/issues`, {
        issue_type: issueType,
        description: issueDescription.trim(),
      });
      setIssueTask(null);
      setIssueDescription('');
      await fetchWorkerTasks();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to report issue');
    } finally {
      setIsReportingIssue(false);
    }
  };

  const getStatusBadge = (status: TaskStatus) => {
    switch (status) {
      case 'ASSIGNED':
        return 'bg-[#5BA4A8]/20 text-[#5BA4A8] border-[#5BA4A8]/40';
      case 'ACCEPTED':
        return 'bg-[#BCE378]/20 text-[#BCE378] border-[#BCE378]/40';
      case 'IN_PROGRESS':
        return 'bg-[#E59F3B]/20 text-[#E59F3B] border-[#E59F3B]/40';
      case 'COMPLETED':
        return 'bg-[#3EB870]/20 text-[#3EB870] border-[#3EB870]/40';
      case 'REJECTED':
        return 'bg-rose-950/40 text-rose-300 border-rose-800/60';
      default:
        return 'bg-[#14201C] text-[#A7B5AB] border-[#2C3E34]';
    }
  };

  const getPriorityBadge = (p: TaskPriority) => {
    switch (p) {
      case 'URGENT':
        return 'text-rose-400 bg-rose-950/30 border-rose-800/50';
      case 'HIGH':
        return 'text-[#E59F3B] bg-[#E59F3B]/10 border-[#E59F3B]/30';
      case 'MEDIUM':
        return 'text-[#5BA4A8] bg-[#5BA4A8]/10 border-[#5BA4A8]/30';
      case 'LOW':
        return 'text-[#A7B5AB] bg-[#14201C] border-[#2C3E34]';
    }
  };

  const assignedCount = tasks.filter((t) => t.status === 'ASSIGNED').length;
  const activeCount = tasks.filter((t) => ['ACCEPTED', 'IN_PROGRESS'].includes(t.status)).length;
  const completedCount = tasks.filter((t) => t.status === 'COMPLETED').length;

  const filteredTasks = tasks.filter((t) => {
    if (activeTab === 'ASSIGNED') return t.status === 'ASSIGNED';
    if (activeTab === 'ACTIVE') return ['ACCEPTED', 'IN_PROGRESS'].includes(t.status);
    if (activeTab === 'COMPLETED') return t.status === 'COMPLETED';
    return true;
  });

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="terrain-card rounded-2xl p-6 border border-[#2C3E34]/60">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-[#D4B483]/20 text-[#D4B483] border border-[#D4B483]/40 mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4B483]" />
              <span>Field Operator Portal</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-serif font-bold text-[#F4F1EA] tracking-tight">
              Welcome, {user?.full_name || 'Field Operator'}
            </h1>
            <p className="text-xs font-mono text-[#A7B5AB] mt-1">
              Active Survey Assignments &bull; Field Telemetry &bull; Supervisor Sync
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <button
              type="button"
              onClick={handleLoadRoutePlan}
              disabled={isLoadingRoute}
              className="terrain-btn-secondary px-3 py-2 rounded-xl inline-flex items-center gap-1.5"
            >
              <Route className="w-3.5 h-3.5 text-[#BCE378]" />
              {isLoadingRoute ? 'Planning...' : 'Suggested Route'}
            </button>
            <div className="flex items-center gap-2 text-[#A7B5AB] bg-[#14201C]/80 border border-[#2C3E34] px-3.5 py-2 rounded-xl">
              <span>Assignments:</span>
              <span className="font-bold text-[#BCE378]">{tasks.length} Total</span>
            </div>
          </div>
        </div>
      </div>

      {/* Offline Queue Bar */}
      {(offlineQueue.length > 0 || syncMessage) && (
        <div className="terrain-card rounded-2xl p-4 border border-[#E59F3B]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono">
          <div className="flex items-center gap-2 text-[#E59F3B]">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              {offlineQueue.length > 0
                ? `${offlineQueue.length} offline submission(s) queued safely for sync.`
                : syncMessage}
            </span>
          </div>
          {offlineQueue.length > 0 && (
            <button
              type="button"
              onClick={handleSyncOffline}
              disabled={isSyncingOffline}
              className="terrain-btn-primary px-3.5 py-1.5 rounded-xl text-xs inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingOffline ? 'animate-spin' : ''}`} />
              {isSyncingOffline ? 'Syncing...' : 'Sync Now'}
            </button>
          )}
        </div>
      )}

      {/* Route Plan Panel */}
      {routePlan && (
        <div className="terrain-card rounded-2xl p-5 border border-[#5BA4A8]/50 space-y-3 text-xs font-mono">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#F4F1EA] flex items-center gap-2">
              <Route className="w-4 h-4 text-[#5BA4A8]" />
              Suggested Visit Order ({routePlan.total_estimated_km} km est.)
            </span>
            <button type="button" onClick={() => setRoutePlan(null)} className="text-[#A7B5AB] hover:text-[#F4F1EA]">
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[11px] text-[#A7B5AB]">{routePlan.note}</p>
          {routePlan.stops?.length > 0 && (
            <div className="space-y-1.5">
              {routePlan.stops.map((s: any) => (
                <div key={s.task_id} className="p-2.5 rounded-xl bg-[#101916] border border-[#2C3E34]/60 flex items-center justify-between">
                  <span className="text-[#F4F1EA]">#{s.stop_order} {s.title} ({s.location_name || 'Target'})</span>
                  <span className="text-[#BCE378]">{s.distance_from_previous_km} km</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          onClick={() => setActiveTab('ASSIGNED')}
          className={`p-5 rounded-2xl border transition-all cursor-pointer terrain-card ${
            activeTab === 'ASSIGNED'
              ? 'border-[#5BA4A8] bg-[#5BA4A8]/10'
              : 'border-[#2C3E34]/60'
          }`}
        >
          <p className="text-xs font-mono text-[#5BA4A8] uppercase tracking-wider">
            Pending Acceptance
          </p>
          <p className="text-2xl font-bold font-mono text-[#F4F1EA] mt-1">{assignedCount}</p>
        </div>

        <div
          onClick={() => setActiveTab('ACTIVE')}
          className={`p-5 rounded-2xl border transition-all cursor-pointer terrain-card ${
            activeTab === 'ACTIVE'
              ? 'border-[#E59F3B] bg-[#E59F3B]/10'
              : 'border-[#2C3E34]/60'
          }`}
        >
          <p className="text-xs font-mono text-[#E59F3B] uppercase tracking-wider">
            Ready / In Progress
          </p>
          <p className="text-2xl font-bold font-mono text-[#F4F1EA] mt-1">{activeCount}</p>
        </div>

        <div
          onClick={() => setActiveTab('COMPLETED')}
          className={`p-5 rounded-2xl border transition-all cursor-pointer terrain-card ${
            activeTab === 'COMPLETED'
              ? 'border-[#3EB870] bg-[#3EB870]/10'
              : 'border-[#2C3E34]/60'
          }`}
        >
          <p className="text-xs font-mono text-[#3EB870] uppercase tracking-wider">
            Completed Surveys
          </p>
          <p className="text-2xl font-bold font-mono text-[#3EB870] mt-1">{completedCount}</p>
        </div>
      </div>

      {/* 3. Filter Tabs */}
      <div className="flex items-center space-x-2 border-b border-[#2C3E34]/60 pb-3 overflow-x-auto">
        {(
          [
            { key: 'ALL', label: `All Tasks (${tasks.length})` },
            { key: 'ASSIGNED', label: `New Assignments (${assignedCount})` },
            { key: 'ACTIVE', label: `In Progress (${activeCount})` },
            { key: 'COMPLETED', label: `Completed (${completedCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-mono font-semibold transition-colors shrink-0 ${
              activeTab === tab.key
                ? 'bg-[#BCE378] text-[#0C1311] shadow-md font-bold'
                : 'terrain-btn-secondary'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 4. Task List */}
      {isLoading ? (
        <div className="terrain-card rounded-2xl p-12 text-center border border-[#2C3E34]/60">
          <Loader2 className="w-7 h-7 text-[#BCE378] animate-spin mx-auto mb-3" />
          <p className="text-xs font-mono text-[#A7B5AB]">Loading field assignments...</p>
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="terrain-card rounded-2xl p-12 text-center border border-[#2C3E34]/60">
          <ClipboardCheck className="w-10 h-10 text-[#A7B5AB]/40 mx-auto mb-3" />
          <h3 className="text-sm font-bold font-mono text-[#F4F1EA]">No tasks in this view</h3>
          <p className="text-xs font-mono text-[#A7B5AB] mt-1">
            {activeTab === 'ASSIGNED'
              ? 'You have addressed all pending task assignments.'
              : 'No field tasks currently logged under this category.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredTasks.map((t) => (
            <div
              key={t.id}
              className="terrain-card rounded-2xl border border-[#2C3E34]/60 shadow-lg flex flex-col justify-between overflow-hidden"
            >
              <div className="p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold border ${getStatusBadge(
                      t.status
                    )}`}
                  >
                    ● {t.status}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase border ${getPriorityBadge(
                      t.priority
                    )}`}
                  >
                    {t.priority}
                  </span>
                </div>

                <div>
                  <h3 className="font-bold font-mono text-[#F4F1EA] text-base">{t.title}</h3>
                  {t.description && (
                    <p className="text-xs font-mono text-[#A7B5AB] mt-1 line-clamp-2">{t.description}</p>
                  )}
                </div>

                <div className="p-3 bg-[#101916]/80 rounded-xl border border-[#2C3E34]/60 text-xs font-mono space-y-1.5">
                  <div className="flex items-center justify-between text-[#F4F1EA]">
                    <span className="font-semibold truncate">Instrument: {t.survey_title || 'Survey'}</span>
                    <span className="text-[#A7B5AB]">v{t.version_number || 1}</span>
                  </div>
                  {t.location_name && (
                    <div className="flex items-center text-[#A7B5AB]">
                      <MapPin className="w-3.5 h-3.5 mr-1.5 shrink-0 text-[#BCE378]" />
                      <span className="truncate">{t.location_name}</span>
                    </div>
                  )}
                  {t.due_date && (
                    <div className="flex items-center text-[#A7B5AB]">
                      <Calendar className="w-3.5 h-3.5 mr-1.5 shrink-0 text-[#D4B483]" />
                      <span>Due: {new Date(t.due_date).toLocaleDateString()}</span>
                    </div>
                  )}
                </div>

                {/* Supervisor Responses to Worker Assistance */}
                {t.assistance_requests?.map((ar) =>
                  ar.supervisor_response ? (
                    <div
                      key={ar.id}
                      className="p-3 bg-[#3EB870]/15 border border-[#3EB870]/40 rounded-xl text-xs font-mono text-[#3EB870]"
                    >
                      <span className="font-bold block mb-0.5">Supervisor Instruction:</span>
                      {ar.supervisor_response}
                    </div>
                  ) : null
                )}

                {/* Open Assistance Badge */}
                {t.assistance_requests?.some((a) => a.status === 'OPEN') && (
                  <div className="p-2.5 bg-[#E59F3B]/15 border border-[#E59F3B]/30 rounded-xl text-xs font-mono text-[#E59F3B] flex items-center">
                    <Clock className="w-3.5 h-3.5 mr-1.5 shrink-0" />
                    Assistance requested &bull; Awaiting supervisor guidance.
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="bg-[#101916]/80 px-5 py-3.5 border-t border-[#2C3E34]/60 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                {t.status === 'ASSIGNED' && (
                  <div className="flex items-center space-x-2 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => handleAcceptTask(t.id)}
                      className="terrain-btn-primary px-4 py-2 rounded-xl text-xs shadow-md"
                    >
                      Accept Task
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRejectingTask(t);
                        setRejectionReason('');
                      }}
                      className="terrain-btn-secondary px-3 py-2 rounded-xl text-xs font-medium"
                    >
                      Decline
                    </button>
                  </div>
                )}

                {t.status === 'ACCEPTED' && (
                  <button
                    type="button"
                    onClick={() => navigate(`/worker/tasks/${t.id}/execute`)}
                    className="terrain-btn-primary inline-flex items-center px-4 py-2 text-xs rounded-xl shadow-md"
                  >
                    <Play className="w-3.5 h-3.5 mr-1.5" />
                    Begin Survey
                  </button>
                )}

                {t.status === 'IN_PROGRESS' && (
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => navigate(`/worker/tasks/${t.id}/execute`)}
                      className="terrain-btn-primary inline-flex items-center px-4 py-2 text-xs rounded-xl shadow-md"
                    >
                      <Play className="w-3.5 h-3.5 mr-1.5" />
                      Resume Survey
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAssistanceTask(t);
                        setAssistanceMessage('');
                      }}
                      className="p-2 border border-[#2C3E34] hover:border-[#E59F3B] bg-[#14201C] rounded-xl text-[#E59F3B] transition-colors"
                      title="Request Assistance"
                    >
                      <HelpCircle className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIssueTask(t);
                        setIssueDescription('');
                      }}
                      className="p-2 border border-[#2C3E34] hover:border-rose-400 bg-[#14201C] rounded-xl text-rose-400 transition-colors"
                      title="Report Field Issue"
                    >
                      <Flag className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {t.status === 'COMPLETED' && (
                  <button
                    type="button"
                    onClick={() => setViewingResponsesTask(t)}
                    className="terrain-btn-secondary inline-flex items-center px-3.5 py-1.5 rounded-xl text-xs font-semibold"
                  >
                    <FileText className="w-3.5 h-3.5 mr-1.5 text-[#BCE378]" />
                    View Submission
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: Decline Task */}
      {rejectingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="terrain-card-elevated rounded-2xl max-w-md w-full p-6 animate-fadeInUp font-mono">
            <h2 className="text-base font-bold text-[#F4F1EA] mb-1">Decline Assignment</h2>
            <p className="text-xs text-[#A7B5AB] mb-4">
              Please state why you cannot accept <strong>{rejectingTask.title}</strong> for reassignment.
            </p>

            <form onSubmit={handleConfirmReject} className="space-y-4">
              <div>
                <label className="block text-xs text-[#A7B5AB] mb-1">
                  Reason for Decline <span className="text-rose-400">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="e.g. In transit on concurrent assignment..."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  className="w-full px-3 py-2 terrain-input rounded-xl text-xs"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-[#2C3E34]/60">
                <button
                  type="button"
                  onClick={() => setRejectingTask(null)}
                  className="terrain-btn-secondary px-4 py-2 rounded-xl text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isRejecting}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold disabled:opacity-50 transition-colors"
                >
                  {isRejecting ? 'Submitting...' : 'Confirm Decline'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Request Worker Assistance */}
      {assistanceTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="terrain-card-elevated rounded-2xl max-w-md w-full p-6 animate-fadeInUp font-mono">
            <h2 className="text-base font-bold text-[#F4F1EA] mb-1 flex items-center">
              <HelpCircle className="w-5 h-5 text-[#E59F3B] mr-2" />
              Request Supervisor Guidance
            </h2>
            <p className="text-xs text-[#A7B5AB] mb-4">
              Assignment: <strong>{assistanceTask.title}</strong>
            </p>

            <form onSubmit={handleSendAssistance} className="space-y-4">
              <div>
                <label className="block text-xs text-[#A7B5AB] mb-1">
                  Assistance Details <span className="text-rose-400">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="e.g. Cannot locate dwelling entrance / Require authorization pass..."
                  value={assistanceMessage}
                  onChange={(e) => setAssistanceMessage(e.target.value)}
                  className="w-full px-3 py-2 terrain-input rounded-xl text-xs"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-[#2C3E34]/60">
                <button
                  type="button"
                  onClick={() => setAssistanceTask(null)}
                  className="terrain-btn-secondary px-4 py-2 rounded-xl text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSendingAssistance}
                  className="terrain-btn-primary px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-50 flex items-center"
                >
                  <Send className="w-3.5 h-3.5 mr-1.5" />
                  {isSendingAssistance ? 'Sending...' : 'Send Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Report Field Issue */}
      {issueTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="terrain-card-elevated rounded-2xl max-w-md w-full p-6 animate-fadeInUp font-mono">
            <h2 className="text-base font-bold text-[#F4F1EA] mb-1 flex items-center">
              <Flag className="w-5 h-5 text-rose-400 mr-2" />
              Report Field Impediment
            </h2>
            <p className="text-xs text-[#A7B5AB] mb-4">
              Assignment: <strong>{issueTask.title}</strong>
            </p>

            <form onSubmit={handleReportIssue} className="space-y-4">
              <div>
                <label className="block text-xs text-[#A7B5AB] mb-1">Issue Category</label>
                <select
                  value={issueType}
                  onChange={(e) => setIssueType(e.target.value)}
                  className="w-full px-3 py-2 terrain-input rounded-xl text-xs"
                >
                  <option value="ACCESS_DENIED">Access Denied / Restricted Entry</option>
                  <option value="RESPONDENT_REFUSED">Respondent Refused to Participate</option>
                  <option value="SAFETY_CONCERN">Safety or Weather Hazard</option>
                  <option value="DEVICE_MALFUNCTION">Hardware / GPS Malfunction</option>
                  <option value="OTHER">Other Field Issue</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#A7B5AB] mb-1">
                  Description <span className="text-rose-400">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Incident details or impediment notes..."
                  value={issueDescription}
                  onChange={(e) => setIssueDescription(e.target.value)}
                  className="w-full px-3 py-2 terrain-input rounded-xl text-xs"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-[#2C3E34]/60">
                <button
                  type="button"
                  onClick={() => setIssueTask(null)}
                  className="terrain-btn-secondary px-4 py-2 rounded-xl text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isReportingIssue}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold disabled:opacity-50 transition-colors"
                >
                  {isReportingIssue ? 'Filing Issue...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: View Completed Responses */}
      {viewingResponsesTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="terrain-card-elevated rounded-2xl max-w-2xl w-full p-6 space-y-4 animate-fadeInUp font-mono">
            <div className="flex items-center justify-between pb-3 border-b border-[#2C3E34]/60">
              <h2 className="text-sm font-bold text-[#F4F1EA]">
                Survey Submission &bull; {viewingResponsesTask.title}
              </h2>
              <button
                type="button"
                onClick={() => setViewingResponsesTask(null)}
                className="p-1 text-[#A7B5AB] hover:text-[#F4F1EA] rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#101916] border border-[#2C3E34]/60 rounded-xl p-4 max-h-72 overflow-y-auto">
              <pre className="text-xs font-mono text-[#F4F1EA] whitespace-pre-wrap">
                {JSON.stringify(viewingResponsesTask.survey_response_data, null, 2)}
              </pre>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setViewingResponsesTask(null)}
                className="terrain-btn-secondary px-4 py-2 rounded-xl text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
