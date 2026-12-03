import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Brain,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  DollarSign,
  FilePlus2,
  HeartPulse,
  Lock,
  MessageSquare,
  Pause,
  Play,
  RefreshCw,
  Shield,
  ShieldAlert,
  Square,
  Trash2,
  Wrench,
  XCircle,
} from 'lucide-react';
import { evaluateBudgetStatus } from '../services/budgetAndCache';
import { getMemoryGovernanceSummary } from '../services/memoryBroker';
import { specialistAgentRegistry } from '../services/specialistAgents';
import { getUnifiedToolRegistry } from '../services/toolRegistry';
import type {
  AgentPermissionPolicy,
  AgentStepStatus,
  AgentWorkflow,
  BudgetConfig,
  CachedResponseEntry,
  CoreActivityLog,
  CoreOrchestrationRun,
  DiagnosticReport,
  MemoryItem,
  ModelId,
  SpecialistAgentConfig,
  SpecialistAgentId,
  UsageLog,
  UserSettings,
} from '../types';
import { MarkdownRenderer } from './MarkdownRenderer';

interface JarvisCoreViewProps {
  coreRuns: CoreOrchestrationRun[];
  activityLogs: CoreActivityLog[];
  budget: BudgetConfig;
  specialistConfigs: Record<SpecialistAgentId, SpecialistAgentConfig>;
  cachedResponses: CachedResponseEntry[];
  diagnosticReports: DiagnosticReport[];
  permissions: AgentPermissionPolicy;
  usageLogs: UsageLog[];
  memories: MemoryItem[];
  workflows: AgentWorkflow[];
  settings: UserSettings;
  serverHasApiKey: boolean | null;
  onCreateRun: (objective: string, autoRun: boolean) => Promise<void>;
  onRunRun: (runId: string) => Promise<void>;
  onPauseRun: (runId: string) => Promise<void>;
  onCancelRun: (runId: string) => Promise<void>;
  onResolveApproval: (runId: string, approved: boolean) => Promise<void>;
  onDeleteRun: (runId: string) => Promise<void>;
  onSaveRunToDocuments: (title: string, content: string) => void;
  onDiscussRunInChat: (run: CoreOrchestrationRun) => void;
  onUpdateSpecialistConfig: (config: SpecialistAgentConfig) => Promise<void>;
  onUpdateBudget: (next: BudgetConfig) => Promise<void>;
  onUpdateSettings: (partial: Partial<UserSettings>) => Promise<void>;
  onUpdatePermissions: (next: AgentPermissionPolicy) => Promise<void>;
  onClearCache: () => Promise<void>;
  onClearActivityLogs: () => Promise<void>;
  onRunDiagnostics: () => Promise<DiagnosticReport>;
  onOpenMemoryManager: () => void;
}

type CoreSubTab = 'overview' | 'agents' | 'models' | 'security' | 'diagnostics';

const STARTER_OBJECTIVES = [
  {
    label: 'Budget + Workspace + Schedule Brief',
    objective:
      'Search my workspace documents for project notes, calculate a 12-month savings projection for $450/month at 5.5% annual yield, check my calendar availability tomorrow, and compile a structured brief.',
  },
  {
    label: 'Architecture & Security Review Plan',
    objective:
      'Analyze best practices for offline-first IndexedDB encryption and TypeScript API validation, highlight failure modes, and create prioritized implementation tasks in my local planner.',
  },
  {
    label: 'Research & Cross-Check Synthesis',
    objective:
      'Analyze tradeoffs between local IndexedDB storage vs cloud sync for mobile PWAs, cross-check browser storage quotas, and draft a concise recommendation report.',
  },
];

function subtaskStatusText(status: AgentStepStatus): string {
  switch (status) {
    case 'in_progress':
      return 'Running';
    case 'waiting_approval':
      return 'Awaiting approval';
    case 'completed':
      return 'Completed';
    case 'failed':
      return 'Failed';
    case 'skipped':
      return 'Skipped';
    case 'unsupported':
      return 'Restricted';
    default:
      return 'Pending';
  }
}

