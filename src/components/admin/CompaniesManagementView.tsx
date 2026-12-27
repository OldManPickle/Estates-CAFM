import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Building2,
  Plus,
  Search,
  Copy,
  Check,
  Edit3,
  Trash2,
  ArrowUpRight,
  ShieldCheck,
  PauseCircle,
  PlayCircle,
  X,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  UserPlus,
  Lock,
  RefreshCw,
  Layers,
  CreditCard,
  Users,
  PoundSterling,
  AlertTriangle,
  Smartphone,
  Loader2,
  UserCheck,
  FileText,
  Wrench,
  History,
} from 'lucide-react';
import { CompanyRecord, CompanyStatus } from '../../types';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';
import type {
  ExpandNonJamAssetsResult,
  ProvisionedCompanyPinUser,
  ProvisionPinUsersResult,
} from '../../data/demoCompaniesSeeder';
import type { AllCompaniesCompletionSyncResult } from '../../utils/companyJobsCompletionSync';
import {
  DEFAULT_COMPANY_ID,
  generateCompanyCodeFromName,
  normalizeCompanyCode,
} from '../../utils/companyContext';
import { formatTeamUsernameFromName } from '../../utils/userAuth';
import { BRAND_ICON_SRC, BRAND_NAME } from '../../utils/branding';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { RlsIsolationAuditPanel } from './RlsIsolationAuditPanel';
import { SuperAdminUsersPanel } from './SuperAdminUsersPanel';
import { SuperAdminPendingLeadsPanel } from './SuperAdminPendingLeadsPanel';
import {
  buildStripePaymentLinkUrl,
  formatEstimatedMonthlyTotalGbp,
} from '../../utils/stripePaymentLinks';
import { getSubscriptionStatusMeta } from '../../utils/stripeBillingHelpers';
import { syncCompanySeatsWithStripe } from '../../services/stripeBillingService';
import { fetchSuperAdminPlatformSnapshot } from '../../services/superAdminService';
import {
  computePlatformKpis,
  type PlatformSnapshotResponse,
} from '../../utils/superAdminHelpers';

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
  onOpenChangeLog?: () => void;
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
  provisionedPinUsers?: ProvisionedCompanyPinUser[];
}

function formatUkDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const CompaniesManagementView: React.FC<CompaniesManagementViewProps> = ({
  isSuperAdmin,
  companies,
  activeCompanyId,
  onSwitchCompany,
  onOpenChangeLog,
  onCreateCompany,
  onUpdateCompany,
  onDeleteCompany,
  onSeedDemoCompanies,
  onProvisionPinUsers,
  onExpandNonJamAssets,
  onSyncAllCompaniesStatus,
  provisionedPinUsers = [],
}) => {
  const [activeTab, setActiveTab] = useState<'companies' | 'users' | 'leads' | 'security'>(
    'companies'
  );
  const [snapshot, setSnapshot] = useState<PlatformSnapshotResponse | null>(null);
  const [isLoadingSnapshot, setIsLoadingSnapshot] = useState(false);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);
  const [syncingSeatsCompanyId, setSyncingSeatsCompanyId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [copiedBillingCompanyId, setCopiedBillingCompanyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isSeedingDemo, setIsSeedingDemo] = useState(false);
  const [isProvisioningPins, setIsProvisioningPins] = useState(false);
  const [isExpandingAssets, setIsExpandingAssets] = useState(false);
  const [isSyncingAllStatus, setIsSyncingAllStatus] = useState(false);

  // Create Modal state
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

  // Edit Modal state
  const [editingCompany, setEditingCompany] = useState<CompanyRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editCode, setEditCode] = useState('');
  const [editStatus, setEditStatus] = useState<CompanyStatus>('active');
  const [editIndustry, setEditIndustry] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  // Inline delete / suspend confirmation
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyCompanyId, setBusyCompanyId] = useState<string | null>(null);

  useBodyScrollLock(isCreateOpen || Boolean(editingCompany));

  const loadPlatformSnapshot = useCallback(async () => {
    if (!isSuperAdmin) return;
    setIsLoadingSnapshot(true);
    setSnapshotError(null);
    try {
      const data = await fetchSuperAdminPlatformSnapshot();
      setSnapshot(data);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to load live platform telemetry right now.';
      setSnapshotError(msg);
    } finally {
      setIsLoadingSnapshot(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    if (isSuperAdmin) {
      void loadPlatformSnapshot();
    }
  }, [isSuperAdmin, loadPlatformSnapshot]);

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
      } else if (res.reason === 'already_in_sync') {
        setFeedback({
          type: 'success',
          message: `"${company.name}" is already in sync with Stripe (${res.seatCount} ${
            res.seatCount === 1 ? 'seat' : 'seats'
          }).`,
        });
      } else {
        setFeedback({
          type: 'error',
          message: `"${company.name}" does not have an active Stripe subscription to sync yet.`,
        });
      }
      await loadPlatformSnapshot();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Unable to sync Stripe seats right now.';
      setFeedback({ type: 'error', message: msg });
    } finally {
      setSyncingSeatsCompanyId(null);
    }
  };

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

  const filteredCompanies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter((c) =>
      [c.name, c.code, c.industry || '', c.status].join(' ').toLowerCase().includes(q)
    );
  }, [companies, searchQuery]);

  const activeCount = useMemo(
    () => companies.filter((c) => c.status === 'active').length,
    [companies]
  );

  const kpis = useMemo(
    () => computePlatformKpis(companies, snapshot),
    [companies, snapshot]
  );

  const handleCopyCode = async (company: CompanyRecord) => {
    try {
      await navigator.clipboard.writeText(company.code);
      setCopiedCodeId(company.id);
      setTimeout(() => setCopiedCodeId((prev) => (prev === company.id ? null : prev)), 2000);
    } catch {
      setFeedback({ type: 'error', message: `Copy failed — Company Code is ${company.code}` });
    }
  };

  const handleCopyBillingLink = async (company: CompanyRecord) => {
    const link = buildStripePaymentLinkUrl({
      companyId: company.id,
      companyCode: company.code,
    });
    try {
      await navigator.clipboard.writeText(link);
      setCopiedBillingCompanyId(company.id);
      setFeedback({
        type: 'success',
        message: `Copied Stripe Payment Link for "${company.name}" (tagged with reference ${company.id}__${company.code}).`,
      });
      setTimeout(
        () => setCopiedBillingCompanyId((prev) => (prev === company.id ? null : prev)),
        2500
      );
    } catch {
      setFeedback({ type: 'error', message: `Copy failed — Stripe Payment Link: ${link}` });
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
        setFormError('Initial Company Admin full name must be at least 2 characters.');
        return;
      }
      if (cleanedAdminUsername.length < 2 || !/^[a-z0-9._-]+$/.test(cleanedAdminUsername)) {
        setFormError('Admin sign-in handle must use lowercase letters, numbers, dots, underscores, or hyphens.');
        return;
      }
      if (adminPin.length > 0 || adminConfirmPin.length > 0) {
        if (!/^\d{6}$/.test(adminPin)) {
          setFormError('Initial Admin PIN must be exactly 6 numeric digits (or leave both PIN fields blank).');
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

      setFeedback({
        type: 'success',
        message: `Company "${created.name}" created with private code ${created.code}.${
          initialAdminPayload
            ? ` Initial Company Admin "${initialAdminPayload.name}" is ready to sign in.`
            : ''
        }`,
      });
      setIsCreateOpen(false);
      resetCreateForm();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to create company. Please try again.';
      setFormError(msg);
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
      setFeedback({
        type: 'success',
        message: `Updated "${trimmedName}" (Company Code: ${normalizedCode}).`,
      });
      setEditingCompany(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update company.';
      setEditError(msg);
      setIsUpdating(false);
    }
  };

  const handleToggleSuspend = async (company: CompanyRecord) => {
    const nextStatus: CompanyStatus = company.status === 'active' ? 'suspended' : 'active';
    setBusyCompanyId(company.id);
    setFeedback(null);
    try {
      await onUpdateCompany(company, {
        name: company.name,
        code: company.code,
        status: nextStatus,
        industry: company.industry,
        notes: company.notes,
      });
      setFeedback({
        type: 'success',
        message:
          nextStatus === 'suspended'
            ? `"${company.name}" has been suspended. Users cannot sign in until reactivated.`
            : `"${company.name}" has been reactivated.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to update company status.';
      setFeedback({ type: 'error', message: msg });
    } finally {
      setBusyCompanyId(null);
    }
  };

  const handleConfirmDelete = async (company: CompanyRecord) => {
    setBusyCompanyId(company.id);
    setFeedback(null);
    try {
      await onDeleteCompany(company);
      setConfirmDeleteId(null);
      setFeedback({
        type: 'success',
        message: `Company "${company.name}" and its private sign-in code have been removed.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to delete company.';
      setFeedback({ type: 'error', message: msg });
    } finally {
      setBusyCompanyId(null);
    }
  };

  const handleSeedDemoClick = async () => {
    if (!onSeedDemoCompanies || isSeedingDemo) return;
    setIsSeedingDemo(true);
    setFeedback(null);
    try {
      const hasAnyDemoCompany = companies.some((c) =>
        ['co-meridian-estates', 'co-northgate-health', 'co-crestline-logistics'].includes(c.id)
      );
      const result = await onSeedDemoCompanies(hasAnyDemoCompany);
      const summaryParts: string[] = [];
      if (result.createdCount > 0) summaryParts.push(`created ${result.createdCount}`);
      if (result.refreshedCount > 0) summaryParts.push(`refreshed ${result.refreshedCount}`);
      const codes = result.companies.map((c) => `${c.name} (${c.code})`).join(', ');
      setFeedback({
        type: 'success',
        message: `Successfully ${summaryParts.join(' & ') || 'verified'} sample companies with randomized assets, contractors, callouts, and My Jobs: ${codes}.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to generate sample companies right now.';
      setFeedback({ type: 'error', message: msg });
    } finally {
      setIsSeedingDemo(false);
    }
  };

  const handleProvisionPinUsersClick = async () => {
    if (!onProvisionPinUsers || isProvisioningPins) return;
    setIsProvisioningPins(true);
    setFeedback(null);
    try {
      const result = await onProvisionPinUsers(true);
      const summaryList = result.users
        .map((u) => `${u.companyName} (${u.companyCode}): ${u.member.name} [PIN ${u.pin}]`)
        .join(' · ');
      setFeedback({
        type: 'success',
        message: `Created ${result.createdCount} random user${result.createdCount === 1 ? '' : 's'} with PIN 123456: ${summaryList}`,
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to provision PIN 123456 users right now.';
      setFeedback({ type: 'error', message: msg });
    } finally {
      setIsProvisioningPins(false);
    }
  };

  const handleExpandNonJamAssetsClick = async () => {
    if (!onExpandNonJamAssets || isExpandingAssets) return;
    setIsExpandingAssets(true);
    setFeedback(null);
    try {
      const result = await onExpandNonJamAssets(true);
      const updatedDetails = result.summaries
        .filter((s) => !s.skipped)
        .map((s) => `${s.companyName} (+${s.addedCount} assets across ${s.extraBuildingsCount} extra buildings)`)
        .join(' · ');
      setFeedback({
        type: 'success',
        message:
          result.expandedCount > 0
            ? `Added ${result.totalAssetsAdded.toLocaleString()} extra multi-building assets across ${result.expandedCount} non-JAM compan${result.expandedCount === 1 ? 'y' : 'ies'} (JAM College unchanged): ${updatedDetails}`
            : 'All active non-JAM companies already have 425+ extra multi-building assets populated (JAM College unchanged).',
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to expand non-JAM company asset registers right now.';
      setFeedback({ type: 'error', message: msg });
    } finally {
      setIsExpandingAssets(false);
    }
  };

  const handleSyncAllCompaniesStatusClick = async () => {
    if (!onSyncAllCompaniesStatus || isSyncingAllStatus) return;
    setIsSyncingAllStatus(true);
    setFeedback(null);
    try {
      const result = await onSyncAllCompaniesStatus();
      const totalUpdated =
        result.totalAssetsUpdated +
        result.totalCalloutsUpdated +
        result.totalReactiveJobsUpdated +
        result.totalPublicReportsUpdated +
        result.totalPersonalJobsUpdated;

      if (totalUpdated === 0) {
        setFeedback({
          type: 'success',
          message: `All ${result.companiesScanned} companies are already up to date (${result.ppmWindowLabel}): all scheduled PPMs are marked complete in Maintenance History & Completion Logs.`,
        });
      } else {
        const parts: string[] = [];
        if (result.totalAssetsUpdated > 0) {
          parts.push(
            `${result.totalAssetsUpdated} PPM assets (${result.totalPpmLogsAdded} Maintenance History entries logged)`
          );
        }
        if (result.totalCalloutsUpdated > 0) parts.push(`${result.totalCalloutsUpdated} callouts`);
        if (result.totalReactiveJobsUpdated > 0) parts.push(`${result.totalReactiveJobsUpdated} reactive jobs`);
        if (result.totalPublicReportsUpdated > 0) parts.push(`${result.totalPublicReportsUpdated} QR reports`);
        if (result.totalPersonalJobsUpdated > 0) parts.push(`${result.totalPersonalJobsUpdated} My Jobs`);

        setFeedback({
          type: 'success',
          message: `Updated ${result.companiesUpdated} of ${result.companiesScanned} companies for ${result.ppmWindowLabel} (${parts.join(', ')}).`,
        });
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to sync PPMs and jobs across companies right now.';
      setFeedback({ type: 'error', message: msg });
    } finally {
      setIsSyncingAllStatus(false);
    }
  };

  if (!isSuperAdmin) {
    return (
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
        <div className="mx-auto w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 mb-3">
          <Lock className="w-5 h-5" />
        </div>
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Platform Super Admin Access Required
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1 leading-relaxed">
          Only the Platform Super Administrator can create companies, rotate company codes, or switch between isolated company workspaces.
        </p>
      </section>
    );
  }

  return (
    <section id="super-admin-companies-view" className="space-y-4">
      {/* Header Surface */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-start gap-3">
            <img
              src={BRAND_ICON_SRC}
              alt={BRAND_NAME}
              className="w-10 h-10 rounded-xl object-contain p-1 bg-white border border-slate-200 dark:border-slate-700 shrink-0 mt-0.5"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                  Super Admin Platform Control
                </h2>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Super Admin Only</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {activeCount} active / {companies.length} companies
                  </span>
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Monitor live MRR, seat billing, company adoption, and self-serve leads — or reset any user&apos;s 6-digit PIN and force sign-out active devices across all workspaces.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start lg:self-auto">
            {onOpenChangeLog && (
              <button
                id="super-admin-open-changelog-btn"
                type="button"
                onClick={onOpenChangeLog}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer whitespace-nowrap"
                title="Inspect any company's Change Log or the combined All-Companies audit feed"
              >
                <History className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Multi-Company Change Log</span>
              </button>
            )}

            <button
              id="super-admin-refresh-snapshot-btn"
              type="button"
              disabled={isLoadingSnapshot}
              onClick={() => void loadPlatformSnapshot()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer whitespace-nowrap disabled:opacity-60"
              title="Refresh live users, active sessions, adoption counts, and self-serve sign-ups"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingSnapshot ? 'animate-spin' : ''}`} />
              <span>{isLoadingSnapshot ? 'Refreshing...' : 'Refresh Platform Data'}</span>
            </button>

            {onSyncAllCompaniesStatus && (
              <button
                id="super-admin-sync-all-companies-status-btn"
                type="button"
                disabled={isSyncingAllStatus || isExpandingAssets || isSeedingDemo || isProvisioningPins}
                onClick={handleSyncAllCompaniesStatusClick}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-indigo-800 dark:text-indigo-200 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/50 border border-indigo-300 dark:border-indigo-800 rounded-lg transition cursor-pointer whitespace-nowrap disabled:opacity-60"
                title="Across all companies: mark all scheduled PPMs complete from January and log every completion in each asset's Maintenance History & Completion Log"
              >
                <CheckCircle2 className={`w-3.5 h-3.5 ${isSyncingAllStatus ? 'animate-spin' : ''}`} />
                <span>
                  {isSyncingAllStatus ? 'Syncing All Companies...' : 'Sync PPMs & History'}
                </span>
              </button>
            )}

            {onExpandNonJamAssets && (
              <button
                id="super-admin-expand-non-jam-assets-btn"
                type="button"
                disabled={isSyncingAllStatus || isExpandingAssets || isSeedingDemo || isProvisioningPins}
                onClick={handleExpandNonJamAssetsClick}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-800 dark:text-blue-200 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/50 dark:hover:bg-blue-900/50 border border-blue-300 dark:border-blue-800 rounded-lg transition cursor-pointer whitespace-nowrap disabled:opacity-60"
                title="Add 425 extra multi-building assets to every active company except JAM College"
              >
                <Layers className={`w-3.5 h-3.5 ${isExpandingAssets ? 'animate-pulse' : ''}`} />
                <span>
                  {isExpandingAssets ? 'Adding 425+ Assets...' : 'Add 425+ Assets (Non-JAM)'}
                </span>
              </button>
            )}

            {onProvisionPinUsers && (
              <button
                id="super-admin-provision-pin-users-btn"
                type="button"
                disabled={isSyncingAllStatus || isProvisioningPins || isSeedingDemo || isExpandingAssets}
                onClick={handleProvisionPinUsersClick}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/50 border border-emerald-300 dark:border-emerald-800 rounded-lg transition cursor-pointer whitespace-nowrap disabled:opacity-60"
                title="Create a new random-named standard user with PIN 123456 in every active company"
              >
                <KeyRound className={`w-3.5 h-3.5 ${isProvisioningPins ? 'animate-pulse' : ''}`} />
                <span>
                  {isProvisioningPins ? 'Creating PIN Users...' : 'Add PIN (123456) User / Company'}
                </span>
              </button>
            )}

            {onSeedDemoCompanies && (
              <button
                id="super-admin-seed-demo-companies-btn"
                type="button"
                disabled={isSyncingAllStatus || isSeedingDemo || isProvisioningPins || isExpandingAssets}
                onClick={handleSeedDemoClick}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer whitespace-nowrap disabled:opacity-60"
                title="Create or regenerate randomized assets, contractors, callouts, and My Jobs across 3 sample companies"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSeedingDemo ? 'animate-spin' : ''}`} />
                <span>
                  {isSeedingDemo
                    ? 'Populating Companies...'
                    : companies.some((c) =>
                        ['co-meridian-estates', 'co-northgate-health', 'co-crestline-logistics'].includes(c.id)
                      )
                    ? 'Regenerate 3 Sample Companies'
                    : 'Create 3 Sample Companies'}
                </span>
              </button>
            )}

            <button
              id="super-admin-add-company-btn"
              type="button"
              onClick={() => {
                resetCreateForm();
                setIsCreateOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition shadow-2xs cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Company</span>
            </button>
          </div>
        </div>

        {/* Live Platform KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          {/* Card 1: MRR & Paying Companies */}
          <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/60">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                Platform MRR
              </span>
              <PoundSterling className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-black font-mono tabular-nums text-emerald-950 dark:text-emerald-100">
                £{kpis.totalMrrGbp.toLocaleString('en-GB')}
              </span>
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">/mo</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
              <span className="font-mono tabular-nums">
                {kpis.totalBilledSeats} billed {kpis.totalBilledSeats === 1 ? 'seat' : 'seats'} ·{' '}
                {kpis.payingCompanies} paying
              </span>
              {kpis.pastDueCompanies > 0 && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 font-bold text-[10px]">
                  <AlertTriangle className="w-3 h-3" />
                  {kpis.pastDueCompanies} past due
                </span>
              )}
            </div>
          </div>

          {/* Card 2: Active Users & Seat Sync */}
          <button
            type="button"
            onClick={() => setActiveTab('companies')}
            className="text-left p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 hover:border-blue-400 dark:hover:border-blue-700 transition cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-800 dark:text-blue-300">
                Active Users &amp; Seats
              </span>
              <Users className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-black font-mono tabular-nums text-blue-950 dark:text-blue-100">
                {snapshot ? kpis.totalActiveUsers : isLoadingSnapshot ? '…' : '—'}
              </span>
              <span className="text-xs font-medium text-blue-700 dark:text-blue-400">
                across {kpis.activeCompanies} active {kpis.activeCompanies === 1 ? 'company' : 'companies'}
              </span>
            </div>
            <div className="mt-1.5 text-[11px]">
              {kpis.mismatchedSeatCompanyIds.length > 0 ? (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-semibold">
                  <AlertTriangle className="w-3 h-3" />
                  {kpis.mismatchedSeatCompanyIds.length}{' '}
                  {kpis.mismatchedSeatCompanyIds.length === 1 ? 'company needs' : 'companies need'}{' '}
                  Stripe seat sync
                </span>
              ) : (
                <span className="text-blue-800/80 dark:text-blue-300/80">
                  {snapshot ? 'All billed Stripe seats in sync' : 'Checking Stripe seat counts…'}
                </span>
              )}
            </div>
          </button>

          {/* Card 3: Live Active Sessions */}
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className="text-left p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 hover:border-blue-400 dark:hover:border-blue-700 transition cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Active Devices &amp; PINs
              </span>
              <Smartphone className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
                {snapshot ? kpis.activeDevicesCount : isLoadingSnapshot ? '…' : '—'}
              </span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                live single-session {kpis.activeDevicesCount === 1 ? 'device' : 'devices'}
              </span>
            </div>
            <div className="mt-1.5 text-[11px] font-semibold text-blue-700 dark:text-blue-400">
              Reset user PINs or force sign-out →
            </div>
          </button>

          {/* Card 4: Self-Serve Pipeline */}
          <button
            type="button"
            onClick={() => setActiveTab('leads')}
            className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
              kpis.pendingLeadsCount > 0
                ? 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 hover:border-amber-400'
                : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80 hover:border-blue-400 dark:hover:border-blue-700'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-[11px] font-bold uppercase tracking-wider ${
                  kpis.pendingLeadsCount > 0
                    ? 'text-amber-800 dark:text-amber-300'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Pending Sign-Ups
              </span>
              <UserCheck
                className={`w-4 h-4 shrink-0 ${
                  kpis.pendingLeadsCount > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              />
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
                {snapshot ? kpis.pendingLeadsCount : isLoadingSnapshot ? '…' : '—'}
              </span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                awaiting payment
              </span>
            </div>
            <div className="mt-1.5 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
              Pipeline: £{kpis.pendingPipelineMrrGbp.toLocaleString('en-GB')}/mo
            </div>
          </button>
        </div>

        {/* Tab Bar */}
        <div
          role="tablist"
          aria-label="Super Admin Platform Control Tabs"
          className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-slate-100 dark:border-slate-800"
        >
          {(
            [
              {
                id: 'companies',
                label: 'Companies & Adoption',
                icon: Building2,
                count: companies.length,
                highlight: kpis.mismatchedSeatCompanyIds.length > 0,
              },
              {
                id: 'users',
                label: 'All Users & PIN Reset',
                icon: KeyRound,
                count: snapshot ? snapshot.users.length : undefined,
                highlight: false,
              },
              {
                id: 'leads',
                label: 'Pending Sign-Ups',
                icon: UserCheck,
                count: snapshot ? kpis.pendingLeadsCount : undefined,
                highlight: kpis.pendingLeadsCount > 0,
              },
              {
                id: 'security',
                label: 'Security & RLS Audit',
                icon: ShieldCheck,
                count: undefined,
                highlight: false,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`super-admin-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition cursor-pointer ${
                  isSelected
                    ? 'bg-slate-900 dark:bg-blue-700 text-white border-slate-900 dark:border-blue-600 shadow-2xs'
                    : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span
                    className={`ml-0.5 px-1.5 py-0.5 text-[10px] font-mono font-bold rounded-full tabular-nums ${
                      tab.highlight && !isSelected
                        ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                        : isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Snapshot Error Notice */}
      {snapshotError && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-xs font-medium">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>Live telemetry warning: {snapshotError}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadPlatformSnapshot()}
            className="px-2.5 py-1 rounded-md bg-amber-100 dark:bg-amber-900/60 hover:bg-amber-200 dark:hover:bg-amber-900 font-semibold cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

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
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 opacity-70 hover:opacity-100 rounded cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* TAB 1: Companies & Adoption */}
      {activeTab === 'companies' && (
        <div className="space-y-4">
          {/* Ready-to-Use Company PIN Users Summary (Super Admin Only) */}
          {provisionedPinUsers.length > 0 && (
            <div className="bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Provisioned Standard Users (PIN 123456)
                  </h3>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Sign in via Company Code → Select User → PIN{' '}
                  <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                    123456
                  </span>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {provisionedPinUsers.map((entry) => (
                  <div
                    key={`${entry.companyId}-${entry.member.id}`}
                    className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {entry.member.name}
                      </span>
                      <span className="font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                        PIN {entry.pin}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {entry.companyName}
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      <span className="truncate">{entry.member.username}</span>
                      <span className="font-bold text-slate-700 dark:text-slate-300 shrink-0">
                        {entry.companyCode}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Companies Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Registered Company Workspaces
                </h3>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {filteredCompanies.length} of {companies.length}
                </span>
              </div>

              <div className="relative flex-1 sm:max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search companies by name, code, or sector..."
                  className="w-full pl-8 pr-7 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600 transition"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4 sm:px-5">Company</th>
                    <th className="py-2.5 px-4">Sign-In Code</th>
                    <th className="py-2.5 px-4">Adoption</th>
                    <th className="py-2.5 px-4">Status &amp; Stripe Billing</th>
                    <th className="py-2.5 px-4">Created</th>
                    <th className="py-2.5 px-4 sm:px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                  {filteredCompanies.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 px-5 text-center text-xs text-slate-500 dark:text-slate-400">
                        No companies match your search.
                      </td>
                    </tr>
                  ) : (
                    filteredCompanies.map((company) => {
                      const isPrimary = company.id === DEFAULT_COMPANY_ID;
                      const isCurrent = company.id === activeCompanyId;
                      const isBusy = busyCompanyId === company.id;
                      const isConfirmingDelete = confirmDeleteId === company.id;
                      const metrics = snapshot?.companiesMetrics?.[company.id];
                      const meta = getSubscriptionStatusMeta(company.subscriptionStatus);
                      const billedSeats = company.seatCount ?? 0;
                      const isSubActive =
                        company.subscriptionStatus === 'active' ||
                        company.subscriptionStatus === 'trialing';
                      const expectedSeats = metrics ? Math.max(1, metrics.activeUsersCount) : null;
                      const hasSeatMismatch =
                        isSubActive && expectedSeats !== null && billedSeats !== expectedSeats;
                      const isSyncingSeats = syncingSeatsCompanyId === company.id;

                      return (
                        <tr
                          key={company.id}
                          className={`transition-colors ${
                            isCurrent
                              ? 'bg-blue-50/40 dark:bg-blue-950/20'
                              : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="py-3 px-4 sm:px-5">
                            <div className="flex items-center gap-3">
                              {isPrimary ? (
                                <div
                                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border bg-white p-1 ${
                                    isCurrent
                                      ? 'border-blue-500 ring-2 ring-blue-500/20'
                                      : 'border-slate-200 dark:border-slate-700'
                                  }`}
                                >
                                  <img
                                    src={BRAND_ICON_SRC}
                                    alt={company.name}
                                    className="w-full h-full object-contain"
                                  />
                                </div>
                              ) : (
                                <div
                                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                                    isCurrent
                                      ? 'bg-blue-700 text-white border-blue-800'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                  }`}
                                >
                                  <Building2 className="w-4 h-4" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-semibold text-slate-900 dark:text-white truncate">
                                    {company.name}
                                  </span>
                                  {isPrimary && (
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                      Primary
                                    </span>
                                  )}
                                  {isCurrent && (
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                      Last Opened
                                    </span>
                                  )}
                                </div>
                                {company.industry && (
                                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                    {company.industry}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <div className="inline-flex items-center gap-1.5">
                              <span className="font-mono text-xs font-bold tracking-wider px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                                {company.code}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopyCode(company)}
                                className="p-1.5 text-slate-500 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition cursor-pointer"
                                title="Copy Company Code"
                              >
                                {copiedCodeId === company.id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </td>

                          {/* Live Adoption Column */}
                          <td className="py-3 px-4 text-[11px]">
                            {metrics ? (
                              <div className="space-y-1 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                  <span
                                    className="inline-flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-100"
                                    title={`${metrics.activeUsersCount} active of ${metrics.usersCount} total users`}
                                  >
                                    <Users className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                                    {metrics.activeUsersCount}
                                    {metrics.usersCount !== metrics.activeUsersCount
                                      ? `/${metrics.usersCount}`
                                      : ''}{' '}
                                    users
                                  </span>
                                  <span
                                    className="inline-flex items-center gap-1"
                                    title="Registered assets"
                                  >
                                    <Layers className="w-3 h-3 text-slate-400" />
                                    {metrics.assetsCount} assets
                                  </span>
                                </div>
                                <div className="flex items-center gap-2.5 flex-wrap text-[10px] text-slate-500 dark:text-slate-400">
                                  <span className="inline-flex items-center gap-1">
                                    <Wrench className="w-2.5 h-2.5" />
                                    {metrics.contractorsCount} contractors
                                  </span>
                                  <span>·</span>
                                  <span className="inline-flex items-center gap-1">
                                    <FileText className="w-2.5 h-2.5" />
                                    {metrics.documentsCount} docs
                                  </span>
                                  <span>·</span>
                                  <span>{metrics.calloutsCount} callouts</span>
                                </div>
                              </div>
                            ) : isLoadingSnapshot ? (
                              <span className="inline-flex items-center gap-1 text-slate-400">
                                <Loader2 className="w-3 h-3 animate-spin" />
                                Loading…
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>

                          <td className="py-3 px-4 text-xs">
                            <div className="space-y-1">
                              {company.status === 'active' ? (
                                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                  Active
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400">
                                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                                  Suspended
                                </span>
                              )}
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                                {isSubActive
                                  ? `Stripe: ${billedSeats} ${billedSeats === 1 ? 'seat' : 'seats'} (${formatEstimatedMonthlyTotalGbp(billedSeats)}/mo)`
                                  : `Stripe: ${meta.label}`}
                              </div>
                              {hasSeatMismatch && (
                                <button
                                  type="button"
                                  disabled={isSyncingSeats}
                                  onClick={() => void handleSyncCompanySeats(company)}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/70 dark:hover:bg-amber-900/70 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800 text-[10px] font-bold transition cursor-pointer disabled:opacity-60"
                                  title={`Active users (${expectedSeats}) differ from billed Stripe seats (${billedSeats}). Click to sync now with proration.`}
                                >
                                  {isSyncingSeats ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <RefreshCw className="w-3 h-3" />
                                  )}
                                  <span>
                                    {isSyncingSeats
                                      ? 'Syncing…'
                                      : `Sync Seats (${billedSeats}→${expectedSeats})`}
                                  </span>
                                </button>
                              )}
                            </div>
                          </td>

                          <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                            {formatUkDate(company.createdAt)}
                          </td>

                          <td className="py-3 px-4 sm:px-5 text-right">
                            {isConfirmingDelete ? (
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <span className="text-xs font-medium text-rose-700 dark:text-rose-300 mr-1">
                                  Delete company?
                                </span>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md transition cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleConfirmDelete(company)}
                                  className="px-2.5 py-1 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-md transition cursor-pointer disabled:opacity-60"
                                >
                                  {isBusy ? 'Deleting...' : 'Confirm'}
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => onSwitchCompany(company.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer bg-blue-700 hover:bg-blue-800 text-white"
                                  title={`Open ${company.name} workspace`}
                                >
                                  <span>Open Workspace</span>
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleCopyBillingLink(company)}
                                  className="p-1.5 text-slate-500 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition cursor-pointer"
                                  title={`Copy Stripe Payment Link for ${company.name}`}
                                >
                                  {copiedBillingCompanyId === company.id ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  ) : (
                                    <CreditCard className="w-3.5 h-3.5" />
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => openEditModal(company)}
                                  className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
                                  title="Edit company details or rotate code"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleToggleSuspend(company)}
                                  className="p-1.5 text-slate-500 hover:text-amber-700 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg transition cursor-pointer disabled:opacity-50"
                                  title={
                                    company.status === 'active'
                                      ? 'Suspend company access'
                                      : 'Reactivate company access'
                                  }
                                >
                                  {company.status === 'active' ? (
                                    <PauseCircle className="w-3.5 h-3.5" />
                                  ) : (
                                    <PlayCircle className="w-3.5 h-3.5" />
                                  )}
                                </button>

                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setConfirmDeleteId(company.id)}
                                  className="p-1.5 text-slate-500 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition cursor-pointer disabled:opacity-50"
                                  title="Delete company"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: All Users & PIN Reset */}
      {activeTab === 'users' && (
        <SuperAdminUsersPanel
          companies={companies}
          users={snapshot?.users || []}
          isLoading={isLoadingSnapshot}
          onRefresh={() => void loadPlatformSnapshot()}
          onSwitchCompany={onSwitchCompany}
        />
      )}

      {/* TAB 3: Pending Sign-Ups */}
      {activeTab === 'leads' && (
        <SuperAdminPendingLeadsPanel
          leads={snapshot?.pendingSignups || []}
          isLoading={isLoadingSnapshot}
          onSwitchCompany={onSwitchCompany}
        />
      )}

      {/* TAB 4: Security & RLS Audit */}
      {activeTab === 'security' && (
        <RlsIsolationAuditPanel
          companies={companies}
          provisionedPinUsers={provisionedPinUsers}
          onEnsurePinUsers={
            onProvisionPinUsers
              ? async () => {
                  await onProvisionPinUsers(false);
                }
              : undefined
          }
        />
      )}

      {/* Create Company Modal */}
      <SlideOverDrawer
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        closeOnBackdropClick={!isSubmitting}
        closeOnEscape={!isSubmitting}
        size="xl"
        ariaLabel="Create New Company Workspace"
      >
            <header className="px-5 py-4 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                    <span className="text-blue-300 font-semibold">MULTI-TENANT PROVISIONING</span>
                    <span className="text-slate-600">·</span>
                    <span>ISOLATED WORKSPACE</span>
                  </div>
                  <h2 className="text-base font-bold text-white tracking-tight leading-snug">
                    Create New Company Workspace
                  </h2>
                </div>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setIsCreateOpen(false)}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                aria-label="Close"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            <form onSubmit={handleCreateSubmit} className="flex-1 p-5 space-y-4 overflow-y-auto">
              {formError && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-800 dark:text-rose-200">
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
                    Company Name <span className="text-rose-600">*</span>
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
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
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
                    className="w-full px-3 py-2 text-xs font-mono font-bold uppercase tracking-wider bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 placeholder:font-sans placeholder:normal-case focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="new-company-industry"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Sector / Portfolio <span className="font-normal text-slate-400">(Optional)</span>
                  </label>
                  <input
                    id="new-company-industry"
                    type="text"
                    maxLength={100}
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    placeholder="e.g., Commercial Estates, Healthcare"
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-company-notes"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Internal Notes <span className="font-normal text-slate-400">(Optional)</span>
                  </label>
                  <input
                    id="new-company-notes"
                    type="text"
                    maxLength={200}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Contract ref or site summary"
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              {/* Initial Company Admin Onboarding */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3">
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeInitialAdmin}
                    onChange={(e) => setIncludeInitialAdmin(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <UserPlus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Create Initial Company Admin (Recommended)</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Add the first administrator for this company now so they can sign in with the Company Code and add the rest of their team.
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
                          className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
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
                            setAdminUsername(
                              e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, '')
                            );
                          }}
                          placeholder="sarah.patel"
                          className="w-full px-3 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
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
                          placeholder="Company Administrator"
                          className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1">
                          <KeyRound className="w-3 h-3" />
                          <span>Initial PIN (Optional)</span>
                        </label>
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={6}
                          autoComplete="new-password"
                          value={adminPin}
                          onChange={(e) => setAdminPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="6 digits"
                          className="w-full px-3 py-1.5 text-xs font-mono tracking-widest bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-white placeholder:tracking-normal placeholder:font-sans focus:outline-none focus:border-blue-600"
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
                          autoComplete="new-password"
                          value={adminConfirmPin}
                          onChange={(e) =>
                            setAdminConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                          }
                          placeholder="Re-enter"
                          className="w-full px-3 py-1.5 text-xs font-mono tracking-widest bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-white placeholder:tracking-normal placeholder:font-sans focus:outline-none focus:border-blue-600"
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
                  className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  id="confirm-create-company-btn"
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition shadow-2xs cursor-pointer disabled:opacity-60"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'Creating Workspace...' : 'Create Company'}</span>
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
            <header className="px-5 py-4 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-mono text-blue-300 font-semibold">
                    WORKSPACE CONFIGURATION
                  </div>
                  <h2 className="text-base font-bold text-white tracking-tight leading-snug">
                    Edit Company Settings
                  </h2>
                </div>
              </div>
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => setEditingCompany(null)}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                aria-label="Close"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            <form onSubmit={handleEditSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
              {editError && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-800 dark:text-rose-200">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{editError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Company Name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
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
                  onChange={(e) =>
                    setEditCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))
                  }
                  className="w-full px-3 py-2 text-xs font-mono font-bold uppercase tracking-wider bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Rotating the code immediately invalidates the old code on the sign-in screen.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Sector / Portfolio
                </label>
                <input
                  type="text"
                  value={editIndustry}
                  onChange={(e) => setEditIndustry(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Workspace Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as CompanyStatus)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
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
                  className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition cursor-pointer disabled:opacity-60"
                >
                  {isUpdating ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
      </SlideOverDrawer>
    </section>
  );
};
