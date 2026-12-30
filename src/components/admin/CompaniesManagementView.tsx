import React, { Suspense, useState, useMemo, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  Building2,
  Users,
  CreditCard,
  BookOpen,
  Activity,
  Megaphone,
  Plus,
  ShieldCheck,
  X,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  UserPlus,
  Lock,
  RefreshCw,
  GitCommit,
  CalendarCheck2,
  Sparkles,
} from 'lucide-react';
import type {
  CompanyRecord,
  CompanyStatus,
  PlatformAdminModuleId,
} from '../../types';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';
import { ModuleSkeletonFallback } from '../shared/LoadMoreBar';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import type {
  ExpandNonJamAssetsResult,
  ProvisionedCompanyPinUser,
  ProvisionPinUsersResult,
} from '../../data/demoCompaniesSeeder';
import type { AllCompaniesCompletionSyncResult } from '../../utils/companyJobsCompletionSync';
import type { AllCompaniesWorkingYearSyncResult } from '../../utils/workingCompanyYearSync';
import {
  generateCompanyCodeFromName,
  normalizeCompanyCode,
} from '../../utils/companyContext';
import { formatTeamUsernameFromName } from '../../utils/userAuth';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import {
  buildStripePaymentLinkUrl,
  formatEstimatedMonthlyTotalGbp,
} from '../../utils/stripePaymentLinks';
import { syncCompanySeatsWithStripe } from '../../services/stripeBillingService';
import {
  fetchSuperAdminPlatformSnapshot,
  getCachedSuperAdminPlatformSnapshot,
} from '../../services/superAdminService';
import { logAdminAction } from '../../services/platformAdminService';
import {
  computePlatformKpis,
  type PlatformSnapshotResponse,
} from '../../utils/superAdminHelpers';
import { APP_CHANGELOG } from '../../data/appChanges';

const PlatformOverviewPanel = lazyWithRetry(() =>
  import('./platform/PlatformOverviewPanel').then((m) => ({ default: m.PlatformOverviewPanel }))
);
const PlatformTenantsPanel = lazyWithRetry(() =>
  import('./platform/PlatformTenantsPanel').then((m) => ({ default: m.PlatformTenantsPanel }))
);
const PlatformUsersRolesPanel = lazyWithRetry(() =>
  import('./platform/PlatformUsersRolesPanel').then((m) => ({ default: m.PlatformUsersRolesPanel }))
);
const PlatformBillingSyncPanel = lazyWithRetry(() =>
  import('./platform/PlatformBillingSyncPanel').then((m) => ({ default: m.PlatformBillingSyncPanel }))
);
const PlatformMasterLibrariesPanel = lazyWithRetry(() =>
  import('./platform/PlatformMasterLibrariesPanel').then((m) => ({
    default: m.PlatformMasterLibrariesPanel,
  }))
);
const PlatformHealthSupportPanel = lazyWithRetry(() =>
  import('./platform/PlatformHealthSupportPanel').then((m) => ({
    default: m.PlatformHealthSupportPanel,
  }))
);
const PlatformBroadcastsControlsPanel = lazyWithRetry(() =>
  import('./platform/PlatformBroadcastsControlsPanel').then((m) => ({
    default: m.PlatformBroadcastsControlsPanel,
  }))
);
const PlatformReleaseChangelogPanel = lazyWithRetry(() =>
  import('../changelog/PlatformReleaseChangelogPanel').then((m) => ({
    default: m.PlatformReleaseChangelogPanel,
  }))
);
const PlatformHelpdeskLearningPanel = lazyWithRetry(() =>
  import('./platform/PlatformHelpdeskLearningPanel').then((m) => ({
    default: m.PlatformHelpdeskLearningPanel,
  }))
);

export interface CreateCompanyInput {
  name: string;
  code: string;
  industry?: string;
  notes?: string;
  initialAdmin?: {
    name: string;
    username: string;
    jobTitle?: string;
    initialPin?: string;
  };
}

export interface UpdateCompanyInput {
  name: string;
  code: string;
  status: CompanyStatus;
  industry?: string;
  notes?: string;
}

