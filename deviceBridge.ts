import { triggerFileDownload } from './exporter';
import { processUploadedFile } from './fileProcessor';
import type { Attachment, CalendarEvent } from '../types';

export interface DeviceCapabilityMatrix {
  notificationsSupported: boolean;
  notificationPermission: NotificationPermission | 'unsupported';
  filePickerSupported: boolean;
  directoryPickerSupported: boolean;
  clipboardSupported: boolean;
  webShareSupported: boolean;
  speechRecognitionSupported: boolean;
  speechSynthesisSupported: boolean;
  isStandalonePWA: boolean;
  isAndroidDevice: boolean;
  sandboxRestrictions: string[];
}

interface PickerWindow extends Window {
  showOpenFilePicker?: (opts?: { multiple?: boolean }) => Promise<Array<{ getFile: () => Promise<File> }>>;
  showDirectoryPicker?: () => Promise<{
    name: string;
    values: () => AsyncIterable<{ kind: 'file' | 'directory'; name: string; getFile?: () => Promise<File> }>;
  }>;
  SpeechRecognition?: unknown;
  webkitSpeechRecognition?: unknown;
}

export function getDeviceCapabilities(): DeviceCapabilityMatrix {
  const w = (typeof window !== 'undefined' ? window : {}) as PickerWindow;
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;

  const notificationsSupported = typeof window !== 'undefined' && 'Notification' in window;
  const notificationPermission: NotificationPermission | 'unsupported' = notificationsSupported
    ? Notification.permission
    : 'unsupported';

  return {
    notificationsSupported,
    notificationPermission,
    filePickerSupported: typeof document !== 'undefined',
    directoryPickerSupported: typeof w.showDirectoryPicker === 'function',
    clipboardSupported: Boolean(nav?.clipboard?.writeText),
    webShareSupported: Boolean(nav && 'share' in nav),
    speechRecognitionSupported: Boolean(w.SpeechRecognition || w.webkitSpeechRecognition),
    speechSynthesisSupported: typeof window !== 'undefined' && 'speechSynthesis' in window,
    isStandalonePWA:
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(display-mode: standalone)').matches),
    isAndroidDevice: Boolean(nav?.userAgent && /android/i.test(nav.userAgent)),
    sandboxRestrictions: [
      'Cannot run background jobs when the browser or PWA is completely closed.',
      'Cannot silently send SMS, place phone calls, or control other Android apps.',
      'Cannot access local files or directories without an explicit user picker prompt.',
      'Google Calendar, Google Tasks, and Google Drive external sync are disabled.',
    ],
  };
}

export function validateExternalUrl(rawUrl: string): { valid: boolean; normalized?: string; error?: string } {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, error: 'Only http:// and https:// links are allowed.' };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, error: 'Invalid URL format.' };
  }
}

/**
 * Opens an authorized external URL via anchor navigation (avoids blocked window.open popups).
 */
export function openAuthorizedUrl(rawUrl: string): { ok: boolean; url?: string; error?: string } {
  const check = validateExternalUrl(rawUrl);
  if (!check.valid || !check.normalized) {
    return { ok: false, error: check.error };
  }
  const anchor = document.createElement('a');
  anchor.href = check.normalized;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  return { ok: true, url: check.normalized };
}

export async function pickLocalFilesWithPermission(): Promise<{
  ok: boolean;
  attachments: Attachment[];
  error?: string;
}> {
  const w = window as PickerWindow;
  try {
    const files: File[] = [];
    if (typeof w.showOpenFilePicker === 'function') {
      const handles = await w.showOpenFilePicker({ multiple: true });
      for (const h of handles) {
        files.push(await h.getFile());
      }
    } else {
      const picked = await new Promise<File[]>((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.multiple = true;
        input.accept =
          '.pdf,.docx,.csv,.txt,.md,.markdown,.json,.js,.ts,.tsx,.jsx,.py,.html,.css,.sql,.png,.jpg,.jpeg,.webp,.gif,.mp3,.wav,.webm,.ogg,.m4a';
        input.onchange = () => resolve(Array.from(input.files ?? []));
        input.click();
      });
      files.push(...picked);
    }

    if (files.length === 0) {
      return { ok: false, attachments: [], error: 'File selection cancelled.' };
    }

    const attachments: Attachment[] = [];
    for (const file of files) {
      attachments.push(await processUploadedFile(file));
    }
    return { ok: true, attachments };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'File picker failed or cancelled.';
    return { ok: false, attachments: [], error: msg };
  }
}

export async function inspectApprovedDirectory(): Promise<{
  ok: boolean;
  directoryName?: string;
  entries?: Array<{ name: string; kind: 'file' | 'directory'; size?: number }>;
  error?: string;
}> {
  const w = window as PickerWindow;
  if (typeof w.showDirectoryPicker !== 'function') {
    return {
      ok: false,
      error:
        'Folder Picker (File System Access API) is not supported in this browser or mobile WebView. Use individual file selection instead.',
    };
  }
  try {
    const dir = await w.showDirectoryPicker();
    const entries: Array<{ name: string; kind: 'file' | 'directory'; size?: number }> = [];
    for await (const entry of dir.values()) {
      let size: number | undefined;
      if (entry.kind === 'file' && entry.getFile) {
        try {
          const f = await entry.getFile();
          size = f.size;
        } catch {
          size = undefined;
        }
      }
      entries.push({ name: entry.name, kind: entry.kind, size });
      if (entries.length >= 100) break;
    }
    entries.sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
    return { ok: true, directoryName: dir.name, entries };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Directory inspection cancelled or blocked.',
    };
  }
}

