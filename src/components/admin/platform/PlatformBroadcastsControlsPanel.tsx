import React, { useEffect, useState } from 'react';
import {
  Megaphone,
  Flag,
  ShieldAlert,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  X,
  Loader2,
  Save,
} from 'lucide-react';
import type {
  BroadcastSeverity,
  BroadcastTargetType,
  CompanyRecord,
  PlatformBroadcast,
  PlatformGlobalSettings,
  TenantFeatureFlags,
} from '../../../types';
import {
  DEFAULT_GLOBAL_SETTINGS,
  FEATURE_FLAG_CATALOG,
} from '../../../utils/platformAdminHelpers';
import {
  deletePlatformBroadcast,
  fetchPlatformBroadcasts,
  fetchPlatformGlobalSettings,
  savePlatformBroadcast,
  savePlatformGlobalSettings,
} from '../../../services/platformAdminService';

interface PlatformBroadcastsControlsPanelProps {
  companies: CompanyRecord[];
}

export const PlatformBroadcastsControlsPanel: React.FC<PlatformBroadcastsControlsPanelProps> = ({
  companies,
}) => {
  const [broadcasts, setBroadcasts] = useState<PlatformBroadcast[]>([]);
  const [settings, setSettings] = useState<PlatformGlobalSettings>(DEFAULT_GLOBAL_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // New Broadcast Form
  const [showNewForm, setShowNewForm] = useState(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [severity, setSeverity] = useState<BroadcastSeverity>('info');
  const [targetType, setTargetType] = useState<BroadcastTargetType>('all');
  const [targetTenantId, setTargetTenantId] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [savingBroadcast, setSavingBroadcast] = useState(false);

  // Guarded Maintenance Mode
  const [confirmMaintenanceToggle, setConfirmMaintenanceToggle] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setIsLoading(true);
    Promise.all([fetchPlatformBroadcasts(), fetchPlatformGlobalSettings()])
      .then(([bList, gSettings]) => {
        setBroadcasts(bList);
        setSettings(gSettings);
      })
      .catch((err) => {
        setNotice({
          type: 'error',
          message: err instanceof Error ? err.message : 'Unable to load broadcasts and controls.',
        });
      })
      .finally(() => setIsLoading(false));
  }, []);

  const handleCreateBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    if (targetType === 'specific_tenant' && !targetTenantId) {
      setNotice({ type: 'error', message: 'Please select a target tenant for this banner.' });
      return;
    }
    const targetCo = companies.find((c) => c.id === targetTenantId);
    setSavingBroadcast(true);
    setNotice(null);
    try {
      const saved = await savePlatformBroadcast(
        {
          id: '',
          title: title.trim(),
          message: message.trim(),
          severity,
          targetType,
          targetTenantId: targetType === 'specific_tenant' ? targetTenantId : null,
          targetTenantName: targetType === 'specific_tenant' ? targetCo?.name || targetTenantId : null,
          startsAt: startsAt ? new Date(startsAt).toISOString() : null,
          endsAt: endsAt ? new Date(endsAt).toISOString() : null,
          isActive: true,
          dismissible: severity !== 'critical',
          createdAt: '',
          updatedAt: '',
        },
        true
      );
      setBroadcasts((prev) => [saved, ...prev]);
      setTitle('');
      setMessage('');
      setStartsAt('');
      setEndsAt('');
      setShowNewForm(false);
      setNotice({ type: 'success', message: `Published broadcast banner "${saved.title}" (audited).` });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to publish broadcast banner.',
      });
    } finally {
      setSavingBroadcast(false);
    }
  };

  const handleToggleBroadcastActive = async (b: PlatformBroadcast) => {
    try {
      const saved = await savePlatformBroadcast({ ...b, isActive: !b.isActive }, false);
      setBroadcasts((prev) => prev.map((item) => (item.id === saved.id ? saved : item)));
      setNotice({
        type: 'success',
        message: `${saved.isActive ? 'Activated' : 'Paused'} broadcast "${saved.title}".`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not update broadcast.',
      });
    }
  };

  const handleDeleteBroadcast = async (b: PlatformBroadcast) => {
    try {
      await deletePlatformBroadcast(b);
      setBroadcasts((prev) => prev.filter((item) => item.id !== b.id));
      setNotice({ type: 'success', message: `Deleted broadcast "${b.title}" (audited).` });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not delete broadcast.',
      });
    }
  };

  const handleUpdateGlobalFlag = async (
    key: keyof TenantFeatureFlags,
    patch: { enabledGlobally?: boolean; canaryTenantId?: string | null }
  ) => {
    const prev = settings;
    const next: PlatformGlobalSettings = {
      ...settings,
      featureFlags: {
        ...settings.featureFlags,
        [key]: {
          ...settings.featureFlags[key],
          ...patch,
        },
      },
    };
    setSettings(next);
    setSavingSettings(true);
    setNotice(null);
    try {
      const saved = await savePlatformGlobalSettings(next, prev);
      setSettings(saved);
      setNotice({ type: 'success', message: `Updated global feature flag "${key}" (audited).` });
    } catch (err) {
      setSettings(prev);
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not save feature flag.',
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveMaintenanceSettings = async (toggleState?: boolean) => {
    const prev = settings;
    const next: PlatformGlobalSettings = {
      ...settings,
      maintenanceMode: typeof toggleState === 'boolean' ? toggleState : settings.maintenanceMode,
    };
    setSavingSettings(true);
    setNotice(null);
    try {
      const saved = await savePlatformGlobalSettings(next, prev);
      setSettings(saved);
      setConfirmMaintenanceToggle(false);
      setNotice({
        type: 'success',
        message: saved.maintenanceMode
          ? 'Read-Only Maintenance Mode is now ENABLED platform-wide (audited).'
          : 'Read-Only Maintenance Mode disabled — normal tenant writes restored (audited).',
      });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to save maintenance mode settings.',
      });
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div id="platform-broadcasts-controls-module" className="space-y-5">
      {notice && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs font-medium ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{notice.message}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)} className="p-1 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 1. System Broadcast Banners */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Megaphone className="w-4 h-4 text-blue-600" />
              <span>System Broadcast Banners</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Create and schedule targeted in-app announcements for All Users, Tenant Admins Only, or a Specific Tenant.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Broadcast Banner</span>
          </button>
        </div>

        {showNewForm && (
          <form
            onSubmit={handleCreateBroadcast}
            className="p-4 sm:p-5 bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Banner Title *
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Scheduled Maintenance Window — Sunday 02:00 UTC"
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Severity
                </label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as BroadcastSeverity)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
                >
                  <option value="info">Info (Blue)</option>
                  <option value="warning">Warning (Amber)</option>
                  <option value="critical">Critical (Red)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Announcement Message *
              </label>
              <textarea
                rows={2}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write a clear, concise message shown at the top of targeted workspaces..."
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Target Audience
                </label>
                <select
                  value={targetType}
                  onChange={(e) => setTargetType(e.target.value as BroadcastTargetType)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
                >
                  <option value="all">All Users</option>
                  <option value="tenant_admins">Tenant Admins Only</option>
                  <option value="specific_tenant">Specific Tenant</option>
                </select>
              </div>

              {targetType === 'specific_tenant' && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Select Tenant
                  </label>
                  <select
                    value={targetTenantId}
                    onChange={(e) => setTargetTenantId(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
                  >
                    <option value="">Choose organisation…</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Starts At (Optional)
                </label>
                <input
                  type="datetime-local"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Ends At (Optional)
                </label>
                <input
                  type="datetime-local"
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 border border-slate-300 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingBroadcast}
                className="px-4 py-1.5 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer disabled:opacity-60"
              >
                {savingBroadcast ? 'Publishing…' : 'Publish Broadcast'}
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {isLoading ? (
            <div className="p-8 text-center text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin inline mr-2 text-blue-600" />
              Loading broadcast banners…
            </div>
          ) : broadcasts.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No broadcast banners configured. Create one above to notify tenants in-app.
            </div>
          ) : (
            broadcasts.map((b) => (
              <div
                key={b.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                        b.severity === 'critical'
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : b.severity === 'warning'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-blue-50 text-blue-800 border-blue-200'
                      }`}
                    >
                      {b.severity}
                    </span>
                    <span className="font-bold text-xs text-slate-900 dark:text-white">
                      {b.title}
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {b.targetType === 'all'
                        ? 'All Users'
                        : b.targetType === 'tenant_admins'
                          ? 'Tenant Admins Only'
                          : `Tenant: ${b.targetTenantName || b.targetTenantId}`}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{b.message}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleToggleBroadcastActive(b)}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-md border cursor-pointer ${
                      b.isActive
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        : 'bg-slate-100 text-slate-600 border-slate-300'
                    }`}
                  >
                    {b.isActive ? 'Live' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteBroadcast(b)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md cursor-pointer"
                    title="Delete broadcast banner"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 2. Global Feature Flags & Single-Tenant Canary Rollout */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 shadow-2xs">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <Flag className="w-4 h-4 text-blue-600" />
            <span>Global Feature Flags &amp; Single-Tenant Canary Rollout</span>
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Toggle capabilities globally or enable a feature for one test tenant first before platform-wide release.
          </p>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {FEATURE_FLAG_CATALOG.map((flag) => {
            const cfg = settings.featureFlags[flag.key] || {
              enabledGlobally: flag.defaultEnabled,
              canaryTenantId: null,
            };
            return (
              <div
                key={flag.key}
                className="py-3 flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {flag.label}
                  </div>
                  <div className="text-[11px] text-slate-500">{flag.description}</div>
                </div>

                <div className="flex items-center gap-3 flex-wrap shrink-0">
                  <select
                    value={cfg.canaryTenantId || ''}
                    disabled={savingSettings || cfg.enabledGlobally}
                    onChange={(e) =>
                      void handleUpdateGlobalFlag(flag.key, {
                        canaryTenantId: e.target.value || null,
                      })
                    }
                    className="px-2.5 py-1 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg disabled:opacity-50"
                    title="Canary rollout to a single test tenant when disabled globally"
                  >
                    <option value="">No Canary Tenant</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        Canary: {c.name}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={cfg.enabledGlobally}
                    disabled={savingSettings}
                    onClick={() =>
                      void handleUpdateGlobalFlag(flag.key, {
                        enabledGlobally: !cfg.enabledGlobally,
                      })
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-full border transition cursor-pointer ${
                      cfg.enabledGlobally
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    <span>{cfg.enabledGlobally ? 'Global ON' : 'Global OFF'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Guarded Read-Only Maintenance Mode */}
      <div
        className={`rounded-xl border p-5 space-y-3 shadow-2xs ${
          settings.maintenanceMode
            ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <ShieldAlert
                className={`w-4 h-4 ${
                  settings.maintenanceMode ? 'text-rose-600' : 'text-amber-600'
                }`}
              />
              <span>Read-Only Maintenance Mode</span>
            </h3>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              Displays a persistent maintenance notice across all tenants and advises users the platform is in read-only mode during upgrades.
            </p>
          </div>

          {!confirmMaintenanceToggle ? (
            <button
              type="button"
              disabled={savingSettings}
              onClick={() => setConfirmMaintenanceToggle(true)}
              className={`px-3.5 py-2 text-xs font-bold rounded-lg transition cursor-pointer shrink-0 ${
                settings.maintenanceMode
                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                  : 'bg-rose-700 hover:bg-rose-800 text-white'
              }`}
            >
              {settings.maintenanceMode
                ? 'Disable Maintenance Mode'
                : 'Enable Read-Only Maintenance Mode'}
            </button>
          ) : (
            <div className="inline-flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmMaintenanceToggle(false)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 border border-slate-300 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingSettings}
                onClick={() => void handleSaveMaintenanceSettings(!settings.maintenanceMode)}
                className="px-3.5 py-1.5 text-xs font-bold text-white bg-rose-700 hover:bg-rose-800 rounded-lg cursor-pointer disabled:opacity-60"
              >
                {settings.maintenanceMode ? 'Confirm Disable' : 'Confirm Enable Maintenance'}
              </button>
            </div>
          )}
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
            Customizable User-Facing Maintenance Message
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              value={settings.maintenanceMessage}
              onChange={(e) =>
                setSettings((prev) => ({ ...prev, maintenanceMessage: e.target.value }))
              }
              className="flex-1 px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
            <button
              type="button"
              disabled={savingSettings}
              onClick={() => void handleSaveMaintenanceSettings()}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 rounded-lg cursor-pointer shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Message</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