interface CompaniesManagementViewProps {
  isSuperAdmin: boolean;
  companies: CompanyRecord[];
  activeCompanyId: string;
  onSwitchCompany: (companyId: string) => void;
  activeModule?: PlatformAdminModuleId;
  onSelectModule?: (module: PlatformAdminModuleId) => void;
  onCreateCompany: (input: CreateCompanyInput) => Promise<CompanyRecord>;
  onUpdateCompany: (company: CompanyRecord, updates: UpdateCompanyInput) => Promise<void>;
  onDeleteCompany: (company: CompanyRecord) => Promise<void>;
  onSeedDemoCompanies?: (forceRegenerate?: boolean) => Promise<{
    createdCount: number;
    refreshedCount: number;
    skippedCount: number;
    companies: CompanyRecord[];
  }>;
  onProvisionPinUsers?: (forceCreateNew?: boolean) => Promise<ProvisionPinUsersResult>;
  onExpandNonJamAssets?: (forceExpand?: boolean) => Promise<ExpandNonJamAssetsResult>;
  onSyncAllCompaniesStatus?: () => Promise<AllCompaniesCompletionSyncResult>;
  onSyncWorkingYearAllCompanies?: (
    onProgress?: (companyName: string, index: number, total: number) => void
  ) => Promise<AllCompaniesWorkingYearSyncResult>;
  provisionedPinUsers?: ProvisionedCompanyPinUser[];
}

const MODULE_META: Record<
  PlatformAdminModuleId,
  { title: string; subtitle: string }
> = {
  overview: {
    title: 'Platform Overview',
    subtitle: 'Real-time multi-tenant health, revenue, open work orders, and audited platform activity',
  },
  tenants: {
    title: 'Tenants & Organisations',
    subtitle: 'Manage organisations, trial extensions, grace capacity, feature flags, and audited impersonation',
  },
  'users-roles': {
    title: 'Users, Roles & Access Control',
    subtitle: 'Global user directory, 6-digit PIN resets, forced sign-outs, and default role permission matrices',
  },
  'billing-sync': {
    title: 'Billing & Stripe Subscription Sync',
    subtitle: 'Subscription health, paid vs. active seat overages, grace overrides, and Stripe webhook logs',
  },
  'master-libraries': {
    title: 'Master PPM & Asset Blueprints',
    subtitle: 'Versioned SFG20/L8/BS 5839-1/CP12 compliance templates and global asset category blueprints',
  },
  'health-support': {
    title: 'System Health, Audit Logs & Support',
    subtitle: 'Immutable audit diffs, failed job monitor, CSV/JSON onboarding staging, GDPR export & erasure',
  },
  'broadcasts-controls': {
    title: 'Broadcasts & Platform Controls',
    subtitle: 'Scheduled in-app announcement banners, global/canary feature flags, and read-only maintenance mode',
  },
  'software-changelog': {
    title: 'Software Change Log (Phase 1+)',
    subtitle: 'Complete engineering release history from Phase 1 onwards — automatically updated on every build',
  },
  'helpdesk-learning': {
    title: 'Helpdesk AI & Learning Insights',
    subtitle: 'Review anonymised user questions, spot feature requests (“what users want”), and teach Gemini curated answers',
  },
};

