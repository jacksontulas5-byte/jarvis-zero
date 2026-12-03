import {
  evaluateMathViaServer,
  executeCoreSubtaskViaServer,
  fetchUrlViaServer,
  routeObjectiveViaCore,
  synthesizeCoreRunViaServer,
} from './aiClient';
import {
  buildPromptCacheKey,
  estimateUsageCostUsd,
  evaluateBudgetStatus,
  isQueryCacheable,
  lookupCachedResponse,
  selectOptimalModel,
  storeCachedResponse,
  type BudgetStatusSnapshot,
} from './budgetAndCache';
import {
  findCalendarConflicts,
  openAuthorizedUrl,
  suggestFreeSlotsForDate,
  triggerDeviceNotification,
} from './deviceBridge';
import { withBoundedRetry } from './diagnostics';
import { querySharedKnowledge, resolveAuthorizedMemoryContext } from './memoryBroker';
import { specialistAgentRegistry } from './specialistAgents';
import { authorizeToolInvocation } from './toolRegistry';
import type {
  AgentLogEntry,
  AgentPermissionPolicy,
  AgentStepToolName,
  Attachment,
  BudgetConfig,
  CalendarEvent,
  Conversation,
  CoreActivityLog,
  CoreOrchestrationRun,
  CoreSubtask,
  DeviceActionLog,
  IntelligenceMode,
  MemoryItem,
  ModelId,
  ProductivityTask,
  ReminderItem,
  ResearchReport,
  SavedDocument,
  SpecialistAgentConfig,
  SpecialistAgentId,
  UsageLog,
  UserSettings,
} from '../types';

export interface CoreRuntimeContext {
  getRun: (id: string) => CoreOrchestrationRun | undefined;
  saveRun: (run: CoreOrchestrationRun) => Promise<void>;
  getPermissions: () => AgentPermissionPolicy;
  getBudgetConfig: () => BudgetConfig;
  getSpecialistConfigs: () => Record<SpecialistAgentId, SpecialistAgentConfig>;
  getUsageLogs: () => UsageLog[];
  getMemories: () => MemoryItem[];
  getDocuments: () => SavedDocument[];
  getResearchReports: () => ResearchReport[];
  getConversations: () => Conversation[];
  getCoreRuns: () => CoreOrchestrationRun[];
  getTasks: () => ProductivityTask[];
  getEvents: () => CalendarEvent[];
  createTask: (task: ProductivityTask) => Promise<void>;
  createEvent: (ev: CalendarEvent) => Promise<void>;
  createReminder: (rem: ReminderItem) => Promise<void>;
  saveDocument: (doc: SavedDocument) => Promise<void>;
  appendDeviceLog: (entry: DeviceActionLog) => Promise<void>;
  appendActivityLog: (entry: CoreActivityLog) => Promise<void>;
  recordUsage: (log: UsageLog) => void;
  notifyUser: (title: string, body: string) => void;
}

export interface ChatTurnCoordinationPlan {
  allowed: boolean;
  blockReason?: string;
  budgetStatus: BudgetStatusSnapshot;
  primaryAgentId: SpecialistAgentId;
  agentIds: SpecialistAgentId[];
  agentLabels: string[];
  selectedModel: ModelId;
  effectiveMode: IntelligenceMode;
  routingReason: string;
  specialistDirective: string;
  authorizedMemories: Array<{ category: string; content: string }>;
  cacheKey: string | null;
  cachedResponse: {
    text: string;
    tokensSaved: number;
    agentLabel: string;
  } | null;
}

function makeActivity(
  source: CoreActivityLog['source'],
  severity: CoreActivityLog['severity'],
  actor: string,
  action: string,
  detail: string
): CoreActivityLog {
  return {
    id: `cact_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: Date.now(),
    source,
    severity,
    actor,
    action,
    detail,
  };
}

function makeRunLog(level: AgentLogEntry['level'], message: string): AgentLogEntry {
  return {
    id: `rlog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: Date.now(),
    level,
    message,
  };
}

function formatSubtaskApprovalPreview(toolName: AgentStepToolName, args: Record<string, unknown>): string {
  switch (toolName) {
    case 'fetch_url':
      return `GET ${String(args.url ?? '')}`;
    case 'open_link':
      return `Open URL: ${String(args.url ?? '')}`;
    case 'schedule_event':
      return `Event "${String(args.title ?? 'Scheduled Event')}" (${String(args.startAtIso ?? '')})`;
    case 'save_document':
      return `Save document "${String(args.title ?? 'JARVIS CORE Deliverable')}"`;
    default:
      return JSON.stringify(args);
  }
}

function isComplexAnalyticalPrompt(prompt: string): boolean {
  const wordCount = prompt.trim().split(/\s+/).filter(Boolean).length;
  return (
    wordCount > 35 ||
    /\b(compare|trade-?offs?|pros and cons|analy[sz]e|architect|strategy|evaluate|critique|prove|derive|step-by-step|comprehensive|in-depth|detailed|deep dive)\b/i.test(
      prompt
    )
  );
}

function isTrivialQuickLookupPrompt(prompt: string): boolean {
  const trimmed = prompt.trim();
  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
  if (wordCount > 10) return false;
  if (
    /\b(explain|why|how does|how do|how to|tutorial|teach|guide|compare|difference|design|solve|calculate|derive|example|examples|understand|difference between)\b/i.test(
      trimmed
    )
  ) {
    return false;
  }
  return true;
}

/**
 * Fast, zero-token deterministic classifier for single-turn chat & voice routing.
 */
