import React, { useState, useEffect } from 'react';
import { ShieldAlert, CheckCircle2, User, AlertCircle, RefreshCw } from 'lucide-react';
import { api } from '../api';
import { User as UserType, UserRole } from '../types';

interface RolesViewProps {
  currentUserId: string;
}

export const RolesView: React.FC<RolesViewProps> = ({ currentUserId }) => {
  const [users, setUsers] = useState<UserType[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      setLoading(true);
      const res = await api.listUsers();
      setUsers(res.users);
    } catch (err: any) {
      setError(err.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  const handleRoleChange = async (userId: string, newRole: UserRole) => {
    try {
      setSavingId(userId);
      setError(null);
      const res = await api.updateUserRole(userId, newRole);
      setSuccessMessage(
        `Immediate Role Update Applied: ${res.user.name} is now ${res.user.role}. Their abilities change immediately on their next action.`
      );
      await loadUsers();
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setError(err.message || 'Failed to update user role');
    } finally {
      setSavingId(null);
    }
  };

  const getRoleDescription = (role: UserRole) => {
    switch (role) {
      case 'Admin':
        return 'Full oversight over all workspace documents, users, groups, and audit trails.';
      case 'Editor':
        return 'Can upload, update and manage own documents. Can grant view access to others.';
      case 'Viewer':
        return 'Strictly read-only. Cannot create, edit, version, share, or delete any documents.';
    }
  };

  return (
    <div className="space-y-4">
      {/* Informational Banner */}
      <div className="p-4 rounded-2xl bg-purple-50 border border-purple-200 text-purple-900 text-xs flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
        <div>
          <div className="font-bold text-purple-900 text-sm">Real-Time Immediate Role Enforcement (Section 5.3)</div>
          <div className="text-purple-800 mt-1 leading-relaxed">
            Changing a user's role here immediately takes effect on their next action without requiring them to log out or refresh tokens. The backend authorization engine resolves the live user state directly on every request.
          </div>
        </div>
      </div>

      {successMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Users Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden transition-colors">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin text-brand-600 mb-2" />
            <span className="text-xs font-medium text-slate-500">Loading user roles...</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs divide-y divide-slate-100">
              <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-3">Email Address</th>
                  <th className="py-3 px-3">Role Capabilities</th>
                  <th className="py-3 px-4 text-right">Assign New Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isCurrent = u._id === currentUserId;
                  const isSaving = savingId === u._id;

                  return (
                    <tr key={u._id} className="hover:bg-slate-50/80 transition">
                      {/* Name */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-700 font-bold flex items-center justify-center text-xs">
                            {u.name.charAt(0)}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                              {u.name}
                              {isCurrent && (
                                <span className="text-[10px] text-slate-400 font-normal">(You)</span>
                              )}
                            </div>
                            <span className="text-[10px] text-slate-400">
                              Joined {new Date(u.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Email */}
                      <td className="py-3.5 px-3 whitespace-nowrap text-slate-600 font-mono text-[11px]">
                        {u.email}
                      </td>

                      {/* Description */}
                      <td className="py-3.5 px-3">
                        <div className="text-slate-600 text-xs max-w-sm">
                          {getRoleDescription(u.role)}
                        </div>
                      </td>

                      {/* Role Selector Buttons */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex rounded-xl border border-slate-200 p-0.5 bg-slate-50">
                          {(['Admin', 'Editor', 'Viewer'] as UserRole[]).map((r) => {
                            const isSelected = u.role === r;
                            return (
                              <button
                                key={r}
                                onClick={() => handleRoleChange(u._id, r)}
                                disabled={isSaving || isSelected}
                                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition ${
                                  isSelected
                                    ? r === 'Admin'
                                      ? 'bg-purple-600 text-white shadow-xs'
                                      : r === 'Editor'
                                      ? 'bg-blue-600 text-white shadow-xs'
                                      : 'bg-amber-600 text-white shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900 hover:bg-white'
                                }`}
                              >
                                {r}
                              </button>
                            );
                          })}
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
