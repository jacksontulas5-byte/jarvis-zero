import React, { useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileAudio,
  FileText,
  Pencil,
  RefreshCw,
  ShieldAlert,
  Square,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  Wrench,
  X,
} from 'lucide-react';
import type { ChatMessage, IntelligenceMode, ToolAction } from '../types';
import { formatFileSize } from '../services/fileProcessor';
import { BrandMark } from './BrandMark';
import { MarkdownRenderer } from './MarkdownRenderer';

const MODE_LABELS: Record<IntelligenceMode, string> = {
  fast: 'Fast Response',
  standard: 'Standard (Auto)',
  reasoning: 'Deep Thinking',
  research: 'Deep Research',
  image: 'Image & Diagram',
  audio: 'Audio Analysis',
  document: 'Document Analysis',
  coding: 'Coding & Debug',
};

interface MessageItemProps {
  message: ChatMessage;
  isStreaming?: boolean;
  isSpeakingThis?: boolean;
  ttsSupported: boolean;
  onEditAndResend: (messageId: string, newContent: string) => void;
  onRegenerate: (messageId: string) => void;
  onFeedback: (messageId: string, feedback: 'up' | 'down' | null) => void;
  onSpeak: (content: string, messageId: string) => void;
  onStopSpeaking: () => void;
  onSaveAsDocument: (message: ChatMessage) => void;
  onSaveLocalNote?: (message: ChatMessage) => void;
  onApproveTool?: (actionId: string) => void;
  onDeclineTool?: (actionId: string) => void;
}

