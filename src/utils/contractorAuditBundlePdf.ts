import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  AssetItem,
  CalloutRecord,
  ComplianceDocument,
  ContractorSupplier,
  PurchaseOrderRecord,
} from '../types';
import { computePoCostBreakdown } from '../components/shared/CostBreakdownBar';
import { resolvePrimaryContractorContract } from './contractorContracts';
import { getDocumentExpiryStatus } from '../services/documentVaultService';
import { buildTamperEvidentBundleManifest } from './auditBundleChecksum';

export interface ContractorAuditBundleOptions {
  companyName: string;
  exportedBy: string;
  contractor: ContractorSupplier;
  assets: AssetItem[];
  callouts: CalloutRecord[];
  purchaseOrders: PurchaseOrderRecord[];
  documents: ComplianceDocument[];
}

function fmtGbp(n: number): string {
  return `£${Number(n || 0).toLocaleString('en-GB', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Generates a tamper-evident SHA-256 stamped Contractor Compliance & Commercial Audit Bundle PDF.
 * Dynamically imported so jsPDF stays deferred out of initial bundle chunks.
 */
export function exportContractorAuditBundlePdf(opts: ContractorAuditBundleOptions): {
  fileName: string;
  fingerprintShort: string;
} {
  const { companyName, exportedBy, contractor, assets, callouts, purchaseOrders, documents } = opts;
  const exportedAtIso = new Date().toISOString();
  const primaryContract = resolvePrimaryContractorContract(contractor);
  const breakdown = computePoCostBreakdown(purchaseOrders);

  const manifest = buildTamperEvidentBundleManifest({
    scopeType: 'contractor',
    scopeLabel: contractor.companyName,
    companyName,
    exportedBy,
    exportedAtIso,
    recordIds: [
      contractor.id,
      ...assets.map((a) => a.id),
      ...callouts.map((c) => c.id),
      ...purchaseOrders.map((p) => p.id),
      ...documents.map((d) => d.id),
    ],
  });

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header
  doc.setFillColor(17, 24, 39);
  doc.rect(0, 0, pageWidth, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(`Contractor Audit Bundle — ${contractor.companyName}`, 14, 13);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `${companyName} · ${contractor.tradeCategory} · Exported ${exportedAtIso.slice(0, 10)} by ${exportedBy}`,
    14,
    20
  );
  doc.setFontSize(7.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`Tamper-Evident Integrity Seal: ${manifest.fingerprintShort}`, 14, 26);

  // Summary Table
  doc.setTextColor(17, 24, 39);
  autoTable(doc, {
    startY: 36,
    head: [['Metric', 'Value', 'Audit Status']],
    body: [
      [
        'Contract Status',
        primaryContract
          ? `${primaryContract.contract.title} (${primaryContract.contract.startDate || '—'} → ${primaryContract.contract.endDate || 'Open'})`
          : 'No active contract on record',
        primaryContract?.computedStatus || 'Unrecorded',
      ],
      ['Covered Assets', `${assets.length} linked assets`, 'Tenant Isolated'],
      [
        'PO Spend Allocation',
        `${fmtGbp(breakdown.totalAllocatedGbp)} (PPM ${fmtGbp(breakdown.ppmMaintenance.amountGbp)} · Reactive ${fmtGbp(breakdown.reactiveRepairs.amountGbp)} · Spares ${fmtGbp(breakdown.sparesAndParts.amountGbp)})`,
        `${purchaseOrders.length} POs`,
      ],
      ['Call-Outs & Visits', `${callouts.length} logged attendances`, 'Cross-linked'],
      ['Compliance Vault', `${documents.length} certificates & accreditations`, 'Expiry Gated'],
    ],
    theme: 'grid',
    headStyles: { fillColor: [17, 24, 39], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8 },
  });

  // Compliance Certificates Table
  const afterSummaryY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 95;
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text('Compliance Certificates, Insurance & Accreditations', 14, afterSummaryY + 8);

  autoTable(doc, {
    startY: afterSummaryY + 11,
    head: [['Document', 'Category', 'Expiry Date', 'Gate Status']],
    body:
      documents.length > 0
        ? documents.map((d) => [
            d.title || d.fileName,
            d.category.replace(/_/g, ' '),
            d.expiryDate || 'No expiry',
            getDocumentExpiryStatus(d.expiryDate).replace(/_/g, ' '),
          ])
        : [['No compliance certificates uploaded yet', '—', '—', 'Pending']],
    theme: 'striped',
    headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5 },
  });

  // PO Ledger Table
  const afterCertsY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 145;
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text('Linked Purchase Orders', 14, afterCertsY + 8);

  autoTable(doc, {
    startY: afterCertsY + 11,
    head: [['PO Number', 'Scope', 'Status', 'Gross (GBP)']],
    body:
      purchaseOrders.length > 0
        ? purchaseOrders.slice(0, 20).map((po) => [
            po.poNumber,
            po.title.slice(0, 56),
            po.status.replace(/_/g, ' '),
            fmtGbp(po.grossAmount),
          ])
        : [['No purchase orders logged yet', '—', '—', '£0.00']],
    theme: 'striped',
    headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5 },
  });

  // Footer Integrity Seal on every page
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    const h = doc.internal.pageSize.getHeight();
    doc.setFontSize(7);
    doc.setTextColor(107, 114, 128);
    doc.text(
      `SHA-256 Digest: ${manifest.sha256} · Page ${i}/${pageCount}`,
      14,
      h - 8
    );
  }

  const safeSlug = contractor.companyName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 36);
  const fileName = `contractor-audit-bundle-${safeSlug || contractor.id}-${exportedAtIso.slice(0, 10)}.pdf`;
  doc.save(fileName);
  return { fileName, fingerprintShort: manifest.fingerprintShort };
}
