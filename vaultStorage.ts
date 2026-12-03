import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  VaultDepartmentId,
  VaultDocument,
  VaultSectionChunk,
  VaultSettings,
  VaultStorageStats,
} from '../../types/knowledgeVault';

interface KnowledgeVaultDB extends DBSchema {
  vault_documents: {
    key: string;
    value: VaultDocument;
    indexes: {
      'by-department': VaultDepartmentId;
      'by-downloaded': number;
    };
  };
  vault_chunks: {
    key: string;
    value: VaultSectionChunk;
    indexes: {
      'by-doc': string;
      'by-department': VaultDepartmentId;
    };
  };
  vault_settings: {
    key: string;
    value: VaultSettings;
  };
  vault_binaries: {
    key: string;
    value: {
      docId: string;
      mimeType: string;
      blob: Blob;
      savedAt: number;
    };
  };
}

const VAULT_DB_NAME = 'jarvis_knowledge_vault_db';
const VAULT_DB_VERSION = 1;

export const DEFAULT_VAULT_LIMIT_BYTES = 1024 * 1024 * 1024; // 1 GB initial max target
export const MODEST_VAULT_LIMIT_BYTES = 500 * 1024 * 1024; // 500 MB modest target

export const DEFAULT_VAULT_SETTINGS: VaultSettings = {
  id: 'vault_settings',
  storageLimitBytes: DEFAULT_VAULT_LIMIT_BYTES,
  preferWifiNotice: true,
  seededDefaults: false,
  installedPackageIds: [],
};

let vaultDbPromise: Promise<IDBPDatabase<KnowledgeVaultDB>> | null = null;

function getVaultDB(): Promise<IDBPDatabase<KnowledgeVaultDB>> {
  if (!vaultDbPromise) {
    vaultDbPromise = openDB<KnowledgeVaultDB>(VAULT_DB_NAME, VAULT_DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('vault_documents')) {
          const docStore = db.createObjectStore('vault_documents', { keyPath: 'id' });
          docStore.createIndex('by-department', 'departmentId');
          docStore.createIndex('by-downloaded', 'downloadedAt');
        }
        if (!db.objectStoreNames.contains('vault_chunks')) {
          const chunkStore = db.createObjectStore('vault_chunks', { keyPath: 'id' });
          chunkStore.createIndex('by-doc', 'docId');
          chunkStore.createIndex('by-department', 'departmentId');
        }
        if (!db.objectStoreNames.contains('vault_settings')) {
          db.createObjectStore('vault_settings', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('vault_binaries')) {
          db.createObjectStore('vault_binaries', { keyPath: 'docId' });
        }
      },
    });
  }
  return vaultDbPromise;
}

export async function getVaultSettings(): Promise<VaultSettings> {
  const db = await getVaultDB();
  const existing = await db.get('vault_settings', 'vault_settings');
  return existing ? { ...DEFAULT_VAULT_SETTINGS, ...existing } : { ...DEFAULT_VAULT_SETTINGS };
}

export async function saveVaultSettings(next: VaultSettings): Promise<void> {
  const db = await getVaultDB();
  await db.put('vault_settings', next);
}

export async function getAllVaultDocuments(): Promise<VaultDocument[]> {
  const db = await getVaultDB();
  const docs = await db.getAll('vault_documents');
  return docs.sort((a, b) => (b.lastAccessedAt ?? b.downloadedAt) - (a.lastAccessedAt ?? a.downloadedAt));
}

export async function getVaultDocumentById(docId: string): Promise<VaultDocument | undefined> {
  const db = await getVaultDB();
  return db.get('vault_documents', docId);
}

export async function saveVaultDocumentWithChunks(
  doc: VaultDocument,
  chunks: VaultSectionChunk[]
): Promise<void> {
  const db = await getVaultDB();
  const tx = db.transaction(['vault_documents', 'vault_chunks'], 'readwrite');
  const existingKeys = await tx.objectStore('vault_chunks').index('by-doc').getAllKeys(doc.id);
  for (const key of existingKeys) {
    await tx.objectStore('vault_chunks').delete(key);
  }
  await tx.objectStore('vault_documents').put(doc);
  for (const chunk of chunks) {
    await tx.objectStore('vault_chunks').put(chunk);
  }
  await tx.done;
}

export async function updateVaultDocumentMeta(doc: VaultDocument): Promise<void> {
  const db = await getVaultDB();
  await db.put('vault_documents', doc);
}

export async function getChunksForDocument(docId: string): Promise<VaultSectionChunk[]> {
  const db = await getVaultDB();
  const chunks = await db.getAllFromIndex('vault_chunks', 'by-doc', docId);
  return chunks.sort((a, b) => a.pageStart - b.pageStart || a.id.localeCompare(b.id));
}

