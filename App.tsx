import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  BookmarkPlus,
  Download,
  FileText,
  Globe,
  Keyboard,
  Menu,
  Mic,
  MicOff,
  Moon,
  Plus,
  Radio,
  Square,
  Sun,
  X,
} from 'lucide-react';
import { BottomNavBar, type BottomNavTab } from './components/BottomNavBar';
import { BrandMark } from './components/BrandMark';
import { HomeScreen } from './components/HomeScreen';
import { OfflineIndicator } from './components/OfflineIndicator';
import { Sidebar } from './components/Sidebar';
import { TaskPlanBar } from './components/TaskPlanBar';
import { useVoice } from './hooks/useVoice';

const AgentControlView = lazy(() =>
  import('./components/AgentControlView').then((m) => ({ default: m.AgentControlView }))
);
const AttachmentBottomSheet = lazy(() =>
  import('./components/AttachmentBottomSheet').then((m) => ({
    default: m.AttachmentBottomSheet,
  }))
);
const DeepResearchView = lazy(() =>
  import('./components/DeepResearchView').then((m) => ({ default: m.DeepResearchView }))
);
const DocumentsView = lazy(() =>
  import('./components/DocumentsView').then((m) => ({ default: m.DocumentsView }))
);
const JarvisCoreView = lazy(() =>
  import('./components/JarvisCoreView').then((m) => ({ default: m.JarvisCoreView }))
);
const KnowledgeVaultView = lazy(() =>
  import('./components/KnowledgeVaultView').then((m) => ({ default: m.KnowledgeVaultView }))
);
const LiveVisionModal = lazy(() =>
  import('./components/LiveVisionModal').then((m) => ({ default: m.LiveVisionModal }))
);
const LocalMemoryModal = lazy(() =>
  import('./components/LocalMemoryModal').then((m) => ({ default: m.LocalMemoryModal }))
);
const MemoryView = lazy(() =>
  import('./components/MemoryView').then((m) => ({ default: m.MemoryView }))
);
const MessageItem = lazy(() =>
  import('./components/MessageItem').then((m) => ({ default: m.MessageItem }))
);
const MultimodalView = lazy(() =>
  import('./components/MultimodalView').then((m) => ({ default: m.MultimodalView }))
);
const ProductivityView = lazy(() =>
  import('./components/ProductivityView').then((m) => ({ default: m.ProductivityView }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const ShortcutsModal = lazy(() =>
  import('./components/ShortcutsModal').then((m) => ({ default: m.ShortcutsModal }))
);
const VoiceStudioView = lazy(() =>
  import('./components/VoiceStudioView').then((m) => ({ default: m.VoiceStudioView }))
);
import {
  agentRunner,
  buildWorkflowCompletionReport,
  createWorkflowFromObjective,
  type AgentRuntimeContext,
} from './services/agentRunner';
import {
  LOCAL_HISTORY_MESSAGE_LIMIT,
  estimateContextTokens,
  fetchUrlViaServer,
  generateConversationTitle,
  selectRelevantMemories,
  streamChatCompletion,
  transcribeAudioFile,
  type PendingToolCall,
} from './services/aiClient';
import { estimateUsageCostUsd } from './services/budgetAndCache';
import {
  findCalendarConflicts,
  openAuthorizedUrl,
  suggestFreeSlotsForDate,
  triggerDeviceNotification,
} from './services/deviceBridge';
import { runSystemDiagnostics } from './services/diagnostics';
import {
  conversationToMarkdown,
  conversationToPlainText,
  exportAsMarkdown,
  exportAsPDF,
  exportAsPlainText,
  triggerFileDownload,
} from './services/exporter';
import { formatFileSize, processUploadedFile } from './services/fileProcessor';
import { jarvisCore, type CoreRuntimeContext } from './services/jarvisCore';
import {
  addPinnedFact,
  addSavedNote,
  clearAllLocalMemoryData,
  deletePinnedFact,
  deleteSavedNote,
  deriveNoteTag,
  deriveNoteTitle,
  exportLocalMemoryAsJson,
  getPinnedFacts,
  getSavedNotes,
  recordPinnedFactsUsage,
  subscribeLocalMemoryChanges,
  togglePinnedFact,
  type PinnedFact,
  type SavedNote,
} from './services/memoryService';
import {
  initKnowledgeVault,
  readVaultDocumentPages,
  retrieveVaultExcerptsForPrompt,
  searchVaultChunks,
} from './services/knowledgeVault';
import type {
  VaultDepartmentId,
  VaultPromptExcerpt,
  VaultStorageStats,
} from './types/knowledgeVault';
import { mergeSpecialistConfigs } from './services/specialistAgents';
import {
  appendCoreActivityLog as dbAppendCoreActivityLog,
  appendDeviceLog as dbAppendDeviceLog,
  appendUsageLog,
  clearAllLocalData,
  clearCoreActivityLogs as dbClearCoreActivityLogs,
  clearDeviceLogs as dbClearDeviceLogs,
  clearResponseCache as dbClearResponseCache,
  clearUsageLogs,
  deleteAgentWorkflow as dbDeleteAgentWorkflow,
  deleteCalendarEvent as dbDeleteCalendarEvent,
  deleteConversation as dbDeleteConversation,
  deleteCoreRun as dbDeleteCoreRun,
  deleteDocument as dbDeleteDocument,
  deleteFolder as dbDeleteFolder,
  deleteMemory as dbDeleteMemory,
  deleteMultimodalSession as dbDeleteMultimodalSession,
  deleteProductivityTask as dbDeleteProductivityTask,
  deleteReminder as dbDeleteReminder,
  deleteResearchReport as dbDeleteResearchReport,
  exportFullBackup,
  getAllAgentWorkflows,
  getAllCachedResponses,
  getAllCalendarEvents,
  getAllConversations,
  getAllCoreActivityLogs,
  getAllCoreRuns,
  getAllDeviceLogs,
  getAllDiagnosticReports,
  getAllDocuments,
  getAllFolders,
  getAllMemories,
  getAllMultimodalSessions,
  getAllProductivityTasks,
  getAllReminders,
  getAllResearchReports,
  getAllSpecialistConfigs,
  getAllUsageLogs,
  getBudgetConfig,
  getPermissionPolicy,
  getSettings,
  restoreFullBackup,
  saveAgentWorkflow as dbSaveAgentWorkflow,
  saveBudgetConfig as dbSaveBudgetConfig,
  saveCalendarEvent as dbSaveCalendarEvent,
  saveConversation as dbSaveConversation,
  saveCoreRun as dbSaveCoreRun,
  saveDiagnosticReport as dbSaveDiagnosticReport,
  saveDocument as dbSaveDocument,
  saveFolder as dbSaveFolder,
  saveMemory as dbSaveMemory,
  saveMultimodalSession as dbSaveMultimodalSession,
  savePermissionPolicy as dbSavePermissionPolicy,
  saveProductivityTask as dbSaveProductivityTask,
  saveReminder as dbSaveReminder,
  saveResearchReport as dbSaveResearchReport,
  saveSettings as dbSaveSettings,
  saveSpecialistConfig as dbSaveSpecialistConfig,
} from './services/storage';
import {
  DEFAULT_BUDGET_CONFIG,
  DEFAULT_PERMISSION_POLICY,
  DEFAULT_SETTINGS,
  type ActiveView,
  type AgentPermissionPolicy,
  type AgentWorkflow,
  type Attachment,
  type BudgetConfig,
  type CachedResponseEntry,
  type CalendarEvent,
  type ChatMessage,
  type Conversation,
  type CoreActivityLog,
  type CoreOrchestrationRun,
  type DeviceActionLog,
  type DiagnosticReport,
  type Folder,
  type IntelligenceMode,
  type MemoryCategory,
  type MemoryItem,
  type MultimodalSession,
  type ProductivityTask,
  type ReminderItem,
  type ResearchReport,
  type SavedDocument,
  type SpecialistAgentConfig,
  type SpecialistAgentId,
  type TaskStep,
  type ToolAction,
  type UsageLog,
  type UserSettings,
} from './types';

interface PendingContinuationState {
  conversationId: string;
  assistantMessageId: string;
  history: unknown[];
  modelContent: unknown;
  calls: Array<{
    actionId: string;
    callId?: string;
    name: string;
    args: Record<string, unknown>;
    resolved: boolean;
    response?: Record<string, unknown>;
  }>;
}

export default function App() {
  const [hydrated, setHydrated] = useState(false);
  const [activeView, setActiveView] = useState<ActiveView>('chat');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [documents, setDocuments] = useState<SavedDocument[]>([]);
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [researchReports, setResearchReports] = useState<ResearchReport[]>([]);
  const [multimodalAnalyses, setMultimodalAnalyses] = useState<MultimodalSession[]>([]);
  const [agentWorkflows, setAgentWorkflows] = useState<AgentWorkflow[]>([]);
  const [productivityTasks, setProductivityTasks] = useState<ProductivityTask[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [permissions, setPermissions] = useState<AgentPermissionPolicy>(DEFAULT_PERMISSION_POLICY);
  const [deviceLogs, setDeviceLogs] = useState<DeviceActionLog[]>([]);
  const [coreRuns, setCoreRuns] = useState<CoreOrchestrationRun[]>([]);
  const [coreActivityLogs, setCoreActivityLogs] = useState<CoreActivityLog[]>([]);
  const [budgetConfig, setBudgetConfig] = useState<BudgetConfig>(DEFAULT_BUDGET_CONFIG);
  const [specialistConfigs, setSpecialistConfigs] = useState<
    Record<SpecialistAgentId, SpecialistAgentConfig>
  >(() => mergeSpecialistConfigs({}));
  const [cachedResponses, setCachedResponses] = useState<CachedResponseEntry[]>([]);
  const [diagnosticReports, setDiagnosticReports] = useState<DiagnosticReport[]>([]);
  const [pendingResearchTopic, setPendingResearchTopic] = useState('');
  const [usageLogs, setUsageLogs] = useState<UsageLog[]>([]);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [serverHasApiKey, setServerHasApiKey] = useState<boolean | null>(null);

  // Composer state
  const [inputText, setInputText] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [pendingContinuation, setPendingContinuation] =
    useState<PendingContinuationState | null>(null);

  // Cost warning modal
  const [costWarning, setCostWarning] = useState<{
    estimatedTokens: number;
    onConfirm: () => void;
  } | null>(null);

  // Save as Document modal
  const [saveDocModal, setSaveDocModal] = useState<{
    title: string;
    content: string;
    sourceConversationId?: string;
    folderId: string | null;
  } | null>(null);

  // Chat header export menu, local memory modal & keyboard shortcuts modal
  const [showHeaderExport, setShowHeaderExport] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [shortcutNotice, setShortcutNotice] = useState<string | null>(null);
  const [pinnedFacts, setPinnedFacts] = useState<PinnedFact[]>(() => getPinnedFacts());
  const [savedNotes, setSavedNotes] = useState<SavedNote[]>(() => getSavedNotes());
  const [localMemoryModalOpen, setLocalMemoryModalOpen] = useState(false);
  const [localMemoryModalTab, setLocalMemoryModalTab] = useState<'pinned' | 'notes'>('pinned');
  const [attachSheetOpen, setAttachSheetOpen] = useState(false);
  const [vaultStats, setVaultStats] = useState<VaultStorageStats | null>(null);
  const [liveVisionModalOpen, setLiveVisionModalOpen] = useState(false);

  useEffect(() => {
    return subscribeLocalMemoryChanges(() => {
      setPinnedFacts(getPinnedFacts());
      setSavedNotes(getSavedNotes());
    });
  }, []);

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const filesInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Live refs for asynchronous background agent workflows
  const workflowsRef = useRef(agentWorkflows);
  workflowsRef.current = agentWorkflows;
  const tasksRef = useRef(productivityTasks);
  tasksRef.current = productivityTasks;
  const eventsRef = useRef(calendarEvents);
  eventsRef.current = calendarEvents;
  const remindersRef = useRef(reminders);
  remindersRef.current = reminders;
  const permissionsRef = useRef(permissions);
  permissionsRef.current = permissions;
  const memoriesRef = useRef(memories);
  memoriesRef.current = memories;
  const docsRef = useRef(documents);
  docsRef.current = documents;
  const reportsRef = useRef(researchReports);
  reportsRef.current = researchReports;
  const convsRef = useRef(conversations);
  convsRef.current = conversations;
  const coreRunsRef = useRef(coreRuns);
  coreRunsRef.current = coreRuns;
  const budgetConfigRef = useRef(budgetConfig);
  budgetConfigRef.current = budgetConfig;
  const specialistConfigsRef = useRef(specialistConfigs);
  specialistConfigsRef.current = specialistConfigs;
  const usageLogsRef = useRef(usageLogs);
  usageLogsRef.current = usageLogs;

  const activeViewRef = useRef(activeView);
  activeViewRef.current = activeView;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const isStreamingRef = useRef(isStreaming);
  isStreamingRef.current = isStreaming;
  const pendingContRef = useRef(pendingContinuation);
  pendingContRef.current = pendingContinuation;
  const lastTurnWasVoiceRef = useRef(false);
  const voiceSendHandlerRef = useRef<((prompt: string, fromVoice?: boolean) => Promise<void>) | null>(
    null
  );
  const voiceStartRef = useRef<(() => Promise<void>) | null>(null);
  const voiceSpeakRef = useRef<((text: string, msgId?: string) => Promise<void>) | null>(null);

  const isMac = useMemo(
    () =>
      typeof navigator !== 'undefined' &&
      /mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent),
    []
  );

  // Load persisted data from IndexedDB on startup
  useEffect(() => {
    let mounted = true;
    async function hydrate() {
      try {
        const [
          convs,
          flds,
          docs,
          mems,
          reports,
          mmSessions,
          wfs,
          tasks,
          evts,
          rems,
          permPolicy,
          dLogs,
          logs,
          userSettings,
          cRuns,
          cActLogs,
          bConfig,
          specConfigs,
          cachedResps,
          diagReps,
        ] = await Promise.all([
          getAllConversations(),
          getAllFolders(),
          getAllDocuments(),
          getAllMemories(),
          getAllResearchReports(),
          getAllMultimodalSessions(),
          getAllAgentWorkflows(),
          getAllProductivityTasks(),
          getAllCalendarEvents(),
          getAllReminders(),
          getPermissionPolicy(),
          getAllDeviceLogs(),
          getAllUsageLogs(),
          getSettings(),
          getAllCoreRuns(),
          getAllCoreActivityLogs(),
          getBudgetConfig(),
          getAllSpecialistConfigs(),
          getAllCachedResponses(),
          getAllDiagnosticReports(),
        ]);
        if (!mounted) return;
        setConversations(convs);
        setFolders(flds);
        setDocuments(docs);
        setMemories(mems);
        setResearchReports(reports);
        setMultimodalAnalyses(mmSessions);
        // If browser refreshed mid-running workflow, mark any orphaned "running" workflow as "paused" cleanly
        const normalizedWfs = wfs.map((w) =>
          w.status === 'running'
            ? {
                ...w,
                status: 'paused' as const,
                steps: w.steps.map((s) =>
                  s.status === 'in_progress' ? { ...s, status: 'pending' as const } : s
                ),
              }
            : w
        );
        setAgentWorkflows(normalizedWfs);
        const normalizedCoreRuns = cRuns.map((r) =>
          r.status === 'running'
            ? {
                ...r,
                status: 'paused' as const,
                subtasks: r.subtasks.map((s) =>
                  s.status === 'in_progress' ? { ...s, status: 'pending' as const } : s
                ),
              }
            : r
        );
        setCoreRuns(normalizedCoreRuns);
        setCoreActivityLogs(cActLogs);
        setBudgetConfig(bConfig);
        setSpecialistConfigs(mergeSpecialistConfigs(specConfigs));
        setCachedResponses(cachedResps);
        setDiagnosticReports(diagReps);
        setProductivityTasks(tasks);
        setCalendarEvents(evts);
        setReminders(rems);
        setPermissions(permPolicy);
        setDeviceLogs(dLogs);
        setUsageLogs(logs);
        setSettings(userSettings);
      } finally {
        if (mounted) setHydrated(true);
      }

      try {
        const res = await fetch('/api/health');
        if (res.ok) {
          const data = (await res.json()) as { hasApiKey?: boolean };
          if (mounted) setServerHasApiKey(Boolean(data.hasApiKey));
        }
      } catch {
        if (mounted) setServerHasApiKey(null);
      }

      void initKnowledgeVault()
        .then((res) => {
          if (mounted) setVaultStats(res.stats);
        })
        .catch(() => {
          // Offline Knowledge Vault initializes lazily when opened if needed
        });
    }
    hydrate();
    return () => {
      mounted = false;
    };
  }, []);

  // Sync Tailwind dark class & theme-color meta tag
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', settings.theme === 'dark' ? '#0b0f17' : '#f8fafc');
    }
  }, [settings.theme]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  // Voice hook
  const handleTranscriptFinal = useCallback((chunk: string) => {
    const cleaned = chunk.trim();
    setInterimTranscript('');
    if (!cleaned) return;

    if (activeViewRef.current === 'voice') {
      void voiceSendHandlerRef.current?.(cleaned, true);
      return;
    }
    setInputText((prev) => (prev ? `${prev.trim()} ${cleaned}` : cleaned));
  }, []);

  const handleWakePhraseDetected = useCallback((inlineCommand?: string) => {
    setActiveView('voice');
    if (inlineCommand && inlineCommand.trim()) {
      void voiceSendHandlerRef.current?.(inlineCommand.trim(), true);
    }
  }, []);

  const handleSpeechFinishedNatural = useCallback(() => {
    if (
      activeViewRef.current === 'voice' &&
      settingsRef.current.voiceEnabled &&
      settingsRef.current.voiceContinuousMode &&
      !pendingContRef.current &&
      !isStreamingRef.current
    ) {
      window.setTimeout(() => {
        if (
          activeViewRef.current === 'voice' &&
          settingsRef.current.voiceContinuousMode &&
          !pendingContRef.current &&
          !isStreamingRef.current
        ) {
          void voiceStartRef.current?.();
        }
      }, 360);
    }
  }, []);

  const voice = useVoice({
    voiceEnabled: settings.voiceEnabled,
    sttLang: settings.sttLang,
    ttsRate: settings.ttsRate,
    ttsVoiceURI: settings.ttsVoiceURI,
    voiceEngine: settings.voiceEngine,
    voiceGeminiName: settings.voiceGeminiName,
    wakeWordEnabled: settings.voiceWakeWordEnabled,
    wakeWordAllowedNow: activeView === 'voice',
    interruptOnSpeak: settings.voiceInterruptOnSpeak,
    isProcessing: isStreaming,
    onTranscriptFinal: handleTranscriptFinal,
    onTranscriptInterim: setInterimTranscript,
    onWakePhraseDetected: handleWakePhraseDetected,
    onSpeechFinishedNatural: handleSpeechFinishedNatural,
  });

  voiceStartRef.current = voice.startListening;
  voiceSpeakRef.current = voice.speak;

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: isStreaming ? 'auto' : 'smooth' });
  }, [activeConversation?.messages.length, isStreaming]);

  const updateSettings = useCallback(async (partial: Partial<UserSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial, id: 'user_settings' as const };
      void dbSaveSettings(next);
      return next;
    });
  }, []);

  const persistConversation = useCallback(async (conv: Conversation) => {
    setConversations((prev) => {
      const exists = prev.some((c) => c.id === conv.id);
      const next = exists ? prev.map((c) => (c.id === conv.id ? conv : c)) : [conv, ...prev];
      return next.sort((a, b) => b.updatedAt - a.updatedAt);
    });
    await dbSaveConversation(conv);
  }, []);

  const createNewConversation = useCallback((): Conversation => {
    const now = Date.now();
    const conv: Conversation = {
      id: `conv_${now}_${Math.random().toString(36).slice(2, 7)}`,
      title: 'New Conversation',
      folderId: null,
      isFavorite: false,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
      messages: [],
      taskPlan: [],
      totalTokens: 0,
    };
    return conv;
  }, []);

  const handleNewChat = useCallback(() => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
    }
    setPendingContinuation(null);
    setActiveConversationId(null);
    setActiveView('chat');
    setInputText('');
    setAttachments([]);
  }, [isStreaming]);

  useEffect(() => {
    if (!shortcutNotice) return;
    const timer = setTimeout(() => setShortcutNotice(null), 3200);
    return () => clearTimeout(timer);
  }, [shortcutNotice]);

  // Productivity & Agent CRUD callbacks
  const handleSaveTask = useCallback(async (task: ProductivityTask) => {
    setProductivityTasks((prev) => {
      const exists = prev.some((t) => t.id === task.id);
      const next = exists ? prev.map((t) => (t.id === task.id ? task : t)) : [task, ...prev];
      tasksRef.current = next;
      return next;
    });
    await dbSaveProductivityTask(task);
  }, []);

  const handleDeleteTask = useCallback(async (id: string) => {
    await dbDeleteProductivityTask(id);
    setProductivityTasks((prev) => {
      const next = prev.filter((t) => t.id !== id);
      tasksRef.current = next;
      return next;
    });
  }, []);

  const handleSaveEvent = useCallback(async (ev: CalendarEvent) => {
    setCalendarEvents((prev) => {
      const exists = prev.some((e) => e.id === ev.id);
      const next = (exists ? prev.map((e) => (e.id === ev.id ? ev : e)) : [...prev, ev]).sort(
        (a, b) => a.startAt - b.startAt
      );
      eventsRef.current = next;
      return next;
    });
    await dbSaveCalendarEvent(ev);
  }, []);

  const handleDeleteEvent = useCallback(async (id: string) => {
    await dbDeleteCalendarEvent(id);
    setCalendarEvents((prev) => {
      const next = prev.filter((e) => e.id !== id);
      eventsRef.current = next;
      return next;
    });
  }, []);

  const handleSaveReminder = useCallback(async (rem: ReminderItem) => {
    setReminders((prev) => {
      const exists = prev.some((r) => r.id === rem.id);
      const next = (exists ? prev.map((r) => (r.id === rem.id ? rem : r)) : [...prev, rem]).sort(
        (a, b) => a.triggerAt - b.triggerAt
      );
      remindersRef.current = next;
      return next;
    });
    await dbSaveReminder(rem);
  }, []);

  const handleDeleteReminder = useCallback(async (id: string) => {
    await dbDeleteReminder(id);
    setReminders((prev) => {
      const next = prev.filter((r) => r.id !== id);
      remindersRef.current = next;
      return next;
    });
  }, []);

  const handleSaveWorkflow = useCallback(async (wf: AgentWorkflow) => {
    setAgentWorkflows((prev) => {
      const exists = prev.some((w) => w.id === wf.id);
      const next = (exists ? prev.map((w) => (w.id === wf.id ? wf : w)) : [wf, ...prev]).sort(
        (a, b) => b.updatedAt - a.updatedAt
      );
      workflowsRef.current = next;
      return next;
    });
    await dbSaveAgentWorkflow(wf);
  }, []);

  const handleAppendDeviceLog = useCallback(async (entry: DeviceActionLog) => {
    setDeviceLogs((prev) => [entry, ...prev].slice(0, 200));
    await dbAppendDeviceLog(entry);
  }, []);

  const handleSaveDocDirect = useCallback(async (doc: SavedDocument) => {
    await dbSaveDocument(doc);
    setDocuments((prev) => {
      const exists = prev.some((d) => d.id === doc.id);
      const next = (exists ? prev.map((d) => (d.id === doc.id ? doc : d)) : [doc, ...prev]).sort(
        (a, b) => b.updatedAt - a.updatedAt
      );
      docsRef.current = next;
      return next;
    });
  }, []);

  const handleRecordUsageDirect = useCallback((log: UsageLog) => {
    void appendUsageLog(log);
    setUsageLogs((prev) => [log, ...prev]);
  }, []);

  const agentRuntimeContext: AgentRuntimeContext = useMemo(
    () => ({
      getWorkflow: (id) => workflowsRef.current.find((w) => w.id === id),
      saveWorkflow: handleSaveWorkflow,
      getPermissions: () => permissionsRef.current,
      getMemories: () => memoriesRef.current,
      getDocuments: () => docsRef.current,
      getResearchReports: () => reportsRef.current,
      getConversations: () => convsRef.current,
      getTasks: () => tasksRef.current,
      getEvents: () => eventsRef.current,
      createTask: handleSaveTask,
      createEvent: handleSaveEvent,
      createReminder: handleSaveReminder,
      saveDocument: handleSaveDocDirect,
      appendDeviceLog: handleAppendDeviceLog,
      recordUsage: handleRecordUsageDirect,
      notifyUser: (title, body) => setShortcutNotice(`${title}: ${body}`),
    }),
    [
      handleAppendDeviceLog,
      handleRecordUsageDirect,
      handleSaveDocDirect,
      handleSaveEvent,
      handleSaveReminder,
      handleSaveTask,
      handleSaveWorkflow,
    ]
  );

  const handleSaveCoreRun = useCallback(async (run: CoreOrchestrationRun) => {
    setCoreRuns((prev) => {
      const exists = prev.some((r) => r.id === run.id);
      const next = (exists ? prev.map((r) => (r.id === run.id ? run : r)) : [run, ...prev]).sort(
        (a, b) => b.updatedAt - a.updatedAt
      );
      coreRunsRef.current = next;
      return next;
    });
    await dbSaveCoreRun(run);
  }, []);

  const handleAppendCoreActivityLog = useCallback(async (entry: CoreActivityLog) => {
    setCoreActivityLogs((prev) => [entry, ...prev].slice(0, 300));
    await dbAppendCoreActivityLog(entry);
  }, []);

  const handleUpdateBudget = useCallback(async (next: BudgetConfig) => {
    setBudgetConfig(next);
    budgetConfigRef.current = next;
    await dbSaveBudgetConfig(next);
  }, []);

  const handleUpdateSpecialistConfig = useCallback(async (config: SpecialistAgentConfig) => {
    setSpecialistConfigs((prev) => {
      const next = { ...prev, [config.id]: config };
      specialistConfigsRef.current = next;
      return next;
    });
    await dbSaveSpecialistConfig(config);
  }, []);

  const coreRuntimeContext: CoreRuntimeContext = useMemo(
    () => ({
      getRun: (id) => coreRunsRef.current.find((r) => r.id === id),
      saveRun: handleSaveCoreRun,
      getPermissions: () => permissionsRef.current,
      getBudgetConfig: () => budgetConfigRef.current,
      getSpecialistConfigs: () => specialistConfigsRef.current,
      getUsageLogs: () => usageLogsRef.current,
      getMemories: () => memoriesRef.current,
      getDocuments: () => docsRef.current,
      getResearchReports: () => reportsRef.current,
      getConversations: () => convsRef.current,
      getCoreRuns: () => coreRunsRef.current,
      getTasks: () => tasksRef.current,
      getEvents: () => eventsRef.current,
      createTask: handleSaveTask,
      createEvent: handleSaveEvent,
      createReminder: handleSaveReminder,
      saveDocument: handleSaveDocDirect,
      appendDeviceLog: handleAppendDeviceLog,
      appendActivityLog: handleAppendCoreActivityLog,
      recordUsage: handleRecordUsageDirect,
      notifyUser: (title, body) => setShortcutNotice(`${title}: ${body}`),
    }),
    [
      handleAppendCoreActivityLog,
      handleAppendDeviceLog,
      handleRecordUsageDirect,
      handleSaveCoreRun,
      handleSaveDocDirect,
      handleSaveEvent,
      handleSaveReminder,
      handleSaveTask,
    ]
  );

  // Active-session reminder & deadline notification watcher (checks every 20 seconds)
  useEffect(() => {
    if (!hydrated) return;
    const checkReminders = () => {
      const nowTs = Date.now();
      for (const rem of remindersRef.current) {
        if (rem.completed || rem.triggerAt > nowTs) continue;
        // Skip if already notified within the last 10 minutes
        if (rem.notifiedAt && nowTs - rem.notifiedAt < 10 * 60 * 1000) continue;

        setShortcutNotice(`Reminder: ${rem.title}`);
        if (permissionsRef.current.allowNotifications) {
          triggerDeviceNotification('JARVIS ZERO Reminder', rem.title);
        }

        if (rem.recurrence !== 'none') {
          const nextDate = new Date(rem.triggerAt);
          if (rem.recurrence === 'daily') nextDate.setDate(nextDate.getDate() + 1);
          else if (rem.recurrence === 'weekly') nextDate.setDate(nextDate.getDate() + 7);
          else if (rem.recurrence === 'monthly') nextDate.setMonth(nextDate.getMonth() + 1);
          while (nextDate.getTime() <= nowTs) {
            if (rem.recurrence === 'daily') nextDate.setDate(nextDate.getDate() + 1);
            else if (rem.recurrence === 'weekly') nextDate.setDate(nextDate.getDate() + 7);
            else nextDate.setMonth(nextDate.getMonth() + 1);
          }
          void handleSaveReminder({
            ...rem,
            triggerAt: nextDate.getTime(),
            notifiedAt: nowTs,
            updatedAt: nowTs,
          });
        } else {
          void handleSaveReminder({
            ...rem,
            notifiedAt: nowTs,
            updatedAt: nowTs,
          });
        }
      }
    };
    checkReminders();
    const timer = setInterval(checkReminders, 20000);
    return () => clearInterval(timer);
  }, [hydrated, handleSaveReminder]);

  // Helper to update a specific conversation in state + IndexedDB
  const mutateConversation = useCallback(
    (convId: string, updater: (prev: Conversation) => Conversation) => {
      setConversations((prev) => {
        let updated: Conversation | null = null;
        const next = prev.map((c) => {
          if (c.id !== convId) return c;
          updated = updater(c);
          return updated;
        });
        if (updated) void dbSaveConversation(updated);
        return next.sort((a, b) => b.updatedAt - a.updatedAt);
      });
    },
    []
  );

  // Execute safe local tools & collect permission-gated tools
  const handlePendingToolCalls = useCallback(
    async (
      convId: string,
      assistantMsgId: string,
      history: unknown[],
      modelContent: unknown,
      functionCalls: PendingToolCall[],
      memoriesSnapshot: MemoryItem[],
      docsSnapshot: SavedDocument[],
      convsSnapshot: Conversation[],
      settingsSnapshot: UserSettings
    ) => {
      const actionsToAdd: ToolAction[] = [];
      const continuationCalls: PendingContinuationState['calls'] = [];

      for (const fc of functionCalls) {
        const actionId = fc.id || `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

        if (fc.name === 'create_task_plan') {
          const rawSteps = Array.isArray(fc.args.steps)
            ? (fc.args.steps as Array<{ title?: string; status?: string }>)
            : [];
          const newSteps: TaskStep[] = rawSteps.map((s, idx) => ({
            id: `step_${Date.now()}_${idx}`,
            title: String(s.title || `Step ${idx + 1}`),
            status: s.status === 'in_progress' ? 'in_progress' : 'pending',
          }));
          mutateConversation(convId, (c) => ({
            ...c,
            taskPlan: newSteps,
            updatedAt: Date.now(),
          }));
          actionsToAdd.push({
            id: actionId,
            name: fc.name,
            args: fc.args,
            status: 'executed',
            requiresPermission: false,
            description: `Created a ${newSteps.length}-step task plan.`,
            result: newSteps.map((s, i) => `${i + 1}. ${s.title}`).join('\n'),
          });
          continuationCalls.push({
            actionId,
            callId: fc.id,
            name: fc.name,
            args: fc.args,
            resolved: true,
            response: { success: true, stepsCount: newSteps.length },
          });
        } else if (fc.name === 'update_task_step') {
          const stepIndex = Number(fc.args.stepIndex ?? 0);
          const status = (fc.args.status as TaskStep['status']) || 'completed';
          const note = fc.args.note ? String(fc.args.note) : undefined;
          mutateConversation(convId, (c) => ({
            ...c,
            taskPlan: c.taskPlan.map((step, idx) =>
              idx === stepIndex ? { ...step, status, note } : step
            ),
            updatedAt: Date.now(),
          }));
          actionsToAdd.push({
            id: actionId,
            name: fc.name,
            args: fc.args,
            status: 'executed',
            requiresPermission: false,
            description: `Updated step ${stepIndex + 1} to "${status}".`,
          });
          continuationCalls.push({
            actionId,
            callId: fc.id,
            name: fc.name,
            args: fc.args,
            resolved: true,
            response: { success: true, stepIndex, status },
          });
        } else if (fc.name === 'search_workspace') {
          const query = String(fc.args.query ?? '').toLowerCase();
          const matchedDocs = docsSnapshot
            .filter(
              (d) =>
                d.title.toLowerCase().includes(query) ||
                d.content.toLowerCase().includes(query)
            )
            .slice(0, 5)
            .map((d) => ({
              title: d.title,
              excerpt: d.content.slice(0, 300),
            }));
          const matchedConvs = convsSnapshot
            .filter(
              (c) =>
                c.title.toLowerCase().includes(query) ||
                c.messages.some((m) => m.content.toLowerCase().includes(query))
            )
            .slice(0, 5)
            .map((c) => ({
              title: c.title,
              updatedAt: new Date(c.updatedAt).toLocaleDateString(),
            }));
          const matchedResearch = researchReports
            .filter(
              (r) =>
                r.topic.toLowerCase().includes(query) ||
                r.reportMarkdown.toLowerCase().includes(query)
            )
            .slice(0, 4)
            .map((r) => ({
              topic: r.topic,
              excerpt: r.reportMarkdown.slice(0, 300),
            }));

          const summaryText = `Found ${matchedDocs.length} document(s), ${matchedResearch.length} research report(s), and ${matchedConvs.length} conversation(s) matching "${query}".`;
          actionsToAdd.push({
            id: actionId,
            name: fc.name,
            args: fc.args,
            status: 'executed',
            requiresPermission: false,
            description: `Searched workspace for "${query}".`,
            result: summaryText,
          });
          continuationCalls.push({
            actionId,
            callId: fc.id,
            name: fc.name,
            args: fc.args,
            resolved: true,
            response: {
              documents: matchedDocs,
              researchReports: matchedResearch,
              conversations: matchedConvs,
            },
          });
        } else if (fc.name === 'propose_save_memory') {
          const cat = String(fc.args.category ?? 'preference');
          const content = String(fc.args.content ?? '');
          actionsToAdd.push({
            id: actionId,
            name: fc.name,
            args: fc.args,
            status: 'pending_approval',
            requiresPermission: true,
            description: `Save [${cat}]: "${content}"`,
          });
          continuationCalls.push({
            actionId,
            callId: fc.id,
            name: fc.name,
            args: fc.args,
            resolved: false,
          });
        } else if (fc.name === 'propose_save_document') {
          const title = String(fc.args.title ?? 'Untitled Document');
          actionsToAdd.push({
            id: actionId,
            name: fc.name,
            args: fc.args,
            status: 'pending_approval',
            requiresPermission: true,
            description: `Save new document "${title}" to Saved Documents.`,
          });
          continuationCalls.push({
            actionId,
            callId: fc.id,
            name: fc.name,
            args: fc.args,
            resolved: false,
          });
        } else if (fc.name === 'fetch_url_content') {
          const url = String(fc.args.url ?? '');
          actionsToAdd.push({
            id: actionId,
            name: fc.name,
            args: fc.args,
            status: 'pending_approval',
            requiresPermission: true,
            description: `Allow fetching external webpage: ${url}`,
          });
          continuationCalls.push({
            actionId,
            callId: fc.id,
            name: fc.name,
            args: fc.args,
            resolved: false,
          });
        } else if (fc.name === 'create_productivity_task') {
          if (!permissionsRef.current.allowProductivityWrites) {
            actionsToAdd.push({
              id: actionId,
              name: fc.name,
              args: fc.args,
              status: 'failed',
              requiresPermission: false,
              description: 'Blocked by Agent Permission Policy (Productivity writes disabled).',
            });
            continuationCalls.push({
              actionId,
              callId: fc.id,
              name: fc.name,
              args: fc.args,
              resolved: true,
              response: { success: false, error: 'Productivity writes disabled in Permission Policy.' },
            });
          } else {
            const now = Date.now();
            const dueMs = fc.args.dueAtIso ? Date.parse(String(fc.args.dueAtIso)) : NaN;
            const pRaw = String(fc.args.priority ?? 'medium');
            const priority =
              pRaw === 'low' || pRaw === 'high' || pRaw === 'urgent' ? pRaw : 'medium';
            const task: ProductivityTask = {
              id: `task_${now}_${Math.random().toString(36).slice(2, 6)}`,
              title: String(fc.args.title ?? 'Untitled Task'),
              description: String(fc.args.description ?? ''),
              priority,
              status: 'todo',
              project: String(fc.args.project ?? 'Personal'),
              category: String(fc.args.category ?? 'General'),
              dueAt: Number.isFinite(dueMs) ? dueMs : null,
              completedAt: null,
              createdAt: now,
              updatedAt: now,
            };
            await handleSaveTask(task);
            actionsToAdd.push({
              id: actionId,
              name: fc.name,
              args: fc.args,
              status: 'executed',
              requiresPermission: false,
              description: `Created task "${task.title}" (${task.priority}).`,
              result: `Task saved in Planner (${task.project}).`,
            });
            continuationCalls.push({
              actionId,
              callId: fc.id,
              name: fc.name,
              args: fc.args,
              resolved: true,
              response: { success: true, taskId: task.id, title: task.title },
            });
          }
        } else if (fc.name === 'list_productivity_overview') {
          const scope = String(fc.args.scope ?? 'all');
          const now = Date.now();
          const openTasks = tasksRef.current.filter((t) => t.status !== 'completed');
          const overdue = openTasks.filter((t) => t.dueAt !== null && t.dueAt < now);
          const upcomingEvents = eventsRef.current.filter((e) => e.endAt >= now).slice(0, 10);
          const activeReminders = remindersRef.current.filter((r) => !r.completed).slice(0, 10);
          actionsToAdd.push({
            id: actionId,
            name: fc.name,
            args: fc.args,
            status: 'executed',
            requiresPermission: false,
            description: `Inspected local productivity overview (${scope}).`,
            result: `${openTasks.length} open task(s), ${upcomingEvents.length} upcoming event(s), ${activeReminders.length} active reminder(s).`,
          });
          continuationCalls.push({
            actionId,
            callId: fc.id,
            name: fc.name,
            args: fc.args,
            resolved: true,
            response: {
              openTasksCount: openTasks.length,
              overdueTasksCount: overdue.length,
              tasks: openTasks.slice(0, 10).map((t) => ({
                title: t.title,
                priority: t.priority,
                project: t.project,
                dueAt: t.dueAt ? new Date(t.dueAt).toISOString() : null,
              })),
              upcomingEvents: upcomingEvents.map((e) => ({
                title: e.title,
                startAt: new Date(e.startAt).toISOString(),
                endAt: new Date(e.endAt).toISOString(),
              })),
              activeReminders: activeReminders.map((r) => ({
                title: r.title,
                triggerAt: new Date(r.triggerAt).toISOString(),
                recurrence: r.recurrence,
              })),
            },
          });
        } else if (fc.name === 'check_calendar_conflicts') {
          const startMs = Date.parse(String(fc.args.startAtIso ?? ''));
          const endMs = Date.parse(String(fc.args.endAtIso ?? ''));
          const startAt = Number.isFinite(startMs) ? startMs : Date.now();
          const endAt = Number.isFinite(endMs) ? endMs : startAt + 3600000;
          const conflicts = findCalendarConflicts(eventsRef.current, startAt, endAt);
          const slots = suggestFreeSlotsForDate(eventsRef.current, startAt, 60);
          actionsToAdd.push({
            id: actionId,
            name: fc.name,
            args: fc.args,
            status: 'executed',
            requiresPermission: false,
            description: `Checked calendar availability (${conflicts.length} conflict(s)).`,
            result:
              conflicts.length > 0
                ? `Conflicts: ${conflicts.map((c) => c.title).join(', ')}`
                : 'No scheduling conflicts.',
          });
          continuationCalls.push({
            actionId,
            callId: fc.id,
            name: fc.name,
            args: fc.args,
            resolved: true,
            response: {
              hasConflict: conflicts.length > 0,
              conflicts: conflicts.map((c) => ({
                title: c.title,
                startAt: new Date(c.startAt).toISOString(),
                endAt: new Date(c.endAt).toISOString(),
              })),
              suggestedFreeSlots: slots,
            },
          });
        } else if (fc.name === 'propose_schedule_event') {
          const title = String(fc.args.title ?? 'Calendar Event');
          const startLabel = fc.args.startAtIso
            ? new Date(String(fc.args.startAtIso)).toLocaleString()
            : 'unspecified time';
          actionsToAdd.push({
            id: actionId,
            name: fc.name,
            args: fc.args,
            status: 'pending_approval',
            requiresPermission: true,
            description: `Schedule event "${title}" at ${startLabel}.`,
          });
          continuationCalls.push({
            actionId,
            callId: fc.id,
            name: fc.name,
            args: fc.args,
            resolved: false,
          });
        } else if (fc.name === 'create_reminder') {
          if (!permissionsRef.current.allowProductivityWrites) {
            actionsToAdd.push({
              id: actionId,
              name: fc.name,
              args: fc.args,
              status: 'failed',
              requiresPermission: false,
              description: 'Blocked by Agent Permission Policy.',
            });
            continuationCalls.push({
              actionId,
              callId: fc.id,
              name: fc.name,
              args: fc.args,
              resolved: true,
              response: { success: false, error: 'Productivity writes disabled.' },
            });
          } else {
            const now = Date.now();
            const trigMs = Date.parse(String(fc.args.triggerAtIso ?? ''));
            const triggerAt = Number.isFinite(trigMs) ? trigMs : now + 3600000;
            const recRaw = String(fc.args.recurrence ?? 'none');
            const recurrence =
              recRaw === 'daily' || recRaw === 'weekly' || recRaw === 'monthly'
                ? recRaw
                : 'none';
            const rem: ReminderItem = {
              id: `rem_${now}_${Math.random().toString(36).slice(2, 6)}`,
              title: String(fc.args.title ?? 'Reminder'),
              notes: String(fc.args.notes ?? ''),
              triggerAt,
              recurrence,
              completed: false,
              notifiedAt: null,
              createdAt: now,
              updatedAt: now,
            };
            await handleSaveReminder(rem);
            actionsToAdd.push({
              id: actionId,
              name: fc.name,
              args: fc.args,
              status: 'executed',
              requiresPermission: false,
              description: `Set ${recurrence} reminder "${rem.title}".`,
              result: `Scheduled for ${new Date(triggerAt).toLocaleString()}.`,
            });
            continuationCalls.push({
              actionId,
              callId: fc.id,
              name: fc.name,
              args: fc.args,
              resolved: true,
              response: { success: true, reminderId: rem.id },
            });
          }
        } else if (fc.name === 'propose_open_link') {
          const url = String(fc.args.url ?? '');
          actionsToAdd.push({
            id: actionId,
            name: fc.name,
            args: fc.args,
            status: 'pending_approval',
            requiresPermission: true,
            description: `Open external link: ${url}`,
          });
          continuationCalls.push({
            actionId,
            callId: fc.id,
            name: fc.name,
            args: fc.args,
            resolved: false,
          });
        } else if (fc.name === 'launch_agent_workflow') {
          const obj = String(fc.args.objective ?? fc.args.title ?? '');
          const autoStart = Boolean(fc.args.autoStart ?? false);
          const created = await createWorkflowFromObjective(obj, agentRuntimeContext);
          if (created.ok && created.workflow) {
            if (autoStart) {
              void agentRunner.runWorkflow(created.workflow.id, agentRuntimeContext);
            }
            actionsToAdd.push({
              id: actionId,
              name: fc.name,
              args: fc.args,
              status: 'executed',
              requiresPermission: false,
              description: `Created workflow "${created.workflow.title}" (${created.workflow.steps.length} steps).`,
              result: autoStart
                ? 'Started autonomous execution in Agent Hub.'
                : 'Ready in Agent Hub for review.',
            });
            continuationCalls.push({
              actionId,
              callId: fc.id,
              name: fc.name,
              args: fc.args,
              resolved: true,
              response: {
                success: true,
                workflowId: created.workflow.id,
                stepsCount: created.workflow.steps.length,
                status: autoStart ? 'running' : 'ready',
              },
            });
          } else {
            actionsToAdd.push({
              id: actionId,
              name: fc.name,
              args: fc.args,
              status: 'failed',
              requiresPermission: false,
              description: `Failed to plan workflow: ${created.error ?? 'Unknown error'}`,
            });
            continuationCalls.push({
              actionId,
              callId: fc.id,
              name: fc.name,
              args: fc.args,
              resolved: true,
              response: { success: false, error: created.error },
            });
          }
        } else if (fc.name === 'read_saved_document') {
          const query = String(fc.args.titleQuery ?? '').toLowerCase().trim();
          const latestKeyword = !query || query === 'latest' || query === 'recent';
          const matchedDoc = latestKeyword
            ? docsSnapshot[0]
            : docsSnapshot.find(
                (d) =>
                  d.title.toLowerCase().includes(query) ||
                  d.content.toLowerCase().includes(query)
              );
          if (matchedDoc) {
            actionsToAdd.push({
              id: actionId,
              name: fc.name,
              args: fc.args,
              status: 'executed',
              requiresPermission: false,
              description: `Loaded saved document "${matchedDoc.title}".`,
              result: `${matchedDoc.content.length} characters read.`,
            });
            continuationCalls.push({
              actionId,
              callId: fc.id,
              name: fc.name,
              args: fc.args,
              resolved: true,
              response: {
                found: true,
                title: matchedDoc.title,
                format: matchedDoc.format,
                updatedAt: new Date(matchedDoc.updatedAt).toLocaleDateString(),
                content: matchedDoc.content.slice(0, 12000),
              },
            });
          } else {
            actionsToAdd.push({
              id: actionId,
              name: fc.name,
              args: fc.args,
              status: 'executed',
              requiresPermission: false,
              description: `No saved document matched "${String(fc.args.titleQuery ?? '')}".`,
            });
            continuationCalls.push({
              actionId,
              callId: fc.id,
              name: fc.name,
              args: fc.args,
              resolved: true,
              response: {
                found: false,
                availableTitles: docsSnapshot.slice(0, 8).map((d) => d.title),
              },
            });
          }
        } else if (fc.name === 'search_knowledge_vault') {
          const query = String(fc.args.query ?? '').trim();
          const departmentId = fc.args.departmentId
            ? (String(fc.args.departmentId) as VaultDepartmentId)
            : undefined;
          const officialOnly = Boolean(fc.args.officialOnly);
          const hits = await searchVaultChunks({
            query,
            departmentId,
            officialOnly,
            limit: 5,
          });
          actionsToAdd.push({
            id: actionId,
            name: fc.name,
            args: fc.args,
            status: 'executed',
            requiresPermission: false,
            description: `Searched Knowledge Vault for "${query}".`,
            result: `Found ${hits.length} offline section(s).`,
          });
          continuationCalls.push({
            actionId,
            callId: fc.id,
            name: fc.name,
            args: fc.args,
            resolved: true,
            response: {
              hits: hits.map((h) => ({
                docId: h.chunk.docId,
                title: h.chunk.docTitle,
                departmentId: h.chunk.departmentId,
                authorityType: h.chunk.authorityType,
                subject: h.chunk.subject,
                pageStart: h.chunk.pageStart,
                pageEnd: h.chunk.pageEnd,
                heading: h.chunk.heading,
                excerpt: h.chunk.text.slice(0, 1200),
              })),
            },
          });
        } else if (fc.name === 'read_vault_pages') {
          const docId = String(fc.args.docId ?? fc.args.documentId ?? '').trim();
          const rawStart = fc.args.startPage ?? fc.args.pageStart;
          const rawEnd = fc.args.endPage ?? fc.args.pageEnd;
          const startPage =
            typeof rawStart === 'number' && Number.isFinite(rawStart)
              ? Math.max(1, Math.round(rawStart))
              : 1;
          const endPage =
            typeof rawEnd === 'number' && Number.isFinite(rawEnd)
              ? Math.max(startPage, Math.round(rawEnd))
              : startPage + 3;
          const chunks = await readVaultDocumentPages(docId, startPage, endPage);
          if (chunks.length > 0) {
            const first = chunks[0];
            actionsToAdd.push({
              id: actionId,
              name: fc.name,
              args: fc.args,
              status: 'executed',
              requiresPermission: false,
              description: `Read "${first.docTitle}" (pp. ${startPage}–${endPage}).`,
            });
            continuationCalls.push({
              actionId,
              callId: fc.id,
              name: fc.name,
              args: fc.args,
              resolved: true,
              response: {
                found: true,
                docId: first.docId,
                title: first.docTitle,
                authorityType: first.authorityType,
                pages: chunks.map((c) => ({
                  pageStart: c.pageStart,
                  pageEnd: c.pageEnd,
                  heading: c.heading,
                  text: c.text.slice(0, 1400),
                })),
              },
            });
          } else {
            actionsToAdd.push({
              id: actionId,
              name: fc.name,
              args: fc.args,
              status: 'failed',
              requiresPermission: false,
              description: `No pages found for Vault document "${docId}" (pp. ${startPage}–${endPage}).`,
            });
            continuationCalls.push({
              actionId,
              callId: fc.id,
              name: fc.name,
              args: fc.args,
              resolved: true,
              response: { found: false },
            });
          }
        } else if (fc.name === 'navigate_workspace_view') {
          const requestedView = String(fc.args.view ?? '') as ActiveView;
          const allowedViews: ActiveView[] = [
            'core',
            'chat',
            'voice',
            'agent',
            'productivity',
            'research',
            'multimodal',
            'documents',
            'memory',
            'vault',
            'settings',
          ];
          if (allowedViews.includes(requestedView)) {
            setActiveView(requestedView);
            actionsToAdd.push({
              id: actionId,
              name: fc.name,
              args: fc.args,
              status: 'executed',
              requiresPermission: false,
              description: `Opened "${requestedView}" workspace view.`,
            });
            continuationCalls.push({
              actionId,
              callId: fc.id,
              name: fc.name,
              args: fc.args,
              resolved: true,
              response: { success: true, navigatedTo: requestedView },
            });
          } else {
            actionsToAdd.push({
              id: actionId,
              name: fc.name,
              args: fc.args,
              status: 'failed',
              requiresPermission: false,
              description: `Unknown workspace view "${String(fc.args.view ?? '')}".`,
            });
            continuationCalls.push({
              actionId,
              callId: fc.id,
              name: fc.name,
              args: fc.args,
              resolved: true,
              response: { success: false, error: 'Unsupported view name.' },
            });
          }
        } else {
          actionsToAdd.push({
            id: actionId,
            name: fc.name,
            args: fc.args,
            status: 'failed',
            requiresPermission: false,
            description: `Unsupported tool "${fc.name}".`,
          });
          continuationCalls.push({
            actionId,
            callId: fc.id,
            name: fc.name,
            args: fc.args,
            resolved: true,
            response: { error: `Tool ${fc.name} is not available.` },
          });
        }
      }

      mutateConversation(convId, (c) => ({
        ...c,
        messages: c.messages.map((m) =>
          m.id === assistantMsgId
            ? { ...m, toolActions: [...(m.toolActions ?? []), ...actionsToAdd] }
            : m
        ),
        updatedAt: Date.now(),
      }));

      const allAutoResolved = continuationCalls.every((c) => c.resolved);
      if (!allAutoResolved) {
        setPendingContinuation({
          conversationId: convId,
          assistantMessageId: assistantMsgId,
          history,
          modelContent,
          calls: continuationCalls,
        });
        setIsStreaming(false);
        return;
      }

      // Immediately continue streaming with Gemini using tool responses
      const relevantMemories = settingsSnapshot.memoryEnabled
        ? selectRelevantMemories(memoriesSnapshot, '')
        : [];
      const controller = new AbortController();
      abortControllerRef.current = controller;
      let continuationText = '';

      await streamChatCompletion(
        {
          model: settingsSnapshot.model,
          intelligenceMode: settingsSnapshot.intelligenceMode,
          thinkingLevel: settingsSnapshot.thinkingLevel,
          verbosity: settingsSnapshot.verbosity,
          memoryEnabled: settingsSnapshot.memoryEnabled,
          memories: relevantMemories,
          voiceSession: lastTurnWasVoiceRef.current,
          voiceConcise: settingsSnapshot.voiceConciseMode,
          continuation: {
            history,
            modelContent,
            functionResponses: continuationCalls.map((c) => ({
              id: c.callId,
              name: c.name,
              response: c.response ?? { ok: true },
            })),
          },
        },
        {
          onText: (delta) => {
            continuationText += delta;
            mutateConversation(convId, (c) => ({
              ...c,
              messages: c.messages.map((m) =>
                m.id === assistantMsgId ? { ...m, content: m.content + delta } : m
              ),
              updatedAt: Date.now(),
            }));
          },
          onCitations: (citations) => {
            mutateConversation(convId, (c) => ({
              ...c,
              messages: c.messages.map((m) =>
                m.id === assistantMsgId ? { ...m, citations } : m
              ),
              updatedAt: Date.now(),
            }));
          },
          onToolResult: (evt) => {
            mutateConversation(convId, (c) => ({
              ...c,
              messages: c.messages.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      toolActions: [
                        ...(m.toolActions ?? []),
                        {
                          id: evt.id,
                          name: evt.name,
                          args: evt.args,
                          status: 'executed',
                          requiresPermission: false,
                          description: `Evaluated ${String(evt.args.expression ?? '')}`,
                          result: JSON.stringify(evt.result),
                        },
                      ],
                    }
                  : m
              ),
            }));
          },
          onPendingTools: (evt) => {
            void handlePendingToolCalls(
              convId,
              assistantMsgId,
              evt.history,
              evt.modelContent,
              evt.functionCalls,
              memoriesSnapshot,
              docsSnapshot,
              convsSnapshot,
              settingsSnapshot
            );
          },
          onUsage: (usage) => {
            const log: UsageLog = {
              id: `use_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              timestamp: Date.now(),
              model: settingsSnapshot.model,
              promptTokens: usage.promptTokens,
              outputTokens: usage.outputTokens,
              totalTokens: usage.totalTokens,
              conversationId: convId,
            };
            void appendUsageLog(log);
            setUsageLogs((prev) => [log, ...prev]);
            mutateConversation(convId, (c) => ({
              ...c,
              totalTokens: c.totalTokens + usage.totalTokens,
              messages: c.messages.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      tokens: {
                        prompt: usage.promptTokens,
                        output: usage.outputTokens,
                        total: usage.totalTokens,
                      },
                    }
                  : m
              ),
            }));
          },
          onDone: () => {
            setIsStreaming(false);
            if (
              (lastTurnWasVoiceRef.current || settingsSnapshot.ttsEnabled) &&
              continuationText.trim()
            ) {
              void voiceSpeakRef.current?.(continuationText, assistantMsgId);
            }
          },
          onError: (err) => {
            setIsStreaming(false);
            mutateConversation(convId, (c) => ({
              ...c,
              messages: c.messages.map((m) =>
                m.id === assistantMsgId ? { ...m, error: err.message } : m
              ),
            }));
          },
        },
        controller.signal
      );
    },
    [mutateConversation]
  );

  // Core send / stream routine (coordinated by JARVIS CORE)
  const runTurn = useCallback(
    async (conv: Conversation, assistantMsgId: string, queryTextForMemory: string) => {
      setIsStreaming(true);
      setPendingContinuation(null);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      // Trim short-term history to last 4 messages for zero-bloat token efficiency
      const priorMessages = conv.messages.filter((m) => m.id !== assistantMsgId);
      const trimmedMessages = priorMessages.slice(-LOCAL_HISTORY_MESSAGE_LIMIT);
      const latestUserMsg = [...priorMessages].reverse().find((m) => m.role === 'user');
      const activePinnedFactTexts = getPinnedFacts()
        .filter((f) => f.active)
        .map((f) => f.text);

      const plan = await jarvisCore.coordinateChatTurn({
        prompt: queryTextForMemory,
        attachments: latestUserMsg?.attachments,
        historyCount: trimmedMessages.length,
        settings,
        budget: budgetConfig,
        usageLogs,
        memories,
        specialistConfigs,
        appendActivityLog: handleAppendCoreActivityLog,
      });

      if (!plan.allowed) {
        mutateConversation(conv.id, (c) => ({
          ...c,
          messages: c.messages.map((m) =>
            m.id === assistantMsgId
              ? { ...m, error: plan.blockReason || 'Usage budget limit reached.' }
              : m
          ),
          updatedAt: Date.now(),
        }));
        setIsStreaming(false);
        return;
      }

      if (activePinnedFactTexts.length > 0) {
        setPinnedFacts(recordPinnedFactsUsage(activePinnedFactTexts));
      }

      const baseCoreMetadata = {
        agentIds: plan.agentIds,
        agentLabels: plan.agentLabels,
        selectedModel: plan.selectedModel,
        selectionReason: plan.routingReason,
        cached: Boolean(plan.cachedResponse),
      };

      mutateConversation(conv.id, (c) => ({
        ...c,
        messages: c.messages.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                model: plan.selectedModel,
                mode: plan.effectiveMode,
                coreMetadata: baseCoreMetadata,
                ...(plan.cachedResponse ? { content: plan.cachedResponse.text } : {}),
              }
            : m
        ),
        updatedAt: Date.now(),
      }));

      if (plan.cachedResponse) {
        setIsStreaming(false);
        void getAllCachedResponses().then(setCachedResponses);
        if (
          (lastTurnWasVoiceRef.current || settings.ttsEnabled) &&
          plan.cachedResponse.text.trim()
        ) {
          void voice.speak(plan.cachedResponse.text, assistantMsgId);
        }
        if (
          settings.autoTitle &&
          conv.title === 'New Conversation' &&
          queryTextForMemory
        ) {
          const generated = await generateConversationTitle(
            queryTextForMemory,
            plan.cachedResponse.text
          );
          if (generated) {
            mutateConversation(conv.id, (c) => ({
              ...c,
              title: generated,
            }));
          }
        }
        return;
      }

      let finalAssistantText = '';
      let hadToolCalls = false;
      let totalTurnTokens = 0;
      const shouldAutoSpeak =
        (lastTurnWasVoiceRef.current || settings.ttsEnabled) && settings.voiceEnabled;
      if (shouldAutoSpeak) {
        voice.beginStreamingSpeech(assistantMsgId);
      }

      let vaultExcerpts: VaultPromptExcerpt[] | undefined;
      if (queryTextForMemory.trim().length >= 4) {
        try {
          const retrieved = await retrieveVaultExcerptsForPrompt(queryTextForMemory, 3);
          if (retrieved.length > 0) {
            vaultExcerpts = retrieved;
          }
        } catch {
          // Non-blocking fallback if Vault DB is unavailable
        }
      }

      try {
        await streamChatCompletion(
          {
            model: plan.selectedModel,
            intelligenceMode: plan.effectiveMode,
            thinkingLevel: settings.thinkingLevel,
            verbosity: settings.verbosity,
            memoryEnabled: settings.memoryEnabled,
            memories: plan.authorizedMemories,
            pinnedFacts: activePinnedFactTexts,
            voiceSession: lastTurnWasVoiceRef.current,
            voiceConcise: settings.voiceConciseMode,
            specialistDirective: plan.specialistDirective,
            vaultExcerpts,
            messages: trimmedMessages,
          },
          {
            onText: (delta) => {
              finalAssistantText += delta;
              if (shouldAutoSpeak && !hadToolCalls) {
                voice.pushStreamingSpeechDelta(delta, assistantMsgId);
              }
              mutateConversation(conv.id, (c) => ({
                ...c,
                messages: c.messages.map((m) =>
                  m.id === assistantMsgId ? { ...m, content: m.content + delta } : m
                ),
                updatedAt: Date.now(),
              }));
            },
            onCitations: (citations) => {
              mutateConversation(conv.id, (c) => ({
                ...c,
                messages: c.messages.map((m) =>
                  m.id === assistantMsgId ? { ...m, citations } : m
                ),
                updatedAt: Date.now(),
              }));
            },
            onToolResult: (evt) => {
              hadToolCalls = true;
              mutateConversation(conv.id, (c) => ({
                ...c,
                messages: c.messages.map((m) =>
                  m.id === assistantMsgId
                    ? {
                        ...m,
                        toolActions: [
                          ...(m.toolActions ?? []),
                          {
                            id: evt.id,
                            name: evt.name,
                            args: evt.args,
                            status: 'executed',
                            requiresPermission: false,
                            description: `Evaluated ${String(evt.args.expression ?? '')}`,
                            result: JSON.stringify(evt.result),
                          },
                        ],
                      }
                    : m
                ),
              }));
            },
            onPendingTools: (evt) => {
              hadToolCalls = true;
              if (shouldAutoSpeak) {
                voice.stopSpeaking();
              }
              void handlePendingToolCalls(
                conv.id,
                assistantMsgId,
                evt.history,
                evt.modelContent,
                evt.functionCalls,
                memories,
                documents,
                conversations,
                settings
              );
            },
            onUsage: (usage) => {
              totalTurnTokens += usage.totalTokens;
              const estCost = estimateUsageCostUsd(
                plan.selectedModel,
                usage.promptTokens,
                usage.outputTokens
              );
              const log: UsageLog = {
                id: `use_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                timestamp: Date.now(),
                model: plan.selectedModel,
                promptTokens: usage.promptTokens,
                outputTokens: usage.outputTokens,
                totalTokens: usage.totalTokens,
                conversationId: conv.id,
              };
              void appendUsageLog(log);
              setUsageLogs((prev) => [log, ...prev]);
              mutateConversation(conv.id, (c) => ({
                ...c,
                totalTokens: c.totalTokens + usage.totalTokens,
                messages: c.messages.map((m) =>
                  m.id === assistantMsgId
                    ? {
                        ...m,
                        coreMetadata: {
                          ...(m.coreMetadata ?? baseCoreMetadata),
                          estimatedCostUsd: estCost,
                        },
                        tokens: {
                          prompt: usage.promptTokens,
                          output: usage.outputTokens,
                          total: usage.totalTokens,
                        },
                      }
                    : m
                ),
              }));
            },
            onDone: () => {
              setIsStreaming(false);
              if (shouldAutoSpeak && finalAssistantText.trim()) {
                voice.finishStreamingSpeech(finalAssistantText, assistantMsgId);
              } else if (shouldAutoSpeak) {
                voice.stopSpeaking();
              }

              const postTasks: Array<Promise<unknown>> = [];
              if (plan.cacheKey && !hadToolCalls && finalAssistantText.trim()) {
                postTasks.push(
                  jarvisCore
                    .saveCacheIfEligible({
                      cacheKey: plan.cacheKey,
                      prompt: queryTextForMemory,
                      model: plan.selectedModel,
                      agentLabel: plan.agentLabels.join(' + '),
                      responseText: finalAssistantText,
                      tokensSaved: totalTurnTokens || 350,
                      budget: budgetConfig,
                    })
                    .then(() => getAllCachedResponses().then(setCachedResponses))
                );
              }
              if (
                settings.autoTitle &&
                conv.title === 'New Conversation' &&
                queryTextForMemory
              ) {
                postTasks.push(
                  generateConversationTitle(queryTextForMemory, finalAssistantText).then(
                    (generated) => {
                      if (generated) {
                        mutateConversation(conv.id, (c) => ({
                          ...c,
                          title: generated,
                        }));
                      }
                    }
                  )
                );
              }
              if (postTasks.length > 0) {
                void Promise.all(postTasks);
              }
            },
            onError: (err) => {
              setIsStreaming(false);
              if (shouldAutoSpeak) {
                voice.stopSpeaking();
              }
              mutateConversation(conv.id, (c) => ({
                ...c,
                messages: c.messages.map((m) =>
                  m.id === assistantMsgId ? { ...m, error: err.message } : m
                ),
              }));
            },
          },
          controller.signal
        );
      } catch (err) {
        if (shouldAutoSpeak) {
          voice.stopSpeaking();
        }
        if ((err as Error)?.name === 'AbortError') {
          mutateConversation(conv.id, (c) => ({
            ...c,
            messages: c.messages.map((m) =>
              m.id === assistantMsgId ? { ...m, aborted: true } : m
            ),
          }));
        } else {
          mutateConversation(conv.id, (c) => ({
            ...c,
            messages: c.messages.map((m) =>
              m.id === assistantMsgId
                ? {
                    ...m,
                    error: err instanceof Error ? err.message : 'Unexpected connection error.',
                  }
                : m
            ),
          }));
        }
        setIsStreaming(false);
      }
    },
    [
      budgetConfig,
      conversations,
      documents,
      handleAppendCoreActivityLog,
      handlePendingToolCalls,
      memories,
      mutateConversation,
      settings,
      specialistConfigs,
      usageLogs,
      voice,
    ]
  );

  // Resolve permission-gated tool action (Approve / Decline)
  const resolveToolPermission = useCallback(
    async (actionId: string, approved: boolean) => {
      if (!pendingContinuation) return;
      const target = pendingContinuation.calls.find((c) => c.actionId === actionId);
      if (!target || target.resolved) return;

      let toolResponse: Record<string, unknown> = { declined: true };
      let newStatus: ToolAction['status'] = 'declined';
      let resultDisplay = 'Declined by user.';

      if (approved) {
        if (target.name === 'propose_save_memory') {
          const catRaw = String(target.args.category ?? 'preference');
          const validCats: MemoryCategory[] = ['preference', 'project', 'instruction', 'fact'];
          const category: MemoryCategory = validCats.includes(catRaw as MemoryCategory)
            ? (catRaw as MemoryCategory)
            : 'preference';
          const content = String(target.args.content ?? '').trim();
          const now = Date.now();
          const mem: MemoryItem = {
            id: `mem_${now}_${Math.random().toString(36).slice(2, 7)}`,
            category,
            content,
            enabled: true,
            createdAt: now,
            updatedAt: now,
          };
          await dbSaveMemory(mem);
          setMemories((prev) => [mem, ...prev]);
          newStatus = 'executed';
          resultDisplay = `Saved memory [${category}]: ${content}`;
          toolResponse = { success: true, savedMemoryId: mem.id };
        } else if (target.name === 'propose_save_document') {
          const now = Date.now();
          const doc: SavedDocument = {
            id: `doc_${now}_${Math.random().toString(36).slice(2, 7)}`,
            title: String(target.args.title ?? 'Untitled Document'),
            content: String(target.args.content ?? ''),
            format: target.args.format === 'text' ? 'text' : 'markdown',
            folderId: null,
            sourceConversationId: pendingContinuation.conversationId,
            tags: [],
            createdAt: now,
            updatedAt: now,
          };
          await dbSaveDocument(doc);
          setDocuments((prev) => [doc, ...prev]);
          newStatus = 'executed';
          resultDisplay = `Saved document "${doc.title}" (${doc.format}).`;
          toolResponse = { success: true, documentId: doc.id, title: doc.title };
        } else if (target.name === 'fetch_url_content') {
          if (!permissionsRef.current.allowExternalLinks) {
            newStatus = 'failed';
            resultDisplay = 'Blocked by Permission Policy (external network access disabled).';
            toolResponse = { success: false, error: resultDisplay };
          } else {
            const url = String(target.args.url ?? '');
            const fetched = await fetchUrlViaServer(url);
            if (fetched.ok && fetched.data) {
              newStatus = 'executed';
              resultDisplay = `Fetched ${fetched.data.url} (${fetched.data.excerpt.length} chars).`;
              toolResponse = { success: true, url: fetched.data.url, content: fetched.data.excerpt };
            } else {
              newStatus = 'failed';
              resultDisplay = `Fetch failed: ${fetched.error ?? 'Unknown error'}`;
              toolResponse = { success: false, error: fetched.error };
            }
          }
        } else if (target.name === 'propose_schedule_event') {
          const now = Date.now();
          const startMs = Date.parse(String(target.args.startAtIso ?? ''));
          const endMs = Date.parse(String(target.args.endAtIso ?? ''));
          const startAt = Number.isFinite(startMs) ? startMs : now + 3600000;
          const endAt = Number.isFinite(endMs) && endMs > startAt ? endMs : startAt + 3600000;
          const ev: CalendarEvent = {
            id: `evt_${now}_${Math.random().toString(36).slice(2, 6)}`,
            title: String(target.args.title ?? 'Scheduled Event'),
            description: String(target.args.description ?? ''),
            location: String(target.args.location ?? ''),
            startAt,
            endAt,
            allDay: false,
            category: String(target.args.category ?? 'Meeting'),
            createdAt: now,
            updatedAt: now,
          };
          await handleSaveEvent(ev);
          newStatus = 'executed';
          resultDisplay = `Scheduled "${ev.title}" on ${new Date(startAt).toLocaleString()}.`;
          toolResponse = { success: true, eventId: ev.id };
        } else if (target.name === 'propose_open_link') {
          const url = String(target.args.url ?? '');
          const opened = openAuthorizedUrl(url);
          await handleAppendDeviceLog({
            id: `dlog_${Date.now()}`,
            timestamp: Date.now(),
            action: 'open_link',
            target: url,
            outcome: opened.ok ? 'executed' : 'failed',
            detail: opened.ok ? 'User approved in chat' : opened.error || 'Failed',
          });
          if (opened.ok) {
            newStatus = 'executed';
            resultDisplay = `Opened link: ${opened.url}`;
            toolResponse = { success: true, url: opened.url };
          } else {
            newStatus = 'failed';
            resultDisplay = opened.error || 'Could not open URL.';
            toolResponse = { success: false, error: resultDisplay };
          }
        }
      }

      const convId = pendingContinuation.conversationId;
      const msgId = pendingContinuation.assistantMessageId;

      mutateConversation(convId, (c) => ({
        ...c,
        messages: c.messages.map((m) =>
          m.id === msgId
            ? {
                ...m,
                toolActions: (m.toolActions ?? []).map((a) =>
                  a.id === actionId ? { ...a, status: newStatus, result: resultDisplay } : a
                ),
              }
            : m
        ),
        updatedAt: Date.now(),
      }));

      const updatedCalls = pendingContinuation.calls.map((c) =>
        c.actionId === actionId ? { ...c, resolved: true, response: toolResponse } : c
      );

      if (updatedCalls.some((c) => !c.resolved)) {
        setPendingContinuation({ ...pendingContinuation, calls: updatedCalls });
        return;
      }

      const contSnapshot = pendingContinuation;
      setPendingContinuation(null);
      setIsStreaming(true);

      const controller = new AbortController();
      abortControllerRef.current = controller;
      const relevantMemories = settings.memoryEnabled
        ? selectRelevantMemories(memories, '')
        : [];
      let approvedContText = '';

      await streamChatCompletion(
        {
          model: settings.model,
          intelligenceMode: settings.intelligenceMode,
          thinkingLevel: settings.thinkingLevel,
          verbosity: settings.verbosity,
          memoryEnabled: settings.memoryEnabled,
          memories: relevantMemories,
          voiceSession: lastTurnWasVoiceRef.current,
          voiceConcise: settings.voiceConciseMode,
          continuation: {
            history: contSnapshot.history,
            modelContent: contSnapshot.modelContent,
            functionResponses: updatedCalls.map((c) => ({
              id: c.callId,
              name: c.name,
              response: c.response ?? { declined: true },
            })),
          },
        },
        {
          onText: (delta) => {
            approvedContText += delta;
            mutateConversation(convId, (c) => ({
              ...c,
              messages: c.messages.map((m) =>
                m.id === msgId ? { ...m, content: m.content + delta } : m
              ),
              updatedAt: Date.now(),
            }));
          },
          onCitations: (citations) => {
            mutateConversation(convId, (c) => ({
              ...c,
              messages: c.messages.map((m) =>
                m.id === msgId ? { ...m, citations } : m
              ),
              updatedAt: Date.now(),
            }));
          },
          onToolResult: (evt) => {
            mutateConversation(convId, (c) => ({
              ...c,
              messages: c.messages.map((m) =>
                m.id === msgId
                  ? {
                      ...m,
                      toolActions: [
                        ...(m.toolActions ?? []),
                        {
                          id: evt.id,
                          name: evt.name,
                          args: evt.args,
                          status: 'executed',
                          requiresPermission: false,
                          description: `Evaluated ${String(evt.args.expression ?? '')}`,
                          result: JSON.stringify(evt.result),
                        },
                      ],
                    }
                  : m
              ),
            }));
          },
          onPendingTools: (evt) => {
            void handlePendingToolCalls(
              convId,
              msgId,
              evt.history,
              evt.modelContent,
              evt.functionCalls,
              memories,
              documents,
              conversations,
              settings
            );
          },
          onUsage: (usage) => {
            const log: UsageLog = {
              id: `use_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              timestamp: Date.now(),
              model: settings.model,
              promptTokens: usage.promptTokens,
              outputTokens: usage.outputTokens,
              totalTokens: usage.totalTokens,
              conversationId: convId,
            };
            void appendUsageLog(log);
            setUsageLogs((prev) => [log, ...prev]);
          },
          onDone: () => {
            setIsStreaming(false);
            if (
              (lastTurnWasVoiceRef.current || settingsRef.current.ttsEnabled) &&
              approvedContText.trim()
            ) {
              void voiceSpeakRef.current?.(approvedContText, msgId);
            }
          },
          onError: (err) => {
            setIsStreaming(false);
            mutateConversation(convId, (c) => ({
              ...c,
              messages: c.messages.map((m) =>
                m.id === msgId ? { ...m, error: err.message } : m
              ),
            }));
          },
        },
        controller.signal
      );
    },
    [
      conversations,
      documents,
      handlePendingToolCalls,
      memories,
      mutateConversation,
      pendingContinuation,
      settings,
    ]
  );

  // Send message (with optional large-token cost control check)
  const handleSendMessage = useCallback(
    async (overridePrompt?: string, fromVoice?: boolean) => {
      const text = (overridePrompt ?? inputText).trim();
      if (!text && attachments.length === 0) return;
      if (isStreaming) return;
      lastTurnWasVoiceRef.current = Boolean(fromVoice || activeViewRef.current === 'voice');

      // Local /remember <fact> command: save directly to localStorage without API call
      const rememberMatch = text.match(/^\/remember(?:\s+([\s\S]*))?$/i);
      if (rememberMatch && attachments.length === 0) {
        const factRaw = (rememberMatch[1] ?? '').trim();
        const baseConv = activeConversation ?? createNewConversation();
        const now = Date.now();
        let replyText = '';

        if (!factRaw) {
          replyText =
            'Usage: `/remember <short fact>` (max 120 characters). Example: `/remember My main subjects are Physics and Math`';
        } else {
          const result = addPinnedFact(factRaw);
          setPinnedFacts(result.facts);
          if (!result.ok) {
            replyText = result.error || 'Could not save fact to local memory.';
          } else {
            const activeCountNow = result.facts.filter((f) => f.active).length;
            replyText = result.duplicate
              ? `Already pinned in local memory (${activeCountNow}/15 active): "${result.fact?.text}"`
              : result.truncated
                ? `Pinned to on-device memory (trimmed to 120 chars · ${activeCountNow}/15 active): "${result.fact?.text}"`
                : `Pinned to on-device memory (${activeCountNow}/15 active): "${result.fact?.text}"`;
          }
        }

        const userMsg: ChatMessage = {
          id: `msg_${now}_u`,
          role: 'user',
          content: text,
          timestamp: now,
        };
        const confirmMsg: ChatMessage = {
          id: `msg_${now + 1}_a`,
          role: 'assistant',
          content: replyText,
          timestamp: now + 1,
          model: settings.model,
          mode: 'standard',
        };
        const nextConv: Conversation = {
          ...baseConv,
          title:
            baseConv.title === 'New Conversation' && factRaw
              ? `Memory: ${factRaw.slice(0, 36)}`
              : baseConv.title,
          updatedAt: now,
          messages: [...baseConv.messages, userMsg, confirmMsg],
        };
        setActiveConversationId(nextConv.id);
        await persistConversation(nextConv);
        if (!overridePrompt) setInputText('');
        setFileError(null);
        return;
      }

      const executeSend = async () => {
        const now = Date.now();
        const baseConv = activeConversation ?? createNewConversation();

        // Auto-transcribe any uploaded audio attachments before streaming response
        const preparedAttachments = [...attachments];
        for (let i = 0; i < preparedAttachments.length; i++) {
          const a = preparedAttachments[i];
          if (a.kind === 'audio' && !a.extractedText && a.base64Data) {
            const tr = await transcribeAudioFile({
              base64Data: a.base64Data,
              mimeType: a.mimeType,
              fileName: a.name,
            });
            if (tr.ok && tr.transcript) {
              preparedAttachments[i] = {
                ...a,
                extractedText: tr.transcript,
                meta: { ...a.meta, transcript: tr.transcript },
              };
              if (tr.usage) {
                const log: UsageLog = {
                  id: `use_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  timestamp: Date.now(),
                  model: tr.model || 'gemini-3.5-transcribe',
                  promptTokens: tr.usage.promptTokens,
                  outputTokens: tr.usage.outputTokens,
                  totalTokens: tr.usage.totalTokens,
                  conversationId: baseConv.id,
                };
                void appendUsageLog(log);
                setUsageLogs((prev) => [log, ...prev]);
              }
            }
          }
        }

        const userMsg: ChatMessage = {
          id: `msg_${now}_u`,
          role: 'user',
          content: text,
          timestamp: now,
          attachments: preparedAttachments.length > 0 ? preparedAttachments : undefined,
        };

        const assistantMsgId = `msg_${now + 1}_a`;
        const assistantPlaceholder: ChatMessage = {
          id: assistantMsgId,
          role: 'assistant',
          content: '',
          timestamp: now + 1,
          model: settings.model,
          mode: settings.intelligenceMode,
        };

        const nextConv: Conversation = {
          ...baseConv,
          updatedAt: now,
          messages: [...baseConv.messages, userMsg, assistantPlaceholder],
        };

        setActiveConversationId(nextConv.id);
        void persistConversation(nextConv);
        if (!overridePrompt) setInputText('');
        setAttachments([]);
        setFileError(null);

        await runTurn(nextConv, assistantMsgId, text);
      };

      // Token cost warning check (using last 4 messages + active pinned facts)
      const currentMsgs = activeConversation?.messages ?? [];
      const previewUserMsg: ChatMessage = {
        id: 'preview',
        role: 'user',
        content: text,
        timestamp: Date.now(),
        attachments,
      };
      const windowSlice = [...currentMsgs, previewUserMsg].slice(-LOCAL_HISTORY_MESSAGE_LIMIT);
      const relevantMems = settings.memoryEnabled
        ? selectRelevantMemories(memories, text)
        : [];
      const activePinnedTexts = pinnedFacts.filter((f) => f.active).map((f) => f.text);
      const estTokens = estimateContextTokens(windowSlice, relevantMems, activePinnedTexts);

      if (estTokens > settings.tokenWarningThreshold) {
        setCostWarning({
          estimatedTokens: estTokens,
          onConfirm: () => {
            setCostWarning(null);
            void executeSend();
          },
        });
        return;
      }

      await executeSend();
    },
    [
      activeConversation,
      attachments,
      createNewConversation,
      inputText,
      isStreaming,
      memories,
      persistConversation,
      pinnedFacts,
      runTurn,
      settings.memoryEnabled,
      settings.model,
      settings.tokenWarningThreshold,
    ]
  );

  voiceSendHandlerRef.current = handleSendMessage;

  // Stop streaming
  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
  };

  // Edit user message and resend from that point
  const handleEditAndResend = useCallback(
    async (messageId: string, newContent: string) => {
      if (!activeConversation || isStreaming) return;
      const idx = activeConversation.messages.findIndex((m) => m.id === messageId);
      if (idx === -1) return;

      const kept = activeConversation.messages.slice(0, idx);
      const editedUserMsg: ChatMessage = {
        ...activeConversation.messages[idx],
        content: newContent,
        timestamp: Date.now(),
      };
      const assistantMsgId = `msg_${Date.now() + 1}_a`;
      const assistantPlaceholder: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        timestamp: Date.now() + 1,
        model: settings.model,
        mode: settings.intelligenceMode,
      };

      const nextConv: Conversation = {
        ...activeConversation,
        messages: [...kept, editedUserMsg, assistantPlaceholder],
        updatedAt: Date.now(),
      };
      await persistConversation(nextConv);
      await runTurn(nextConv, assistantMsgId, newContent);
    },
    [
      activeConversation,
      isStreaming,
      persistConversation,
      runTurn,
      settings.intelligenceMode,
      settings.model,
    ]
  );

  // Regenerate assistant message
  const handleRegenerate = useCallback(
    async (assistantMessageId: string) => {
      if (!activeConversation || isStreaming) return;
      const idx = activeConversation.messages.findIndex((m) => m.id === assistantMessageId);
      if (idx === -1) return;

      const kept = activeConversation.messages.slice(0, idx);
      const lastUser = [...kept].reverse().find((m) => m.role === 'user');
      const newAssistantId = `msg_${Date.now()}_a`;
      const placeholder: ChatMessage = {
        id: newAssistantId,
        role: 'assistant',
        content: '',
        timestamp: Date.now(),
        model: settings.model,
        mode: settings.intelligenceMode,
      };

      const nextConv: Conversation = {
        ...activeConversation,
        messages: [...kept, placeholder],
        updatedAt: Date.now(),
      };
      await persistConversation(nextConv);
      await runTurn(nextConv, newAssistantId, lastUser?.content ?? '');
    },
    [
      activeConversation,
      isStreaming,
      persistConversation,
      runTurn,
      settings.intelligenceMode,
      settings.model,
    ]
  );

  // File & Saved Note attachment handling
  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setFileError(null);
    const results: Attachment[] = [];
    for (const file of Array.from(files)) {
      try {
        const processed = await processUploadedFile(file);
        results.push(processed);
      } catch (err) {
        setFileError(err instanceof Error ? err.message : `Failed to process ${file.name}`);
      }
    }
    if (results.length > 0) {
      setAttachments((prev) => [...prev, ...results]);
    }
  };

  const handleAttachSavedNote = useCallback((note: SavedNote) => {
    setFileError(null);
    setAttachments((prev) => {
      if (prev.some((att) => att.sourceNoteId === note.id)) {
        return prev;
      }
      const formattedText = `[Saved Note: ${note.title} (${note.tag})]\n${note.content}`;
      const byteSize = new TextEncoder().encode(note.content).length;
      return [
        ...prev,
        {
          id: `att_note_${note.id}_${Date.now()}`,
          name: note.title,
          mimeType: 'text/markdown',
          size: byteSize,
          kind: 'text',
          extractedText: formattedText,
          isSavedNote: true,
          noteTag: note.tag,
          sourceNoteId: note.id,
        },
      ];
    });
  }, []);

  // Folder / Conversation / Document / Memory CRUD handlers
  const handleCreateFolder = async (name: string, kind: 'chat' | 'document') => {
    const folder: Folder = {
      id: `fld_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      kind,
      createdAt: Date.now(),
    };
    await dbSaveFolder(folder);
    setFolders((prev) => [...prev, folder]);
  };

  const handleDeleteFolder = async (id: string) => {
    await dbDeleteFolder(id);
    setFolders((prev) => prev.filter((f) => f.id !== id));
    setConversations((prev) =>
      prev.map((c) => {
        if (c.folderId !== id) return c;
        const next = { ...c, folderId: null };
        void dbSaveConversation(next);
        return next;
      })
    );
    setDocuments((prev) =>
      prev.map((d) => {
        if (d.folderId !== id) return d;
        const next = { ...d, folderId: null };
        void dbSaveDocument(next);
        return next;
      })
    );
  };

  const handleDeleteConversation = async (id: string) => {
    await dbDeleteConversation(id);
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConversationId === id) {
      setActiveConversationId(null);
    }
  };

  const handleExportConversation = (
    conv: Conversation,
    format: 'markdown' | 'pdf' | 'text'
  ) => {
    if (format === 'markdown') {
      exportAsMarkdown(conv.title, conversationToMarkdown(conv));
    } else if (format === 'text') {
      exportAsPlainText(conv.title, conversationToPlainText(conv));
    } else {
      exportAsPDF(conv.title, conversationToMarkdown(conv));
    }
  };

  const handleSaveDocument = async (doc: SavedDocument) => {
    await dbSaveDocument(doc);
    setDocuments((prev) => {
      const exists = prev.some((d) => d.id === doc.id);
      const next = exists ? prev.map((d) => (d.id === doc.id ? doc : d)) : [doc, ...prev];
      return next.sort((a, b) => b.updatedAt - a.updatedAt);
    });
  };

  const handleDeleteDocument = async (id: string) => {
    await dbDeleteDocument(id);
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  };

  const handleContinueDocumentInChat = (doc: SavedDocument) => {
    if (doc.sourceConversationId) {
      const existing = conversations.find((c) => c.id === doc.sourceConversationId);
      if (existing) {
        setActiveConversationId(existing.id);
        setActiveView('chat');
        return;
      }
    }
    const att: Attachment = {
      id: `doc_att_${Date.now()}`,
      name: `${doc.title}.${doc.format === 'markdown' ? 'md' : 'txt'}`,
      mimeType: doc.format === 'markdown' ? 'text/markdown' : 'text/plain',
      size: doc.content.length,
      kind: 'text',
      extractedText: doc.content,
    };
    setActiveConversationId(null);
    setAttachments([att]);
    setInputText(`Let's continue working on "${doc.title}".`);
    setActiveView('chat');
  };

  const handleSaveMemory = async (mem: MemoryItem) => {
    await dbSaveMemory(mem);
    setMemories((prev) => {
      const exists = prev.some((m) => m.id === mem.id);
      const next = exists ? prev.map((m) => (m.id === mem.id ? mem : m)) : [mem, ...prev];
      return next.sort((a, b) => b.updatedAt - a.updatedAt);
    });
  };

  const handleDeleteMemory = async (id: string) => {
    await dbDeleteMemory(id);
    setMemories((prev) => prev.filter((m) => m.id !== id));
  };

  const handleExportBackup = async () => {
    const payload = await exportFullBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const stamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(blob, `jarvis_zero_backup_${stamp}.json`);
  };

  const handleSaveResearchReport = useCallback(async (report: ResearchReport) => {
    setResearchReports((prev) => {
      const exists = prev.some((r) => r.id === report.id);
      const next = exists ? prev.map((r) => (r.id === report.id ? report : r)) : [report, ...prev];
      return next.sort((a, b) => b.updatedAt - a.updatedAt);
    });
    await dbSaveResearchReport(report);
  }, []);

  const handleDeleteResearchReport = useCallback(async (id: string) => {
    await dbDeleteResearchReport(id);
    setResearchReports((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const handleSaveMultimodalSession = useCallback(async (session: MultimodalSession) => {
    setMultimodalAnalyses((prev) => {
      const exists = prev.some((s) => s.id === session.id);
      const next = exists
        ? prev.map((s) => (s.id === session.id ? session : s))
        : [session, ...prev];
      return next.sort((a, b) => b.updatedAt - a.updatedAt);
    });
    await dbSaveMultimodalSession(session);
  }, []);

  const handleDeleteMultimodalSession = useCallback(async (id: string) => {
    await dbDeleteMultimodalSession(id);
    setMultimodalAnalyses((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const handleAskResearchFollowUpInChat = useCallback(
    async (report: ResearchReport) => {
      const now = Date.now();
      const conv: Conversation = {
        id: `conv_${now}_${Math.random().toString(36).slice(2, 7)}`,
        title: `Research: ${report.topic}`.slice(0, 60),
        folderId: null,
        isFavorite: false,
        isArchived: false,
        createdAt: now,
        updatedAt: now,
        messages: [
          {
            id: `msg_${now}_u`,
            role: 'user',
            content: `Deep Research Topic: ${report.topic}`,
            timestamp: now,
          },
          {
            id: `msg_${now + 1}_a`,
            role: 'assistant',
            content: report.reportMarkdown,
            citations: report.citations,
            mode: 'research',
            model: report.model,
            tokens: report.tokens,
            timestamp: now + 1,
          },
        ],
        taskPlan: [],
        totalTokens: report.tokens?.total ?? 0,
      };
      await persistConversation(conv);
      setActiveConversationId(conv.id);
      setActiveView('chat');
      requestAnimationFrame(() => textareaRef.current?.focus());
    },
    [persistConversation]
  );

  const handleAskVaultInChat = useCallback(
    async (promptText: string, docTitle?: string) => {
      const cleaned = promptText.trim();
      if (!cleaned || isStreaming) return;
      const now = Date.now();
      const userMsg: ChatMessage = {
        id: `msg_${now}_u`,
        role: 'user',
        content: cleaned,
        timestamp: now,
      };
      const assistantMsgId = `msg_${now + 1}_a`;
      const assistantPlaceholder: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        timestamp: now + 1,
        model: settings.model,
        mode: settings.intelligenceMode,
      };
      const conv: Conversation = {
        id: `conv_${now}_${Math.random().toString(36).slice(2, 7)}`,
        title: docTitle ? `Vault: ${docTitle}`.slice(0, 60) : 'Knowledge Vault Query',
        folderId: null,
        isFavorite: false,
        isArchived: false,
        createdAt: now,
        updatedAt: now,
        messages: [userMsg, assistantPlaceholder],
        taskPlan: [],
        totalTokens: 0,
      };
      await persistConversation(conv);
      setActiveConversationId(conv.id);
      setActiveView('chat');
      await runTurn(conv, assistantMsgId, cleaned);
    },
    [isStreaming, persistConversation, runTurn, settings.intelligenceMode, settings.model]
  );

  const handleLiveVisionCaptureToChat = useCallback(
    async (
      attachment: Attachment,
      prompt: string,
      mode: 'ondemand' | 'continuous'
    ) => {
      if (isStreaming) return;
      const now = Date.now();
      const modeTag = mode === 'continuous' ? 'Live Vision · Continuous Preview' : 'Live Vision · On-Demand';
      const content = `[${modeTag}]\n${prompt.trim() || 'Analyze this screen frame and assist me.'}`;
      const baseConv = activeConversation ?? createNewConversation();
      const userMsg: ChatMessage = {
        id: `msg_${now}_u`,
        role: 'user',
        content,
        timestamp: now,
        attachments: [attachment],
      };
      const assistantMsgId = `msg_${now + 1}_a`;
      const assistantPlaceholder: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        timestamp: now + 1,
        model: settings.model,
        mode: settings.intelligenceMode,
      };
      const nextConv: Conversation = {
        ...baseConv,
        title:
          baseConv.title === 'New Conversation'
            ? 'Live Vision Assistance'
            : baseConv.title,
        updatedAt: now,
        messages: [...baseConv.messages, userMsg, assistantPlaceholder],
      };
      setLiveVisionModalOpen(false);
      await persistConversation(nextConv);
      setActiveConversationId(nextConv.id);
      setActiveView('chat');
      await runTurn(nextConv, assistantMsgId, content);
    },
    [
      activeConversation,
      createNewConversation,
      isStreaming,
      persistConversation,
      runTurn,
      settings.intelligenceMode,
      settings.model,
    ]
  );

  const handleRecordUsage = useCallback((log: UsageLog) => {
    void appendUsageLog(log);
    setUsageLogs((prev) => [log, ...prev]);
  }, []);

  const handleImportBackup = async (file: File, mode: 'merge' | 'replace') => {
    const raw = await file.text();
    const parsed = JSON.parse(raw) as unknown;
    await restoreFullBackup(parsed, mode);
    const [
      convs,
      flds,
      docs,
      mems,
      reports,
      mmSessions,
      wfs,
      tasks,
      evts,
      rems,
      permPolicy,
      dLogs,
      logs,
      userSettings,
      cRuns,
      cActLogs,
      bConfig,
      specConfigs,
    ] = await Promise.all([
      getAllConversations(),
      getAllFolders(),
      getAllDocuments(),
      getAllMemories(),
      getAllResearchReports(),
      getAllMultimodalSessions(),
      getAllAgentWorkflows(),
      getAllProductivityTasks(),
      getAllCalendarEvents(),
      getAllReminders(),
      getPermissionPolicy(),
      getAllDeviceLogs(),
      getAllUsageLogs(),
      getSettings(),
      getAllCoreRuns(),
      getAllCoreActivityLogs(),
      getBudgetConfig(),
      getAllSpecialistConfigs(),
    ]);
    setConversations(convs);
    setFolders(flds);
    setDocuments(docs);
    setMemories(mems);
    setResearchReports(reports);
    setMultimodalAnalyses(mmSessions);
    setAgentWorkflows(wfs);
    setProductivityTasks(tasks);
    setCalendarEvents(evts);
    setReminders(rems);
    setPermissions(permPolicy);
    setDeviceLogs(dLogs);
    setUsageLogs(logs);
    setSettings(userSettings);
    setCoreRuns(cRuns);
    setCoreActivityLogs(cActLogs);
    setBudgetConfig(bConfig);
    setSpecialistConfigs(mergeSpecialistConfigs(specConfigs));
  };

  const handleClearAllData = async () => {
    await clearAllLocalData();
    setConversations([]);
    setFolders([]);
    setDocuments([]);
    setMemories([]);
    setResearchReports([]);
    setMultimodalAnalyses([]);
    setAgentWorkflows([]);
    setProductivityTasks([]);
    setCalendarEvents([]);
    setReminders([]);
    setPermissions(DEFAULT_PERMISSION_POLICY);
    setDeviceLogs([]);
    setUsageLogs([]);
    setCoreRuns([]);
    setCoreActivityLogs([]);
    setBudgetConfig(DEFAULT_BUDGET_CONFIG);
    setSpecialistConfigs(mergeSpecialistConfigs({}));
    setCachedResponses([]);
    setDiagnosticReports([]);
    setSettings(DEFAULT_SETTINGS);
    setActiveConversationId(null);
  };

  // Global keyboard shortcuts for desktop & tablet productivity
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const mod = (e.metaKey || e.ctrlKey) && !e.altKey;
      const key = e.key.toLowerCase();

      if (e.key === 'Escape') {
        if (showShortcuts) {
          e.preventDefault();
          setShowShortcuts(false);
          return;
        }
        if (saveDocModal) {
          e.preventDefault();
          setSaveDocModal(null);
          return;
        }
        if (costWarning) {
          e.preventDefault();
          setCostWarning(null);
          return;
        }
        if (showHeaderExport) {
          e.preventDefault();
          setShowHeaderExport(false);
          return;
        }
        if (sidebarOpen) {
          e.preventDefault();
          setSidebarOpen(false);
          return;
        }
        if (isStreaming) {
          e.preventDefault();
          abortControllerRef.current?.abort();
          setIsStreaming(false);
          return;
        }
        return;
      }

      if (!mod) return;

      // Cmd/Ctrl + K: Focus chat input
      if (key === 'k' && !e.shiftKey) {
        e.preventDefault();
        setShowShortcuts(false);
        setShowHeaderExport(false);
        setActiveView('chat');
        requestAnimationFrame(() => {
          textareaRef.current?.focus();
        });
        return;
      }

      // Cmd/Ctrl + N: Start new chat
      if (key === 'n' && !e.shiftKey) {
        e.preventDefault();
        setShowShortcuts(false);
        setShowHeaderExport(false);
        setSaveDocModal(null);
        setCostWarning(null);
        handleNewChat();
        requestAnimationFrame(() => {
          textareaRef.current?.focus();
        });
        return;
      }

      // Cmd/Ctrl + S: Save active conversation as document (or commit open modal)
      if (key === 's' && !e.shiftKey) {
        e.preventDefault();
        if (saveDocModal) {
          const now = Date.now();
          void handleSaveDocument({
            id: `doc_${now}_${Math.random().toString(36).slice(2, 7)}`,
            title: saveDocModal.title.trim() || 'Untitled Document',
            content: saveDocModal.content,
            format: 'markdown',
            folderId: saveDocModal.folderId,
            sourceConversationId: saveDocModal.sourceConversationId,
            tags: [],
            createdAt: now,
            updatedAt: now,
          }).then(() => {
            setSaveDocModal(null);
            setActiveView('documents');
            setShortcutNotice('Document saved.');
          });
          return;
        }

        if (activeConversation && activeConversation.messages.length > 0) {
          setShowHeaderExport(false);
          setSaveDocModal({
            title: activeConversation.title,
            content: conversationToMarkdown(activeConversation),
            sourceConversationId: activeConversation.id,
            folderId: null,
          });
        } else {
          setShortcutNotice('Send a message before saving the chat as a document.');
        }
        return;
      }

      // Cmd/Ctrl + Shift + F: Focus conversation search
      if (key === 'f' && e.shiftKey) {
        e.preventDefault();
        setSidebarOpen(true);
        requestAnimationFrame(() => {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        });
        return;
      }

      // Cmd/Ctrl + /: Toggle shortcuts cheat sheet
      if (e.key === '/' && !e.shiftKey) {
        e.preventDefault();
        setShowShortcuts((prev) => !prev);
        return;
      }

      // Cmd/Ctrl + 0..9: Switch primary workspace views
      if (!e.shiftKey && ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'].includes(e.key)) {
        e.preventDefault();
        const viewMap: Record<string, ActiveView> = {
          '0': 'core',
          '1': 'chat',
          '2': 'agent',
          '3': 'productivity',
          '4': 'research',
          '5': 'multimodal',
          '6': 'documents',
          '7': 'memory',
          '8': 'settings',
          '9': 'voice',
        };
        setActiveView(viewMap[e.key]);
        setShowShortcuts(false);
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [
    activeConversation,
    costWarning,
    handleNewChat,
    isStreaming,
    saveDocModal,
    showHeaderExport,
    showShortcuts,
    sidebarOpen,
  ]);

  if (!hydrated) {
    return (
      <div className="h-dvh w-screen flex flex-col items-center justify-center gap-3 bg-slate-50 dark:bg-[#090d14] text-slate-600 dark:text-slate-300 text-sm">
        <BrandMark size={56} glow />
        <span>Initializing JARVIS ZERO…</span>
      </div>
    );
  }

  const docFolders = folders.filter((f) => f.kind === 'document');
  const activeMemoriesCount = memories.filter((m) => m.enabled).length;
  const activePinnedCount = pinnedFacts.filter((f) => f.active).length;
  const isHomeScreen =
    activeView === 'chat' && (!activeConversation || activeConversation.messages.length === 0);
  const bottomNavActiveTab: BottomNavTab | null = isHomeScreen
    ? 'home'
    : activeView === 'chat'
      ? 'chats'
      : activeView === 'memory'
        ? 'memory'
        : activeView === 'settings'
          ? 'settings'
          : null;

  const openLocalMemoryModal = (tab: 'pinned' | 'notes' = 'pinned') => {
    setLocalMemoryModalTab(tab);
    setLocalMemoryModalOpen(true);
  };

  return (
    <div className="h-dvh w-screen overflow-hidden flex bg-slate-50 dark:bg-[#090d14] text-slate-900 dark:text-slate-100">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeView={activeView}
        onSelectView={(v) => {
          if (v === 'research') setPendingResearchTopic('');
          setActiveView(v);
        }}
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectConversation={(id) => setActiveConversationId(id)}
        onNewChat={handleNewChat}
        onRenameConversation={(id, title) =>
          mutateConversation(id, (c) => ({ ...c, title, updatedAt: Date.now() }))
        }
        onDeleteConversation={handleDeleteConversation}
        onToggleFavorite={(id) =>
          mutateConversation(id, (c) => ({
            ...c,
            isFavorite: !c.isFavorite,
            updatedAt: Date.now(),
          }))
        }
        onToggleArchive={(id) =>
          mutateConversation(id, (c) => ({
            ...c,
            isArchived: !c.isArchived,
            updatedAt: Date.now(),
          }))
        }
        onMoveConversationToFolder={(id, folderId) =>
          mutateConversation(id, (c) => ({ ...c, folderId, updatedAt: Date.now() }))
        }
        onSaveConversationAsDocument={(conv) =>
          setSaveDocModal({
            title: conv.title,
            content: conversationToMarkdown(conv),
            sourceConversationId: conv.id,
            folderId: null,
          })
        }
        onExportConversation={handleExportConversation}
        folders={folders}
        onCreateFolder={handleCreateFolder}
        onDeleteFolder={handleDeleteFolder}
        documentsCount={documents.length}
        memoriesCount={activeMemoriesCount}
        pinnedFactsCount={activePinnedCount}
        savedNotesCount={savedNotes.length}
        researchCount={researchReports.length}
        multimodalCount={multimodalAnalyses.length}
        activeWorkflowsCount={
          agentWorkflows.filter((w) =>
            ['planning', 'ready', 'running', 'paused', 'waiting_approval'].includes(w.status)
          ).length
        }
        corePendingCount={
          coreRuns.filter((r) => r.status === 'running' || r.status === 'waiting_approval').length
        }
        openTasksCount={productivityTasks.filter((t) => t.status !== 'completed').length}
        vaultDocsCount={vaultStats?.documentCount ?? 0}
        voiceActive={voice.isListening || voice.isSpeaking || voice.isWakeListening}
        memoryEnabled={settings.memoryEnabled}
        searchInputRef={searchInputRef}
        onOpenLocalMemory={() => openLocalMemoryModal('pinned')}
        onOpenShortcuts={() => setShowShortcuts(true)}
        isMac={isMac}
      />

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 h-full flex flex-col">
        {/* Compact Top App Bar (hidden on Home Screen and dedicated Knowledge Vault dashboard) */}
        {!isHomeScreen && activeView !== 'vault' && (
          <header className="h-[52px] shrink-0 px-3 sm:px-5 border-b border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-[#0b0f17]/90 backdrop-blur-md flex items-center justify-between gap-3 pt-safe z-30">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-1 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <BrandMark size={24} className="lg:hidden" />
            <h1 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
              {activeView === 'core'
                ? 'JARVIS CORE Control Centre'
                : activeView === 'chat'
                  ? activeConversation?.title || 'New Conversation'
                  : activeView === 'voice'
                    ? 'Voice Mode & Control Centre'
                    : activeView === 'agent'
                      ? 'Agent Control Centre'
                      : activeView === 'productivity'
                        ? 'Personal Productivity'
                        : activeView === 'research'
                          ? 'Deep Research'
                          : activeView === 'multimodal'
                            ? 'Multimodal Analysis'
                            : activeView === 'documents'
                              ? 'Saved Documents'
                              : activeView === 'memory'
                                ? 'Personal Memory'
                                : 'Settings'}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => openLocalMemoryModal('pinned')}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-medium border border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/20 min-h-[40px] whitespace-nowrap shrink-0 transition"
              title="Manage Pinned Memory & Offline Study Notes"
              aria-label={`Memory active (${activePinnedCount})`}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-3.5 h-3.5 text-cyan-500 shrink-0"
                aria-hidden="true"
              >
                <path d="M9.5 3A3.5 3.5 0 0 0 6 6.5c0 .4.07.78.2 1.13A3.5 3.5 0 0 0 4 11a3.5 3.5 0 0 0 1.4 2.8A3.5 3.5 0 0 0 7 19.5c1.38 0 2.57-.8 3.14-1.95" />
                <path d="M14.5 3A3.5 3.5 0 0 1 18 6.5c0 .4-.07.78-.2 1.13A3.5 3.5 0 0 1 20 11a3.5 3.5 0 0 1-1.4 2.8A3.5 3.5 0 0 1 17 19.5c-1.38 0-2.57-.8-3.14-1.95" />
                <path d="M12 3v17" />
              </svg>
              <span className="tabular-nums">Memory active ({activePinnedCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView(activeView === 'voice' ? 'chat' : 'voice')}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-medium min-h-[40px] transition ${
                activeView === 'voice'
                  ? 'bg-sky-600 text-white hover:bg-sky-500'
                  : voice.isListening || voice.isSpeaking || voice.isWakeListening
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="Open Voice Mode (Cmd/Ctrl+9)"
              aria-label={activeView === 'voice' ? 'Return to chat' : 'Open Voice Mode'}
            >
              <Radio className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">
                {activeView === 'voice' ? 'Text Chat' : 'Voice Mode'}
              </span>
            </button>

            {activeView === 'chat' && activeConversation && activeConversation.messages.length > 0 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowHeaderExport((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
                >
                  <BookmarkPlus className="w-4 h-4 text-sky-500" />
                  <span className="hidden sm:inline">Save / Export</span>
                </button>

                {showHeaderExport && (
                  <div className="absolute right-0 mt-1.5 w-48 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-1.5 text-xs space-y-1 z-40">
                    <button
                      type="button"
                      onClick={() => {
                        setSaveDocModal({
                          title: activeConversation.title,
                          content: conversationToMarkdown(activeConversation),
                          sourceConversationId: activeConversation.id,
                          folderId: null,
                        });
                        setShowHeaderExport(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                    >
                      <FileText className="w-3.5 h-3.5 text-sky-500" />
                      <span>Save as Document</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleExportConversation(activeConversation, 'markdown');
                        setShowHeaderExport(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export Markdown (.md)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleExportConversation(activeConversation, 'pdf');
                        setShowHeaderExport(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export PDF (.pdf)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleExportConversation(activeConversation, 'text');
                        setShowHeaderExport(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export Plain Text (.txt)</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowShortcuts(true)}
              className="hidden sm:flex p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px] min-w-[40px] items-center justify-center"
              aria-label="Keyboard shortcuts"
              title={`Keyboard shortcuts (${isMac ? '⌘/' : 'Ctrl+/'})`}
            >
              <Keyboard className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() =>
                updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
              }
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px] min-w-[40px] flex items-center justify-center"
              aria-label="Toggle light or dark theme"
              title="Toggle theme"
            >
              {settings.theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={handleNewChat}
              className="lg:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px] min-w-[40px] flex items-center justify-center"
              aria-label="New chat"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>
          </header>
        )}

        {/* Active Background Workflow / Approval Indicator when outside Agent Hub */}
        {activeView !== 'agent' &&
          agentWorkflows.some((w) => w.status === 'running' || w.status === 'waiting_approval') && (
            <div className="shrink-0 px-4 py-2 bg-sky-500/10 border-b border-sky-500/20 flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-800 dark:text-slate-200 truncate">
                {agentWorkflows.some((w) => w.status === 'waiting_approval')
                  ? 'An autonomous workflow is waiting for your approval.'
                  : 'Autonomous workflow running in background session…'}
              </span>
              <button
                type="button"
                onClick={() => setActiveView('agent')}
                className="px-3 py-1 rounded-lg bg-sky-600 text-white font-semibold shrink-0"
              >
                Open Agent Hub
              </button>
            </div>
          )}

        {/* Active JARVIS CORE Banner when outside CORE */}
        {activeView !== 'core' &&
          coreRuns.some((r) => r.status === 'running' || r.status === 'waiting_approval') && (
            <div className="shrink-0 px-4 py-2 bg-amber-500/10 border-b border-amber-500/25 flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-800 dark:text-slate-200 truncate">
                {coreRuns.some((r) => r.status === 'waiting_approval')
                  ? 'JARVIS CORE has an orchestrated action awaiting your approval.'
                  : 'JARVIS CORE multi-agent coordination is running…'}
              </span>
              <button
                type="button"
                onClick={() => setActiveView('core')}
                className="px-3 py-1 rounded-lg bg-sky-600 text-white font-semibold shrink-0"
              >
                Open JARVIS CORE
              </button>
            </div>
          )}

        {/* Active View Switcher */}
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              Loading view…
            </div>
          }
        >
        {activeView === 'core' && (
          <JarvisCoreView
            coreRuns={coreRuns}
            activityLogs={coreActivityLogs}
            budget={budgetConfig}
            specialistConfigs={specialistConfigs}
            cachedResponses={cachedResponses}
            diagnosticReports={diagnosticReports}
            permissions={permissions}
            usageLogs={usageLogs}
            memories={memories}
            workflows={agentWorkflows}
            settings={settings}
            serverHasApiKey={serverHasApiKey}
            onCreateRun={async (objective, autoRun) => {
              const res = await jarvisCore.createOrchestratedRun(objective, coreRuntimeContext);
              if (!res.ok || !res.run) {
                throw new Error(res.error || 'Failed to plan orchestrated objective.');
              }
              if (autoRun) {
                void jarvisCore.executeRun(res.run.id, coreRuntimeContext);
              }
            }}
            onRunRun={async (runId) => {
              void jarvisCore.executeRun(runId, coreRuntimeContext);
            }}
            onPauseRun={async (runId) => {
              const target = coreRunsRef.current.find((r) => r.id === runId);
              if (target) {
                await handleSaveCoreRun({
                  ...target,
                  status: 'paused',
                  updatedAt: Date.now(),
                });
              }
              jarvisCore.pauseRunSignal(runId);
            }}
            onCancelRun={async (runId) => {
              const target = coreRunsRef.current.find((r) => r.id === runId);
              if (target) {
                await handleSaveCoreRun({
                  ...target,
                  status: 'cancelled',
                  pendingApproval: null,
                  updatedAt: Date.now(),
                });
              }
              jarvisCore.pauseRunSignal(runId);
            }}
            onResolveApproval={async (runId, approved) => {
              await jarvisCore.resolvePendingApproval(runId, approved, coreRuntimeContext);
            }}
            onDeleteRun={async (runId) => {
              jarvisCore.pauseRunSignal(runId);
              await dbDeleteCoreRun(runId);
              setCoreRuns((prev) => prev.filter((r) => r.id !== runId));
            }}
            onSaveRunToDocuments={(title, content) => {
              const now = Date.now();
              void handleSaveDocDirect({
                id: `doc_${now}_${Math.random().toString(36).slice(2, 7)}`,
                title,
                content,
                format: 'markdown',
                folderId: null,
                tags: ['jarvis-core'],
                createdAt: now,
                updatedAt: now,
              });
              setShortcutNotice('JARVIS CORE deliverable saved to Documents.');
            }}
            onDiscussRunInChat={(run) => {
              const now = Date.now();
              const conv: Conversation = {
                id: `conv_${now}_${Math.random().toString(36).slice(2, 7)}`,
                title: `CORE: ${run.title}`.slice(0, 60),
                folderId: null,
                isFavorite: false,
                isArchived: false,
                createdAt: now,
                updatedAt: now,
                messages: [
                  {
                    id: `msg_${now}_u`,
                    role: 'user',
                    content: run.objective,
                    timestamp: now,
                  },
                  {
                    id: `msg_${now + 1}_a`,
                    role: 'assistant',
                    content:
                      run.verification?.synthesizedReport ||
                      run.subtasks
                        .filter((s) => s.output)
                        .map((s) => `### ${s.title}\n\n${s.output}`)
                        .join('\n\n') ||
                      'Orchestrated run details loaded.',
                    timestamp: now + 1,
                  },
                ],
                taskPlan: [],
                totalTokens: run.totalTokens,
              };
              void persistConversation(conv);
              setActiveConversationId(conv.id);
              setActiveView('chat');
            }}
            onUpdateSpecialistConfig={handleUpdateSpecialistConfig}
            onUpdateBudget={handleUpdateBudget}
            onUpdateSettings={updateSettings}
            onUpdatePermissions={async (next) => {
              setPermissions(next);
              permissionsRef.current = next;
              await dbSavePermissionPolicy(next);
            }}
            onClearCache={async () => {
              await dbClearResponseCache();
              setCachedResponses([]);
            }}
            onClearActivityLogs={async () => {
              await dbClearCoreActivityLogs();
              setCoreActivityLogs([]);
            }}
            onRunDiagnostics={async () => {
              const report = await runSystemDiagnostics({
                permissions: permissionsRef.current,
                budget: budgetConfigRef.current,
                usageLogs: usageLogsRef.current,
                coreRuns: coreRunsRef.current,
                workflows: workflowsRef.current,
                activityLogs: coreActivityLogs,
              });
              await dbSaveDiagnosticReport(report);
              setDiagnosticReports((prev) => [report, ...prev].slice(0, 30));
              await handleAppendCoreActivityLog({
                id: `cact_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                timestamp: Date.now(),
                source: 'diagnostics',
                severity: report.overallStatus === 'healthy' ? 'success' : 'warning',
                actor: 'System Self-Diagnostics',
                action: `Audit ${report.overallStatus}`,
                detail: `${report.checks.filter((c) => c.status === 'healthy').length}/${report.checks.length} checks healthy`,
              });
              return report;
            }}
            onOpenMemoryManager={() => setActiveView('memory')}
          />
        )}

        {activeView === 'agent' && (
          <AgentControlView
            workflows={agentWorkflows}
            permissions={permissions}
            deviceLogs={deviceLogs}
            onCreateWorkflow={async (objective, autoRun) => {
              const res = await createWorkflowFromObjective(objective, agentRuntimeContext);
              if (!res.ok || !res.workflow) {
                throw new Error(res.error || 'Failed to plan workflow.');
              }
              if (autoRun) {
                void agentRunner.runWorkflow(res.workflow.id, agentRuntimeContext);
              }
            }}
            onRunWorkflow={async (wfId) => {
              void agentRunner.runWorkflow(wfId, agentRuntimeContext);
            }}
            onPauseWorkflow={async (wfId) => {
              const target = workflowsRef.current.find((w) => w.id === wfId);
              if (target) {
                await handleSaveWorkflow({
                  ...target,
                  status: 'paused',
                  updatedAt: Date.now(),
                });
              }
              agentRunner.pauseWorkflowSignal(wfId);
            }}
            onCancelWorkflow={async (wfId) => {
              const target = workflowsRef.current.find((w) => w.id === wfId);
              if (target) {
                const cancelled: AgentWorkflow = {
                  ...target,
                  status: 'cancelled',
                  pendingApproval: null,
                  updatedAt: Date.now(),
                };
                cancelled.summaryReport = buildWorkflowCompletionReport(cancelled);
                await handleSaveWorkflow(cancelled);
              }
              agentRunner.pauseWorkflowSignal(wfId);
            }}
            onResolveApproval={async (wfId, approved) => {
              await agentRunner.resolvePendingApproval(wfId, approved, agentRuntimeContext);
            }}
            onDeleteWorkflow={async (wfId) => {
              agentRunner.pauseWorkflowSignal(wfId);
              await dbDeleteAgentWorkflow(wfId);
              setAgentWorkflows((prev) => prev.filter((w) => w.id !== wfId));
            }}
            onUpdatePermissions={async (next) => {
              setPermissions(next);
              permissionsRef.current = next;
              await dbSavePermissionPolicy(next);
            }}
            onAppendDeviceLog={handleAppendDeviceLog}
            onClearDeviceLogs={async () => {
              await dbClearDeviceLogs();
              setDeviceLogs([]);
            }}
            onSaveReportAsDocument={(title, content) => {
              const now = Date.now();
              void handleSaveDocDirect({
                id: `doc_${now}_${Math.random().toString(36).slice(2, 7)}`,
                title,
                content,
                format: 'markdown',
                folderId: null,
                tags: ['agent-report'],
                createdAt: now,
                updatedAt: now,
              });
              setShortcutNotice('Workflow report saved to Documents.');
            }}
            onSendAttachmentsToChat={(atts) => {
              setAttachments((prev) => [...prev, ...atts]);
              setActiveView('chat');
              setShortcutNotice(`Attached ${atts.length} file(s) to Chat.`);
            }}
          />
        )}

        {activeView === 'productivity' && (
          <ProductivityView
            tasks={productivityTasks}
            events={calendarEvents}
            reminders={reminders}
            onSaveTask={handleSaveTask}
            onDeleteTask={handleDeleteTask}
            onSaveEvent={handleSaveEvent}
            onDeleteEvent={handleDeleteEvent}
            onSaveReminder={handleSaveReminder}
            onDeleteReminder={handleDeleteReminder}
          />
        )}

        {activeView === 'research' && (
          <DeepResearchView
            reports={researchReports}
            onSaveReport={(rep) => void handleSaveResearchReport(rep)}
            onDeleteReport={(id) => void handleDeleteResearchReport(id)}
            onSaveToDocuments={(title, content) => {
              const now = Date.now();
              void handleSaveDocument({
                id: `doc_${now}_${Math.random().toString(36).slice(2, 7)}`,
                title,
                content,
                format: 'markdown',
                folderId: null,
                tags: ['research'],
                createdAt: now,
                updatedAt: now,
              });
              setShortcutNotice('Research report saved to Documents.');
            }}
            onAskFollowUpInChat={(rep) => void handleAskResearchFollowUpInChat(rep)}
            onRecordUsage={handleRecordUsage}
            memories={memories}
            memoryEnabled={settings.memoryEnabled}
            initialTopic={pendingResearchTopic}
          />
        )}

        {activeView === 'multimodal' && (
          <MultimodalView
            sessions={multimodalAnalyses}
            onSaveSession={(sess) => void handleSaveMultimodalSession(sess)}
            onDeleteSession={(id) => void handleDeleteMultimodalSession(id)}
            onSaveToDocuments={(title, content) => {
              const now = Date.now();
              void handleSaveDocument({
                id: `doc_${now}_${Math.random().toString(36).slice(2, 7)}`,
                title,
                content,
                format: 'markdown',
                folderId: null,
                tags: ['multimodal'],
                createdAt: now,
                updatedAt: now,
              });
              setShortcutNotice('Analysis saved to Documents.');
            }}
            onRecordUsage={handleRecordUsage}
            memories={memories}
            memoryEnabled={settings.memoryEnabled}
          />
        )}

        {activeView === 'documents' && (
          <DocumentsView
            documents={documents}
            folders={folders}
            onSaveDocument={handleSaveDocument}
            onDeleteDocument={handleDeleteDocument}
            onCreateFolder={handleCreateFolder}
            onDeleteFolder={handleDeleteFolder}
            onContinueInChat={handleContinueDocumentInChat}
          />
        )}

        {activeView === 'memory' && (
          <MemoryView
            memories={memories}
            memoryEnabled={settings.memoryEnabled}
            onToggleMemorySystem={(enabled) => updateSettings({ memoryEnabled: enabled })}
            onSaveMemory={handleSaveMemory}
            onDeleteMemory={handleDeleteMemory}
            pinnedFacts={pinnedFacts}
            onAddPinnedFact={(factText) => {
              const res = addPinnedFact(factText);
              setPinnedFacts(res.facts);
              return res;
            }}
            onTogglePinnedFact={(id) => setPinnedFacts(togglePinnedFact(id))}
            onDeletePinnedFact={(id) => setPinnedFacts(deletePinnedFact(id))}
          />
        )}

        {activeView === 'voice' && (
          <VoiceStudioView
            messages={activeConversation?.messages ?? []}
            conversationTitle={activeConversation?.title || 'New Conversation'}
            isStreaming={isStreaming}
            hasPendingApproval={Boolean(pendingContinuation)}
            voiceState={voice.voiceState}
            isListening={voice.isListening}
            isWakeListening={voice.isWakeListening}
            isSpeaking={voice.isSpeaking}
            speakingMessageId={voice.speakingMessageId}
            isTranscribingFallback={voice.isTranscribingFallback}
            sttSupported={voice.sttSupported}
            sttMode={voice.sttMode}
            ttsSupported={voice.ttsSupported}
            micPermission={voice.micPermission}
            waveformLevels={voice.waveformLevels}
            interimTranscript={interimTranscript}
            sttError={voice.sttError}
            ttsNotice={voice.ttsNotice}
            voices={voice.voices}
            settings={settings}
            onUpdateSettings={(partial) => void updateSettings(partial)}
            onStartListening={() => void voice.startListening()}
            onStopListening={voice.stopListening}
            onStopSpeaking={voice.stopSpeaking}
            onSpeakMessage={(content, id) => void voice.speak(content, id)}
            onSendVoicePrompt={(prompt) => void handleSendMessage(prompt, true)}
            onStopGeneration={handleStopStreaming}
            onReturnToText={() => {
              voice.stopListening();
              voice.stopSpeaking();
              setActiveView('chat');
            }}
            onRequestMicPermission={voice.requestMicrophonePermission}
            onClearSttError={voice.clearSttError}
            onClearTtsNotice={voice.clearTtsNotice}
            onApproveTool={(actionId) => void resolveToolPermission(actionId, true)}
            onDeclineTool={(actionId) => void resolveToolPermission(actionId, false)}
            onTestVoice={() =>
              void voice.speak('JARVIS ZERO voice intelligence is configured and ready.')
            }
          />
        )}

        {activeView === 'vault' && (
          <KnowledgeVaultView
            onBack={() => setActiveView('chat')}
            onAskJarvisAboutVault={(promptText, docTitle) =>
              void handleAskVaultInChat(promptText, docTitle)
            }
            onStatsUpdated={setVaultStats}
          />
        )}

        {activeView === 'settings' && (
          <SettingsView
            settings={settings}
            onUpdateSettings={updateSettings}
            usageLogs={usageLogs}
            onResetUsageLogs={async () => {
              await clearUsageLogs();
              setUsageLogs([]);
            }}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onClearAllData={handleClearAllData}
            voices={voice.voices}
            ttsSupported={voice.ttsSupported}
            sttSupported={voice.sttSupported}
            onTestVoice={() =>
              void voice.speak('JARVIS ZERO voice synthesis is configured and ready.')
            }
            onOpenVoiceCentre={() => setActiveView('voice')}
            onOpenJarvisCore={() => setActiveView('core')}
            onOpenLocalMemory={() => openLocalMemoryModal('pinned')}
            pinnedFactsCount={activePinnedCount}
            savedNotesCount={savedNotes.length}
            serverHasApiKey={serverHasApiKey}
          />
        )}
        </Suspense>

        {activeView === 'chat' && isHomeScreen && (
          <HomeScreen
            inputText={inputText}
            onInputChange={setInputText}
            onSendMessage={(overrideText) => void handleSendMessage(overrideText)}
            onStopStreaming={handleStopStreaming}
            isStreaming={isStreaming}
            attachments={attachments}
            onRemoveAttachment={(id) =>
              setAttachments((prev) => prev.filter((a) => a.id !== id))
            }
            onOpenAttachSheet={() => setAttachSheetOpen(true)}
            fileError={fileError}
            onClearFileError={() => setFileError(null)}
            isListening={voice.isListening}
            isSpeaking={voice.isSpeaking}
            isTranscribingFallback={voice.isTranscribingFallback}
            interimTranscript={interimTranscript}
            sttSupported={voice.sttSupported}
            sttError={voice.sttError}
            onClearSttError={voice.clearSttError}
            onStartListening={() => void voice.startListening()}
            onStopListening={voice.stopListening}
            onStopSpeaking={voice.stopSpeaking}
            textareaRef={textareaRef}
            intelligenceMode={settings.intelligenceMode}
            onChangeIntelligenceMode={(mode) =>
              void updateSettings({ intelligenceMode: mode })
            }
            model={settings.model}
            onToggleModel={() =>
              void updateSettings({
                model:
                  settings.model === 'gemini-4-hydrogen'
                    ? 'gemini-3.1-flash-lite'
                    : 'gemini-4-hydrogen',
              })
            }
            activePinnedCount={activePinnedCount}
            serverHasApiKey={serverHasApiKey}
            onOpenSidebar={() => setSidebarOpen(true)}
            onOpenLocalMemory={() => openLocalMemoryModal('pinned')}
            onOpenVoiceMode={() => setActiveView('voice')}
            onOpenResearch={() => {
              const draft = inputText.trim();
              if (draft) {
                setPendingResearchTopic(draft);
                setInputText('');
              }
              setActiveView('research');
            }}
            onOpenTasks={() => setActiveView('productivity')}
            onOpenFiles={() => setActiveView('documents')}
            onOpenVault={() => setActiveView('vault')}
            onOpenLiveVision={() => setLiveVisionModalOpen(true)}
            vaultDocCount={vaultStats?.documentCount ?? 0}
          />
        )}

        {activeView === 'chat' && !isHomeScreen && activeConversation && (
          <main className="flex-1 min-h-0 flex flex-col">
            {/* Active Multi-Step Task Plan Bar */}
            {activeConversation.taskPlan.length > 0 && (
              <TaskPlanBar steps={activeConversation.taskPlan} />
            )}

            {/* Chat Messages Scroll Feed */}
            <div className="flex-1 overflow-y-auto py-3">
              <div className="pb-4">
                <Suspense fallback={null}>
                  {activeConversation.messages.map((msg, idx) => {
                    const isLast = idx === activeConversation.messages.length - 1;
                    return (
                      <MessageItem
                        key={msg.id}
                        message={msg}
                        isStreaming={isStreaming && isLast && msg.role === 'assistant'}
                        isSpeakingThis={voice.speakingMessageId === msg.id}
                        ttsSupported={voice.ttsSupported}
                        onEditAndResend={handleEditAndResend}
                        onRegenerate={handleRegenerate}
                        onFeedback={(msgId, fb) =>
                          mutateConversation(activeConversation.id, (c) => ({
                            ...c,
                            messages: c.messages.map((m) =>
                              m.id === msgId ? { ...m, feedback: fb } : m
                            ),
                          }))
                        }
                        onSpeak={(content, msgId) => voice.speak(content, msgId)}
                        onStopSpeaking={voice.stopSpeaking}
                        onSaveAsDocument={(m) =>
                          setSaveDocModal({
                            title: `${activeConversation.title} — Note`,
                            content: m.content,
                            sourceConversationId: activeConversation.id,
                            folderId: null,
                          })
                        }
                        onSaveLocalNote={(m) => {
                          const saved = addSavedNote({
                            title: deriveNoteTitle(m.content),
                            content: m.content,
                            tag: deriveNoteTag(m.mode, m.content),
                          });
                          if (saved.ok) {
                            setSavedNotes(saved.notes);
                            setShortcutNotice('Saved to offline Study Notes.');
                          }
                        }}
                        onApproveTool={(actionId) => void resolveToolPermission(actionId, true)}
                        onDeclineTool={(actionId) => void resolveToolPermission(actionId, false)}
                      />
                    );
                  })}
                </Suspense>
                <div ref={messagesEndRef} />
              </div>
            </div>

            {/* Bottom Thumb-Zone Composer */}
            <div className="shrink-0 border-t border-slate-200 dark:border-slate-800/80 bg-white/95 dark:bg-[#0b0f17]/95 backdrop-blur-md px-3 sm:px-6 pt-2.5 pb-safe">
              <div className="mx-auto max-w-3xl space-y-2">
                {fileError && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                    <span>{fileError}</span>
                    <button type="button" onClick={() => setFileError(null)}>
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {voice.sttError && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                    <span>{voice.sttError}</span>
                    <button type="button" onClick={voice.clearSttError}>
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {interimTranscript && (
                  <div className="text-xs text-sky-600 dark:text-sky-400 px-1 truncate">
                    Listening: {interimTranscript}…
                  </div>
                )}

                {voice.isTranscribingFallback && (
                  <div className="text-xs text-sky-600 dark:text-sky-400 px-1">
                    Transcribing recorded voice input…
                  </div>
                )}

                {voice.isSpeaking && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/30 px-3 py-1.5 text-xs text-sky-800 dark:text-sky-200">
                    <span>JARVIS ZERO is speaking…</span>
                    <button
                      type="button"
                      onClick={voice.stopSpeaking}
                      className="inline-flex items-center gap-1 font-semibold underline underline-offset-2"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>Stop</span>
                    </button>
                  </div>
                )}

                {/* Pre-Send Attachment Chips */}
                {attachments.length > 0 && (
                  <div className="flex flex-wrap gap-1.5" aria-label="Selected attachments">
                    {attachments.map((att) => (
                      <div
                        key={att.id}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#1b212c] pl-2 pr-1 py-1 text-xs max-w-[230px]"
                      >
                        {att.kind === 'image' && att.previewUrl ? (
                          <img
                            src={att.previewUrl}
                            alt={att.name}
                            referrerPolicy="no-referrer"
                            className="w-6 h-6 rounded-lg object-cover shrink-0"
                          />
                        ) : att.isSavedNote ? (
                          <span className="w-6 h-6 rounded-lg bg-amber-500/15 text-amber-500 dark:text-amber-400 flex items-center justify-center shrink-0">
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.9"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            >
                              <path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                            </svg>
                          </span>
                        ) : att.kind === 'audio' ? (
                          <span className="w-6 h-6 rounded-lg bg-sky-500/15 text-sky-500 flex items-center justify-center shrink-0">
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.9"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            >
                              <path d="M9 18V5l12-2v13" />
                              <circle cx="6" cy="18" r="3" />
                              <circle cx="18" cy="16" r="3" />
                            </svg>
                          </span>
                        ) : (
                          <span className="w-6 h-6 rounded-lg bg-emerald-500/15 text-emerald-500 dark:text-emerald-400 flex items-center justify-center shrink-0">
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.9"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            >
                              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                              <polyline points="14 2 14 8 20 8" />
                            </svg>
                          </span>
                        )}
                        <div className="min-w-0">
                          <div className="font-medium truncate text-slate-800 dark:text-slate-100 leading-tight">
                            {att.name}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums truncate">
                            {att.isSavedNote
                              ? `Note · ${att.noteTag || 'Saved'}`
                              : formatFileSize(att.size)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                          }
                          className="min-h-[28px] min-w-[28px] rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-400 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors shrink-0"
                          aria-label={`Remove ${att.name}`}
                          title={`Remove ${att.name}`}
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="w-3.5 h-3.5"
                            aria-hidden="true"
                          >
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Input Box & Controls */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 px-3 py-2 focus-within:border-sky-500/70 transition">
                  <textarea
                    ref={textareaRef}
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSendMessage();
                      }
                    }}
                    placeholder="Message JARVIS ZERO…"
                    rows={1}
                    className="w-full max-h-36 resize-none bg-transparent text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none py-1.5"
                    aria-label="Message input"
                  />

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setAttachSheetOpen(true)}
                        className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 min-h-[44px] min-w-[44px] flex items-center justify-center transition-colors"
                        title="Attach photo, document, or saved note"
                        aria-label="Open attachment menu"
                        aria-haspopup="dialog"
                        aria-expanded={attachSheetOpen}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="w-5 h-5"
                          aria-hidden="true"
                        >
                          <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                        </svg>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (voice.isListening) {
                            voice.stopListening();
                          } else {
                            void voice.startListening();
                          }
                        }}
                        className={`p-2 rounded-xl min-h-[44px] min-w-[44px] flex items-center justify-center transition ${
                          voice.isListening
                            ? 'bg-rose-600 text-white'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                        }`}
                        title={
                          voice.sttSupported
                            ? voice.isListening
                              ? 'Stop voice input'
                              : 'Dictate message'
                            : 'Voice input not supported in this browser'
                        }
                        aria-label={voice.isListening ? 'Stop voice input' : 'Start voice input'}
                      >
                        {voice.isListening ? (
                          <MicOff className="w-5 h-5" />
                        ) : (
                          <Mic className="w-5 h-5" />
                        )}
                      </button>

                      <select
                        value={settings.intelligenceMode}
                        onChange={(e) =>
                          void updateSettings({
                            intelligenceMode: e.target.value as IntelligenceMode,
                          })
                        }
                        aria-label="Intelligence mode"
                        className="px-2.5 py-1.5 rounded-xl bg-transparent hover:bg-slate-200/70 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 min-h-[40px] focus:outline-none"
                      >
                        <option value="fast" className="bg-white dark:bg-slate-900">
                          Fast
                        </option>
                        <option value="standard" className="bg-white dark:bg-slate-900">
                          Standard (Auto)
                        </option>
                        <option value="reasoning" className="bg-white dark:bg-slate-900">
                          Deep Thinking
                        </option>
                        <option value="research" className="bg-white dark:bg-slate-900">
                          Research
                        </option>
                        <option value="image" className="bg-white dark:bg-slate-900">
                          Image/Diagram
                        </option>
                        <option value="audio" className="bg-white dark:bg-slate-900">
                          Audio
                        </option>
                        <option value="document" className="bg-white dark:bg-slate-900">
                          Document
                        </option>
                        <option value="coding" className="bg-white dark:bg-slate-900">
                          Coding
                        </option>
                      </select>

                      <button
                        type="button"
                        onClick={() => {
                          const draft = inputText.trim();
                          if (draft) {
                            setPendingResearchTopic(draft);
                            setInputText('');
                          }
                          setActiveView('research');
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium text-sky-700 dark:text-sky-300 hover:bg-sky-500/10 min-h-[40px] whitespace-nowrap"
                        title="Open Deep Research workspace"
                      >
                        <Globe className="w-3.5 h-3.5 shrink-0" />
                        <span className="hidden sm:inline">Deep Research</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          updateSettings({
                            model:
                              settings.model === 'gemini-4-hydrogen'
                                ? 'gemini-3.1-flash-lite'
                                : 'gemini-4-hydrogen',
                          })
                        }
                        className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 min-h-[40px] whitespace-nowrap"
                        title="Switch between Primary and Economy model"
                      >
                        {settings.model === 'gemini-3.1-flash-lite'
                          ? 'Flash Lite · Eco'
                          : 'Hydrogen'}
                      </button>
                    </div>

                    {isStreaming ? (
                      <button
                        type="button"
                        onClick={handleStopStreaming}
                        className="inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500 min-h-[44px]"
                        aria-label="Stop response"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>Stop</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleSendMessage()}
                        disabled={!inputText.trim() && attachments.length === 0}
                        className="inline-flex items-center justify-center rounded-xl bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-40 disabled:pointer-events-none transition min-h-[44px] min-w-[44px]"
                        aria-label="Send message"
                      >
                        <ArrowUp className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </main>
        )}

        {/* Fixed Bottom Navigation Bar */}
        <BottomNavBar
          activeTab={bottomNavActiveTab}
          onSelectHome={handleNewChat}
          onSelectChats={() => {
            const recent =
              conversations.find((c) => !c.isArchived && c.messages.length > 0) ||
              conversations.find((c) => !c.isArchived) ||
              conversations[0];
            if (bottomNavActiveTab === 'chats') {
              setSidebarOpen(true);
              return;
            }
            if (recent) {
              setActiveConversationId(recent.id);
              setActiveView('chat');
            } else {
              setSidebarOpen(true);
              setShortcutNotice('No saved chats yet — ask JARVIS to start one.');
            }
          }}
          onSelectMemory={() => setActiveView('memory')}
          onSelectSettings={() => setActiveView('settings')}
        />

        {/* Always-mounted Local Attachment File Inputs */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => {
            void handleFilesSelected(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => {
            void handleFilesSelected(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />
        <input
          ref={filesInputRef}
          type="file"
          accept=".pdf,.txt,.md,.csv,.json,.doc,.docx"
          multiple
          onChange={(e) => {
            void handleFilesSelected(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />
      </div>

      {/* Cost Control Warning Modal */}
      {costWarning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Large Request Warning
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  This request is estimated at{' '}
                  <strong className="tabular-nums">
                    {costWarning.estimatedTokens.toLocaleString()} tokens
                  </strong>{' '}
                  (above your {settings.tokenWarningThreshold.toLocaleString()}-token alert threshold).
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tip: Use Flash Lite (Eco) or trim attached text to conserve free-tier quota.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCostWarning(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium min-h-[40px]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={costWarning.onConfirm}
                className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-medium hover:bg-sky-500 min-h-[40px]"
              >
                Send Request
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Save as Document Modal */}
      {saveDocModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Save to Documents
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Document Title
                </label>
                <input
                  type="text"
                  value={saveDocModal.title}
                  onChange={(e) =>
                    setSaveDocModal({ ...saveDocModal, title: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none min-h-[44px]"
                />
              </div>

              {docFolders.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Folder
                  </label>
                  <select
                    value={saveDocModal.folderId ?? ''}
                    onChange={(e) =>
                      setSaveDocModal({
                        ...saveDocModal,
                        folderId: e.target.value || null,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 min-h-[44px]"
                  >
                    <option value="">No folder</option>
                    {docFolders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSaveDocModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium min-h-[40px]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const now = Date.now();
                  await handleSaveDocument({
                    id: `doc_${now}_${Math.random().toString(36).slice(2, 7)}`,
                    title: saveDocModal.title.trim() || 'Untitled Document',
                    content: saveDocModal.content,
                    format: 'markdown',
                    folderId: saveDocModal.folderId,
                    sourceConversationId: saveDocModal.sourceConversationId,
                    tags: [],
                    createdAt: now,
                    updatedAt: now,
                  });
                  setSaveDocModal(null);
                  setActiveView('documents');
                }}
                className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-medium hover:bg-sky-500 min-h-[40px]"
              >
                Save Document
              </button>
            </div>
          </div>
        </div>
      )}

      {attachSheetOpen && (
        <Suspense fallback={null}>
          <AttachmentBottomSheet
            open={attachSheetOpen}
            savedNotes={savedNotes}
            attachedNoteIds={attachments
              .map((a) => a.sourceNoteId)
              .filter((id): id is string => Boolean(id))}
            onClose={() => setAttachSheetOpen(false)}
            onSelectCamera={() => cameraInputRef.current?.click()}
            onSelectGallery={() => galleryInputRef.current?.click()}
            onSelectFiles={() => filesInputRef.current?.click()}
            onSelectSavedNote={handleAttachSavedNote}
          />
        </Suspense>
      )}

      {localMemoryModalOpen && (
        <Suspense fallback={null}>
          <LocalMemoryModal
            isOpen={localMemoryModalOpen}
            initialTab={localMemoryModalTab}
            onClose={() => setLocalMemoryModalOpen(false)}
            pinnedFacts={pinnedFacts}
            savedNotes={savedNotes}
            onAddFact={(factText) => {
              const res = addPinnedFact(factText);
              setPinnedFacts(res.facts);
              return res;
            }}
            onToggleFact={(id) => setPinnedFacts(togglePinnedFact(id))}
            onDeleteFact={(id) => setPinnedFacts(deletePinnedFact(id))}
            onDeleteNote={(id) => setSavedNotes(deleteSavedNote(id))}
            onExportJson={() => {
              const json = exportLocalMemoryAsJson();
              const dateSlug = new Date().toISOString().slice(0, 10);
              triggerFileDownload(
                new Blob([json], { type: 'application/json' }),
                `jarvis-memory-notes-${dateSlug}.json`
              );
            }}
            onClearAll={() => {
              clearAllLocalMemoryData();
              setPinnedFacts([]);
              setSavedNotes([]);
            }}
          />
        </Suspense>
      )}

      {showShortcuts && (
        <Suspense fallback={null}>
          <ShortcutsModal
            isOpen={showShortcuts}
            onClose={() => setShowShortcuts(false)}
            isMac={isMac}
          />
        </Suspense>
      )}

      {shortcutNotice && (
        <div
          role="status"
          className="fixed top-16 right-4 z-50 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 shadow-lg"
        >
          {shortcutNotice}
        </div>
      )}

      {liveVisionModalOpen && (
        <Suspense fallback={null}>
          <LiveVisionModal
            open={liveVisionModalOpen}
            onClose={() => setLiveVisionModalOpen(false)}
            onCaptureToChat={(attachment, prompt, mode) =>
              void handleLiveVisionCaptureToChat(attachment, prompt, mode)
            }
            onPickScreenshot={() => {
              setLiveVisionModalOpen(false);
              galleryInputRef.current?.click();
            }}
          />
        </Suspense>
      )}

      <OfflineIndicator />
    </div>
  );
}
