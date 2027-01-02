import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { ContractorSupplier, PurchaseOrderRecord } from '../types';
import type { ResolvedWorkspaceBranding } from './companyBranding';
import {
  COST_LINE_CATEGORY_LABELS,
  PURCHASE_ORDER_STATUS_META,
  computeInvoiceVariance,
  formatGbp,
  roundCurrency,
} from '../services/jobCostingService';

function hexToRgbTuple(hex?: string | null): [number, number, number] {
  if (!hex || !/^#[0-9A-Fa-f]{6}$/.test(hex.trim())) return [15, 23, 42];
  const clean = hex.trim().slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

/**
 * Generates and downloads a branded UK Estates Purchase Order PDF ready to email to a supplier
 * or attach to a finance reconciliation pack.
 */
export function generatePurchaseOrderPdf(
  po: PurchaseOrderRecord,
  options?: {
    companyName?: string;
    contractor?: ContractorSupplier | null;
    branding?: ResolvedWorkspaceBranding | null;
  }
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const branding = options?.branding?.applyToPdfs ? options.branding : null;
  const companyName = branding?.displayName || options?.companyName || 'Estates & Facilities Management';
  const contractor = options?.contractor || null;
  const pageWidth = doc.internal.pageSize.getWidth();

  // Branded Executive Header Band
  const [hr, hg, hb] = branding ? hexToRgbTuple(branding.primaryColor) : [15, 23, 42];
  doc.setFillColor(hr, hg, hb);
  doc.rect(0, 0, pageWidth, 34, 'F');

  let titleLeftX = 14;
  if (branding?.hasCustomLogo && branding.logoSrc) {
    const isPng = branding.logoSrc.startsWith('data:image/png');
    const isJpeg = branding.logoSrc.startsWith('data:image/jpeg') || branding.logoSrc.startsWith('data:image/jpg');
    if (isPng || isJpeg) {
      try {
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(14, 6, 22, 22, 2, 2, 'F');
        doc.addImage(branding.logoSrc, isPng ? 'PNG' : 'JPEG', 15.5, 7.5, 19, 19);
        titleLeftX = 41;
      } catch {
        titleLeftX = 14;
      }
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('PURCHASE ORDER', titleLeftX, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(226, 232, 240);
  doc.text(companyName, titleLeftX, 22);
  doc.text(
    po.isExternalPo && po.externalPoReference
      ? `External Finance PO Ref: ${po.externalPoReference}`
      : branding?.hidePoweredByBadge
      ? `${companyName} Procurement`
      : 'Issued via Estates CAFM Procurement',
    titleLeftX,
    28
  );

  // Right-side PO Metadata Block inside Header
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(po.poNumber, pageWidth - 14, 15, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(226, 232, 240);
  doc.text(
    `Status: ${PURCHASE_ORDER_STATUS_META[po.status]?.label || po.status}`,
    pageWidth - 14,
    22,
    { align: 'right' }
  );
  doc.text(
    `Date: ${(po.requestedAt || new Date().toISOString()).slice(0, 10)}`,
    pageWidth - 14,
    28,
    { align: 'right' }
  );

  // Supplier & Site/Asset Two-Column Details Box
  let y = 42;
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, y, 88, 34, 2, 2, 'FD');
  doc.roundedRect(108, y, 88, 34, 2, 2, 'FD');

  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('SUPPLIER / CONTRACTOR', 18, y + 6);
  doc.text('SITE, ASSET & COST CODE', 112, y + 6);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(po.contractorName || 'Unassigned Supplier', 18, y + 12, { maxWidth: 80 });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  const supplierLines: string[] = [];
  if (contractor?.accountNumber) supplierLines.push(`Account No: ${contractor.accountNumber}`);
  if (contractor?.primaryContactName) supplierLines.push(`Attn: ${contractor.primaryContactName}`);
  if (contractor?.email) supplierLines.push(contractor.email);
  if (contractor?.officePhone) supplierLines.push(`Tel: ${contractor.officePhone}`);
  if (supplierLines.length === 0) supplierLines.push('Approved Estates Service Partner');
  doc.text(supplierLines.slice(0, 4), 18, y + 17);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(po.building || 'Estate-Wide', 112, y + 12, { maxWidth: 80 });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  const siteLines: string[] = [];
  if (po.assetCode) siteLines.push(`Asset Code: ${po.assetCode}`);
  if (po.calloutRef) siteLines.push(`Callout Ref: ${po.calloutRef}`);
  if (po.reactiveJobRef) siteLines.push(`Reactive Ref: ${po.reactiveJobRef}`);
  if (po.costCodeLabel) siteLines.push(`Cost Code: ${po.costCodeLabel}`);
  if (siteLines.length === 0) siteLines.push('General Maintenance Works');
  doc.text(siteLines.slice(0, 4), 112, y + 17);

  // Scope Title & Description
  y += 42;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`Works Order: ${po.title}`, 14, y);
  y += 5;
  if (po.description) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    const wrapped = doc.splitTextToSize(po.description, pageWidth - 28);
    doc.text(wrapped, 14, y);
    y += wrapped.length * 4.5 + 3;
  } else {
    y += 3;
  }

  // Line Items Table
  const tableRows =
    po.lineItems.length > 0
      ? po.lineItems.map((item, idx) => {
          const lineNet = roundCurrency(item.quantity * item.unitCost);
          const lineVat = roundCurrency(lineNet * (item.vatRate / 100));
          const lineGross = roundCurrency(lineNet + lineVat);
          return [
            String(idx + 1),
            item.description,
            COST_LINE_CATEGORY_LABELS[item.category] || item.category,
            String(item.quantity),
            formatGbp(item.unitCost),
            `${item.vatRate}%`,
            formatGbp(lineGross),
          ];
        })
      : [
          [
            '1',
            po.title,
            'Agreed Works / Lump Sum',
            '1',
            formatGbp(po.netAmount),
            po.netAmount > 0 ? `${Math.round((po.vatAmount / po.netAmount) * 100)}%` : '20%',
            formatGbp(po.grossAmount),
          ],
        ];

  autoTable(doc, {
    startY: y,
    head: [['#', 'Description', 'Category', 'Qty', 'Unit Net', 'VAT', 'Line Gross']],
    body: tableRows,
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: 2.8,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      3: { cellWidth: 13, halign: 'right' },
      4: { cellWidth: 24, halign: 'right' },
      5: { cellWidth: 14, halign: 'right' },
      6: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },
    },
  });

  // Totals Summary Box
  const finalY =
    ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || y + 30) +
    6;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(pageWidth - 86, finalY, 72, 26, 2, 2, 'FD');

  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.text('Net Subtotal:', pageWidth - 82, finalY + 7);
  doc.text(formatGbp(po.netAmount), pageWidth - 18, finalY + 7, { align: 'right' });

  doc.text('UK VAT:', pageWidth - 82, finalY + 13);
  doc.text(formatGbp(po.vatAmount), pageWidth - 18, finalY + 13, { align: 'right' });

  doc.setDrawColor(203, 213, 225);
  doc.line(pageWidth - 82, finalY + 16, pageWidth - 18, finalY + 16);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('PO Total (Gross):', pageWidth - 82, finalY + 22);
  doc.text(formatGbp(po.grossAmount), pageWidth - 18, finalY + 22, { align: 'right' });

  // 3-Way Match & Approval Sign-Off Block on Left
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('AUTHORISATION & RECONCILIATION', 14, finalY + 6);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Requested By: ${po.requestedBy}`, 14, finalY + 12);
  doc.text(
    `Approved By: ${po.approvedBy ? `${po.approvedBy} (${(po.approvedAt || '').slice(0, 10)})` : 'Pending Authorisation'}`,
    14,
    finalY + 17
  );

  const variance = computeInvoiceVariance(po);
  if (variance.hasInvoice) {
    doc.text(
      `Invoice #${po.invoiceNumber || 'Recorded'}: ${formatGbp(variance.invoicedGross)} (Variance: ${
        variance.varianceAmount >= 0 ? '+' : ''
      }${formatGbp(variance.varianceAmount)})`,
      14,
      finalY + 22
    );
  } else if (po.quotedAmount) {
    doc.text(`Contractor Quote Ref Total: ${formatGbp(po.quotedAmount)}`, 14, finalY + 22);
  }

  // Footer Terms
  const footerY = Math.min(282, finalY + 38);
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  const defaultTerms = `Please quote Purchase Order number ${po.poNumber} on all invoices, service sheets, and statutory compliance certificates. RAMS and valid insurance must be on file before site works commence.`;
  doc.text(
    branding?.pdfFooterText ? `${defaultTerms}  |  ${branding.pdfFooterText}` : defaultTerms,
    14,
    footerY,
    { maxWidth: pageWidth - 28 }
  );

  const safePo = po.poNumber.replace(/[^a-zA-Z0-9_-]+/g, '_');
  doc.save(`${safePo}_Purchase_Order.pdf`);
}
