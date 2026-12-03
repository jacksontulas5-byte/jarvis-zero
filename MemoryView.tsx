import React, { useMemo, useState } from 'react';
import {
  Brain,
  Check,
  Clock,
  Pencil,
  Pin,
  Plus,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  MAX_PINNED_FACTS,
  MAX_PINNED_FACT_LENGTH,
  getPinnedFactSortMode,
  setPinnedFactSortMode,
  sortPinnedFacts,
  type PinnedFact,
  type PinnedFactSortMode,
} from '../services/memoryService';
import type { MemoryCategory, MemoryItem } from '../types';

interface MemoryViewProps {
  memories: MemoryItem[];
  memoryEnabled: boolean;
  onToggleMemorySystem: (enabled: boolean) => void;
  onSaveMemory: (memory: MemoryItem) => void;
  onDeleteMemory: (id: string) => void;
  pinnedFacts?: PinnedFact[];
  onAddPinnedFact?: (text: string) => {
    ok: boolean;
    error?: string;
    truncated?: boolean;
    duplicate?: boolean;
  };
  onTogglePinnedFact?: (id: string) => void;
  onDeletePinnedFact?: (id: string) => void;
}

const CATEGORIES: Array<{ id: MemoryCategory; label: string }> = [
  { id: 'preference', label: 'Preference' },
  { id: 'project', label: 'Ongoing Project' },
  { id: 'instruction', label: 'Standing Instruction' },
  { id: 'fact', label: 'Personal Fact' },
];

function formatPinnedTimestamp(fact: PinnedFact): string {
  const ts = fact.lastUsedAt ?? fact.updatedAt ?? fact.createdAt;
  const dateStr = new Date(ts).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });
  return fact.lastUsedAt ? `Last used ${dateStr}` : `Added ${dateStr}`;
}

