export type ModelId = 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';
export type ThinkingDepth = 'LOW' | 'MEDIUM' | 'HIGH';
export type VerbosityMode = 'concise' | 'balanced' | 'detailed';
export type MemoryCategory = 'preference' | 'project' | 'instruction' | 'fact';
export type ActiveView =
  | 'core'
  | 'chat'
  | 'voice'
  | 'agent'
  | 'productivity'
  | 'research'
  | 'multimodal'
  | 'vault'
  | 'documents'
  | 'memory'
  | 'settings';

export type IntelligenceMode =
  | 'fast'
  | 'standard'
  | 'reasoning'
  | 'research'
  | 'image'
  | 'audio'
  | 'document'
  | 'coding';

export interface Citation {
  title: string;
  uri: string;
}

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'pdf' | 'docx' | 'text' | 'csv' | 'audio';
  extractedText?: string;
  base64Data?: string;
  previewUrl?: string;
  isSavedNote?: boolean;
  noteTag?: string;
  sourceNoteId?: string;
  meta?: {
    pages?: number;
    rows?: number;
    cols?: number;
    durationSec?: number;
    transcript?: string;
  };
}

export interface ToolAction {
  id: string;
  name: string;
  args: Record<string, unknown>;
  status: 'pending_approval' | 'approved' | 'declined' | 'executed' | 'failed';
  requiresPermission: boolean;
  description: string;
  result?: string;
}

export interface TaskStep {
  id: string;
  title: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  note?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  attachments?: Attachment[];
  toolActions?: ToolAction[];
  citations?: Citation[];
  mode?: IntelligenceMode;
  feedback?: 'up' | 'down' | null;
  model?: string;
  tokens?: {
    prompt: number;
    output: number;
    total: number;
  };
  aborted?: boolean;
  error?: string;
  coreMetadata?: {
    agentIds: SpecialistAgentId[];
    agentLabels: string[];
    selectedModel: string;
    selectionReason: string;
    cached?: boolean;
    estimatedCostUsd?: number;
  };
}

export interface Folder {
  id: string;
  name: string;
  kind: 'chat' | 'document';
  createdAt: number;
}

export interface Conversation {
  id: string;
  title: string;
  folderId: string | null;
  isFavorite: boolean;
  isArchived: boolean;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
  taskPlan: TaskStep[];
  totalTokens: number;
}

export interface SavedDocument {
  id: string;
  title: string;
  content: string;
  format: 'markdown' | 'text';
  folderId: string | null;
  sourceConversationId?: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
}

export interface ResearchStage {
  id: string;
  label: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  detail?: string;
}

export interface ResearchReport {
  id: string;
  topic: string;
  depth: 'focused' | 'comprehensive';
  stages: ResearchStage[];
  reportMarkdown: string;
  citations: Citation[];
  model: string;
  tokens?: {
    prompt: number;
    output: number;
    total: number;
  };
  createdAt: number;
  updatedAt: number;
  error?: string;
}

export interface MultimodalQA {
  id: string;
  question: string;
  answer: string;
  timestamp: number;
  tokens?: number;
}

export interface MultimodalSession {
  id: string;
  title: string;
  focusMode: 'image' | 'audio' | 'document' | 'mixed';
  attachments: Attachment[];
  initialPrompt: string;
  analysisMarkdown: string;
  followUps: MultimodalQA[];
  model: string;
  tokens?: {
    prompt: number;
    output: number;
    total: number;
  };
  createdAt: number;
  updatedAt: number;
}

