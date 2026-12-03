import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  Mic,
  MicOff,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type {
  ChatMessage,
  GeminiVoiceName,
  MicPermissionStatus,
  ToolAction,
  UserSettings,
  VoiceEngineState,
} from '../types';
import { MarkdownRenderer } from './MarkdownRenderer';

interface VoiceStudioViewProps {
  messages: ChatMessage[];
  conversationTitle: string;
  isStreaming: boolean;
  hasPendingApproval: boolean;
  voiceState: VoiceEngineState;
  isListening: boolean;
  isWakeListening: boolean;
  isSpeaking: boolean;
  speakingMessageId: string | null;
  isTranscribingFallback: boolean;
  sttSupported: boolean;
  sttMode: 'web_speech' | 'fallback_recorder' | 'unsupported';
  ttsSupported: boolean;
  micPermission: MicPermissionStatus;
  waveformLevels: number[];
  interimTranscript: string;
  sttError: string | null;
  ttsNotice: string | null;
  voices: SpeechSynthesisVoice[];
  settings: UserSettings;
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  onStartListening: () => void;
  onStopListening: () => void;
  onStopSpeaking: () => void;
  onSpeakMessage: (content: string, messageId?: string) => void;
  onSendVoicePrompt: (prompt: string) => void;
  onStopGeneration: () => void;
  onReturnToText: () => void;
  onRequestMicPermission: () => Promise<boolean>;
  onClearSttError: () => void;
  onClearTtsNotice: () => void;
  onApproveTool: (actionId: string) => void;
  onDeclineTool: (actionId: string) => void;
  onTestVoice: () => void;
}

const VOICE_COMMAND_EXAMPLES = [
  'What tasks and reminders do I have pending?',
  'Add a high priority task to review architecture notes tomorrow at 10 AM.',
  'Remind me every day at 9 AM to check my project plan.',
  'Open Personal Productivity.',
  'Read and summarize my latest saved document.',
];

const GEMINI_VOICE_OPTIONS: Array<{ id: GeminiVoiceName; label: string }> = [
  { id: 'Charon', label: 'Charon · Calm & Resonant' },
  { id: 'Kore', label: 'Kore · Clear & Articulated' },
  { id: 'Puck', label: 'Puck · Brisk & Energetic' },
  { id: 'Fenrir', label: 'Fenrir · Deep & Steady' },
  { id: 'Zephyr', label: 'Zephyr · Warm & Natural' },
];

const VoiceToolApprovalCard: React.FC<{
  action: ToolAction;
  onApprove: (id: string) => void;
  onDecline: (id: string) => void;
}> = ({ action, onApprove, onDecline }) => {
  const isPending = action.status === 'pending_approval';
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 p-3 text-xs space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          {isPending ? (
            <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          ) : action.status === 'executed' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
          )}
          <div className="min-w-0">
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              {isPending ? 'Confirmation Required' : action.name.replace(/_/g, ' ')}
            </div>
            <p className="text-slate-600 dark:text-slate-300 mt-0.5 break-words">
              {action.description}
            </p>
          </div>
        </div>
        <span className="shrink-0 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {isPending
            ? 'Pending'
            : action.status === 'executed'
              ? 'Done'
              : action.status === 'declined'
                ? 'Declined'
                : 'Failed'}
        </span>
      </div>

      {isPending && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onApprove(action.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 text-white font-medium hover:bg-sky-500 min-h-[40px]"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Approve</span>
          </button>
          <button
            type="button"
            onClick={() => onDecline(action.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
          >
            <X className="w-3.5 h-3.5" />
            <span>Decline</span>
          </button>
        </div>
      )}
    </div>
  );
};

