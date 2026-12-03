import { getCachedResponseByKey, putCachedResponse } from './storage';
import type {
  Attachment,
  BudgetConfig,
  CachedResponseEntry,
  IntelligenceMode,
  ModelId,
  SpecialistAgentConfig,
  SpecialistAgentId,
  UsageLog,
  UserSettings,
} from '../types';
import { specialistAgentRegistry } from './specialistAgents';

const MODEL_RATES_PER_1M: Record<string, { input: number; output: number }> = {
  'gemini-3.1-flash-lite': { input: 0.075, output: 0.3 },
  'gemini-4-hydrogen': { input: 0.3, output: 1.2 },
  'gemini-3.5-transcribe': { input: 0.075, output: 0.3 },
  'gemini-3.8-flash-lite-tts': { input: 0.1, output: 0.4 },
};

export function estimateUsageCostUsd(
  model: string,
  promptTokens: number,
  outputTokens: number
): number {
  const rates = MODEL_RATES_PER_1M[model] ?? MODEL_RATES_PER_1M['gemini-4-hydrogen'];
  const cost = (promptTokens / 1_000_000) * rates.input + (outputTokens / 1_000_000) * rates.output;
  return Number(cost.toFixed(6));
}

export interface BudgetStatusSnapshot {
  dailyTokens: number;
  monthlyTokens: number;
  dailyCostUsd: number;
  monthlyCostUsd: number;
  dailyPercent: number;
  monthlyPercent: number;
  isNearLimit: boolean;
  isLimitExceeded: boolean;
  warningMessage: string | null;
  blocked: boolean;
  blockReason: string | null;
}

export function evaluateBudgetStatus(
  usageLogs: UsageLog[],
  budget: BudgetConfig
): BudgetStatusSnapshot {
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  let dailyTokens = 0;
  let monthlyTokens = 0;
  let dailyCostUsd = 0;
  let monthlyCostUsd = 0;

  for (const log of usageLogs) {
    if (log.timestamp >= startOfMonth) {
      monthlyTokens += log.totalTokens;
      monthlyCostUsd += estimateUsageCostUsd(log.model, log.promptTokens, log.outputTokens);
    }
    if (log.timestamp >= startOfDay) {
      dailyTokens += log.totalTokens;
      dailyCostUsd += estimateUsageCostUsd(log.model, log.promptTokens, log.outputTokens);
    }
  }

  const dailyTokenPct =
    budget.dailyTokenLimit > 0 ? (dailyTokens / budget.dailyTokenLimit) * 100 : 0;
  const monthlyTokenPct =
    budget.monthlyTokenLimit > 0 ? (monthlyTokens / budget.monthlyTokenLimit) * 100 : 0;
  const dailyCostPct =
    budget.dailyCostLimitUsd > 0 ? (dailyCostUsd / budget.dailyCostLimitUsd) * 100 : 0;
  const monthlyCostPct =
    budget.monthlyCostLimitUsd > 0 ? (monthlyCostUsd / budget.monthlyCostLimitUsd) * 100 : 0;

  const dailyPercent = Math.round(Math.max(dailyTokenPct, dailyCostPct));
  const monthlyPercent = Math.round(Math.max(monthlyTokenPct, monthlyCostPct));
  const maxPct = Math.max(dailyPercent, monthlyPercent);

  const isLimitExceeded =
    dailyTokens >= budget.dailyTokenLimit ||
    monthlyTokens >= budget.monthlyTokenLimit ||
    dailyCostUsd >= budget.dailyCostLimitUsd ||
    monthlyCostUsd >= budget.monthlyCostLimitUsd;

  const isNearLimit = !isLimitExceeded && maxPct >= budget.warnAtPercent;

  let warningMessage: string | null = null;
  if (isLimitExceeded) {
    warningMessage = `Usage budget reached (${dailyTokens.toLocaleString()} daily tokens · $${dailyCostUsd.toFixed(4)} est.).`;
  } else if (isNearLimit) {
    warningMessage = `Approaching budget threshold (${maxPct}% of configured limit).`;
  }

  const blocked = Boolean(budget.enforceHardLimit && isLimitExceeded);
  const blockReason = blocked
    ? `Request paused by JARVIS CORE Budget Guard: configured limit exceeded (${dailyTokens.toLocaleString()} / ${budget.dailyTokenLimit.toLocaleString()} daily tokens). Adjust budget in JARVIS CORE to continue.`
    : null;

  return {
    dailyTokens,
    monthlyTokens,
    dailyCostUsd,
    monthlyCostUsd,
    dailyPercent,
    monthlyPercent,
    isNearLimit,
    isLimitExceeded,
    warningMessage,
    blocked,
    blockReason,
  };
}

/**
 * Selects optimal model honoring manual overrides, free-tier preference, and task complexity.
 * Never selects locked paid-tier models.
 */
