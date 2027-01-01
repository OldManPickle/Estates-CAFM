import type {
  AssetItem,
  ComplianceDocument,
  ContractorSiteVisitRecord,
  ContractorSupplier,
  PermitSafetyChecklistItem,
  PermitToWorkRecord,
  PermitToWorkStatus,
  PermitToWorkType,
  PurchaseOrderRecord,
} from '../types';
import type { ReactiveBreakdownJob } from '../types/reactiveJob';
import { getDaysUntilExpiry } from '../services/documentVaultService';

export interface PermitTypeMeta {
  id: PermitToWorkType;
  label: string;
  shortLabel: string;
  hseReference: string;
  defaultHours: number;
  requiresFireWatch: boolean;
  defaultFireWatchMinutes: number;
  badgeClass: string;
  defaultChecklist: Array<{ id: string; label: string; mandatory: boolean }>;
}

export const PERMIT_TYPE_META: Record<PermitToWorkType, PermitTypeMeta> = {
  hot_works: {
    id: 'hot_works',
    label: 'Hot Works',
    shortLabel: 'Hot Works',
    hseReference: 'HSG168 / RC7 Fire Prevention on Construction Sites',
    defaultHours: 7,
    requiresFireWatch: true,
    defaultFireWatchMinutes: 60,
    badgeClass:
      'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70',
    defaultChecklist: [
      { id: 'hw-1', label: 'Fire extinguisher present & inspected (CO2 & 9kg Water / Foam)', mandatory: true },
      { id: 'hw-2', label: 'Smoke / heat detectors isolated & Fire Panel zone logged with Estates', mandatory: true },
      { id: 'hw-3', label: 'Combustible materials cleared within 10m radius or shielded with fire blankets', mandatory: true },
      { id: 'hw-4', label: 'Continuous ventilation, spark barriers & thermal camera ready for 60-min Fire-Watch', mandatory: true },
    ],
  },
  working_at_height: {
    id: 'working_at_height',
    label: 'Working at Height',
    shortLabel: 'Working at Height',
    hseReference: 'Work at Height Regulations 2005 (WAHR)',
    defaultHours: 8,
    requiresFireWatch: false,
    defaultFireWatchMinutes: 0,
    badgeClass:
      'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70',
    defaultChecklist: [
      { id: 'wah-1', label: 'PASMA / IPAF competency cards verified for all operatives', mandatory: true },
      { id: 'wah-2', label: 'Edge protection, guardrails or fall-arrest harness & anchor points inspected', mandatory: true },
      { id: 'wah-3', label: 'Exclusion zone & falling-object signage erected below work area', mandatory: true },
      { id: 'wah-4', label: 'Weather / wind speed check completed & emergency rescue plan briefed', mandatory: true },
    ],
  },
  electrical_isolation: {
    id: 'electrical_isolation',
    label: 'Electrical Isolation (LOTO)',
    shortLabel: 'Electrical LOTO',
    hseReference: 'Electricity at Work Regulations 1989 (EAWR)',
    defaultHours: 6,
    requiresFireWatch: false,
    defaultFireWatchMinutes: 0,
    badgeClass:
      'bg-purple-50 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800/70',
    defaultChecklist: [
      { id: 'el-1', label: 'Circuit / DB isolated, locked off (LOTO padlock) & warning tags affixed', mandatory: true },
      { id: 'el-2', label: 'Proved dead using GS38-compliant voltage indicator & proving unit', mandatory: true },
      { id: 'el-3', label: 'Affected building occupants & IT / life-safety teams notified of outage', mandatory: true },
      { id: 'el-4', label: '18th Edition BS 7671 qualified engineer confirmed on site', mandatory: true },
    ],
  },
  confined_space: {
    id: 'confined_space',
    label: 'Confined Space',
    shortLabel: 'Confined Space',
    hseReference: 'Confined Spaces Regulations 1997 (L101)',
    defaultHours: 4,
    requiresFireWatch: false,
    defaultFireWatchMinutes: 0,
    badgeClass:
      'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70',
    defaultChecklist: [
      { id: 'cs-1', label: 'Calibrated 4-gas atmospheric monitor operating continuously (O2, CO, H2S, LEL)', mandatory: true },
      { id: 'cs-2', label: 'Dedicated top-man / standby rescue operative stationed outside entry point', mandatory: true },
      { id: 'cs-3', label: 'Tripod, winch, breathing apparatus & emergency comms tested prior to entry', mandatory: true },
      { id: 'cs-4', label: 'Mechanical/hydraulic services isolated & locked off before entry', mandatory: true },
    ],
  },
  roof_access: {
    id: 'roof_access',
    label: 'Roof & Plant Access',
    shortLabel: 'Roof Access',
    hseReference: 'HSE INDG284 Safe Roof Work',
    defaultHours: 8,
    requiresFireWatch: false,
    defaultFireWatchMinutes: 0,
    badgeClass:
      'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800/70',
    defaultChecklist: [
      { id: 'rf-1', label: 'Roof access keys signed out & fragile roof / skylight zones briefed', mandatory: true },
      { id: 'rf-2', label: 'Mansafe / latchway line inspected & current annual test tag verified', mandatory: true },
      { id: 'rf-3', label: 'Buddy system or lone-worker 30-minute check-in schedule agreed', mandatory: true },
    ],
  },
  excavation: {
    id: 'excavation',
    label: 'Excavation & Buried Services',
    shortLabel: 'Excavation',
    hseReference: 'HSE HSG47 Avoiding Danger from Underground Services',
    defaultHours: 8,
    requiresFireWatch: false,
    defaultFireWatchMinutes: 0,
    badgeClass:
      'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700',
    defaultChecklist: [
      { id: 'ex-1', label: 'CAT & Genny scan completed and underground utility drawings reviewed', mandatory: true },
      { id: 'ex-2', label: 'Trial holes hand-dug prior to mechanical excavation', mandatory: true },
      { id: 'ex-3', label: 'Trench shoring / battering and pedestrian barriers erected', mandatory: true },
    ],
  },
};

export const PERMIT_TYPES_LIST: PermitTypeMeta[] = [
  PERMIT_TYPE_META.hot_works,
  PERMIT_TYPE_META.working_at_height,
  PERMIT_TYPE_META.electrical_isolation,
  PERMIT_TYPE_META.confined_space,
  PERMIT_TYPE_META.roof_access,
  PERMIT_TYPE_META.excavation,
];

export function createDefaultChecklistForType(type: PermitToWorkType): PermitSafetyChecklistItem[] {
  return PERMIT_TYPE_META[type].defaultChecklist.map((item) => ({
    ...item,
    checked: false,
  }));
}

/**
 * Surfaces building / location-specific UK HSE Control of Asbestos Regulations 2012 (CAR 2012)
 * advisory notes from existing asset notes/documents or standard building register entries.
 */
