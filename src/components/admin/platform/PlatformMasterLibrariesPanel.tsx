import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Cpu,
  Plus,
  Edit3,
  Trash2,
  Bell,
  CheckCircle2,
  AlertTriangle,
  X,
  Loader2,
  Tag,
} from 'lucide-react';
import type {
  AssetBlueprintField,
  PlatformAssetBlueprint,
  PlatformPpmTemplate,
  PPMFrequency,
  SFG20Tier,
} from '../../../types';
import {
  bumpTemplateMinorVersion,
  DEFAULT_ASSET_BLUEPRINTS,
  DEFAULT_MASTER_PPM_TEMPLATES,
} from '../../../utils/platformAdminHelpers';
import {
  deleteAssetBlueprint,
  deleteMasterPpmTemplate,
  fetchAssetBlueprints,
  fetchMasterPpmTemplates,
  saveAssetBlueprint,
  saveMasterPpmTemplate,
} from '../../../services/platformAdminService';
import { SlideOverDrawer } from '../../shared/SlideOverDrawer';

const PPM_FREQUENCIES: PPMFrequency[] = [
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

export const PlatformMasterLibrariesPanel: React.FC = () => {
  const [subTab, setSubTab] = useState<'ppm' | 'blueprints'>('ppm');
  const [ppmTemplates, setPpmTemplates] = useState<PlatformPpmTemplate[]>(DEFAULT_MASTER_PPM_TEMPLATES);
  const [blueprints, setBlueprints] = useState<PlatformAssetBlueprint[]>(DEFAULT_ASSET_BLUEPRINTS);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // PPM Template Editor state
  const [editingTemplate, setEditingTemplate] = useState<PlatformPpmTemplate | null>(null);
  const [isNewTemplate, setIsNewTemplate] = useState(false);
  const [tplCode, setTplCode] = useState('');
  const [tplTitle, setTplTitle] = useState('');
  const [tplCategory, setTplCategory] = useState('Statutory Water (L8 / HSG274)');
  const [tplTier, setTplTier] = useState<SFG20Tier>('Statutory');
  const [tplFreq, setTplFreq] = useState<PPMFrequency>('Monthly');
  const [tplMinutes, setTplMinutes] = useState('45');
  const [tplChecklistText, setTplChecklistText] = useState('');
  const [tplNotes, setTplNotes] = useState('');
  const [bumpVersion, setBumpVersion] = useState(true);
  const [publishNotice, setPublishNotice] = useState(false);
  const [noticeSummary, setNoticeSummary] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Asset Blueprint Editor state
  const [editingBlueprint, setEditingBlueprint] = useState<PlatformAssetBlueprint | null>(null);
  const [bpName, setBpName] = useState('');
  const [bpCode, setBpCode] = useState('');
  const [bpSystem, setBpSystem] = useState('');
  const [bpSfg20, setBpSfg20] = useState('');
  const [bpTier, setBpTier] = useState<SFG20Tier>('Mandatory');
  const [bpLifespan, setBpLifespan] = useState('15');
  const [bpNotes, setBpNotes] = useState('');
  const [bpFields, setBpFields] = useState<AssetBlueprintField[]>([]);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [tpls, bps] = await Promise.all([fetchMasterPpmTemplates(), fetchAssetBlueprints()]);
      setPpmTemplates(tpls);
      setBlueprints(bps);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load master reference libraries.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const openNewTemplate = () => {
    setIsNewTemplate(true);
    setEditingTemplate({
      id: '',
      code: '',
      title: '',
      category: 'HVAC / SFG20',
      sfg20Tier: 'Mandatory',
      frequency: 'Quarterly',
      version: 'v1.0',
      estimatedMinutes: 60,
      checklistItems: [],
      isActive: true,
      createdAt: '',
      updatedAt: '',
    });
    setTplCode('');
    setTplTitle('');
    setTplCategory('HVAC / SFG20');
    setTplTier('Mandatory');
    setTplFreq('Quarterly');
    setTplMinutes('60');
    setTplChecklistText('');
    setTplNotes('');
    setBumpVersion(false);
    setPublishNotice(false);
    setNoticeSummary('');
  };

  const openEditTemplate = (tpl: PlatformPpmTemplate) => {
    setIsNewTemplate(false);
    setEditingTemplate(tpl);
    setTplCode(tpl.code);
    setTplTitle(tpl.title);
    setTplCategory(tpl.category);
    setTplTier(tpl.sfg20Tier);
    setTplFreq(tpl.frequency);
    setTplMinutes(String(tpl.estimatedMinutes || 60));
    setTplChecklistText(tpl.checklistItems.join('\n'));
    setTplNotes(tpl.regulatoryNotes || '');
    setBumpVersion(true);
    setPublishNotice(false);
    setNoticeSummary('');
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTemplate) return;
    const checklistItems = tplChecklistText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (!tplCode.trim() || !tplTitle.trim() || checklistItems.length === 0) {
      setNotice({
        type: 'error',
        message: 'Code, Title, and at least one checklist step are required.',
      });
      return;
    }

    const nextVersion = isNewTemplate
      ? 'v1.0'
      : bumpVersion
        ? bumpTemplateMinorVersion(editingTemplate.version)
        : editingTemplate.version;

    setIsSaving(true);
    setNotice(null);
    try {
      const saved = await saveMasterPpmTemplate(
        {
          ...editingTemplate,
          code: tplCode.trim().toUpperCase(),
          title: tplTitle.trim(),
          category: tplCategory.trim() || 'General Compliance',
          sfg20Tier: tplTier,
          frequency: tplFreq,
          version: nextVersion,
          estimatedMinutes: Math.max(5, Number(tplMinutes) || 30),
          checklistItems,
          regulatoryNotes: tplNotes.trim() || undefined,
        },
        {
          isNew: isNewTemplate,
          publishNotice,
          noticeSummary,
          previous: isNewTemplate ? null : editingTemplate,
        }
      );
      setPpmTemplates((prev) => {
        const exists = prev.some((t) => t.id === saved.id);
        return exists ? prev.map((t) => (t.id === saved.id ? saved : t)) : [saved, ...prev];
      });
      setEditingTemplate(null);
      setNotice({
        type: 'success',
        message: `Saved master template ${saved.code} (${saved.version})${
          publishNotice
            ? ' and published a "New Version Available" notice to tenants (existing schedules untouched).'
            : '.'
        }`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to save master PPM template.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteTemplate = async (tpl: PlatformPpmTemplate) => {
    try {
      await deleteMasterPpmTemplate(tpl);
      setPpmTemplates((prev) => prev.filter((t) => t.id !== tpl.id));
      setNotice({ type: 'success', message: `Removed master template ${tpl.code} (audited).` });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to delete template.',
      });
    }
  };

  const openNewBlueprint = () => {
    setEditingBlueprint({
      id: '',
      name: '',
      categoryCode: '',
      assetSystem: 'Mechanical',
      defaultSfg20Tier: 'Mandatory',
      expectedLifespanYears: 15,
      customFields: [],
      updatedAt: '',
    });
    setBpName('');
    setBpCode('');
    setBpSystem('Mechanical');
    setBpSfg20('');
    setBpTier('Mandatory');
    setBpLifespan('15');
    setBpNotes('');
    setBpFields([{ key: 'capacity', label: 'Rated Capacity', type: 'text', required: false }]);
  };

  const openEditBlueprint = (bp: PlatformAssetBlueprint) => {
    setEditingBlueprint(bp);
    setBpName(bp.name);
    setBpCode(bp.categoryCode);
    setBpSystem(bp.assetSystem);
    setBpSfg20(bp.defaultSfg20Code || '');
    setBpTier(bp.defaultSfg20Tier);
    setBpLifespan(String(bp.expectedLifespanYears));
    setBpNotes(bp.notes || '');
    setBpFields(bp.customFields.length > 0 ? [...bp.customFields] : []);
  };

  const handleSaveBlueprint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBlueprint || !bpName.trim() || !bpCode.trim()) return;
    setIsSaving(true);
    setNotice(null);
    try {
      const saved = await saveAssetBlueprint(
        {
          ...editingBlueprint,
          name: bpName.trim(),
          categoryCode: bpCode.trim().toUpperCase(),
          assetSystem: bpSystem.trim() || 'Mechanical',
          defaultSfg20Code: bpSfg20.trim() || undefined,
          defaultSfg20Tier: bpTier,
          expectedLifespanYears: Math.max(1, Number(bpLifespan) || 15),
          customFields: bpFields.filter((f) => f.key.trim() && f.label.trim()),
          notes: bpNotes.trim() || undefined,
        },
        editingBlueprint.id ? editingBlueprint : null
      );
      setBlueprints((prev) => {
        const exists = prev.some((b) => b.id === saved.id);
        return exists ? prev.map((b) => (b.id === saved.id ? saved : b)) : [saved, ...prev];
      });
      setEditingBlueprint(null);
      setNotice({
        type: 'success',
        message: `Saved Asset Category Blueprint "${saved.name}" (${saved.categoryCode}).`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to save asset blueprint.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteBlueprint = async (bp: PlatformAssetBlueprint) => {
    try {
      await deleteAssetBlueprint(bp);
      setBlueprints((prev) => prev.filter((b) => b.id !== bp.id));
      setNotice({ type: 'success', message: `Deleted Asset Blueprint "${bp.name}" (audited).` });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to delete blueprint.',
      });
    }
  };

  return (
    <div id="platform-master-libraries-module" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('ppm')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
              subTab === 'ppm'
                ? 'bg-slate-900 dark:bg-blue-700 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Master PPM &amp; Compliance Libraries ({ppmTemplates.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('blueprints')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
              subTab === 'blueprints'
                ? 'bg-slate-900 dark:bg-blue-700 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>Asset Category Blueprints ({blueprints.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={subTab === 'ppm' ? openNewTemplate : openNewBlueprint}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{subTab === 'ppm' ? 'New Master Template' : 'New Asset Blueprint'}</span>
        </button>
      </div>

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

      {subTab === 'ppm' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-4">Template &amp; Standard</th>
                  <th className="py-2.5 px-3">Tier / Frequency</th>
                  <th className="py-2.5 px-3">Version &amp; Alerts</th>
                  <th className="py-2.5 px-3">Steps</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {error ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-rose-700">
                      {error}
                    </td>
                  </tr>
                ) : isLoading ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      <Loader2 className="w-4 h-4 animate-spin inline mr-2 text-blue-600" />
                      Loading master PPM templates…
                    </td>
                  </tr>
                ) : ppmTemplates.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No master PPM templates yet. Click &quot;New Master Template&quot; to publish one.
                    </td>
                  </tr>
                ) : (
                  ppmTemplates.map((tpl) => (
                    <tr key={tpl.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                            {tpl.code}
                          </span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {tpl.title}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{tpl.category}</div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold border ${
                            tpl.sfg20Tier === 'Statutory'
                              ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300'
                              : 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300'
                          }`}
                        >
                          {tpl.sfg20Tier}
                        </span>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {tpl.frequency} · {tpl.estimatedMinutes}m
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-slate-800 dark:text-slate-200">
                          <Tag className="w-3 h-3 text-blue-600" />
                          {tpl.version}
                        </span>
                        {tpl.updateNoticePublishedAt && (
                          <div className="inline-flex items-center gap-1 ml-2 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[10px] font-semibold">
                            <Bell className="w-3 h-3" />
                            Notice Sent
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-300">
                        {tpl.checklistItems.length} checks
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditTemplate(tpl)}
                            className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md cursor-pointer"
                            title="Edit & Version Master Template"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteTemplate(tpl)}
                            className="p-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-md cursor-pointer"
                            title="Delete Template"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Asset Category Blueprints Table */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-4">Asset Class</th>
                  <th className="py-2.5 px-3">System &amp; SFG20</th>
                  <th className="py-2.5 px-3">Expected Lifespan</th>
                  <th className="py-2.5 px-3">Default Custom Fields</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {blueprints.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No asset category blueprints configured.
                    </td>
                  </tr>
                ) : (
                  blueprints.map((bp) => (
                    <tr key={bp.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                            {bp.categoryCode}
                          </span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {bp.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-slate-700 dark:text-slate-300">{bp.assetSystem}</div>
                        <div className="font-mono text-[10px] text-slate-500">
                          {bp.defaultSfg20Code ? `SFG20 ${bp.defaultSfg20Code} · ` : ''}
                          {bp.defaultSfg20Tier}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                        {bp.expectedLifespanYears} yrs
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap gap-1">
                          {bp.customFields.map((f) => (
                            <span
                              key={f.key}
                              className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px]"
                            >
                              {f.label}
                              {f.unit ? ` (${f.unit})` : ''}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditBlueprint(bp)}
                            className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteBlueprint(bp)}
                            className="p-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-md cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Master PPM Template SlideOverDrawer */}
      <SlideOverDrawer
        isOpen={Boolean(editingTemplate)}
        onClose={() => !isSaving && setEditingTemplate(null)}
        size="lg"
        ariaLabel="Edit Master PPM Template"
      >
        {editingTemplate && (
          <>
            <header className="px-5 py-4 bg-slate-900 text-white border-b border-slate-800 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-mono text-blue-300">
                  MASTER LIBRARY · {isNewTemplate ? 'NEW v1.0' : editingTemplate.version}
                </div>
                <h2 className="text-base font-bold">
                  {isNewTemplate ? 'Create Master PPM Template' : `Edit ${editingTemplate.code}`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingTemplate(null)}
                className="p-2 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </header>
            <form onSubmit={handleSaveTemplate} className="p-5 space-y-4 flex-1 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Standard / Template Code *
                  </label>
                  <input
                    required
                    value={tplCode}
                    onChange={(e) => setTplCode(e.target.value)}
                    placeholder="e.g., SFG20-05-01 or L8-TMV"
                    className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <input
                    value={tplCategory}
                    onChange={(e) => setTplCategory(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Template Title *
                </label>
                <input
                  required
                  value={tplTitle}
                  onChange={(e) => setTplTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    SFG20 Tier
                  </label>
                  <select
                    value={tplTier}
                    onChange={(e) => setTplTier(e.target.value as SFG20Tier)}
                    className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  >
                    <option value="Statutory">Statutory</option>
                    <option value="Mandatory">Mandatory</option>
                    <option value="Discretionary">Discretionary</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Frequency
                  </label>
                  <select
                    value={tplFreq}
                    onChange={(e) => setTplFreq(e.target.value as PPMFrequency)}
                    className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  >
                    {PPM_FREQUENCIES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Est. Minutes
                  </label>
                  <input
                    type="number"
                    min={5}
                    value={tplMinutes}
                    onChange={(e) => setTplMinutes(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Checklist Steps (one per line) *
                </label>
                <textarea
                  rows={5}
                  required
                  value={tplChecklistText}
                  onChange={(e) => setTplChecklistText(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Regulatory / Guidance Notes
                </label>
                <input
                  value={tplNotes}
                  onChange={(e) => setTplNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>

              {!isNewTemplate && (
                <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-2.5">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bumpVersion}
                      onChange={(e) => setBumpVersion(e.target.checked)}
                    />
                    <span>
                      Bump template version ({editingTemplate.version} →{' '}
                      {bumpTemplateMinorVersion(editingTemplate.version)})
                    </span>
                  </label>
                  <label className="flex items-start gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={publishNotice}
                      onChange={(e) => setPublishNotice(e.target.checked)}
                    />
                    <span>
                      Publish &quot;New Version Available&quot; alert to tenants using this library
                      (never silently overwrites active tenant schedules)
                    </span>
                  </label>
                  {publishNotice && (
                    <input
                      value={noticeSummary}
                      onChange={(e) => setNoticeSummary(e.target.value)}
                      placeholder="Short changelog note for tenants (e.g., Added 2026 HSG274 sentinel temp step)"
                      className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-amber-300 rounded-lg"
                    />
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingTemplate(null)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 border border-slate-300 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {isSaving ? 'Saving…' : 'Save Master Template'}
                </button>
              </div>
            </form>
          </>
        )}
      </SlideOverDrawer>

      {/* Asset Category Blueprint SlideOverDrawer */}
      <SlideOverDrawer
        isOpen={Boolean(editingBlueprint)}
        onClose={() => !isSaving && setEditingBlueprint(null)}
        size="lg"
        ariaLabel="Edit Asset Category Blueprint"
      >
        {editingBlueprint && (
          <>
            <header className="px-5 py-4 bg-slate-900 text-white border-b border-slate-800 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-mono text-blue-300">ASSET BLUEPRINT</div>
                <h2 className="text-base font-bold">
                  {editingBlueprint.id ? `Edit ${editingBlueprint.name}` : 'New Asset Blueprint'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingBlueprint(null)}
                className="p-2 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </header>
            <form onSubmit={handleSaveBlueprint} className="p-5 space-y-4 flex-1 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Asset Class Name *
                  </label>
                  <input
                    required
                    value={bpName}
                    onChange={(e) => setBpName(e.target.value)}
                    placeholder="e.g., Air Handling Unit (AHU)"
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Category Code *
                  </label>
                  <input
                    required
                    value={bpCode}
                    onChange={(e) => setBpCode(e.target.value)}
                    placeholder="e.g., AHU"
                    className="w-full px-3 py-2 text-xs font-mono uppercase bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    System
                  </label>
                  <input
                    value={bpSystem}
                    onChange={(e) => setBpSystem(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Default SFG20
                  </label>
                  <input
                    value={bpSfg20}
                    onChange={(e) => setBpSfg20(e.target.value)}
                    placeholder="03-01"
                    className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Lifespan (Yrs)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={bpLifespan}
                    onChange={(e) => setBpLifespan(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Default Custom Field Definitions
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setBpFields((prev) => [
                        ...prev,
                        { key: `field_${prev.length + 1}`, label: '', type: 'text' },
                      ])
                    }
                    className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    + Add Field
                  </button>
                </div>
                {bpFields.map((field, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      value={field.label}
                      onChange={(e) =>
                        setBpFields((prev) =>
                          prev.map((f, i) =>
                            i === idx
                              ? {
                                  ...f,
                                  label: e.target.value,
                                  key: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '_') || f.key,
                                }
                              : f
                          )
                        )
                      }
                      placeholder="Label (e.g. Output)"
                      className="col-span-5 px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md"
                    />
                    <select
                      value={field.type}
                      onChange={(e) =>
                        setBpFields((prev) =>
                          prev.map((f, i) => (i === idx ? { ...f, type: e.target.value as any } : f))
                        )
                      }
                      className="col-span-3 px-2 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md"
                    >
                      <option value="text">Text</option>
                      <option value="number">Number</option>
                      <option value="date">Date</option>
                      <option value="boolean">Yes/No</option>
                    </select>
                    <input
                      value={field.unit || ''}
                      onChange={(e) =>
                        setBpFields((prev) =>
                          prev.map((f, i) => (i === idx ? { ...f, unit: e.target.value } : f))
                        )
                      }
                      placeholder="Unit"
                      className="col-span-3 px-2 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md"
                    />
                    <button
                      type="button"
                      onClick={() => setBpFields((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-1 p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingBlueprint(null)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 border border-slate-300 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {isSaving ? 'Saving…' : 'Save Blueprint'}
                </button>
              </div>
            </form>
          </>
        )}
      </SlideOverDrawer>
    </div>
  );
};