export const VoiceStudioView: React.FC<VoiceStudioViewProps> = ({
  messages,
  conversationTitle,
  isStreaming,
  hasPendingApproval,
  voiceState,
  isListening,
  isWakeListening,
  isSpeaking,
  speakingMessageId,
  isTranscribingFallback,
  sttSupported,
  sttMode,
  ttsSupported,
  micPermission,
  waveformLevels,
  interimTranscript,
  sttError,
  ttsNotice,
  voices,
  settings,
  onUpdateSettings,
  onStartListening,
  onStopListening,
  onStopSpeaking,
  onSpeakMessage,
  onSendVoicePrompt,
  onStopGeneration,
  onReturnToText,
  onRequestMicPermission,
  onClearSttError,
  onClearTtsNotice,
  onApproveTool,
  onDeclineTool,
  onTestVoice,
}) => {
  const [activeTab, setActiveTab] = useState<'session' | 'controls'>('session');
  const [typedDraft, setTypedDraft] = useState('');

  const recentMessages = useMemo(() => messages.slice(-8), [messages]);

  const statusMeta = useMemo(() => {
    if (!settings.voiceEnabled) {
      return {
        label: 'Voice Disabled',
        detail: 'Enable voice interaction in the Control Centre to use microphone input or speech output.',
        tone: 'text-slate-500 dark:text-slate-400',
      };
    }
    if (hasPendingApproval) {
      return {
        label: 'Awaiting Confirmation',
        detail: 'Review and approve or decline the action request below before continuing.',
        tone: 'text-amber-600 dark:text-amber-400',
      };
    }
    if (voiceState === 'speaking') {
      return {
        label: 'Speaking',
        detail: 'Tap Stop Speaking at any time to interrupt.',
        tone: 'text-sky-600 dark:text-sky-400',
      };
    }
    if (voiceState === 'processing') {
      return {
        label: isTranscribingFallback ? 'Transcribing Audio…' : 'Processing…',
        detail: 'Analyzing your instruction and preparing response.',
        tone: 'text-sky-600 dark:text-sky-400',
      };
    }
    if (voiceState === 'listening') {
      return {
        label: 'Listening',
        detail:
          sttMode === 'fallback_recorder'
            ? 'Recording audio clip — tap microphone again when finished.'
            : 'Microphone active — speak naturally.',
        tone: 'text-rose-600 dark:text-rose-400',
      };
    }
    if (voiceState === 'wake_listening') {
      return {
        label: 'Wake-Word Standby',
        detail: 'Foreground microphone active · Say "Hey JARVIS" or tap the microphone button.',
        tone: 'text-emerald-600 dark:text-emerald-400',
      };
    }
    return {
      label: 'Idle · Ready',
      detail: sttSupported
        ? 'Tap the microphone button below to begin a spoken exchange.'
        : 'Voice input is unavailable in this browser; you can still type below and hear spoken replies.',
      tone: 'text-slate-700 dark:text-slate-200',
    };
  }, [hasPendingApproval, isTranscribingFallback, settings.voiceEnabled, sttMode, sttSupported, voiceState]);

  const permissionLabel =
    micPermission === 'granted'
      ? 'Granted'
      : micPermission === 'denied'
        ? 'Denied (blocked in browser)'
        : micPermission === 'prompt'
          ? 'Prompt required'
          : micPermission === 'unsupported'
            ? 'Unsupported'
            : 'Not yet checked';

  const handleMicPrimaryAction = () => {
    if (!settings.voiceEnabled) {
      onUpdateSettings({ voiceEnabled: true });
    }
    if (isListening) {
      onStopListening();
    } else {
      onStartListening();
    }
  };

  const handleSubmitTyped = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = typedDraft.trim();
    if (!trimmed || isStreaming) return;
    setTypedDraft('');
    onSendVoicePrompt(trimmed);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50 dark:bg-[#090d14]">
      {/* Sub-navigation bar */}
      <div className="shrink-0 border-b border-slate-200 dark:border-slate-800/80 bg-white/80 dark:bg-[#0b0f17]/80 px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setActiveTab('session')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition min-h-[36px] ${
              activeTab === 'session'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Voice Session</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('controls')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition min-h-[36px] ${
              activeTab === 'controls'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Control Centre</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onReturnToText}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Text Chat</span>
        </button>
      </div>

      {/* Explicit Hardware Privacy Bar — strictly reflects genuine live mic state */}
      <div
        className={`shrink-0 px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2 border-b ${
          isListening
            ? 'bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-200'
            : isWakeListening
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
              : 'bg-slate-100/80 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {isListening || isWakeListening ? (
            <Mic className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <MicOff className="w-3.5 h-3.5 shrink-0 opacity-75" />
          )}
          <span className="truncate">
            {isListening
              ? 'Microphone ACTIVE — capturing your voice instruction now.'
              : isWakeListening
                ? 'Foreground wake-word listener ACTIVE — awaiting "Hey JARVIS" in this open window.'
                : 'Microphone INACTIVE — no audio is being recorded or transmitted.'}
          </span>
        </div>
        {(isListening || isWakeListening) && (
          <button
            type="button"
            onClick={() => {
              onStopListening();
              if (isWakeListening) onUpdateSettings({ voiceWakeWordEnabled: false });
            }}
            className="font-semibold underline underline-offset-2 shrink-0"
          >
            {isListening ? 'Stop Mic' : 'Pause Wake-Word'}
          </button>
        )}
      </div>

      {activeTab === 'session' ? (
        <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 sm:py-6">
          <div className="max-w-3xl mx-auto space-y-5 pb-8">
            {/* Voice Interactive Stage */}
            <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d131f] p-5 sm:p-7 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="truncate font-medium text-slate-700 dark:text-slate-300">
                  Active thread: {conversationTitle || 'New Conversation'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ voiceContinuousMode: !settings.voiceContinuousMode })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 min-h-[36px]"
                >
                  <span>Continuous conversation:</span>
                  <span className="text-sky-600 dark:text-sky-400 font-semibold">
                    {settings.voiceContinuousMode ? 'On' : 'Off'}
                  </span>
                </button>
              </div>

              {/* Acoustic Ring & Real-Time Audio Analyser Waveform */}
              <div className="flex flex-col items-center text-center space-y-4 py-2">
                <div className="relative flex items-center justify-center">
                  <div
                    className={`w-28 h-28 rounded-full flex items-center justify-center border transition-all duration-300 ${
                      isListening
                        ? 'border-rose-500/70 bg-rose-500/10 scale-105'
                        : isSpeaking
                          ? 'border-sky-500/70 bg-sky-500/10'
                          : isWakeListening
                            ? 'border-emerald-500/60 bg-emerald-500/10'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-800/50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={handleMicPrimaryAction}
                      disabled={!sttSupported}
                      aria-label={isListening ? 'Stop listening' : 'Activate microphone'}
                      className={`w-16 h-16 rounded-full flex items-center justify-center text-white shadow-lg transition active:scale-95 disabled:opacity-40 ${
                        isListening
                          ? 'bg-rose-600 hover:bg-rose-500'
                          : 'bg-sky-600 hover:bg-sky-500'
                      }`}
                    >
                      {isListening ? (
                        <MicOff className="w-7 h-7" />
                      ) : (
                        <Mic className="w-7 h-7" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Live Audio Waveform Bars */}
                <div
                  className="h-12 w-full max-w-xs flex items-center justify-center gap-1 px-3"
                  aria-label="Audio activity waveform"
                >
                  {waveformLevels.map((level, idx) => {
                    const speakingHeight = isSpeaking
                      ? 14 + Math.round(Math.abs(Math.sin(idx * 0.65)) * 22)
                      : 0;
                    const barHeight = isListening
                      ? Math.max(6, Math.round(level * 44))
                      : isSpeaking
                        ? speakingHeight
                        : 4;
                    return (
                      <span
                        key={idx}
                        style={{ height: `${barHeight}px` }}
                        className={`w-1.5 rounded-full transition-all duration-75 ${
                          isListening
                            ? 'bg-rose-500'
                            : isSpeaking
                              ? 'bg-sky-500'
                              : isWakeListening
                                ? 'bg-emerald-500/50'
                                : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      />
                    );
                  })}
                </div>

                <div className="space-y-1 max-w-md">
                  <div className={`text-base font-semibold ${statusMeta.tone}`}>
                    {statusMeta.label}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {statusMeta.detail}
                  </p>
                </div>

                {/* Live Interim Transcript Box */}
                {interimTranscript && (
                  <div className="w-full max-w-lg rounded-2xl border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/30 px-4 py-2.5 text-sm text-sky-900 dark:text-sky-100">
                    “{interimTranscript}…”
                  </div>
                )}

                {/* Immediate Interruption & Action Row */}
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  {isSpeaking && (
                    <button
                      type="button"
                      onClick={onStopSpeaking}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-500 min-h-[44px]"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>Stop Speaking</span>
                    </button>
                  )}

                  {isStreaming && (
                    <button
                      type="button"
                      onClick={onStopGeneration}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500 min-h-[44px]"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>Cancel Response</span>
                    </button>
                  )}

                  {micPermission === 'denied' && (
                    <button
                      type="button"
                      onClick={() => void onRequestMicPermission()}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-amber-400 dark:border-amber-700 text-amber-800 dark:text-amber-200 text-xs font-medium hover:bg-amber-50 dark:hover:bg-amber-950/30 min-h-[44px]"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>Retry Mic Permission</span>
                    </button>
                  )}
                </div>

                {sttError && (
                  <div className="w-full max-w-lg flex items-center justify-between gap-2 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-200 text-left">
                    <span>{sttError}</span>
                    <button
                      type="button"
                      onClick={onClearSttError}
                      aria-label="Dismiss microphone error"
                      className="p-1"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {ttsNotice && (
                  <div className="w-full max-w-lg flex items-center justify-between gap-2 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-200 text-left">
                    <span>{ttsNotice}</span>
                    <button
                      type="button"
                      onClick={onClearTtsNotice}
                      aria-label="Dismiss voice notice"
                      className="p-1"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Optional Text Input Inside Voice Mode */}
              <form onSubmit={handleSubmitTyped} className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                <input
                  type="text"
                  value={typedDraft}
                  onChange={(e) => setTypedDraft(e.target.value)}
                  placeholder="Or type a voice command here…"
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-transparent focus:border-sky-500/60 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none min-h-[44px]"
                />
                <button
                  type="submit"
                  disabled={!typedDraft.trim() || isStreaming}
                  aria-label="Send voice command"
                  className="inline-flex items-center justify-center rounded-xl bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-40 min-h-[44px] min-w-[44px]"
                >
                  <ArrowUp className="w-5 h-5" />
                </button>
              </form>
            </section>

            {/* Quick Voice Command Starters */}
            {recentMessages.length === 0 && (
              <section className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 px-1">
                  <Sparkles className="w-3.5 h-3.5 text-sky-500" />
                  <span>Try Saying or Tapping a Command</span>
                </div>
                <div className="grid sm:grid-cols-2 gap-2">
                  {VOICE_COMMAND_EXAMPLES.map((cmd) => (
                    <button
                      key={cmd}
                      type="button"
                      disabled={isStreaming}
                      onClick={() => onSendVoicePrompt(cmd)}
                      className="text-left px-3.5 py-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 hover:border-sky-500/60 text-xs text-slate-700 dark:text-slate-200 transition min-h-[44px] disabled:opacity-50"
                    >
                      “{cmd}”
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Recent Spoken Exchanges & Inline Approval Cards */}
            {recentMessages.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
                  Recent Spoken Conversation
                </h2>
                <div className="space-y-3">
                  {recentMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`rounded-2xl border p-4 space-y-2.5 ${
                        msg.role === 'user'
                          ? 'border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-800/60 ml-4 sm:ml-10'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 mr-2 sm:mr-6'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {msg.role === 'user' ? 'You (Spoken)' : 'JARVIS ZERO'}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="tabular-nums">
                            {new Date(msg.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {msg.role === 'assistant' && ttsSupported && msg.content && (
                            <button
                              type="button"
                              onClick={() =>
                                speakingMessageId === msg.id
                                  ? onStopSpeaking()
                                  : onSpeakMessage(msg.content, msg.id)
                              }
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-sky-600 dark:text-sky-400 font-medium"
                            >
                              {speakingMessageId === msg.id ? (
                                <>
                                  <Square className="w-3 h-3 fill-current" />
                                  <span>Stop</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="w-3.5 h-3.5" />
                                  <span>Replay</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      {msg.toolActions && msg.toolActions.length > 0 && (
                        <div className="space-y-2">
                          {msg.toolActions.map((act) => (
                            <VoiceToolApprovalCard
                              key={act.id}
                              action={act}
                              onApprove={onApproveTool}
                              onDecline={onDeclineTool}
                            />
                          ))}
                        </div>
                      )}

                      {msg.error && (
                        <div className="text-xs text-rose-600 dark:text-rose-400">{msg.error}</div>
                      )}

                      {msg.role === 'user' ? (
                        <p className="text-sm text-slate-900 dark:text-slate-100">{msg.content}</p>
                      ) : msg.content ? (
                        <MarkdownRenderer content={msg.content} />
                      ) : (
                        <p className="text-xs text-slate-500">Thinking and executing…</p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      ) : (
        /* VOICE CONTROL CENTRE TAB */
        <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-5">
          <div className="max-w-3xl mx-auto space-y-5 pb-12">
            {/* Master & Microphone Diagnostics */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    Voice Control Centre
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Configure microphone permissions, conversational loop, speech output, and wake-word behavior.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ voiceEnabled: !settings.voiceEnabled })}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold min-h-[40px] transition ${
                    settings.voiceEnabled
                      ? 'bg-sky-600 text-white hover:bg-sky-500'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Voice System: {settings.voiceEnabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>

              <div className="grid sm:grid-cols-3 gap-3 pt-1">
                <div className="rounded-xl bg-slate-100/80 dark:bg-slate-800/60 p-3.5">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Microphone Permission
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                    {permissionLabel}
                  </div>
                  <button
                    type="button"
                    onClick={() => void onRequestMicPermission()}
                    className="mt-2 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    Test / Request Access
                  </button>
                </div>

                <div className="rounded-xl bg-slate-100/80 dark:bg-slate-800/60 p-3.5">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Speech Input Engine
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                    {sttMode === 'web_speech'
                      ? 'Browser Web Speech'
                      : sttMode === 'fallback_recorder'
                        ? 'Recorder + Gemini STT'
                        : 'Unsupported'}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {sttMode === 'web_speech'
                      ? 'Live interim results · Zero quota'
                      : 'Clips transcribed via server'}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-100/80 dark:bg-slate-800/60 p-3.5">
                  <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                    Recognition Language
                  </label>
                  <select
                    value={settings.sttLang}
                    onChange={(e) => onUpdateSettings({ sttLang: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 min-h-[38px]"
                  >
                    <option value="en-US">English (US)</option>
                    <option value="en-GB">English (UK)</option>
                    <option value="es-ES">Spanish</option>
                    <option value="fr-FR">French</option>
                    <option value="de-DE">German</option>
                    <option value="ja-JP">Japanese</option>
                    <option value="hi-IN">Hindi</option>
                  </select>
                </div>
              </div>
            </section>

            {/* Conversational Behavior & Speech Engine */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-sky-500" />
                <span>Speech Output &amp; Conversation Dynamics</span>
              </h3>

              <div className="grid sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ voiceContinuousMode: !settings.voiceContinuousMode })
                  }
                  className="flex items-center justify-between px-3.5 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 min-h-[44px]"
                >
                  <span>Continuous hands-free voice loop</span>
                  <span className="text-sky-600 dark:text-sky-400 font-semibold">
                    {settings.voiceContinuousMode ? 'On' : 'Off'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ voiceConciseMode: !settings.voiceConciseMode })
                  }
                  className="flex items-center justify-between px-3.5 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 min-h-[44px]"
                >
                  <span>Concise spoken answers by default</span>
                  <span className="text-sky-600 dark:text-sky-400 font-semibold">
                    {settings.voiceConciseMode ? 'On' : 'Off'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onUpdateSettings({ ttsEnabled: !settings.ttsEnabled })}
                  disabled={!ttsSupported}
                  className="flex items-center justify-between px-3.5 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 min-h-[44px] disabled:opacity-50"
                >
                  <span>Auto-speak replies in Text Chat</span>
                  <span className="text-sky-600 dark:text-sky-400 font-semibold">
                    {settings.ttsEnabled ? 'On' : 'Off'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ voiceInterruptOnSpeak: !settings.voiceInterruptOnSpeak })
                  }
                  className="flex items-center justify-between px-3.5 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 min-h-[44px]"
                >
                  <span>Interrupt speech when activating mic</span>
                  <span className="text-sky-600 dark:text-sky-400 font-semibold">
                    {settings.voiceInterruptOnSpeak ? 'On' : 'Off'}
                  </span>
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ voiceEngine: 'browser' })}
                  className={`text-left p-3.5 rounded-xl border transition min-h-[44px] ${
                    settings.voiceEngine === 'browser'
                      ? 'border-sky-500 bg-sky-500/10'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    System Speech Synthesis (Recommended)
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Instant local playback, offline-capable, zero Gemini API quota usage.
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onUpdateSettings({ voiceEngine: 'gemini_tts' })}
                  className={`text-left p-3.5 rounded-xl border transition min-h-[44px] ${
                    settings.voiceEngine === 'gemini_tts'
                      ? 'border-sky-500 bg-sky-500/10'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    Gemini 3.8 Flash Lite Neural TTS
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Studio-grade WAV synthesis with automatic fallback to system speech on quota limits.
                  </div>
                </button>
              </div>

              <div className="grid sm:grid-cols-3 gap-4 items-end">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {settings.voiceEngine === 'gemini_tts' ? 'Neural Voice Persona' : 'System Voice'}
                  </label>
                  {settings.voiceEngine === 'gemini_tts' ? (
                    <select
                      value={settings.voiceGeminiName}
                      onChange={(e) =>
                        onUpdateSettings({ voiceGeminiName: e.target.value as GeminiVoiceName })
                      }
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 min-h-[44px]"
                    >
                      {GEMINI_VOICE_OPTIONS.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      value={settings.ttsVoiceURI}
                      onChange={(e) => onUpdateSettings({ ttsVoiceURI: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 min-h-[44px]"
                    >
                      <option value="">System Default Voice</option>
                      {voices.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1 tabular-nums">
                      Speed: {settings.ttsRate.toFixed(1)}x
                    </label>
                    <input
                      type="range"
                      min="0.7"
                      max="1.5"
                      step="0.1"
                      value={settings.ttsRate}
                      onChange={(e) => onUpdateSettings({ ttsRate: Number(e.target.value) })}
                      className="w-full accent-sky-600"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={isSpeaking ? onStopSpeaking : onTestVoice}
                    className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[44px]"
                  >
                    {isSpeaking ? 'Stop' : 'Test'}
                  </button>
                </div>
              </div>
            </section>

            {/* Wake-Word ("Hey JARVIS") Architecture & Transparent Disclosures */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Wake-Word Activation (“Hey JARVIS”)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Opt-in foreground wake phrase listener inside Voice Mode.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!settings.voiceEnabled || sttMode !== 'web_speech'}
                  onClick={() =>
                    onUpdateSettings({ voiceWakeWordEnabled: !settings.voiceWakeWordEnabled })
                  }
                  className={`px-4 py-2 rounded-xl text-xs font-semibold min-h-[40px] disabled:opacity-50 transition ${
                    settings.voiceWakeWordEnabled
                      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {sttMode !== 'web_speech'
                    ? 'Requires Web Speech API'
                    : settings.voiceWakeWordEnabled
                      ? 'Foreground Wake: On'
                      : 'Foreground Wake: Off'}
                </button>
              </div>

              <div className="rounded-xl bg-slate-100/80 dark:bg-slate-800/50 p-4 text-xs text-slate-600 dark:text-slate-300 space-y-2 leading-relaxed">
                <p>
                  <strong>Web Browser &amp; PWA Scope:</strong> When explicitly enabled, JARVIS ZERO monitors for “Hey JARVIS” <em>only while this Voice Mode screen is open in the foreground</em> and microphone permission is granted. Standard mobile browsers cannot keep microphone wake detection active when the browser is closed, minimized, or when the device screen is locked.
                </p>
                <p>
                  <strong>Native Android Requirements for Always-On Wake Word:</strong> Background or lock-screen wake detection requires packaging JARVIS ZERO as a native Android app (Kotlin or Capacitor) with <code>RECORD_AUDIO</code> permission, an Android <code>ForegroundService</code> (<code>microphone</code> type) with a persistent notification, battery optimization exemption, and an on-device low-power keyword spotter (e.g., Porcupine or Vosk) to prevent continuous cloud streaming and heavy battery drain.
                </p>
                <p>
                  <strong>Privacy &amp; Reliability Tip:</strong> On mobile Chrome, repeated recognition restarts may trigger periodic system chimes. Using the manual Microphone button remains the fastest, lowest-battery option.
                </p>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
