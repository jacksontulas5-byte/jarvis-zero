import type {
  VaultAuthorityType,
  VaultCatalogPackage,
  VaultDepartmentId,
  VaultDocument,
  VaultPromptExcerpt,
  VaultSearchHit,
  VaultSectionChunk,
  VaultSettings,
  VaultStorageStats,
} from '../../types/knowledgeVault';
import { VAULT_CATALOG_PACKAGES, VAULT_DEPARTMENTS } from './seedCatalog';
import {
  buildChunksFromPages,
  computeSha256Hex,
  extractPagesFromFile,
  splitMarkdownIntoPages,
  splitTextIntoVirtualPages,
} from './vaultIngestor';
import { readVaultDocumentPages, searchVaultChunks } from './vaultRetriever';
import {
  clearAllVaultData,
  deleteVaultDocumentAndData,
  getAllVaultDocuments,
  getChunksForDocument,
  getVaultBinary,
  getVaultDocumentById,
  getVaultSettings,
  getVaultStorageStats,
  requestVaultPersistentStorage,
  saveVaultBinary,
  saveVaultDocumentWithChunks,
  saveVaultSettings,
  updateVaultDocumentMeta,
} from './vaultStorage';

export { VAULT_CATALOG_PACKAGES, VAULT_DEPARTMENTS };
export {
  clearAllVaultData,
  deleteVaultDocumentAndData,
  getAllVaultDocuments,
  getChunksForDocument,
  getVaultBinary,
  getVaultDocumentById,
  getVaultSettings,
  getVaultStorageStats,
  readVaultDocumentPages,
  requestVaultPersistentStorage,
  saveVaultSettings,
  searchVaultChunks,
};

/**
 * Ensures the initial Uganda Lower Secondary Core Guide is available out of the box
 * (~25 KB, zero external network usage) without auto-downloading large expansion bundles.
 */
export async function initKnowledgeVault(): Promise<{
  documents: VaultDocument[];
  settings: VaultSettings;
  stats: VaultStorageStats;
}> {
  let settings = await getVaultSettings();
  let docs = await getAllVaultDocuments();

  if (!settings.seededDefaults && docs.length === 0) {
    const starterPkg = VAULT_CATALOG_PACKAGES.find(
      (p) => p.id === 'pkg_ug_lsc_core_starter'
    );
    if (starterPkg) {
      await installCatalogPackage(starterPkg);
      settings = await getVaultSettings();
      docs = await getAllVaultDocuments();
    } else {
      settings = { ...settings, seededDefaults: true };
      await saveVaultSettings(settings);
    }
  }

  const stats = await getVaultStorageStats();
  return { documents: docs, settings, stats };
}

export async function installCatalogPackage(
  pkg: VaultCatalogPackage
): Promise<{ installedDocs: VaultDocument[]; stats: VaultStorageStats }> {
  if (pkg.isFutureSlot || pkg.documents.length === 0) {
    throw new Error('This expansion slot is prepared for future downloadable packages.');
  }

  const settings = await getVaultSettings();
  const statsBefore = await getVaultStorageStats();
  if (statsBefore.usedBytes + pkg.estimatedSizeBytes > settings.storageLimitBytes) {
    throw new Error(
      `Installing "${pkg.title}" would exceed your configured Knowledge Vault storage target (${Math.round(
        settings.storageLimitBytes / (1024 * 1024)
      )} MB). Adjust limit in Vault Settings or free space first.`
    );
  }

  const now = Date.now();
  const installedDocs: VaultDocument[] = [];

  for (const spec of pkg.documents) {
    const rawText = spec.pages.map((p) => `${p.heading}\n${p.content}`).join('\n\n');
    const encoded = new TextEncoder().encode(rawText);
    const sha256 = await computeSha256Hex(encoded.buffer);

    const chunks = buildChunksFromPages({
      docId: spec.id,
      docTitle: spec.title,
      departmentId: pkg.departmentId,
      subject: spec.subject,
      authorityType: spec.authorityType,
      pages: spec.pages,
    });

    const doc: VaultDocument = {
      id: spec.id,
      title: spec.title,
      departmentId: pkg.departmentId,
      subject: spec.subject,
      curriculumLevel: spec.curriculumLevel,
      authorityType: spec.authorityType,
      license: spec.license,
      attribution: spec.attribution,
      packageId: pkg.id,
      fileType: 'bundle',
      sizeBytes: encoded.byteLength,
      pageCount: spec.pages.length,
      chunkCount: chunks.length,
      isFavorite: false,
      offlineReady: true,
      hasBinaryFile: false,
      summary: spec.summary,
      sha256,
      downloadedAt: now,
    };

    await saveVaultDocumentWithChunks(doc, chunks);
    installedDocs.push(doc);
  }

  const nextInstalled = Array.from(new Set([...settings.installedPackageIds, pkg.id]));
  await saveVaultSettings({
    ...settings,
    seededDefaults: true,
    installedPackageIds: nextInstalled,
  });

  const stats = await getVaultStorageStats();
  return { installedDocs, stats };
}

