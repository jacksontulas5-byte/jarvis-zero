import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  FilePlus2,
  FileText,
  Folder as FolderIcon,
  FolderPlus,
  MessageSquarePlus,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Folder, SavedDocument } from '../types';
import { exportSavedDocument } from '../services/exporter';
import { MarkdownRenderer } from './MarkdownRenderer';

interface DocumentsViewProps {
  documents: SavedDocument[];
  folders: Folder[];
  onSaveDocument: (doc: SavedDocument) => void;
  onDeleteDocument: (id: string) => void;
  onCreateFolder: (name: string, kind: 'chat' | 'document') => void;
  onDeleteFolder: (id: string) => void;
  onContinueInChat: (doc: SavedDocument) => void;
}

export const DocumentsView: React.FC<DocumentsViewProps> = ({
  documents,
  folders,
  onSaveDocument,
  onDeleteDocument,
  onCreateFolder,
  onDeleteFolder,
  onContinueInChat,
}) => {
  const [search, setSearch] = useState('');
  const [selectedFolderId, setSelectedFolderId] = useState<string | 'all'>('all');
  const [selectedDocId, setSelectedDocId] = useState<string | null>(
    documents[0]?.id ?? null
  );
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftFolderId, setDraftFolderId] = useState<string | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolder, setShowNewFolder] = useState(false);

  const docFolders = useMemo(
    () => folders.filter((f) => f.kind === 'document'),
    [folders]
  );

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((d) => {
      if (selectedFolderId !== 'all' && d.folderId !== selectedFolderId) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.content.toLowerCase().includes(q)
      );
    });
  }, [documents, selectedFolderId, search]);

  const activeDoc = useMemo(
    () => documents.find((d) => d.id === selectedDocId) ?? filteredDocs[0] ?? null,
    [documents, selectedDocId, filteredDocs]
  );

  const handleCreateDoc = () => {
    const now = Date.now();
    const newDoc: SavedDocument = {
      id: `doc_${now}_${Math.random().toString(36).slice(2, 7)}`,
      title: 'Untitled Document',
      content: '# Untitled Document\n\nWrite your notes, specification, or research here.',
      format: 'markdown',
      folderId: selectedFolderId === 'all' ? null : selectedFolderId,
      tags: [],
      createdAt: now,
      updatedAt: now,
    };
    onSaveDocument(newDoc);
    setSelectedDocId(newDoc.id);
    setDraftTitle(newDoc.title);
    setDraftContent(newDoc.content);
    setDraftFolderId(newDoc.folderId);
    setIsEditing(true);
  };

  const handleStartEdit = (doc: SavedDocument) => {
    setDraftTitle(doc.title);
    setDraftContent(doc.content);
    setDraftFolderId(doc.folderId);
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    if (!activeDoc) return;
    onSaveDocument({
      ...activeDoc,
      title: draftTitle.trim() || 'Untitled Document',
      content: draftContent,
      folderId: draftFolderId,
      updatedAt: Date.now(),
    });
    setIsEditing(false);
  };

  const handleAddFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    onCreateFolder(trimmed, 'document');
    setNewFolderName('');
    setShowNewFolder(false);
  };

  return (
    <div className="flex-1 h-full overflow-hidden flex flex-col lg:flex-row bg-slate-50 dark:bg-[#090d14]">
      {/* Document List Column */}
      <div className="w-full lg:w-80 xl:w-96 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col max-h-[44vh] lg:max-h-full bg-white dark:bg-[#0d121c]">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Saved Documents
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {documents.length} {documents.length === 1 ? 'document' : 'documents'} stored locally
              </p>
            </div>
            <button
              type="button"
              onClick={handleCreateDoc}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600 text-white text-xs font-medium hover:bg-sky-500 min-h-[40px]"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>New</span>
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search saved documents…"
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none min-h-[40px]"
            />
          </div>

          {/* Document Folders */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium">Document Folders</span>
              <button
                type="button"
                onClick={() => setShowNewFolder((v) => !v)}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="New document folder"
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
                  className="px-2.5 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-medium"
                >
                  Add
                </button>
              </form>
            )}

            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setSelectedFolderId('all')}
                className={`px-2.5 py-1 rounded-lg text-xs ${
                  selectedFolderId === 'all'
                    ? 'bg-sky-600/15 text-sky-700 dark:text-sky-300 font-medium'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                All
              </button>
              {docFolders.map((folder) => (
                <div key={folder.id} className="inline-flex items-center group">
                  <button
                    type="button"
                    onClick={() => setSelectedFolderId(folder.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs ${
                      selectedFolderId === folder.id
                        ? 'bg-sky-600/15 text-sky-700 dark:text-sky-300 font-medium'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <FolderIcon className="w-3 h-3" />
                    <span className="truncate max-w-[100px]">{folder.name}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedFolderId === folder.id) setSelectedFolderId('all');
                      onDeleteFolder(folder.id);
                    }}
                    className="p-1 text-slate-400 hover:text-rose-500 opacity-0 group-hover:opacity-100 focus:opacity-100"
                    aria-label={`Delete folder ${folder.name}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredDocs.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              {search
                ? 'No documents match your search.'
                : 'Save a conversation or response to build your personal document archive.'}
            </div>
          ) : (
            filteredDocs.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => {
                  setSelectedDocId(doc.id);
                  setIsEditing(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-xl transition min-h-[44px] ${
                  activeDoc?.id === doc.id
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-sky-500 shrink-0" />
                  <span className="text-xs font-semibold truncate">{doc.title}</span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate tabular-nums">
                  {doc.format.toUpperCase()} · {new Date(doc.updatedAt).toLocaleDateString()}
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Document Reader / Editor */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        {!activeDoc ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto py-12 space-y-3">
            <FileText className="w-10 h-10 text-slate-400" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              No Document Selected
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Save any JARVIS ZERO conversation or create a new Markdown document to organize, export as PDF, or resume later.
            </p>
            <button
              type="button"
              onClick={handleCreateDoc}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-medium hover:bg-sky-500 min-h-[44px]"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>Create Document</span>
            </button>
          </div>
        ) : isEditing ? (
          <div className="max-w-3xl mx-auto space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-base font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                placeholder="Document title"
              />
              <div className="flex items-center gap-2">
                {docFolders.length > 0 && (
                  <select
                    value={draftFolderId ?? ''}
                    onChange={(e) => setDraftFolderId(e.target.value || null)}
                    className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 min-h-[40px]"
                  >
                    <option value="">No folder</option>
                    {docFolders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 min-h-[40px]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-medium hover:bg-sky-500 min-h-[40px]"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Save</span>
                </button>
              </div>
            </div>

            <textarea
              value={draftContent}
              onChange={(e) => setDraftContent(e.target.value)}
              rows={18}
              className="w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 font-mono text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
            />
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h1 className="text-xl font-bold text-slate-900 dark:text-white text-balance">
                  {activeDoc.title}
                </h1>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {activeDoc.format === 'markdown' ? 'Markdown' : 'Plain Text'} · Updated{' '}
                  {new Date(activeDoc.updatedAt).toLocaleString()}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onContinueInChat(activeDoc)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-medium hover:bg-sky-500 min-h-[40px]"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>Continue in Chat</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStartEdit(activeDoc)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportSavedDocument(activeDoc, 'markdown')}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>MD</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportSavedDocument(activeDoc, 'pdf')}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportSavedDocument(activeDoc, 'text')}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>TXT</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteDocument(activeDoc.id);
                    setSelectedDocId(null);
                  }}
                  className="inline-flex items-center justify-center p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 min-h-[40px] min-w-[40px]"
                  aria-label="Delete document"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 sm:p-6">
              <MarkdownRenderer content={activeDoc.content} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
