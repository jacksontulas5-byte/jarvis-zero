import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  BookOpen,
  CalendarCheck2,
  ChevronDown,
  ChevronRight,
  Eye,
  FolderOpen,
  Globe,
  Lightbulb,
  Mic,
  MicOff,
  Radio,
  Square,
  X,
} from 'lucide-react';
import { formatFileSize } from '../services/fileProcessor';
import type { Attachment, IntelligenceMode, ModelId } from '../types';
import { BrandMark } from './BrandMark';
import { PWAInstallButton } from './PWAInstallButton';

interface HomeScreenProps {
  inputText: string;
  onInputChange: (value: string) => void;
  onSendMessage: (overrideText?: string) => void;
  onStopStreaming: () => void;
  isStreaming: boolean;
  attachments: Attachment[];
  onRemoveAttachment: (id: string) => void;
  onOpenAttachSheet: () => void;
  fileError: string | null;
  onClearFileError: () => void;
  isListening: boolean;
  isSpeaking: boolean;
  isTranscribingFallback: boolean;
  interimTranscript: string;
  sttSupported: boolean;
  sttError: string | null;
  onClearSttError: () => void;
  onStartListening: () => void;
  onStopListening: () => void;
  onStopSpeaking: () => void;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  intelligenceMode: IntelligenceMode;
  onChangeIntelligenceMode: (mode: IntelligenceMode) => void;
  model: ModelId;
  onToggleModel: () => void;
  activePinnedCount: number;
  serverHasApiKey: boolean | null;
  onOpenSidebar: () => void;
  onOpenLocalMemory: () => void;
  onOpenVoiceMode: () => void;
  onOpenResearch: () => void;
  onOpenTasks: () => void;
  onOpenFiles: () => void;
  onOpenVault: () => void;
  onOpenLiveVision: () => void;
  vaultDocCount?: number;
}

const MODE_OPTIONS: Array<{ id: IntelligenceMode; label: string }> = [
  { id: 'fast', label: 'Fast Response' },
  { id: 'standard', label: 'Standard (Auto)' },
  { id: 'reasoning', label: 'Deep Thinking' },
  { id: 'research', label: 'Research' },
  { id: 'coding', label: 'Coding' },
  { id: 'document', label: 'Document' },
];

