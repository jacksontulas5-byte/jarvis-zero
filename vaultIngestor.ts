import type {
  VaultAuthorityType,
  VaultDepartmentId,
  VaultDocument,
  VaultSectionChunk,
} from '../../types/knowledgeVault';

export interface PageExtract {
  pageNumber: number;
  heading: string;
  content: string;
}

export async function computeSha256Hex(buffer: ArrayBuffer): Promise<string | undefined> {
  try {
    if (typeof crypto === 'undefined' || !crypto.subtle) return undefined;
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return undefined;
  }
}

function inferHeadingFromText(text: string, fallback: string): string {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  for (const line of lines.slice(0, 4)) {
    const clean = line.replace(/^#{1,6}\s*/, '').trim();
    if (clean.length >= 4 && clean.length <= 90) {
      return clean;
    }
  }
  return fallback;
}

function splitWordsWithOverlap(
  text: string,
  maxWords = 380,
  overlapWords = 55
): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  const words = normalized.split(' ');
  if (words.length <= maxWords) return [normalized];

  const segments: string[] = [];
  let start = 0;
  while (start < words.length) {
    const end = Math.min(words.length, start + maxWords);
    segments.push(words.slice(start, end).join(' '));
    if (end >= words.length) break;
    start = Math.max(start + 1, end - overlapWords);
  }
  return segments;
}

export function buildChunksFromPages(params: {
  docId: string;
  docTitle: string;
  departmentId: VaultDepartmentId;
  subject: string;
  authorityType: VaultAuthorityType;
  pages: PageExtract[];
}): VaultSectionChunk[] {
  const chunks: VaultSectionChunk[] = [];
  let seq = 0;

  for (const page of params.pages) {
    const parts = splitWordsWithOverlap(page.content, 380, 55);
    if (parts.length === 0) continue;

    for (let i = 0; i < parts.length; i++) {
      seq += 1;
      const text = parts[i];
      const heading =
        parts.length > 1 ? `${page.heading} (Part ${i + 1})` : page.heading;
      chunks.push({
        id: `${params.docId}_c_${String(seq).padStart(4, '0')}`,
        docId: params.docId,
        docTitle: params.docTitle,
        departmentId: params.departmentId,
        subject: params.subject,
        authorityType: params.authorityType,
        pageStart: page.pageNumber,
        pageEnd: page.pageNumber,
        heading,
        text,
        wordCount: text.split(/\s+/).filter(Boolean).length,
      });
    }
  }

  return chunks;
}

export async function extractPagesFromFile(
  file: File,
  onProgress?: (progress: { currentPage: number; totalPages: number }) => void
): Promise<{
  fileType: VaultDocument['fileType'];
  pages: PageExtract[];
  summary: string;
}> {
  const ext = file.name.toLowerCase().split('.').pop() || '';
  const mime = file.type || '';

  if (mime === 'application/pdf' || ext === 'pdf') {
    const pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();

    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
    const totalPages = pdf.numPages;
    const pages: PageExtract[] = [];

    for (let p = 1; p <= totalPages; p++) {
      const page = await pdf.getPage(p);
      const textContent = await page.getTextContent();
      const strings = textContent.items
        .map((item) => ('str' in item ? item.str : ''))
        .filter(Boolean);
      const raw = strings.join(' ').replace(/\s+/g, ' ').trim();
      if (raw) {
        pages.push({
          pageNumber: p,
          heading: inferHeadingFromText(raw, `Page ${p}`),
          content: raw,
        });
      }
      if (p % 5 === 0 || p === totalPages) {
        onProgress?.({ currentPage: p, totalPages });
        // Yield briefly to keep mobile UI responsive during large textbook extraction
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    if (pages.length === 0) {
      throw new Error(
        `No selectable text was found in "${file.name}". Scanned image-only PDFs require OCR before indexing.`
      );
    }

    const summary = pages[0].content.slice(0, 240);
    return { fileType: 'pdf', pages, summary };
  }

  if (
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    ext === 'docx'
  ) {
    const mammoth = await import('mammoth');
    const buffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer: buffer });
    const fullText = result.value.trim();
    if (!fullText) {
      throw new Error(`"${file.name}" contains no readable text.`);
    }
    const pages = splitTextIntoVirtualPages(fullText, 550);
    return {
      fileType: 'docx',
      pages,
      summary: fullText.slice(0, 240),
    };
  }

  if (ext === 'md' || ext === 'markdown' || mime === 'text/markdown') {
    const raw = (await file.text()).trim();
    if (!raw) throw new Error(`"${file.name}" is empty.`);
    const pages = splitMarkdownIntoPages(raw);
    return {
      fileType: 'markdown',
      pages,
      summary: raw.replace(/^#+\s*/gm, '').slice(0, 240),
    };
  }

  if (
    mime.startsWith('text/') ||
    ['txt', 'csv', 'json', 'log'].includes(ext)
  ) {
    const raw = (await file.text()).trim();
    if (!raw) throw new Error(`"${file.name}" is empty.`);
    const pages = splitTextIntoVirtualPages(raw, 550);
    return {
      fileType: 'text',
      pages,
      summary: raw.slice(0, 240),
    };
  }

  throw new Error(
    `Unsupported Knowledge Vault format for "${file.name}". Supported: PDF, DOCX, Markdown (.md), TXT, CSV, JSON.`
  );
}

export function splitMarkdownIntoPages(markdown: string): PageExtract[] {
  const sections = markdown.split(/\n(?=#{1,2}\s+)/g).filter((s) => s.trim().length > 0);
  if (sections.length <= 1) {
    return splitTextIntoVirtualPages(markdown, 500);
  }
  const pages: PageExtract[] = [];
  let pageNum = 1;
  for (const sec of sections) {
    const words = sec.trim().split(/\s+/);
    if (words.length <= 650) {
      pages.push({
        pageNumber: pageNum++,
        heading: inferHeadingFromText(sec, `Section ${pageNum - 1}`),
        content: sec.trim(),
      });
    } else {
      const subPages = splitTextIntoVirtualPages(sec.trim(), 500);
      for (const sp of subPages) {
        pages.push({
          pageNumber: pageNum++,
          heading: sp.heading,
          content: sp.content,
        });
      }
    }
  }
  return pages;
}

export function splitTextIntoVirtualPages(text: string, wordsPerPage = 500): PageExtract[] {
  const words = text.trim().split(/\s+/);
  const pages: PageExtract[] = [];
  let pageNum = 1;
  for (let i = 0; i < words.length; i += wordsPerPage) {
    const slice = words.slice(i, i + wordsPerPage).join(' ');
    pages.push({
      pageNumber: pageNum,
      heading: inferHeadingFromText(slice, `Section ${pageNum}`),
      content: slice,
    });
    pageNum += 1;
  }
  return pages;
}