export async function importLocalFileToVault(params: {
  file: File;
  departmentId: VaultDepartmentId;
  subject: string;
  curriculumLevel?: string;
  authorityType: VaultAuthorityType;
  license?: string;
  onProgress?: (progress: { currentPage: number; totalPages: number }) => void;
}): Promise<{ document: VaultDocument; stats: VaultStorageStats }> {
  const { file, departmentId, subject, curriculumLevel, authorityType, license, onProgress } = params;
  const settings = await getVaultSettings();
  const currentStats = await getVaultStorageStats();

  if (currentStats.usedBytes + file.size > settings.storageLimitBytes) {
    throw new Error(
      `File "${file.name}" exceeds your remaining Knowledge Vault budget (${Math.round(
        (settings.storageLimitBytes - currentStats.usedBytes) / (1024 * 1024)
      )} MB free of ${Math.round(settings.storageLimitBytes / (1024 * 1024))} MB).`
    );
  }

  const buffer = await file.arrayBuffer();
  const sha256 = await computeSha256Hex(buffer);
  const { fileType, pages, summary } = await extractPagesFromFile(file, onProgress);

  const docId = `vdoc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const cleanTitle = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim() || file.name;

  const chunks = buildChunksFromPages({
    docId,
    docTitle: cleanTitle,
    departmentId,
    subject: subject.trim() || 'General Reference',
    authorityType,
    pages,
  });

  await saveVaultBinary(docId, file);

  const doc: VaultDocument = {
    id: docId,
    title: cleanTitle,
    departmentId,
    subject: subject.trim() || 'General Reference',
    curriculumLevel: curriculumLevel?.trim() || undefined,
    authorityType,
    license: license?.trim() || 'User-Imported Educational Resource',
    attribution: `Imported locally from ${file.name}`,
    fileType,
    sizeBytes: file.size,
    pageCount: pages.length,
    chunkCount: chunks.length,
    isFavorite: false,
    offlineReady: true,
    hasBinaryFile: true,
    summary,
    sha256,
    downloadedAt: Date.now(),
  };

  await saveVaultDocumentWithChunks(doc, chunks);
  void requestVaultPersistentStorage();

  const stats = await getVaultStorageStats();
  return { document: doc, stats };
}

export async function importRemoteResourceToVault(params: {
  url: string;
  title?: string;
  departmentId: VaultDepartmentId;
  subject: string;
  curriculumLevel?: string;
  authorityType: VaultAuthorityType;
  license?: string;
}): Promise<{ document: VaultDocument; stats: VaultStorageStats }> {
  const res = await fetch('/api/vault/fetch-resource', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: params.url }),
  });

  const data = (await res.json()) as {
    ok?: boolean;
    title?: string;
    contentType?: string;
    text?: string;
    base64Pdf?: string;
    sizeBytes?: number;
    error?: string;
  };

  if (!res.ok || !data.ok) {
    throw new Error(data.error || `Failed to download resource (HTTP ${res.status})`);
  }

  if (data.base64Pdf) {
    const binaryString = atob(data.base64Pdf);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    const pdfName = `${(params.title || data.title || 'resource').replace(/[^a-z0-9-_ ]/gi, '_')}.pdf`;
    const file = new File([bytes], pdfName, { type: 'application/pdf' });
    return importLocalFileToVault({
      file,
      departmentId: params.departmentId,
      subject: params.subject,
      curriculumLevel: params.curriculumLevel,
      authorityType: params.authorityType,
      license: params.license || `Downloaded from ${new URL(params.url).hostname}`,
    });
  }

  const text = (data.text || '').trim();
  if (!text) {
    throw new Error('The downloaded URL returned empty readable text.');
  }

  const docId = `vdoc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const resolvedTitle =
    params.title?.trim() || data.title?.trim() || new URL(params.url).hostname;
  const isMd = data.contentType?.includes('markdown');
  const pages = isMd ? splitMarkdownIntoPages(text) : splitTextIntoVirtualPages(text, 500);

  const chunks = buildChunksFromPages({
    docId,
    docTitle: resolvedTitle,
    departmentId: params.departmentId,
    subject: params.subject.trim() || 'General Reference',
    authorityType: params.authorityType,
    pages,
  });

  const encoded = new TextEncoder().encode(text);
  const sha256 = await computeSha256Hex(encoded.buffer);

  const doc: VaultDocument = {
    id: docId,
    title: resolvedTitle,
    departmentId: params.departmentId,
    subject: params.subject.trim() || 'General Reference',
    curriculumLevel: params.curriculumLevel?.trim() || undefined,
    authorityType: params.authorityType,
    license: params.license?.trim() || `Public HTTPS Resource (${new URL(params.url).hostname})`,
    attribution: params.url,
    sourceUrl: params.url,
    fileType: isMd ? 'markdown' : 'text',
    sizeBytes: encoded.byteLength,
    pageCount: pages.length,
    chunkCount: chunks.length,
    isFavorite: false,
    offlineReady: true,
    hasBinaryFile: false,
    summary: text.slice(0, 240),
    sha256,
    downloadedAt: Date.now(),
  };

  await saveVaultDocumentWithChunks(doc, chunks);
  void requestVaultPersistentStorage();
  const stats = await getVaultStorageStats();
  return { document: doc, stats };
}