export async function getAllVaultChunks(departmentId?: VaultDepartmentId): Promise<VaultSectionChunk[]> {
  const db = await getVaultDB();
  if (departmentId) {
    return db.getAllFromIndex('vault_chunks', 'by-department', departmentId);
  }
  return db.getAll('vault_chunks');
}

async function tryGetOpfsVaultDir(create: boolean): Promise<FileSystemDirectoryHandle | null> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) return null;
    const root = await navigator.storage.getDirectory();
    return await root.getDirectoryHandle('jarvis_knowledge_vault_files', { create });
  } catch {
    return null;
  }
}

export async function saveVaultBinary(docId: string, blob: Blob): Promise<void> {
  const dir = await tryGetOpfsVaultDir(true);
  if (dir) {
    try {
      const handle = await dir.getFileHandle(`${docId}.bin`, { create: true });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return;
    } catch {
      // Fall back to dedicated IndexedDB binary store
    }
  }
  const db = await getVaultDB();
  await db.put('vault_binaries', {
    docId,
    mimeType: blob.type || 'application/octet-stream',
    blob,
    savedAt: Date.now(),
  });
}

export async function getVaultBinary(docId: string): Promise<Blob | null> {
  const dir = await tryGetOpfsVaultDir(false);
  if (dir) {
    try {
      const handle = await dir.getFileHandle(`${docId}.bin`);
      return await handle.getFile();
    } catch {
      // Check IndexedDB fallback
    }
  }
  const db = await getVaultDB();
  const rec = await db.get('vault_binaries', docId);
  return rec?.blob ?? null;
}

export async function deleteVaultDocumentAndData(docId: string): Promise<void> {
  const db = await getVaultDB();
  const tx = db.transaction(['vault_documents', 'vault_chunks', 'vault_binaries'], 'readwrite');
  const chunkKeys = await tx.objectStore('vault_chunks').index('by-doc').getAllKeys(docId);
  for (const key of chunkKeys) {
    await tx.objectStore('vault_chunks').delete(key);
  }
  await tx.objectStore('vault_documents').delete(docId);
  await tx.objectStore('vault_binaries').delete(docId);
  await tx.done;

  const dir = await tryGetOpfsVaultDir(false);
  if (dir) {
    try {
      await dir.removeEntry(`${docId}.bin`);
    } catch {
      // Ignore missing entry
    }
  }
}

export async function clearAllVaultData(): Promise<void> {
  const db = await getVaultDB();
  const tx = db.transaction(
    ['vault_documents', 'vault_chunks', 'vault_binaries', 'vault_settings'],
    'readwrite'
  );
  await tx.objectStore('vault_documents').clear();
  await tx.objectStore('vault_chunks').clear();
  await tx.objectStore('vault_binaries').clear();
  await tx.objectStore('vault_settings').put({ ...DEFAULT_VAULT_SETTINGS, seededDefaults: true });
  await tx.done;

  const dir = await tryGetOpfsVaultDir(false);
  if (dir) {
    try {
      const entries = (dir as unknown as { keys?: () => AsyncIterable<string> }).keys?.();
      if (entries) {
        for await (const name of entries) {
          await dir.removeEntry(name).catch(() => {});
        }
      }
    } catch {
      // Ignore cleanup errors
    }
  }
}

export async function requestVaultPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // Ignore unsupported environments
  }
  return false;
}

export async function getVaultStorageStats(): Promise<VaultStorageStats> {
  const [docs, chunks, settings] = await Promise.all([
    getAllVaultDocuments(),
    getAllVaultChunks(),
    getVaultSettings(),
  ]);

  let usedBytes = 0;
  let offlineReadyCount = 0;
  for (const d of docs) {
    usedBytes += d.sizeBytes || 0;
    if (d.offlineReady) offlineReadyCount += 1;
  }
  // Include estimated chunk index overhead (~chunk text bytes)
  for (const c of chunks) {
    usedBytes += c.text.length;
  }

  let deviceQuotaBytes: number | null = null;
  let deviceUsageBytes: number | null = null;
  let persistentStorageGranted: boolean | null = null;

  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      deviceQuotaBytes = typeof est.quota === 'number' ? est.quota : null;
      deviceUsageBytes = typeof est.usage === 'number' ? est.usage : null;
    }
    if (typeof navigator !== 'undefined' && navigator.storage?.persisted) {
      persistentStorageGranted = await navigator.storage.persisted();
    }
  } catch {
    // Ignore storage API limitations in restricted iframes
  }

  const limitBytes = settings.storageLimitBytes || DEFAULT_VAULT_LIMIT_BYTES;
  const percentUsed =
    limitBytes > 0 ? Math.min(100, Math.round((usedBytes / limitBytes) * 1000) / 10) : 0;

  return {
    usedBytes,
    limitBytes,
    percentUsed,
    documentCount: docs.length,
    chunkCount: chunks.length,
    offlineReadyCount,
    deviceQuotaBytes,
    deviceUsageBytes,
    persistentStorageGranted,
  };
}
