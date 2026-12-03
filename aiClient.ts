import type {
  ChatMessage,
  Citation,
  IntelligenceMode,
  MemoryItem,
  ModelId,
  ResearchStage,
  ThinkingDepth,
  VerbosityMode,
} from '../types';
import type { VaultPromptExcerpt } from '../types/knowledgeVault';
import { getActivePinnedFacts } from './memoryService';

export const LOCAL_HISTORY_MESSAGE_LIMIT = 8;

export interface PendingToolCall {
  id?: string;
  name: string;
  args: Record<string, unknown>;
}

export interface StreamCallbacks {
  onText: (delta: string) => void;
  onCitations?: (citations: Citation[]) => void;
  onToolResult: (event: { id: string; name: string; args: Record<string, unknown>; result: unknown }) => void;
  onPendingTools: (event: {
    history: unknown[];
    modelContent: unknown;
    functionCalls: PendingToolCall[];
  }) => void;
  onUsage: (usage: { promptTokens: number; outputTokens: number; totalTokens: number }) => void;
  onDone: () => void;
  onError: (err: { code: string; message: string }) => void;
}

export interface ResearchStreamCallbacks {
  onStage: (stageId: string, status: ResearchStage['status'], detail?: string) => void;
  onCitations: (citations: Citation[]) => void;
  onText: (delta: string) => void;
  onUsage: (usage: { promptTokens: number; outputTokens: number; totalTokens: number }) => void;
  onDone: () => void;
  onError: (err: { code: string; message: string }) => void;
}

/**
 * Retrieves the most relevant enabled long-term memories while keeping token overhead low.
 * Standing instructions are always prioritized; other memories are scored by keyword overlap.
 */