const ToolActionCard: React.FC<{
  action: ToolAction;
  onApprove?: (id: string) => void;
  onDecline?: (id: string) => void;
}> = ({ action, onApprove, onDecline }) => {
  const isPending = action.status === 'pending_approval';

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 p-3 text-xs space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          {isPending ? (
            <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          ) : action.status === 'executed' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
          ) : action.status === 'declined' || action.status === 'failed' ? (
            <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
          ) : (
            <Wrench className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
          )}
          <div className="min-w-0">
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              {action.name === 'propose_save_memory'
                ? 'Permission Required: Save to Long-Term Memory'
                : action.name === 'propose_save_document'
                  ? 'Permission Required: Save New Document'
                  : action.name === 'fetch_url_content'
                    ? 'Permission Required: External Web Fetch'
                    : action.name === 'calculate_math'
                      ? 'Calculation Executed'
                      : action.name === 'search_workspace'
                        ? 'Workspace Search'
                        : action.name === 'create_task_plan'
                          ? 'Task Plan Created'
                          : action.name === 'update_task_step'
                            ? 'Task Step Updated'
                            : action.name}
            </div>
            <p className="text-slate-600 dark:text-slate-300 mt-0.5 break-words">
              {action.description}
            </p>
          </div>
        </div>
        <span className="shrink-0 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {action.status === 'pending_approval'
            ? 'Awaiting approval'
            : action.status === 'executed'
              ? 'Completed'
              : action.status === 'declined'
                ? 'Declined'
                : action.status === 'failed'
                  ? 'Failed'
                  : 'Running'}
        </span>
      </div>

      {action.result && (
        <div className="rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-2.5 py-2 font-mono text-[11px] text-slate-700 dark:text-slate-300 overflow-x-auto">
          {action.result}
        </div>
      )}

      {isPending && onApprove && onDecline && (
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => onApprove(action.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 text-white font-medium hover:bg-sky-500 transition min-h-[38px]"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Approve</span>
          </button>
          <button
            type="button"
            onClick={() => onDecline(action.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition min-h-[38px]"
          >
            <X className="w-3.5 h-3.5" />
            <span>Decline</span>
          </button>
        </div>
      )}
    </div>
  );
};

export const MessageItem: React.FC<MessageItemProps> = ({
  message,
  isStreaming = false,
  isSpeakingThis = false,
  ttsSupported,
  onEditAndResend,
  onRegenerate,
  onFeedback,
  onSpeak,
  onStopSpeaking,
  onSaveAsDocument,
  onSaveLocalNote,
  onApproveTool,
  onDeclineTool,
}) => {
  const [copied, setCopied] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draftEdit, setDraftEdit] = useState(message.content);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleSaveEdit = () => {
    const trimmed = draftEdit.trim();
    if (!trimmed) return;
    setIsEditing(false);
    onEditAndResend(message.id, trimmed);
  };

  const timeString = new Date(message.timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (message.role === 'user') {
    return (
      <div className="mx-auto w-full max-w-3xl px-3 sm:px-6 py-2.5 flex justify-end">
        <div className="w-full max-w-[88%] sm:max-w-[78%] space-y-2">
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap justify-end gap-2">
              {message.attachments.map((att) =>
                att.kind === 'image' && att.previewUrl ? (
                  <div
                    key={att.id}
                    className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 max-w-[180px]"
                  >
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-28 object-cover"
                    />
                    <div className="px-2 py-1 text-[11px] text-slate-600 dark:text-slate-400 truncate">
                      {att.name}
                    </div>
                  </div>
                ) : att.kind === 'audio' ? (
                  <div
                    key={att.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-700 dark:text-slate-300 space-y-1.5 w-full max-w-[260px]"
                  >
                    <div className="flex items-center gap-2">
                      <FileAudio className="w-4 h-4 text-sky-500 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-medium truncate">{att.name}</div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          AUDIO · {formatFileSize(att.size)}
                        </div>
                      </div>
                    </div>
                    {att.previewUrl && (
                      <audio controls src={att.previewUrl} className="w-full h-8" />
                    )}
                    {att.extractedText && (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                        {att.extractedText}
                      </div>
                    )}
                  </div>
                ) : (
                  <div
                    key={att.id}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-700 dark:text-slate-300"
                  >
                    <FileText className="w-4 h-4 text-sky-500 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-medium truncate max-w-[160px]">{att.name}</div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {att.isSavedNote ? 'SAVED NOTE' : att.kind.toUpperCase()} ·{' '}
                        {att.isSavedNote && att.noteTag ? att.noteTag : formatFileSize(att.size)}
                      </div>
                    </div>
                  </div>
                )
              )}
            </div>
          )}

          {isEditing ? (
            <div className="rounded-2xl border border-sky-500/50 bg-white dark:bg-slate-900 p-3 space-y-2.5">
              <textarea
                value={draftEdit}
                onChange={(e) => setDraftEdit(e.target.value)}
                rows={3}
                className="w-full resize-none bg-transparent text-[15px] text-slate-900 dark:text-slate-100 focus:outline-none"
                aria-label="Edit message"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(false);
                    setDraftEdit(message.content);
                  }}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="px-4 py-2 rounded-xl text-xs font-medium bg-sky-600 text-white hover:bg-sky-500 min-h-[40px]"
                >
                  Save &amp; Resend
                </button>
              </div>
            </div>
          ) : (
            <div className="group relative rounded-2xl bg-slate-200/80 dark:bg-slate-800/90 text-slate-900 dark:text-slate-100 px-4 py-3 text-[15px] leading-[1.6] whitespace-pre-wrap break-words">
              {message.content}
              <div className="mt-1.5 flex items-center justify-end gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="tabular-nums">{timeString}</span>
                {!isStreaming && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftEdit(message.content);
                      setIsEditing(true);
                    }}
                    className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200 transition py-1"
                    aria-label="Edit and resend message"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-3 sm:px-6 py-3">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 shrink-0">
          <BrandMark size={28} />
        </div>

        <div className="min-w-0 flex-1 space-y-2.5">
          {/* Clean unboxed metadata header */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-900 dark:text-slate-100">JARVIS ZERO</span>
            <span aria-hidden="true">·</span>
            <span>
              {message.model === 'gemini-3.1-flash-lite'
                ? 'Gemini 3.1 Flash Lite'
                : 'Gemini 4 Hydrogen'}
            </span>
            {message.mode && message.mode !== 'standard' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-sky-600 dark:text-sky-400">
                  {MODE_LABELS[message.mode]}
                </span>
              </>
            )}
            {message.coreMetadata && message.coreMetadata.agentLabels.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span title={message.coreMetadata.selectionReason}>
                  {message.coreMetadata.agentLabels.join(' + ')}
                  {message.coreMetadata.cached ? ' (cached)' : ''}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{timeString}</span>
            {message.tokens && message.tokens.total > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums font-mono text-[11px]">
                  {message.tokens.total.toLocaleString()} tok
                </span>
              </>
            )}
          </div>

          {/* Agent Tool Actions */}
          {message.toolActions && message.toolActions.length > 0 && (
            <div className="space-y-2">
              {message.toolActions.map((action) => (
                <ToolActionCard
                  key={action.id}
                  action={action}
                  onApprove={onApproveTool}
                  onDecline={onDeclineTool}
                />
              ))}
            </div>
          )}

          {/* Error Banner */}
          {message.error && (
            <div className="rounded-xl border border-rose-300 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-sm text-rose-700 dark:text-rose-300">
              {message.error}
            </div>
          )}

          {/* Message Body */}
          {message.content ? (
            <MarkdownRenderer content={message.content} />
          ) : isStreaming ? (
            <div className="text-sm text-slate-500 dark:text-slate-400">Thinking and analyzing…</div>
          ) : null}

          {message.aborted && (
            <div className="text-xs text-slate-500 dark:text-slate-400 italic">
              Response stopped by user.
            </div>
          )}

          {/* Grounded Citations & References */}
          {message.citations && message.citations.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3.5 py-2.5 space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                Sources &amp; References ({message.citations.length})
              </div>
              <ol className="space-y-1 text-xs">
                {message.citations.map((cit, idx) => (
                  <li key={cit.uri} className="flex items-start gap-1.5">
                    <span className="text-slate-400 tabular-nums shrink-0">{idx + 1}.</span>
                    <a
                      href={cit.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 hover:underline break-all"
                    >
                      <span>{cit.title}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Action Bar */}
          {!isStreaming && (message.content || message.error) && (
            <div className="flex flex-wrap items-center gap-1 pt-1 text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition min-h-[36px]"
                title="Copy response"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>

              {ttsSupported && message.content && (
                <button
                  type="button"
                  onClick={() =>
                    isSpeakingThis ? onStopSpeaking() : onSpeak(message.content, message.id)
                  }
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition min-h-[36px] ${
                    isSpeakingThis
                      ? 'text-sky-600 dark:text-sky-400 font-medium'
                      : 'hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                  title={isSpeakingThis ? 'Stop speaking' : 'Read response aloud'}
                >
                  {isSpeakingThis ? <Square className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{isSpeakingThis ? 'Stop' : 'Speak'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onRegenerate(message.id)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition min-h-[36px]"
                title="Regenerate response"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Regenerate</span>
              </button>

              {message.content && onSaveLocalNote && (
                <button
                  type="button"
                  onClick={() => {
                    onSaveLocalNote(message);
                    setNoteSaved(true);
                    setTimeout(() => setNoteSaved(false), 2000);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition min-h-[36px] ${
                    noteSaved
                      ? 'text-cyan-500 dark:text-cyan-400 bg-cyan-500/10 font-medium'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-cyan-600 dark:hover:text-cyan-300'
                  }`}
                  title="Save explanation directly to offline Study Notes"
                  aria-label="Save note offline"
                >
                  {noteSaved ? (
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
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                  ) : (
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
                      <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
                    </svg>
                  )}
                  <span>{noteSaved ? 'Saved Note' : 'Save Note'}</span>
                </button>
              )}

              {message.content && (
                <button
                  type="button"
                  onClick={() => onSaveAsDocument(message)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition min-h-[36px]"
                  title="Save response as document"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>Save Doc</span>
                </button>
              )}

              <div className="flex items-center gap-0.5 ml-auto">
                <button
                  type="button"
                  onClick={() =>
                    onFeedback(message.id, message.feedback === 'up' ? null : 'up')
                  }
                  aria-label="Helpful response"
                  className={`p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition min-h-[36px] min-w-[36px] flex items-center justify-center ${
                    message.feedback === 'up'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onFeedback(message.id, message.feedback === 'down' ? null : 'down')
                  }
                  aria-label="Unhelpful response"
                  className={`p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition min-h-[36px] min-w-[36px] flex items-center justify-center ${
                    message.feedback === 'down'
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <ThumbsDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
