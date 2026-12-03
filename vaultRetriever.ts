import type {
  VaultDepartmentId,
  VaultSearchHit,
  VaultSectionChunk,
} from '../../types/knowledgeVault';
import { getAllVaultChunks, getChunksForDocument } from './vaultStorage';

const STOP_WORDS = new Set([
  'the',
  'a',
  'an',
  'and',
  'or',
  'but',
  'in',
  'on',
  'at',
  'to',
  'for',
  'of',
  'with',
  'by',
  'from',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'have',
  'has',
  'had',
  'do',
  'does',
  'did',
  'what',
  'which',
  'who',
  'whom',
  'how',
  'why',
  'when',
  'where',
  'explain',
  'tell',
  'me',
  'about',
  'define',
  'describe',
  'please',
  'jarvis',
]);

export function tokenizeSearchQuery(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function buildSnippet(text: string, terms: string[], maxLen = 280): string {
  if (text.length <= maxLen) return text;
  const lower = text.toLowerCase();
  let bestIdx = 0;
  for (const term of terms) {
    const idx = lower.indexOf(term);
    if (idx >= 0) {
      bestIdx = Math.max(0, idx - 70);
      break;
    }
  }
  const slice = text.slice(bestIdx, bestIdx + maxLen).trim();
  return `${bestIdx > 0 ? '…' : ''}${slice}${bestIdx + maxLen < text.length ? '…' : ''}`;
}

/**
 * Local BM25-inspired ranking engine over indexed Knowledge Vault chunks.
 * Runs completely offline without network access.
 */
export async function searchVaultChunks(params: {
  query: string;
  departmentId?: VaultDepartmentId;
  officialOnly?: boolean;
  limit?: number;
}): Promise<VaultSearchHit[]> {
  const limit = params.limit ?? 8;
  const rawQuery = params.query.trim().toLowerCase();
  const terms = tokenizeSearchQuery(params.query);

  const chunks = await getAllVaultChunks(params.departmentId);
  const candidateChunks = params.officialOnly
    ? chunks.filter((c) => c.authorityType === 'official_curriculum')
    : chunks;

  if (candidateChunks.length === 0) return [];
  if (terms.length === 0 && !rawQuery) return [];

  const effectiveTerms = terms.length > 0 ? terms : [rawQuery];

  // Compute document frequency (DF) & average chunk length for BM25
  const totalDocs = candidateChunks.length;
  let totalWords = 0;
  const docFreq = new Map<string, number>();

  const tokenizedDocs = candidateChunks.map((chunk) => {
    totalWords += chunk.wordCount || 1;
    const hay = `${chunk.docTitle} ${chunk.subject} ${chunk.heading} ${chunk.text}`.toLowerCase();
    const seen = new Set<string>();
    for (const t of effectiveTerms) {
      if (hay.includes(t)) {
        seen.add(t);
      }
    }
    for (const t of seen) {
      docFreq.set(t, (docFreq.get(t) ?? 0) + 1);
    }
    return { chunk, hay, seen };
  });

  const avgDl = Math.max(1, totalWords / totalDocs);
  const k1 = 1.4;
  const b = 0.65;

  const hits: VaultSearchHit[] = [];

  for (const entry of tokenizedDocs) {
    if (entry.seen.size === 0) continue;
    const { chunk, hay } = entry;
    const dl = Math.max(1, chunk.wordCount || 1);
    const titleSubjectLower = `${chunk.docTitle} ${chunk.subject} ${chunk.heading}`.toLowerCase();

    let score = 0;
    const matchedTerms: string[] = [];

    for (const term of effectiveTerms) {
      const df = docFreq.get(term) ?? 0;
      if (df === 0) continue;
      // Count occurrences cleanly
      let tf = 0;
      let pos = 0;
      while (true) {
        const found = hay.indexOf(term, pos);
        if (found === -1) break;
        tf += 1;
        pos = found + term.length;
        if (tf >= 15) break;
      }
      if (tf === 0) continue;

      matchedTerms.push(term);
      const idf = Math.log(1 + (totalDocs - df + 0.5) / (df + 0.5));
      const tfNorm = (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (dl / avgDl)));
      score += idf * tfNorm;

      // Boost direct subject / heading / title matches
      if (titleSubjectLower.includes(term)) {
        score += 1.65;
      }
    }

    if (matchedTerms.length === 0) continue;

    // Multi-term coverage & exact phrase bonus
    const coverageRatio = matchedTerms.length / effectiveTerms.length;
    score *= 0.65 + 0.7 * coverageRatio;

    if (rawQuery.length >= 4 && hay.includes(rawQuery)) {
      score += 3.0;
    }

    // Prioritize Official Uganda Curriculum sources slightly when relevant
    if (chunk.authorityType === 'official_curriculum') {
      score *= 1.15;
    }

    hits.push({
      chunk,
      score,
      matchedTerms,
      excerpt: buildSnippet(chunk.text, matchedTerms),
    });
  }

  hits.sort((a, b) => b.score - a.score);
  return hits.slice(0, limit);
}

export async function readVaultDocumentPages(
  docId: string,
  startPage: number,
  endPage: number
): Promise<VaultSectionChunk[]> {
  const chunks = await getChunksForDocument(docId);
  return chunks.filter(
    (c) => c.pageEnd >= startPage && c.pageStart <= endPage
  );
}
