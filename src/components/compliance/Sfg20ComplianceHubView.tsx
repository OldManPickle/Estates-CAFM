import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  FileSpreadsheet,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  UploadCloud,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AssetItem,
  AssetPpmRegime,
  ComplianceDocument,
  ContractorSupplier,
  ManagedTeamMember,
  PPMFrequency,
  SFG20Tier,
  Sfg20SkillSet,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import {
  SAMPLE_BESA_SFG20_CSV,
  SFG20_FOUR_COLOUR_TIERS,
  SFG20_SKILL_SETS,
  SFG20_TIER_META_MAP,
  type BesaSfg20ImportedSchedule,
  type CompanySfg20LicenceMeta,
  type Sfg20ClosedLoopTrack,
  type Sfg20GovernanceRow,
  type Sfg20ToleranceStatus,
  buildSfg20ClosedLoopTracks,
  buildSfg20GovernanceSummary,
  buildSfg20LabourForecast,
  diffBesaImportAgainstRegimes,
  exportSfg20GovernanceAuditPdf,
  loadCompanySfg20LicenceMeta,
  parseBesaSfg20Csv,
  saveCompanySfg20LicenceMeta,
} from '../../utils/sfg20ComplianceEngine';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import { triggerBlobDownload } from '../../utils/simpleZip';

export type Sfg20HubSubTab = 'governance' | 'resources';

interface Sfg20ComplianceHubViewProps {
  assets: AssetItem[];
  ppmRegimes: AssetPpmRegime[];
  contractors: ContractorSupplier[];
  teamMembers?: ManagedTeamMember[];
  reactiveJobs?: ReactiveBreakdownJob[];
  documents?: ComplianceDocument[];
  activeCompanyId?: string;
  activeCompanyName: string;
  currentUserName?: string;
  canEdit?: boolean;
  initialSubTab?: Sfg20HubSubTab;
  onSubTabChange?: (tab: Sfg20HubSubTab) => void;
  onSaveRegime: (regime: AssetPpmRegime) => Promise<void> | void;
  onOpenAssetPassport?: (asset: AssetItem) => void;
  onOpenDocumentVault?: () => void;
  onRecordAuditNote?: (summary: string) => void;
}