export function classifySpecialistAgentsForPrompt(params: {
  prompt: string;
  attachments?: Attachment[];
  requestedMode: IntelligenceMode;
  specialistConfigs: Record<SpecialistAgentId, SpecialistAgentConfig>;
}): {
  primaryAgentId: SpecialistAgentId;
  agentIds: SpecialistAgentId[];
  effectiveMode: IntelligenceMode;
  isGeneralFallback: boolean;
} {
  const { prompt, attachments, requestedMode, specialistConfigs } = params;
  const lower = prompt.toLowerCase();
  const isEnabled = (id: SpecialistAgentId) => specialistConfigs[id]?.enabled !== false;

  // Explicit Fast Response Mode: single coordinator, zero multi-agent fan-out
  if (requestedMode === 'fast') {
    const primary: SpecialistAgentId = isEnabled('personal_productivity') && /\b(task|todo|schedule|calendar|remind)\b/.test(lower)
      ? 'personal_productivity'
      : 'advanced_reasoning';
    return {
      primaryAgentId: primary,
      agentIds: [primary],
      effectiveMode: 'fast',
      isGeneralFallback: primary === 'advanced_reasoning',
    };
  }

  const picked: SpecialistAgentId[] = [];

  if (attachments && attachments.length > 0) {
    const hasMedia = attachments.some((a) => a.kind === 'image' || a.kind === 'audio');
    const hasDocs = attachments.some(
      (a) => a.kind === 'pdf' || a.kind === 'docx' || a.kind === 'csv' || a.kind === 'text'
    );
    if (hasMedia && isEnabled('multimodal_media')) picked.push('multimodal_media');
    if (hasDocs && isEnabled('document_analysis')) picked.push('document_analysis');
  }

  if (
    (requestedMode === 'research' ||
      /\b(research|sources?|citations?|latest|study|studies|compare evidence)\b/.test(lower)) &&
    isEnabled('research_intelligence')
  ) {
    picked.push('research_intelligence');
  }

  if (
    /\b(budget|cashflow|expense|expenses|invest|roi|compound|mortgage|loan|salary|tax|saving|savings|financial)\b/.test(
      lower
    ) &&
    isEnabled('financial_planning')
  ) {
    picked.push('financial_planning');
  }

  if (
    (requestedMode === 'coding' ||
      /\b(code|typescript|javascript|react|python|sql|bug|debug|function|api|compile|refactor|algorithm)\b/.test(
        lower
      )) &&
    isEnabled('coding_dev')
  ) {
    picked.push('coding_dev');
  }

  if (
    /\b(calculate|equation|integral|derivative|physics|chemistry|matrix|probability|statistics|sqrt|formula)\b/.test(
      lower
    ) &&
    isEnabled('math_science')
  ) {
    picked.push('math_science');
  }

  if (
    /\b(task|todo|to-do|schedule|calendar|meeting|remind|reminder|deadline|agenda|free slot)\b/.test(
      lower
    ) &&
    isEnabled('personal_productivity')
  ) {
    picked.push('personal_productivity');
  }

  if (
    /\b(workflow|automate|fetch url|open link|search my workspace|multi-step|step-by-step plan)\b/.test(
      lower
    ) &&
    isEnabled('autonomous_execution')
  ) {
    picked.push('autonomous_execution');
  }

  if (
    (requestedMode === 'document' ||
      /\b(draft report|summarize document|saved document|write brief|documentation|spec)\b/.test(
        lower
      )) &&
    isEnabled('document_analysis')
  ) {
    picked.push('document_analysis');
  }

  let isGeneralFallback = false;
  if (picked.length === 0) {
    if (requestedMode === 'image' || requestedMode === 'audio') {
      picked.push(isEnabled('multimodal_media') ? 'multimodal_media' : 'advanced_reasoning');
    } else {
      isGeneralFallback = true;
      picked.push('advanced_reasoning');
    }
  }

  // Cap chat turns to at most 2 complementary agents to avoid system-prompt bloat
  const unique = Array.from(new Set(picked)).slice(0, 2);
  const primary = unique[0];
  const complexPrompt = isComplexAnalyticalPrompt(prompt);

  let effectiveMode: IntelligenceMode = requestedMode;
  if (requestedMode === 'standard') {
    if (isGeneralFallback) {
      effectiveMode = complexPrompt
        ? 'reasoning'
        : isTrivialQuickLookupPrompt(prompt)
          ? 'fast'
          : 'standard';
    } else {
      const defMode = specialistAgentRegistry.getAgent(primary).recommendedMode;
      // Only escalate math/finance/reasoning to Deep Thinking Mode when the prompt genuinely requires deep analysis
      if (defMode === 'reasoning' && !complexPrompt && !(attachments && attachments.length > 0)) {
        effectiveMode = 'standard';
      } else {
        effectiveMode = defMode;
      }
    }
  }

  return {
    primaryAgentId: primary,
    agentIds: unique,
    effectiveMode,
    isGeneralFallback,
  };
}

class JarvisCoreCoordinator {
  private activeControllers = new Map<string, AbortController>();
  private runningRunIds = new Set<string>();

  isRunActive(runId: string): boolean {
    return this.runningRunIds.has(runId);
  }

  pauseRunSignal(runId: string): void {
    const ctrl = this.activeControllers.get(runId);
    if (ctrl) ctrl.abort();
  }

