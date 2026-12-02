import React, { useEffect, useState } from 'react';
import {
  LifeBuoy,
  Plus,
  Search,
  MessageSquare,
  Clock,
  CheckCircle2,
  AlertCircle,
  Send,
  X,
  Loader2,
  Shield,
} from 'lucide-react';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';
import { soundManager } from '../lib/soundManager';

interface TicketSummary {
  id: string;
  ticket_number: string;
  creator_name?: string | null;
  creator_email?: string | null;
  assignee_name?: string | null;
  assigned_to?: string | null;
  category: string;
  priority: string;
  status: string;
  subject: string;
  description: string;
  related_route?: string | null;
  created_at: string;
  updated_at: string;
}

interface TicketMessage {
  id: string;
  sender_name: string;
  is_internal_note: boolean;
  body: string;
  created_at: string;
}

interface TicketEvent {
  id: string;
  event_type: string;
  old_value?: string | null;
  new_value?: string | null;
  note?: string | null;
  actor_name: string;
  created_at: string;
}

interface TicketDetail extends TicketSummary {
  messages: TicketMessage[];
  events: TicketEvent[];
}

interface SupportAnalytics {
  total_tickets: number;
  by_status: Record<string, number>;
  by_priority: Record<string, number>;
  avg_resolution_hours: number | null;
}

