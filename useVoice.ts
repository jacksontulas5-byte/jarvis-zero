import { useCallback, useEffect, useRef, useState } from 'react';
import { synthesizeVoiceAudio, transcribeAudioFile } from '../services/aiClient';
import type {
  GeminiVoiceName,
  MicPermissionStatus,
  VoiceEngineState,
  VoiceOutputEngine,
} from '../types';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

const WAVEFORM_BARS = 20;
const EMPTY_WAVEFORM = Array.from({ length: WAVEFORM_BARS }, () => 0);

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function cleanTextForSpeech(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' Code snippet omitted for speech. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/[^\s)]+/g, 'link')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^[-*+]\s+/gm, '')
    .replace(/\|/g, ' ')
    .replace(/[*_~>#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitSpeechChunks(text: string, maxLen = 240): string[] {
  if (text.length <= maxLen) return [text];
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) || [text];
  const chunks: string[] = [];
  let current = '';
  for (const s of sentences) {
    if ((current + s).length > maxLen && current.trim()) {
      chunks.push(current.trim());
      current = s;
    } else {
      current += s;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks.length > 0 ? chunks : [text];
}

function extractSpeakableSentences(rawBuffer: string): { ready: string[]; rest: string } {
  const fenceCount = (rawBuffer.match(/```/g) || []).length;
  if (fenceCount % 2 === 1) {
    // Wait until code block closes before splitting partial code lines
    return { ready: [], rest: rawBuffer };
  }

  const ready: string[] = [];
  let remaining = rawBuffer;

  while (true) {
    const match = remaining.match(/^([\s\S]*?(?:[.!?]["')\]*]*|\n{2,}))(?:\s+|$)([\s\S]*)$/);
    if (!match) break;
    const candidateRaw = match[1];
    const tail = match[2] ?? '';
    // Keep scanning if tail is empty and it didn't end with double newline (wait for space/EOS or next sentence)
    if (!tail && !/\n{2,}$/.test(candidateRaw)) {
      break;
    }
    const cleaned = cleanTextForSpeech(candidateRaw);
    if (cleaned.length < 10 && tail.length > 0) {
      // Merge tiny prefixes like "1." or "Dr." with the next chunk
      break;
    }
    if (cleaned) {
      for (const piece of splitSpeechChunks(cleaned, 240)) {
        ready.push(piece);
      }
    }
    remaining = tail;
  }

  return { ready, rest: remaining };
}

function playActivationTone(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.09);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.14);
    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 220);
  } catch {
    // Audio feedback cue is optional
  }
}

export interface UseVoiceOptions {
  voiceEnabled: boolean;
  sttLang: string;
  ttsRate: number;
  ttsVoiceURI: string;
  voiceEngine: VoiceOutputEngine;
  voiceGeminiName: GeminiVoiceName;
  wakeWordEnabled: boolean;
  wakeWordAllowedNow: boolean;
  interruptOnSpeak: boolean;
  isProcessing: boolean;
  onTranscriptFinal: (text: string) => void;
  onTranscriptInterim?: (text: string) => void;
  onWakePhraseDetected?: (inlineCommand?: string) => void;
  onSpeechFinishedNatural?: () => void;
}

export function useVoice(options: UseVoiceOptions) {
  const [isListening, setIsListening] = useState(false);
  const [isWakeListening, setIsWakeListening] = useState(false);
  const [isTranscribingFallback, setIsTranscribingFallback] = useState(false);
  const [sttError, setSttError] = useState<string | null>(null);
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [micPermission, setMicPermission] = useState<MicPermissionStatus>('unknown');
  const [waveformLevels, setWaveformLevels] = useState<number[]>(EMPTY_WAVEFORM);
  const [lastWakeEventAt, setLastWakeEventAt] = useState<number | null>(null);

  const optionsRef = useRef(options);
  optionsRef.current = options;

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const wakeRecognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const wakeRestartTimerRef = useRef<number | null>(null);

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRafRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  const ttsAbortRef = useRef<AbortController | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const speechTokenRef = useRef(0);
  const naturalSpeechExpectedRef = useRef(false);

  const streamQueueRef = useRef<string[]>([]);
  const streamRawBufferRef = useRef<string>('');
  const streamEndedRef = useRef<boolean>(true);
  const streamPlaybackActiveRef = useRef<boolean>(false);
  const streamMessageIdRef = useRef<string | null>(null);
  const geminiPrefetchRef = useRef<
    Map<string, Promise<Awaited<ReturnType<typeof synthesizeVoiceAudio>>>>
  >(new Map());

  const hasWebSpeech = Boolean(getSpeechRecognitionCtor());
  const hasMediaRecorder =
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined';

  const sttMode: 'web_speech' | 'fallback_recorder' | 'unsupported' = hasWebSpeech
    ? 'web_speech'
    : hasMediaRecorder
      ? 'fallback_recorder'
      : 'unsupported';

  const sttSupported = sttMode !== 'unsupported';
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  // Query live browser microphone permission state cleanly
  const refreshMicPermission = useCallback(async (): Promise<MicPermissionStatus> => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicPermission('unsupported');
      return 'unsupported';
    }
    try {
      if (navigator.permissions?.query) {
        const status = await navigator.permissions.query({
          name: 'microphone' as PermissionName,
        });
        const mapped: MicPermissionStatus =
          status.state === 'granted'
            ? 'granted'
            : status.state === 'denied'
              ? 'denied'
              : 'prompt';
        setMicPermission(mapped);
        status.onchange = () => {
          const next: MicPermissionStatus =
            status.state === 'granted'
              ? 'granted'
              : status.state === 'denied'
                ? 'denied'
                : 'prompt';
          setMicPermission(next);
        };
        return mapped;
      }
    } catch {
      // Safari / older WebViews throw for permissions.query('microphone')
    }
    return micPermission;
  }, [micPermission]);

  useEffect(() => {
    void refreshMicPermission();
  }, [refreshMicPermission]);

  const requestMicrophonePermission = useCallback(async (): Promise<boolean> => {
    setSttError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicPermission('unsupported');
      setSttError('Microphone capture is not supported in this browser environment.');
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      for (const track of stream.getTracks()) {
        track.stop();
      }
      setMicPermission('granted');
      return true;
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setMicPermission('denied');
        setSttError(
          'Microphone permission was denied. Allow microphone access in your browser site settings and retry.'
        );
      } else {
        setSttError(err instanceof Error ? err.message : 'Unable to access microphone.');
      }
      return false;
    }
  }, []);

  // Load browser SpeechSynthesis voices
  useEffect(() => {
    if (!ttsSupported) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) setVoices(list);
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [ttsSupported]);

  // Guaranteed cleanup of MediaStream & AnalyserNode
  const cleanupAudioVisualStream = useCallback(() => {
    if (analyserRafRef.current !== null) {
      cancelAnimationFrame(analyserRafRef.current);
      analyserRafRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        void audioCtxRef.current.close();
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      mediaStreamRef.current = null;
    }
    setWaveformLevels(EMPTY_WAVEFORM);
  }, []);

  const startWaveformAnalyser = useCallback(
    async (): Promise<MediaStream | null> => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        return null;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        setMicPermission('granted');

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          analyser.smoothingTimeConstant = 0.72;
          src.connect(analyser);

          const bins = new Uint8Array(analyser.frequencyBinCount);
          const sample = () => {
            if (!audioCtxRef.current) return;
            analyser.getByteFrequencyData(bins);
            const bars: number[] = [];
            for (let i = 0; i < WAVEFORM_BARS; i++) {
              const idx = Math.min(bins.length - 1, Math.floor((i / WAVEFORM_BARS) * bins.length));
              bars.push(Math.min(1, bins[idx] / 210));
            }
            setWaveformLevels(bars);
            analyserRafRef.current = requestAnimationFrame(sample);
          };
          analyserRafRef.current = requestAnimationFrame(sample);
        }
        return stream;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'NotAllowedError') {
          setMicPermission('denied');
        }
        return null;
      }
    },
    []
  );

  // Cleanly stop any active TTS playback (marks as interrupted so continuous loop does NOT restart automatically)
  const stopSpeaking = useCallback(() => {
    speechTokenRef.current += 1;
    naturalSpeechExpectedRef.current = false;
    streamQueueRef.current = [];
    streamRawBufferRef.current = '';
    streamEndedRef.current = true;
    streamPlaybackActiveRef.current = false;
    streamMessageIdRef.current = null;
    geminiPrefetchRef.current.clear();

    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    if (audioElRef.current) {
      try {
        audioElRef.current.pause();
        audioElRef.current.src = '';
      } catch {
        // ignore
      }
      audioElRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (ttsSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setIsSpeaking(false);
    setSpeakingMessageId(null);
  }, [ttsSupported]);

  // Speak using browser SpeechSynthesis with sentence chunking for Chrome reliability
  const speakViaBrowser = useCallback(
    (cleanText: string, messageId: string | undefined, token: number) => {
      if (!ttsSupported) {
        setIsSpeaking(false);
        setSpeakingMessageId(null);
        return;
      }

      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }

      const chunks = splitSpeechChunks(cleanText, 240);
      const rate = Math.max(0.6, Math.min(1.6, optionsRef.current.ttsRate || 1.0));
      const matchedVoice = optionsRef.current.ttsVoiceURI
        ? voices.find((v) => v.voiceURI === optionsRef.current.ttsVoiceURI)
        : undefined;

      setIsSpeaking(true);
      setSpeakingMessageId(messageId ?? null);

      const speakChunk = (idx: number) => {
        if (speechTokenRef.current !== token) return;
        if (idx >= chunks.length) {
          setIsSpeaking(false);
          setSpeakingMessageId(null);
          if (naturalSpeechExpectedRef.current) {
            naturalSpeechExpectedRef.current = false;
            optionsRef.current.onSpeechFinishedNatural?.();
          }
          return;
        }

        const utterance = new SpeechSynthesisUtterance(chunks[idx]);
        utterance.rate = rate;
        if (matchedVoice) utterance.voice = matchedVoice;
        utterance.onend = () => {
          if (speechTokenRef.current !== token) return;
          speakChunk(idx + 1);
        };
        utterance.onerror = () => {
          if (speechTokenRef.current !== token) return;
          naturalSpeechExpectedRef.current = false;
          setIsSpeaking(false);
          setSpeakingMessageId(null);
        };

        window.speechSynthesis.speak(utterance);
      };

      speakChunk(0);
    },
    [ttsSupported, voices]
  );

  const speak = useCallback(
    async (text: string, messageId?: string) => {
      if (!optionsRef.current.voiceEnabled) return;
      const clean = cleanTextForSpeech(text);
      if (!clean) return;

      stopSpeaking();
      const token = speechTokenRef.current;
      naturalSpeechExpectedRef.current = true;
      setTtsNotice(null);

      // Pause active listening while JARVIS speaks to prevent self-triggering
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        setIsListening(false);
        cleanupAudioVisualStream();
      }

      if (optionsRef.current.voiceEngine === 'gemini_tts') {
        const abortCtrl = new AbortController();
        ttsAbortRef.current = abortCtrl;
        setIsSpeaking(true);
        setSpeakingMessageId(messageId ?? null);

        const res = await synthesizeVoiceAudio(
          { text: clean, voiceName: optionsRef.current.voiceGeminiName },
          abortCtrl.signal
        );

        if (speechTokenRef.current !== token || abortCtrl.signal.aborted) {
          return;
        }

        if (res.ok && res.audioBase64) {
          try {
            const binary = atob(res.audioBase64);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
              bytes[i] = binary.charCodeAt(i);
            }
            const blob = new Blob([bytes], { type: res.mimeType || 'audio/wav' });
            const url = URL.createObjectURL(blob);
            audioUrlRef.current = url;
            const audio = new Audio(url);
            audio.playbackRate = Math.max(0.65, Math.min(1.6, optionsRef.current.ttsRate || 1.0));
            audioElRef.current = audio;

            audio.onended = () => {
              if (speechTokenRef.current !== token) return;
              if (audioUrlRef.current) {
                URL.revokeObjectURL(audioUrlRef.current);
                audioUrlRef.current = null;
              }
              audioElRef.current = null;
              setIsSpeaking(false);
              setSpeakingMessageId(null);
              if (naturalSpeechExpectedRef.current) {
                naturalSpeechExpectedRef.current = false;
                optionsRef.current.onSpeechFinishedNatural?.();
              }
            };
            audio.onerror = () => {
              if (speechTokenRef.current !== token) return;
              setTtsNotice('Neural audio playback failed; switched to system speech.');
              speakViaBrowser(clean, messageId, token);
            };
            await audio.play();
            return;
          } catch {
            // Fall through to browser speechSynthesis
          }
        } else {
          setTtsNotice(
            res.error
              ? `Neural voice unavailable (${res.error}); using system speech.`
              : 'Switched to system speech.'
          );
        }
      }

      speakViaBrowser(clean, messageId, token);
    },
    [cleanupAudioVisualStream, speakViaBrowser, stopSpeaking]
  );

  const playOneBrowserChunk = useCallback(
    (chunkText: string, token: number): Promise<void> => {
      return new Promise((resolve) => {
        if (!ttsSupported || speechTokenRef.current !== token) {
          resolve();
          return;
        }
        const rate = Math.max(0.6, Math.min(1.6, optionsRef.current.ttsRate || 1.0));
        const matchedVoice = optionsRef.current.ttsVoiceURI
          ? voices.find((v) => v.voiceURI === optionsRef.current.ttsVoiceURI)
          : undefined;

        const utterance = new SpeechSynthesisUtterance(chunkText);
        utterance.rate = rate;
        if (matchedVoice) utterance.voice = matchedVoice;
        utterance.onend = () => resolve();
        utterance.onerror = () => resolve();
        window.speechSynthesis.speak(utterance);
      });
    },
    [ttsSupported, voices]
  );

  const playOneGeminiChunk = useCallback(
    async (chunkText: string, token: number): Promise<boolean> => {
      if (speechTokenRef.current !== token) return false;
      const abortCtrl = ttsAbortRef.current ?? new AbortController();
      ttsAbortRef.current = abortCtrl;

      const cacheKey = `${optionsRef.current.voiceGeminiName}::${chunkText}`;
      const cachedPromise = geminiPrefetchRef.current.get(cacheKey);
      const resPromise =
        cachedPromise ??
        synthesizeVoiceAudio(
          { text: chunkText, voiceName: optionsRef.current.voiceGeminiName },
          abortCtrl.signal
        );
      geminiPrefetchRef.current.delete(cacheKey);

      const res = await resPromise;
      if (speechTokenRef.current !== token || abortCtrl.signal.aborted) {
        return false;
      }

      if (!res.ok || !res.audioBase64) {
        setTtsNotice(
          res.error
            ? `Neural voice unavailable (${res.error}); using system speech.`
            : 'Switched to system speech.'
        );
        return false;
      }

      try {
        const binary = atob(res.audioBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: res.mimeType || 'audio/wav' });
        const url = URL.createObjectURL(blob);
        audioUrlRef.current = url;
        const audio = new Audio(url);
        audio.playbackRate = Math.max(0.65, Math.min(1.6, optionsRef.current.ttsRate || 1.0));
        audioElRef.current = audio;

        await new Promise<void>((resolve) => {
          const done = () => {
            if (audioUrlRef.current === url) {
              URL.revokeObjectURL(url);
              audioUrlRef.current = null;
            }
            if (audioElRef.current === audio) {
              audioElRef.current = null;
            }
            resolve();
          };
          audio.onended = done;
          audio.onerror = done;
          void audio.play().catch(done);
        });
        return speechTokenRef.current === token;
      } catch {
        return false;
      }
    },
    []
  );

  const pumpStreamingPlayback = useCallback(
    async (token: number) => {
      if (streamPlaybackActiveRef.current || speechTokenRef.current !== token) return;
      streamPlaybackActiveRef.current = true;

      try {
        while (speechTokenRef.current === token) {
          const nextChunk = streamQueueRef.current.shift();
          if (!nextChunk) {
            if (streamEndedRef.current) {
              setIsSpeaking(false);
              setSpeakingMessageId(null);
              if (naturalSpeechExpectedRef.current) {
                naturalSpeechExpectedRef.current = false;
                optionsRef.current.onSpeechFinishedNatural?.();
              }
            }
            return;
          }

          setIsSpeaking(true);
          setSpeakingMessageId(streamMessageIdRef.current);

          if (optionsRef.current.voiceEngine === 'gemini_tts') {
            const lookahead = streamQueueRef.current[0];
            if (lookahead && ttsAbortRef.current) {
              const key = `${optionsRef.current.voiceGeminiName}::${lookahead}`;
              if (!geminiPrefetchRef.current.has(key)) {
                geminiPrefetchRef.current.set(
                  key,
                  synthesizeVoiceAudio(
                    { text: lookahead, voiceName: optionsRef.current.voiceGeminiName },
                    ttsAbortRef.current.signal
                  )
                );
              }
            }

            const playedNeural = await playOneGeminiChunk(nextChunk, token);
            if (speechTokenRef.current !== token) return;
            if (!playedNeural) {
              await playOneBrowserChunk(nextChunk, token);
            }
          } else {
            await playOneBrowserChunk(nextChunk, token);
          }
        }
      } finally {
        streamPlaybackActiveRef.current = false;
        if (
          speechTokenRef.current === token &&
          streamQueueRef.current.length > 0 &&
          !streamPlaybackActiveRef.current
        ) {
          void pumpStreamingPlayback(token);
        }
      }
    },
    [playOneBrowserChunk, playOneGeminiChunk]
  );

  const beginStreamingSpeech = useCallback(
    (messageId: string) => {
      if (!optionsRef.current.voiceEnabled) return;
      stopSpeaking();
      const token = speechTokenRef.current;
      naturalSpeechExpectedRef.current = true;
      streamEndedRef.current = false;
      streamRawBufferRef.current = '';
      streamQueueRef.current = [];
      streamMessageIdRef.current = messageId;
      geminiPrefetchRef.current.clear();
      ttsAbortRef.current = new AbortController();
      setTtsNotice(null);

      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        setIsListening(false);
        cleanupAudioVisualStream();
      }

      if (ttsSupported) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
      void token;
    },
    [cleanupAudioVisualStream, stopSpeaking, ttsSupported]
  );

  const pushStreamingSpeechDelta = useCallback(
    (delta: string, messageId: string) => {
      if (!optionsRef.current.voiceEnabled) return;
      if (streamMessageIdRef.current !== messageId || streamEndedRef.current) return;

      streamRawBufferRef.current += delta;
      const { ready, rest } = extractSpeakableSentences(streamRawBufferRef.current);
      if (ready.length > 0) {
        streamRawBufferRef.current = rest;
        streamQueueRef.current.push(...ready);
        void pumpStreamingPlayback(speechTokenRef.current);
      }
    },
    [pumpStreamingPlayback]
  );

  const finishStreamingSpeech = useCallback(
    (fullText: string, messageId: string) => {
      if (!optionsRef.current.voiceEnabled) return;
      if (streamMessageIdRef.current !== messageId) {
        if (fullText.trim()) {
          void speak(fullText, messageId);
        }
        return;
      }

      streamEndedRef.current = true;
      const tailClean = cleanTextForSpeech(streamRawBufferRef.current);
      streamRawBufferRef.current = '';
      if (tailClean) {
        streamQueueRef.current.push(...splitSpeechChunks(tailClean, 240));
      }

      if (streamQueueRef.current.length === 0 && !streamPlaybackActiveRef.current) {
        setIsSpeaking(false);
        setSpeakingMessageId(null);
        if (naturalSpeechExpectedRef.current) {
          naturalSpeechExpectedRef.current = false;
          optionsRef.current.onSpeechFinishedNatural?.();
        }
        return;
      }

      void pumpStreamingPlayback(speechTokenRef.current);
    },
    [pumpStreamingPlayback, speak]
  );

  // Stop active listening (handles both Web Speech and MediaRecorder fallback)
  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    } else {
      cleanupAudioVisualStream();
    }
    setIsListening(false);
    optionsRef.current.onTranscriptInterim?.('');
  }, [cleanupAudioVisualStream]);

  // Stop wake-word background loop
  const stopWakeListener = useCallback(() => {
    if (wakeRestartTimerRef.current !== null) {
      window.clearTimeout(wakeRestartTimerRef.current);
      wakeRestartTimerRef.current = null;
    }
    if (wakeRecognitionRef.current) {
      try {
        wakeRecognitionRef.current.abort();
      } catch {
        // ignore
      }
      wakeRecognitionRef.current = null;
    }
    setIsWakeListening(false);
  }, []);

  // Start command listening
  const startListening = useCallback(async () => {
    setSttError(null);
    if (!optionsRef.current.voiceEnabled) {
      setSttError('Voice interaction is currently disabled in the Voice Control Centre.');
      return;
    }

    if (optionsRef.current.interruptOnSpeak && isSpeaking) {
      stopSpeaking();
    }

    stopWakeListener();

    // MediaRecorder -> Gemini Transcribe fallback path when Web Speech API isn't available
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      if (!hasMediaRecorder) {
        setSttError('Voice capture is unsupported in this browser.');
        return;
      }
      const stream = await startWaveformAnalyser();
      if (!stream) {
        setSttError(
          'Unable to access microphone. Check browser permissions to record your voice message.'
        );
        return;
      }

      try {
        recordedChunksRef.current = [];
        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            recordedChunksRef.current.push(ev.data);
          }
        };

        recorder.onstop = async () => {
          const chunks = [...recordedChunksRef.current];
          recordedChunksRef.current = [];
          mediaRecorderRef.current = null;
          cleanupAudioVisualStream();
          setIsListening(false);

          if (chunks.length === 0) return;
          const mimeType = recorder.mimeType || 'audio/webm';
          const blob = new Blob(chunks, { type: mimeType });
          if (blob.size < 600) return;

          setIsTranscribingFallback(true);
          try {
            const dataUrl = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result || ''));
              reader.onerror = () => reject(new Error('Failed to encode audio clip.'));
              reader.readAsDataURL(blob);
            });
            const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
            const tr = await transcribeAudioFile({
              base64Data,
              mimeType,
              fileName: 'voice-input.webm',
            });
            if (tr.ok && tr.transcript && !tr.transcript.includes('[No speech detected')) {
              optionsRef.current.onTranscriptFinal(tr.transcript.trim());
            } else if (!tr.ok) {
              setSttError(tr.error || 'Failed to transcribe recorded audio.');
            }
          } catch (err) {
            setSttError(err instanceof Error ? err.message : 'Transcription error.');
          } finally {
            setIsTranscribingFallback(false);
          }
        };

        recorder.start();
        setIsListening(true);
      } catch (err) {
        cleanupAudioVisualStream();
        setSttError(err instanceof Error ? err.message : 'Could not start audio recorder.');
      }
      return;
    }

    // Primary Web Speech API path (+ non-blocking AnalyserNode waveform where hardware allows concurrent stream)
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }

    // Try attaching real AudioContext analyser stream cleanly; if browser blocks concurrent mic streams, still run SpeechRecognition cleanly
    void startWaveformAnalyser();

    const recognition = new Ctor();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = optionsRef.current.sttLang || 'en-US';

    recognition.onresult = (event) => {
      let interim = '';
      let finalChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const transcript = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalChunk += transcript + ' ';
        } else {
          interim += transcript;
        }
      }
      if (interim) {
        optionsRef.current.onTranscriptInterim?.(interim.trim());
        // If browser hardware couldn't open concurrent AnalyserNode stream, provide subtle speech-reactive pulse tied strictly to live interim transcript updates
        if (!audioCtxRef.current) {
          setWaveformLevels(
            Array.from({ length: WAVEFORM_BARS }, (_, idx) =>
              Math.min(1, 0.25 + ((Math.sin(Date.now() / 90 + idx) + 1) * 0.28))
            )
          );
        }
      }
      if (finalChunk.trim()) {
        optionsRef.current.onTranscriptFinal(finalChunk.trim());
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setMicPermission('denied');
        setSttError('Microphone access was denied. Enable microphone permission in your browser settings.');
      } else if (event.error !== 'aborted' && event.error !== 'no-speech') {
        setSttError(`Voice input error: ${event.error}`);
      }
      cleanupAudioVisualStream();
      setIsListening(false);
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      cleanupAudioVisualStream();
      setIsListening(false);
      optionsRef.current.onTranscriptInterim?.('');
    };

    try {
      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch (err) {
      cleanupAudioVisualStream();
      setSttError(err instanceof Error ? err.message : 'Unable to start microphone.');
      setIsListening(false);
    }
  }, [
    cleanupAudioVisualStream,
    hasMediaRecorder,
    isSpeaking,
    startWaveformAnalyser,
    stopSpeaking,
    stopWakeListener,
  ]);

  // Foreground-only opt-in "Hey JARVIS" wake-word listener
  useEffect(() => {
    const shouldRunWake =
      options.voiceEnabled &&
      options.wakeWordEnabled &&
      options.wakeWordAllowedNow &&
      hasWebSpeech &&
      micPermission !== 'denied' &&
      !isListening &&
      !isSpeaking &&
      !options.isProcessing;

    if (!shouldRunWake) {
      stopWakeListener();
      return;
    }

    let cancelled = false;

    const startWakeCycle = () => {
      if (cancelled) return;
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) return;

      const rec = new Ctor();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = optionsRef.current.sttLang || 'en-US';

      rec.onresult = (event) => {
        if (cancelled) return;
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = (res[0]?.transcript ?? '').trim();
          const match = text.match(/(?:^|\b)(?:hey|okay|ok)?\s*jarvis\b[,\s]*(.*)$/i);
          if (match) {
            const remainder = (match[1] ?? '').trim();
            if (remainder.length >= 3 && !res.isFinal) {
              // Wait briefly for user to finish speaking the inline command
              return;
            }
            cancelled = true;
            stopWakeListener();
            setLastWakeEventAt(Date.now());
            playActivationTone();

            if (remainder.length >= 2) {
              optionsRef.current.onWakePhraseDetected?.(remainder);
            } else {
              optionsRef.current.onWakePhraseDetected?.();
              window.setTimeout(() => {
                void startListening();
              }, 180);
            }
            return;
          }
        }
      };

      rec.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setMicPermission('denied');
          setSttError('Microphone permission is required for foreground "Hey JARVIS" wake detection.');
          stopWakeListener();
          return;
        }
      };

      rec.onend = () => {
        wakeRecognitionRef.current = null;
        if (cancelled) {
          setIsWakeListening(false);
          return;
        }
        wakeRestartTimerRef.current = window.setTimeout(() => {
          startWakeCycle();
        }, 550);
      };

      try {
        wakeRecognitionRef.current = rec;
        rec.start();
        setIsWakeListening(true);
      } catch {
        setIsWakeListening(false);
      }
    };

    const initialTimer = window.setTimeout(startWakeCycle, 420);

    return () => {
      cancelled = true;
      window.clearTimeout(initialTimer);
      stopWakeListener();
    };
  }, [
    hasWebSpeech,
    isListening,
    isSpeaking,
    micPermission,
    options.isProcessing,
    options.voiceEnabled,
    options.wakeWordAllowedNow,
    options.wakeWordEnabled,
    startListening,
    stopWakeListener,
  ]);

  // Clean up everything on unmount
  useEffect(() => {
    return () => {
      stopWakeListener();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      cleanupAudioVisualStream();
      stopSpeaking();
    };
  }, [cleanupAudioVisualStream, stopSpeaking, stopWakeListener]);

  const voiceState: VoiceEngineState = isSpeaking
    ? 'speaking'
    : options.isProcessing || isTranscribingFallback
      ? 'processing'
      : isListening
        ? 'listening'
        : isWakeListening
          ? 'wake_listening'
          : 'idle';

  return {
    sttSupported,
    sttMode,
    ttsSupported,
    voiceState,
    micPermission,
    refreshMicPermission,
    requestMicrophonePermission,
    isListening,
    isWakeListening,
    isTranscribingFallback,
    waveformLevels,
    lastWakeEventAt,
    sttError,
    ttsNotice,
    clearSttError: () => setSttError(null),
    clearTtsNotice: () => setTtsNotice(null),
    startListening,
    stopListening,
    isSpeaking,
    speakingMessageId,
    voices,
    speak,
    beginStreamingSpeech,
    pushStreamingSpeechDelta,
    finishStreamingSpeech,
    stopSpeaking,
  };
}
