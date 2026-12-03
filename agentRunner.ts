import {
  evaluateMathViaServer,
  executeAgentAiStep,
  fetchUrlViaServer,
  planAgentWorkflow,
  replanAgentWorkflow,
} from './aiClient';
import {
  findCalendarConflicts,
  openAuthorizedUrl,
  suggestFreeSlotsForDate,
  triggerDeviceNotification,
} from './deviceBridge';
import type {
  AgentLogEntry,
  AgentPermissionPolicy,
  AgentStep,
  AgentStepToolName,
  AgentWorkflow,
  CalendarEvent,
  Conversation,
  DeviceActionLog,
  MemoryItem,
  ProductivityTask,
  ReminderItem,
  ResearchReport,
  SavedDocument,
  UsageLog,
} from '../types';

export interface AgentRuntimeContext {
  getWorkflow: (id: string) => AgentWorkflow | undefined;
  saveWorkflow: (wf: AgentWorkflow) => Promise<void>;
  getPermissions: () => AgentPermissionPolicy;
  getMemories: () => MemoryItem[];
  getDocuments: () => SavedDocument[];
  getResearchReports: () => ResearchReport[];
  getConversations: () => Conversation[];
  getTasks: () => ProductivityTask[];
  getEvents: () => CalendarEvent[];
  createTask: (task: ProductivityTask) => Promise<void>;
  createEvent: (ev: CalendarEvent) => Promise<void>;
  createReminder: (rem: ReminderItem) => Promise<void>;
  saveDocument: (doc: SavedDocument) => Promise<void>;
  appendDeviceLog: (entry: DeviceActionLog) => Promise<void>;
  recordUsage: (log: UsageLog) => void;
  notifyUser: (title: string, body: string) => void;
}

