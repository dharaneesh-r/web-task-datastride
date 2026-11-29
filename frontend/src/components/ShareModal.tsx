import React, { useState, useEffect } from 'react';
import { Share2, Users, UserPlus, Trash2, X, AlertCircle, Shield, Check } from 'lucide-react';
import { api } from '../api';
import { WorkspaceDocument, User, GroupItem, SharePermission } from '../types';

interface ShareModalProps {
  document: WorkspaceDocument | null;
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  onUpdated: (updatedDoc: WorkspaceDocument) => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  document: doc,
  isOpen,
  onClose,
  currentUser,
  onUpdated,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'users' | 'groups'>('users');
  const [users, setUsers] = useState<User[]>([]);
  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [userPermission, setUserPermission] = useState<SharePermission>('view');
  const [groupPermission, setGroupPermission] = useState<SharePermission>('view');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadUsersAndGroups();
    }
  }, [isOpen]);

  const loadUsersAndGroups = async () => {
    try {
      const [uRes, gRes] = await Promise.all([api.listUsers(), api.listGroups()]);
      setUsers(uRes.users);
      setGroups(gRes.groups);
      if (uRes.users.length > 0) setSelectedUserId(uRes.users[0]._id);
      if (gRes.groups.length > 0) setSelectedGroupId(gRes.groups[0]._id);
    } catch (err: any) {
      setError(err.message || 'Failed to load users/groups');
    }
  };

  if (!isOpen || !doc) return null;

  const isEditor = currentUser?.role === 'Editor';
  const targetUserObj = users.find((u) => u._id === selectedUserId);
  const isTargetViewer = targetUserObj?.role === 'Viewer';

  const handleAddUserShare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) return;

    try {
      setLoading(true);
      setError(null);
      const res = await api.addDirectShare(doc._id, selectedUserId, userPermission);
      onUpdated(res.document);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveUserShare = async (targetUserId: string) => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.removeDirectShare(doc._id, targetUserId);
      onUpdated(res.document);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAddGroupShare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroupId) return;

    try {
      setLoading(true);
      setError(null);
      const res = await api.addGroupShare(doc._id, selectedGroupId, groupPermission);
      onUpdated(res.document);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveGroupShare = async (groupId: string) => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.removeGroupShare(doc._id, groupId);
      onUpdated(res.document);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden flex flex-col max-h-[85vh] transition-colors">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-brand-500/10 text-brand-600 flex items-center justify-center">
              <Share2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">Manage Document Access</h3>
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

        {/* Tab Selectors */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-6">
          <button
            onClick={() => setActiveSubTab('users')}
            className={`py-3 px-4 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition ${
              activeSubTab === 'users'
                ? 'border-brand-600 text-brand-700 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            Direct User Shares ({doc.directShares?.length || 0})
          </button>
          <button
            onClick={() => setActiveSubTab('groups')}
            className={`py-3 px-4 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition ${
              activeSubTab === 'groups'
                ? 'border-brand-600 text-brand-700 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Users className="w-4 h-4" />
            Group Shares ({doc.groupShares?.length || 0})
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

          {activeSubTab === 'users' ? (
            <>
              {/* Add User Share Form */}
              <form onSubmit={handleAddUserShare} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Grant Access to User
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Select User</label>
                    <select
                      value={selectedUserId}
                      onChange={(e) => setSelectedUserId(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-xl p-2.5 bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-brand-500"
                    >
                      {users
                        .filter((u) => u._id !== doc.owner?._id)
                        .map((u) => (
                          <option key={u._id} value={u._id}>
                            {u.name} ({u.role}) - {u.email}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Permission Level</label>
                    <select
                      value={userPermission}
                      onChange={(e) => setUserPermission(e.target.value as SharePermission)}
                      disabled={isEditor || isTargetViewer}
                      className="w-full text-xs border border-slate-300 rounded-xl p-2.5 bg-white text-slate-800 disabled:bg-slate-100 disabled:text-slate-400 focus:outline-none focus:ring-1 focus:ring-brand-500"
                    >
                      <option value="view">Can view (Read-only)</option>
                      <option value="edit">Can edit (Upload versions)</option>
                    </select>
                  </div>
                </div>

                {isTargetViewer && (
                  <p className="text-[11px] text-amber-700 bg-amber-50 p-2.5 rounded-xl border border-amber-200">
                    ℹ️ <strong>Viewers can never be given edit access</strong>. Permission is locked to View.
                  </p>
                )}

                {isEditor && !isTargetViewer && (
                  <p className="text-[11px] text-slate-500 bg-slate-100 p-2.5 rounded-xl">
                    ℹ️ As an Editor, you can share documents you own with 'View' access.
                  </p>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={loading || !selectedUserId}
                    className="px-4 py-2 bg-brand-600 text-white rounded-xl text-xs font-bold hover:bg-brand-500 active:bg-brand-700 transition disabled:opacity-50 shadow-xs"
                  >
                    {loading ? 'Granting...' : 'Grant Access'}
                  </button>
                </div>
              </form>

              {/* Direct Shares List */}
              <div>
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5">
                  Current Direct Grants ({doc.directShares?.length || 0})
                </h4>
                {(!doc.directShares || doc.directShares.length === 0) ? (
                  <p className="text-xs text-slate-400 italic py-2">
                    No individual direct shares yet. Only the owner and administrators have access.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {doc.directShares.map((s) => (
                      <div key={s.user?._id || Math.random()} className="p-3.5 flex items-center justify-between bg-white text-xs">
                        <div>
                          <div className="font-semibold text-slate-800 flex items-center gap-2">
                            {s.user?.name || 'User'}
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                              {s.user?.role || 'Viewer'}
                            </span>
                          </div>
                          <div className="text-slate-500 text-[11px] mt-0.5">{s.user?.email}</div>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            s.permission === 'edit'
                              ? 'bg-blue-100 text-blue-800 border border-blue-200'
                              : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}>
                            {s.permission === 'edit' ? 'Can Edit' : 'Can View'}
                          </span>

                          <button
                            onClick={() => s.user?._id && handleRemoveUserShare(s.user._id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded-lg transition"
                            title="Revoke access"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              {/* Group Sharing Section */}
              <form onSubmit={handleAddGroupShare} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Share with User Group
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Select Group</label>
                    <select
                      value={selectedGroupId}
                      onChange={(e) => setSelectedGroupId(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-xl p-2.5 bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-brand-500"
                    >
                      {groups.map((g) => (
                        <option key={g._id} value={g._id}>
                          {g.name} ({g.members?.length || 0} members)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Permission Level</label>
                    <select
                      value={groupPermission}
                      onChange={(e) => setGroupPermission(e.target.value as SharePermission)}
                      disabled={isEditor}
                      className="w-full text-xs border border-slate-300 rounded-xl p-2.5 bg-white text-slate-800 disabled:bg-slate-100 disabled:text-slate-400 focus:outline-none focus:ring-1 focus:ring-brand-500"
                    >
                      <option value="view">Can view</option>
                      <option value="edit">Can edit</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={loading || !selectedGroupId}
                    className="px-4 py-2 bg-brand-600 text-white rounded-xl text-xs font-bold hover:bg-brand-500 active:bg-brand-700 transition disabled:opacity-50 shadow-xs"
                  >
                    {loading ? 'Sharing...' : 'Share with Group'}
                  </button>
                </div>
              </form>

              {/* Group Shares List */}
              <div>
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5">
                  Active Group Grants ({doc.groupShares?.length || 0})
                </h4>
                {(!doc.groupShares || doc.groupShares.length === 0) ? (
                  <p className="text-xs text-slate-400 italic py-2">
                    No group shares active on this document.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {doc.groupShares.map((g) => (
                      <div key={g.group?._id || Math.random()} className="p-3.5 flex items-center justify-between bg-white text-xs">
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-brand-600" />
                          <span className="font-semibold text-slate-800">{g.group?.name || 'Group'}</span>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold border border-slate-200">
                            {g.permission === 'edit' ? 'Can Edit' : 'Can View'}
                          </span>

                          <button
                            onClick={() => g.group?._id && handleRemoveGroupShare(g.group._id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded-lg transition"
                            title="Revoke group access"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="px-6 py-3 border-t border-slate-100 bg-slate-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-slate-200 text-slate-700 rounded-xl text-xs font-semibold hover:bg-slate-100 transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
