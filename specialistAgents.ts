import type {
  SpecialistAgentConfig,
  SpecialistAgentDefinition,
  SpecialistAgentId,
} from '../types';

const BUILTIN_SPECIALIST_AGENTS: SpecialistAgentDefinition[] = [
  {
    id: 'research_intelligence',
    name: 'Research Intelligence Agent',
    shortLabel: 'Research',
    domainSummary: 'Multi-source investigation, web grounding citations, and conflicting-claim synthesis.',
    responsibilities: [
      'Formulate neutral investigation sub-questions',
      'Retrieve grounded web sources via Google Search when available',
      'Separate verified facts from assumptions and uncertainty',
      'Provide clickable citations without fabricating URLs',
    ],
    allowedTools: ['web_search_grounding', 'fetch_url_content', 'workspace_search', 'document_library'],
    allowedMemoryCategories: ['project', 'instruction', 'preference', 'fact'],
    preferredModel: 'gemini-4-hydrogen',
    recommendedMode: 'research',
    requiresExternalApproval: true,
    systemDirective:
      'Operate as Research Intelligence Agent: prioritize verifiable sources, compare conflicting claims objectively, never invent citations or stats, and separate evidence from uncertainty.',
  },
  {
    id: 'advanced_reasoning',
    name: 'Advanced Reasoning Agent',
    shortLabel: 'Reasoning',
    domainSummary: 'Complex strategy, multi-variable trade-offs, logic decomposition, and cross-checking.',
    responsibilities: [
      'Decompose ambiguous objectives into structured trade-offs',
      'Evaluate competing hypotheses and failure modes',
      'Audit multi-agent outputs for contradictions or gaps',
    ],
    allowedTools: ['calculate_math', 'workspace_search', 'document_library'],
    allowedMemoryCategories: ['project', 'instruction', 'preference', 'fact'],
    preferredModel: 'gemini-4-hydrogen',
    recommendedMode: 'reasoning',
    requiresExternalApproval: false,
    systemDirective:
      'Operate as Advanced Reasoning Agent: analyze trade-offs rigorously, state assumptions explicitly, verify numbers with tools, and deliver clear, structured conclusions.',
  },
  {
    id: 'math_science',
    name: 'Mathematics and Science Agent',
    shortLabel: 'Math & Science',
    domainSummary: 'Exact arithmetic, algebra, scientific modeling, physics, chemistry, and unit rigor.',
    responsibilities: [
      'Perform exact numeric evaluations using the server math evaluator',
      'Derive formulas step by step with explicit units and assumptions',
      'Cross-verify scientific claims and dimensional consistency',
    ],
    allowedTools: ['calculate_math', 'workspace_search', 'document_library'],
    allowedMemoryCategories: ['instruction', 'project', 'preference'],
    preferredModel: 'gemini-4-hydrogen',
    recommendedMode: 'reasoning',
    requiresExternalApproval: false,
    systemDirective:
      'Operate as Mathematics and Science Agent: always use `calculate_math` for exact computations, check units and boundary conditions, and show clear step-by-step derivations.',
  },
  {
    id: 'coding_dev',
    name: 'Coding and Software Development Agent',
    shortLabel: 'Coding & Dev',
    domainSummary: 'Software architecture, TypeScript/React/Python debugging, security, and refactoring.',
    responsibilities: [
      'Design modular, maintainable software components and APIs',
      'Perform root-cause debugging and edge-case analysis',
      'Ensure type safety, security hygiene, and clean abstractions',
    ],
    allowedTools: ['calculate_math', 'workspace_search', 'document_library', 'fetch_url_content'],
    allowedMemoryCategories: ['instruction', 'project', 'preference'],
    preferredModel: 'gemini-4-hydrogen',
    recommendedMode: 'coding',
    requiresExternalApproval: true,
    systemDirective:
      'Operate as Coding & Software Development Agent: write clean, type-safe, modular code, identify edge cases and security issues, and never assume unseen file contents.',
  },
  {
    id: 'document_analysis',
    name: 'Document Creation and Analysis Agent',
    shortLabel: 'Documents',
    domainSummary: 'PDF, Word, CSV, Markdown analysis, structured briefs, and knowledge-library deliverables.',
    responsibilities: [
      'Extract key points, action items, and comparisons from uploaded or saved docs',
      'Draft well-structured Markdown reports, SOPs, and briefs',
      'Save approved deliverables into Saved Documents',
    ],
    allowedTools: ['workspace_search', 'document_library', 'calculate_math'],
    allowedMemoryCategories: ['instruction', 'project', 'preference', 'fact'],
    preferredModel: 'gemini-4-hydrogen',
    recommendedMode: 'document',
    requiresExternalApproval: false,
    systemDirective:
      'Operate as Document Creation & Analysis Agent: distinguish facts inside uploaded or saved documents from external knowledge, and structure outputs cleanly for long-term reuse.',
  },
  {
    id: 'personal_productivity',
    name: 'Personal Productivity Agent',
    shortLabel: 'Productivity',
    domainSummary: 'Local tasks, calendar conflict checks, time-blocking, and recurring reminders.',
    responsibilities: [
      'Create prioritized local tasks with projects and due dates',
      'Detect calendar overlaps and suggest open time slots',
      'Schedule approved events and recurring local reminders',
    ],
    allowedTools: ['productivity_suite', 'workspace_search', 'calculate_math', 'voice_speech'],
    allowedMemoryCategories: ['preference', 'project', 'instruction', 'fact'],
    preferredModel: 'gemini-3.1-flash-lite',
    recommendedMode: 'standard',
    requiresExternalApproval: false,
    systemDirective:
      'Operate as Personal Productivity Agent: manage local IndexedDB tasks, calendar events, and reminders accurately. Always remember Google Calendar/Tasks cloud sync is disabled.',
  },
  {
    id: 'financial_planning',
    name: 'Financial Planning and Budgeting Agent',
    shortLabel: 'Finance',
    domainSummary: 'Cashflow budgets, savings projections, compound growth, ROI, and cost modeling.',
    responsibilities: [
      'Build transparent monthly budgets and savings scenarios',
      'Verify interest, amortization, and runway math using exact calculation tools',
      'Clarify assumptions and avoid personalized regulated investment promises',
    ],
    allowedTools: ['calculate_math', 'document_library', 'workspace_search'],
    allowedMemoryCategories: ['preference', 'project', 'instruction', 'fact'],
    preferredModel: 'gemini-4-hydrogen',
    recommendedMode: 'reasoning',
    requiresExternalApproval: false,
    systemDirective:
      'Operate as Financial Planning & Budgeting Agent: verify every calculation via `calculate_math`, state all rate/inflation assumptions clearly, and frame outputs as analytical planning rather than licensed financial advice.',
  },
  {
    id: 'multimodal_media',
    name: 'Image, Diagram and Audio Analysis Agent',
    shortLabel: 'Multimodal',
    domainSummary: 'Visual inspection of screenshots, charts, diagrams, worksheets, and audio transcripts.',
    responsibilities: [
      'Perform OCR and structural analysis on uploaded images and diagrams',
      'Interpret audio recordings and transcripts accurately',
      'Distinguish directly observed media details from inferred context',
    ],
    allowedTools: ['multimodal_vision_audio', 'voice_speech', 'document_library'],
    allowedMemoryCategories: ['instruction', 'project', 'preference'],
    preferredModel: 'gemini-4-hydrogen',
    recommendedMode: 'image',
    requiresExternalApproval: false,
    systemDirective:
      'Operate as Image, Diagram & Audio Analysis Agent: report strictly what is visible in images/charts/diagrams or audible in transcripts before offering interpretation.',
  },
  {
    id: 'autonomous_execution',
    name: 'Autonomous Task Execution Agent',
    shortLabel: 'Autonomous',
    domainSummary: 'End-to-end tool execution, web fetches, link launching, and multi-step orchestration.',
    responsibilities: [
      'Execute authorized multi-step workflows with clear step tracking',
      'Enforce explicit approval gates before consequential external actions',
      'Adapt gracefully when tools are blocked or unavailable in browser sandbox',
    ],
    allowedTools: [
      'workspace_search',
      'document_library',
      'productivity_suite',
      'fetch_url_content',
      'device_bridge',
      'calculate_math',
    ],
    allowedMemoryCategories: ['instruction', 'project', 'preference'],
    preferredModel: 'gemini-4-hydrogen',
    recommendedMode: 'standard',
    requiresExternalApproval: true,
    systemDirective:
      'Operate as Autonomous Task Execution Agent: execute authorized tools step by step, respect user approval gates, and never report an unexecuted or blocked action as complete.',
  },
];