const ALL_FREQUENCIES: PPMFrequency[] = [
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

type RegisterQuickFilter = 'all' | 'tailored' | 'statutory' | 'competency_gaps' | 'breached';

export const Sfg20ComplianceHubView: React.FC<Sfg20ComplianceHubViewProps> = ({
  assets,
  ppmRegimes,
  contractors,
  teamMembers = [],
  reactiveJobs = [],
  documents = [],
  activeCompanyId = 'default',
  activeCompanyName,
  currentUserName = 'Estates Director',
  canEdit = true,
  initialSubTab = 'governance',
  onSubTabChange,
  onSaveRegime,
  onOpenAssetPassport,
  onOpenDocumentVault,
  onRecordAuditNote,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<Sfg20HubSubTab>(initialSubTab);
  const switchSubTab = (tab: Sfg20HubSubTab) => {
    setActiveSubTab(tab);
    onSubTabChange?.(tab);
  };
  const [tierFilter, setTierFilter] = useState<SFG20Tier | 'all'>('all');
  const [toleranceFilter, setToleranceFilter] = useState<Sfg20ToleranceStatus | 'all'>('all');
  const [quickFilter, setQuickFilter] = useState<RegisterQuickFilter>('all');
  const [buildingFilter, setBuildingFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleRowsLimit, setVisibleRowsLimit] = useState(25);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // Tailoring & Risk-Assessment Drawer State
  const [tailoringRow, setTailoringRow] = useState<Sfg20GovernanceRow | null>(null);
  const [editTier, setEditTier] = useState<SFG20Tier>('Statutory');
  const [editSkillSet, setEditSkillSet] = useState<Sfg20SkillSet>('General / Caretaker');
  const [editFrequency, setEditFrequency] = useState<PPMFrequency>('Annual');
  const [editBaselineFrequency, setEditBaselineFrequency] = useState<PPMFrequency>('Annual');
  const [editTailoredReason, setEditTailoredReason] = useState('');
  const [editRiskAssessmentRef, setEditRiskAssessmentRef] = useState('');
  const [editApprovedBy, setEditApprovedBy] = useState(currentUserName);
  const [editReviewDate, setEditReviewDate] = useState('');
  const [tailorError, setTailorError] = useState<string | null>(null);
  const [isSavingTailor, setIsSavingTailor] = useState(false);

  // BESA SFG20 CSV Importer & Diff Drawer State
  const [isBesaDrawerOpen, setIsBesaDrawerOpen] = useState(false);
  const [licenceMeta, setLicenceMeta] = useState<CompanySfg20LicenceMeta>(() =>
    loadCompanySfg20LicenceMeta(activeCompanyId)
  );
  const [licenceInput, setLicenceInput] = useState(licenceMeta.licenceNumber);
  const [versionInput, setVersionInput] = useState(licenceMeta.besaVersion || 'SFG20 v2027.01');
  const [importedSchedules, setImportedSchedules] = useState<BesaSfg20ImportedSchedule[]>([]);
  const [selectedDiffIds, setSelectedDiffIds] = useState<Set<string>>(new Set());
  const [isApplyingBesa, setIsApplyingBesa] = useState(false);
  const csvFileInputRef = useRef<HTMLInputElement | null>(null);

  // Closed-Loop Statutory Re-Test & Certificate Sign-Off Drawer State
  const [retestTrack, setRetestTrack] = useState<Sfg20ClosedLoopTrack | null>(null);
  const [retestReadingNotes, setRetestReadingNotes] = useState('');
  const [retestSigner, setRetestSigner] = useState(currentUserName);
  const [isSavingRetest, setIsSavingRetest] = useState(false);

  useEffect(() => {
    setActiveSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    const loaded = loadCompanySfg20LicenceMeta(activeCompanyId);
    setLicenceMeta(loaded);
    setLicenceInput(loaded.licenceNumber);
    setVersionInput(loaded.besaVersion || 'SFG20 v2027.01');
  }, [activeCompanyId]);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 4500);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const buildings = useMemo(() => {
    const set = new Set<string>();
    assets.forEach((a) => {
      if (!a.isVirtualParent && a.building?.trim()) set.add(a.building.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [assets]);

  const scopedAssets = useMemo(() => {
    if (buildingFilter === 'all') return assets;
    return assets.filter((a) => (a.building || '').trim() === buildingFilter);
  }, [assets, buildingFilter]);

  const governance = useMemo(
    () =>
      buildSfg20GovernanceSummary({
        assets: scopedAssets,
        ppmRegimes,
        contractors,
        teamMembers,
        reactiveJobs,
      }),
    [scopedAssets, ppmRegimes, contractors, teamMembers, reactiveJobs]
  );

  const currentYear = new Date().getFullYear();
  const forecast = useMemo(
    () => buildSfg20LabourForecast(governance.rows, currentYear),
    [governance.rows, currentYear]
  );

  const closedLoopTracks = useMemo(
    () =>
      buildSfg20ClosedLoopTracks({
        assets: scopedAssets,
        ppmRegimes,
        reactiveJobs,
        documents,
      }),
    [scopedAssets, ppmRegimes, reactiveJobs, documents]
  );

  const besaDiffs = useMemo(
    () => diffBesaImportAgainstRegimes(importedSchedules, ppmRegimes, assets),
    [importedSchedules, ppmRegimes, assets]
  );

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return governance.rows.filter((row) => {
      if (tierFilter !== 'all' && row.regime.sfg20Tier !== tierFilter) return false;
      if (toleranceFilter !== 'all' && row.tolerance.status !== toleranceFilter) return false;
      if (quickFilter === 'tailored' && !row.isTailored) return false;
      if (quickFilter === 'statutory' && row.regime.sfg20Tier !== 'Statutory') return false;
      if (quickFilter === 'competency_gaps' && row.competency.isMatched) return false;
      if (
        quickFilter === 'breached' &&
        row.tolerance.status !== 'breached' &&
        row.tolerance.status !== 'remedial_open'
      ) {
        return false;
      }
      if (q) {
        const hay = [
          row.asset.assetCode,
          row.asset.assetDescription,
          row.asset.building,
          row.regime.regimeName,
          row.regime.sfg20ScheduleCode,
          row.skillSet,
          row.regime.assignedTo,
          row.regime.tailoredReason,
          row.regime.riskAssessmentRef,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [governance.rows, tierFilter, toleranceFilter, quickFilter, searchQuery]);

  useEffect(() => {
    setVisibleRowsLimit(25);
  }, [tierFilter, toleranceFilter, quickFilter, buildingFilter, searchQuery]);

  const openTailoringDrawer = (row: Sfg20GovernanceRow) => {
    setTailoringRow(row);
    setEditTier(row.regime.sfg20Tier);
    setEditSkillSet(row.skillSet);
    setEditFrequency(row.regime.frequency);
    setEditBaselineFrequency(row.baselineFrequency);
    setEditTailoredReason(row.regime.tailoredReason || '');
    setEditRiskAssessmentRef(row.regime.riskAssessmentRef || '');
    setEditApprovedBy(row.regime.tailoredApprovedBy || currentUserName);
    const defaultReview = new Date();
    defaultReview.setFullYear(defaultReview.getFullYear() + 1);
    setEditReviewDate(row.regime.tailoredReviewDate || defaultReview.toISOString().slice(0, 10));
    setTailorError(null);
  };

  const handleSaveTailoring = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tailoringRow) return;
    setTailorError(null);

    const isDeviating = editFrequency !== editBaselineFrequency;
    if (
      isDeviating &&
      (editTier === 'Statutory' || editTier === 'Mandatory') &&
      editTailoredReason.trim().length < 10
    ) {
      setTailorError(
        'SFG20 requires a documented risk-assessment justification (at least 10 characters) when deviating from baseline frequency on Red (Statutory) or Pink (Mandatory) regimes.'
      );
      return;
    }

    setIsSavingTailor(true);
    try {
      const isSynthetic = tailoringRow.regime.id.startsWith('asset-default-');
      const nowIso = new Date().toISOString();
      const updatedRegime: AssetPpmRegime = {
        ...tailoringRow.regime,
        id: isSynthetic
          ? `reg-${tailoringRow.asset.id}-${Date.now().toString(36)}`
          : tailoringRow.regime.id,
        orgId: tailoringRow.regime.orgId || activeCompanyId,
        sfg20Tier: editTier,
        sfg20SkillSet: editSkillSet,
        frequency: editFrequency,
        baselineFrequency: editBaselineFrequency,
        tailoredReason: isDeviating || editTailoredReason.trim() ? editTailoredReason.trim() : undefined,
        riskAssessmentRef: editRiskAssessmentRef.trim() || undefined,
        tailoredApprovedBy: isDeviating ? editApprovedBy.trim() || currentUserName : undefined,
        tailoredApprovedAt: isDeviating ? nowIso.slice(0, 10) : undefined,
        tailoredReviewDate: isDeviating && editReviewDate ? editReviewDate : undefined,
        updatedAt: nowIso,
      };
      await onSaveRegime(updatedRegime);
      onRecordAuditNote?.(
        `SFG20 regime updated for ${tailoringRow.asset.assetCode} (${updatedRegime.regimeName}): ${editTier}, ${editSkillSet}, ${editBaselineFrequency} → ${editFrequency}${
          isDeviating ? ` [Risk Ref: ${editRiskAssessmentRef || 'Logged'}]` : ''
        }`
      );
      setToastMessage(`Saved SFG20 governance settings for ${tailoringRow.asset.assetCode}.`);
      setTailoringRow(null);
    } catch (err) {
      setTailorError(err instanceof Error ? err.message : 'Unable to save SFG20 regime update.');
    } finally {
      setIsSavingTailor(false);
    }
  };

  const handleLoadBesaCsvText = (csvText: string) => {
    const parsed = parseBesaSfg20Csv(csvText, versionInput);
    setImportedSchedules(parsed);
    const diffs = diffBesaImportAgainstRegimes(parsed, ppmRegimes, assets);
    setSelectedDiffIds(new Set(diffs.map((d) => d.regime.id)));
  };

  const handleApplyBesaUpdates = async () => {
    const toApply = besaDiffs.filter((d) => selectedDiffIds.has(d.regime.id));
    setIsApplyingBesa(true);
    try {
      const nowIso = new Date().toISOString();
      for (const diff of toApply) {
        const updated: AssetPpmRegime = {
          ...diff.regime,
          sfg20Tier: diff.imported.tier,
          sfg20SkillSet: diff.imported.skillSet,
          baselineFrequency: diff.imported.frequency,
          frequency: diff.regime.tailoredReason ? diff.regime.frequency : diff.imported.frequency,
          estimatedHours: diff.imported.estimatedHours,
          besaScheduleVersion: diff.imported.version || versionInput,
          updatedAt: nowIso,
        };
        await onSaveRegime(updated);
      }
      const nextMeta: CompanySfg20LicenceMeta = {
        licenceNumber: licenceInput.trim(),
        besaVersion: versionInput.trim() || 'SFG20 v2027.01',
        lastSyncedAt: nowIso.slice(0, 10),
        importedRowCount: importedSchedules.length,
      };
      setLicenceMeta(nextMeta);
      saveCompanySfg20LicenceMeta(activeCompanyId, nextMeta);
      onRecordAuditNote?.(
        `Applied BESA SFG20 schedule sync (${nextMeta.besaVersion}) across ${toApply.length} regime(s).`
      );
      setToastMessage(
        `Applied BESA ${nextMeta.besaVersion} updates to ${toApply.length} active regime${
          toApply.length === 1 ? '' : 's'
        }.`
      );
      setIsBesaDrawerOpen(false);
    } finally {
      setIsApplyingBesa(false);
    }
  };

  const handleCompleteRetestSignOff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!retestTrack) return;
    setIsSavingRetest(true);
    try {
      const nowIso = new Date().toISOString();
      const baseRegime: AssetPpmRegime = retestTrack.regime || {
        id: `reg-retest-${retestTrack.asset.id}-${Date.now().toString(36)}`,
        orgId: activeCompanyId,
        assetId: retestTrack.asset.id,
        regimeName: `${retestTrack.asset.ppmFrequency || 'Annual'} ${
          retestTrack.asset.assetSystem || 'Statutory'
        } PPM`,
        sfg20ScheduleCode: retestTrack.sfg20Code,
        sfg20Tier: retestTrack.sfg20Tier,
        frequency: retestTrack.asset.ppmFrequency || 'Annual',
        anchorMode: 'fixed_schedule',
        nextDueDate: retestTrack.asset.nextDueDate || nowIso.slice(0, 10),
        assignedTo: retestTrack.asset.assignedTo || 'In-House Estates',
        requiresCertificate: retestTrack.sfg20Tier === 'Statutory',
        estimatedHours: 2,
        active: true,
        updatedAt: nowIso,
      };
      await onSaveRegime({
        ...baseRegime,
        closedLoopStatus: 'compliant',
        retestPassedAt: nowIso,
        retestPassedBy: retestSigner.trim() || currentUserName,
        retestNotes:
          retestReadingNotes.trim() || 'Post-remedial statutory re-test passed and verified.',
        certificateHoldUntil: undefined,
        updatedAt: nowIso,
      });
      onRecordAuditNote?.(
        `Closed-loop SFG20 statutory re-test signed off for ${retestTrack.asset.assetCode} by ${
          retestSigner.trim() || currentUserName
        }.`
      );
      setToastMessage(`Cleared closed-loop SFG20 hold for ${retestTrack.asset.assetCode}.`);
      setRetestTrack(null);
      setRetestReadingNotes('');
    } finally {
      setIsSavingRetest(false);
    }
  };

  const handleExportAuditPdf = async () => {
    setIsExportingPdf(true);
    try {
      await exportSfg20GovernanceAuditPdf({
        companyName: activeCompanyName,
        governance,
        forecast,
        licenceMeta,
      });
      setToastMessage('Exported SFG20 Compliance Governance & Tailoring Audit Pack PDF.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const maxMonthlyHours = Math.max(
    1,
    ...forecast.monthly.map((m) => m.totalHours)
  );
  const maxSkillHours = Math.max(1, ...forecast.bySkill.map((s) => s.annualHours));

  return (
    <div className="space-y-4">
      {toastMessage && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-medium flex items-center justify-between gap-3 border border-slate-800 dark:border-slate-700"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-white text-[11px] font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Executive Header */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
            <span>
              {activeCompanyName} · {licenceMeta.besaVersion}
              {licenceMeta.licenceNumber ? ` · Licence ${licenceMeta.licenceNumber}` : ''}
            </span>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[#111827] dark:text-white mt-0.5">
            SFG20 Compliance Governance, Tailoring &amp; Resource Hub
          </h1>
          <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5 max-w-2xl">
            Official 4-colour SFG20 criticality (Red / Pink / Amber / Green), tolerance windows,
            risk-justified regime tailoring, BESA schedule diff imports, annual man-hour planning,
            and closed-loop statutory sign-off.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            id="sfg20-open-besa-import-btn"
            onClick={() => setIsBesaDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 transition-colors cursor-pointer"
          >
            <UploadCloud className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
            <span>Import BESA SFG20 CSV</span>
          </button>

          <button
            type="button"
            id="sfg20-export-audit-pdf-btn"
            disabled={isExportingPdf}
            onClick={handleExportAuditPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#111827] dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExportingPdf ? 'Exporting…' : 'Export SFG20 Audit Pack'}</span>
          </button>
        </div>
      </div>

      {/* Sub-Tab & Building Switcher Bar */}
      <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
        <div
          role="tablist"
          aria-label="SFG20 Governance sections"
          className="inline-flex items-center rounded-lg bg-[#F3F4F6] dark:bg-slate-950 p-1 border border-[#E5E7EB] dark:border-slate-800"
        >
          <button
            type="button"
            role="tab"
            id="sfg20-tab-governance"
            aria-selected={activeSubTab === 'governance'}
            onClick={() => switchSubTab('governance')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeSubTab === 'governance'
                ? 'bg-white dark:bg-slate-800 text-[#111827] dark:text-white shadow-xs'
                : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-slate-200'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Governance &amp; Tailoring</span>
          </button>

          <button
            type="button"
            role="tab"
            id="sfg20-tab-resources"
            aria-selected={activeSubTab === 'resources'}
            onClick={() => switchSubTab('resources')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeSubTab === 'resources'
                ? 'bg-white dark:bg-slate-800 text-[#111827] dark:text-white shadow-xs'
                : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-slate-200'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Resource Planner &amp; Closed-Loop Sign-Off</span>
            {closedLoopTracks.filter((t) => t.status !== 'compliant').length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 tabular-nums">
                {closedLoopTracks.filter((t) => t.status !== 'compliant').length}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {buildings.length > 0 && (
            <select
              aria-label="Filter SFG20 Hub by building"
              value={buildingFilter}
              onChange={(e) => setBuildingFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 rounded-lg text-[#111827] dark:text-slate-200"
            >
              <option value="all">All Buildings ({buildings.length})</option>
              {buildings.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* =====================================================================
          SUB-TAB 1: SFG20 4-COLOUR GOVERNANCE, TOLERANCE & TAILORING REGISTER
      ====================================================================== */}
      {activeSubTab === 'governance' && (
        <div className="space-y-4">
          {/* 4-Colour SFG20 Criticality KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {governance.tierKpis.map((kpi) => {
              const isSelected = tierFilter === kpi.tier;
              return (
                <button
                  key={kpi.tier}
                  type="button"
                  onClick={() => setTierFilter(isSelected ? 'all' : kpi.tier)}
                  className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-white dark:bg-slate-900 border-[#111827] dark:border-teal-400 ring-2 ring-slate-900/10'
                      : 'bg-white dark:bg-slate-900 border-[#E5E7EB] dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111827] dark:text-slate-200">
                    <span className={`w-2.5 h-2.5 rounded-full ${kpi.meta.dotClass}`} />
                    <span>{kpi.meta.label}</span>
                  </div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-[#111827] dark:text-white mt-1.5">
                    {kpi.compliancePct}%
                  </div>
                  <div className="text-[11px] text-[#6B7280] dark:text-slate-400 mt-0.5">
                    {kpi.totalRegimes} regime{kpi.totalRegimes === 1 ? '' : 's'}
                    {kpi.tailoredCount > 0 ? ` · ${kpi.tailoredCount} tailored` : ''}
                    {kpi.breachedCount > 0 ? (
                      <span className="text-rose-600 dark:text-rose-400 font-semibold">
                        {' '}
                        · {kpi.breachedCount} breached
                      </span>
                    ) : (
                      ' · On track'
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* SFG20 Tolerance Window Summary Strip */}
          <div className="px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              {(
                [
                  {
                    status: 'on_time' as const,
                    label: 'On Time',
                    count: governance.toleranceCounts.onTime,
                    dot: 'bg-emerald-600',
                  },
                  {
                    status: 'within_tolerance' as const,
                    label: 'Within SFG20 Tolerance (±7d/14d/30d)',
                    count: governance.toleranceCounts.withinTolerance,
                    dot: 'bg-indigo-600',
                  },
                  {
                    status: 'breached' as const,
                    label: 'Breached Statutory SLA',
                    count: governance.toleranceCounts.breached,
                    dot: 'bg-rose-600',
                  },
                  {
                    status: 'remedial_open' as const,
                    label: 'Open Remedials / Cert Hold',
                    count: governance.toleranceCounts.remedialOpen,
                    dot: 'bg-amber-500',
                  },
                ]
              ).map((item) => {
                const active = toleranceFilter === item.status;
                return (
                  <button
                    key={item.status}
                    type="button"
                    onClick={() => setToleranceFilter(active ? 'all' : item.status)}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 dark:bg-teal-600 text-white font-semibold'
                        : 'text-[#111827] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${active ? 'bg-white' : item.dot}`} />
                    <span>{item.label}:</span>
                    <span className="font-mono font-bold tabular-nums">{item.count}</span>
                  </button>
                );
              })}
            </div>

            {(tierFilter !== 'all' || toleranceFilter !== 'all' || quickFilter !== 'all' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setTierFilter('all');
                  setToleranceFilter('all');
                  setQuickFilter('all');
                  setSearchQuery('');
                }}
                className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>

          {/* SFG20 Regime Tailoring & Deviation Register */}
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 overflow-hidden">
            <div className="p-4 border-b border-[#E5E7EB] dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#111827] dark:text-white">
                  SFG20 Regime Tailoring &amp; Deviation Register
                </h2>
                <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                  {filteredRows.length} of {governance.rows.length} active regimes ·{' '}
                  {governance.tailoredCount} tailored · {governance.competencyGapCount} competency{' '}
                  {governance.competencyGapCount === 1 ? 'warning' : 'warnings'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-52">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search asset, code, skill…"
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 rounded-lg text-[#111827] dark:text-slate-100 outline-none focus:border-slate-400"
                  />
                </div>

                {(
                  [
                    { id: 'all', label: 'All Regimes' },
                    { id: 'tailored', label: `Tailored (${governance.tailoredCount})` },
                    { id: 'statutory', label: 'Statutory Red' },
                    { id: 'competency_gaps', label: `Skill Gaps (${governance.competencyGapCount})` },
                    { id: 'breached', label: 'Breached / Hold' },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setQuickFilter(pill.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      quickFilter === pill.id
                        ? 'bg-[#111827] dark:bg-teal-600 text-white'
                        : 'bg-[#F3F4F6] dark:bg-slate-800 text-[#6B7280] dark:text-slate-300 hover:text-[#111827]'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredRows.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <ShieldCheck className="w-8 h-8 text-emerald-600 mx-auto" />
                <div className="text-sm font-semibold text-[#111827] dark:text-white">
                  No SFG20 regimes match your current filters
                </div>
                <p className="text-xs text-[#6B7280] dark:text-slate-400">
                  Clear your filter pills or search query to inspect all active regimes.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8F9FA] dark:bg-slate-950/70 border-b border-[#E5E7EB] dark:border-slate-800 text-[10px] uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold">Asset &amp; SFG20 Code</th>
                      <th className="px-2.5 py-2.5 font-semibold">SFG20 Tier</th>
                      <th className="px-2.5 py-2.5 font-semibold">Baseline vs Tailored</th>
                      <th className="px-2.5 py-2.5 font-semibold">Skill &amp; Assignee</th>
                      <th className="px-2.5 py-2.5 font-semibold">Risk Justification</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredRows.slice(0, visibleRowsLimit).map((row) => {
                      const tierMeta = SFG20_TIER_META_MAP[row.regime.sfg20Tier];
                      return (
                        <tr
                          key={row.regime.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="px-3 py-3 max-w-[205px]">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[#111827] dark:text-slate-200">
                                {row.regime.sfg20ScheduleCode || row.asset.sfg20Code || 'SFG20'}
                              </span>
                              {onOpenAssetPassport ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenAssetPassport(row.asset)}
                                  className="font-mono font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                                >
                                  {row.asset.assetCode}
                                </button>
                              ) : (
                                <span className="font-mono font-semibold text-[#111827] dark:text-slate-100">
                                  {row.asset.assetCode}
                                </span>
                              )}
                            </div>
                            <div className="font-semibold text-[#111827] dark:text-white truncate mt-0.5">
                              {row.regime.regimeName}
                            </div>
                            <div className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate">
                              {row.asset.building || 'Campus'} · Next due {row.regime.nextDueDate}
                            </div>
                          </td>

                          <td className="px-2.5 py-3 max-w-[165px]">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${tierMeta.badgeClass}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${tierMeta.dotClass}`} />
                              <span>{tierMeta.label}</span>
                            </span>
                            <div className="mt-1 leading-snug">
                              <span
                                className={`text-[10px] font-semibold ${
                                  row.tolerance.status === 'breached'
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : row.tolerance.status === 'remedial_open'
                                    ? 'text-amber-700 dark:text-amber-400'
                                    : row.tolerance.status === 'within_tolerance'
                                    ? 'text-indigo-700 dark:text-indigo-400'
                                    : 'text-emerald-700 dark:text-emerald-400'
                                }`}
                              >
                                {row.tolerance.label}
                              </span>
                            </div>
                          </td>

                          <td className="px-2.5 py-3 max-w-[160px]">
                            <div className="flex items-center flex-wrap gap-1 font-semibold text-[#111827] dark:text-white">
                              <span>{row.baselineFrequency}</span>
                              <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                              <span>{row.regime.frequency}</span>
                              {row.isTailored && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                                  Tailored
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#6B7280] dark:text-slate-400 mt-0.5">
                              {row.isTailored ? 'Risk-assessed deviation' : 'Standard SFG20 baseline'}
                            </div>
                          </td>

                          <td className="px-2.5 py-3 max-w-[165px]">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F3F4F6] dark:bg-slate-800 text-[11px] font-semibold text-[#111827] dark:text-slate-200 whitespace-nowrap">
                              <Wrench className="w-3 h-3 text-slate-500 shrink-0" />
                              <span>{row.skillSet}</span>
                            </span>
                            <div className="text-[11px] text-[#6B7280] dark:text-slate-400 mt-0.5 truncate">
                              {row.regime.assignedTo}
                            </div>
                            {!row.competency.isMatched && (
                              <div className="text-[10px] font-semibold text-amber-700 dark:text-amber-400 inline-flex items-center gap-1 mt-0.5 max-w-full">
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                <span className="truncate">
                                  {row.competency.warningMessage}
                                </span>
                              </div>
                            )}
                          </td>

                          <td className="px-2.5 py-3 max-w-[175px]">
                            {row.isTailored ? (
                              <div className="space-y-0.5">
                                <div className="text-[#111827] dark:text-slate-200 font-medium line-clamp-2">
                                  {row.regime.tailoredReason || 'Tailored schedule approved'}
                                </div>
                                <div className="text-[10px] text-[#6B7280] dark:text-slate-400 truncate">
                                  {row.regime.riskAssessmentRef ? `Ref ${row.regime.riskAssessmentRef} · ` : ''}
                                  {row.regime.tailoredApprovedBy || 'Estates Director'}
                                </div>
                              </div>
                            ) : (
                              <span className="text-[#6B7280] dark:text-slate-400">
                                Standard baseline · {row.regime.besaScheduleVersion || licenceMeta.besaVersion}
                              </span>
                            )}
                          </td>

                          <td className="px-3 py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              disabled={!canEdit}
                              onClick={() => openTailoringDrawer(row)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <span>Tailor / Review</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {filteredRows.length > 0 && (
              <LoadMoreBar
                shownCount={Math.min(visibleRowsLimit, filteredRows.length)}
                totalCount={filteredRows.length}
                itemLabel="SFG20 regimes"
                stepSize={25}
                onLoadMore={() => setVisibleRowsLimit((p) => p + 25)}
                onShowAll={() => setVisibleRowsLimit(filteredRows.length)}
              />
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 2: SFG20 RESOURCE PLANNER & CLOSED-LOOP STATUTORY SIGN-OFF
      ====================================================================== */}
      {activeSubTab === 'resources' && (
        <div className="space-y-4">
          {/* Top Card: 12-Month SFG20 Labour Forecast & Competency Meters */}
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-5 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#111827] dark:text-white">
                  SFG20 Annual Labour Hours &amp; Competency Forecast ({forecast.year})
                </h2>
                <p className="text-xs text-[#6B7280] dark:text-slate-400">
                  Projected monthly preventative workload split across In-House Engineers vs
                  Specialist Contractors by SFG20 skill set.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div className="px-3 py-1.5 rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-800">
                  <span className="text-[#6B7280] dark:text-slate-400">Annual Total: </span>
                  <span className="font-mono font-bold text-[#111827] dark:text-white">
                    {forecast.totalAnnualHours} hrs
                  </span>
                </div>
                <div className="px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-blue-800 dark:text-blue-300 font-semibold">
                  In-House: {forecast.totalInHouseHours}h
                </div>
                <div className="px-3 py-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-900 text-teal-800 dark:text-teal-300 font-semibold">
                  Contractors: {forecast.totalContractorHours}h
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
              {/* Left 7 Cols: 12-Month Stacked Bar Chart */}
              <div className="lg:col-span-7 space-y-3">
                <div className="h-56 px-2 pt-4 pb-1 rounded-xl bg-[#F8F9FA] dark:bg-slate-950/60 border border-[#E5E7EB] dark:border-slate-800 flex items-end justify-between gap-2">
                  {forecast.monthly.map((m) => {
                    const inHousePct = Math.round((m.inHouseHours / maxMonthlyHours) * 100);
                    const contractorPct = Math.round((m.contractorHours / maxMonthlyHours) * 100);
                    const isPeak = m.monthLabel === forecast.peakMonth.monthLabel && m.totalHours > 0;
                    return (
                      <div
                        key={m.monthLabel}
                        className="flex-1 h-full flex flex-col items-center justify-end gap-1 group"
                        title={`${m.monthLabel}: ${m.totalHours}h total (${m.inHouseHours}h In-House · ${m.contractorHours}h Contractor)`}
                      >
                        <div className="text-[10px] font-mono tabular-nums text-[#6B7280] dark:text-slate-400">
                          {m.totalHours > 0 ? `${Math.round(m.totalHours)}h` : ''}
                        </div>
                        <div className="w-full max-w-[30px] flex-1 flex flex-col justify-end rounded-t-md overflow-hidden">
                          {m.contractorHours > 0 && (
                            <div
                              style={{ height: `${Math.max(4, contractorPct)}%` }}
                              className="w-full bg-teal-500 dark:bg-teal-400 transition-all"
                            />
                          )}
                          {m.inHouseHours > 0 && (
                            <div
                              style={{ height: `${Math.max(4, inHousePct)}%` }}
                              className="w-full bg-blue-600 dark:bg-blue-500 transition-all"
                            />
                          )}
                        </div>
                        <div
                          className={`text-[11px] font-semibold ${
                            isPeak
                              ? 'text-[#111827] dark:text-white underline decoration-teal-500'
                              : 'text-[#6B7280] dark:text-slate-400'
                          }`}
                        >
                          {m.monthLabel}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#6B7280] dark:text-slate-400">
                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-blue-600" />
                      <span>In-House Engineer Hours</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-teal-500" />
                      <span>Specialist Contractor Hours</span>
                    </span>
                  </div>
                  <span>
                    Peak Month: <strong className="text-[#111827] dark:text-white">{forecast.peakMonth.monthLabel}</strong> ({forecast.peakMonth.totalHours} hrs)
                  </span>
                </div>
              </div>

              {/* Right 5 Cols: SFG20 Skill-Set Capacity Meters */}
              <div className="lg:col-span-5 space-y-3">
                <div className="space-y-2.5">
                  {forecast.bySkill.slice(0, 6).map((skill) => {
                    const widthPct = Math.max(8, Math.round((skill.annualHours / maxSkillHours) * 100));
                    return (
                      <div key={skill.skillSet} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#111827] dark:text-slate-100 truncate">
                            {skill.skillSet}
                            <span className="font-normal text-[#6B7280] dark:text-slate-400">
                              {' '}
                              · {skill.deliveryMixLabel}
                            </span>
                          </span>
                          <span className="font-mono font-bold tabular-nums text-[#111827] dark:text-white shrink-0 ml-2">
                            {skill.annualHours} hrs
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            style={{ width: `${widthPct}%` }}
                            className={`h-full rounded-full ${
                              skill.mismatchCount > 0 ? 'bg-amber-500' : 'bg-blue-600 dark:bg-teal-500'
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {forecast.totalCompetencyMismatches > 0 && (
                  <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-amber-900 dark:text-amber-300 font-medium">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>
                        {forecast.totalCompetencyMismatches} SFG20{' '}
                        {forecast.totalCompetencyMismatches === 1 ? 'regime needs' : 'regimes need'}{' '}
                        competency verification
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        switchSubTab('governance');
                        setQuickFilter('competency_gaps');
                      }}
                      className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 font-semibold text-[11px] cursor-pointer shrink-0"
                    >
                      Resolve
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Card: Closed-Loop Statutory Remedial & Certificate Gate */}
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5E7EB] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#111827] dark:text-white">
                  SFG20 Closed-Loop Statutory Remedial &amp; Certificate Gate
                </h2>
                <p className="text-xs text-[#6B7280] dark:text-slate-400">
                  Failed statutory readings and missing certificates remain visibly non-compliant
                  until remedial works and a verified re-test / certificate clear the gate.
                </p>
              </div>
              {onOpenDocumentVault && (
                <button
                  type="button"
                  onClick={onOpenDocumentVault}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#111827] dark:text-slate-100 cursor-pointer shrink-0"
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  <span>Open Document Vault</span>
                </button>
              )}
            </div>

            {closedLoopTracks.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <CheckCircle2 className="w-9 h-9 text-emerald-600 dark:text-emerald-400 mx-auto" />
                <div className="text-sm font-bold text-[#111827] dark:text-white">
                  Zero open SFG20 statutory remedial holds
                </div>
                <p className="text-xs text-[#6B7280] dark:text-slate-400 max-w-md mx-auto">
                  Every statutory PPM reading and certificate sign-off is currently closed-loop
                  compliant.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {closedLoopTracks.map((track) => {
                  const isCompliant = track.status === 'compliant';
                  const isAwaitingCert = track.status === 'awaiting_certificate';
                  return (
                    <div
                      key={track.id}
                      className="p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <div className="min-w-0 xl:w-64 shrink-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                            {track.sfg20Code}
                          </span>
                          <span className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate">
                            {track.asset.building || 'Campus'}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-[#111827] dark:text-white truncate mt-1">
                          {track.headline}
                        </div>
                        <div className="text-[11px] text-[#6B7280] dark:text-slate-400 line-clamp-1 mt-0.5">
                          {track.failureSummary}
                        </div>
                      </div>

                      {/* 4-Step Horizontal Closed-Loop Track */}
                      <div className="flex flex-wrap items-center gap-1.5 flex-1 text-[11px]">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold border ${
                            isAwaitingCert
                              ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                          }`}
                        >
                          <ShieldAlert className="w-3 h-3" />
                          <span>
                            {isAwaitingCert ? '1. PPM Done (Cert Held)' : '1. Statutory Defect Logged'}
                          </span>
                        </span>
                        <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold border ${
                            isCompliant
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                              : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          <span>
                            {track.remedialJob
                              ? `2. Remedial ${track.remedialJob.referenceNumber}`
                              : isAwaitingCert
                              ? `2. Chase Due ${track.certificateHoldUntil || '7d'}`
                              : '2. Remedial In Progress'}
                          </span>
                        </span>
                        <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold border ${
                            isCompliant
                              ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {isCompliant ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <Lock className="w-3 h-3" />
                          )}
                          <span>3. Re-Test &amp; Cert Gate</span>
                        </span>
                        <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold border ${
                            isCompliant
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                              : 'bg-slate-50 dark:bg-slate-900 text-slate-400 border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          <span>4. SFG20 Compliant</span>
                        </span>
                      </div>

                      <div className="shrink-0">
                        {isCompliant ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Verified</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!canEdit}
                            onClick={() => {
                              setRetestTrack(track);
                              setRetestReadingNotes('');
                              setRetestSigner(currentUserName);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#111827] dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Log Re-Test &amp; Sign Off</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          SLIDE-OVER DRAWER 1: SFG20 REGIME TAILORING & RISK JUSTIFICATION
      ====================================================================== */}
      {tailoringRow && (
        <SlideOverDrawer
          id="sfg20-tailoring-drawer"
          size="xl"
          zIndexClass="z-[70]"
          ariaLabelledBy="sfg20-tailor-title"
          onClose={() => !isSavingTailor && setTailoringRow(null)}
        >
          <header className="px-5 py-4 bg-slate-900 text-white border-b border-slate-800 flex items-start justify-between gap-3 shrink-0">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-teal-300 font-semibold">
                SFG20 Regime Governance &amp; Tailoring
              </div>
              <h2 id="sfg20-tailor-title" className="text-base font-bold mt-0.5">
                {tailoringRow.asset.assetCode} — {tailoringRow.regime.regimeName}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setTailoringRow(null)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </header>

          <form onSubmit={handleSaveTailoring} className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              {tailorError && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{tailorError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Official 4-Colour SFG20 Criticality
                  </label>
                  <select
                    value={editTier}
                    onChange={(e) => setEditTier(e.target.value as SFG20Tier)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    {SFG20_FOUR_COLOUR_TIERS.map((t) => (
                      <option key={t.tier} value={t.tier}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Required SFG20 Skill / Competency Set
                  </label>
                  <select
                    value={editSkillSet}
                    onChange={(e) => setEditSkillSet(e.target.value as Sfg20SkillSet)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    {SFG20_SKILL_SETS.map((sk) => (
                      <option key={sk} value={sk}>
                        {sk}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    SFG20 Baseline Frequency
                  </label>
                  <select
                    value={editBaselineFrequency}
                    onChange={(e) => setEditBaselineFrequency(e.target.value as PPMFrequency)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    {ALL_FREQUENCIES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Active Tailored Frequency
                  </label>
                  <select
                    value={editFrequency}
                    onChange={(e) => setEditFrequency(e.target.value as PPMFrequency)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    {ALL_FREQUENCIES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/70 space-y-3">
                <div className="font-bold text-amber-900 dark:text-amber-300">
                  Risk-Assessed Tailoring Justification (Required for SFG20 Deviations)
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Justification / Engineering Rationale
                  </label>
                  <textarea
                    rows={3}
                    value={editTailoredReason}
                    onChange={(e) => setEditTailoredReason(e.target.value)}
                    placeholder="e.g. Low-occupancy wing with continuous BMS temperature telemetry; risk assessment confirms safe quarterly frequency..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Risk Assessment Ref
                    </label>
                    <input
                      type="text"
                      value={editRiskAssessmentRef}
                      onChange={(e) => setEditRiskAssessmentRef(e.target.value)}
                      placeholder="e.g. RA-2027-014"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Approved By
                    </label>
                    <input
                      type="text"
                      value={editApprovedBy}
                      onChange={(e) => setEditApprovedBy(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Mandatory Review Date
                    </label>
                    <input
                      type="date"
                      value={editReviewDate}
                      onChange={(e) => setEditReviewDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>
            </div>

            <footer className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => setTailoringRow(null)}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingTailor}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#111827] dark:bg-teal-600 text-white hover:bg-slate-800 cursor-pointer disabled:opacity-50"
              >
                {isSavingTailor ? 'Saving…' : 'Save SFG20 Governance Record'}
              </button>
            </footer>
          </form>
        </SlideOverDrawer>
      )}

      {/* =====================================================================
          SLIDE-OVER DRAWER 2: BYO BESA SFG20 CSV IMPORTER & VERSION DIFF
      ====================================================================== */}
      {isBesaDrawerOpen && (
        <SlideOverDrawer
          id="sfg20-besa-import-drawer"
          size="2xl"
          zIndexClass="z-[70]"
          ariaLabelledBy="sfg20-besa-title"
          onClose={() => !isApplyingBesa && setIsBesaDrawerOpen(false)}
        >
          <header className="px-5 py-4 bg-slate-900 text-white border-b border-slate-800 flex items-start justify-between gap-3 shrink-0">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-teal-300 font-semibold">
                Bring-Your-Own BESA Licence Bridge
              </div>
              <h2 id="sfg20-besa-title" className="text-base font-bold mt-0.5">
                Import BESA SFG20 Schedule CSV &amp; Version Diff
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setIsBesaDrawerOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </header>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
              Organisations holding an active <strong>BESA SFG20 Facilities-iQ</strong> subscription
              can import their exported schedule CSV here to diff frequency, criticality, and
              labour-hour legislative revisions against active regimes—without redistributing
              proprietary BESA text.
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Company BESA SFG20 Licence Reference
                </label>
                <input
                  type="text"
                  value={licenceInput}
                  onChange={(e) => setLicenceInput(e.target.value)}
                  placeholder="e.g. BESA-SFG20-UK-88412"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Target SFG20 Revision / Version
                </label>
                <input
                  type="text"
                  value={versionInput}
                  onChange={(e) => setVersionInput(e.target.value)}
                  placeholder="e.g. SFG20 v2027.01"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={csvFileInputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  const txt = await file.text();
                  handleLoadBesaCsvText(txt);
                }}
              />
              <button
                type="button"
                onClick={() => csvFileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold bg-[#111827] dark:bg-teal-600 text-white hover:bg-slate-800 cursor-pointer"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Upload BESA CSV Export</span>
              </button>
              <button
                type="button"
                id="sfg20-load-sample-besa-btn"
                onClick={() => handleLoadBesaCsvText(SAMPLE_BESA_SFG20_CSV)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Preview Sample SFG20 v2027.01 Diff</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerBlobDownload(
                    new Blob([SAMPLE_BESA_SFG20_CSV], { type: 'text/csv;charset=utf-8' }),
                    'BESA_SFG20_Import_Template.csv'
                  )
                }
                className="px-3 py-2 text-teal-700 dark:text-teal-400 font-semibold hover:underline cursor-pointer"
              >
                Download Template CSV
              </button>
            </div>

            {importedSchedules.length > 0 && (
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#111827] dark:text-white">
                    Parsed {importedSchedules.length} SFG20 schedules · {besaDiffs.length} matched
                    company regime update{besaDiffs.length === 1 ? '' : 's'}
                  </span>
                </div>

                {besaDiffs.length === 0 ? (
                  <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 font-medium">
                    All active company regimes are already up to date with these imported SFG20
                    schedules.
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                    {besaDiffs.map((diff) => {
                      const checked = selectedDiffIds.has(diff.regime.id);
                      return (
                        <label
                          key={diff.regime.id}
                          className="p-3 flex items-start gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              setSelectedDiffIds((prev) => {
                                const next = new Set(prev);
                                if (next.has(diff.regime.id)) next.delete(diff.regime.id);
                                else next.add(diff.regime.id);
                                return next;
                              });
                            }}
                            className="mt-1"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-[#111827] dark:text-white">
                              {diff.asset.assetCode} · {diff.regime.regimeName}
                            </div>
                            <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
                              Matched SFG20 {diff.imported.scheduleCode} — {diff.imported.title}
                            </div>
                            <div className="flex flex-wrap gap-1.5 mt-1.5">
                              {diff.changes.map((c) => (
                                <span
                                  key={c}
                                  className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[10px] font-semibold"
                                >
                                  {c}
                                </span>
                              ))}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <footer className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => setIsBesaDrawerOpen(false)}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={isApplyingBesa || selectedDiffIds.size === 0 || !canEdit}
              onClick={handleApplyBesaUpdates}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#111827] dark:bg-teal-600 text-white hover:bg-slate-800 cursor-pointer disabled:opacity-45"
            >
              {isApplyingBesa
                ? 'Applying…'
                : `Apply Selected Updates (${selectedDiffIds.size})`}
            </button>
          </footer>
        </SlideOverDrawer>
      )}

      {/* =====================================================================
          SLIDE-OVER DRAWER 3: CLOSED-LOOP RE-TEST & STATUTORY SIGN-OFF
      ====================================================================== */}
      {retestTrack && (
        <SlideOverDrawer
          id="sfg20-retest-drawer"
          size="lg"
          zIndexClass="z-[70]"
          ariaLabelledBy="sfg20-retest-title"
          onClose={() => !isSavingRetest && setRetestTrack(null)}
        >
          <header className="px-5 py-4 bg-slate-900 text-white border-b border-slate-800 flex items-start justify-between gap-3 shrink-0">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-300 font-semibold">
                SFG20 Closed-Loop Statutory Sign-Off
              </div>
              <h2 id="sfg20-retest-title" className="text-base font-bold mt-0.5">
                {retestTrack.headline}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setRetestTrack(null)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </header>

          <form onSubmit={handleCompleteRetestSignOff} className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-900 dark:text-rose-200">
                <strong>Held Reason:</strong> {retestTrack.failureSummary}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Competent Person Signing Off Re-Test / Certificate
                </label>
                <input
                  type="text"
                  required
                  value={retestSigner}
                  onChange={(e) => setRetestSigner(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Passing Re-Test Readings / Certificate Reference *
                </label>
                <textarea
                  rows={3}
                  required
                  value={retestReadingNotes}
                  onChange={(e) => setRetestReadingNotes(e.target.value)}
                  placeholder="e.g. Calorifier re-tested at 61.4°C flow / 53.2°C return after valve replacement. Minor Works Cert MW-2027-088 verified in Vault."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <footer className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => setRetestTrack(null)}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingRetest}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50"
              >
                {isSavingRetest ? 'Signing Off…' : 'Mark SFG20 Compliant'}
              </button>
            </footer>
          </form>
        </SlideOverDrawer>
      )}
    </div>
  );
};
