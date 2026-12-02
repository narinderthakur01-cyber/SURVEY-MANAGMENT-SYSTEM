import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  ArrowRight,
  Command,
} from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { soundManager } from '../../lib/soundManager';

export interface PaletteCommand {
  id: string;
  label: string;
  section: string;
  to?: string;
  action?: () => void;
  keywords?: string;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  commands: PaletteCommand[];
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  commands,
}) => {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useThemeStore();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [soundOn, setSoundOn] = useState(() => soundManager.isEnabled());

  useEffect(() => {
    const unsub = soundManager.subscribe(() => setSoundOn(soundManager.isEnabled()));
    return unsub;
  }, []);

  const allCommands = useMemo<PaletteCommand[]>(() => {
    return [
      ...commands,
      {
        id: 'toggle-theme',
        label: theme === 'dark' ? 'Switch to Light Paper Mode' : 'Switch to Dark Mineral Mode',
        section: 'Preferences',
        keywords: 'theme light dark mode appearance',
        action: () => toggleTheme(),
      },
      {
        id: 'toggle-sound',
        label: soundOn ? 'Mute UI Sound Feedback' : 'Enable Subtle UI Sound Feedback',
        section: 'Preferences',
        keywords: 'sound audio mute volume',
        action: () => soundManager.toggle(),
      },
    ];
  }, [commands, theme, toggleTheme, soundOn]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allCommands;
    return allCommands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.section.toLowerCase().includes(q) ||
        (c.keywords && c.keywords.toLowerCase().includes(q))
    );
  }, [allCommands, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === 'Enter' && filtered[selectedIndex]) {
        e.preventDefault();
        const item = filtered[selectedIndex];
        soundManager.play('click');
        if (item.to) {
          navigate(item.to);
        } else if (item.action) {
          item.action();
        }
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, filtered, selectedIndex, navigate, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] px-4 bg-black/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--color-border-subtle)]">
              <Search className="w-4 h-4 text-[var(--color-text-tertiary)] shrink-0" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to workspace, tool, or preference..."
                className="w-full bg-transparent text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] focus:outline-none"
              />
              <kbd className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-terrain-mono rounded border border-[var(--color-border-default)] text-[var(--color-text-tertiary)]">
                ESC
              </kbd>
            </div>

            <div className="max-h-80 overflow-y-auto p-2 space-y-1">
              {filtered.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--color-text-tertiary)]">
                  No matching commands found.
                </div>
              ) : (
                filtered.map((cmd, idx) => {
                  const active = idx === selectedIndex;
                  return (
                    <button
                      key={cmd.id}
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => {
                        soundManager.play('click');
                        if (cmd.to) navigate(cmd.to);
                        else if (cmd.action) cmd.action();
                        onClose();
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left text-sm transition-colors ${
                        active
                          ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)]'
                          : 'text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {cmd.id === 'toggle-theme' ? (
                          theme === 'dark' ? (
                            <Sun className="w-4 h-4 shrink-0" />
                          ) : (
                            <Moon className="w-4 h-4 shrink-0" />
                          )
                        ) : cmd.id === 'toggle-sound' ? (
                          soundOn ? (
                            <Volume2 className="w-4 h-4 shrink-0" />
                          ) : (
                            <VolumeX className="w-4 h-4 shrink-0" />
                          )
                        ) : (
                          <Command className="w-3.5 h-3.5 shrink-0 opacity-60" />
                        )}
                        <span className="truncate font-medium">{cmd.label}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] font-terrain-mono uppercase text-[var(--color-text-tertiary)]">
                          {cmd.section}
                        </span>
                        {active && <ArrowRight className="w-3.5 h-3.5" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
