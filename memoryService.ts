export const PINNED_FACTS_STORAGE_KEY = 'jarvis_pinned_facts';
export const SAVED_NOTES_STORAGE_KEY = 'jarvis_saved_notes';
export const PINNED_SORT_PREF_KEY = 'jarvis_pinned_facts_sort';
export const LOCAL_MEMORY_UPDATED_EVENT = 'jarvis-local-memory-updated';

export const MAX_PINNED_FACTS = 15;
export const MAX_PINNED_FACT_LENGTH = 120;

export type PinnedFactSortMode = 'recent' | 'frequency';

export interface PinnedFact {
  id: string;
  text: string;
  active: boolean;
  usageCount: number;
  lastUsedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface SavedNote {
  id: string;
  title: string;
  content: string;
  tag: string;
  createdAt: number;
}

function isBrowserStorageAvailable(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

function notifyMemoryUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(LOCAL_MEMORY_UPDATED_EVENT));
  }
}

function readJsonArray<T>(key: string): T[] {
  if (!isBrowserStorageAvailable()) return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeJsonArray<T>(key: string, items: T[]): void {
  if (!isBrowserStorageAvailable()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
    notifyMemoryUpdated();
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getPinnedFacts(): PinnedFact[] {
  const raw = readJsonArray<Partial<PinnedFact>>(PINNED_FACTS_STORAGE_KEY);
  const valid: PinnedFact[] = [];
  for (const item of raw) {
    if (!item || typeof item.text !== 'string') continue;
    const text = item.text.replace(/\s+/g, ' ').trim().slice(0, MAX_PINNED_FACT_LENGTH);
    if (!text) continue;
    valid.push({
      id:
        typeof item.id === 'string' && item.id
          ? item.id
          : `pf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      text,
      active: typeof item.active === 'boolean' ? item.active : true,
      usageCount:
        typeof item.usageCount === 'number' && Number.isFinite(item.usageCount) && item.usageCount >= 0
          ? Math.floor(item.usageCount)
          : 0,
      lastUsedAt: typeof item.lastUsedAt === 'number' ? item.lastUsedAt : null,
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
      updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
    });
    if (valid.length >= MAX_PINNED_FACTS) break;
  }
  return valid;
}

export function getActivePinnedFacts(): PinnedFact[] {
  return getPinnedFacts().filter((fact) => fact.active);
}

export function getPinnedFactSortMode(): PinnedFactSortMode {
  if (!isBrowserStorageAvailable()) return 'recent';
  try {
    const val = window.localStorage.getItem(PINNED_SORT_PREF_KEY);
    return val === 'frequency' ? 'frequency' : 'recent';
  } catch {
    return 'recent';
  }
}

export function setPinnedFactSortMode(mode: PinnedFactSortMode): void {
  if (!isBrowserStorageAvailable()) return;
  try {
    window.localStorage.setItem(PINNED_SORT_PREF_KEY, mode);
  } catch {
    // ignore
  }
}

function getPinnedRecencyTimestamp(fact: PinnedFact): number {
  return Math.max(fact.lastUsedAt ?? 0, fact.updatedAt ?? 0, fact.createdAt ?? 0);
}

export function sortPinnedFacts(
  facts: PinnedFact[],
  sortBy: PinnedFactSortMode
): PinnedFact[] {
  const copy = [...facts];
  if (sortBy === 'frequency') {
    copy.sort((a, b) => {
      const freqDiff = (b.usageCount ?? 0) - (a.usageCount ?? 0);
      if (freqDiff !== 0) return freqDiff;
      return getPinnedRecencyTimestamp(b) - getPinnedRecencyTimestamp(a);
    });
    return copy;
  }
  copy.sort((a, b) => {
    const recencyDiff = getPinnedRecencyTimestamp(b) - getPinnedRecencyTimestamp(a);
    if (recencyDiff !== 0) return recencyDiff;
    return (b.usageCount ?? 0) - (a.usageCount ?? 0);
  });
  return copy;
}

export function recordPinnedFactsUsage(activeTexts: string[]): PinnedFact[] {
  const current = getPinnedFacts();
  if (current.length === 0 || activeTexts.length === 0) return current;
  const activeSet = new Set(activeTexts.map((t) => t.trim().toLowerCase()));
  const now = Date.now();
  let changed = false;
  const next = current.map((fact) => {
    if (fact.active && activeSet.has(fact.text.trim().toLowerCase())) {
      changed = true;
      return {
        ...fact,
        usageCount: (fact.usageCount ?? 0) + 1,
        lastUsedAt: now,
      };
    }
    return fact;
  });
  if (changed) {
    writeJsonArray(PINNED_FACTS_STORAGE_KEY, next);
  }
  return next;
}

export function addPinnedFact(rawText: string): {
  ok: boolean;
  fact?: PinnedFact;
  facts: PinnedFact[];
  truncated?: boolean;
  duplicate?: boolean;
  error?: string;
} {
  const current = getPinnedFacts();
  const normalized = rawText.replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return {
      ok: false,
      facts: current,
      error: 'Please enter a non-empty fact (up to 120 characters).',
    };
  }

  const truncated = normalized.length > MAX_PINNED_FACT_LENGTH;
  const text = normalized.slice(0, MAX_PINNED_FACT_LENGTH);

  const existing = current.find((f) => f.text.toLowerCase() === text.toLowerCase());
  if (existing) {
    const updatedFact: PinnedFact = {
      ...existing,
      active: true,
      updatedAt: Date.now(),
    };
    const updated = current.map((f) => (f.id === existing.id ? updatedFact : f));
    writeJsonArray(PINNED_FACTS_STORAGE_KEY, updated);
    return {
      ok: true,
      fact: updatedFact,
      facts: updated,
      truncated,
      duplicate: true,
    };
  }

  if (current.length >= MAX_PINNED_FACTS) {
    return {
      ok: false,
      facts: current,
      error: `Pinned memory is full (${MAX_PINNED_FACTS}/${MAX_PINNED_FACTS}). Delete a fact to add another.`,
    };
  }

  const now = Date.now();
  const fact: PinnedFact = {
    id: `pf_${now}_${Math.random().toString(36).slice(2, 6)}`,
    text,
    active: true,
    usageCount: 0,
    lastUsedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  const next = [fact, ...current];
  writeJsonArray(PINNED_FACTS_STORAGE_KEY, next);
  return {
    ok: true,
    fact,
    facts: next,
    truncated,
  };
}

export function togglePinnedFact(id: string): PinnedFact[] {
  const current = getPinnedFacts();
  const next = current.map((fact) =>
    fact.id === id ? { ...fact, active: !fact.active, updatedAt: Date.now() } : fact
  );
  writeJsonArray(PINNED_FACTS_STORAGE_KEY, next);
  return next;
}

export function deletePinnedFact(id: string): PinnedFact[] {
  const current = getPinnedFacts();
  const next = current.filter((fact) => fact.id !== id);
  writeJsonArray(PINNED_FACTS_STORAGE_KEY, next);
  return next;
}

export function getSavedNotes(): SavedNote[] {
  const raw = readJsonArray<Partial<SavedNote>>(SAVED_NOTES_STORAGE_KEY);
  const valid: SavedNote[] = [];
  for (const item of raw) {
    if (!item || typeof item.content !== 'string' || !item.content.trim()) continue;
    valid.push({
      id:
        typeof item.id === 'string' && item.id
          ? item.id
          : `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title:
        typeof item.title === 'string' && item.title.trim()
          ? item.title.trim()
          : deriveNoteTitle(item.content),
      content: item.content,
      tag: typeof item.tag === 'string' && item.tag.trim() ? item.tag.trim() : 'General',
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
    });
  }
  return valid.sort((a, b) => b.createdAt - a.createdAt);
}

export function deriveNoteTitle(content: string): string {
  const firstLine =
    content
      .split(/\r?\n/)
      .map((line) => line.replace(/^#{1,6}\s*/, '').replace(/[*_`>-]/g, '').trim())
      .find((line) => line.length > 0) ?? 'Study Note';
  if (firstLine.length <= 64) return firstLine;
  return `${firstLine.slice(0, 61).trimEnd()}…`;
}

export function deriveNoteTag(mode?: string, content?: string): string {
  if (mode === 'coding') return 'Coding';
  if (mode === 'reasoning') return 'Math & Logic';
  if (mode === 'research') return 'Research';
  if (mode === 'document') return 'Summary';
  if (mode === 'image') return 'Diagram';
  if (mode === 'audio') return 'Audio Note';
  const lower = (content ?? '').toLowerCase();
  if (/(equation|theorem|formula|physics|calculus|integral|matrix)/.test(lower)) {
    return 'Formula & Science';
  }
  if (/(```|function |const |import |class )/.test(lower)) {
    return 'Code';
  }
  return 'Study Note';
}

export function addSavedNote(input: {
  title?: string;
  content: string;
  tag?: string;
}): {
  ok: boolean;
  note?: SavedNote;
  notes: SavedNote[];
  error?: string;
} {
  const current = getSavedNotes();
  const content = input.content.trim();
  if (!content) {
    return {
      ok: false,
      notes: current,
      error: 'Cannot save an empty response as a note.',
    };
  }

  const now = Date.now();
  const note: SavedNote = {
    id: `note_${now}_${Math.random().toString(36).slice(2, 6)}`,
    title: input.title?.trim() || deriveNoteTitle(content),
    content,
    tag: input.tag?.trim() || 'Study Note',
    createdAt: now,
  };

  const next = [note, ...current];
  writeJsonArray(SAVED_NOTES_STORAGE_KEY, next);
  return {
    ok: true,
    note,
    notes: next,
  };
}

export function deleteSavedNote(id: string): SavedNote[] {
  const current = getSavedNotes();
  const next = current.filter((note) => note.id !== id);
  writeJsonArray(SAVED_NOTES_STORAGE_KEY, next);
  return next;
}

export function searchSavedNotes(query: string, notes?: SavedNote[]): SavedNote[] {
  const list = notes ?? getSavedNotes();
  const q = query.trim().toLowerCase();
  if (!q) return list;
  return list.filter(
    (note) =>
      note.title.toLowerCase().includes(q) ||
      note.tag.toLowerCase().includes(q) ||
      note.content.toLowerCase().includes(q)
  );
}

export function exportLocalMemoryData(): {
  app: 'JARVIS ZERO';
  exportedAt: number;
  jarvis_pinned_facts: PinnedFact[];
  jarvis_saved_notes: SavedNote[];
} {
  return {
    app: 'JARVIS ZERO',
    exportedAt: Date.now(),
    jarvis_pinned_facts: getPinnedFacts(),
    jarvis_saved_notes: getSavedNotes(),
  };
}

export function exportLocalMemoryAsJson(): string {
  return JSON.stringify(exportLocalMemoryData(), null, 2);
}

export function clearAllLocalMemoryData(): void {
  if (isBrowserStorageAvailable()) {
    try {
      window.localStorage.removeItem(PINNED_FACTS_STORAGE_KEY);
      window.localStorage.removeItem(SAVED_NOTES_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  notifyMemoryUpdated();
}

export function subscribeLocalMemoryChanges(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleCustom = () => callback();
  const handleStorage = (e: StorageEvent) => {
    if (
      e.key === PINNED_FACTS_STORAGE_KEY ||
      e.key === SAVED_NOTES_STORAGE_KEY ||
      e.key === null
    ) {
      callback();
    }
  };
  window.addEventListener(LOCAL_MEMORY_UPDATED_EVENT, handleCustom);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(LOCAL_MEMORY_UPDATED_EVENT, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
}
