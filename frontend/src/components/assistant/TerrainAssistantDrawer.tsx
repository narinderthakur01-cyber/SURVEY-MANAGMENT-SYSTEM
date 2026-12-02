import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X,
  Send,
  LifeBuoy,
  ExternalLink,
  PlusCircle,
  Minimize2,
  Maximize2,
  RotateCcw,
  Globe,
  EyeOff,
} from 'lucide-react';
import api from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import { soundManager } from '../../lib/soundManager';
import type { RobotMood } from './TerrainCompanionRobot';

const TerrainCompanionRobot = lazy(() =>
  import('./TerrainCompanionRobot').then((m) => ({ default: m.TerrainCompanionRobot }))
);

type LanguageOption = 'auto' | 'en' | 'hi' | 'pa' | 'hinglish';

const LANG_STORAGE_KEY = 'terrain_assistant_lang';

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
  isError?: boolean;
  retryText?: string;
}

const LOCALIZED_UI: Record<
  LanguageOption,
  { greeting: string; placeholder: string; prompts: string[] }
> = {
  auto: {
    greeting:
      'Hello! How can I help? Ask about surveys, field tasks, live tracking, or support tickets.',
    placeholder: 'Ask a question...',
    prompts: [
      'How do I publish or delete a draft survey?',
      'How does live tracking consent work?',
      'Need a hand with your survey?',
    ],
  },
  en: {
    greeting:
      'Hello! How can I help? Ask about surveys, field tasks, live tracking, or support tickets.',
    placeholder: 'Ask about TERRAIN...',
    prompts: [
      'How do I publish or delete a draft survey?',
      'How does live tracking consent work?',
      'How do Support Tickets differ from Task Assistance?',
    ],
  },
  hi: {
    greeting:
      'नमस्ते! मैं TERRAIN Companion हूँ। आप सर्वे, फील्ड टास्क, लाइव GPS ट्रैकिंग या सपोर्ट टिकट के बारे में पूछ सकते हैं।',
    placeholder: 'TERRAIN के बारे में हिंदी में पूछें...',
    prompts: [
      'सर्वे कैसे बनाएं और पब्लिश करें?',
      'फील्ड टास्क और GPS कैप्चर कैसे करें?',
      'सपोर्ट टिकट कब बनाना चाहिए?',
    ],
  },
  pa: {
    greeting:
      'ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ TERRAIN Companion ਹਾਂ। ਤੁਸੀਂ ਸਰਵੇ, ਫੀਲਡ ਟਾਸਕ, GPS ਟਰੈਕਿੰਗ ਜਾਂ ਸਪੋਰਟ ਟਿਕਟਾਂ ਬਾਰੇ ਪੁੱਛ ਸਕਦੇ ਹੋ।',
    placeholder: 'TERRAIN ਬਾਰੇ ਪੰਜਾਬੀ ਵਿੱਚ ਪੁੱਛੋ...',
    prompts: [
      'ਸਰਵੇ ਕਿਵੇਂ ਬਣਾਈਏ ਅਤੇ ਪਬਲਿਸ਼ ਕਰੀਏ?',
      'ਲਾਈਵ GPS ਟਰੈਕਿੰਗ ਕਿਵੇਂ ਕੰਮ ਕਰਦੀ ਹੈ?',
      'ਸਪੋਰਟ ਟਿਕਟ ਕਦੋਂ ਬਣਾਈਏ?',
    ],
  },
  hinglish: {
    greeting:
      'Namaste! Main TERRAIN Companion hoon. Aap surveys, field tasks, GPS tracking ya support tickets ke baare mein pooch sakte hain.',
    placeholder: 'Hinglish mein apna sawaal likhein...',
    prompts: [
      'Survey draft save aur publish kaise karein?',
      'Field task mein GPS aur photo upload kaise karein?',
      'Support ticket aur task assistance mein kya farak hai?',
    ],
  },
};

