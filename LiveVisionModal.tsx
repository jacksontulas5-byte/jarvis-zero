import React, { useEffect, useRef, useState } from 'react';
import { Camera, Eye, Monitor, ShieldAlert, Sparkles, Square, Upload, X } from 'lucide-react';
import type { Attachment } from '../types';

interface LiveVisionModalProps {
  open: boolean;
  onClose: () => void;
  onCaptureToChat: (attachment: Attachment, prompt: string, mode: 'ondemand' | 'continuous') => void;
  onPickScreenshot: () => void;
}

export const LiveVisionModal: React.FC<LiveVisionModalProps> = ({
  open,
  onClose,
  onCaptureToChat,
  onPickScreenshot,
}) => {
  const [visionMode, setVisionMode] = useState<'ondemand' | 'continuous'>('ondemand');
  const [streamActive, setStreamActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [promptDraft, setPromptDraft] = useState(
    'Analyze what is currently visible on this screen and explain or help with it.'
  );

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopDisplayCapture = () => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setStreamActive(false);
  };

  useEffect(() => {
    if (!open) {
      stopDisplayCapture();
      setErrorMsg(null);
    }
    return () => stopDisplayCapture();
  }, [open]);

  const startBrowserScreenPreview = async () => {
    setErrorMsg(null);
    const md = navigator.mediaDevices as MediaDevices & {
      getDisplayMedia?: (constraints?: MediaStreamConstraints) => Promise<MediaStream>;
    };
    if (!md?.getDisplayMedia) {
      setErrorMsg(
        'Browser screen capture (getDisplayMedia) is unsupported on this mobile browser/sandbox. Use "Upload Screenshot" or wait for the native Android MediaProjection APK layer.'
      );
      return;
    }
    try {
      const stream = await md.getDisplayMedia({
        video: { frameRate: 5 },
        audio: false,
      });
      streamRef.current = stream;
      setStreamActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      const [track] = stream.getVideoTracks();
      if (track) {
        track.onended = () => stopDisplayCapture();
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Screen capture permission was cancelled or blocked by browser sandbox.'
      );
    }
  };

  const captureFrameAndSend = () => {
    const video = videoRef.current;
    if (!video || !streamActive || video.videoWidth === 0) return;

    const maxEdge = 1024;
    const scale = Math.min(1, maxEdge / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
    const base64Data = dataUrl.split(',')[1] || '';

    const att: Attachment = {
      id: `vision_${Date.now()}`,
      name: `live_vision_${new Date().toISOString().slice(11, 19).replace(/:/g, '-')}.jpg`,
      mimeType: 'image/jpeg',
      size: Math.round((base64Data.length * 3) / 4),
      kind: 'image',
      base64Data,
      previewUrl: dataUrl,
    };

    onCaptureToChat(att, promptDraft.trim() || 'Analyze this screen capture.', visionMode);
    onClose();
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="JARVIS Live Vision"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-sky-400/45 bg-white dark:bg-[#061121] shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-sky-400/25 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center">
              <Eye className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                JARVIS Live Vision
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-sky-300/80">
                Visual screen assistance · Browser preview &amp; Android-ready bridge
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Live Vision"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3.5 text-xs sm:text-sm">
          {/* Operating Mode Toggle */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setVisionMode('ondemand')}
              className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition min-h-[42px] ${
                visionMode === 'ondemand'
                  ? 'border-sky-400 bg-sky-500/20 text-sky-700 dark:text-white'
                  : 'border-slate-300 dark:border-white/15 text-slate-600 dark:text-slate-300'
              }`}
            >
              On-Demand Analysis
            </button>
            <button
              type="button"
              onClick={() => setVisionMode('continuous')}
              className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition min-h-[42px] ${
                visionMode === 'continuous'
                  ? 'border-sky-400 bg-sky-500/20 text-sky-700 dark:text-white'
                  : 'border-slate-300 dark:border-white/15 text-slate-600 dark:text-slate-300'
              }`}
            >
              Continuous Preview
            </button>
          </div>

          {/* Preview Video Frame */}
          <div className="rounded-xl border border-slate-200 dark:border-sky-400/25 bg-slate-950 overflow-hidden min-h-[160px] flex items-center justify-center relative">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className={`w-full max-h-56 object-contain ${streamActive ? 'block' : 'hidden'}`}
            />
            {!streamActive && (
              <div className="p-4 text-center space-y-2 text-xs text-slate-400">
                <Monitor className="w-8 h-8 text-sky-400/70 mx-auto" />
                <p>
                  Start a desktop browser screen share preview or attach a screenshot for immediate Gemini 4 Hydrogen visual analysis.
                </p>
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-200 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-500 dark:text-slate-300">
              Visual Question for JARVIS
            </label>
            <input
              type="text"
              value={promptDraft}
              onChange={(e) => setPromptDraft(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0b1b34] px-3 py-2 text-xs text-slate-900 dark:text-white min-h-[40px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {!streamActive ? (
              <button
                type="button"
                onClick={() => void startBrowserScreenPreview()}
                className="px-4 py-2.5 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-500 min-h-[44px] flex items-center justify-center gap-2"
              >
                <Camera className="w-4 h-4" />
                <span>Start Screen Share Preview</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={captureFrameAndSend}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 min-h-[44px] flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>Analyze Current Frame</span>
              </button>
            )}

            {streamActive ? (
              <button
                type="button"
                onClick={stopDisplayCapture}
                className="px-4 py-2.5 rounded-xl border border-rose-500/40 bg-rose-500/15 text-rose-500 text-xs font-semibold min-h-[44px] flex items-center justify-center gap-2"
              >
                <Square className="w-4 h-4 fill-current" />
                <span>Stop Screen Share</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onPickScreenshot();
                }}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-sky-400/35 text-slate-700 dark:text-sky-200 text-xs font-semibold hover:bg-sky-500/10 min-h-[44px] flex items-center justify-center gap-2"
              >
                <Upload className="w-4 h-4" />
                <span>Upload Screenshot / Photo</span>
              </button>
            )}
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            Note: Cross-app Android OS screen reading and UI interaction require a standalone Android APK using <code className="font-mono">MediaProjection</code> &amp; <code className="font-mono">AccessibilityService</code>. In browser preview, desktop display capture or screenshot uploads are used honestly.
          </p>
        </div>
      </div>
    </div>
  );
};
