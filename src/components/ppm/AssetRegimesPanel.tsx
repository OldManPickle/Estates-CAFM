import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  FileCheck2,
  PauseCircle,
  PlayCircle,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AssetItem,
  AssetPpmRegime,
  ChecklistTemplate,
  ContractorSupplier,
  PPMFrequency,
  SFG20Tier,
} from '../../types';
import {
  getAllChecklistTemplates,
  getChecklistTemplateById,
  suggestDefaultRegimesForAsset,
} from '../../data/sfg20ChecklistTemplates';
import { getRegimesForAsset } from '../../services/ppmRegimeService';

const FREQUENCY_OPTIONS: PPMFrequency[] = [
  'Daily',
  'Weekly',
  'Monthly',
  'Bi-Monthly',
  'Quarterly',
  'Semi-Annual',
  'Annual',
  '2-Year',
  '3-Year',
  '5-Year',
];

const TIER_OPTIONS: SFG20Tier[] = ['Statutory', 'Mandatory', 'Optimal', 'Discretionary'];

const SKILL_SET_OPTIONS: Array<import('../../types').Sfg20SkillSet> = [
  'Gas Safe',
  'Electrical / 18th Ed',
  'L8 Water Hygiene',
  'BAFE Fire',
  'LOLER / LEIA Lift',
  'F-Gas / HVAC',
  'Asbestos / H&S',
  'General / Caretaker',
];

interface AssetRegimesPanelProps {
  asset: AssetItem;
  regimes: AssetPpmRegime[];
  customChecklistTemplates?: ChecklistTemplate[];
  contractors?: ContractorSupplier[];
  orgId: string;
  canEdit?: boolean;
  onSaveRegime?: (regime: AssetPpmRegime) => Promise<void> | void;
  onDeleteRegime?: (regimeId: string) => Promise<void> | void;
  onCompleteRegime?: (asset: AssetItem, regime: AssetPpmRegime) => void;
  onSendPpmToContractor?: (asset: AssetItem, regime: AssetPpmRegime) => void;
}

const INPUT_CLASS =
  'w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-teal-600';

