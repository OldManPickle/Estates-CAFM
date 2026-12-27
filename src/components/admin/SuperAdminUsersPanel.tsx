import React, { useMemo, useState } from 'react';
import {
  Search,
  KeyRound,
  LogOut,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Shuffle,
  X,
  Smartphone,
  Building2,
  Loader2,
  ArrowUpRight,
} from 'lucide-react';
import type { CompanyRecord } from '../../types';
import {
  buildPinResetHandoverMessage,
  generateRandomSixDigitPin,
  type PlatformUserRow,
} from '../../utils/superAdminHelpers';
import {
  forceSignOutUserAsSuperAdmin,
  resetUserPinAsSuperAdmin,
} from '../../services/superAdminService';
import { formatCompanyMemberRoleLabel } from '../../utils/userAuth';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';

interface SuperAdminUsersPanelProps {
  companies: CompanyRecord[];
  users: PlatformUserRow[];
  isLoading: boolean;
  onRefresh: () => void;
  onSwitchCompany: (companyId: string) => void;
}

export const SuperAdminUsersPanel: React.FC<SuperAdminUsersPanelProps> = ({
  companies,
  users,
  isLoading,
  onRefresh,
  onSwitchCompany,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [companyFilter, setCompanyFilter] = useState<string>('all');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusNotice, setStatusNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Reset PIN drawer state
  const [resetTarget, setResetTarget] = useState<PlatformUserRow | null>(null);
  const [newPin, setNewPin] = useState('');
  const [isResettingPin, setIsResettingPin] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [completedReset, setCompletedReset] = useState<{
    user: PlatformUserRow;
    pin: string;
  } | null>(null);
  const [copiedHandover, setCopiedHandover] = useState(false);

  // Force sign-out busy state
  const [signingOutUid, setSigningOutUid] = useState<string | null>(null);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (companyFilter !== 'all' && u.companyId !== companyFilter) return false;
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.companyName.toLowerCase().includes(q) ||
        u.companyCode.toLowerCase().includes(q) ||
        (u.jobTitle || '').toLowerCase().includes(q)
      );
    });
  }, [users, searchQuery, companyFilter, roleFilter]);

  const openResetDrawer = (userRow: PlatformUserRow) => {
    setResetTarget(userRow);
    setNewPin(generateRandomSixDigitPin());
    setResetError(null);
    setCompletedReset(null);
    setCopiedHandover(false);
  };

  const closeResetDrawer = () => {
    if (isResettingPin) return;
    setResetTarget(null);
    setNewPin('');
    setResetError(null);
    setCompletedReset(null);
  };

  const handleConfirmPinReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    if (!/^\d{6}$/.test(newPin)) {
      setResetError('Please enter a valid 6-digit numeric PIN.');
      return;
    }

    setIsResettingPin(true);
    setResetError(null);
    try {
      await resetUserPinAsSuperAdmin({
        companyId: resetTarget.companyId,
        memberId: resetTarget.id,
        newPin,
      });
      setCompletedReset({ user: resetTarget, pin: newPin });
      setStatusNotice({
        type: 'success',
        message: `Reset 6-digit PIN for ${resetTarget.name} (@${resetTarget.username} · ${resetTarget.companyName}) and signed out any previous devices.`,
      });
      onRefresh();
    } catch (err) {
      setResetError(err instanceof Error ? err.message : 'Unable to reset user PIN right now.');
    } finally {
      setIsResettingPin(false);
    }
  };

  const handleCopyHandover = async () => {
    if (!completedReset) return;
    const msg = buildPinResetHandoverMessage({
      companyName: completedReset.user.companyName,
      companyCode: completedReset.user.companyCode,
      memberName: completedReset.user.name,
      username: completedReset.user.username,
      newPin: completedReset.pin,
      appUrl: typeof window !== 'undefined' ? window.location.origin : 'https://estatescafm.com',
    });
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedHandover(true);
      window.setTimeout(() => setCopiedHandover(false), 2500);
    } catch {
      // ignore
    }
  };

  const handleForceSignOut = async (userRow: PlatformUserRow) => {
    if (!userRow.authUid) return;
    setSigningOutUid(userRow.authUid);
    setStatusNotice(null);
    try {
      await forceSignOutUserAsSuperAdmin({
        uid: userRow.authUid,
        companyId: userRow.companyId,
        memberName: userRow.name,
        username: userRow.username,
      });
      setStatusNotice({
        type: 'success',
        message: `Cleared active device session and revoked tokens for ${userRow.name} (${userRow.companyName}).`,
      });
      onRefresh();
    } catch (err) {
      setStatusNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to force sign-out user.',
      });
    } finally {
      setSigningOutUid(null);
    }
  };

  return (
    <div id="super-admin-global-users-panel" className="space-y-4">
      {/* Info Banner on Encrypted PINs */}
      <div className="px-4 py-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/70 flex items-start gap-2.5 text-xs text-blue-950 dark:text-blue-200">
        <ShieldCheck className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>GDPR-Safe PIN Support:</strong> Existing 6-digit PINs are one-way encrypted by Firebase Authentication and cannot be read back in plain text. If any user forgets their PIN, click{' '}
          <strong>Reset PIN</strong> below to issue a new 6-digit PIN immediately across any company and sign out older devices.
        </p>
      </div>

      {statusNotice && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs font-medium ${
            statusNotice.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{statusNotice.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search any user by name, handle, company, or code..."
            className="w-full pl-8 pr-7 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <select
          value={companyFilter}
          onChange={(e) => setCompanyFilter(e.target.value)}
          aria-label="Filter users by company"
          className="py-1.5 px-2.5 text-xs font-medium bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-600"
        >
          <option value="all">All Companies ({companies.length})</option>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.code})
            </option>
          ))}
        </select>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          aria-label="Filter users by role"
          className="py-1.5 px-2.5 text-xs font-medium bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-600"
        >
          <option value="all">All Roles</option>
          <option value="company_admin">Admin</option>
          <option value="manager">Manager</option>
          <option value="engineer">Engineer</option>
          <option value="standard">Standard User</option>
        </select>

        <span className="text-xs font-mono text-slate-500 tabular-nums ml-auto">
          {filteredUsers.length} of {users.length} users
        </span>
      </div>

      {/* Global Users Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4">User &amp; Handle</th>
                <th className="py-2.5 px-4">Company &amp; Code</th>
                <th className="py-2.5 px-4">Role</th>
                <th className="py-2.5 px-4">PIN &amp; Active Device</th>
                <th className="py-2.5 px-4 text-right">Support Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {isLoading && users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                      Loading users across all companies...
                    </span>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    No users match your filters.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isSigningOut = Boolean(u.authUid && signingOutUid === u.authUid);
                  return (
                    <tr
                      key={`${u.companyId}-${u.id}`}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-white">{u.name}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          @{u.username}
                          {u.jobTitle ? ` · ${u.jobTitle}` : ''}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onSwitchCompany(u.companyId)}
                          className="group text-left cursor-pointer"
                          title={`Switch to ${u.companyName}`}
                        >
                          <div className="font-semibold text-slate-800 dark:text-slate-200 group-hover:text-blue-700 dark:group-hover:text-blue-400 inline-flex items-center gap-1">
                            <Building2 className="w-3.5 h-3.5 text-slate-400" />
                            <span>{u.companyName}</span>
                            <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">
                            Code: {u.companyCode}
                          </div>
                        </button>
                      </td>

                      <td className="py-3 px-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                          {formatCompanyMemberRoleLabel(u.role as 'company_admin' | 'manager' | 'engineer' | 'standard')}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="space-y-1">
                          <div>
                            {u.hasPinConfigured ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                PIN Active
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                                <KeyRound className="w-3.5 h-3.5" />
                                PIN Not Set Yet
                              </span>
                            )}
                          </div>
                          {u.activeDeviceLabel && (
                            <div className="inline-flex items-center gap-1 text-[11px] text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 px-1.5 py-0.5 rounded border border-blue-200/80 dark:border-blue-800">
                              <Smartphone className="w-3 h-3" />
                              <span>{u.activeDeviceLabel}</span>
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openResetDrawer(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 transition cursor-pointer whitespace-nowrap"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>Reset PIN</span>
                          </button>

                          {u.authUid && (
                            <button
                              type="button"
                              disabled={isSigningOut}
                              onClick={() => void handleForceSignOut(u)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-700 border border-slate-300 dark:border-slate-700 transition cursor-pointer whitespace-nowrap disabled:opacity-50"
                              title="Force sign-out active device session immediately"
                            >
                              <LogOut className="w-3.5 h-3.5" />
                              <span>{isSigningOut ? 'Signing Out...' : 'Sign Out'}</span>
                            </button>
                          )}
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

      {/* Reset 6-Digit PIN Slide-Over Drawer */}
      <SlideOverDrawer
        isOpen={Boolean(resetTarget)}
        onClose={closeResetDrawer}
        closeOnBackdropClick={!isResettingPin}
        closeOnEscape={!isResettingPin}
        size="md"
        ariaLabel="Reset User 6-Digit PIN"
      >
        <header className="px-5 py-4 bg-slate-900 text-white border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-mono text-blue-300 font-semibold">
                SUPER ADMIN PIN RESET
              </div>
              <h3 className="text-sm font-bold text-white truncate">
                {resetTarget?.name} ({resetTarget?.companyName})
              </h3>
            </div>
          </div>
          <button
            type="button"
            disabled={isResettingPin}
            onClick={closeResetDrawer}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {completedReset ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2">
                <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-sm">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>6-Digit PIN Updated Immediately!</span>
                </div>
                <p className="text-xs text-emerald-900/90 dark:text-emerald-200 leading-relaxed">
                  <strong>{completedReset.user.name}</strong> can sign in straight away with the new PIN below. Any older device sessions have been signed out automatically, and this reset was logged in the company Change Log.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Company Code</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {completedReset.user.companyCode}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Sign-In Handle</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {completedReset.user.username}
                  </span>
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500">New 6-Digit PIN</span>
                  <span className="font-mono text-base font-extrabold tracking-widest text-blue-700 dark:text-blue-300 px-2.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800">
                    {completedReset.pin}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => void handleCopyHandover()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 transition cursor-pointer"
                >
                  {copiedHandover ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copied Reset Message</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Handover Message</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={closeResetDrawer}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : resetTarget ? (
            <form onSubmit={(e) => void handleConfirmPinReset(e)} className="space-y-4">
              {resetError && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200">
                  {resetError}
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1 text-xs">
                <div className="font-semibold text-slate-900 dark:text-white">
                  {resetTarget.name} (@{resetTarget.username})
                </div>
                <div className="text-slate-500">
                  {resetTarget.companyName} · Code:{' '}
                  <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                    {resetTarget.companyCode}
                  </span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="super-admin-new-pin-input"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    New 6-Digit PIN
                  </label>
                  <button
                    type="button"
                    onClick={() => setNewPin(generateRandomSixDigitPin())}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    <Shuffle className="w-3 h-3" />
                    <span>Generate Random PIN</span>
                  </button>
                </div>
                <input
                  id="super-admin-new-pin-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="6 numeric digits"
                  className="w-full px-3.5 py-2.5 text-base font-mono font-bold tracking-[0.3em] text-center bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                  required
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                  Saving this new PIN immediately updates Firebase Auth, ends any active device session for this user, and records an audit entry without storing the PIN in Firestore.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  disabled={isResettingPin}
                  onClick={closeResetDrawer}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isResettingPin || newPin.length !== 6}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition cursor-pointer disabled:opacity-50"
                >
                  {isResettingPin ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Updating PIN...</span>
                    </>
                  ) : (
                    <>
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Save New 6-Digit PIN</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : null}
        </div>
      </SlideOverDrawer>
    </div>
  );
};
