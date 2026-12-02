import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  MessageSquare,
  X,
  Send,
  Loader2,
  LifeBuoy,
  ExternalLink,
  Sparkles,
  PlusCircle,
} from 'lucide-react';
import api from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import { soundManager } from '../../lib/soundManager';

interface Citation {
  slug: string;
  title: string;
  category: string;
  source_route?: string | null;
}

interface ChatMessage {
  id: string;
  sender: 'USER' | 'ASSISTANT';
  content: string;
  citations?: Citation[];
  confidence?: string;
}

export const TerrainAssistantDrawer: React.FC = () => {
  const { user } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [suggestEscalation, setSuggestEscalation] = useState(false);

  // Escalation modal state
  const [showEscalateForm, setShowEscalateForm] = useState(false);
  const [escSubject, setEscSubject] = useState('');
  const [escDesc, setEscDesc] = useState('');
  const [escPriority, setEscPriority] = useState('MEDIUM');
  const [escSubmitting, setEscSubmitting] = useState(false);
  const [escTicketNum, setEscTicketNum] = useState<string | null>(null);

  const role = user?.role?.name || 'WORKER';

  const suggestedPrompts =
    role === 'ADMIN'
      ? [
          'How do I publish or delete a draft survey?',
          'How do Support Tickets differ from Task Assistance?',
          'How does live GPS tracking consent work?',
        ]
      : role === 'SUPERVISOR'
      ? [
          'How do Supervisor survey permissions work?',
          'How does live GPS tracking consent work?',
          'When should I open a Support Ticket?',
        ]
      : [
          'How do I capture GPS and upload files in a task?',
          'How does offline sync work for field tasks?',
          'How do I open a Support Ticket vs Task Assistance?',
        ];

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  const handleNewChat = () => {
    soundManager.play('click');
    setConversationId(null);
    setMessages([]);
    setSuggestEscalation(false);
    setShowEscalateForm(false);
    setEscTicketNum(null);
  };

  const handleSend = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || isSending) return;

    soundManager.play('click');
    if (!textOverride) setInput('');

    const optimisticUser: ChatMessage = {
      id: `local-${Date.now()}`,
      sender: 'USER',
      content: text,
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setIsSending(true);

    try {
      const res = await api.post<{
        conversation_id: string;
        reply: {
          id: string;
          sender: 'ASSISTANT';
          content: string;
          citations: Citation[];
          confidence?: string;
        };
        suggest_escalation: boolean;
      }>('/assistant/ask', {
        message: text,
        conversation_id: conversationId,
        current_route: location.pathname,
      });

      setConversationId(res.data.conversation_id);
      setSuggestEscalation(res.data.suggest_escalation);
      setMessages((prev) => [
        ...prev,
        {
          id: res.data.reply.id,
          sender: 'ASSISTANT',
          content: res.data.reply.content,
          citations: res.data.reply.citations,
          confidence: res.data.reply.confidence,
        },
      ]);
      soundManager.play('notify');
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'ASSISTANT',
          content: 'Unable to reach TERRAIN Assistant right now. You can open a Support Ticket directly.',
        },
      ]);
      setSuggestEscalation(true);
      soundManager.play('error');
    } finally {
      setIsSending(false);
    }
  };

  const openEscalationEditor = () => {
    const lastUserMsg = [...messages].reverse().find((m) => m.sender === 'USER');
    setEscSubject(lastUserMsg ? lastUserMsg.content.slice(0, 100) : 'Assistance needed in TERRAIN');
    setEscDesc(
      lastUserMsg
        ? `Route: ${location.pathname}\nQuestion: ${lastUserMsg.content}`
        : `Route: ${location.pathname}\nDetails:`
    );
    setShowEscalateForm(true);
  };

  const handleEscalateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!conversationId || !escSubject.trim() || !escDesc.trim()) return;
    try {
      setEscSubmitting(true);
      const res = await api.post<{ ticket_number: string }>(
        `/assistant/conversations/${conversationId}/escalate`,
        {
          subject: escSubject.trim(),
          description: escDesc.trim(),
          priority: escPriority,
          related_route: location.pathname,
        }
      );
      setEscTicketNum(res.data.ticket_number);
      setShowEscalateForm(false);
      soundManager.play('confirm');
    } finally {
      setEscSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          soundManager.play('click');
          setIsOpen(true);
        }}
        className="fixed bottom-5 right-5 z-30 flex items-center gap-2 px-4 py-2.5 rounded-full terrain-btn-primary shadow-xl text-xs font-terrain-mono"
        aria-label="Open TERRAIN Assistant"
      >
        <Sparkles className="w-4 h-4" />
        <span className="hidden sm:inline">TERRAIN Assistant</span>
      </button>

      <AnimatePresence>
        {isOpen && (
          <div
            className="fixed inset-0 z-40 flex justify-end bg-black/40 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-label="TERRAIN Operations Assistant"
            onClick={() => setIsOpen(false)}
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md h-full bg-[var(--color-bg-surface)] border-l border-[var(--color-border-default)] shadow-2xl flex flex-col"
            >
              {/* Header */}
              <div className="px-5 py-4 border-b border-[var(--color-border-subtle)] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)] flex items-center justify-center text-[var(--color-accent-primary)]">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-[var(--color-text-primary)]">
                      TERRAIN Assistant
                    </h2>
                    <p className="text-[10px] font-terrain-mono text-[var(--color-text-tertiary)]">
                      Role-Scoped Guidance &bull; {role}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleNewChat}
                    className="p-1.5 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-accent-primary)] hover:bg-[var(--color-bg-subtle)]"
                    title="New conversation"
                    aria-label="New conversation"
                  >
                    <PlusCircle className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="p-1.5 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)]"
                    aria-label="Close assistant"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Messages Body */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.length === 0 && (
                  <div className="space-y-4">
                    <div className="p-4 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-secondary)] leading-relaxed">
                      Ask about TERRAIN survey authoring, task execution, GPS tracking, uploads, or support workflows. Responses are grounded strictly in verified platform documentation and your role permissions.
                    </div>
                    <div className="space-y-2">
                      <span className="text-[10px] font-terrain-mono uppercase tracking-wider text-[var(--color-text-tertiary)]">
                        Suggested Questions
                      </span>
                      {suggestedPrompts.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => handleSend(p)}
                          className="w-full text-left px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-base)] hover:border-[var(--color-accent-primary)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-primary)] transition-colors"
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.sender === 'USER' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                        m.sender === 'USER'
                          ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-primary-contrast)] font-medium'
                          : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-primary)] border border-[var(--color-border-subtle)]'
                      }`}
                    >
                      {m.content}
                      {m.citations && m.citations.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-[var(--color-border-subtle)] space-y-1.5">
                          <span className="text-[10px] font-terrain-mono uppercase text-[var(--color-text-tertiary)] block">
                            Sources &amp; Navigation
                          </span>
                          {m.citations.map((c) => (
                            <div key={c.slug} className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-medium text-[var(--color-text-secondary)] truncate">
                                {c.title}
                              </span>
                              {c.source_route && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigate(c.source_route!);
                                    setIsOpen(false);
                                  }}
                                  className="inline-flex items-center gap-1 text-[10px] font-terrain-mono text-[var(--color-accent-primary)] hover:underline shrink-0"
                                >
                                  Open <ExternalLink className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {isSending && (
                  <div className="flex items-center gap-2 text-xs text-[var(--color-text-tertiary)] font-terrain-mono">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--color-accent-primary)]" />
                    <span>Searching TERRAIN documentation...</span>
                  </div>
                )}

                {escTicketNum && (
                  <div className="p-3.5 rounded-xl bg-[var(--status-success-bg)] border border-[var(--status-success-border)] text-xs text-[var(--status-success)]">
                    Support Ticket <strong>{escTicketNum}</strong> created.{' '}
                    <button
                      type="button"
                      onClick={() => {
                        navigate(role === 'ADMIN' ? '/admin/support' : '/support');
                        setIsOpen(false);
                      }}
                      className="underline font-semibold ml-1"
                    >
                      View Ticket
                    </button>
                  </div>
                )}

                {showEscalateForm && (
                  <form
                    onSubmit={handleEscalateSubmit}
                    className="p-4 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[var(--color-text-primary)]">
                        Create Support Ticket
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowEscalateForm(false)}
                        className="text-xs text-[var(--color-text-tertiary)]"
                      >
                        Cancel
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      value={escSubject}
                      onChange={(e) => setEscSubject(e.target.value)}
                      placeholder="Ticket subject"
                      className="w-full px-3 py-2 rounded-lg text-xs terrain-input"
                    />
                    <textarea
                      required
                      rows={3}
                      value={escDesc}
                      onChange={(e) => setEscDesc(e.target.value)}
                      placeholder="Describe the issue..."
                      className="w-full px-3 py-2 rounded-lg text-xs terrain-input"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <select
                        value={escPriority}
                        onChange={(e) => setEscPriority(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg text-xs terrain-input"
                      >
                        <option value="LOW">Low Priority</option>
                        <option value="MEDIUM">Medium Priority</option>
                        <option value="HIGH">High Priority</option>
                        <option value="URGENT">Urgent</option>
                      </select>
                      <button
                        type="submit"
                        disabled={escSubmitting}
                        className="px-3.5 py-1.5 rounded-lg text-xs terrain-btn-primary disabled:opacity-50"
                      >
                        {escSubmitting ? 'Creating...' : 'Submit Ticket'}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Escalation Bar + Input */}
              <div className="p-4 border-t border-[var(--color-border-subtle)] space-y-2.5 bg-[var(--color-bg-surface)]">
                {conversationId && !showEscalateForm && (
                  <button
                    type="button"
                    onClick={openEscalationEditor}
                    className={`w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl text-[11px] font-terrain-mono border transition-colors ${
                      suggestEscalation
                        ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)] font-semibold'
                        : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)] hover:text-[var(--color-accent-primary)]'
                    }`}
                  >
                    <LifeBuoy className="w-3.5 h-3.5" />
                    <span>Escalate to Support Ticket</span>
                  </button>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask about TERRAIN workflows..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl terrain-input text-xs"
                  />
                  <button
                    type="submit"
                    disabled={isSending || !input.trim()}
                    className="p-2.5 rounded-xl terrain-btn-primary disabled:opacity-50"
                    aria-label="Send message"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
