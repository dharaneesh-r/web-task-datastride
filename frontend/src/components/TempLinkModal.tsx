import React, { useState, useEffect } from 'react';
import { Link2, Clock, Copy, Check, Trash2, X, AlertCircle, ExternalLink } from 'lucide-react';
import { api } from '../api';
import { WorkspaceDocument, ShareLinkItem } from '../types';

interface TempLinkModalProps {
  document: WorkspaceDocument | null;
  isOpen: boolean;
  onClose: () => void;
}

export const TempLinkModal: React.FC<TempLinkModalProps> = ({
  document: doc,
  isOpen,
  onClose,
}) => {
  const [durationMinutes, setDurationMinutes] = useState<number>(60); // 1 hour default
  const [links, setLinks] = useState<ShareLinkItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && doc) {
      loadLinks();
    }
  }, [isOpen, doc]);

  const loadLinks = async () => {
    if (!doc) return;
    try {
      setLoading(true);
      setError(null);
      const res = await api.listTempLinks(doc._id);
      setLinks(res.links);
    } catch (err: any) {
      setError(err.message || 'Failed to load links');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !doc) return null;

  const handleCreateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      await api.createTempLink(doc._id, durationMinutes);
      await loadLinks();
    } catch (err: any) {
      setError(err.message || 'Failed to generate link');
    } finally {
      setLoading(false);
    }
  };

  const handleRevoke = async (linkId: string) => {
    try {
      await api.revokeTempLink(linkId);
      await loadLinks();
    } catch (err: any) {
      setError(err.message || 'Failed to revoke link');
    }
  };

  const copyToClipboard = (token: string) => {
    const fullUrl = `${window.location.origin}/?share=${token}`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 2500);
  };

  const getTimeRemaining = (expiresAtStr: string) => {
    const diff = new Date(expiresAtStr).getTime() - Date.now();
    if (diff <= 0) return 'Expired';
    const minutes = Math.floor(diff / (1000 * 60));
    if (minutes < 60) return `${minutes}m remaining`;
    const hours = Math.floor(minutes / 60);
    const remMin = minutes % 60;
    return `${hours}h ${remMin}m remaining`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden flex flex-col max-h-[85vh] transition-colors">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-brand-500/10 text-brand-600 flex items-center justify-center">
              <Link2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">Temporary Share Links</h3>
              <p className="text-xs text-slate-500 truncate max-w-sm">{doc.filename}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {/* Create Link Form */}
          <form onSubmit={handleCreateLink} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-brand-600" />
              Create View-Only Public Link
            </h4>
            <p className="text-xs text-slate-500">
              Anyone with this link can view this document without an account. Once time expires or you revoke it, access ends immediately.
            </p>

            <div className="flex flex-col sm:flex-row gap-2.5 items-center">
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full sm:w-auto flex-1 text-xs border border-slate-300 rounded-xl p-2.5 bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-brand-500"
              >
                <option value={15}>15 Minutes</option>
                <option value={60}>1 Hour</option>
                <option value={360}>6 Hours</option>
                <option value={1440}>24 Hours (1 Day)</option>
                <option value={10080}>7 Days</option>
              </select>

              <button
                type="submit"
                disabled={loading}
                className="w-full sm:w-auto px-4 py-2.5 bg-brand-600 text-white rounded-xl text-xs font-bold hover:bg-brand-500 active:bg-brand-700 transition disabled:opacity-50 whitespace-nowrap shadow-xs"
              >
                {loading ? 'Creating...' : 'Generate Link'}
              </button>
            </div>
          </form>

          {/* Links List */}
          <div>
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5">
              Active & Past Links ({links.length})
            </h4>

            {links.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-2">
                No share links generated yet for this document.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {links.map((link) => {
                  const isExpired = link.isRevoked || new Date() > new Date(link.expiresAt);
                  const isCopied = copiedToken === link.token;

                  return (
                    <div
                      key={link._id}
                      className={`p-3.5 text-xs flex flex-col gap-2.5 ${
                        isExpired ? 'bg-slate-50/70 opacity-60' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              link.isRevoked
                                ? 'bg-rose-100 text-rose-700'
                                : isExpired
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {link.isRevoked
                              ? 'Revoked Early'
                              : isExpired
                              ? 'Expired'
                              : 'Active'}
                          </span>
                          <span className="text-slate-500 text-[11px]">
                            {link.isRevoked
                              ? 'Revoked'
                              : getTimeRemaining(link.expiresAt)}
                          </span>
                        </div>

                        {!link.isRevoked && !isExpired && (
                          <button
                            onClick={() => handleRevoke(link._id)}
                            className="text-rose-600 hover:text-rose-700 text-[11px] font-semibold transition"
                          >
                            Revoke Now
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-2 bg-slate-100 p-2 rounded-xl border border-slate-200">
                        <span className="font-mono text-[11px] text-slate-700 truncate flex-1">
                          {window.location.origin}/?share={link.token}
                        </span>

                        <button
                          onClick={() => copyToClipboard(link.token)}
                          className="px-2.5 py-1 bg-white border border-slate-200 hover:border-brand-400 rounded-lg text-[11px] font-semibold text-slate-700 flex items-center gap-1 shadow-xs transition"
                          title="Copy Link URL"
                        >
                          {isCopied ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" />
                              Copied!
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              Copy
                            </>
                          )}
                        </button>

                        <a
                          href={`/?share=${link.token}`}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 text-slate-400 hover:text-brand-600 transition"
                          title="Test open link"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-3 border-t border-slate-100 bg-slate-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-slate-200 text-slate-700 rounded-xl text-xs font-semibold hover:bg-slate-100 transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