  /**
   * Coordinates every Chat & Voice turn:
   * 1) Budget guard check
   * 2) Specialist agent selection
   * 3) Optimal model routing (auto vs manual override)
   * 4) Authorized memory access via Memory Broker
   * 5) Safe deterministic cache check
   */
  async coordinateChatTurn(params: {
    prompt: string;
    attachments?: Attachment[];
    historyCount: number;
    settings: UserSettings;
    budget: BudgetConfig;
    usageLogs: UsageLog[];
    memories: MemoryItem[];
    specialistConfigs: Record<SpecialistAgentId, SpecialistAgentConfig>;
    appendActivityLog: (entry: CoreActivityLog) => Promise<void>;
  }): Promise<ChatTurnCoordinationPlan> {
    const {
      prompt,
      attachments,
      historyCount,
      settings,
      budget,
      usageLogs,
      memories,
      specialistConfigs,
      appendActivityLog,
    } = params;

    const budgetStatus = evaluateBudgetStatus(usageLogs, budget);
    if (budgetStatus.blocked) {
      await appendActivityLog(
        makeActivity(
          'budget',
          'warning',
          'JARVIS CORE Budget Guard',
          'Request paused',
          budgetStatus.blockReason || 'Configured usage budget limit reached.'
        )
      );
      return {
        allowed: false,
        blockReason: budgetStatus.blockReason || 'Usage budget limit reached.',
        budgetStatus,
        primaryAgentId: 'advanced_reasoning',
        agentIds: ['advanced_reasoning'],
        agentLabels: ['Reasoning'],
        selectedModel: settings.model,
        effectiveMode: settings.intelligenceMode,
        routingReason: 'Blocked by budget hard limit.',
        specialistDirective: '',
        authorizedMemories: [],
        cacheKey: null,
        cachedResponse: null,
      };
    }

    const classification = classifySpecialistAgentsForPrompt({
      prompt,
      attachments,
      requestedMode: settings.intelligenceMode,
      specialistConfigs,
    });

    const primaryDef = specialistAgentRegistry.getAgent(classification.primaryAgentId);
    const agentLabels = classification.agentIds.map(
      (id) => specialistAgentRegistry.getAgent(id).shortLabel
    );

    const modelDecision = selectOptimalModel({
      prompt,
      attachments,
      requestedMode: classification.effectiveMode,
      agentId: classification.primaryAgentId,
      agentConfig: specialistConfigs[classification.primaryAgentId],
      settings,
      budget,
      budgetStatus,
    });

    const memAuth = resolveAuthorizedMemoryContext({
      allMemories: memories,
      memoryEnabled: settings.memoryEnabled,
      agentId: classification.primaryAgentId,
      agentConfig: specialistConfigs[classification.primaryAgentId],
      queryText: prompt,
    });

    const useCompactFastDirective =
      classification.effectiveMode === 'fast' && classification.isGeneralFallback;
    const combinedDirectives = useCompactFastDirective
      ? ''
      : classification.agentIds
          .map((id) => specialistAgentRegistry.getAgent(id).systemDirective)
          .join('\n');

    let cacheKey: string | null = null;
    let cachedResponse: ChatTurnCoordinationPlan['cachedResponse'] = null;
    if (
      budget.cachingEnabled &&
      isQueryCacheable({
        prompt,
        attachments,
        historyCount,
        mode: classification.effectiveMode,
      })
    ) {
      cacheKey = buildPromptCacheKey(
        prompt,
        modelDecision.model,
        classification.effectiveMode,
        classification.primaryAgentId
      );
      const hit = await lookupCachedResponse(cacheKey, true);
      if (hit) {
        cachedResponse = {
          text: hit.responseText,
          tokensSaved: hit.tokensSaved,
          agentLabel: hit.agentLabel,
        };
        void appendActivityLog(
          makeActivity(
            'budget',
            'success',
            'JARVIS CORE Cache',
            'Served cached response',
            `Saved ~${hit.tokensSaved.toLocaleString()} tokens for "${prompt.slice(0, 48)}"`
          )
        );
      }
    }

    if (!cachedResponse) {
      void appendActivityLog(
        makeActivity(
          'coordinator',
          budgetStatus.isNearLimit ? 'warning' : 'info',
          useCompactFastDirective ? 'Fast Coordinator' : agentLabels.join(' + '),
          `Routed to ${modelDecision.model}`,
          `${modelDecision.reason} · ${memAuth.scopeSummary}`
        )
      );
    }

    return {
      allowed: true,
      budgetStatus,
      primaryAgentId: classification.primaryAgentId,
      agentIds: classification.agentIds,
      agentLabels: useCompactFastDirective ? ['Fast Response'] : agentLabels,
      selectedModel: modelDecision.model,
      effectiveMode: classification.effectiveMode,
      routingReason: modelDecision.reason,
      specialistDirective: useCompactFastDirective
        ? ''
        : `${primaryDef.name} leading${
            classification.agentIds.length > 1
              ? ` with ${agentLabels.slice(1).join(', ')}`
              : ''
          }.\n${combinedDirectives}`,
      authorizedMemories: memAuth.memories,
      cacheKey,
      cachedResponse,
    };
  }

  async saveCacheIfEligible(params: {
    cacheKey: string | null;
    prompt: string;
    model: string;
    agentLabel: string;
    responseText: string;
    tokensSaved: number;
    budget: BudgetConfig;
  }): Promise<void> {
    if (!params.cacheKey || !params.budget.cachingEnabled) return;
    if (!params.responseText.trim() || params.responseText.length > 16000) return;
    await storeCachedResponse({
      key: params.cacheKey,
      promptPreview: params.prompt,
      model: params.model,
      agentLabel: params.agentLabel,
      responseText: params.responseText,
      tokensSaved: Math.max(100, params.tokensSaved),
      ttlMinutes: params.budget.cacheTtlMinutes,
    });
  }

  // ==========================================
  // Multi-Agent Orchestration Lifecycle
  // ==========================================

