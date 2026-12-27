import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  KeyRound,
  LogOut,
  Mail,
  UserX,
  UserCheck,
  ShieldCheck,
  Smartphone,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  Shuffle,
  X,
  Loader2,
  Save,
} from 'lucide-react';
import type {
  CompanyRecord,
  PlatformRoleTemplate,
  RoleTemplatePermissionKey,
} from '../../../types';
import {
  buildPinResetHandoverMessage,
  generateRandomSixDigitPin,
  type PlatformUserRow,
} from '../../../utils/superAdminHelpers';
import {
  DEFAULT_ROLE_TEMPLATES,
  ROLE_PERMISSION_LABELS,
} from '../../../utils/platformAdminHelpers';
import {
  forceSignOutUserAsSuperAdmin,
  generateUserResetLinkAsSuperAdmin,
  resetUserPinAsSuperAdmin,
  toggleUserStatusAsSuperAdmin,
} from '../../../services/superAdminService';
import {
  fetchPlatformRoleTemplates,
  savePlatformRoleTemplate,
} from '../../../services/platformAdminService';
import { formatCompanyMemberRoleLabel } from '../../../utils/userAuth';
import { SlideOverDrawer } from '../../shared/SlideOverDrawer';

interface PlatformUsersRolesPanelProps {
  companies: CompanyRecord[];
  users: PlatformUserRow[];
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const PlatformUsersRolesPanel: React.FC<PlatformUsersRolesPanelProps> = ({
  companies,
  users,
  isLoading,
  error,
  onRefresh,
}) => {
  const [subTab, setSubTab] = useState<'directory' | 'roles'>('directory');
  const [searchQuery, setSearchQuery] = useState('');
  const [companyFilter, setCompanyFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [notice, setNotice] = useState<{
    type: 'success' | 'error';
    message: string;
    copyText?: string;
  } | null>(null);
  const [copiedNoticeLink, setCopiedNoticeLink] = useState(false);

  // Busy states per user
  const [busyUserKey, setBusyUserKey] = useState<string | null>(null);

  // PIN Reset Drawer state
  const [pinTarget, setPinTarget] = useState<PlatformUserRow | null>(null);
  const [newPin, setNewPin] = useState('');
  const [isResettingPin, setIsResettingPin] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [completedPinReset, setCompletedPinReset] = useState<{
    user: PlatformUserRow;
    pin: string;
  } | null>(null);
  const [copiedHandover, setCopiedHandover] = useState(false);

  // Role templates state
  const [roleTemplates, setRoleTemplates] = useState<PlatformRoleTemplate[]>(DEFAULT_ROLE_TEMPLATES);
  const [isLoadingRoles, setIsLoadingRoles] = useState(false);
  const [savingRoleId, setSavingRoleId] = useState<string | null>(null);

  useEffect(() => {
    if (subTab !== 'roles') return;
    setIsLoadingRoles(true);
    fetchPlatformRoleTemplates()
      .then((list) => setRoleTemplates(list))
      .catch(() => setRoleTemplates(DEFAULT_ROLE_TEMPLATES))
      .finally(() => setIsLoadingRoles(false));
  }, [subTab]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (companyFilter !== 'all' && u.companyId !== companyFilter) return false;
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return [u.name, u.username, u.email || '', u.companyName, u.companyCode, u.jobTitle || '']
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [users, searchQuery, companyFilter, roleFilter]);

  const openPinDrawer = (u: PlatformUserRow) => {
    setPinTarget(u);
    setNewPin(generateRandomSixDigitPin());
    setPinError(null);
    setCompletedPinReset(null);
    setCopiedHandover(false);
  };

  const handleConfirmPinReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinTarget) return;
    if (!/^\d{6}$/.test(newPin)) {
      setPinError('Enter an exact 6-digit numeric PIN.');
      return;
    }
    setIsResettingPin(true);
    setPinError(null);
    try {
      await resetUserPinAsSuperAdmin({
        companyId: pinTarget.companyId,
        memberId: pinTarget.id,
        newPin,
      });
      setCompletedPinReset({ user: pinTarget, pin: newPin });
      setNotice({
        type: 'success',
        message: `Reset 6-digit PIN for ${pinTarget.name} (${pinTarget.companyName}) and revoked previous device sessions.`,
      });
      onRefresh();
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Unable to reset user PIN.');
    } finally {
      setIsResettingPin(false);
    }
  };

