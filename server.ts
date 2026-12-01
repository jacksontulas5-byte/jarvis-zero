import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import type { Content, Part, Tool, ToolConfig } from '@google/genai';
import type {
  IntelligenceMode,
  SupportedModel,
  VaultPromptExcerptInput,
} from './server/gemini.ts';

type GeminiModule = typeof import('./server/gemini.ts');
type MathModule = typeof import('./server/mathEvaluator.ts');

let AGENT_PLAN_SCHEMA!: GeminiModule['AGENT_PLAN_SCHEMA'];
let AGENT_REPLAN_SCHEMA!: GeminiModule['AGENT_REPLAN_SCHEMA'];
let AGENT_TOOL_DECLARATIONS!: GeminiModule['AGENT_TOOL_DECLARATIONS'];
let AUDIO_TRANSCRIPTION_MODEL!: GeminiModule['AUDIO_TRANSCRIPTION_MODEL'];
let AVAILABLE_MODELS!: GeminiModule['AVAILABLE_MODELS'];
let CORE_ROUTE_SCHEMA!: GeminiModule['CORE_ROUTE_SCHEMA'];
let CORE_SYNTHESIS_SCHEMA!: GeminiModule['CORE_SYNTHESIS_SCHEMA'];
let JARVIS_SUBTASK_SYSTEM_INSTRUCTION!: GeminiModule['JARVIS_SUBTASK_SYSTEM_INSTRUCTION'];
let LOCKED_PAID_MODELS_INFO!: GeminiModule['LOCKED_PAID_MODELS_INFO'];
let PRODUCTIVITY_PARSE_SCHEMA!: GeminiModule['PRODUCTIVITY_PARSE_SCHEMA'];
let VOICE_TTS_MODEL!: GeminiModule['VOICE_TTS_MODEL'];
let buildSystemInstruction!: GeminiModule['buildSystemInstruction'];
let createGeminiClient!: GeminiModule['createGeminiClient'];
let extractGroundingCitations!: GeminiModule['extractGroundingCitations'];
let resolveModeConfig!: GeminiModule['resolveModeConfig'];
let resolveThinkingLevel!: GeminiModule['resolveThinkingLevel'];
let evaluateMathExpression!: MathModule['evaluateMathExpression'];
let backendModulesLoaded = false;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readCliArg(name: string): string | undefined {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === `--${name}` && i + 1 < args.length) return args[i + 1];
    if (a.startsWith(`--${name}=`)) return a.slice(name.length + 3);
  }
  return undefined;
}

const PORT = Number(readCliArg('port') ?? process.env.PORT) || 3000;
const HOST = readCliArg('host') ?? process.env.HOST ?? '0.0.0.0';
const MAX_SERVER_TOOL_ROUNDS = 4;

interface IncomingAttachment {
  name: string;
  mimeType: string;
  kind: string;
  extractedText?: string;
  base64Data?: string;
}

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
  attachments?: IncomingAttachment[];
}

interface StreamRequestBody {
  model?: SupportedModel;
  intelligenceMode?: IntelligenceMode;
  thinkingLevel?: 'LOW' | 'MEDIUM' | 'HIGH';
  verbosity?: 'concise' | 'balanced' | 'detailed';
  memoryEnabled?: boolean;
  memories?: Array<{ category: string; content: string }>;
  pinnedFacts?: string[];
  voiceSession?: boolean;
  voiceConcise?: boolean;
  specialistDirective?: string;
  vaultExcerpts?: VaultPromptExcerptInput[];
  messages?: IncomingMessage[];
  continuation?: {
    history: Content[];
    modelContent: Content;
    functionResponses: Array<{
      id?: string;
      name: string;
      response: Record<string, unknown>;
    }>;
  };
}

interface ResearchRequestBody {
  topic?: string;
  depth?: 'focused' | 'comprehensive';
  memoryEnabled?: boolean;
  memories?: Array<{ category: string; content: string }>;
}

interface TranscribeRequestBody {
  base64Data?: string;
  mimeType?: string;
  fileName?: string;
  prompt?: string;
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '::1' ||
    lower === '[::1]' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }
  return false;
}

function normalizeAudioMimeType(mimeType: string, fileName: string): string {
  const lower = mimeType.toLowerCase();
  if (lower === 'audio/mp3' || lower === 'audio/mpeg') return 'audio/mp3';
  if (lower === 'audio/x-wav' || lower === 'audio/wave' || lower === 'audio/wav') return 'audio/wav';
  if (lower === 'audio/x-m4a' || lower === 'audio/mp4') return 'audio/mp4';
  if (lower.startsWith('audio/')) return lower;
  const ext = fileName.toLowerCase().split('.').pop() || '';
  if (ext === 'mp3') return 'audio/mp3';
  if (ext === 'wav') return 'audio/wav';
  if (ext === 'webm') return 'audio/webm';
  if (ext === 'ogg') return 'audio/ogg';
  if (ext === 'm4a') return 'audio/mp4';
  if (ext === 'flac') return 'audio/flac';
  if (ext === 'aac') return 'audio/aac';
  return 'audio/mp3';
}

function buildContentsFromMessages(messages: IncomingMessage[]): Content[] {
  const contents: Content[] = [];
  let prevFingerprint = '';
  for (const msg of messages) {
    const parts: Part[] = [];
    if (msg.attachments && msg.attachments.length > 0) {
      for (const att of msg.attachments) {
        if (att.kind === 'image' && att.base64Data && att.mimeType.startsWith('image/')) {
          parts.push({
            inlineData: {
              mimeType: att.mimeType,
              data: att.base64Data,
            },
          });
          parts.push({ text: `[Uploaded image: ${att.name}]` });
        } else if (att.kind === 'audio') {
          if (att.base64Data) {
            parts.push({
              inlineData: {
                mimeType: normalizeAudioMimeType(att.mimeType, att.name),
                data: att.base64Data,
              },
            });
          }
          if (att.extractedText) {
            parts.push({
              text: `[Uploaded audio file: ${att.name} — Transcript]\n${att.extractedText.slice(0, 48000)}`,
            });
          } else {
            parts.push({ text: `[Uploaded audio file: ${att.name}]` });
          }
        } else if (att.extractedText) {
          parts.push({
            text: `[Uploaded file: ${att.name} (${att.mimeType})]\n\`\`\`\n${att.extractedText.slice(0, 48000)}\n\`\`\``,
          });
        }
      }
    }
    const trimmedContent = msg.content.trim();
    if (trimmedContent) {
      parts.push({ text: trimmedContent });
    }
    if (parts.length > 0) {
      const role = msg.role === 'assistant' ? 'model' : 'user';
      const fingerprint =
        !msg.attachments?.length && trimmedContent ? `${role}:${trimmedContent}` : '';
      if (fingerprint && fingerprint === prevFingerprint) {
        continue;
      }
      prevFingerprint = fingerprint;
      contents.push({
        role,
        parts,
      });
    }
  }
  return contents;
}

function shouldAttachToolsForTurn(
  mode: IntelligenceMode,
  messages: IncomingMessage[],
  hasContinuation: boolean
): boolean {
  if (hasContinuation) return true;
  if (mode === 'coding' || mode === 'document' || mode === 'reasoning') return true;
  const lastUser = [...messages].reverse().find((m) => m.role === 'user');
  if (!lastUser) return false;
  if (lastUser.attachments && lastUser.attachments.length > 0) return true;
  const text = lastUser.content || '';
  return /\b(task|todo|to-do|remind|reminder|calendar|schedule|event|agenda|document|doc|report|save|remember|memory|memories|search|workspace|vault|library|curriculum|syllabus|uganda|textbook|open|navigate|go to|link|url|fetch|website|workflow|automate|plan|steps|calculate|compute|sqrt|equation|solve)\b|https?:\/\/|\d+\s*[*/+\-^%]\s*\d+/i.test(
    text
  );
}