export const AssetRegimesPanel: React.FC<AssetRegimesPanelProps> = ({
  asset,
  regimes,
  customChecklistTemplates = [],
  contractors = [],
  orgId,
  canEdit = true,
  onSaveRegime,
  onDeleteRegime,
  onCompleteRegime,
  onSendPpmToContractor,
}) => {
  const assetRegimes = useMemo(() => getRegimesForAsset(regimes, asset.id), [regimes, asset.id]);
  const allTemplates = useMemo(
    () => getAllChecklistTemplates(customChecklistTemplates),
    [customChecklistTemplates]
  );

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [regimeName, setRegimeName] = useState('');
  const [sfg20ScheduleCode, setSfg20ScheduleCode] = useState('');
  const [sfg20Tier, setSfg20Tier] = useState<SFG20Tier>(asset.sfg20Tier || 'Statutory');
  const [sfg20SkillSet, setSfg20SkillSet] = useState<import('../../types').Sfg20SkillSet | ''>('');
  const [frequency, setFrequency] = useState<PPMFrequency>('Monthly');
  const [anchorMode, setAnchorMode] = useState<'from_completion' | 'fixed_schedule'>('fixed_schedule');
  const [nextDueDate, setNextDueDate] = useState(
    () => asset.nextDueDate && /^\d{4}-\d{2}-\d{2}$/.test(asset.nextDueDate)
      ? asset.nextDueDate
      : new Date().toISOString().slice(0, 10)
  );
  const [assignedTo, setAssignedTo] = useState(asset.assignedTo || 'In-House Estates');
  const [checklistTemplateId, setChecklistTemplateId] = useState('');
  const [requiresCertificate, setRequiresCertificate] = useState(asset.sfg20Tier === 'Statutory');
  const [estimatedHours, setEstimatedHours] = useState<number>(asset.estimatedHours || 1);
  const [saving, setSaving] = useState(false);

  const openNewForm = () => {
    setEditingId(null);
    setRegimeName('');
    setSfg20ScheduleCode(asset.sfg20Code || '');
    setSfg20Tier(asset.sfg20Tier || 'Statutory');
    setSfg20SkillSet('');
    setFrequency('Monthly');
    setAnchorMode('fixed_schedule');
    setNextDueDate(
      asset.nextDueDate && /^\d{4}-\d{2}-\d{2}$/.test(asset.nextDueDate)
        ? asset.nextDueDate
        : new Date().toISOString().slice(0, 10)
    );
    setAssignedTo(asset.assignedTo || 'In-House Estates');
    setChecklistTemplateId('');
    setRequiresCertificate(asset.sfg20Tier === 'Statutory');
    setEstimatedHours(1);
    setIsFormOpen(true);
  };

  const openEditForm = (reg: AssetPpmRegime) => {
    setEditingId(reg.id);
    setRegimeName(reg.regimeName);
    setSfg20ScheduleCode(reg.sfg20ScheduleCode || '');
    setSfg20Tier(reg.sfg20Tier);
    setSfg20SkillSet(reg.sfg20SkillSet || '');
    setFrequency(reg.frequency);
    setAnchorMode(reg.anchorMode);
    setNextDueDate(reg.nextDueDate);
    setAssignedTo(reg.assignedTo);
    setChecklistTemplateId(reg.checklistTemplateId || '');
    setRequiresCertificate(reg.requiresCertificate);
    setEstimatedHours(reg.estimatedHours);
    setIsFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveRegime || !regimeName.trim()) return;
    setSaving(true);
    try {
      const existing = editingId ? assetRegimes.find((r) => r.id === editingId) : undefined;
      const record: AssetPpmRegime = {
        ...(existing ? existing : {}),
        id:
          editingId ||
          `REG-${asset.id}-${Date.now().toString(36).toUpperCase()}`,
        orgId,
        assetId: asset.id,
        regimeName: regimeName.trim(),
        ...(sfg20ScheduleCode.trim() ? { sfg20ScheduleCode: sfg20ScheduleCode.trim() } : {}),
        sfg20Tier,
        ...(sfg20SkillSet ? { sfg20SkillSet } : {}),
        frequency,
        anchorMode,
        nextDueDate: nextDueDate || new Date().toISOString().slice(0, 10),
        ...(existing?.lastCompletedDate ? { lastCompletedDate: existing.lastCompletedDate } : {}),
        assignedTo: assignedTo.trim() || 'In-House Estates',
        ...(checklistTemplateId ? { checklistTemplateId } : {}),
        requiresCertificate,
        estimatedHours: Number(estimatedHours) || 1,
        active: existing ? existing.active : true,
        updatedAt: new Date().toISOString(),
      };
      await onSaveRegime(record);
      setIsFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateDefaults = async () => {
    if (!onSaveRegime) return;
    setSaving(true);
    try {
      const suggested = suggestDefaultRegimesForAsset(asset, orgId);
      for (const reg of suggested) {
        await onSaveRegime(reg);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (reg: AssetPpmRegime) => {
    if (!onSaveRegime) return;
    await onSaveRegime({
      ...reg,
      active: !reg.active,
      updatedAt: new Date().toISOString(),
    });
  };

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <CalendarClock className="w-4 h-4 text-orange-600 dark:text-orange-400" />
            <span>Multi-Frequency PPM Regimes &amp; SFG20 Checklists</span>
            <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
              ({assetRegimes.length})
            </span>
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Run overlapping frequencies on one asset (e.g. Weekly In-House + 6-Monthly Specialist
            Contractor) with pass/fail &amp; numeric SFG20 checklists.
          </p>
        </div>

        {canEdit && onSaveRegime && (
          <div className="flex items-center gap-2 flex-wrap">
            {assetRegimes.length === 0 && (
              <button
                type="button"
                disabled={saving}
                onClick={handleGenerateDefaults}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Create Default UK Regimes</span>
              </button>
            )}
            <button
              type="button"
              onClick={openNewForm}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Regime</span>
            </button>
          </div>
        )}
      </div>

      {/* Inline Add/Edit Regime Form */}
      {isFormOpen && (
        <form
          onSubmit={handleSave}
          className="p-4 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/40 dark:bg-teal-950/20 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 dark:text-white">
              {editingId ? 'Edit PPM Regime' : 'New Multi-Frequency PPM Regime'}
            </span>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Regime Name *
              </label>
              <input
                type="text"
                required
                maxLength={160}
                value={regimeName}
                onChange={(e) => setRegimeName(e.target.value)}
                placeholder="e.g. Weekly Call-Point Test / Annual CP15 Gas Service"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                SFG20 Task Checklist Template
              </label>
              <select
                value={checklistTemplateId}
                onChange={(e) => {
                  const id = e.target.value;
                  setChecklistTemplateId(id);
                  const tpl = getChecklistTemplateById(id, customChecklistTemplates);
                  if (tpl) {
                    if (!regimeName.trim()) setRegimeName(tpl.name);
                    if (!sfg20ScheduleCode.trim()) setSfg20ScheduleCode(tpl.sfg20ScheduleCode);
                    setFrequency(tpl.frequency);
                  }
                }}
                className={INPUT_CLASS}
              >
                <option value="">No checklist (notes only)</option>
                {allTemplates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    [{tpl.sfg20ScheduleCode}] {tpl.name} ({tpl.steps.length} steps)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Frequency *
              </label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as PPMFrequency)}
                className={INPUT_CLASS}
              >
                {FREQUENCY_OPTIONS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                SFG20 Tier
              </label>
              <select
                value={sfg20Tier}
                onChange={(e) => setSfg20Tier(e.target.value as SFG20Tier)}
                className={INPUT_CLASS}
              >
                {TIER_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                SFG20 Schedule #
              </label>
              <input
                type="text"
                maxLength={32}
                value={sfg20ScheduleCode}
                onChange={(e) => setSfg20ScheduleCode(e.target.value)}
                placeholder="e.g. 05-01, 55-01"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                SFG20 Skill Set
              </label>
              <select
                value={sfg20SkillSet}
                onChange={(e) =>
                  setSfg20SkillSet(e.target.value as import('../../types').Sfg20SkillSet | '')
                }
                className={INPUT_CLASS}
              >
                <option value="">Auto-infer from asset</option>
                {SKILL_SET_OPTIONS.map((sk) => (
                  <option key={sk} value={sk}>
                    {sk}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Next Due Date *
              </label>
              <input
                type="date"
                required
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Assigned Team / Contractor *
              </label>
              <input
                type="text"
                list="regime-assignee-suggestions"
                required
                maxLength={128}
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                placeholder="In-House Estates or Contractor"
                className={INPUT_CLASS}
              />
              <datalist id="regime-assignee-suggestions">
                <option value="In-House Estates" />
                {contractors.map((c) => (
                  <option key={c.id} value={c.companyName} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Date Roll-Forward Mode
              </label>
              <select
                value={anchorMode}
                onChange={(e) =>
                  setAnchorMode(e.target.value as 'from_completion' | 'fixed_schedule')
                }
                className={INPUT_CLASS}
              >
                <option value="fixed_schedule">Fixed Schedule (statutory anchor)</option>
                <option value="from_completion">From Completion Date (floating)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Est. Labour Hours
              </label>
              <input
                type="number"
                step="0.25"
                min="0"
                max="200"
                value={estimatedHours}
                onChange={(e) => setEstimatedHours(Number(e.target.value))}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={requiresCertificate}
                onChange={(e) => setRequiresCertificate(e.target.checked)}
                className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
              <span>Require uploaded PDF certificate on sign-off</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saving…' : editingId ? 'Update Regime' : 'Save Regime'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Existing Regimes List */}
      {assetRegimes.length === 0 ? (
        <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/30 text-xs text-slate-500 dark:text-slate-400">
          Using legacy single-frequency schedule ({asset.ppmFrequency || 'Unscheduled'} ·{' '}
          {asset.assignedTo || 'Unassigned'}). Add regimes above or click{' '}
          <strong>Create Default UK Regimes</strong> to run multiple overlapping SFG20 frequencies
          and checklists on this asset.
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
          {assetRegimes.map((reg) => {
            const tpl = getChecklistTemplateById(reg.checklistTemplateId, customChecklistTemplates);
            const isOverdue = reg.active && reg.nextDueDate && reg.nextDueDate < todayIso;

            return (
              <div
                key={reg.id}
                className={`p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs ${
                  reg.active ? '' : 'opacity-60'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center flex-wrap gap-1.5">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {reg.regimeName}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                      {reg.frequency}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                        reg.sfg20Tier === 'Statutory'
                          ? 'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300'
                          : reg.sfg20Tier === 'Mandatory'
                          ? 'bg-pink-100 dark:bg-pink-950/60 text-pink-800 dark:text-pink-300'
                          : reg.sfg20Tier === 'Optimal'
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                          : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                      }`}
                    >
                      {reg.sfg20Tier}
                      {reg.sfg20ScheduleCode ? ` · ${reg.sfg20ScheduleCode}` : ''}
                    </span>
                    {reg.sfg20SkillSet && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                        {reg.sfg20SkillSet}
                      </span>
                    )}
                    {reg.tailoredReason && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-[10px] font-semibold text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                        Tailored
                      </span>
                    )}
                    {!reg.active && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                        Paused
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Assigned: <strong className="text-slate-700 dark:text-slate-300">{reg.assignedTo}</strong></span>
                    <span>·</span>
                    <span className={isOverdue ? 'text-rose-600 dark:text-rose-400 font-semibold font-mono' : 'font-mono'}>
                      {isOverdue ? `Overdue ${reg.nextDueDate}` : `Due ${reg.nextDueDate}`}
                    </span>
                    {tpl && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-300 font-medium">
                          <ClipboardCheck className="w-3 h-3" />
                          <span>{tpl.steps.length}-step SFG20 Checklist</span>
                        </span>
                      </>
                    )}
                    {reg.requiresCertificate && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-medium">
                          <FileCheck2 className="w-3 h-3" />
                          <span>Cert Required</span>
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {reg.active && onSendPpmToContractor && (
                    <button
                      type="button"
                      onClick={() => onSendPpmToContractor(asset, reg)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300 hover:bg-teal-50 transition-colors cursor-pointer"
                      title="Send zero-login PPM Checklist & Certificate Magic Link to Contractor"
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      <span>Contractor Portal</span>
                    </button>
                  )}
                  {reg.active && onCompleteRegime && (
                    <button
                      type="button"
                      onClick={() => onCompleteRegime(asset, reg)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Run &amp; Sign Off</span>
                    </button>
                  )}
                  {canEdit && onSaveRegime && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditForm(reg)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        title="Edit regime"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(reg)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        title={reg.active ? 'Pause regime' : 'Resume regime'}
                      >
                        {reg.active ? (
                          <PauseCircle className="w-3.5 h-3.5" />
                        ) : (
                          <PlayCircle className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </>
                  )}
                  {canEdit && onDeleteRegime && (
                    <button
                      type="button"
                      onClick={() => onDeleteRegime(reg.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                      title="Delete regime"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