export const TerrainAssistantDrawer: React.FC = () => {
  const { user } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  const [showLangMenu, setShowLangMenu] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [suggestEscalation, setSuggestEscalation] = useState(false);
  const [language, setLanguage] = useState<LanguageOption>(() => {
    if (typeof window === 'undefined') return 'auto';
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY) as LanguageOption | null;
    return saved && saved in LOCALIZED_UI ? saved : 'auto';
  });

  // Robot mood & cursor gaze tracking
  const [robotMood, setRobotMood] = useState<RobotMood>('idle');
  const [pointerOffset, setPointerOffset] = useState({ x: 0, y: 0 });
  const lastActivityRef = useRef<number>(Date.now());

  // Escalation modal state
  const [showEscalateForm, setShowEscalateForm] = useState(false);
  const [escSubject, setEscSubject] = useState('');
  const [escDesc, setEscDesc] = useState('');
  const [escPriority, setEscPriority] = useState('MEDIUM');
  const [escSubmitting, setEscSubmitting] = useState(false);
  const [escTicketNum, setEscTicketNum] = useState<string | null>(null);

  const role = user?.role?.name || 'WORKER';

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LANG_STORAGE_KEY, language);
    }
  }, [language]);

  // Sleep state after 45s of inactivity when closed
  useEffect(() => {
    const timer = setInterval(() => {
      if (!isOpen && !isSending && Date.now() - lastActivityRef.current > 45000) {
        setRobotMood('sleep');
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [isOpen, isSending]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  const handleLauncherPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    lastActivityRef.current = Date.now();
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setPointerOffset({ x: nx, y: ny });
    if (!isSending) setRobotMood('hover');
  };

  const handleNewChat = () => {
    soundManager.play('click');
    setConversationId(null);
    setMessages([]);
    setSuggestEscalation(false);
    setShowEscalateForm(false);
    setEscTicketNum(null);
    setRobotMood('attentive');
  };

  const handleSend = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || isSending) return;

    lastActivityRef.current = Date.now();
    soundManager.play('click');
    if (!textOverride) setInput('');

    const optimisticUser: ChatMessage = {
      id: `local-${Date.now()}`,
      sender: 'USER',
      content: text,
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setIsSending(true);
    setRobotMood('thinking');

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
        language: string;
      }>('/assistant/ask', {
        message: text,
        conversation_id: conversationId,
        current_route: location.pathname,
        preferred_language: language === 'auto' ? null : language,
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
      setRobotMood('success');
      soundManager.play('notify');
      setTimeout(() => setRobotMood('attentive'), 1800);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'ASSISTANT',
          content: 'Unable to reach TERRAIN Companion right now. Retry or open a Support Ticket.',
          isError: true,
          retryText: text,
        },
      ]);
      setSuggestEscalation(true);
      setRobotMood('error');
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
      setRobotMood('success');
      soundManager.play('confirm');
    } finally {
      setEscSubmitting(false);
    }
  };

  if (isHidden) {
    return (
      <button
        type="button"
        onClick={() => setIsHidden(false)}
        className="fixed bottom-4 right-4 z-30 px-3 py-1.5 rounded-lg text-[11px] font-terrain-mono terrain-btn-secondary shadow-md"
      >
        Show Companion
      </button>
    );
  }

  const uiCopy = LOCALIZED_UI[language];

  return (
    <>
      {/* 3D Interactive Robot Launcher (unmounted/paused when drawer is open to save WebGL) */}
      {!isOpen && (
        <div className="fixed bottom-4 right-4 z-30 flex items-end gap-1.5">
          <button
            type="button"
            onClick={() => setIsHidden(true)}
            title="Minimize Companion"
            aria-label="Hide Companion"
            className="p-1.5 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)] shadow"
          >
            <EyeOff className="w-3 h-3" />
          </button>

          <button
            type="button"
            onPointerMove={handleLauncherPointerMove}
            onPointerLeave={() => setRobotMood('idle')}
            onClick={() => {
              lastActivityRef.current = Date.now();
              soundManager.play('robot_wake');
              setRobotMood('attentive');
              setIsMinimized(false);
              setIsOpen(true);
            }}
            className="group flex items-center gap-2 pr-3.5 pl-1.5 py-1 rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] hover:border-[var(--color-accent-primary)] shadow-xl transition-all"
            aria-label="Open TERRAIN Assistant"
          >
            <Suspense
              fallback={
                <div className="w-11 h-11 rounded-xl bg-[var(--color-bg-subtle)] animate-pulse" />
              }
            >
              <TerrainCompanionRobot
                mood={robotMood}
                pointerOffset={pointerOffset}
                className="w-11 h-11 shrink-0"
              />
            </Suspense>
            <div className="text-left hidden sm:block">
              <div className="text-[11px] font-terrain-mono font-bold text-[var(--color-text-primary)]">
                TERRAIN Companion
              </div>
              <div className="text-[9px] font-terrain-mono text-[var(--color-text-tertiary)]">
                Need a hand?
              </div>
            </div>
          </button>
        </div>
      )}

      <AnimatePresence>
        {isOpen && (
          <div
            className="fixed inset-0 z-40 flex justify-end bg-black/45 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-label="TERRAIN Companion Assistant"
            onClick={() => setIsOpen(false)}
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              className={`w-full ${
                isMinimized ? 'sm:max-w-sm h-auto self-end m-4 rounded-2xl' : 'sm:max-w-md h-full'
              } bg-[var(--color-bg-surface)] border-l border-[var(--color-border-default)] shadow-2xl flex flex-col`}
            >
              {/* Header with Live 3D Robot Head */}
              <div className="px-4 py-3 border-b border-[var(--color-border-subtle)] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Suspense fallback={<div className="w-11 h-11" />}>
                    <TerrainCompanionRobot
                      mood={isSending ? 'thinking' : robotMood}
                      pointerOffset={pointerOffset}
                      className="w-11 h-11 shrink-0"
                    />
                  </Suspense>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-[var(--color-text-primary)] truncate">
                      TERRAIN Companion
                    </h2>
                    <p className="text-[10px] font-terrain-mono text-[var(--color-text-tertiary)]">
                      {isSending ? 'Processing...' : `${role} Support`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 relative">
                  <button
                    type="button"
                    onClick={() => setShowLangMenu((p) => !p)}
                    className="p-1.5 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)]"
                    title="Language settings"
                    aria-label="Language settings"
                  >
                    <Globe className="w-4 h-4" />
                  </button>
                  {showLangMenu && (
                    <div className="absolute right-0 top-full mt-1.5 w-44 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] shadow-xl p-1.5 z-50">
                      {(
                        [
                          { id: 'auto', label: 'Auto Detect' },
                          { id: 'en', label: 'English' },
                          { id: 'hi', label: 'हिन्दी (Hindi)' },
                          { id: 'pa', label: 'ਪੰਜਾਬੀ (Punjabi)' },
                          { id: 'hinglish', label: 'Hinglish' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setLanguage(opt.id);
                            setShowLangMenu(false);
                          }}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs ${
                            language === opt.id
                              ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-text-primary)] font-semibold'
                              : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleNewChat}
                    className="p-1.5 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)]"
                    title="New conversation"
                    aria-label="New conversation"
                  >
                    <PlusCircle className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsMinimized((p) => !p)}
                    className="hidden sm:inline-flex p-1.5 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)]"
                    title={isMinimized ? 'Expand' : 'Minimize'}
                    aria-label={isMinimized ? 'Expand' : 'Minimize'}
                  >
                    {isMinimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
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

              {!isMinimized && (
                <>
                  {/* Messages Body */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {messages.length === 0 && (
                      <div className="space-y-4">
                        <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-secondary)] leading-relaxed">
                          {uiCopy.greeting}
                        </div>
                        <div className="space-y-2">
                          <span className="text-[10px] font-terrain-mono uppercase tracking-wider text-[var(--color-text-tertiary)]">
                            Suggested Questions
                          </span>
                          {uiCopy.prompts.map((p) => (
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
                      <motion.div
                        key={m.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2 }}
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

                          {m.isError && m.retryText && (
                            <button
                              type="button"
                              onClick={() => handleSend(m.retryText)}
                              className="mt-2 inline-flex items-center gap-1 text-[11px] font-terrain-mono text-[var(--color-accent-primary)] hover:underline"
                            >
                              <RotateCcw className="w-3 h-3" /> Retry
                            </button>
                          )}

                          {m.citations && m.citations.length > 0 && (
                            <div className="mt-3 pt-2.5 border-t border-[var(--color-border-subtle)] space-y-1.5">
                              <span className="text-[10px] font-terrain-mono uppercase text-[var(--color-text-tertiary)] block">
                                Help Articles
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
                      </motion.div>
                    ))}

                    {isSending && (
                      <div className="flex items-center gap-2 text-xs text-[var(--color-text-tertiary)] font-terrain-mono">
                        <span className="w-2 h-2 rounded-full bg-[var(--color-text-primary)] animate-ping" />
                        <span>TERRAIN Companion is thinking...</span>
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
                        className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] space-y-3"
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
                            : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)] hover:text-[var(--color-text-primary)]'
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
                        placeholder={uiCopy.placeholder}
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
                </>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
