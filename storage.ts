import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import {
  DEFAULT_BUDGET_CONFIG,
  DEFAULT_PERMISSION_POLICY,
  DEFAULT_SETTINGS,
  type AgentPermissionPolicy,
  type AgentWorkflow,
  type BackupPayload,
  type BudgetConfig,
  type CachedResponseEntry,
  type CalendarEvent,
  type Conversation,
  type CoreActivityLog,
  type CoreOrchestrationRun,
  type DeviceActionLog,
  type DiagnosticReport,
  type Folder,
  type MemoryItem,
  type MultimodalSession,
  type ProductivityTask,
  type ReminderItem,
  type ResearchReport,
  type SavedDocument,
  type SpecialistAgentConfig,
  type UsageLog,
  type UserSettings,
} from '../types';

interface JarvisDB extends DBSchema {
  conversations: {
    key: string;
    value: Conversation;
    indexes: { 'by-updated': number };
  };
  folders: {
    key: string;
    value: Folder;
  };
  documents: {
    key: string;
    value: SavedDocument;
    indexes: { 'by-updated': number };
  };
  memories: {
    key: string;
    value: MemoryItem;
  };
  usageLogs: {
    key: string;
    value: UsageLog;
    indexes: { 'by-timestamp': number };
  };
  settings: {
    key: string;
    value: UserSettings;
  };
  researchReports: {
    key: string;
    value: ResearchReport;
    indexes: { 'by-updated': number };
  };
  multimodalAnalyses: {
    key: string;
    value: MultimodalSession;
    indexes: { 'by-updated': number };
  };
  agentWorkflows: {
    key: string;
    value: AgentWorkflow;
    indexes: { 'by-updated': number };
  };
  productivityTasks: {
    key: string;
    value: ProductivityTask;
    indexes: { 'by-due': number };
  };
  calendarEvents: {
    key: string;
    value: CalendarEvent;
    indexes: { 'by-start': number };
  };
  reminders: {
    key: string;
    value: ReminderItem;
    indexes: { 'by-trigger': number };
  };
  agentConfig: {
    key: string;
    value: AgentPermissionPolicy;
  };
  deviceLogs: {
    key: string;
    value: DeviceActionLog;
    indexes: { 'by-timestamp': number };
  };
  coreRuns: {
    key: string;
    value: CoreOrchestrationRun;
    indexes: { 'by-updated': number };
  };
  coreActivityLogs: {
    key: string;
    value: CoreActivityLog;
    indexes: { 'by-timestamp': number };
  };
  budgetConfig: {
    key: string;
    value: BudgetConfig;
  };
  responseCache: {
    key: string;
    value: CachedResponseEntry;
  };
  specialistConfigs: {
    key: string;
    value: SpecialistAgentConfig;
  };
  diagnosticReports: {
    key: string;
    value: DiagnosticReport;
    indexes: { 'by-timestamp': number };
  };
}

const DB_NAME = 'jarvis_zero_db';
const DB_VERSION = 4;

let dbPromise: Promise<IDBPDatabase<JarvisDB>> | null = null;