  async createOrchestratedRun(
    objective: string,
    ctx: CoreRuntimeContext
  ): Promise<{ ok: boolean; run?: CoreOrchestrationRun; error?: string }> {
    const budgetStatus = evaluateBudgetStatus(ctx.getUsageLogs(), ctx.getBudgetConfig());
    if (budgetStatus.blocked) {
      await ctx.appendActivityLog(
        makeActivity(
          'budget',
          'warning',
          'JARVIS CORE',
          'Orchestration blocked by budget limit',
          budgetStatus.blockReason || 'Budget exceeded'
        )
      );
      return { ok: false, error: budgetStatus.blockReason || 'Budget limit exceeded.' };
    }

    const specs = ctx.getSpecialistConfigs();
    const enabledAgents = specialistAgentRegistry
      .listAgents()
      .filter((a) => specs[a.id]?.enabled !== false)
      .map((a) => a.id);

    const routeRes = await withBoundedRetry(() =>
      routeObjectiveViaCore({
        objective,
        enabledAgents,
        contextSnapshot: {
          tasksCount: ctx.getTasks().filter((t) => t.status !== 'completed').length,
          upcomingEventsCount: ctx.getEvents().filter((e) => e.endAt >= Date.now()).length,
          documentsCount: ctx.getDocuments().length,
          memoriesCount: ctx.getMemories().filter((m) => m.enabled).length,
        },
      })
    );

    if (!routeRes.ok || !routeRes.subtasks || routeRes.subtasks.length === 0) {
      await ctx.appendActivityLog(
        makeActivity(
          'coordinator',
          'error',
          'JARVIS CORE Router',
          'Routing failed',
          routeRes.error || 'Could not decompose objective.'
        )
      );
      return { ok: false, error: routeRes.error || 'Failed to plan orchestrated run.' };
    }

    let runTokens = 0;
    let runCost = 0;
    if (routeRes.usage) {
      runTokens = routeRes.usage.totalTokens;
      runCost = estimateUsageCostUsd(
        routeRes.modelUsed || 'gemini-3.1-flash-lite',
        routeRes.usage.promptTokens,
        routeRes.usage.outputTokens
      );
      ctx.recordUsage({
        id: `use_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        model: routeRes.modelUsed || 'gemini-3.1-flash-lite',
        promptTokens: routeRes.usage.promptTokens,
        outputTokens: routeRes.usage.outputTokens,
        totalTokens: routeRes.usage.totalTokens,
        conversationId: 'jarvis_core_router',
      });
    }

    const validTools = new Set<AgentStepToolName>([
      'analyze_with_ai',
      'calculate_math',
      'search_workspace',
      'create_task',
      'check_schedule',
      'schedule_event',
      'create_reminder',
      'save_document',
      'fetch_url',
      'open_link',
      'unsupported_action',
    ]);

    const subtasks: CoreSubtask[] = routeRes.subtasks.map((st, idx) => {
      const agentId = (st.agentId as SpecialistAgentId) || 'advanced_reasoning';
      const def = specialistAgentRegistry.getAgent(agentId);
      const toolHint: AgentStepToolName = validTools.has(st.toolHint as AgentStepToolName)
        ? (st.toolHint as AgentStepToolName)
        : 'analyze_with_ai';
      return {
        id: st.id,
        order: idx + 1,
        title: st.title,
        agentId: def.id,
        agentLabel: def.shortLabel,
        toolHint,
        args: st.args ?? {},
        instruction: st.instruction || st.title,
        status: 'pending',
        requiresPermission: Boolean(st.requiresPermission),
        permissionReason: st.permissionReason,
      };
    });

    const selectedAgents = Array.from(new Set(subtasks.map((s) => s.agentId)));
    const now = Date.now();
    const run: CoreOrchestrationRun = {
      id: `crun_${now}_${Math.random().toString(36).slice(2, 7)}`,
      title: routeRes.title || objective.slice(0, 64),
      objective,
      complexity: routeRes.complexity || 'moderate',
      routingReason: routeRes.routingReason || 'Coordinated specialist execution plan.',
      selectedAgents,
      status: 'ready',
      subtasks,
      currentSubtaskIndex: 0,
      pendingApproval: null,
      estimatedCostUsd: runCost,
      totalTokens: runTokens,
      logs: [
        makeRunLog(
          'info',
          `JARVIS CORE decomposed objective into ${subtasks.length} subtask(s) across ${selectedAgents.length} specialist(s).`
        ),
      ],
      createdAt: now,
      updatedAt: now,
    };

    await ctx.saveRun(run);
    await ctx.appendActivityLog(
      makeActivity(
        'coordinator',
        'info',
        'JARVIS CORE',
        `Planned "${run.title}"`,
        `${subtasks.length} subtask(s) · Complexity: ${run.complexity}`
      )
    );
    return { ok: true, run };
  }

  private async executeSubtask(
    run: CoreOrchestrationRun,
    subtask: CoreSubtask,
    ctx: CoreRuntimeContext,
    signal: AbortSignal
  ): Promise<{
    ok: boolean;
    output?: string;
    error?: string;
    unsupported?: boolean;
    modelUsed?: string;
    tokens?: number;
    costUsd?: number;
  }> {
    const args = subtask.args ?? {};
    const def = specialistAgentRegistry.getAgent(subtask.agentId);
    const specs = ctx.getSpecialistConfigs();
    const agentConfig = specs[subtask.agentId];

    if (subtask.toolHint === 'unsupported_action') {
      const reason = String(args.reason ?? 'Action blocked by browser/PWA sandbox or disabled external sync.');
      return { ok: false, unsupported: true, error: reason };
    }

    if (subtask.toolHint === 'calculate_math') {
      const expr = String(args.expression ?? subtask.instruction ?? '');
      const res = await evaluateMathViaServer(expr);
      if (!res.ok) return { ok: false, error: res.error || 'Math evaluation failed.' };
      return { ok: true, output: `${expr} = ${res.result}`, modelUsed: 'server-math-evaluator' };
    }

    if (subtask.toolHint === 'search_workspace') {
      const q = String(args.query ?? '');
      const snapshot = querySharedKnowledge({
        query: q,
        documents: ctx.getDocuments(),
        researchReports: ctx.getResearchReports(),
        conversations: ctx.getConversations(),
        coreRuns: ctx.getCoreRuns(),
      });
      const summary = [
        `Workspace search for "${q}": ${snapshot.documentsMatched.length} doc(s), ${snapshot.researchMatched.length} research report(s), ${snapshot.conversationsMatched.length} chat(s), ${snapshot.pastCoreRunsMatched.length} past Core run(s).`,
        ...snapshot.documentsMatched.map((d) => `- Doc: ${d.title} — ${d.excerpt}`),
        ...snapshot.researchMatched.map((r) => `- Research: ${r.topic}`),
        ...snapshot.pastCoreRunsMatched.map((c) => `- Past Core Run: ${c.title}`),
      ].join('\n');
      return { ok: true, output: summary, modelUsed: 'memory-broker' };
    }

    if (subtask.toolHint === 'create_task') {
      const now = Date.now();
      const dueRaw = args.dueAtIso ? Date.parse(String(args.dueAtIso)) : NaN;
      const pRaw = String(args.priority ?? 'medium');
      const priority = pRaw === 'low' || pRaw === 'high' || pRaw === 'urgent' ? pRaw : 'medium';
      const task: ProductivityTask = {
        id: `task_${now}_${Math.random().toString(36).slice(2, 6)}`,
        title: String(args.title ?? subtask.title),
        description: String(args.description ?? ''),
        priority,
        status: 'todo',
        project: String(args.project ?? 'JARVIS CORE'),
        category: String(args.category ?? 'General'),
        dueAt: Number.isFinite(dueRaw) ? dueRaw : null,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      await ctx.createTask(task);
      return {
        ok: true,
        output: `Created local task "${task.title}" (Priority: ${task.priority}, Project: ${task.project}).`,
        modelUsed: 'productivity-suite',
      };
    }

    if (subtask.toolHint === 'check_schedule') {
      const startMs = args.startAtIso ? Date.parse(String(args.startAtIso)) : Date.now();
      const validStart = Number.isFinite(startMs) ? startMs : Date.now();
      const endMs = args.endAtIso ? Date.parse(String(args.endAtIso)) : validStart + 3600000;
      const validEnd = Number.isFinite(endMs) ? endMs : validStart + 3600000;
      const events = ctx.getEvents();
      const conflicts = findCalendarConflicts(events, validStart, validEnd);
      const slots = suggestFreeSlotsForDate(events, validStart, 60);
      return {
        ok: true,
        output:
          conflicts.length > 0
            ? `Found ${conflicts.length} conflict(s): ${conflicts.map((c) => c.title).join(', ')}. Free slots: ${slots.map((s) => s.label).join(', ') || 'None'}.`
            : `Schedule window is open (0 conflicts). Free slots: ${slots.map((s) => s.label).join(', ') || 'Open'}.`,
        modelUsed: 'productivity-suite',
      };
    }

    if (subtask.toolHint === 'schedule_event') {
      const now = Date.now();
      const startMs = Date.parse(String(args.startAtIso ?? ''));
      const endMs = Date.parse(String(args.endAtIso ?? ''));
      const startAt = Number.isFinite(startMs) ? startMs : now + 3600000;
      const endAt = Number.isFinite(endMs) && endMs > startAt ? endMs : startAt + 3600000;
      const ev: CalendarEvent = {
        id: `evt_${now}_${Math.random().toString(36).slice(2, 6)}`,
        title: String(args.title ?? subtask.title),
        description: String(args.description ?? ''),
        location: String(args.location ?? ''),
        startAt,
        endAt,
        allDay: false,
        category: String(args.category ?? 'Core Scheduled'),
        createdAt: now,
        updatedAt: now,
      };
      await ctx.createEvent(ev);
      return {
        ok: true,
        output: `Scheduled local event "${ev.title}" at ${new Date(startAt).toLocaleString()}.`,
        modelUsed: 'productivity-suite',
      };
    }

    if (subtask.toolHint === 'create_reminder') {
      const now = Date.now();
      const trigMs = Date.parse(String(args.triggerAtIso ?? ''));
      const triggerAt = Number.isFinite(trigMs) ? trigMs : now + 3600000;
      const recRaw = String(args.recurrence ?? 'none');
      const recurrence =
        recRaw === 'daily' || recRaw === 'weekly' || recRaw === 'monthly' ? recRaw : 'none';
      const rem: ReminderItem = {
        id: `rem_${now}_${Math.random().toString(36).slice(2, 6)}`,
        title: String(args.title ?? subtask.title),
        notes: String(args.notes ?? ''),
        triggerAt,
        recurrence,
        completed: false,
        notifiedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      await ctx.createReminder(rem);
      return {
        ok: true,
        output: `Created reminder "${rem.title}" for ${new Date(triggerAt).toLocaleString()}.`,
        modelUsed: 'productivity-suite',
      };
    }

    if (subtask.toolHint === 'save_document') {
      const now = Date.now();
      const compiledPrior = run.subtasks
        .filter((s) => s.status === 'completed' && s.output)
        .map((s) => `## ${s.title} (${s.agentLabel})\n\n${s.output}`)
        .join('\n\n---\n\n');
      const rawContent = String(args.content ?? '').trim();
      const content = rawContent ? `${rawContent}\n\n${compiledPrior}` : compiledPrior || run.objective;
      const doc: SavedDocument = {
        id: `doc_${now}_${Math.random().toString(36).slice(2, 6)}`,
        title: String(args.title ?? `${run.title} — Brief`),
        content,
        format: args.format === 'text' ? 'text' : 'markdown',
        folderId: null,
        tags: ['jarvis-core', def.shortLabel.toLowerCase()],
        createdAt: now,
        updatedAt: now,
      };
      await ctx.saveDocument(doc);
      return {
        ok: true,
        output: `Saved deliverable "${doc.title}" (${doc.content.length} chars) to Saved Documents.`,
        modelUsed: 'document-library',
      };
    }

    if (subtask.toolHint === 'fetch_url') {
      const url = String(args.url ?? '');
      const fetched = await fetchUrlViaServer(url);
      await ctx.appendDeviceLog({
        id: `dlog_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        timestamp: Date.now(),
        action: 'core_fetch_url',
        target: url,
        outcome: fetched.ok ? 'executed' : 'failed',
        detail: fetched.ok ? `Fetched ${fetched.data?.excerpt.length ?? 0} chars` : fetched.error || 'Failed',
      });
      if (!fetched.ok || !fetched.data) {
        return { ok: false, error: fetched.error || 'Failed to fetch URL.' };
      }
      return { ok: true, output: fetched.data.excerpt.slice(0, 4500), modelUsed: 'server-fetch' };
    }

    if (subtask.toolHint === 'open_link') {
      const url = String(args.url ?? '');
      const opened = openAuthorizedUrl(url);
      if (!opened.ok) return { ok: false, error: opened.error || 'Invalid URL' };
      return { ok: true, output: `Opened authorized link: ${opened.url}`, modelUsed: 'device-bridge' };
    }

    // AI Specialist Reasoning Subtask
    const memAuth = resolveAuthorizedMemoryContext({
      allMemories: ctx.getMemories(),
      memoryEnabled: true,
      agentId: subtask.agentId,
      agentConfig,
      queryText: `${run.objective} ${subtask.instruction}`,
      maxItems: 8,
    });

    const priorOutputs = run.subtasks
      .filter((s) => s.status === 'completed' && s.output)
      .map((s) => ({
        title: s.title,
        agentLabel: s.agentLabel,
        output: s.output || '',
      }));

    const chosenModel: ModelId =
      agentConfig?.preferredModelOverride && agentConfig.preferredModelOverride !== 'auto'
        ? agentConfig.preferredModelOverride
        : def.preferredModel;

    const aiRes = await withBoundedRetry(() =>
      executeCoreSubtaskViaServer(
        {
          objective: run.objective,
          subtaskTitle: subtask.title,
          agentName: def.name,
          specialistDirective: def.systemDirective,
          instruction: String(args.prompt ?? subtask.instruction ?? subtask.title),
          priorOutputs,
          memories: memAuth.memories,
          preferredModel: chosenModel,
        },
        signal
      )
    );

    if (!aiRes.ok) {
      return { ok: false, error: aiRes.error || 'Specialist execution failed.' };
    }

    let tokens = 0;
    let costUsd = 0;
    if (aiRes.usage) {
      tokens = aiRes.usage.totalTokens;
      costUsd = estimateUsageCostUsd(
        aiRes.modelUsed || chosenModel,
        aiRes.usage.promptTokens,
        aiRes.usage.outputTokens
      );
      ctx.recordUsage({
        id: `use_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        model: aiRes.modelUsed || chosenModel,
        promptTokens: aiRes.usage.promptTokens,
        outputTokens: aiRes.usage.outputTokens,
        totalTokens: aiRes.usage.totalTokens,
        conversationId: run.id,
      });
    }

    return {
      ok: true,
      output: aiRes.output || 'Subtask complete.',
      modelUsed: aiRes.modelUsed || chosenModel,
      tokens,
      costUsd,
    };
  }

  async executeRun(
    runId: string,
    ctx: CoreRuntimeContext,
    approvedSubtaskId?: string
  ): Promise<void> {
    if (this.runningRunIds.has(runId)) return;
    let run = ctx.getRun(runId);
    if (!run) return;

    this.runningRunIds.add(runId);
    const controller = new AbortController();
    this.activeControllers.set(runId, controller);

    try {
      run = {
        ...run,
        status: 'running',
        pendingApproval: null,
        updatedAt: Date.now(),
        logs: [...run.logs, makeRunLog('info', 'JARVIS CORE coordination loop started.')],
      };
      await ctx.saveRun(run);

      while (run.currentSubtaskIndex < run.subtasks.length) {
        const latest = ctx.getRun(runId);
        if (!latest || latest.status === 'paused' || latest.status === 'cancelled') break;
        run = latest;

        const budgetStatus = evaluateBudgetStatus(ctx.getUsageLogs(), ctx.getBudgetConfig());
        if (budgetStatus.blocked) {
          run = {
            ...run,
            status: 'paused',
            updatedAt: Date.now(),
            logs: [...run.logs, makeRunLog('warning', budgetStatus.blockReason || 'Budget limit reached.')],
          };
          await ctx.saveRun(run);
          return;
        }

        const idx = run.currentSubtaskIndex;
        const subtask = run.subtasks[idx];
        if (
          !subtask ||
          subtask.status === 'completed' ||
          subtask.status === 'skipped' ||
          subtask.status === 'unsupported'
        ) {
          run = { ...run, currentSubtaskIndex: idx + 1, updatedAt: Date.now() };
          await ctx.saveRun(run);
          continue;
        }

        const policy = ctx.getPermissions();
        const specs = ctx.getSpecialistConfigs();

        // Check if consecutive pending subtasks are policy-allowed, non-approval, and independent so they can run in parallel
        const isDependentOnPrior = (title: string, instruction: string, toolHint: string) =>
          toolHint === 'save_document' ||
          /\b(previous|prior|above|synthesize|combine|consolidate|summarize findings|based on)\b/i.test(
            `${title} ${instruction}`
          );

        const batchIndices: number[] = [];
        for (let bIdx = idx; bIdx < run.subtasks.length; bIdx++) {
          const candidate = run.subtasks[bIdx];
          if (
            !candidate ||
            candidate.status === 'completed' ||
            candidate.status === 'skipped' ||
            candidate.status === 'unsupported'
          ) {
            if (batchIndices.length === 0) break;
            continue;
          }
          const candAuth = authorizeToolInvocation({
            stepToolName: candidate.toolHint,
            agentId: candidate.agentId,
            policy,
            agentConfig: specs[candidate.agentId],
            explicitPermissionFlag: candidate.requiresPermission,
          });
          if (!candAuth.allowed || (candAuth.requiresApproval && approvedSubtaskId !== candidate.id)) {
            break;
          }
          if (
            batchIndices.length > 0 &&
            isDependentOnPrior(candidate.title, candidate.instruction, candidate.toolHint)
          ) {
            break;
          }
          batchIndices.push(bIdx);
          if (candidate.toolHint === 'unsupported_action' || batchIndices.length >= 3) {
            break;
          }
        }

        if (batchIndices.length > 1) {
          const currentRun = run;
          const batchSet = new Set(batchIndices);
          const startedAt = Date.now();
          const activeRun = {
            ...currentRun,
            subtasks: currentRun.subtasks.map((s, i) =>
              batchSet.has(i) ? { ...s, status: 'in_progress' as const, startedAt } : s
            ),
            updatedAt: startedAt,
            logs: [
              ...currentRun.logs,
              makeRunLog(
                'info',
                `Executing ${batchIndices.length} independent subtasks in parallel: ${batchIndices
                  .map((i) => currentRun.subtasks[i].title)
                  .join(', ')}`
              ),
            ],
          };
          run = activeRun;
          await ctx.saveRun(activeRun);

          const batchOutcomes = await Promise.all(
            batchIndices.map(async (bIdx) => {
              const target = activeRun.subtasks[bIdx];
              const outcome = await this.executeSubtask(activeRun, target, ctx, controller.signal);
              return { bIdx, target, outcome };
            })
          );

          if (controller.signal.aborted) {
            const refreshed = ctx.getRun(runId);
            const nextStatus = refreshed?.status === 'cancelled' ? 'cancelled' : 'paused';
            run = {
              ...run,
              status: nextStatus,
              subtasks: run.subtasks.map((s, i) =>
                batchSet.has(i) && s.status === 'in_progress'
                  ? { ...s, status: 'pending' as const }
                  : s
              ),
              updatedAt: Date.now(),
              logs: [...run.logs, makeRunLog('warning', `Run ${nextStatus}.`)],
            };
            await ctx.saveRun(run);
            return;
          }

          let addedTokens = 0;
          let addedCost = 0;
          const batchLogs = [...run.logs];
          const outcomeByIdx = new Map(batchOutcomes.map((o) => [o.bIdx, o]));

          const nextSubtasks = run.subtasks.map((s, i) => {
            const item = outcomeByIdx.get(i);
            if (!item) return s;
            const { outcome } = item;
            if (outcome.ok) {
              addedTokens += outcome.tokens ?? 0;
              addedCost += outcome.costUsd ?? 0;
              batchLogs.push(makeRunLog('success', `[${s.agentLabel}] Completed: ${s.title}`));
              return {
                ...s,
                status: 'completed' as const,
                output: outcome.output,
                modelUsed: outcome.modelUsed,
                completedAt: Date.now(),
              };
            }
            if (outcome.unsupported) {
              batchLogs.push(makeRunLog('warning', `[${s.agentLabel}] Unsupported: ${outcome.error}`));
              return {
                ...s,
                status: 'unsupported' as const,
                error: outcome.error,
                completedAt: Date.now(),
              };
            }
            batchLogs.push(makeRunLog('error', `[${s.agentLabel}] Failed: ${outcome.error}`));
            return {
              ...s,
              status: 'failed' as const,
              error: outcome.error || 'Subtask failed.',
              completedAt: Date.now(),
            };
          });

          const maxDoneIdx = Math.max(...batchIndices);
          run = {
            ...run,
            subtasks: nextSubtasks,
            totalTokens: run.totalTokens + addedTokens,
            estimatedCostUsd: Number((run.estimatedCostUsd + addedCost).toFixed(6)),
            currentSubtaskIndex: maxDoneIdx + 1,
            updatedAt: Date.now(),
            logs: batchLogs,
          };
          await ctx.saveRun(run);
          approvedSubtaskId = undefined;
          continue;
        }

        const auth = authorizeToolInvocation({
          stepToolName: subtask.toolHint,
          agentId: subtask.agentId,
          policy,
          agentConfig: specs[subtask.agentId],
          explicitPermissionFlag: subtask.requiresPermission,
        });

        if (!auth.allowed) {
          const updatedSubtasks = run.subtasks.map((s, i) =>
            i === idx ? { ...s, status: 'unsupported' as const, error: auth.blockedReason } : s
          );
          run = {
            ...run,
            subtasks: updatedSubtasks,
            currentSubtaskIndex: idx + 1,
            updatedAt: Date.now(),
            logs: [
              ...run.logs,
              makeRunLog('warning', `[${subtask.agentLabel}] Blocked: ${auth.blockedReason}`),
            ],
          };
          await ctx.saveRun(run);
          void ctx.appendActivityLog(
            makeActivity(
              'security',
              'warning',
              subtask.agentLabel,
              `Blocked ${subtask.toolHint}`,
              auth.blockedReason || 'Blocked by Security Policy'
            )
          );
          continue;
        }

        if (auth.requiresApproval && approvedSubtaskId !== subtask.id) {
          const approvalSubtasks = run.subtasks.map((s, i) =>
            i === idx ? { ...s, status: 'waiting_approval' as const } : s
          );
          const preview = formatSubtaskApprovalPreview(subtask.toolHint, subtask.args);
          run = {
            ...run,
            status: 'waiting_approval',
            subtasks: approvalSubtasks,
            pendingApproval: {
              subtaskId: subtask.id,
              agentId: subtask.agentId,
              toolName: subtask.toolHint,
              title: subtask.title,
              description:
                subtask.permissionReason ||
                `${subtask.agentLabel} requests approval before running ${subtask.toolHint}.`,
              payloadPreview: preview,
              requestedAt: Date.now(),
            },
            updatedAt: Date.now(),
            logs: [...run.logs, makeRunLog('warning', `Awaiting user approval for "${subtask.title}".`)],
          };
          await ctx.saveRun(run);
          if (policy.allowNotifications) {
            triggerDeviceNotification('JARVIS CORE — Approval Required', subtask.title);
          }
          ctx.notifyUser('JARVIS CORE approval needed', `"${subtask.title}" requires confirmation.`);
          return;
        }

        // Execute subtask
        const startSubtasks = run.subtasks.map((s, i) =>
          i === idx ? { ...s, status: 'in_progress' as const, startedAt: Date.now() } : s
        );
        run = {
          ...run,
          subtasks: startSubtasks,
          updatedAt: Date.now(),
          logs: [
            ...run.logs,
            makeRunLog('info', `[${subtask.agentLabel}] Executing: ${subtask.title}`),
          ],
        };
        await ctx.saveRun(run);

        const outcome = await this.executeSubtask(run, subtask, ctx, controller.signal);

        if (controller.signal.aborted) {
          const refreshed = ctx.getRun(runId);
          const nextStatus = refreshed?.status === 'cancelled' ? 'cancelled' : 'paused';
          run = {
            ...run,
            status: nextStatus,
            subtasks: run.subtasks.map((s, i) =>
              i === idx && s.status === 'in_progress' ? { ...s, status: 'pending' as const } : s
            ),
            updatedAt: Date.now(),
            logs: [...run.logs, makeRunLog('warning', `Run ${nextStatus}.`)],
          };
          await ctx.saveRun(run);
          return;
        }

        if (outcome.ok) {
          run = {
            ...run,
            subtasks: run.subtasks.map((s, i) =>
              i === idx
                ? {
                    ...s,
                    status: 'completed' as const,
                    output: outcome.output,
                    modelUsed: outcome.modelUsed,
                    completedAt: Date.now(),
                  }
                : s
            ),
            totalTokens: run.totalTokens + (outcome.tokens ?? 0),
            estimatedCostUsd: Number((run.estimatedCostUsd + (outcome.costUsd ?? 0)).toFixed(6)),
            currentSubtaskIndex: idx + 1,
            updatedAt: Date.now(),
            logs: [...run.logs, makeRunLog('success', `[${subtask.agentLabel}] Completed: ${subtask.title}`)],
          };
          await ctx.saveRun(run);
          void ctx.appendActivityLog(
            makeActivity(
              'agent',
              'success',
              subtask.agentLabel,
              `Completed "${subtask.title}"`,
              `Model/Tool: ${outcome.modelUsed || subtask.toolHint}`
            )
          );
        } else if (outcome.unsupported) {
          run = {
            ...run,
            subtasks: run.subtasks.map((s, i) =>
              i === idx
                ? {
                    ...s,
                    status: 'unsupported' as const,
                    error: outcome.error,
                    completedAt: Date.now(),
                  }
                : s
            ),
            currentSubtaskIndex: idx + 1,
            updatedAt: Date.now(),
            logs: [
              ...run.logs,
              makeRunLog('warning', `[${subtask.agentLabel}] Unsupported: ${outcome.error}`),
            ],
          };
          await ctx.saveRun(run);
        } else {
          run = {
            ...run,
            subtasks: run.subtasks.map((s, i) =>
              i === idx
                ? {
                    ...s,
                    status: 'failed' as const,
                    error: outcome.error || 'Subtask failed.',
                    completedAt: Date.now(),
                  }
                : s
            ),
            currentSubtaskIndex: idx + 1,
            updatedAt: Date.now(),
            logs: [
              ...run.logs,
              makeRunLog('error', `[${subtask.agentLabel}] Failed: ${outcome.error}`),
            ],
          };
          await ctx.saveRun(run);
          void ctx.appendActivityLog(
            makeActivity(
              'agent',
              'error',
              subtask.agentLabel,
              `Failed "${subtask.title}"`,
              outcome.error || 'Execution error'
            )
          );
        }

        approvedSubtaskId = undefined;
      }

      // Finalize & Synthesize across agents
      const finalRefreshed = ctx.getRun(runId) ?? run;
      if (finalRefreshed.status === 'paused' || finalRefreshed.status === 'cancelled') return;

      const completedOutputs = finalRefreshed.subtasks
        .filter((s) => s.status === 'completed' && s.output)
        .map((s) => ({
          title: s.title,
          agentLabel: s.agentLabel,
          output: s.output || '',
        }));
      const failedOrSkipped = finalRefreshed.subtasks
        .filter((s) => s.status !== 'completed')
        .map((s) => ({
          title: s.title,
          status: s.status,
          reason: s.error,
        }));

      let verification = finalRefreshed.verification;
      let synthTokens = 0;
      let synthCost = 0;

      if (completedOutputs.length === 1 && failedOrSkipped.length === 0) {
        // Single-subtask run: avoid an unnecessary second LLM synthesis round-trip
        verification = {
          verifiedChecks: [`Single-agent fast path verified: ${completedOutputs[0].title} (${completedOutputs[0].agentLabel})`],
          conflictsOrGaps: [],
          incompleteWarnings: [],
          synthesizedReport: completedOutputs[0].output,
        };
      } else if (completedOutputs.length > 0) {
        const synth = await synthesizeCoreRunViaServer({
          objective: finalRefreshed.objective,
          completedOutputs,
          failedOrSkipped,
        });
        if (synth.ok) {
          verification = {
            verifiedChecks: synth.verifiedChecks ?? [],
            conflictsOrGaps: synth.conflictsOrGaps ?? [],
            incompleteWarnings: synth.incompleteWarnings ?? [],
            synthesizedReport: synth.synthesizedReport || completedOutputs.map((c) => c.output).join('\n\n'),
          };
          if (synth.usage) {
            synthTokens = synth.usage.totalTokens;
            synthCost = estimateUsageCostUsd(
              synth.modelUsed || 'gemini-4-hydrogen',
              synth.usage.promptTokens,
              synth.usage.outputTokens
            );
            ctx.recordUsage({
              id: `use_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              timestamp: Date.now(),
              model: synth.modelUsed || 'gemini-4-hydrogen',
              promptTokens: synth.usage.promptTokens,
              outputTokens: synth.usage.outputTokens,
              totalTokens: synth.usage.totalTokens,
              conversationId: finalRefreshed.id,
            });
          }
        }
      }

      if (!verification) {
        verification = {
          verifiedChecks: [],
          conflictsOrGaps: [],
          incompleteWarnings: failedOrSkipped.map((f) => `${f.title} (${f.status}): ${f.reason || ''}`),
          synthesizedReport:
            'No subtasks produced output. Check failed or restricted step details above.',
        };
      }

      const hasSuccess = completedOutputs.length > 0;
      const finalStatus = hasSuccess ? 'completed' : 'failed';
      const finalized: CoreOrchestrationRun = {
        ...finalRefreshed,
        status: finalStatus,
        pendingApproval: null,
        verification,
        totalTokens: finalRefreshed.totalTokens + synthTokens,
        estimatedCostUsd: Number((finalRefreshed.estimatedCostUsd + synthCost).toFixed(6)),
        completedAt: Date.now(),
        updatedAt: Date.now(),
        logs: [
          ...finalRefreshed.logs,
          makeRunLog(
            finalStatus === 'completed' ? 'success' : 'error',
            `JARVIS CORE finished run (${finalStatus}) with ${verification.verifiedChecks.length} verified check(s) and ${verification.conflictsOrGaps.length} conflict/gap note(s).`
          ),
        ],
      };

      await ctx.saveRun(finalized);
      await ctx.appendActivityLog(
        makeActivity(
          'coordinator',
          finalStatus === 'completed' ? 'success' : 'error',
          'JARVIS CORE',
          `Run ${finalStatus}: ${finalized.title}`,
          `${completedOutputs.length}/${finalized.subtasks.length} subtasks completed`
        )
      );
      if (ctx.getPermissions().allowNotifications) {
        triggerDeviceNotification('JARVIS CORE Complete', finalized.title);
      }
      ctx.notifyUser('JARVIS CORE complete', `"${finalized.title}" finished.`);
    } finally {
      this.activeControllers.delete(runId);
      this.runningRunIds.delete(runId);
    }
  }

  async resolvePendingApproval(
    runId: string,
    approved: boolean,
    ctx: CoreRuntimeContext
  ): Promise<void> {
    const run = ctx.getRun(runId);
    if (!run || !run.pendingApproval) return;
    const targetId = run.pendingApproval.subtaskId;

    if (approved) {
      await ctx.saveRun({
        ...run,
        pendingApproval: null,
        updatedAt: Date.now(),
        logs: [...run.logs, makeRunLog('info', `User approved: ${run.pendingApproval.title}`)],
      });
      await ctx.appendActivityLog(
        makeActivity(
          'security',
          'success',
          'User Approval Gate',
          `Approved ${run.pendingApproval.toolName}`,
          run.pendingApproval.title
        )
      );
      await this.executeRun(runId, ctx, targetId);
      return;
    }

    const idx = run.subtasks.findIndex((s) => s.id === targetId);
    const updatedSubtasks = run.subtasks.map((s) =>
      s.id === targetId ? { ...s, status: 'skipped' as const, error: 'Declined by user.' } : s
    );
    await ctx.appendActivityLog(
      makeActivity(
        'security',
        'warning',
        'User Approval Gate',
        `Declined ${run.pendingApproval.toolName}`,
        run.pendingApproval.title
      )
    );
    await ctx.saveRun({
      ...run,
      pendingApproval: null,
      status: 'paused',
      currentSubtaskIndex: idx >= 0 ? idx + 1 : run.currentSubtaskIndex + 1,
      subtasks: updatedSubtasks,
      updatedAt: Date.now(),
      logs: [
        ...run.logs,
        makeRunLog('warning', `User declined "${run.pendingApproval.title}". Run paused.`),
      ],
    });
  }
}

export const jarvisCore = new JarvisCoreCoordinator();
