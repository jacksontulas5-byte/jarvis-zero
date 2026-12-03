import React from 'react';
import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isMac: boolean;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ isOpen, onClose, isMac }) => {
  if (!isOpen) return null;

  const mod = isMac ? '⌘' : 'Ctrl';

  const shortcuts: Array<{ keys: string[]; description: string }> = [
    { keys: [mod, 'K'], description: 'Focus message input' },
    { keys: [mod, 'N'], description: 'Start a new chat' },
    { keys: [mod, 'S'], description: 'Save current chat as document' },
    { keys: [mod, 'Shift', 'F'], description: 'Search conversations' },
    { keys: [mod, '0'], description: 'Open JARVIS CORE Control Centre' },
    {
      keys: [mod, '1–9'],
      description:
        'Switch view (Chat · Agent Hub · Planner · Research · Multimodal · Docs · Memory · Settings · Voice)',
    },
    { keys: [mod, '/'], description: 'Show or hide keyboard shortcuts' },
    { keys: ['Enter'], description: 'Send message (Shift + Enter for new line)' },
    { keys: ['Esc'], description: 'Close modal or stop active response' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-dialog-title"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-sky-500" />
            <h2
              id="shortcuts-dialog-title"
              className="text-base font-semibold text-slate-900 dark:text-white"
            >
              Keyboard Shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[36px] min-w-[36px] flex items-center justify-center"
            aria-label="Close keyboard shortcuts"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {shortcuts.map((item) => (
            <div
              key={item.description}
              className="flex items-center justify-between gap-4 py-2.5 text-xs"
            >
              <span className="text-slate-700 dark:text-slate-300">{item.description}</span>
              <div className="flex items-center gap-1 shrink-0">
                {item.keys.map((k) => (
                  <kbd
                    key={k}
                    className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-mono text-[11px] font-medium text-slate-800 dark:text-slate-200"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="pt-1 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium hover:opacity-90 min-h-[40px]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