function parseApiError(err: unknown): { status: number; message: string; code: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('API key not valid')) {
    return {
      status: 400,
      code: 'API_KEY_INVALID',
      message: 'Gemini API key is invalid. Please check your key in Settings > Secrets.',
    };
  }
  if (raw.includes('INVALID_ARGUMENT') || raw.includes('400')) {
    return {
      status: 400,
      code: 'INVALID_ARGUMENT',
      message: raw,
    };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      code: 'PERMISSION_DENIED',
      message: 'Permission denied by Gemini API. Check your API key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message: 'Rate limit or quota reached. Wait briefly or switch to Gemini 3.1 Flash Lite for lower usage.',
    };
  }
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 503,
      code: 'MISSING_API_KEY',
      message: 'GEMINI_API_KEY is not configured. Open Settings > Secrets in Google AI Studio to add it.',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404') || raw.includes('is not found')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: 'Requested Gemini model is currently unavailable for this API key or endpoint.',
    };
  }
  if (raw.includes('UNAVAILABLE') || raw.includes('503') || raw.includes('high demand')) {
    return {
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Gemini AI is experiencing temporary high demand. Please retry in a moment.',
    };
  }
  return {
    status: 500,
    code: 'INTERNAL_ERROR',
    message: raw || 'An unexpected AI error occurred.',
  };
}

function isValidIntelligenceMode(val: unknown): val is IntelligenceMode {
  return (
    val === 'fast' ||
    val === 'standard' ||
    val === 'reasoning' ||
    val === 'research' ||
    val === 'image' ||
    val === 'audio' ||
    val === 'document' ||
    val === 'coding'
  );
}

function isModelNotFoundError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  return raw.includes('NOT_FOUND') || raw.includes('404') || raw.includes('is not found');
}

