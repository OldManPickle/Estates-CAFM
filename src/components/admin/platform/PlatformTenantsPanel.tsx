import React, { useMemo, useState } from 'react';
import {
  Building2,
  Search,
  Copy,
  Check,
  Edit3,
  Eye,
  X,
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  SlidersHorizontal,
  CalendarPlus,
  ShieldAlert,
  Loader2,
  Plus,
  Layers,
  Users,
  Wrench,
} from 'lucide-react';
import type { CompanyRecord, TenantFeatureFlags, TenantPlanTier } from '../../../types';
import type { PlatformSnapshotResponse } from '../../../utils/superAdminHelpers';
import {
  deriveTenantLifecycleStatus,
  FEATURE_FLAG_CATALOG,
  getEffectiveSeatCapacity,
  type TenantLifecycleBadge,
} from '../../../utils/platformAdminHelpers';
import { DEFAULT_COMPANY_ID } from '../../../utils/companyContext';
import { BRAND_ICON_SRC } from '../../../utils/branding';
import { SlideOverDrawer } from '../../shared/SlideOverDrawer';
import {
  extendTenantTrialAsSuperAdmin,
  updateGraceCapacityAsSuperAdmin,
  updateTenantFeatureFlagsAsSuperAdmin,
  updateTenantPlanTierAsSuperAdmin,
  updateTenantStatusAsSuperAdmin,
} from '../../../services/superAdminService';

interface PlatformTenantsPanelProps {
  companies: CompanyRecord[];
  snapshot: PlatformSnapshotResponse | null;
  isLoading: boolean;
  error: string | null;
  onImpersonateTenant: (companyId: string) => void;
  onOpenCreateTenant: () => void;
  onOpenEditTenant: (company: CompanyRecord) => void;
  onCopyBillingLink: (company: CompanyRecord) => void;
  onRefresh: () => void;
}

function formatUkDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function lifecycleBadgeClass(badge: TenantLifecycleBadge): string {
  switch (badge) {
    case 'Active':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800';
    case 'Trial':
      return 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800';
    case 'Past Due':
      return 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800';
    case 'Suspended':
      return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800';
  }
}

