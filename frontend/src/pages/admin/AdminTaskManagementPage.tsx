import React, { useEffect, useState } from 'react';
import api, { listAll } from '../../lib/api';
import { Task, TaskCreatePayload, TaskPriority, TaskStatus } from '../../types/task';
import { Survey } from '../../types/survey';
import { Team, User } from '../../types/auth';
import { useAuthStore } from '../../store/authStore';
import {
  ClipboardList,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  UserCheck,
  MapPin,
  Calendar,
  Layers,
  HelpCircle,
  MessageSquare,
  ShieldAlert,
  Loader2,
  X,
  History,
  Send,
  Flag,
} from 'lucide-react';

const isEligibleWorker = (user: User | null | undefined): user is User =>
  user?.is_active === true && user.account_status === 'APPROVED' && user.role?.name === 'WORKER';

export const AdminTaskManagementPage: React.FC = () => {
  const isAdmin = useAuthStore((state) => state.user?.role?.name === 'ADMIN');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [surveys, setSurveys] = useState<Survey[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [allWorkers, setAllWorkers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');

  // Create Task Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [selectedSurveyVersionId, setSelectedSurveyVersionId] = useState('');
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [newPriority, setNewPriority] = useState<TaskPriority>('MEDIUM');
  const [newDueDate, setNewDueDate] = useState('');
  const [newLocationName, setNewLocationName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Detail / Audit Modal State
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  // Assign / Reassign Modal State
  const [taskToAssign, setTaskToAssign] = useState<Task | null>(null);
  const [reassignWorkerId, setReassignWorkerId] = useState('');
  const [reassignNotes, setReassignNotes] = useState('');
  const [isAssigning, setIsAssigning] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);

  // Assistance Response Modal
  const [respondingAssistanceId, setRespondingAssistanceId] = useState<string | null>(null);
  const [supervisorResponseText, setSupervisorResponseText] = useState('');
  const [isRespondingAssistance, setIsRespondingAssistance] = useState(false);

  // Issue Resolution Modal
  const [resolvingIssueId, setResolvingIssueId] = useState<string | null>(null);
  const [resolutionNotesText, setResolutionNotesText] = useState('');
  const [isResolvingIssue, setIsResolvingIssue] = useState(false);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setLoadError(null);
      const [tasksRes, surveysRes, teamsData, workers] = await Promise.all([
        api.get<Task[]>('/tasks'),
        api.get<Survey[]>('/surveys'),
        listAll<Team>('/teams'),
        isAdmin ? listAll<User>('/users?role_name=WORKER') : Promise.resolve([]),
      ]);
      setTasks(tasksRes.data);
      setSurveys(surveysRes.data);
      setTeams(teamsData);
      setAllWorkers(workers.filter(isEligibleWorker));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load tasks and assignment options.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Filter only published surveys for task creation (strictly enforcing version immutability)
  const publishedSurveys = surveys.flatMap((survey) => {
    const version = survey.versions.find((version) => version.status === 'PUBLISHED');
    return version ? [{ survey, version }] : [];
  });

  // Eligible workers for Create Task: team members if team selected, else all active approved workers
  const activeTeam = teams.find((t) => t.id === selectedTeamId);
  const eligibleCreateWorkers: Array<{ id: string; full_name: string; email: string }> = selectedTeamId
    ? (activeTeam?.members || [])
        .map((m) => m.user)
        .filter(isEligibleWorker)
    : allWorkers;

  // Eligible workers for Assign/Reassign modal: task's team members if team_id set, else all active approved workers
  const assignTaskTeam = taskToAssign?.team_id
    ? teams.find((tm) => tm.id === taskToAssign.team_id)
    : undefined;
  const eligibleAssignWorkers: Array<{ id: string; full_name: string; email: string }> = taskToAssign?.team_id
    ? (assignTaskTeam?.members || [])
        .map((m) => m.user)
        .filter(isEligibleWorker)
    : allWorkers;

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !selectedSurveyVersionId || (!isAdmin && !selectedTeamId)) {
      setCreateError('Enter a task title, select a published survey, and select a team if required.');
      return;
    }

    try {
      setIsCreating(true);
      setCreateError(null);

      const payload: TaskCreatePayload = {
        title: newTitle.trim(),
        description: newDescription.trim() || undefined,
        survey_version_id: selectedSurveyVersionId,
        team_id: selectedTeamId || undefined,
        assigned_worker_id: selectedWorkerId || undefined,
        priority: newPriority,
        due_date: newDueDate ? new Date(newDueDate).toISOString() : undefined,
        location_name: newLocationName.trim() || undefined,
      };

      await api.post<Task>('/tasks', payload);
      setIsCreateModalOpen(false);
      setNewTitle('');
      setNewDescription('');
      setSelectedSurveyVersionId('');
      setSelectedTeamId('');
      setSelectedWorkerId('');
      setNewPriority('MEDIUM');
      setNewDueDate('');
      setNewLocationName('');
      await fetchData();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create task');
    } finally {
      setIsCreating(false);
    }
  };

  const handleAssignWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskToAssign || !reassignWorkerId) return;

    try {
      setIsAssigning(true);
      setAssignError(null);
      await api.post<Task>(`/tasks/${taskToAssign.id}/assign`, {
        worker_id: reassignWorkerId,
        notes: reassignNotes.trim() || undefined,
      });
      setTaskToAssign(null);
      setReassignWorkerId('');
      setReassignNotes('');
      await fetchData();
    } catch (err) {
      setAssignError(err instanceof Error ? err.message : 'Failed to assign worker');
    } finally {
      setIsAssigning(false);
    }
  };

  const handleCancelTask = async (taskId: string) => {
    if (!confirm('Are you sure you want to cancel this task?')) return;
    try {
      await api.post(`/tasks/${taskId}/cancel`);
      await fetchData();
      if (selectedTask?.id === taskId) {
        setSelectedTask(null);
      }
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to cancel task');
    }
  };

  const handleResolveAssistance = async (taskId: string, reqId: string) => {
    if (!supervisorResponseText.trim()) return;
    try {
      setIsRespondingAssistance(true);
      const res = await api.post<Task>(`/tasks/${taskId}/assistance/${reqId}/resolve`, {
        supervisor_response: supervisorResponseText.trim(),
      });
      setSelectedTask(res.data);
      setRespondingAssistanceId(null);
      setSupervisorResponseText('');
      await fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to resolve assistance request');
    } finally {
      setIsRespondingAssistance(false);
    }
  };

  const handleResolveIssue = async (taskId: string, issueId: string) => {
    if (!resolutionNotesText.trim()) return;
    try {
      setIsResolvingIssue(true);
      const res = await api.post<Task>(`/tasks/${taskId}/issues/${issueId}/resolve`, {
        resolution_notes: resolutionNotesText.trim(),
      });
      setSelectedTask(res.data);
      setResolvingIssueId(null);
      setResolutionNotesText('');
      await fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to resolve task issue');
    } finally {
      setIsResolvingIssue(false);
    }
  };

  // Status Styling Helper
  const getStatusBadge = (status: TaskStatus) => {
    switch (status) {
      case 'PENDING':
        return 'bg-[#14201C] text-[#A7B5AB] border-[#2C3E34]';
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
      case 'CANCELLED':
        return 'bg-[#14201C] text-[#6F8276] border-[#2C3E34]';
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

  // Metrics
  const totalTasks = tasks.length;
  const inProgressTasks = tasks.filter((t) => ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].includes(t.status)).length;
  const completedTasks = tasks.filter((t) => t.status === 'COMPLETED').length;
  const assistanceRequestsOpen = tasks.reduce(
    (acc, t) => acc + (t.assistance_requests?.filter((a) => a.status === 'OPEN').length || 0),
    0
  );

  // Filter Tasks
  const filteredTasks = tasks.filter((t) => {
    const matchesSearch =
      t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.assigned_worker_name && t.assigned_worker_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (t.location_name && t.location_name.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
    const matchesPriority = priorityFilter === 'ALL' || t.priority === priorityFilter;

    return matchesSearch && matchesStatus && matchesPriority;
  });

  return (
    <div className="space-y-6 font-mono">
      {/* Header and Actions */}
      <div className="terrain-card rounded-2xl p-6 border border-[#2C3E34]/60">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-[#BCE378]/20 text-[#BCE378] border border-[#BCE378]/40 mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#BCE378]" />
              <span>Workforce Mission Dispatch</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-serif font-bold text-[#F4F1EA] tracking-tight">
              Field Task Management
            </h1>
            <p className="text-xs text-[#A7B5AB] mt-1">
              Coordinate survey assignments, monitor field execution progress, and support workers.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setIsCreateModalOpen(true);
              setCreateError(null);
            }}
            className="terrain-btn-primary inline-flex items-center justify-center px-4 py-2.5 text-xs rounded-xl shadow-md shrink-0"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            <span>Create Field Task</span>
          </button>
        </div>
      </div>

      {loadError && (
        <p role="alert" className="text-sm text-[var(--status-error)]">{loadError}</p>
      )}

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="terrain-card p-5 rounded-2xl border border-[#2C3E34]/60 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#A7B5AB]">Total Tasks</p>
            <p className="text-2xl font-bold text-[#F4F1EA] mt-1">{totalTasks}</p>
          </div>
          <div className="p-3 bg-[#14201C] text-[#5BA4A8] rounded-xl border border-[#2C3E34]">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        <div className="terrain-card p-5 rounded-2xl border border-[#2C3E34]/60 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#A7B5AB]">Active in Field</p>
            <p className="text-2xl font-bold text-[#BCE378] mt-1">{inProgressTasks}</p>
          </div>
          <div className="p-3 bg-[#14201C] text-[#BCE378] rounded-xl border border-[#2C3E34]">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="terrain-card p-5 rounded-2xl border border-[#2C3E34]/60 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#A7B5AB]">Completed</p>
            <p className="text-2xl font-bold text-[#3EB870] mt-1">{completedTasks}</p>
          </div>
          <div className="p-3 bg-[#14201C] text-[#3EB870] rounded-xl border border-[#2C3E34]">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="terrain-card p-5 rounded-2xl border border-[#2C3E34]/60 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#A7B5AB]">Assistance Needed</p>
            <p className="text-2xl font-bold text-[#E59F3B] mt-1">{assistanceRequestsOpen}</p>
          </div>
          <div className="p-3 bg-[#14201C] text-[#E59F3B] rounded-xl border border-[#2C3E34]">
            <HelpCircle className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="terrain-card p-4 rounded-2xl border border-[#2C3E34]/60 flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[#A7B5AB] absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="text"
            placeholder="Search tasks, workers, locations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 terrain-input rounded-xl text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto text-xs">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 terrain-input rounded-xl text-xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="ACCEPTED">Accepted</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="REJECTED">Rejected</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-3 py-1.5 terrain-input rounded-xl text-xs"
          >
            <option value="ALL">All Priorities</option>
            <option value="URGENT">Urgent</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
        </div>
      </div>

      {/* Tasks Grid / List */}
      {isLoading ? (
        <div className="terrain-card rounded-2xl p-12 text-center border border-[#2C3E34]/60">
          <Loader2 className="w-8 h-8 text-[#BCE378] animate-spin mx-auto mb-3" />
          <p className="text-xs text-[#A7B5AB]">Loading task records...</p>
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="terrain-card rounded-2xl p-12 text-center border border-[#2C3E34]/60">
          <ClipboardList className="w-10 h-10 text-[#A7B5AB]/40 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-[#F4F1EA]">No field tasks found</h3>
          <p className="text-xs text-[#A7B5AB] mt-1 max-w-sm mx-auto">
            {searchQuery || statusFilter !== 'ALL'
              ? 'No tasks match the active search and filter conditions.'
              : 'Create a new task to assign field workers to published surveys.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredTasks.map((t) => {
            const openAssistance = t.assistance_requests?.filter((a) => a.status === 'OPEN').length || 0;
            const openIssues = t.issues?.filter((i) => i.status === 'OPEN').length || 0;

            return (
              <div
                key={t.id}
                className="terrain-card rounded-2xl border border-[#2C3E34]/60 shadow-lg flex flex-col justify-between overflow-hidden"
              >
                <div className="p-5 space-y-3 font-mono">
                  {/* Card Header */}
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getStatusBadge(
                        t.status
                      )}`}
                    >
                      ● {t.status}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${getPriorityBadge(
                        t.priority
                      )}`}
                    >
                      {t.priority}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-bold text-[#F4F1EA] text-base line-clamp-1">{t.title}</h3>
                    {t.description && (
                      <p className="text-xs text-[#A7B5AB] mt-0.5 line-clamp-2">{t.description}</p>
                    )}
                  </div>

                  {/* Survey Info */}
                  <div className="p-2.5 bg-[#14201C]/80 border border-[#2C3E34]/60 rounded-xl text-xs space-y-1">
                    <div className="flex items-center justify-between text-[#F4F1EA]">
                      <span className="font-semibold truncate max-w-[190px]">
                        📋 {t.survey_title || 'Survey'}
                      </span>
                      <span className="text-[#A7B5AB]">v{t.version_number || 1}</span>
                    </div>
                    {t.team_name && (
                      <div className="text-[11px] text-[#A7B5AB]">Team: {t.team_name}</div>
                    )}
                  </div>

                  {/* Worker & Location Meta */}
                  <div className="space-y-1.5 text-xs text-[#A7B5AB]">
                    <div className="flex items-center">
                      <UserCheck className="w-3.5 h-3.5 text-[#5BA4A8] mr-2 shrink-0" />
                      <span className="truncate">
                        {t.assigned_worker_name ? (
                          <span className="font-medium text-[#F4F1EA]">{t.assigned_worker_name}</span>
                        ) : (
                          <span className="text-[#E59F3B] italic">Unassigned</span>
                        )}
                      </span>
                    </div>

                    {t.location_name && (
                      <div className="flex items-center text-[#A7B5AB] truncate">
                        <MapPin className="w-3.5 h-3.5 text-[#BCE378] mr-2 shrink-0" />
                        <span className="truncate">{t.location_name}</span>
                      </div>
                    )}

                    {t.due_date && (
                      <div className="flex items-center text-[#A7B5AB]">
                        <Calendar className="w-3.5 h-3.5 text-[#D4B483] mr-2 shrink-0" />
                        <span>Due: {new Date(t.due_date).toLocaleDateString()}</span>
                      </div>
                    )}
                  </div>

                  {/* Alerts & Rejections */}
                  {t.rejection_reason && (
                    <div className="p-2 bg-rose-950/40 border border-rose-800 rounded-xl text-[11px] text-rose-300">
                      <strong>Worker Declined:</strong> {t.rejection_reason}
                    </div>
                  )}

                  {(openAssistance > 0 || openIssues > 0) && (
                    <div className="flex items-center space-x-2 pt-1">
                      {openAssistance > 0 && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-[#E59F3B]/20 text-[#E59F3B] border border-[#E59F3B]/40">
                          <MessageSquare className="w-3 h-3 mr-1" />
                          {openAssistance} Assistance Req
                        </span>
                      )}
                      {openIssues > 0 && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-rose-950/40 text-rose-300 border border-rose-800/60">
                          <ShieldAlert className="w-3 h-3 mr-1" />
                          {openIssues} Issue(s)
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Card Actions Footer */}
                <div className="bg-[#101916]/80 px-5 py-3 border-t border-[#2C3E34]/60 flex items-center justify-between text-xs font-mono">
                  <button
                    type="button"
                    onClick={() => setSelectedTask(t)}
                    className="font-semibold text-[#BCE378] hover:text-[#CFEFA0] flex items-center transition-colors"
                  >
                    <History className="w-3.5 h-3.5 mr-1" />
                    Details & Audit
                  </button>

                  <div className="flex items-center space-x-2">
                    {t.status !== 'COMPLETED' && t.status !== 'CANCELLED' && (
                      <button
                        type="button"
                        onClick={() => {
                          setTaskToAssign(t);
                          setReassignWorkerId(t.assigned_worker_id || '');
                          setAssignError(null);
                        }}
                        className="font-semibold text-slate-700 hover:text-slate-900"
                      >
                        {t.assigned_worker_id ? 'Reassign' : 'Assign'}
                      </button>
                    )}

                    {t.status !== 'COMPLETED' && t.status !== 'CANCELLED' && (
                      <button
                        type="button"
                        onClick={() => handleCancelTask(t.id)}
                        className="text-slate-400 hover:text-rose-600"
                        title="Cancel Task"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Create Field Task */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="terrain-card rounded-2xl shadow-2xl border border-[var(--color-border-subtle)] max-w-lg w-full max-h-full overflow-y-auto p-6 animate-in fade-in zoom-in duration-150">
            <h2 className="text-lg font-bold text-[var(--color-text-primary)] mb-1">Create Field Task</h2>
            <p className="text-xs text-[var(--color-text-secondary)] mb-4">
              Connect a published survey version with a team and assign to a field worker.
            </p>

            {createError && (
              <div className="mb-4 p-3 rounded-xl text-xs flex items-center bg-[var(--status-error-bg)] border border-[var(--status-error-border)] text-[var(--status-error)]">
                <AlertTriangle className="w-4 h-4 mr-1.5 flex-shrink-0" />
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateTask} className="space-y-4">
              <div>
                <label htmlFor="task-title" className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
                  Task Title <span className="text-rose-500">*</span>
                </label>
                <input id="task-title"
                  type="text"
                  required
                  placeholder="e.g. Ward 14 Household Sanitation Audit"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-3 py-2 terrain-input rounded-xl text-sm"
                />
              </div>

              <div>
                <label htmlFor="task-survey-version" className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
                  Published Survey Version <span className="text-rose-500">*</span>
                </label>
                <select id="task-survey-version"
                  required
                  value={selectedSurveyVersionId}
                  onChange={(e) => setSelectedSurveyVersionId(e.target.value)}
                  className="w-full px-3 py-2 terrain-input rounded-xl text-xs"
                >
                  <option value="">-- Select a published survey --</option>
                  {publishedSurveys.map(({ survey, version }) => (
                    <option key={version.id} value={version.id}>
                      {survey.title} (v{version.version_number} - Published)
                    </option>
                  ))}
                </select>
                <span className="text-[11px] text-[var(--color-text-tertiary)] mt-0.5 block">
                  Only immutable published survey versions are allowed.
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="task-team" className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">Team</label>
                  <select id="task-team"
                    required={!isAdmin}
                    value={selectedTeamId}
                    onChange={(e) => {
                      setSelectedTeamId(e.target.value);
                      setSelectedWorkerId('');
                    }}
                    className="w-full px-3 py-2 terrain-input rounded-xl text-xs"
                  >
                    <option value="">{isAdmin ? '-- No specific team --' : '-- Choose Team --'}</option>
                    {teams.map((tm) => (
                      <option key={tm.id} value={tm.id}>
                        {tm.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="task-worker" className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
                    Assign Worker
                  </label>
                  <select id="task-worker"
                    value={selectedWorkerId}
                    onChange={(e) => setSelectedWorkerId(e.target.value)}
                    className="w-full px-3 py-2 terrain-input rounded-xl text-xs"
                  >
                    <option value="">-- Assign Later --</option>
                    {eligibleCreateWorkers.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.full_name} ({w.email})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {eligibleCreateWorkers.length === 0 && (
                <p className="text-[11px] text-[var(--status-warning)] bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)] rounded-xl px-3 py-2">
                  {selectedTeamId
                    ? 'This team has no active, approved workers. Ask an administrator to add workers in Field Teams.'
                    : isAdmin
                      ? 'No active, approved workers are available. Approve or create a Worker account in Staff Directory.'
                      : 'Select a team to see its eligible workers.'}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="task-priority" className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">Priority</label>
                  <select id="task-priority"
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
                    className="w-full px-3 py-2 terrain-input rounded-xl text-xs"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="task-due-date" className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">Due Date</label>
                  <input id="task-due-date"
                    type="date"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="w-full px-3 py-2 terrain-input rounded-xl text-xs"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="task-location" className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
                  Location / Address Name
                </label>
                <input id="task-location"
                  type="text"
                  placeholder="e.g. Sector 4 Community Dispensary"
                  value={newLocationName}
                  onChange={(e) => setNewLocationName(e.target.value)}
                  className="w-full px-3 py-2 terrain-input rounded-xl text-xs"
                />
              </div>

              <div>
                <label htmlFor="task-instructions" className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">Instructions</label>
                <textarea id="task-instructions"
                  rows={2}
                  placeholder="Additional guidance for the field worker..."
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="w-full px-3 py-2 terrain-input rounded-xl text-xs"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-[var(--color-border-subtle)]">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="terrain-btn-secondary px-4 py-2 rounded-xl text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="terrain-btn-primary px-4 py-2 rounded-xl text-xs font-medium disabled:opacity-50"
                >
                  {isCreating ? 'Creating Task...' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Assign / Reassign Worker */}
      {taskToAssign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="terrain-card rounded-2xl shadow-2xl border border-[var(--color-border-subtle)] max-w-md w-full max-h-full overflow-y-auto p-6 animate-in fade-in zoom-in duration-150">
            <h2 className="text-lg font-bold text-[var(--color-text-primary)] mb-1">
              {taskToAssign.assigned_worker_id ? 'Reassign Task Worker' : 'Assign Field Worker'}
            </h2>
            <p className="text-xs text-[var(--color-text-secondary)] mb-4">
              Task: <strong className="text-[var(--color-text-primary)]">{taskToAssign.title}</strong>
              {taskToAssign.team_name && <span> (Team: {taskToAssign.team_name})</span>}
            </p>

            {assignError && (
              <div className="mb-4 p-3 rounded-xl text-xs flex items-center bg-[var(--status-error-bg)] border border-[var(--status-error-border)] text-[var(--status-error)]">
                <AlertTriangle className="w-4 h-4 mr-1.5 flex-shrink-0" />
                {assignError}
              </div>
            )}

            <form onSubmit={handleAssignWorker} className="space-y-4">
              <div>
                <label htmlFor="assignment-worker" className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
                  Select Field Worker <span className="text-rose-500">*</span>
                </label>
                <select id="assignment-worker"
                  required
                  value={reassignWorkerId}
                  onChange={(e) => setReassignWorkerId(e.target.value)}
                  className="w-full px-3 py-2 terrain-input rounded-xl text-xs"
                >
                  <option value="">-- Choose Worker --</option>
                  {eligibleAssignWorkers.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.full_name} ({w.email})
                    </option>
                  ))}
                </select>
                {eligibleAssignWorkers.length === 0 && (
                  <p className="mt-2 text-[11px] text-[var(--status-warning)] bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)] rounded-xl px-3 py-2">
                    {taskToAssign.team_id
                      ? 'No active workers are enrolled in this task’s team. Add workers to the team in Admin Dashboard → Field Teams first.'
                      : 'No active approved field workers are available. Approve or create a Worker account in Staff Directory first.'}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="assignment-note" className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
                  Assignment Note / Reason (Optional)
                </label>
                <textarea id="assignment-note"
                  rows={2}
                  placeholder="Notes explaining task priority or reassignment reason..."
                  value={reassignNotes}
                  onChange={(e) => setReassignNotes(e.target.value)}
                  className="w-full px-3 py-2 terrain-input rounded-xl text-xs"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-[var(--color-border-subtle)]">
                <button
                  type="button"
                  onClick={() => setTaskToAssign(null)}
                  className="terrain-btn-secondary px-4 py-2 rounded-xl text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAssigning || eligibleAssignWorkers.length === 0}
                  className="terrain-btn-primary px-4 py-2 rounded-xl text-xs font-medium disabled:opacity-50"
                >
                  {isAssigning ? 'Updating Assignment...' : 'Confirm Assignment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Task Details & Complete Audit History */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full my-8 p-6 space-y-6 animate-in fade-in zoom-in duration-150">
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-4 border-b border-slate-100">
              <div>
                <div className="flex items-center space-x-2">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getStatusBadge(
                      selectedTask.status
                    )}`}
                  >
                    ● {selectedTask.status}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-bold border ${getPriorityBadge(
                      selectedTask.priority
                    )}`}
                  >
                    {selectedTask.priority}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 mt-1">{selectedTask.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTask(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Lifecycle Timestamps Timeline */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Lifecycle Milestones
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
                <div>
                  <span className="text-slate-400 block text-[11px]">Created</span>
                  <span className="font-semibold text-slate-700">
                    {new Date(selectedTask.created_at).toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Assigned</span>
                  <span className="font-semibold text-slate-700">
                    {selectedTask.assigned_at ? new Date(selectedTask.assigned_at).toLocaleString() : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Started</span>
                  <span className="font-semibold text-slate-700">
                    {selectedTask.started_at ? new Date(selectedTask.started_at).toLocaleString() : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Completed</span>
                  <span className="font-semibold text-slate-700">
                    {selectedTask.completed_at ? new Date(selectedTask.completed_at).toLocaleString() : '—'}
                  </span>
                </div>
              </div>
            </div>

            {/* Assignment History */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center">
                <History className="w-3.5 h-3.5 mr-1 text-sky-600" />
                Assignment & Reassignment History
              </h4>
              <div className="space-y-2 border border-slate-200 rounded-xl p-3 bg-white max-h-48 overflow-y-auto">
                {selectedTask.assignment_history.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No assignment history recorded.</p>
                ) : (
                  selectedTask.assignment_history.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-start justify-between text-xs py-2 border-b border-slate-100 last:border-0"
                    >
                      <div>
                        <span className="font-semibold text-slate-800">{a.worker_name || 'Worker'}</span>
                        <span className="text-slate-500 ml-2">by {a.assigned_by_name || 'Supervisor'}</span>
                        {a.notes && <p className="text-slate-500 text-[11px] mt-0.5">"{a.notes}"</p>}
                        {a.rejection_reason && (
                          <p className="text-rose-600 text-[11px] mt-0.5">Reason: {a.rejection_reason}</p>
                        )}
                      </div>
                      <div className="text-right">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            a.status === 'ACCEPTED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : a.status === 'REJECTED'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {a.status}
                        </span>
                        <span className="text-[10px] text-slate-400 block mt-0.5">
                          {new Date(a.assigned_at).toLocaleTimeString()}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Assistance Requests */}
            {selectedTask.assistance_requests.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center">
                  <MessageSquare className="w-3.5 h-3.5 mr-1 text-amber-600" />
                  Worker Assistance Requests
                </h4>
                <div className="space-y-2.5">
                  {selectedTask.assistance_requests.map((ar) => (
                    <div key={ar.id} className="p-3 bg-amber-50/60 border border-amber-200 rounded-lg text-xs space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-amber-900">
                          {ar.worker_name || 'Worker'} requested assistance
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            ar.status === 'RESOLVED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-200 text-amber-900'
                          }`}
                        >
                          {ar.status}
                        </span>
                      </div>
                      <p className="text-slate-700 bg-white p-2 rounded border border-amber-100">
                        "{ar.message}"
                      </p>

                      {ar.supervisor_response ? (
                        <div className="p-2 bg-emerald-50 rounded border border-emerald-200 text-emerald-900">
                          <strong>Supervisor Response:</strong> {ar.supervisor_response}
                        </div>
                      ) : (
                        <div className="flex items-center space-x-2 pt-1">
                          {respondingAssistanceId === ar.id ? (
                            <div className="w-full space-y-2">
                              <textarea
                                rows={2}
                                value={supervisorResponseText}
                                onChange={(e) => setSupervisorResponseText(e.target.value)}
                                placeholder="Enter your response instructions for the worker..."
                                className="w-full p-2 border border-slate-300 rounded text-xs bg-white"
                              />
                              <div className="flex justify-end space-x-2">
                                <button
                                  type="button"
                                  onClick={() => setRespondingAssistanceId(null)}
                                  className="px-2.5 py-1 text-slate-600 text-xs"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={isRespondingAssistance}
                                  onClick={() => handleResolveAssistance(selectedTask.id, ar.id)}
                                  className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded text-xs font-semibold"
                                >
                                  Submit Response
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setRespondingAssistanceId(ar.id)}
                              className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded text-xs font-semibold flex items-center"
                            >
                              <Send className="w-3 h-3 mr-1" />
                              Respond to Worker
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Reported Issues */}
            {selectedTask.issues.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center">
                  <Flag className="w-3.5 h-3.5 mr-1 text-rose-600" />
                  Reported Field Issues
                </h4>
                <div className="space-y-2.5">
                  {selectedTask.issues.map((iss) => (
                    <div key={iss.id} className="p-3 bg-rose-50/60 border border-rose-200 rounded-lg text-xs space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-rose-900">
                          {iss.issue_type} • Reported by {iss.reported_by_name || 'Worker'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            iss.status === 'RESOLVED' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-200 text-rose-900'
                          }`}
                        >
                          {iss.status}
                        </span>
                      </div>
                      <p className="text-slate-700 bg-white p-2 rounded border border-rose-100">
                        {iss.description}
                      </p>

                      {iss.resolution_notes ? (
                        <div className="p-2 bg-emerald-50 rounded border border-emerald-200 text-emerald-900">
                          <strong>Resolution Notes:</strong> {iss.resolution_notes}
                        </div>
                      ) : (
                        <div className="flex items-center space-x-2 pt-1">
                          {resolvingIssueId === iss.id ? (
                            <div className="w-full space-y-2">
                              <textarea
                                rows={2}
                                value={resolutionNotesText}
                                onChange={(e) => setResolutionNotesText(e.target.value)}
                                placeholder="Enter action taken to resolve this issue..."
                                className="w-full p-2 border border-slate-300 rounded text-xs bg-white"
                              />
                              <div className="flex justify-end space-x-2">
                                <button
                                  type="button"
                                  onClick={() => setResolvingIssueId(null)}
                                  className="px-2.5 py-1 text-slate-600 text-xs"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={isResolvingIssue}
                                  onClick={() => handleResolveIssue(selectedTask.id, iss.id)}
                                  className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded text-xs font-semibold"
                                >
                                  Resolve Issue
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setResolvingIssueId(iss.id)}
                              className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded text-xs font-semibold"
                            >
                              Mark Resolved
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Submitted Survey Data (if Completed) */}
            {selectedTask.survey_response_data && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center">
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                  Submitted Survey Responses
                </h4>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 max-h-48 overflow-y-auto">
                  <pre className="text-xs font-mono text-slate-800 whitespace-pre-wrap">
                    {JSON.stringify(selectedTask.survey_response_data, null, 2)}
                  </pre>
                  {selectedTask.completion_notes && (
                    <p className="mt-2 pt-2 border-t border-slate-200 text-xs text-slate-600">
                      <strong>Worker Notes:</strong> {selectedTask.completion_notes}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
