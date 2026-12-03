import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Cpu,
  Download,
  Moon,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type {
  IntelligenceMode,
  ModelId,
  ThinkingDepth,
  UsageLog,
  UserSettings,
  VerbosityMode,
} from '../types';

interface SettingsViewProps {
  settings: UserSettings;
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  usageLogs: UsageLog[];
  onResetUsageLogs: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File, mode: 'merge' | 'replace') => Promise<void>;
  onClearAllData: () => Promise<void>;
  voices: SpeechSynthesisVoice[];
  ttsSupported: boolean;
  sttSupported: boolean;
  onTestVoice: () => void;
  onOpenVoiceCentre: () => void;
  onOpenJarvisCore?: () => void;
  onOpenLocalMemory?: () => void;
  pinnedFactsCount?: number;
  savedNotesCount?: number;
  serverHasApiKey: boolean | null;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  usageLogs,
  onResetUsageLogs,
  onExportBackup,
  onImportBackup,
  onClearAllData,
  voices,
  ttsSupported,
  sttSupported,
  onTestVoice,
  onOpenVoiceCentre,
  onOpenJarvisCore,
  onOpenLocalMemory,
  pinnedFactsCount = 0,
  savedNotesCount = 0,
  serverHasApiKey,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const usageSummary = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayTs = startOfToday.getTime();

    let todayTotal = 0;
    let allPrompt = 0;
    let allOutput = 0;
    let allTotal = 0;

    for (const log of usageLogs) {
      allPrompt += log.promptTokens;
      allOutput += log.outputTokens;
      allTotal += log.totalTokens;
      if (log.timestamp >= todayTs) {
        todayTotal += log.totalTokens;
      }
    }

    return {
      requests: usageLogs.length,
      todayTotal,
      allPrompt,
      allOutput,
      allTotal,
    };
  }, [usageLogs]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await onImportBackup(file, restoreMode);
      setStatusMessage(`Backup restored (${restoreMode} mode).`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to restore backup.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="flex-1 h-full overflow-y-auto bg-slate-50 dark:bg-[#090d14] p-4 sm:p-6">
      <div className="max-w-3xl mx-auto space-y-6 pb-12">
        <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Settings &amp; Cost Control
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Configure AI model behavior, token conservation, voice preferences, theme, and local backups.
          </p>
        </div>

        {statusMessage && (
          <div className="rounded-xl border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/30 px-4 py-3 text-sm text-sky-800 dark:text-sky-200">
            {statusMessage}
          </div>
        )}

        {/* AI Model & Cost Control */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Cpu className="w-4 h-4 text-sky-500" />
              <span>AI Model &amp; Token Efficiency</span>
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {serverHasApiKey === true
                ? 'Server AI connected'
                : serverHasApiKey === false
                  ? 'API key missing in Secrets'
                  : 'Checking connection'}
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onUpdateSettings({ model: 'gemini-4-hydrogen' as ModelId })}
              className={`text-left p-3.5 rounded-xl border transition min-h-[44px] ${
                settings.model === 'gemini-4-hydrogen'
                  ? 'border-sky-500 bg-sky-500/10'
                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Gemini 4 Hydrogen
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Primary balanced model for reasoning, coding, vision, and agentic tools.
              </div>
            </button>

            <button
              type="button"
              onClick={() => onUpdateSettings({ model: 'gemini-3.1-flash-lite' as ModelId })}
              className={`text-left p-3.5 rounded-xl border transition min-h-[44px] ${
                settings.model === 'gemini-3.1-flash-lite'
                  ? 'border-sky-500 bg-sky-500/10'
                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Gemini 3.1 Flash Lite
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Economy mode for ultra-fast responses and minimal token usage.
              </div>
            </button>
          </div>

          <div className="grid sm:grid-cols-3 gap-4 pt-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Reasoning Depth
              </label>
              <select
                value={settings.thinkingLevel}
                onChange={(e) =>
                  onUpdateSettings({ thinkingLevel: e.target.value as ThinkingDepth })
                }
                className="w-full px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 min-h-[44px]"
              >
                <option value="LOW">Low (Fastest / Lowest Tokens)</option>
                <option value="MEDIUM">Medium (Balanced)</option>
                <option value="HIGH">High (Deep Analysis)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Response Style
              </label>
              <select
                value={settings.verbosity}
                onChange={(e) =>
                  onUpdateSettings({ verbosity: e.target.value as VerbosityMode })
                }
                className="w-full px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 min-h-[44px]"
              >
                <option value="concise">Concise (Token Saver)</option>
                <option value="balanced">Balanced</option>
                <option value="detailed">Detailed</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Short-Term Context Limit
              </label>
              <select
                value={settings.contextWindowMessages}
                onChange={(e) =>
                  onUpdateSettings({ contextWindowMessages: Number(e.target.value) })
                }
                className="w-full px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 min-h-[44px]"
              >
                <option value={8}>Last 8 messages</option>
                <option value={16}>Last 16 messages</option>
                <option value={32}>Last 32 messages</option>
                <option value={60}>Last 60 messages</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4 pt-1">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Default Intelligence Mode
              </label>
              <select
                value={settings.intelligenceMode}
                onChange={(e) =>
                  onUpdateSettings({ intelligenceMode: e.target.value as IntelligenceMode })
                }
                className="w-full px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 min-h-[44px]"
              >
                <option value="fast">Fast Response (Instant Replies)</option>
                <option value="standard">Standard (Auto Fast / Deep)</option>
                <option value="reasoning">Deep Thinking (Complex Reasoning)</option>
                <option value="research">Deep Research (Web Grounding)</option>
                <option value="image">Image &amp; Diagram Understanding</option>
                <option value="audio">Audio Understanding</option>
                <option value="document">Document Analysis</option>
                <option value="coding">Coding &amp; Debugging</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Large Input Warning Threshold (Tokens)
              </label>
              <select
                value={settings.tokenWarningThreshold}
                onChange={(e) =>
                  onUpdateSettings({ tokenWarningThreshold: Number(e.target.value) })
                }
                className="w-full px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 min-h-[44px]"
              >
                <option value={6000}>6,000 tokens (Strict)</option>
                <option value={12000}>12,000 tokens (Recommended)</option>
                <option value={24000}>24,000 tokens (Relaxed)</option>
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={() => onUpdateSettings({ autoTitle: !settings.autoTitle })}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 min-h-[44px]"
              >
                <span>Auto-generate chat titles</span>
                <span className="text-sky-600 dark:text-sky-400 font-semibold">
                  {settings.autoTitle ? 'On' : 'Off'}
                </span>
              </button>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ autoModelRouting: !settings.autoModelRouting })
              }
              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 min-h-[44px]"
            >
              <span>JARVIS CORE Auto Model Routing</span>
              <span className="text-sky-600 dark:text-sky-400 font-semibold">
                {settings.autoModelRouting ? 'On' : 'Manual'}
              </span>
            </button>

            {onOpenJarvisCore && (
              <button
                type="button"
                onClick={onOpenJarvisCore}
                className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[44px]"
              >
                <span>Budgets, Agents, Caching &amp; Diagnostics</span>
                <span className="text-sky-600 dark:text-sky-400 font-semibold">Open CORE</span>
              </button>
            )}

            {onOpenLocalMemory && (
              <button
                type="button"
                onClick={onOpenLocalMemory}
                className="sm:col-span-2 flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-xs font-medium text-cyan-800 dark:text-cyan-200 hover:bg-cyan-500/15 min-h-[44px]"
              >
                <span className="flex items-center gap-2">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-4 h-4 text-cyan-500 shrink-0"
                    aria-hidden="true"
                  >
                    <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
                  </svg>
                  <span>Local On-Device Memory &amp; Offline Notes (localStorage)</span>
                </span>
                <span className="text-cyan-600 dark:text-cyan-300 font-semibold tabular-nums">
                  {pinnedFactsCount} active · {savedNotesCount} notes
                </span>
              </button>
            )}
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Deep Research uses Gemini 4 Hydrogen with Google Search grounding for verifiable citations. Audio files are transcribed using Gemini 3.5 Transcribe before deeper analysis.
          </p>
        </section>

        {/* API Usage Monitor */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-sky-500" />
              <span>API Usage Monitor</span>
            </h2>
            <button
              type="button"
              onClick={onResetUsageLogs}
              className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Reset Stats
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-slate-100/80 dark:bg-slate-800/60 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">Today Tokens</div>
              <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                {usageSummary.todayTotal.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl bg-slate-100/80 dark:bg-slate-800/60 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">All-Time Total</div>
              <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                {usageSummary.allTotal.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl bg-slate-100/80 dark:bg-slate-800/60 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">Input / Output</div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums mt-1">
                {usageSummary.allPrompt.toLocaleString()} / {usageSummary.allOutput.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl bg-slate-100/80 dark:bg-slate-800/60 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">Requests</div>
              <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                {usageSummary.requests.toLocaleString()}
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Usage counts reflect actual token metadata returned by Gemini. Free-tier allowances and rate limits are governed by your Google AI Studio account and are subject to change; no paid subscriptions are ever initiated automatically.
          </p>
        </section>

        {/* Voice Settings */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-sky-500" />
              <span>Voice &amp; Speech</span>
            </h2>
            <button
              type="button"
              onClick={onOpenVoiceCentre}
              className="px-3 py-1.5 rounded-xl bg-sky-600/10 text-sky-700 dark:text-sky-300 text-xs font-medium hover:bg-sky-600/20 min-h-[36px]"
            >
              Open Voice Control Centre
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => onUpdateSettings({ voiceEnabled: !settings.voiceEnabled })}
              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 min-h-[44px]"
            >
              <span>Voice interaction system</span>
              <span className="text-sky-600 dark:text-sky-400 font-semibold">
                {settings.voiceEnabled ? 'Enabled' : 'Disabled'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateSettings({ ttsEnabled: !settings.ttsEnabled })}
              disabled={!ttsSupported}
              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 min-h-[44px] disabled:opacity-50"
            >
              <span>Auto-speak assistant responses</span>
              <span className="text-sky-600 dark:text-sky-400 font-semibold">
                {!ttsSupported ? 'Unavailable' : settings.ttsEnabled ? 'Enabled' : 'Disabled'}
              </span>
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ voiceContinuousMode: !settings.voiceContinuousMode })
              }
              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 min-h-[44px]"
            >
              <span>Continuous voice session loop</span>
              <span className="text-sky-600 dark:text-sky-400 font-semibold">
                {settings.voiceContinuousMode ? 'Enabled' : 'Disabled'}
              </span>
            </button>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Voice Input Language {sttSupported ? '' : '(Fallback recorder)'}
              </label>
              <select
                value={settings.sttLang}
                onChange={(e) => onUpdateSettings({ sttLang: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 min-h-[44px]"
              >
                <option value="en-US">English (US)</option>
                <option value="en-GB">English (UK)</option>
                <option value="es-ES">Spanish</option>
                <option value="fr-FR">French</option>
                <option value="de-DE">German</option>
                <option value="ja-JP">Japanese</option>
              </select>
            </div>
          </div>

          {ttsSupported && (
            <div className="grid sm:grid-cols-3 gap-4 items-end">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Speech Voice
                </label>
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
              </div>

              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1 tabular-nums">
                    Rate: {settings.ttsRate.toFixed(1)}x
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
                  onClick={onTestVoice}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
                >
                  Test
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Appearance */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Appearance
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'dark' })}
              className={`flex items-center justify-center gap-2 py-3 rounded-xl border text-sm font-medium min-h-[44px] ${
                settings.theme === 'dark'
                  ? 'border-sky-500 bg-sky-500/10 text-sky-600 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Moon className="w-4 h-4" />
              <span>Dark Theme</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'light' })}
              className={`flex items-center justify-center gap-2 py-3 rounded-xl border text-sm font-medium min-h-[44px] ${
                settings.theme === 'light'
                  ? 'border-sky-500 bg-sky-500/10 text-sky-600 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Sun className="w-4 h-4" />
              <span>Light Theme</span>
            </button>
          </div>
        </section>

        {/* Data Management, Backup & Security */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-sky-500" />
            <span>Data Backup, Security &amp; Privacy</span>
          </h2>

          <div className="rounded-xl bg-slate-100/80 dark:bg-slate-800/50 p-3.5 text-xs text-slate-600 dark:text-slate-300 space-y-1.5 leading-relaxed">
            <p>
              <strong>Stored locally on your device (IndexedDB):</strong> All conversation history, folders, saved documents, personal memory items, token logs, and preferences remain inside your browser&apos;s IndexedDB storage.
            </p>
            <p>
              <strong>Sent to external AI services when chatting:</strong> Your active prompt, selected short-term message window, relevant enabled memories, and attached file contents are sent through this app&apos;s secure server endpoint to Google Gemini to generate responses. API keys are kept strictly server-side.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 text-white text-xs font-medium hover:bg-sky-500 min-h-[44px]"
            >
              <Download className="w-4 h-4" />
              <span>Export JSON Backup</span>
            </button>

            <div className="flex items-center gap-2">
              <select
                value={restoreMode}
                onChange={(e) => setRestoreMode(e.target.value as 'merge' | 'replace')}
                className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 min-h-[44px]"
                aria-label="Backup restore mode"
              >
                <option value="merge">Merge with existing</option>
                <option value="replace">Replace all local data</option>
              </select>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[44px]"
              >
                <Upload className="w-4 h-4" />
                <span>Restore Backup</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 min-h-[44px]"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete All Local Data</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-rose-300 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3">
                <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                <span className="text-xs text-rose-800 dark:text-rose-200 flex-1">
                  This permanently erases all local chats, documents, memories, and settings.
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onClearAllData();
                    setConfirmClear(false);
                    setStatusMessage('All local data cleared.');
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-600 text-white hover:bg-rose-500"
                >
                  Confirm Delete
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
