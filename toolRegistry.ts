import { getDeviceCapabilities } from './deviceBridge';
import { specialistAgentRegistry } from './specialistAgents';
import type {
  AgentPermissionPolicy,
  AgentStepToolName,
  CoreToolId,
  SpecialistAgentConfig,
  SpecialistAgentId,
  ToolRegistryEntry,
} from '../types';

export function mapStepToolToCoreTool(toolName: AgentStepToolName): CoreToolId {
  switch (toolName) {
    case 'calculate_math':
      return 'calculate_math';
    case 'search_workspace':
      return 'workspace_search';
    case 'save_document':
      return 'document_library';
    case 'create_task':
    case 'check_schedule':
    case 'schedule_event':
    case 'create_reminder':
      return 'productivity_suite';
    case 'fetch_url':
      return 'fetch_url_content';
    case 'open_link':
      return 'device_bridge';
    case 'unsupported_action':
      return 'native_os_control';
    default:
      return 'workspace_search';
  }
}

export function getUnifiedToolRegistry(
  policy: AgentPermissionPolicy,
  serverConnected: boolean | null
): ToolRegistryEntry[] {
  const caps = getDeviceCapabilities();

  return [
    {
      id: 'web_search_grounding',
      name: 'Web Search Grounding',
      category: 'search',
      description: 'Live Google Search grounding for Deep Research and Research chat mode.',
      status: serverConnected === false ? 'disabled_by_policy' : 'available',
      requiresApproval: false,
      sandboxNote:
        serverConnected === false
          ? 'Requires GEMINI_API_KEY configured on the server.'
          : 'Falls back transparently if quota limits search grounding.',
    },
    {
      id: 'fetch_url_content',
      name: 'External Webpage Fetch',
      category: 'search',
      description: 'Server-side public HTTPS page fetch & text extraction (blocks private IPs).',
      status: !policy.allowExternalLinks
        ? 'disabled_by_policy'
        : policy.requireConfirmExternal
          ? 'approval_required'
          : 'available',
      requiresApproval: policy.requireConfirmExternal,
    },
    {
      id: 'calculate_math',
      name: 'Exact Math Evaluator',
      category: 'compute',
      description: 'Deterministic server-side mathematical expression evaluator.',
      status: 'available',
      requiresApproval: false,
    },
    {
      id: 'workspace_search',
      name: 'Local Workspace Search',
      category: 'workspace',
      description: 'Searches IndexedDB saved documents, research reports, tasks, and chats.',
      status: 'available',
      requiresApproval: false,
    },
    {
      id: 'document_library',
      name: 'Saved Documents Library',
      category: 'workspace',
      description: 'Create, read, update, and export Markdown & plain-text deliverables.',
      status: !policy.allowDocumentWrites
        ? 'disabled_by_policy'
        : policy.requireConfirmExternal
          ? 'approval_required'
          : 'available',
      requiresApproval: policy.requireConfirmExternal,
    },
    {
      id: 'productivity_suite',
      name: 'Local Planner, Calendar & Reminders',
      category: 'productivity',
      description: 'Manages local tasks, conflict-checked events, .ics export, and reminders.',
      status: !policy.allowProductivityWrites ? 'disabled_by_policy' : 'available',
      requiresApproval: policy.requireConfirmExternal,
      sandboxNote: 'Stored locally in IndexedDB; Google Workspace sync is disabled.',
    },
    {
      id: 'voice_speech',
      name: 'Voice & Neural Speech',
      category: 'voice',
      description: 'Web Speech STT/TTS, MediaRecorder audio transcription, and Gemini TTS.',
      status:
        caps.speechRecognitionSupported || caps.speechSynthesisSupported
          ? 'available'
          : 'unavailable_integration',
      requiresApproval: false,
      sandboxNote: 'Active-tab speech only; screen-off OS wake-word requires a native app.',
    },
    {
      id: 'multimodal_vision_audio',
      name: 'Multimodal File & Media Analyzer',
      category: 'compute',
      description: 'Processes PDF, Word (.docx), CSV, code, images, and audio recordings.',
      status: 'available',
      requiresApproval: false,
    },
    {
      id: 'device_bridge',
      name: 'Browser & Device Bridge',
      category: 'device',
      description: 'User-initiated file/folder picker, clipboard, web share, authorized links, alerts.',
      status: policy.allowLocalFiles || policy.allowExternalLinks ? 'available' : 'disabled_by_policy',
      requiresApproval: policy.requireConfirmExternal,
      sandboxNote: 'Explicit user picker required for local files/folders.',
    },
    {
      id: 'google_workspace_sync',
      name: 'Google Calendar / Tasks / Drive Sync',
      category: 'external',
      description: 'Cloud synchronization with external Google Workspace accounts.',
      status: 'unavailable_integration',
      requiresApproval: true,
      sandboxNote: 'Disabled per user instruction. Local Planner and .ics export remain active.',
    },
    {
      id: 'native_os_control',
      name: 'Background OS & Android System Control',
      category: 'external',
      description: 'Silent SMS, phone calls, cross-app automation, or closed-app background cron.',
      status: 'unavailable_integration',
      requiresApproval: true,
      sandboxNote: 'Blocked by browser & PWA security sandbox.',
    },
  ];
}

