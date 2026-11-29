import React from 'react';
import { User } from '../types';
import {
  Shield,
  FileText,
  Trash2,
  Users,
  ShieldAlert,
  Activity,
  LogOut,
  CheckCircle2,
} from 'lucide-react';

export type TabType = 'documents' | 'trash' | 'groups' | 'roles' | 'audit';

interface HeaderProps {
  currentUser: User | null;
  onSwitchUser: (name: 'Alice' | 'Bob' | 'Charlie' | 'David') => void;
  onLogout: () => void;
  activeTab: TabType;
  onSelectTab: (tab: TabType) => void;
  trashCount: number;
}

const DEMO_PERSONAS = [
  { name: 'Alice' as const, role: 'Admin', color: 'from-purple-600 to-indigo-600' },
  { name: 'Bob' as const, role: 'Editor', color: 'from-sky-600 to-blue-600' },
  { name: 'Charlie' as const, role: 'Editor', color: 'from-emerald-600 to-teal-600' },
  { name: 'David' as const, role: 'Viewer', color: 'from-amber-600 to-orange-600' },
];

export const Header: React.FC<HeaderProps> = ({
  currentUser,
  onSwitchUser,
  onLogout,
  activeTab,
  onSelectTab,
  trashCount,
}) => {
  const isAdmin = currentUser?.role === 'Admin';

  const navItems: { id: TabType; label: string; icon: React.ReactNode; adminOnly?: boolean; badge?: number }[] = [
    {
      id: 'documents',
      label: 'Document Library',
      icon: <FileText className="w-4 h-4" />,
    },
    {
      id: 'trash',
      label: 'Trash & Retention',
      icon: <Trash2 className="w-4 h-4" />,
      badge: trashCount,
    },
    {
      id: 'groups',
      label: 'User Groups',
      icon: <Users className="w-4 h-4" />,
    },
    {
      id: 'roles',
      label: 'Role Management',
      icon: <ShieldAlert className="w-4 h-4" />,
      adminOnly: true,
    },
    {
      id: 'audit',
      label: 'Audit Trail',
      icon: <Activity className="w-4 h-4" />,
      adminOnly: true,
    },
  ];

  const getRoleBadge = (role?: string) => {
    switch (role) {
      case 'Admin':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'Editor':
        return 'bg-sky-50 text-sky-700 border-sky-200';
      case 'Viewer':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-2xs">
      {/* TIER 1: BRAND IDENTITY & EVALUATOR CONTROLS */}
      <div className="border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-15 flex items-center justify-between gap-4">
          {/* Brand Logo & Name */}
          <div className="flex items-center gap-3 flex-shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-brand-600 to-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-slate-900 text-base tracking-tight">
                  SecureDoc
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-brand-200">
                  Workspace
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium hidden sm:block">
                Server-Enforced RBAC & Document Management
              </p>
            </div>
          </div>

          {/* Right Controls: Evaluator Persona Switcher & User Account */}
          <div className="flex items-center gap-3">
            {/* Live Evaluator Persona Switcher Capsule */}
            <div className="hidden md:flex items-center gap-1 bg-slate-50 border border-slate-200 p-1 rounded-xl">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2">
                Evaluator:
              </span>
              {DEMO_PERSONAS.map((p) => {
                const isActive = currentUser?.name.toLowerCase() === p.name.toLowerCase();
                return (
                  <button
                    key={p.name}
                    onClick={() => onSwitchUser(p.name)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 whitespace-nowrap ${
                      isActive
                        ? 'bg-white text-brand-700 shadow-xs border border-slate-200 font-bold'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                    }`}
                    title={`Switch persona to ${p.name} (${p.role})`}
                  >
                    {isActive && <CheckCircle2 className="w-3.5 h-3.5 text-brand-600" />}
                    <span>{p.name}</span>
                    <span className="text-[10px] font-normal opacity-70">({p.role})</span>
                  </button>
                );
              })}
            </div>

            {/* User Account Capsule */}
            {currentUser && (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 shadow-2xs">
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-brand-600 to-indigo-600 text-white font-bold text-xs flex items-center justify-center shadow-xs flex-shrink-0">
                    {currentUser.name.charAt(0)}
                  </div>
                  <div className="text-left text-xs hidden sm:block">
                    <div className="font-bold text-slate-900 flex items-center gap-1.5 leading-tight">
                      {currentUser.name}
                      <span
                        className={`px-1.5 py-0.2 rounded border text-[10px] font-bold ${getRoleBadge(
                          currentUser.role
                        )}`}
                      >
                        {currentUser.role}
                      </span>
                    </div>
                    <div className="text-slate-400 text-[10px] font-mono leading-tight">
                      {currentUser.email}
                    </div>
                  </div>
                </div>

                <button
                  onClick={onLogout}
                  title="Sign out of workspace"
                  className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition border border-transparent hover:border-rose-200"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* TIER 2: SPACIOUS, BREATHABLE WORKSPACE TABS */}
      <div className="bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex items-center gap-2 sm:gap-6 overflow-x-auto no-scrollbar">
            {navItems.map((tab) => {
              if (tab.adminOnly && !isAdmin) return null;
              const isActive = activeTab === tab.id;

              return (
                <button
                  key={tab.id}
                  onClick={() => onSelectTab(tab.id)}
                  className={`py-3 px-3 sm:px-4 text-xs font-semibold whitespace-nowrap flex items-center gap-2 border-b-2 transition ${
                    isActive
                      ? 'border-brand-600 text-brand-700 font-bold bg-brand-50/30'
                      : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  <span className={isActive ? 'text-brand-600' : 'text-slate-400'}>
                    {tab.icon}
                  </span>
                  <span>{tab.label}</span>
                  {typeof tab.badge === 'number' && tab.badge > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-rose-500 text-white leading-none">
                      {tab.badge}
                    </span>
                  )}
                  {tab.adminOnly && (
                    <span className="text-[9px] uppercase tracking-wider font-extrabold px-1.5 py-0.2 bg-purple-100 text-purple-700 rounded border border-purple-200">
                      Admin
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Mobile Evaluator Switcher Strip (only on mobile screens < md) */}
      <div className="md:hidden border-t border-slate-100 px-4 py-2 bg-slate-50/80 flex items-center justify-between gap-1 overflow-x-auto text-xs">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex-shrink-0">
          Switch:
        </span>
        <div className="flex items-center gap-1">
          {DEMO_PERSONAS.map((p) => {
            const isActive = currentUser?.name.toLowerCase() === p.name.toLowerCase();
            return (
              <button
                key={p.name}
                onClick={() => onSwitchUser(p.name)}
                className={`px-2 py-0.5 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                  isActive
                    ? 'bg-brand-600 text-white font-bold shadow-xs'
                    : 'bg-white text-slate-700 border border-slate-200'
                }`}
              >
                {p.name} ({p.role})
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
};