const VALID_TOOLS: Set<AgentStepToolName> = new Set([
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

function makeLog(level: AgentLogEntry['level'], message: string): AgentLogEntry {
  return {
    id: `alog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: Date.now(),
    level,
    message,
  };
}

function formatApprovalPreview(toolName: AgentStepToolName, args: Record<string, unknown>): string {
  switch (toolName) {
    case 'fetch_url':
      return `GET ${String(args.url ?? '')}`;
    case 'open_link':
      return `Open link: ${String(args.url ?? '')}${args.reason ? ` (${String(args.reason)})` : ''}`;
    case 'schedule_event':
      return `Event "${String(args.title ?? 'Untitled')}" from ${String(args.startAtIso ?? '')} to ${String(args.endAtIso ?? '')}`;
    case 'save_document':
      return `Save document "${String(args.title ?? 'Untitled Document')}"`;
    case 'create_task':
      return `Create task "${String(args.title ?? 'Untitled Task')}" (${String(args.priority ?? 'medium')})`;
    case 'create_reminder':
      return `Create reminder "${String(args.title ?? 'Untitled Reminder')}" at ${String(args.triggerAtIso ?? '')}`;
    default:
      return JSON.stringify(args);
  }
}

export function buildWorkflowCompletionReport(wf: AgentWorkflow): string {
  const completed = wf.steps.filter((s) => s.status === 'completed');
  const failed = wf.steps.filter((s) => s.status === 'failed');
  const unsupported = wf.steps.filter((s) => s.status === 'unsupported');
  const skipped = wf.steps.filter((s) => s.status === 'skipped' || s.status === 'pending');

  const lines: string[] = [
    `## Execution Report: ${wf.title}`,
    `**Status:** ${wf.status.toUpperCase()} · **Completed:** ${completed.length}/${wf.steps.length} step(s)`,
    '',
    `### Objective`,
    wf.objective,
    '',
  ];

  if (completed.length > 0) {
    lines.push('### Completed Steps');
    completed.forEach((s, i) => {
      lines.push(`${i + 1}. **${s.title}** (\`${s.toolName}\`)`);
      if (s.result) {
        lines.push(`   - Outcome: ${s.result.slice(0, 600)}${s.result.length > 600 ? '…' : ''}`);
      }
    });
    lines.push('');
  }

  if (unsupported.length > 0) {
    lines.push('### Unsupported / Restricted Steps');
    unsupported.forEach((s) => {
      lines.push(`- **${s.title}**: ${s.error || 'Blocked by browser/PWA sandbox or disabled external integration.'}`);
    });
    lines.push('');
  }

  if (failed.length > 0) {
    lines.push('### Failed Steps');
    failed.forEach((s) => {
      lines.push(`- **${s.title}**: ${s.error || 'Execution error'}`);
    });
    lines.push('');
  }

  if (skipped.length > 0) {
    lines.push('### Pending / Unexecuted Steps');
    skipped.forEach((s) => {
      lines.push(`- **${s.title}** (${s.status})`);
    });
    lines.push('');
  }

  return lines.join('\n').trim();
}

/**
 * Lightweight background yield using a Blob Worker when available so active-session
 * background execution isn't aggressively throttled in inactive tabs.
 */
function backgroundYield(ms = 120): Promise<void> {
  if (typeof Worker !== 'undefined' && typeof Blob !== 'undefined') {
    try {
      const code = `setTimeout(() => postMessage('tick'), ${ms});`;
      const blob = new Blob([code], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      const worker = new Worker(url);
      return new Promise((resolve) => {
        const cleanup = () => {
          worker.terminate();
          URL.revokeObjectURL(url);
          resolve();
        };
        worker.onmessage = cleanup;
        worker.onerror = cleanup;
      });
    } catch {
      return new Promise((resolve) => setTimeout(resolve, ms));
    }
  }
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function createWorkflowFromObjective(
  objective: string,
  ctx: AgentRuntimeContext
): Promise<{ ok: boolean; workflow?: AgentWorkflow; error?: string }> {
  const memories = ctx.getMemories().filter((m) => m.enabled);
  const planRes = await planAgentWorkflow({
    objective,
    contextSnapshot: {
      tasksCount: ctx.getTasks().filter((t) => t.status !== 'completed').length,
      upcomingEventsCount: ctx.getEvents().filter((e) => e.endAt >= Date.now()).length,
      documentsCount: ctx.getDocuments().length,
    },
    memories: memories.slice(0, 10).map((m) => ({ category: m.category, content: m.content })),
  });

  if (!planRes.ok || !planRes.steps) {
    return { ok: false, error: planRes.error || 'Failed to create execution plan.' };
  }

  if (planRes.usage) {
    ctx.recordUsage({
      id: `use_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      model: 'gemini-4-hydrogen',
      promptTokens: planRes.usage.promptTokens,
      outputTokens: planRes.usage.outputTokens,
      totalTokens: planRes.usage.totalTokens,
      conversationId: 'agent_planner',
    });
  }

  const now = Date.now();
  const steps: AgentStep[] = planRes.steps.map((s) => {
    const toolName: AgentStepToolName = VALID_TOOLS.has(s.toolName as AgentStepToolName)
      ? (s.toolName as AgentStepToolName)
      : 'analyze_with_ai';
    return {
      id: s.id,
      title: s.title,
      toolName,
      args: s.args ?? {},
      requiresPermission: s.requiresPermission,
      permissionReason: s.permissionReason,
      rationale: s.rationale,
      status: 'pending',
      attempts: 0,
    };
  });

  const wf: AgentWorkflow = {
    id: `wf_${now}_${Math.random().toString(36).slice(2, 7)}`,
    title: planRes.title || objective.slice(0, 64),
    objective,
    status: 'ready',
    requiredCapabilities: planRes.requiredCapabilities ?? [],
    feasibilityNotes: planRes.feasibilityNotes ?? '',
    steps,
    currentStepIndex: 0,
    pendingApproval: null,
    logs: [makeLog('info', `Generated ${steps.length}-step execution plan.`)],
    replanCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  await ctx.saveWorkflow(wf);
  return { ok: true, workflow: wf };
}

class AgentRunnerRegistry {
  private activeControllers = new Map<string, AbortController>();
  private runningIds = new Set<string>();

  isRunning(workflowId: string): boolean {
    return this.runningIds.has(workflowId);
  }

  pauseWorkflowSignal(workflowId: string): void {
    const ctrl = this.activeControllers.get(workflowId);
    if (ctrl) ctrl.abort();
  }

  private stepRequiresPermission(step: AgentStep, policy: AgentPermissionPolicy): {
    allowed: boolean;
    needsApproval: boolean;
    blockedReason?: string;
  } {
    if (step.toolName === 'open_link' || step.toolName === 'fetch_url') {
      if (!policy.allowExternalLinks) {
        return {
          allowed: false,
          needsApproval: false,
          blockedReason: 'External link/network access is disabled in Agent Permission Policy.',
        };
      }
      return { allowed: true, needsApproval: policy.requireConfirmExternal || step.requiresPermission };
    }
    if (step.toolName === 'save_document') {
      if (!policy.allowDocumentWrites) {
        return {
          allowed: false,
          needsApproval: false,
          blockedReason: 'Document creation is disabled in Agent Permission Policy.',
        };
      }
      return { allowed: true, needsApproval: policy.requireConfirmExternal || step.requiresPermission };
    }
    if (
      step.toolName === 'create_task' ||
      step.toolName === 'schedule_event' ||
      step.toolName === 'create_reminder'
    ) {
      if (!policy.allowProductivityWrites) {
        return {
          allowed: false,
          needsApproval: false,
          blockedReason: 'Productivity writes are disabled in Agent Permission Policy.',
        };
      }
      if (step.toolName === 'schedule_event') {
        return { allowed: true, needsApproval: policy.requireConfirmExternal || step.requiresPermission };
      }
      return { allowed: true, needsApproval: step.requiresPermission };
    }
    return { allowed: true, needsApproval: step.requiresPermission };
  }

  private async executeSingleStep(
    wf: AgentWorkflow,
    step: AgentStep,
    ctx: AgentRuntimeContext,
    signal: AbortSignal
  ): Promise<{ ok: boolean; output?: string; error?: string; unsupported?: boolean }> {
    const args = step.args ?? {};

    if (step.toolName === 'unsupported_action') {
      const reason = String(args.reason ?? 'Action is unavailable in browser/PWA sandbox.');
      const alt = args.alternative ? ` Suggested alternative: ${String(args.alternative)}` : '';
      return {
        ok: false,
        unsupported: true,
        error: `${reason}${alt}`,
      };
    }

    if (step.toolName === 'analyze_with_ai') {
      const priorOutputs = wf.steps
        .filter((s) => s.status === 'completed' && s.result)
        .map((s) => ({ stepTitle: s.title, output: s.result || '' }));
      const mems = ctx
        .getMemories()
        .filter((m) => m.enabled)
        .slice(0, 8)
        .map((m) => ({ category: m.category, content: m.content }));

      const res = await executeAgentAiStep(
        {
          objective: wf.objective,
          stepTitle: step.title,
          prompt: String(args.prompt ?? step.rationale ?? step.title),
          priorOutputs,
          memories: mems,
        },
        signal
      );
      if (!res.ok) return { ok: false, error: res.error || 'AI step failed.' };
      if (res.usage) {
        ctx.recordUsage({
          id: `use_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          timestamp: Date.now(),
          model: 'gemini-4-hydrogen',
          promptTokens: res.usage.promptTokens,
          outputTokens: res.usage.outputTokens,
          totalTokens: res.usage.totalTokens,
          conversationId: wf.id,
        });
      }
      return { ok: true, output: res.output || 'Analysis complete.' };
    }

    if (step.toolName === 'calculate_math') {
      const expr = String(args.expression ?? '');
      const res = await evaluateMathViaServer(expr);
      if (!res.ok) return { ok: false, error: res.error || 'Math evaluation failed.' };
      return { ok: true, output: `${expr} = ${res.result}` };
    }

    if (step.toolName === 'search_workspace') {
      const q = String(args.query ?? '').toLowerCase();
      const docs = ctx
        .getDocuments()
        .filter((d) => d.title.toLowerCase().includes(q) || d.content.toLowerCase().includes(q));
      const reports = ctx
        .getResearchReports()
        .filter((r) => r.topic.toLowerCase().includes(q) || r.reportMarkdown.toLowerCase().includes(q));
      const tasks = ctx
        .getTasks()
        .filter((t) => t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q));
      const convs = ctx
        .getConversations()
        .filter((c) => c.title.toLowerCase().includes(q));

      const summary = [
        `Found ${docs.length} document(s), ${reports.length} research report(s), ${tasks.length} task(s), and ${convs.length} chat(s) matching "${q}".`,
        ...docs.slice(0, 3).map((d) => `- Document: ${d.title}`),
        ...tasks.slice(0, 3).map((t) => `- Task [${t.status}]: ${t.title}`),
        ...reports.slice(0, 2).map((r) => `- Research: ${r.topic}`),
      ].join('\n');
      return { ok: true, output: summary };
    }

    if (step.toolName === 'create_task') {
      const now = Date.now();
      const dueRaw = args.dueAtIso ? Date.parse(String(args.dueAtIso)) : NaN;
      const priorityRaw = String(args.priority ?? 'medium');
      const priority =
        priorityRaw === 'low' || priorityRaw === 'high' || priorityRaw === 'urgent'
          ? priorityRaw
          : 'medium';
      const task: ProductivityTask = {
        id: `task_${now}_${Math.random().toString(36).slice(2, 6)}`,
        title: String(args.title ?? step.title),
        description: String(args.description ?? ''),
        priority,
        status: 'todo',
        project: String(args.project ?? 'Agent Tasks'),
        category: String(args.category ?? 'General'),
        dueAt: Number.isFinite(dueRaw) ? dueRaw : null,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      await ctx.createTask(task);
      await ctx.appendDeviceLog({
        id: `dlog_${now}_${Math.random().toString(36).slice(2, 5)}`,
        timestamp: now,
        action: 'create_task',
        target: task.title,
        outcome: 'executed',
        detail: `Priority ${task.priority} · Project ${task.project}`,
      });
      return {
        ok: true,
        output: `Created task "${task.title}" (Priority: ${task.priority}, Project: ${task.project}).`,
      };
    }

    if (step.toolName === 'check_schedule') {
      const startMs = args.startAtIso ? Date.parse(String(args.startAtIso)) : Date.now();
      const validStart = Number.isFinite(startMs) ? startMs : Date.now();
      const endMs = args.endAtIso ? Date.parse(String(args.endAtIso)) : validStart + 3600000;
      const validEnd = Number.isFinite(endMs) ? endMs : validStart + 3600000;
      const events = ctx.getEvents();
      const conflicts = findCalendarConflicts(events, validStart, validEnd);
      const slots = suggestFreeSlotsForDate(events, validStart, 60);
      if (conflicts.length > 0) {
        return {
          ok: true,
          output: `Found ${conflicts.length} conflict(s): ${conflicts.map((c) => c.title).join(', ')}. Suggested free slots: ${slots.map((s) => s.label).join(', ') || 'None between 08:00-20:00'}.`,
        };
      }
      return {
        ok: true,
        output: `Window is free (0 conflicts). Available slots that day: ${slots.map((s) => s.label).join(', ') || 'Open schedule'}.`,
      };
    }

    if (step.toolName === 'schedule_event') {
      const startMs = Date.parse(String(args.startAtIso ?? ''));
      const endMs = Date.parse(String(args.endAtIso ?? ''));
      const now = Date.now();
      const startAt = Number.isFinite(startMs) ? startMs : now + 3600000;
      const endAt = Number.isFinite(endMs) && endMs > startAt ? endMs : startAt + 3600000;
      const conflicts = findCalendarConflicts(ctx.getEvents(), startAt, endAt);
      const ev: CalendarEvent = {
        id: `evt_${now}_${Math.random().toString(36).slice(2, 6)}`,
        title: String(args.title ?? step.title),
        description: String(args.description ?? ''),
        location: String(args.location ?? ''),
        startAt,
        endAt,
        allDay: false,
        category: String(args.category ?? 'Agent Scheduled'),
        createdAt: now,
        updatedAt: now,
      };
      await ctx.createEvent(ev);
      await ctx.appendDeviceLog({
        id: `dlog_${now}_${Math.random().toString(36).slice(2, 5)}`,
        timestamp: now,
        action: 'schedule_event',
        target: ev.title,
        outcome: 'executed',
        detail: `${new Date(startAt).toLocaleString()} (${conflicts.length} conflict warning(s))`,
      });
      return {
        ok: true,
        output: `Scheduled event "${ev.title}" on ${new Date(startAt).toLocaleString()}.${conflicts.length > 0 ? ` Note: overlaps with ${conflicts.map((c) => c.title).join(', ')}.` : ''}`,
      };
    }

    if (step.toolName === 'create_reminder') {
      const now = Date.now();
      const trigMs = Date.parse(String(args.triggerAtIso ?? ''));
      const triggerAt = Number.isFinite(trigMs) ? trigMs : now + 3600000;
      const recRaw = String(args.recurrence ?? 'none');
      const recurrence =
        recRaw === 'daily' || recRaw === 'weekly' || recRaw === 'monthly' ? recRaw : 'none';
      const rem: ReminderItem = {
        id: `rem_${now}_${Math.random().toString(36).slice(2, 6)}`,
        title: String(args.title ?? step.title),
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
        output: `Created ${recurrence === 'none' ? 'one-time' : recurrence} reminder "${rem.title}" for ${new Date(triggerAt).toLocaleString()}.`,
      };
    }

    if (step.toolName === 'save_document') {
      const now = Date.now();
      const usePrev = Boolean(args.usePreviousOutputs);
      let content = String(args.content ?? '');
      if (usePrev || !content.trim()) {
        const compiled = wf.steps
          .filter((s) => s.status === 'completed' && s.result)
          .map((s) => `## ${s.title}\n\n${s.result}`)
          .join('\n\n---\n\n');
        content = content.trim() ? `${content}\n\n${compiled}` : compiled || wf.objective;
      }
      const doc: SavedDocument = {
        id: `doc_${now}_${Math.random().toString(36).slice(2, 6)}`,
        title: String(args.title ?? `${wf.title} — Deliverable`),
        content,
        format: args.format === 'text' ? 'text' : 'markdown',
        folderId: null,
        tags: ['agent-output'],
        createdAt: now,
        updatedAt: now,
      };
      await ctx.saveDocument(doc);
      await ctx.appendDeviceLog({
        id: `dlog_${now}_${Math.random().toString(36).slice(2, 5)}`,
        timestamp: now,
        action: 'save_document',
        target: doc.title,
        outcome: 'executed',
        detail: `${doc.content.length} chars saved to Saved Documents`,
      });
      return { ok: true, output: `Saved document "${doc.title}" (${doc.content.length} characters).` };
    }

    if (step.toolName === 'fetch_url') {
      const url = String(args.url ?? '');
      const fetched = await fetchUrlViaServer(url);
      await ctx.appendDeviceLog({
        id: `dlog_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        timestamp: Date.now(),
        action: 'fetch_url',
        target: url,
        outcome: fetched.ok ? 'executed' : 'failed',
        detail: fetched.ok ? `Fetched ${fetched.data?.excerpt.length ?? 0} chars` : fetched.error || 'Failed',
      });
      if (!fetched.ok || !fetched.data) {
        return { ok: false, error: fetched.error || 'Failed to fetch URL.' };
      }
      return { ok: true, output: fetched.data.excerpt.slice(0, 4000) };
    }

    if (step.toolName === 'open_link') {
      const url = String(args.url ?? '');
      const opened = openAuthorizedUrl(url);
      await ctx.appendDeviceLog({
        id: `dlog_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        timestamp: Date.now(),
        action: 'open_link',
        target: url,
        outcome: opened.ok ? 'executed' : 'failed',
        detail: opened.ok ? 'Opened in browser tab' : opened.error || 'Blocked',
      });
      if (!opened.ok) {
        return { ok: false, error: opened.error || 'Could not open URL.' };
      }
      return { ok: true, output: `Opened authorized link: ${opened.url}` };
    }

    return { ok: false, error: `Unknown tool: ${step.toolName}` };
  }

  async runWorkflow(
    workflowId: string,
    ctx: AgentRuntimeContext,
    approvedStepId?: string
  ): Promise<void> {
    if (this.runningIds.has(workflowId)) return;
    let wf = ctx.getWorkflow(workflowId);
    if (!wf) return;

    this.runningIds.add(workflowId);
    const controller = new AbortController();
    this.activeControllers.set(workflowId, controller);

    try {
      wf = {
        ...wf,
        status: 'running',
        pendingApproval: null,
        updatedAt: Date.now(),
        logs: [...wf.logs, makeLog('info', 'Execution started.')],
      };
      await ctx.saveWorkflow(wf);

      while (wf.currentStepIndex < wf.steps.length) {
        const latest = ctx.getWorkflow(workflowId);
        if (!latest || latest.status === 'paused' || latest.status === 'cancelled') {
          break;
        }
        wf = latest;

        const idx = wf.currentStepIndex;
        const step = wf.steps[idx];
        if (!step || step.status === 'completed' || step.status === 'skipped' || step.status === 'unsupported') {
          wf = { ...wf, currentStepIndex: idx + 1, updatedAt: Date.now() };
          await ctx.saveWorkflow(wf);
          continue;
        }

        const policy = ctx.getPermissions();
        const permCheck = this.stepRequiresPermission(step, policy);

        if (!permCheck.allowed) {
          const updatedSteps = wf.steps.map((s, i) =>
            i === idx ? { ...s, status: 'unsupported' as const, error: permCheck.blockedReason } : s
          );
          wf = {
            ...wf,
            steps: updatedSteps,
            currentStepIndex: idx + 1,
            updatedAt: Date.now(),
            logs: [...wf.logs, makeLog('warning', `Step "${step.title}" blocked by permission policy.`)],
          };
          await ctx.saveWorkflow(wf);
          continue;
        }

        if (permCheck.needsApproval && approvedStepId !== step.id) {
          const approvalSteps = wf.steps.map((s, i) =>
            i === idx ? { ...s, status: 'waiting_approval' as const } : s
          );
          const payloadPreview = formatApprovalPreview(step.toolName, step.args);
          wf = {
            ...wf,
            status: 'waiting_approval',
            steps: approvalSteps,
            pendingApproval: {
              stepId: step.id,
              toolName: step.toolName,
              title: step.title,
              description:
                step.permissionReason ||
                `Approve ${step.toolName} execution before JARVIS ZERO proceeds.`,
              payloadPreview,
              requestedAt: Date.now(),
            },
            updatedAt: Date.now(),
            logs: [...wf.logs, makeLog('warning', `Waiting for approval: "${step.title}".`)],
          };
          await ctx.saveWorkflow(wf);
          if (policy.allowNotifications) {
            triggerDeviceNotification('JARVIS ZERO — Approval Needed', step.title);
          }
          ctx.notifyUser('Approval needed', `Workflow "${wf.title}" is waiting to run "${step.title}".`);
          return;
        }

        // Mark step in_progress
        const startSteps = wf.steps.map((s, i) =>
          i === idx
            ? {
                ...s,
                status: 'in_progress' as const,
                attempts: s.attempts + 1,
                startedAt: Date.now(),
              }
            : s
        );
        wf = {
          ...wf,
          steps: startSteps,
          updatedAt: Date.now(),
          logs: [...wf.logs, makeLog('info', `Running step ${idx + 1}/${wf.steps.length}: ${step.title}`)],
        };
        await ctx.saveWorkflow(wf);

        const outcome = await this.executeSingleStep(wf, step, ctx, controller.signal);

        if (controller.signal.aborted) {
          const pausedSteps = wf.steps.map((s, i) =>
            i === idx && s.status === 'in_progress' ? { ...s, status: 'pending' as const } : s
          );
          const refreshed = ctx.getWorkflow(workflowId);
          const targetStatus = refreshed?.status === 'cancelled' ? 'cancelled' : 'paused';
          wf = {
            ...wf,
            status: targetStatus,
            steps: pausedSteps,
            updatedAt: Date.now(),
            logs: [...wf.logs, makeLog('warning', `Execution ${targetStatus}.`)],
          };
          if (targetStatus === 'cancelled') {
            wf.summaryReport = buildWorkflowCompletionReport(wf);
          }
          await ctx.saveWorkflow(wf);
          return;
        }

        if (outcome.ok) {
          const doneSteps = wf.steps.map((s, i) =>
            i === idx
              ? {
                  ...s,
                  status: 'completed' as const,
                  result: outcome.output,
                  completedAt: Date.now(),
                }
              : s
          );
          wf = {
            ...wf,
            steps: doneSteps,
            currentStepIndex: idx + 1,
            updatedAt: Date.now(),
            logs: [...wf.logs, makeLog('success', `Completed: ${step.title}`)],
          };
          await ctx.saveWorkflow(wf);
        } else if (outcome.unsupported) {
          const unsupSteps = wf.steps.map((s, i) =>
            i === idx
              ? {
                  ...s,
                  status: 'unsupported' as const,
                  error: outcome.error,
                  completedAt: Date.now(),
                }
              : s
          );
          wf = {
            ...wf,
            steps: unsupSteps,
            currentStepIndex: idx + 1,
            updatedAt: Date.now(),
            logs: [...wf.logs, makeLog('warning', `Unsupported step: ${step.title} — ${outcome.error}`)],
          };
          await ctx.saveWorkflow(wf);
        } else {
          // Step failed: try adaptive replan once if remaining steps exist or replanCount < 1
          const errMsg = outcome.error || 'Step failed.';
          const failSteps = wf.steps.map((s, i) =>
            i === idx ? { ...s, status: 'failed' as const, error: errMsg, completedAt: Date.now() } : s
          );
          wf = {
            ...wf,
            steps: failSteps,
            updatedAt: Date.now(),
            logs: [...wf.logs, makeLog('error', `Step failed: ${step.title} — ${errMsg}`)],
          };
          await ctx.saveWorkflow(wf);

          if (wf.replanCount < 1) {
            const completedSummary = wf.steps
              .filter((s) => s.status === 'completed')
              .map((s) => `- ${s.title}: ${(s.result || '').slice(0, 200)}`)
              .join('\n');

            const replan = await replanAgentWorkflow({
              objective: wf.objective,
              failedStepTitle: step.title,
              errorMessage: errMsg,
              completedSummary,
            });

            if (replan.ok && replan.steps && replan.steps.length > 0) {
              const keptPrefix = wf.steps.slice(0, idx + 1);
              const adaptedTail: AgentStep[] = replan.steps.map((s) => ({
                id: s.id,
                title: s.title,
                toolName: VALID_TOOLS.has(s.toolName as AgentStepToolName)
                  ? (s.toolName as AgentStepToolName)
                  : 'analyze_with_ai',
                args: s.args ?? {},
                requiresPermission: s.requiresPermission,
                permissionReason: s.permissionReason,
                rationale: s.rationale,
                status: 'pending',
                attempts: 0,
              }));
              wf = {
                ...wf,
                steps: [...keptPrefix, ...adaptedTail],
                currentStepIndex: idx + 1,
                replanCount: wf.replanCount + 1,
                updatedAt: Date.now(),
                logs: [
                  ...wf.logs,
                  makeLog(
                    'info',
                    `Adapted plan (${adaptedTail.length} new step(s)): ${replan.adjustmentNote || ''}`
                  ),
                ],
              };
              await ctx.saveWorkflow(wf);
              await backgroundYield(100);
              continue;
            }
          }

          wf = {
            ...wf,
            currentStepIndex: idx + 1,
            updatedAt: Date.now(),
          };
          await ctx.saveWorkflow(wf);
        }

        // Clear approvedStepId after consuming it
        approvedStepId = undefined;
        await backgroundYield(100);
      }

      // Finalize workflow report
      const finalRefreshed = ctx.getWorkflow(workflowId) ?? wf;
      if (finalRefreshed.status !== 'paused' && finalRefreshed.status !== 'cancelled') {
        const hasFailures = finalRefreshed.steps.some((s) => s.status === 'failed');
        const hasAnySuccess = finalRefreshed.steps.some((s) => s.status === 'completed');
        const finalStatus = hasFailures && !hasAnySuccess ? 'failed' : 'completed';
        const finalized: AgentWorkflow = {
          ...finalRefreshed,
          status: finalStatus,
          pendingApproval: null,
          completedAt: Date.now(),
          updatedAt: Date.now(),
          logs: [
            ...finalRefreshed.logs,
            makeLog(
              finalStatus === 'completed' ? 'success' : 'error',
              `Workflow finished (${finalStatus}).`
            ),
          ],
        };
        finalized.summaryReport = buildWorkflowCompletionReport(finalized);
        await ctx.saveWorkflow(finalized);
        if (ctx.getPermissions().allowNotifications) {
          triggerDeviceNotification('JARVIS ZERO — Workflow Complete', finalized.title);
        }
        ctx.notifyUser('Workflow complete', `"${finalized.title}" finished.`);
      }
    } finally {
      this.activeControllers.delete(workflowId);
      this.runningIds.delete(workflowId);
    }
  }

  async resolvePendingApproval(
    workflowId: string,
    approved: boolean,
    ctx: AgentRuntimeContext
  ): Promise<void> {
    const wf = ctx.getWorkflow(workflowId);
    if (!wf || !wf.pendingApproval) return;

    const targetStepId = wf.pendingApproval.stepId;
    if (approved) {
      await ctx.saveWorkflow({
        ...wf,
        pendingApproval: null,
        updatedAt: Date.now(),
        logs: [...wf.logs, makeLog('info', `Approved step: ${wf.pendingApproval.title}`)],
      });
      await this.runWorkflow(workflowId, ctx, targetStepId);
      return;
    }

    // User declined: mark step skipped & log honestly
    const idx = wf.steps.findIndex((s) => s.id === targetStepId);
    const updatedSteps = wf.steps.map((s) =>
      s.id === targetStepId
        ? { ...s, status: 'skipped' as const, error: 'Declined by user.' }
        : s
    );
    await ctx.appendDeviceLog({
      id: `dlog_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      timestamp: Date.now(),
      action: wf.pendingApproval.toolName,
      target: wf.pendingApproval.title,
      outcome: 'declined',
      detail: 'User declined permission prompt',
    });

    const nextIdx = idx >= 0 ? idx + 1 : wf.currentStepIndex + 1;
    const updated: AgentWorkflow = {
      ...wf,
      pendingApproval: null,
      steps: updatedSteps,
      currentStepIndex: nextIdx,
      status: 'paused',
      updatedAt: Date.now(),
      logs: [
        ...wf.logs,
        makeLog('warning', `Permission declined for "${wf.pendingApproval.title}". Workflow paused.`),
      ],
    };
    await ctx.saveWorkflow(updated);
  }
}

export const agentRunner = new AgentRunnerRegistry();