function isSearchGroundingUnavailableError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  return (
    raw.includes('RESOURCE_EXHAUSTED') ||
    raw.includes('429') ||
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('403') ||
    raw.includes('INVALID_ARGUMENT') ||
    raw.includes('googleSearch')
  );
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '25mb' }));

  const backendReadyPromise = Promise.all([
    import('./server/gemini.ts'),
    import('./server/mathEvaluator.ts'),
  ]).then(([geminiMod, mathMod]) => {
    AGENT_PLAN_SCHEMA = geminiMod.AGENT_PLAN_SCHEMA;
    AGENT_REPLAN_SCHEMA = geminiMod.AGENT_REPLAN_SCHEMA;
    AGENT_TOOL_DECLARATIONS = geminiMod.AGENT_TOOL_DECLARATIONS;
    AUDIO_TRANSCRIPTION_MODEL = geminiMod.AUDIO_TRANSCRIPTION_MODEL;
    AVAILABLE_MODELS = geminiMod.AVAILABLE_MODELS;
    CORE_ROUTE_SCHEMA = geminiMod.CORE_ROUTE_SCHEMA;
    CORE_SYNTHESIS_SCHEMA = geminiMod.CORE_SYNTHESIS_SCHEMA;
    JARVIS_SUBTASK_SYSTEM_INSTRUCTION = geminiMod.JARVIS_SUBTASK_SYSTEM_INSTRUCTION;
    LOCKED_PAID_MODELS_INFO = geminiMod.LOCKED_PAID_MODELS_INFO;
    PRODUCTIVITY_PARSE_SCHEMA = geminiMod.PRODUCTIVITY_PARSE_SCHEMA;
    VOICE_TTS_MODEL = geminiMod.VOICE_TTS_MODEL;
    buildSystemInstruction = geminiMod.buildSystemInstruction;
    createGeminiClient = geminiMod.createGeminiClient;
    extractGroundingCitations = geminiMod.extractGroundingCitations;
    resolveModeConfig = geminiMod.resolveModeConfig;
    resolveThinkingLevel = geminiMod.resolveThinkingLevel;
    evaluateMathExpression = mathMod.evaluateMathExpression;
    backendModulesLoaded = true;
  });

  backendReadyPromise.catch((err) => {
    console.error('Failed to load backend modules:', err);
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      hasApiKey: Boolean(process.env.GEMINI_API_KEY),
      uptimeSec: Math.round(process.uptime()),
      ...(backendModulesLoaded
        ? {
            models: AVAILABLE_MODELS,
            lockedPaidModels: LOCKED_PAID_MODELS_INFO,
            transcriptionModel: AUDIO_TRANSCRIPTION_MODEL,
            voiceTtsModel: VOICE_TTS_MODEL,
          }
        : {}),
      endpoints: [
        '/api/chat/stream',
        '/api/research/stream',
        '/api/core/route',
        '/api/core/execute-subtask',
        '/api/core/synthesize',
        '/api/agent/plan',
        '/api/audio/transcribe',
        '/api/voice/tts',
      ],
    });
  });

  app.use('/api', (_req, _res, next) => {
    backendReadyPromise.then(() => next()).catch(next);
  });

  app.get('/api/models', (_req, res) => {
    res.json({
      models: AVAILABLE_MODELS,
      lockedPaidModels: LOCKED_PAID_MODELS_INFO,
      transcriptionModel: AUDIO_TRANSCRIPTION_MODEL,
      voiceTtsModel: VOICE_TTS_MODEL,
    });
  });

  app.post('/api/chat/title', async (req, res) => {
    try {
      const { userMessage, assistantMessage } = req.body as {
        userMessage?: string;
        assistantMessage?: string;
      };
      if (!userMessage) {
        res.status(400).json({ error: 'userMessage is required' });
        return;
      }
      const ai = createGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: `Generate a concise 3 to 6 word title for this conversation. Return ONLY the title without quotes or trailing punctuation.\n\nUser: ${userMessage.slice(0, 600)}\nAssistant: ${(assistantMessage ?? '').slice(0, 400)}`,
        config: {
          thinkingConfig: {
            thinkingLevel: resolveThinkingLevel('gemini-3.1-flash-lite', 'LOW'),
          },
        },
      });
      const title = (response.text ?? 'New Conversation')
        .replace(/^["'`]+|["'`]+$/g, '')
        .replace(/[\r\n]+/g, ' ')
        .trim()
        .slice(0, 72);
      res.json({ title: title || 'New Conversation' });
    } catch (err) {
      const parsed = parseApiError(err);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  app.post('/api/voice/tts', async (req, res) => {
    try {
      const { text, voiceName } = req.body as { text?: string; voiceName?: string };
      const cleaned = (text ?? '').trim();
      if (!cleaned) {
        res.status(400).json({ error: 'text is required for speech synthesis.' });
        return;
      }

      const validVoices = ['Charon', 'Kore', 'Puck', 'Fenrir', 'Zephyr'];
      const chosenVoice = voiceName && validVoices.includes(voiceName) ? voiceName : 'Charon';
      const cappedText = cleaned.slice(0, 1400);

      const ai = createGeminiClient();
      const ttsConfig = {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: chosenVoice },
          },
        },
      };

      let response;
      try {
        response = await ai.models.generateContent({
          model: VOICE_TTS_MODEL,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: cappedText,
                  speechMetadata: {
                    style: 'Calm, intelligent, articulate personal assistant',
                  },
                },
              ],
            },
          ],
          config: ttsConfig,
        });
      } catch (firstErr) {
        if (isModelNotFoundError(firstErr)) {
          throw firstErr;
        }
        try {
          response = await ai.models.generateContent({
            model: VOICE_TTS_MODEL,
            contents: [{ role: 'user', parts: [{ text: cappedText }] }],
            config: ttsConfig,
          });
        } catch (secondErr) {
          if (isModelNotFoundError(secondErr)) {
            throw secondErr;
          }
          response = await ai.models.generateContent({
            model: VOICE_TTS_MODEL,
            contents: [{ role: 'user', parts: [{ text: cappedText }] }],
            config: {
              responseModalities: ['AUDIO'],
            },
          });
        }
      }

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'Neural TTS returned empty audio payload.' });
        return;
      }

      res.json({
        ok: true,
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
        model: VOICE_TTS_MODEL,
      });
    } catch (err) {
      const parsed = parseApiError(err);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  app.post('/api/audio/transcribe', async (req, res) => {
    try {
      const body = req.body as TranscribeRequestBody;
      if (!body.base64Data || typeof body.base64Data !== 'string') {
        res.status(400).json({ error: 'Audio base64Data is required.' });
        return;
      }
      if (body.base64Data.length > 20 * 1024 * 1024) {
        res.status(413).json({ error: 'Audio file is too large (max ~15 MB raw audio).' });
        return;
      }
      const mimeType = normalizeAudioMimeType(body.mimeType || 'audio/mp3', body.fileName || 'audio.mp3');
      const ai = createGeminiClient();
      const contents = {
        parts: [
          {
            inlineData: {
              mimeType,
              data: body.base64Data,
            },
          },
          {
            text:
              body.prompt ||
              'Listen carefully to this audio recording and return ONLY the verbatim spoken transcript (with speaker labels if multiple speakers are clearly distinguishable). If the audio is silent or contains no intelligible speech, reply strictly with "[No speech detected]".',
          },
        ],
      };

      let usedModel = AUDIO_TRANSCRIPTION_MODEL;
      let response;
      try {
        response = await ai.models.generateContent({
          model: AUDIO_TRANSCRIPTION_MODEL,
          contents,
        });
      } catch (primaryErr) {
        if (!isModelNotFoundError(primaryErr)) {
          throw primaryErr;
        }
        usedModel = 'gemini-4-hydrogen';
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            thinkingConfig: {
              thinkingLevel: resolveThinkingLevel('gemini-4-hydrogen', 'LOW'),
            },
          },
        });
      }

      const transcript = (response.text ?? '').trim();
      const usage = response.usageMetadata
        ? {
            promptTokens: response.usageMetadata.promptTokenCount ?? 0,
            outputTokens: response.usageMetadata.candidatesTokenCount ?? 0,
            totalTokens: response.usageMetadata.totalTokenCount ?? 0,
          }
        : undefined;

      res.json({
        transcript: transcript || '[No speech detected in audio recording.]',
        model: usedModel,
        usage,
      });
    } catch (err) {
      const parsed = parseApiError(err);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  app.post('/api/tools/fetch-url', async (req, res) => {
    try {
      const { url } = req.body as { url?: string };
      if (!url || typeof url !== 'string') {
        res.status(400).json({ error: 'A valid URL string is required.' });
        return;
      }
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(url);
      } catch {
        res.status(400).json({ error: 'Invalid URL format.' });
        return;
      }
      if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
        res.status(400).json({ error: 'Only http:// and https:// URLs are permitted.' });
        return;
      }
      if (isPrivateOrLocalHostname(parsedUrl.hostname)) {
        res.status(403).json({ error: 'Access to local or private network addresses is blocked.' });
        return;
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      const response = await fetch(parsedUrl.toString(), {
        signal: controller.signal,
        headers: {
          'User-Agent': 'JARVIS-ZERO-Assistant/1.0',
          Accept: 'text/html,text/plain,application/json;q=0.9,*/*;q=0.8',
        },
      });
      clearTimeout(timer);

      if (!response.ok) {
        res.status(502).json({ error: `Remote server returned HTTP ${response.status}` });
        return;
      }
      const contentType = response.headers.get('content-type') || '';
      const rawText = await response.text();
      const cleaned = contentType.includes('html')
        ? rawText
            .replace(/<script[\s\S]*?<\/script>/gi, ' ')
            .replace(/<style[\s\S]*?<\/style>/gi, ' ')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
        : rawText.trim();

      res.json({
        url: parsedUrl.toString(),
        status: response.status,
        contentType,
        excerpt: cleaned.slice(0, 12000),
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to fetch URL content.',
      });
    }
  });

  app.post('/api/vault/fetch-resource', async (req, res) => {
    try {
      const { url } = req.body as { url?: string };
      if (!url || typeof url !== 'string') {
        res.status(400).json({ ok: false, error: 'A valid HTTPS URL is required.' });
        return;
      }
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(url.trim());
      } catch {
        res.status(400).json({ ok: false, error: 'Invalid URL format.' });
        return;
      }
      if (parsedUrl.protocol !== 'https:') {
        res.status(400).json({ ok: false, error: 'Only secure https:// educational resource URLs are permitted.' });
        return;
      }
      if (isPrivateOrLocalHostname(parsedUrl.hostname)) {
        res.status(403).json({ ok: false, error: 'Private or local network URLs are blocked.' });
        return;
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20000);
      const response = await fetch(parsedUrl.toString(), {
        signal: controller.signal,
        headers: {
          'User-Agent': 'JARVIS-ZERO-KnowledgeVault/1.0',
          Accept: 'application/pdf,text/markdown,text/plain,text/html,application/json;q=0.9,*/*;q=0.8',
        },
      });
      clearTimeout(timer);

      if (!response.ok) {
        res.status(502).json({ ok: false, error: `Remote host returned HTTP ${response.status}` });
        return;
      }

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      const buf = Buffer.from(await response.arrayBuffer());
      const MAX_BYTES = 18 * 1024 * 1024;
      if (buf.byteLength > MAX_BYTES) {
        res.status(413).json({
          ok: false,
          error: 'Resource exceeds the 18 MB remote download cap for browser import.',
        });
        return;
      }

      if (contentType.includes('application/pdf') || parsedUrl.pathname.toLowerCase().endsWith('.pdf')) {
        res.json({
          ok: true,
          title: decodeURIComponent(parsedUrl.pathname.split('/').pop() || parsedUrl.hostname),
          contentType: 'application/pdf',
          base64Pdf: buf.toString('base64'),
          sizeBytes: buf.byteLength,
        });
        return;
      }

      const rawText = buf.toString('utf-8');
      const titleMatch = rawText.match(/<title[^>]*>([^<]+)<\/title>/i);
      const cleaned = contentType.includes('html')
        ? rawText
            .replace(/<script[\s\S]*?<\/script>/gi, ' ')
            .replace(/<style[\s\S]*?<\/style>/gi, ' ')
            .replace(/<[^>]+>/g, '\n')
            .replace(/[ \t]+/g, ' ')
            .replace(/\n{3,}/g, '\n\n')
            .trim()
        : rawText.trim();

      res.json({
        ok: true,
        title: titleMatch?.[1]?.trim() || parsedUrl.hostname,
        contentType,
        text: cleaned,
        sizeBytes: buf.byteLength,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to download resource.',
      });
    }
  });

  app.post('/api/tools/math', (req, res) => {
    try {
      const { expression } = req.body as { expression?: string };
      if (!expression || typeof expression !== 'string') {
        res.status(400).json({ error: 'expression is required.' });
        return;
      }
      const evaluated = evaluateMathExpression(expression);
      res.json({ ok: true, expression, result: evaluated.formatted });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Math evaluation failed.',
      });
    }
  });

  app.post('/api/agent/plan', async (req, res) => {
    try {
      const { objective, contextSnapshot, memories } = req.body as {
        objective?: string;
        contextSnapshot?: {
          tasksCount?: number;
          upcomingEventsCount?: number;
          documentsCount?: number;
        };
        memories?: Array<{ category: string; content: string }>;
      };

      const trimmed = (objective ?? '').trim();
      if (!trimmed) {
        res.status(400).json({ error: 'Objective is required to generate an execution plan.' });
        return;
      }

      const ai = createGeminiClient();
      const nowIso = new Date().toISOString();
      const memoryNote =
        Array.isArray(memories) && memories.length > 0
          ? `\nRelevant user memories:\n${memories.map((m) => `- [${m.category}] ${m.content}`).join('\n')}`
          : '';

      const prompt = `Current date/time: ${nowIso}
User Objective: "${trimmed}"
Local Workspace Snapshot: ${JSON.stringify(contextSnapshot ?? {})}${memoryNote}

Available execution tools in JARVIS ZERO:
1. "analyze_with_ai": args {"prompt": string} — AI reasoning, writing, synthesis, drafting, or planning step.
2. "calculate_math": args {"expression": string} — Exact numeric calculation.
3. "search_workspace": args {"query": string} — Search local documents, chats, research reports, and tasks.
4. "create_task": args {"title": string, "description"?: string, "priority"?: "low"|"medium"|"high"|"urgent", "project"?: string, "category"?: string, "dueAtIso"?: string} — Add a local productivity task.
5. "check_schedule": args {"startAtIso": string, "endAtIso": string} — Check local calendar conflicts and free slots.
6. "schedule_event": args {"title": string, "description"?: string, "location"?: string, "startAtIso": string, "endAtIso": string, "category"?: string} — Schedule a local calendar event (requiresPermission: true).
7. "create_reminder": args {"title": string, "notes"?: string, "triggerAtIso": string, "recurrence"?: "none"|"daily"|"weekly"|"monthly"} — Set a local reminder.
8. "save_document": args {"title": string, "content"?: string, "format"?: "markdown"|"text", "usePreviousOutputs"?: boolean} — Save deliverable to Saved Documents (requiresPermission: true).
9. "fetch_url": args {"url": string} — Fetch a public https:// URL (requiresPermission: true).
10. "open_link": args {"url": string, "reason"?: string} — Prompt user to open an external link (requiresPermission: true).
11. "unsupported_action": args {"reason": string, "alternative"?: string} — Use when the request requires Google Calendar/Tasks/Drive sync (disabled), sending emails/SMS, phone calls, silent OS control, or background execution when the app is closed.

Rules:
- Decompose the objective into 2 to 7 clear, logical, executable steps.
- NEVER fabricate tool capabilities. If part of the objective needs Google Calendar/Drive/Tasks or Android OS SMS/calls/email sending, include an "unsupported_action" step explaining the boundary honestly.
- Every step must pass valid JSON in "argsJson".
- Mark requiresPermission=true for external network ("fetch_url", "open_link"), calendar scheduling ("schedule_event"), or saving deliverables ("save_document").`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: AGENT_PLAN_SCHEMA,
          thinkingConfig: {
            thinkingLevel: resolveThinkingLevel('gemini-4-hydrogen', 'MEDIUM'),
          },
        },
      });

      const raw = response.text ?? '{}';
      const parsed = JSON.parse(raw) as {
        title?: string;
        feasibilityNotes?: string;
        requiredCapabilities?: string[];
        steps?: Array<{
          title: string;
          toolName: string;
          argsJson: string;
          requiresPermission: boolean;
          permissionReason?: string;
          rationale: string;
        }>;
      };

      const steps = (parsed.steps ?? []).map((s, idx) => {
        let parsedArgs: Record<string, unknown> = {};
        try {
          parsedArgs = s.argsJson ? (JSON.parse(s.argsJson) as Record<string, unknown>) : {};
        } catch {
          parsedArgs = { prompt: s.title };
        }
        return {
          id: `step_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
          title: s.title,
          toolName: s.toolName,
          args: parsedArgs,
          requiresPermission: Boolean(s.requiresPermission),
          permissionReason: s.permissionReason,
          rationale: s.rationale,
        };
      });

      const usage = response.usageMetadata
        ? {
            promptTokens: response.usageMetadata.promptTokenCount ?? 0,
            outputTokens: response.usageMetadata.candidatesTokenCount ?? 0,
            totalTokens: response.usageMetadata.totalTokenCount ?? 0,
          }
        : undefined;

      res.json({
        title: parsed.title || trimmed.slice(0, 60),
        feasibilityNotes: parsed.feasibilityNotes || '',
        requiredCapabilities: parsed.requiredCapabilities ?? [],
        steps,
        usage,
      });
    } catch (err) {
      const parsed = parseApiError(err);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  app.post('/api/agent/execute-step', async (req, res) => {
    try {
      const { objective, stepTitle, prompt, priorOutputs, memories } = req.body as {
        objective?: string;
        stepTitle?: string;
        prompt?: string;
        priorOutputs?: Array<{ stepTitle: string; output: string }>;
        memories?: Array<{ category: string; content: string }>;
      };

      const ai = createGeminiClient();
      const priorBlock =
        Array.isArray(priorOutputs) && priorOutputs.length > 0
          ? `\nCompleted prior steps:\n${priorOutputs
              .map((p, i) => `### Step ${i + 1}: ${p.stepTitle}\n${p.output.slice(0, 3000)}`)
              .join('\n\n')}`
          : '';

      const memBlock =
        Array.isArray(memories) && memories.length > 0
          ? `\nUser memories:\n${memories.map((m) => `- [${m.category}] ${m.content}`).join('\n')}`
          : '';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Current date/time: ${new Date().toISOString()}
Overall Objective: ${objective ?? ''}
Current Step: ${stepTitle ?? ''}
Instruction: ${prompt || stepTitle || objective}${memBlock}${priorBlock}

Execute this analytical/drafting step thoroughly and return clear, actionable Markdown output. Only report facts directly derived from the prompt or prior step outputs.`,
        config: {
          systemInstruction: JARVIS_SUBTASK_SYSTEM_INSTRUCTION,
          thinkingConfig: {
            thinkingLevel: resolveThinkingLevel('gemini-4-hydrogen', 'MEDIUM'),
          },
        },
      });

      const usage = response.usageMetadata
        ? {
            promptTokens: response.usageMetadata.promptTokenCount ?? 0,
            outputTokens: response.usageMetadata.candidatesTokenCount ?? 0,
            totalTokens: response.usageMetadata.totalTokenCount ?? 0,
          }
        : undefined;

      res.json({
        output: (response.text ?? '').trim(),
        usage,
      });
    } catch (err) {
      const parsed = parseApiError(err);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  app.post('/api/agent/replan', async (req, res) => {
    try {
      const { objective, failedStepTitle, errorMessage, completedSummary } = req.body as {
        objective?: string;
        failedStepTitle?: string;
        errorMessage?: string;
        completedSummary?: string;
      };

      const ai = createGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Current date/time: ${new Date().toISOString()}
Objective: "${objective ?? ''}"
Completed so far:
${completedSummary || '(none)'}

Obstacle encountered at step "${failedStepTitle ?? ''}": ${errorMessage ?? 'Step failed or was declined.'}

Generate a revised set of remaining steps (1 to 4 steps) that cleanly adapts around the obstacle using available JARVIS ZERO tools (analyze_with_ai, calculate_math, search_workspace, create_task, check_schedule, schedule_event, create_reminder, save_document, fetch_url, open_link, unsupported_action).`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: AGENT_REPLAN_SCHEMA,
          thinkingConfig: {
            thinkingLevel: resolveThinkingLevel('gemini-4-hydrogen', 'MEDIUM'),
          },
        },
      });

      const parsed = JSON.parse(response.text ?? '{}') as {
        adjustmentNote?: string;
        steps?: Array<{
          title: string;
          toolName: string;
          argsJson: string;
          requiresPermission: boolean;
          permissionReason?: string;
          rationale: string;
        }>;
      };

      const steps = (parsed.steps ?? []).map((s, idx) => {
        let parsedArgs: Record<string, unknown> = {};
        try {
          parsedArgs = s.argsJson ? (JSON.parse(s.argsJson) as Record<string, unknown>) : {};
        } catch {
          parsedArgs = { prompt: s.title };
        }
        return {
          id: `step_re_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
          title: s.title,
          toolName: s.toolName,
          args: parsedArgs,
          requiresPermission: Boolean(s.requiresPermission),
          permissionReason: s.permissionReason,
          rationale: s.rationale,
        };
      });

      res.json({
        adjustmentNote: parsed.adjustmentNote || 'Adjusted remaining steps after obstacle.',
        steps,
      });
    } catch (err) {
      const parsed = parseApiError(err);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  app.post('/api/productivity/parse', async (req, res) => {
    try {
      const { text } = req.body as { text?: string };
      const trimmed = (text ?? '').trim();
      if (!trimmed) {
        res.status(400).json({ error: 'Input text is required.' });
        return;
      }

      const ai = createGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: `Current local date/time reference: ${new Date().toISOString()}
Parse the following natural-language productivity entry into a structured "task", "event", or "reminder":
"${trimmed}"

Rules:
- If it mentions a specific meeting/appointment time window, choose "event" and provide startAtIso and endAtIso (default 1 hour if duration omitted).
- If it says "remind me" or mentions recurring alerts, choose "reminder" with triggerAtIso and recurrence ("none", "daily", "weekly", "monthly").
- Otherwise choose "task" with priority ("low", "medium", "high", "urgent") and optional dueAtIso.
- Always return valid ISO 8601 date-times when dates/times are mentioned.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: PRODUCTIVITY_PARSE_SCHEMA,
          thinkingConfig: {
            thinkingLevel: resolveThinkingLevel('gemini-3.1-flash-lite', 'LOW'),
          },
        },
      });

      const parsed = JSON.parse(response.text ?? '{}') as Record<string, unknown>;
      res.json({ ok: true, parsed });
    } catch (err) {
      const parsed = parseApiError(err);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  // ==========================================
  // JARVIS CORE Central Routing & Synthesis API
  // ==========================================

  app.post('/api/core/route', async (req, res) => {
    try {
      const { objective, enabledAgents, contextSnapshot, hasAttachments, attachmentKinds } =
        req.body as {
          objective?: string;
          enabledAgents?: string[];
          contextSnapshot?: {
            tasksCount?: number;
            upcomingEventsCount?: number;
            documentsCount?: number;
            memoriesCount?: number;
          };
          hasAttachments?: boolean;
          attachmentKinds?: string[];
        };

      const trimmed = (objective ?? '').trim();
      if (!trimmed) {
        res.status(400).json({ error: 'Objective or instruction is required for JARVIS CORE routing.' });
        return;
      }

      const ai = createGeminiClient();
      const allowedAgentsList =
        Array.isArray(enabledAgents) && enabledAgents.length > 0
          ? enabledAgents.join(', ')
          : 'research_intelligence, advanced_reasoning, math_science, coding_dev, document_analysis, personal_productivity, financial_planning, multimodal_media, autonomous_execution';

      const prompt = `Current date/time: ${new Date().toISOString()}
User Instruction: "${trimmed}"
Enabled Specialist Agents: ${allowedAgentsList}
Attachments present: ${hasAttachments ? (attachmentKinds ?? ['file']).join(', ') : 'none'}
Workspace Snapshot: ${JSON.stringify(contextSnapshot ?? {})}

You are JARVIS CORE, the central intelligence coordinator for JARVIS ZERO.
Analyze the instruction and output a clean routing & coordination plan:
1. Choose complexity:
   - "simple": brief everyday Q&A, short greeting, simple rewrite/summary, or straightforward single-tool request -> recommendModel "gemini-3.1-flash-lite", recommendedMode "fast", and emit ONLY 1 focused subtask with 1 specialist agent.
   - "moderate": focused coding, planning, structured analysis, single-domain task -> recommend "gemini-3.1-flash-lite" or "gemini-4-hydrogen", recommendedMode "standard" (or domain mode), and 1 to 2 subtasks max.
   - "complex": multi-step coordination, deep research, multi-part math/science, financial modeling, tool orchestration, multimodal analysis -> recommend "gemini-4-hydrogen" and appropriate deep mode.
2. Select only the minimum necessary specialist agents (1 for simple/single-domain tasks, up to 4 only for truly multi-domain objectives) strictly from Enabled Specialist Agents:
   - research_intelligence: multi-source research, web comparisons, citations
   - advanced_reasoning: strategy, logic, complex tradeoffs, synthesis
   - math_science: calculations, formulas, physics/chemistry/engineering math
   - coding_dev: software architecture, debugging, code generation
   - document_analysis: PDF/DOCX/notes analysis, structured report writing, saving deliverables
   - personal_productivity: tasks, calendar conflicts, scheduling, reminders
   - financial_planning: budgeting, cashflow, compound growth, cost projections
   - multimodal_media: images, diagrams, charts, audio/transcripts
   - autonomous_execution: multi-tool workflows, workspace search, link/URL fetch
3. Break the instruction into 1 to 5 subtasks (prefer 1 subtask whenever one agent/tool suffices) assigned to appropriate specialist agents using available JARVIS ZERO tools:
   - analyze_with_ai, calculate_math, search_workspace, create_task, check_schedule, schedule_event, create_reminder, save_document, fetch_url, open_link, unsupported_action.
4. Rules:
   - NEVER fabricate capabilities. If the request needs Google Calendar/Tasks/Drive cloud sync (disabled) or silent native Android OS SMS/calls/app control, emit an "unsupported_action" subtask explaining the boundary honestly.
   - Mark requiresPermission=true for fetch_url, open_link, schedule_event, and save_document.
   - Every subtask argsJson MUST be a valid JSON string.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: CORE_ROUTE_SCHEMA,
          thinkingConfig: {
            thinkingLevel: resolveThinkingLevel('gemini-3.1-flash-lite', 'LOW'),
          },
        },
      });

      const parsed = JSON.parse(response.text ?? '{}') as {
        title?: string;
        complexity?: 'simple' | 'moderate' | 'complex';
        recommendedModel?: SupportedModel;
        recommendedMode?: IntelligenceMode;
        routingReason?: string;
        selectedAgents?: string[];
        subtasks?: Array<{
          title: string;
          agentId: string;
          toolHint: string;
          argsJson: string;
          instruction: string;
          requiresPermission: boolean;
          permissionReason?: string;
        }>;
      };

      const subtasks = (parsed.subtasks ?? []).map((st, idx) => {
        let parsedArgs: Record<string, unknown> = {};
        try {
          parsedArgs = st.argsJson ? (JSON.parse(st.argsJson) as Record<string, unknown>) : {};
        } catch {
          parsedArgs = { prompt: st.instruction || st.title };
        }
        return {
          id: `core_sub_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
          order: idx + 1,
          title: st.title,
          agentId: st.agentId,
          toolHint: st.toolHint,
          args: parsedArgs,
          instruction: st.instruction,
          requiresPermission: Boolean(st.requiresPermission),
          permissionReason: st.permissionReason,
        };
      });

      const usage = response.usageMetadata
        ? {
            promptTokens: response.usageMetadata.promptTokenCount ?? 0,
            outputTokens: response.usageMetadata.candidatesTokenCount ?? 0,
            totalTokens: response.usageMetadata.totalTokenCount ?? 0,
          }
        : undefined;

      res.json({
        ok: true,
        modelUsed: 'gemini-3.1-flash-lite',
        title: parsed.title || trimmed.slice(0, 64),
        complexity: parsed.complexity || 'moderate',
        recommendedModel:
          parsed.recommendedModel === 'gemini-3.1-flash-lite'
            ? 'gemini-3.1-flash-lite'
            : 'gemini-4-hydrogen',
        recommendedMode: parsed.recommendedMode || 'standard',
        routingReason: parsed.routingReason || 'Selected optimal specialist routing.',
        selectedAgents: parsed.selectedAgents ?? [],
        subtasks,
        usage,
      });
    } catch (err) {
      const parsed = parseApiError(err);
      res.status(parsed.status).json({ ok: false, error: parsed.message, code: parsed.code });
    }
  });

  app.post('/api/core/execute-subtask', async (req, res) => {
    try {
      const {
        objective,
        subtaskTitle,
        agentName,
        specialistDirective,
        instruction,
        priorOutputs,
        memories,
        preferredModel,
      } = req.body as {
        objective?: string;
        subtaskTitle?: string;
        agentName?: string;
        specialistDirective?: string;
        instruction?: string;
        priorOutputs?: Array<{ title: string; agentLabel: string; output: string }>;
        memories?: Array<{ category: string; content: string }>;
        preferredModel?: SupportedModel;
      };

      const targetModel: SupportedModel =
        preferredModel === 'gemini-3.1-flash-lite' ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen';

      const ai = createGeminiClient();
      const priorText =
        Array.isArray(priorOutputs) && priorOutputs.length > 0
          ? `\nPrior Subtask Findings:\n${priorOutputs
              .map((p, i) => `### ${i + 1}. ${p.title} (${p.agentLabel})\n${p.output.slice(0, 2600)}`)
              .join('\n\n')}`
          : '';
      const memText =
        Array.isArray(memories) && memories.length > 0
          ? `\nAuthorized User Memory Context:\n${memories
              .map((m) => `- [${m.category}] ${m.content}`)
              .join('\n')}`
          : '';

      const response = await ai.models.generateContent({
        model: targetModel,
        contents: `Current date/time: ${new Date().toISOString()}
Assigned Specialist Agent: ${agentName ?? 'JARVIS Specialist'}
Directive: ${specialistDirective ?? 'Analyze accurately and concisely.'}

Overall User Objective: ${objective ?? ''}
Current Subtask: ${subtaskTitle ?? ''}
Instruction: ${instruction || subtaskTitle || objective}${memText}${priorText}

Execute strictly within your authorized scope. Never fabricate external URLs, tool execution, or data not present in prior outputs or verified knowledge.`,
        config: {
          systemInstruction: JARVIS_SUBTASK_SYSTEM_INSTRUCTION,
          thinkingConfig: {
            thinkingLevel: resolveThinkingLevel(
              targetModel,
              targetModel === 'gemini-3.1-flash-lite' ? 'LOW' : 'MEDIUM'
            ),
          },
        },
      });

      const usage = response.usageMetadata
        ? {
            promptTokens: response.usageMetadata.promptTokenCount ?? 0,
            outputTokens: response.usageMetadata.candidatesTokenCount ?? 0,
            totalTokens: response.usageMetadata.totalTokenCount ?? 0,
          }
        : undefined;

      res.json({
        ok: true,
        modelUsed: targetModel,
        output: (response.text ?? '').trim(),
        usage,
      });
    } catch (err) {
      const parsed = parseApiError(err);
      res.status(parsed.status).json({ ok: false, error: parsed.message, code: parsed.code });
    }
  });

  app.post('/api/core/synthesize', async (req, res) => {
    try {
      const { objective, completedOutputs, failedOrSkipped } = req.body as {
        objective?: string;
        completedOutputs?: Array<{ title: string; agentLabel: string; output: string }>;
        failedOrSkipped?: Array<{ title: string; status: string; reason?: string }>;
      };

      const ai = createGeminiClient();
      const completedBlock =
        Array.isArray(completedOutputs) && completedOutputs.length > 0
          ? completedOutputs
              .map(
                (c, i) =>
                  `### Subtask ${i + 1}: ${c.title} [${c.agentLabel}]\n${c.output.slice(0, 3200)}`
              )
              .join('\n\n')
          : '(No completed subtask outputs)';
      const incompleteBlock =
        Array.isArray(failedOrSkipped) && failedOrSkipped.length > 0
          ? failedOrSkipped
              .map((f) => `- ${f.title} (${f.status}): ${f.reason || 'Not executed'}`)
              .join('\n')
          : '(None)';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `You are JARVIS CORE Quality Verification & Synthesis.
Objective: "${objective ?? ''}"

Completed Specialist Outputs:
${completedBlock}

Failed, Unsupported, or Skipped Subtasks:
${incompleteBlock}

Tasks:
1. Check whether the completed outputs actually satisfy the user objective.
2. Identify any contradictions, missing details, or unverified assumptions across specialist outputs ("conflictsOrGaps").
3. List honest warnings for any failed/unsupported/skipped subtasks ("incompleteWarnings") — NEVER claim a skipped or failed step succeeded.
4. Combine all verified findings into one cohesive, clear Markdown report ("synthesizedReport").`,
        config: {
          systemInstruction: JARVIS_SUBTASK_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: CORE_SYNTHESIS_SCHEMA,
          thinkingConfig: {
            thinkingLevel: resolveThinkingLevel('gemini-4-hydrogen', 'MEDIUM'),
          },
        },
      });

      const parsed = JSON.parse(response.text ?? '{}') as {
        verifiedChecks?: string[];
        conflictsOrGaps?: string[];
        incompleteWarnings?: string[];
        synthesizedReport?: string;
      };

      const usage = response.usageMetadata
        ? {
            promptTokens: response.usageMetadata.promptTokenCount ?? 0,
            outputTokens: response.usageMetadata.candidatesTokenCount ?? 0,
            totalTokens: response.usageMetadata.totalTokenCount ?? 0,
          }
        : undefined;

      res.json({
        ok: true,
        modelUsed: 'gemini-4-hydrogen',
        verifiedChecks: parsed.verifiedChecks ?? [],
        conflictsOrGaps: parsed.conflictsOrGaps ?? [],
        incompleteWarnings: parsed.incompleteWarnings ?? [],
        synthesizedReport: parsed.synthesizedReport || '',
        usage,
      });
    } catch (err) {
      const parsed = parseApiError(err);
      res.status(parsed.status).json({ ok: false, error: parsed.message, code: parsed.code });
    }
  });

  app.post('/api/research/stream', async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let closed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        closed = true;
      }
    });

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!closed) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      const body = req.body as ResearchRequestBody;
      const topic = (body.topic ?? '').trim();
      if (!topic) {
        sendEvent({ type: 'error', code: 'EMPTY_TOPIC', message: 'Please enter a research topic.' });
        res.end();
        return;
      }

      const depth = body.depth === 'comprehensive' ? 'comprehensive' : 'focused';
      const memoryEnabled = body.memoryEnabled ?? true;
      const memories = Array.isArray(body.memories) ? body.memories : [];

      const ai = createGeminiClient();
      const systemInstruction = buildSystemInstruction({
        memories,
        memoryEnabled,
        verbosity: depth === 'comprehensive' ? 'detailed' : 'balanced',
        mode: 'research',
        currentDateIso: new Date().toISOString(),
      });

      let promptTokensTotal = 0;
      let outputTokensTotal = 0;
      let totalTokensAccum = 0;

      // Stage 1: Scope investigation sub-questions
      sendEvent({
        type: 'stage',
        stageId: 'scoping',
        status: 'in_progress',
        detail: 'Formulating investigation sub-questions and search angles…',
      });

      const scopeResponse = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: `Break this research question into 3-4 concise, neutral investigation sub-questions to check multiple perspectives:\n\n"${topic}"`,
        config: {
          thinkingConfig: {
            thinkingLevel: resolveThinkingLevel('gemini-3.1-flash-lite', 'LOW'),
          },
        },
      });

      if (scopeResponse.usageMetadata) {
        promptTokensTotal += scopeResponse.usageMetadata.promptTokenCount ?? 0;
        outputTokensTotal += scopeResponse.usageMetadata.candidatesTokenCount ?? 0;
        totalTokensAccum += scopeResponse.usageMetadata.totalTokenCount ?? 0;
      }

      const subQuestions = (scopeResponse.text ?? '').trim();
      sendEvent({
        type: 'stage',
        stageId: 'scoping',
        status: 'completed',
        detail: 'Sub-questions prepared',
      });

      if (closed) {
        res.end();
        return;
      }

      // Stage 2 & 3: External Search + Cross-Referencing + Synthesis
      sendEvent({
        type: 'stage',
        stageId: 'searching',
        status: 'in_progress',
        detail: 'Consulting external web sources via Google Search grounding…',
      });

      const researchPrompt = `Conduct a rigorous, balanced deep research investigation on the following topic:
Topic: "${topic}"

Investigation sub-questions to address:
${subQuestions || topic}

Required report structure in clean Markdown:
## Executive Summary
Concise synthesis of what the evidence currently shows.

## Key Findings
Bullet points or subsections covering the core evidence and data points.

## Evidence & Source Comparisons
Explicitly compare explanations, arguments, or findings across different sources. Highlight where reliable sources **agree** and where they **disagree or remain debated**.

## Verified Facts vs. Assumptions & Uncertainty
Clearly separate well-established facts from hypotheses, methodological limits, gaps, or unresolved questions.

## Conclusion
Practical takeaway grounded strictly in the retrieved evidence.

Rules:
- Never fabricate URLs, statistics, study names, or citations.
- If search returns limited or no external sources, state that limitation honestly.`;

      const citationMap = new Map<string, { title: string; uri: string }>();
      let enteredComparing = false;
      let enteredSynthesizing = false;
      let streamPromptTokens = 0;
      let streamOutputTokens = 0;
      let streamTotalTokens = 0;
      let searchUnavailable = false;

      const consumeResearchStream = async (
        promptText: string,
        withSearchTool: boolean
      ) => {
        const stream = await ai.models.generateContentStream({
          model: 'gemini-4-hydrogen',
          contents: promptText,
          config: {
            systemInstruction,
            thinkingConfig: {
              thinkingLevel: resolveThinkingLevel(
                'gemini-4-hydrogen',
                depth === 'comprehensive' ? 'XHIGH' : 'HIGH'
              ),
            },
            ...(withSearchTool ? { tools: [{ googleSearch: {} }] } : {}),
          },
        });

        for await (const chunk of stream) {
          if (closed) break;

          const chunkCitations = extractGroundingCitations(chunk);
          if (chunkCitations.length > 0) {
            let addedNew = false;
            for (const c of chunkCitations) {
              if (!citationMap.has(c.uri)) {
                citationMap.set(c.uri, c);
                addedNew = true;
              }
            }
            if (addedNew) {
              sendEvent({
                type: 'citations',
                citations: Array.from(citationMap.values()),
              });
            }
          }

          if (chunk.text) {
            if (!enteredComparing) {
              enteredComparing = true;
              if (!searchUnavailable) {
                sendEvent({
                  type: 'stage',
                  stageId: 'searching',
                  status: 'completed',
                  detail:
                    citationMap.size > 0
                      ? `Retrieved ${citationMap.size} external web source(s)`
                      : 'Search pass completed',
                });
              }
              sendEvent({
                type: 'stage',
                stageId: 'comparing',
                status: 'completed',
                detail: searchUnavailable
                  ? 'Comparing established concepts & explicitly marking unverified live claims'
                  : 'Evaluated agreements, disagreements, and uncertainty',
              });
              sendEvent({
                type: 'stage',
                stageId: 'synthesizing',
                status: 'in_progress',
                detail: 'Writing structured research report…',
              });
              enteredSynthesizing = true;
            }
            sendEvent({ type: 'text', text: chunk.text });
          }

          if (chunk.usageMetadata) {
            streamPromptTokens = Math.max(streamPromptTokens, chunk.usageMetadata.promptTokenCount ?? 0);
            streamOutputTokens = Math.max(
              streamOutputTokens,
              chunk.usageMetadata.candidatesTokenCount ?? 0
            );
            streamTotalTokens = Math.max(streamTotalTokens, chunk.usageMetadata.totalTokenCount ?? 0);
          }
        }
      };

      try {
        await consumeResearchStream(researchPrompt, true);
      } catch (searchErr) {
        if (!enteredComparing && isSearchGroundingUnavailableError(searchErr)) {
          searchUnavailable = true;
          sendEvent({
            type: 'stage',
            stageId: 'searching',
            status: 'failed',
            detail:
              'Live Google Search grounding is unavailable on the current API quota; running transparent non-web analysis.',
          });
          sendEvent({ type: 'citations', citations: [] });
          const fallbackPrompt = `${researchPrompt}

CRITICAL LIMITATION NOTICE: Live Google Search internet access is currently unavailable due to API search grounding quota/tier limits.
You MUST:
1. Begin the Executive Summary by explicitly stating that live internet search could not be accessed for this run, so real-time or recent developments cannot be independently verified here.
2. Provide ZERO fabricated URLs, ZERO invented citations, and ZERO unverified live statistics.
3. Rely strictly on well-established foundational knowledge and clearly mark areas requiring live external verification.`;
          await consumeResearchStream(fallbackPrompt, false);
        } else {
          throw searchErr;
        }
      }

      if (!enteredComparing) {
        if (!searchUnavailable) {
          sendEvent({
            type: 'stage',
            stageId: 'searching',
            status: 'completed',
            detail:
              citationMap.size > 0
                ? `Retrieved ${citationMap.size} external web source(s)`
                : 'No external web sources returned',
          });
        }
        sendEvent({
          type: 'stage',
          stageId: 'comparing',
          status: 'completed',
          detail: 'Completed evidence evaluation',
        });
      }
      if (enteredSynthesizing || !closed) {
        sendEvent({
          type: 'stage',
          stageId: 'synthesizing',
          status: 'completed',
          detail: 'Research report complete',
        });
      }

      sendEvent({
        type: 'citations',
        citations: Array.from(citationMap.values()),
      });

      const finalPrompt = promptTokensTotal + streamPromptTokens;
      const finalOutput = outputTokensTotal + streamOutputTokens;
      const finalTotal =
        totalTokensAccum + (streamTotalTokens || streamPromptTokens + streamOutputTokens);

      sendEvent({
        type: 'usage',
        promptTokens: finalPrompt,
        outputTokens: finalOutput,
        totalTokens: finalTotal,
      });
      sendEvent({ type: 'done' });
      res.end();
    } catch (err) {
      const parsed = parseApiError(err);
      sendEvent({ type: 'error', code: parsed.code, message: parsed.message });
      res.end();
    }
  });

  app.post('/api/chat/stream', async (req, res) => {
    req.socket?.setNoDelay?.(true);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('X-Accel-Buffering', 'no');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let closed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        closed = true;
      }
    });

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!closed) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      const body = req.body as StreamRequestBody;
      const requestedModel: SupportedModel =
        body.model === 'gemini-3.1-flash-lite' ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen';
      const intelligenceMode: IntelligenceMode = isValidIntelligenceMode(body.intelligenceMode)
        ? body.intelligenceMode
        : 'standard';
      const thinkingDepth = body.thinkingLevel ?? 'MEDIUM';
      const verbosity = body.verbosity ?? 'balanced';
      const memoryEnabled = body.memoryEnabled ?? true;
      const memories = Array.isArray(body.memories) ? body.memories : [];
      const pinnedFacts = Array.isArray(body.pinnedFacts)
        ? body.pinnedFacts.filter((item): item is string => typeof item === 'string')
        : [];

      const modeConfig = resolveModeConfig(requestedModel, thinkingDepth, intelligenceMode);
      const rawMessages = (body.messages ?? []).slice(-8);
      const attachTools = shouldAttachToolsForTurn(
        intelligenceMode,
        rawMessages,
        Boolean(body.continuation)
      );

      const ai = createGeminiClient();
      const systemInstruction = buildSystemInstruction({
        memories,
        pinnedFacts,
        memoryEnabled,
        verbosity,
        mode: intelligenceMode,
        currentDateIso: new Date().toISOString(),
        voiceSession: Boolean(body.voiceSession),
        voiceConcise: body.voiceConcise ?? true,
        specialistDirective: body.specialistDirective,
        includeToolRules: attachTools,
        vaultExcerpts: Array.isArray(body.vaultExcerpts) ? body.vaultExcerpts.slice(0, 4) : [],
      });

      let conversationContents: Content[] = [];
      if (body.continuation) {
        conversationContents = [
          ...body.continuation.history,
          body.continuation.modelContent,
          {
            role: 'user',
            parts: body.continuation.functionResponses.map((fr) => ({
              functionResponse: {
                id: fr.id,
                name: fr.name,
                response: fr.response,
              },
            })),
          },
        ];
      } else {
        conversationContents = buildContentsFromMessages(rawMessages);
      }

      if (conversationContents.length === 0) {
        sendEvent({ type: 'error', code: 'EMPTY_INPUT', message: 'Cannot send an empty message.' });
        res.end();
        return;
      }

      let activeSystemInstruction = systemInstruction;
      let tools: Tool[] = [];
      if (modeConfig.useSearchGrounding) {
        tools = attachTools
          ? [{ googleSearch: {} }, { functionDeclarations: AGENT_TOOL_DECLARATIONS }]
          : [{ googleSearch: {} }];
      } else if (attachTools) {
        tools = [{ functionDeclarations: AGENT_TOOL_DECLARATIONS }];
      }

      let toolConfig: ToolConfig | undefined = modeConfig.useSearchGrounding
        ? ({ includeServerSideToolInvocations: true } as unknown as ToolConfig)
        : undefined;

      let promptTokensTotal = 0;
      let outputTokensTotal = 0;
      let totalTokensAccum = 0;
      const citationMap = new Map<string, { title: string; uri: string }>();

      for (let round = 0; round < MAX_SERVER_TOOL_ROUNDS; round++) {
        if (closed) break;

        let stream;
        try {
          stream = await ai.models.generateContentStream({
            model: modeConfig.model,
            contents: conversationContents,
            config: {
              systemInstruction: activeSystemInstruction,
              thinkingConfig: {
                thinkingLevel: modeConfig.thinkingLevel,
              },
              ...(tools.length > 0 ? { tools } : {}),
              ...(toolConfig ? { toolConfig } : {}),
            },
          });
        } catch (streamErr) {
          if (modeConfig.useSearchGrounding && isSearchGroundingUnavailableError(streamErr)) {
            tools = attachTools ? [{ functionDeclarations: AGENT_TOOL_DECLARATIONS }] : [];
            toolConfig = undefined;
            activeSystemInstruction = `${systemInstruction}\n\nIMPORTANT LIMITATION: Live Google Search grounding is currently unavailable due to API quota/tier limits. Explicitly state this limitation before answering, do NOT fabricate URLs or live citations, and only provide verified foundational facts.`;
            stream = await ai.models.generateContentStream({
              model: modeConfig.model,
              contents: conversationContents,
              config: {
                systemInstruction: activeSystemInstruction,
                thinkingConfig: {
                  thinkingLevel: modeConfig.thinkingLevel,
                },
                ...(tools.length > 0 ? { tools } : {}),
              },
            });
          } else {
            throw streamErr;
          }
        }

        const modelParts: Part[] = [];
        const pendingFunctionCalls: Array<{
          id?: string;
          name: string;
          args: Record<string, unknown>;
        }> = [];

        for await (const chunk of stream) {
          if (closed) break;

          const chunkCitations = extractGroundingCitations(chunk);
          if (chunkCitations.length > 0) {
            let added = false;
            for (const c of chunkCitations) {
              if (!citationMap.has(c.uri)) {
                citationMap.set(c.uri, c);
                added = true;
              }
            }
            if (added) {
              sendEvent({
                type: 'citations',
                citations: Array.from(citationMap.values()),
              });
            }
          }

          const candidateParts = chunk.candidates?.[0]?.content?.parts;
          if (candidateParts && candidateParts.length > 0) {
            for (const part of candidateParts) {
              modelParts.push(part);
              if (part.text) {
                sendEvent({ type: 'text', text: part.text });
              }
              if (part.functionCall && part.functionCall.name) {
                pendingFunctionCalls.push({
                  id: part.functionCall.id,
                  name: part.functionCall.name,
                  args: (part.functionCall.args as Record<string, unknown>) ?? {},
                });
              }
            }
          } else if (chunk.text) {
            sendEvent({ type: 'text', text: chunk.text });
            modelParts.push({ text: chunk.text });
          }

          if (chunk.usageMetadata) {
            promptTokensTotal = Math.max(promptTokensTotal, chunk.usageMetadata.promptTokenCount ?? 0);
            outputTokensTotal = Math.max(outputTokensTotal, chunk.usageMetadata.candidatesTokenCount ?? 0);
            totalTokensAccum = Math.max(totalTokensAccum, chunk.usageMetadata.totalTokenCount ?? 0);
          }
        }

        if (closed) break;

        if (pendingFunctionCalls.length === 0) {
          if (citationMap.size > 0) {
            sendEvent({
              type: 'citations',
              citations: Array.from(citationMap.values()),
            });
          }
          sendEvent({
            type: 'usage',
            promptTokens: promptTokensTotal,
            outputTokens: outputTokensTotal,
            totalTokens: totalTokensAccum || promptTokensTotal + outputTokensTotal,
          });
          sendEvent({ type: 'done' });
          res.end();
          return;
        }

        const modelContent: Content = {
          role: 'model',
          parts: modelParts,
        };

        const allServerSafe = pendingFunctionCalls.every((fc) => fc.name === 'calculate_math');

        if (allServerSafe) {
          const responseParts: Part[] = [];
          for (const fc of pendingFunctionCalls) {
            const expr = String(fc.args.expression ?? '');
            let resultPayload: Record<string, unknown>;
            try {
              const evaluated = evaluateMathExpression(expr);
              resultPayload = { success: true, expression: expr, result: evaluated.formatted };
            } catch (mathErr) {
              resultPayload = {
                success: false,
                expression: expr,
                error: mathErr instanceof Error ? mathErr.message : 'Evaluation error',
              };
            }
            sendEvent({
              type: 'tool_result',
              id: fc.id ?? `${fc.name}_${Date.now()}`,
              name: fc.name,
              args: fc.args,
              result: resultPayload,
            });
            responseParts.push({
              functionResponse: {
                id: fc.id,
                name: fc.name,
                response: resultPayload,
              },
            });
          }

          conversationContents = [
            ...conversationContents,
            modelContent,
            { role: 'user', parts: responseParts },
          ];
          continue;
        }

        sendEvent({
          type: 'usage',
          promptTokens: promptTokensTotal,
          outputTokens: outputTokensTotal,
          totalTokens: totalTokensAccum || promptTokensTotal + outputTokensTotal,
        });
        sendEvent({
          type: 'pending_tools',
          history: conversationContents,
          modelContent,
          functionCalls: pendingFunctionCalls,
        });
        res.end();
        return;
      }

      sendEvent({
        type: 'usage',
        promptTokens: promptTokensTotal,
        outputTokens: outputTokensTotal,
        totalTokens: totalTokensAccum || promptTokensTotal + outputTokensTotal,
      });
      sendEvent({ type: 'done' });
      res.end();
    } catch (err) {
      const parsed = parseApiError(err);
      sendEvent({ type: 'error', code: parsed.code, message: parsed.message });
      res.end();
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    app.get('/manifest.webmanifest', (_req, res) => {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.json({
        id: '/',
        name: 'JARVIS ZERO',
        short_name: 'JARVIS',
        description:
          'Personal agentic AI assistant with persistent memory, Knowledge Vault, document management, and voice interface.',
        theme_color: '#071426',
        background_color: '#050b16',
        display: 'standalone',
        orientation: 'portrait-primary',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icon-96x96.png', sizes: '96x96', type: 'image/png', purpose: 'any' },
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: '/pwa-maskable-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      });
    });

    app.get(['/dev-sw.js', '/sw.js'], (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.send(`
self.addEventListener('install', () => {
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
      await self.registration.unregister();
    } catch {}
  })());
});
`);
    });

    const disableHmr = process.env.DISABLE_HMR === 'true';
    const viteReadyPromise = (async () => {
      const { createServer: createViteServer } = await import('vite');
      return createViteServer({
        server: {
          middlewareMode: true,
          allowedHosts: true,
          hmr: disableHmr ? false : { server: httpServer },
          ws: disableHmr ? false : undefined,
        },
        appType: 'spa',
      });
    })();

    viteReadyPromise.catch((err) => {
      console.error('Failed to initialize Vite dev middleware:', err);
    });

    app.use((req, res, next) => {
      viteReadyPromise
        .then((vite) => vite.middlewares(req, res, next))
        .catch(next);
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.get('/sw.js', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distPath, 'sw.js'));
    });
    app.get('/manifest.webmanifest', (_req, res) => {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distPath, 'manifest.webmanifest'));
    });
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, HOST, () => {
    console.log(`JARVIS ZERO server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start JARVIS ZERO server:', err);
  process.exit(1);
});
