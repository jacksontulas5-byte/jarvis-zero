import React, { useMemo, useRef, useState } from 'react';
import {
  AudioLines,
  BookmarkPlus,
  Download,
  FileAudio,
  FileText,
  Image as ImageIcon,
  Loader2,
  Paperclip,
  Send,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  estimateContextTokens,
  selectRelevantMemories,
  streamChatCompletion,
  transcribeAudioFile,
} from '../services/aiClient';
import {
  exportAsMarkdown,
  exportAsPDF,
  exportAsPlainText,
  stripMarkdownForText,
} from '../services/exporter';
import { formatFileSize, processUploadedFile } from '../services/fileProcessor';
import type {
  Attachment,
  ChatMessage,
  IntelligenceMode,
  MemoryItem,
  MultimodalQA,
  MultimodalSession,
  UsageLog,
} from '../types';
import { MarkdownRenderer } from './MarkdownRenderer';

interface MultimodalViewProps {
  sessions: MultimodalSession[];
  onSaveSession: (session: MultimodalSession) => void;
  onDeleteSession: (id: string) => void;
  onSaveToDocuments: (title: string, content: string) => void;
  onRecordUsage: (log: UsageLog) => void;
  memories: MemoryItem[];
  memoryEnabled: boolean;
}

function detectFocusMode(atts: Attachment[]): MultimodalSession['focusMode'] {
  const kinds = new Set(atts.map((a) => a.kind));
  if (kinds.size === 1) {
    if (kinds.has('image')) return 'image';
    if (kinds.has('audio')) return 'audio';
    return 'document';
  }
  if (atts.every((a) => a.kind === 'pdf' || a.kind === 'docx' || a.kind === 'csv' || a.kind === 'text')) {
    return 'document';
  }
  return 'mixed';
}

function mapFocusToIntelligenceMode(focus: MultimodalSession['focusMode']): IntelligenceMode {
  if (focus === 'image') return 'image';
  if (focus === 'audio') return 'audio';
  return 'document';
}

function sessionToMarkdown(session: MultimodalSession): string {
  const lines = [
    `# Multimodal Analysis: ${session.title}`,
    '',
    `Files analyzed: ${session.attachments.map((a) => a.name).join(', ')}`,
    `Updated: ${new Date(session.updatedAt).toLocaleString()}`,
    '',
    '## Initial Analysis',
    '',
    session.analysisMarkdown,
  ];
  if (session.followUps.length > 0) {
    lines.push('', '## Follow-Up Questions');
    for (const qa of session.followUps) {
      lines.push('', `### Q: ${qa.question}`, '', qa.answer);
    }
  }
  return lines.join('\n');
}

