import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { SavedNote } from '../services/memoryService';

interface AttachmentBottomSheetProps {
  open: boolean;
  savedNotes: SavedNote[];
  attachedNoteIds: string[];
  onClose: () => void;
  onSelectCamera: () => void;
  onSelectGallery: () => void;
  onSelectFiles: () => void;
  onSelectSavedNote: (note: SavedNote) => void;
}

const CameraSvg: React.FC = () => (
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
    <path d="M14.5 4h-5L7.5 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3.5l-2-3z" />
    <circle cx="12" cy="13" r="3.5" />
  </svg>
);

const GallerySvg: React.FC = () => (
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
    <rect x="3" y="3" width="18" height="18" rx="3" />
    <circle cx="8.5" cy="8.5" r="1.5" />
    <path d="M21 15l-5-5L5 21" />
  </svg>
);

const FilesSvg: React.FC = () => (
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
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <line x1="8" y1="13" x2="16" y2="13" />
    <line x1="8" y1="17" x2="13" y2="17" />
  </svg>
);

const SavedNotesSvg: React.FC = () => (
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
    <path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
  </svg>
);

const CloseSvg: React.FC = () => (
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
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const BackSvg: React.FC = () => (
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
    <polyline points="15 18 9 12 15 6" />
  </svg>
);

const SearchSvg: React.FC = () => (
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
    <circle cx="11" cy="11" r="7" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

const CheckSvg: React.FC = () => (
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
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

export const AttachmentBottomSheet: React.FC<AttachmentBottomSheetProps> = ({
  open,
  savedNotes,
  attachedNoteIds,
  onClose,
  onSelectCamera,
  onSelectGallery,
  onSelectFiles,
  onSelectSavedNote,
}) => {
  const [rendered, setRendered] = useState(open);
  const [visible, setVisible] = useState(false);
  const [subView, setSubView] = useState<'menu' | 'notes'>('menu');
  const [noteQuery, setNoteQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setRendered(true);
      setSubView('menu');
      setNoteQuery('');
      const frame = requestAnimationFrame(() => {
        setVisible(true);
      });
      return () => cancelAnimationFrame(frame);
    }
    setVisible(false);
    const timer = window.setTimeout(() => {
      setRendered(false);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (open && subView === 'notes') {
      const timer = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [open, subView]);

  const filteredNotes = useMemo(() => {
    const q = noteQuery.trim().toLowerCase();
    if (!q) return savedNotes;
    return savedNotes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.tag.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q)
    );
  }, [noteQuery, savedNotes]);

  if (!rendered) return null;

  const attachedSet = new Set(attachedNoteIds);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={subView === 'notes' ? 'Attach saved note' : 'Attach from device'}
    >
      {/* Dimmed Backdrop */}
      <div
        onClick={onClose}
        className={`fixed inset-0 bg-black/60 backdrop-blur-[2px] transition-opacity duration-200 motion-reduce:transition-none ${
          visible ? 'opacity-100' : 'opacity-0'
        }`}
        aria-hidden="true"
      />

      {/* Dark Bottom Sheet Surface (#141821 / #1b212c) */}
      <div
        className={`relative z-10 w-full max-w-xl rounded-t-[24px] bg-[#141821] text-slate-100 border border-white/[0.08] border-b-0 shadow-2xl transform transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none pb-[max(1.25rem,env(safe-area-inset-bottom))] ${
          visible ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0'
        }`}
      >
        {/* Top Drag Handle */}
        <div className="pt-3 pb-1 flex justify-center">
          <div
            onClick={onClose}
            className="w-10 h-1 rounded-full bg-white/20 cursor-pointer"
            aria-hidden="true"
          />
        </div>

        {subView === 'menu' ? (
          <div className="px-4 pt-2 pb-2 space-y-3.5">
            <div className="flex items-center justify-between px-1">
              <div>
                <h2 className="text-sm font-semibold text-slate-100 tracking-tight">
                  Attach to conversation
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Device files, photos, or local saved notes
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-100 hover:bg-[#1b212c] transition-colors"
                aria-label="Close attachment menu"
              >
                <CloseSvg />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSelectCamera();
                }}
                className="group flex items-center gap-3 p-3.5 rounded-2xl bg-[#1b212c] hover:bg-[#232b39] active:scale-[0.98] border border-white/[0.07] text-left transition-all min-h-[68px]"
              >
                <span className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                  <CameraSvg />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-100">Camera</span>
                  <span className="block text-xs text-slate-400 truncate">
                    Snap notes or pages
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSelectGallery();
                }}
                className="group flex items-center gap-3 p-3.5 rounded-2xl bg-[#1b212c] hover:bg-[#232b39] active:scale-[0.98] border border-white/[0.07] text-left transition-all min-h-[68px]"
              >
                <span className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center shrink-0">
                  <GallerySvg />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-100">Gallery</span>
                  <span className="block text-xs text-slate-400 truncate">
                    Existing photos
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSelectFiles();
                }}
                className="group flex items-center gap-3 p-3.5 rounded-2xl bg-[#1b212c] hover:bg-[#232b39] active:scale-[0.98] border border-white/[0.07] text-left transition-all min-h-[68px]"
              >
                <span className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                  <FilesSvg />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-100">Files</span>
                  <span className="block text-xs text-slate-400 truncate">
                    PDF, TXT, MD, CSV, DOC
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSubView('notes')}
                className="group flex items-center gap-3 p-3.5 rounded-2xl bg-[#1b212c] hover:bg-[#232b39] active:scale-[0.98] border border-white/[0.07] text-left transition-all min-h-[68px]"
              >
                <span className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                  <SavedNotesSvg />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-100">Saved Notes</span>
                  <span className="block text-xs text-slate-400 truncate tabular-nums">
                    {savedNotes.length === 1 ? '1 local note' : `${savedNotes.length} local notes`}
                  </span>
                </span>
              </button>
            </div>
          </div>
        ) : (
          <div className="px-4 pt-2 pb-2 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setSubView('menu')}
                  className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-[#1b212c] transition-colors shrink-0"
                  aria-label="Back to attachment options"
                >
                  <BackSvg />
                </button>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-slate-100 truncate">Saved Notes</h2>
                  <p className="text-xs text-slate-400 tabular-nums">
                    {filteredNotes.length} {filteredNotes.length === 1 ? 'note' : 'notes'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-100 hover:bg-[#1b212c] transition-colors shrink-0"
                aria-label="Close attachment menu"
              >
                <CloseSvg />
              </button>
            </div>

            {savedNotes.length > 0 && (
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
                  <SearchSvg />
                </span>
                <input
                  ref={searchInputRef}
                  type="text"
                  value={noteQuery}
                  onChange={(e) => setNoteQuery(e.target.value)}
                  placeholder="Filter saved notes…"
                  aria-label="Filter saved notes"
                  className="w-full h-11 pl-10 pr-3 rounded-xl bg-[#1b212c] border border-white/10 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500/70"
                />
              </div>
            )}

            <div className="max-h-[48vh] overflow-y-auto space-y-2 pr-0.5">
              {filteredNotes.length === 0 ? (
                <div className="rounded-2xl bg-[#1b212c] border border-white/[0.06] px-4 py-8 text-center">
                  <p className="text-sm font-medium text-slate-200">
                    {savedNotes.length === 0 ? 'No saved notes yet' : 'No matching notes'}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {savedNotes.length === 0
                      ? 'Save any JARVIS response via "Save Note" to attach it quickly here.'
                      : 'Try a different keyword or clear the filter.'}
                  </p>
                </div>
              ) : (
                filteredNotes.map((note) => {
                  const isAttached = attachedSet.has(note.id);
                  return (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => {
                        onSelectSavedNote(note);
                        onClose();
                      }}
                      className="w-full flex items-start justify-between gap-3 p-3.5 rounded-2xl bg-[#1b212c] hover:bg-[#232b39] active:scale-[0.99] border border-white/[0.07] text-left transition-all min-h-[60px]"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-100 truncate">
                            {note.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 tabular-nums">
                          <span>{note.tag}</span>
                          <span aria-hidden="true">·</span>
                          <span>{new Date(note.createdAt).toLocaleDateString()}</span>
                        </div>
                        <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                          {note.content}
                        </p>
                      </div>
                      {isAttached && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 shrink-0 pt-0.5">
                          <CheckSvg />
                          <span>Added</span>
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
