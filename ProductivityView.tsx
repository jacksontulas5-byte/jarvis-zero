import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Download,
  Edit3,
  FolderKanban,
  Link2Off,
  Loader2,
  Plus,
  Repeat,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { parseNaturalProductivityInput } from '../services/aiClient';
import {
  exportCalendarEventsAsIcs,
  findCalendarConflicts,
  getDeviceCapabilities,
  requestNotificationAccess,
  suggestFreeSlotsForDate,
} from '../services/deviceBridge';
import type {
  CalendarEvent,
  ProductivityTask,
  ProductivityTaskStatus,
  ReminderItem,
  ReminderRecurrence,
  TaskPriority,
} from '../types';

interface ProductivityViewProps {
  tasks: ProductivityTask[];
  events: CalendarEvent[];
  reminders: ReminderItem[];
  onSaveTask: (task: ProductivityTask) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onSaveEvent: (ev: CalendarEvent) => Promise<void>;
  onDeleteEvent: (id: string) => Promise<void>;
  onSaveReminder: (rem: ReminderItem) => Promise<void>;
  onDeleteReminder: (id: string) => Promise<void>;
}

type ProductivityTab = 'tasks' | 'calendar' | 'reminders' | 'connections';
type CalendarMode = 'day' | 'week' | 'month';

