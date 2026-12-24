import React, { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck2,
  Check,
  CheckCircle2,
  FileCheck2,
  PhoneCall,
  Search,
  UploadCloud,
  X,
} from 'lucide-react';
import type {
  AssetItem,
  CalloutAssignmentType,
  CalloutPriority,
  ChecklistTemplate,
  ComplianceDocument,
  DocumentOutcome,
} from '../../types';
import {
  UK_CERTIFICATE_TYPES,
  formatFileSize,
  validateDocumentFile,
} from '../../services/documentVaultService';
import {
  getAllChecklistTemplates,
  getChecklistTemplateById,
} from '../../data/sfg20ChecklistTemplates';
import {
  buildChecklistFailureSummary,
  evaluateChecklistResponses,
} from '../../services/ppmRegimeService';
import type { DocumentUploadPayload } from '../documents/DocumentUploadModal';
import { ChecklistExecutionPanel } from './ChecklistExecutionPanel';
import {
  calculateNextDueDateFromFrequency,
  CompletePpmPayload,
  formatShortUkDate,
  getAssetPpmCompletionForMonth,
  getTodayIsoDate,
  isAssetPpmDueOrOverdue,
  isAssetPpmOverdue,
  isValidIsoDate,
  PPM_CONDITION_OPTIONS,
  PpmCompletionTarget,
  PpmScheduleAdvancementMode,
} from '../../utils/ppmCompletion';
import {
  buildPpmEscalationDescription,
  evaluateAssetPpmSla,
} from '../../utils/ppmSlaUtils';
import { isInHouseAssigneeText } from '../../utils/calloutStorage';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { AssignedTeamBadge } from './AssignedTeamBadge';
import { PpmSlaIndicator } from './PpmSlaIndicator';
import { JobStatusStepper } from '../shared/JobStatusStepper';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';

export interface PpmDefectEscalationLaunch {
  asset: AssetItem;
  defaultAssignmentType: CalloutAssignmentType;
  priority: CalloutPriority;
  description: string;
}

interface CompletePpmModalProps {
  target: PpmCompletionTarget | null;
  currentUserName: string;
  customChecklistTemplates?: ChecklistTemplate[];
  onClose: () => void;
  onConfirm: (payload: CompletePpmPayload) => Promise<void> | void;
  onEscalateAfterComplete?: (launch: PpmDefectEscalationLaunch) => void;
  onUploadDocument?: (payload: DocumentUploadPayload) => Promise<ComplianceDocument>;
}

