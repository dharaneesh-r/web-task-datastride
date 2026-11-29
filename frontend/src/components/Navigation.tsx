import React from 'react';
import { UserRole } from '../types';
import { FileText, Trash2, Users, ShieldAlert, Activity } from 'lucide-react';

export type TabType = 'documents' | 'trash' | 'groups' | 'roles' | 'audit';

interface NavigationProps {
  activeTab: TabType;
  onSelectTab: (tab: TabType) => void;
  userRole?: UserRole;
  trashCount: number;
}

export const Navigation: React.FC<NavigationProps> = ({
  activeTab,
  onSelectTab,
  userRole,
  trashCount,
}) => {
  const isAdmin = userRole === 'Admin';

  const tabs: { id: TabType; label: string; icon: React.ReactNode; adminOnly?: boolean; badge?: number }[] = [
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
      adminOnly: false,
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

  return (
    <nav className="border-b border-slate-200 bg-white transition-colors shadow-2xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex space-x-1 sm:space-x-2 overflow-x-auto">
        {tabs.map((tab) => {
          if (tab.adminOnly && !isAdmin) return null;

          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className={`py-3.5 px-3.5 border-b-2 text-xs font-semibold whitespace-nowrap flex items-center gap-2 transition ${
                isActive
                  ? 'border-brand-600 text-brand-700 bg-brand-50/30'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
              }`}
            >
              <span className={isActive ? 'text-brand-600' : 'text-slate-400'}>
                {tab.icon}
              </span>
              <span>{tab.label}</span>
              {typeof tab.badge === 'number' && tab.badge > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200">
                  {tab.badge}
                </span>
              )}
              {tab.adminOnly && (
                <span className="text-[9px] uppercase tracking-wider font-bold px-1.5 py-0.2 bg-purple-50 text-purple-700 border border-purple-200 rounded">
                  Admin
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