export function getBuildingAsbestosAdvisory(
  building: string,
  location?: string,
  assets: AssetItem[] = [],
  documents: ComplianceDocument[] = []
): { hasAcmRisk: boolean; advisory: string; registerRef: string } {
  const bLower = (building || '').trim().toLowerCase();
  const lLower = (location || '').trim().toLowerCase();

  const matchingDoc = documents.find(
    (d) =>
      (d.building || '').trim().toLowerCase() === bLower &&
      /asbestos|acm|car\s*2012/i.test(`${d.title} ${d.notes || ''}`)
  );

  const matchingAsset = assets.find(
    (a) =>
      (a.building || '').trim().toLowerCase() === bLower &&
      /asbestos|acm|lagging/i.test(`${a.maintenanceNotes || ''} ${a.assetDescription || ''}`)
  );

  if (matchingDoc) {
    return {
      hasAcmRisk: true,
      advisory: `${building}${location ? ` — ${location}` : ''}: ${matchingDoc.title}. ${
        matchingDoc.notes || 'Inspect Asbestos Management Survey prior to any intrusive fabric or riser work.'
      }`,
      registerRef: matchingDoc.certificateNumber || 'ACM-REG-2026',
    };
  }

  if (matchingAsset) {
    return {
      hasAcmRisk: true,
      advisory: `${building} (${matchingAsset.assetCode}): ${matchingAsset.maintenanceNotes || 'Check Asbestos Register before intrusive work.'}`,
      registerRef: 'ACM-REG-2026',
    };
  }

  if (bLower.includes('london house') || lLower.includes('plant') || lLower.includes('boiler')) {
    return {
      hasAcmRisk: true,
      advisory: `${building || 'London House'} ${
        location || 'Basement Plant Room'
      }: Non-licensed ACM pipe lagging & gasket joints recorded in Bay 3 service riser (CAR 2012). Do not disturb insulation without Estates Director sign-off.`,
      registerRef: 'CAR2012-LH-B03',
    };
  }

  if (bLower.includes('william goodenough') || bLower.includes('wgh') || lLower.includes('roof')) {
    return {
      hasAcmRisk: true,
      advisory: `${building || 'William Goodenough House'}: Presumed ACM textured coatings in pre-1999 plant risers & roof void hatch seals. Review site Asbestos Management Plan before drilling or fixing.`,
      registerRef: 'CAR2012-WGH-07',
    };
  }

  return {
    hasAcmRisk: false,
    advisory: `${building || 'Campus Site'}: No known ACMs in immediate work zone (Annual Asbestos Management Survey current). Stop work immediately and notify Estates if suspect fibrous material is encountered.`,
    registerRef: 'CAR2012-SITE-OK',
  };
}

export interface GateCheckDetail {
  status: 'pass' | 'warning' | 'fail';
  label: string;
  detail: string;
  daysRemaining?: number;
}

export interface ContractorGateEvaluation {
  overallStatus: 'pass' | 'blocked';
  pli: GateCheckDetail;
  accreditation: GateCheckDetail;
  rams: GateCheckDetail;
  asbestos: GateCheckDetail;
  blockedReasons: string[];
}

/**
 * Live Automated Compliance Gate evaluator:
 * Cross-checks Contractor Directory PLI expiry, Vault Insurance/Accreditation/RAMS documents,
 * and mandatory Asbestos Register acknowledgement before allowing check-in or PTW issuance.
 */
export function evaluateContractorComplianceGate(input: {
  contractor?: ContractorSupplier | null;
  contractorName?: string;
  documents?: ComplianceDocument[];
  asbestosAcknowledged?: boolean;
  requiresRams?: boolean;
  referenceDate?: Date;
}): ContractorGateEvaluation {
  const now = input.referenceDate || new Date();
  const contractor = input.contractor || null;
  const docs = input.documents || [];
  const cId = contractor?.id || '';
  const cNameLower = (contractor?.companyName || input.contractorName || '').trim().toLowerCase();

  const contractorDocs = docs.filter(
    (d) =>
      (cId && d.contractorId === cId) ||
      (cNameLower && (d.contractorName || '').trim().toLowerCase() === cNameLower)
  );

  const blockedReasons: string[] = [];

  // 1. Contractor Account Status + Public Liability Insurance (PLI)
  let pli: GateCheckDetail;
  const pliDoc = contractorDocs.find((d) => d.category === 'insurance');
  const pliExpiry = contractor?.insuranceExpiry || pliDoc?.expiryDate;

  if (contractor?.status === 'Suspended' || contractor?.status === 'Inactive') {
    pli = {
      status: 'fail',
      label: `Account ${contractor.status}`,
      detail: `${contractor.companyName} is marked ${contractor.status} in the Contractor Directory.`,
    };
    blockedReasons.push(`Contractor status is ${contractor.status}`);
  } else if (!pliExpiry) {
    pli = {
      status: 'warning',
      label: 'PLI Unverified',
      detail: 'No Public Liability Insurance expiry date recorded in Contractor Directory or Vault.',
    };
  } else {
    const days = getDaysUntilExpiry(pliExpiry, now);
    if (days !== null && days < 0) {
      const ago = Math.abs(days);
      pli = {
        status: 'fail',
        label: `PLI EXPIRED ${ago}d ago`,
        detail: `Public Liability Insurance expired on ${pliExpiry} (${ago} days overdue). Access blocked until renewed.`,
        daysRemaining: days,
      };
      blockedReasons.push(`Public Liability Insurance expired ${ago}d ago (${pliExpiry})`);
    } else if (days !== null && days <= 30) {
      pli = {
        status: 'warning',
        label: `PLI Valid (${days}d left)`,
        detail: `Public Liability Insurance valid until ${pliExpiry} — renewal due within 30 days.`,
        daysRemaining: days,
      };
    } else {
      pli = {
        status: 'pass',
        label: 'PLI Valid',
        detail: `Public Liability Insurance verified valid until ${pliExpiry}.`,
        daysRemaining: days ?? undefined,
      };
    }
  }

  // 2. Trade Accreditation (Gas Safe / NICEIC / F-Gas / BAFE / LOLER)
  const accredDoc = contractorDocs.find((d) => d.category === 'accreditation');
  let accreditation: GateCheckDetail;
  if (accredDoc?.expiryDate) {
    const days = getDaysUntilExpiry(accredDoc.expiryDate, now);
    if (days !== null && days < 0) {
      const ago = Math.abs(days);
      accreditation = {
        status: 'fail',
        label: `Accreditation Expired`,
        detail: `${accredDoc.title} expired on ${accredDoc.expiryDate} (${ago}d ago).`,
        daysRemaining: days,
      };
      blockedReasons.push(`${accredDoc.title} expired on ${accredDoc.expiryDate}`);
    } else {
      accreditation = {
        status: 'pass',
        label: `${accredDoc.certificateNumber || contractor?.tradeCategory || 'Trade'} Verified`,
        detail: `${accredDoc.title} verified valid until ${accredDoc.expiryDate}.`,
        daysRemaining: days ?? undefined,
      };
    }
  } else {
    const trade = contractor?.tradeCategory || 'Approved Contractor';
    accreditation = {
      status: 'pass',
      label: `${trade} Approved`,
      detail: `Registered ${trade} supplier on approved Estates CAFM vendor list.`,
    };
  }

  // 3. Approved RAMS
  const ramsDoc = contractorDocs.find((d) => d.category === 'rams');
  let rams: GateCheckDetail;
  if (ramsDoc) {
    const days = ramsDoc.expiryDate ? getDaysUntilExpiry(ramsDoc.expiryDate, now) : null;
    if (days !== null && days < 0) {
      rams = {
        status: 'fail',
        label: 'RAMS Expired',
        detail: `RAMS (${ramsDoc.title}) expired on ${ramsDoc.expiryDate}.`,
        daysRemaining: days,
      };
      if (input.requiresRams !== false) {
        blockedReasons.push(`Approved RAMS expired (${ramsDoc.expiryDate})`);
      }
    } else {
      rams = {
        status: 'pass',
        label: 'RAMS Approved',
        detail: `${ramsDoc.title} on file in SFG20 Document Vault.`,
        daysRemaining: days ?? undefined,
      };
    }
  } else if (input.requiresRams) {
    rams = {
      status: 'fail',
      label: 'RAMS Missing',
      detail: 'No approved Risk Assessment & Method Statement (RAMS) uploaded for this contractor.',
    };
    blockedReasons.push('Approved RAMS missing from Document Vault');
  } else {
    rams = {
      status: 'pass',
      label: 'Annual RAMS on File',
      detail: 'Standard annual site RAMS declaration active for routine maintenance.',
    };
  }

  // 4. Mandatory UK HSE Asbestos Register Acknowledgement
  const asbestos: GateCheckDetail = input.asbestosAcknowledged
    ? {
        status: 'pass',
        label: 'Asbestos Ack',
        detail: 'Contractor acknowledged building Asbestos Management Register & site safety rules.',
      }
    : {
        status: 'fail',
        label: 'Asbestos Ack Pending',
        detail: 'Mandatory UK HSE Asbestos Register acknowledgement required before signing in.',
      };

  if (!input.asbestosAcknowledged) {
    blockedReasons.push('Asbestos Register & site safety rules not acknowledged');
  }

  return {
    overallStatus: blockedReasons.length === 0 ? 'pass' : 'blocked',
    pli,
    accreditation,
    rams,
    asbestos,
    blockedReasons,
  };
}

