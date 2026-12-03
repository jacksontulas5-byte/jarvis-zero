import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  FolderOpen,
  Globe,
  HardDrive,
  Info,
  Layers,
  Mic,
  MicOff,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  VaultAuthorityType,
  VaultCatalogPackage,
  VaultCategoryFilter,
  VaultDepartmentId,
  VaultDocument,
  VaultSearchHit,
  VaultSectionChunk,
  VaultSettings,
  VaultStorageStats,
} from '../types/knowledgeVault';
import {
  VAULT_CATALOG_PACKAGES,
  VAULT_DEPARTMENTS,
  clearAllVaultData,
  formatBytesCompact,
  formatRelativeTime,
  getAllVaultDocuments,
  getChunksForDocument,
  getVaultSettings,
  getVaultStorageStats,
  importLocalFileToVault,
  importRemoteResourceToVault,
  initKnowledgeVault,
  installCatalogPackage,
  recordVaultDocumentAccess,
  removeVaultDocument,
  saveVaultSettings,
  searchVaultChunks,
  toggleVaultDocumentFavorite,
} from '../services/knowledgeVault';
import {
  DEFAULT_VAULT_LIMIT_BYTES,
  MODEST_VAULT_LIMIT_BYTES,
} from '../services/knowledgeVault/vaultStorage';
import heroBooksImg from '../assets/images/vault_books_hero_1795302115894.jpg';

interface KnowledgeVaultViewProps {
  onBack: () => void;
  onAskJarvisAboutVault: (promptText: string, docTitle?: string) => void;
  onStatsUpdated?: (stats: VaultStorageStats) => void;
}

type VaultSubModal =
  | null
  | 'downloaded'
  | 'recent'
  | 'favorites'
  | 'offline_status'
  | 'expand'
  | 'manage'
  | 'info'
  | 'about'
  | 'settings';

const HERO_IMAGE_SRC = heroBooksImg;

function authorityLabel(type: VaultAuthorityType): string {
  switch (type) {
    case 'official_curriculum':
      return 'Official Curriculum';
    case 'supplementary_oer':
      return 'Supplementary OER';
    case 'user_imported':
      return 'User Imported';
    default:
      return 'Reference';
  }
}

const DepartmentIcon: React.FC<{ id: VaultDepartmentId }> = ({ id }) => {
  switch (id) {
    case 'uganda_education':
      return (
        <svg viewBox="0 0 36 24" className="w-8 h-6 rounded-[4px] shadow-sm" aria-hidden="true">
          <rect width="36" height="4" y="0" fill="#111827" />
          <rect width="36" height="4" y="4" fill="#FACC15" />
          <rect width="36" height="4" y="8" fill="#DC2626" />
          <rect width="36" height="4" y="12" fill="#111827" />
          <rect width="36" height="4" y="16" fill="#FACC15" />
          <rect width="36" height="4" y="20" fill="#DC2626" />
          <circle cx="18" cy="12" r="4.2" fill="#FFFFFF" />
          <path d="M17.4 9.5l1.3 1.1-.6 2.1 1.1 1.4h-2.1l-.4-2.2z" fill="#111827" />
        </svg>
      );
    case 'mathematics':
      return (
        <svg viewBox="0 0 24 24" fill="none" className="w-7 h-7 text-sky-400" aria-hidden="true">
          <rect x="4" y="2.5" width="16" height="19" rx="3" stroke="currentColor" strokeWidth="1.7" fill="rgba(56,189,248,0.14)" />
          <rect x="7" y="5.5" width="10" height="3.5" rx="1" fill="currentColor" fillOpacity="0.45" />
          <circle cx="8" cy="12.5" r="1.1" fill="currentColor" />
          <circle cx="12" cy="12.5" r="1.1" fill="currentColor" />
          <circle cx="16" cy="12.5" r="1.1" fill="currentColor" />
          <circle cx="8" cy="16.5" r="1.1" fill="currentColor" />
          <circle cx="12" cy="16.5" r="1.1" fill="currentColor" />
          <rect x="14.8" y="15.3" width="2.4" height="3.5" rx="0.8" fill="#38BDF8" />
        </svg>
      );
    case 'science':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="#38BDF8" strokeWidth="1.6" className="w-7 h-7" aria-hidden="true">
          <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(30 12 12)" />
          <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(-30 12 12)" />
          <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(90 12 12)" />
          <circle cx="12" cy="12" r="2" fill="#38BDF8" />
        </svg>
      );
    case 'technology_ai':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="#60A5FA" strokeWidth="1.7" className="w-7 h-7" aria-hidden="true">
          <rect x="6" y="6" width="12" height="12" rx="2.5" fill="rgba(59,130,246,0.18)" />
          <rect x="9.5" y="9.5" width="5" height="5" rx="1" fill="#38BDF8" stroke="none" />
          <path d="M9 2v4M12 2v4M15 2v4M9 18v4M12 18v4M15 18v4M2 9h4M2 12h4M2 15h4M18 9h4M18 12h4M18 15h4" strokeLinecap="round" />
        </svg>
      );
    case 'general_knowledge':
      return (
        <svg viewBox="0 0 24 24" fill="none" className="w-7 h-7" aria-hidden="true">
          <path
            d="M9 17.5h6M9.8 20h4.4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.4 1.2 2.2h4.8c.1-.8.5-1.6 1.2-2.2A6 6 0 0 0 12 3z"
            fill="rgba(250,204,21,0.28)"
            stroke="#FACC15"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'languages':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="#38BDF8" strokeWidth="1.7" className="w-7 h-7" aria-hidden="true">
          <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h7A2.5 2.5 0 0 1 16 6.5v4a2.5 2.5 0 0 1-2.5 2.5H9l-3.5 3v-3H6.5A2.5 2.5 0 0 1 4 10.5v-4z" fill="rgba(56,189,248,0.16)" />
          <path d="M12 14.5h4.5l2.5 2.2v-2.2h.5A2.5 2.5 0 0 0 22 12v-2a2.5 2.5 0 0 0-2.5-2.5H18" strokeLinecap="round" />
        </svg>
      );
    case 'history':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="#CBD5E1" strokeWidth="1.7" className="w-7 h-7" aria-hidden="true">
          <path d="M3 9l9-5 9 5H3z" fill="rgba(203,213,225,0.18)" strokeLinejoin="round" />
          <path d="M6 10v8M10 10v8M14 10v8M18 10v8M4 19h16" strokeLinecap="round" />
        </svg>
      );
    case 'geography':
      return (
        <svg viewBox="0 0 24 24" fill="none" className="w-7 h-7" aria-hidden="true">
          <circle cx="12" cy="12" r="9" fill="rgba(56,189,248,0.22)" stroke="#38BDF8" strokeWidth="1.6" />
          <path d="M9.5 6.5c1.5 0 2.5 1 2 2.4-.5 1.4-2.2 1.2-2.4 2.7-.2 1.4 1.6 1.8 1.4 3.4-.2 1.2-1.2 2-2.3 2.2M15 7.5c.8 1 .8 2.4-.3 3.3-1 .8-.6 2.5.6 3.2 1 .6 2.1.4 2.7-.4" stroke="#34D399" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'health_life_skills':
      return (
        <svg viewBox="0 0 24 24" fill="none" className="w-7 h-7" aria-hidden="true">
          <path
            d="M12 20.5s-7-4.4-9-8.8C1.5 8.5 3.6 5 7 5c2 0 3.7 1.1 5 2.8C13.3 6.1 15 5 17 5c3.4 0 5.5 3.5 4 6.7-2 4.4-9 8.8-9 8.8z"
            fill="rgba(244,63,94,0.25)"
            stroke="#FB7185"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path d="M7.5 12h2l1.3-2.5 2 5 1.2-2.5h2.5" stroke="#FFF1F2" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'engineering':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="#38BDF8" strokeWidth="1.6" className="w-7 h-7" aria-hidden="true">
          <circle cx="9.5" cy="14" r="3" fill="rgba(56,189,248,0.18)" />
          <path d="M9.5 9.2v1.2M9.5 17.6v1.2M4.7 14h1.2M13.1 14h1.2M6.1 10.6l.9.9M12 16.5l.9.9M12.9 10.6l-.9.9M7 16.5l-.9.9" strokeLinecap="round" />
          <circle cx="16.5" cy="7.5" r="2.2" fill="rgba(96,165,250,0.2)" />
          <path d="M16.5 4v1M16.5 10v1M13 7.5h1M19 7.5h1" strokeLinecap="round" />
        </svg>
      );
  }
};