export function selectOptimalModel(params: {
  prompt: string;
  attachments?: Attachment[];
  requestedMode: IntelligenceMode;
  agentId: SpecialistAgentId;
  agentConfig?: SpecialistAgentConfig;
  settings: UserSettings;
  budget: BudgetConfig;
  budgetStatus: BudgetStatusSnapshot;
}): {
  model: ModelId;
  reason: string;
} {
  const { prompt, attachments, requestedMode, agentId, agentConfig, settings, budgetStatus } =
    params;

  if (agentConfig?.preferredModelOverride && agentConfig.preferredModelOverride !== 'auto') {
    return {
      model: agentConfig.preferredModelOverride,
      reason: `Agent policy override (${agentConfig.preferredModelOverride}).`,
    };
  }

  if (!settings.autoModelRouting) {
    return {
      model: settings.model,
      reason: `Manual model selection (${settings.model}).`,
    };
  }

  if (requestedMode === 'fast') {
    return {
      model: 'gemini-3.1-flash-lite',
      reason: 'Fast Response Mode selected Gemini 3.1 Flash Lite for low-latency replies.',
    };
  }

  // If near budget limit and no heavy media/research tools needed, prefer economical Flash Lite
  const hasAttachments = Boolean(attachments && attachments.length > 0);
  if (
    budgetStatus.isNearLimit &&
    !hasAttachments &&
    requestedMode !== 'research' &&
    requestedMode !== 'coding'
  ) {
    return {
      model: 'gemini-3.1-flash-lite',
      reason: 'Budget guard: using Gemini 3.1 Flash Lite to conserve remaining quota.',
    };
  }

  if (
    hasAttachments ||
    requestedMode === 'reasoning' ||
    requestedMode === 'research' ||
    requestedMode === 'coding' ||
    requestedMode === 'image' ||
    requestedMode === 'document' ||
    requestedMode === 'audio'
  ) {
    return {
      model: 'gemini-4-hydrogen',
      reason: `Selected Gemini 4 Hydrogen for ${requestedMode} / multimodal capabilities.`,
    };
  }

  const def = specialistAgentRegistry.getAgent(agentId);
  const wordCount = prompt.trim().split(/\s+/).filter(Boolean).length;
  const needsDeepAnalysis =
    wordCount > 24 ||
    /\b(explain|how does|how do|how to|why does|why do|teach|tutorial|guide|difference between|compare|trade-?offs?|pros and cons|analy[sz]e|architect|strategy|evaluate|critique|prove|derive|solve|design|recommend|step-by-step|comprehensive|in-depth|detailed|debug|refactor|research|workflow)\b/i.test(
      prompt
    );

  // Only short, simple factual lookups or greetings route to Flash Lite in auto mode
  if (!needsDeepAnalysis) {
    return {
      model: 'gemini-3.1-flash-lite',
      reason: 'Quick factual query routed to Gemini 3.1 Flash Lite for fast response.',
    };
  }

  return {
    model: 'gemini-4-hydrogen',
    reason: `Assigned to ${def.shortLabel} on Gemini 4 Hydrogen for deep explanation and analytical quality.`,
  };
}

// ==========================================
// Deterministic & Read-Only Query Cache
// ==========================================

export function isQueryCacheable(params: {
  prompt: string;
  attachments?: Attachment[];
  historyCount: number;
  mode: IntelligenceMode;
}): boolean {
  if (params.attachments && params.attachments.length > 0) return false;
  if (params.historyCount > 2) return false;
  if (params.mode === 'research') return false;
  const lower = params.prompt.toLowerCase();
  // Never cache time-sensitive, productivity mutation, or live workspace commands
  if (
    /\b(today|now|latest|news|weather|price|remind|schedule|task|calendar|create|save|search|open|fetch|http)\b/.test(
      lower
    )
  ) {
    return false;
  }
  return params.prompt.trim().length >= 8 && params.prompt.trim().length <= 420;
}

export function buildPromptCacheKey(
  prompt: string,
  model: ModelId,
  mode: IntelligenceMode,
  agentId: SpecialistAgentId
): string {
  const normalized = prompt.trim().toLowerCase().replace(/\s+/g, ' ');
  return `${model}::${mode}::${agentId}::${normalized}`;
}

export async function lookupCachedResponse(
  key: string,
  cachingEnabled: boolean
): Promise<CachedResponseEntry | null> {
  if (!cachingEnabled) return null;
  const entry = await getCachedResponseByKey(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) return null;
  const updated: CachedResponseEntry = {
    ...entry,
    hitCount: entry.hitCount + 1,
  };
  await putCachedResponse(updated);
  return updated;
}

export async function storeCachedResponse(params: {
  key: string;
  promptPreview: string;
  model: string;
  agentLabel: string;
  responseText: string;
  tokensSaved: number;
  ttlMinutes: number;
}): Promise<void> {
  if (!params.responseText.trim()) return;
  const now = Date.now();
  const entry: CachedResponseEntry = {
    key: params.key,
    promptPreview: params.promptPreview.slice(0, 120),
    model: params.model,
    agentLabel: params.agentLabel,
    responseText: params.responseText,
    tokensSaved: params.tokensSaved,
    hitCount: 0,
    createdAt: now,
    expiresAt: now + Math.max(5, params.ttlMinutes) * 60 * 1000,
  };
  await putCachedResponse(entry);
}
