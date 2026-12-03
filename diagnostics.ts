import { fetchServerHealth } from './aiClient';
import { evaluateBudgetStatus } from './budgetAndCache';
import { getDeviceCapabilities } from './deviceBridge';
import { testIndexedDBIntegrity } from './storage';
import type {
  AgentPermissionPolicy,
  AgentWorkflow,
  BudgetConfig,
  CoreActivityLog,
  CoreOrchestrationRun,
  DiagnosticCheckResult,
  DiagnosticReport,
  UsageLog,
} from '../types';

export async function runSystemDiagnostics(params: {
  permissions: AgentPermissionPolicy;
  budget: BudgetConfig;
  usageLogs: UsageLog[];
  coreRuns: CoreOrchestrationRun[];
  workflows: AgentWorkflow[];
  activityLogs: CoreActivityLog[];
}): Promise<DiagnosticReport> {
  const checks: DiagnosticCheckResult[] = [];

  // 1. Server API & Gemini Key Check
  const health = await fetchServerHealth();
  if (!health.ok) {
    checks.push({
      id: 'server_api',
      component: 'Backend Coordinator & AI Proxy',
      status: 'unavailable',
      summary: 'Server health endpoint unreachable',
      detail: health.error || 'Could not contact /api/health on Express server.',
      latencyMs: health.latencyMs,
    });
  } else if (!health.hasApiKey) {
    checks.push({
      id: 'server_api',
      component: 'Backend Coordinator & AI Proxy',
      status: 'degraded',
      summary: 'Server online, GEMINI_API_KEY missing',
      detail: 'Add GEMINI_API_KEY in Google AI Studio Settings > Secrets to enable AI inference.',
      latencyMs: health.latencyMs,
    });
  } else {
    checks.push({
      id: 'server_api',
      component: 'Backend Coordinator & AI Proxy',
      status: 'healthy',
      summary: `Online · ${health.models.length} free-tier models active`,
      detail: `Server uptime ${health.uptimeSec}s · Active endpoints: ${health.endpoints.length}`,
      latencyMs: health.latencyMs,
    });
  }

  // 2. IndexedDB Persistence Check
  const dbCheck = await testIndexedDBIntegrity();
  checks.push({
    id: 'indexeddb',
    component: 'Local Storage (IndexedDB)',
    status: dbCheck.ok ? 'healthy' : 'unavailable',
    summary: dbCheck.ok ? 'Read/write verified' : 'Storage check failed',
    detail: dbCheck.ok
      ? `Database jarvis_zero_db v4 responded in ${dbCheck.latencyMs}ms.`
      : dbCheck.error || 'IndexedDB inaccessible.',
    latencyMs: dbCheck.latencyMs,
  });

  // 3. Browser Speech & Device Capabilities
  const caps = getDeviceCapabilities();
  const voiceReady = caps.speechRecognitionSupported || caps.speechSynthesisSupported;
  checks.push({
    id: 'voice_device',
    component: 'Voice & Browser Sandbox',
    status: voiceReady ? 'healthy' : 'degraded',
    summary: voiceReady
      ? `STT ${caps.speechRecognitionSupported ? 'ready' : 'fallback'} · TTS ${caps.speechSynthesisSupported ? 'ready' : 'unavailable'}`
      : 'Browser speech APIs unavailable',
    detail: `Notifications: ${caps.notificationPermission} · PWA standalone: ${caps.isStandalonePWA ? 'yes' : 'no'}. Google Cloud sync disabled per user policy.`,
  });

  // 4. Security & Permission Policy
  checks.push({
    id: 'security_policy',
    component: 'Security & Permission Guard',
    status: params.permissions.requireConfirmExternal ? 'healthy' : 'degraded',
    summary: params.permissions.requireConfirmExternal
      ? 'Approval gates enforced'
      : 'Auto-approve external tools enabled',
    detail: `External links: ${params.permissions.allowExternalLinks ? 'allowed' : 'blocked'} · Docs: ${params.permissions.allowDocumentWrites ? 'allowed' : 'blocked'} · Productivity: ${params.permissions.allowProductivityWrites ? 'allowed' : 'blocked'}`,
  });

  // 5. Budget & Resource Headroom
  const bStatus = evaluateBudgetStatus(params.usageLogs, params.budget);
  checks.push({
    id: 'budget_monitor',
    component: 'Cost & Quota Monitor',
    status: bStatus.blocked
      ? 'unavailable'
      : bStatus.isLimitExceeded || bStatus.isNearLimit
        ? 'degraded'
        : 'healthy',
    summary: `${bStatus.dailyTokens.toLocaleString()} / ${params.budget.dailyTokenLimit.toLocaleString()} daily tokens (${bStatus.dailyPercent}%)`,
    detail: `Est. today: $${bStatus.dailyCostUsd.toFixed(4)} · Est. month: $${bStatus.monthlyCostUsd.toFixed(4)} · Cache: ${params.budget.cachingEnabled ? 'active' : 'off'}`,
  });

  // 6. Failed Operations & Error Audit
  const failedRuns = params.coreRuns.filter((r) => r.status === 'failed').length;
  const failedWorkflows = params.workflows.filter((w) => w.status === 'failed').length;
  const recentErrors = params.activityLogs.filter((l) => l.severity === 'error').slice(0, 3);
  const errorCount = failedRuns + failedWorkflows + recentErrors.length;

  checks.push({
    id: 'error_audit',
    component: 'Agent & Tool Reliability',
    status: errorCount === 0 ? 'healthy' : 'degraded',
    summary:
      errorCount === 0
        ? 'No recent execution errors detected'
        : `${failedRuns} failed Core run(s), ${failedWorkflows} failed workflow(s)`,
    detail:
      recentErrors.length > 0
        ? `Latest error: ${recentErrors[0].actor} — ${recentErrors[0].detail}`
        : 'All recorded coordinator and specialist operations completed cleanly or awaited user confirmation.',
  });

  const hasUnavailable = checks.some((c) => c.status === 'unavailable');
  const hasDegraded = checks.some((c) => c.status === 'degraded');

  return {
    id: `diag_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: Date.now(),
    overallStatus: hasUnavailable ? 'attention_needed' : hasDegraded ? 'degraded' : 'healthy',
    checks,
  };
}

/**
 * Bounded retry helper for transient network or 503/rate-limit errors.
 */
export async function withBoundedRetry<T extends { ok: boolean; error?: string }>(
  operation: () => Promise<T>,
  maxAttempts = 2,
  delayMs = 600
): Promise<T> {
  let lastResult = await operation();
  for (let attempt = 1; attempt < maxAttempts; attempt++) {
    if (lastResult.ok) return lastResult;
    const msg = (lastResult.error || '').toLowerCase();
    const retryable =
      msg.includes('503') ||
      msg.includes('unavailable') ||
      msg.includes('high demand') ||
      msg.includes('network') ||
      msg.includes('fetch');
    if (!retryable) return lastResult;
    await new Promise((resolve) => setTimeout(resolve, delayMs * attempt));
    lastResult = await operation();
  }
  return lastResult;
}