export const CompaniesManagementView: React.FC<CompaniesManagementViewProps> = ({
  isSuperAdmin,
  companies,
  onSwitchCompany,
  activeModule: controlledModule,
  onSelectModule,
  onCreateCompany,
  onUpdateCompany,
  onProvisionPinUsers,
  onSyncWorkingYearAllCompanies,
  provisionedPinUsers = [],
}) => {
  const [internalModule, setInternalModule] = useState<PlatformAdminModuleId>('overview');
  const activeModule = controlledModule ?? internalModule;
  const setActiveModule = useCallback(
    (next: PlatformAdminModuleId) => {
      if (onSelectModule) {
        onSelectModule(next);
      } else {
        setInternalModule(next);
      }
    },
    [onSelectModule]
  );
  const [snapshot, setSnapshot] = useState<PlatformSnapshotResponse | null>(() =>
    getCachedSuperAdminPlatformSnapshot()
  );
  const [isLoadingSnapshot, setIsLoadingSnapshot] = useState(false);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);
  const [syncingSeatsCompanyId, setSyncingSeatsCompanyId] = useState<string | null>(null);
  const [isSyncingWorkingYear, setIsSyncingWorkingYear] = useState(false);
  const [workingYearProgress, setWorkingYearProgress] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Manual Provisioning (Create Tenant) Drawer state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [companyCode, setCompanyCode] = useState('');
  const [hasEditedCode, setHasEditedCode] = useState(false);
  const [industry, setIndustry] = useState('');
  const [notes, setNotes] = useState('');
  const [includeInitialAdmin, setIncludeInitialAdmin] = useState(true);
  const [adminName, setAdminName] = useState('');
  const [adminUsername, setAdminUsername] = useState('');
  const [hasEditedAdminUsername, setHasEditedAdminUsername] = useState(false);
  const [adminJobTitle, setAdminJobTitle] = useState('Company Administrator');
  const [adminPin, setAdminPin] = useState('');
  const [adminConfirmPin, setAdminConfirmPin] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edit Company Drawer state
  const [editingCompany, setEditingCompany] = useState<CompanyRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editCode, setEditCode] = useState('');
  const [editStatus, setEditStatus] = useState<CompanyStatus>('active');
  const [editIndustry, setEditIndustry] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  useBodyScrollLock(isCreateOpen || Boolean(editingCompany));

  const loadPlatformSnapshot = useCallback(
    async (forceRefresh = false) => {
      if (!isSuperAdmin) return;
      if (!forceRefresh && !getCachedSuperAdminPlatformSnapshot()) {
        setIsLoadingSnapshot(true);
      } else if (forceRefresh) {
        setIsLoadingSnapshot(true);
      }
      setSnapshotError(null);
      try {
        const data = await fetchSuperAdminPlatformSnapshot({ forceRefresh });
        setSnapshot(data);
      } catch (err: unknown) {
        setSnapshotError(
          err instanceof Error ? err.message : 'Unable to load live platform telemetry right now.'
        );
      } finally {
        setIsLoadingSnapshot(false);
      }
    },
    [isSuperAdmin]
  );

  useEffect(() => {
    if (isSuperAdmin) {
      void loadPlatformSnapshot(false);
    }
  }, [isSuperAdmin, loadPlatformSnapshot]);

  useEffect(() => {
    if (!hasEditedCode && companyName.trim()) {
      setCompanyCode(generateCompanyCodeFromName(companyName));
    } else if (!hasEditedCode && !companyName.trim()) {
      setCompanyCode('');
    }
  }, [companyName, hasEditedCode]);

  useEffect(() => {
    if (!hasEditedAdminUsername) {
      setAdminUsername(formatTeamUsernameFromName(adminName));
    }
  }, [adminName, hasEditedAdminUsername]);

  const kpis = useMemo(() => computePlatformKpis(companies, snapshot), [companies, snapshot]);

  const handleSyncWorkingYearClick = async () => {
    if (!onSyncWorkingYearAllCompanies || isSyncingWorkingYear) return;
    setIsSyncingWorkingYear(true);
    setWorkingYearProgress('Scanning companies…');
    setFeedback(null);
    try {
      const res = await onSyncWorkingYearAllCompanies((name, idx, total) => {
        setWorkingYearProgress(`Updating ${name} (${idx}/${total})…`);
      });
      await logAdminAction({
        action: 'SYNC_WORKING_YEAR_ALL_COMPANIES',
        targetType: 'system',
        targetId: `working-year-${res.year}`,
        metadata: {
          year: res.year,
          companiesScanned: res.companiesScanned,
          companiesUpdated: res.companiesUpdated,
          totalPpmLogsAdded: res.totalPpmLogsAdded,
          totalCalloutsAdded: res.totalCalloutsAdded,
          totalReactiveJobsAdded: res.totalReactiveJobsAdded,
          totalPurchaseOrdersAdded: res.totalPurchaseOrdersAdded,
          totalDocumentsAdded: res.totalDocumentsAdded,
          totalUsersAdded: res.totalUsersAdded,
        },
      }).catch(() => {});
      setFeedback({
        type: 'success',
        message:
          res.companiesUpdated === 0
            ? `All ${res.companiesScanned} companies are already up to date with full-year ${res.year} PPMs, users, assets, call-outs, POs, and certificates.`
            : `Updated ${res.companiesUpdated} of ${res.companiesScanned} companies for ${res.year}: +${res.totalPpmLogsAdded} PPM logs, +${res.totalPpmRegimesAdded} regimes, +${res.totalCalloutsAdded} call-outs, +${res.totalReactiveJobsAdded} reactive jobs, +${res.totalPurchaseOrdersAdded} POs, +${res.totalDocumentsAdded} certificates, +${res.totalUsersAdded} users.`,
      });
      await loadPlatformSnapshot(true);
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to populate full-year working data across companies right now.',
      });
    } finally {
      setIsSyncingWorkingYear(false);
      setWorkingYearProgress(null);
    }
  };

  const handleSyncCompanySeats = async (company: CompanyRecord) => {
    setSyncingSeatsCompanyId(company.id);
    setFeedback(null);
    try {
      const res = await syncCompanySeatsWithStripe(company.id);
      if (res.reason === 'updated') {
        setFeedback({
          type: 'success',
          message: `Synced Stripe seats for "${company.name}" to ${res.seatCount} active ${
            res.seatCount === 1 ? 'seat' : 'seats'
          } (${formatEstimatedMonthlyTotalGbp(res.seatCount)}/mo).`,
        });
        await logAdminAction({
          action: 'SYNC_STRIPE_SEATS',
          targetType: 'billing',
          targetId: company.id,
          tenantId: company.id,
          tenantName: company.name,
          before: { seatCount: company.seatCount ?? 0 },
          after: { seatCount: res.seatCount },
        });
      } else if (res.reason === 'already_in_sync') {
        setFeedback({
          type: 'success',
          message: `"${company.name}" is already in sync with Stripe (${res.seatCount} seats).`,
        });
      } else {
        setFeedback({
          type: 'error',
          message: `"${company.name}" does not have an active Stripe subscription to sync yet.`,
        });
      }
      await loadPlatformSnapshot();
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to sync Stripe seats right now.',
      });
    } finally {
      setSyncingSeatsCompanyId(null);
    }
  };

  const handleCopyBillingLink = async (company: CompanyRecord) => {
    const link = buildStripePaymentLinkUrl({
      companyId: company.id,
      companyCode: company.code,
    });
    try {
      await navigator.clipboard.writeText(link);
      setFeedback({
        type: 'success',
        message: `Copied Stripe Payment Link for "${company.name}" (ref ${company.id}__${company.code}).`,
      });
    } catch {
      setFeedback({ type: 'error', message: `Stripe Payment Link: ${link}` });
    }
  };

  const resetCreateForm = () => {
    setCompanyName('');
    setCompanyCode('');
    setHasEditedCode(false);
    setIndustry('');
    setNotes('');
    setIncludeInitialAdmin(true);
    setAdminName('');
    setAdminUsername('');
    setHasEditedAdminUsername(false);
    setAdminJobTitle('Company Administrator');
    setAdminPin('');
    setAdminConfirmPin('');
    setFormError(null);
    setIsSubmitting(false);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = companyName.trim();
    const normalizedCode = normalizeCompanyCode(companyCode);

    if (trimmedName.length < 2) {
      setFormError('Please enter a company name (at least 2 characters).');
      return;
    }
    if (normalizedCode.length < 3 || normalizedCode.length > 32) {
      setFormError('Company Code must be between 3 and 32 characters (letters, numbers, or hyphens).');
      return;
    }
    if (companies.some((c) => normalizeCompanyCode(c.code) === normalizedCode)) {
      setFormError(`Company Code "${normalizedCode}" is already assigned to another company.`);
      return;
    }

    let initialAdminPayload: CreateCompanyInput['initialAdmin'];
    if (includeInitialAdmin && adminName.trim().length > 0) {
      const cleanedAdminName = adminName.trim();
      const cleanedAdminUsername = adminUsername.trim().toLowerCase();
      if (cleanedAdminName.length < 2) {
        setFormError('Initial Tenant Admin full name must be at least 2 characters.');
        return;
      }
      if (cleanedAdminUsername.length < 2 || !/^[a-z0-9._-]+$/.test(cleanedAdminUsername)) {
        setFormError('Admin sign-in handle must use lowercase letters, numbers, dots, underscores, or hyphens.');
        return;
      }
      if (adminPin.length > 0 || adminConfirmPin.length > 0) {
        if (!/^\d{6}$/.test(adminPin)) {
          setFormError('Initial Admin PIN must be exactly 6 numeric digits (or leave both blank).');
          return;
        }
        if (adminPin !== adminConfirmPin) {
          setFormError('Admin PIN and confirmation PIN do not match.');
          return;
        }
      }
      initialAdminPayload = {
        name: cleanedAdminName,
        username: cleanedAdminUsername,
        jobTitle: adminJobTitle.trim() || 'Company Administrator',
        initialPin: adminPin.length === 6 ? adminPin : undefined,
      };
    }

    setIsSubmitting(true);
    try {
      const created = await onCreateCompany({
        name: trimmedName,
        code: normalizedCode,
        industry: industry.trim() || undefined,
        notes: notes.trim() || undefined,
        initialAdmin: initialAdminPayload,
      });

      await logAdminAction({
        action: 'PROVISION_TENANT_MANUAL',
        targetType: 'tenant',
        targetId: created.id,
        tenantId: created.id,
        tenantName: created.name,
        after: { name: created.name, code: created.code, status: created.status },
        metadata: { initialAdmin: initialAdminPayload?.username || null },
      });

      setFeedback({
        type: 'success',
        message: `Provisioned "${created.name}" with private Company Code ${created.code}${
          initialAdminPayload ? ` and initial admin @${initialAdminPayload.username}` : ''
        }.`,
      });
      setIsCreateOpen(false);
      resetCreateForm();
      void loadPlatformSnapshot();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Unable to provision tenant.');
      setIsSubmitting(false);
    }
  };

  const openEditModal = (company: CompanyRecord) => {
    setEditingCompany(company);
    setEditName(company.name);
    setEditCode(company.code);
    setEditStatus(company.status);
    setEditIndustry(company.industry || '');
    setEditNotes(company.notes || '');
    setEditError(null);
    setIsUpdating(false);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCompany) return;
    setEditError(null);

    const trimmedName = editName.trim();
    const normalizedCode = normalizeCompanyCode(editCode);

    if (trimmedName.length < 2) {
      setEditError('Company name must be at least 2 characters.');
      return;
    }
    if (normalizedCode.length < 3 || normalizedCode.length > 32) {
      setEditError('Company Code must be between 3 and 32 characters.');
      return;
    }
    if (
      companies.some(
        (c) => c.id !== editingCompany.id && normalizeCompanyCode(c.code) === normalizedCode
      )
    ) {
      setEditError(`Company Code "${normalizedCode}" is already used by another company.`);
      return;
    }

    setIsUpdating(true);
    try {
      await onUpdateCompany(editingCompany, {
        name: trimmedName,
        code: normalizedCode,
        status: editStatus,
        industry: editIndustry.trim() || undefined,
        notes: editNotes.trim() || undefined,
      });

      await logAdminAction({
        action: 'UPDATE_TENANT_DETAILS',
        targetType: 'tenant',
        targetId: editingCompany.id,
        tenantId: editingCompany.id,
        tenantName: trimmedName,
        before: { name: editingCompany.name, code: editingCompany.code, status: editingCompany.status },
        after: { name: trimmedName, code: normalizedCode, status: editStatus },
      });

      setFeedback({
        type: 'success',
        message: `Updated "${trimmedName}" (Company Code: ${normalizedCode}).`,
      });
      setEditingCompany(null);
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : 'Failed to update company.');
      setIsUpdating(false);
    }
  };

  if (!isSuperAdmin) {
    return (
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
        <div className="mx-auto w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 mb-3">
          <Lock className="w-5 h-5" />
        </div>
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Platform Super Admin Access Required
        </h2>
        <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
          Only verified Platform Super Administrators with the `super_admin` role can access this platform control console.
        </p>
      </section>
    );
  }

  const sidebarItems: Array<{
    id: PlatformAdminModuleId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    badgeTone?: 'neutral' | 'amber' | 'rose';
  }> = [
    { id: 'overview', label: 'Platform Overview', icon: LayoutDashboard },
    { id: 'tenants', label: 'Tenants & Organisations', icon: Building2, badge: companies.length },
    {
      id: 'users-roles',
      label: 'Users, Roles & Access',
      icon: Users,
      badge: snapshot ? snapshot.users.length : undefined,
    },
    {
      id: 'billing-sync',
      label: 'Billing & Stripe Sync',
      icon: CreditCard,
      badge:
        kpis.mismatchedSeatCompanyIds.length + kpis.pendingLeadsCount > 0
          ? kpis.mismatchedSeatCompanyIds.length + kpis.pendingLeadsCount
          : undefined,
      badgeTone: kpis.mismatchedSeatCompanyIds.length > 0 ? 'amber' : 'neutral',
    },
    { id: 'master-libraries', label: 'Master PPM & Libraries', icon: BookOpen },
    {
      id: 'health-support',
      label: 'Health, Logs & Support',
      icon: Activity,
      badge: kpis.failedJobs24hCount > 0 ? kpis.failedJobs24hCount : undefined,
      badgeTone: 'rose',
    },
    { id: 'broadcasts-controls', label: 'Broadcasts & Controls', icon: Megaphone },
    {
      id: 'software-changelog',
      label: 'Software Change Log',
      icon: GitCommit,
      badge: APP_CHANGELOG.length,
    },
    {
      id: 'helpdesk-learning',
      label: 'Helpdesk AI & Learning',
      icon: Sparkles,
    },
  ];

  const activeMeta = MODULE_META[activeModule];

  return (
    <section
      id="super-admin-companies-view"
      className="flex flex-col lg:flex-row gap-5 items-start"
    >
      {/* Left-Hand Platform Admin Sidebar */}
      <aside
        aria-label="Super User Platform Modules"
        className="w-full lg:w-64 shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-3 shadow-2xs lg:sticky lg:top-20"
      >
        <div className="px-2 pt-1 pb-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                Super User Console
              </div>
              <div className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
                ● Platform Admin
              </div>
            </div>
          </div>
        </div>

        <nav className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            const isSelected = activeModule === item.id;
            return (
              <button
                key={item.id}
                id={`super-admin-nav-${item.id}`}
                type="button"
                onClick={() => setActiveModule(item.id)}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 lg:w-full ${
                  isSelected
                    ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-800 dark:text-blue-200 border border-blue-200/80 dark:border-blue-800 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 border border-transparent'
                }`}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isSelected ? 'text-blue-700 dark:text-blue-400' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && (
                  <span
                    className={`px-1.5 py-0.5 text-[10px] font-mono font-bold rounded-full tabular-nums ${
                      item.badgeTone === 'rose'
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                        : item.badgeTone === 'amber'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : isSelected
                            ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 w-full space-y-4">
        {/* Module Header Bar */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div className="min-w-0">
            <h2 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
              {activeMeta.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {activeMeta.subtitle}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {onSyncWorkingYearAllCompanies && (
              <button
                id="super-admin-sync-working-year-btn"
                type="button"
                disabled={isSyncingWorkingYear}
                onClick={() => void handleSyncWorkingYearClick()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded-lg transition cursor-pointer disabled:opacity-60"
                title={`Populate & sync full-year ${new Date().getFullYear()} PPMs, users, grouped assets, call-outs, POs, and certificates across all companies`}
              >
                <CalendarCheck2
                  className={`w-3.5 h-3.5 ${isSyncingWorkingYear ? 'animate-pulse' : ''}`}
                />
                <span>
                  {isSyncingWorkingYear
                    ? workingYearProgress || 'Syncing companies…'
                    : `Sync ${new Date().getFullYear()} Working Data`}
                </span>
              </button>
            )}

            <button
              id="super-admin-refresh-snapshot-btn"
              type="button"
              disabled={isLoadingSnapshot}
              onClick={() => void loadPlatformSnapshot(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingSnapshot ? 'animate-spin' : ''}`} />
              <span>{isLoadingSnapshot ? 'Refreshing…' : 'Refresh Telemetry'}</span>
            </button>

            <button
              id="super-admin-add-company-btn"
              type="button"
              onClick={() => {
                resetCreateForm();
                setIsCreateOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition shadow-2xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Provision Tenant</span>
            </button>
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs font-medium ${
              feedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Active Module Content (code-split per Super Admin sidebar module) */}
        <Suspense fallback={<ModuleSkeletonFallback />}>
          {activeModule === 'overview' && (
            <PlatformOverviewPanel
              companies={companies}
              snapshot={snapshot}
              kpis={kpis}
              isLoading={isLoadingSnapshot}
              error={snapshotError}
              syncingSeatsCompanyId={syncingSeatsCompanyId}
              onSyncSeats={(c) => void handleSyncCompanySeats(c)}
              onNavigateModule={setActiveModule}
              onRefresh={() => void loadPlatformSnapshot(true)}
            />
          )}

          {activeModule === 'tenants' && (
            <PlatformTenantsPanel
              companies={companies}
              snapshot={snapshot}
              isLoading={isLoadingSnapshot}
              error={snapshotError}
              onImpersonateTenant={onSwitchCompany}
              onOpenCreateTenant={() => {
                resetCreateForm();
                setIsCreateOpen(true);
              }}
              onOpenEditTenant={openEditModal}
              onCopyBillingLink={(c) => void handleCopyBillingLink(c)}
              onRefresh={() => void loadPlatformSnapshot(true)}
            />
          )}

          {activeModule === 'users-roles' && (
            <PlatformUsersRolesPanel
              companies={companies}
              users={snapshot?.users || []}
              isLoading={isLoadingSnapshot}
              error={snapshotError}
              onRefresh={() => void loadPlatformSnapshot(true)}
            />
          )}

          {activeModule === 'billing-sync' && (
            <PlatformBillingSyncPanel
              companies={companies}
              snapshot={snapshot}
              isLoading={isLoadingSnapshot}
              error={snapshotError}
              syncingSeatsCompanyId={syncingSeatsCompanyId}
              onSyncSeats={(c) => void handleSyncCompanySeats(c)}
              onImpersonateTenant={onSwitchCompany}
              onRefresh={() => void loadPlatformSnapshot(true)}
            />
          )}

          {activeModule === 'master-libraries' && <PlatformMasterLibrariesPanel />}

          {activeModule === 'health-support' && (
            <PlatformHealthSupportPanel
              companies={companies}
              provisionedPinUsers={provisionedPinUsers}
              onEnsurePinUsers={
                onProvisionPinUsers
                  ? async () => {
                      await onProvisionPinUsers(false);
                    }
                  : undefined
              }
              onRefresh={() => void loadPlatformSnapshot(true)}
            />
          )}

          {activeModule === 'broadcasts-controls' && (
            <PlatformBroadcastsControlsPanel companies={companies} />
          )}

          {activeModule === 'software-changelog' && (
            <PlatformReleaseChangelogPanel isSuperAdmin={isSuperAdmin} />
          )}

          {activeModule === 'helpdesk-learning' && (
            <PlatformHelpdeskLearningPanel isSuperAdmin={isSuperAdmin} />
          )}
        </Suspense>
      </div>

      {/* Manual Provisioning Modal (SlideOverDrawer) */}
      <SlideOverDrawer
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        closeOnBackdropClick={!isSubmitting}
        closeOnEscape={!isSubmitting}
        size="xl"
        ariaLabel="Provision New Tenant Workspace"
      >
        <header className="px-5 py-4 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-mono text-blue-300 font-semibold">
                MANUAL TENANT PROVISIONING
              </div>
              <h2 className="text-base font-bold text-white tracking-tight leading-snug">
                Create New Tenant &amp; Initial Admin
              </h2>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => setIsCreateOpen(false)}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <form onSubmit={handleCreateSubmit} className="flex-1 p-5 space-y-4 overflow-y-auto">
          {formError && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="new-company-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Organisation Name <span className="text-rose-600">*</span>
              </label>
              <input
                id="new-company-name"
                type="text"
                required
                autoFocus
                maxLength={120}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g., Horizon Facilities Ltd"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div>
              <label
                htmlFor="new-company-code"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Private Company Code <span className="text-rose-600">*</span>
              </label>
              <input
                id="new-company-code"
                type="text"
                required
                maxLength={32}
                value={companyCode}
                onChange={(e) => {
                  setHasEditedCode(true);
                  setCompanyCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''));
                }}
                placeholder="e.g., HORIZON-FM"
                className="w-full px-3 py-2 text-xs font-mono font-bold uppercase tracking-wider bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Sector / Portfolio (Optional)
              </label>
              <input
                type="text"
                maxLength={100}
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="e.g., Independent College, Healthcare"
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Internal Notes (Optional)
              </label>
              <input
                type="text"
                maxLength={200}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contract ref or onboarding note"
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3">
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeInitialAdmin}
                onChange={(e) => setIncludeInitialAdmin(e.target.checked)}
                className="mt-0.5"
              />
              <div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Assign Initial Tenant Admin (Recommended)</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Creates the tenant&apos;s first Administrator account so they can sign in right away.
                </p>
              </div>
            </label>

            {includeInitialAdmin && (
              <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Admin Full Name
                    </label>
                    <input
                      type="text"
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      placeholder="e.g., Sarah Patel"
                      className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Sign-In Handle
                    </label>
                    <input
                      type="text"
                      value={adminUsername}
                      onChange={(e) => {
                        setHasEditedAdminUsername(true);
                        setAdminUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''));
                      }}
                      placeholder="sarah.patel"
                      className="w-full px-3 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Job Title
                    </label>
                    <input
                      type="text"
                      value={adminJobTitle}
                      onChange={(e) => setAdminJobTitle(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1">
                      <KeyRound className="w-3 h-3" />
                      <span>Initial 6-Digit PIN</span>
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={adminPin}
                      onChange={(e) => setAdminPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="6 digits"
                      className="w-full px-3 py-1.5 text-xs font-mono tracking-widest bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Confirm PIN
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={adminConfirmPin}
                      onChange={(e) =>
                        setAdminConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      placeholder="Re-enter"
                      className="w-full px-3 py-1.5 text-xs font-mono tracking-widest bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setIsCreateOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              id="confirm-create-company-btn"
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer disabled:opacity-60"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Provisioning…' : 'Provision Tenant'}</span>
            </button>
          </div>
        </form>
      </SlideOverDrawer>

      {/* Edit Company Modal */}
      <SlideOverDrawer
        isOpen={Boolean(editingCompany)}
        onClose={() => setEditingCompany(null)}
        closeOnBackdropClick={!isUpdating}
        closeOnEscape={!isUpdating}
        size="lg"
        ariaLabel="Edit Company Settings"
      >
        <header className="px-5 py-4 bg-slate-900 text-white border-b border-slate-800 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-mono text-blue-300 font-semibold">
              WORKSPACE CONFIGURATION
            </div>
            <h2 className="text-base font-bold text-white">Edit Company Details</h2>
          </div>
          <button
            type="button"
            disabled={isUpdating}
            onClick={() => setEditingCompany(null)}
            className="p-2 text-slate-400 hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <form onSubmit={handleEditSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {editError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {editError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Organisation Name
            </label>
            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Private Company Code
            </label>
            <input
              type="text"
              required
              maxLength={32}
              value={editCode}
              onChange={(e) => setEditCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}
              className="w-full px-3 py-2 text-xs font-mono font-bold uppercase tracking-wider bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Sector / Portfolio
            </label>
            <input
              type="text"
              value={editIndustry}
              onChange={(e) => setEditIndustry(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Workspace Status
            </label>
            <select
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as CompanyStatus)}
              className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              <option value="active">Active (Sign-in permitted)</option>
              <option value="suspended">Suspended (All sign-ins blocked)</option>
            </select>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => setEditingCompany(null)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUpdating}
              className="px-4 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer disabled:opacity-60"
            >
              {isUpdating ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </SlideOverDrawer>
    </section>
  );
};