export const HomeScreen: React.FC<HomeScreenProps> = ({
  inputText,
  onInputChange,
  onSendMessage,
  onStopStreaming,
  isStreaming,
  attachments,
  onRemoveAttachment,
  onOpenAttachSheet,
  fileError,
  onClearFileError,
  isListening,
  isSpeaking,
  isTranscribingFallback,
  interimTranscript,
  sttSupported,
  sttError,
  onClearSttError,
  onStartListening,
  onStopListening,
  onStopSpeaking,
  textareaRef,
  intelligenceMode,
  onChangeIntelligenceMode,
  model,
  onToggleModel,
  activePinnedCount,
  serverHasApiKey,
  onOpenSidebar,
  onOpenLocalMemory,
  onOpenVoiceMode,
  onOpenResearch,
  onOpenTasks,
  onOpenFiles,
  onOpenVault,
  onOpenLiveVision,
  vaultDocCount = 0,
}) => {
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const statusMenuRef = useRef<HTMLDivElement | null>(null);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );

  useEffect(() => {
    const syncOnline = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  useEffect(() => {
    if (!statusMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (statusMenuRef.current && !statusMenuRef.current.contains(e.target as Node)) {
        setStatusMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setStatusMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [statusMenuOpen]);

  const handleCreateAction = () => {
    const trimmed = inputText.trim();
    if (trimmed) {
      onSendMessage(`Help me develop creative, structured ideas for:\n\n${trimmed}`);
      return;
    }
    onInputChange('Help me brainstorm and develop ideas for: ');
    window.setTimeout(() => {
      const el = textareaRef.current;
      if (el) {
        el.focus();
        const len = el.value.length;
        el.setSelectionRange(len, len);
      }
    }, 0);
  };

  const hasContent = Boolean(inputText.trim() || attachments.length > 0);
  const isReadyOnline = isOnline && serverHasApiKey !== false;

  return (
    <div className="relative flex-1 min-h-0 overflow-y-auto bg-slate-50 dark:bg-[#02060e] text-slate-900 dark:text-slate-100">
      {/* Atmospheric Radial Glow & Futuristic Circuit Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(ellipse_75%_65%_at_50%_12%,rgba(14,165,233,0.14),transparent_72%)] dark:bg-[radial-gradient(ellipse_75%_65%_at_50%_12%,rgba(14,165,233,0.26),transparent_72%)]" />
        <div className="hidden dark:block absolute inset-x-0 bottom-0 h-[240px] bg-[radial-gradient(ellipse_70%_70%_at_50%_100%,rgba(2,132,199,0.16),transparent_72%)]" />

        {/* Left & Right Futuristic Circuit Lines */}
        <svg
          viewBox="0 0 800 520"
          fill="none"
          preserveAspectRatio="xMidYMin slice"
          className="hidden dark:block absolute inset-x-0 top-0 w-full h-[460px] opacity-45"
        >
          <defs>
            <linearGradient id="jz_circuit_left" x1="0" y1="0" x2="260" y2="260" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.04" />
            </linearGradient>
            <linearGradient id="jz_circuit_right" x1="800" y1="0" x2="540" y2="260" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.04" />
            </linearGradient>
          </defs>
          {/* Left Circuit Traces */}
          <path
            d="M0 78H56L92 114V176L144 228H230"
            stroke="url(#jz_circuit_left)"
            strokeWidth="1.2"
          />
          <path
            d="M0 108H38L68 138V192L112 236H172"
            stroke="url(#jz_circuit_left)"
            strokeWidth="1"
          />
          <path
            d="M0 156H24L54 186V230L86 262"
            stroke="url(#jz_circuit_left)"
            strokeWidth="0.9"
          />
          <circle cx="92" cy="114" r="2.5" fill="#38BDF8" fillOpacity="0.7" />
          <circle cx="144" cy="228" r="2.5" fill="#38BDF8" fillOpacity="0.6" />

          {/* Right Circuit Traces */}
          <path
            d="M800 78H744L708 114V176L656 228H570"
            stroke="url(#jz_circuit_right)"
            strokeWidth="1.2"
          />
          <path
            d="M800 108H762L732 138V192L688 236H628"
            stroke="url(#jz_circuit_right)"
            strokeWidth="1"
          />
          <path
            d="M800 156H776L746 186V230L714 262"
            stroke="url(#jz_circuit_right)"
            strokeWidth="0.9"
          />
          <circle cx="708" cy="114" r="2.5" fill="#38BDF8" fillOpacity="0.7" />
          <circle cx="656" cy="228" r="2.5" fill="#38BDF8" fillOpacity="0.6" />
        </svg>
      </div>

      {/* Home Screen Main Layout Container */}
      <div className="relative z-10 min-h-full mx-auto w-full max-w-2xl px-4 sm:px-6 pt-3 pb-5 flex flex-col justify-between gap-4 sm:gap-5 pt-safe">
        {/* Top Floating Utility Row (No Top-Toolbar Branding) */}
        <div className="flex items-center justify-between gap-3">
          <div className="relative" ref={statusMenuRef}>
            <button
              type="button"
              onClick={() => setStatusMenuOpen((v) => !v)}
              aria-expanded={statusMenuOpen}
              aria-haspopup="menu"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-slate-300 dark:border-sky-400/30 bg-white/90 dark:bg-[#071224]/85 text-xs font-medium text-slate-800 dark:text-slate-100 shadow-sm dark:shadow-[0_0_16px_rgba(14,165,233,0.16)] hover:border-sky-400/60 transition min-h-[44px]"
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  isReadyOnline
                    ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                    : 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]'
                }`}
                aria-hidden="true"
              />
              <span>{isOnline ? 'Online' : 'Offline'}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-300" />
            </button>

            {statusMenuOpen && (
              <div
                role="menu"
                className="absolute left-0 mt-2 w-64 rounded-2xl border border-slate-200 dark:border-sky-400/30 bg-white dark:bg-[#0b1528] p-2.5 shadow-2xl z-40 space-y-2.5 text-xs"
              >
                <div>
                  <div className="px-2 pb-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Response Mode
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {MODE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          onChangeIntelligenceMode(opt.id);
                          setStatusMenuOpen(false);
                        }}
                        className={`px-2.5 py-1.5 rounded-xl text-left font-medium transition min-h-[36px] ${
                          intelligenceMode === opt.id
                            ? 'bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-400/40'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-200 dark:border-white/10 pt-2 space-y-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onToggleModel();
                      setStatusMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 min-h-[38px]"
                  >
                    <span>Model</span>
                    <span className="font-semibold text-sky-600 dark:text-sky-400">
                      {model === 'gemini-3.1-flash-lite' ? 'Flash Lite' : 'Hydrogen'}
                    </span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setStatusMenuOpen(false);
                      onOpenLocalMemory();
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 min-h-[38px]"
                  >
                    <span>Pinned Memory</span>
                    <span className="tabular-nums font-semibold text-cyan-600 dark:text-cyan-400">
                      {activePinnedCount} active
                    </span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setStatusMenuOpen(false);
                      onOpenVoiceMode();
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 min-h-[38px]"
                  >
                    <span>Voice Control Centre</span>
                    <Radio className="w-3.5 h-3.5 text-sky-400" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <PWAInstallButton variant="chip" />

            <button
              type="button"
              onClick={onOpenVoiceMode}
              className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-300 dark:border-sky-400/30 bg-white/90 dark:bg-[#071224]/85 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-sky-400/60 hover:text-sky-500 dark:hover:text-sky-300 transition min-h-[38px]"
              title="Open Voice Mode (Cmd/Ctrl+9)"
            >
              <Radio className="w-3.5 h-3.5 text-sky-400" />
              <span>Voice Mode</span>
            </button>

            <button
              type="button"
              onClick={onOpenSidebar}
              aria-label="Open navigation menu"
              className="lg:hidden w-11 h-11 rounded-full border border-slate-300 dark:border-sky-400/35 bg-white/90 dark:bg-[#071224]/85 text-slate-700 dark:text-slate-100 flex items-center justify-center shadow-sm dark:shadow-[0_0_16px_rgba(14,165,233,0.18)] hover:border-sky-400/70 transition"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                className="w-5 h-5"
                aria-hidden="true"
              >
                <path d="M5 7h14" />
                <path d="M8 12h11" />
                <path d="M11 17h8" />
              </svg>
            </button>
          </div>
        </div>

        {/* Center Hero Column */}
        <div className="flex-1 flex flex-col items-center justify-center gap-5 sm:gap-6 py-1">
          {/* 1. Main Identity Section */}
          <section className="w-full flex flex-col items-center text-center space-y-2.5">
            <div className="relative flex items-center justify-center">
              <div
                aria-hidden="true"
                className="hidden dark:block absolute w-40 h-40 rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.28)_0%,transparent_70%)]"
              />
              <BrandMark size={104} glow className="relative z-10 w-[92px] h-[92px] sm:w-[108px] sm:h-[108px]" />
            </div>

            <div className="space-y-1">
              <h1 className="text-[26px] sm:text-[32px] font-bold tracking-[0.14em] uppercase leading-tight">
                <span className="text-slate-900 dark:text-slate-100">JARVIS </span>
                <span className="text-sky-600 dark:text-[#38BDF8]">
                  ZERO
                </span>
              </h1>
              <p className="text-[10.5px] sm:text-xs font-medium tracking-[0.22em] uppercase text-slate-600 dark:text-sky-100/80">
                YOUR INTELLIGENT PERSONAL ASSISTANT
              </p>
            </div>

            {/* Horizon Glow Divider */}
            <div className="relative w-full max-w-md pt-1.5" aria-hidden="true">
              <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-sky-500/60 dark:via-sky-400/80 to-transparent" />
              <div className="hidden dark:block absolute left-1/2 -translate-x-1/2 top-1 w-24 h-[2px] bg-gradient-to-r from-transparent via-sky-300 to-transparent" />
            </div>
          </section>

          {/* 2. Greeting Section */}
          <section className="text-center space-y-1 px-2">
            <h2 className="text-2xl sm:text-[30px] font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              Hello, I&apos;m JARVIS.
            </h2>
            <p className="text-base sm:text-[18px] italic text-slate-600 dark:text-slate-300/90">
              How can I help you today?
            </p>
          </section>

          {/* Alerts / Live Voice Status / Pre-Send Attachments */}
          <div className="w-full max-w-xl space-y-2">
            {serverHasApiKey === false && (
              <div className="rounded-2xl border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200 text-left">
                <strong>AI connection not configured:</strong> Add your <code>GEMINI_API_KEY</code> in Google AI Studio <strong>Settings &gt; Secrets</strong> so JARVIS ZERO can generate responses.
              </div>
            )}

            {fileError && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                <span>{fileError}</span>
                <button type="button" onClick={onClearFileError} aria-label="Dismiss error">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {sttError && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                <span>{sttError}</span>
                <button type="button" onClick={onClearSttError} aria-label="Dismiss voice notice">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {interimTranscript && (
              <div className="text-xs text-sky-600 dark:text-sky-400 px-1 truncate">
                Listening: {interimTranscript}…
              </div>
            )}

            {isTranscribingFallback && (
              <div className="text-xs text-sky-600 dark:text-sky-400 px-1">
                Transcribing recorded voice input…
              </div>
            )}

            {isSpeaking && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-300 dark:border-sky-500/40 bg-sky-50 dark:bg-sky-950/40 px-3 py-1.5 text-xs text-sky-800 dark:text-sky-200">
                <span>JARVIS ZERO is speaking…</span>
                <button
                  type="button"
                  onClick={onStopSpeaking}
                  className="inline-flex items-center gap-1 font-semibold underline underline-offset-2"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>Stop</span>
                </button>
              </div>
            )}

            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-1.5" aria-label="Selected attachments">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-sky-400/25 bg-white dark:bg-[#0b1528] pl-2 pr-1 py-1 text-xs max-w-[230px]"
                  >
                    {att.kind === 'image' && att.previewUrl ? (
                      <img
                        src={att.previewUrl}
                        alt={att.name}
                        referrerPolicy="no-referrer"
                        className="w-6 h-6 rounded-lg object-cover shrink-0"
                      />
                    ) : (
                      <span className="w-6 h-6 rounded-lg bg-sky-500/15 text-sky-500 dark:text-sky-300 flex items-center justify-center shrink-0">
                        <FolderOpen className="w-3.5 h-3.5" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="font-medium truncate text-slate-800 dark:text-slate-100 leading-tight">
                        {att.name}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums truncate">
                        {att.isSavedNote ? `Note · ${att.noteTag || 'Saved'}` : formatFileSize(att.size)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveAttachment(att.id)}
                      className="min-h-[28px] min-w-[28px] rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-400 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors shrink-0"
                      aria-label={`Remove ${att.name}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* 3. Main Chat Composer */}
            <div className="rounded-[22px] border border-sky-500/40 dark:border-sky-400/60 bg-white/95 dark:bg-gradient-to-b dark:from-[#09162b]/95 dark:to-[#050d1b]/95 shadow-lg dark:shadow-[0_0_28px_rgba(14,165,233,0.18),inset_0_1px_0_rgba(125,211,252,0.18)] focus-within:border-sky-400 dark:focus-within:border-sky-300/85 focus-within:shadow-[0_0_32px_rgba(56,189,248,0.28)] transition-all">
              <div className="px-4 pt-3.5 pb-2.5 flex items-center gap-3">
                <textarea
                  ref={textareaRef}
                  value={inputText}
                  onChange={(e) => onInputChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      onSendMessage();
                    }
                  }}
                  placeholder="Ask JARVIS anything..."
                  rows={2}
                  aria-label="Ask JARVIS anything"
                  className="flex-1 min-h-[52px] max-h-36 resize-none bg-transparent text-[15px] sm:text-base text-slate-900 dark:text-white placeholder:italic placeholder:text-slate-400 dark:placeholder:text-slate-300/55 focus:outline-none py-1 leading-relaxed"
                />

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={onStopStreaming}
                    aria-label="Stop response"
                    className="w-12 h-12 rounded-full shrink-0 bg-rose-600 text-white border border-rose-300/50 shadow-[0_0_18px_rgba(225,29,72,0.45)] hover:bg-rose-500 active:scale-95 transition flex items-center justify-center"
                  >
                    <Square className="w-4 h-4 fill-current" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (!hasContent) {
                        textareaRef.current?.focus();
                        return;
                      }
                      onSendMessage();
                    }}
                    aria-label="Send message"
                    className={`w-12 h-12 rounded-full shrink-0 bg-gradient-to-b from-[#38bdf8] via-[#0ea5e9] to-[#0284c7] text-white border border-sky-200/60 shadow-[0_0_20px_rgba(56,189,248,0.55)] hover:brightness-110 active:scale-95 transition flex items-center justify-center ${
                      hasContent ? 'opacity-100' : 'opacity-90'
                    }`}
                  >
                    <ArrowUp className="w-5 h-5 stroke-[2.4]" />
                  </button>
                )}
              </div>

              <div className="mx-4 border-t border-slate-200 dark:border-sky-400/20" />

              <div className="grid grid-cols-2 divide-x divide-slate-200 dark:divide-sky-400/20 py-1">
                <button
                  type="button"
                  onClick={onOpenAttachSheet}
                  aria-label="Attach File"
                  className="min-h-[44px] flex items-center justify-center gap-2 px-3 text-xs sm:text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-300 transition-colors"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-4 h-4 text-slate-500 dark:text-slate-300 shrink-0"
                    aria-hidden="true"
                  >
                    <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                  </svg>
                  <span className="whitespace-nowrap">Attach File</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (isListening) {
                      onStopListening();
                    } else {
                      onStartListening();
                    }
                  }}
                  aria-label={isListening ? 'Stop voice command' : 'Voice Command'}
                  title={
                    sttSupported
                      ? isListening
                        ? 'Stop listening'
                        : 'Speak a voice command'
                      : 'Voice input not supported in this browser'
                  }
                  className={`min-h-[44px] flex items-center justify-center gap-2 px-3 text-xs sm:text-[13px] font-medium transition-colors ${
                    isListening
                      ? 'text-rose-500 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-300'
                  }`}
                >
                  {isListening ? (
                    <MicOff className="w-4 h-4 shrink-0" />
                  ) : (
                    <Mic className="w-4 h-4 text-sky-500 dark:text-[#38BDF8] dark:drop-shadow-[0_0_8px_rgba(56,189,248,0.75)] shrink-0" />
                  )}
                  <span className="whitespace-nowrap">
                    {isListening ? 'Listening…' : 'Voice Command'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* 4. Four Quick-Action Tiles (2x2 Grid) */}
          <section
            aria-label="Quick actions"
            className="w-full max-w-xl grid grid-cols-2 gap-3 sm:gap-3.5"
          >
            <button
              type="button"
              onClick={onOpenResearch}
              className="group rounded-2xl border border-slate-200 dark:border-sky-400/40 bg-white dark:bg-gradient-to-br dark:from-[#0a1930]/95 dark:via-[#071223]/95 dark:to-[#040a15]/95 px-3.5 py-3.5 sm:px-4 sm:py-4 text-left flex items-center justify-between gap-2 min-h-[74px] shadow-sm dark:shadow-[0_0_18px_rgba(14,165,233,0.12),inset_0_1px_0_rgba(125,211,252,0.14)] hover:border-sky-400 dark:hover:border-sky-300/75 hover:shadow-[0_0_24px_rgba(56,189,248,0.22)] active:scale-[0.98] transition-all"
            >
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <Globe className="w-7 h-7 sm:w-8 sm:h-8 text-sky-500 dark:text-[#38BDF8] dark:drop-shadow-[0_0_10px_rgba(56,189,248,0.65)] shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-white leading-tight truncate">
                    Research
                  </div>
                  <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-300/80 mt-0.5 truncate">
                    Explore information
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 dark:text-slate-400 group-hover:text-sky-400 group-hover:translate-x-0.5 transition shrink-0" />
            </button>

            <button
              type="button"
              onClick={handleCreateAction}
              className="group rounded-2xl border border-slate-200 dark:border-sky-400/40 bg-white dark:bg-gradient-to-br dark:from-[#0a1930]/95 dark:via-[#071223]/95 dark:to-[#040a15]/95 px-3.5 py-3.5 sm:px-4 sm:py-4 text-left flex items-center justify-between gap-2 min-h-[74px] shadow-sm dark:shadow-[0_0_18px_rgba(14,165,233,0.12),inset_0_1px_0_rgba(125,211,252,0.14)] hover:border-sky-400 dark:hover:border-sky-300/75 hover:shadow-[0_0_24px_rgba(56,189,248,0.22)] active:scale-[0.98] transition-all"
            >
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <Lightbulb className="w-7 h-7 sm:w-8 sm:h-8 text-sky-500 dark:text-[#38BDF8] dark:drop-shadow-[0_0_10px_rgba(56,189,248,0.65)] shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-white leading-tight truncate">
                    Create
                  </div>
                  <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-300/80 mt-0.5 truncate">
                    Develop ideas
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 dark:text-slate-400 group-hover:text-sky-400 group-hover:translate-x-0.5 transition shrink-0" />
            </button>

            <button
              type="button"
              onClick={onOpenVault}
              className="group rounded-2xl border border-slate-200 dark:border-sky-400/40 bg-white dark:bg-gradient-to-br dark:from-[#0a1930]/95 dark:via-[#071223]/95 dark:to-[#040a15]/95 px-3.5 py-3.5 sm:px-4 sm:py-4 text-left flex items-center justify-between gap-2 min-h-[74px] shadow-sm dark:shadow-[0_0_18px_rgba(14,165,233,0.12),inset_0_1px_0_rgba(125,211,252,0.14)] hover:border-sky-400 dark:hover:border-sky-300/75 hover:shadow-[0_0_24px_rgba(56,189,248,0.22)] active:scale-[0.98] transition-all"
            >
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <span className="relative flex items-center justify-center shrink-0">
                  <BookOpen className="w-7 h-7 sm:w-8 sm:h-8 text-sky-500 dark:text-[#38BDF8] dark:drop-shadow-[0_0_12px_rgba(56,189,248,0.8)] shrink-0" />
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]"
                  />
                </span>
                <div className="min-w-0">
                  <div className="text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-white leading-tight truncate">
                    Knowledge Vault
                  </div>
                  <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-300/80 mt-0.5 truncate">
                    Explore Offline Knowledge
                  </div>
                  <div className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400/90 mt-0.5 truncate tabular-nums">
                    Offline Ready{vaultDocCount > 0 ? ` · ${vaultDocCount} docs` : ''}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 dark:text-slate-400 group-hover:text-sky-400 group-hover:translate-x-0.5 transition shrink-0" />
            </button>

            <button
              type="button"
              onClick={onOpenLiveVision}
              className="group rounded-2xl border border-slate-200 dark:border-sky-400/40 bg-white dark:bg-gradient-to-br dark:from-[#0a1930]/95 dark:via-[#071223]/95 dark:to-[#040a15]/95 px-3.5 py-3.5 sm:px-4 sm:py-4 text-left flex items-center justify-between gap-2 min-h-[74px] shadow-sm dark:shadow-[0_0_18px_rgba(14,165,233,0.12),inset_0_1px_0_rgba(125,211,252,0.14)] hover:border-sky-400 dark:hover:border-sky-300/75 hover:shadow-[0_0_24px_rgba(56,189,248,0.22)] active:scale-[0.98] transition-all"
            >
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <Eye className="w-7 h-7 sm:w-8 sm:h-8 text-sky-500 dark:text-[#38BDF8] dark:drop-shadow-[0_0_10px_rgba(56,189,248,0.65)] shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-white leading-tight truncate">
                    Live Vision
                  </div>
                  <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-300/80 mt-0.5 truncate">
                    Screen & visual assist
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 dark:text-slate-400 group-hover:text-sky-400 group-hover:translate-x-0.5 transition shrink-0" />
            </button>

            <button
              type="button"
              onClick={onOpenTasks}
              className="group rounded-2xl border border-slate-200 dark:border-sky-400/40 bg-white dark:bg-gradient-to-br dark:from-[#0a1930]/95 dark:via-[#071223]/95 dark:to-[#040a15]/95 px-3.5 py-3.5 sm:px-4 sm:py-4 text-left flex items-center justify-between gap-2 min-h-[74px] shadow-sm dark:shadow-[0_0_18px_rgba(14,165,233,0.12),inset_0_1px_0_rgba(125,211,252,0.14)] hover:border-sky-400 dark:hover:border-sky-300/75 hover:shadow-[0_0_24px_rgba(56,189,248,0.22)] active:scale-[0.98] transition-all"
            >
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <CalendarCheck2 className="w-7 h-7 sm:w-8 sm:h-8 text-sky-500 dark:text-[#38BDF8] dark:drop-shadow-[0_0_10px_rgba(56,189,248,0.65)] shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-white leading-tight truncate">
                    Tasks
                  </div>
                  <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-300/80 mt-0.5 truncate">
                    Manage activities
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 dark:text-slate-400 group-hover:text-sky-400 group-hover:translate-x-0.5 transition shrink-0" />
            </button>

            <button
              type="button"
              onClick={onOpenFiles}
              className="group rounded-2xl border border-slate-200 dark:border-sky-400/40 bg-white dark:bg-gradient-to-br dark:from-[#0a1930]/95 dark:via-[#071223]/95 dark:to-[#040a15]/95 px-3.5 py-3.5 sm:px-4 sm:py-4 text-left flex items-center justify-between gap-2 min-h-[74px] shadow-sm dark:shadow-[0_0_18px_rgba(14,165,233,0.12),inset_0_1px_0_rgba(125,211,252,0.14)] hover:border-sky-400 dark:hover:border-sky-300/75 hover:shadow-[0_0_24px_rgba(56,189,248,0.22)] active:scale-[0.98] transition-all"
            >
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <FolderOpen className="w-7 h-7 sm:w-8 sm:h-8 text-sky-500 dark:text-[#38BDF8] dark:drop-shadow-[0_0_10px_rgba(56,189,248,0.65)] shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-white leading-tight truncate">
                    My Files
                  </div>
                  <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-300/80 mt-0.5 truncate">
                    Access documents
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 dark:text-slate-400 group-hover:text-sky-400 group-hover:translate-x-0.5 transition shrink-0" />
            </button>
          </section>
        </div>

        {/* Subtle Horizon Tagline Divider */}
        <div
          aria-hidden="true"
          className="flex items-center justify-center gap-3 pt-1 text-[10px] font-medium tracking-[0.26em] uppercase text-slate-400 dark:text-slate-400/80 select-none"
        >
          <span className="h-[1px] flex-1 max-w-[90px] bg-gradient-to-r from-transparent to-sky-400/35" />
          <span>Think · Assist · Achieve</span>
          <span className="h-[1px] flex-1 max-w-[90px] bg-gradient-to-l from-transparent to-sky-400/35" />
        </div>
      </div>
    </div>
  );
};
