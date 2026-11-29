import React, { useState, useEffect } from 'react';
import { Users, UserPlus, Trash2, X, Plus, Shield, UserX, AlertCircle } from 'lucide-react';
import { api } from '../api';
import { GroupItem, User } from '../types';

interface GroupsViewProps {
  isAdmin: boolean;
}

export const GroupsView: React.FC<GroupsViewProps> = ({ isAdmin }) => {
  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // New Group Form
  const [isCreating, setIsCreating] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');

  // Add Member selection state keyed by groupId
  const [selectedUserPerGroup, setSelectedUserPerGroup] = useState<Record<string, string>>({});

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [gRes, uRes] = await Promise.all([api.listGroups(), api.listUsers()]);
      setGroups(gRes.groups);
      setAllUsers(uRes.users);
    } catch (err: any) {
      setError(err.message || 'Failed to load groups');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;

    try {
      setError(null);
      await api.createGroup(newGroupName.trim(), newGroupDesc.trim());
      setNewGroupName('');
      setNewGroupDesc('');
      setIsCreating(false);
      await loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleAddMember = async (groupId: string) => {
    const userId = selectedUserPerGroup[groupId];
    if (!userId) return;

    try {
      setError(null);
      await api.addGroupMember(groupId, userId);
      await loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleRemoveMember = async (groupId: string, userId: string) => {
    try {
      setError(null);
      await api.removeGroupMember(groupId, userId);
      await loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDeleteGroup = async (groupId: string, name: string) => {
    if (!confirm(`Are you sure you want to delete the group "${name}"?`)) return;

    try {
      setError(null);
      await api.deleteGroup(groupId);
      await loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">User Groups & Teams</h2>
          <p className="text-xs text-slate-500">
            Organize users into access groups. Sharing a document with a group instantly grants permissions to all its members.
          </p>
        </div>

        {isAdmin && !isCreating && (
          <button
            onClick={() => setIsCreating(true)}
            className="px-3.5 py-2 bg-brand-600 hover:bg-brand-500 active:bg-brand-700 text-white rounded-xl text-xs font-bold shadow-xs transition flex items-center gap-1.5 self-start"
          >
            <Plus className="w-4 h-4" />
            Create Group
          </button>
        )}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      {/* Create Group Form Card */}
      {isCreating && (
        <form onSubmit={handleCreateGroup} className="bg-white border border-brand-200 rounded-2xl p-5 shadow-xs space-y-3.5 transition-colors">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Users className="w-4 h-4 text-brand-600" />
              New Group Definition
            </h3>
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Group Name</label>
              <input
                type="text"
                placeholder="e.g. Security Auditors"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                required
                className="w-full text-xs border border-slate-300 rounded-xl p-2.5 bg-white text-slate-900 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Description</label>
              <input
                type="text"
                placeholder="Brief purpose of the group"
                value={newGroupDesc}
                onChange={(e) => setNewGroupDesc(e.target.value)}
                className="w-full text-xs border border-slate-300 rounded-xl p-2.5 bg-white text-slate-900 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="px-3.5 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-semibold hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-brand-600 text-white rounded-xl text-xs font-bold hover:bg-brand-500 active:bg-brand-700 transition shadow-xs"
            >
              Create Group
            </button>
          </div>
        </form>
      )}

      {/* Groups Grid */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-slate-400">
          <div className="w-7 h-7 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-xs font-medium text-slate-500">Loading user groups...</p>
        </div>
      ) : groups.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-xs">
          <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <h4 className="text-sm font-bold text-slate-800">No Groups Defined</h4>
          <p className="text-xs text-slate-500 mt-1">Create groups to bundle access rights across teams.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {groups.map((group) => {
            const memberIds = new Set(group.members.map((m) => m._id));
            const availableUsers = allUsers.filter((u) => !memberIds.has(u._id));

            return (
              <div
                key={group._id}
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        {group.name}
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold border border-slate-200">
                          {group.members.length} member{group.members.length !== 1 ? 's' : ''}
                        </span>
                      </h3>
                      {group.description && (
                        <p className="text-xs text-slate-500 mt-0.5">{group.description}</p>
                      )}
                    </div>

                    {isAdmin && (
                      <button
                        onClick={() => handleDeleteGroup(group._id, group.name)}
                        className="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-slate-100 transition"
                        title="Delete Group"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Members list */}
                  <div className="mt-4">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                      Group Members
                    </div>
                    {group.members.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No members in this group yet.</p>
                    ) : (
                      <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                        {group.members.map((member) => (
                          <div
                            key={member._id}
                            className="flex items-center justify-between bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-100 text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-800">{member.name}</span>
                              <span className="text-[10px] text-slate-400">({member.role})</span>
                            </div>

                            {isAdmin && (
                              <button
                                onClick={() => handleRemoveMember(group._id, member._id)}
                                className="text-slate-400 hover:text-rose-600 p-1 rounded-md"
                                title="Remove member"
                              >
                                <UserX className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Add Member Dropdown */}
                {isAdmin && availableUsers.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
                    <select
                      value={selectedUserPerGroup[group._id] || ''}
                      onChange={(e) =>
                        setSelectedUserPerGroup({
                          ...selectedUserPerGroup,
                          [group._id]: e.target.value,
                        })
                      }
                      className="flex-1 text-xs border border-slate-200 rounded-xl p-2 bg-slate-50 text-slate-800 focus:outline-none"
                    >
                      <option value="">Select user to add...</option>
                      {availableUsers.map((u) => (
                        <option key={u._id} value={u._id}>
                          {u.name} ({u.role})
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => handleAddMember(group._id)}
                      disabled={!selectedUserPerGroup[group._id]}
                      className="px-3.5 py-2 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-semibold disabled:opacity-40 transition whitespace-nowrap shadow-xs"
                    >
                      Add
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
