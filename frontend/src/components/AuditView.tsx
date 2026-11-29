import React, { useState, useEffect } from 'react';
import { Activity, Shield, Clock, FileText, User, RefreshCw } from 'lucide-react';
import { api } from '../api';
import { AuditLogItem } from '../types';

export const AuditView: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLogs();
  }, []);

  const loadLogs = async () => {
    try {
      setLoading(true);
      const res = await api.listAuditLogs();
      setLogs(res.logs);
    } catch (err: any) {
      alert(`Failed to load audit logs: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const getActionBadge = (action: string) => {
    switch (action) {
      case 'UPLOAD':
      case 'NEW_VERSION':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'DOWNLOAD':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'SOFT_DELETE':
      case 'PERMANENT_DELETE':
        return 'bg-rose-100 text-rose-800 border-rose-200';
      case 'RESTORE':
        return 'bg-teal-100 text-teal-800 border-teal-200';
      case 'SHARE_ADD':
      case 'SHARE_REMOVE':
      case 'GROUP_SHARE_ADD':
      case 'GROUP_SHARE_REMOVE':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'CREATE_LINK':
      case 'REVOKE_LINK':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'ROLE_CHANGE':
        return 'bg-indigo-100 text-indigo-800 border-indigo-200';
      default:
        return 'bg-slate-100 text-slate-800 border-slate-200';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-900">Workspace Audit Trail</h2>
          <p className="text-xs text-slate-500">
            Immutable log of key document operations, sharing modifications, and administrative events.
          </p>
        </div>

        <button
          onClick={loadLogs}
          disabled={loading}
          className="px-3 py-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 shadow-xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden transition-colors">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin text-brand-600 mb-2" />
            <span className="text-xs font-medium text-slate-500">Retrieving audit events...</span>
          </div>
        ) : logs.length === 0 ? (
          <div className="py-20 text-center px-4">
            <Activity className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h4 className="text-sm font-bold text-slate-800">No events recorded</h4>
            <p className="text-xs text-slate-500 mt-1">Actions performed in the workspace will appear here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs divide-y divide-slate-100">
              <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-3">Actor</th>
                  <th className="py-3 px-3">Target Asset</th>
                  <th className="py-3 px-3">Details</th>
                  <th className="py-3 px-4 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log._id} className="hover:bg-slate-50/80 transition">
                    {/* Action */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border ${getActionBadge(
                          log.action
                        )}`}
                      >
                        {log.action}
                      </span>
                    </td>

                    {/* Actor */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        {log.actor?.name || 'System'}
                        <span className="text-[10px] text-slate-400 font-normal">({log.actor?.role})</span>
                      </div>
                    </td>

                    {/* Target Asset */}
                    <td className="py-3 px-3 whitespace-nowrap text-slate-700">
                      {log.targetDocument?.filename ? (
                        <div className="flex items-center gap-1 font-medium text-slate-800 truncate max-w-xs">
                          <FileText className="w-3.5 h-3.5 text-brand-600" />
                          {log.targetDocument.filename}
                        </div>
                      ) : log.targetUser?.name ? (
                        <div className="flex items-center gap-1 text-slate-700">
                          <User className="w-3.5 h-3.5 text-purple-600" />
                          {log.targetUser.name}
                        </div>
                      ) : log.targetGroup?.name ? (
                        <div className="flex items-center gap-1 text-slate-700">
                          Group: {log.targetGroup.name}
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>

                    {/* Details */}
                    <td className="py-3 px-3 text-slate-500 font-mono text-[11px] truncate max-w-xs">
                      {JSON.stringify(log.details || {})}
                    </td>

                    {/* Timestamp */}
                    <td className="py-3 px-4 text-right whitespace-nowrap text-slate-500 text-[11px]">
                      <div className="flex items-center justify-end gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {new Date(log.createdAt).toLocaleString()}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