export function selectRelevantMemories(
  allMemories: MemoryItem[],
  queryText: string,
  maxItems = 12
): Array<{ category: string; content: string }> {
  const active = allMemories.filter((m) => m.enabled);
  if (active.length <= maxItems) {
    return active.map((m) => ({ category: m.category, content: m.content }));
  }

  const queryWords = new Set(
    queryText
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2)
  );

  const scored = active.map((m) => {
    let score = m.category === 'instruction' ? 100 : m.category === 'project' ? 20 : 10;
    const lower = m.content.toLowerCase();
    for (const w of queryWords) {
      if (lower.includes(w)) score += 15;
    }
    score += Math.min(5, (m.updatedAt / Date.now()) * 5);
    return { item: m, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, maxItems).map((s) => ({
    category: s.item.category,
    content: s.item.content,
  }));
}

export function estimateContextTokens(
  messages: ChatMessage[],
  memories: Array<{ category: string; content: string }>,
  pinnedFacts: string[] = []
): number {
  let chars = 1200;
  for (const m of memories) {
    chars += m.content.length + 20;
  }
  for (const fact of pinnedFacts) {
    chars += fact.length + 4;
  }
  let mediaTokens = 0;
  for (const msg of messages) {
    chars += msg.content.length;
    if (msg.attachments) {
      for (const att of msg.attachments) {
        if (att.kind === 'image') mediaTokens += 300;
        else if (att.kind === 'audio') mediaTokens += Math.max(400, Math.ceil(att.size / 1200));
        else if (att.extractedText) chars += Math.min(att.extractedText.length, 48000);
      }
    }
  }
  return Math.ceil(chars / 4) + mediaTokens;
}

export async function streamChatCompletion(
  params: {
    model: ModelId;
    intelligenceMode?: IntelligenceMode;
    thinkingLevel: ThinkingDepth;
    verbosity: VerbosityMode;
    memoryEnabled: boolean;
    memories: Array<{ category: string; content: string }>;
    pinnedFacts?: string[];
    voiceSession?: boolean;
    voiceConcise?: boolean;
    specialistDirective?: string;
    vaultExcerpts?: VaultPromptExcerpt[];
    messages?: ChatMessage[];
    continuation?: {
      history: unknown[];
      modelContent: unknown;
      functionResponses: Array<{
        id?: string;
        name: string;
        response: Record<string, unknown>;
      }>;
    };
  },
  callbacks: StreamCallbacks,
  signal: AbortSignal
): Promise<void> {
  const activePinnedFacts =
    params.pinnedFacts ?? getActivePinnedFacts().map((fact) => fact.text);
  const compactMessages = (params.messages ?? []).slice(-LOCAL_HISTORY_MESSAGE_LIMIT);

  const payload = params.continuation
    ? {
        model: params.model,
        intelligenceMode: params.intelligenceMode ?? 'standard',
        thinkingLevel: params.thinkingLevel,
        verbosity: params.verbosity,
        memoryEnabled: params.memoryEnabled,
        memories: params.memories,
        pinnedFacts: activePinnedFacts,
        voiceSession: params.voiceSession,
        voiceConcise: params.voiceConcise,
        specialistDirective: params.specialistDirective,
        vaultExcerpts: params.vaultExcerpts,
        continuation: params.continuation,
      }
    : {
        model: params.model,
        intelligenceMode: params.intelligenceMode ?? 'standard',
        thinkingLevel: params.thinkingLevel,
        verbosity: params.verbosity,
        memoryEnabled: params.memoryEnabled,
        memories: params.memories,
        pinnedFacts: activePinnedFacts,
        voiceSession: params.voiceSession,
        voiceConcise: params.voiceConcise,
        specialistDirective: params.specialistDirective,
        vaultExcerpts: params.vaultExcerpts,
        messages: compactMessages.map((m, idx) => {
          const isRecentTurn = idx >= compactMessages.length - 2;
          return {
            role: m.role,
            content: m.content,
            attachments: m.attachments?.map((a) => ({
              name: a.name,
              mimeType: a.mimeType,
              kind: a.kind,
              extractedText: a.extractedText,
              base64Data: isRecentTurn ? a.base64Data : undefined,
            })),
          };
        }),
      };

  const response = await fetch('/api/chat/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok || !response.body) {
    const text = await response.text().catch(() => 'Server stream error');
    callbacks.onError({ code: `HTTP_${response.status}`, message: text });
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n\n');
    buffer = lines.pop() ?? '';

    for (const block of lines) {
      const dataLine = block.split('\n').find((l) => l.startsWith('data: '));
      if (!dataLine) continue;

      try {
        const event = JSON.parse(dataLine.slice(6)) as {
          type: string;
          text?: string;
          citations?: Citation[];
          id?: string;
          name?: string;
          args?: Record<string, unknown>;
          result?: unknown;
          history?: unknown[];
          modelContent?: unknown;
          functionCalls?: PendingToolCall[];
          promptTokens?: number;
          outputTokens?: number;
          totalTokens?: number;
          code?: string;
          message?: string;
        };

        if (event.type === 'text' && event.text) {
          callbacks.onText(event.text);
        } else if (event.type === 'citations' && Array.isArray(event.citations)) {
          callbacks.onCitations?.(event.citations);
        } else if (event.type === 'tool_result' && event.name) {
          callbacks.onToolResult({
            id: event.id ?? `tool_${Date.now()}`,
            name: event.name,
            args: event.args ?? {},
            result: event.result,
          });
        } else if (event.type === 'pending_tools' && event.functionCalls) {
          callbacks.onPendingTools({
            history: event.history ?? [],
            modelContent: event.modelContent,
            functionCalls: event.functionCalls,
          });
          return;
        } else if (event.type === 'usage') {
          callbacks.onUsage({
            promptTokens: event.promptTokens ?? 0,
            outputTokens: event.outputTokens ?? 0,
            totalTokens: event.totalTokens ?? 0,
          });
        } else if (event.type === 'error') {
          callbacks.onError({
            code: event.code ?? 'STREAM_ERROR',
            message: event.message ?? 'Streaming error occurred.',
          });
          return;
        } else if (event.type === 'done') {
          callbacks.onDone();
          return;
        }
      } catch {
        // Ignore malformed SSE chunk
      }
    }
  }
}

export async function streamDeepResearch(
  params: {
    topic: string;
    depth: 'focused' | 'comprehensive';
    memoryEnabled: boolean;
    memories: Array<{ category: string; content: string }>;
  },
  callbacks: ResearchStreamCallbacks,
  signal: AbortSignal
): Promise<void> {
  const response = await fetch('/api/research/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
    signal,
  });

  if (!response.ok || !response.body) {
    const text = await response.text().catch(() => 'Deep research stream failed.');
    callbacks.onError({ code: `HTTP_${response.status}`, message: text });
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split('\n\n');
    buffer = blocks.pop() ?? '';

    for (const block of blocks) {
      const dataLine = block.split('\n').find((l) => l.startsWith('data: '));
      if (!dataLine) continue;

      try {
        const event = JSON.parse(dataLine.slice(6)) as {
          type: string;
          stageId?: string;
          status?: ResearchStage['status'];
          detail?: string;
          citations?: Citation[];
          text?: string;
          promptTokens?: number;
          outputTokens?: number;
          totalTokens?: number;
          code?: string;
          message?: string;
        };

        if (event.type === 'stage' && event.stageId && event.status) {
          callbacks.onStage(event.stageId, event.status, event.detail);
        } else if (event.type === 'citations' && Array.isArray(event.citations)) {
          callbacks.onCitations(event.citations);
        } else if (event.type === 'text' && event.text) {
          callbacks.onText(event.text);
        } else if (event.type === 'usage') {
          callbacks.onUsage({
            promptTokens: event.promptTokens ?? 0,
            outputTokens: event.outputTokens ?? 0,
            totalTokens: event.totalTokens ?? 0,
          });
        } else if (event.type === 'error') {
          callbacks.onError({
            code: event.code ?? 'RESEARCH_ERROR',
            message: event.message ?? 'Deep research failed.',
          });
          return;
        } else if (event.type === 'done') {
          callbacks.onDone();
          return;
        }
      } catch {
        // Ignore malformed SSE chunk
      }
    }
  }
}