function toLocalDateTimeInputValue(ts: number | null): string {
  if (!ts) return '';
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export const ProductivityView: React.FC<ProductivityViewProps> = ({
  tasks,
  events,
  reminders,
  onSaveTask,
  onDeleteTask,
  onSaveEvent,
  onDeleteEvent,
  onSaveReminder,
  onDeleteReminder,
}) => {
  const [tab, setTab] = useState<ProductivityTab>('tasks');

  // Natural language quick-add
  const [nlInput, setNlInput] = useState('');
  const [nlBusy, setNlBusy] = useState(false);
  const [nlFeedback, setNlFeedback] = useState<string | null>(null);

  // Tasks state
  const [taskFilter, setTaskFilter] = useState<'active' | 'overdue' | 'completed' | 'all'>('active');
  const [taskSearch, setTaskSearch] = useState('');
  const [selectedProject, setSelectedProject] = useState<string>('all');
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('medium');
  const [taskProject, setTaskProject] = useState('Personal');
  const [taskCategory, setTaskCategory] = useState('General');
  const [taskDue, setTaskDue] = useState('');

  // Calendar state
  const [calMode, setCalMode] = useState<CalendarMode>('week');
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [evTitle, setEvTitle] = useState('');
  const [evDesc, setEvDesc] = useState('');
  const [evLocation, setEvLocation] = useState('');
  const [evCategory, setEvCategory] = useState('Meeting');
  const [evStart, setEvStart] = useState(() => toLocalDateTimeInputValue(Date.now() + 3600000));
  const [evEnd, setEvEnd] = useState(() => toLocalDateTimeInputValue(Date.now() + 7200000));

  // Reminders state
  const [showRemForm, setShowRemForm] = useState(false);
  const [remTitle, setRemTitle] = useState('');
  const [remNotes, setRemNotes] = useState('');
  const [remTrigger, setRemTrigger] = useState(() =>
    toLocalDateTimeInputValue(Date.now() + 1800000)
  );
  const [remRecurrence, setRemRecurrence] = useState<ReminderRecurrence>('none');
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(
    () => getDeviceCapabilities().notificationPermission
  );

  const now = Date.now();
  const capabilities = useMemo(() => getDeviceCapabilities(), [notifPerm]);

  const overdueTasks = useMemo(
    () => tasks.filter((t) => t.status !== 'completed' && t.dueAt !== null && t.dueAt < now),
    [tasks, now]
  );

  const projectsList = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach((t) => {
      if (t.project) set.add(t.project);
    });
    return Array.from(set).sort();
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    return tasks.filter((t) => {
      if (taskFilter === 'active' && t.status === 'completed') return false;
      if (taskFilter === 'completed' && t.status !== 'completed') return false;
      if (taskFilter === 'overdue' && (t.status === 'completed' || !t.dueAt || t.dueAt >= now)) {
        return false;
      }
      if (selectedProject !== 'all' && t.project !== selectedProject) return false;
      if (q) {
        return (
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [tasks, taskFilter, selectedProject, taskSearch, now]);

  const upcomingDeadlines = useMemo(() => {
    const in48h = now + 48 * 3600 * 1000;
    return tasks
      .filter((t) => t.status !== 'completed' && t.dueAt !== null && t.dueAt <= in48h)
      .sort((a, b) => (a.dueAt ?? 0) - (b.dueAt ?? 0))
      .slice(0, 4);
  }, [tasks, now]);

  const resetTaskForm = () => {
    setEditingTaskId(null);
    setTaskTitle('');
    setTaskDesc('');
    setTaskPriority('medium');
    setTaskProject('Personal');
    setTaskCategory('General');
    setTaskDue('');
    setShowTaskForm(false);
  };

  const handleSaveTaskForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = taskTitle.trim();
    if (!trimmed) return;
    const ts = Date.now();
    const existing = editingTaskId ? tasks.find((t) => t.id === editingTaskId) : undefined;
    const dueMs = taskDue ? Date.parse(taskDue) : null;
    const task: ProductivityTask = {
      id: existing?.id ?? `task_${ts}_${Math.random().toString(36).slice(2, 6)}`,
      title: trimmed,
      description: taskDesc.trim(),
      priority: taskPriority,
      status: existing?.status ?? 'todo',
      project: taskProject.trim() || 'Personal',
      category: taskCategory.trim() || 'General',
      dueAt: dueMs && Number.isFinite(dueMs) ? dueMs : null,
      completedAt: existing?.completedAt ?? null,
      createdAt: existing?.createdAt ?? ts,
      updatedAt: ts,
    };
    await onSaveTask(task);
    resetTaskForm();
  };

  const toggleTaskStatus = async (t: ProductivityTask) => {
    const ts = Date.now();
    const nextStatus: ProductivityTaskStatus = t.status === 'completed' ? 'todo' : 'completed';
    await onSaveTask({
      ...t,
      status: nextStatus,
      completedAt: nextStatus === 'completed' ? ts : null,
      updatedAt: ts,
    });
  };

  // Calendar conflict check for current form
  const evStartMs = evStart ? Date.parse(evStart) : NaN;
  const evEndMs = evEnd ? Date.parse(evEnd) : NaN;
  const formConflicts = useMemo(() => {
    if (!showEventForm || !Number.isFinite(evStartMs) || !Number.isFinite(evEndMs)) return [];
    return findCalendarConflicts(events, evStartMs, evEndMs, editingEventId ?? undefined);
  }, [showEventForm, evStartMs, evEndMs, events, editingEventId]);

  const suggestedSlots = useMemo(() => {
    if (!showEventForm) return [];
    const targetTs = Number.isFinite(evStartMs) ? evStartMs : anchorDate.getTime();
    return suggestFreeSlotsForDate(events, targetTs, 60);
  }, [showEventForm, evStartMs, anchorDate, events]);

  const handleSaveEventForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = evTitle.trim();
    if (!trimmed || !Number.isFinite(evStartMs)) return;
    const endValid = Number.isFinite(evEndMs) && evEndMs > evStartMs ? evEndMs : evStartMs + 3600000;
    const ts = Date.now();
    const existing = editingEventId ? events.find((ev) => ev.id === editingEventId) : undefined;
    await onSaveEvent({
      id: existing?.id ?? `evt_${ts}_${Math.random().toString(36).slice(2, 6)}`,
      title: trimmed,
      description: evDesc.trim(),
      location: evLocation.trim(),
      startAt: evStartMs,
      endAt: endValid,
      allDay: false,
      category: evCategory.trim() || 'Meeting',
      createdAt: existing?.createdAt ?? ts,
      updatedAt: ts,
    });
    setEditingEventId(null);
    setEvTitle('');
    setEvDesc('');
    setEvLocation('');
    setShowEventForm(false);
  };

  const handleSaveReminderForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = remTitle.trim();
    const trigMs = remTrigger ? Date.parse(remTrigger) : NaN;
    if (!trimmed || !Number.isFinite(trigMs)) return;
    const ts = Date.now();
    await onSaveReminder({
      id: `rem_${ts}_${Math.random().toString(36).slice(2, 6)}`,
      title: trimmed,
      notes: remNotes.trim(),
      triggerAt: trigMs,
      recurrence: remRecurrence,
      completed: false,
      notifiedAt: null,
      createdAt: ts,
      updatedAt: ts,
    });
    setRemTitle('');
    setRemNotes('');
    setRemRecurrence('none');
    setShowRemForm(false);
  };

  const handleNaturalQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nlInput.trim();
    if (!trimmed || nlBusy) return;
    setNlBusy(true);
    setNlFeedback(null);

    try {
      const res = await parseNaturalProductivityInput(trimmed);
      if (!res.ok || !res.parsed) {
        setNlFeedback(res.error || 'Could not parse entry.');
        return;
      }

      const p = res.parsed;
      const ts = Date.now();

      if (p.kind === 'event') {
        const sMs = p.startAtIso ? Date.parse(p.startAtIso) : ts + 3600000;
        const startAt = Number.isFinite(sMs) ? sMs : ts + 3600000;
        const eMs = p.endAtIso ? Date.parse(p.endAtIso) : startAt + 3600000;
        const endAt = Number.isFinite(eMs) && eMs > startAt ? eMs : startAt + 3600000;
        const conflicts = findCalendarConflicts(events, startAt, endAt);
        await onSaveEvent({
          id: `evt_${ts}_${Math.random().toString(36).slice(2, 6)}`,
          title: p.title,
          description: p.description || '',
          location: p.location || '',
          startAt,
          endAt,
          allDay: false,
          category: p.category || 'General',
          createdAt: ts,
          updatedAt: ts,
        });
        setTab('calendar');
        setNlFeedback(
          `Scheduled "${p.title}" for ${new Date(startAt).toLocaleString()}.${
            conflicts.length > 0 ? ` Conflict notice: overlaps with ${conflicts.map((c) => c.title).join(', ')}.` : ''
          }`
        );
      } else if (p.kind === 'reminder') {
        const tMs = p.triggerAtIso ? Date.parse(p.triggerAtIso) : ts + 3600000;
        const triggerAt = Number.isFinite(tMs) ? tMs : ts + 3600000;
        await onSaveReminder({
          id: `rem_${ts}_${Math.random().toString(36).slice(2, 6)}`,
          title: p.title,
          notes: p.description || '',
          triggerAt,
          recurrence: p.recurrence || 'none',
          completed: false,
          notifiedAt: null,
          createdAt: ts,
          updatedAt: ts,
        });
        setTab('reminders');
        setNlFeedback(
          `Reminder set: "${p.title}" (${p.recurrence || 'none'}) on ${new Date(triggerAt).toLocaleString()}.`
        );
      } else {
        const rawDue = p.dueAtIso || p.startAtIso || p.triggerAtIso;
        const dMs = rawDue ? Date.parse(rawDue) : NaN;
        await onSaveTask({
          id: `task_${ts}_${Math.random().toString(36).slice(2, 6)}`,
          title: p.title,
          description: p.description || '',
          priority: p.priority || 'medium',
          status: 'todo',
          project: p.project || 'Personal',
          category: p.category || 'General',
          dueAt: Number.isFinite(dMs) ? dMs : null,
          completedAt: null,
          createdAt: ts,
          updatedAt: ts,
        });
        setTab('tasks');
        setNlFeedback(`Added task "${p.title}" (Priority: ${p.priority || 'medium'}).`);
      }

      setNlInput('');
    } finally {
      setNlBusy(false);
    }
  };

  // Calendar grid helpers
  const shiftCalendarAnchor = (dir: -1 | 1) => {
    const next = new Date(anchorDate);
    if (calMode === 'day') next.setDate(next.getDate() + dir);
    else if (calMode === 'week') next.setDate(next.getDate() + dir * 7);
    else next.setMonth(next.getMonth() + dir);
    setAnchorDate(next);
  };

  const weekDays = useMemo(() => {
    const start = new Date(anchorDate);
    const day = start.getDay();
    start.setDate(start.getDate() - day);
    start.setHours(0, 0, 0, 0);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [anchorDate]);

  const monthCells = useMemo(() => {
    const first = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
    const startOffset = first.getDay();
    const gridStart = new Date(first);
    gridStart.setDate(1 - startOffset);
    return Array.from({ length: 35 }, (_, i) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      return d;
    });
  }, [anchorDate]);

  return (
    <div className="flex-1 h-full overflow-y-auto bg-slate-50 dark:bg-[#090d14] p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-5 pb-14">
        {/* Header & Summary Counts */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              Personal Productivity Centre
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1 tabular-nums">
              {tasks.filter((t) => t.status !== 'completed').length} open tasks ·{' '}
              {overdueTasks.length} overdue · {events.length} scheduled events ·{' '}
              {reminders.filter((r) => !r.completed).length} active reminders
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'tasks', label: 'Tasks', icon: FolderKanban },
                { id: 'calendar', label: 'Calendar', icon: CalendarIcon },
                { id: 'reminders', label: 'Reminders', icon: Bell },
                { id: 'connections', label: 'Connections', icon: Link2Off },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition min-h-[44px] ${
                  tab === id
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

        {/* Natural-Language Quick Add */}
        <form
          onSubmit={handleNaturalQuickAdd}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-3 sm:p-4 space-y-2.5"
        >
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Sparkles className="w-4 h-4 text-sky-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={nlInput}
                onChange={(e) => setNlInput(e.target.value)}
                placeholder='Natural language add: "Remind me every Monday at 9am to review sprint" or "Urgent task: API audit by Friday 5pm"'
                className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40 min-h-[44px]"
              />
            </div>
            <button
              type="submit"
              disabled={!nlInput.trim() || nlBusy}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-sky-600 text-white text-xs font-semibold hover:opacity-90 disabled:opacity-40 min-h-[44px] shrink-0"
            >
              {nlBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              <span>Smart Add</span>
            </button>
          </div>
          {nlFeedback && (
            <div className="text-xs text-sky-700 dark:text-sky-300 px-1">{nlFeedback}</div>
          )}
        </form>

        {/* Approaching Deadlines Strip */}
        {upcomingDeadlines.length > 0 && (
          <div className="rounded-2xl border border-amber-300/70 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/20 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300 mb-2">
              <Clock className="w-4 h-4" />
              <span>Upcoming &amp; Overdue Deadlines (48h)</span>
            </div>
            <div className="grid sm:grid-cols-2 gap-2">
              {upcomingDeadlines.map((t) => {
                const isLate = (t.dueAt ?? 0) < now;
                return (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                      {t.title}
                    </span>
                    <span
                      className={`tabular-nums shrink-0 font-medium ${
                        isLate
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {isLate ? 'Overdue · ' : ''}
                      {t.dueAt ? new Date(t.dueAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 1: TASKS */}
        {tab === 'tasks' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['active', 'overdue', 'completed', 'all'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setTaskFilter(f)}
                    className={`px-3 py-2 rounded-xl text-xs font-medium capitalize min-h-[40px] ${
                      taskFilter === f
                        ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-sky-300'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {f}
                  </button>
                ))}
                {projectsList.length > 0 && (
                  <select
                    value={selectedProject}
                    onChange={(e) => setSelectedProject(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 min-h-[40px]"
                    aria-label="Filter by project"
                  >
                    <option value="all">All Projects</option>
                    {projectsList.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1 sm:w-48">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={taskSearch}
                    onChange={(e) => setTaskSearch(e.target.value)}
                    placeholder="Filter tasks…"
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs min-h-[40px]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    resetTaskForm();
                    setShowTaskForm(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-500 min-h-[44px] shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Task</span>
                </button>
              </div>
            </div>

            {showTaskForm && (
              <form
                onSubmit={handleSaveTaskForm}
                className="rounded-2xl border border-sky-500/40 bg-white dark:bg-slate-900 p-4 space-y-3"
              >
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {editingTaskId ? 'Edit Task' : 'Create Task'}
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    placeholder="Task title"
                    className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm min-h-[44px]"
                  />
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                    className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs min-h-[44px]"
                  >
                    <option value="low">Priority: Low</option>
                    <option value="medium">Priority: Medium</option>
                    <option value="high">Priority: High</option>
                    <option value="urgent">Priority: Urgent</option>
                  </select>
                </div>
                <textarea
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  placeholder="Description or acceptance notes…"
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs"
                />
                <div className="grid sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={taskProject}
                    onChange={(e) => setTaskProject(e.target.value)}
                    placeholder="Project (e.g. Work)"
                    className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs min-h-[44px]"
                  />
                  <input
                    type="text"
                    value={taskCategory}
                    onChange={(e) => setTaskCategory(e.target.value)}
                    placeholder="Category"
                    className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs min-h-[44px]"
                  />
                  <input
                    type="datetime-local"
                    value={taskDue}
                    onChange={(e) => setTaskDue(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs min-h-[44px]"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={resetTaskForm}
                    className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium min-h-[40px]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-500 min-h-[40px]"
                  >
                    {editingTaskId ? 'Update Task' : 'Save Task'}
                  </button>
                </div>
              </form>
            )}

            {filteredTasks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No tasks match the current filter. Create one above or use Smart Add.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 overflow-hidden">
                {filteredTasks.map((t) => {
                  const isOverdue = t.status !== 'completed' && t.dueAt !== null && t.dueAt < now;
                  return (
                    <div
                      key={t.id}
                      className="flex items-start justify-between gap-3 p-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => void toggleTaskStatus(t)}
                          className="mt-0.5 text-slate-400 hover:text-sky-500 min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center shrink-0"
                          aria-label={t.status === 'completed' ? 'Reopen task' : 'Complete task'}
                        >
                          {t.status === 'completed' ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                          ) : (
                            <Circle className="w-5 h-5" />
                          )}
                        </button>
                        <div className="min-w-0 space-y-1">
                          <div
                            className={`text-sm font-medium ${
                              t.status === 'completed'
                                ? 'line-through text-slate-400'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {t.title}
                          </div>
                          {t.description && (
                            <p className="text-xs text-slate-600 dark:text-slate-400">
                              {t.description}
                            </p>
                          )}
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            <span
                              className={
                                t.priority === 'urgent'
                                  ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                  : t.priority === 'high'
                                    ? 'text-amber-600 dark:text-amber-400 font-semibold'
                                    : ''
                              }
                            >
                              {t.priority.toUpperCase()}
                            </span>{' '}
                            · {t.project} · {t.category}
                            {t.dueAt && (
                              <span className={isOverdue ? ' text-rose-600 dark:text-rose-400 font-semibold' : ''}>
                                {' '}
                                · {isOverdue ? 'Overdue ' : 'Due '}
                                {new Date(t.dueAt).toLocaleString([], {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTaskId(t.id);
                            setTaskTitle(t.title);
                            setTaskDesc(t.description);
                            setTaskPriority(t.priority);
                            setTaskProject(t.project);
                            setTaskCategory(t.category);
                            setTaskDue(toLocalDateTimeInputValue(t.dueAt));
                            setShowTaskForm(true);
                          }}
                          className="p-2 rounded-xl text-slate-400 hover:text-sky-500 min-h-[40px] min-w-[40px] flex items-center justify-center"
                          aria-label={`Edit ${t.title}`}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteTask(t.id)}
                          className="p-2 rounded-xl text-slate-400 hover:text-rose-500 min-h-[40px] min-w-[40px] flex items-center justify-center"
                          aria-label={`Delete ${t.title}`}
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

        {/* TAB 2: CALENDAR */}
        {tab === 'calendar' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => shiftCalendarAnchor(-1)}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 min-h-[40px] min-w-[40px] flex items-center justify-center"
                  aria-label="Previous period"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setAnchorDate(new Date())}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium min-h-[40px]"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => shiftCalendarAnchor(1)}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 min-h-[40px] min-w-[40px] flex items-center justify-center"
                  aria-label="Next period"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <span className="ml-2 text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                  {anchorDate.toLocaleDateString([], { month: 'long', year: 'numeric' })}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(['day', 'week', 'month'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setCalMode(m)}
                    className={`px-3 py-2 rounded-xl text-xs font-medium capitalize min-h-[40px] ${
                      calMode === m
                        ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-sky-300'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {m}
                  </button>
                ))}
                {events.length > 0 && (
                  <button
                    type="button"
                    onClick={() => exportCalendarEventsAsIcs(events)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium min-h-[40px]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export .ics</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEditingEventId(null);
                    setEvTitle('');
                    setEvDesc('');
                    setEvLocation('');
                    setShowEventForm(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-500 min-h-[44px]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Schedule Event</span>
                </button>
              </div>
            </div>

            {showEventForm && (
              <form
                onSubmit={handleSaveEventForm}
                className="rounded-2xl border border-sky-500/40 bg-white dark:bg-slate-900 p-4 space-y-3"
              >
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {editingEventId ? 'Edit Event' : 'Schedule Calendar Event'}
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={evTitle}
                    onChange={(e) => setEvTitle(e.target.value)}
                    placeholder="Event title"
                    className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm min-h-[44px]"
                  />
                  <input
                    type="text"
                    value={evLocation}
                    onChange={(e) => setEvLocation(e.target.value)}
                    placeholder="Location or meeting note"
                    className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs min-h-[44px]"
                  />
                </div>
                <div className="grid sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Start</label>
                    <input
                      type="datetime-local"
                      required
                      value={evStart}
                      onChange={(e) => setEvStart(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs min-h-[44px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">End</label>
                    <input
                      type="datetime-local"
                      required
                      value={evEnd}
                      onChange={(e) => setEvEnd(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs min-h-[44px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Category</label>
                    <input
                      type="text"
                      value={evCategory}
                      onChange={(e) => setEvCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs min-h-[44px]"
                    />
                  </div>
                </div>

                {formConflicts.length > 0 && (
                  <div className="rounded-xl border border-amber-400/60 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <strong>Scheduling Conflict:</strong> Overlaps with{' '}
                      {formConflicts.map((c) => `"${c.title}"`).join(', ')}. Pick an open slot below
                      or save anyway.
                    </div>
                  </div>
                )}

                {suggestedSlots.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Available 1-hour slots on selected day:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {suggestedSlots.map((slot) => (
                        <button
                          key={slot.startAt}
                          type="button"
                          onClick={() => {
                            setEvStart(toLocalDateTimeInputValue(slot.startAt));
                            setEvEnd(toLocalDateTimeInputValue(slot.endAt));
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs hover:border-sky-500 tabular-nums"
                        >
                          {slot.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <textarea
                  value={evDesc}
                  onChange={(e) => setEvDesc(e.target.value)}
                  placeholder="Agenda or notes…"
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs"
                />

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowEventForm(false)}
                    className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium min-h-[40px]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-500 min-h-[40px]"
                  >
                    Save Event
                  </button>
                </div>
              </form>
            )}

            {/* Day View */}
            {calMode === 'day' && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {anchorDate.toLocaleDateString([], {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                  })}
                </div>
                {events.filter((ev) => isSameDay(new Date(ev.startAt), anchorDate)).length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">No events scheduled for this day.</p>
                ) : (
                  <div className="space-y-2">
                    {events
                      .filter((ev) => isSameDay(new Date(ev.startAt), anchorDate))
                      .map((ev) => (
                        <div
                          key={ev.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 dark:text-white">
                              {ev.title}
                            </div>
                            <div className="text-xs text-slate-500 tabular-nums mt-0.5">
                              {new Date(ev.startAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}{' '}
                              –{' '}
                              {new Date(ev.endAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}{' '}
                              · {ev.category}
                              {ev.location ? ` · ${ev.location}` : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void onDeleteEvent(ev.id)}
                            className="p-2 text-slate-400 hover:text-rose-500 min-h-[40px] min-w-[40px] flex items-center justify-center"
                            aria-label={`Delete ${ev.title}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}

            {/* Week View */}
            {calMode === 'week' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
                {weekDays.map((day) => {
                  const dayEvents = events.filter((ev) => isSameDay(new Date(ev.startAt), day));
                  const isToday = isSameDay(day, new Date());
                  return (
                    <div
                      key={day.toISOString()}
                      className={`rounded-2xl border p-3 space-y-2 min-h-[140px] ${
                        isToday
                          ? 'border-sky-500/60 bg-sky-500/5'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
                        <span className={isToday ? 'text-sky-600 dark:text-sky-400' : 'text-slate-700 dark:text-slate-200'}>
                          {day.toLocaleDateString([], { weekday: 'short' })}
                        </span>
                        <span className="text-slate-500">{day.getDate()}</span>
                      </div>
                      {dayEvents.length === 0 ? (
                        <div className="text-[11px] text-slate-400">Open</div>
                      ) : (
                        <div className="space-y-1.5">
                          {dayEvents.map((ev) => (
                            <div
                              key={ev.id}
                              className="group rounded-lg bg-slate-100 dark:bg-slate-800 p-2 text-xs"
                            >
                              <div className="flex items-start justify-between gap-1">
                                <span className="font-medium text-slate-900 dark:text-white line-clamp-2">
                                  {ev.title}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void onDeleteEvent(ev.id)}
                                  className="text-slate-400 hover:text-rose-500 shrink-0"
                                  aria-label={`Delete ${ev.title}`}
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                              <div className="text-[10px] text-slate-500 tabular-nums mt-0.5">
                                {new Date(ev.startAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Month View */}
            {calMode === 'month' && (
              <div className="grid grid-cols-7 gap-1.5">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div
                    key={d}
                    className="text-center text-[11px] font-semibold text-slate-500 py-1"
                  >
                    {d}
                  </div>
                ))}
                {monthCells.map((cell) => {
                  const inMonth = cell.getMonth() === anchorDate.getMonth();
                  const dayEvents = events.filter((ev) => isSameDay(new Date(ev.startAt), cell));
                  const isToday = isSameDay(cell, new Date());
                  return (
                    <button
                      key={cell.toISOString()}
                      type="button"
                      onClick={() => {
                        setAnchorDate(cell);
                        setCalMode('day');
                      }}
                      className={`min-h-[72px] rounded-xl border p-1.5 text-left transition ${
                        isToday
                          ? 'border-sky-500 bg-sky-500/10'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70'
                      } ${!inMonth ? 'opacity-45' : ''}`}
                    >
                      <div className="text-[11px] font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                        {cell.getDate()}
                      </div>
                      <div className="mt-1 space-y-0.5">
                        {dayEvents.slice(0, 2).map((ev) => (
                          <div
                            key={ev.id}
                            className="text-[10px] truncate rounded px-1 py-0.5 bg-sky-600/15 text-sky-700 dark:text-sky-300"
                          >
                            {ev.title}
                          </div>
                        ))}
                        {dayEvents.length > 2 && (
                          <div className="text-[10px] text-slate-500 tabular-nums">
                            +{dayEvents.length - 2} more
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: REMINDERS */}
        {tab === 'reminders' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-600 dark:text-slate-400">
                Browser Notification permission:{' '}
                <strong className="text-slate-900 dark:text-white">{notifPerm}</strong>
              </div>
              <div className="flex items-center gap-2">
                {notifPerm !== 'granted' && notifPerm !== 'unsupported' && (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await requestNotificationAccess();
                      setNotifPerm(res.permission);
                    }}
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium min-h-[40px]"
                  >
                    Enable Browser Alerts
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowRemForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-500 min-h-[44px]"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Reminder</span>
                </button>
              </div>
            </div>

            {showRemForm && (
              <form
                onSubmit={handleSaveReminderForm}
                className="rounded-2xl border border-sky-500/40 bg-white dark:bg-slate-900 p-4 space-y-3"
              >
                <input
                  type="text"
                  required
                  value={remTitle}
                  onChange={(e) => setRemTitle(e.target.value)}
                  placeholder="What should JARVIS ZERO remind you about?"
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm min-h-[44px]"
                />
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="datetime-local"
                    required
                    value={remTrigger}
                    onChange={(e) => setRemTrigger(e.target.value)}
                    className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs min-h-[44px]"
                  />
                  <select
                    value={remRecurrence}
                    onChange={(e) => setRemRecurrence(e.target.value as ReminderRecurrence)}
                    className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs min-h-[44px]"
                  >
                    <option value="none">One-time reminder</option>
                    <option value="daily">Repeats Daily</option>
                    <option value="weekly">Repeats Weekly</option>
                    <option value="monthly">Repeats Monthly</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={remNotes}
                  onChange={(e) => setRemNotes(e.target.value)}
                  placeholder="Optional notes"
                  className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs min-h-[40px]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRemForm(false)}
                    className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-500"
                  >
                    Save Reminder
                  </button>
                </div>
              </form>
            )}

            {reminders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 p-8 text-center text-xs text-slate-500">
                No reminders configured yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70">
                {reminders.map((rem) => (
                  <div key={rem.id} className="flex items-center justify-between gap-3 p-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          void onSaveReminder({
                            ...rem,
                            completed: !rem.completed,
                            updatedAt: Date.now(),
                          })
                        }
                        className="p-2 -ml-2 text-slate-400 hover:text-emerald-500 min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
                        aria-label={rem.completed ? 'Mark active' : 'Mark complete'}
                      >
                        {rem.completed ? (
                          <Check className="w-4 h-4 text-emerald-500" />
                        ) : (
                          <Bell className="w-4 h-4" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-medium ${
                            rem.completed
                              ? 'line-through text-slate-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {rem.title}
                        </div>
                        <div className="text-xs text-slate-500 tabular-nums mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span>{new Date(rem.triggerAt).toLocaleString()}</span>
                          {rem.recurrence !== 'none' && (
                            <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400">
                              <Repeat className="w-3 h-3" />
                              {rem.recurrence}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteReminder(rem.id)}
                      className="p-2 text-slate-400 hover:text-rose-500 min-h-[40px] min-w-[40px] flex items-center justify-center"
                      aria-label={`Delete ${rem.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: CONNECTIONS & CAPABILITIES */}
        {tab === 'connections' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                External Integrations Status
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                <div className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      Local IndexedDB Productivity Engine
                    </div>
                    <div className="text-slate-500 dark:text-slate-400">
                      Private on-device tasks, calendar, recurring reminders, and .ics export.
                    </div>
                  </div>
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold shrink-0">
                    Active
                  </span>
                </div>

                <div className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      Google Calendar, Google Tasks &amp; Google Drive
                    </div>
                    <div className="text-slate-500 dark:text-slate-400">
                      External Workspace OAuth is disabled per your preference. Use local storage and .ics calendar export instead.
                    </div>
                  </div>
                  <span className="text-slate-500 font-semibold shrink-0">Disabled</span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Device &amp; Browser Capabilities ({capabilities.isAndroidDevice ? 'Android' : 'Desktop/Web'})
              </h3>
              <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                {[
                  {
                    label: 'Browser Notifications',
                    status: capabilities.notificationsSupported
                      ? capabilities.notificationPermission
                      : 'Unsupported',
                  },
                  {
                    label: 'Local File Picker',
                    status: capabilities.filePickerSupported ? 'Available' : 'Unsupported',
                  },
                  {
                    label: 'Folder Access API',
                    status: capabilities.directoryPickerSupported
                      ? 'Supported'
                      : 'Unavailable in this browser',
                  },
                  {
                    label: 'Web Share Sheet',
                    status: capabilities.webShareSupported ? 'Available' : 'Clipboard fallback',
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between rounded-xl bg-slate-100/80 dark:bg-slate-800/60 px-3.5 py-2.5"
                  >
                    <span className="text-slate-700 dark:text-slate-200 font-medium">
                      {item.label}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 capitalize">
                      {item.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