class SpecialistAgentRegistry {
  private agents = new Map<SpecialistAgentId, SpecialistAgentDefinition>();

  constructor() {
    for (const def of BUILTIN_SPECIALIST_AGENTS) {
      this.agents.set(def.id, def);
    }
  }

  registerAgent(def: SpecialistAgentDefinition): void {
    this.agents.set(def.id, def);
  }

  listAgents(): SpecialistAgentDefinition[] {
    return Array.from(this.agents.values());
  }

  getAgent(id: SpecialistAgentId): SpecialistAgentDefinition {
    return this.agents.get(id) ?? BUILTIN_SPECIALIST_AGENTS[1];
  }
}

export const specialistAgentRegistry = new SpecialistAgentRegistry();

export function createDefaultSpecialistConfigs(): Record<SpecialistAgentId, SpecialistAgentConfig> {
  const result = {} as Record<SpecialistAgentId, SpecialistAgentConfig>;
  for (const agent of specialistAgentRegistry.listAgents()) {
    result[agent.id] = {
      id: agent.id,
      enabled: true,
      preferredModelOverride: 'auto',
      allowMemoryAccess: true,
    };
  }
  return result;
}

export function mergeSpecialistConfigs(
  stored: Record<string, SpecialistAgentConfig>
): Record<SpecialistAgentId, SpecialistAgentConfig> {
  const defaults = createDefaultSpecialistConfigs();
  for (const agent of specialistAgentRegistry.listAgents()) {
    if (stored[agent.id]) {
      defaults[agent.id] = { ...defaults[agent.id], ...stored[agent.id] };
    }
  }
  return defaults;
}