export async function transcribeAudioFile(params: {
  base64Data: string;
  mimeType: string;
  fileName: string;
  prompt?: string;
}): Promise<{
  ok: boolean;
  transcript?: string;
  model?: string;
  usage?: { promptTokens: number; outputTokens: number; totalTokens: number };
  error?: string;
}> {
  try {
    const res = await fetch('/api/audio/transcribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = (await res.json()) as {
      transcript?: string;
      model?: string;
      usage?: { promptTokens: number; outputTokens: number; totalTokens: number };
      error?: string;
    };
    if (!res.ok) {
      return { ok: false, error: data.error || `HTTP ${res.status}` };
    }
    return {
      ok: true,
      transcript: data.transcript || '',
      model: data.model,
      usage: data.usage,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Transcription request failed' };
  }
}

export async function synthesizeVoiceAudio(
  params: {
    text: string;
    voiceName?: string;
  },
  signal?: AbortSignal
): Promise<{
  ok: boolean;
  audioBase64?: string;
  mimeType?: string;
  model?: string;
  error?: string;
}> {
  try {
    const res = await fetch('/api/voice/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal,
    });
    const data = (await res.json()) as {
      ok?: boolean;
      audioBase64?: string;
      mimeType?: string;
      model?: string;
      error?: string;
    };
    if (!res.ok || !data.ok || !data.audioBase64) {
      return { ok: false, error: data.error || `HTTP ${res.status}` };
    }
    return {
      ok: true,
      audioBase64: data.audioBase64,
      mimeType: data.mimeType || 'audio/wav',
      model: data.model,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Voice synthesis request failed',
    };
  }
}

export async function generateConversationTitle(
  userMessage: string,
  assistantMessage: string
): Promise<string | null> {
  try {
    const res = await fetch('/api/chat/title', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userMessage, assistantMessage }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { title?: string };
    return data.title || null;
  } catch {
    return null;
  }
}

