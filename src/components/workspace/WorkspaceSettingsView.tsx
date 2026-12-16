import React, { useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  Building2,
  ClipboardList,
  Cloud,
  Database,
  HelpCircle,
  History,
  Settings,
  ShieldAlert,
  Smartphone,
  Users,
} from 'lucide-react';

export type SettingsSubTab =
  | 'users'
  | 'companies'
  | 'changelog'
  | 'risk-intelligence'
  | 'my-jobs'
  | 'data-hub'
  | 'workspace';

interface WorkspaceSettingsViewProps {
  initialTab?: SettingsSubTab;
  isSuperAdmin: boolean;
  activeCompanyName: string;
  renderUsersView: () => React.ReactNode;
  renderCompaniesView?: () => React.ReactNode;
  renderChangeLogView: () => React.ReactNode;
  renderRiskView: () => React.ReactNode;
  renderMyJobsView: () => React.ReactNode;
  renderDataHubView: () => React.ReactNode;
  onOpenSyncModal: () => void;
  onOpenEngineerMobile: () => void;
  onOpenUserGuide: () => void;
  onOpenFrameworkGuide: () => void;
  onResetDemoWorkspace?: () => void;
}

export const WorkspaceSettingsView: React.FC<WorkspaceSettingsViewProps> = ({
  initialTab = 'users',
  isSuperAdmin,
  activeCompanyName,
  renderUsersView,
  renderCompaniesView,
  renderChangeLogView,
  renderRiskView,
  renderMyJobsView,
  renderDataHubView,
  onOpenSyncModal,
  onOpenEngineerMobile,
  onOpenUserGuide,
  onOpenFrameworkGuide,
  onResetDemoWorkspace,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsSubTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const tabs: Array<{ id: SettingsSubTab; label: string; icon: React.ReactNode }> = [
    { id: 'users', label: 'Users & Roles', icon: <Users className="w-3.5 h-3.5" /> },
    ...(isSuperAdmin
      ? [{ id: 'companies' as SettingsSubTab, label: 'Companies', icon: <Building2 className="w-3.5 h-3.5" /> }]
      : []),
    { id: 'changelog', label: 'Audit Trail', icon: <History className="w-3.5 h-3.5" /> },
    { id: 'risk-intelligence', label: 'Risk & Compliance', icon: <ShieldAlert className="w-3.5 h-3.5" /> },
    { id: 'my-jobs', label: 'My Jobs', icon: <ClipboardList className="w-3.5 h-3.5" /> },
    { id: 'data-hub', label: 'Data Import / Export', icon: <Database className="w-3.5 h-3.5" /> },
    { id: 'workspace', label: 'System & Guides', icon: <Settings className="w-3.5 h-3.5" /> },
  ];

  return (
    <div id="workspace-settings-view" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-[#0F766E]">{activeCompanyName} · Directory &amp; Admin</div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Workspace Settings &amp; Administration</h1>
        </div>
      </div>

      {/* Horizontal M3 Segmented Sub-Navigation */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-1.5 flex items-center gap-1 overflow-x-auto">
        {tabs.map((t) => {
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[#0F766E] text-white font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-[#F8FAFC]'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div>
        {activeTab === 'users' && renderUsersView()}
        {activeTab === 'companies' && isSuperAdmin && renderCompaniesView && renderCompaniesView()}
        {activeTab === 'changelog' && renderChangeLogView()}
        {activeTab === 'risk-intelligence' && renderRiskView()}
        {activeTab === 'my-jobs' && renderMyJobsView()}
        {activeTab === 'data-hub' && renderDataHubView()}
        {activeTab === 'workspace' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Cloud className="w-4 h-4 text-[#0F766E]" />
                <span>Cloud Sync &amp; Backups</span>
              </div>
              <p className="text-xs text-slate-500">
                Manage Firebase Firestore synchronisation, real-time tenant saves, and JSON snapshot backups.
              </p>
              <button
                type="button"
                onClick={onOpenSyncModal}
                className="px-3 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Open Sync Settings
              </button>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Smartphone className="w-4 h-4 text-[#0F766E]" />
                <span>Field Engineer Mobile Mode</span>
              </div>
              <p className="text-xs text-slate-500">
                Switch to the dedicated touch-first engineer workbench with live job timers and QR scanning.
              </p>
              <button
                type="button"
                onClick={onOpenEngineerMobile}
                className="px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] text-slate-800 text-xs font-semibold transition-colors cursor-pointer"
              >
                Launch Engineer Mobile
              </button>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <BookOpen className="w-4 h-4 text-[#0F766E]" />
                <span>SFG20 &amp; BSRIA Compliance Guide</span>
              </div>
              <p className="text-xs text-slate-500">
                Reference statutory compliance tiers, SFG20 service schedules, and BSRIA BG 20 asset criticality rules.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenFrameworkGuide}
                  className="px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] text-slate-800 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Standards Guide
                </button>
                <button
                  type="button"
                  onClick={onOpenUserGuide}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] text-slate-700 text-xs font-medium transition-colors cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>User Guide</span>
                </button>
              </div>
            </div>

            {onResetDemoWorkspace && (
              <div className="bg-white border border-[#E2E8F0] border-l-4 border-l-[#D97706] rounded-lg p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Activity className="w-4 h-4 text-[#D97706]" />
                  <span>Live Demo Sandbox</span>
                </div>
                <p className="text-xs text-slate-500">
                  Restore the demo portfolio, reactive jobs, callouts, and purchase orders to a clean baseline.
                </p>
                <button
                  type="button"
                  onClick={onResetDemoWorkspace}
                  className="px-3 py-1.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] hover:bg-[#FEF3C7] text-[#B45309] text-xs font-semibold transition-colors cursor-pointer"
                >
                  Reset Demo Data
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
