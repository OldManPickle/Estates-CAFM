import React, { useState, useMemo, useEffect } from 'react';
import {
  UserPlus,
  Trash2,
  Search,
  ShieldCheck,
  KeyRound,
  X,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  Lock,
  Building2,
  Copy,
  Check,
  Briefcase,
  Wrench,
  User as UserIcon,
  Users,
  Eye,
  CreditCard,
  Palette,
  Mail,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  CompanyBackupCounts,
  CompanyBackupRecord,
  CompanyBrandingConfig,
  CompanyFullBackupPayload,
  CompanyMemberRole,
  CompanyRecord,
  ManagedTeamMember,
  UserSubRoleFlags,
} from '../../types';
import { STANDARD_TRADE_TAG_OPTIONS } from '../../utils/rbac';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';
import { CompanyBrandingCustomizer } from '../shared/CompanyBrandingCustomizer';
import {
  buildBrandedStaffInviteText,
  createDefaultCompanyBranding,
  resolveEffectiveCompanyBranding,
  type ResolvedWorkspaceBranding,
} from '../../utils/companyBranding';
import {
  formatCompanyMemberRoleLabel,
  formatTeamUsernameFromName,
  getUserDisplayName,
  getUserInitials,
  extractPinUsername,
  normalizeCompanyMemberRole,
} from '../../utils/userAuth';
import { DEFAULT_COMPANY_ID } from '../../utils/companyContext';
import { DEFAULT_STRIPE_PRICE_LABEL } from '../../utils/stripePaymentLinks';
import {
  formatSeatChangePreview,
  isCompanySubscriptionActive,
  isCompanySubscriptionBlockedForNewSeats,
} from '../../services/stripeBillingService';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { WorkspaceBillingCard } from './WorkspaceBillingCard';
import {
  CompanyBackupsCard,
  type CompanyRollbackOptions,
} from './CompanyBackupsCard';

export interface AddTeamMemberInput extends UserSubRoleFlags {
  name: string;
  username: string;
  role: CompanyMemberRole;
  jobTitle?: string;
  initialPin?: string;
}