export async function fetchUrlViaServer(url: string): Promise<{
  ok: boolean;
  data?: { url: string; excerpt: string };
  error?: string;
}> {
  try {
    const res = await fetch('/api/tools/fetch-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    const json = (await res.json()) as { url?: string; excerpt?: string; error?: string };
    if (!res.ok) {
      return { ok: false, error: json.error || `HTTP ${res.status}` };
    }
    return {
      ok: true,
      data: { url: json.url || url, excerpt: json.excerpt || '' },
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

export async function evaluateMathViaServer(expression: string): Promise<{
  ok: boolean;
  result?: string;
  error?: string;
}> {
  try {
    const res = await fetch('/api/tools/math', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expression }),
    });
    const json = (await res.json()) as { ok?: boolean; result?: string; error?: string };
    if (!res.ok || !json.ok) {
      return { ok: false, error: json.error || `HTTP ${res.status}` };
    }
    return { ok: true, result: json.result };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Math API error' };
  }
}

export interface PlannedStepPayload {
  id: string;
  title: string;
  toolName: string;
  args: Record<string, unknown>;
  requiresPermission: boolean;
  permissionReason?: string;
  rationale: string;
}

export async function planAgentWorkflow(params: {
  objective: string;
  contextSnapshot?: {
    tasksCount?: number;
    upcomingEventsCount?: number;
    documentsCount?: number;
  };
  memories?: Array<{ category: string; content: string }>;
}): Promise<{
  ok: boolean;
  title?: string;
  feasibilityNotes?: string;
  requiredCapabilities?: string[];
  steps?: PlannedStepPayload[];
  usage?: { promptTokens: number; outputTokens: number; totalTokens: number };
  error?: string;
}> {
  try {
    const res = await fetch('/api/agent/plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const json = (await res.json()) as {
      title?: string;
      feasibilityNotes?: string;
      requiredCapabilities?: string[];
      steps?: PlannedStepPayload[];
      usage?: { promptTokens: number; outputTokens: number; totalTokens: number };
      error?: string;
    };
    if (!res.ok) {
      return { ok: false, error: json.error || `HTTP ${res.status}` };
    }
    return {
      ok: true,
      title: json.title,
      feasibilityNotes: json.feasibilityNotes,
      requiredCapabilities: json.requiredCapabilities ?? [],
      steps: json.steps ?? [],
      usage: json.usage,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Planning failed' };
  }
}

export async function executeAgentAiStep(
  params: {
    objective: string;
    stepTitle: string;
    prompt: string;
    priorOutputs: Array<{ stepTitle: string; output: string }>;
    memories?: Array<{ category: string; content: string }>;
  },
  signal?: AbortSignal
): Promise<{
  ok: boolean;
  output?: string;
  usage?: { promptTokens: number; outputTokens: number; totalTokens: number };
  error?: string;
}> {
  try {
    const res = await fetch('/api/agent/execute-step', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal,
    });
    const json = (await res.json()) as {
      output?: string;
      usage?: { promptTokens: number; outputTokens: number; totalTokens: number };
      error?: string;
    };
    if (!res.ok) {
      return { ok: false, error: json.error || `HTTP ${res.status}` };
    }
    return { ok: true, output: json.output || '', usage: json.usage };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Step execution failed' };
  }
}

export async function replanAgentWorkflow(params: {
  objective: string;
  failedStepTitle: string;
  errorMessage: string;
  completedSummary: string;
}): Promise<{
  ok: boolean;
  adjustmentNote?: string;
  steps?: PlannedStepPayload[];
  error?: string;
}> {
  try {
    const res = await fetch('/api/agent/replan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const json = (await res.json()) as {
      adjustmentNote?: string;
      steps?: PlannedStepPayload[];
      error?: string;
    };
    if (!res.ok) {
      return { ok: false, error: json.error || `HTTP ${res.status}` };
    }
    return {
      ok: true,
      adjustmentNote: json.adjustmentNote,
      steps: json.steps ?? [],
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Replanning failed' };
  }
}

export interface ParsedProductivityEntry {
  kind: 'task' | 'event' | 'reminder';
  title: string;
  description?: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  project?: string;
  category?: string;
  location?: string;
  startAtIso?: string;
  endAtIso?: string;
  dueAtIso?: string;
  triggerAtIso?: string;
  recurrence?: 'none' | 'daily' | 'weekly' | 'monthly';
}

export async function parseNaturalProductivityInput(text: string): Promise<{
  ok: boolean;
  parsed?: ParsedProductivityEntry;
  error?: string;
}> {
  try {
    const res = await fetch('/api/productivity/parse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    const json = (await res.json()) as {
      ok?: boolean;
      parsed?: ParsedProductivityEntry;
      error?: string;
    };
    if (!res.ok || !json.ok || !json.parsed) {
      return { ok: false, error: json.error || `HTTP ${res.status}` };
    }
    return { ok: true, parsed: json.parsed };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Parse failed' };
  }
}

export interface CoreServerRouteResult {
  ok: boolean;
  modelUsed?: string;
  title?: string;
  complexity?: 'simple' | 'moderate' | 'complex';
  recommendedModel?: ModelId;
  recommendedMode?: IntelligenceMode;
  routingReason?: string;
  selectedAgents?: string[];
  subtasks?: Array<{
    id: string;
    order: number;
    title: string;
    agentId: string;
    toolHint: string;
    args: Record<string, unknown>;
    instruction: string;
    requiresPermission: boolean;
    permissionReason?: string;
  }>;
  usage?: { promptTokens: number; outputTokens: number; totalTokens: number };
  error?: string;
}

export async function routeObjectiveViaCore(params: {
  objective: string;
  enabledAgents: string[];
  contextSnapshot: {
    tasksCount: number;
    upcomingEventsCount: number;
    documentsCount: number;
    memoriesCount: number;
  };
  hasAttachments?: boolean;
  attachmentKinds?: string[];
}): Promise<CoreServerRouteResult> {
  try {
    const res = await fetch('/api/core/route', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const json = (await res.json()) as CoreServerRouteResult;
    if (!res.ok || !json.ok) {
      return { ok: false, error: json.error || `HTTP ${res.status}` };
    }
    return json;
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Core routing failed' };
  }
}

export async function executeCoreSubtaskViaServer(
  params: {
    objective: string;
    subtaskTitle: string;
    agentName: string;
    specialistDirective: string;
    instruction: string;
    priorOutputs: Array<{ title: string; agentLabel: string; output: string }>;
    memories: Array<{ category: string; content: string }>;
    preferredModel: ModelId;
  },
  signal?: AbortSignal
): Promise<{
  ok: boolean;
  modelUsed?: string;
  output?: string;
  usage?: { promptTokens: number; outputTokens: number; totalTokens: number };
  error?: string;
}> {
  try {
    const res = await fetch('/api/core/execute-subtask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal,
    });
    const json = (await res.json()) as {
      ok?: boolean;
      modelUsed?: string;
      output?: string;
      usage?: { promptTokens: number; outputTokens: number; totalTokens: number };
      error?: string;
    };
    if (!res.ok || !json.ok) {
      return { ok: false, error: json.error || `HTTP ${res.status}` };
    }
    return { ok: true, modelUsed: json.modelUsed, output: json.output || '', usage: json.usage };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Subtask execution failed' };
  }
}

export async function synthesizeCoreRunViaServer(params: {
  objective: string;
  completedOutputs: Array<{ title: string; agentLabel: string; output: string }>;
  failedOrSkipped: Array<{ title: string; status: string; reason?: string }>;
}): Promise<{
  ok: boolean;
  modelUsed?: string;
  verifiedChecks?: string[];
  conflictsOrGaps?: string[];
  incompleteWarnings?: string[];
  synthesizedReport?: string;
  usage?: { promptTokens: number; outputTokens: number; totalTokens: number };
  error?: string;
}> {
  try {
    const res = await fetch('/api/core/synthesize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const json = (await res.json()) as {
      ok?: boolean;
      modelUsed?: string;
      verifiedChecks?: string[];
      conflictsOrGaps?: string[];
      incompleteWarnings?: string[];
      synthesizedReport?: string;
      usage?: { promptTokens: number; outputTokens: number; totalTokens: number };
      error?: string;
    };
    if (!res.ok || !json.ok) {
      return { ok: false, error: json.error || `HTTP ${res.status}` };
    }
    return {
      ok: true,
      modelUsed: json.modelUsed,
      verifiedChecks: json.verifiedChecks ?? [],
      conflictsOrGaps: json.conflictsOrGaps ?? [],
      incompleteWarnings: json.incompleteWarnings ?? [],
      synthesizedReport: json.synthesizedReport || '',
      usage: json.usage,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Synthesis failed' };
  }
}

export interface ServerHealthSnapshot {
  ok: boolean;
  hasApiKey: boolean;
  uptimeSec: number;
  latencyMs: number;
  models: Array<{
    id: string;
    label: string;
    tier: string;
    summary: string;
    available: boolean;
    requiresPaidTier: boolean;
    estimatedInputPer1MUsd: number;
    estimatedOutputPer1MUsd: number;
    capabilities: string[];
  }>;
  lockedPaidModels: Array<{
    id: string;
    label: string;
    tier: string;
    summary: string;
    available: boolean;
    requiresPaidTier: boolean;
    estimatedInputPer1MUsd: number;
    estimatedOutputPer1MUsd: number;
    capabilities: string[];
  }>;
  transcriptionModel: string;
  voiceTtsModel: string;
  endpoints: string[];
  error?: string;
}

export async function fetchServerHealth(): Promise<ServerHealthSnapshot> {
  const start = performance.now();
  try {
    const res = await fetch('/api/health');
    const latencyMs = Math.round(performance.now() - start);
    if (!res.ok) {
      return {
        ok: false,
        hasApiKey: false,
        uptimeSec: 0,
        latencyMs,
        models: [],
        lockedPaidModels: [],
        transcriptionModel: '',
        voiceTtsModel: '',
        endpoints: [],
        error: `HTTP ${res.status}`,
      };
    }
    const json = (await res.json()) as Partial<ServerHealthSnapshot>;
    return {
      ok: Boolean(json.ok),
      hasApiKey: Boolean(json.hasApiKey),
      uptimeSec: json.uptimeSec ?? 0,
      latencyMs,
      models: json.models ?? [],
      lockedPaidModels: json.lockedPaidModels ?? [],
      transcriptionModel: json.transcriptionModel ?? 'gemini-3.5-transcribe',
      voiceTtsModel: json.voiceTtsModel ?? 'gemini-3.8-flash-lite-tts',
      endpoints: json.endpoints ?? [],
    };
  } catch (err) {
    return {
      ok: false,
      hasApiKey: false,
      uptimeSec: 0,
      latencyMs: Math.round(performance.now() - start),
      models: [],
      lockedPaidModels: [],
      transcriptionModel: '',
      voiceTtsModel: '',
      endpoints: [],
      error: err instanceof Error ? err.message : 'Server unreachable',
    };
  }
}
