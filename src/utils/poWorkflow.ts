import type { PurchaseOrderRecord, PurchaseOrderStatus } from '../types';

export const ALLOWED_PO_TRANSITIONS: Record<PurchaseOrderStatus, PurchaseOrderStatus[]> = {
  draft: ['pending_approval', 'approved', 'cancelled'],
  pending_approval: ['approved', 'rejected', 'cancelled'],
  approved: ['issued', 'invoiced', 'cancelled'],
  issued: ['invoiced', 'paid', 'cancelled'],
  invoiced: ['paid', 'cancelled'],
  paid: [],
  rejected: ['draft', 'pending_approval', 'cancelled'],
  cancelled: [],
};

export interface PoTransitionOptions {
  approvalThresholdGbp?: number;
  invoiceVarianceTolerancePct?: number;
  requireSegregationOfDuties?: boolean;
  isAdmin?: boolean;
  invoicedGrossAmount?: number;
  varianceOverrideReason?: string;
}

export interface PoTransitionValidation {
  allowed: boolean;
  reason?: string;
  varianceHoldRequired?: boolean;
  variancePct?: number;
  varianceAmountGbp?: number;
}

export function validatePoTransition(
  po: PurchaseOrderRecord,
  nextStatus: PurchaseOrderStatus,
  actorName: string,
  options: PoTransitionOptions = {}
): PoTransitionValidation {
  if (po.status === nextStatus) {
    return { allowed: true };
  }

  const allowedNext = ALLOWED_PO_TRANSITIONS[po.status] || [];
  if (!allowedNext.includes(nextStatus)) {
    return {
      allowed: false,
      reason: `Cannot move ${po.poNumber} directly from "${po.status.replace(/_/g, ' ')}" to "${nextStatus.replace(/_/g, ' ')}". Follow the governed PO lifecycle (Draft → Pending Approval → Approved → Issued → Invoiced → Paid).`,
    };
  }

  const threshold = typeof options.approvalThresholdGbp === 'number' ? options.approvalThresholdGbp : 500;
  const actorNorm = (actorName || '').trim().toLowerCase();
  const requesterNorm = (po.requestedBy || '').trim().toLowerCase();

  // Segregation of duties: requester cannot self-approve high-value POs above delegated limit
  if (
    nextStatus === 'approved' &&
    options.requireSegregationOfDuties &&
    po.grossAmount > threshold &&
    actorNorm &&
    requesterNorm &&
    actorNorm === requesterNorm &&
    !options.isAdmin
  ) {
    return {
      allowed: false,
      reason: `Segregation of Duties: ${po.poNumber} (£${po.grossAmount.toFixed(2)}) exceeds the £${threshold} delegated limit and was raised by ${po.requestedBy}. A second authorised approver must approve it.`,
    };
  }

  // 3-Way Invoice Match Tolerance Gate
  const tolerancePct =
    typeof options.invoiceVarianceTolerancePct === 'number'
      ? Math.max(0, options.invoiceVarianceTolerancePct)
      : 10;
  const effectiveInvoiceGross =
    typeof options.invoicedGrossAmount === 'number'
      ? options.invoicedGrossAmount
      : po.invoicedGrossAmount;

  if (
    (nextStatus === 'invoiced' || nextStatus === 'paid') &&
    typeof effectiveInvoiceGross === 'number' &&
    effectiveInvoiceGross > 0 &&
    po.grossAmount > 0
  ) {
    const diff = Math.round((effectiveInvoiceGross - po.grossAmount) * 100) / 100;
    const pct = Math.round((diff / po.grossAmount) * 1000) / 10;
    if (pct > tolerancePct && !(options.varianceOverrideReason || '').trim()) {
      return {
        allowed: false,
        varianceHoldRequired: true,
        variancePct: pct,
        varianceAmountGbp: diff,
        reason: `3-Way Invoice Match Hold: Invoice £${effectiveInvoiceGross.toFixed(2)} exceeds PO £${po.grossAmount.toFixed(2)} by +${pct.toFixed(1)}% (+£${diff.toFixed(2)}), above the ${tolerancePct}% company tolerance. Enter an audited override reason to proceed.`,
      };
    }
  }

  return { allowed: true };
}

