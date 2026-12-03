import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  ExternalLink,
  FilePlus2,
  FolderOpen,
  History,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Shield,
  ShieldAlert,
  Square,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  getDeviceCapabilities,
  inspectApprovedDirectory,
  openAuthorizedUrl,
  pickLocalFilesWithPermission,
  requestNotificationAccess,
  shareContentViaDevice,
  triggerDeviceNotification,
} from '../services/deviceBridge';
import type {
  AgentPermissionPolicy,
  AgentStepStatus,
  AgentWorkflow,
  Attachment,
  DeviceActionLog,
} from '../types';
import { MarkdownRenderer } from './MarkdownRenderer';

interface AgentControlViewProps {
  workflows: AgentWorkflow[];
  permissions: AgentPermissionPolicy;
  deviceLogs: DeviceActionLog[];
  onCreateWorkflow: (objective: string, autoRun: boolean) => Promise<void>;
  onRunWorkflow: (workflowId: string) => Promise<void>;
  onPauseWorkflow: (workflowId: string) => Promise<void>;
  onCancelWorkflow: (workflowId: string) => Promise<void>;
  onResolveApproval: (workflowId: string, approved: boolean) => Promise<void>;
  onDeleteWorkflow: (workflowId: string) => Promise<void>;
  onUpdatePermissions: (next: AgentPermissionPolicy) => Promise<void>;
  onAppendDeviceLog: (entry: DeviceActionLog) => Promise<void>;
  onClearDeviceLogs: () => Promise<void>;
  onSaveReportAsDocument: (title: string, content: string) => void;
  onSendAttachmentsToChat: (attachments: Attachment[]) => void;
}

const QUICK_OBJECTIVES = [
  {
    label: 'Weekly project sprint plan',
    objective:
      'Break down a 1-week software sprint plan for launching a personal knowledge tool, create 3 prioritized tasks with due dates this week, and save the sprint brief as a document.',
  },
  {
    label: 'Schedule conflict & focus check',
    objective:
      'Check my local calendar availability for tomorrow afternoon, suggest an open 1-hour focus block, and propose scheduling a Deep Work session.',
  },
  {
    label: 'Analyze workspace & summarize',
    objective:
      'Search my saved documents and research reports for key themes, calculate total project hours at 6.5 hours/day * 5 days, and draft an executive summary.',
  },
];

function stepStatusLabel(status: AgentStepStatus): string {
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
      return 'Unsupported / Blocked';
    default:
      return 'Pending';
  }
}