export const MemoryView: React.FC<MemoryViewProps> = ({
  memories,
  memoryEnabled,
  onToggleMemorySystem,
  onSaveMemory,
  onDeleteMemory,
  pinnedFacts = [],
  onAddPinnedFact,
  onTogglePinnedFact,
  onDeletePinnedFact,
}) => {
  const [pinnedSortBy, setPinnedSortBy] = useState<PinnedFactSortMode>(() =>
    getPinnedFactSortMode()
  );
  const [pinnedDraft, setPinnedDraft] = useState('');
  const [pinnedFeedback, setPinnedFeedback] = useState<{
    type: 'error' | 'info';
    message: string;
  } | null>(null);

  const [filterCat, setFilterCat] = useState<'all' | MemoryCategory>('all');
  const [newCategory, setNewCategory] = useState<MemoryCategory>('preference');
  const [newContent, setNewContent] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editCategory, setEditCategory] = useState<MemoryCategory>('preference');

  const activePinnedCount = useMemo(
    () => pinnedFacts.filter((f) => f.active).length,
    [pinnedFacts]
  );

  const sortedPinnedFacts = useMemo(
    () => sortPinnedFacts(pinnedFacts, pinnedSortBy),
    [pinnedFacts, pinnedSortBy]
  );

  const filtered = useMemo(() => {
    if (filterCat === 'all') return memories;
    return memories.filter((m) => m.category === filterCat);
  }, [memories, filterCat]);

  const handleSortChange = (mode: PinnedFactSortMode) => {
    setPinnedSortBy(mode);
    setPinnedFactSortMode(mode);
  };

  const handleAddPinned = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddPinnedFact) return;
    const res = onAddPinnedFact(pinnedDraft);
    if (!res.ok) {
      setPinnedFeedback({
        type: 'error',
        message: res.error || 'Could not save pinned fact.',
      });
      return;
    }
    setPinnedDraft('');
    if (res.duplicate) {
      setPinnedFeedback({
        type: 'info',
        message: 'Fact is already pinned and marked active.',
      });
    } else if (res.truncated) {
      setPinnedFeedback({
        type: 'info',
        message: `Fact saved (trimmed to ${MAX_PINNED_FACT_LENGTH} characters).`,
      });
    } else {
      setPinnedFeedback({
        type: 'info',
        message: 'Pinned to local fast context.',
      });
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newContent.trim();
    if (!trimmed) return;
    const now = Date.now();
    onSaveMemory({
      id: `mem_${now}_${Math.random().toString(36).slice(2, 7)}`,
      category: newCategory,
      content: trimmed,
      enabled: true,
      createdAt: now,
      updatedAt: now,
    });
    setNewContent('');
  };

  const commitEdit = (item: MemoryItem) => {
    const trimmed = editContent.trim();
    if (!trimmed) return;
    onSaveMemory({
      ...item,
      category: editCategory,
      content: trimmed,
      updatedAt: Date.now(),
    });
    setEditingId(null);
  };

  return (
    <div className="flex-1 h-full overflow-y-auto bg-slate-50 dark:bg-[#090d14] p-4 sm:p-6">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header & System Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="space-y-1">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Brain className="w-5 h-5 text-sky-500" />
              <span>Personal Memory System</span>
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Manage your 15-item on-device pinned context and long-term IndexedDB memories. JARVIS ZERO only knows memories explicitly saved here.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onToggleMemorySystem(!memoryEnabled)}
            className={`shrink-0 px-4 py-2.5 rounded-xl text-xs font-semibold transition min-h-[44px] whitespace-nowrap ${
              memoryEnabled
                ? 'bg-sky-600 text-white hover:bg-sky-500'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            {memoryEnabled ? 'Memory Enabled' : 'Memory Disabled'}
          </button>
        </div>

        {/* Pinned Facts (On-Device Fast Context) */}
        <section
          aria-labelledby="pinned-facts-heading"
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2
                id="pinned-facts-heading"
                className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2"
              >
                <Pin className="w-4 h-4 text-cyan-500 shrink-0" />
                <span>Pinned Facts</span>
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                  {activePinnedCount} active · {pinnedFacts.length}/{MAX_PINNED_FACTS} used
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Injected automatically into prompts on every chat turn. Sort to keep your highest-value context at the top.
              </p>
            </div>

            {/* Sort Mode Segmented Control */}
            <div
              role="group"
              aria-label="Sort pinned facts"
              className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/80 self-start sm:self-auto shrink-0"
            >
              <button
                type="button"
                aria-pressed={pinnedSortBy === 'recent'}
                onClick={() => handleSortChange('recent')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium min-h-[36px] whitespace-nowrap transition ${
                  pinnedSortBy === 'recent'
                    ? 'bg-white dark:bg-slate-900 text-cyan-600 dark:text-cyan-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>Most Recent</span>
              </button>
              <button
                type="button"
                aria-pressed={pinnedSortBy === 'frequency'}
                onClick={() => handleSortChange('frequency')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium min-h-[36px] whitespace-nowrap transition ${
                  pinnedSortBy === 'frequency'
                    ? 'bg-white dark:bg-slate-900 text-cyan-600 dark:text-cyan-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                <span>Usage Frequency</span>
              </button>
            </div>
          </div>

          {onAddPinnedFact && (
            <form onSubmit={handleAddPinned} className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={pinnedDraft}
                  maxLength={MAX_PINNED_FACT_LENGTH}
                  onChange={(e) => {
                    setPinnedDraft(e.target.value);
                    if (pinnedFeedback) setPinnedFeedback(null);
                  }}
                  placeholder="Pin a short context fact (e.g., Preparing for JEE Physics & Calculus)…"
                  className="w-full px-3.5 py-2.5 pr-16 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none min-h-[44px]"
                  aria-label="New pinned fact"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-slate-400 tabular-nums pointer-events-none">
                  {pinnedDraft.length}/{MAX_PINNED_FACT_LENGTH}
                </span>
              </div>
              <button
                type="submit"
                disabled={pinnedFacts.length >= MAX_PINNED_FACTS || !pinnedDraft.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 disabled:pointer-events-none text-white text-sm font-medium min-h-[44px] whitespace-nowrap shrink-0 transition"
              >
                <Plus className="w-4 h-4" />
                <span>Pin Fact</span>
              </button>
            </form>
          )}

          {pinnedFeedback && (
            <div
              className={`rounded-xl px-3.5 py-2 text-xs border ${
                pinnedFeedback.type === 'error'
                  ? 'border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                  : 'border-cyan-500/35 bg-cyan-50 dark:bg-cyan-950/30 text-cyan-800 dark:text-cyan-200'
              }`}
            >
              {pinnedFeedback.message}
            </div>
          )}

          {sortedPinnedFacts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-5 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              No pinned facts yet. Add one above or type <code className="font-mono text-cyan-600 dark:text-cyan-300">/remember &lt;fact&gt;</code> in chat.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {sortedPinnedFacts.map((fact, idx) => (
                <li
                  key={fact.id}
                  className={`flex items-center justify-between gap-3 px-3.5 py-3 bg-white dark:bg-slate-900/50 transition ${
                    !fact.active ? 'opacity-60' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1 flex items-start gap-2.5">
                    <span className="text-xs font-mono text-slate-400 dark:text-slate-500 tabular-nums pt-0.5 shrink-0 w-6">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-slate-900 dark:text-slate-100 break-words leading-snug">
                        {fact.text}
                      </p>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                        <span className={fact.active ? 'text-cyan-600 dark:text-cyan-400 font-medium' : ''}>
                          {fact.active ? 'Active in prompt' : 'Paused'}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>Used {fact.usageCount ?? 0}×</span>
                        <span aria-hidden="true"> · </span>
                        <span>{formatPinnedTimestamp(fact)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {onTogglePinnedFact && (
                      <button
                        type="button"
                        onClick={() => onTogglePinnedFact(fact.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium min-h-[36px] border transition whitespace-nowrap ${
                          fact.active
                            ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/20'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {fact.active ? 'Active' : 'Off'}
                      </button>
                    )}
                    {onDeletePinnedFact && (
                      <button
                        type="button"
                        onClick={() => onDeletePinnedFact(fact.id)}
                        className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 min-h-[36px] min-w-[36px] flex items-center justify-center transition"
                        aria-label={`Delete pinned fact ${fact.text}`}
                        title="Delete pinned fact"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Add New Long-Term Memory */}
        <form
          onSubmit={handleAdd}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3"
        >
          <div className="text-sm font-semibold text-slate-900 dark:text-white">
            Add Long-Term Memory (IndexedDB)
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as MemoryCategory)}
              className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none min-h-[44px]"
              aria-label="Memory category"
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              placeholder="e.g., Prefer TypeScript examples with concise explanations…"
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none min-h-[44px]"
            />

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-medium hover:bg-sky-500 min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              <span>Save</span>
            </button>
          </div>
        </form>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setFilterCat('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium min-h-[36px] ${
              filterCat === 'all'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            All ({memories.length})
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilterCat(cat.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium min-h-[36px] ${
                filterCat === cat.id
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {cat.label} ({memories.filter((m) => m.category === cat.id).length})
            </button>
          ))}
        </div>

        {/* Memory List */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No memories saved in this category yet. Add one above or approve memory proposals from JARVIS ZERO during chat.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((item) => (
              <div
                key={item.id}
                className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 transition ${
                  !item.enabled ? 'opacity-60' : ''
                }`}
              >
                {editingId === item.id ? (
                  <div className="space-y-2.5">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <select
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value as MemoryCategory)}
                        className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="flex-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                        autoFocus
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Cancel</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => commitEdit(item)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-medium"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Save</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-sky-600 dark:text-sky-400 capitalize">
                          {item.category}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span className="tabular-nums">
                          Updated {new Date(item.updatedAt).toLocaleDateString()}
                        </span>
                        {!item.enabled && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span>Paused</span>
                          </>
                        )}
                      </div>
                      <p className="text-sm text-slate-900 dark:text-slate-100 leading-relaxed">
                        {item.content}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onSaveMemory({ ...item, enabled: !item.enabled, updatedAt: Date.now() })
                        }
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[36px]"
                      >
                        {item.enabled ? 'Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(item.id);
                          setEditContent(item.content);
                          setEditCategory(item.category);
                        }}
                        className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[36px] min-w-[36px] flex items-center justify-center"
                        aria-label="Edit memory"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMemory(item.id)}
                        className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 min-h-[36px] min-w-[36px] flex items-center justify-center"
                        aria-label="Delete memory"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
