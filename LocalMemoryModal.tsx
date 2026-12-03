import React, { useEffect, useMemo, useState } from 'react';
import {
  MAX_PINNED_FACTS,
  MAX_PINNED_FACT_LENGTH,
  getPinnedFactSortMode,
  searchSavedNotes,
  setPinnedFactSortMode,
  sortPinnedFacts,
  type PinnedFact,
  type PinnedFactSortMode,
  type SavedNote,
} from '../services/memoryService';

interface LocalMemoryModalProps {
  isOpen: boolean;
  initialTab?: 'pinned' | 'notes';
  onClose: () => void;
  pinnedFacts: PinnedFact[];
  savedNotes: SavedNote[];
  onAddFact: (text: string) => {
    ok: boolean;
    error?: string;
    truncated?: boolean;
    duplicate?: boolean;
  };
  onToggleFact: (id: string) => void;
  onDeleteFact: (id: string) => void;
  onDeleteNote: (id: string) => void;
  onExportJson: () => void;
  onClearAll: () => void;
}

const BrainSvg = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-5 h-5"
    aria-hidden="true"
  >
    <path d="M9.5 3A3.5 3.5 0 0 0 6 6.5c0 .4.07.78.2 1.13A3.5 3.5 0 0 0 4 11a3.5 3.5 0 0 0 1.4 2.8A3.5 3.5 0 0 0 7 19.5c1.38 0 2.57-.8 3.14-1.95" />
    <path d="M14.5 3A3.5 3.5 0 0 1 18 6.5c0 .4-.07.78-.2 1.13A3.5 3.5 0 0 1 20 11a3.5 3.5 0 0 1-1.4 2.8A3.5 3.5 0 0 1 17 19.5c-1.38 0-2.57-.8-3.14-1.95" />
    <path d="M12 3v17" />
    <path d="M9 8.5h1.5" />
    <path d="M13.5 11.5H15" />
    <path d="M9 14.5h1.5" />
  </svg>
);

const CloseSvg = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-5 h-5"
    aria-hidden="true"
  >
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </svg>
);

const PlusSvg = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-4 h-4"
    aria-hidden="true"
  >
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </svg>
);

const TrashSvg = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-4 h-4"
    aria-hidden="true"
  >
    <path d="M3 6h18" />
    <path d="M8 6V4h8v2" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
    <path d="M10 11v6" />
    <path d="M14 11v6" />
  </svg>
);

const SearchSvg = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-4 h-4"
    aria-hidden="true"
  >
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </svg>
);

const CopySvg = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-4 h-4"
    aria-hidden="true"
  >
    <rect width="14" height="14" x="8" y="8" rx="2" />
    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
  </svg>
);

const CheckSvg = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-4 h-4"
    aria-hidden="true"
  >
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

const DownloadSvg = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-4 h-4"
    aria-hidden="true"
  >
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" x2="12" y1="15" y2="3" />
  </svg>
);

const ClockSvg = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-3.5 h-3.5"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="9" />
    <polyline points="12 7 12 12 15.5 14" />
  </svg>
);

const TrendSvg = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-3.5 h-3.5"
    aria-hidden="true"
  >
    <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
    <polyline points="16 7 22 7 22 13" />
  </svg>
);