export const SupportTicketsPage: React.FC = () => {
  const { user } = useAuthStore();
  const isAdmin = user?.role?.name === 'ADMIN';

  const [tickets, setTickets] = useState<TicketSummary[]>([]);
  const [analytics, setAnalytics] = useState<SupportAnalytics | null>(null);
  const [selectedTicket, setSelectedTicket] = useState<TicketDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');

  // Create Ticket modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newSubject, setNewSubject] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newCategory, setNewCategory] = useState('BUG_REPORT');
  const [newPriority, setNewPriority] = useState('MEDIUM');
  const [isCreating, setIsCreating] = useState(false);

  // Reply state
  const [replyBody, setReplyBody] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [isSendingReply, setIsSendingReply] = useState(false);

  const loadTickets = async () => {
    try {
      setIsLoading(true);
      const qs = new URLSearchParams();
      if (statusFilter !== 'ALL') qs.set('status_filter', statusFilter);
      if (priorityFilter !== 'ALL') qs.set('priority_filter', priorityFilter);
      if (search.trim()) qs.set('search', search.trim());
      const res = await api.get<TicketSummary[]>(`/support/tickets?${qs.toString()}`);
      setTickets(res.data);

      if (isAdmin) {
        const aRes = await api.get<SupportAnalytics>('/support/analytics');
        setAnalytics(aRes.data);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, [statusFilter, priorityFilter]);

  const openTicketDetail = async (id: string) => {
    const res = await api.get<TicketDetail>(`/support/tickets/${id}`);
    setSelectedTicket(res.data);
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubject.trim() || !newDescription.trim()) return;
    try {
      setIsCreating(true);
      const res = await api.post<TicketSummary>('/support/tickets', {
        subject: newSubject.trim(),
        description: newDescription.trim(),
        category: newCategory,
        priority: newPriority,
      });
      soundManager.play('confirm');
      setIsCreateOpen(false);
      setNewSubject('');
      setNewDescription('');
      await loadTickets();
      await openTicketDetail(res.data.id);
    } finally {
      setIsCreating(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyBody.trim()) return;
    try {
      setIsSendingReply(true);
      await api.post(`/support/tickets/${selectedTicket.id}/messages`, {
        body: replyBody.trim(),
        is_internal_note: isAdmin ? isInternalNote : false,
      });
      setReplyBody('');
      setIsInternalNote(false);
      soundManager.play('confirm');
      await openTicketDetail(selectedTicket.id);
      await loadTickets();
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleAdminUpdate = async (updates: { status?: string; priority?: string }) => {
    if (!selectedTicket || !isAdmin) return;
    await api.patch(`/support/tickets/${selectedTicket.id}`, updates);
    soundManager.play('toggle');
    await openTicketDetail(selectedTicket.id);
    await loadTickets();
  };

  const statusBadge = (st: string) => {
    if (st === 'RESOLVED' || st === 'CLOSED') {
      return 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]';
    }
    if (st === 'IN_PROGRESS') {
      return 'bg-[var(--status-info-bg)] text-[var(--status-info)] border-[var(--status-info-border)]';
    }
    if (st === 'WAITING_ON_USER') {
      return 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)]';
    }
    return 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)] border-[var(--color-border-highlight)]';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="terrain-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-xs font-terrain-mono bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)] border border-[var(--color-border-highlight)] mb-2">
            <LifeBuoy className="w-3.5 h-3.5" />
            <span>{isAdmin ? 'Admin Support Center' : 'Support Ticket Portal'}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-terrain-serif font-bold text-[var(--color-text-primary)]">
            {isAdmin ? 'Platform Support & Issue Resolution' : 'My Support Tickets'}
          </h1>
          <p className="text-xs font-terrain-mono text-[var(--color-text-secondary)] mt-1">
            Dedicated platform issue tracking, separate from field task assistance.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsCreateOpen(true)}
          className="terrain-btn-primary inline-flex items-center px-4 py-2.5 rounded-xl text-xs shrink-0"
        >
          <Plus className="w-4 h-4 mr-1.5" />
          New Support Ticket
        </button>
      </div>

      {/* Admin Real DB Analytics */}
      {isAdmin && analytics && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="terrain-card p-5 rounded-2xl">
            <p className="text-[11px] font-terrain-mono uppercase text-[var(--color-text-tertiary)]">
              Total Tickets
            </p>
            <p className="text-2xl font-bold font-terrain-mono text-[var(--color-text-primary)] mt-1">
              {analytics.total_tickets}
            </p>
          </div>
          <div className="terrain-card p-5 rounded-2xl">
            <p className="text-[11px] font-terrain-mono uppercase text-[var(--color-accent-primary)]">
              Open / Active
            </p>
            <p className="text-2xl font-bold font-terrain-mono text-[var(--color-accent-primary)] mt-1">
              {(analytics.by_status['OPEN'] || 0) + (analytics.by_status['IN_PROGRESS'] || 0)}
            </p>
          </div>
          <div className="terrain-card p-5 rounded-2xl">
            <p className="text-[11px] font-terrain-mono uppercase text-[var(--status-success)]">
              Resolved
            </p>
            <p className="text-2xl font-bold font-terrain-mono text-[var(--status-success)] mt-1">
              {(analytics.by_status['RESOLVED'] || 0) + (analytics.by_status['CLOSED'] || 0)}
            </p>
          </div>
          <div className="terrain-card p-5 rounded-2xl">
            <p className="text-[11px] font-terrain-mono uppercase text-[var(--color-text-tertiary)]">
              Avg Resolution
            </p>
            <p className="text-2xl font-bold font-terrain-mono text-[var(--color-text-primary)] mt-1">
              {analytics.avg_resolution_hours !== null ? `${analytics.avg_resolution_hours}h` : '—'}
            </p>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="terrain-card p-4 rounded-2xl flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[var(--color-text-tertiary)] absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadTickets()}
            placeholder="Search ticket number or subject..."
            className="w-full pl-9 pr-3 py-2 rounded-xl terrain-input text-xs"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl terrain-input text-xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="OPEN">Open</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="WAITING_ON_USER">Waiting on User</option>
            <option value="RESOLVED">Resolved</option>
            <option value="CLOSED">Closed</option>
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-3 py-2 rounded-xl terrain-input text-xs"
          >
            <option value="ALL">All Priorities</option>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="URGENT">Urgent</option>
          </select>
          <button
            type="button"
            onClick={loadTickets}
            className="px-3 py-2 rounded-xl terrain-btn-secondary text-xs"
          >
            Search
          </button>
        </div>
      </div>

      {/* Split Master-Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Ticket List */}
        <div className="lg:col-span-5 space-y-3">
          {isLoading ? (
            <div className="terrain-card rounded-2xl p-10 text-center">
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-[var(--color-accent-primary)]" />
            </div>
          ) : tickets.length === 0 ? (
            <div className="terrain-card rounded-2xl p-10 text-center">
              <AlertCircle className="w-8 h-8 mx-auto mb-2 text-[var(--color-text-tertiary)]" />
              <p className="text-xs font-terrain-mono text-[var(--color-text-secondary)]">
                No support tickets match the current filters.
              </p>
            </div>
          ) : (
            tickets.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => openTicketDetail(t.id)}
                className={`w-full text-left terrain-card rounded-2xl p-4 transition-colors ${
                  selectedTicket?.id === t.id
                    ? 'border-[var(--color-accent-primary)] ring-1 ring-[var(--color-accent-primary)]'
                    : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-[11px] font-terrain-mono font-bold text-[var(--color-accent-primary)]">
                    {t.ticket_number}
                  </span>
                  <span
                    className={`text-[10px] font-terrain-mono px-2 py-0.5 rounded-full border ${statusBadge(
                      t.status
                    )}`}
                  >
                    {t.status}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-[var(--color-text-primary)] line-clamp-1">
                  {t.subject}
                </h3>
                <div className="mt-2 flex items-center justify-between text-[11px] font-terrain-mono text-[var(--color-text-tertiary)]">
                  <span>
                    {t.category} &bull; {t.priority}
                  </span>
                  <span>{new Date(t.updated_at).toLocaleDateString()}</span>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Ticket Detail Thread */}
        <div className="lg:col-span-7">
          {!selectedTicket ? (
            <div className="terrain-card rounded-2xl p-12 text-center">
              <MessageSquare className="w-8 h-8 mx-auto mb-2 text-[var(--color-text-tertiary)]" />
              <p className="text-xs font-terrain-mono text-[var(--color-text-secondary)]">
                Select a ticket to inspect conversation history, status timeline, and replies.
              </p>
            </div>
          ) : (
            <div className="terrain-card rounded-2xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[var(--color-border-subtle)]">
                <div>
                  <span className="text-xs font-terrain-mono text-[var(--color-accent-primary)] font-bold">
                    {selectedTicket.ticket_number} &bull; {selectedTicket.category}
                  </span>
                  <h2 className="text-lg font-bold text-[var(--color-text-primary)] mt-1">
                    {selectedTicket.subject}
                  </h2>
                  <p className="text-xs text-[var(--color-text-secondary)] mt-1">
                    Submitted by {selectedTicket.creator_name || 'User'} on{' '}
                    {new Date(selectedTicket.created_at).toLocaleString()}
                  </p>
                </div>

                {isAdmin && (
                  <div className="flex flex-wrap gap-2">
                    <select
                      value={selectedTicket.status}
                      onChange={(e) => handleAdminUpdate({ status: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg terrain-input text-xs"
                      aria-label="Ticket status"
                    >
                      <option value="OPEN">OPEN</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="WAITING_ON_USER">WAITING_ON_USER</option>
                      <option value="RESOLVED">RESOLVED</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>
                    <select
                      value={selectedTicket.priority}
                      onChange={(e) => handleAdminUpdate({ priority: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg terrain-input text-xs"
                      aria-label="Ticket priority"
                    >
                      <option value="LOW">LOW</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="HIGH">HIGH</option>
                      <option value="URGENT">URGENT</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-primary)] whitespace-pre-wrap">
                {selectedTicket.description}
              </div>

              {/* Conversation Thread */}
              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {selectedTicket.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-3.5 rounded-xl border text-xs ${
                      m.is_internal_note
                        ? 'bg-[var(--status-warning-bg)] border-[var(--status-warning-border)]'
                        : 'bg-[var(--color-bg-base)] border-[var(--color-border-subtle)]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1 font-terrain-mono text-[10px] text-[var(--color-text-tertiary)]">
                      <span className="font-semibold text-[var(--color-text-primary)] flex items-center gap-1">
                        {m.is_internal_note && <Shield className="w-3 h-3 text-[var(--status-warning)]" />}
                        {m.sender_name} {m.is_internal_note ? '(Internal Admin Note)' : ''}
                      </span>
                      <span>{new Date(m.created_at).toLocaleString()}</span>
                    </div>
                    <p className="text-[var(--color-text-primary)] whitespace-pre-wrap">{m.body}</p>
                  </div>
                ))}
              </div>

              {/* Reply Form */}
              <form onSubmit={handleSendReply} className="space-y-2.5 pt-3 border-t border-[var(--color-border-subtle)]">
                <textarea
                  rows={2}
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  placeholder="Write a reply..."
                  className="w-full px-3.5 py-2.5 rounded-xl terrain-input text-xs"
                />
                <div className="flex items-center justify-between">
                  {isAdmin ? (
                    <label className="flex items-center gap-2 text-xs text-[var(--color-text-secondary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isInternalNote}
                        onChange={(e) => setIsInternalNote(e.target.checked)}
                      />
                      <span>Internal admin note (hidden from requester)</span>
                    </label>
                  ) : (
                    <span />
                  )}
                  <button
                    type="submit"
                    disabled={isSendingReply || !replyBody.trim()}
                    className="terrain-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isSendingReply ? 'Sending...' : 'Send Reply'}</span>
                  </button>
                </div>
              </form>

              {/* Audit Timeline */}
              {selectedTicket.events.length > 0 && (
                <div className="pt-3 border-t border-[var(--color-border-subtle)]">
                  <span className="text-[10px] font-terrain-mono uppercase text-[var(--color-text-tertiary)] block mb-2">
                    Timeline
                  </span>
                  <div className="space-y-1.5">
                    {selectedTicket.events.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between text-[11px] font-terrain-mono text-[var(--color-text-secondary)]"
                      >
                        <span className="flex items-center gap-1.5">
                          {ev.event_type.includes('STATUS') ? (
                            <CheckCircle2 className="w-3 h-3 text-[var(--status-success)]" />
                          ) : (
                            <Clock className="w-3 h-3 text-[var(--color-text-tertiary)]" />
                          )}
                          {ev.event_type}
                          {ev.new_value ? `: ${ev.new_value}` : ''} ({ev.actor_name})
                        </span>
                        <span className="text-[10px] text-[var(--color-text-tertiary)]">
                          {new Date(ev.created_at).toLocaleTimeString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Create Ticket Modal */}
      {isCreateOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Create Support Ticket"
        >
          <div className="terrain-card-elevated rounded-2xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--color-border-subtle)]">
              <h3 className="text-base font-bold text-[var(--color-text-primary)]">
                New Support Ticket
              </h3>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="p-1 text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)]"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTicket} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-terrain-mono text-[var(--color-text-secondary)] mb-1">
                  Subject *
                </label>
                <input
                  type="text"
                  required
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder="Concise summary of the issue"
                  className="w-full px-3.5 py-2 rounded-xl terrain-input text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-terrain-mono text-[var(--color-text-secondary)] mb-1">
                    Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl terrain-input text-xs"
                  >
                    <option value="BUG_REPORT">Bug Report</option>
                    <option value="ACCESS_PERMISSION">Access / Permission</option>
                    <option value="GPS_TELEMETRY">GPS / Telemetry</option>
                    <option value="SURVEY_STUDIO">Survey Studio</option>
                    <option value="GENERAL">General Inquiry</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-terrain-mono text-[var(--color-text-secondary)] mb-1">
                    Priority
                  </label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl terrain-input text-xs"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-terrain-mono text-[var(--color-text-secondary)] mb-1">
                  Description *
                </label>
                <textarea
                  rows={4}
                  required
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Steps to reproduce, affected survey or task, and expected behavior..."
                  className="w-full px-3.5 py-2 rounded-xl terrain-input text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="terrain-btn-secondary px-4 py-2 rounded-xl text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="terrain-btn-primary px-4 py-2 rounded-xl text-xs disabled:opacity-50"
                >
                  {isCreating ? 'Submitting...' : 'Submit Ticket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