function getDB(): Promise<IDBPDatabase<JarvisDB>> {
  if (!dbPromise) {
    dbPromise = openDB<JarvisDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('conversations')) {
          const store = db.createObjectStore('conversations', { keyPath: 'id' });
          store.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('folders')) {
          db.createObjectStore('folders', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('documents')) {
          const store = db.createObjectStore('documents', { keyPath: 'id' });
          store.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('memories')) {
          db.createObjectStore('memories', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('usageLogs')) {
          const store = db.createObjectStore('usageLogs', { keyPath: 'id' });
          store.createIndex('by-timestamp', 'timestamp');
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('researchReports')) {
          const store = db.createObjectStore('researchReports', { keyPath: 'id' });
          store.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('multimodalAnalyses')) {
          const store = db.createObjectStore('multimodalAnalyses', { keyPath: 'id' });
          store.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('agentWorkflows')) {
          const store = db.createObjectStore('agentWorkflows', { keyPath: 'id' });
          store.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('productivityTasks')) {
          const store = db.createObjectStore('productivityTasks', { keyPath: 'id' });
          store.createIndex('by-due', 'dueAt');
        }
        if (!db.objectStoreNames.contains('calendarEvents')) {
          const store = db.createObjectStore('calendarEvents', { keyPath: 'id' });
          store.createIndex('by-start', 'startAt');
        }
        if (!db.objectStoreNames.contains('reminders')) {
          const store = db.createObjectStore('reminders', { keyPath: 'id' });
          store.createIndex('by-trigger', 'triggerAt');
        }
        if (!db.objectStoreNames.contains('agentConfig')) {
          db.createObjectStore('agentConfig', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('deviceLogs')) {
          const store = db.createObjectStore('deviceLogs', { keyPath: 'id' });
          store.createIndex('by-timestamp', 'timestamp');
        }
        if (!db.objectStoreNames.contains('coreRuns')) {
          const store = db.createObjectStore('coreRuns', { keyPath: 'id' });
          store.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('coreActivityLogs')) {
          const store = db.createObjectStore('coreActivityLogs', { keyPath: 'id' });
          store.createIndex('by-timestamp', 'timestamp');
        }
        if (!db.objectStoreNames.contains('budgetConfig')) {
          db.createObjectStore('budgetConfig', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('responseCache')) {
          db.createObjectStore('responseCache', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('specialistConfigs')) {
          db.createObjectStore('specialistConfigs', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('diagnosticReports')) {
          const store = db.createObjectStore('diagnosticReports', { keyPath: 'id' });
          store.createIndex('by-timestamp', 'timestamp');
        }
      },
    });
  }
  return dbPromise;
}

// Conversations
export async function getAllConversations(): Promise<Conversation[]> {
  const db = await getDB();
  const items = await db.getAll('conversations');
  return items.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveConversation(conv: Conversation): Promise<void> {
  const db = await getDB();
  await db.put('conversations', conv);
}

export async function deleteConversation(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('conversations', id);
}

// Folders
export async function getAllFolders(): Promise<Folder[]> {
  const db = await getDB();
  const items = await db.getAll('folders');
  return items.sort((a, b) => a.createdAt - b.createdAt);
}

export async function saveFolder(folder: Folder): Promise<void> {
  const db = await getDB();
  await db.put('folders', folder);
}

export async function deleteFolder(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('folders', id);
}

// Documents
export async function getAllDocuments(): Promise<SavedDocument[]> {
  const db = await getDB();
  const items = await db.getAll('documents');
  return items.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveDocument(doc: SavedDocument): Promise<void> {
  const db = await getDB();
  await db.put('documents', doc);
}

export async function deleteDocument(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('documents', id);
}

// Research Reports
export async function getAllResearchReports(): Promise<ResearchReport[]> {
  const db = await getDB();
  const items = await db.getAll('researchReports');
  return items.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveResearchReport(report: ResearchReport): Promise<void> {
  const db = await getDB();
  await db.put('researchReports', report);
}

export async function deleteResearchReport(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('researchReports', id);
}

// Multimodal Analyses
export async function getAllMultimodalSessions(): Promise<MultimodalSession[]> {
  const db = await getDB();
  const items = await db.getAll('multimodalAnalyses');
  return items.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveMultimodalSession(session: MultimodalSession): Promise<void> {
  const db = await getDB();
  await db.put('multimodalAnalyses', session);
}

export async function deleteMultimodalSession(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('multimodalAnalyses', id);
}

// Memories
export async function getAllMemories(): Promise<MemoryItem[]> {
  const db = await getDB();
  const items = await db.getAll('memories');
  return items.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveMemory(mem: MemoryItem): Promise<void> {
  const db = await getDB();
  await db.put('memories', mem);
}

export async function deleteMemory(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('memories', id);
}

// Usage Logs
export async function getAllUsageLogs(): Promise<UsageLog[]> {
  const db = await getDB();
  const items = await db.getAll('usageLogs');
  return items.sort((a, b) => b.timestamp - a.timestamp);
}

export async function appendUsageLog(log: UsageLog): Promise<void> {
  const db = await getDB();
  await db.put('usageLogs', log);
}

export async function clearUsageLogs(): Promise<void> {
  const db = await getDB();
  await db.clear('usageLogs');
}

// Settings
export async function getSettings(): Promise<UserSettings> {
  const db = await getDB();
  const stored = await db.get('settings', 'user_settings');
  return stored ? { ...DEFAULT_SETTINGS, ...stored } : DEFAULT_SETTINGS;
}

export async function saveSettings(settings: UserSettings): Promise<void> {
  const db = await getDB();
  await db.put('settings', { ...settings, id: 'user_settings' });
}

// Agent Workflows
export async function getAllAgentWorkflows(): Promise<AgentWorkflow[]> {
  const db = await getDB();
  const items = await db.getAll('agentWorkflows');
  return items.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveAgentWorkflow(wf: AgentWorkflow): Promise<void> {
  const db = await getDB();
  await db.put('agentWorkflows', wf);
}

export async function deleteAgentWorkflow(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('agentWorkflows', id);
}

// Productivity Tasks
export async function getAllProductivityTasks(): Promise<ProductivityTask[]> {
  const db = await getDB();
  const items = await db.getAll('productivityTasks');
  return items.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveProductivityTask(task: ProductivityTask): Promise<void> {
  const db = await getDB();
  await db.put('productivityTasks', task);
}

export async function deleteProductivityTask(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('productivityTasks', id);
}

// Calendar Events
export async function getAllCalendarEvents(): Promise<CalendarEvent[]> {
  const db = await getDB();
  const items = await db.getAll('calendarEvents');
  return items.sort((a, b) => a.startAt - b.startAt);
}

export async function saveCalendarEvent(ev: CalendarEvent): Promise<void> {
  const db = await getDB();
  await db.put('calendarEvents', ev);
}

export async function deleteCalendarEvent(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('calendarEvents', id);
}

// Reminders
export async function getAllReminders(): Promise<ReminderItem[]> {
  const db = await getDB();
  const items = await db.getAll('reminders');
  return items.sort((a, b) => a.triggerAt - b.triggerAt);
}

export async function saveReminder(rem: ReminderItem): Promise<void> {
  const db = await getDB();
  await db.put('reminders', rem);
}

export async function deleteReminder(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('reminders', id);
}

// Agent Permission Policy
export async function getPermissionPolicy(): Promise<AgentPermissionPolicy> {
  const db = await getDB();
  const stored = await db.get('agentConfig', 'agent_permissions');
  return stored ? { ...DEFAULT_PERMISSION_POLICY, ...stored } : DEFAULT_PERMISSION_POLICY;
}

export async function savePermissionPolicy(policy: AgentPermissionPolicy): Promise<void> {
  const db = await getDB();
  await db.put('agentConfig', { ...policy, id: 'agent_permissions' });
}

// Device Action Logs
export async function getAllDeviceLogs(): Promise<DeviceActionLog[]> {
  const db = await getDB();
  const items = await db.getAll('deviceLogs');
  return items.sort((a, b) => b.timestamp - a.timestamp).slice(0, 200);
}

export async function appendDeviceLog(entry: DeviceActionLog): Promise<void> {
  const db = await getDB();
  await db.put('deviceLogs', entry);
}

export async function clearDeviceLogs(): Promise<void> {
  const db = await getDB();
  await db.clear('deviceLogs');
}

// ==========================================
// JARVIS CORE Persistence Helpers
// ==========================================

export async function getAllCoreRuns(): Promise<CoreOrchestrationRun[]> {
  const db = await getDB();
  const items = await db.getAll('coreRuns');
  return items.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveCoreRun(run: CoreOrchestrationRun): Promise<void> {
  const db = await getDB();
  await db.put('coreRuns', run);
}

export async function deleteCoreRun(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('coreRuns', id);
}

export async function getAllCoreActivityLogs(): Promise<CoreActivityLog[]> {
  const db = await getDB();
  const items = await db.getAll('coreActivityLogs');
  return items.sort((a, b) => b.timestamp - a.timestamp).slice(0, 300);
}

export async function appendCoreActivityLog(entry: CoreActivityLog): Promise<void> {
  const db = await getDB();
  await db.put('coreActivityLogs', entry);
}

export async function clearCoreActivityLogs(): Promise<void> {
  const db = await getDB();
  await db.clear('coreActivityLogs');
}

export async function getBudgetConfig(): Promise<BudgetConfig> {
  const db = await getDB();
  const stored = await db.get('budgetConfig', 'budget_config');
  return stored ? { ...DEFAULT_BUDGET_CONFIG, ...stored } : DEFAULT_BUDGET_CONFIG;
}

export async function saveBudgetConfig(config: BudgetConfig): Promise<void> {
  const db = await getDB();
  await db.put('budgetConfig', { ...config, id: 'budget_config' });
}

export async function getAllSpecialistConfigs(): Promise<Record<string, SpecialistAgentConfig>> {
  const db = await getDB();
  const items = await db.getAll('specialistConfigs');
  const map: Record<string, SpecialistAgentConfig> = {};
  for (const item of items) {
    map[item.id] = item;
  }
  return map;
}

export async function saveSpecialistConfig(config: SpecialistAgentConfig): Promise<void> {
  const db = await getDB();
  await db.put('specialistConfigs', config);
}

export async function getAllCachedResponses(): Promise<CachedResponseEntry[]> {
  const db = await getDB();
  const items = await db.getAll('responseCache');
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getCachedResponseByKey(key: string): Promise<CachedResponseEntry | undefined> {
  const db = await getDB();
  return db.get('responseCache', key);
}

export async function putCachedResponse(entry: CachedResponseEntry): Promise<void> {
  const db = await getDB();
  await db.put('responseCache', entry);
}

export async function clearResponseCache(): Promise<void> {
  const db = await getDB();
  await db.clear('responseCache');
}

export async function getAllDiagnosticReports(): Promise<DiagnosticReport[]> {
  const db = await getDB();
  const items = await db.getAll('diagnosticReports');
  return items.sort((a, b) => b.timestamp - a.timestamp).slice(0, 30);
}

export async function saveDiagnosticReport(report: DiagnosticReport): Promise<void> {
  const db = await getDB();
  await db.put('diagnosticReports', report);
}

export async function testIndexedDBIntegrity(): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
  const start = performance.now();
  try {
    const db = await getDB();
    await db.get('settings', 'user_settings');
    return { ok: true, latencyMs: Math.round(performance.now() - start) };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Math.round(performance.now() - start),
      error: err instanceof Error ? err.message : 'IndexedDB check failed',
    };
  }
}

// Backup & Restore
export async function exportFullBackup(): Promise<BackupPayload> {
  const [
    conversations,
    folders,
    documents,
    memories,
    usageLogs,
    settings,
    researchReports,
    multimodalAnalyses,
    agentWorkflows,
    productivityTasks,
    calendarEvents,
    reminders,
    permissionPolicy,
    deviceActionLogs,
    coreRuns,
    coreActivityLogs,
    budgetConfig,
    specialistConfigs,
  ] = await Promise.all([
    getAllConversations(),
    getAllFolders(),
    getAllDocuments(),
    getAllMemories(),
    getAllUsageLogs(),
    getSettings(),
    getAllResearchReports(),
    getAllMultimodalSessions(),
    getAllAgentWorkflows(),
    getAllProductivityTasks(),
    getAllCalendarEvents(),
    getAllReminders(),
    getPermissionPolicy(),
    getAllDeviceLogs(),
    getAllCoreRuns(),
    getAllCoreActivityLogs(),
    getBudgetConfig(),
    getAllSpecialistConfigs(),
  ]);
  return {
    schemaVersion: 4,
    exportedAt: Date.now(),
    app: 'JARVIS ZERO',
    conversations,
    folders,
    documents,
    memories,
    usageLogs,
    settings,
    researchReports,
    multimodalAnalyses,
    agentWorkflows,
    productivityTasks,
    calendarEvents,
    reminders,
    permissionPolicy,
    deviceActionLogs,
    coreRuns,
    coreActivityLogs,
    budgetConfig,
    specialistConfigs,
  };
}

export async function restoreFullBackup(
  payload: unknown,
  mode: 'merge' | 'replace'
): Promise<{ counts: { conversations: number; documents: number; memories: number; folders: number } }> {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Backup file is not valid JSON.');
  }
  const data = payload as Partial<BackupPayload>;
  if (data.app !== 'JARVIS ZERO' || typeof data.schemaVersion !== 'number') {
    throw new Error('Unrecognized backup format. Expected a JARVIS ZERO backup file.');
  }

  const conversations = Array.isArray(data.conversations) ? data.conversations : [];
  const folders = Array.isArray(data.folders) ? data.folders : [];
  const documents = Array.isArray(data.documents) ? data.documents : [];
  const memories = Array.isArray(data.memories) ? data.memories : [];
  const usageLogs = Array.isArray(data.usageLogs) ? data.usageLogs : [];
  const researchReports = Array.isArray(data.researchReports) ? data.researchReports : [];
  const multimodalAnalyses = Array.isArray(data.multimodalAnalyses)
    ? data.multimodalAnalyses
    : [];
  const agentWorkflows = Array.isArray(data.agentWorkflows) ? data.agentWorkflows : [];
  const productivityTasks = Array.isArray(data.productivityTasks) ? data.productivityTasks : [];
  const calendarEvents = Array.isArray(data.calendarEvents) ? data.calendarEvents : [];
  const reminders = Array.isArray(data.reminders) ? data.reminders : [];
  const deviceActionLogs = Array.isArray(data.deviceActionLogs) ? data.deviceActionLogs : [];
  const coreRuns = Array.isArray(data.coreRuns) ? data.coreRuns : [];
  const coreActivityLogs = Array.isArray(data.coreActivityLogs) ? data.coreActivityLogs : [];

  const db = await getDB();

  if (mode === 'replace') {
    await Promise.all([
      db.clear('conversations'),
      db.clear('folders'),
      db.clear('documents'),
      db.clear('memories'),
      db.clear('usageLogs'),
      db.clear('researchReports'),
      db.clear('multimodalAnalyses'),
      db.clear('agentWorkflows'),
      db.clear('productivityTasks'),
      db.clear('calendarEvents'),
      db.clear('reminders'),
      db.clear('deviceLogs'),
      db.clear('coreRuns'),
      db.clear('coreActivityLogs'),
    ]);
  }

  const tx = db.transaction(
    [
      'conversations',
      'folders',
      'documents',
      'memories',
      'usageLogs',
      'settings',
      'researchReports',
      'multimodalAnalyses',
      'agentWorkflows',
      'productivityTasks',
      'calendarEvents',
      'reminders',
      'agentConfig',
      'deviceLogs',
      'coreRuns',
      'coreActivityLogs',
      'budgetConfig',
      'specialistConfigs',
    ],
    'readwrite'
  );

  for (const c of conversations) {
    if (c?.id && Array.isArray(c.messages)) await tx.objectStore('conversations').put(c);
  }
  for (const f of folders) {
    if (f?.id && f.name) await tx.objectStore('folders').put(f);
  }
  for (const d of documents) {
    if (d?.id && typeof d.content === 'string') await tx.objectStore('documents').put(d);
  }
  for (const m of memories) {
    if (m?.id && typeof m.content === 'string') await tx.objectStore('memories').put(m);
  }
  for (const u of usageLogs) {
    if (u?.id) await tx.objectStore('usageLogs').put(u);
  }
  for (const r of researchReports) {
    if (r?.id && typeof r.topic === 'string') await tx.objectStore('researchReports').put(r);
  }
  for (const a of multimodalAnalyses) {
    if (a?.id && Array.isArray(a.attachments)) await tx.objectStore('multimodalAnalyses').put(a);
  }
  for (const w of agentWorkflows) {
    if (w?.id && Array.isArray(w.steps)) await tx.objectStore('agentWorkflows').put(w);
  }
  for (const t of productivityTasks) {
    if (t?.id && typeof t.title === 'string') await tx.objectStore('productivityTasks').put(t);
  }
  for (const ev of calendarEvents) {
    if (ev?.id && typeof ev.title === 'string') await tx.objectStore('calendarEvents').put(ev);
  }
  for (const rem of reminders) {
    if (rem?.id && typeof rem.title === 'string') await tx.objectStore('reminders').put(rem);
  }
  for (const dl of deviceActionLogs) {
    if (dl?.id && typeof dl.action === 'string') await tx.objectStore('deviceLogs').put(dl);
  }
  for (const cr of coreRuns) {
    if (cr?.id && Array.isArray(cr.subtasks)) await tx.objectStore('coreRuns').put(cr);
  }
  for (const cal of coreActivityLogs) {
    if (cal?.id && typeof cal.action === 'string') await tx.objectStore('coreActivityLogs').put(cal);
  }
  if (data.settings && mode === 'replace') {
    await tx.objectStore('settings').put({ ...DEFAULT_SETTINGS, ...data.settings, id: 'user_settings' });
  }
  if (data.permissionPolicy && mode === 'replace') {
    await tx
      .objectStore('agentConfig')
      .put({ ...DEFAULT_PERMISSION_POLICY, ...data.permissionPolicy, id: 'agent_permissions' });
  }
  if (data.budgetConfig && mode === 'replace') {
    await tx
      .objectStore('budgetConfig')
      .put({ ...DEFAULT_BUDGET_CONFIG, ...data.budgetConfig, id: 'budget_config' });
  }
  if (data.specialistConfigs && mode === 'replace') {
    for (const sc of Object.values(data.specialistConfigs)) {
      if (sc?.id) await tx.objectStore('specialistConfigs').put(sc);
    }
  }

  await tx.done;

  return {
    counts: {
      conversations: conversations.length,
      documents: documents.length,
      memories: memories.length,
      folders: folders.length,
    },
  };
}

export async function clearAllLocalData(): Promise<void> {
  const db = await getDB();
  await Promise.all([
    db.clear('conversations'),
    db.clear('folders'),
    db.clear('documents'),
    db.clear('memories'),
    db.clear('usageLogs'),
    db.clear('settings'),
    db.clear('researchReports'),
    db.clear('multimodalAnalyses'),
    db.clear('agentWorkflows'),
    db.clear('productivityTasks'),
    db.clear('calendarEvents'),
    db.clear('reminders'),
    db.clear('agentConfig'),
    db.clear('deviceLogs'),
    db.clear('coreRuns'),
    db.clear('coreActivityLogs'),
    db.clear('budgetConfig'),
    db.clear('responseCache'),
    db.clear('specialistConfigs'),
    db.clear('diagnosticReports'),
  ]);
}
