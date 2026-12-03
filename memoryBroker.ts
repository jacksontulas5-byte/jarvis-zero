import { selectRelevantMemories } from './aiClient';
import { specialistAgentRegistry } from './specialistAgents';
import type {
  Conversation,
  CoreOrchestrationRun,
  MemoryCategory,
  MemoryItem,
  ResearchReport,
  SavedDocument,
  SpecialistAgentConfig,
  SpecialistAgentId,
} from '../types';

export interface AuthorizedMemoryContext {
  memories: Array<{ category: string; content: string }>;
  accessibleCount: number;
  restrictedCount: number;
  scopeSummary: string;
}

/**
 * Mediates shared memory & knowledge access per specialist agent and user settings.
 * Ensures agents only receive enabled memories matching their authorized categories.
 */
export function resolveAuthorizedMemoryContext(params: {
  allMemories: MemoryItem[];
  memoryEnabled: boolean;
  agentId: SpecialistAgentId;
  agentConfig?: SpecialistAgentConfig;
  queryText: string;
  maxItems?: number;
}): AuthorizedMemoryContext {
  const {
    allMemories,
    memoryEnabled,
    agentId,
    agentConfig,
    queryText,
    maxItems = 12,
  } = params;

  if (!memoryEnabled) {
    return {
      memories: [],
      accessibleCount: 0,
      restrictedCount: allMemories.length,
      scopeSummary: 'Global memory disabled by user.',
    };
  }

  if (agentConfig && !agentConfig.allowMemoryAccess) {
    return {
      memories: [],
      accessibleCount: 0,
      restrictedCount: allMemories.filter((m) => m.enabled).length,
      scopeSummary: `Memory access revoked for ${specialistAgentRegistry.getAgent(agentId).shortLabel}.`,
    };
  }

  const def = specialistAgentRegistry.getAgent(agentId);
  const allowedCats = new Set(def.allowedMemoryCategories);
  const permittedPool = allMemories.filter((m) => m.enabled && allowedCats.has(m.category));
  const selected = selectRelevantMemories(permittedPool, queryText, maxItems);

  return {
    memories: selected,
    accessibleCount: selected.length,
    restrictedCount: Math.max(0, allMemories.filter((m) => m.enabled).length - permittedPool.length),
    scopeSummary: `Authorized [${def.allowedMemoryCategories.join(', ')}]: ${selected.length} injected.`,
  };
}

export interface SharedKnowledgeSnapshot {
  documentsMatched: Array<{ id: string; title: string; excerpt: string }>;
  researchMatched: Array<{ id: string; topic: string; excerpt: string }>;
  conversationsMatched: Array<{ id: string; title: string }>;
  pastCoreRunsMatched: Array<{ id: string; title: string; summary: string }>;
}

/**
 * Unified read-only query across saved documents, research reports, chats, and past CORE runs.
 */
export function querySharedKnowledge(params: {
  query: string;
  documents: SavedDocument[];
  researchReports: ResearchReport[];
  conversations: Conversation[];
  coreRuns: CoreOrchestrationRun[];
}): SharedKnowledgeSnapshot {
  const q = params.query.trim().toLowerCase();
  const match = (text: string) => !q || text.toLowerCase().includes(q);

  return {
    documentsMatched: params.documents
      .filter((d) => match(d.title) || match(d.content) || d.tags.some((t) => match(t)))
      .slice(0, 5)
      .map((d) => ({
        id: d.id,
        title: d.title,
        excerpt: d.content.slice(0, 240),
      })),
    researchMatched: params.researchReports
      .filter((r) => match(r.topic) || match(r.reportMarkdown))
      .slice(0, 4)
      .map((r) => ({
        id: r.id,
        topic: r.topic,
        excerpt: r.reportMarkdown.slice(0, 240),
      })),
    conversationsMatched: params.conversations
      .filter((c) => !c.isArchived && (match(c.title) || c.messages.some((m) => match(m.content))))
      .slice(0, 5)
      .map((c) => ({
        id: c.id,
        title: c.title,
      })),
    pastCoreRunsMatched: params.coreRuns
      .filter(
        (r) =>
          r.status === 'completed' &&
          (match(r.title) || match(r.objective) || match(r.verification?.synthesizedReport ?? ''))
      )
      .slice(0, 3)
      .map((r) => ({
        id: r.id,
        title: r.title,
        summary: (r.verification?.synthesizedReport || r.objective).slice(0, 240),
      })),
  };
}

export interface MemoryGovernanceSummary {
  memoryEnabled: boolean;
  totalCount: number;
  enabledCount: number;
  byCategory: Record<MemoryCategory, number>;
}

/**
 * Summarizes stored user memories and active category counts for JARVIS CORE governance UI.
 */
export function getMemoryGovernanceSummary(
  memories: MemoryItem[],
  memoryEnabled: boolean
): MemoryGovernanceSummary {
  const byCategory: Record<MemoryCategory, number> = {
    preference: 0,
    project: 0,
    instruction: 0,
    fact: 0,
  };
  let enabledCount = 0;

  for (const item of memories) {
    if (item.enabled) {
      enabledCount += 1;
      byCategory[item.category] = (byCategory[item.category] ?? 0) + 1;
    }
  }

  return {
    memoryEnabled,
    totalCount: memories.length,
    enabledCount,
    byCategory,
  };
}
