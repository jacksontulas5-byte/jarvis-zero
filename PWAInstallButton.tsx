import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  variant?: 'default' | 'compact' | 'chip';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  variant = compact ? 'compact' : 'default',
}) => {
  const {
    isInstallable,
    supportsInstallPrompt,
    isInstalled,
    isIOS,
    isAndroid,
    isInIframe,
    isHttps,
    isPreviewEnvironment,
    currentOrigin,
    install,
  } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Automatically suppress install UI when already running in standalone mode
  if (isInstalled) return null;

  const handleTapInstall = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'accepted') return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    if (typeof window === 'undefined' || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(currentOrigin || window.location.origin);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const isDeployedHost = isHttps && !isPreviewEnvironment;

  const buttonClass =
    variant === 'chip'
      ? 'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-sky-400/50 bg-sky-500/15 dark:bg-[#081a33]/90 text-xs font-semibold text-sky-700 dark:text-sky-300 shadow-sm dark:shadow-[0_0_16px_rgba(56,189,248,0.22)] hover:border-sky-400 hover:bg-sky-500/25 active:scale-[0.98] transition min-h-[44px]'
      : `flex items-center justify-center gap-2 rounded-xl bg-sky-600 text-white font-medium hover:bg-sky-500 active:scale-[0.98] transition min-h-[44px] ${
          variant === 'compact' ? 'px-3 text-xs' : 'w-full px-4 py-2.5 text-sm'
        }`;

  return (
    <>
      <button
        type="button"
        onClick={() => void handleTapInstall()}
        aria-label="Install JARVIS ZERO on your phone"
        title={
          isInstallable
            ? 'Install JARVIS ZERO as a standalone app'
            : 'Install JARVIS ZERO on your phone'
        }
        className={buttonClass}
      >
        <Download
          className={`w-4 h-4 shrink-0 ${
            variant === 'chip'
              ? 'text-sky-600 dark:text-[#38BDF8] dark:drop-shadow-[0_0_8px_rgba(56,189,248,0.7)]'
              : ''
          }`}
        />
        <span className="whitespace-nowrap">
          {variant === 'chip' ? 'Install' : 'Install App'}
        </span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="jarvis-install-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-sky-400/40 bg-white dark:bg-[#071326] p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-400/35 flex items-center justify-center text-sky-500 dark:text-[#38BDF8] shrink-0">
                  <Smartphone className="w-5 h-5" />
                </span>
                <div>
                  <h3
                    id="jarvis-install-dialog-title"
                    className="text-base font-semibold text-slate-900 dark:text-white leading-tight"
                  >
                    Install JARVIS ZERO
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-300/80 mt-0.5">
                    Standalone mobile PWA installation
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10 min-h-[40px] min-w-[40px] flex items-center justify-center"
                aria-label="Close install dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200 list-decimal list-inside">
                <li>
                  Open the deployed HTTPS URL directly in <strong>Safari</strong> (outside Google
                  AI Studio).
                </li>
                <li>
                  Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
                </li>
                <li>
                  Tap <strong>Add to Home Screen</strong>, then confirm <strong>Add</strong>.
                </li>
              </ol>
            ) : isPreviewEnvironment ? (
              <div className="space-y-3 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                <div className="rounded-xl border border-amber-400/45 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                  <div>
                    <strong>Development Preview Detected:</strong> Chrome cannot install an
                    embedded AI Studio preview or <code>ais-dev</code> dev server as a standalone
                    Android app. You must deploy/publish the app first to get a standalone HTTPS
                    URL.
                  </div>
                </div>
                <ol className="space-y-2 list-decimal list-inside">
                  <li>
                    In Google AI Studio, click <strong>Deploy</strong> (or <strong>Share App</strong>{' '}
                    if enabled) to publish the production build to an independent{' '}
                    <code>https://</code> URL.
                  </li>
                  <li>
                    Open that published <code>https://</code> URL directly in{' '}
                    <strong>Chrome for Android</strong> (outside the AI Studio app).
                  </li>
                  <li>
                    Tap <strong>Install</strong> in the header (or Chrome&apos;s{' '}
                    <strong>⋮ menu → Install app</strong>) to install JARVIS ZERO on your home
                    screen.
                  </li>
                </ol>
              </div>
            ) : isInIframe ? (
              <div className="space-y-3 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                <div className="rounded-xl border border-amber-400/45 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
                  Chrome blocks standalone app installation inside embedded frames. Open the
                  deployed URL directly in a normal{' '}
                  <strong>Chrome {isAndroid ? 'for Android' : ''}</strong> tab to install.
                </div>
                <ol className="space-y-2 list-decimal list-inside">
                  <li>
                    Tap <strong>Open in Chrome Tab</strong> below (or copy the deployed URL and
                    paste it into Chrome).
                  </li>
                  <li>
                    Once loaded outside the frame, tap <strong>Install</strong> again to trigger
                    Chrome&apos;s native install prompt.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                <ol className="space-y-2 list-decimal list-inside">
                  <li>
                    Open Chrome&apos;s <strong>⋮ menu</strong> at the top-right of the browser.
                  </li>
                  <li>
                    Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong>).
                  </li>
                  <li>
                    Confirm <strong>Install</strong> — JARVIS ZERO will launch full-screen from your
                    home screen and app drawer.
                  </li>
                </ol>
                {!supportsInstallPrompt && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    This browser does not expose Chrome&apos;s automatic install prompt API; use
                    Chrome for Android for full WebAPK standalone installation.
                  </p>
                )}
              </div>
            )}

            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 px-3.5 py-2.5 text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
              <div className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <ExternalLink className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                <span>Offline vs. Online Capabilities</span>
              </div>
              <p>
                Installing JARVIS ZERO caches the app shell for instant launch and keeps your
                Knowledge Vault, chat history, notes, and tasks available offline. Live Gemini AI
                responses still require an internet connection to the server.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {isDeployedHost && (
                <a
                  href={currentOrigin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-sky-400/50 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-500/25 transition"
                >
                  <ExternalLink className="w-4 h-4 shrink-0" />
                  <span>Open in Chrome Tab</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-sky-400/35 bg-white dark:bg-[#0b1b33] px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-sky-200 hover:border-sky-400 transition"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>URL Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 shrink-0" />
                    <span>
                      {isPreviewEnvironment ? 'Copy Preview URL (Dev Only)' : 'Copy App URL'}
                    </span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[44px] px-4 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-500 transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