export const AgentControlView: React.FC<AgentControlViewProps> = ({
  workflows,
  permissions,
  deviceLogs,
  onCreateWorkflow,
  onRunWorkflow,
  onPauseWorkflow,
  onCancelWorkflow,
  onResolveApproval,
  onDeleteWorkflow,
  onUpdatePermissions,
  onAppendDeviceLog,
  onClearDeviceLogs,
  onSaveReportAsDocument,
  onSendAttachmentsToChat,
}) => {
  const [objectiveInput, setObjectiveInput] = useState('');
  const [planningBusy, setPlanningBusy] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<'workflows' | 'device' | 'permissions' | 'history'>('workflows');

  // Device interaction sandbox state
  const [linkUrlInput, setLinkUrlInput] = useState('https://');
  const [deviceNotice, setDeviceNotice] = useState<string | null>(null);
  const [directorySummary, setDirectorySummary] = useState<{
    name: string;
    entries: Array<{ name: string; kind: 'file' | 'directory'; size?: number }>;
  } | null>(null);

  const capabilities = useMemo(() => getDeviceCapabilities(), [deviceNotice]);

  const activeWorkflows = useMemo(
    () =>
      workflows.filter((w) =>
        ['planning', 'ready', 'running', 'paused', 'waiting_approval'].includes(w.status)
      ),
    [workflows]
  );

  const historyWorkflows = useMemo(
    () => workflows.filter((w) => ['completed', 'cancelled', 'failed'].includes(w.status)),
    [workflows]
  );

  const pendingApprovals = useMemo(
    () => workflows.filter((w) => w.status === 'waiting_approval' && w.pendingApproval),
    [workflows]
  );

  const inspectedWorkflow = useMemo(() => {
    if (selectedWorkflowId) {
      const found = workflows.find((w) => w.id === selectedWorkflowId);
      if (found) return found;
    }
    return activeWorkflows[0] ?? historyWorkflows[0] ?? null;
  }, [selectedWorkflowId, workflows, activeWorkflows, historyWorkflows]);

  const handleLaunch = async (autoRun: boolean) => {
    const trimmed = objectiveInput.trim();
    if (!trimmed || planningBusy) return;
    setPlanningBusy(true);
    setPlanError(null);
    try {
      await onCreateWorkflow(trimmed, autoRun);
      setObjectiveInput('');
      setSubTab('workflows');
    } catch (err) {
      setPlanError(err instanceof Error ? err.message : 'Failed to initialize workflow.');
    } finally {
      setPlanningBusy(false);
    }
  };

  const handlePickLocalFiles = async () => {
    if (!permissions.allowLocalFiles) {
      setDeviceNotice('Local file access is disabled in Permission Policy.');
      return;
    }
    const res = await pickLocalFilesWithPermission();
    const now = Date.now();
    await onAppendDeviceLog({
      id: `dlog_${now}`,
      timestamp: now,
      action: 'pick_local_files',
      target: res.ok ? `${res.attachments.length} file(s)` : 'Cancelled',
      outcome: res.ok ? 'executed' : 'failed',
      detail: res.ok ? res.attachments.map((a) => a.name).join(', ') : res.error || 'Cancelled',
    });
    if (res.ok && res.attachments.length > 0) {
      onSendAttachmentsToChat(res.attachments);
    } else if (res.error) {
      setDeviceNotice(res.error);
    }
  };

  const handleInspectFolder = async () => {
    if (!permissions.allowLocalFiles) {
      setDeviceNotice('Local file access is disabled in Permission Policy.');
      return;
    }
    const res = await inspectApprovedDirectory();
    const now = Date.now();
    await onAppendDeviceLog({
      id: `dlog_${now}`,
      timestamp: now,
      action: 'inspect_directory',
      target: res.directoryName || 'Folder picker',
      outcome: res.ok ? 'executed' : 'failed',
      detail: res.ok
        ? `Listed ${res.entries?.length ?? 0} entries`
        : res.error || 'Unavailable',
    });
    if (res.ok && res.directoryName && res.entries) {
      setDirectorySummary({ name: res.directoryName, entries: res.entries });
      setDeviceNotice(`Approved read-only listing for folder "${res.directoryName}".`);
    } else if (res.error) {
      setDeviceNotice(res.error);
    }
  };

  const handleOpenExternalLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!permissions.allowExternalLinks) {
      setDeviceNotice('External link opening is disabled in Permission Policy.');
      return;
    }
    const res = openAuthorizedUrl(linkUrlInput);
    const now = Date.now();
    await onAppendDeviceLog({
      id: `dlog_${now}`,
      timestamp: now,
      action: 'open_external_link',
      target: linkUrlInput,
      outcome: res.ok ? 'executed' : 'failed',
      detail: res.ok ? 'Opened via user action' : res.error || 'Blocked',
    });
    setDeviceNotice(res.ok ? `Opened ${res.url}` : res.error || 'Invalid URL.');
  };

  return (
    <div className="flex-1 h-full overflow-y-auto bg-slate-50 dark:bg-[#090d14] p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-5 pb-14">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <Bot className="w-5 h-5 text-sky-500" />
              <span>Agent Control Centre</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1 tabular-nums">
              {activeWorkflows.length} active · {pendingApprovals.length} pending approvals ·{' '}
              {historyWorkflows.length} archived runs
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'workflows', label: 'Execution & Plans', icon: Play },
                { id: 'device', label: 'Device & Files', icon: FolderOpen },
                { id: 'permissions', label: 'Permissions', icon: Shield },
                { id: 'history', label: 'History', icon: History },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition min-h-[44px] ${
                  subTab === id
                    ? 'bg-sky-600 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Pending Approvals Queue Banner */}
        {pendingApprovals.length > 0 && (
          <div className="rounded-2xl border border-amber-400/70 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>Pending User Approvals ({pendingApprovals.length})</span>
            </div>
            {pendingApprovals.map((wf) => (
              <div
                key={wf.id}
                className="rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/60 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    {wf.title} · {wf.pendingApproval?.title}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    {wf.pendingApproval?.description}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 break-all">
                    {wf.pendingApproval?.payloadPreview}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void onResolveApproval(wf.id, false)}
                    className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium min-h-[44px]"
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    onClick={() => void onResolveApproval(wf.id, true)}
                    className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-500 min-h-[44px]"
                  >
                    Approve &amp; Continue
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Autonomous Goal Launcher */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 space-y-3">
          <div className="text-sm font-semibold text-slate-900 dark:text-white">
            Assign Autonomous Objective
          </div>
          <textarea
            value={objectiveInput}
            onChange={(e) => setObjectiveInput(e.target.value)}
            placeholder="Describe a multi-step goal in plain language (e.g., 'Research onboarding checklist best practices in my workspace, create 4 sprint tasks, and save a summary document')…"
            rows={2}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {QUICK_OBJECTIVES.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => setObjectiveInput(q.objective)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 hover:border-sky-500/60"
                >
                  {q.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                disabled={!objectiveInput.trim() || planningBusy}
                onClick={() => void handleLaunch(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 min-h-[44px]"
              >
                Plan Only
              </button>
              <button
                type="button"
                disabled={!objectiveInput.trim() || planningBusy}
                onClick={() => void handleLaunch(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-500 disabled:opacity-40 min-h-[44px]"
              >
                {planningBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
                <span>Plan &amp; Execute</span>
              </button>
            </div>
          </div>

          {planError && (
            <div className="text-xs text-rose-600 dark:text-rose-400">{planError}</div>
          )}
        </div>

        {/* SUBTAB 1: WORKFLOWS */}
        {subTab === 'workflows' && (
          <div className="grid lg:grid-cols-12 gap-4">
            {/* Workflow selector column */}
            <div className="lg:col-span-4 space-y-2">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">
                Workflows ({workflows.length})
              </div>
              {workflows.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 p-6 text-center text-xs text-slate-500">
                  No autonomous workflows yet. Enter an objective above to build an execution plan.
                </div>
              ) : (
                <div className="space-y-2">
                  {workflows.map((wf) => {
                    const done = wf.steps.filter((s) => s.status === 'completed').length;
                    const isSelected = inspectedWorkflow?.id === wf.id;
                    return (
                      <button
                        key={wf.id}
                        type="button"
                        onClick={() => setSelectedWorkflowId(wf.id)}
                        className={`w-full text-left rounded-2xl border p-3.5 transition ${
                          isSelected
                            ? 'border-sky-500 bg-sky-500/10'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {wf.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                          {wf.status.replace('_', ' ').toUpperCase()} · {done}/{wf.steps.length} steps
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Active workflow inspector */}
            <div className="lg:col-span-8">
              {!inspectedWorkflow ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-8 text-center text-xs text-slate-500">
                  Select a workflow to inspect its step-by-step plan, logs, and controls.
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        {inspectedWorkflow.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {inspectedWorkflow.objective}
                      </p>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        Status: <strong>{inspectedWorkflow.status.replace('_', ' ')}</strong> ·
                        Created {new Date(inspectedWorkflow.createdAt).toLocaleString()}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {(inspectedWorkflow.status === 'ready' ||
                        inspectedWorkflow.status === 'paused') && (
                        <button
                          type="button"
                          onClick={() => void onRunWorkflow(inspectedWorkflow.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-500 min-h-[40px]"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>{inspectedWorkflow.status === 'paused' ? 'Resume' : 'Start Run'}</span>
                        </button>
                      )}
                      {inspectedWorkflow.status === 'running' && (
                        <button
                          type="button"
                          onClick={() => void onPauseWorkflow(inspectedWorkflow.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-500 min-h-[40px]"
                        >
                          <Pause className="w-3.5 h-3.5" />
                          <span>Pause</span>
                        </button>
                      )}
                      {['ready', 'running', 'paused', 'waiting_approval'].includes(
                        inspectedWorkflow.status
                      ) && (
                        <button
                          type="button"
                          onClick={() => void onCancelWorkflow(inspectedWorkflow.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-medium min-h-[40px]"
                        >
                          <Square className="w-3.5 h-3.5" />
                          <span>Cancel</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void onDeleteWorkflow(inspectedWorkflow.id)}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-500 min-h-[40px] min-w-[40px] flex items-center justify-center"
                        aria-label="Delete workflow"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Feasibility & Required Capabilities */}
                  {(inspectedWorkflow.feasibilityNotes ||
                    inspectedWorkflow.requiredCapabilities.length > 0) && (
                    <div className="rounded-xl bg-slate-100/80 dark:bg-slate-800/50 p-3 text-xs space-y-1">
                      {inspectedWorkflow.requiredCapabilities.length > 0 && (
                        <div className="text-slate-700 dark:text-slate-200">
                          <strong>Required tools:</strong>{' '}
                          {inspectedWorkflow.requiredCapabilities.join(' · ')}
                        </div>
                      )}
                      {inspectedWorkflow.feasibilityNotes && (
                        <div className="text-slate-600 dark:text-slate-400">
                          {inspectedWorkflow.feasibilityNotes}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Step-by-Step Tracker */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Execution Steps
                    </div>
                    {inspectedWorkflow.steps.map((step, idx) => (
                      <div
                        key={step.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0">
                            <div className="mt-0.5 shrink-0">
                              {step.status === 'completed' ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                              ) : step.status === 'in_progress' ? (
                                <Loader2 className="w-4 h-4 text-sky-500 animate-spin" />
                              ) : step.status === 'failed' ? (
                                <XCircle className="w-4 h-4 text-rose-500" />
                              ) : step.status === 'unsupported' || step.status === 'waiting_approval' ? (
                                <AlertTriangle className="w-4 h-4 text-amber-500" />
                              ) : (
                                <Clock className="w-4 h-4 text-slate-400" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                                {idx + 1}. {step.title}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                Tool: <code>{step.toolName}</code> · {stepStatusLabel(step.status)}
                                {step.requiresPermission ? ' · Requires approval' : ''}
                              </div>
                            </div>
                          </div>
                        </div>

                        {step.rationale && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 pl-6">
                            {step.rationale}
                          </div>
                        )}
                        {step.result && (
                          <div className="ml-6 rounded-lg bg-slate-100 dark:bg-slate-800/70 p-2.5 text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap max-h-40 overflow-y-auto">
                            {step.result}
                          </div>
                        )}
                        {step.error && (
                          <div className="ml-6 rounded-lg bg-rose-50 dark:bg-rose-950/30 p-2 text-xs text-rose-700 dark:text-rose-300">
                            {step.error}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Execution Logs */}
                  {inspectedWorkflow.logs.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Execution Log
                      </div>
                      <div className="rounded-xl bg-slate-100 dark:bg-slate-950/60 p-3 text-[11px] font-mono space-y-1 max-h-36 overflow-y-auto">
                        {inspectedWorkflow.logs.map((l) => (
                          <div key={l.id} className="text-slate-600 dark:text-slate-300 tabular-nums">
                            [{new Date(l.timestamp).toLocaleTimeString()}] {l.message}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Final Completion Report */}
                  {inspectedWorkflow.summaryReport && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white">
                          Verified Final Report
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              onSaveReportAsDocument(
                                `${inspectedWorkflow.title} — Report`,
                                inspectedWorkflow.summaryReport || ''
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium hover:bg-slate-200 dark:hover:bg-slate-700"
                          >
                            <FilePlus2 className="w-3.5 h-3.5 text-sky-500" />
                            <span>Save to Docs</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await shareContentViaDevice(
                                inspectedWorkflow.title,
                                inspectedWorkflow.summaryReport || ''
                              );
                              setDeviceNotice(
                                res.ok
                                  ? res.method === 'web_share'
                                    ? 'Shared report via device share sheet.'
                                    : 'Copied report to clipboard.'
                                  : res.error || 'Share failed.'
                              );
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium hover:bg-slate-200 dark:hover:bg-slate-700"
                          >
                            <span>Share</span>
                          </button>
                        </div>
                      </div>
                      <MarkdownRenderer content={inspectedWorkflow.summaryReport} />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* SUBTAB 2: DEVICE & BROWSER INTERACTIONS */}
        {subTab === 'device' && (
          <div className="space-y-4">
            {deviceNotice && (
              <div className="rounded-xl border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/30 px-4 py-3 text-xs text-sky-800 dark:text-sky-200">
                {deviceNotice}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  Local File &amp; Folder Access
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Explicitly pick local files to inspect in Chat, or request read-only folder listing via File System Access API.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handlePickLocalFiles()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-500 min-h-[44px]"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Pick Files &amp; Open in Chat</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleInspectFolder()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium min-h-[44px]"
                  >
                    <FolderOpen className="w-4 h-4" />
                    <span>Inspect Folder</span>
                  </button>
                </div>
                {directorySummary && (
                  <div className="rounded-xl bg-slate-100 dark:bg-slate-800/60 p-3 text-xs space-y-1 max-h-40 overflow-y-auto">
                    <div className="font-semibold">
                      Folder: {directorySummary.name} ({directorySummary.entries.length} entries)
                    </div>
                    {directorySummary.entries.map((entry) => (
                      <div key={entry.name} className="text-slate-600 dark:text-slate-300 truncate">
                        {entry.kind === 'directory' ? '[DIR] ' : '[FILE] '}
                        {entry.name}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  Authorized Link Launcher &amp; Alerts
                </div>
                <form onSubmit={handleOpenExternalLink} className="flex gap-2">
                  <input
                    type="url"
                    value={linkUrlInput}
                    onChange={(e) => setLinkUrlInput(e.target.value)}
                    placeholder="https://example.com"
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs min-h-[44px]"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold min-h-[44px] shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open</span>
                  </button>
                </form>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await requestNotificationAccess();
                      if (res.granted) {
                        triggerDeviceNotification(
                          'JARVIS ZERO',
                          'Desktop & mobile notifications are active.'
                        );
                        setDeviceNotice('Browser notifications enabled and tested.');
                      } else {
                        setDeviceNotice(`Notification status: ${res.permission}`);
                      }
                    }}
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium min-h-[40px]"
                  >
                    Test Notification ({capabilities.notificationPermission})
                  </button>
                </div>
              </div>
            </div>

            {/* Sandbox Boundaries */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-2">
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Transparent Web &amp; Android PWA Boundaries
              </div>
              <ul className="list-disc pl-5 text-xs text-slate-600 dark:text-slate-400 space-y-1">
                {capabilities.sandboxRestrictions.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>

            {/* Device Audit Log */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Permission &amp; Device Action Log ({deviceLogs.length})
                </div>
                {deviceLogs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void onClearDeviceLogs()}
                    className="text-xs text-slate-500 hover:text-rose-500"
                  >
                    Clear Log
                  </button>
                )}
              </div>
              {deviceLogs.length === 0 ? (
                <div className="text-xs text-slate-500 py-2">No device actions recorded yet.</div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs max-h-60 overflow-y-auto">
                  {deviceLogs.map((entry) => (
                    <div key={entry.id} className="py-2 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {entry.action}
                        </span>{' '}
                        · <span className="text-slate-600 dark:text-slate-400">{entry.target}</span>
                        <div className="text-[11px] text-slate-500 truncate">{entry.detail}</div>
                      </div>
                      <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                        {entry.outcome} · {new Date(entry.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* SUBTAB 3: PERMISSION POLICY */}
        {subTab === 'permissions' && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Agent Execution &amp; Permission Policy
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Control what tools JARVIS ZERO may access and whether consequential actions require explicit step-by-step confirmation.
            </p>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {(
                [
                  {
                    key: 'requireConfirmExternal',
                    label: 'Require explicit approval before consequential actions',
                    desc: 'Pause for confirmation before fetching URLs, opening links, scheduling events, or saving documents.',
                  },
                  {
                    key: 'backgroundExecutionEnabled',
                    label: 'Continue active workflows while navigating views',
                    desc: 'Allow workflows to continue running during your active browser session when you switch to Chat or Planner.',
                  },
                  {
                    key: 'allowProductivityWrites',
                    label: 'Allow creating tasks, events, and reminders',
                    desc: 'Permit autonomous steps to add entries to your local Personal Productivity Centre.',
                  },
                  {
                    key: 'allowDocumentWrites',
                    label: 'Allow saving deliverables to Saved Documents',
                    desc: 'Permit workflows to generate and save Markdown reports locally.',
                  },
                  {
                    key: 'allowExternalLinks',
                    label: 'Allow external webpage fetches & link opening',
                    desc: 'Permit fetching public HTTPS URLs or launching external browser tabs (still approval-gated).',
                  },
                  {
                    key: 'allowLocalFiles',
                    label: 'Allow user-initiated local file & folder access',
                    desc: 'Permit browser File System Access API pickers when triggered by you.',
                  },
                  {
                    key: 'allowNotifications',
                    label: 'Allow workflow & deadline notifications',
                    desc: 'Trigger browser notifications when workflows complete or request approval.',
                  },
                ] as const
              ).map((item) => (
                <div key={item.key} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.desc}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void onUpdatePermissions({
                        ...permissions,
                        [item.key]: !permissions[item.key],
                      })
                    }
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold min-h-[40px] shrink-0 transition ${
                      permissions[item.key]
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {permissions[item.key] ? 'Allowed' : 'Blocked'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SUBTAB 4: TASK HISTORY */}
        {subTab === 'history' && (
          <div className="space-y-3">
            {historyWorkflows.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 p-8 text-center text-xs text-slate-500">
                Completed, cancelled, and failed workflows will appear here with full execution reports.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70">
                {historyWorkflows.map((wf) => {
                  const done = wf.steps.filter((s) => s.status === 'completed').length;
                  return (
                    <div
                      key={wf.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {wf.title}
                        </div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          {wf.status.toUpperCase()} · {done}/{wf.steps.length} steps completed ·{' '}
                          {new Date(wf.updatedAt).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedWorkflowId(wf.id);
                            setSubTab('workflows');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium min-h-[40px]"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Inspect Report</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteWorkflow(wf.id)}
                          className="p-2 text-slate-400 hover:text-rose-500 min-h-[40px] min-w-[40px] flex items-center justify-center"
                          aria-label={`Delete ${wf.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
