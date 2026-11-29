import React, { useState, useRef } from 'react';
import { History, Download, Upload, X, AlertCircle, Clock, FileCheck } from 'lucide-react';
import { api } from '../api';
import { WorkspaceDocument, DocumentVersion } from '../types';

interface VersionModalProps {
  document: WorkspaceDocument | null;
  isOpen: boolean;
  onClose: () => void;
  onVersionUploaded: (updatedDoc: WorkspaceDocument) => void;
}

export const VersionModal: React.FC<VersionModalProps> = ({
  document: doc,
  isOpen,
  onClose,
  onVersionUploaded,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloadingVersion, setDownloadingVersion] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen || !doc) return null;

  const handleUploadVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please choose a file to upload as the new version.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const res = await api.uploadNewVersion(doc._id, file);
      setFile(null);
      onVersionUploaded(res.document);
    } catch (err: any) {
      setError(err.message || 'Failed to upload new version');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (v: DocumentVersion) => {
    try {
      setDownloadingVersion(v.versionNumber);
      await api.downloadVersion(doc._id, v.versionNumber, v.filename);
    } catch (err: any) {
      alert(`Download failed: ${err.message}`);
    } finally {
      setDownloadingVersion(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-xl w-full overflow-hidden flex flex-col max-h-[85vh] transition-colors">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-brand-500/10 text-brand-600 flex items-center justify-center">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">Version History</h3>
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

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {/* Upload New Version Section (if allowed) */}
          {doc.permissions.canUploadVersion ? (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5 text-brand-600" />
                Upload New Version
              </h4>
              <form onSubmit={handleUploadVersion} className="flex flex-col sm:flex-row gap-2.5 items-center">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.csv,.txt"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setFile(e.target.files[0]);
                    }
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full sm:w-auto px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-700 hover:bg-slate-50 transition truncate flex-1 text-left"
                >
                  {file ? file.name : 'Choose file (PDF, CSV, TXT)...'}
                </button>
                <button
                  type="submit"
                  disabled={!file || loading}
                  className="w-full sm:w-auto px-4 py-2.5 bg-brand-600 text-white rounded-xl text-xs font-bold hover:bg-brand-500 active:bg-brand-700 transition disabled:opacity-50 flex items-center justify-center gap-1.5 whitespace-nowrap shadow-xs"
                >
                  {loading ? 'Uploading...' : 'Upload v' + ((doc.currentVersion || 1) + 1)}
                </button>
              </form>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>Your current role or permissions do not permit uploading new versions.</span>
            </div>
          )}

          {/* Version List */}
          <div>
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
              All Previous & Current Versions ({doc.versions?.length || 1})
            </h4>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {(doc.versions || [])
                .slice()
                .reverse()
                .map((v) => {
                  const isCurrent = v.versionNumber === doc.currentVersion;
                  return (
                    <div
                      key={v.versionNumber}
                      className={`p-4 flex items-center justify-between gap-3 ${
                        isCurrent ? 'bg-brand-50/40' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${
                            isCurrent
                              ? 'bg-brand-600 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          v{v.versionNumber}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900 text-sm">{v.filename}</span>
                            {isCurrent && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                Current
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 flex items-center gap-2 mt-1">
                            <span>Uploaded by {v.uploadedBy?.name || 'User'}</span>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {new Date(v.uploadedAt).toLocaleString()}
                            </span>
                            <span>•</span>
                            <span>{(v.size / 1024).toFixed(1)} KB</span>
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => handleDownload(v)}
                        disabled={downloadingVersion === v.versionNumber}
                        className="px-3 py-1.5 border border-slate-200 hover:border-brand-400 hover:bg-brand-50 text-slate-700 hover:text-brand-700 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {downloadingVersion === v.versionNumber ? 'Downloading...' : 'Download'}
                      </button>
                    </div>
                  );
                })}
            </div>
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