export const LocalMemoryModal: React.FC<LocalMemoryModalProps> = ({
  isOpen,
  initialTab = 'pinned',
  onClose,
  pinnedFacts,
  savedNotes,
  onAddFact,
  onToggleFact,
  onDeleteFact,
  onDeleteNote,
  onExportJson,
  onClearAll,
}) => {
  const [activeTab, setActiveTab] = useState<'pinned' | 'notes'>(initialTab);
  const [pinnedSortBy, setPinnedSortBy] = useState<PinnedFactSortMode>(() =>
    getPinnedFactSortMode()
  );
  const [factDraft, setFactDraft] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'info'; message: string } | null>(null);
  const [noteQuery, setNoteQuery] = useState('');
  const [expandedNoteId, setExpandedNoteId] = useState<string | null>(null);
  const [copiedNoteId, setCopiedNoteId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setPinnedSortBy(getPinnedFactSortMode());
      setFeedback(null);
      setConfirmClear(false);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const activeFactsCount = useMemo(
    () => pinnedFacts.filter((f) => f.active).length,
    [pinnedFacts]
  );

  const sortedPinnedFacts = useMemo(
    () => sortPinnedFacts(pinnedFacts, pinnedSortBy),
    [pinnedFacts, pinnedSortBy]
  );

  const filteredNotes = useMemo(
    () => searchSavedNotes(noteQuery, savedNotes),
    [noteQuery, savedNotes]
  );

  if (!isOpen) return null;

  const handleSubmitFact = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onAddFact(factDraft);
    if (!res.ok) {
      setFeedback({ type: 'error', message: res.error || 'Could not save fact.' });
      return;
    }
    setFactDraft('');
    if (res.duplicate) {
      setFeedback({ type: 'info', message: 'Fact is already pinned and marked active.' });
    } else if (res.truncated) {
      setFeedback({
        type: 'info',
        message: `Fact saved (trimmed to ${MAX_PINNED_FACT_LENGTH} characters).`,
      });
    } else {
      setFeedback({ type: 'info', message: 'Pinned to local device memory.' });
    }
  };

  const handleCopyNote = async (note: SavedNote) => {
    try {
      await navigator.clipboard.writeText(note.content);
      setCopiedNoteId(note.id);
      setTimeout(() => setCopiedNoteId((prev) => (prev === note.id ? null : prev)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Local Memory and Saved Notes Manager"
    >
      <div
        className="w-full sm:max-w-2xl max-h-[90dvh] sm:max-h-[84dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-cyan-500/25 bg-[#0b111c] text-slate-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-slate-800/90 bg-[#0d1524]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-cyan-400 shrink-0">
              <BrainSvg />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-white truncate">
                On-Device Memory &amp; Study Notes
              </h2>
              <p className="text-xs text-slate-400 tabular-nums truncate">
                {activeFactsCount} active pinned ({pinnedFacts.length}/{MAX_PINNED_FACTS}) ·{' '}
                {savedNotes.length} offline notes
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 min-h-[44px] min-w-[44px] flex items-center justify-center transition"
            aria-label="Close memory manager"
          >
            <CloseSvg />
          </button>
        </div>

        {/* Segmented Tab Switcher */}
        <div className="px-4 sm:px-5 pt-3 pb-2 border-b border-slate-800/80 bg-[#0b111c]">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setActiveTab('pinned');
                setFeedback(null);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-medium transition min-h-[40px] whitespace-nowrap ${
                activeTab === 'pinned'
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Pinned Memory ({activeFactsCount}/{pinnedFacts.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('notes');
                setFeedback(null);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-medium transition min-h-[40px] whitespace-nowrap ${
                activeTab === 'notes'
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Saved Notes ({savedNotes.length})
            </button>
          </div>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {activeTab === 'pinned' ? (
            <>
              <form onSubmit={handleSubmitFact} className="space-y-2">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={factDraft}
                      maxLength={MAX_PINNED_FACT_LENGTH}
                      onChange={(e) => {
                        setFactDraft(e.target.value);
                        if (feedback) setFeedback(null);
                      }}
                      placeholder="e.g., My main subjects are Physics and Math"
                      className="w-full px-3.5 py-2.5 pr-16 rounded-xl bg-slate-900 border border-slate-700/80 focus:border-cyan-400 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none min-h-[44px]"
                      aria-label="New pinned fact"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-slate-500 tabular-nums pointer-events-none">
                      {factDraft.length}/{MAX_PINNED_FACT_LENGTH}
                    </span>
                  </div>
                  <button
                    type="submit"
                    disabled={pinnedFacts.length >= MAX_PINNED_FACTS || !factDraft.trim()}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 disabled:pointer-events-none text-white text-xs font-semibold min-h-[44px] whitespace-nowrap shrink-0 transition"
                  >
                    <PlusSvg />
                    <span>Pin Fact</span>
                  </button>
                </div>

                <p className="text-xs text-slate-400 leading-relaxed">
                  Only active pinned facts and your last 4 chat messages are sent to the API. Tip: type{' '}
                  <code className="text-cyan-300 bg-slate-900 px-1.5 py-0.5 rounded font-mono text-[11px]">
                    /remember &lt;fact&gt;
                  </code>{' '}
                  in chat to pin offline with zero API tokens.
                </p>
              </form>

              {feedback && (
                <div
                  className={`rounded-xl px-3.5 py-2.5 text-xs border ${
                    feedback.type === 'error'
                      ? 'border-rose-500/40 bg-rose-950/30 text-rose-300'
                      : 'border-cyan-500/35 bg-cyan-950/30 text-cyan-200'
                  }`}
                >
                  {feedback.message}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-slate-400 tabular-nums">
                  {pinnedFacts.length}/{MAX_PINNED_FACTS} pinned facts
                </span>
                <div
                  role="group"
                  aria-label="Sort pinned facts"
                  className="inline-flex items-center p-0.5 rounded-xl bg-slate-900 border border-slate-800"
                >
                  <button
                    type="button"
                    aria-pressed={pinnedSortBy === 'recent'}
                    onClick={() => {
                      setPinnedSortBy('recent');
                      setPinnedFactSortMode('recent');
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium min-h-[34px] whitespace-nowrap transition ${
                      pinnedSortBy === 'recent'
                        ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    <ClockSvg />
                    <span>Most Recent</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={pinnedSortBy === 'frequency'}
                    onClick={() => {
                      setPinnedSortBy('frequency');
                      setPinnedFactSortMode('frequency');
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium min-h-[34px] whitespace-nowrap transition ${
                      pinnedSortBy === 'frequency'
                        ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    <TrendSvg />
                    <span>Usage Frequency</span>
                  </button>
                </div>
              </div>

              {sortedPinnedFacts.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-center space-y-1.5">
                  <p className="text-sm font-medium text-slate-200">No pinned facts saved yet</p>
                  <p className="text-xs text-slate-400">
                    Add your subjects, goals, or study preferences above (max {MAX_PINNED_FACTS} items, {MAX_PINNED_FACT_LENGTH} chars each).
                  </p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {sortedPinnedFacts.map((fact) => (
                    <li
                      key={fact.id}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition ${
                        fact.active
                          ? 'border-cyan-500/25 bg-slate-900/80'
                          : 'border-slate-800 bg-slate-900/35 opacity-60'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-slate-100 break-words leading-snug">
                          {fact.text}
                        </p>
                        <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                          {fact.active ? 'Active in prompt' : 'Paused'} · Used {fact.usageCount ?? 0}× ·{' '}
                          {fact.lastUsedAt
                            ? `Last used ${new Date(fact.lastUsedAt).toLocaleDateString()}`
                            : `Added ${new Date(fact.createdAt).toLocaleDateString()}`}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleFact(fact.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium min-h-[38px] border transition whitespace-nowrap ${
                            fact.active
                              ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25'
                              : 'border-slate-700 bg-slate-800/70 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {fact.active ? 'Active' : 'Off'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteFact(fact.id)}
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 min-h-[38px] min-w-[38px] flex items-center justify-center transition"
                          aria-label={`Delete pinned fact ${fact.text}`}
                          title="Delete fact"
                        >
                          <TrashSvg />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <>
              <div className="relative">
                <span className="text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                  <SearchSvg />
                </span>
                <input
                  type="search"
                  value={noteQuery}
                  onChange={(e) => setNoteQuery(e.target.value)}
                  placeholder="Search saved notes by title, tag, or content…"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700/80 focus:border-cyan-400 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none min-h-[44px]"
                  aria-label="Search saved notes"
                />
              </div>

              {filteredNotes.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-center space-y-1.5">
                  <p className="text-sm font-medium text-slate-200">
                    {noteQuery ? 'No matching saved notes found' : 'No offline notes saved yet'}
                  </p>
                  <p className="text-xs text-slate-400">
                    Tap the Save Note icon on any assistant response to store explanations or formulas for offline study.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredNotes.map((note) => {
                    const isExpanded = expandedNoteId === note.id;
                    const isCopied = copiedNoteId === note.id;
                    return (
                      <article
                        key={note.id}
                        className="rounded-xl border border-slate-800 bg-slate-900/75 p-3.5 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedNoteId((prev) => (prev === note.id ? null : note.id))
                            }
                            className="min-w-0 flex-1 text-left"
                          >
                            <h3 className="text-sm font-semibold text-white leading-snug break-words">
                              {note.title}
                            </h3>
                            <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
                              <span className="text-cyan-400">{note.tag}</span>
                              <span aria-hidden="true"> · </span>
                              <span>
                                {new Date(note.createdAt).toLocaleDateString([], {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })}
                              </span>
                            </div>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleCopyNote(note)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 min-h-[38px] transition"
                              aria-label={`Copy note ${note.title}`}
                              title="Copy note"
                            >
                              {isCopied ? (
                                <span className="text-emerald-400">
                                  <CheckSvg />
                                </span>
                              ) : (
                                <CopySvg />
                              )}
                              <span>{isCopied ? 'Copied' : 'Copy'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteNote(note.id)}
                              className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 min-h-[38px] min-w-[38px] flex items-center justify-center transition"
                              aria-label={`Delete note ${note.title}`}
                              title="Delete note"
                            >
                              <TrashSvg />
                            </button>
                          </div>
                        </div>

                        <div
                          onClick={() =>
                            setExpandedNoteId((prev) => (prev === note.id ? null : note.id))
                          }
                          className={`text-xs sm:text-sm text-slate-300 leading-relaxed whitespace-pre-wrap break-words cursor-pointer ${
                            isExpanded
                              ? 'pt-2 border-t border-slate-800/80 max-h-[45vh] overflow-y-auto'
                              : 'line-clamp-3'
                          }`}
                        >
                          {note.content}
                        </div>

                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedNoteId((prev) => (prev === note.id ? null : note.id))
                            }
                            className="text-xs font-medium text-cyan-400 hover:text-cyan-300 py-0.5"
                          >
                            {isExpanded ? 'Show less' : 'Read full note offline'}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Actions: Export JSON / Clear All */}
        <div className="px-4 sm:px-5 py-3 border-t border-slate-800/90 bg-[#0d1524] flex flex-wrap items-center justify-between gap-2 pb-safe">
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-800 min-h-[40px] whitespace-nowrap transition"
          >
            <DownloadSvg />
            <span>Export JSON</span>
          </button>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              disabled={pinnedFacts.length === 0 && savedNotes.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-rose-400 hover:bg-rose-950/40 disabled:opacity-40 disabled:pointer-events-none min-h-[40px] whitespace-nowrap transition"
            >
              <TrashSvg />
              <span>Clear All</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-rose-300">Erase pinned memory &amp; notes?</span>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200 hover:bg-slate-700 min-h-[36px]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                  setFeedback({ type: 'info', message: 'All local memory & notes cleared.' });
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-xs font-semibold text-white hover:bg-rose-500 min-h-[36px]"
              >
                Confirm Clear
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
