import type { Attachment } from '../types';

const MAX_FILE_SIZE_BYTES = 12 * 1024 * 1024; // 12 MB
const MAX_IMAGE_SIZE_BYTES = 6 * 1024 * 1024; // 6 MB
const MAX_AUDIO_SIZE_BYTES = 12 * 1024 * 1024; // 12 MB

const SUPPORTED_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);
const AUDIO_EXTENSIONS = new Set(['mp3', 'wav', 'webm', 'ogg', 'm4a', 'aac', 'flac']);
const TEXT_EXTENSIONS = new Set([
  'txt',
  'md',
  'markdown',
  'json',
  'js',
  'ts',
  'tsx',
  'jsx',
  'py',
  'html',
  'css',
  'sql',
  'yaml',
  'yml',
  'xml',
  'log',
]);

function getExtension(name: string): string {
  const parts = name.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

async function extractPdfText(file: File): Promise<{ text: string; pages: number }> {
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString();
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
  const pageCount = pdf.numPages;
  const maxPages = Math.min(pageCount, 40);
  const chunks: string[] = [];

  for (let i = 1; i <= maxPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean);
    if (strings.length > 0) {
      chunks.push(`--- Page ${i} ---\n${strings.join(' ')}`);
    }
  }

  let extracted = chunks.join('\n\n').trim();
  if (!extracted) {
    extracted = '[No selectable text detected in this PDF. It may contain scanned images.]';
  } else if (pageCount > maxPages) {
    extracted += `\n\n[Truncated after ${maxPages} of ${pageCount} pages to control token usage.]`;
  }

  return { text: extracted, pages: pageCount };
}

function parseCsvStats(text: string): { rows: number; cols: number; preview: string } {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const rows = lines.length;
  const firstCols = lines[0] ? lines[0].split(',').length : 0;
  return {
    rows,
    cols: firstCols,
    preview: text.slice(0, 48000),
  };
}

export async function processUploadedFile(file: File): Promise<Attachment> {
  if (file.size === 0) {
    throw new Error(`"${file.name}" is empty (0 bytes).`);
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error(`"${file.name}" exceeds the 12 MB file size limit.`);
  }

  const ext = getExtension(file.name);
  const mime = file.type || '';
  const id = `att_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  // Images & Diagrams
  if (SUPPORTED_IMAGE_TYPES.has(mime) || ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext)) {
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      throw new Error(`Image "${file.name}" exceeds the 6 MB image limit.`);
    }
    const resolvedMime = mime.startsWith('image/') ? mime : `image/${ext === 'jpg' ? 'jpeg' : ext}`;
    const dataUrl = await readFileAsDataUrl(file);
    const base64Data = await readFileAsBase64(file);
    return {
      id,
      name: file.name,
      mimeType: resolvedMime,
      size: file.size,
      kind: 'image',
      base64Data,
      previewUrl: dataUrl,
    };
  }

  // Audio Recordings
  if (mime.startsWith('audio/') || AUDIO_EXTENSIONS.has(ext)) {
    if (file.size > MAX_AUDIO_SIZE_BYTES) {
      throw new Error(`Audio "${file.name}" exceeds the 12 MB limit.`);
    }
    const resolvedMime = mime.startsWith('audio/') ? mime : `audio/${ext === 'm4a' ? 'mp4' : ext}`;
    const dataUrl = await readFileAsDataUrl(file);
    const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : await readFileAsBase64(file);
    return {
      id,
      name: file.name,
      mimeType: resolvedMime,
      size: file.size,
      kind: 'audio',
      base64Data,
      previewUrl: dataUrl,
    };
  }

  // PDF
  if (mime === 'application/pdf' || ext === 'pdf') {
    const { text, pages } = await extractPdfText(file);
    return {
      id,
      name: file.name,
      mimeType: 'application/pdf',
      size: file.size,
      kind: 'pdf',
      extractedText: text,
      meta: { pages },
    };
  }

  // Word (.docx)
  if (
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    ext === 'docx'
  ) {
    const mammoth = await import('mammoth');
    const buffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer: buffer });
    const text = result.value.trim() || '[No text extracted from Word document.]';
    return {
      id,
      name: file.name,
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      size: file.size,
      kind: 'docx',
      extractedText: text.slice(0, 48000),
    };
  }

  // Legacy .doc notice
  if (ext === 'doc') {
    throw new Error('Legacy binary .doc files are not supported. Please convert to .docx or .pdf.');
  }

  // CSV
  if (mime === 'text/csv' || ext === 'csv') {
    const raw = await file.text();
    const { rows, cols, preview } = parseCsvStats(raw);
    return {
      id,
      name: file.name,
      mimeType: 'text/csv',
      size: file.size,
      kind: 'csv',
      extractedText: preview,
      meta: { rows, cols },
    };
  }

  // Text / Code / Markdown / JSON
  if (mime.startsWith('text/') || TEXT_EXTENSIONS.has(ext)) {
    const raw = await file.text();
    return {
      id,
      name: file.name,
      mimeType: mime || 'text/plain',
      size: file.size,
      kind: 'text',
      extractedText: raw.slice(0, 48000),
    };
  }

  throw new Error(
    `Unsupported file type for "${file.name}". Supported: Images (PNG/JPG/WEBP/GIF), Audio (MP3/WAV/M4A/WEBM/OGG/FLAC), PDF, DOCX, CSV, and TXT/MD/Code.`
  );
}

export function estimateAttachmentTokens(attachments: Attachment[]): number {
  let total = 0;
  for (const att of attachments) {
    if (att.kind === 'image') {
      total += 300;
    } else if (att.kind === 'audio') {
      total += Math.max(400, Math.ceil(att.size / 1200));
    } else if (att.extractedText) {
      total += Math.ceil(att.extractedText.length / 4);
    }
  }
  return total;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
