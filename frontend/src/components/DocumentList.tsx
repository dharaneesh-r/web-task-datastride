import React, { useState } from 'react';
import {
  Search,
  Download,
  Share2,
  Trash2,
  History,
  Link2,
  Table,
  Upload,
  FileText,
  Clock,
  User,
  Shield,
} from 'lucide-react';
import { WorkspaceDocument, FileType } from '../types';
import { api } from '../api';

interface DocumentListProps {
  documents: WorkspaceDocument[];
  loading: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedFileType: string;
  onFileTypeChange: (t: string) => void;
  canUpload: boolean;
  onOpenUpload: () => void;
  onOpenVersions: (doc: WorkspaceDocument) => void;
  onOpenShare: (doc: WorkspaceDocument) => void;
  onOpenTempLink: (doc: WorkspaceDocument) => void;
  onOpenCsvInspect: (doc: WorkspaceDocument) => void;
  onDocumentDeleted: (docId: string) => void;
}

export const DocumentList: React.FC<DocumentListProps> = ({
  documents,
  loading,
  searchQuery,
  onSearchChange,
  selectedFileType,
  onFileTypeChange,
  canUpload,
  onOpenUpload,
  onOpenVersions,
  onOpenShare,
  onOpenTempLink,
  onOpenCsvInspect,
  onDocumentDeleted,
}) => {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDownload = async (doc: WorkspaceDocument) => {
    try {
      setDownloadingId(doc._id);
      await api.downloadDocument(doc._id, doc.filename);
    } catch (err: any) {
      alert(`Download failed: ${err.message}`);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async (doc: WorkspaceDocument) => {
    if (!confirm(`Move "${doc.filename}" to trash? It will be auto-purged after 7 days.`)) {
      return;
    }

    try {
      setDeletingId(doc._id);
      await api.moveToTrash(doc._id);
      onDocumentDeleted(doc._id);
    } catch (err: any) {
      alert(`Failed to delete document: ${err.message}`);
    } finally {
      setDeletingId(null);
    }
  };

  const getFileBadge = (fileType: FileType) => {
    switch (fileType) {
      case 'PDF':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'CSV':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'TXT':
        return 'bg-slate-100 text-slate-700 border-slate-200';
      default:
        return 'bg-slate-50 text-slate-600 border-slate-200';
    }
  };

  const totalSize = documents.reduce((acc, d) => acc + (d.size || 0), 0);

  return (
    <div className="space-y-5">
      {/* Overview Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs transition-colors">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Accessible Documents
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{documents.length}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Visible to your role</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs transition-colors">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Total Storage Size
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {(totalSize / 1024).toFixed(1)} <span className="text-sm font-semibold text-slate-500">KB</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">5 MB limit per document</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs transition-colors">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Supported Formats
          </div>
          <div className="flex items-center gap-1.5 mt-2">
            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
              PDF
            </span>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              CSV
            </span>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
              TXT
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Magic byte verified</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs transition-colors">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Authorization
          </div>
          <div className="text-xs font-bold text-brand-600 mt-1.5 flex items-center gap-1">
            <Shield className="w-3.5 h-3.5" />
            Server Enforced
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Live role ceilings applied</div>
        </div>
      </div>

      {/* Search and Action Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs transition-colors">
        <div className="flex flex-1 items-center gap-2 max-w-lg">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search documents by filename..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs placeholder-slate-400 text-slate-800 focus:outline-none focus:ring-1 focus:ring-brand-500 focus:bg-white transition"
            />
          </div>

          <div className="relative w-36">
            <select
              value={selectedFileType}
              onChange={(e) => onFileTypeChange(e.target.value)}
              className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-brand-500 focus:bg-white transition"
            >
              <option value="">All Formats</option>
              <option value="PDF">PDF Documents</option>
              <option value="CSV">CSV Spreadsheets</option>
              <option value="TXT">Plain Text</option>
            </select>
          </div>
        </div>

        {canUpload ? (
          <button
            onClick={onOpenUpload}
            className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-lg text-xs font-semibold shadow-xs transition flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            Upload Document
          </button>
        ) : (
          <div className="px-3 py-1.5 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg text-xs flex items-center gap-1.5 self-center">
            <Shield className="w-3.5 h-3.5 text-amber-600" />
            <span>Viewer Account: Uploads restricted</span>
          </div>
        )}
      </div>

      {/* Document Library Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden transition-colors">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center text-slate-400">
            <div className="w-7 h-7 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-xs font-medium text-slate-500">Retrieving authorized documents...</p>
          </div>
        ) : documents.length === 0 ? (
          <div className="py-20 text-center px-4">
            <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <FileText className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-semibold text-slate-800">No documents found</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
              {searchQuery || selectedFileType
                ? 'No documents matched your search filter criteria. Try clearing search or filters.'
                : 'No documents have been uploaded or shared with your account yet.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs divide-y divide-slate-100">
              <thead className="bg-slate-50/80 text-slate-600 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Document Asset</th>
                  <th className="py-3 px-3">Type & Size</th>
                  <th className="py-3 px-3">Version History</th>
                  <th className="py-3 px-3">Owner</th>
                  <th className="py-3 px-3">Last Updated</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {documents.map((doc) => {
                  const perms = doc.permissions;
                  const isCsv = doc.fileType === 'CSV';

                  return (
                    <tr key={doc._id} className="hover:bg-slate-50/80 transition">
                      {/* Document Name */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-700 font-bold text-xs flex-shrink-0 border border-slate-200">
                            {doc.fileType}
                          </div>
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-900 text-xs block truncate max-w-xs sm:max-w-md">
                              {doc.filename}
                            </span>
                            <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
                              <span>
                                {perms.effectivePermission === 'owner'
                                  ? 'Owned by you'
                                  : perms.effectivePermission === 'admin'
                                  ? 'Admin view'
                                  : perms.canEdit
                                  ? 'Shared with Edit access'
                                  : 'Shared with View access'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Type & Size */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${getFileBadge(
                            doc.fileType
                          )}`}
                        >
                          {doc.fileType}
                        </span>
                        <span className="text-slate-400 ml-2 font-mono">
                          {(doc.size / 1024).toFixed(1)} KB
                        </span>
                      </td>

                      {/* Version Badge */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <button
                          onClick={() => onOpenVersions(doc)}
                          className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-brand-50 text-slate-700 hover:text-brand-600 border border-slate-200 text-[10px] font-bold flex items-center gap-1 transition"
                          title="View version history"
                        >
                          <History className="w-3 h-3 text-brand-600" />
                          v{doc.currentVersion}
                          <span className="text-slate-400 font-normal">
                            ({doc.versions?.length || 1})
                          </span>
                        </button>
                      </td>

                      {/* Owner */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="text-slate-800 font-medium text-xs flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          {doc.owner?.name || 'User'}
                        </div>
                      </td>

                      {/* Last Modified */}
                      <td className="py-3.5 px-3 whitespace-nowrap text-slate-500 text-[11px]">
                        <div className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {new Date(doc.updatedAt).toLocaleDateString()}
                        </div>
                      </td>

                      {/* Action Buttons */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          {/* Download */}
                          {perms.canViewContent && (
                            <button
                              onClick={() => handleDownload(doc)}
                              disabled={downloadingId === doc._id}
                              className="p-1.5 text-slate-500 hover:text-brand-600 hover:bg-slate-100 rounded-lg transition"
                              title="Download document"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          )}

                          {/* Inspect CSV */}
                          {isCsv && perms.canViewContent && (
                            <button
                              onClick={() => onOpenCsvInspect(doc)}
                              className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition"
                              title="Inspect CSV structure"
                            >
                              <Table className="w-4 h-4" />
                            </button>
                          )}

                          {/* Versions */}
                          <button
                            onClick={() => onOpenVersions(doc)}
                            className="p-1.5 text-slate-500 hover:text-brand-600 hover:bg-slate-100 rounded-lg transition"
                            title="Version history & uploads"
                          >
                            <History className="w-4 h-4" />
                          </button>

                          {/* Share with users/groups (owners and admins) */}
                          {perms.canShare && (
                            <button
                              onClick={() => onOpenShare(doc)}
                              className="p-1.5 text-slate-500 hover:text-brand-600 hover:bg-slate-100 rounded-lg transition"
                              title="Share document"
                            >
                              <Share2 className="w-4 h-4" />
                            </button>
                          )}

                          {/* Temporary Public Link */}
                          {(perms.effectivePermission === 'owner' || perms.effectivePermission === 'admin') && (
                            <button
                              onClick={() => onOpenTempLink(doc)}
                              className="p-1.5 text-slate-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition"
                              title="Temporary view link"
                            >
                              <Link2 className="w-4 h-4" />
                            </button>
                          )}

                          {/* Soft Delete */}
                          {perms.canDelete && (
                            <button
                              onClick={() => handleDelete(doc)}
                              disabled={deletingId === doc._id}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                              title="Move to trash"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