export async function copyTextWithPermission(text: string): Promise<{ ok: boolean; error?: string }> {
  try {
    if (!navigator.clipboard?.writeText) {
      return { ok: false, error: 'Clipboard write API is unavailable in this browser context.' };
    }
    await navigator.clipboard.writeText(text);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Clipboard permission denied.' };
  }
}

export async function shareContentViaDevice(
  title: string,
  text: string
): Promise<{ ok: boolean; method: 'web_share' | 'clipboard' | 'none'; error?: string }> {
  if (typeof navigator !== 'undefined' && 'share' in navigator) {
    try {
      await navigator.share({ title, text });
      return { ok: true, method: 'web_share' };
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        return { ok: false, method: 'none', error: 'Share cancelled.' };
      }
    }
  }
  const copied = await copyTextWithPermission(`${title}\n\n${text}`);
  if (copied.ok) {
    return { ok: true, method: 'clipboard' };
  }
  return { ok: false, method: 'none', error: copied.error || 'Share is unavailable.' };
}

export async function requestNotificationAccess(): Promise<{
  granted: boolean;
  permission: NotificationPermission | 'unsupported';
}> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { granted: false, permission: 'unsupported' };
  }
  if (Notification.permission === 'granted') {
    return { granted: true, permission: 'granted' };
  }
  const result = await Notification.requestPermission();
  return { granted: result === 'granted', permission: result };
}

export function triggerDeviceNotification(title: string, body: string): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  try {
    new Notification(title, { body, tag: `jarvis_zero_${Date.now()}` });
    return true;
  } catch {
    return false;
  }
}

// ==========================================
// Calendar Conflict & Free-Slot Helpers
// ==========================================

export function findCalendarConflicts(
  events: CalendarEvent[],
  startAt: number,
  endAt: number,
  ignoreEventId?: string
): CalendarEvent[] {
  return events.filter((ev) => {
    if (ignoreEventId && ev.id === ignoreEventId) return false;
    return ev.startAt < endAt && ev.endAt > startAt;
  });
}

export function suggestFreeSlotsForDate(
  events: CalendarEvent[],
  targetTimestamp: number,
  durationMinutes = 60
): Array<{ startAt: number; endAt: number; label: string }> {
  const base = new Date(targetTimestamp);
  const dayStart = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 8, 0, 0, 0).getTime();
  const dayEnd = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 20, 0, 0, 0).getTime();
  const durationMs = Math.max(15, durationMinutes) * 60 * 1000;

  const dayEvents = events
    .filter((ev) => ev.endAt > dayStart && ev.startAt < dayEnd)
    .sort((a, b) => a.startAt - b.startAt);

  const slots: Array<{ startAt: number; endAt: number; label: string }> = [];
  let cursor = dayStart;

  const pushSlot = (from: number, to: number) => {
    if (to - from < durationMs) return;
    const slotEnd = from + durationMs;
    const fmt = (ts: number) =>
      new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    slots.push({
      startAt: from,
      endAt: slotEnd,
      label: `${fmt(from)} – ${fmt(slotEnd)}`,
    });
  };

  for (const ev of dayEvents) {
    if (ev.startAt > cursor) {
      let gapCursor = cursor;
      while (gapCursor + durationMs <= Math.min(ev.startAt, dayEnd) && slots.length < 4) {
        pushSlot(gapCursor, ev.startAt);
        gapCursor += durationMs;
      }
    }
    cursor = Math.max(cursor, ev.endAt);
    if (slots.length >= 4) break;
  }

  while (cursor + durationMs <= dayEnd && slots.length < 4) {
    pushSlot(cursor, dayEnd);
    cursor += durationMs;
  }

  return slots;
}

function formatIcsDate(ts: number): string {
  return new Date(ts).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export function exportCalendarEventsAsIcs(events: CalendarEvent[]): void {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//JARVIS ZERO//Personal Productivity Centre//EN',
    'CALSCALE:GREGORIAN',
  ];

  for (const ev of events) {
    const safeTitle = ev.title.replace(/\r?\n/g, ' ');
    const safeDesc = (ev.description || '').replace(/\r?\n/g, '\\n');
    const safeLoc = (ev.location || '').replace(/\r?\n/g, ' ');
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${ev.id}@jarvis-zero.local`);
    lines.push(`DTSTAMP:${formatIcsDate(ev.updatedAt || Date.now())}`);
    lines.push(`DTSTART:${formatIcsDate(ev.startAt)}`);
    lines.push(`DTEND:${formatIcsDate(ev.endAt)}`);
    lines.push(`SUMMARY:${safeTitle}`);
    if (safeDesc) lines.push(`DESCRIPTION:${safeDesc}`);
    if (safeLoc) lines.push(`LOCATION:${safeLoc}`);
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  triggerFileDownload(blob, `jarvis_zero_calendar_${new Date().toISOString().slice(0, 10)}.ics`);
}