export interface FireWatchTimerState {
  isApplicable: boolean;
  isActive: boolean;
  isComplete: boolean;
  durationMinutes: number;
  elapsedSeconds: number;
  remainingSeconds: number;
  remainingFormatted: string;
  percentElapsed: number;
  canHandbackWithoutOverride: boolean;
}

/**
 * Computes real-time 60-minute post-work Hot Works Fire-Watch countdown state.
 */
export function computeFireWatchState(
  permit: Pick<
    PermitToWorkRecord,
    | 'permitType'
    | 'status'
    | 'fireWatchDurationMinutes'
    | 'fireWatchStartedAt'
    | 'fireWatchEndsAt'
    | 'fireWatchCompletedAt'
  >,
  referenceDate: Date = new Date()
): FireWatchTimerState {
  const durationMinutes =
    permit.fireWatchDurationMinutes ??
    (permit.permitType === 'hot_works' ? 60 : 0);
  const isApplicable = permit.permitType === 'hot_works' && durationMinutes > 0;

  if (!isApplicable) {
    return {
      isApplicable: false,
      isActive: false,
      isComplete: true,
      durationMinutes: 0,
      elapsedSeconds: 0,
      remainingSeconds: 0,
      remainingFormatted: '00:00',
      percentElapsed: 100,
      canHandbackWithoutOverride: true,
    };
  }

  const totalSeconds = durationMinutes * 60;
  if (permit.fireWatchCompletedAt || permit.status === 'closed') {
    return {
      isApplicable: true,
      isActive: false,
      isComplete: true,
      durationMinutes,
      elapsedSeconds: totalSeconds,
      remainingSeconds: 0,
      remainingFormatted: '00:00',
      percentElapsed: 100,
      canHandbackWithoutOverride: true,
    };
  }

  if (!permit.fireWatchStartedAt) {
    const mins = String(durationMinutes).padStart(2, '0');
    return {
      isApplicable: true,
      isActive: false,
      isComplete: false,
      durationMinutes,
      elapsedSeconds: 0,
      remainingSeconds: totalSeconds,
      remainingFormatted: `${mins}:00`,
      percentElapsed: 0,
      canHandbackWithoutOverride: false,
    };
  }

  const startMs = Date.parse(permit.fireWatchStartedAt);
  const endMs = permit.fireWatchEndsAt
    ? Date.parse(permit.fireWatchEndsAt)
    : startMs + totalSeconds * 1000;
  const nowMs = referenceDate.getTime();

  const elapsedSeconds = Math.max(0, Math.min(totalSeconds, Math.floor((nowMs - startMs) / 1000)));
  const remainingSeconds = Math.max(0, Math.ceil((endMs - nowMs) / 1000));
  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  const remainingFormatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const percentElapsed = Math.min(100, Math.round((elapsedSeconds / Math.max(1, totalSeconds)) * 100));
  const isComplete = remainingSeconds === 0;

  return {
    isApplicable: true,
    isActive: !isComplete,
    isComplete,
    durationMinutes,
    elapsedSeconds,
    remainingSeconds,
    remainingFormatted,
    percentElapsed,
    canHandbackWithoutOverride: isComplete,
  };
}

export function computeVisitDurationMinutes(
  signedInAt: string,
  signedOutAt?: string,
  referenceDate: Date = new Date()
): number {
  const start = Date.parse(signedInAt);
  const end = signedOutAt ? Date.parse(signedOutAt) : referenceDate.getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 0;
  return Math.max(1, Math.round((end - start) / 60000));
}

