import React, { useState, useEffect } from 'react';
import {
  Trash2,
  RotateCcw,
  AlertTriangle,
  Clock,
  User,
  ShieldAlert,
  Info,
} from 'lucide-react';
import { api } from '../api';
import { WorkspaceDocument } from '../types';

interface TrashViewProps {
  onDocumentRestored: () => void;
}

export const TrashView: React.FC<TrashViewProps> = ({ onDocumentRestored }) => {
  const [trashedDocs, setTrashedDocs] = useState<WorkspaceDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);

  useEffect(() => {
    loadTrash();
  }, []);

  const loadTrash = async () => {
    try {
      setLoading(true);
      const res = await api.listTrash();
      setTrashedDocs(res.documents);
    } catch (err: any) {
      alert(`Failed to load trash: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async (doc: WorkspaceDocument) => {
    try {
      setActionId(doc._id);
      await api.restoreFromTrash(doc._id);
      await loadTrash();
      onDocumentRestored();
    } catch (err: any) {
      alert(`Restore failed: ${err.message}`);
    } finally {
      setActionId(null);
    }
  };

  const handlePermanentDelete = async (doc: WorkspaceDocument) => {
    if (
      !confirm(
        `Are you sure you want to permanently delete "${doc.filename}"? All physical files and version history will be erased immediately.`
      )
    ) {
      return;
    }

    try {
      setActionId(doc._id);
      await api.permanentDelete(doc._id);
      await loadTrash();
    } catch (err: any) {
      alert(`Permanent delete failed: ${err.message}`);
    } finally {
      setActionId(null);
    }
  };

  const formatDaysRemaining = (purgeAfterStr?: string | null) => {
    if (!purgeAfterStr) return '7 days';
    const diff = new Date(purgeAfterStr).getTime() - Date.now();
    if (diff <= 0) return 'Purging soon';
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    return `${days}d ${hours}h until permanent purge`;
  };

  return (
    <div className="space-y-4">
      {/* 7-Day Auto-Purge Policy Notice Banner */}
      <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
        <div>
          <div className="font-bold text-amber-900 text-sm">Automated 7-Day Trash Retention Policy</div>
          <div className="text-amber-800 mt-1 leading-relaxed">
            Trashed documents are preserved for 7 days. During this period, the owner and administrators can restore them with full sharing and versions intact, or delete them permanently. Viewers and editors who had access can see the deletion status here.
          </div>
        </div>
      </div>

      {/* Trashed Documents Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden transition-colors">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center text-slate-400">
            <div className="w-7 h-7 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-xs font-medium text-slate-500">Checking trash contents...</p>
          </div>
        ) : trashedDocs.length === 0 ? (
          <div className="py-20 text-center px-4">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <Trash2 className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-slate-800">Trash is empty</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
              There are currently no deleted documents in your workspace trash.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs divide-y divide-slate-100">
              <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Document</th>
                  <th className="py-3 px-3">Deleted By</th>
                  <th className="py-3 px-3">Deleted On</th>
                  <th className="py-3 px-3">Auto-Purge Schedule</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {trashedDocs.map((doc) => {
                  const perms = doc.permissions;
                  const isMetadataOnly = perms.isTrashMetadataOnly;

                  return (
                    <tr key={doc._id} className="hover:bg-slate-50/80 transition">
                      {/* Name */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <Trash2 className="w-4 h-4 text-rose-500 flex-shrink-0" />
                          <span className="font-semibold text-slate-900 text-xs">
                            {doc.filename}
                          </span>
                        </div>
                      </td>

                      {/* Deleted By */}
                      <td className="py-3 px-3 whitespace-nowrap text-slate-700">
                        <div className="flex items-center gap-1.5 font-medium">
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          {doc.deletedBy?.name || 'Workspace User'}
                        </div>
                      </td>

                      {/* Deleted Date */}
                      <td className="py-3 px-3 whitespace-nowrap text-slate-500">
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {doc.deletedAt
                            ? new Date(doc.deletedAt).toLocaleString()
                            : 'Recently'}
                        </div>
                      </td>

                      {/* Purge Schedule */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-semibold border border-slate-200">
                          {formatDaysRemaining(doc.purgeAfter)}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {isMetadataOnly ? (
                          <span className="text-[11px] text-slate-400 italic">
                            Read-only metadata view
                          </span>
                        ) : (
                          <div className="flex items-center justify-end gap-2">
                            {perms.canRestore && (
                              <button
                                onClick={() => handleRestore(doc)}
                                disabled={actionId === doc._id}
                                className="px-3 py-1.5 bg-white border border-slate-200 hover:border-brand-500 hover:bg-brand-50 text-slate-700 hover:text-brand-700 rounded-xl text-xs font-semibold transition flex items-center gap-1 shadow-xs"
                              >
                                <RotateCcw className="w-3.5 h-3.5 text-brand-600" />
                                Restore
                              </button>
                            )}

                            {perms.canPermanentDelete && (
                              <button
                                onClick={() => handlePermanentDelete(doc)}
                                disabled={actionId === doc._id}
                                className="px-3 py-1.5 bg-white border border-slate-200 hover:border-rose-400 hover:bg-rose-50 text-slate-700 hover:text-rose-700 rounded-xl text-xs font-semibold transition flex items-center gap-1 shadow-xs"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                                Delete Permanently
                              </button>
                            )}
                          </div>
                        )}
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