interface UserManagementViewProps {
  currentUser: User | null;
  isAdmin: boolean;
  isSuperAdmin?: boolean;
  isDemoMode?: boolean;
  canImpersonateUsers?: boolean;
  impersonatedMemberId?: string | null;
  onImpersonateUser?: (member: ManagedTeamMember) => void;
  onExitImpersonation?: () => void;
  activeCompany?: CompanyRecord | null;
  resolvedBranding?: ResolvedWorkspaceBranding;
  onSaveCompanyBranding?: (branding: CompanyBrandingConfig) => Promise<void> | void;
  availableSites?: string[];
  teamMembers: ManagedTeamMember[];
  onAddUser: (
    input: AddTeamMemberInput
  ) => Promise<{ pinStatus: 'created' | 'already_exists' | 'self_setup'; billingNotice?: string }>;
  onRemoveUser: (member: ManagedTeamMember) => Promise<{ billingNotice?: string } | void>;
  onUpdateUserRole?: (member: ManagedTeamMember, role: CompanyMemberRole) => Promise<void>;
  onUpdateMemberRbacFlags?: (member: ManagedTeamMember, patch: UserSubRoleFlags) => Promise<void>;
  onToggleEngineerSelfAssign?: (allow: boolean) => Promise<void>;
  onRestoreDefaults?: () => Promise<void>;
  onSeedSampleEngineers?: () => Promise<{ addedEngineers: number; addedJobs: number }>;
  companyBackups?: CompanyBackupRecord[];
  currentBackupCounts?: CompanyBackupCounts;
  isLoadingBackups?: boolean;
  isCreatingBackup?: boolean;
  onRefreshBackups?: () => Promise<void> | void;
  onCreateBackupNow?: () => Promise<void>;
  onDownloadBackup?: (record: CompanyBackupRecord) => Promise<void>;
  onLoadBackupPayload?: (record: CompanyBackupRecord) => Promise<CompanyFullBackupPayload>;
  onExecuteRollback?: (
    payload: CompanyFullBackupPayload,
    options: CompanyRollbackOptions
  ) => Promise<void>;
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

export const UserManagementView: React.FC<UserManagementViewProps> = ({
  currentUser,
  isAdmin,
  isSuperAdmin = false,
  isDemoMode = false,
  canImpersonateUsers = false,
  impersonatedMemberId = null,
  onImpersonateUser,
  onExitImpersonation,
  activeCompany,
  resolvedBranding,
  onSaveCompanyBranding,
  availableSites = [],
  teamMembers,
  onAddUser,
  onRemoveUser,
  onUpdateUserRole,
  onUpdateMemberRbacFlags,
  onToggleEngineerSelfAssign,
  onRestoreDefaults,
  onSeedSampleEngineers,
  companyBackups = [],
  currentBackupCounts,
  isLoadingBackups = false,
  isCreatingBackup = false,
  onRefreshBackups,
  onCreateBackupNow,
  onDownloadBackup,
  onLoadBackupPayload,
  onExecuteRollback,
}) => {
  const isBillingActive = isCompanySubscriptionActive(activeCompany);
  const isBillingBlocked = isCompanySubscriptionBlockedForNewSeats(activeCompany);
  const activeUsersCount = useMemo(
    () => teamMembers.filter((m) => m.status !== 'suspended').length,
    [teamMembers]
  );
  const addSeatPreview = useMemo(
    () => formatSeatChangePreview(activeUsersCount, 1),
    [activeUsersCount]
  );

  const effectiveBranding = useMemo(
    () => resolvedBranding || resolveEffectiveCompanyBranding(activeCompany),
    [resolvedBranding, activeCompany]
  );

  const [adminSectionTab, setAdminSectionTab] = useState<'team' | 'branding'>('team');
  const [brandingDraft, setBrandingDraft] = useState<CompanyBrandingConfig>(
    () => effectiveBranding.raw || createDefaultCompanyBranding(activeCompany?.name)
  );
  const [isSavingBranding, setIsSavingBranding] = useState(false);
  const [brandingSaveSuccess, setBrandingSaveSuccess] = useState<string | null>(null);
  const [brandedInviteCard, setBrandedInviteCard] = useState<{
    memberName: string;
    username: string;
    roleLabel: string;
    hasPinConfigured: boolean;
    temporaryPin?: string;
  } | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  useEffect(() => {
    setBrandingDraft(effectiveBranding.raw);
  }, [activeCompany?.id, effectiveBranding.raw.updatedAt]);

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | CompanyMemberRole>('all');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);
  const [isTogglingSelfAssign, setIsTogglingSelfAssign] = useState(false);
  const [editingRbacMember, setEditingRbacMember] = useState<ManagedTeamMember | null>(null);
  const [rbacDraft, setRbacDraft] = useState<UserSubRoleFlags>({});
  const [isSavingRbac, setIsSavingRbac] = useState(false);
  const [isRestoringDefaults, setIsRestoringDefaults] = useState(false);
  const [isSeedingEngineers, setIsSeedingEngineers] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Add User Modal Form State
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [hasEditedUsername, setHasEditedUsername] = useState(false);
  const [role, setRole] = useState<CompanyMemberRole>('standard');
  const [jobTitle, setJobTitle] = useState('');
  const [initialPin, setInitialPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useBodyScrollLock(isAddModalOpen || Boolean(brandedInviteCard));

  useEffect(() => {
    if (!hasEditedUsername) {
      setUsername(formatTeamUsernameFromName(fullName));
    }
  }, [fullName, hasEditedUsername]);

  const currentPinUsername = extractPinUsername(currentUser)?.toLowerCase() || null;
  const companyDisplayName = activeCompany?.name || 'Current Company';
  const companyCode = activeCompany?.code || '';
  const isDefaultCompany = !activeCompany || activeCompany.id === DEFAULT_COMPANY_ID;

  const roleCounts = useMemo(() => {
    const counts = { company_admin: 0, manager: 0, engineer: 0, standard: 0 };
    teamMembers.forEach((m) => {
      const normalized = normalizeCompanyMemberRole(m.role);
      counts[normalized] += 1;
    });
    return counts;
  }, [teamMembers]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return teamMembers.filter((m) => {
      const normalizedRole = normalizeCompanyMemberRole(m.role);
      if (roleFilter !== 'all' && normalizedRole !== roleFilter) return false;
      if (!q) return true;
      const hay = [
        m.name,
        m.username,
        m.jobTitle || '',
        formatCompanyMemberRoleLabel(normalizedRole),
        m.createdBy || '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [teamMembers, searchQuery, roleFilter]);

  const handleCopyCompanyCode = async () => {
    if (!companyCode) return;
    try {
      await navigator.clipboard.writeText(companyCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setFeedback({ type: 'error', message: `Company Code: ${companyCode}` });
    }
  };

  const resetAddForm = () => {
    setFullName('');
    setUsername('');
    setHasEditedUsername(false);
    setRole('standard');
    setJobTitle('');
    setInitialPin('');
    setConfirmPin('');
    setFormError(null);
    setIsSubmitting(false);
  };

  const handleOpenAddModal = () => {
    resetAddForm();
    setIsAddModalOpen(true);
  };

  const handleCloseAddModal = () => {
    if (isSubmitting) return;
    setIsAddModalOpen(false);
    resetAddForm();
  };

  const handleSubmitAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = fullName.trim();
    const cleanedUsername = username.trim().toLowerCase();

    if (trimmedName.length < 2) {
      setFormError('Please enter the team member’s full name.');
      return;
    }
    if (trimmedName.length > 128) {
      setFormError('Full name must be 128 characters or fewer.');
      return;
    }
    if (cleanedUsername.length < 2 || !/^[a-z0-9._-]+$/.test(cleanedUsername)) {
      setFormError(
        'Sign-in handle must be at least 2 characters using lowercase letters, numbers, dots, underscores, or hyphens.'
      );
      return;
    }
    if (teamMembers.some((m) => m.username.toLowerCase() === cleanedUsername)) {
      setFormError(`A user with sign-in handle "${cleanedUsername}" already exists in ${companyDisplayName}.`);
      return;
    }
    if (initialPin.length > 0 || confirmPin.length > 0) {
      if (initialPin.length !== 6 || !/^\d{6}$/.test(initialPin)) {
        setFormError(
          'Initial PIN must be exactly 6 numeric digits (or leave both PIN fields blank for first-time self-setup).'
        );
        return;
      }
      if (initialPin !== confirmPin) {
        setFormError('Initial PIN and confirmation PIN do not match.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const result = await onAddUser({
        name: trimmedName,
        username: cleanedUsername,
        role,
        jobTitle: jobTitle.trim() || undefined,
        initialPin: initialPin.length === 6 ? initialPin : undefined,
      });

      const roleLabel = formatCompanyMemberRoleLabel(role);
      const roleText = ` as ${roleLabel === 'Admin' || roleLabel === 'Engineer' ? 'an' : 'a'} ${roleLabel}`;
      const baseMsg =
        result.pinStatus === 'created'
          ? `${trimmedName} was added to ${companyDisplayName}${roleText} and their 6-digit PIN is active immediately.`
          : result.pinStatus === 'already_exists'
          ? `${trimmedName} was added to ${companyDisplayName}${roleText} (existing PIN credentials retained).`
          : `${trimmedName} was added to ${companyDisplayName}${roleText} and can create their 6-digit PIN on first sign-in.`;
      const detailMsg = result.billingNotice ? `${baseMsg} ${result.billingNotice}` : baseMsg;

      setFeedback({ type: 'success', message: detailMsg });
      setBrandedInviteCard({
        memberName: trimmedName,
        username: cleanedUsername,
        roleLabel,
        hasPinConfigured: result.pinStatus === 'created' || result.pinStatus === 'already_exists',
        temporaryPin: initialPin.length === 6 ? initialPin : undefined,
      });
      setIsAddModalOpen(false);
      resetAddForm();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Unable to add team member. Please try again.';
      setFormError(msg);
      setIsSubmitting(false);
    }
  };

  const handleSaveBranding = async (nextBranding?: CompanyBrandingConfig) => {
    if (!onSaveCompanyBranding) return;
    const payload = nextBranding || brandingDraft;
    setIsSavingBranding(true);
    setBrandingSaveSuccess(null);
    setFeedback(null);
    try {
      await onSaveCompanyBranding(payload);
      setBrandingSaveSuccess(
        `Brand settings saved for ${payload.displayName || companyDisplayName}. Sidebar, portals, and PDF exports updated immediately.`
      );
      setTimeout(() => setBrandingSaveSuccess(null), 5000);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Unable to save company branding settings.';
      setFeedback({ type: 'error', message: msg });
    } finally {
      setIsSavingBranding(false);
    }
  };

  const handleRoleChange = async (member: ManagedTeamMember, nextRole: CompanyMemberRole) => {
    if (!onUpdateUserRole || member.role === nextRole) return;
    setUpdatingRoleId(member.id);
    setFeedback(null);
    try {
      await onUpdateUserRole(member, nextRole);
      setFeedback({
        type: 'success',
        message: `${member.name} is now set to ${formatCompanyMemberRoleLabel(nextRole)} in ${companyDisplayName}.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to update user role.';
      setFeedback({ type: 'error', message: msg });
    } finally {
      setUpdatingRoleId(null);
    }
  };

  const handleSeedSampleEngineersClick = async () => {
    if (!onSeedSampleEngineers) return;
    setIsSeedingEngineers(true);
    setFeedback(null);
    try {
      const res = await onSeedSampleEngineers();
      setFeedback({
        type: 'success',
        message:
          res.addedEngineers > 0 || res.addedJobs > 0
            ? `Added ${res.addedEngineers} team members and ${res.addedJobs} reactive breakdown jobs to ${companyDisplayName}.`
            : `All sample engineers and reactive breakdown jobs are already loaded in ${companyDisplayName}.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not add sample engineers.',
      });
    } finally {
      setIsSeedingEngineers(false);
    }
  };

  const handleConfirmRemove = async (member: ManagedTeamMember) => {
    setRemovingId(member.id);
    setFeedback(null);
    try {
      const result = await onRemoveUser(member);
      setConfirmRemoveId(null);
      const baseMsg = `${member.name} has been removed from ${companyDisplayName} and their access has been revoked.`;
      const detailMsg =
        result && result.billingNotice ? `${baseMsg} ${result.billingNotice}` : baseMsg;
      setFeedback({
        type: 'success',
        message: detailMsg,
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Unable to remove team member. Please try again.';
      setFeedback({ type: 'error', message: msg });
    } finally {
      setRemovingId(null);
    }
  };

  const handleRestoreDefaultsClick = async () => {
    if (!onRestoreDefaults) return;
    setIsRestoringDefaults(true);
    setFeedback(null);
    try {
      await onRestoreDefaults();
      setFeedback({
        type: 'success',
        message: 'Default Estates team members restored to the roster.',
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Could not restore default team members.';
      setFeedback({ type: 'error', message: msg });
    } finally {
      setIsRestoringDefaults(false);
    }
  };

  if (!isAdmin) {
    return (
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
        <div className="mx-auto w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 mb-3">
          <Lock className="w-5 h-5" />
        </div>
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Administrator Access Required
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1 leading-relaxed">
          Only a Company Administrator or Platform Super Admin can add, promote, or remove users in this company workspace.
        </p>
      </section>
    );
  }

  const adminName = getUserDisplayName(currentUser);
  const adminEmail = currentUser?.email || 'Administrator Account';
  const showSuperAdminRow = isSuperAdmin && !searchQuery.trim();

  return (
    <section id="admin-user-management-view" className="space-y-4">
      {/* Header & Toolbar Surface */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                {companyDisplayName} &mdash; Users &amp; Branding
              </h2>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{isSuperAdmin ? 'Super Admin' : 'Company Admin'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {teamMembers.length} active {teamMembers.length === 1 ? 'user' : 'users'}
                </span>
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Manage team access, white-label company logo &amp; brand colours, and automated cloud backups for {companyDisplayName}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            {adminSectionTab === 'team' && onSeedSampleEngineers && (
              <button
                type="button"
                disabled={isSeedingEngineers}
                onClick={handleSeedSampleEngineersClick}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <Users className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>{isSeedingEngineers ? 'Adding Team...' : 'Seed Engineers & 12 Jobs'}</span>
              </button>
            )}
            <button
              id="admin-add-user-btn"
              type="button"
              disabled={isBillingBlocked}
              onClick={handleOpenAddModal}
              title={
                isBillingBlocked
                  ? 'Resolve your subscription payment or resubscribe below before adding more users.'
                  : undefined
              }
              style={
                effectiveBranding.applyToSidebar && effectiveBranding.isCustomised
                  ? { backgroundColor: effectiveBranding.primaryColor }
                  : undefined
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition shadow-2xs cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add User to Company</span>
            </button>
          </div>
        </div>

        {/* Section Tabs: Team & Users | Company Logo & Branding */}
        <div
          role="tablist"
          aria-label="Company Administration Sections"
          className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800"
        >
          <button
            id="admin-tab-team"
            type="button"
            role="tab"
            aria-selected={adminSectionTab === 'team'}
            onClick={() => setAdminSectionTab('team')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold border transition cursor-pointer ${
              adminSectionTab === 'team'
                ? 'bg-[#111827] text-white border-[#111827] dark:bg-white dark:text-slate-900 dark:border-white'
                : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Team &amp; Users</span>
            <span
              className={`px-1.5 py-0.5 rounded font-mono text-[10px] ${
                adminSectionTab === 'team'
                  ? 'bg-white/20 text-white dark:bg-slate-900/15 dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {teamMembers.length}
            </span>
          </button>

          <button
            id="admin-tab-branding"
            type="button"
            role="tab"
            aria-selected={adminSectionTab === 'branding'}
            onClick={() => setAdminSectionTab('branding')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold border transition cursor-pointer ${
              adminSectionTab === 'branding'
                ? 'bg-[#111827] text-white border-[#111827] dark:bg-white dark:text-slate-900 dark:border-white'
                : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Company Logo &amp; Branding</span>
            <span
              className="w-2.5 h-2.5 rounded-full border border-white/60 shrink-0"
              style={{ backgroundColor: effectiveBranding.primaryColor }}
              title={`Active brand colour: ${effectiveBranding.primaryColor}`}
            />
          </button>
        </div>

        {adminSectionTab === 'team' && (
        <>
        {/* Company Sign-In Onboarding Code Bar */}
        {companyCode && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-lg bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60">
            <div className="flex items-center gap-2.5 text-xs text-blue-950 dark:text-blue-200">
              <Building2 className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
              <span>
                Share private Company Code{' '}
                <strong className="font-mono tracking-wider px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200">
                  {companyCode}
                </strong>{' '}
                with new staff so they can sign in under <strong>{companyDisplayName}</strong>.
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyCompanyCode}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-blue-800 dark:text-blue-200 bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-800 border border-blue-200 dark:border-blue-800 rounded-md transition cursor-pointer shrink-0 self-start sm:self-auto"
            >
              {copiedCode ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Code</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Tenant-Level Controlled Engineer Self-Assignment Toggle */}
        {onToggleEngineerSelfAssign && (
          <div
            id="tenant-engineer-self-assign-card"
            className="rounded-xl border border-[#E5E7EB] dark:border-slate-800 bg-[#F8F9FA] dark:bg-slate-950/60 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Wrench className="w-4 h-4 text-[#111827] dark:text-slate-200 shrink-0" />
                <span className="text-xs sm:text-sm font-bold text-[#111827] dark:text-white">
                  Controlled Engineer Self-Assignment (Open Pool)
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                    activeCompany?.allowEngineerSelfAssign
                      ? 'bg-[#111827] text-white border-[#111827]'
                      : 'bg-white dark:bg-slate-900 text-[#6B7280] border-[#E5E7EB] dark:border-slate-700'
                  }`}
                >
                  {activeCompany?.allowEngineerSelfAssign ? 'Enabled' : 'Disabled (Default)'}
                </span>
              </div>
              <p className="text-xs text-[#6B7280] dark:text-slate-400 leading-relaxed">
                When enabled, Engineers see an <strong>Open Pool</strong> tab restricted strictly to{' '}
                <strong>Routine, non-statutory jobs</strong> matching their{' '}
                <code className="font-mono text-[11px]">tradeTags</code> and{' '}
                <code className="font-mono text-[11px]">siteIds</code>. Claims are atomic (locking immediately) and Admin-overridable.
              </p>
            </div>
            <button
              id="toggle-engineer-self-assign-btn"
              type="button"
              disabled={isTogglingSelfAssign}
              onClick={async () => {
                const next = !Boolean(activeCompany?.allowEngineerSelfAssign);
                setIsTogglingSelfAssign(true);
                setFeedback(null);
                try {
                  await onToggleEngineerSelfAssign(next);
                  setFeedback({
                    type: 'success',
                    message: next
                      ? 'Controlled Engineer Self-Assignment (Open Pool) enabled for matching Routine non-statutory jobs.'
                      : 'Engineer Self-Assignment disabled. All reactive jobs require Admin dispatch.',
                  });
                } catch (err) {
                  setFeedback({
                    type: 'error',
                    message:
                      err instanceof Error
                        ? err.message
                        : 'Could not update self-assignment setting.',
                  });
                } finally {
                  setIsTogglingSelfAssign(false);
                }
              }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer shrink-0 whitespace-nowrap disabled:opacity-50 ${
                activeCompany?.allowEngineerSelfAssign
                  ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-white border-[#E5E7EB] dark:border-slate-700 hover:bg-[#F3F4F6]'
                  : 'bg-[#111827] text-white border-[#111827] hover:bg-black'
              }`}
            >
              {isTogglingSelfAssign
                ? 'Saving...'
                : activeCompany?.allowEngineerSelfAssign
                ? 'Disable Open Pool'
                : 'Enable Open Pool'}
            </button>
          </div>
        )}

        {/* Search & Role Filter Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="admin-users-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search users by name, handle, or role..."
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600 transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'all' | CompanyMemberRole)}
              aria-label="Filter users by role"
              className="py-1.5 px-2.5 text-xs font-medium bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-600"
            >
              <option value="all">All Roles ({teamMembers.length})</option>
              <option value="company_admin">Admin ({roleCounts.company_admin})</option>
              <option value="manager">Manager ({roleCounts.manager})</option>
              <option value="engineer">Engineer ({roleCounts.engineer})</option>
              <option value="standard">Standard User ({roleCounts.standard})</option>
            </select>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2.5 flex-wrap">
            {onCreateBackupNow && (
              <button
                type="button"
                onClick={() => {
                  document
                    .getElementById('company-admin-backups-card')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition cursor-pointer"
                title="Jump to Company Database Backups & Rollback"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Database Backups ({companyBackups.length}/3)</span>
              </button>
            )}
            <div className="flex items-center gap-2">
              <span>Signed in as:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{adminName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[11px]">{isSuperAdmin ? adminEmail : 'Admin'}</span>
            </div>
          </div>
        </div>
        </>
        )}
      </div>

      {/* Action Feedback Banner (visible across both tabs) */}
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
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {adminSectionTab === 'branding' ? (
        <div
          id="company-branding-settings-panel"
          className="bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 rounded-xl p-4 sm:p-6"
        >
          <div className="mb-5 pb-4 border-b border-[#E5E7EB] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#111827] dark:text-white tracking-tight">
                Company Logo &amp; Workspace Brand Customisation
              </h3>
              <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5">
                Customise your organisation&apos;s logo, accent colour, and PDF letterhead across the sidebar, staff sign-in, QR fault portal, reception gate kiosk, and Purchase Order exports. Statutory SFG20 amber and red alerts remain locked for safety compliance.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F8F9FA] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-200 shrink-0 self-start sm:self-auto">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: brandingDraft.primaryColor }}
              />
              <span>Tenant-Scoped White Label</span>
            </span>
          </div>
          <CompanyBrandingCustomizer
            value={brandingDraft}
            companyName={companyDisplayName}
            companyCode={companyCode}
            onChange={setBrandingDraft}
            showSaveActions={Boolean(onSaveCompanyBranding)}
            isSaving={isSavingBranding}
            saveSuccessMessage={brandingSaveSuccess}
            onSave={handleSaveBranding}
          />
        </div>
      ) : (
        <>
      {/* Billing & Seat Subscription Card (Automatic Per-User Stripe Billing) */}
      <WorkspaceBillingCard
        activeCompany={activeCompany}
        activeSeatCount={activeUsersCount}
        adminEmail={currentUser?.email}
        isDemoMode={isDemoMode}
      />

      {/* Company Database Backups & Safe Rollback Card (3 Rolling Slots) */}
      {currentBackupCounts &&
        onRefreshBackups &&
        onCreateBackupNow &&
        onDownloadBackup &&
        onLoadBackupPayload &&
        onExecuteRollback && (
          <CompanyBackupsCard
            companyId={activeCompany?.id || DEFAULT_COMPANY_ID}
            companyName={activeCompany?.name || 'Your Company'}
            backups={companyBackups}
            currentCounts={currentBackupCounts}
            isLoading={isLoadingBackups}
            isCreating={isCreatingBackup}
            isDemoMode={isDemoMode}
            onRefresh={onRefreshBackups}
            onCreateBackupNow={onCreateBackupNow}
            onDownloadBackup={onDownloadBackup}
            onLoadBackupPayload={onLoadBackupPayload}
            onExecuteRollback={onExecuteRollback}
          />
        )}

      {/* Users Table Surface */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Authorized Company Users
          </h3>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Showing {filteredMembers.length + (showSuperAdminRow ? 1 : 0)}{' '}
            {filteredMembers.length + (showSuperAdminRow ? 1 : 0) === 1 ? 'account' : 'accounts'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4 sm:px-5">User</th>
                <th className="py-2.5 px-4">Sign-In Handle</th>
                <th className="py-2.5 px-4">Access Level</th>
                <th className="py-2.5 px-4">Added</th>
                <th className="py-2.5 px-4 sm:px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {/* Protected Super Admin Account Row (only visible to Super Admin) */}
              {showSuperAdminRow && (
                <tr className="bg-slate-50/40 dark:bg-slate-800/20">
                  <td className="py-3 px-4 sm:px-5">
                    <div className="flex items-center gap-3">
                      {currentUser?.photoURL ? (
                        <img
                          src={currentUser.photoURL}
                          alt={adminName}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full border border-slate-200 dark:border-slate-700 object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold flex items-center justify-center shrink-0">
                          {getUserInitials(currentUser)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white truncate">
                          {adminName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          Platform Super Administrator
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                    {adminEmail}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      Super Admin
                    </span>
                    <span className="mx-1.5 text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span>Google Sign-In</span>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Protected
                  </td>
                  <td className="py-3 px-4 sm:px-5 text-right text-xs text-slate-400 dark:text-slate-500">
                    All Companies
                  </td>
                </tr>
              )}

              {/* Managed Team Members */}
              {filteredMembers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 px-5 text-center">
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      {searchQuery.trim()
                        ? 'No users match your search.'
                        : `No users are registered in ${companyDisplayName} yet.`}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {searchQuery.trim()
                        ? 'Try a different name or handle.'
                        : 'Add users so they can sign in using your Company Code and a 6-digit PIN.'}
                    </p>
                    {!searchQuery.trim() && (
                      <div className="mt-4 flex items-center justify-center gap-2.5">
                        <button
                          type="button"
                          onClick={handleOpenAddModal}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Add User</span>
                        </button>
                        {isDefaultCompany && onRestoreDefaults && (
                          <button
                            type="button"
                            onClick={handleRestoreDefaultsClick}
                            disabled={isRestoringDefaults}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>
                              {isRestoringDefaults ? 'Restoring...' : 'Restore Default Team'}
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ) : (
                filteredMembers.map((member) => {
                  const isConfirming = confirmRemoveId === member.id;
                  const isRemoving = removingId === member.id;
                  const isUpdatingRole = updatingRoleId === member.id;
                  const isSelf =
                    Boolean(currentPinUsername) &&
                    member.username.toLowerCase() === currentPinUsername;
                  const memberRole = normalizeCompanyMemberRole(member.role);

                  const avatarTone =
                    memberRole === 'company_admin'
                      ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                      : memberRole === 'manager'
                      ? 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-800 dark:text-indigo-300'
                      : memberRole === 'engineer'
                      ? 'bg-teal-100 dark:bg-teal-950/70 text-teal-800 dark:text-teal-300'
                      : 'bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300';

                  const roleTextTone =
                    memberRole === 'company_admin'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : memberRole === 'manager'
                      ? 'text-indigo-700 dark:text-indigo-400'
                      : memberRole === 'engineer'
                      ? 'text-teal-700 dark:text-teal-400'
                      : 'text-blue-700 dark:text-blue-400';

                  return (
                    <tr
                      key={member.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 sm:px-5">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${avatarTone}`}
                          >
                            {getUserInitials(member.name)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-slate-100 truncate flex items-center gap-1.5">
                              <span>{member.name}</span>
                              {isSelf && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                                  You
                                </span>
                              )}
                            </div>
                            {member.jobTitle && (
                              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {member.jobTitle}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                        {member.username}
                      </td>

                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                        <div>
                          <span className={`font-semibold ${roleTextTone}`}>
                            {formatCompanyMemberRoleLabel(memberRole)}
                          </span>
                          <span className="mx-1.5 text-slate-400" aria-hidden="true">
                            ·
                          </span>
                          <span>6-Digit PIN</span>
                        </div>
                        {(member.canApprovePOs ||
                          member.canManageCompliance ||
                          member.isReadOnlyClientApprover ||
                          (member.tradeTags && member.tradeTags.length > 0) ||
                          (member.siteIds && member.siteIds.length > 0)) && (
                          <div className="flex flex-wrap items-center gap-1 mt-1">
                            {member.canApprovePOs && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB]">
                                PO Approver
                              </span>
                            )}
                            {member.canManageCompliance && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB]">
                                Compliance Mgr
                              </span>
                            )}
                            {member.isReadOnlyClientApprover && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB]">
                                Client Approver (RO)
                              </span>
                            )}
                            {(member.tradeTags || []).slice(0, 3).map((tag) => (
                              <span
                                key={tag}
                                className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-white text-[#6B7280] border border-[#E5E7EB]"
                              >
                                {tag}
                              </span>
                            ))}
                            {(member.siteIds || []).slice(0, 2).map((siteTag) => (
                              <span
                                key={siteTag}
                                className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-white text-[#6B7280] border border-[#E5E7EB]"
                              >
                                {siteTag}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono tabular-nums">
                          {formatUkDate(member.createdAt)}
                        </span>
                        {member.createdBy && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">
                              ·
                            </span>
                            <span>{member.createdBy}</span>
                          </>
                        )}
                      </td>

                      <td className="py-3 px-4 sm:px-5 text-right">
                        {isConfirming ? (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <span className="text-xs font-medium text-rose-700 dark:text-rose-300 mr-1">
                              Remove access?
                            </span>
                            <button
                              type="button"
                              disabled={isRemoving}
                              onClick={() => setConfirmRemoveId(null)}
                              className="px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md transition cursor-pointer whitespace-nowrap"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={isRemoving}
                              onClick={() => handleConfirmRemove(member)}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-md transition cursor-pointer whitespace-nowrap disabled:opacity-60"
                            >
                              {isRemoving ? 'Removing...' : 'Confirm Remove'}
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {canImpersonateUsers && onImpersonateUser && member.status !== 'suspended' && (
                              impersonatedMemberId === member.id && onExitImpersonation ? (
                                <button
                                  type="button"
                                  onClick={onExitImpersonation}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition cursor-pointer whitespace-nowrap"
                                  title={`Currently testing as ${member.name} — Click to return to Super Admin`}
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>Exit Test</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onImpersonateUser(member)}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-200 dark:border-amber-800 rounded-lg transition cursor-pointer whitespace-nowrap"
                                  title={`Switch to ${member.name}'s view for testing`}
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Test As</span>
                                </button>
                              )
                            )}

                            {onUpdateMemberRbacFlags && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingRbacMember(member);
                                  setRbacDraft({
                                    canApprovePOs: Boolean(member.canApprovePOs),
                                    canManageCompliance: Boolean(member.canManageCompliance),
                                    isReadOnlyClientApprover: Boolean(
                                      member.isReadOnlyClientApprover
                                    ),
                                    tradeTags: member.tradeTags || [],
                                    siteIds: member.siteIds || [],
                                  });
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#111827] dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 rounded-lg transition cursor-pointer whitespace-nowrap"
                                title="Edit sub-role permission flags, trade tags, and site scope"
                              >
                                <ShieldCheck className="w-3.5 h-3.5 text-[#6B7280]" />
                                <span>Flags &amp; Scope</span>
                              </button>
                            )}

                            {onUpdateUserRole && !isSelf && (
                              <select
                                value={memberRole}
                                disabled={isUpdatingRole}
                                aria-label={`Change role for ${member.name}`}
                                onChange={(e) =>
                                  void handleRoleChange(member, e.target.value as CompanyMemberRole)
                                }
                                className="h-8 px-2 text-xs font-medium bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-600 cursor-pointer disabled:opacity-50"
                              >
                                <option value="company_admin">Admin</option>
                                <option value="manager">Manager</option>
                                <option value="engineer">Engineer</option>
                                <option value="standard">Standard User</option>
                              </select>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setCopiedInvite(false);
                                setBrandedInviteCard({
                                  memberName: member.name,
                                  username: member.username,
                                  roleLabel: formatCompanyMemberRoleLabel(memberRole),
                                  hasPinConfigured: true,
                                });
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#111827] dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 rounded-lg transition cursor-pointer whitespace-nowrap"
                              title={`Open Branded Staff Welcome & Sign-In Card for ${member.name}`}
                            >
                              <Mail className="w-3.5 h-3.5 text-[#6B7280]" />
                              <span>Invite Card</span>
                            </button>

                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => setConfirmRemoveId(member.id)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
                              title={
                                isSelf
                                  ? 'You cannot remove your own active account'
                                  : `Remove ${member.name} from ${companyDisplayName}`
                              }
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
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
        </>
      )}

      {/* Add User Modal */}
      <SlideOverDrawer
        isOpen={isAddModalOpen}
        onClose={handleCloseAddModal}
        closeOnBackdropClick={!isSubmitting}
        closeOnEscape={!isSubmitting}
        size="lg"
        ariaLabel={`Add User to ${companyDisplayName}`}
      >
            {/* Unified Dark Drawer Header */}
            <header className="px-5 py-4 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 flex items-center justify-center shrink-0">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                    <span className="text-blue-300 font-semibold">TEAM ACCESS</span>
                    <span className="text-slate-600">·</span>
                    <span>6-DIGIT PIN LOGIN</span>
                  </div>
                  <h2 className="text-base font-bold text-white tracking-tight leading-snug truncate">
                    Add User to {companyDisplayName}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseAddModal}
                disabled={isSubmitting}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                aria-label="Close modal"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            {/* Modal Form */}
            <form onSubmit={handleSubmitAddUser} className="flex-1 p-5 space-y-4 overflow-y-auto">
              {formError && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-800 dark:text-rose-200">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="add-user-full-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Full Name <span className="text-rose-600">*</span>
                </label>
                <input
                  id="add-user-full-name"
                  type="text"
                  required
                  autoFocus
                  maxLength={128}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Alex Morgan"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 transition"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="add-user-handle"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Sign-In Handle <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="add-user-handle"
                    type="text"
                    required
                    maxLength={64}
                    value={username}
                    onChange={(e) => {
                      setHasEditedUsername(true);
                      setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''));
                    }}
                    placeholder="alex.morgan"
                    className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 transition"
                  />
                </div>

                <div>
                  <label
                    htmlFor="add-user-job-title"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Job Title <span className="font-normal text-slate-400">(Optional)</span>
                  </label>
                  <input
                    id="add-user-job-title"
                    type="text"
                    maxLength={128}
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="e.g., Estates Engineer"
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 transition"
                  />
                </div>
              </div>

              {/* Access Role Selector (Admin, Manager, Engineer, Standard User) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Company Access Level
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRole('company_admin')}
                    className={`p-3 rounded-lg border text-left transition cursor-pointer ${
                      role === 'company_admin'
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 ring-1 ring-emerald-500'
                        : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Admin</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Full company access, user management, job dispatch, and backups.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRole('manager')}
                    className={`p-3 rounded-lg border text-left transition cursor-pointer ${
                      role === 'manager'
                        ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-500 ring-1 ring-indigo-500'
                        : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Briefcase className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      <span>Manager</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Create and assign reactive jobs to themselves or any user in the company.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRole('engineer')}
                    className={`p-3 rounded-lg border text-left transition cursor-pointer ${
                      role === 'engineer'
                        ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-500 ring-1 ring-teal-500'
                        : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Wrench className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                      <span>Engineer</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Self-claim, start, pause, complete, and log notes on jobs via desktop or Mobile.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRole('standard')}
                    className={`p-3 rounded-lg border text-left transition cursor-pointer ${
                      role === 'standard'
                        ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-500 ring-1 ring-blue-500'
                        : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <UserIcon className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <span>Standard User</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Manage assets, compliance, contractors, callouts, and private My Jobs.
                    </div>
                  </button>
                </div>
              </div>

              {/* Optional Initial 6-Digit PIN */}
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-start gap-2">
                  <KeyRound className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Initial 6-Digit PIN <span className="font-normal text-slate-400">(Optional)</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Leave blank so the user sets their own 6-digit PIN on first sign-in, or enter one now to pre-activate their account.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="add-user-initial-pin"
                      className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                    >
                      6-Digit PIN
                    </label>
                    <input
                      id="add-user-initial-pin"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      autoComplete="new-password"
                      value={initialPin}
                      onChange={(e) => setInitialPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Optional 6 digits"
                      className="w-full px-3 py-1.5 text-xs font-mono tracking-widest bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-white placeholder:tracking-normal placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="add-user-confirm-pin"
                      className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                    >
                      Confirm PIN
                    </label>
                    <input
                      id="add-user-confirm-pin"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      autoComplete="new-password"
                      value={confirmPin}
                      onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Re-enter 6 digits"
                      className="w-full px-3 py-1.5 text-xs font-mono tracking-widest bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-white placeholder:tracking-normal placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>
              </div>

              {/* Automatic Per-User Billing Preview */}
              <div
                className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${
                  isBillingActive
                    ? 'bg-blue-50/80 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-950 dark:text-blue-200'
                    : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <CreditCard
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    isBillingActive
                      ? 'text-blue-700 dark:text-blue-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                />
                <div className="space-y-0.5 leading-relaxed">
                  {isBillingActive ? (
                    <>
                      <div className="font-semibold">
                        Automatic Stripe Seat Update ({addSeatPreview.currentBillableSeats} &rarr;{' '}
                        {addSeatPreview.nextBillableSeats}{' '}
                        {addSeatPreview.nextBillableSeats === 1 ? 'seat' : 'seats'} ·{' '}
                        <span className="font-mono tabular-nums">
                          {addSeatPreview.nextMonthlyTotal}/mo
                        </span>
                        )
                      </div>
                      <p className="text-[11px] opacity-90">
                        Adding this user automatically updates your active Stripe subscription at{' '}
                        <strong>{DEFAULT_STRIPE_PRICE_LABEL}</strong>, pro-rated on your next invoice.
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="font-semibold">
                        Estimated Subscription Total:{' '}
                        <span className="font-mono tabular-nums">
                          {addSeatPreview.nextMonthlyTotal}/mo
                        </span>{' '}
                        ({addSeatPreview.nextBillableSeats}{' '}
                        {addSeatPreview.nextBillableSeats === 1 ? 'user' : 'users'})
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Build your full initial team first ({DEFAULT_STRIPE_PRICE_LABEL}) — no card is charged until you click <strong>Start Subscription</strong>.
                      </p>
                    </>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={handleCloseAddModal}
                  disabled={isSubmitting}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
                <button
                  id="confirm-add-user-btn"
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition shadow-2xs cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'Adding User...' : 'Add User'}</span>
                </button>
              </div>
            </form>
      </SlideOverDrawer>

      {/* Edit Sub-Role Flags, Trade Tags & Site Scope Drawer */}
      <SlideOverDrawer
        isOpen={Boolean(editingRbacMember)}
        onClose={() => {
          if (!isSavingRbac) setEditingRbacMember(null);
        }}
        title={editingRbacMember ? `Permissions & Scope · ${editingRbacMember.name}` : 'Permissions & Scope'}
        subtitle="Layer optional boolean sub-role flags, trade tags, and site scoping without creating extra base roles."
        size="md"
      >
        {editingRbacMember && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!onUpdateMemberRbacFlags) return;
              setIsSavingRbac(true);
              setFeedback(null);
              try {
                await onUpdateMemberRbacFlags(editingRbacMember, rbacDraft);
                setFeedback({
                  type: 'success',
                  message: `Updated RBAC flags & scope for ${editingRbacMember.name}.`,
                });
                setEditingRbacMember(null);
              } catch (err) {
                setFeedback({
                  type: 'error',
                  message:
                    err instanceof Error ? err.message : 'Could not save user permission flags.',
                });
              } finally {
                setIsSavingRbac(false);
              }
            }}
            className="p-5 space-y-5"
          >
            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#6B7280]">
                Optional Sub-Role Permission Flags
              </p>
              <label className="flex items-start justify-between gap-3 p-3 rounded-xl border border-[#E5E7EB] bg-white cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-[#111827]">canApprovePOs</p>
                  <p className="text-[11px] text-[#6B7280]">
                    Allow approving Purchase Orders and converting accepted contractor quotes.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(rbacDraft.canApprovePOs)}
                  onChange={(e) =>
                    setRbacDraft((prev) => ({ ...prev, canApprovePOs: e.target.checked }))
                  }
                  className="mt-1 accent-[#111827]"
                />
              </label>

              <label className="flex items-start justify-between gap-3 p-3 rounded-xl border border-[#E5E7EB] bg-white cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-[#111827]">canManageCompliance</p>
                  <p className="text-[11px] text-[#6B7280]">
                    Allow configuring PPM regimes, verifying certificates, and exporting SHA-256 audit bundles.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(rbacDraft.canManageCompliance)}
                  onChange={(e) =>
                    setRbacDraft((prev) => ({ ...prev, canManageCompliance: e.target.checked }))
                  }
                  className="mt-1 accent-[#111827]"
                />
              </label>

              <label className="flex items-start justify-between gap-3 p-3 rounded-xl border border-[#E5E7EB] bg-white cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-[#111827]">isReadOnlyClientApprover</p>
                  <p className="text-[11px] text-[#6B7280]">
                    Grants read-only Commercial Summary access to a Standard User (internal margins &amp; raw supplier quotes remain stripped).
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(rbacDraft.isReadOnlyClientApprover)}
                  onChange={(e) =>
                    setRbacDraft((prev) => ({
                      ...prev,
                      isReadOnlyClientApprover: e.target.checked,
                    }))
                  }
                  className="mt-1 accent-[#111827]"
                />
              </label>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#6B7280]">
                Trade Tags (Scopes Engineer Open Pool &amp; Dispatch Hints)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {STANDARD_TRADE_TAG_OPTIONS.map((tag) => {
                  const selected = (rbacDraft.tradeTags || []).includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        setRbacDraft((prev) => {
                          const list = prev.tradeTags || [];
                          return {
                            ...prev,
                            tradeTags: list.includes(tag)
                              ? list.filter((t) => t !== tag)
                              : [...list, tag],
                          };
                        })
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                        selected
                          ? 'bg-[#111827] text-white border-[#111827]'
                          : 'bg-white text-[#111827] border-[#E5E7EB] hover:bg-[#F3F4F6]'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#6B7280]">
                Leave empty for campus-wide multi-skilled coverage.
              </p>
            </div>

            {availableSites.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#6B7280]">
                  Site Scope (Restricts Open Pool &amp; Site Visibility)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {availableSites.map((siteName) => {
                    const selected = (rbacDraft.siteIds || []).includes(siteName);
                    return (
                      <button
                        key={siteName}
                        type="button"
                        onClick={() =>
                          setRbacDraft((prev) => {
                            const list = prev.siteIds || [];
                            return {
                              ...prev,
                              siteIds: list.includes(siteName)
                                ? list.filter((s) => s !== siteName)
                                : [...list, siteName],
                            };
                          })
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                          selected
                            ? 'bg-[#111827] text-white border-[#111827]'
                            : 'bg-white text-[#111827] border-[#E5E7EB] hover:bg-[#F3F4F6]'
                        }`}
                      >
                        {siteName}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isSavingRbac}
                onClick={() => setEditingRbacMember(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-[#6B7280] border border-[#E5E7EB] hover:bg-[#F3F4F6] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingRbac}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#111827] text-white hover:bg-black cursor-pointer disabled:opacity-50"
              >
                {isSavingRbac ? 'Saving...' : 'Save Permissions & Scope'}
              </button>
            </div>
          </form>
        )}
      </SlideOverDrawer>

      {/* Branded Staff Welcome & Sign-In Handover Drawer */}
      <SlideOverDrawer
        isOpen={Boolean(brandedInviteCard)}
        onClose={() => setBrandedInviteCard(null)}
        size="md"
        ariaLabel="Branded Staff Welcome & Sign-In Card"
      >
        {brandedInviteCard && (
          <div className="flex flex-col h-full bg-[#F8F9FA] dark:bg-slate-950">
            <header className="px-5 py-4 bg-white dark:bg-slate-900 border-b border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                  Branded Staff Handover
                </p>
                <h3 className="text-sm font-bold text-[#111827] dark:text-white truncate">
                  Welcome Card &mdash; {brandedInviteCard.memberName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setBrandedInviteCard(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Close branded welcome card"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            <div className="p-5 flex-1 overflow-y-auto space-y-4">
              {/* Branded Preview Card */}
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 overflow-hidden shadow-xs">
                <div
                  className="px-5 py-4 text-white flex items-center gap-3"
                  style={{ backgroundColor: effectiveBranding.primaryColor }}
                >
                  <div className="w-11 h-11 rounded-lg bg-white border border-white/40 flex items-center justify-center p-1.5 shrink-0">
                    <img
                      src={effectiveBranding.logoSrc}
                      alt={effectiveBranding.displayName}
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">
                      {effectiveBranding.displayName}
                    </div>
                    <div className="text-[11px] text-white/80 truncate">
                      Estates &amp; Maintenance Portal Invitation
                    </div>
                  </div>
                </div>

                <div className="p-5 space-y-3.5 text-xs text-[#111827] dark:text-slate-200">
                  <p className="text-[#6B7280] dark:text-slate-400 leading-relaxed">
                    Hi <strong className="text-[#111827] dark:text-white">{brandedInviteCard.memberName}</strong>, your{' '}
                    <strong className="text-[#111827] dark:text-white">{brandedInviteCard.roleLabel}</strong> account for{' '}
                    <strong className="text-[#111827] dark:text-white">{effectiveBranding.displayName}</strong> is ready. Use the credentials below to sign in on desktop or mobile:
                  </p>

                  <div className="rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-800 divide-y divide-[#E5E7EB] dark:divide-slate-800">
                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#6B7280]">Portal URL</span>
                      <span className="font-mono text-[11px] font-semibold text-[#111827] dark:text-white truncate">
                        {typeof window !== 'undefined' ? window.location.origin : 'https://estatescafm.com'}
                      </span>
                    </div>
                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#6B7280]">Company Code</span>
                      <span className="font-mono text-xs font-bold tracking-wider px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700">
                        {companyCode || 'WORKSPACE'}
                      </span>
                    </div>
                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#6B7280]">Sign-In Handle</span>
                      <span className="font-mono text-xs font-bold text-[#111827] dark:text-white">
                        {brandedInviteCard.username}
                      </span>
                    </div>
                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#6B7280]">6-Digit PIN</span>
                      <span className="font-mono text-xs font-semibold text-[#111827] dark:text-white">
                        {brandedInviteCard.temporaryPin
                          ? brandedInviteCard.temporaryPin
                          : brandedInviteCard.hasPinConfigured
                          ? 'Configured by Admin'
                          : 'Set on first sign-in'}
                      </span>
                    </div>
                  </div>

                  {!effectiveBranding.hidePoweredByBadge && (
                    <p className="text-[10px] text-[#6B7280] text-center pt-1">
                      Powered by Estates CAFM
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const text = buildBrandedStaffInviteText({
                      companyDisplayName: effectiveBranding.displayName,
                      companyCode: companyCode || 'WORKSPACE',
                      memberName: brandedInviteCard.memberName,
                      username: brandedInviteCard.username,
                      roleLabel: brandedInviteCard.roleLabel,
                      hasPinConfigured: brandedInviteCard.hasPinConfigured,
                      temporaryPin: brandedInviteCard.temporaryPin,
                      appUrl:
                        typeof window !== 'undefined'
                          ? window.location.origin
                          : 'https://estatescafm.com',
                    });
                    try {
                      await navigator.clipboard.writeText(text);
                      setCopiedInvite(true);
                      setTimeout(() => setCopiedInvite(false), 2500);
                    } catch {
                      setFeedback({ type: 'error', message: 'Unable to copy to clipboard.' });
                    }
                  }}
                  style={{ backgroundColor: effectiveBranding.primaryColor }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold text-white hover:opacity-95 transition cursor-pointer"
                >
                  {copiedInvite ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Branded Invite Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Branded Invite</span>
                    </>
                  )}
                </button>

                <a
                  href={`mailto:?subject=${encodeURIComponent(
                    `Welcome to ${effectiveBranding.displayName} Estates Portal`
                  )}&body=${encodeURIComponent(
                    buildBrandedStaffInviteText({
                      companyDisplayName: effectiveBranding.displayName,
                      companyCode: companyCode || 'WORKSPACE',
                      memberName: brandedInviteCard.memberName,
                      username: brandedInviteCard.username,
                      roleLabel: brandedInviteCard.roleLabel,
                      hasPinConfigured: brandedInviteCard.hasPinConfigured,
                      temporaryPin: brandedInviteCard.temporaryPin,
                      appUrl:
                        typeof window !== 'undefined'
                          ? window.location.origin
                          : 'https://estatescafm.com',
                    })
                  )}`}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold text-[#111827] dark:text-slate-200 bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 transition"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Open in Email</span>
                </a>
              </div>
            </div>
          </div>
        )}
      </SlideOverDrawer>
    </section>
  );
};