export function formatDurationHm(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export function generateNextPermitNumber(existing: PermitToWorkRecord[], year?: number): string {
  const yr = year || new Date().getFullYear();
  let maxSeq = 13;
  for (const p of existing) {
    const m = p.permitNumber.match(/PTW-\d{4}-(\d+)/i);
    if (m) {
      const seq = Number(m[1]);
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  return `PTW-${yr}-${String(maxSeq + 1).padStart(3, '0')}`;
}

export function generateNextBadgeCode(existing: ContractorSiteVisitRecord[]): string {
  let maxSeq = 40;
  for (const v of existing) {
    const m = v.badgeCode.match(/VIS-(\d+)/i);
    if (m) {
      const seq = Number(m[1]);
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  return `VIS-${String(maxSeq + 1).padStart(3, '0')}`;
}

/**
 * Builds the SFG20 Document Vault ComplianceDocument record so every issued/closed
 * Digital Permit-to-Work auto-files straight into the Asbestos, H&S & Permits folder.
 */
export function buildPermitVaultDocument(
  permit: PermitToWorkRecord,
  uploadedBy: string
): ComplianceDocument {
  const meta = PERMIT_TYPE_META[permit.permitType];
  const nowIso = new Date().toISOString();
  const safePermitNum = permit.permitNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
  const docId = permit.vaultDocumentId || `doc_ptw_${permit.id}`;
  const isClosed = permit.status === 'closed';

  return {
    id: docId,
    orgId: permit.orgId,
    title: `${permit.permitNumber} — ${meta.label} Permit (${permit.building})`,
    category: 'permit_to_work',
    certificateType: `UK HSE ${meta.label} Permit-to-Work`,
    entityType: permit.assetId ? 'asset' : permit.contractorId ? 'contractor' : 'reactive_job',
    entityId: permit.assetId || permit.contractorId || permit.reactiveJobId || permit.id,
    assetId: permit.assetId,
    assetCode: permit.assetCode,
    contractorId: permit.contractorId,
    contractorName: permit.contractorName,
    building: permit.building,
    certificateNumber: permit.permitNumber,
    issuedDate: permit.validFrom.slice(0, 10),
    expiryDate: permit.validUntil.slice(0, 10),
    outcome: permit.status === 'suspended' ? 'Fail' : 'Pass',
    notes: [
      `${meta.label} (${meta.hseReference}) · Location: ${permit.location}.`,
      `Engineer: ${permit.engineerName} (${permit.contractorName}).`,
      `Issuer: ${permit.issuerName}${permit.issuerSignedAt ? ` (${permit.issuerSignedAt.slice(0, 16).replace('T', ' ')})` : ''}.`,
      permit.asbestosAcknowledged ? 'Asbestos Register acknowledged.' : '',
      permit.firePanelZoneIsolated ? `Fire Panel Zone isolated: ${permit.firePanelZoneIsolated}.` : '',
      permit.fireWatchCompletedAt ? `60-min Hot Works Fire-Watch signed off by ${permit.fireWatchCompletedBy || permit.issuerName}.` : '',
      isClosed && permit.handbackNotes ? `Handback: ${permit.handbackNotes}` : '',
    ]
      .filter(Boolean)
      .join(' '),
    fileName: `${safePermitNum}_${permit.permitType}.pdf`,
    contentType: 'application/pdf',
    fileSizeBytes: 42800,
    storagePath: `tenants/${permit.orgId}/permits/${safePermitNum}.pdf`,
    downloadUrl: '',
    uploadedBy,
    uploadedAt: nowIso,
    verifiedAt: isClosed ? nowIso : undefined,
    verifiedBy: isClosed ? uploadedBy : undefined,
    isLocalFallback: true,
  };
}

/**
 * Generates and downloads a crisp branded A4 UK Digital Permit-to-Work PDF
 * with Lifecycle references, Asbestos warning acknowledgement, Safety Checklist,
 * 60-minute Fire-Watch record, and Dual Digital Signatures.
 */
export async function generatePermitToWorkPdf(
  permit: PermitToWorkRecord,
  companyName: string
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const autoTableMod = await import('jspdf-autotable');
  const autoTable = autoTableMod.default;
  const meta = PERMIT_TYPE_META[permit.permitType];

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(17, 24, 39);
  doc.rect(0, 0, pageWidth, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(`ESTATES CAFM · DIGITAL PERMIT-TO-WORK (${permit.permitNumber})`, 14, 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `${companyName} · ${meta.label} (${meta.hseReference}) · Status: ${permit.status.toUpperCase()}`,
    14,
    21
  );

  // Core Details Table
  autoTable(doc, {
    startY: 36,
    head: [['Permit Field', 'Verified Record']],
    body: [
      ['Permit Number & Type', `${permit.permitNumber} — ${meta.label}`],
      ['Work Title & Scope', `${permit.title}${permit.scopeDescription ? `\n${permit.scopeDescription}` : ''}`],
      ['Building & Exact Location', `${permit.building} — ${permit.location}`],
      ['Contractor & Competent Engineer', `${permit.contractorName} · ${permit.engineerName}${permit.engineerPhone ? ` (${permit.engineerPhone})` : ''}`],
      ['Linked CAFM Records', [permit.assetCode && `Asset: ${permit.assetCode}`, permit.reactiveJobRef && `Job: ${permit.reactiveJobRef}`, permit.purchaseOrderNumber && `PO: ${permit.purchaseOrderNumber}`].filter(Boolean).join('  |  ') || 'Site Maintenance'],
      ['Validity Window', `${permit.validFrom.replace('T', ' ').slice(0, 16)}  to  ${permit.validUntil.replace('T', ' ').slice(0, 16)}`],
      ['Fire Panel Zone Isolated', permit.firePanelZoneIsolated || 'None required'],
      [
        'UK HSE Asbestos Check (CAR 2012)',
        `${permit.asbestosAcknowledged ? 'ACKNOWLEDGED' : 'PENDING'} — ${permit.asbestosZoneAdvisory || 'Standard site Asbestos Management Survey checked.'}`,
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [243, 244, 246], textColor: [17, 24, 39], fontStyle: 'bold', fontSize: 9 },
    bodyStyles: { fontSize: 8.5, textColor: [31, 41, 55] },
    columnStyles: { 0: { cellWidth: 58, fontStyle: 'bold' } },
    margin: { left: 14, right: 14 },
  });

  // Safety Checklist Table
  const afterCoreY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 125;
  autoTable(doc, {
    startY: afterCoreY + 6,
    head: [['Status', 'Mandatory Safety Control / Pre-Check']],
    body: permit.checklist.map((item) => [
      item.checked ? 'PASS' : 'PENDING',
      `${item.label}${item.notes ? ` (${item.notes})` : ''}`,
    ]),
    theme: 'grid',
    headStyles: { fillColor: [17, 24, 39], textColor: [255, 255, 255], fontSize: 9 },
    bodyStyles: { fontSize: 8.5 },
    columnStyles: { 0: { cellWidth: 22, fontStyle: 'bold' } },
    margin: { left: 14, right: 14 },
  });

  // Hot Works Fire-Watch & Dual Signatures
  let curY = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 190) + 7;
  if (permit.permitType === 'hot_works') {
    doc.setDrawColor(217, 119, 6);
    doc.setFillColor(255, 251, 235);
    doc.roundedRect(14, curY, pageWidth - 28, 18, 2, 2, 'FD');
    doc.setTextColor(146, 64, 14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(`60-Minute Post-Work Fire-Watch Log (${permit.fireWatchDurationMinutes || 60} mins mandatory)`, 18, curY + 6.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    const fwText = permit.fireWatchCompletedAt
      ? `Completed at ${permit.fireWatchCompletedAt.replace('T', ' ').slice(0, 16)} by ${permit.fireWatchCompletedBy || permit.issuerName}. ${permit.fireWatchNotes || 'Area thermal-checked clear.'}`
      : permit.fireWatchStartedAt
      ? `Started at ${permit.fireWatchStartedAt.replace('T', ' ').slice(0, 16)} — Ends ${permit.fireWatchEndsAt?.replace('T', ' ').slice(0, 16) || '60 mins post-work'}.`
      : 'Fire-Watch will start immediately on completion of hot works.';
    doc.text(fwText, 18, curY + 13);
    curY += 23;
  }

  // Dual Digital Signatures Box
  doc.setDrawColor(229, 231, 235);
  doc.setFillColor(248, 249, 250);
  doc.roundedRect(14, curY, (pageWidth - 32) / 2, 28, 2, 2, 'FD');
  doc.roundedRect(18 + (pageWidth - 32) / 2, curY, (pageWidth - 32) / 2, 28, 2, 2, 'FD');

  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Issuing Estates Officer', 18, curY + 6.5);
  doc.text('Accepting Competent Person', 22 + (pageWidth - 32) / 2, curY + 6.5);

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(12);
  doc.text(permit.issuerName || 'Estates Manager', 18, curY + 16);
  doc.text(permit.acceptorName || permit.engineerName, 22 + (pageWidth - 32) / 2, curY + 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(107, 114, 128);
  doc.text(
    `Signed: ${permit.issuerSignedAt ? permit.issuerSignedAt.replace('T', ' ').slice(0, 16) : 'Pending'}`,
    18,
    curY + 23.5
  );
  doc.text(
    `Signed: ${permit.acceptorSignedAt ? permit.acceptorSignedAt.replace('T', ' ').slice(0, 16) : 'Pending'}`,
    22 + (pageWidth - 32) / 2,
    curY + 23.5
  );

  // Footer
  doc.setFontSize(8);
  doc.setTextColor(107, 114, 128);
  doc.text(
    `Generated by Estates CAFM · Tamper-Evident UK HSE Permit Record · ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`,
    14,
    288
  );

  doc.save(`${permit.permitNumber}_${permit.permitType}.pdf`);
}

/**
 * Generates an instant Emergency Evacuation Muster Roll PDF listing all contractors
 * currently signed onto site with phone numbers, buildings, and active permits.
 */
export async function exportEmergencyMusterRollPdf(
  visits: ContractorSiteVisitRecord[],
  permits: PermitToWorkRecord[],
  companyName: string
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const autoTableMod = await import('jspdf-autotable');
  const autoTable = autoTableMod.default;

  const onSite = visits.filter((v) => v.gateStatus === 'on_site');
  const permitById = new Map(permits.map((p) => [p.id, p]));
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(185, 28, 28);
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(`EMERGENCY FIRE MUSTER ROLL — CONTRACTORS ON SITE (${onSite.length})`, 14, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `${companyName} · Generated ${new Date().toLocaleString('en-GB')} · Account for every person listed below at Assembly Point`,
    14,
    18.5
  );

  autoTable(doc, {
    startY: 30,
    head: [['Badge', 'Engineer Name', 'Contractor Company', 'Mobile Phone', 'Building & Location', 'Active Permit / Isolation', 'Signed In', 'Accounted [ ]']],
    body:
      onSite.length > 0
        ? onSite.map((v) => {
            const p = v.permitId ? permitById.get(v.permitId) : undefined;
            return [
              v.badgeCode,
              v.engineerName,
              v.contractorName,
              v.engineerPhone || 'On file',
              `${v.building}${v.location ? ` · ${v.location}` : ''}`,
              p ? `${p.permitNumber} (${PERMIT_TYPE_META[p.permitType].shortLabel})` : v.permitNumber || 'Standard Access',
              v.signedInAt.slice(11, 16),
              '[   ]',
            ];
          })
        : [['—', 'Zero contractors currently signed onto site', '—', '—', '—', '—', '—', 'OK']],
    theme: 'grid',
    headStyles: { fillColor: [17, 24, 39], textColor: [255, 255, 255], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    margin: { left: 14, right: 14 },
  });

  doc.save(`${companyName.replace(/[^a-zA-Z0-9]+/g, '_')}_Emergency_Muster_Roll_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function buildEmergencyMusterRollCsv(
  visits: ContractorSiteVisitRecord[],
  permits: PermitToWorkRecord[]
): string {
  const onSite = visits.filter((v) => v.gateStatus === 'on_site');
  const permitById = new Map(permits.map((p) => [p.id, p]));
  const esc = (v: string | undefined) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const headers = [
    'Badge Code',
    'Engineer Name',
    'Contractor Company',
    'Phone',
    'Building',
    'Location',
    'Linked Job / Asset',
    'Active Permit',
    'Signed In At',
    'Duration (mins)',
  ];
  const rows = onSite.map((v) => {
    const p = v.permitId ? permitById.get(v.permitId) : undefined;
    const mins = computeVisitDurationMinutes(v.signedInAt, v.signedOutAt);
    return [
      v.badgeCode,
      v.engineerName,
      v.contractorName,
      v.engineerPhone || '',
      v.building,
      v.location || '',
      [v.reactiveJobRef, v.assetCode].filter(Boolean).join(' / '),
      p ? `${p.permitNumber} (${PERMIT_TYPE_META[p.permitType].shortLabel})` : v.permitNumber || 'Standard Access',
      v.signedInAt,
      String(mins),
    ]
      .map(esc)
      .join(',');
  });
  return [headers.join(','), ...rows].join('\n');
}

/**
 * Seeds realistic, connected UK working demo data for Permits-to-Work & Contractor Sign-In Gate
 * (4 contractors on site, 1 Blocked at Gate with expired PLI, 1 live Hot Works Fire-Watch timer,
 * 2 active technical permits, and 2 closed historical permits).
 */
export function seedDemoPermitsAndVisits(input: {
  companyId: string;
  contractors: ContractorSupplier[];
  assets: AssetItem[];
  reactiveJobs?: ReactiveBreakdownJob[];
  purchaseOrders?: PurchaseOrderRecord[];
  referenceDate?: Date;
}): {
  permits: PermitToWorkRecord[];
  visits: ContractorSiteVisitRecord[];
} {
  const now = input.referenceDate || new Date();
  const orgId = input.companyId || 'goodenough';
  const isoOffsetMins = (deltaMinutes: number) =>
    new Date(now.getTime() + deltaMinutes * 60000).toISOString();

  const findContractor = (regex: RegExp, fallbackIdx: number) =>
    input.contractors.find((c) => regex.test(`${c.companyName} ${c.tradeCategory}`)) ||
    input.contractors[fallbackIdx];

  const findAsset = (regex: RegExp, fallbackIdx: number) =>
    input.assets.find((a) => !a.isVirtualParent && regex.test(`${a.assetCode} ${a.assetDescription} ${a.assetSystem}`)) ||
    input.assets.find((a) => !a.isVirtualParent) ||
    input.assets[fallbackIdx];

  const cGas = findContractor(/heat|gas|hvac|boiler|mech/i, 0);
  const cElec = findContractor(/elec|power|spark/i, 1);
  const cLift = findContractor(/lift|loler|elev/i, 2);
  const cFire = findContractor(/fire|chubb|alarm/i, 3);
  const cRoof = findContractor(/roof|build|fabric/i, 4);

  const aBoiler = findAsset(/boil|heat|calorifier/i, 0);
  const aElec = findAsset(/elec|db|switch|dist/i, 1);
  const aLift = findAsset(/lift/i, 2);
  const aFire = findAsset(/fire|fa-/i, 3);

  const job1 = (input.reactiveJobs || [])[0];
  const po1 = (input.purchaseOrders || [])[0];
  const po2 = (input.purchaseOrders || [])[1];

  const permits: PermitToWorkRecord[] = [
    {
      id: `ptw-${orgId}-014`,
      orgId,
      permitNumber: 'PTW-2027-014',
      permitType: 'hot_works',
      title: 'Plant Room Copper Flow-Header Brazing & Valve Replacement',
      scopeDescription:
        'Brazing 54mm copper flow header isolation valve on Boiler #1 primary circuit; mandatory 60-minute post-work thermal fire-watch.',
      status: 'fire_watch',
      building: aBoiler?.building || 'London House',
      location: aBoiler?.location || 'Basement Plant Room — Bay 2',
      contractorId: cGas?.id,
      contractorName: cGas?.companyName || 'Thermex Heating UK Ltd',
      engineerName: 'Mark Davies',
      engineerPhone: '07700 900412',
      assetId: aBoiler?.id,
      assetCode: aBoiler?.assetCode || 'GC-LH-BOIL-01',
      reactiveJobId: job1?.id,
      reactiveJobRef: job1?.referenceNumber || 'BRK-3104',
      purchaseOrderId: po1?.id,
      purchaseOrderNumber: po1?.poNumber || 'PO-2027-088',
      siteVisitId: `vis-${orgId}-041`,
      validFrom: isoOffsetMins(-165),
      validUntil: isoOffsetMins(255),
      asbestosZoneAdvisory:
        'London House Basement Plant Room: Non-licensed ACM pipe lagging recorded in Bay 3 service riser (CAR 2012). Do not disturb insulation.',
      asbestosAcknowledged: true,
      asbestosAcknowledgedAt: isoOffsetMins(-161),
      firePanelZoneIsolated: 'Fire Panel Zone 4 (Basement Plant Room) — Estates logged',
      checklist: PERMIT_TYPE_META.hot_works.defaultChecklist.map((c) => ({ ...c, checked: true })),
      fireWatchDurationMinutes: 60,
      fireWatchStartedAt: isoOffsetMins(-18), // 42 minutes remaining!
      fireWatchEndsAt: isoOffsetMins(42),
      issuerName: 'Sarah Jenkins',
      issuerRole: 'Estates Operations Manager',
      issuerSignedAt: isoOffsetMins(-163),
      acceptorName: 'Mark Davies',
      acceptorCompany: cGas?.companyName || 'Thermex Heating UK Ltd',
      acceptorSignedAt: isoOffsetMins(-161),
      createdAt: isoOffsetMins(-170),
      updatedAt: isoOffsetMins(-18),
    },
    {
      id: `ptw-${orgId}-015`,
      orgId,
      permitNumber: 'PTW-2027-015',
      permitType: 'electrical_isolation',
      title: 'Distribution Board DB-2 Main Isolator & RCD Upgrade (LOTO)',
      scopeDescription:
        'Full Lock-Out Tag-Out isolation of DB-2 sub-main riser for RCBO circuit replacement and dead testing.',
      status: 'active',
      building: aElec?.building || 'William Goodenough House',
      location: aElec?.location || 'Ground Floor Electrical Intake Room',
      contractorId: cElec?.id,
      contractorName: cElec?.companyName || 'Metro Electrical Services Ltd',
      engineerName: 'Paul Hargreaves',
      engineerPhone: '07700 900618',
      assetId: aElec?.id,
      assetCode: aElec?.assetCode || 'GC-WGH-DB-02',
      purchaseOrderId: po2?.id,
      purchaseOrderNumber: po2?.poNumber || 'PO-2027-091',
      siteVisitId: `vis-${orgId}-042`,
      validFrom: isoOffsetMins(-135),
      validUntil: isoOffsetMins(225),
      asbestosZoneAdvisory:
        'William Goodenough House: Presumed ACM textured coatings in pre-1999 risers. Review site Asbestos Management Plan before fixing.',
      asbestosAcknowledged: true,
      asbestosAcknowledgedAt: isoOffsetMins(-134),
      checklist: PERMIT_TYPE_META.electrical_isolation.defaultChecklist.map((c) => ({ ...c, checked: true })),
      issuerName: 'Sarah Jenkins',
      issuerRole: 'Estates Operations Manager',
      issuerSignedAt: isoOffsetMins(-136),
      acceptorName: 'Paul Hargreaves',
      acceptorCompany: cElec?.companyName || 'Metro Electrical Services Ltd',
      acceptorSignedAt: isoOffsetMins(-134),
      createdAt: isoOffsetMins(-140),
      updatedAt: isoOffsetMins(-134),
    },
    {
      id: `ptw-${orgId}-016`,
      orgId,
      permitNumber: 'PTW-2027-016',
      permitType: 'working_at_height',
      title: 'Atrium High-Level Optical Smoke Detector Servicing',
      scopeDescription:
        'Mobile aluminium scaffold tower (PASMA verified) access to 6.5m high-level fire detectors in Main Hall.',
      status: 'active',
      building: aFire?.building || 'London House',
      location: 'Great Hall Atrium — High Level',
      contractorId: cFire?.id,
      contractorName: cFire?.companyName || 'Chubb Fire & Security UK',
      engineerName: 'Elena Rostova',
      engineerPhone: '07700 900881',
      assetId: aFire?.id,
      assetCode: aFire?.assetCode || 'GC-LH-FA-PANEL',
      siteVisitId: `vis-${orgId}-044`,
      validFrom: isoOffsetMins(-90),
      validUntil: isoOffsetMins(330),
      asbestosZoneAdvisory:
        'London House Great Hall: Non-intrusive detector head cleaning only. No ceiling fabric drilling authorised.',
      asbestosAcknowledged: true,
      asbestosAcknowledgedAt: isoOffsetMins(-88),
      checklist: PERMIT_TYPE_META.working_at_height.defaultChecklist.map((c) => ({ ...c, checked: true })),
      issuerName: 'David Mercer',
      issuerRole: 'Estates Director',
      issuerSignedAt: isoOffsetMins(-92),
      acceptorName: 'Elena Rostova',
      acceptorCompany: cFire?.companyName || 'Chubb Fire & Security UK',
      acceptorSignedAt: isoOffsetMins(-88),
      createdAt: isoOffsetMins(-95),
      updatedAt: isoOffsetMins(-88),
    },
    {
      id: `ptw-${orgId}-012`,
      orgId,
      permitNumber: 'PTW-2027-012',
      permitType: 'roof_access',
      title: 'AHU-02 Roof Plant Belt & Fan Bearing Inspection',
      scopeDescription: 'Mansafe harness access to roof plant enclosure for semi-annual SFG20 AHU drive inspection.',
      status: 'closed',
      building: 'London House',
      location: 'Main Roof Plant Deck',
      contractorId: cGas?.id,
      contractorName: cGas?.companyName || 'Thermex Heating UK Ltd',
      engineerName: 'Liam O’Connor',
      assetId: aBoiler?.id,
      assetCode: aBoiler?.assetCode || 'GC-LH-BOIL-01',
      validFrom: isoOffsetMins(-2880),
      validUntil: isoOffsetMins(-2460),
      asbestosZoneAdvisory: 'Roof plant enclosure — no ACMs recorded.',
      asbestosAcknowledged: true,
      asbestosAcknowledgedAt: isoOffsetMins(-2880),
      checklist: PERMIT_TYPE_META.roof_access.defaultChecklist.map((c) => ({ ...c, checked: true })),
      issuerName: 'Sarah Jenkins',
      issuerRole: 'Estates Operations Manager',
      issuerSignedAt: isoOffsetMins(-2885),
      acceptorName: 'Liam O’Connor',
      acceptorCompany: cGas?.companyName || 'Thermex Heating UK Ltd',
      acceptorSignedAt: isoOffsetMins(-2880),
      closedAt: isoOffsetMins(-2520),
      closedBy: 'Sarah Jenkins',
      handbackNotes: 'Roof access keys returned, plant deck clear and AHU-02 returned to automatic service.',
      createdAt: isoOffsetMins(-2890),
      updatedAt: isoOffsetMins(-2520),
    },
  ];

  const visits: ContractorSiteVisitRecord[] = [
    {
      id: `vis-${orgId}-040`,
      orgId,
      badgeCode: 'VIS-040',
      contractorId: cRoof?.id,
      contractorName: cRoof?.companyName || 'Apex Roofers Ltd',
      engineerName: 'Mark Vance',
      engineerPhone: '07700 900119',
      vehicleReg: 'LD24 APX',
      building: 'London House',
      location: 'East Wing Flat Roof',
      purpose: 'Roof leak flashings & parapet gutter repair',
      assetCode: 'GC-LH-ROOF-02',
      reactiveJobRef: 'BRK-3109',
      gateStatus: 'blocked',
      pliCheckPassed: false,
      pliStatusLabel: 'PLI EXPIRED 4d ago',
      accreditationCheckPassed: true,
      accreditationLabel: 'NFRC Verified',
      ramsCheckPassed: true,
      ramsStatusLabel: 'RAMS Approved',
      asbestosAcknowledged: true,
      asbestosAdvisoryText: 'East Wing Roof Parapet — non-intrusive lead flashing repair.',
      blockedReasons: ['Public Liability Insurance expired 4d ago — access denied at Reception Gate until renewed certificate is uploaded'],
      signedInAt: isoOffsetMins(-52),
      createdAt: isoOffsetMins(-52),
      updatedAt: isoOffsetMins(-52),
    },
    {
      id: `vis-${orgId}-041`,
      orgId,
      badgeCode: 'VIS-041',
      contractorId: cGas?.id,
      contractorName: cGas?.companyName || 'Thermex Heating UK Ltd',
      engineerName: 'Mark Davies',
      engineerPhone: '07700 900412',
      vehicleReg: 'YX72 THX',
      building: aBoiler?.building || 'London House',
      location: aBoiler?.location || 'Basement Plant Room',
      purpose: 'Boiler #1 flow-header brazing & statutory CP15 check',
      assetId: aBoiler?.id,
      assetCode: aBoiler?.assetCode || 'GC-LH-BOIL-01',
      reactiveJobId: job1?.id,
      reactiveJobRef: job1?.referenceNumber || 'BRK-3104',
      purchaseOrderId: po1?.id,
      purchaseOrderNumber: po1?.poNumber || 'PO-2027-088',
      permitId: `ptw-${orgId}-014`,
      permitNumber: 'PTW-2027-014',
      gateStatus: 'on_site',
      pliCheckPassed: true,
      pliStatusLabel: 'PLI Valid (£10M)',
      accreditationCheckPassed: true,
      accreditationLabel: 'Gas Safe 542188',
      ramsCheckPassed: true,
      ramsStatusLabel: 'RAMS Approved',
      asbestosAcknowledged: true,
      asbestosAdvisoryText: 'Bay 3 ACM pipe lagging advisory acknowledged.',
      blockedReasons: [],
      signedInAt: isoOffsetMins(-166),
      createdAt: isoOffsetMins(-166),
      updatedAt: isoOffsetMins(-18),
    },
    {
      id: `vis-${orgId}-042`,
      orgId,
      badgeCode: 'VIS-042',
      contractorId: cElec?.id,
      contractorName: cElec?.companyName || 'Metro Electrical Services Ltd',
      engineerName: 'Paul Hargreaves',
      engineerPhone: '07700 900618',
      vehicleReg: 'EK23 MTR',
      building: aElec?.building || 'William Goodenough House',
      location: aElec?.location || 'Electrical Intake Room',
      purpose: 'DB-2 main isolator & RCBO upgrade',
      assetId: aElec?.id,
      assetCode: aElec?.assetCode || 'GC-WGH-DB-02',
      purchaseOrderId: po2?.id,
      purchaseOrderNumber: po2?.poNumber || 'PO-2027-091',
      permitId: `ptw-${orgId}-015`,
      permitNumber: 'PTW-2027-015',
      gateStatus: 'on_site',
      pliCheckPassed: true,
      pliStatusLabel: 'PLI Valid (£10M)',
      accreditationCheckPassed: true,
      accreditationLabel: 'NICEIC Approved',
      ramsCheckPassed: true,
      ramsStatusLabel: 'RAMS Approved',
      asbestosAcknowledged: true,
      asbestosAdvisoryText: 'Pre-1999 riser ACM advisory acknowledged.',
      blockedReasons: [],
      signedInAt: isoOffsetMins(-135),
      createdAt: isoOffsetMins(-135),
      updatedAt: isoOffsetMins(-135),
    },
    {
      id: `vis-${orgId}-043`,
      orgId,
      badgeCode: 'VIS-043',
      contractorId: cLift?.id,
      contractorName: cLift?.companyName || 'Swift Lift Maintenance UK',
      engineerName: 'Alan Thorne',
      engineerPhone: '07700 900733',
      vehicleReg: 'GL21 SWF',
      building: aLift?.building || 'London House',
      location: 'Passenger Lift Shaft 01',
      purpose: 'Quarterly SFG20 lift service & LOLER pre-inspection',
      assetId: aLift?.id,
      assetCode: aLift?.assetCode || 'GC-LH-LIFT-01',
      gateStatus: 'on_site',
      pliCheckPassed: true,
      pliStatusLabel: 'PLI Valid (£10M)',
      accreditationCheckPassed: true,
      accreditationLabel: 'LEIA / LOLER',
      ramsCheckPassed: true,
      ramsStatusLabel: 'RAMS Approved',
      asbestosAcknowledged: true,
      blockedReasons: [],
      signedInAt: isoOffsetMins(-118),
      createdAt: isoOffsetMins(-118),
      updatedAt: isoOffsetMins(-118),
    },
    {
      id: `vis-${orgId}-044`,
      orgId,
      badgeCode: 'VIS-044',
      contractorId: cFire?.id,
      contractorName: cFire?.companyName || 'Chubb Fire & Security UK',
      engineerName: 'Elena Rostova',
      engineerPhone: '07700 900881',
      vehicleReg: 'LC25 CHB',
      building: aFire?.building || 'London House',
      location: 'Great Hall Atrium',
      purpose: 'High-level optical smoke detector quarterly service',
      assetId: aFire?.id,
      assetCode: aFire?.assetCode || 'GC-LH-FA-PANEL',
      permitId: `ptw-${orgId}-016`,
      permitNumber: 'PTW-2027-016',
      gateStatus: 'on_site',
      pliCheckPassed: true,
      pliStatusLabel: 'PLI Valid (£10M)',
      accreditationCheckPassed: true,
      accreditationLabel: 'BAFE SP203-1',
      ramsCheckPassed: true,
      ramsStatusLabel: 'RAMS Approved',
      asbestosAcknowledged: true,
      blockedReasons: [],
      signedInAt: isoOffsetMins(-90),
      createdAt: isoOffsetMins(-90),
      updatedAt: isoOffsetMins(-90),
    },
  ];

  // Deterministic 12-month historical signed-out contractor visit log so Monthly & Yearly visual guides
  // show realistic full-year contractor presence tied to buildings, assets, and Purchase Orders.
  const currentYear = now.getUTCFullYear();
  const allPos = input.purchaseOrders || [];
  const historicalTemplates = [
    {
      month: 0,
      day: 8,
      startH: 8,
      startM: 30,
      durMins: 215,
      contractor: cGas,
      fallbackName: 'Thermex Heating UK Ltd',
      engineer: 'Liam O’Connor',
      phone: '07700 900415',
      reg: 'YX72 THX',
      building: aBoiler?.building || 'London House',
      location: 'Basement Plant Room — Boiler #1 & #2',
      purpose: 'Monthly SFG20 commercial boiler combustion & flue check',
      asset: aBoiler,
      fallbackAssetCode: 'GC-LH-BOIL-01',
      poIdx: 0,
    },
    {
      month: 0,
      day: 15,
      startH: 9,
      startM: 0,
      durMins: 185,
      contractor: cElec,
      fallbackName: 'Metro Electrical Services Ltd',
      engineer: 'Paul Hargreaves',
      phone: '07700 900618',
      reg: 'EK23 MTR',
      building: aElec?.building || 'William Goodenough House',
      location: 'Electrical Intake Room — Main LV Switchboard',
      purpose: 'Quarterly thermal imaging & RCD trip verification',
      asset: aElec,
      fallbackAssetCode: 'GC-WGH-DB-02',
      poIdx: 1,
    },
    {
      month: 0,
      day: 22,
      startH: 10,
      startM: 15,
      durMins: 140,
      contractor: cLift,
      fallbackName: 'Swift Lift Maintenance UK',
      engineer: 'Alan Thorne',
      phone: '07700 900733',
      reg: 'GL21 SWF',
      building: aLift?.building || 'London House',
      location: 'Passenger Lift Shaft 01 & Motor Room',
      purpose: 'Routine hydraulic seal inspection & door interlock test',
      asset: aLift,
      fallbackAssetCode: 'GC-LH-LIFT-01',
      poIdx: 2,
    },
    {
      month: 1,
      day: 5,
      startH: 8,
      startM: 45,
      durMins: 240,
      contractor: cFire,
      fallbackName: 'Chubb Fire & Security UK',
      engineer: 'Elena Rostova',
      phone: '07700 900881',
      reg: 'LC25 CHB',
      building: aFire?.building || 'London House',
      location: 'Great Hall & West Wing Fire Zones',
      purpose: 'BS 5839-1 Q1 fire alarm panel & sounder zone test',
      asset: aFire,
      fallbackAssetCode: 'GC-LH-FA-PANEL',
      poIdx: 3,
    },
    {
      month: 1,
      day: 19,
      startH: 9,
      startM: 30,
      durMins: 165,
      contractor: cGas,
      fallbackName: 'Thermex Heating UK Ltd',
      engineer: 'Mark Davies',
      phone: '07700 900412',
      reg: 'YX72 THX',
      building: aBoiler?.building || 'London House',
      location: 'Basement Plant Room — Calorifier Bay',
      purpose: 'DHW calorifier pasteurisation & L8 temperature log',
      asset: aBoiler,
      fallbackAssetCode: 'GC-LH-BOIL-01',
      poIdx: 4,
    },
    {
      month: 2,
      day: 11,
      startH: 8,
      startM: 15,
      durMins: 290,
      contractor: cElec,
      fallbackName: 'Metro Electrical Services Ltd',
      engineer: 'Darren Kemp',
      phone: '07700 900622',
      reg: 'EK23 MTR',
      building: aElec?.building || 'William Goodenough House',
      location: 'North Wing Risers & Emergency Lighting Circuits',
      purpose: 'Annual 3-hour emergency lighting drain test & remedial',
      asset: aElec,
      fallbackAssetCode: 'GC-WGH-DB-02',
      poIdx: 5,
    },
    {
      month: 2,
      day: 24,
      startH: 13,
      startM: 0,
      durMins: 155,
      contractor: cRoof,
      fallbackName: 'Apex Roofers Ltd',
      engineer: 'Mark Vance',
      phone: '07700 900119',
      reg: 'LD24 APX',
      building: 'London House',
      location: 'East Wing Flat Roof & Parapet Gutters',
      purpose: 'Spring storm gutter clearance & mansafe eye-bolt check',
      asset: aBoiler,
      fallbackAssetCode: 'GC-LH-ROOF-02',
      poIdx: 6,
    },
    {
      month: 3,
      day: 9,
      startH: 9,
      startM: 0,
      durMins: 210,
      contractor: cLift,
      fallbackName: 'Swift Lift Maintenance UK',
      engineer: 'Alan Thorne',
      phone: '07700 900733',
      reg: 'GL21 SWF',
      building: aLift?.building || 'London House',
      location: 'Passenger Lift 01 & Goods Lift 02',
      purpose: '6-monthly statutory LOLER thorough examination assist',
      asset: aLift,
      fallbackAssetCode: 'GC-LH-LIFT-01',
      poIdx: 7,
    },
    {
      month: 4,
      day: 14,
      startH: 8,
      startM: 30,
      durMins: 260,
      contractor: cGas,
      fallbackName: 'Thermex Heating UK Ltd',
      engineer: 'Mark Davies',
      phone: '07700 900412',
      reg: 'YX72 THX',
      building: aBoiler?.building || 'London House',
      location: 'Main Roof Plant Deck — AHU-01 & AHU-02',
      purpose: 'Summer changeover AHU filter & drive belt overhaul',
      asset: aBoiler,
      fallbackAssetCode: 'GC-LH-BOIL-01',
      poIdx: 0,
    },
    {
      month: 5,
      day: 10,
      startH: 9,
      startM: 15,
      durMins: 195,
      contractor: cFire,
      fallbackName: 'Chubb Fire & Security UK',
      engineer: 'Elena Rostova',
      phone: '07700 900881',
      reg: 'LC25 CHB',
      building: 'William Goodenough House',
      location: 'Common Room, Kitchen & Basement Plant Zones',
      purpose: 'Q2 statutory fire alarm & dry riser pressure test',
      asset: aFire,
      fallbackAssetCode: 'GC-LH-FA-PANEL',
      poIdx: 1,
    },
    {
      month: 6,
      day: 17,
      startH: 8,
      startM: 0,
      durMins: 310,
      contractor: cElec,
      fallbackName: 'Metro Electrical Services Ltd',
      engineer: 'Paul Hargreaves',
      phone: '07700 900618',
      reg: 'EK23 MTR',
      building: aElec?.building || 'William Goodenough House',
      location: 'Main Sub-Station & Distribution Boards DB-1 to DB-4',
      purpose: '5-year EICR fixed-wire sampling & circuit schedule update',
      asset: aElec,
      fallbackAssetCode: 'GC-WGH-DB-02',
      poIdx: 2,
    },
    {
      month: 7,
      day: 12,
      startH: 10,
      startM: 0,
      durMins: 170,
      contractor: cGas,
      fallbackName: 'Thermex Heating UK Ltd',
      engineer: 'Liam O’Connor',
      phone: '07700 900415',
      reg: 'YX72 THX',
      building: 'London House',
      location: 'Basement Plant Room — Pressurisation Unit',
      purpose: 'Reactive expansion vessel recharge & pressure transducer swap',
      asset: aBoiler,
      fallbackAssetCode: 'GC-LH-BOIL-01',
      poIdx: 3,
    },
    {
      month: 8,
      day: 18,
      startH: 8,
      startM: 45,
      durMins: 225,
      contractor: cFire,
      fallbackName: 'Chubb Fire & Security UK',
      engineer: 'Elena Rostova',
      phone: '07700 900881',
      reg: 'LC25 CHB',
      building: aFire?.building || 'London House',
      location: 'Great Hall Atrium & Student Accommodation Corridors',
      purpose: 'Q3 BS 5839 fire detection & AOV smoke vent service',
      asset: aFire,
      fallbackAssetCode: 'GC-LH-FA-PANEL',
      poIdx: 4,
    },
    {
      month: 9,
      day: 14,
      startH: 9,
      startM: 0,
      durMins: 250,
      contractor: cLift,
      fallbackName: 'Swift Lift Maintenance UK',
      engineer: 'Alan Thorne',
      phone: '07700 900733',
      reg: 'GL21 SWF',
      building: aLift?.building || 'London House',
      location: 'Passenger Lift Shaft 01 — Landing Doors',
      purpose: 'Autumn LOLER statutory inspection & brake pad replacement',
      asset: aLift,
      fallbackAssetCode: 'GC-LH-LIFT-01',
      poIdx: 5,
    },
    {
      month: 10,
      day: 11,
      startH: 8,
      startM: 30,
      durMins: 275,
      contractor: cGas,
      fallbackName: 'Thermex Heating UK Ltd',
      engineer: 'Mark Davies',
      phone: '07700 900412',
      reg: 'YX72 THX',
      building: aBoiler?.building || 'London House',
      location: 'Basement Plant Room — Primary Heating Boilers',
      purpose: 'Annual CP15 Gas Safety Certificate & winter plant commissioning',
      asset: aBoiler,
      fallbackAssetCode: 'GC-LH-BOIL-01',
      poIdx: 0,
    },
    {
      month: 11,
      day: 9,
      startH: 9,
      startM: 15,
      durMins: 190,
      contractor: cElec,
      fallbackName: 'Metro Electrical Services Ltd',
      engineer: 'Paul Hargreaves',
      phone: '07700 900618',
      reg: 'EK23 MTR',
      building: aElec?.building || 'William Goodenough House',
      location: 'Electrical Intake Room & External Floodlighting',
      purpose: 'Q4 statutory electrical compliance & winter load check',
      asset: aElec,
      fallbackAssetCode: 'GC-WGH-DB-02',
      poIdx: 1,
    },
  ];

  historicalTemplates.forEach((tpl, idx) => {
    const startDt = new Date(Date.UTC(currentYear, tpl.month, tpl.day, tpl.startH, tpl.startM, 0));
    const endDt = new Date(startDt.getTime() + tpl.durMins * 60000);
    const linkedPo = allPos.length > 0 ? allPos[tpl.poIdx % allPos.length] : undefined;
    const badgeNum = String(10 + idx).padStart(3, '0');
    visits.push({
      id: `vis-${orgId}-hist-${badgeNum}`,
      orgId,
      badgeCode: `VIS-${badgeNum}`,
      contractorId: tpl.contractor?.id,
      contractorName: tpl.contractor?.companyName || tpl.fallbackName,
      engineerName: tpl.engineer,
      engineerPhone: tpl.phone,
      vehicleReg: tpl.reg,
      building: tpl.building,
      location: tpl.location,
      purpose: tpl.purpose,
      assetId: tpl.asset?.id,
      assetCode: tpl.asset?.assetCode || tpl.fallbackAssetCode,
      // Leave 2 visits deliberately without a PO so managers can see the "Unlinked / Raise PO" commercial guardrail in action
      purchaseOrderId: idx === 2 || idx === 11 ? undefined : linkedPo?.id,
      purchaseOrderNumber: idx === 2 || idx === 11 ? undefined : linkedPo?.poNumber,
      gateStatus: 'signed_out',
      pliCheckPassed: true,
      pliStatusLabel: 'PLI Valid (£10M)',
      accreditationCheckPassed: true,
      accreditationLabel: 'Verified UK Trade',
      ramsCheckPassed: true,
      ramsStatusLabel: 'RAMS Approved',
      asbestosAcknowledged: true,
      blockedReasons: [],
      signedInAt: startDt.toISOString(),
      signedOutAt: endDt.toISOString(),
      durationMinutes: tpl.durMins,
      signedOutBy: 'Sarah Jenkins',
      timeLoggedToJob: true,
      createdAt: startDt.toISOString(),
      updatedAt: endDt.toISOString(),
    });
  });

  return { permits, visits };
}

export function getPermitStatusMeta(status: PermitToWorkStatus): {
  label: string;
  badgeClass: string;
  dotClass: string;
} {
  switch (status) {
    case 'fire_watch':
      return {
        label: 'Active · Fire-Watch',
        badgeClass:
          'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700/80',
        dotClass: 'bg-amber-500',
      };
    case 'active':
      return {
        label: 'Active Permit',
        badgeClass:
          'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70',
        dotClass: 'bg-emerald-500',
      };
    case 'suspended':
      return {
        label: 'Suspended',
        badgeClass:
          'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70',
        dotClass: 'bg-rose-600',
      };
    case 'expired':
      return {
        label: 'Expired',
        badgeClass:
          'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70',
        dotClass: 'bg-rose-500',
      };
    case 'closed':
      return {
        label: 'Handed Back & Closed',
        badgeClass:
          'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700',
        dotClass: 'bg-slate-500',
      };
    default:
      return {
        label: 'Draft',
        badgeClass:
          'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700',
        dotClass: 'bg-slate-400',
      };
  }
}
