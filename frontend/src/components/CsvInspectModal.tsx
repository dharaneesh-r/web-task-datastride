import React, { useState, useEffect } from 'react';
import { Table, X, AlertCircle, RefreshCw } from 'lucide-react';
import { api } from '../api';
import { WorkspaceDocument, CsvInspection } from '../types';

interface CsvInspectModalProps {
  document: WorkspaceDocument | null;
  isOpen: boolean;
  onClose: () => void;
}

export const CsvInspectModal: React.FC<CsvInspectModalProps> = ({
  document: doc,
  isOpen,
  onClose,
}) => {
  const [data, setData] = useState<CsvInspection | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && doc && doc.fileType === 'CSV') {
      loadInspection();
    }
  }, [isOpen, doc]);

  const loadInspection = async () => {
    if (!doc) return;
    try {
      setLoading(true);
      setError(null);
      const res = await api.inspectCsv(doc._id);
      setData(res.inspection);
    } catch (err: any) {
      setError(err.message || 'Inspection service failed or unavailable');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !doc) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden flex flex-col max-h-[85vh] transition-colors">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <Table className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">CSV Structure Inspector</h3>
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
        <div className="p-6 overflow-y-auto space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-500" />
              <span>Inspection error: {error}</span>
            </div>
          )}

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-slate-500 gap-2.5">
              <RefreshCw className="w-6 h-6 animate-spin text-brand-600" />
              <span className="text-xs font-medium">Parsing and analyzing CSV structure...</span>
            </div>
          ) : data ? (
            <>
              {/* Metrics cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Total Rows
                  </div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">{data.rowCount}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Excluding header</div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Columns Count
                  </div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">{data.columnCount}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Identified headers</div>
                </div>

                <div className="col-span-2 sm:col-span-1 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Service Status
                  </div>
                  <div className="text-sm font-bold text-emerald-600 mt-1 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    Available
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Streaming Parser</div>
                </div>
              </div>

              {/* Column names */}
              <div>
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5">
                  Column Headers ({data.columnNames.length})
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {data.columnNames.map((name, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-mono font-medium"
                    >
                      {name || `(Col ${i + 1})`}
                    </span>
                  ))}
                </div>
              </div>

              {/* Data Preview */}
              {data.previewRows.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5">
                    Sample Data Rows
                  </h4>
                  <div className="border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full text-left text-xs divide-y divide-slate-200">
                      <thead className="bg-slate-50 text-slate-700 font-semibold">
                        <tr>
                          {data.columnNames.map((col, idx) => (
                            <th key={idx} className="px-3.5 py-2.5 border-r border-slate-200 last:border-r-0">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {data.previewRows.map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-slate-50">
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className="px-3.5 py-2.5 font-mono text-[11px] text-slate-700 border-r border-slate-100 last:border-r-0 truncate max-w-[150px]"
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          ) : (
            <p className="text-xs text-slate-500 italic py-4">No inspection data available.</p>
          )}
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
