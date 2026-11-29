import React, { useState, useEffect } from 'react';
import { Shield, Clock, AlertCircle, FileText, Lock, Eye, AlertTriangle } from 'lucide-react';
import { api } from '../api';

interface PublicShareViewProps {
  token: string;
}

export const PublicShareView: React.FC<PublicShareViewProps> = ({ token }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [secondsRemaining, setSecondsRemaining] = useState<number | null>(null);
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    loadPublicDoc();
  }, [token]);

  // Live countdown timer & periodic validity check
  useEffect(() => {
    if (secondsRemaining === null || secondsRemaining <= 0) return;

    const timer = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev === null || prev <= 1) {
          setIsExpired(true);
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [secondsRemaining]);

  const loadPublicDoc = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.getPublicShare(token);
      setData(res);
      setSecondsRemaining(res.link.remainingSeconds);
      if (res.link.remainingSeconds <= 0) {
        setIsExpired(true);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to load document');
      setIsExpired(true);
    } finally {
      setLoading(false);
    }
  };

  const formatCountdown = (totalSec: number) => {
    const hours = Math.floor(totalSec / 3600);
    const minutes = Math.floor((totalSec % 3600) / 60);
    const seconds = totalSec % 60;
    if (hours > 0) {
      return `${hours}h ${minutes}m ${seconds}s`;
    }
    return `${minutes}m ${seconds}s`;
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-4 transition-colors">
      {/* Header bar */}
      <div className="w-full max-w-3xl mb-4 flex items-center justify-between text-xs text-slate-500">
        <div className="flex items-center gap-2 font-bold text-slate-800">
          <Shield className="w-4 h-4 text-brand-600" />
          SecureDoc Workspace • Public Temporary Viewer
        </div>
        <div className="flex items-center gap-1.5 text-[11px] bg-slate-200/80 px-2.5 py-1 rounded-full font-medium text-slate-700">
          <Lock className="w-3 h-3 text-slate-600" />
          Sandboxed View-Only
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-xl max-w-3xl w-full p-6 sm:p-8 transition-colors">
        {loading ? (
          <div className="py-16 text-center text-slate-400">
            <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs font-medium text-slate-600">Verifying secure token and live permissions...</p>
          </div>
        ) : isExpired || error ? (
          <div className="text-center py-8">
            <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Link Expired or Revoked</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto mt-2 leading-relaxed">
              {error || 'This temporary access link has expired or was revoked by the document owner. Access to this document is no longer permitted.'}
            </p>
            <div className="mt-6 pt-6 border-t border-slate-100 text-xs text-slate-400">
              For security, temporary view links are strictly time-bound and automatically self-terminate.
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Live Expiration Bar */}
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between text-xs text-amber-900">
              <div className="flex items-center gap-2 font-medium">
                <Clock className="w-4 h-4 text-amber-600 animate-pulse" />
                <span>Temporary View Access</span>
              </div>
              <div className="font-mono font-bold text-amber-800 bg-white/80 px-2.5 py-1 rounded-lg border border-amber-200 shadow-xs">
                {secondsRemaining !== null ? formatCountdown(secondsRemaining) : '...'}
              </div>
            </div>

            {/* Document Header Metadata */}
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand-50 border border-brand-200 text-brand-700 flex items-center justify-center font-bold text-xs flex-shrink-0">
                  {data.document.fileType}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {data.document.filename}
                  </h3>
                  <div className="text-xs text-slate-500 mt-1 flex flex-wrap gap-x-4 gap-y-1">
                    <span>Size: {(data.document.size / 1024).toFixed(1)} KB</span>
                    <span>Version: v{data.document.currentVersion}</span>
                    <span>Owner: {data.document.ownerName}</span>
                  </div>
                </div>
              </div>

              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold flex items-center gap-1">
                <Eye className="w-3.5 h-3.5" />
                Inline View Only
              </span>
            </div>

            {/* Inline Viewer Section */}
            <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-900 text-slate-100">
              <div className="px-4 py-2 bg-slate-800 text-[11px] font-semibold text-slate-300 flex items-center justify-between border-b border-slate-700">
                <span>INLINE DOCUMENT CONTENT</span>
                <span className="text-[10px] text-slate-400">Strictly View-Only</span>
              </div>

              {data.document.fileType === 'PDF' ? (
                <div className="h-96 w-full bg-slate-200">
                  <iframe
                    src={`/api/public/shares/${token}/content#toolbar=0&navpanes=0`}
                    className="w-full h-full border-0"
                    title="PDF Viewer"
                  />
                </div>
              ) : (
                <div className="p-4 max-h-96 overflow-y-auto font-mono text-xs leading-relaxed text-slate-200 bg-slate-950">
                  <pre className="whitespace-pre-wrap">{data.document.inlinePreview || 'Loading file content...'}</pre>
                </div>
              )}
            </div>

            {/* View-Only Policy Note */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-slate-500 flex-shrink-0 mt-0.5" />
              <div className="leading-relaxed text-[11px]">
                <strong>View-Only Policy:</strong> Direct downloading, editing, and sharing are disabled for this temporary link. In standard web browsers, physical screen capture (screenshots) cannot be prevented without external proprietary DRM software.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