export const MultimodalView: React.FC<MultimodalViewProps> = ({
  sessions,
  onSaveSession,
  onDeleteSession,
  onSaveToDocuments,
  onRecordUsage,
  memories,
  memoryEnabled,
}) => {
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    sessions[0]?.id ?? null
  );
  const [stagedAttachments, setStagedAttachments] = useState<Attachment[]>([]);
  const [promptInput, setPromptInput] = useState('');
  const [followUpInput, setFollowUpInput] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [transcribingId, setTranscribingId] = useState<string | null>(null);
  const [previewDocAtt, setPreviewDocAtt] = useState<Attachment | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === selectedSessionId) ?? null,
    [sessions, selectedSessionId]
  );

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setFileError(null);
    const processed: Attachment[] = [];
    for (const f of Array.from(files)) {
      try {
        processed.push(await processUploadedFile(f));
      } catch (err) {
        setFileError(err instanceof Error ? err.message : `Unable to load ${f.name}`);
      }
    }
    if (processed.length > 0) {
      setStagedAttachments((prev) => [...prev, ...processed]);
    }
  };

  const handleTranscribeStagedAudio = async (att: Attachment) => {
    if (!att.base64Data || transcribingId) return;
    setTranscribingId(att.id);
    setFileError(null);
    const res = await transcribeAudioFile({
      base64Data: att.base64Data,
      mimeType: att.mimeType,
      fileName: att.name,
    });
    setTranscribingId(null);

    if (!res.ok) {
      setFileError(res.error || 'Audio transcription failed.');
      return;
    }

    if (res.usage) {
      onRecordUsage({
        id: `use_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        model: res.model || 'gemini-3.5-transcribe',
        promptTokens: res.usage.promptTokens,
        outputTokens: res.usage.outputTokens,
        totalTokens: res.usage.totalTokens,
        conversationId: 'multimodal_transcribe',
      });
    }

    setStagedAttachments((prev) =>
      prev.map((a) =>
        a.id === att.id
          ? {
              ...a,
              extractedText: res.transcript,
              meta: { ...a.meta, transcript: res.transcript },
            }
          : a
      )
    );
  };

  const handleStartAnalysis = async (overridePrompt?: string) => {
    if (stagedAttachments.length === 0 || isAnalyzing) return;
    const promptText =
      (overridePrompt ?? promptInput).trim() ||
      'Analyze the uploaded file(s) in detail. Clearly label facts observed directly inside the uploaded files.';

    const now = Date.now();
    const focusMode = detectFocusMode(stagedAttachments);
    const intelMode = mapFocusToIntelligenceMode(focusMode);

    // Auto-transcribe audio attachments that don't have a transcript yet for reliable analysis
    const preparedAttachments = [...stagedAttachments];
    for (let i = 0; i < preparedAttachments.length; i++) {
      const a = preparedAttachments[i];
      if (a.kind === 'audio' && !a.extractedText && a.base64Data) {
        setTranscribingId(a.id);
        const tr = await transcribeAudioFile({
          base64Data: a.base64Data,
          mimeType: a.mimeType,
          fileName: a.name,
        });
        setTranscribingId(null);
        if (tr.ok && tr.transcript) {
          preparedAttachments[i] = {
            ...a,
            extractedText: tr.transcript,
            meta: { ...a.meta, transcript: tr.transcript },
          };
          if (tr.usage) {
            onRecordUsage({
              id: `use_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              timestamp: Date.now(),
              model: tr.model || 'gemini-3.5-transcribe',
              promptTokens: tr.usage.promptTokens,
              outputTokens: tr.usage.outputTokens,
              totalTokens: tr.usage.totalTokens,
              conversationId: `mm_${now}`,
            });
          }
        }
      }
    }

    const sessionId = `mm_${now}_${Math.random().toString(36).slice(2, 7)}`;
    let session: MultimodalSession = {
      id: sessionId,
      title:
        preparedAttachments.length === 1
          ? preparedAttachments[0].name
          : `${preparedAttachments[0].name} +${preparedAttachments.length - 1}`,
      focusMode,
      attachments: preparedAttachments,
      initialPrompt: promptText,
      analysisMarkdown: '',
      followUps: [],
      model: 'gemini-4-hydrogen',
      createdAt: now,
      updatedAt: now,
    };

    onSaveSession(session);
    setSelectedSessionId(sessionId);
    setStagedAttachments([]);
    if (!overridePrompt) setPromptInput('');
    setIsAnalyzing(true);

    const controller = new AbortController();
    abortRef.current = controller;

    const userMsg: ChatMessage = {
      id: `mm_u_${now}`,
      role: 'user',
      content: promptText,
      timestamp: now,
      attachments: preparedAttachments,
    };

    const relevantMemories = memoryEnabled
      ? selectRelevantMemories(memories, promptText)
      : [];

    try {
      await streamChatCompletion(
        {
          model: 'gemini-4-hydrogen',
          intelligenceMode: intelMode,
          thinkingLevel: 'HIGH',
          verbosity: 'detailed',
          memoryEnabled,
          memories: relevantMemories,
          messages: [userMsg],
        },
        {
          onText: (delta) => {
            session = {
              ...session,
              analysisMarkdown: session.analysisMarkdown + delta,
              updatedAt: Date.now(),
            };
            onSaveSession(session);
          },
          onToolResult: () => {},
          onPendingTools: () => {},
          onUsage: (usage) => {
            session = {
              ...session,
              tokens: {
                prompt: usage.promptTokens,
                output: usage.outputTokens,
                total: usage.totalTokens,
              },
              updatedAt: Date.now(),
            };
            onSaveSession(session);
            onRecordUsage({
              id: `use_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              timestamp: Date.now(),
              model: 'gemini-4-hydrogen',
              promptTokens: usage.promptTokens,
              outputTokens: usage.outputTokens,
              totalTokens: usage.totalTokens,
              conversationId: sessionId,
            });
          },
          onDone: () => setIsAnalyzing(false),
          onError: (err) => {
            session = {
              ...session,
              analysisMarkdown:
                session.analysisMarkdown || `Analysis failed: ${err.message}`,
              updatedAt: Date.now(),
            };
            onSaveSession(session);
            setIsAnalyzing(false);
          },
        },
        controller.signal
      );
    } catch {
      setIsAnalyzing(false);
    }
  };

  const handleFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession || !followUpInput.trim() || isAnalyzing) return;
    const question = followUpInput.trim();
    setFollowUpInput('');
    setIsAnalyzing(true);

    const qaId = `qa_${Date.now()}`;
    const newQA: MultimodalQA = {
      id: qaId,
      question,
      answer: '',
      timestamp: Date.now(),
    };

    let updated: MultimodalSession = {
      ...activeSession,
      followUps: [...activeSession.followUps, newQA],
      updatedAt: Date.now(),
    };
    onSaveSession(updated);

    const messages: ChatMessage[] = [
      {
        id: 'mm_init_u',
        role: 'user',
        content: activeSession.initialPrompt,
        timestamp: activeSession.createdAt,
        attachments: activeSession.attachments,
      },
      {
        id: 'mm_init_a',
        role: 'assistant',
        content: activeSession.analysisMarkdown,
        timestamp: activeSession.createdAt + 1,
      },
    ];
    for (const prevQA of activeSession.followUps) {
      messages.push({
        id: `${prevQA.id}_q`,
        role: 'user',
        content: prevQA.question,
        timestamp: prevQA.timestamp,
      });
      messages.push({
        id: `${prevQA.id}_a`,
        role: 'assistant',
        content: prevQA.answer,
        timestamp: prevQA.timestamp + 1,
      });
    }
    messages.push({
      id: `${qaId}_q`,
      role: 'user',
      content: question,
      timestamp: Date.now(),
    });

    const controller = new AbortController();
    abortRef.current = controller;
    const intelMode = mapFocusToIntelligenceMode(activeSession.focusMode);
    const relevantMemories = memoryEnabled ? selectRelevantMemories(memories, question) : [];

    try {
      await streamChatCompletion(
        {
          model: 'gemini-4-hydrogen',
          intelligenceMode: intelMode,
          thinkingLevel: 'MEDIUM',
          verbosity: 'balanced',
          memoryEnabled,
          memories: relevantMemories,
          messages,
        },
        {
          onText: (delta) => {
            updated = {
              ...updated,
              followUps: updated.followUps.map((q) =>
                q.id === qaId ? { ...q, answer: q.answer + delta } : q
              ),
              updatedAt: Date.now(),
            };
            onSaveSession(updated);
          },
          onToolResult: () => {},
          onPendingTools: () => {},
          onUsage: (usage) => {
            updated = {
              ...updated,
              followUps: updated.followUps.map((q) =>
                q.id === qaId ? { ...q, tokens: usage.totalTokens } : q
              ),
            };
            onSaveSession(updated);
            onRecordUsage({
              id: `use_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              timestamp: Date.now(),
              model: 'gemini-4-hydrogen',
              promptTokens: usage.promptTokens,
              outputTokens: usage.outputTokens,
              totalTokens: usage.totalTokens,
              conversationId: activeSession.id,
            });
          },
          onDone: () => setIsAnalyzing(false),
          onError: (err) => {
            updated = {
              ...updated,
              followUps: updated.followUps.map((q) =>
                q.id === qaId ? { ...q, answer: `Error: ${err.message}` } : q
              ),
            };
            onSaveSession(updated);
            setIsAnalyzing(false);
          },
        },
        controller.signal
      );
    } catch {
      setIsAnalyzing(false);
    }
  };

  const stagedEstTokens = useMemo(() => {
    if (stagedAttachments.length === 0) return 0;
    return estimateContextTokens(
      [
        {
          id: 'est',
          role: 'user',
          content: promptInput,
          timestamp: Date.now(),
          attachments: stagedAttachments,
        },
      ],
      []
    );
  }, [stagedAttachments, promptInput]);

  return (
    <div className="flex-1 h-full overflow-hidden flex flex-col lg:flex-row bg-slate-50 dark:bg-[#090d14]">
      {/* Left History Column */}
      <div className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d121c] flex flex-col max-h-[32vh] lg:max-h-full">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Multimodal Analysis
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {sessions.length} saved {sessions.length === 1 ? 'analysis' : 'analyses'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedSessionId(null)}
            className="px-3 py-1.5 rounded-xl bg-sky-600 text-white text-xs font-medium hover:bg-sky-500 min-h-[38px]"
          >
            New Upload
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {sessions.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Upload images, diagrams, audio recordings, PDFs, or Word documents to begin.
            </div>
          ) : (
            sessions.map((s) => (
              <div
                key={s.id}
                className={`group flex items-center gap-1 rounded-xl transition ${
                  activeSession?.id === s.id
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedSessionId(s.id)}
                  className="flex-1 min-w-0 text-left px-3 py-2.5 min-h-[44px]"
                >
                  <div className="text-xs font-semibold truncate">{s.title}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
                    {s.focusMode} · {s.attachments.length} file(s) ·{' '}
                    {new Date(s.updatedAt).toLocaleDateString()}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteSession(s.id);
                    if (selectedSessionId === s.id) setSelectedSessionId(null);
                  }}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-500 opacity-70 lg:opacity-0 group-hover:opacity-100 focus:opacity-100"
                  aria-label={`Delete analysis ${s.title}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main Workspace */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-3xl mx-auto space-y-5 pb-12">
          {/* Upload & New Analysis Builder */}
          {!activeSession && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4">
              <div className="space-y-1">
                <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                  Upload Images, Diagrams, Audio &amp; Documents
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Upload one or multiple files to inspect, transcribe audio, read text (OCR), analyze technical diagrams, or compare documents.
                </p>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".png,.jpg,.jpeg,.webp,.gif,.mp3,.wav,.webm,.ogg,.m4a,.aac,.flac,.pdf,.docx,.csv,.txt,.md,.json,.py,.ts,.tsx,.js"
                onChange={(e) => {
                  void handleFilesSelected(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-sky-500 bg-slate-50 dark:bg-slate-950/50 p-6 flex flex-col items-center justify-center gap-2 text-center transition min-h-[120px]"
              >
                <Paperclip className="w-6 h-6 text-sky-500" />
                <div className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  Select files to analyze
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Images &amp; Diagrams (PNG, JPG, WEBP) · Audio (MP3, WAV, M4A, WEBM) · Documents (PDF, DOCX, CSV, TXT, Code)
                </div>
              </button>

              {fileError && (
                <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                  {fileError}
                </div>
              )}

              {/* Staged File Previews */}
              {stagedAttachments.length > 0 && (
                <div className="space-y-3">
                  <div className="grid sm:grid-cols-2 gap-3">
                    {stagedAttachments.map((att) => (
                      <div
                        key={att.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {att.kind === 'image' ? (
                              <ImageIcon className="w-4 h-4 text-sky-500 shrink-0" />
                            ) : att.kind === 'audio' ? (
                              <FileAudio className="w-4 h-4 text-sky-500 shrink-0" />
                            ) : (
                              <FileText className="w-4 h-4 text-sky-500 shrink-0" />
                            )}
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate text-slate-900 dark:text-white">
                                {att.name}
                              </div>
                              <div className="text-[11px] text-slate-500 tabular-nums">
                                {att.kind.toUpperCase()} · {formatFileSize(att.size)}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setStagedAttachments((prev) => prev.filter((a) => a.id !== att.id))
                            }
                            className="p-1 text-slate-400 hover:text-rose-500"
                            aria-label={`Remove ${att.name}`}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        {att.kind === 'image' && att.previewUrl && (
                          <img
                            src={att.previewUrl}
                            alt={att.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-40 object-contain rounded-lg bg-slate-900/5 dark:bg-slate-900"
                          />
                        )}

                        {att.kind === 'audio' && (
                          <div className="space-y-2">
                            {att.previewUrl && (
                              <audio controls src={att.previewUrl} className="w-full h-9" />
                            )}
                            <button
                              type="button"
                              onClick={() => void handleTranscribeStagedAudio(att)}
                              disabled={transcribingId === att.id}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-xs font-medium hover:opacity-90"
                            >
                              {transcribingId === att.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <AudioLines className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {att.extractedText ? 'Re-transcribe Audio' : 'Transcribe Audio'}
                              </span>
                            </button>
                            {att.extractedText && (
                              <div className="text-[11px] text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 rounded-lg p-2 max-h-28 overflow-y-auto border border-slate-200 dark:border-slate-800">
                                {att.extractedText}
                              </div>
                            )}
                          </div>
                        )}

                        {att.extractedText && att.kind !== 'audio' && (
                          <button
                            type="button"
                            onClick={() => setPreviewDocAtt(att)}
                            className="text-xs text-sky-600 dark:text-sky-400 hover:underline"
                          >
                            Preview extracted text ({att.extractedText.length.toLocaleString()} chars)
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Quick Analysis Presets */}
                  <div className="flex flex-wrap gap-1.5">
                    {stagedAttachments.some((a) => a.kind === 'image') && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void handleStartAnalysis(
                              'Extract all visible text (OCR) and describe every object, label, and relationship in this image.'
                            )
                          }
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          OCR &amp; Visual Breakdown
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleStartAnalysis(
                              'Analyze this diagram, circuit, chart, or mathematical figure step by step. Explain every component and how they interact.'
                            )
                          }
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Explain Diagram / Circuit
                        </button>
                      </>
                    )}
                    {stagedAttachments.some((a) => a.kind === 'audio') && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleStartAnalysis(
                            'Provide a clean transcript summary, key discussion points, decisions, and action items from this audio recording.'
                          )
                        }
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Summarize Audio &amp; Key Points
                      </button>
                    )}
                    {stagedAttachments.filter(
                      (a) => a.kind !== 'image' && a.kind !== 'audio'
                    ).length >= 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleStartAnalysis(
                            'Compare these uploaded documents side by side. Highlight shared points, differences, and key takeaways from each file.'
                          )
                        }
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Compare Uploaded Documents
                      </button>
                    )}
                  </div>

                  {/* Prompt + Run */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={promptInput}
                      onChange={(e) => setPromptInput(e.target.value)}
                      placeholder="Ask a specific question about these files (or leave blank for full analysis)…"
                      className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none min-h-[44px]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleStartAnalysis()}
                      disabled={isAnalyzing}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-medium hover:bg-sky-500 min-h-[44px]"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Analyze</span>
                    </button>
                  </div>

                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    Estimated input payload: ~{stagedEstTokens.toLocaleString()} tokens
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Active Session Reader & Follow-up Conversation */}
          {activeSession && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h1 className="text-xl font-bold text-slate-900 dark:text-white text-balance">
                    {activeSession.title}
                  </h1>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Mode: {activeSession.focusMode} · {activeSession.attachments.length} file(s)
                    {activeSession.tokens
                      ? ` · ${activeSession.tokens.total.toLocaleString()} tok`
                      : ''}
                  </div>
                </div>

                {!isAnalyzing && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onSaveToDocuments(
                          `Analysis: ${activeSession.title}`,
                          sessionToMarkdown(activeSession)
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-medium hover:bg-sky-500 min-h-[40px]"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      <span>Save Doc</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        exportAsMarkdown(
                          `Analysis - ${activeSession.title}`,
                          sessionToMarkdown(activeSession)
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium min-h-[40px]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>MD</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        exportAsPDF(
                          `Analysis: ${activeSession.title}`,
                          sessionToMarkdown(activeSession)
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium min-h-[40px]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        exportAsPlainText(
                          `Analysis - ${activeSession.title}`,
                          stripMarkdownForText(sessionToMarkdown(activeSession))
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium min-h-[40px]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>TXT</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Uploaded Files Preview Strip */}
              <div className="grid sm:grid-cols-2 gap-3">
                {activeSession.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3 space-y-2"
                  >
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {att.name}
                    </div>
                    {att.kind === 'image' && att.previewUrl && (
                      <img
                        src={att.previewUrl}
                        alt={att.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-44 object-contain rounded-xl bg-slate-100 dark:bg-slate-950"
                      />
                    )}
                    {att.kind === 'audio' && (
                      <div className="space-y-2">
                        {att.previewUrl && (
                          <audio controls src={att.previewUrl} className="w-full h-9" />
                        )}
                        {att.extractedText && (
                          <div className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 rounded-xl p-2.5 max-h-32 overflow-y-auto border border-slate-200 dark:border-slate-800">
                            <div className="font-semibold text-[11px] text-slate-500 mb-1">
                              Transcript
                            </div>
                            {att.extractedText}
                          </div>
                        )}
                      </div>
                    )}
                    {att.kind !== 'image' && att.kind !== 'audio' && att.extractedText && (
                      <button
                        type="button"
                        onClick={() => setPreviewDocAtt(att)}
                        className="text-xs text-sky-600 dark:text-sky-400 hover:underline"
                      >
                        View document preview ({formatFileSize(att.size)})
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Initial Analysis Result */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-3">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Prompt: {activeSession.initialPrompt}
                </div>
                {activeSession.analysisMarkdown ? (
                  <MarkdownRenderer content={activeSession.analysisMarkdown} />
                ) : (
                  <div className="text-sm text-slate-500">Analyzing uploaded files…</div>
                )}
              </div>

              {/* Follow-up Q&A */}
              {activeSession.followUps.map((qa) => (
                <div key={qa.id} className="space-y-2.5">
                  <div className="rounded-2xl bg-slate-200/80 dark:bg-slate-800/80 px-4 py-3 text-sm text-slate-900 dark:text-slate-100">
                    {qa.question}
                  </div>
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
                    {qa.answer ? (
                      <MarkdownRenderer content={qa.answer} />
                    ) : (
                      <div className="text-xs text-slate-500">Analyzing follow-up…</div>
                    )}
                  </div>
                </div>
              ))}

              {/* Follow-up Input */}
              <form
                onSubmit={(e) => void handleFollowUp(e)}
                className="flex items-center gap-2 pt-2"
              >
                <input
                  type="text"
                  value={followUpInput}
                  onChange={(e) => setFollowUpInput(e.target.value)}
                  placeholder="Ask a follow-up question about these files…"
                  className="flex-1 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 min-h-[44px]"
                />
                {isAnalyzing ? (
                  <button
                    type="button"
                    onClick={() => {
                      abortRef.current?.abort();
                      setIsAnalyzing(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-medium min-h-[44px]"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!followUpInput.trim()}
                    className="inline-flex items-center justify-center rounded-xl bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-40 min-h-[44px] min-w-[44px]"
                    aria-label="Send follow-up question"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                )}
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Document Text Preview Modal */}
      {previewDocAtt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setPreviewDocAtt(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[80vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {previewDocAtt.name}
              </div>
              <button
                type="button"
                onClick={() => setPreviewDocAtt(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <pre className="flex-1 overflow-y-auto p-4 text-xs font-mono text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words">
              {previewDocAtt.extractedText}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
