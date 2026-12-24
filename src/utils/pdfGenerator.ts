import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AssetItem } from '../types';
import { toNaturalLanguageSystem, getSystemCoverage } from './assetSystems';
import { getSFG20Meaning, getSFG20Code } from './sfg20Codes';

/**
 * Generate a comprehensive, professional PDF compliance audit report of the filtered asset register.
 */
export interface AssetPdfOptions {
  companyName?: string;
  reportSubtitle?: string;
  fileName?: string;
}

export function generateAssetListPdf(
  assets: AssetItem[],
  filterSummary?: string,
  options?: AssetPdfOptions
): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const todayStr = new Date().toISOString().split('T')[0];
  const timestamp = new Date().toLocaleString('en-GB', {
    dateStyle: 'full',
    timeStyle: 'medium',
  });

  // Calculate high-level compliance metrics
  const totalCount = assets.length;
  const physicalAssets = assets.filter((a) => !a.isVirtualParent);
  const physicalCount = physicalAssets.length;
  const virtualCount = assets.filter((a) => a.isVirtualParent).length;
  const statutoryCount = assets.filter((a) => a.sfg20Tier === 'Statutory').length;
  const mandatoryCount = assets.filter((a) => a.sfg20Tier === 'Mandatory').length;
  const discretionaryCount = assets.filter((a) => a.sfg20Tier === 'Discretionary').length;
  const criticalRiskCount = assets.filter((a) => a.bsriaRisk === 'Critical' || a.bsriaRisk === 'High').length;
  const overdueCount = assets.filter((a) => a.nextDueDate && a.nextDueDate < todayStr).length;

  const orgTitle = (options?.companyName || 'ESTATES CAFM').toUpperCase();
  const subtitleText =
    options?.reportSubtitle ||
    'STATUTORY COMPLIANCE AUDIT & SFG20 / BSRIA BG 5/2012 PPM VERIFICATION';

  // Header Banner
  doc.setFillColor(30, 58, 138); // Dark Navy Blue (#1E3A8A)
  doc.rect(0, 0, pageWidth, 24, 'F');

  // Title & Subtitle
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(`${orgTitle} — ASSET & PPM REGISTER`, 14, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(219, 234, 254); // Light blue
  doc.text(subtitleText, 14, 18);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text(`Generated: ${todayStr}`, pageWidth - 14, 11, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(203, 213, 225);
  doc.text('Estates CAFM Compliance Export', pageWidth - 14, 18, { align: 'right' });

  // Filter context info bar
  doc.setFillColor(241, 245, 249);
  doc.rect(14, 27, pageWidth - 28, 8, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(14, 27, pageWidth - 28, 8, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text('AUDIT SCOPE / APPLIED FILTERS:', 18, 32.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  const filterText = filterSummary || 'All Registered Estate Assets (Unfiltered CAFM Master Scope)';
  doc.text(filterText, 66, 32.5);

  // Executive Compliance Summary Cards
  const cardY = 38;
  const cardHeight = 15;
  const cardSpacing = 4;
  const numCards = 6;
  const cardWidth = (pageWidth - 28 - (cardSpacing * (numCards - 1))) / numCards;

  const summaryMetrics = [
    { label: 'TOTAL ASSETS', value: `${totalCount} (${physicalCount} Phys / ${virtualCount} Virt)`, bg: [248, 250, 252], border: [203, 213, 225], text: [15, 23, 42] },
    { label: 'STATUTORY SFG20', value: `${statutoryCount}`, bg: [254, 242, 242], border: [252, 165, 165], text: [153, 27, 27] },
    { label: 'MANDATORY SFG20', value: `${mandatoryCount}`, bg: [255, 247, 237], border: [253, 186, 116], text: [154, 52, 18] },
    { label: 'DISCRETIONARY', value: `${discretionaryCount}`, bg: [239, 246, 255], border: [191, 219, 254], text: [30, 64, 175] },
    { label: 'CRITICAL/HIGH BSRIA', value: `${criticalRiskCount}`, bg: [254, 242, 242], border: [252, 165, 165], text: [153, 27, 27] },
    { label: 'OVERDUE PPMs', value: `${overdueCount}`, bg: overdueCount > 0 ? [254, 242, 242] : [240, 253, 244], border: overdueCount > 0 ? [248, 113, 113] : [134, 239, 172], text: overdueCount > 0 ? [185, 28, 28] : [21, 128, 61] },
  ];

  summaryMetrics.forEach((card, i) => {
    const x = 14 + i * (cardWidth + cardSpacing);
    doc.setFillColor(card.bg[0], card.bg[1], card.bg[2]);
    doc.setDrawColor(card.border[0], card.border[1], card.border[2]);
    doc.roundedRect(x, cardY, cardWidth, cardHeight, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(card.label, x + cardWidth / 2, cardY + 5, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(card.text[0], card.text[1], card.text[2]);
    doc.text(card.value, x + cardWidth / 2, cardY + 11, { align: 'center' });
  });

  // Table Body Rows
  const tableRows = assets.map((a) => {
    const isOverdue = Boolean(a.nextDueDate && a.nextDueDate < todayStr);
    const sfgCode = a.sfg20Code || getSFG20Code(a.assetSystem);
    const systemTitle = toNaturalLanguageSystem(a.assetSystem);

    return [
      a.assetCode + (a.isVirtualParent ? ' (V)' : ''),
      a.assetDescription,
      `${a.building}\n${a.location || 'N/A'}`,
      `${sfgCode}\n${systemTitle}`,
      a.sfg20Tier,
      `${a.bsriaRisk} (${a.bsriaScore || 1}/5)`,
      a.ppmFrequency,
      a.lastCompletedDate || 'Not Recorded',
      a.nextDueDate ? (isOverdue ? `${a.nextDueDate} (OVERDUE)` : a.nextDueDate) : 'TBD',
      a.assignedTo || 'In-House Maintenance',
      a.assetStatus,
    ];
  });

  // Main Audit Table
  autoTable(doc, {
    startY: 57,
    margin: { left: 14, right: 14 },
    head: [[
      'Asset Code',
      'Description',
      'Building / Location',
      'SFG20 Code & System',
      'SFG20 Tier',
      'BSRIA Risk',
      'PPM Freq',
      'Last Serviced',
      'Next Due Date',
      'Assigned Contractor',
      'Status',
    ]],
    body: tableRows,
    theme: 'grid',
    styles: {
      fontSize: 6.8,
      cellPadding: 1.8,
      font: 'helvetica',
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [30, 58, 138], // Navy
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.2,
      halign: 'left',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 20, fontStyle: 'bold' },
      1: { cellWidth: 42, fontStyle: 'bold' },
      2: { cellWidth: 28 },
      3: { cellWidth: 38 },
      4: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
      5: { cellWidth: 22, halign: 'center' },
      6: { cellWidth: 18, halign: 'center' },
      7: { cellWidth: 20, halign: 'center' },
      8: { cellWidth: 24, halign: 'center', fontStyle: 'bold' },
      9: { cellWidth: 27 },
      10: { cellWidth: 16, halign: 'center' },
    },
    didParseCell: (data) => {
      // Highlight SFG20 Tier
      if (data.section === 'body' && data.column.index === 4) {
        const val = String(data.cell.raw);
        if (val === 'Statutory') {
          data.cell.styles.textColor = [185, 28, 28]; // Red
          data.cell.styles.fillColor = [254, 242, 242];
        } else if (val === 'Mandatory') {
          data.cell.styles.textColor = [194, 65, 12]; // Orange
          data.cell.styles.fillColor = [255, 247, 237];
        } else {
          data.cell.styles.textColor = [29, 78, 216]; // Blue
        }
      }

      // Highlight Overdue Due Dates
      if (data.section === 'body' && data.column.index === 8) {
        const val = String(data.cell.raw);
        if (val.includes('(OVERDUE)')) {
          data.cell.styles.textColor = [220, 38, 38];
          data.cell.styles.fillColor = [254, 226, 226];
        }
      }

      // Highlight Critical BSRIA
      if (data.section === 'body' && data.column.index === 5) {
        const val = String(data.cell.raw);
        if (val.includes('Critical')) {
          data.cell.styles.textColor = [153, 27, 27];
          data.cell.styles.fillColor = [254, 226, 226];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
    didDrawPage: () => {
      // Footer on each page
      const pageNumber = (doc.internal as any).getNumberOfPages();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(148, 163, 184);

      // Top divider of footer
      doc.setDrawColor(226, 232, 240);
      doc.line(14, pageHeight - 10, pageWidth - 14, pageHeight - 10);

      doc.text('Estates CAFM — Statutory Compliance & Asset Management Audit Record', 14, pageHeight - 6);
      doc.text(`Report Timestamp: ${timestamp} | BSRIA BG 5/2012 & SFG20 Standards`, pageWidth / 2, pageHeight - 6, { align: 'center' });
      doc.text(`Page ${pageNumber}`, pageWidth - 14, pageHeight - 6, { align: 'right' });
    },
  });

  // Save the generated PDF
  const filename = options?.fileName || `Estates_CAFM_Asset_Register_${todayStr}.pdf`;
  doc.save(filename);
}

/**
 * Generate a comprehensive individual Asset Compliance Passport & Audit Profile PDF.
 */
export function generateSingleAssetPdf(asset: AssetItem): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const todayStr = new Date().toISOString().split('T')[0];
  const timestamp = new Date().toLocaleString('en-GB', {
    dateStyle: 'full',
    timeStyle: 'medium',
  });

  const isOverdue = Boolean(asset.nextDueDate && asset.nextDueDate < todayStr);
  const in30DaysStr = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const isDueSoon = Boolean(asset.nextDueDate && asset.nextDueDate >= todayStr && asset.nextDueDate <= in30DaysStr);

  const sfgCode = asset.sfg20Code || getSFG20Code(asset.assetSystem);
  const sfgMeaning = getSFG20Meaning(asset.sfg20Code || asset.assetSystem);
  const systemName = toNaturalLanguageSystem(asset.assetSystem);
  const systemCoverage = getSystemCoverage(asset.assetSystem);

  // Top Header Banner
  doc.setFillColor(30, 58, 138); // Dark Navy Blue
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('JAM COLLEGE — ESTATES ASSET PROFILE', 14, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(219, 234, 254);
  doc.text('ASSET COMPLIANCE AUDIT PASSPORT & PPM MAINTENANCE RECORD', 14, 17);
  doc.text(`SFG20 & BSRIA BG 5/2012 CLOC / PLR FRAMEWORK VERIFIED`, 14, 22);

  // Asset Code Badge in top-right
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text(asset.assetCode || 'NO CODE', pageWidth - 14, 12, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`Status: ${asset.assetStatus.toUpperCase()}`, pageWidth - 14, 18, { align: 'right' });
  doc.text(`Audit Date: ${todayStr}`, pageWidth - 14, 23, { align: 'right' });

  // Main Asset Title Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, 32, pageWidth - 28, 18, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(asset.assetDescription || 'Unnamed Asset', 18, 40);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(`Location: ${asset.building} • ${asset.location || 'N/A'} • Qty: ${asset.assetQuantity}`, 18, 46);

  // Section 1: Asset Technical & Compliance Specifications
  let currentY = 54;
  doc.setFillColor(30, 58, 138);
  doc.rect(14, currentY, 3.5, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 58, 138);
  doc.text('1. TECHNICAL & COMPLIANCE SPECIFICATIONS', 20, currentY + 4.5);

  currentY += 8;

  // Grid of Specifications
  const specItems = [
    [
      { label: 'Asset Code', val: asset.assetCode || 'N/A' },
      { label: 'Asset Type / Group', val: asset.isVirtualParent ? 'Virtual Parent (Grouping Record)' : `${asset.assetGroup} (Physical Unit)` },
      { label: 'Physical Quantity', val: `${asset.assetQuantity} Units` },
    ],
    [
      { label: 'Building Campus', val: asset.building },
      { label: 'Specific Room / Location', val: asset.location || 'Not Specified' },
      { label: 'CLOC / Asset Owner', val: asset.clocOwner || 'Estates Lead' },
    ],
    [
      { label: 'Asset System', val: systemName },
      { label: 'SFG20 Schedule Code', val: `${sfgCode} — ${sfgMeaning}` },
      { label: 'Discipline Coverage', val: systemCoverage },
    ],
    [
      { label: 'SFG20 Compliance Tier', val: `${asset.sfg20Tier} Standard` },
      { label: 'BSRIA Risk Score (1-5)', val: `${asset.bsriaRisk} (Score: ${asset.bsriaScore || 1}/5)` },
      { label: 'Permit & Safety Access', val: asset.permitRequired || 'None (Standard Access)' },
    ],
  ];

  autoTable(doc, {
    startY: currentY,
    margin: { left: 14, right: 14 },
    body: specItems.flatMap((row) => [
      row.map((col) => col.label.toUpperCase()),
      row.map((col) => col.val),
    ]),
    theme: 'grid',
    styles: {
      fontSize: 7.5,
      cellPadding: 2,
      font: 'helvetica',
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    didParseCell: (data) => {
      // Header-style label rows (even numbered rows: 0, 2, 4, 6)
      if (data.row.index % 2 === 0) {
        data.cell.styles.fillColor = [241, 245, 249];
        data.cell.styles.textColor = [100, 116, 139];
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fontSize = 6.5;
      } else {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fontSize = 8;
        // Highlight SFG20 Tier
        if (data.row.index === 7 && data.column.index === 0) {
          if (asset.sfg20Tier === 'Statutory') {
            data.cell.styles.textColor = [185, 28, 28];
          } else if (asset.sfg20Tier === 'Mandatory') {
            data.cell.styles.textColor = [194, 65, 12];
          }
        }
      }
    },
  });

  currentY = (doc as any).lastAutoTable.finalY + 7;

  // Section 2: PPM Schedule & Maintenance Obligations
  doc.setFillColor(30, 58, 138);
  doc.rect(14, currentY, 3.5, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 58, 138);
  doc.text('2. PLANNED PREVENTATIVE MAINTENANCE (PPM) & SERVICE STATUS', 20, currentY + 4.5);

  currentY += 8;

  const ppmTableData = [
    [
      'PPM Service Frequency',
      'Last Completed Date',
      'Next Scheduled Due Date',
      'Assigned Contractor / Tech',
      'Est. Labor Hours',
    ],
    [
      asset.ppmFrequency,
      asset.lastCompletedDate || 'No Prior Log',
      isOverdue ? `${asset.nextDueDate} (OVERDUE)` : isDueSoon ? `${asset.nextDueDate} (DUE SOON)` : asset.nextDueDate || 'Not Scheduled',
      asset.assignedTo || 'In-House Maintenance',
      asset.estimatedHours ? `${asset.estimatedHours} hrs` : '1.0 hr',
    ],
  ];

  autoTable(doc, {
    startY: currentY,
    margin: { left: 14, right: 14 },
    body: ppmTableData,
    theme: 'grid',
    styles: {
      fontSize: 7.8,
      cellPadding: 2.2,
      font: 'helvetica',
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      halign: 'center',
    },
    didParseCell: (data) => {
      if (data.row.index === 0) {
        data.cell.styles.fillColor = [241, 245, 249];
        data.cell.styles.textColor = [100, 116, 139];
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fontSize = 6.5;
      } else {
        data.cell.styles.fontStyle = 'bold';
        if (data.column.index === 2 && isOverdue) {
          data.cell.styles.textColor = [220, 38, 38];
          data.cell.styles.fillColor = [254, 226, 226];
        }
      }
    },
  });

  currentY = (doc as any).lastAutoTable.finalY + 7;

  // Maintenance Notes / Framework notes if any
  if (asset.maintenanceNotes) {
    doc.setFillColor(255, 251, 235); // warm amber
    doc.setDrawColor(251, 191, 36);
    doc.roundedRect(14, currentY, pageWidth - 28, 14, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(146, 64, 14);
    doc.text('OPERATIONAL & MAINTENANCE SPECIAL INSTRUCTIONS / NOTES:', 18, currentY + 4.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(69, 26, 3);
    const splitNotes = doc.splitTextToSize(asset.maintenanceNotes, pageWidth - 36);
    doc.text(splitNotes, 18, currentY + 9);

    currentY += 18;
  }

  // Section 3: Maintenance Audit Logs
  doc.setFillColor(30, 58, 138);
  doc.rect(14, currentY, 3.5, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 58, 138);
  doc.text(`3. SERVICE & AUDIT LOG HISTORY (${asset.maintenanceLogs?.length || 0} Records)`, 20, currentY + 4.5);

  currentY += 8;

  const logs = asset.maintenanceLogs || [];
  if (logs.length > 0) {
    const logRows = logs.map((log) => {
      const detailParts: string[] = [];
      if (log.regimeName) detailParts.push(`[Regime: ${log.regimeName}]`);
      if (log.notes) detailParts.push(log.notes);
      if (log.certificateSummary) detailParts.push(`Cert: ${log.certificateSummary}`);
      if (Array.isArray(log.checklistResults) && log.checklistResults.length > 0) {
        const passed = log.checklistResults.filter((r) => r.passed).length;
        const failed = log.checklistResults.length - passed;
        const readings = log.checklistResults
          .filter((r) => r.unit || !r.passed)
          .slice(0, 4)
          .map((r) => `${r.label}: ${r.value}${r.unit ? ` ${r.unit}` : ''}${r.passed ? '' : ' [FAIL]'}`)
          .join('; ');
        detailParts.push(
          `Checklist: ${passed}/${log.checklistResults.length} Passed${failed > 0 ? ` (${failed} Failed)` : ''}${readings ? ` — ${readings}` : ''}`
        );
      }
      return [
        log.completedDate || 'N/A',
        log.workOrderNumber || 'N/A',
        log.performedBy || 'Technician',
        log.conditionFound || 'Satisfactory / Pass',
        detailParts.join(' | ') || 'Completed',
      ];
    });

    autoTable(doc, {
      startY: currentY,
      margin: { left: 14, right: 14 },
      head: [['Service Date', 'Work Order #', 'Technician / Contractor', 'Condition Assessment', 'Maintenance Details & Findings']],
      body: logRows,
      theme: 'grid',
      styles: {
        fontSize: 7.2,
        cellPadding: 2,
        font: 'helvetica',
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [30, 58, 138],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.5,
      },
      columnStyles: {
        0: { cellWidth: 22, fontStyle: 'bold' },
        1: { cellWidth: 24 },
        2: { cellWidth: 32 },
        3: { cellWidth: 32, fontStyle: 'bold' },
        4: { cellWidth: 'auto' },
      },
    });

    currentY = (doc as any).lastAutoTable.finalY + 8;
  } else {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(14, currentY, pageWidth - 28, 12, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('No historical maintenance log entries currently recorded for this asset in CAFM.', pageWidth / 2, currentY + 7, { align: 'center' });

    currentY += 18;
  }

  // If there's enough space for the Sign-off block, put on current page; otherwise add new page
  if (currentY > pageHeight - 45) {
    doc.addPage();
    currentY = 20;
  }

  // Section 4: Auditor & CAFM Verification Sign-off Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, currentY, pageWidth - 28, 30, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(30, 58, 138);
  doc.text('ESTATES AUDIT VERIFICATION & STATUTORY COMPLIANCE ATTESTATION', 18, currentY + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('Certified compliant with UK Statutory Regulations, SFG20 standard schedule guidelines and Estates CAFM standard operating procedure.', 18, currentY + 10);

  // Signature lines
  const sigY = currentY + 23;
  doc.setDrawColor(148, 163, 184);
  doc.line(18, sigY, 68, sigY);
  doc.line(76, sigY, 126, sigY);
  doc.line(134, sigY, 184, sigY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(71, 85, 105);
  doc.text('ESTATES AUDITOR / MANAGER', 18, sigY + 4);
  doc.text('AUTHORIZED SIGNATURE', 76, sigY + 4);
  doc.text('DATE OF INSPECTION / STAMP', 134, sigY + 4);

  // Footer on all pages
  const totalPages = (doc.internal as any).getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, pageHeight - 10, pageWidth - 14, pageHeight - 10);

    doc.text(`Asset ID: ${asset.assetCode} • Estates CAFM Compliance Audit Passport`, 14, pageHeight - 6);
    doc.text(`Generated: ${timestamp}`, pageWidth / 2, pageHeight - 6, { align: 'center' });
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - 14, pageHeight - 6, { align: 'right' });
  }

  // Save the generated PDF
  const filename = `Asset_Audit_Passport_${asset.assetCode || 'Record'}_${todayStr}.pdf`;
  doc.save(filename);
}
