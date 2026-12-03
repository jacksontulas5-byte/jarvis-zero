import React, { useMemo, useState } from 'react';
import {
  Archive,
  BookOpen,
  Bot,
  Brain,
  CalendarCheck2,
  Check,
  Cpu,
  Download,
  FileText,
  Folder as FolderIcon,
  FolderPlus,
  Globe,
  Keyboard,
  Layers,
  MessageSquare,
  MoreVertical,
  Pencil,
  Plus,
  Radio,
  Search,
  Settings,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { ActiveView, Conversation, Folder } from '../types';
import { BrandMark } from './BrandMark';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  conversations: Conversation[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onRenameConversation: (id: string, title: string) => void;
  onDeleteConversation: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onToggleArchive: (id: string) => void;
  onMoveConversationToFolder: (id: string, folderId: string | null) => void;
  onSaveConversationAsDocument: (conv: Conversation) => void;
  onExportConversation: (conv: Conversation, format: 'markdown' | 'pdf' | 'text') => void;
  folders: Folder[];
  onCreateFolder: (name: string, kind: 'chat' | 'document') => void;
  onDeleteFolder: (id: string) => void;
  documentsCount: number;
  memoriesCount: number;
  pinnedFactsCount?: number;
  savedNotesCount?: number;
  researchCount?: number;
  multimodalCount?: number;
  activeWorkflowsCount?: number;
  corePendingCount?: number;
  openTasksCount?: number;
  vaultDocsCount?: number;
  voiceActive?: boolean;
  memoryEnabled: boolean;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
  onOpenLocalMemory?: () => void;
  onOpenShortcuts?: () => void;
  isMac?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onClose,
  activeView,
  onSelectView,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewChat,
  onRenameConversation,
  onDeleteConversation,
  onToggleFavorite,
  onToggleArchive,
  onMoveConversationToFolder,
  onSaveConversationAsDocument,
  onExportConversation,
  folders,
  onCreateFolder,
  onDeleteFolder,
  documentsCount,
  memoriesCount,
  pinnedFactsCount = 0,
  savedNotesCount = 0,
  researchCount = 0,
  multimodalCount = 0,
  activeWorkflowsCount = 0,
  corePendingCount = 0,
  openTasksCount = 0,
  vaultDocsCount = 0,
  voiceActive = false,
  memoryEnabled,
  searchInputRef,
  onOpenLocalMemory,
  onOpenShortcuts,
  isMac = false,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'favorites' | 'archived'>('all');
  const [selectedFolderId, setSelectedFolderId] = useState<string | 'all'>('all');
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [menuConvId, setMenuConvId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const chatFolders = useMemo(
    () => folders.filter((f) => f.kind === 'chat'),
    [folders]
  );

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter((c) => {
      if (filterTab === 'archived') {
        if (!c.isArchived) return false;
      } else if (filterTab === 'favorites') {
        if (!c.isFavorite || c.isArchived) return false;
      } else {
        if (c.isArchived) return false;
      }

      if (selectedFolderId !== 'all' && c.folderId !== selectedFolderId) {
        return false;
      }

      if (!q) return true;
      if (c.title.toLowerCase().includes(q)) return true;
      return c.messages.some((m) => m.content.toLowerCase().includes(q));
    });
  }, [conversations, filterTab, selectedFolderId, searchQuery]);

  const handleAddFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    onCreateFolder(trimmed, 'chat');
    setNewFolderName('');
    setShowNewFolder(false);
  };

  const commitRename = (id: string) => {
    const trimmed = renameDraft.trim();
    if (trimmed) onRenameConversation(id, trimmed);
    setRenamingId(null);
  };

  const sidebarContent = (
    <aside className="flex flex-col h-full w-[296px] sm:w-[308px] bg-white dark:bg-[#0d121c] border-r border-slate-200 dark:border-slate-800/90 select-none">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200 dark:border-slate-800/80">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandMark size={28} />
          <span className="font-bold text-base tracking-tight whitespace-nowrap">
            <span className="text-slate-900 dark:text-white">JARVIS </span>
            <span className="text-sky-500 dark:text-sky-400">ZERO</span>
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="lg:hidden p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[44px] min-w-[44px] flex items-center justify-center"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary New Chat + View Switcher */}
      <div className="p-3 space-y-2 border-b border-slate-200 dark:border-slate-800/80">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onSelectView('chat');
            onClose();
          }}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-sky-600 text-white font-medium text-sm px-4 py-2.5 hover:bg-sky-500 active:scale-[0.98] transition min-h-[44px]"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span className="whitespace-nowrap">New Chat</span>
          <span className="hidden lg:inline ml-auto font-mono text-[11px] opacity-80">
            {isMac ? '⌘N' : 'Ctrl+N'}
          </span>
        </button>

        <nav className="grid grid-cols-2 gap-1.5 pt-1" aria-label="Workspace sections">
          <button
            type="button"
            onClick={() => {
              onSelectView('core');
              onClose();
            }}
            className={`col-span-2 flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-medium transition min-h-[42px] ${
              activeView === 'core'
                ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-sky-300'
                : 'text-slate-700 dark:text-slate-200 bg-slate-100/80 dark:bg-slate-800/40 hover:bg-slate-100 dark:hover:bg-slate-800/70'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Cpu className="w-4 h-4 shrink-0 text-sky-500" />
              <span className="truncate font-semibold">JARVIS CORE</span>
            </span>
            <span className="tabular-nums text-[11px] opacity-80">
              {corePendingCount > 0 ? `${corePendingCount} pending` : isMac ? '⌘0' : 'Ctrl+0'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectView('chat');
              onClose();
            }}
            className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium transition min-h-[40px] ${
              activeView === 'chat'
                ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-sky-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
            }`}
          >
            <MessageSquare className="w-4 h-4 shrink-0" />
            <span className="truncate">Chats</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectView('voice');
              onClose();
            }}
            className={`flex items-center justify-between gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition min-h-[40px] ${
              activeView === 'voice'
                ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-sky-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Radio className="w-4 h-4 shrink-0" />
              <span className="truncate">Voice</span>
            </span>
            {voiceActive && (
              <span className="text-[10px] font-semibold text-rose-500 dark:text-rose-400">
                Live
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectView('agent');
              onClose();
            }}
            className={`flex items-center justify-between gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition min-h-[40px] ${
              activeView === 'agent'
                ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-sky-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Bot className="w-4 h-4 shrink-0" />
              <span className="truncate">Agent Hub</span>
            </span>
            <span className="tabular-nums opacity-75">{activeWorkflowsCount}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectView('productivity');
              onClose();
            }}
            className={`flex items-center justify-between gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition min-h-[40px] ${
              activeView === 'productivity'
                ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-sky-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <CalendarCheck2 className="w-4 h-4 shrink-0" />
              <span className="truncate">Planner</span>
            </span>
            <span className="tabular-nums opacity-75">{openTasksCount}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectView('research');
              onClose();
            }}
            className={`flex items-center justify-between gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition min-h-[40px] ${
              activeView === 'research'
                ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-sky-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Globe className="w-4 h-4 shrink-0" />
              <span className="truncate">Research</span>
            </span>
            <span className="tabular-nums opacity-75">{researchCount}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectView('multimodal');
              onClose();
            }}
            className={`flex items-center justify-between gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition min-h-[40px] ${
              activeView === 'multimodal'
                ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-sky-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Layers className="w-4 h-4 shrink-0" />
              <span className="truncate">Multimodal</span>
            </span>
            <span className="tabular-nums opacity-75">{multimodalCount}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectView('documents');
              onClose();
            }}
            className={`flex items-center justify-between gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition min-h-[40px] ${
              activeView === 'documents'
                ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-sky-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <FileText className="w-4 h-4 shrink-0" />
              <span className="truncate">Docs</span>
            </span>
            <span className="tabular-nums opacity-75">{documentsCount}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectView('memory');
              onClose();
            }}
            className={`flex items-center justify-between gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition min-h-[40px] ${
              activeView === 'memory'
                ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-sky-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Brain className="w-4 h-4 shrink-0" />
              <span className="truncate">Memory</span>
            </span>
            <span className="tabular-nums opacity-75">
              {memoryEnabled ? memoriesCount : 'Off'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectView('vault');
              onClose();
            }}
            className={`col-span-2 flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-medium transition min-h-[40px] ${
              activeView === 'vault'
                ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-sky-300'
                : 'text-slate-700 dark:text-slate-200 border border-sky-500/20 bg-sky-500/5 hover:bg-sky-500/15'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <BookOpen className="w-4 h-4 shrink-0 text-sky-500" />
              <span className="truncate font-semibold">Knowledge Vault</span>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400">Offline</span>
            </span>
            <span className="tabular-nums opacity-75">{vaultDocsCount} docs</span>
          </button>

          {onOpenLocalMemory && (
            <button
              type="button"
              onClick={() => {
                onOpenLocalMemory();
                onClose();
              }}
              className="col-span-2 flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-medium text-cyan-700 dark:text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/20 transition min-h-[40px]"
            >
              <span className="flex items-center gap-2 min-w-0">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-4 h-4 shrink-0"
                  aria-hidden="true"
                >
                  <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                  <polyline points="17 21 17 13 7 13 7 21" />
                  <polyline points="7 3 7 8 15 8" />
                </svg>
                <span className="truncate font-semibold">Memory &amp; Notes</span>
              </span>
              <span className="tabular-nums text-[11px] opacity-90">
                {pinnedFactsCount} · {savedNotesCount}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onSelectView('settings');
              onClose();
            }}
            className={`col-span-2 flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium transition min-h-[40px] ${
              activeView === 'settings'
                ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-sky-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span className="truncate">Settings</span>
          </button>
        </nav>
      </div>

      {/* Search & Filters */}
      <div className="p-3 space-y-2.5 border-b border-slate-200 dark:border-slate-800/80">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search conversations…"
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-transparent focus:border-sky-500/60 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none min-h-[40px]"
          />
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900">
          {(['all', 'favorites', 'archived'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilterTab(tab)}
              className={`py-1.5 rounded-lg text-xs font-medium capitalize transition min-h-[32px] ${
                filterTab === tab
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Projects / Chat Folders */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
            <span className="font-medium">Projects &amp; Folders</span>
            <button
              type="button"
              onClick={() => setShowNewFolder((v) => !v)}
              className="p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              title="New folder"
              aria-label="New folder"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
          </div>

          {showNewFolder && (
            <form onSubmit={handleAddFolder} className="flex items-center gap-1.5">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Folder name…"
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                autoFocus
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-medium hover:bg-sky-500"
              >
                Add
              </button>
            </form>
          )}

          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setSelectedFolderId('all')}
              className={`px-2.5 py-1 rounded-lg text-xs transition ${
                selectedFolderId === 'all'
                  ? 'bg-sky-600/15 text-sky-700 dark:text-sky-300 font-medium'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              All
            </button>
            {chatFolders.map((folder) => (
              <div key={folder.id} className="inline-flex items-center group">
                <button
                  type="button"
                  onClick={() => setSelectedFolderId(folder.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs transition ${
                    selectedFolderId === folder.id
                      ? 'bg-sky-600/15 text-sky-700 dark:text-sky-300 font-medium'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <FolderIcon className="w-3 h-3 shrink-0" />
                  <span className="truncate max-w-[100px]">{folder.name}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedFolderId === folder.id) setSelectedFolderId('all');
                    onDeleteFolder(folder.id);
                  }}
                  aria-label={`Delete folder ${folder.name}`}
                  className="p-1 text-slate-400 hover:text-rose-500 opacity-0 group-hover:opacity-100 focus:opacity-100 transition"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Conversation List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {filteredConversations.length === 0 ? (
          <div className="px-3 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            {searchQuery
              ? 'No matching conversations found.'
              : filterTab === 'favorites'
                ? 'No starred conversations yet.'
                : filterTab === 'archived'
                  ? 'No archived conversations.'
                  : 'Start a new conversation to see your history here.'}
          </div>
        ) : (
          filteredConversations.map((conv) => {
            const isActive = conv.id === activeConversationId && activeView === 'chat';
            const isMenuOpen = menuConvId === conv.id;

            return (
              <div key={conv.id} className="relative">
                {renamingId === conv.id ? (
                  <div className="flex items-center gap-1 p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800">
                    <input
                      type="text"
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename(conv.id);
                        if (e.key === 'Escape') setRenamingId(null);
                      }}
                      className="flex-1 min-w-0 px-2 py-1 text-xs bg-white dark:bg-slate-900 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => commitRename(conv.id)}
                      className="p-1.5 rounded-lg bg-sky-600 text-white"
                      aria-label="Confirm rename"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div
                    className={`group flex items-center gap-1 rounded-xl transition ${
                      isActive
                        ? 'bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectConversation(conv.id);
                        onSelectView('chat');
                        onClose();
                      }}
                      className="flex-1 min-w-0 text-left px-3 py-2.5 min-h-[44px]"
                    >
                      <div className="flex items-center gap-1.5">
                        {conv.isFavorite && (
                          <Star className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />
                        )}
                        <span className="text-xs font-medium truncate block">
                          {conv.title}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
                        {conv.messages.length} msgs ·{' '}
                        {new Date(conv.updatedAt).toLocaleDateString([], {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuConvId(isMenuOpen ? null : conv.id);
                      }}
                      className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 min-h-[40px] min-w-[36px] flex items-center justify-center shrink-0"
                      aria-label={`Options for ${conv.title}`}
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {isMenuOpen && (
                  <div className="mt-1 mb-1.5 mx-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg p-1.5 text-xs space-y-0.5 z-20">
                    <button
                      type="button"
                      onClick={() => {
                        setRenameDraft(conv.title);
                        setRenamingId(conv.id);
                        setMenuConvId(null);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Rename</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onToggleFavorite(conv.id);
                        setMenuConvId(null);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <Star className="w-3.5 h-3.5" />
                      <span>{conv.isFavorite ? 'Remove favorite' : 'Favorite'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onToggleArchive(conv.id);
                        setMenuConvId(null);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      <span>{conv.isArchived ? 'Unarchive' : 'Archive'}</span>
                    </button>

                    {chatFolders.length > 0 && (
                      <div className="px-2.5 py-1.5 border-t border-slate-100 dark:border-slate-800">
                        <label className="block text-[11px] text-slate-500 mb-1">
                          Folder
                        </label>
                        <select
                          value={conv.folderId ?? ''}
                          onChange={(e) => {
                            onMoveConversationToFolder(conv.id, e.target.value || null);
                            setMenuConvId(null);
                          }}
                          className="w-full rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-1 text-xs text-slate-800 dark:text-slate-200"
                        >
                          <option value="">No folder</option>
                          {chatFolders.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        onSaveConversationAsDocument(conv);
                        setMenuConvId(null);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border-t border-slate-100 dark:border-slate-800"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Save as Document</span>
                    </button>

                    <div className="grid grid-cols-3 gap-1 px-1 py-1">
                      <button
                        type="button"
                        onClick={() => {
                          onExportConversation(conv, 'markdown');
                          setMenuConvId(null);
                        }}
                        className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px]"
                      >
                        <Download className="w-3 h-3" />
                        <span>MD</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onExportConversation(conv, 'pdf');
                          setMenuConvId(null);
                        }}
                        className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px]"
                      >
                        <Download className="w-3 h-3" />
                        <span>PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onExportConversation(conv, 'text');
                          setMenuConvId(null);
                        }}
                        className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px]"
                      >
                        <Download className="w-3 h-3" />
                        <span>TXT</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onDeleteConversation(conv.id);
                        setMenuConvId(null);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-t border-slate-100 dark:border-slate-800"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Footer with PWA Install & Shortcuts */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800/80 space-y-2">
        <PWAInstallButton />
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Local IndexedDB storage
          </span>
          {onOpenShortcuts && (
            <button
              type="button"
              onClick={() => {
                onOpenShortcuts();
                onClose();
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 py-1 px-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="View keyboard shortcuts"
            >
              <Keyboard className="w-3.5 h-3.5" />
              <span>Shortcuts</span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden lg:block h-full shrink-0">{sidebarContent}</div>

      {/* Mobile slide-over drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={onClose}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