export const CompletePpmModal: React.FC<CompletePpmModalProps> = ({
  target,
  currentUserName,
  customChecklistTemplates = [],
  onClose,
  onConfirm,
  onEscalateAfterComplete,
  onUploadDocument,
}) => {
  const isOpen = Boolean(target && target.assets.length > 0);
  useBodyScrollLock(isOpen);

  const [completedDate, setCompletedDate] = useState<string>(() => getTodayIsoDate());
  const [scheduleMode, setScheduleMode] = useState<PpmScheduleAdvancementMode>('from_completion');
  const [performedBy, setPerformedBy] = useState<string>('');
  const [workOrderNumber, setWorkOrderNumber] = useState<string>('');
  const [conditionFound, setConditionFound] = useState<string>(PPM_CONDITION_OPTIONS[0]);
  const [notes, setNotes] = useState<string>('');
  const [escalateDefect, setEscalateDefect] = useState<boolean>(false);
  const [escalationRoute, setEscalationRoute] = useState<CalloutAssignmentType>('contractor');
  const [escalationPriority, setEscalationPriority] = useState<CalloutPriority>('Urgent');
  const [useCustomNextDue, setUseCustomNextDue] = useState<boolean>(false);
  const [customNextDueDate, setCustomNextDueDate] = useState<string>('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [assetSearch, setAssetSearch] = useState<string>('');
  const [certFile, setCertFile] = useState<File | null>(null);
  const [certType, setCertType] = useState<string>(UK_CERTIFICATE_TYPES[0]);
  const [certNumber, setCertNumber] = useState<string>('');
  const [certExpiryDate, setCertExpiryDate] = useState<string>('');
  const [certOutcome, setCertOutcome] = useState<DocumentOutcome>('Pass');
  const [requireStatutoryCert, setRequireStatutoryCert] = useState<boolean>(false);
  const [selectedChecklistId, setSelectedChecklistId] = useState<string>('');
  const [checklistValues, setChecklistValues] = useState<Record<string, string | number>>({});
  const [checklistNotes, setChecklistNotes] = useState<Record<string, string>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const allChecklistTemplates = useMemo(
    () => getAllChecklistTemplates(customChecklistTemplates),
    [customChecklistTemplates]
  );

  const activeChecklistTemplate = useMemo(
    () => getChecklistTemplateById(selectedChecklistId, customChecklistTemplates),
    [selectedChecklistId, customChecklistTemplates]
  );

  const checklistEvaluation = useMemo(
    () =>
      activeChecklistTemplate
        ? evaluateChecklistResponses(activeChecklistTemplate, checklistValues, checklistNotes)
        : null,
    [activeChecklistTemplate, checklistValues, checklistNotes]
  );

  // Initialize form whenever a new completion target opens
  useEffect(() => {
    if (!target || target.assets.length === 0) return;

    const today = getTodayIsoDate();
    setCompletedDate(today);
    setScheduleMode(target.regime?.anchorMode || target.defaultScheduleMode || 'from_completion');

    const firstAsset = target.assets[0];
    const defaultActor =
      target.regime?.assignedTo ||
      target.defaultPerformedBy ||
      (target.assets.length === 1 ? firstAsset.assignedTo : '') ||
      currentUserName ||
      'Estates Team';
    setPerformedBy(defaultActor);
    setWorkOrderNumber('');
    setConditionFound(PPM_CONDITION_OPTIONS[0]);
    setNotes('');
    setEscalateDefect(false);
    setEscalationRoute(
      defaultActor && isInHouseAssigneeText(defaultActor) ? 'in_house' : 'contractor'
    );
    setEscalationPriority(
      (target.regime?.sfg20Tier || firstAsset?.sfg20Tier) === 'Statutory' ||
        firstAsset?.bsriaRisk === 'Critical'
        ? 'Urgent'
        : 'Routine'
    );
    setUseCustomNextDue(false);
    setCustomNextDueDate('');
    setAssetSearch('');
    setCertFile(null);
    setCertType(
      (target.regime?.sfg20Tier || firstAsset?.sfg20Tier) === 'Statutory'
        ? UK_CERTIFICATE_TYPES[0]
        : 'PPM Service Sheet / Engineer Job Report'
    );
    setCertNumber('');
    setCertExpiryDate('');
    setCertOutcome('Pass');
    setRequireStatutoryCert(Boolean(target.regime?.requiresCertificate));
    setSelectedChecklistId(target.regime?.checklistTemplateId || '');
    setChecklistValues({});
    setChecklistNotes({});
    setErrorMessage(null);
    setIsSubmitting(false);

    if (target.mode === 'single' || target.assets.length === 1) {
      setSelectedIds(new Set([target.assets[0].id]));
    } else if (target.initialSelectedAssetIds && target.initialSelectedAssetIds.length > 0) {
      setSelectedIds(new Set(target.initialSelectedAssetIds));
    } else {
      const dueOrOverdueIds = target.assets
        .filter((a) => isAssetPpmDueOrOverdue(a, 30))
        .map((a) => a.id);
      if (dueOrOverdueIds.length > 0) {
        setSelectedIds(new Set(dueOrOverdueIds));
      } else {
        setSelectedIds(new Set(target.assets.map((a) => a.id)));
      }
    }
  }, [target, currentUserName]);

  // Automatically flag Remedial Action & arm escalation when a critical SFG20 checklist step fails
  useEffect(() => {
    if (!checklistEvaluation || checklistEvaluation.failedCount === 0) return;
    setConditionFound('Remedial Action Required');
    if (checklistEvaluation.autoEscalationTriggered) {
      setEscalateDefect(true);
    }
  }, [checklistEvaluation?.failedCount, checklistEvaluation?.autoEscalationTriggered]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  const isBulkMode = Boolean(target && (target.mode === 'bulk' || target.assets.length > 1));
  const singleAsset = target && target.assets.length === 1 ? target.assets[0] : null;
  const currentMonthId = getTodayIsoDate().slice(0, 7);

  const singleCalculatedNextDue = useMemo(() => {
    if (!singleAsset) return '';
    return calculateNextDueDateFromFrequency(
      completedDate,
      target?.regime?.frequency || singleAsset.ppmFrequency,
      target?.regime?.nextDueDate || singleAsset.nextDueDate,
      scheduleMode
    );
  }, [singleAsset, target?.regime, completedDate, scheduleMode]);

  // Keep custom override date synced when toggled on
  useEffect(() => {
    if (useCustomNextDue && !customNextDueDate && singleCalculatedNextDue) {
      setCustomNextDueDate(singleCalculatedNextDue);
    }
  }, [useCustomNextDue, customNextDueDate, singleCalculatedNextDue]);

  const dueCount = useMemo(() => {
    if (!target) return 0;
    return target.assets.filter((a) => isAssetPpmDueOrOverdue(a, 30)).length;
  }, [target]);

  const filteredBulkAssets = useMemo(() => {
    if (!target) return [];
    const q = assetSearch.trim().toLowerCase();
    const list = q
      ? target.assets.filter((a) =>
          [a.assetCode, a.assetDescription, a.building, a.location, a.assignedTo, a.ppmFrequency]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(q)
        )
      : target.assets;

    // Sort overdue -> due soon -> assetCode
    return [...list].sort((a, b) => {
      const aRank = isAssetPpmOverdue(a) ? 0 : isAssetPpmDueOrOverdue(a, 30) ? 1 : 2;
      const bRank = isAssetPpmOverdue(b) ? 0 : isAssetPpmDueOrOverdue(b, 30) ? 1 : 2;
      if (aRank !== bRank) return aRank - bRank;
      return (a.assetCode || '').localeCompare(b.assetCode || '');
    });
  }, [target, assetSearch]);

  if (!isOpen || !target) return null;

  const toggleAssetId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
    setErrorMessage(null);
  };

  const handleSelectAll = () => {
    setSelectedIds(new Set(target.assets.map((a) => a.id)));
    setErrorMessage(null);
  };

  const handleSelectDueOnly = () => {
    const dueIds = target.assets
      .filter((a) => isAssetPpmDueOrOverdue(a, 30))
      .map((a) => a.id);
    setSelectedIds(new Set(dueIds));
    setErrorMessage(null);
  };

  const handleClearSelection = () => {
    setSelectedIds(new Set());
  };

  const hasStatutorySelected = Boolean(
    target?.regime?.sfg20Tier === 'Statutory' ||
      target?.assets.some((a) => selectedIds.has(a.id) && a.sfg20Tier === 'Statutory')
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!isValidIsoDate(completedDate)) {
      setErrorMessage('Please enter a valid completion date.');
      return;
    }

    const assetIds = Array.from(selectedIds);
    if (assetIds.length === 0) {
      setErrorMessage('Select at least one asset to mark as PPM done.');
      return;
    }

    if (!isBulkMode && useCustomNextDue && !isValidIsoDate(customNextDueDate)) {
      setErrorMessage('Please enter a valid custom next due date or disable the override.');
      return;
    }

    if (requireStatutoryCert && (hasStatutorySelected || target.regime?.requiresCertificate) && !certFile) {
      setErrorMessage(
        'A statutory certificate or service sheet attachment is required before closing this PPM.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      let uploadedDocIds: string[] | undefined;
      let certificateSummary: string | undefined;

      if (certFile && onUploadDocument) {
        const primaryAsset =
          singleAsset || target.assets.find((a) => selectedIds.has(a.id)) || target.assets[0];
        const uploaded = await onUploadDocument({
          file: certFile,
          entityType: 'asset',
          entityId: primaryAsset.id,
          assetId: primaryAsset.id,
          assetCode: primaryAsset.assetCode,
          building: primaryAsset.building,
          category: hasStatutorySelected ? 'statutory_certificate' : 'service_sheet',
          title: `${certType} — ${primaryAsset.assetCode} (${completedDate})`,
          certificateType: certType,
          certificateNumber: certNumber.trim() || undefined,
          issuedDate: completedDate,
          expiryDate:
            certExpiryDate ||
            (!isBulkMode ? (useCustomNextDue ? customNextDueDate : singleCalculatedNextDue) : undefined),
          outcome: certOutcome,
          notes: notes.trim() || undefined,
        });
        uploadedDocIds = [uploaded.id];
        certificateSummary = `${certType}${certNumber.trim() ? ` (${certNumber.trim()})` : ''} · ${certOutcome}`;
      }

      const checklistFailureText =
        activeChecklistTemplate && checklistEvaluation && checklistEvaluation.failedCount > 0
          ? buildChecklistFailureSummary(
              activeChecklistTemplate.name,
              checklistEvaluation.failedResults
            )
          : '';
      const combinedNotes = [notes.trim(), checklistFailureText].filter(Boolean).join('\n\n');

      await onConfirm({
        assetIds,
        completedDate,
        scheduleMode,
        performedBy: performedBy.trim() || currentUserName || 'Estates Team',
        workOrderNumber: workOrderNumber.trim() || undefined,
        conditionFound,
        notes: combinedNotes,
        overrideNextDueDate: !isBulkMode && useCustomNextDue ? customNextDueDate : undefined,
        scheduledMonth: target.scheduledMonth,
        groupLabel: target.groupLabel,
        ...(uploadedDocIds ? { documentIds: uploadedDocIds } : {}),
        ...(certificateSummary ? { certificateSummary } : {}),
        ...(target.regime ? { regimeId: target.regime.id, regimeName: target.regime.regimeName } : {}),
        ...(activeChecklistTemplate ? { checklistTemplateId: activeChecklistTemplate.id } : {}),
        ...(checklistEvaluation && checklistEvaluation.results.length > 0
          ? {
              checklistResults: checklistEvaluation.results,
              failedStepCount: checklistEvaluation.failedCount,
            }
          : {}),
      });

      const shouldLaunchEscalation = Boolean(escalateDefect && onEscalateAfterComplete);
      const escalationAsset =
        singleAsset || target.assets.find((a) => selectedIds.has(a.id)) || target.assets[0];

      onClose();

      if (shouldLaunchEscalation && escalationAsset && onEscalateAfterComplete) {
        const sla = evaluateAssetPpmSla(escalationAsset);
        const woSuffix = workOrderNumber.trim() ? ` (PPM Ref: ${workOrderNumber.trim()})` : '';
        onEscalateAfterComplete({
          asset: escalationAsset,
          defaultAssignmentType: escalationRoute,
          priority: escalationPriority,
          description: buildPpmEscalationDescription({
            asset: escalationAsset,
            sla,
            conditionFound,
            notes: `${combinedNotes}${woSuffix}`.trim(),
          }),
        });
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save PPM completion.');
      setIsSubmitting(false);
    }
  };

  const selectedCount = selectedIds.size;

  return (
    <SlideOverDrawer
      id="complete-ppm-modal-overlay"
      panelId="complete-ppm-modal-card"
      size="2xl"
      zIndexClass="z-[60]"
      closeOnBackdropClick={!isSubmitting}
      closeOnEscape={!isSubmitting}
      lockBodyScroll={false}
      ariaLabelledBy="complete-ppm-modal-title"
      panelClassName="text-slate-900 dark:text-slate-100"
      onClose={onClose}
    >
        {/* Unified Dark Drawer Header */}
        <header className="px-5 py-4 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-teal-600/20 border border-teal-500/40 text-teal-300 flex items-center justify-center shrink-0 mt-0.5">
              <CalendarCheck2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                <span className="text-teal-300 font-semibold">
                  {isBulkMode ? 'BULK PPM COMPLETION' : 'PPM COMPLETION'}
                </span>
                {singleAsset?.assetCode && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span className="text-slate-300">{singleAsset.assetCode}</span>
                  </>
                )}
              </div>
              <h2
                id="complete-ppm-modal-title"
                className="text-base font-bold text-white tracking-tight leading-snug truncate mt-0.5"
              >
                {target.title ||
                  (isBulkMode
                    ? 'Mark Grouped PPMs Done'
                    : `Mark PPM Done · ${singleAsset?.assetCode || ''}`)}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 truncate">
                {target.subtitle ||
                  (singleAsset
                    ? `${singleAsset.assetDescription} · ${singleAsset.building || 'Site-wide'}`
                    : `${target.assets.length} linked assets · Automatically advances each asset's next due date`)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close PPM completion dialog"
            title="Close"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 p-5 overflow-y-auto space-y-4">
            {/* Next Due Date Calculation Mode Toggle */}
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Next Due Date Calculation
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {scheduleMode === 'from_completion'
                    ? 'Advances forward from the completion date by each asset’s PPM frequency.'
                    : 'Advances from the original scheduled due date to preserve fixed statutory anniversaries.'}
                </div>
              </div>

              <div
                role="radiogroup"
                aria-label="Next due date calculation mode"
                className="inline-flex items-center p-0.5 bg-slate-200/80 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 shrink-0 self-start sm:self-center"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={scheduleMode === 'from_completion'}
                  onClick={() => setScheduleMode('from_completion')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    scheduleMode === 'from_completion'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  From Completion
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={scheduleMode === 'fixed_schedule'}
                  onClick={() => setScheduleMode('fixed_schedule')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    scheduleMode === 'fixed_schedule'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  Fixed Schedule
                </button>
              </div>
            </div>

            {/* Single-Asset Next-Due Preview Strip */}
            {!isBulkMode && singleAsset && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-3">
                <div className="pb-2.5 border-b border-slate-100 dark:border-slate-800 space-y-2">
                  <JobStatusStepper
                    status={
                      target.scheduledMonth &&
                      getAssetPpmCompletionForMonth(singleAsset, target.scheduledMonth).isCompleted
                        ? 'completed'
                        : target.scheduledMonth === currentMonthId ||
                          Boolean(singleAsset.nextDueDate?.startsWith(currentMonthId)) ||
                          singleAsset.assetStatus === 'Under Repair'
                        ? 'in_progress'
                        : 'scheduled'
                    }
                    jobType="ppm"
                    isOverdue={
                      !(
                        target.scheduledMonth &&
                        getAssetPpmCompletionForMonth(singleAsset, target.scheduledMonth).isCompleted
                      ) && isAssetPpmOverdue(singleAsset)
                    }
                  />
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-500 dark:text-slate-400">
                      PPM SLA Status
                    </span>
                    <PpmSlaIndicator sla={evaluateAssetPpmSla(singleAsset)} />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {singleAsset.assetCode}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="text-slate-600 dark:text-slate-300 font-medium">
                      {singleAsset.ppmFrequency} cycle
                    </span>
                    {singleAsset.sfg20Code && (
                      <>
                        <span className="text-slate-300 dark:text-slate-700">·</span>
                        <span className="font-mono text-slate-500 dark:text-slate-400">
                          {singleAsset.sfg20Code}
                        </span>
                      </>
                    )}
                    <AssignedTeamBadge assignedTo={singleAsset.assignedTo} compact />
                  </div>
                  <div className="flex items-center gap-2 font-mono tabular-nums text-xs">
                    <span className="text-slate-500 dark:text-slate-400">
                      {formatShortUkDate(singleAsset.nextDueDate)}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {useCustomNextDue && isValidIsoDate(customNextDueDate)
                        ? formatShortUkDate(customNextDueDate)
                        : singleCalculatedNextDue
                        ? formatShortUkDate(singleCalculatedNextDue)
                        : 'Unchanged'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={useCustomNextDue}
                      onChange={(e) => setUseCustomNextDue(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                    />
                    <span>Override auto-calculated next due date</span>
                  </label>

                  {useCustomNextDue && (
                    <input
                      type="date"
                      value={customNextDueDate}
                      onChange={(e) => setCustomNextDueDate(e.target.value)}
                      className="px-2.5 py-1 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600"
                    />
                  )}
                </div>
              </div>
            )}

            {/* Grouped Asset Checklist */}
            {isBulkMode && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={assetSearch}
                      onChange={(e) => setAssetSearch(e.target.value)}
                      placeholder="Filter assets in this batch..."
                      className="w-full pl-8 pr-2.5 py-1 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 text-[11px] font-medium shrink-0">
                    {dueCount > 0 && (
                      <button
                        type="button"
                        onClick={handleSelectDueOnly}
                        className="px-2 py-1 rounded-md text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-200 dark:border-amber-800/80 transition-colors cursor-pointer"
                      >
                        Due / Overdue ({dueCount})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      className="px-2 py-1 rounded-md text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                    >
                      All ({target.assets.length})
                    </button>
                    <button
                      type="button"
                      onClick={handleClearSelection}
                      className="px-2 py-1 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredBulkAssets.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                      No assets match &ldquo;{assetSearch}&rdquo;
                    </div>
                  ) : (
                    filteredBulkAssets.map((asset) => {
                      const isChecked = selectedIds.has(asset.id);
                      const monthStatus = target.scheduledMonth
                        ? getAssetPpmCompletionForMonth(asset, target.scheduledMonth)
                        : { isCompleted: false };
                      const overdue = !monthStatus.isCompleted && isAssetPpmOverdue(asset);
                      const dueSoon =
                        !monthStatus.isCompleted && !overdue && isAssetPpmDueOrOverdue(asset, 30);
                      const nextDate = calculateNextDueDateFromFrequency(
                        completedDate,
                        asset.ppmFrequency,
                        asset.nextDueDate,
                        scheduleMode
                      );

                      return (
                        <label
                          key={asset.id}
                          className={`px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs cursor-pointer transition-colors ${
                            isChecked
                              ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleAssetId(asset.id)}
                              className="mt-0.5 rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span className="font-mono font-semibold text-slate-900 dark:text-white">
                                  {asset.assetCode}
                                </span>
                                <span className="text-slate-700 dark:text-slate-200 truncate">
                                  {asset.assetDescription}
                                </span>
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                                <AssignedTeamBadge assignedTo={asset.assignedTo} compact />
                                <span>
                                  {asset.building || 'Site-wide'} · {asset.ppmFrequency}
                                </span>
                              </div>
                              <div className="mt-1 flex items-center gap-2 flex-wrap">
                                <JobStatusStepper
                                  status={
                                    monthStatus.isCompleted
                                      ? 'completed'
                                      : target.scheduledMonth === currentMonthId ||
                                        Boolean(asset.nextDueDate?.startsWith(currentMonthId)) ||
                                        asset.assetStatus === 'Under Repair'
                                      ? 'in_progress'
                                      : 'scheduled'
                                  }
                                  jobType="ppm"
                                  isOverdue={overdue}
                                  statusHint={dueSoon ? 'Due Soon' : undefined}
                                  compact
                                />
                                {!monthStatus.isCompleted && (
                                  <PpmSlaIndicator sla={evaluateAssetPpmSla(asset)} />
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="text-right font-mono tabular-nums text-[11px] shrink-0">
                            <div className="text-slate-400 dark:text-slate-500">
                              {formatShortUkDate(asset.nextDueDate)}
                            </div>
                            <div
                              className={
                                isChecked
                                  ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                                  : 'text-slate-400 dark:text-slate-600'
                              }
                            >
                              → {nextDate ? formatShortUkDate(nextDate) : 'Unchanged'}
                            </div>
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* Sign-Off Details Form */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="ppm-completion-date"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Completion Date
                </label>
                <input
                  id="ppm-completion-date"
                  type="date"
                  required
                  value={completedDate}
                  onChange={(e) => setCompletedDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label
                  htmlFor="ppm-performed-by"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Performed By / Contractor
                </label>
                <input
                  id="ppm-performed-by"
                  type="text"
                  maxLength={120}
                  value={performedBy}
                  onChange={(e) => setPerformedBy(e.target.value)}
                  placeholder="Engineer or servicing company name"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label
                  htmlFor="ppm-condition-found"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Condition Found
                </label>
                <select
                  id="ppm-condition-found"
                  value={conditionFound}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setConditionFound(nextVal);
                    if (nextVal === 'Remedial Action Required') {
                      setEscalateDefect(true);
                      setEscalationPriority('Urgent');
                    } else if (nextVal === 'Satisfactory') {
                      setEscalateDefect(false);
                    }
                  }}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600"
                >
                  {PPM_CONDITION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="ppm-work-order-ref"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Work Order / Certificate Ref{' '}
                  <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="ppm-work-order-ref"
                  type="text"
                  maxLength={64}
                  value={workOrderNumber}
                  onChange={(e) => setWorkOrderNumber(e.target.value)}
                  placeholder="e.g. WO-2026-0412 or Cert #884"
                  className="w-full px-3 py-2 text-xs sm:text-sm font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="ppm-completion-notes"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Completion Notes &amp; Sign-Off Summary
              </label>
              <textarea
                id="ppm-completion-notes"
                rows={3}
                maxLength={600}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Record inspection results, test readings, parts replaced, or follow-up actions..."
                className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 resize-y"
              />
            </div>

            {/* Optional Post-Sign-Off Defect / Follow-Up Escalation */}
            {onEscalateAfterComplete && (
              <div
                className={`rounded-lg border p-3 space-y-2.5 transition-colors ${
                  escalateDefect
                    ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/80'
                    : 'bg-slate-50/70 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800'
                }`}
              >
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    id="ppm-escalate-defect-checkbox"
                    type="checkbox"
                    checked={escalateDefect}
                    onChange={(e) => setEscalateDefect(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 dark:border-slate-600 text-rose-600 focus:ring-rose-500 cursor-pointer shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <PhoneCall className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                      <span>Escalate remedial defect to Reactive / Contractor Job after sign-off</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Opens a pre-filled job with this asset and your inspection notes so nothing gets missed.
                    </p>
                  </div>
                </label>

                {escalateDefect && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-rose-200/70 dark:border-rose-900/60">
                    <div>
                      <label
                        htmlFor="ppm-escalation-route"
                        className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Dispatch Route
                      </label>
                      <select
                        id="ppm-escalation-route"
                        value={escalationRoute}
                        onChange={(e) =>
                          setEscalationRoute(e.target.value as CalloutAssignmentType)
                        }
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-rose-500"
                      >
                        <option value="in_house">In-House Reactive Engineer</option>
                        <option value="contractor">External Contractor Callout</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="ppm-escalation-priority"
                        className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Response SLA Priority
                      </label>
                      <select
                        id="ppm-escalation-priority"
                        value={escalationPriority}
                        onChange={(e) =>
                          setEscalationPriority(e.target.value as CalloutPriority)
                        }
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-rose-500"
                      >
                        <option value="Emergency">Emergency (1h SLA)</option>
                        <option value="Urgent">Urgent (4h SLA)</option>
                        <option value="Routine">Routine (72h SLA)</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Interactive SFG20 Task Checklist */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  SFG20 Task Checklist {target.regime ? `(${target.regime.regimeName})` : '(Optional)'}
                </label>
                <select
                  value={selectedChecklistId}
                  onChange={(e) => {
                    setSelectedChecklistId(e.target.value);
                    setChecklistValues({});
                    setChecklistNotes({});
                  }}
                  className="px-2.5 py-1 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 max-w-full"
                >
                  <option value="">No checklist selected</option>
                  {allChecklistTemplates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      [{tpl.sfg20ScheduleCode}] {tpl.name}
                    </option>
                  ))}
                </select>
              </div>

              {activeChecklistTemplate && (
                <ChecklistExecutionPanel
                  template={activeChecklistTemplate}
                  values={checklistValues}
                  notes={checklistNotes}
                  onChangeValue={(stepId, val) =>
                    setChecklistValues((prev) => ({ ...prev, [stepId]: val }))
                  }
                  onChangeNote={(stepId, noteText) =>
                    setChecklistNotes((prev) => ({ ...prev, [stepId]: noteText }))
                  }
                />
              )}
            </div>

            {/* Certificate / Service Sheet Vault Upload */}
            {onUploadDocument && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <FileCheck2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    <span>
                      {hasStatutorySelected
                        ? 'Attach Statutory Compliance Certificate (Recommended)'
                        : 'Attach PPM Service Sheet / Job Report (Optional)'}
                    </span>
                  </div>
                  {hasStatutorySelected && (
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={requireStatutoryCert}
                        onChange={(e) => setRequireStatutoryCert(e.target.checked)}
                        className="rounded border-slate-300 dark:border-slate-600 text-teal-600 focus:ring-teal-500"
                      />
                      <span>Enforce cert before close</span>
                    </label>
                  )}
                </div>

                {hasStatutorySelected && !certFile && (
                  <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 text-[11px] text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <span>
                      This sign-off includes <strong>Statutory SFG20</strong> plant. Upload the
                      Gas Safe, EICR, LOLER, L8, or BAFE PDF certificate now to link it directly to
                      the asset&apos;s compliance audit trail.
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 cursor-pointer transition-colors">
                    <UploadCloud className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                    <span>{certFile ? 'Replace File' : 'Choose PDF or Photo'}</span>
                    <input
                      type="file"
                      accept="application/pdf,image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const chosen = e.target.files?.[0] || null;
                        if (!chosen) return;
                        const check = validateDocumentFile(chosen);
                        if (!check.valid) {
                          setErrorMessage(check.error || 'Unsupported file.');
                          return;
                        }
                        setErrorMessage(null);
                        setCertFile(chosen);
                      }}
                    />
                  </label>
                  {certFile ? (
                    <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 min-w-0">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate font-medium max-w-[240px]">{certFile.name}</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                        ({formatFileSize(certFile.size)})
                      </span>
                      <button
                        type="button"
                        onClick={() => setCertFile(null)}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Remove file"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      PDF ≤15 MB or JPEG/PNG/WebP ≤5 MB
                    </span>
                  )}
                </div>

                {certFile && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Certificate Type
                      </label>
                      <select
                        value={certType}
                        onChange={(e) => setCertType(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-white"
                      >
                        {UK_CERTIFICATE_TYPES.map((ct) => (
                          <option key={ct} value={ct}>
                            {ct}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Certificate / Ref #
                      </label>
                      <input
                        type="text"
                        maxLength={64}
                        value={certNumber}
                        onChange={(e) => setCertNumber(e.target.value)}
                        placeholder="e.g. CP15-2026-4410"
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Certificate Expiry Date
                      </label>
                      <input
                        type="date"
                        value={certExpiryDate}
                        onChange={(e) => setCertExpiryDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Cert Outcome
                      </label>
                      <select
                        value={certOutcome}
                        onChange={(e) => setCertOutcome(e.target.value as DocumentOutcome)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-white"
                      >
                        <option value="Pass">Pass</option>
                        <option value="Advisory">Advisory</option>
                        <option value="Fail">Fail</option>
                        <option value="N/A">N/A</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300"
              >
                {errorMessage}
              </div>
            )}
          </div>

          {/* Modal Footer */}
          <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {isBulkMode
                ? `${selectedCount} of ${target.assets.length} assets selected`
                : 'Logs history & moves next due date'}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                id="confirm-ppm-complete-btn"
                type="submit"
                disabled={isSubmitting || selectedCount === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    {isBulkMode ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {escalateDefect && onEscalateAfterComplete
                        ? isBulkMode
                          ? `Mark ${selectedCount} Done & Escalate`
                          : 'Confirm PPM Done & Escalate'
                        : isBulkMode
                        ? `Mark ${selectedCount} ${selectedCount === 1 ? 'PPM' : 'PPMs'} Done`
                        : 'Confirm PPM Done'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
    </SlideOverDrawer>
  );
};