export function authorizeToolInvocation(params: {
  stepToolName: AgentStepToolName;
  agentId: SpecialistAgentId;
  policy: AgentPermissionPolicy;
  agentConfig?: SpecialistAgentConfig;
  explicitPermissionFlag?: boolean;
}): {
  allowed: boolean;
  requiresApproval: boolean;
  coreToolId: CoreToolId;
  blockedReason?: string;
} {
  const { stepToolName, agentId, policy, agentConfig, explicitPermissionFlag } = params;
  const agent = specialistAgentRegistry.getAgent(agentId);
  const coreToolId = mapStepToolToCoreTool(stepToolName);

  if (agentConfig && !agentConfig.enabled) {
    return {
      allowed: false,
      requiresApproval: false,
      coreToolId,
      blockedReason: `${agent.name} is currently disabled in JARVIS CORE.`,
    };
  }

  if (stepToolName === 'unsupported_action') {
    return {
      allowed: false,
      requiresApproval: false,
      coreToolId,
      blockedReason: 'Requested external/OS capability is unavailable in browser sandbox.',
    };
  }

  if (stepToolName === 'fetch_url' || stepToolName === 'open_link') {
    if (!policy.allowExternalLinks) {
      return {
        allowed: false,
        requiresApproval: false,
        coreToolId,
        blockedReason: 'External link/network access is disabled in Security Policy.',
      };
    }
    return {
      allowed: true,
      requiresApproval: policy.requireConfirmExternal || Boolean(explicitPermissionFlag),
      coreToolId,
    };
  }

  if (stepToolName === 'save_document') {
    if (!policy.allowDocumentWrites) {
      return {
        allowed: false,
        requiresApproval: false,
        coreToolId,
        blockedReason: 'Document saving is disabled in Security Policy.',
      };
    }
    return {
      allowed: true,
      requiresApproval: policy.requireConfirmExternal || Boolean(explicitPermissionFlag),
      coreToolId,
    };
  }

  if (
    stepToolName === 'create_task' ||
    stepToolName === 'schedule_event' ||
    stepToolName === 'create_reminder'
  ) {
    if (!policy.allowProductivityWrites) {
      return {
        allowed: false,
        requiresApproval: false,
        coreToolId,
        blockedReason: 'Productivity writes are disabled in Security Policy.',
      };
    }
    if (stepToolName === 'schedule_event') {
      return {
        allowed: true,
        requiresApproval: policy.requireConfirmExternal || Boolean(explicitPermissionFlag),
        coreToolId,
      };
    }
    return {
      allowed: true,
      requiresApproval: Boolean(explicitPermissionFlag),
      coreToolId,
    };
  }

  return {
    allowed: true,
    requiresApproval: Boolean(explicitPermissionFlag),
    coreToolId,
  };
}