export const JarvisCoreView: React.FC<JarvisCoreViewProps> = ({
  coreRuns,
  activityLogs,
  budget,
  specialistConfigs,
  cachedResponses,
  diagnosticReports,
  permissions,
  usageLogs,
  memories,
  workflows,
  settings,
  serverHasApiKey,
  onCreateRun,
  onRunRun,
  onPauseRun,
  onCancelRun,
  onResolveApproval,
  onDeleteRun,
  onSaveRunToDocuments,
  onDiscussRunInChat,
  onUpdateSpecialistConfig,
  onUpdateBudget,
  onUpdateSettings,
  onUpdatePermissions,
  onClearCache,
  onClearActivityLogs,
  onRunDiagnostics,
  onOpenMemoryManager,
}) => {
  const [subTab, setSubTab] = useState<CoreSubTab>('overview');
  const [objectiveInput, setObjectiveInput] = useState('');
  const [planningBusy, setPlanningBusy] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [diagBusy, setDiagBusy] = useState(false);
  const [logSourceFilter, setLogSourceFilter] = useState<'all' | CoreActivityLog['source']>('all');

  const agents = useMemo(() => specialistAgentRegistry.listAgents(), []);
  const enabledAgentCount = useMemo(
    () => agents.filter((a) => specialistConfigs[a.id]?.enabled !== false).length,
    [agents, specialistConfigs]
  );

  const budgetStatus = useMemo(
    () => evaluateBudgetStatus(usageLogs, budget),
    [usageLogs, budget]
  );

  const memorySummary = useMemo(
    () => getMemoryGovernanceSummary(memories, settings.memoryEnabled),
    [memories, settings.memoryEnabled]
  );

  const toolRegistry = useMemo(
    () => getUnifiedToolRegistry(permissions, serverHasApiKey),
    [permissions, serverHasApiKey]
  );

  const pendingApprovals = useMemo(
    () => coreRuns.filter((r) => r.status === 'waiting_approval' && r.pendingApproval),
    [coreRuns]
  );

  const inspectedRun = useMemo(() => {
    if (selectedRunId) {
      const match = coreRuns.find((r) => r.id === selectedRunId);
      if (match) return match;
    }
    return coreRuns[0] ?? null;
  }, [selectedRunId, coreRuns]);

  const cacheStats = useMemo(() => {
    const now = Date.now();
    const active = cachedResponses.filter((c) => c.expiresAt > now);
    const totalHits = cachedResponses.reduce((acc, c) => acc + c.hitCount, 0);
    const totalTokensSaved = cachedResponses.reduce(
      (acc, c) => acc + c.tokensSaved * c.hitCount,
      0
    );
    return {
      activeCount: active.length,
      totalCount: cachedResponses.length,
      totalHits,
      totalTokensSaved,
    };
  }, [cachedResponses]);

  const filteredLogs = useMemo(() => {
    if (logSourceFilter === 'all') return activityLogs.slice(0, 80);
    return activityLogs.filter((l) => l.source === logSourceFilter).slice(0, 80);
  }, [activityLogs, logSourceFilter]);

  const latestDiagnostics = diagnosticReports[0] ?? null;

  const handlePlanOrExecute = async (autoRun: boolean) => {
    const trimmed = objectiveInput.trim();
    if (!trimmed || planningBusy) return;
    setPlanningBusy(true);
    setPlanError(null);
    try {
      await onCreateRun(trimmed, autoRun);
      setObjectiveInput('');
    } catch (err) {
      setPlanError(err instanceof Error ? err.message : 'Failed to orchestrate objective.');
    } finally {
      setPlanningBusy(false);
    }
  };

  const handleTriggerDiagnostics = async () => {
    if (diagBusy) return;
    setDiagBusy(true);
    try {
      await onRunDiagnostics();
    } finally {
      setDiagBusy(false);
    }
  };

  return (
    <div className="flex-1 h-full overflow-y-auto bg-slate-50 dark:bg-[#090d14] p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-5 pb-14">
        {/* Control Centre Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <Cpu className="w-5 h-5 text-sky-500 shrink-0" />
              <span>JARVIS CORE Control Centre</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1 tabular-nums">
              {enabledAgentCount}/{agents.length} specialists enabled ·{' '}
              {settings.autoModelRouting ? 'Smart model routing active' : `Manual model (${settings.model})`} ·{' '}
              {coreRuns.length} orchestration run{coreRuns.length === 1 ? '' : 's'}
            </p>
          </div>

          <div
            className="flex flex-wrap gap-1.5"
            role="tablist"
            aria-label="JARVIS CORE sections"
          >
            {(
              [
                { id: 'overview', label: 'Orchestrator' },
                { id: 'agents', label: `Specialists (${enabledAgentCount})` },
                { id: 'models', label: 'Models & Cost' },
                { id: 'security', label: 'Tools & Security' },
                { id: 'diagnostics', label: 'Diagnostics' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={subTab === tab.id}
                onClick={() => setSubTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium transition min-h-[44px] whitespace-nowrap shrink-0 ${
                  subTab === tab.id
                    ? 'bg-slate-900 text-white dark:bg-sky-600'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Pending Approval Banner (Visible on any sub-tab) */}
        {pendingApprovals.length > 0 && (
          <div className="rounded-2xl border border-amber-300 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/25 p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
              <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="tabular-nums">
                Action Approval Required ({pendingApprovals.length})
              </span>
            </div>
            {pendingApprovals.map((run) => {
              const req = run.pendingApproval!;
              return (
                <div
                  key={run.id}
                  className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-white dark:bg-slate-900 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      {run.title} · {req.title}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      {req.description}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 break-all">
                      {req.payloadPreview}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void onResolveApproval(run.id, true)}
                      className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-medium hover:bg-sky-500 min-h-[44px] whitespace-nowrap"
                    >
                      Approve &amp; Continue
                    </button>
                    <button
                      type="button"
                      onClick={() => void onResolveApproval(run.id, false)}
                      className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[44px] whitespace-nowrap"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 1: OVERVIEW & MULTI-AGENT ORCHESTRATOR                   */}
        {/* ============================================================ */}
        {subTab === 'overview' && (
          <div className="space-y-5">
            {/* 4-Metric KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
                <div className="text-xs text-slate-500 dark:text-slate-400">Coordinator &amp; Key</div>
                <div className="text-base font-bold text-slate-900 dark:text-white mt-1">
                  {serverHasApiKey === true
                    ? 'Ready'
                    : serverHasApiKey === false
                      ? 'Key Missing'
                      : 'Checking'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {settings.autoModelRouting ? 'Auto-routing on' : 'Manual override'}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
                <div className="text-xs text-slate-500 dark:text-slate-400">Today Usage &amp; Est.</div>
                <div className="text-base font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                  {budgetStatus.dailyTokens.toLocaleString()} tok
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-1">
                  ${budgetStatus.dailyCostUsd.toFixed(4)} est. · {budgetStatus.dailyPercent}% of daily cap
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
                <div className="text-xs text-slate-500 dark:text-slate-400">Specialist Roster</div>
                <div className="text-base font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                  {enabledAgentCount} / {agents.length} Active
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-1">
                  {cacheStats.totalHits} cache hits · {cacheStats.totalTokensSaved.toLocaleString()} saved
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
                <div className="text-xs text-slate-500 dark:text-slate-400">Governance &amp; Health</div>
                <div className="text-base font-bold text-slate-900 dark:text-white mt-1">
                  {permissions.requireConfirmExternal ? 'Approval Gated' : 'Auto External'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-1">
                  {memorySummary.enabledCount} active memories ·{' '}
                  {latestDiagnostics ? latestDiagnostics.overallStatus.replace('_', ' ') : 'Not audited'}
                </div>
              </div>
            </div>

            {budgetStatus.warningMessage && (
              <div className="rounded-2xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3">
                <span className="tabular-nums">{budgetStatus.warningMessage}</span>
                <button
                  type="button"
                  onClick={() => setSubTab('models')}
                  className="font-semibold underline underline-offset-2 shrink-0 min-h-[36px]"
                >
                  Adjust Budget
                </button>
              </div>
            )}

            {/* Objective Command Box */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Coordinate a Multi-Agent Objective
                </h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Decomposes, routes to specialists, checks permissions, and verifies output
                </span>
              </div>

              <textarea
                value={objectiveInput}
                onChange={(e) => setObjectiveInput(e.target.value)}
                rows={3}
                placeholder="Describe an objective spanning multiple domains (e.g., research trade-offs, calculate budget numbers, inspect workspace documents, check schedule conflicts, and save a brief)…"
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-500/70"
              />

              {planError && (
                <div className="rounded-xl border border-rose-300 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-300">
                  {planError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {STARTER_OBJECTIVES.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => setObjectiveInput(item.objective)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    disabled={!objectiveInput.trim() || planningBusy}
                    onClick={() => void handlePlanOrExecute(false)}
                    className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 min-h-[44px] whitespace-nowrap"
                  >
                    Plan Only
                  </button>
                  <button
                    type="button"
                    disabled={!objectiveInput.trim() || planningBusy}
                    onClick={() => void handlePlanOrExecute(true)}
                    className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-medium hover:bg-sky-500 disabled:opacity-40 min-h-[44px] whitespace-nowrap"
                  >
                    {planningBusy ? 'Coordinating…' : 'Coordinate & Run'}
                  </button>
                </div>
              </div>
            </section>

            {/* Runs List + Detailed Inspector */}
            {coreRuns.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-8 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  No orchestrated runs yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Enter an objective above to have JARVIS CORE break it into specialist subtasks, execute authorized tools, and cross-verify results. Every chat turn is also coordinated automatically by JARVIS CORE.
                </p>
              </div>
            ) : (
              <div className="grid lg:grid-cols-12 gap-4 items-start">
                {/* Left Run Selector */}
                <div className="lg:col-span-4 space-y-2">
                  {coreRuns.map((run) => {
                    const selected = inspectedRun?.id === run.id;
                    const doneCount = run.subtasks.filter((s) => s.status === 'completed').length;
                    return (
                      <button
                        key={run.id}
                        type="button"
                        onClick={() => setSelectedRunId(run.id)}
                        className={`w-full text-left rounded-2xl border p-3.5 transition min-h-[44px] ${
                          selected
                            ? 'border-sky-500 bg-sky-500/10'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-1">
                            {run.title}
                          </span>
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0 capitalize">
                            {run.status.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums truncate">
                          {doneCount}/{run.subtasks.length} steps · {run.complexity} ·{' '}
                          {run.totalTokens.toLocaleString()} tok
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Right Run Inspector */}
                {inspectedRun && (
                  <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                      <div className="min-w-0 space-y-1">
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          {inspectedRun.title}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {inspectedRun.objective}
                        </p>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          Complexity: {inspectedRun.complexity} ·{' '}
                          Agents:{' '}
                          {inspectedRun.selectedAgents
                            .map((id) => specialistAgentRegistry.getAgent(id).shortLabel)
                            .join(', ')}{' '}
                          · {inspectedRun.totalTokens.toLocaleString()} tok · $
                          {inspectedRun.estimatedCostUsd.toFixed(5)} est.
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Routing rationale: {inspectedRun.routingReason}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {(inspectedRun.status === 'ready' || inspectedRun.status === 'paused') && (
                          <button
                            type="button"
                            onClick={() => void onRunRun(inspectedRun.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-medium hover:bg-sky-500 min-h-[44px]"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>{inspectedRun.status === 'paused' ? 'Resume' : 'Execute'}</span>
                          </button>
                        )}
                        {inspectedRun.status === 'running' && (
                          <button
                            type="button"
                            onClick={() => void onPauseRun(inspectedRun.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium min-h-[44px]"
                          >
                            <Pause className="w-3.5 h-3.5" />
                            <span>Pause</span>
                          </button>
                        )}
                        {['ready', 'running', 'paused', 'waiting_approval'].includes(
                          inspectedRun.status
                        ) && (
                          <button
                            type="button"
                            onClick={() => void onCancelRun(inspectedRun.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-300 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-medium min-h-[44px]"
                          >
                            <Square className="w-3.5 h-3.5" />
                            <span>Cancel</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void onDeleteRun(inspectedRun.id)}
                          aria-label="Delete run"
                          className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[44px] min-w-[44px] flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Subtasks Tracker */}
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Subtask Assignment &amp; Execution
                      </div>
                      {inspectedRun.subtasks.map((st) => (
                        <div
                          key={st.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3 space-y-1.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2 min-w-0">
                              {st.status === 'completed' ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                              ) : st.status === 'failed' || st.status === 'unsupported' ? (
                                <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                              ) : st.status === 'waiting_approval' ? (
                                <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                              ) : (
                                <Clock className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
                              )}
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                                  <span className="tabular-nums mr-1">{st.order}.</span>
                                  {st.title}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                  Specialist: {st.agentLabel} · Tool: {st.toolHint}
                                  {st.modelUsed ? ` · ${st.modelUsed}` : ''}
                                </div>
                              </div>
                            </div>
                            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 shrink-0">
                              {subtaskStatusText(st.status)}
                            </span>
                          </div>

                          {st.output && (
                            <div className="text-xs text-slate-700 dark:text-slate-300 pt-1 whitespace-pre-wrap break-words max-h-48 overflow-y-auto">
                              {st.output}
                            </div>
                          )}
                          {st.error && (
                            <div className="text-xs text-rose-600 dark:text-rose-400 pt-1">
                              {st.error}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Verification & Synthesized Deliverable */}
                    {inspectedRun.verification && (
                      <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                            Verification &amp; Synthesized Deliverable
                          </h4>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onSaveRunToDocuments(
                                  `${inspectedRun.title} — Brief`,
                                  inspectedRun.verification?.synthesizedReport || ''
                                )
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[38px]"
                            >
                              <FilePlus2 className="w-3.5 h-3.5" />
                              <span>Save to Docs</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onDiscussRunInChat(inspectedRun)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-medium hover:bg-sky-500 min-h-[38px]"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>Discuss in Chat</span>
                            </button>
                          </div>
                        </div>

                        {(inspectedRun.verification.verifiedChecks.length > 0 ||
                          inspectedRun.verification.conflictsOrGaps.length > 0 ||
                          inspectedRun.verification.incompleteWarnings.length > 0) && (
                          <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                            {inspectedRun.verification.verifiedChecks.length > 0 && (
                              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3 space-y-1">
                                <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                                  Verified Checks
                                </div>
                                <ul className="list-disc pl-4 space-y-0.5 text-slate-600 dark:text-slate-300">
                                  {inspectedRun.verification.verifiedChecks.map((c, i) => (
                                    <li key={i}>{c}</li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {(inspectedRun.verification.conflictsOrGaps.length > 0 ||
                              inspectedRun.verification.incompleteWarnings.length > 0) && (
                              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3 space-y-1">
                                <div className="font-semibold text-amber-700 dark:text-amber-400">
                                  Conflicts, Gaps &amp; Warnings
                                </div>
                                <ul className="list-disc pl-4 space-y-0.5 text-slate-600 dark:text-slate-300">
                                  {inspectedRun.verification.conflictsOrGaps.map((g, i) => (
                                    <li key={`g-${i}`}>{g}</li>
                                  ))}
                                  {inspectedRun.verification.incompleteWarnings.map((w, i) => (
                                    <li key={`w-${i}`}>{w}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        )}

                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-4">
                          <MarkdownRenderer content={inspectedRun.verification.synthesizedReport} />
                        </div>
                      </div>
                    )}

                    {/* Execution Logs */}
                    {inspectedRun.logs.length > 0 && (
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
                        <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                          Coordinator Trace
                        </div>
                        <div className="max-h-32 overflow-y-auto space-y-1 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                          {inspectedRun.logs.map((l) => (
                            <div key={l.id} className="tabular-nums">
                              {new Date(l.timestamp).toLocaleTimeString()} · {l.message}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 2: MODULAR SPECIALIST AGENTS                             */}
        {/* ============================================================ */}
        {subTab === 'agents' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 text-xs text-slate-600 dark:text-slate-300">
              JARVIS CORE coordinates 9 specialized domain agents registered in the modular agent registry. Toggle any specialist on or off, scope its memory access, or pin a specific model override.
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {agents.map((agent) => {
                const cfg = specialistConfigs[agent.id] ?? {
                  id: agent.id,
                  enabled: true,
                  preferredModelOverride: 'auto' as const,
                  allowMemoryAccess: true,
                };
                return (
                  <div
                    key={agent.id}
                    className={`rounded-2xl border p-4 space-y-3 bg-white dark:bg-slate-900/70 ${
                      cfg.enabled
                        ? 'border-slate-200 dark:border-slate-800'
                        : 'border-slate-200/70 dark:border-slate-800/50 opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                          {agent.name}
                        </h3>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          Default: {agent.preferredModel} · Mode: {agent.recommendedMode}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateSpecialistConfig({ ...cfg, enabled: !cfg.enabled })
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium min-h-[38px] shrink-0 ${
                          cfg.enabled
                            ? 'bg-sky-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {cfg.enabled ? 'Enabled' : 'Paused'}
                      </button>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {agent.domainSummary}
                    </p>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
                      <div>Tools: {agent.allowedTools.join(' · ')}</div>
                      <div>Memory scope: {agent.allowedMemoryCategories.join(' · ')}</div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-2">
                      <select
                        value={cfg.preferredModelOverride ?? 'auto'}
                        onChange={(e) =>
                          void onUpdateSpecialistConfig({
                            ...cfg,
                            preferredModelOverride: e.target.value as ModelId | 'auto',
                          })
                        }
                        aria-label={`Model preference for ${agent.name}`}
                        className="px-2.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 min-h-[40px]"
                      >
                        <option value="auto">Auto routing</option>
                        <option value="gemini-4-hydrogen">Gemini 4 Hydrogen</option>
                        <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash Lite</option>
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateSpecialistConfig({
                            ...cfg,
                            allowMemoryAccess: !cfg.allowMemoryAccess,
                          })
                        }
                        className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
                      >
                        Memory: {cfg.allowMemoryAccess ? 'On' : 'Off'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 3: MODELS, COST BUDGETS & DETERMINISTIC CACHE            */}
        {/* ============================================================ */}
        {subTab === 'models' && (
          <div className="space-y-5">
            {/* Active & Locked Models */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Intelligent Model Selection &amp; Tier Availability
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    JARVIS CORE uses free-tier available models only and never auto-enables paid billing.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    void onUpdateSettings({ autoModelRouting: !settings.autoModelRouting })
                  }
                  className={`px-4 py-2 rounded-xl text-xs font-medium min-h-[44px] ${
                    settings.autoModelRouting
                      ? 'bg-sky-600 text-white'
                      : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  Auto Routing: {settings.autoModelRouting ? 'On' : 'Manual Override'}
                </button>
              </div>

              <div className="grid md:grid-cols-3 gap-3">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    Gemini 4 Hydrogen
                  </div>
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                    Available · Free Tier Active
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Complex reasoning, coding, research grounding, PDF/vision/audio, and tools.
                  </p>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums pt-1">
                    Ref. estimate: $0.30 in / $1.20 out per 1M tok
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    Gemini 3.1 Flash Lite
                  </div>
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                    Available · Free Tier Economy
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Fast simple Q&amp;A, lightweight scheduling, chat titling, and objective routing.
                  </p>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums pt-1">
                    Ref. estimate: $0.075 in / $0.30 out per 1M tok
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      Gemini 4 Neon
                    </span>
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                  <div className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                    Locked · Paid API Billing Required
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Not available on free tier. Requires billing enabled in Google AI Studio.
                  </p>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-1">
                    Never selected automatically
                  </div>
                </div>
              </div>
            </section>

            {/* Token & Cost Budgets */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-sky-500" />
                  <span>Usage Budgets &amp; Cost Controls</span>
                </h3>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  USD figures are transparent reference estimates; check AI Studio for official quotas.
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-400">Daily Utilization</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                      {budgetStatus.dailyTokens.toLocaleString()} /{' '}
                      {budget.dailyTokenLimit.toLocaleString()} tok · ${budgetStatus.dailyCostUsd.toFixed(4)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        budgetStatus.dailyPercent >= 100
                          ? 'bg-rose-500'
                          : budgetStatus.dailyPercent >= budget.warnAtPercent
                            ? 'bg-amber-500'
                            : 'bg-sky-600'
                      }`}
                      style={{ width: `${Math.min(100, budgetStatus.dailyPercent)}%` }}
                    />
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-400">Monthly Utilization</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                      {budgetStatus.monthlyTokens.toLocaleString()} /{' '}
                      {budget.monthlyTokenLimit.toLocaleString()} tok · ${budgetStatus.monthlyCostUsd.toFixed(4)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        budgetStatus.monthlyPercent >= 100
                          ? 'bg-rose-500'
                          : budgetStatus.monthlyPercent >= budget.warnAtPercent
                            ? 'bg-amber-500'
                            : 'bg-sky-600'
                      }`}
                      style={{ width: `${Math.min(100, budgetStatus.monthlyPercent)}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Daily Token Limit
                  </label>
                  <input
                    type="number"
                    min={10000}
                    step={10000}
                    value={budget.dailyTokenLimit}
                    onChange={(e) =>
                      void onUpdateBudget({
                        ...budget,
                        dailyTokenLimit: Math.max(10000, Number(e.target.value) || 10000),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-slate-100 min-h-[44px]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Monthly Token Limit
                  </label>
                  <input
                    type="number"
                    min={50000}
                    step={50000}
                    value={budget.monthlyTokenLimit}
                    onChange={(e) =>
                      void onUpdateBudget({
                        ...budget,
                        monthlyTokenLimit: Math.max(50000, Number(e.target.value) || 50000),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-slate-100 min-h-[44px]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Daily Est. Cap (USD)
                  </label>
                  <input
                    type="number"
                    min={0.1}
                    step={0.25}
                    value={budget.dailyCostLimitUsd}
                    onChange={(e) =>
                      void onUpdateBudget({
                        ...budget,
                        dailyCostLimitUsd: Math.max(0.1, Number(e.target.value) || 0.1),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-slate-100 min-h-[44px]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Warn Threshold (%)
                  </label>
                  <select
                    value={budget.warnAtPercent}
                    onChange={(e) =>
                      void onUpdateBudget({ ...budget, warnAtPercent: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 min-h-[44px]"
                  >
                    <option value={60}>60%</option>
                    <option value={75}>75%</option>
                    <option value={80}>80%</option>
                    <option value={90}>90%</option>
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    void onUpdateBudget({ ...budget, enforceHardLimit: !budget.enforceHardLimit })
                  }
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 min-h-[44px]"
                >
                  <span>Enforce hard stop when budget exceeded</span>
                  <span className="font-semibold text-sky-600 dark:text-sky-400">
                    {budget.enforceHardLimit ? 'Enforced' : 'Warn Only'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void onUpdateBudget({ ...budget, cachingEnabled: !budget.cachingEnabled })
                  }
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 min-h-[44px]"
                >
                  <span>Safe deterministic query caching</span>
                  <span className="font-semibold text-sky-600 dark:text-sky-400">
                    {budget.cachingEnabled ? `Active (${budget.cacheTtlMinutes}m TTL)` : 'Disabled'}
                  </span>
                </button>
              </div>
            </section>

            {/* Cache Inspector */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Database className="w-4 h-4 text-sky-500" />
                    <span>Response Cache ({cacheStats.activeCount} active)</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                    {cacheStats.totalHits} cache hit(s) · ~{cacheStats.totalTokensSaved.toLocaleString()} tokens saved · Time-sensitive and write commands are never cached
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onClearCache()}
                  disabled={cacheStats.totalCount === 0}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 min-h-[40px]"
                >
                  Clear Cache
                </button>
              </div>
            </section>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 4: TOOLS, SHARED MEMORY & SECURITY AUDIT LOG             */}
        {/* ============================================================ */}
        {subTab === 'security' && (
          <div className="space-y-5">
            {/* Unified Tool Registry */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-sky-500" />
                  <span>Central Tool &amp; Integration Registry</span>
                </h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Evaluated before any specialist invocation
                </span>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {toolRegistry.map((tool) => (
                  <div
                    key={tool.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {tool.name}
                      </div>
                      <div className="text-slate-600 dark:text-slate-400">{tool.description}</div>
                      {tool.sandboxNote && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Note: {tool.sandboxNote}
                        </div>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      <span
                        className={`font-semibold ${
                          tool.status === 'available'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : tool.status === 'approval_required'
                              ? 'text-amber-600 dark:text-amber-400'
                              : tool.status === 'disabled_by_policy'
                                ? 'text-slate-500 dark:text-slate-400'
                                : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {tool.status === 'available'
                          ? 'Available'
                          : tool.status === 'approval_required'
                            ? 'Approval Gated'
                            : tool.status === 'disabled_by_policy'
                              ? 'Disabled by Policy'
                              : 'Unavailable Integration'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Shared Memory & Permission Policies */}
            <div className="grid lg:grid-cols-2 gap-4">
              <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Brain className="w-4 h-4 text-sky-500" />
                    <span>Shared Memory Governance</span>
                  </h3>
                  <button
                    type="button"
                    onClick={onOpenMemoryManager}
                    className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline min-h-[36px]"
                  >
                    Manage Memories
                  </button>
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                  {memorySummary.enabledCount} of {memorySummary.totalCount} items active ·
                  Preferences: {memorySummary.byCategory.preference} · Projects:{' '}
                  {memorySummary.byCategory.project} · Instructions:{' '}
                  {memorySummary.byCategory.instruction} · Facts: {memorySummary.byCategory.fact}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    void onUpdateSettings({ memoryEnabled: !settings.memoryEnabled })
                  }
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 min-h-[44px]"
                >
                  <span>Global Cross-Agent Memory Injection</span>
                  <span className="font-semibold text-sky-600 dark:text-sky-400">
                    {settings.memoryEnabled ? 'Enabled' : 'Paused'}
                  </span>
                </button>
              </section>

              <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-2.5">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Shield className="w-4 h-4 text-sky-500" />
                  <span>Unified Security &amp; Permission Gates</span>
                </h3>

                {(
                  [
                    { key: 'requireConfirmExternal', label: 'Require approval before external/write tools' },
                    { key: 'allowExternalLinks', label: 'Allow webpage fetch & link opening' },
                    { key: 'allowDocumentWrites', label: 'Allow creating/updating saved documents' },
                    { key: 'allowProductivityWrites', label: 'Allow task, calendar & reminder writes' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() =>
                      void onUpdatePermissions({
                        ...permissions,
                        [item.key]: !permissions[item.key],
                      })
                    }
                    className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 min-h-[42px]"
                  >
                    <span>{item.label}</span>
                    <span className="font-semibold text-sky-600 dark:text-sky-400">
                      {permissions[item.key] ? 'Allowed' : 'Blocked'}
                    </span>
                  </button>
                ))}
              </section>
            </div>

            {/* Unified Activity & Audit Log */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-sky-500" />
                  <span>JARVIS CORE Audit Log ({activityLogs.length})</span>
                </h3>
                <div className="flex items-center gap-2">
                  <select
                    value={logSourceFilter}
                    onChange={(e) =>
                      setLogSourceFilter(e.target.value as 'all' | CoreActivityLog['source'])
                    }
                    aria-label="Filter audit logs by source"
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 min-h-[38px]"
                  >
                    <option value="all">All Sources</option>
                    <option value="coordinator">Coordinator</option>
                    <option value="agent">Agents</option>
                    <option value="budget">Budget &amp; Cache</option>
                    <option value="security">Security</option>
                    <option value="diagnostics">Diagnostics</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void onClearActivityLogs()}
                    disabled={activityLogs.length === 0}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 min-h-[38px]"
                  >
                    Clear Log
                  </button>
                </div>
              </div>

              {filteredLogs.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                  No recorded coordinator events yet.
                </p>
              ) : (
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {filteredLogs.map((log) => (
                    <div key={log.id} className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {log.actor}
                        </span>
                        <span className="mx-1.5 text-slate-400">·</span>
                        <span className="text-slate-700 dark:text-slate-200">{log.action}</span>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {log.detail}
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 5: SELF-DIAGNOSTICS & SYSTEM RELIABILITY                 */}
        {/* ============================================================ */}
        {subTab === 'diagnostics' && (
          <div className="space-y-4">
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <HeartPulse className="w-4 h-4 text-sky-500" />
                    <span>Live System Self-Diagnostics</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Verifies backend API key presence, IndexedDB integrity, voice readiness, security policy, budget headroom, and recent agent errors.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleTriggerDiagnostics()}
                  disabled={diagBusy}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 text-white text-xs font-medium hover:bg-sky-500 disabled:opacity-50 min-h-[44px]"
                >
                  <RefreshCw className={`w-4 h-4 ${diagBusy ? 'animate-spin' : ''}`} />
                  <span>{diagBusy ? 'Running Checks…' : 'Run System Diagnostics'}</span>
                </button>
              </div>

              {!latestDiagnostics ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  Run diagnostics to inspect live subsystem health across the coordinator, database, security policy, and budgets.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                    Latest audit:{' '}
                    <span className="font-semibold text-slate-900 dark:text-white capitalize">
                      {latestDiagnostics.overallStatus.replace('_', ' ')}
                    </span>{' '}
                    · {new Date(latestDiagnostics.timestamp).toLocaleString()} · Active agent workflows:{' '}
                    {workflows.length}
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    {latestDiagnostics.checks.map((chk) => (
                      <div
                        key={chk.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white">
                            {chk.component}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                              chk.status === 'healthy'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : chk.status === 'degraded'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {chk.status === 'healthy' ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <AlertTriangle className="w-3.5 h-3.5" />
                            )}
                            <span className="capitalize">{chk.status}</span>
                          </span>
                        </div>
                        <div className="text-xs text-slate-800 dark:text-slate-200">
                          {chk.summary}
                          {typeof chk.latencyMs === 'number' ? (
                            <span className="font-mono text-[11px] text-slate-500 ml-1.5 tabular-nums">
                              ({chk.latencyMs}ms)
                            </span>
                          ) : null}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {chk.detail}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
