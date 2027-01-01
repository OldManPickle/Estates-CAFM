import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  Flame,
  HardHat,
  Lock,
  PauseCircle,
  PenTool,
  ShieldAlert,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';
import type {
  AssetItem,
  ComplianceDocument,
  ContractorSupplier,
  PermitSafetyChecklistItem,
  PermitToWorkRecord,
  PermitToWorkType,
  PurchaseOrderRecord,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import {
  PERMIT_TYPES_LIST,
  PERMIT_TYPE_META,
  buildPermitVaultDocument,
  computeFireWatchState,
  createDefaultChecklistForType,
  evaluateContractorComplianceGate,
  generateNextPermitNumber,
  generatePermitToWorkPdf,
  getBuildingAsbestosAdvisory,
  getPermitStatusMeta,
} from '../../utils/permitToWorkEngine';
import {
  LifecycleTraceabilityStrip,
  type TraceabilityNode,
} from '../shared/LifecycleTraceabilityStrip';

export interface DigitalPermitDrawerProps {
  isOpen: boolean;
  permit: PermitToWorkRecord | null; // null = create/issue new PTW
  existingPermits: PermitToWorkRecord[];
  orgId: string;
  companyName: string;
  currentUserName: string;
  canEdit: boolean;
  contractors: ContractorSupplier[];
  assets: AssetItem[];
  reactiveJobs: ReactiveBreakdownJob[];
  purchaseOrders: PurchaseOrderRecord[];
  documents: ComplianceDocument[];
  onClose: () => void;
  onSavePermit: (permit: PermitToWorkRecord, autoFileDoc?: ComplianceDocument) => Promise<void> | void;
  onOpenAssetPassport?: (asset: AssetItem) => void;
  onOpenContractorPassport?: (contractor: ContractorSupplier) => void;
  onOpenPoModal?: (po: PurchaseOrderRecord) => void;
}

function toDatetimeLocalInput(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const DigitalPermitDrawer: React.FC<DigitalPermitDrawerProps> = ({
  isOpen,
  permit,
  existingPermits,
  orgId,
  companyName,
  currentUserName,
  canEdit,
  contractors,
  assets,
  reactiveJobs,
  purchaseOrders,
  documents,
  onClose,
  onSavePermit,
  onOpenAssetPassport,
  onOpenContractorPassport,
  onOpenPoModal,
}) => {
  const isNew = !permit;
  const [nowTick, setNowTick] = useState<Date>(() => new Date());

  // Editable form state
  const [permitType, setPermitType] = useState<PermitToWorkType>('hot_works');
  const [title, setTitle] = useState('');
  const [scopeDescription, setScopeDescription] = useState('');
  const [building, setBuilding] = useState('London House');
  const [location, setLocation] = useState('Basement Plant Room');
  const [contractorId, setContractorId] = useState('');
  const [engineerName, setEngineerName] = useState('');
  const [engineerPhone, setEngineerPhone] = useState('');
  const [assetId, setAssetId] = useState('');
  const [reactiveJobId, setReactiveJobId] = useState('');
  const [purchaseOrderId, setPurchaseOrderId] = useState('');
  const [validFrom, setValidFrom] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [firePanelZoneIsolated, setFirePanelZoneIsolated] = useState('');
  const [checklist, setChecklist] = useState<PermitSafetyChecklistItem[]>([]);
  const [asbestosAcknowledged, setAsbestosAcknowledged] = useState(false);

  // Dual Digital Signatures
  const [issuerName, setIssuerName] = useState(currentUserName || 'Estates Manager');
  const [issuerSignedAt, setIssuerSignedAt] = useState<string | undefined>(undefined);
  const [acceptorName, setAcceptorName] = useState('');
  const [acceptorSignedAt, setAcceptorSignedAt] = useState<string | undefined>(undefined);
  const [issuerSignatureDataUrl, setIssuerSignatureDataUrl] = useState<string | undefined>(undefined);
  const [acceptorSignatureDataUrl, setAcceptorSignatureDataUrl] = useState<string | undefined>(undefined);

  // Suspend / Handback flows
  const [showSuspendBox, setShowSuspendBox] = useState(false);
  const [suspendReason, setSuspendReason] = useState('');
  const [handbackNotes, setHandbackNotes] = useState('');
  const [earlyFireWatchOverride, setEarlyFireWatchOverride] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const acceptorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  // Live 1-second timer tick for active 60-min Hot Works fire-watch countdown
  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setInterval(() => setNowTick(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  // Initialise state whenever drawer opens or permit changes
  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    setShowSuspendBox(false);
    setSuspendReason('');
    setEarlyFireWatchOverride(false);

    if (permit) {
      setPermitType(permit.permitType);
      setTitle(permit.title);
      setScopeDescription(permit.scopeDescription || '');
      setBuilding(permit.building);
      setLocation(permit.location);
      setContractorId(permit.contractorId || '');
      setEngineerName(permit.engineerName);
      setEngineerPhone(permit.engineerPhone || '');
      setAssetId(permit.assetId || '');
      setReactiveJobId(permit.reactiveJobId || '');
      setPurchaseOrderId(permit.purchaseOrderId || '');
      setValidFrom(toDatetimeLocalInput(permit.validFrom));
      setValidUntil(toDatetimeLocalInput(permit.validUntil));
      setFirePanelZoneIsolated(permit.firePanelZoneIsolated || '');
      setChecklist(permit.checklist?.length ? permit.checklist : createDefaultChecklistForType(permit.permitType));
      setAsbestosAcknowledged(Boolean(permit.asbestosAcknowledged));
      setIssuerName(permit.issuerName || currentUserName);
      setIssuerSignedAt(permit.issuerSignedAt);
      setAcceptorName(permit.acceptorName || permit.engineerName);
      setAcceptorSignedAt(permit.acceptorSignedAt);
      setIssuerSignatureDataUrl(permit.issuerSignatureDataUrl);
      setAcceptorSignatureDataUrl(permit.acceptorSignatureDataUrl);
      setHandbackNotes(permit.handbackNotes || '');
    } else {
      const start = new Date();
      const end = new Date(start.getTime() + 7 * 3600000);
      const firstContractor = contractors.find((c) => c.status === 'Active') || contractors[0];
      const firstAsset = assets.find((a) => !a.isVirtualParent);
      setPermitType('hot_works');
      setTitle('');
      setScopeDescription('');
      setBuilding(firstAsset?.building || 'London House');
      setLocation(firstAsset?.location || 'Basement Plant Room');
      setContractorId(firstContractor?.id || '');
      setEngineerName(firstContractor?.primaryContactName || '');
      setEngineerPhone(firstContractor?.emergencyPhone || firstContractor?.officePhone || '');
      setAssetId(firstAsset?.id || '');
      setReactiveJobId('');
      setPurchaseOrderId('');
      setValidFrom(toDatetimeLocalInput(start.toISOString()));
      setValidUntil(toDatetimeLocalInput(end.toISOString()));
      setFirePanelZoneIsolated('');
      setChecklist(createDefaultChecklistForType('hot_works'));
      setAsbestosAcknowledged(false);
      setIssuerName(currentUserName || 'Estates Manager');
      setIssuerSignedAt(undefined);
      setAcceptorName(firstContractor?.primaryContactName || '');
      setAcceptorSignedAt(undefined);
      setIssuerSignatureDataUrl(undefined);
      setAcceptorSignatureDataUrl(undefined);
      setHandbackNotes('');
    }
  }, [isOpen, permit, contractors, assets, currentUserName]);

  const selectedContractor = useMemo(
    () => contractors.find((c) => c.id === contractorId) || null,
    [contractors, contractorId]
  );

  const selectedAsset = useMemo(
    () => assets.find((a) => a.id === assetId) || null,
    [assets, assetId]
  );

  const selectedJob = useMemo(
    () => reactiveJobs.find((j) => j.id === reactiveJobId) || null,
    [reactiveJobs, reactiveJobId]
  );

  const selectedPo = useMemo(
    () => purchaseOrders.find((p) => p.id === purchaseOrderId) || null,
    [purchaseOrders, purchaseOrderId]
  );

  const asbestosInfo = useMemo(
    () => getBuildingAsbestosAdvisory(building, location, assets, documents),
    [building, location, assets, documents]
  );

  const liveGate = useMemo(
    () =>
      evaluateContractorComplianceGate({
        contractor: selectedContractor,
        contractorName: permit?.contractorName || selectedContractor?.companyName,
        documents,
        asbestosAcknowledged,
        requiresRams: false,
      }),
    [selectedContractor, permit, documents, asbestosAcknowledged]
  );

  const fireWatch = useMemo(
    () =>
      computeFireWatchState(
        permit
          ? { ...permit, permitType }
          : {
              permitType,
              status: 'draft',
              fireWatchDurationMinutes: permitType === 'hot_works' ? 60 : 0,
            },
        nowTick
      ),
    [permit, permitType, nowTick]
  );

  const physicalAssets = useMemo(
    () => assets.filter((a) => !a.isVirtualParent).slice(0, 120),
    [assets]
  );

  const uniqueBuildings = useMemo(() => {
    const set = new Set<string>(['London House', 'William Goodenough House', 'The Burn']);
    for (const a of assets) {
      if (a.building) set.add(a.building);
    }
    if (building) set.add(building);
    return Array.from(set).sort();
  }, [assets, building]);

  const lifecycleNodes = useMemo<TraceabilityNode[]>(() => {
    const nodes: TraceabilityNode[] = [
      {
        slot: 'asset',
        title: 'Asset',
        entityType: 'asset',
        entityId: selectedAsset?.id,
        label: selectedAsset?.assetCode || permit?.assetCode || building,
        sublabel: selectedAsset?.building || building,
        onClick:
          selectedAsset && onOpenAssetPassport
            ? () => onOpenAssetPassport(selectedAsset)
            : undefined,
      },
      {
        slot: 'work',
        title: 'Job / Work',
        entityType: 'reactive',
        entityId: selectedJob?.id,
        label: selectedJob?.referenceNumber || permit?.reactiveJobRef || 'Planned Maintenance',
        sublabel: selectedJob?.urgency || 'Site Access',
      },
      {
        slot: 'contractor',
        title: 'Contractor',
        entityType: 'contractor',
        entityId: selectedContractor?.id,
        label: selectedContractor?.companyName || permit?.contractorName || 'Select Contractor',
        sublabel: engineerName || undefined,
        statusDot: liveGate.pli.status === 'fail' ? 'critical' : liveGate.pli.status === 'warning' ? 'warning' : 'ok',
        onClick:
          selectedContractor && onOpenContractorPassport
            ? () => onOpenContractorPassport(selectedContractor)
            : undefined,
      },
      {
        slot: 'po',
        title: 'Purchase Order',
        entityType: 'po',
        entityId: selectedPo?.id,
        label: selectedPo?.poNumber || permit?.purchaseOrderNumber || 'No PO linked',
        sublabel: selectedPo
          ? `£${Number(selectedPo.grossAmount ?? selectedPo.netAmount ?? 0).toLocaleString('en-GB')}`
          : undefined,
        onClick:
          selectedPo && onOpenPoModal ? () => onOpenPoModal(selectedPo) : undefined,
      },
      {
        slot: 'certificate',
        title: 'Permit-to-Work',
        entityType: 'document',
        label: permit ? permit.permitNumber : generateNextPermitNumber(existingPermits),
        sublabel: permit ? getPermitStatusMeta(permit.status).label : 'New Issue',
        statusDot:
          permit?.status === 'suspended'
            ? 'critical'
            : permit?.status === 'fire_watch'
            ? 'warning'
            : 'ok',
        isCurrent: true,
      },
    ];
    return nodes;
  }, [
    selectedAsset,
    selectedJob,
    selectedContractor,
    selectedPo,
    permit,
    building,
    engineerName,
    liveGate.pli.status,
    existingPermits,
    onOpenAssetPassport,
    onOpenContractorPassport,
    onOpenPoModal,
  ]);

  if (!isOpen) return null;

  const isLocked = permit?.status === 'closed';
  const typeMeta = PERMIT_TYPE_META[permitType];
  const statusMeta = permit ? getPermitStatusMeta(permit.status) : getPermitStatusMeta('draft');

  const handleChangePermitType = (nextType: PermitToWorkType) => {
    if (isLocked) return;
    setPermitType(nextType);
    if (isNew) {
      setChecklist(createDefaultChecklistForType(nextType));
    }
  };

  const handleToggleCheck = (id: string) => {
    if (isLocked || !canEdit) return;
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, checked: !item.checked } : item))
    );
  };

  // Signature canvas handlers
  const handleCanvasStart = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isLocked || !canEdit) return;
    const canvas = acceptorCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    isDrawingRef.current = true;
    const rect = canvas.getBoundingClientRect();
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  };

  const handleCanvasMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = acceptorCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const handleCanvasEnd = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const canvas = acceptorCanvasRef.current;
    if (canvas) {
      setAcceptorSignatureDataUrl(canvas.toDataURL('image/png'));
      setAcceptorSignedAt(new Date().toISOString());
    }
  };

  const clearAcceptorCanvas = () => {
    const canvas = acceptorCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setAcceptorSignatureDataUrl(undefined);
    setAcceptorSignedAt(undefined);
  };

  const buildPermitRecord = (nextStatus: PermitToWorkRecord['status'], extra: Partial<PermitToWorkRecord> = {}): PermitToWorkRecord => {
    const nowIso = new Date().toISOString();
    const permitNumber = permit?.permitNumber || generateNextPermitNumber(existingPermits);
    const id = permit?.id || `ptw-${orgId}-${Date.now()}`;

    return {
      id,
      orgId,
      permitNumber,
      permitType,
      title: title.trim() || `${typeMeta.label} — ${building} ${location}`,
      scopeDescription: scopeDescription.trim() || undefined,
      status: nextStatus,
      building: building.trim() || 'London House',
      location: location.trim() || 'Plant Room',
      contractorId: selectedContractor?.id || permit?.contractorId,
      contractorName: selectedContractor?.companyName || permit?.contractorName || 'Approved Contractor',
      engineerName: engineerName.trim() || acceptorName.trim() || 'Competent Engineer',
      engineerPhone: engineerPhone.trim() || undefined,
      assetId: selectedAsset?.id || permit?.assetId,
      assetCode: selectedAsset?.assetCode || permit?.assetCode,
      reactiveJobId: selectedJob?.id || permit?.reactiveJobId,
      reactiveJobRef: selectedJob?.referenceNumber || permit?.reactiveJobRef,
      calloutId: permit?.calloutId,
      calloutRef: permit?.calloutRef,
      ppmRegimeId: permit?.ppmRegimeId,
      ppmRegimeName: permit?.ppmRegimeName,
      purchaseOrderId: selectedPo?.id || permit?.purchaseOrderId,
      purchaseOrderNumber: selectedPo?.poNumber || permit?.purchaseOrderNumber,
      siteVisitId: permit?.siteVisitId,
      validFrom: validFrom ? new Date(validFrom).toISOString() : permit?.validFrom || nowIso,
      validUntil: validUntil
        ? new Date(validUntil).toISOString()
        : permit?.validUntil || new Date(Date.now() + typeMeta.defaultHours * 3600000).toISOString(),
      asbestosZoneAdvisory: permit?.asbestosZoneAdvisory || asbestosInfo.advisory,
      asbestosAcknowledged,
      asbestosAcknowledgedAt: asbestosAcknowledged ? permit?.asbestosAcknowledgedAt || nowIso : undefined,
      firePanelZoneIsolated: firePanelZoneIsolated.trim() || undefined,
      checklist,
      fireWatchDurationMinutes: permitType === 'hot_works' ? permit?.fireWatchDurationMinutes || 60 : undefined,
      fireWatchStartedAt: permit?.fireWatchStartedAt,
      fireWatchEndsAt: permit?.fireWatchEndsAt,
      fireWatchCompletedAt: permit?.fireWatchCompletedAt,
      fireWatchCompletedBy: permit?.fireWatchCompletedBy,
      fireWatchNotes: permit?.fireWatchNotes,
      issuerName: issuerName.trim() || currentUserName,
      issuerRole: permit?.issuerRole || 'Estates Operations Manager',
      issuerSignatureDataUrl,
      issuerSignedAt: issuerSignedAt || nowIso,
      acceptorName: acceptorName.trim() || engineerName.trim() || 'Competent Person',
      acceptorCompany: selectedContractor?.companyName || permit?.contractorName,
      acceptorSignatureDataUrl,
      acceptorSignedAt: acceptorSignedAt || nowIso,
      suspendedReason: permit?.suspendedReason,
      suspendedAt: permit?.suspendedAt,
      suspendedBy: permit?.suspendedBy,
      closedAt: permit?.closedAt,
      closedBy: permit?.closedBy,
      handbackNotes: handbackNotes.trim() || permit?.handbackNotes,
      vaultDocumentId: permit?.vaultDocumentId || `doc_ptw_${id}`,
      createdAt: permit?.createdAt || nowIso,
      updatedAt: nowIso,
      ...extra,
    };
  };

  const handleIssueOrUpdate = async () => {
    setFormError(null);
    if (!title.trim()) {
      setFormError('Enter a clear permit title / scope of works.');
      return;
    }
    if (!engineerName.trim()) {
      setFormError('Enter the attending Competent Person / Engineer name.');
      return;
    }
    if (liveGate.pli.status === 'fail') {
      setFormError(
        `Cannot issue permit: ${liveGate.pli.detail} Renew contractor insurance first or use Gate Override.`
      );
      return;
    }
    if (!asbestosAcknowledged) {
      setFormError('UK HSE CAR 2012 requires the contractor to acknowledge the building Asbestos advisory before issuing a permit.');
      return;
    }
    const uncheckedMandatory = checklist.filter((c) => c.mandatory && !c.checked);
    if (uncheckedMandatory.length > 0) {
      setFormError(`Complete all ${uncheckedMandatory.length} mandatory safety pre-checks before activating this permit.`);
      return;
    }

    setIsSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const nextStatus: PermitToWorkRecord['status'] = permit ? permit.status : 'active';
      const updated = buildPermitRecord(nextStatus, {
        issuerSignedAt: issuerSignedAt || nowIso,
        acceptorSignedAt: acceptorSignedAt || nowIso,
      });
      const vaultDoc = buildPermitVaultDocument(updated, currentUserName);
      await onSavePermit(updated, vaultDoc);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const handleStartFireWatch = async () => {
    if (!permit) return;
    setIsSaving(true);
    try {
      const now = new Date();
      const mins = permit.fireWatchDurationMinutes || 60;
      const ends = new Date(now.getTime() + mins * 60000);
      const updated = buildPermitRecord('fire_watch', {
        fireWatchStartedAt: now.toISOString(),
        fireWatchEndsAt: ends.toISOString(),
      });
      await onSavePermit(updated);
    } finally {
      setIsSaving(false);
    }
  };

  const handleHandbackAndClose = async () => {
    if (!permit) return;
    setFormError(null);
    if (fireWatch.isApplicable && !fireWatch.canHandbackWithoutOverride && !earlyFireWatchOverride) {
      setFormError(
        `60-minute Hot Works Fire-Watch still has ${fireWatch.remainingFormatted} remaining. Wait for countdown completion or tick the Estates Manager thermal-clearance override.`
      );
      return;
    }
    setIsSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const updated = buildPermitRecord('closed', {
        fireWatchCompletedAt: fireWatch.isApplicable ? nowIso : permit.fireWatchCompletedAt,
        fireWatchCompletedBy: fireWatch.isApplicable ? currentUserName : permit.fireWatchCompletedBy,
        fireWatchNotes:
          fireWatch.isApplicable
            ? handbackNotes.trim() || 'Post-work thermal camera & visual fire-watch clear; fire panel zone restored.'
            : permit.fireWatchNotes,
        closedAt: nowIso,
        closedBy: currentUserName,
        handbackNotes:
          handbackNotes.trim() ||
          'Work area inspected clear, isolations/fire panel zones restored, and permit handed back.',
      });
      const vaultDoc = buildPermitVaultDocument(updated, currentUserName);
      await onSavePermit(updated, vaultDoc);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const handleSuspendPermit = async () => {
    if (!permit) return;
    if (suspendReason.trim().length < 6) {
      setFormError('Enter a clear reason for suspending this Permit-to-Work.');
      return;
    }
    setIsSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const updated = buildPermitRecord('suspended', {
        suspendedReason: suspendReason.trim(),
        suspendedAt: nowIso,
        suspendedBy: currentUserName,
      });
      const vaultDoc = buildPermitVaultDocument(updated, currentUserName);
      await onSavePermit(updated, vaultDoc);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    try {
      const snapshot = buildPermitRecord(permit?.status || 'active');
      await generatePermitToWorkPdf(snapshot, companyName);
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Digital Permit-to-Work Drawer"
    >
      <div className="w-full max-w-5xl bg-[#F8F9FA] dark:bg-slate-950 h-full shadow-2xl border-l border-[#E5E7EB] dark:border-slate-800 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="px-5 py-3.5 bg-white dark:bg-slate-900 border-b border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Permit-to-Work drawer"
              className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                Estates CAFM · Digital Permit-to-Work (PTW)
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-[#111827] dark:text-white truncate">
                  {permit
                    ? `${permit.permitNumber} · ${permit.title}`
                    : `Issue New Permit (${generateNextPermitNumber(existingPermits)})`}
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusMeta.badgeClass}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                  <span>
                    {permit?.status === 'fire_watch' && fireWatch.isActive
                      ? `ACTIVE · FIRE WATCH ${fireWatch.remainingFormatted} REMAINING`
                      : statusMeta.label}
                  </span>
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isExportingPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 cursor-pointer shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExportingPdf ? 'Generating…' : 'Download Permit PDF'}</span>
          </button>
        </div>

        {/* Clickable Horizontal Lifecycle Chain */}
        <div className="px-5 py-2.5 bg-white/80 dark:bg-slate-900/70 border-b border-[#E5E7EB] dark:border-slate-800">
          <LifecycleTraceabilityStrip nodes={lifecycleNodes} />
        </div>

        {/* Main Scrollable Two-Column Workspace */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {formError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-medium flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
              <span>{formError}</span>
            </div>
          )}

          {permit?.status === 'suspended' && permit.suspendedReason && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200">
              <strong>Permit Suspended</strong> by {permit.suspendedBy || 'Estates'}: {permit.suspendedReason}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* LEFT COLUMN: Classification, Scope, Vault Pre-Checks & UK HSE Asbestos Box */}
            <div className="space-y-4">
              {/* Permit Type & Classification */}
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#111827] dark:text-white">
                    Permit Category &amp; Classification
                  </h3>
                  <span className="text-[10px] font-medium text-[#6B7280] dark:text-slate-400">
                    {typeMeta.hseReference}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {PERMIT_TYPES_LIST.map((t) => {
                    const active = permitType === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        disabled={isLocked || !canEdit}
                        onClick={() => handleChangePermitType(t.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer disabled:cursor-default ${
                          active
                            ? t.id === 'hot_works'
                              ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-400 text-amber-900 dark:text-amber-200'
                              : 'bg-[#111827] dark:bg-teal-600 border-[#111827] dark:border-teal-600 text-white'
                            : 'bg-white dark:bg-slate-950 border-[#E5E7EB] dark:border-slate-700 text-[#6B7280] dark:text-slate-300 hover:text-[#111827]'
                        }`}
                      >
                        {t.id === 'hot_works' ? (
                          <Flame className="w-3.5 h-3.5 text-amber-600" />
                        ) : t.id === 'electrical_isolation' ? (
                          <Zap className="w-3.5 h-3.5" />
                        ) : (
                          <HardHat className="w-3.5 h-3.5" />
                        )}
                        <span>{t.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2.5 pt-1">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 mb-1">
                      Permit Work Title *
                    </label>
                    <input
                      type="text"
                      disabled={isLocked || !canEdit}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Plant Room Brazing & Primary Valve Replacement"
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-white outline-none focus:border-slate-400"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 mb-1">
                        Building / Site
                      </label>
                      <select
                        disabled={isLocked || !canEdit}
                        value={building}
                        onChange={(e) => setBuilding(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-white"
                      >
                        {uniqueBuildings.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 mb-1">
                        Exact Work Zone / Room
                      </label>
                      <input
                        type="text"
                        disabled={isLocked || !canEdit}
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="e.g. Basement Plant Room — Bay 2"
                        className="w-full px-2.5 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 mb-1">
                        Contractor Company
                      </label>
                      <select
                        disabled={isLocked || !canEdit}
                        value={contractorId}
                        onChange={(e) => {
                          const nextId = e.target.value;
                          setContractorId(nextId);
                          const c = contractors.find((item) => item.id === nextId);
                          if (c && !engineerName) {
                            setEngineerName(c.primaryContactName || '');
                            setAcceptorName(c.primaryContactName || '');
                            setEngineerPhone(c.emergencyPhone || c.officePhone || '');
                          }
                        }}
                        className="w-full px-2.5 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-white"
                      >
                        <option value="">Select Contractor…</option>
                        {contractors.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.companyName} ({c.tradeCategory})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 mb-1">
                        Attending Engineer *
                      </label>
                      <input
                        type="text"
                        disabled={isLocked || !canEdit}
                        value={engineerName}
                        onChange={(e) => {
                          setEngineerName(e.target.value);
                          if (!acceptorSignedAt) setAcceptorName(e.target.value);
                        }}
                        placeholder="e.g. Mark Davies"
                        className="w-full px-2.5 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Linked Asset / Job / PO */}
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-[#6B7280] dark:text-slate-400 mb-1">
                        Linked Asset
                      </label>
                      <select
                        disabled={isLocked || !canEdit}
                        value={assetId}
                        onChange={(e) => setAssetId(e.target.value)}
                        className="w-full px-2 py-1.5 text-[11px] rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-white"
                      >
                        <option value="">None</option>
                        {physicalAssets.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.assetCode}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-[#6B7280] dark:text-slate-400 mb-1">
                        Linked Breakdown
                      </label>
                      <select
                        disabled={isLocked || !canEdit}
                        value={reactiveJobId}
                        onChange={(e) => setReactiveJobId(e.target.value)}
                        className="w-full px-2 py-1.5 text-[11px] rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-white"
                      >
                        <option value="">None</option>
                        {reactiveJobs.slice(0, 40).map((j) => (
                          <option key={j.id} value={j.id}>
                            {j.referenceNumber}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-[#6B7280] dark:text-slate-400 mb-1">
                        Linked PO
                      </label>
                      <select
                        disabled={isLocked || !canEdit}
                        value={purchaseOrderId}
                        onChange={(e) => setPurchaseOrderId(e.target.value)}
                        className="w-full px-2 py-1.5 text-[11px] rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-white"
                      >
                        <option value="">None</option>
                        {purchaseOrders.slice(0, 40).map((po) => (
                          <option key={po.id} value={po.id}>
                            {po.poNumber}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Validity Window */}
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#111827] dark:text-white inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    <span>Validity Window</span>
                  </h3>
                  <span className="text-[11px] text-[#6B7280] dark:text-slate-400">
                    Shift-limited permit control
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-semibold text-[#6B7280] dark:text-slate-400 mb-1">
                      Valid From
                    </label>
                    <input
                      type="datetime-local"
                      disabled={isLocked || !canEdit}
                      value={validFrom}
                      onChange={(e) => setValidFrom(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-[#6B7280] dark:text-slate-400 mb-1">
                      Valid Until (Auto-Expiry)
                    </label>
                    <input
                      type="datetime-local"
                      disabled={isLocked || !canEdit}
                      value={validUntil}
                      onChange={(e) => setValidUntil(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Automated Live Vault Pre-Checks */}
              <div
                className={`rounded-xl p-4 border space-y-2 ${
                  liveGate.pli.status === 'fail'
                    ? 'bg-rose-50/70 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800'
                    : 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70'
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-[#111827] dark:text-white inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Automated Live Vault Pre-Checks</span>
                  </h3>
                  <span className="text-[10px] font-semibold text-[#6B7280] dark:text-slate-400">
                    Synced with Contractor Directory &amp; SFG20 Vault
                  </span>
                </div>
                <ul className="space-y-1.5 text-xs">
                  {[liveGate.pli, liveGate.accreditation, liveGate.rams].map((chk, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      {chk.status === 'fail' ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                      ) : chk.status === 'warning' ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      )}
                      <span className="text-[#111827] dark:text-slate-200">
                        <strong>{chk.label}:</strong> {chk.detail}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* UK HSE Asbestos Warning Box */}
              <div className="rounded-xl p-4 bg-rose-50/80 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-800 dark:text-rose-300">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>UK HSE Asbestos Management Check (CAR 2012)</span>
                  </span>
                  <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-900 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                    {asbestosInfo.registerRef}
                  </span>
                </div>
                <p className="text-xs text-rose-950 dark:text-rose-200 leading-relaxed">
                  {permit?.asbestosZoneAdvisory || asbestosInfo.advisory}
                </p>
                <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    disabled={isLocked || !canEdit}
                    checked={asbestosAcknowledged}
                    onChange={(e) => setAsbestosAcknowledged(e.target.checked)}
                    className="w-4 h-4 rounded border-rose-400 text-rose-600 focus:ring-rose-500"
                  />
                  <span className="text-xs font-semibold text-[#111827] dark:text-white">
                    Contractor has inspected the Asbestos advisory &amp; site safety rules
                  </span>
                </label>
              </div>
            </div>

            {/* RIGHT COLUMN: Safety Checklist, 60-Min Hot Works Timer, Dual Digital Signatures */}
            <div className="space-y-4">
              {/* Safety Checklist & Fire Panel Zone Isolation */}
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#111827] dark:text-white">
                    {typeMeta.label} Safety Checklist
                  </h3>
                  <span className="text-[11px] font-mono font-semibold text-[#6B7280] dark:text-slate-400">
                    {checklist.filter((c) => c.checked).length}/{checklist.length} verified
                  </span>
                </div>

                <div className="space-y-2">
                  {checklist.map((item) => (
                    <label
                      key={item.id}
                      className={`flex items-start gap-2.5 p-2.5 rounded-lg border transition-colors cursor-pointer ${
                        item.checked
                          ? 'bg-slate-50/80 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                          : 'bg-white dark:bg-slate-950 border-[#E5E7EB] dark:border-slate-800 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={isLocked || !canEdit}
                        checked={item.checked}
                        onChange={() => handleToggleCheck(item.id)}
                        className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#111827] focus:ring-slate-500"
                      />
                      <span className="text-xs text-[#111827] dark:text-slate-100 leading-snug">
                        {item.label}
                        {item.mandatory && (
                          <span className="ml-1.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                            Required
                          </span>
                        )}
                      </span>
                    </label>
                  ))}
                </div>

                {permitType === 'hot_works' && (
                  <div className="pt-1">
                    <label className="block text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 mb-1">
                      Fire Alarm Panel Zone Isolated (if applicable)
                    </label>
                    <input
                      type="text"
                      disabled={isLocked || !canEdit}
                      value={firePanelZoneIsolated}
                      onChange={(e) => setFirePanelZoneIsolated(e.target.value)}
                      placeholder="e.g. Fire Panel Zone 4 (Basement Plant Room) — Estates logged"
                      className="w-full px-3 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-white"
                    />
                  </div>
                )}
              </div>

              {/* 60-Minute Hot Works Post-Work Fire-Watch Timer */}
              {permitType === 'hot_works' && (
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800/80 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300 inline-flex items-center gap-1.5">
                        <Flame className="w-4 h-4 text-amber-600" />
                        <span>60-Minute Post-Work Fire-Watch Timer</span>
                      </h3>
                      <p className="text-[11px] text-[#6B7280] dark:text-slate-400 mt-0.5">
                        Continuous observation mandatory post-brazing / welding before handback (RC7 / HSG168).
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-lg font-extrabold tabular-nums text-[#111827] dark:text-white">
                        {fireWatch.isComplete ? 'CLEAR' : fireWatch.remainingFormatted}
                      </div>
                      <div className="text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                        {fireWatch.isComplete
                          ? 'Fire-watch verified'
                          : fireWatch.isActive
                          ? 'Counting down live'
                          : 'Ready to start'}
                      </div>
                    </div>
                  </div>

                  {/* Progress Track */}
                  <div className="space-y-1">
                    <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          fireWatch.isComplete ? 'bg-emerald-600' : 'bg-[#111827] dark:bg-amber-500'
                        }`}
                        style={{ width: `${fireWatch.percentElapsed}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#6B7280] dark:text-slate-400 font-mono">
                      <span>{fireWatch.percentElapsed}% elapsed</span>
                      <span>60:00 mandatory watch</span>
                    </div>
                  </div>

                  {permit && permit.status === 'active' && !permit.fireWatchStartedAt && canEdit && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={handleStartFireWatch}
                      className="w-full py-2 px-3 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white transition-colors cursor-pointer"
                    >
                      Hot Works Finished — Start 60-Min Fire-Watch Countdown
                    </button>
                  )}

                  {permit && !fireWatch.canHandbackWithoutOverride && !isLocked && canEdit && (
                    <label className="flex items-start gap-2 pt-1 text-[11px] text-[#6B7280] dark:text-slate-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={earlyFireWatchOverride}
                        onChange={(e) => setEarlyFireWatchOverride(e.target.checked)}
                        className="mt-0.5 rounded border-slate-300"
                      />
                      <span>
                        Estates Officer thermal-camera verified clear early (override 60-min lock for handback)
                      </span>
                    </label>
                  )}
                </div>
              )}

              {/* Dual Digital Signatures */}
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#111827] dark:text-white inline-flex items-center gap-1.5">
                    <PenTool className="w-3.5 h-3.5 text-slate-500" />
                    <span>Dual Digital Signatures</span>
                  </h3>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                    <FileCheck2 className="w-3 h-3" />
                    <span>Auto-files PDF to Vault</span>
                  </span>
                </div>

                {/* Issuing Estates Officer */}
                <div className="p-3 rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[#111827] dark:text-white">
                      Issuing Estates Officer
                    </div>
                    <div className="text-[10px] text-[#6B7280] dark:text-slate-400">
                      {issuerName} ·{' '}
                      {issuerSignedAt
                        ? `Signed ${issuerSignedAt.slice(11, 16)}`
                        : 'Signs automatically on permit issue'}
                    </div>
                  </div>
                  <div
                    className="text-lg italic font-serif text-[#111827] dark:text-slate-100 px-3 py-1 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-700 shrink-0"
                    style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                  >
                    {issuerName || currentUserName}
                  </div>
                </div>

                {/* Accepting Competent Person */}
                <div className="p-3 rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-[#111827] dark:text-white">
                        Accepting Competent Person (Contractor)
                      </div>
                      <div className="text-[10px] text-[#6B7280] dark:text-slate-400">
                        {acceptorName || engineerName || 'Pending name'} ·{' '}
                        {acceptorSignedAt
                          ? `Signed ${acceptorSignedAt.slice(11, 16)}`
                          : 'Draw below or use typed signature'}
                      </div>
                    </div>
                    <div
                      className="text-lg italic font-serif text-[#111827] dark:text-slate-100 px-3 py-1 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-700 shrink-0"
                      style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                    >
                      {acceptorName || engineerName || 'Signature'}
                    </div>
                  </div>

                  {!isLocked && canEdit && (
                    <div className="space-y-1.5">
                      <canvas
                        ref={acceptorCanvasRef}
                        width={420}
                        height={68}
                        onPointerDown={handleCanvasStart}
                        onPointerMove={handleCanvasMove}
                        onPointerUp={handleCanvasEnd}
                        onPointerLeave={handleCanvasEnd}
                        className="w-full h-[68px] rounded-lg bg-white border border-dashed border-slate-300 cursor-crosshair touch-none"
                      />
                      <div className="flex items-center justify-between text-[10px] text-[#6B7280]">
                        <span>Optional: draw contractor signature with mouse/touchpad</span>
                        <button
                          type="button"
                          onClick={clearAcceptorCanvas}
                          className="font-semibold text-slate-600 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        >
                          Clear pad
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Handback / Closure Notes (when inspecting existing active/fire_watch permit) */}
              {permit && !isLocked && canEdit && (
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-4 space-y-2">
                  <label className="block text-xs font-bold text-[#111827] dark:text-white">
                    Handback &amp; Restoration Notes
                  </label>
                  <textarea
                    rows={2}
                    value={handbackNotes}
                    onChange={(e) => setHandbackNotes(e.target.value)}
                    placeholder="Confirm area left clean/safe, LOTO locks removed, Fire Panel Zone restored to normal…"
                    className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-white"
                  />
                </div>
              )}

              {/* Suspend Reason Box */}
              {showSuspendBox && permit && !isLocked && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 p-4 space-y-2">
                  <label className="block text-xs font-bold text-rose-900 dark:text-rose-200">
                    Reason for Immediate Permit Suspension *
                  </label>
                  <input
                    type="text"
                    value={suspendReason}
                    onChange={(e) => setSuspendReason(e.target.value)}
                    placeholder="e.g. Fire alarm activation / unsafe hot-work shielding observed"
                    className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-950 border border-rose-300 dark:border-rose-800 text-[#111827] dark:text-white"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowSuspendBox(false)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={handleSuspendPermit}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                    >
                      Confirm Suspend Permit
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sticky Footer Bar */}
        <div className="px-5 py-3.5 bg-white dark:bg-slate-900 border-t border-[#E5E7EB] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            {permit && !isLocked && canEdit && (
              <button
                type="button"
                onClick={() => setShowSuspendBox((p) => !p)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-950 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 cursor-pointer"
              >
                <PauseCircle className="w-3.5 h-3.5" />
                <span>Suspend Permit</span>
              </button>
            )}
            {isLocked && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B7280] dark:text-slate-400">
                <Lock className="w-3.5 h-3.5" />
                <span>Closed &amp; locked in immutable HSE audit record</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              Close
            </button>

            {!isLocked && canEdit && isNew && (
              <button
                type="button"
                id="ptw-issue-submit-btn"
                disabled={isSaving}
                onClick={handleIssueOrUpdate}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#111827] dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white cursor-pointer disabled:opacity-50"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{isSaving ? 'Issuing…' : 'Issue Permit & File to Vault'}</span>
              </button>
            )}

            {!isLocked && canEdit && permit && (
              <>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleIssueOrUpdate}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-[#111827] dark:text-white cursor-pointer"
                >
                  Save Changes
                </button>
                <button
                  type="button"
                  id="ptw-handback-close-btn"
                  disabled={isSaving}
                  onClick={handleHandbackAndClose}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#111827] dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {permitType === 'hot_works'
                      ? 'Complete Fire-Watch & Handback Permit'
                      : 'Handback & Close Permit'}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