  const handleToggleUserStatus = async (u: PlatformUserRow) => {
    const nextStatus = u.status === 'suspended' ? 'active' : 'suspended';
    const key = `${u.companyId}:${u.id}`;
    setBusyUserKey(key);
    setNotice(null);
    try {
      await toggleUserStatusAsSuperAdmin({
        companyId: u.companyId,
        memberId: u.id,
        status: nextStatus,
      });
      setNotice({
        type: 'success',
        message:
          nextStatus === 'suspended'
            ? `Disabled ${u.name} (${u.companyName}) and revoked active sessions.`
            : `Re-enabled ${u.name} (${u.companyName}).`,
      });
      onRefresh();
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to update user status.',
      });
    } finally {
      setBusyUserKey(null);
    }
  };

  const handlePasswordResetLink = async (u: PlatformUserRow) => {
    const key = `${u.companyId}:${u.id}`;
    setBusyUserKey(key);
    setNotice(null);
    setCopiedNoticeLink(false);
    try {
      const res = await generateUserResetLinkAsSuperAdmin({
        companyId: u.companyId,
        memberId: u.id,
      });
      setNotice({
        type: 'success',
        message: `${u.name}: ${res.deliveryNote}`,
        copyText: res.resetLink || `${res.portalUrl} (Company Code: ${res.companyCode})`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to generate reset link.',
      });
    } finally {
      setBusyUserKey(null);
    }
  };

  const handleForceLogout = async (u: PlatformUserRow) => {
    if (!u.authUid) return;
    const key = `${u.companyId}:${u.id}`;
    setBusyUserKey(key);
    setNotice(null);
    try {
      await forceSignOutUserAsSuperAdmin({
        uid: u.authUid,
        companyId: u.companyId,
        memberName: u.name,
        username: u.username,
      });
      setNotice({
        type: 'success',
        message: `Revoked tokens and cleared active device session for ${u.name}.`,
      });
      onRefresh();
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not force sign-out user.',
      });
    } finally {
      setBusyUserKey(null);
    }
  };

  const handleTogglePermission = (roleId: string, permKey: RoleTemplatePermissionKey) => {
    setRoleTemplates((prev) =>
      prev.map((tpl) =>
        tpl.id === roleId
          ? {
              ...tpl,
              permissions: {
                ...tpl.permissions,
                [permKey]: !tpl.permissions[permKey],
              },
            }
          : tpl
      )
    );
  };

  const handleSaveRoleTemplate = async (tpl: PlatformRoleTemplate) => {
    setSavingRoleId(tpl.id);
    setNotice(null);
    try {
      const saved = await savePlatformRoleTemplate(tpl);
      setRoleTemplates((prev) => prev.map((r) => (r.id === saved.id ? saved : r)));
      setNotice({
        type: 'success',
        message: `Saved global role template "${tpl.displayName}" (audited in platform_audit_logs).`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not save role template.',
      });
    } finally {
      setSavingRoleId(null);
    }
  };

  return (
    <div id="platform-users-roles-module" className="space-y-4">
      {/* Sub-Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          type="button"
          onClick={() => setSubTab('directory')}
          className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
            subTab === 'directory'
              ? 'bg-slate-900 dark:bg-blue-700 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          Global User Directory ({users.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('roles')}
          className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
            subTab === 'roles'
              ? 'bg-slate-900 dark:bg-blue-700 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          Global Role Templates (4)
        </button>
      </div>

      {notice && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs font-medium ${
            notice.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {notice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{notice.message}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {notice.copyText && (
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(notice.copyText!).catch(() => {});
                  setCopiedNoticeLink(true);
                  setTimeout(() => setCopiedNoticeLink(false), 2000);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white dark:bg-slate-900 border border-emerald-300 text-emerald-800 dark:text-emerald-200 font-semibold cursor-pointer"
              >
                {copiedNoticeLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedNoticeLink ? 'Copied' : 'Copy Link'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {subTab === 'directory' ? (
        <div className="space-y-4">
          {/* Search & Filters */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col md:flex-row md:items-center gap-3 shadow-2xs">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search across all tenants by name, email, handle, or organisation..."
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

            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={companyFilter}
                onChange={(e) => setCompanyFilter(e.target.value)}
                className="px-2.5 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                <option value="all">All Organisations ({companies.length})</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>

              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="px-2.5 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                <option value="all">All Roles</option>
                <option value="company_admin">Admin</option>
                <option value="manager">Supervisor</option>
                <option value="engineer">Technician</option>
                <option value="standard">Requester</option>
              </select>
            </div>
          </div>

          {/* Global User Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4">User</th>
                    <th className="py-2.5 px-3">Organisation</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">Auth Method</th>
                    <th className="py-2.5 px-3">Last Active / Device</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-4 text-right">Support Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {error && users.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 px-4 text-center text-rose-700">
                        {error}
                      </td>
                    </tr>
                  ) : isLoading && users.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 px-4 text-center text-slate-500">
                        <span className="inline-flex items-center gap-2">
                          <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                          Loading global user directory…
                        </span>
                      </td>
                    </tr>
                  ) : filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 px-4 text-center text-slate-500 dark:text-slate-400">
                        No users match your current search or filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const rowKey = `${u.companyId}:${u.id}`;
                      const isBusy = busyUserKey === rowKey;
                      const isSuspended = u.status === 'suspended';
                      return (
                        <tr
                          key={rowKey}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {u.name}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                              @{u.username}
                              {u.email && !u.email.endsWith('@ppm-tracker.local')
                                ? ` · ${u.email}`
                                : ''}
                            </div>
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="font-medium text-slate-800 dark:text-slate-200">
                              {u.companyName}
                            </div>
                            <span className="font-mono text-[10px] text-slate-500">
                              {u.companyCode}
                            </span>
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-[11px]">
                              {formatCompanyMemberRoleLabel(u.role as any)}
                            </span>
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap font-mono text-[11px] text-slate-600 dark:text-slate-300">
                            {u.authMethod || '6-Digit PIN'}
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            {u.activeDeviceLabel ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate max-w-[140px]">{u.activeDeviceLabel}</span>
                              </span>
                            ) : (
                              <span className="text-[11px] font-mono text-slate-500">
                                {formatDateTime(u.lastActiveAt || u.updatedAt)}
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                isSuspended
                                  ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                              }`}
                            >
                              {isSuspended ? 'Disabled' : 'Active'}
                            </span>
                          </td>

                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => openPinDrawer(u)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-blue-800 dark:text-blue-300 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 rounded-md cursor-pointer disabled:opacity-50"
                                title="Reset 6-digit technician/staff PIN"
                              >
                                <KeyRound className="w-3 h-3" />
                                <span>Reset PIN</span>
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handlePasswordResetLink(u)}
                                className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md cursor-pointer disabled:opacity-50"
                                title="Trigger password reset / invite link"
                              >
                                <Mail className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleToggleUserStatus(u)}
                                className={`p-1.5 rounded-md cursor-pointer disabled:opacity-50 ${
                                  isSuspended
                                    ? 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                                    : 'text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                                }`}
                                title={isSuspended ? 'Re-enable user' : 'Disable user'}
                              >
                                {isSuspended ? (
                                  <UserCheck className="w-3.5 h-3.5" />
                                ) : (
                                  <UserX className="w-3.5 h-3.5" />
                                )}
                              </button>

                              <button
                                type="button"
                                disabled={isBusy || !u.authUid}
                                onClick={() => void handleForceLogout(u)}
                                className="p-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-md cursor-pointer disabled:opacity-40"
                                title="Force Logout / Revoke Sessions"
                              >
                                <LogOut className="w-3.5 h-3.5" />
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
        </div>
      ) : (
        /* Sub-Tab 2: Global Role Permission Matrices */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                <span>Global Default Role Permission Matrices</span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Configure baseline permissions for Admin, Supervisor, Technician, and Requester roles applied to new and existing tenants.
              </p>
            </div>
            {isLoadingRoles && <Loader2 className="w-4 h-4 animate-spin text-blue-600" />}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4">Role Template</th>
                  {ROLE_PERMISSION_LABELS.map((col) => (
                    <th key={col.key} className="py-2.5 px-2 text-center" title={col.label}>
                      {col.shortLabel}
                    </th>
                  ))}
                  <th className="py-2.5 px-4 text-right">Save</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {roleTemplates.map((tpl) => {
                  const isSaving = savingRoleId === tpl.id;
                  return (
                    <tr key={tpl.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 min-w-[200px]">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {tpl.displayName}{' '}
                          <span className="font-mono text-[10px] font-normal text-slate-400">
                            ({tpl.internalRole})
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {tpl.description}
                        </div>
                      </td>
                      {ROLE_PERMISSION_LABELS.map((col) => (
                        <td key={col.key} className="py-3 px-2 text-center">
                          <input
                            type="checkbox"
                            checked={Boolean(tpl.permissions[col.key])}
                            onChange={() => handleTogglePermission(tpl.id, col.key)}
                            className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                            aria-label={`${tpl.displayName} ${col.label}`}
                          />
                        </td>
                      ))}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => void handleSaveRoleTemplate(tpl)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer disabled:opacity-60"
                        >
                          {isSaving ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Save className="w-3.5 h-3.5" />
                          )}
                          <span>Save</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6-Digit PIN Reset Drawer */}
      <SlideOverDrawer
        isOpen={Boolean(pinTarget)}
        onClose={() => !isResettingPin && setPinTarget(null)}
        closeOnBackdropClick={!isResettingPin}
        closeOnEscape={!isResettingPin}
        size="md"
        ariaLabel="Reset User 6-Digit PIN"
      >
        {pinTarget && (
          <>
            <header className="px-5 py-4 bg-slate-900 text-white border-b border-slate-800 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono text-blue-300">SERVER-SIDE PIN RESET</div>
                <h2 className="text-base font-bold text-white">{pinTarget.name}</h2>
                <p className="text-xs text-slate-400">
                  {pinTarget.companyName} ({pinTarget.companyCode}) · @{pinTarget.username}
                </p>
              </div>
              <button
                type="button"
                disabled={isResettingPin}
                onClick={() => setPinTarget(null)}
                className="p-2 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            <div className="p-5 space-y-4 flex-1 overflow-y-auto">
              {completedPinReset ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-900 dark:text-emerald-200">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>New 6-Digit PIN Active &amp; Previous Sessions Revoked</span>
                    </div>
                    <div className="text-2xl font-black font-mono tracking-widest text-slate-900 dark:text-white">
                      {completedPinReset.pin}
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      Copy the handover message below now — PINs are hashed one-way and never stored in plaintext.
                    </p>
                  </div>

                  <pre className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] whitespace-pre-wrap font-mono text-slate-700 dark:text-slate-200">
                    {buildPinResetHandoverMessage({
                      companyName: completedPinReset.user.companyName,
                      companyCode: completedPinReset.user.companyCode,
                      memberName: completedPinReset.user.name,
                      username: completedPinReset.user.username,
                      newPin: completedPinReset.pin,
                    })}
                  </pre>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard
                          .writeText(
                            buildPinResetHandoverMessage({
                              companyName: completedPinReset.user.companyName,
                              companyCode: completedPinReset.user.companyCode,
                              memberName: completedPinReset.user.name,
                              username: completedPinReset.user.username,
                              newPin: completedPinReset.pin,
                            })
                          )
                          .catch(() => {});
                        setCopiedHandover(true);
                        setTimeout(() => setCopiedHandover(false), 2000);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                    >
                      {copiedHandover ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedHandover ? 'Copied Handover' : 'Copy Handover Message'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPinTarget(null)}
                      className="px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleConfirmPinReset} className="space-y-4">
                  {pinError && (
                    <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                      {pinError}
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      New 6-Digit Sign-In PIN
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={newPin}
                        onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        className="flex-1 px-3 py-2 text-base font-mono font-bold tracking-widest bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setNewPin(generateRandomSixDigitPin())}
                        className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg cursor-pointer"
                      >
                        <Shuffle className="w-3.5 h-3.5" />
                        <span>Random</span>
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setPinTarget(null)}
                      className="px-3.5 py-2 text-xs font-semibold text-slate-600 border border-slate-300 rounded-lg cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isResettingPin}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer disabled:opacity-60"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>{isResettingPin ? 'Resetting PIN…' : 'Confirm PIN Reset'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </>
        )}
      </SlideOverDrawer>
    </div>
  );
};