export const KnowledgeVaultView: React.FC<KnowledgeVaultViewProps> = ({
  onBack,
  onAskJarvisAboutVault,
  onStatsUpdated,
}) => {
  const [loading, setLoading] = useState(true);
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [settings, setSettings] = useState<VaultSettings | null>(null);
  const [stats, setStats] = useState<VaultStorageStats | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const [categoryFilter, setCategoryFilter] = useState<VaultCategoryFilter>('all');
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [officialOnlyFilter, setOfficialOnlyFilter] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<VaultSearchHit[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);

  const [activeDeptId, setActiveDeptId] = useState<VaultDepartmentId | null>(null);
  const [activeModal, setActiveModal] = useState<VaultSubModal>(null);

  // Offline Document Reader state
  const [readerDoc, setReaderDoc] = useState<VaultDocument | null>(null);
  const [readerChunks, setReaderChunks] = useState<VaultSectionChunk[]>([]);
  const [readerPage, setReaderPage] = useState(1);

  // Import & Download states
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [importDeptId, setImportDeptId] = useState<VaultDepartmentId>('uganda_education');
  const [importSubject, setImportSubject] = useState('Mathematics');
  const [importLevel, setImportLevel] = useState('Lower Secondary S1–S4');
  const [importAuthority, setImportAuthority] = useState<VaultAuthorityType>('official_curriculum');
  const [remoteUrl, setRemoteUrl] = useState('');
  const [remoteTitle, setRemoteTitle] = useState('');
  const [pendingConfirmPkg, setPendingConfirmPkg] = useState<VaultCatalogPackage | null>(null);

  const localFileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const refreshVault = useCallback(async () => {
    const [docs, cfg, st] = await Promise.all([
      getAllVaultDocuments(),
      getVaultSettings(),
      getVaultStorageStats(),
    ]);
    setDocuments(docs);
    setSettings(cfg);
    setStats(st);
    onStatsUpdated?.(st);
  }, [onStatsUpdated]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await initKnowledgeVault();
        if (!active) return;
        setDocuments(res.documents);
        setSettings(res.settings);
        setStats(res.stats);
        onStatsUpdated?.(res.stats);
      } catch (err) {
        if (active) {
          setActionError(err instanceof Error ? err.message : 'Unable to initialize Knowledge Vault.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [onStatsUpdated]);

  // Run local offline search whenever query or filters change
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    let cancelled = false;
    setIsSearching(true);
    const timer = window.setTimeout(() => {
      void searchVaultChunks({
        query: q,
        departmentId: activeDeptId ?? undefined,
        officialOnly: officialOnlyFilter,
        limit: 12,
      })
        .then((hits) => {
          if (!cancelled) setSearchResults(hits);
        })
        .finally(() => {
          if (!cancelled) setIsSearching(false);
        });
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, activeDeptId, officialOnlyFilter]);

  const filteredDepartments = useMemo(() => {
    return VAULT_DEPARTMENTS.filter((dept) => {
      if (categoryFilter === 'all' || categoryFilter === 'more') return true;
      return dept.category === categoryFilter;
    });
  }, [categoryFilter]);

  const docCountsByDepartment = useMemo(() => {
    const counts = new Map<VaultDepartmentId, number>();
    for (const dept of VAULT_DEPARTMENTS) counts.set(dept.id, 0);
    for (const doc of documents) {
      counts.set(doc.departmentId, (counts.get(doc.departmentId) ?? 0) + 1);
    }
    return counts;
  }, [documents]);

  const availablePacksCountByDepartment = useMemo(() => {
    const counts = new Map<VaultDepartmentId, number>();
    for (const pack of VAULT_CATALOG_PACKAGES) {
      if (!pack.isFutureSlot) {
        counts.set(pack.departmentId, (counts.get(pack.departmentId) ?? 0) + 1);
      }
    }
    return counts;
  }, []);

  const favoriteDocs = useMemo(() => documents.filter((d) => d.isFavorite), [documents]);
  const recentDocs = useMemo(
    () =>
      [...documents]
        .filter((d) => Boolean(d.lastAccessedAt))
        .sort((a, b) => (b.lastAccessedAt ?? 0) - (a.lastAccessedAt ?? 0)),
    [documents]
  );

  const activeDepartment = useMemo(
    () => VAULT_DEPARTMENTS.find((d) => d.id === activeDeptId) ?? null,
    [activeDeptId]
  );

  const openDocumentReader = async (doc: VaultDocument, targetPage = 1) => {
    setActionError(null);
    const [updatedDoc, chunks] = await Promise.all([
      recordVaultDocumentAccess(doc.id),
      getChunksForDocument(doc.id),
    ]);
    setReaderDoc(updatedDoc ?? doc);
    setReaderChunks(chunks);
    setReaderPage(targetPage);
    await refreshVault();
  };

  const handleToggleFavorite = async (docId: string) => {
    const updated = await toggleVaultDocumentFavorite(docId);
    if (updated && readerDoc?.id === docId) {
      setReaderDoc(updated);
    }
    await refreshVault();
  };

  const handleDeleteDocument = async (docId: string) => {
    setActionError(null);
    const nextStats = await removeVaultDocument(docId);
    setStats(nextStats);
    onStatsUpdated?.(nextStats);
    if (readerDoc?.id === docId) {
      setReaderDoc(null);
      setReaderChunks([]);
    }
    await refreshVault();
    setActionSuccess('Removed document from local Knowledge Vault.');
  };

  const handleInstallPackage = async (pkg: VaultCatalogPackage) => {
    setPendingConfirmPkg(null);
    setActionError(null);
    setActionSuccess(null);
    setBusyMessage(`Installing "${pkg.title}" into offline index…`);
    try {
      const res = await installCatalogPackage(pkg);
      setStats(res.stats);
      onStatsUpdated?.(res.stats);
      await refreshVault();
      setActionSuccess(
        `Installed ${res.installedDocs.length} offline resource(s) from "${pkg.title}".`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Package installation failed.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleLocalFilesImport = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setActionError(null);
    setActionSuccess(null);
    const file = files[0];
    setBusyMessage(`Extracting & indexing "${file.name}" for offline retrieval…`);
    try {
      const res = await importLocalFileToVault({
        file,
        departmentId: importDeptId,
        subject: importSubject,
        curriculumLevel: importLevel,
        authorityType: importAuthority,
        onProgress: ({ currentPage, totalPages }) => {
          setBusyMessage(`Indexing "${file.name}" (page ${currentPage} of ${totalPages})…`);
        },
      });
      setStats(res.stats);
      onStatsUpdated?.(res.stats);
      await refreshVault();
      setActionSuccess(
        `Indexed "${res.document.title}" (${res.document.pageCount} pages, ${res.document.chunkCount} sections) for 100% offline access.`
      );
      setActiveModal(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to import file.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleRemoteUrlImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remoteUrl.trim()) return;
    setActionError(null);
    setActionSuccess(null);
    setBusyMessage('Downloading authorized resource and building offline index…');
    try {
      const res = await importRemoteResourceToVault({
        url: remoteUrl.trim(),
        title: remoteTitle.trim() || undefined,
        departmentId: importDeptId,
        subject: importSubject,
        curriculumLevel: importLevel,
        authorityType: importAuthority,
      });
      setStats(res.stats);
      onStatsUpdated?.(res.stats);
      await refreshVault();
      setRemoteUrl('');
      setRemoteTitle('');
      setActionSuccess(
        `Downloaded "${res.document.title}" (${res.document.pageCount} pages) for offline use.`
      );
      setActiveModal(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Remote download failed.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleVoiceSearch = () => {
    if (voiceListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setVoiceListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      setActionError('Voice search requires browser SpeechRecognition support. Type your query above.');
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = 'en-US';
      rec.interimResults = true;
      rec.onresult = (ev) => {
        const last = ev.results[ev.results.length - 1];
        if (last?.[0]?.transcript) {
          setSearchQuery(last[0].transcript);
        }
      };
      rec.onerror = () => setVoiceListening(false);
      rec.onend = () => setVoiceListening(false);
      recognitionRef.current = rec;
      setVoiceListening(true);
      rec.start();
    } catch {
      setVoiceListening(false);
    }
  };

  const limitBytes = stats?.limitBytes ?? DEFAULT_VAULT_LIMIT_BYTES;
  const usedBytes = stats?.usedBytes ?? 0;
  const percentUsed = stats?.percentUsed ?? 0;
  const installedSet = useMemo(
    () => new Set(settings?.installedPackageIds ?? []),
    [settings]
  );

  const readerCurrentChunks = useMemo(
    () => readerChunks.filter((c) => c.pageStart <= readerPage && c.pageEnd >= readerPage),
    [readerChunks, readerPage]
  );

  const departmentDocs = useMemo(
    () => (activeDeptId ? documents.filter((d) => d.departmentId === activeDeptId) : []),
    [documents, activeDeptId]
  );

  const departmentPackages = useMemo(
    () =>
      activeDeptId
        ? VAULT_CATALOG_PACKAGES.filter((p) => p.departmentId === activeDeptId)
        : [],
    [activeDeptId]
  );

  const limitLabel =
    limitBytes >= 1024 * 1024 * 1024
      ? `${(limitBytes / (1024 * 1024 * 1024)).toFixed(0)} GB`
      : `${Math.round(limitBytes / (1024 * 1024))} MB`;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-slate-50 dark:bg-[#02060e] text-slate-900 dark:text-slate-100">
      {/* Subtle Futuristic Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(14,165,233,0.14),transparent_72%)] dark:bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(14,165,233,0.24),transparent_72%)]"
      />

      <div className="relative z-10 mx-auto w-full max-w-5xl px-3.5 sm:px-6 py-4 space-y-4 pb-8">
        {/* Top Header */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (readerDoc) {
                  setReaderDoc(null);
                  return;
                }
                if (activeDeptId) {
                  setActiveDeptId(null);
                  return;
                }
                onBack();
              }}
              aria-label={readerDoc || activeDeptId ? 'Back' : 'Back to Home'}
              className="w-11 h-11 rounded-full border border-slate-300 dark:border-sky-400/40 bg-white dark:bg-[#081529] text-slate-700 dark:text-sky-300 flex items-center justify-center shadow-sm dark:shadow-[0_0_16px_rgba(56,189,248,0.2)] hover:border-sky-400 transition shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <div className="w-11 h-11 rounded-full border border-sky-400/60 bg-sky-500/10 dark:bg-[#071932] text-sky-500 dark:text-[#38BDF8] flex items-center justify-center shadow-[0_0_20px_rgba(56,189,248,0.35)] shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>

            <div className="min-w-0">
              <div className="text-[11px] sm:text-xs font-medium tracking-[0.16em] uppercase text-sky-600 dark:text-sky-300/90 leading-tight truncate">
                JARVIS ZERO
              </div>
              <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight truncate">
                Knowledge Vault
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveModal('offline_status')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full border text-xs font-semibold min-h-[40px] whitespace-nowrap transition ${
                (stats?.offlineReadyCount ?? 0) > 0
                  ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 shadow-[0_0_14px_rgba(16,185,129,0.2)]'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
              }`}
              title="Inspect offline knowledge readiness"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500 dark:text-emerald-400" />
              <span>{(stats?.offlineReadyCount ?? 0) > 0 ? 'Offline Ready' : 'Empty Vault'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('settings')}
              aria-label="Knowledge Vault settings"
              className="w-11 h-11 rounded-full border border-slate-300 dark:border-sky-400/40 bg-white dark:bg-[#081529] text-slate-700 dark:text-sky-300 flex items-center justify-center shadow-sm dark:shadow-[0_0_16px_rgba(56,189,248,0.18)] hover:border-sky-400 transition shrink-0"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Feedback / Progress Notices */}
        {busyMessage && (
          <div className="rounded-2xl border border-sky-400/40 bg-sky-50 dark:bg-sky-950/50 px-4 py-2.5 text-xs font-medium text-sky-800 dark:text-sky-200 flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-sky-400 shrink-0 animate-spin" />
            <span>{busyMessage}</span>
          </div>
        )}
        {actionError && (
          <div className="rounded-2xl border border-rose-400/50 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2">
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              aria-label="Dismiss error"
              className="p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {actionSuccess && (
          <div className="rounded-2xl border border-emerald-400/50 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
            <span>{actionSuccess}</span>
            <button
              type="button"
              onClick={() => setActionSuccess(null)}
              aria-label="Dismiss notice"
              className="p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Hero Summary Banner */}
        <section className="rounded-2xl border border-slate-200 dark:border-sky-400/45 bg-white dark:bg-gradient-to-br dark:from-[#081933]/95 dark:via-[#051022]/95 dark:to-[#030914]/95 p-4 sm:p-5 shadow-md dark:shadow-[0_0_28px_rgba(14,165,233,0.18),inset_0_1px_0_rgba(125,211,252,0.16)]">
          <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border border-sky-400/35 bg-[#040c1a] flex items-center justify-center shrink-0 shadow-[0_0_24px_rgba(56,189,248,0.22)]">
              {!heroImgFailed ? (
                <img
                  src={HERO_IMAGE_SRC}
                  alt="Glowing holographic books representing offline Knowledge Vault"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <BookOpen className="w-12 h-12 text-sky-400" />
              )}
            </div>

            <div className="flex-1 min-w-0 w-full space-y-2 text-center sm:text-left">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-sky-200 tracking-tight">
                  Your Personal Knowledge Library
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300/90 mt-0.5">
                  Search, explore and learn — even without internet.
                </p>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600 dark:text-slate-300">
                    Storage Used:{' '}
                    <strong className="font-semibold text-sky-600 dark:text-sky-300 tabular-nums">
                      {formatBytesCompact(usedBytes)} / {limitLabel} ({percentUsed}%)
                    </strong>
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {stats?.documentCount ?? 0} docs · {stats?.chunkCount ?? 0} indexed sections
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-[#0b1b34] overflow-hidden border border-slate-300/50 dark:border-sky-400/20">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-500 via-cyan-400 to-sky-300 transition-[width] duration-300"
                    style={{ width: `${Math.max(percentUsed > 0 ? 3 : 0, Math.min(100, percentUsed))}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Search Input Bar */}
        <div className="rounded-2xl border border-slate-200 dark:border-sky-400/45 bg-white dark:bg-[#071326]/95 px-3.5 py-1.5 flex items-center gap-2.5 shadow-sm dark:shadow-[0_0_20px_rgba(14,165,233,0.14)] focus-within:border-sky-400">
          <Search className="w-5 h-5 text-sky-500 dark:text-sky-400 shrink-0" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              activeDepartment
                ? `Search inside ${activeDepartment.name}...`
                : 'Search the knowledge library...'
            }
            aria-label="Search the knowledge library"
            className="flex-1 bg-transparent py-2.5 text-sm sm:text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-400/80 focus:outline-none min-w-0"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={handleVoiceSearch}
            aria-label={voiceListening ? 'Stop voice search' : 'Voice search knowledge library'}
            className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center transition ${
              voiceListening
                ? 'bg-rose-500/20 text-rose-400'
                : 'text-sky-500 dark:text-sky-400 hover:bg-sky-500/10'
            }`}
          >
            {voiceListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {(
              [
                { id: 'all', label: 'All', icon: null },
                {
                  id: 'education',
                  label: 'Education',
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-4 h-4" aria-hidden="true">
                      <path d="M22 10l-10-5-10 5 10 5 10-5z" />
                      <path d="M6 12v5c3 2 9 2 12 0v-5" />
                    </svg>
                  ),
                },
                {
                  id: 'science',
                  label: 'Science',
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-4 h-4" aria-hidden="true">
                      <path d="M9 3h6M10 3v5l-5 9.5A2 2 0 0 0 6.8 20h10.4a2 2 0 0 0 1.8-2.5L14 8V3" />
                    </svg>
                  ),
                },
                {
                  id: 'technology',
                  label: 'Technology',
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-4 h-4" aria-hidden="true">
                      <rect x="6" y="6" width="12" height="12" rx="2" />
                      <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" />
                    </svg>
                  ),
                },
                {
                  id: 'general',
                  label: 'General',
                  icon: <Globe className="w-4 h-4" />,
                },
              ] as const
            ).map((tab) => {
              const active = categoryFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setCategoryFilter(tab.id);
                    setActiveDeptId(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px] transition ${
                    active
                      ? 'border-sky-400 bg-sky-500/20 text-sky-700 dark:text-white shadow-[0_0_18px_rgba(56,189,248,0.35)]'
                      : 'border-slate-300 dark:border-sky-400/30 bg-white dark:bg-[#081529] text-slate-700 dark:text-slate-200 hover:border-sky-400/60'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setMoreMenuOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px] transition ${
                moreMenuOpen || officialOnlyFilter
                  ? 'border-sky-400 bg-sky-500/15 text-sky-600 dark:text-sky-200'
                  : 'border-slate-300 dark:border-sky-400/30 bg-white dark:bg-[#081529] text-slate-700 dark:text-slate-200 hover:border-sky-400/60'
              }`}
            >
              <span>More</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>

          {moreMenuOpen && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 dark:border-sky-400/30 bg-white dark:bg-[#081529] p-2.5 text-xs">
              <button
                type="button"
                onClick={() => setOfficialOnlyFilter((v) => !v)}
                className={`px-3 py-1.5 rounded-xl border font-medium min-h-[36px] ${
                  officialOnlyFilter
                    ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                    : 'border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-300'
                }`}
              >
                {officialOnlyFilter ? 'Official Curriculum Only (Active)' : 'Filter: Official Curriculum Only'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveDeptId('uganda_education');
                  setMoreMenuOpen(false);
                }}
                className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:border-sky-400 min-h-[36px]"
              >
                Jump to Uganda S1–S4 Curriculum
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveModal('expand');
                  setMoreMenuOpen(false);
                }}
                className="px-3 py-1.5 rounded-xl border border-sky-400/40 bg-sky-500/10 text-sky-700 dark:text-sky-300 font-medium min-h-[36px]"
              >
                Import PDF / Expand Library
              </button>
            </div>
          )}
        </div>

        {/* Live Offline Search Results (when user types a search query) */}
        {searchQuery.trim() && (
          <section className="rounded-2xl border border-slate-200 dark:border-sky-400/35 bg-white dark:bg-[#071326] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-sky-200">
                {isSearching
                  ? 'Searching offline index…'
                  : `${searchResults.length} offline match(es) for "${searchQuery.trim()}"`}
              </h3>
              <button
                type="button"
                onClick={() =>
                  onAskJarvisAboutVault(
                    `Using my offline Knowledge Vault, explain: ${searchQuery.trim()}`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-500 min-h-[36px]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Ask JARVIS</span>
              </button>
            </div>

            {searchResults.length === 0 && !isSearching ? (
              <div className="text-xs text-slate-600 dark:text-slate-400 py-3">
                No matching sections found in downloaded Knowledge Vault materials. Try importing a PDF/DOCX or installing another subject pack.
              </div>
            ) : (
              <div className="space-y-2.5">
                {searchResults.map((hit) => {
                  const doc = documents.find((d) => d.id === hit.chunk.docId);
                  return (
                    <div
                      key={hit.chunk.id}
                      className="rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50 dark:bg-[#0b1b34]/75 p-3 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white">
                          {hit.chunk.docTitle}
                        </div>
                        <div className="text-[11px] text-sky-600 dark:text-sky-300 tabular-nums">
                          {authorityLabel(hit.chunk.authorityType)} · {hit.chunk.subject} · p. {hit.chunk.pageStart}
                        </div>
                      </div>
                      <div className="text-xs font-medium text-sky-700 dark:text-sky-300">
                        {hit.chunk.heading}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {hit.excerpt}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {doc && (
                          <button
                            type="button"
                            onClick={() => void openDocumentReader(doc, hit.chunk.pageStart)}
                            className="px-3 py-1.5 rounded-lg border border-sky-400/40 text-xs font-medium text-sky-700 dark:text-sky-300 hover:bg-sky-500/10 min-h-[36px]"
                          >
                            Open Page {hit.chunk.pageStart}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onAskJarvisAboutVault(
                              `Explain this section from "${hit.chunk.docTitle}" (p. ${hit.chunk.pageStart}, ${hit.chunk.heading}):\n\n${hit.chunk.text}`,
                              hit.chunk.docTitle
                            )
                          }
                          className="px-3 py-1.5 rounded-lg bg-sky-600/15 text-sky-700 dark:text-sky-300 text-xs font-medium hover:bg-sky-600/25 min-h-[36px]"
                        >
                          Explain with JARVIS
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Active Department Drilldown OR Main Department Grid */}
        {activeDepartment ? (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-sky-400/35 bg-white dark:bg-[#081529] p-4">
              <div className="flex items-center gap-3 min-w-0">
                <DepartmentIcon id={activeDepartment.id} />
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                    {activeDepartment.name}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {activeDepartment.description}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setImportDeptId(activeDepartment.id);
                    setImportSubject(activeDepartment.subjects[0] || 'General');
                    setActiveModal('expand');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-500 min-h-[40px]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Resource</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveDeptId(null)}
                  className="px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 text-xs font-medium min-h-[40px]"
                >
                  All Departments
                </button>
              </div>
            </div>

            {/* Curriculum Subject Scope Tags (clean unboxed typographic list) */}
            <div className="rounded-2xl border border-slate-200 dark:border-sky-400/25 bg-white dark:bg-[#071326] p-4 space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-sky-300">
                Covered Subjects & Topics
              </h3>
              <div className="flex flex-wrap gap-2">
                {activeDepartment.subjects.map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setSearchQuery(sub)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-sky-400/25 bg-slate-50 dark:bg-[#0b1b34] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-sky-400 transition min-h-[36px]"
                  >
                    {sub}
                  </button>
                ))}
              </div>
            </div>

            {/* Downloaded Documents in this Department */}
            <div className="space-y-2.5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-sky-200">
                Downloaded Offline Resources ({departmentDocs.length})
              </h3>
              {departmentDocs.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-sky-400/25 bg-white dark:bg-[#071326] p-5 text-xs text-slate-600 dark:text-slate-300 space-y-2">
                  <p>No resources downloaded in {activeDepartment.name} yet.</p>
                  <p className="text-slate-500 dark:text-slate-400">
                    Install a curated study pack below or import your own PDF/DOCX curriculum file.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {departmentDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="rounded-2xl border border-slate-200 dark:border-sky-400/35 bg-white dark:bg-[#081529] p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[11px] font-medium text-sky-600 dark:text-sky-300">
                            {authorityLabel(doc.authorityType)} · {doc.subject}
                          </div>
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug mt-0.5">
                            {doc.title}
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleToggleFavorite(doc.id)}
                          aria-label={doc.isFavorite ? 'Remove favorite' : 'Favorite resource'}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-amber-400"
                        >
                          <Star
                            className={`w-4 h-4 ${doc.isFavorite ? 'fill-amber-400 text-amber-400' : ''}`}
                          />
                        </button>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                        {doc.summary}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        <span>
                          {doc.pageCount} pages · {formatBytesCompact(doc.sizeBytes)} · Offline Ready
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void openDocumentReader(doc, 1)}
                            className="px-3 py-1.5 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-500 min-h-[36px]"
                          >
                            Read Offline
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteDocument(doc.id)}
                            aria-label={`Delete ${doc.title}`}
                            className="p-2 rounded-xl text-slate-400 hover:text-rose-400 min-h-[36px] min-w-[36px] flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Available Downloadable Packs for this Department */}
            {departmentPackages.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-sky-200">
                  Available Knowledge Packages
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {departmentPackages.map((pkg) => {
                    const installed = installedSet.has(pkg.id);
                    return (
                      <div
                        key={pkg.id}
                        className="rounded-2xl border border-slate-200 dark:border-sky-400/30 bg-white dark:bg-[#071326] p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="text-[11px] font-medium text-sky-600 dark:text-sky-300">
                            {authorityLabel(pkg.authorityType)} · {pkg.license}
                          </div>
                          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                            {pkg.title}
                          </h4>
                          <p className="text-xs text-slate-600 dark:text-slate-300">
                            {pkg.description}
                          </p>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                          <span className="text-slate-500 dark:text-slate-400">
                            {pkg.isFutureSlot
                              ? 'Future Expansion Slot'
                              : `${formatBytesCompact(pkg.estimatedSizeBytes)} · ${pkg.pageCount} pages`}
                          </span>
                          {!pkg.isFutureSlot && (
                            <button
                              type="button"
                              disabled={installed}
                              onClick={() => setPendingConfirmPkg(pkg)}
                              className={`px-3.5 py-2 rounded-xl text-xs font-semibold min-h-[38px] ${
                                installed
                                  ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                                  : 'bg-sky-600 text-white hover:bg-sky-500'
                              }`}
                            >
                              {installed ? 'Downloaded' : 'Download Pack'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        ) : (
          /* Subject Departments Grid (Matching Attached Reference Layout) */
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-sky-500 dark:text-sky-400" />
                <h2 className="text-base font-bold text-slate-900 dark:text-sky-300">
                  Subject Departments
                </h2>
              </div>
              {loading && (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Loading index…
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 sm:gap-3">
              {filteredDepartments.map((dept) => {
                const downloadedCount = docCountsByDepartment.get(dept.id) ?? 0;
                const packCount = availablePacksCountByDepartment.get(dept.id) ?? 0;
                const displayCount = downloadedCount > 0 ? downloadedCount : packCount;
                const unitLabel =
                  downloadedCount > 0
                    ? `${downloadedCount} ${downloadedCount === 1 ? 'resource' : 'resources'}`
                    : `${packCount} pack${packCount === 1 ? '' : 's'} · ${dept.subjects.length} topics`;

                return (
                  <button
                    key={dept.id}
                    type="button"
                    onClick={() => setActiveDeptId(dept.id)}
                    className="group rounded-2xl border border-slate-200 dark:border-sky-400/45 bg-white dark:bg-gradient-to-b dark:from-[#0b1f3b]/95 dark:to-[#050f22]/95 px-3 py-3.5 text-center flex flex-col items-center justify-center gap-2 min-h-[104px] shadow-sm dark:shadow-[0_0_18px_rgba(14,165,233,0.12),inset_0_1px_0_rgba(125,211,252,0.14)] hover:border-sky-400 dark:hover:border-sky-300 hover:shadow-[0_0_24px_rgba(56,189,248,0.28)] active:scale-[0.98] transition-all"
                  >
                    <div className="h-8 flex items-center justify-center">
                      <DepartmentIcon id={dept.id} />
                    </div>
                    <div className="space-y-0.5 min-w-0 w-full">
                      <div className="text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-white leading-tight truncate">
                        {dept.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-300/80 tabular-nums truncate">
                        {displayCount > 0 ? unitLabel : `${dept.subjects.length} topics`}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* My Library Section (Matching Attached Reference Layout) */}
        <section className="space-y-2.5 pt-1">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-sky-500 dark:text-sky-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-sky-300">
              My Library
            </h2>
          </div>

          {/* Row 1: 4 Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setActiveModal('downloaded')}
              className="rounded-2xl border border-slate-200 dark:border-sky-400/40 bg-white dark:bg-gradient-to-br dark:from-[#091a34]/95 dark:to-[#050d1c]/95 px-3.5 py-3 text-left flex items-center justify-between gap-2 min-h-[74px] hover:border-sky-400 transition"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="w-6 h-6 text-sky-500 dark:text-sky-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-white leading-tight truncate">
                    Downloaded Documents
                  </div>
                  <div className="text-[11px] text-sky-600 dark:text-sky-300 mt-0.5 tabular-nums">
                    {documents.length} {documents.length === 1 ? 'file' : 'files'}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('recent')}
              className="rounded-2xl border border-slate-200 dark:border-sky-400/40 bg-white dark:bg-gradient-to-br dark:from-[#091a34]/95 dark:to-[#050d1c]/95 px-3.5 py-3 text-left flex items-center justify-between gap-2 min-h-[74px] hover:border-sky-400 transition"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="w-6 h-6 text-sky-500 dark:text-sky-400 shrink-0" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <polyline points="12 7 12 12 15.5 14" strokeLinecap="round" />
                </svg>
                <div className="min-w-0">
                  <div className="text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-white leading-tight truncate">
                    Recent Access
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-300 mt-0.5 truncate">
                    {formatRelativeTime(recentDocs[0]?.lastAccessedAt)}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('favorites')}
              className="rounded-2xl border border-slate-200 dark:border-sky-400/40 bg-white dark:bg-gradient-to-br dark:from-[#091a34]/95 dark:to-[#050d1c]/95 px-3.5 py-3 text-left flex items-center justify-between gap-2 min-h-[74px] hover:border-sky-400 transition"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Star className="w-6 h-6 text-amber-400 fill-amber-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-white leading-tight truncate">
                    Favourite Resources
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-300 mt-0.5 tabular-nums">
                    {favoriteDocs.length} {favoriteDocs.length === 1 ? 'item' : 'items'}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('offline_status')}
              className="rounded-2xl border border-slate-200 dark:border-sky-400/40 bg-white dark:bg-gradient-to-br dark:from-[#091a34]/95 dark:to-[#050d1c]/95 px-3.5 py-3 text-left flex items-center justify-between gap-2 min-h-[74px] hover:border-sky-400 transition"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <WifiOff className="w-6 h-6 text-emerald-500 dark:text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-white leading-tight truncate">
                    Offline Mode
                  </div>
                  <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                    {(stats?.offlineReadyCount ?? 0) > 0 ? 'Active' : 'Ready'}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          </div>

          {/* Row 2: 4 Action Controls */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setActiveModal('expand')}
              className="rounded-2xl border border-sky-500 dark:border-sky-400 bg-sky-50 dark:bg-gradient-to-r dark:from-[#0c274d] dark:to-[#071832] px-3.5 py-3 text-left flex items-center gap-2.5 min-h-[56px] shadow-sm dark:shadow-[0_0_20px_rgba(56,189,248,0.28)] hover:brightness-110 transition"
            >
              <Download className="w-5 h-5 text-sky-600 dark:text-sky-300 shrink-0" />
              <span className="text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-white leading-tight">
                Download More Resources
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('manage')}
              className="rounded-2xl border border-slate-200 dark:border-sky-400/40 bg-white dark:bg-[#081529] px-3.5 py-3 text-left flex items-center gap-2.5 min-h-[56px] hover:border-sky-400 transition"
            >
              <Trash2 className="w-5 h-5 text-pink-500 dark:text-pink-400 shrink-0" />
              <span className="text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-white leading-tight">
                Manage Library
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('info')}
              className="rounded-2xl border border-slate-200 dark:border-sky-400/40 bg-white dark:bg-[#081529] px-3.5 py-3 text-left flex items-center gap-2.5 min-h-[56px] hover:border-sky-400 transition"
            >
              <BookOpen className="w-5 h-5 text-sky-500 dark:text-sky-400 shrink-0" />
              <span className="text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-white leading-tight">
                View Library Info
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('about')}
              className="rounded-2xl border border-slate-200 dark:border-sky-400/40 bg-white dark:bg-[#081529] px-3.5 py-3 text-left flex items-center gap-2.5 min-h-[56px] hover:border-sky-400 transition"
            >
              <Info className="w-5 h-5 text-sky-500 dark:text-sky-400 shrink-0" />
              <span className="text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-white leading-tight">
                About the Vault
              </span>
            </button>
          </div>
        </section>
      </div>

      {/* Offline Document Reader Overlay */}
      {readerDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`Reading ${readerDoc.title}`}
        >
          <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 dark:border-sky-400/40 bg-white dark:bg-[#061121] shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-sky-400/25 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-sky-600 dark:text-sky-300 truncate">
                  {authorityLabel(readerDoc.authorityType)} · {readerDoc.subject} · {readerDoc.license}
                </div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  {readerDoc.title}
                </h3>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleToggleFavorite(readerDoc.id)}
                  className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/10"
                  aria-label="Toggle favorite"
                >
                  <Star
                    className={`w-4 h-4 ${
                      readerDoc.isFavorite ? 'fill-amber-400 text-amber-400' : 'text-slate-400'
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setReaderDoc(null)}
                  className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
                  aria-label="Close document reader"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {readerCurrentChunks.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No indexed text found on page {readerPage}. Use Prev/Next page below.
                </p>
              ) : (
                readerCurrentChunks.map((chunk) => (
                  <article key={chunk.id} className="space-y-2">
                    <div className="text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-300">
                      Page {chunk.pageStart} — {chunk.heading}
                    </div>
                    <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                      {chunk.text}
                    </p>
                  </article>
                ))
              )}
            </div>

            <div className="px-4 py-3 border-t border-slate-200 dark:border-sky-400/25 bg-slate-50 dark:bg-[#040c18] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs tabular-nums">
                <button
                  type="button"
                  disabled={readerPage <= 1}
                  onClick={() => setReaderPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-white/15 disabled:opacity-40 min-h-[38px]"
                >
                  Previous
                </button>
                <span className="text-slate-700 dark:text-slate-300 font-medium">
                  Page {readerPage} / {readerDoc.pageCount}
                </span>
                <button
                  type="button"
                  disabled={readerPage >= readerDoc.pageCount}
                  onClick={() => setReaderPage((p) => Math.min(readerDoc.pageCount, p + 1))}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-white/15 disabled:opacity-40 min-h-[38px]"
                >
                  Next
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  const content = readerCurrentChunks.map((c) => c.text).join('\n\n');
                  const docName = readerDoc.title;
                  const pg = readerPage;
                  setReaderDoc(null);
                  onAskJarvisAboutVault(
                    `Using Knowledge Vault document "${docName}" (p. ${pg}), explain these key concepts clearly:\n\n${content.slice(0, 1800)}`,
                    docName
                  );
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-500 min-h-[40px]"
              >
                <Sparkles className="w-4 h-4" />
                <span>Ask JARVIS to Explain Page</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pre-Download Size & Mobile-Data Confirmation Modal */}
      {pendingConfirmPkg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-sky-400/40 bg-white dark:bg-[#081529] p-5 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Confirm Offline Knowledge Download
            </h3>
            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <p className="font-semibold text-slate-900 dark:text-sky-200">
                {pendingConfirmPkg.title}
              </p>
              <p>
                Package Size:{' '}
                <strong className="tabular-nums">
                  {formatBytesCompact(pendingConfirmPkg.estimatedSizeBytes)}
                </strong>{' '}
                · {pendingConfirmPkg.pageCount} pages
              </p>
              <p>License: {pendingConfirmPkg.license}</p>
              <p className="text-sky-600 dark:text-sky-300">
                Resources are indexed locally for offline use. Storage remains separate from AI model weights.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingConfirmPkg(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-white/15 text-xs font-medium min-h-[40px]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleInstallPackage(pendingConfirmPkg)}
                className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-500 min-h-[40px]"
              >
                Download &amp; Index
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sub-Panels / Modals for My Library & Settings */}
      {activeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-200 dark:border-sky-400/40 bg-white dark:bg-[#061121] shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-sky-400/25 flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                {activeModal === 'downloaded'
                  ? `Downloaded Documents (${documents.length})`
                  : activeModal === 'recent'
                    ? 'Recent Access'
                    : activeModal === 'favorites'
                      ? `Favourite Resources (${favoriteDocs.length})`
                      : activeModal === 'offline_status'
                        ? 'Offline Knowledge Status'
                        : activeModal === 'expand'
                          ? 'Expand Knowledge Vault'
                          : activeModal === 'manage'
                            ? 'Manage Library & Storage'
                            : activeModal === 'info'
                              ? 'Library Architecture & Statistics'
                              : activeModal === 'about'
                                ? 'About JARVIS Knowledge Vault'
                                : 'Knowledge Vault Settings'}
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Close panel"
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs sm:text-sm">
              {(activeModal === 'downloaded' ||
                activeModal === 'recent' ||
                activeModal === 'favorites') && (
                <div className="space-y-2.5">
                  {(() => {
                    const list =
                      activeModal === 'recent'
                        ? recentDocs
                        : activeModal === 'favorites'
                          ? favoriteDocs
                          : documents;
                    if (list.length === 0) {
                      return (
                        <p className="text-slate-500 dark:text-slate-400 py-4 text-center">
                          {activeModal === 'recent'
                            ? 'Open any Knowledge Vault document to track recent access here.'
                            : activeModal === 'favorites'
                              ? 'Tap the star icon on any resource to save favourites here.'
                              : 'No documents downloaded yet.'}
                        </p>
                      );
                    }
                    return list.map((doc) => (
                      <div
                        key={doc.id}
                        className="rounded-xl border border-slate-200 dark:border-sky-400/25 bg-slate-50 dark:bg-[#0a1930] p-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white truncate">
                            {doc.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {authorityLabel(doc.authorityType)} · {doc.subject} · {doc.pageCount} pp ·{' '}
                            {formatBytesCompact(doc.sizeBytes)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveModal(null);
                              void openDocumentReader(doc, 1);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-semibold min-h-[36px]"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteDocument(doc.id)}
                            aria-label={`Delete ${doc.title}`}
                            className="p-2 rounded-lg text-slate-400 hover:text-rose-400 min-h-[36px]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              )}

              {activeModal === 'expand' && (
                <div className="space-y-5">
                  {/* 1. Curated Curriculum & Subject Packs */}
                  <div className="space-y-2.5">
                    <h4 className="font-bold text-slate-900 dark:text-sky-300">
                      1. Curated Offline Knowledge Packages
                    </h4>
                    <div className="space-y-2">
                      {VAULT_CATALOG_PACKAGES.map((pkg) => {
                        const installed = installedSet.has(pkg.id);
                        return (
                          <div
                            key={pkg.id}
                            className="rounded-xl border border-slate-200 dark:border-sky-400/25 bg-slate-50 dark:bg-[#0a1930] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="text-[11px] font-medium text-sky-600 dark:text-sky-300">
                                {authorityLabel(pkg.authorityType)} · {pkg.license}
                              </div>
                              <div className="font-semibold text-slate-900 dark:text-white">
                                {pkg.title}
                              </div>
                              <div className="text-xs text-slate-600 dark:text-slate-400">
                                {pkg.description}
                              </div>
                            </div>
                            {pkg.isFutureSlot ? (
                              <span className="text-[11px] text-slate-400 whitespace-nowrap">
                                Future Package Slot
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={installed}
                                onClick={() => setPendingConfirmPkg(pkg)}
                                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px] ${
                                  installed
                                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                    : 'bg-sky-600 text-white hover:bg-sky-500'
                                }`}
                              >
                                {installed
                                  ? 'Installed'
                                  : `Install (${formatBytesCompact(pkg.estimatedSizeBytes)})`}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 2. Import Local PDF / DOCX / Markdown */}
                  <div className="rounded-2xl border border-slate-200 dark:border-sky-400/30 bg-slate-50 dark:bg-[#0a1930] p-4 space-y-3">
                    <h4 className="font-bold text-slate-900 dark:text-sky-300 flex items-center gap-2">
                      <Upload className="w-4 h-4" />
                      <span>2. Import Local Curriculum PDF, DOCX, or Text</span>
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      <label className="space-y-1">
                        <span className="text-slate-500 dark:text-slate-300">Department</span>
                        <select
                          value={importDeptId}
                          onChange={(e) => setImportDeptId(e.target.value as VaultDepartmentId)}
                          className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#061121] px-3 py-2 min-h-[40px]"
                        >
                          {VAULT_DEPARTMENTS.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-500 dark:text-slate-300">Authority Tier</span>
                        <select
                          value={importAuthority}
                          onChange={(e) =>
                            setImportAuthority(e.target.value as VaultAuthorityType)
                          }
                          className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#061121] px-3 py-2 min-h-[40px]"
                        >
                          <option value="official_curriculum">Official Curriculum Document</option>
                          <option value="supplementary_oer">Supplementary Learning Resource</option>
                          <option value="user_imported">Personal Study Material</option>
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-500 dark:text-slate-300">Subject</span>
                        <input
                          type="text"
                          value={importSubject}
                          onChange={(e) => setImportSubject(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#061121] px-3 py-2 min-h-[40px]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-500 dark:text-slate-300">Level / Notes</span>
                        <input
                          type="text"
                          value={importLevel}
                          onChange={(e) => setImportLevel(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#061121] px-3 py-2 min-h-[40px]"
                        />
                      </label>
                    </div>
                    <button
                      type="button"
                      onClick={() => localFileInputRef.current?.click()}
                      className="w-full py-2.5 px-4 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-500 min-h-[44px] flex items-center justify-center gap-2"
                    >
                      <FolderOpen className="w-4 h-4" />
                      <span>Select PDF, DOCX, Markdown, or Text from Device</span>
                    </button>
                  </div>

                  {/* 3. Fetch Public Educational HTTPS URL */}
                  <form
                    onSubmit={(e) => void handleRemoteUrlImport(e)}
                    className="rounded-2xl border border-slate-200 dark:border-sky-400/25 bg-slate-50 dark:bg-[#0a1930] p-4 space-y-2.5"
                  >
                    <h4 className="font-bold text-slate-900 dark:text-sky-300">
                      3. Download Authorized Public HTTPS Educational URL
                    </h4>
                    <input
                      type="url"
                      value={remoteUrl}
                      onChange={(e) => setRemoteUrl(e.target.value)}
                      placeholder="https://example.org/open-biology-syllabus.pdf"
                      className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#061121] px-3 py-2 text-xs min-h-[40px]"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={remoteTitle}
                        onChange={(e) => setRemoteTitle(e.target.value)}
                        placeholder="Optional custom document title"
                        className="flex-1 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#061121] px-3 py-2 text-xs min-h-[40px]"
                      />
                      <button
                        type="submit"
                        disabled={!remoteUrl.trim()}
                        className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold disabled:opacity-40 min-h-[40px]"
                      >
                        Download
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {(activeModal === 'manage' || activeModal === 'settings') && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-slate-200 dark:border-sky-400/25 bg-slate-50 dark:bg-[#0a1930] p-4 space-y-2">
                    <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                      <HardDrive className="w-4 h-4 text-sky-400" />
                      <span>Isolated Knowledge Vault Storage</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Vault storage is kept strictly separate from JARVIS chat history and AI model caches.
                    </p>
                    <div className="text-xs tabular-nums text-sky-600 dark:text-sky-300">
                      Used: {formatBytesCompact(usedBytes)} / {limitLabel} ({percentUsed}%)
                      {stats?.deviceQuotaBytes
                        ? ` · Device browser quota: ${formatBytesCompact(stats.deviceQuotaBytes)}`
                        : ''}
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={async () => {
                          if (!settings) return;
                          const next = { ...settings, storageLimitBytes: MODEST_VAULT_LIMIT_BYTES };
                          await saveVaultSettings(next);
                          await refreshVault();
                        }}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-medium min-h-[36px] ${
                          limitBytes === MODEST_VAULT_LIMIT_BYTES
                            ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                            : 'border-slate-300 dark:border-white/15'
                        }`}
                      >
                        500 MB Target
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!settings) return;
                          const next = { ...settings, storageLimitBytes: DEFAULT_VAULT_LIMIT_BYTES };
                          await saveVaultSettings(next);
                          await refreshVault();
                        }}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-medium min-h-[36px] ${
                          limitBytes === DEFAULT_VAULT_LIMIT_BYTES
                            ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                            : 'border-slate-300 dark:border-white/15'
                        }`}
                      >
                        1 GB Target
                      </button>
                    </div>
                  </div>

                  <div className="flex justify-between items-center rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5">
                    <div className="text-xs text-rose-700 dark:text-rose-200">
                      Clear all downloaded Knowledge Vault documents &amp; local search index
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await clearAllVaultData();
                        await refreshVault();
                        setActionSuccess('Knowledge Vault cleared.');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold min-h-[36px]"
                    >
                      Clear Vault
                    </button>
                  </div>
                </div>
              )}

              {activeModal === 'offline_status' && (
                <div className="space-y-3 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                  <div className="flex items-center gap-2 font-semibold text-emerald-500">
                    <ShieldCheck className="w-5 h-5" />
                    <span>Offline Storage &amp; Indexing Verification</span>
                  </div>
                  <p>
                    {stats?.offlineReadyCount ?? 0} document(s) and {stats?.chunkCount ?? 0}{' '}
                    searchable curriculum sections are stored locally in IndexedDB/OPFS and continue working with zero internet connection.
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Browser Preview vs. Standalone Android APK: In this browser preview, offline document viewing and local BM25 keyword search work offline once downloaded, whereas AI chat explanations still require server connectivity to Gemini. In the eventual standalone Android APK, the same Vault adapter maps to native Android SQLite FTS5 + local model inference for full air-gapped operation.
                  </p>
                </div>
              )}

              {activeModal === 'info' && (
                <div className="space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                  <p>
                    <strong>Total Documents:</strong>{' '}
                    <span className="tabular-nums">{stats?.documentCount ?? 0}</span>
                  </p>
                  <p>
                    <strong>Indexed Search Sections:</strong>{' '}
                    <span className="tabular-nums">{stats?.chunkCount ?? 0}</span>
                  </p>
                  <p>
                    <strong>Official Curriculum Documents:</strong>{' '}
                    <span className="tabular-nums">
                      {documents.filter((d) => d.authorityType === 'official_curriculum').length}
                    </span>
                  </p>
                  <p>
                    <strong>Supplementary / User Imported:</strong>{' '}
                    <span className="tabular-nums">
                      {documents.filter((d) => d.authorityType !== 'official_curriculum').length}
                    </span>
                  </p>
                  <p>
                    <strong>Storage Persistence:</strong>{' '}
                    {stats?.persistentStorageGranted ? 'Granted' : 'Standard Browser Quota'}
                  </p>
                </div>
              )}

              {activeModal === 'about' && (
                <div className="space-y-3 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  <p>
                    <strong>JARVIS Knowledge Vault</strong> gives JARVIS ZERO a fast, verifiable offline knowledge library prioritized around the{' '}
                    <strong>Uganda Lower Secondary Curriculum (S1–S4)</strong>, General Science, and Technology &amp; AI.
                  </p>
                  <p>
                    <strong>Copyright &amp; Attribution:</strong> JARVIS strictly distinguishes official curriculum references from supplementary open educational resources (OER) and personal imported PDFs, and never fabricates page numbers or citations.
                  </p>
                  <p>
                    <strong>Hybrid Architecture:</strong> Built cleanly with modular storage adapters so the web PWA (`IndexedDB` + OPFS) upgrades directly to Android native `SQLite FTS5` and local APK storage without rebuilding JARVIS ZERO.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <input
        ref={localFileInputRef}
        type="file"
        accept=".pdf,.docx,.md,.markdown,.txt,.csv,.json"
        onChange={(e) => {
          void handleLocalFilesImport(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />
    </div>
  );
};