export interface PrimaryPoAction {
  nextStatus: PurchaseOrderStatus;
  label: string;
  shortLabel: string;
  requiresApprover?: boolean;
  opensInvoicePrompt?: boolean;
}

export function getNextPrimaryPoAction(
  po: PurchaseOrderRecord,
  approvalThresholdGbp = 500
): PrimaryPoAction | null {
  switch (po.status) {
    case 'draft':
      return po.grossAmount > approvalThresholdGbp
        ? {
            nextStatus: 'pending_approval',
            label: 'Submit for Approval',
            shortLabel: 'Submit',
          }
        : {
            nextStatus: 'approved',
            label: 'Approve PO',
            shortLabel: 'Approve',
            requiresApprover: true,
          };
    case 'pending_approval':
      return {
        nextStatus: 'approved',
        label: 'Approve PO',
        shortLabel: 'Approve',
        requiresApprover: true,
      };
    case 'approved':
      return {
        nextStatus: 'issued',
        label: 'Issue to Supplier',
        shortLabel: 'Issue PO',
      };
    case 'issued':
      return {
        nextStatus: 'invoiced',
        label: 'Record Invoice',
        shortLabel: 'Invoice',
        opensInvoicePrompt: true,
      };
    case 'invoiced':
      return {
        nextStatus: 'paid',
        label: 'Mark Paid',
        shortLabel: 'Mark Paid',
        requiresApprover: true,
      };
    default:
      return null;
  }
}

export function buildTransitionedPo(
  po: PurchaseOrderRecord,
  nextStatus: PurchaseOrderStatus,
  actorName: string,
  extra?: {
    invoiceNumber?: string;
    invoiceDate?: string;
    invoicedNetAmount?: number;
    invoicedGrossAmount?: number;
    paidDate?: string;
    note?: string;
  }
): PurchaseOrderRecord {
  const nowIso = new Date().toISOString();
  const todayIso = nowIso.slice(0, 10);
  const vatRate = po.netAmount > 0 ? Math.round((po.vatAmount / po.netAmount) * 100) : 20;
  const invGross =
    typeof extra?.invoicedGrossAmount === 'number'
      ? extra.invoicedGrossAmount
      : po.invoicedGrossAmount;
  const invNet =
    typeof extra?.invoicedNetAmount === 'number'
      ? extra.invoicedNetAmount
      : typeof invGross === 'number' && invGross > 0
      ? Math.round((invGross / (1 + vatRate / 100)) * 100) / 100
      : po.invoicedNetAmount;

  const auditNote = extra?.note?.trim()
    ? `${po.notes ? `${po.notes}\n` : ''}[${todayIso} · ${actorName}] ${extra.note.trim()}`
    : po.notes;

  return {
    ...po,
    status: nextStatus,
    ...(nextStatus === 'approved'
      ? { approvedBy: actorName, approvedAt: nowIso }
      : {}),
    ...(nextStatus === 'issued'
      ? { issuedAt: po.issuedAt || nowIso }
      : {}),
    ...(nextStatus === 'invoiced'
      ? {
          invoiceNumber: extra?.invoiceNumber?.trim() || po.invoiceNumber,
          invoiceDate: extra?.invoiceDate || po.invoiceDate || todayIso,
          invoicedNetAmount: invNet,
          invoicedGrossAmount: invGross,
        }
      : {}),
    ...(nextStatus === 'paid'
      ? {
          paidAt: nowIso,
          paidDate: extra?.paidDate || todayIso,
        }
      : {}),
    ...(auditNote ? { notes: auditNote.slice(0, 2000) } : {}),
    updatedAt: nowIso,
  };
}
