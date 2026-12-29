import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Asset360Data } from './asset360';
import { DOCUMENT_CATEGORY_LABELS } from '../services/documentVaultService';
import { buildTamperEvidentBundleManifest } from './auditBundleChecksum';

function sanitize(value: string | number | undefined | null): string {
  if (value === undefined || value === null) return '';
  return String(value)
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00B7/g, '|')
    .replace(/£/g, 'GBP ')
    .replace(/[^\x20-\x7E\n\r\t]/g, '');
}

function formatGbp(amount: number): string {
  return `GBP ${Number(amount || 0).toLocaleString('en-GB', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function buildSlug(raw: string): string {
  return (
    (raw || 'asset-360')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 48) || 'asset-360'
  );
}

/**
 * Generates a clean, high-contrast, pre-scoped PDF Audit Bundle for either
 * a single Asset 360 view or a Grouped Plant / System overview.
 */
export function exportAsset360AuditBundlePdf(
  data: Asset360Data,
  options: { companyName: string; exportedBy?: string }
): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const todayIso = new Date().toISOString().slice(0, 10);
  const timestamp = new Date().toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const orgName = sanitize(options.companyName || 'Estates CAFM');
  const scopeLabel =
    data.mode === 'group'
      ? `GROUPED PLANT AUDIT BUNDLE (${data.scopedAssets.length} Sub-Assets)`
      : `SINGLE ASSET 360 AUDIT BUNDLE (${data.code})`;

  // Header Banner (high-contrast monochrome slate)
  doc.setFillColor(17, 24, 39);
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(sanitize(data.title).slice(0, 72), 14, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(209, 213, 219);
  doc.text(
    sanitize(`${orgName} | ${scopeLabel} | ${data.building} - ${data.location}`).slice(0, 110),
    14,
    18
  );
  doc.text(
    sanitize(`Generated: ${timestamp}${options.exportedBy ? ` | Prepared by: ${options.exportedBy}` : ''}`),
    14,
    24
  );

  let y = 34;

  // Section 1: Risk-Honest Executive Summary
  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('1. Executive Summary & Risk-Honest Telemetry', 14, y);
  y += 3;

  const summaryRows: string[][] = [
    [
      'Lifecycle & Lifespan',
      data.lifecycle.hasData
        ? `${data.lifecycle.rawElapsedPct}% elapsed (${data.lifecycle.remainingLabel})${
            data.lifecycle.worstCaseAsset
              ? ` | Worst-case unit: ${data.lifecycle.worstCaseAsset.assetCode} (Expected end ${data.lifecycle.worstCaseAsset.expectedEndDate})`
              : ` | Installed ${data.lifecycle.installDate} -> Expected end ${data.lifecycle.expectedEndDate}`
          }`
        : 'Lifecycle dates not recorded',
    ],
    [
      'PPM Compliance (Overall)',
      data.ppmCompliance.overallCompletionRatePct !== null
        ? `${data.ppmCompliance.overallCompletionRatePct}% (${data.ppmCompliance.compliantTasks}/${data.ppmCompliance.totalTasks} on track, ${data.ppmCompliance.overdueTasks} overdue)`
        : 'No active PPM schedules',
    ],
    [
      'SFG20 Statutory / Mandatory',
      data.ppmCompliance.statutoryMandatory.total > 0
        ? `${data.ppmCompliance.statutoryMandatory.completionRatePct}% (${data.ppmCompliance.statutoryMandatory.compliant}/${data.ppmCompliance.statutoryMandatory.total}, ${data.ppmCompliance.statutoryMandatory.overdue} overdue)`
        : '0 statutory/mandatory tasks',
    ],
    [
      'SFG20 Optimal / Discretionary',
      data.ppmCompliance.optimalDiscretionary.total > 0
        ? `${data.ppmCompliance.optimalDiscretionary.completionRatePct}% (${data.ppmCompliance.optimalDiscretionary.compliant}/${data.ppmCompliance.optimalDiscretionary.total}, ${data.ppmCompliance.optimalDiscretionary.overdue} overdue)`
        : '0 discretionary tasks',
    ],
    [
      'Oldest Overdue PPM',
      data.ppmCompliance.oldestOverdueTask
        ? `${data.ppmCompliance.oldestOverdueTask.taskName} (${data.ppmCompliance.oldestOverdueTask.assetCode}) - ${data.ppmCompliance.oldestOverdueTask.daysOverdue}d overdue (Due ${data.ppmCompliance.oldestOverdueTask.nextDueDate})`
        : 'None overdue',
    ],
    [
      'Reactives & Call-Outs',
      `${data.reactives.periodCount} in last ${data.reactives.windowDays}d (${data.reactives.totalCount} total) | ${data.reactives.openRemedialsCount} open remedial(s)`,
    ],
    [
      'Soonest Expiring Document',
      data.vault.soonestExpiringDoc
        ? `${data.vault.soonestExpiringDoc.doc.title} (${data.vault.soonestExpiringDoc.relativeCountdown})`
        : 'No dated certificates recorded',
    ],
    [
      'Cost & PO Spend',
      `YTD ${formatGbp(data.costing.ytdSpendGross)} | Lifetime ${formatGbp(data.costing.lifetimeSpendGross)} (${data.costing.totalPoCount} POs) | PPM ${data.costing.allocation.ppmMaintenance.pct}% / Reactive ${data.costing.allocation.reactiveRepairs.pct}% / Spares ${data.costing.allocation.sparesAndParts.pct}%`,
    ],
  ];

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    head: [['Metric', 'Verified Status']],
    body: summaryRows.map(([k, v]) => [sanitize(k), sanitize(v)]),
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2.2, textColor: [17, 24, 39], lineColor: [229, 231, 235] },
    headStyles: { fillColor: [243, 244, 246], textColor: [17, 24, 39], fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 48, fontStyle: 'bold' } },
  });

  y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 40;
  y += 7;

  // Section 2: Sub-Asset Roster (Group View only)
  if (data.mode === 'group' && data.scopedAssets.length > 0) {
    if (y > pageHeight - 40) {
      doc.addPage();
      y = 16;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(`2. Grouped Sub-Asset Roster (${data.scopedAssets.length})`, 14, y);
    y += 3;

    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14 },
      head: [['Asset Code', 'Description', 'SFG20 Tier', 'Status', 'Next PPM Due', 'Risk Flag']],
      body: data.scopedAssets.map((a) => {
        const r = data.subAssetRisks[a.id];
        const flag =
          r?.riskLevel === 'critical'
            ? 'Attention (Overdue/Expired)'
            : r?.riskLevel === 'warning'
            ? 'Open Remedial'
            : 'Clear';
        return [
          sanitize(a.assetCode),
          sanitize(a.assetDescription).slice(0, 48),
          sanitize(a.sfg20Tier),
          sanitize(a.assetStatus),
          sanitize(a.nextDueDate || 'Unscheduled'),
          flag,
        ];
      }),
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 2, textColor: [17, 24, 39], lineColor: [229, 231, 235] },
      headStyles: { fillColor: [243, 244, 246], textColor: [17, 24, 39], fontStyle: 'bold' },
    });

    y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 30;
    y += 7;
  }

  // Section 3: Paperwork & Compliance Vault
  if (y > pageHeight - 42) {
    doc.addPage();
    y = 16;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Paperwork & Compliance Vault (${data.vault.totalCount})`, 14, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    head: [['Document Title', 'Category', 'Asset', 'Expiry / Countdown', 'Verification']],
    body:
      data.vault.items.length > 0
        ? data.vault.items.map((item) => [
            sanitize(item.doc.title).slice(0, 46),
            sanitize(DOCUMENT_CATEGORY_LABELS[item.doc.category] || item.doc.category),
            sanitize(item.doc.assetCode || 'Group/Linked'),
            sanitize(
              item.doc.expiryDate
                ? `${item.doc.expiryDate} (${item.relativeCountdown})`
                : 'No expiry'
            ),
            sanitize(
              item.isVerified
                ? `Verified by ${item.doc.verifiedBy} (${(item.doc.verifiedAt || '').slice(0, 10)})`
                : 'Unverified'
            ),
          ])
        : [['No compliance documents attached to this scope yet.', '', '', '', '']],
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 2, textColor: [17, 24, 39], lineColor: [229, 231, 235] },
    headStyles: { fillColor: [243, 244, 246], textColor: [17, 24, 39], fontStyle: 'bold' },
  });

  y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 25;
  y += 7;

  // Section 4: PO Allocation & Cost Roll-Up
  if (y > pageHeight - 42) {
    doc.addPage();
    y = 16;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Purchase Orders & Cost Allocation (${data.costing.totalPoCount})`, 14, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    head: [['PO Ref', 'Contractor', 'Scope', 'Status', 'Gross Amount']],
    body:
      data.costing.poRows.length > 0
        ? data.costing.poRows.map((po) => [
            sanitize(po.poNumber),
            sanitize(po.contractorName).slice(0, 30),
            sanitize(po.title).slice(0, 44),
            sanitize(po.status.replace(/_/g, ' ')),
            formatGbp(po.grossAmount),
          ])
        : [['No purchase orders linked to this scope.', '', '', '', 'GBP 0.00']],
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 2, textColor: [17, 24, 39], lineColor: [229, 231, 235] },
    headStyles: { fillColor: [243, 244, 246], textColor: [17, 24, 39], fontStyle: 'bold' },
    columnStyles: { 4: { halign: 'right' } },
  });

  y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 25;
  y += 7;

  // Section 5: Unified Chronological Activity Timeline (most recent 35 events)
  if (y > pageHeight - 42) {
    doc.addPage();
    y = 16;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Unified Activity Timeline (${data.timeline.length} events)`, 14, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    head: [['Date', 'Type', 'Event & Summary', 'Status / Outcome']],
    body:
      data.timeline.length > 0
        ? data.timeline.slice(0, 35).map((ev) => [
            sanitize(ev.dateLabel),
            sanitize(ev.category.toUpperCase()),
            sanitize(`${ev.title}: ${ev.summary}`).slice(0, 90),
            sanitize(ev.statusLabel || 'Logged'),
          ])
        : [['No activity events recorded yet.', '', '', '']],
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 2, textColor: [17, 24, 39], lineColor: [229, 231, 235] },
    headStyles: { fillColor: [243, 244, 246], textColor: [17, 24, 39], fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 24 }, 1: { cellWidth: 22 } },
  });

  // Tamper-evident SHA-256 bundle manifest digest
  const manifest = buildTamperEvidentBundleManifest({
    scopeType: data.mode === 'group' ? 'group' : 'asset',
    scopeLabel: data.code,
    companyName: orgName,
    exportedBy: options.exportedBy || 'Estates Admin',
    exportedAtIso: new Date().toISOString(),
    recordIds: [
      ...data.scopedAssets.map((a) => a.id),
      ...data.vault.items.map((v) => v.doc.id),
      ...data.costing.poRows.map((p) => p.id),
      ...data.timeline.map((t) => t.id),
    ],
  });

  // Running footer on every page with tamper-evident integrity seal
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(229, 231, 235);
    doc.line(14, pageHeight - 11, pageWidth - 14, pageHeight - 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(107, 114, 128);
    doc.text(
      sanitize(`${orgName} | Asset 360 Audit Bundle | ${data.code} | ${manifest.fingerprintShort}`),
      14,
      pageHeight - 6.5
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - 14, pageHeight - 6.5, { align: 'right' });
  }

  const fileName = `${buildSlug(options.companyName)}-${buildSlug(data.code)}-audit-bundle-${todayIso}.pdf`;
  doc.save(fileName);
  return fileName;
}