export const PlatformTenantsPanel: React.FC<PlatformTenantsPanelProps> = ({
  companies,
  snapshot,
  isLoading,
  error,
  onImpersonateTenant,
  onOpenCreateTenant,
  onOpenEditTenant,
  onCopyBillingLink,
  onRefresh,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | TenantLifecycleBadge>('All');
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  // Tenant Detail Drawer state
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);
  const selectedTenant = useMemo(
    () => companies.find((c) => c.id === selectedTenantId) || null,
    [companies, selectedTenantId]
  );

  const [statusReason, setStatusReason] = useState('');
  const [showStatusConfirm, setShowStatusConfirm] = useState(false);
  const [trialDateInput, setTrialDateInput] = useState('');
  const [planTierInput, setPlanTierInput] = useState<TenantPlanTier>('standard');
  const [graceSeatsInput, setGraceSeatsInput] = useState('');
  const [graceExpiryInput, setGraceExpiryInput] = useState('');
  const [featureFlagsDraft, setFeatureFlagsDraft] = useState<TenantFeatureFlags>({});
  const [drawerBusy, setDrawerBusy] = useState(false);
  const [drawerNotice, setDrawerNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const openTenantDrawer = (company: CompanyRecord) => {
    setSelectedTenantId(company.id);
    setStatusReason('');
    setShowStatusConfirm(false);
    setTrialDateInput(company.trialEndsAt ? company.trialEndsAt.slice(0, 10) : '');
    setPlanTierInput(company.planTier || (company.subscriptionStatus === 'active' ? 'standard' : 'trial'));
    setGraceSeatsInput(
      typeof company.graceSeatOverride === 'number' && company.graceSeatOverride > 0
        ? String(company.graceSeatOverride)
        : ''
    );
    setGraceExpiryInput(
      company.graceSeatOverrideExpiresAt ? company.graceSeatOverrideExpiresAt.slice(0, 10) : ''
    );
    const nextFlags: TenantFeatureFlags = {};
    for (const flag of FEATURE_FLAG_CATALOG) {
      const existingVal = company.featureFlags?.[flag.key];
      nextFlags[flag.key] = typeof existingVal === 'boolean' ? existingVal : flag.defaultEnabled;
    }
    setFeatureFlagsDraft(nextFlags);
    setDrawerNotice(null);
  };

  const counts = useMemo(() => {
    const map: Record<'All' | TenantLifecycleBadge, number> = {
      All: companies.length,
      Active: 0,
      Trial: 0,
      'Past Due': 0,
      Suspended: 0,
    };
    companies.forEach((c) => {
      const st = deriveTenantLifecycleStatus(c);
      map[st] += 1;
    });
    return map;
  }, [companies]);

  const filteredCompanies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return companies.filter((c) => {
      const lifecycle = deriveTenantLifecycleStatus(c);
      if (statusFilter !== 'All' && lifecycle !== statusFilter) return false;
      if (!q) return true;
      return [c.name, c.code, c.industry || '', lifecycle, c.planTier || '']
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [companies, searchQuery, statusFilter]);

  const handleCopyCode = async (company: CompanyRecord) => {
    try {
      await navigator.clipboard.writeText(company.code);
      setCopiedCodeId(company.id);
      setTimeout(() => setCopiedCodeId((prev) => (prev === company.id ? null : prev)), 1800);
    } catch {
      // ignore
    }
  };

  const handleApplyStatusToggle = async () => {
    if (!selectedTenant) return;
    if (statusReason.trim().length < 3) {
      setDrawerNotice({
        type: 'error',
        message: 'Please enter a brief governance reason note (at least 3 characters).',
      });
      return;
    }
    const nextStatus = selectedTenant.status === 'active' ? 'suspended' : 'active';
    setDrawerBusy(true);
    setDrawerNotice(null);
    try {
      await updateTenantStatusAsSuperAdmin({
        companyId: selectedTenant.id,
        status: nextStatus,
        reason: statusReason.trim(),
      });
      setShowStatusConfirm(false);
      setStatusReason('');
      setDrawerNotice({
        type: 'success',
        message:
          nextStatus === 'suspended'
            ? `"${selectedTenant.name}" has been suspended and logged to the platform audit trail.`
            : `"${selectedTenant.name}" has been reactivated and logged to the platform audit trail.`,
      });
      onRefresh();
    } catch (err) {
      setDrawerNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to update tenant status.',
      });
    } finally {
      setDrawerBusy(false);
    }
  };

  const handleExtendTrialDays = async (daysToAdd?: number) => {
    if (!selectedTenant) return;
    let nextIso: string | null = null;
    if (typeof daysToAdd === 'number') {
      const baseMs =
        selectedTenant.trialEndsAt && Date.parse(selectedTenant.trialEndsAt) > Date.now()
          ? Date.parse(selectedTenant.trialEndsAt)
          : Date.now();
      const target = new Date(baseMs + daysToAdd * 24 * 60 * 60 * 1000);
      nextIso = target.toISOString();
      setTrialDateInput(nextIso.slice(0, 10));
    } else if (trialDateInput.trim()) {
      nextIso = new Date(`${trialDateInput.trim()}T23:59:59.000Z`).toISOString();
    }

    setDrawerBusy(true);
    setDrawerNotice(null);
    try {
      await extendTenantTrialAsSuperAdmin({
        companyId: selectedTenant.id,
        trialEndsAt: nextIso,
        planTier: planTierInput,
      });
      setDrawerNotice({
        type: 'success',
        message: nextIso
          ? `Trial updated until ${formatUkDate(nextIso)} (audited).`
          : 'Trial end date cleared (audited).',
      });
      onRefresh();
    } catch (err) {
      setDrawerNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to update trial.',
      });
    } finally {
      setDrawerBusy(false);
    }
  };

  const handleSavePlanTier = async (nextTier: TenantPlanTier) => {
    if (!selectedTenant) return;
    setPlanTierInput(nextTier);
    setDrawerBusy(true);
    setDrawerNotice(null);
    try {
      await updateTenantPlanTierAsSuperAdmin({
        companyId: selectedTenant.id,
        planTier: nextTier,
      });
      setDrawerNotice({ type: 'success', message: `Plan tier set to "${nextTier}" (audited).` });
      onRefresh();
    } catch (err) {
      setDrawerNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not update plan tier.',
      });
    } finally {
      setDrawerBusy(false);
    }
  };

  const handleSaveGraceCapacity = async () => {
    if (!selectedTenant) return;
    const parsedSeats = graceSeatsInput.trim() ? Number(graceSeatsInput.trim()) : null;
    const expiryIso = graceExpiryInput.trim()
      ? new Date(`${graceExpiryInput.trim()}T23:59:59.000Z`).toISOString()
      : null;

    setDrawerBusy(true);
    setDrawerNotice(null);
    try {
      await updateGraceCapacityAsSuperAdmin({
        companyId: selectedTenant.id,
        graceSeatOverride: parsedSeats,
        graceSeatOverrideExpiresAt: expiryIso,
      });
      setDrawerNotice({
        type: 'success',
        message:
          parsedSeats && parsedSeats > 0
            ? `Grace capacity override (+${parsedSeats} extra seats) saved and audited.`
            : 'Grace capacity override cleared.',
      });
      onRefresh();
    } catch (err) {
      setDrawerNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not save grace capacity override.',
      });
    } finally {
      setDrawerBusy(false);
    }
  };

  const handleToggleFeatureFlag = async (key: keyof TenantFeatureFlags) => {
    if (!selectedTenant) return;
    const nextFlags: TenantFeatureFlags = {
      ...featureFlagsDraft,
      [key]: !featureFlagsDraft[key],
    };
    setFeatureFlagsDraft(nextFlags);
    setDrawerBusy(true);
    setDrawerNotice(null);
    try {
      await updateTenantFeatureFlagsAsSuperAdmin({
        companyId: selectedTenant.id,
        featureFlags: nextFlags,
      });
      setDrawerNotice({
        type: 'success',
        message: `Updated tenant feature flag override (${key}) and logged audit entry.`,
      });
      onRefresh();
    } catch (err) {
      setDrawerNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to save feature flag override.',
      });
    } finally {
      setDrawerBusy(false);
    }
  };

  return (
    <div id="platform-tenants-module" className="space-y-4">
      {/* Search, Filter Pills & Manual Provisioning CTA */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search organisations by name, code, sector, or plan..."
              className="w-full pl-9 pr-8 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            id="tenants-panel-provision-btn"
            type="button"
            onClick={onOpenCreateTenant}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition shadow-2xs cursor-pointer shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Provision Tenant</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(['All', 'Active', 'Trial', 'Past Due', 'Suspended'] as const).map((pill) => {
            const active = statusFilter === pill;
            return (
              <button
                key={pill}
                type="button"
                onClick={() => setStatusFilter(pill)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-full border transition cursor-pointer ${
                  active
                    ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-800 dark:text-blue-200 border-blue-300 dark:border-blue-700'
                    : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {pill} <span className="font-mono text-[10px] opacity-80">({counts[pill]})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tenant Directory Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4">Organisation</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Plan Tier</th>
                <th className="py-2.5 px-3">Paid vs. Active Seats</th>
                <th className="py-2.5 px-3">Assets</th>
                <th className="py-2.5 px-3">Open Work Orders</th>
                <th className="py-2.5 px-3">Created</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {error && companies.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 px-4 text-center text-rose-700 dark:text-rose-300">
                    {error}
                  </td>
                </tr>
              ) : isLoading && companies.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 px-4 text-center text-slate-500">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                      Loading organisations…
                    </span>
                  </td>
                </tr>
              ) : filteredCompanies.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 px-4 text-center text-slate-500 dark:text-slate-400">
                    No organisations match your current search or status filter.
                  </td>
                </tr>
              ) : (
                filteredCompanies.map((company) => {
                  const lifecycle = deriveTenantLifecycleStatus(company);
                  const metrics = snapshot?.companiesMetrics?.[company.id];
                  const activeUsers = metrics?.activeUsersCount ?? 0;
                  const cap = getEffectiveSeatCapacity(company);
                  const isOverage = cap.totalCapacity > 0 && activeUsers > cap.totalCapacity;
                  const isPrimary = company.id === DEFAULT_COMPANY_ID;

                  return (
                    <tr
                      key={company.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          {isPrimary ? (
                            <div className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white p-1 shrink-0">
                              <img
                                src={BRAND_ICON_SRC}
                                alt={company.name}
                                className="w-full h-full object-contain"
                              />
                            </div>
                          ) : (
                            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0">
                              <Building2 className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => openTenantDrawer(company)}
                              className="font-semibold text-slate-900 dark:text-white hover:text-blue-700 dark:hover:text-blue-400 text-left truncate block cursor-pointer"
                            >
                              {company.name}
                            </button>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="font-mono text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                {company.code}
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleCopyCode(company)}
                                className="text-slate-400 hover:text-blue-600 cursor-pointer"
                                title="Copy Company Code"
                              >
                                {copiedCodeId === company.id ? (
                                  <Check className="w-3 h-3 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border ${lifecycleBadgeClass(
                            lifecycle
                          )}`}
                        >
                          {lifecycle}
                        </span>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap capitalize font-medium text-slate-700 dark:text-slate-300">
                        {company.planTier || (lifecycle === 'Trial' ? 'Trial' : 'Standard')}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap font-mono tabular-nums">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={
                              isOverage
                                ? 'font-bold text-rose-700 dark:text-rose-400'
                                : 'text-slate-800 dark:text-slate-200'
                            }
                          >
                            {metrics ? activeUsers : '—'} / {cap.paidSeats} seats
                          </span>
                          {cap.activeGraceSeats > 0 && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-bold">
                              +{cap.activeGraceSeats} grace
                            </span>
                          )}
                          {isOverage && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 font-bold">
                              +{activeUsers - cap.totalCapacity} over
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {metrics ? metrics.assetsCount.toLocaleString('en-GB') : '—'}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {metrics ? metrics.openWorkOrdersCount ?? 0 : '—'}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {formatUkDate(company.createdAt)}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openTenantDrawer(company)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition cursor-pointer"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            <span>Manage</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onImpersonateTenant(company.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition cursor-pointer"
                            title={`Impersonate ${company.name} in Read/Write Mode`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Impersonate</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tenant Detail Slide-Over Drawer */}
      <SlideOverDrawer
        isOpen={Boolean(selectedTenant)}
        onClose={() => setSelectedTenantId(null)}
        closeOnBackdropClick={!drawerBusy}
        closeOnEscape={!drawerBusy}
        size="xl"
        ariaLabel="Tenant Detail Governance Drawer"
      >
        {selectedTenant && (
          <>
            <header className="px-5 py-4 bg-slate-900 text-white border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                  <span>TENANT GOVERNANCE</span>
                  <span>·</span>
                  <span className="text-blue-300 font-bold">{selectedTenant.code}</span>
                </div>
                <h2 className="text-base font-bold text-white truncate mt-0.5">
                  {selectedTenant.name}
                </h2>
              </div>
              <button
                type="button"
                disabled={drawerBusy}
                onClick={() => setSelectedTenantId(null)}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
                aria-label="Close tenant drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {drawerNotice && (
                <div
                  className={`flex items-start gap-2 p-3 rounded-lg border text-xs font-medium ${
                    drawerNotice.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                      : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                  }`}
                >
                  {drawerNotice.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <span>{drawerNotice.message}</span>
                </div>
              )}

              {/* Primary CTA: Impersonate Tenant + Quick Stats */}
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    const cid = selectedTenant.id;
                    setSelectedTenantId(null);
                    onImpersonateTenant(cid);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition shadow-2xs cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  <span>Impersonate Tenant (Read/Write Mode)</span>
                </button>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                    <div className="text-[10px] font-semibold uppercase text-slate-500 inline-flex items-center gap-1">
                      <Users className="w-3 h-3" /> Active Users
                    </div>
                    <div className="text-base font-black font-mono text-slate-900 dark:text-white mt-0.5">
                      {snapshot?.companiesMetrics?.[selectedTenant.id]?.activeUsersCount ?? '—'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                    <div className="text-[10px] font-semibold uppercase text-slate-500 inline-flex items-center gap-1">
                      <Layers className="w-3 h-3" /> Assets
                    </div>
                    <div className="text-base font-black font-mono text-slate-900 dark:text-white mt-0.5">
                      {snapshot?.companiesMetrics?.[selectedTenant.id]?.assetsCount ?? '—'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                    <div className="text-[10px] font-semibold uppercase text-slate-500 inline-flex items-center gap-1">
                      <Wrench className="w-3 h-3" /> Open Jobs
                    </div>
                    <div className="text-base font-black font-mono text-slate-900 dark:text-white mt-0.5">
                      {snapshot?.companiesMetrics?.[selectedTenant.id]?.openWorkOrdersCount ?? '—'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => onOpenEditTenant(selectedTenant)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit Details / Rotate Code</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onCopyBillingLink(selectedTenant)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Copy Payment Link</span>
                  </button>
                </div>
              </div>

              {/* 1. Status Toggle (Suspend / Reactivate with Mandatory Reason) */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4 text-amber-600" />
                      <span>Status &amp; Access Governance</span>
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Current status:{' '}
                      <strong className="uppercase">{selectedTenant.status}</strong>
                      {selectedTenant.suspensionReason
                        ? ` — "${selectedTenant.suspensionReason}"`
                        : ''}
                    </p>
                  </div>
                  {!showStatusConfirm && (
                    <button
                      type="button"
                      disabled={drawerBusy}
                      onClick={() => setShowStatusConfirm(true)}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition cursor-pointer ${
                        selectedTenant.status === 'active'
                          ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-300'
                          : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                      }`}
                    >
                      {selectedTenant.status === 'active' ? 'Suspend Tenant' : 'Reactivate Tenant'}
                    </button>
                  )}
                </div>

                {showStatusConfirm && (
                  <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      Required Audit Reason Note <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={statusReason}
                      onChange={(e) => setStatusReason(e.target.value)}
                      placeholder={
                        selectedTenant.status === 'active'
                          ? 'e.g., Invoice 30 days overdue / Requested hold'
                          : 'e.g., Payment received / Account verified'
                      }
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={drawerBusy}
                        onClick={() => {
                          setShowStatusConfirm(false);
                          setStatusReason('');
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200/70 rounded-lg cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={drawerBusy}
                        onClick={() => void handleApplyStatusToggle()}
                        className={`px-3 py-1.5 text-xs font-bold text-white rounded-lg cursor-pointer disabled:opacity-60 ${
                          selectedTenant.status === 'active'
                            ? 'bg-rose-600 hover:bg-rose-700'
                            : 'bg-emerald-600 hover:bg-emerald-700'
                        }`}
                      >
                        {drawerBusy
                          ? 'Saving…'
                          : selectedTenant.status === 'active'
                            ? 'Confirm Suspend'
                            : 'Confirm Reactivate'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Plan Tier & Trial Extension Control */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <CalendarPlus className="w-4 h-4 text-blue-600" />
                    <span>Plan Tier &amp; Trial Extension</span>
                  </h3>
                  <select
                    value={planTierInput}
                    disabled={drawerBusy}
                    onChange={(e) => void handleSavePlanTier(e.target.value as TenantPlanTier)}
                    className="px-2.5 py-1 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 cursor-pointer"
                  >
                    <option value="trial">Trial</option>
                    <option value="starter">Starter</option>
                    <option value="standard">Standard</option>
                    <option value="enterprise">Enterprise</option>
                  </select>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {[7, 14, 30].map((days) => (
                    <button
                      key={days}
                      type="button"
                      disabled={drawerBusy}
                      onClick={() => void handleExtendTrialDays(days)}
                      className="px-2.5 py-1.5 text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer disabled:opacity-60"
                    >
                      +{days} Days
                    </button>
                  ))}
                  <input
                    type="date"
                    value={trialDateInput}
                    onChange={(e) => setTrialDateInput(e.target.value)}
                    className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={drawerBusy}
                    onClick={() => void handleExtendTrialDays()}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer disabled:opacity-60"
                  >
                    Set Date
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">
                  Current trial end: <strong className="font-mono">{formatUkDate(selectedTenant.trialEndsAt)}</strong>
                </p>
              </div>

              {/* 3. Grace Capacity Override */}
              <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 space-y-2.5">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                  Grace Capacity Override (Extra Temporary Seats)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={graceSeatsInput}
                    onChange={(e) => setGraceSeatsInput(e.target.value)}
                    placeholder="Extra seats (e.g. 2)"
                    className="px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                  <input
                    type="date"
                    value={graceExpiryInput}
                    onChange={(e) => setGraceExpiryInput(e.target.value)}
                    className="px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={drawerBusy}
                    onClick={() => void handleSaveGraceCapacity()}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-blue-700 dark:hover:bg-blue-600 rounded-lg cursor-pointer disabled:opacity-60"
                  >
                    Save Grace Seats
                  </button>
                </div>
              </div>

              {/* 4. Per-Tenant Feature Flag Overrides */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                  Per-Tenant Feature Flag Overrides
                </h3>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {FEATURE_FLAG_CATALOG.map((flag) => {
                    const checked = Boolean(featureFlagsDraft[flag.key]);
                    return (
                      <div
                        key={flag.key}
                        className="py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white">
                            {flag.label}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {flag.description}
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={checked}
                          disabled={drawerBusy}
                          onClick={() => void handleToggleFeatureFlag(flag.key)}
                          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-60 ${
                            checked ? 'bg-blue-700' : 'bg-slate-300 dark:bg-slate-700'
                          }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                              checked ? 'translate-x-4.5' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </>
        )}
      </SlideOverDrawer>
    </div>
  );
};