export async function toggleVaultDocumentFavorite(docId: string): Promise<VaultDocument | null> {
  const existing = await getVaultDocumentById(docId);
  if (!existing) return null;
  const updated: VaultDocument = { ...existing, isFavorite: !existing.isFavorite };
  await updateVaultDocumentMeta(updated);
  return updated;
}

export async function recordVaultDocumentAccess(docId: string): Promise<VaultDocument | null> {
  const existing = await getVaultDocumentById(docId);
  if (!existing) return null;
  const updated: VaultDocument = { ...existing, lastAccessedAt: Date.now() };
  await updateVaultDocumentMeta(updated);
  return updated;
}

export async function removeVaultDocument(docId: string): Promise<VaultStorageStats> {
  const doc = await getVaultDocumentById(docId);
  await deleteVaultDocumentAndData(docId);
  if (doc?.packageId) {
    const remaining = await getAllVaultDocuments();
    const stillHasPkgDocs = remaining.some((d) => d.packageId === doc.packageId);
    if (!stillHasPkgDocs) {
      const settings = await getVaultSettings();
      await saveVaultSettings({
        ...settings,
        installedPackageIds: settings.installedPackageIds.filter((id) => id !== doc.packageId),
      });
    }
  }
  return getVaultStorageStats();
}

/**
 * Retrieves concise Knowledge Vault matches for educational/reference prompts
 * to pass into JARVIS ZERO in a single fast turn without full-library bloat.
 */
export async function retrieveVaultExcerptsForPrompt(
  query: string,
  maxHits = 3
): Promise<VaultPromptExcerpt[]> {
  if (!query || query.trim().length < 4) return [];
  const hits: VaultSearchHit[] = await searchVaultChunks({ query, limit: maxHits });
  return hits
    .filter((h) => h.score >= 1.2)
    .map((h) => ({
      docId: h.chunk.docId,
      docTitle: h.chunk.docTitle,
      departmentId: h.chunk.departmentId,
      subject: h.chunk.subject,
      authorityType: h.chunk.authorityType,
      pageStart: h.chunk.pageStart,
      pageEnd: h.chunk.pageEnd,
      heading: h.chunk.heading,
      excerpt: h.chunk.text.slice(0, 1400),
    }));
}

export function formatBytesCompact(bytes: number): string {
  if (bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatRelativeTime(timestamp?: number): string {
  if (!timestamp) return 'Not opened yet';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(timestamp).toLocaleDateString();
}