export interface MemoryItem {
  id: string;
  category: MemoryCategory;
  content: string;
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface UsageLog {
  id: string;
  timestamp: number;
  model: string;
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
  conversationId: string;
}

export type VoiceOutputEngine = 'browser' | 'gemini_tts';
export type GeminiVoiceName = 'Charon' | 'Kore' | 'Puck' | 'Fenrir' | 'Zephyr';
export type VoiceEngineState =
  | 'idle'
  | 'wake_listening'
  | 'listening'
  | 'processing'
  | 'speaking';
export type MicPermissionStatus = 'granted' | 'prompt' | 'denied' | 'unsupported' | 'unknown';

export interface UserSettings {
  id: 'user_settings';
  theme: 'dark' | 'light';
  model: ModelId;
  intelligenceMode: IntelligenceMode;
  thinkingLevel: ThinkingDepth;
  verbosity: VerbosityMode;
  contextWindowMessages: number;
  memoryEnabled: boolean;
  voiceEnabled: boolean;
  voiceEngine: VoiceOutputEngine;
  voiceGeminiName: GeminiVoiceName;
  voiceContinuousMode: boolean;
  voiceConciseMode: boolean;
  voiceWakeWordEnabled: boolean;
  voiceInterruptOnSpeak: boolean;
  ttsEnabled: boolean;
  ttsRate: number;
  ttsVoiceURI: string;
  sttLang: string;
  autoTitle: boolean;
  tokenWarningThreshold: number;
  autoModelRouting: boolean;
}

// ==========================================
// Autonomous Task Management & Agent Types
// ==========================================

export type AgentWorkflowStatus =
  | 'planning'
  | 'ready'
  | 'running'
  | 'paused'
  | 'waiting_approval'
  | 'completed'
  | 'cancelled'
  | 'failed';

export type AgentStepToolName =
  | 'analyze_with_ai'
  | 'calculate_math'
  | 'search_workspace'
  | 'create_task'
  | 'check_schedule'
  | 'schedule_event'
  | 'create_reminder'
  | 'save_document'
  | 'fetch_url'
  | 'open_link'
  | 'unsupported_action';

export type AgentStepStatus =
  | 'pending'
  | 'in_progress'
  | 'waiting_approval'
  | 'completed'
  | 'failed'
  | 'skipped'
  | 'unsupported';

export interface AgentStep {
  id: string;
  title: string;
  toolName: AgentStepToolName;
  args: Record<string, unknown>;
  requiresPermission: boolean;
  permissionReason?: string;
  rationale: string;
  status: AgentStepStatus;
  attempts: number;
  result?: string;
  error?: string;
  startedAt?: number;
  completedAt?: number;
}

export interface AgentApprovalRequest {
  stepId: string;
  toolName: AgentStepToolName;
  title: string;
  description: string;
  payloadPreview: string;
  requestedAt: number;
}

export interface AgentLogEntry {
  id: string;
  timestamp: number;
  level: 'info' | 'success' | 'warning' | 'error';
  message: string;
}

export interface AgentWorkflow {
  id: string;
  title: string;
  objective: string;
  status: AgentWorkflowStatus;
  requiredCapabilities: string[];
  feasibilityNotes: string;
  steps: AgentStep[];
  currentStepIndex: number;
  pendingApproval: AgentApprovalRequest | null;
  logs: AgentLogEntry[];
  summaryReport?: string;
  replanCount: number;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
}

// ==========================================
// Personal Productivity Centre Types
// ==========================================

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type ProductivityTaskStatus = 'todo' | 'in_progress' | 'completed';

export interface ProductivityTask {
  id: string;
  title: string;
  description: string;
  priority: TaskPriority;
  status: ProductivityTaskStatus;
  project: string;
  category: string;
  dueAt: number | null;
  completedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  location: string;
  startAt: number;
  endAt: number;
  allDay: boolean;
  category: string;
  createdAt: number;
  updatedAt: number;
}

export type ReminderRecurrence = 'none' | 'daily' | 'weekly' | 'monthly';

export interface ReminderItem {
  id: string;
  title: string;
  notes: string;
  triggerAt: number;
  recurrence: ReminderRecurrence;
  completed: boolean;
  notifiedAt: number | null;
  linkedTaskId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface AgentPermissionPolicy {
  id: 'agent_permissions';
  allowExternalLinks: boolean;
  allowLocalFiles: boolean;
  allowNotifications: boolean;
  allowClipboard: boolean;
  allowDocumentWrites: boolean;
  allowProductivityWrites: boolean;
  requireConfirmExternal: boolean;
  backgroundExecutionEnabled: boolean;
}

export interface DeviceActionLog {
  id: string;
  timestamp: number;
  action: string;
  target: string;
  outcome: 'executed' | 'declined' | 'blocked' | 'failed';
  detail: string;
}

export const DEFAULT_PERMISSION_POLICY: AgentPermissionPolicy = {
  id: 'agent_permissions',
  allowExternalLinks: true,
  allowLocalFiles: true,
  allowNotifications: true,
  allowClipboard: true,
  allowDocumentWrites: true,
  allowProductivityWrites: true,
  requireConfirmExternal: true,
  backgroundExecutionEnabled: true,
};

export interface BackupPayload {
  schemaVersion: number;
  exportedAt: number;
  app: 'JARVIS ZERO';
  conversations: Conversation[];
  folders: Folder[];
  documents: SavedDocument[];
  memories: MemoryItem[];
  usageLogs: UsageLog[];
  settings: UserSettings;
  researchReports?: ResearchReport[];
  multimodalAnalyses?: MultimodalSession[];
  agentWorkflows?: AgentWorkflow[];
  productivityTasks?: ProductivityTask[];
  calendarEvents?: CalendarEvent[];
  reminders?: ReminderItem[];
  permissionPolicy?: AgentPermissionPolicy;
  deviceActionLogs?: DeviceActionLog[];
  coreRuns?: CoreOrchestrationRun[];
  coreActivityLogs?: CoreActivityLog[];
  budgetConfig?: BudgetConfig;
  specialistConfigs?: Record<string, SpecialistAgentConfig>;
}

export const DEFAULT_SETTINGS: UserSettings = {
  id: 'user_settings',
  theme: 'dark',
  model: 'gemini-4-hydrogen',
  intelligenceMode: 'standard',
  thinkingLevel: 'MEDIUM',
  verbosity: 'balanced',
  contextWindowMessages: 16,
  memoryEnabled: true,
  voiceEnabled: true,
  voiceEngine: 'browser',
  voiceGeminiName: 'Charon',
  voiceContinuousMode: true,
  voiceConciseMode: true,
  voiceWakeWordEnabled: false,
  voiceInterruptOnSpeak: true,
  ttsEnabled: false,
  ttsRate: 1.0,
  ttsVoiceURI: '',
  sttLang: 'en-US',
  autoTitle: true,
  tokenWarningThreshold: 12000,
  autoModelRouting: true,
};

// ==========================================
// JARVIS CORE Central Orchestration Types
// ==========================================

export type SpecialistAgentId =
  | 'research_intelligence'
  | 'advanced_reasoning'
  | 'math_science'
  | 'coding_dev'
  | 'document_analysis'
  | 'personal_productivity'
  | 'financial_planning'
  | 'multimodal_media'
  | 'autonomous_execution';

export type CoreToolId =
  | 'web_search_grounding'
  | 'fetch_url_content'
  | 'calculate_math'
  | 'workspace_search'
  | 'document_library'
  | 'productivity_suite'
  | 'voice_speech'
  | 'multimodal_vision_audio'
  | 'device_bridge'
  | 'google_workspace_sync'
  | 'native_os_control';

export interface SpecialistAgentDefinition {
  id: SpecialistAgentId;
  name: string;
  shortLabel: string;
  domainSummary: string;
  responsibilities: string[];
  allowedTools: CoreToolId[];
  allowedMemoryCategories: MemoryCategory[];
  preferredModel: ModelId;
  recommendedMode: IntelligenceMode;
  requiresExternalApproval: boolean;
  systemDirective: string;
}

export interface SpecialistAgentConfig {
  id: SpecialistAgentId;
  enabled: boolean;
  preferredModelOverride?: ModelId | 'auto';
  allowMemoryAccess: boolean;
}

export type ToolAvailabilityStatus =
  | 'available'
  | 'approval_required'
  | 'disabled_by_policy'
  | 'unavailable_integration';

export interface ToolRegistryEntry {
  id: CoreToolId;
  name: string;
  category: 'search' | 'compute' | 'workspace' | 'productivity' | 'voice' | 'device' | 'external';
  description: string;
  status: ToolAvailabilityStatus;
  requiresApproval: boolean;
  sandboxNote?: string;
}

export interface CoreSubtask {
  id: string;
  order: number;
  title: string;
  agentId: SpecialistAgentId;
  agentLabel: string;
  toolHint: AgentStepToolName;
  args: Record<string, unknown>;
  instruction: string;
  status: AgentStepStatus;
  requiresPermission: boolean;
  permissionReason?: string;
  modelUsed?: string;
  output?: string;
  error?: string;
  startedAt?: number;
  completedAt?: number;
}

export interface CoreVerificationSummary {
  verifiedChecks: string[];
  conflictsOrGaps: string[];
  incompleteWarnings: string[];
  synthesizedReport: string;
}

export interface CoreOrchestrationRun {
  id: string;
  title: string;
  objective: string;
  complexity: 'simple' | 'moderate' | 'complex';
  routingReason: string;
  selectedAgents: SpecialistAgentId[];
  status: AgentWorkflowStatus;
  subtasks: CoreSubtask[];
  currentSubtaskIndex: number;
  pendingApproval: {
    subtaskId: string;
    agentId: SpecialistAgentId;
    toolName: AgentStepToolName;
    title: string;
    description: string;
    payloadPreview: string;
    requestedAt: number;
  } | null;
  verification?: CoreVerificationSummary;
  estimatedCostUsd: number;
  totalTokens: number;
  logs: AgentLogEntry[];
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
}

export interface CoreActivityLog {
  id: string;
  timestamp: number;
  source: 'coordinator' | 'agent' | 'tool' | 'memory' | 'budget' | 'security' | 'diagnostics';
  severity: 'info' | 'success' | 'warning' | 'error';
  actor: string;
  action: string;
  detail: string;
}

export interface BudgetConfig {
  id: 'budget_config';
  dailyTokenLimit: number;
  monthlyTokenLimit: number;
  dailyCostLimitUsd: number;
  monthlyCostLimitUsd: number;
  warnAtPercent: number;
  enforceHardLimit: boolean;
  preferFreeTier: boolean;
  cachingEnabled: boolean;
  cacheTtlMinutes: number;
}

export const DEFAULT_BUDGET_CONFIG: BudgetConfig = {
  id: 'budget_config',
  dailyTokenLimit: 250000,
  monthlyTokenLimit: 3000000,
  dailyCostLimitUsd: 1.0,
  monthlyCostLimitUsd: 15.0,
  warnAtPercent: 80,
  enforceHardLimit: false,
  preferFreeTier: true,
  cachingEnabled: true,
  cacheTtlMinutes: 120,
};

export interface CachedResponseEntry {
  key: string;
  promptPreview: string;
  model: string;
  agentLabel: string;
  responseText: string;
  citations?: Citation[];
  tokensSaved: number;
  hitCount: number;
  createdAt: number;
  expiresAt: number;
}

export interface DiagnosticCheckResult {
  id: string;
  component: string;
  status: 'healthy' | 'degraded' | 'unavailable';
  summary: string;
  detail: string;
  latencyMs?: number;
}

export interface DiagnosticReport {
  id: string;
  timestamp: number;
  overallStatus: 'healthy' | 'degraded' | 'attention_needed';
  checks: DiagnosticCheckResult[];
}
