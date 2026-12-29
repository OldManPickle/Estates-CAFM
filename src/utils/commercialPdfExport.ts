import jsPDF from 'jspdf';
import type {
  CommercialVisibilitySettings,
  ContractorQuote,
  PurchaseOrderRecord,
} from '../types';
import {
  computeThreeWayCommercialVariance,
  formatMoneyGbp,
  projectQuoteForCustomerView,
  QUOTE_STATUS_META,
} from './commercialQuotes';
import { PURCHASE_ORDER_STATUS_META } from '../services/jobCostingService';

/**
 * Dynamically imported PDF exporter for the Customer Commercial View (Quotes & POs).
 * Strictly enforces tenant CommercialVisibilitySettings (internal notes, labour rate
 * breakdown, and supplier cost vs. client total).
 */
export function exportCustomerCommercialPdf(params: {
  companyName: string;
  scopeTitle: string;
  quotes: ContractorQuote[];
  purchaseOrders: PurchaseOrderRecord[];
  settings: CommercialVisibilitySettings;
}): void {
  const { companyName, scopeTitle, quotes, purchaseOrders, settings } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  let y = 18;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 16) {
      doc.addPage();
      y = 18;
    }
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(17, 24, 39);
  doc.text('Commercial Summary — Quotes & Purchase Orders', margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(107, 114, 128);
  doc.text(
    `${companyName}  •  Scope: ${scopeTitle}  •  Generated ${new Date().toISOString().slice(0, 10)}`,
    margin,
    y
  );
  y += 4;
  doc.setDrawColor(229, 231, 235);
  doc.line(margin, y, pageWidth - margin, y);
  y += 7;

  // Visibility policy note
  doc.setFontSize(8.5);
  doc.setTextColor(75, 85, 99);
  const policyBits = [
    settings.showSupplierCostVsClientTotal ? 'Supplier & Client Totals Visible' : 'Client Totals Only',
    settings.showLabourRateBreakdown ? 'Line-Item Breakdown Shown' : 'Labour Rates Consolidated',
    settings.showInternalNotesToCustomer ? 'Internal Notes Included' : 'Internal Notes Hidden',
  ];
  doc.text(`Commercial Visibility Policy: ${policyBits.join('  |  ')}`, margin, y);
  y += 7;

  // Section 1: Quotes
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 39);
  doc.text(`Contractor Quotes (${quotes.length})`, margin, y);
  y += 5.5;

  if (quotes.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(107, 114, 128);
    doc.text('No quotes linked to this scope.', margin, y);
    y += 7;
  } else {
    for (const quote of quotes) {
      const projected = projectQuoteForCustomerView(quote, settings);
      ensureSpace(26 + projected.visibleLineItems.length * 5);

      // Card box
      doc.setFillColor(248, 249, 250);
      doc.setDrawColor(229, 231, 235);
      doc.roundedRect(margin, y, pageWidth - margin * 2, 12, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(17, 24, 39);
      doc.text(
        `${quote.quoteNumber} v${quote.version} — ${quote.title.slice(0, 62)}`,
        margin + 3,
        y + 5
      );

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(107, 114, 128);
      const statusLabel = QUOTE_STATUS_META[quote.status]?.label || quote.status;
      doc.text(
        `${quote.contractorName}  •  Status: ${statusLabel}  •  Valid Until: ${quote.validUntil}${quote.linkedPoNumber ? `  •  PO: ${quote.linkedPoNumber}` : ''}`,
        margin + 3,
        y + 9.5
      );

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(17, 24, 39);
      const totalLabel = formatMoneyGbp(projected.displayGross);
      doc.text(totalLabel, pageWidth - margin - 3, y + 6.5, { align: 'right' });
      y += 15;

      // Line items
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      for (const line of projected.visibleLineItems) {
        ensureSpace(5.5);
        const qtyDesc =
          line.quantity === null || line.unitPrice === null
            ? `${line.description.slice(0, 68)} (Consolidated)`
            : `${line.description.slice(0, 60)} (${line.quantity} × ${formatMoneyGbp(line.unitPrice)})`;
        doc.setTextColor(55, 65, 81);
        doc.text(`• ${qtyDesc}`, margin + 4, y);
        doc.text(
          `${formatMoneyGbp(line.lineTotalExVat)} (+${line.vatRate}% VAT)`,
          pageWidth - margin - 2,
          y,
          { align: 'right' }
        );
        y += 4.6;
      }

      if (projected.supplierGross !== null) {
        ensureSpace(5);
        doc.setFontSize(7.8);
        doc.setTextColor(107, 114, 128);
        doc.text(
          `Supplier Cost: ${formatMoneyGbp(projected.supplierGross)}  |  Client Total: ${formatMoneyGbp(projected.displayGross)}`,
          margin + 4,
          y
        );
        y += 4.5;
      }

      if (projected.visibleInternalNotes) {
        ensureSpace(6);
        doc.setFontSize(7.8);
        doc.setTextColor(107, 114, 128);
        const noteLines = doc.splitTextToSize(
          `Internal Note: ${projected.visibleInternalNotes}`,
          pageWidth - margin * 2 - 8
        );
        doc.text(noteLines, margin + 4, y);
        y += noteLines.length * 4 + 1;
      }

      y += 3;
    }
  }

  // Section 2: Purchase Orders & 3-Way Variance
  ensureSpace(18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 39);
  doc.text(`Purchase Orders & 3-Way Commercial Variance (${purchaseOrders.length})`, margin, y);
  y += 6;

  if (purchaseOrders.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(107, 114, 128);
    doc.text('No purchase orders linked to this scope.', margin, y);
  } else {
    // Table header
    doc.setFillColor(243, 244, 246);
    doc.rect(margin, y - 3.5, pageWidth - margin * 2, 6.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(55, 65, 81);
    doc.text('PO Ref', margin + 2, y);
    doc.text('Supplier / Scope', margin + 28, y);
    doc.text('Quoted', margin + 104, y, { align: 'right' });
    doc.text('PO Total', margin + 130, y, { align: 'right' });
    doc.text('Invoiced', margin + 156, y, { align: 'right' });
    doc.text('Status', pageWidth - margin - 2, y, { align: 'right' });
    y += 5.5;

    doc.setFont('helvetica', 'normal');
    for (const po of purchaseOrders) {
      ensureSpace(9);
      const poGross =
        !settings.showSupplierCostVsClientTotal && typeof po.clientGrossAmount === 'number'
          ? po.clientGrossAmount
          : po.grossAmount;
      const variance = computeThreeWayCommercialVariance({
        quotedGross: po.quotedAmount,
        poGross,
        invoicedGross: po.invoicedGrossAmount,
      });

      doc.setTextColor(17, 24, 39);
      doc.setFont('helvetica', 'bold');
      doc.text(po.poNumber, margin + 2, y);
      doc.setFont('helvetica', 'normal');
      doc.text(`${po.contractorName.slice(0, 24)} — ${po.title.slice(0, 26)}`, margin + 28, y);
      doc.text(
        variance.quotedGross !== null ? formatMoneyGbp(variance.quotedGross) : '—',
        margin + 104,
        y,
        { align: 'right' }
      );
      doc.text(formatMoneyGbp(poGross), margin + 130, y, { align: 'right' });
      doc.text(
        variance.invoicedGross !== null ? formatMoneyGbp(variance.invoicedGross) : 'Pending',
        margin + 156,
        y,
        { align: 'right' }
      );
      doc.text(
        PURCHASE_ORDER_STATUS_META[po.status]?.label || po.status,
        pageWidth - margin - 2,
        y,
        { align: 'right' }
      );

      doc.setDrawColor(243, 244, 246);
      doc.line(margin, y + 2, pageWidth - margin, y + 2);
      y += 6.5;
    }
  }

  const safeSlug = scopeTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  doc.save(`commercial_pack_${safeSlug || 'summary'}_${new Date().toISOString().slice(0, 10)}.pdf`);
}
