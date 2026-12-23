import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AUDIT_REVIEW_STATUS_OPTIONS,
  AssetAuditSummary,
  AuditSortMode,
  AuditTimeWindow,
  BuildingProblemHotspot,
  formatDurationCompact,
  getAssetFocusInsight,
} from './maintenanceAuditTrail';

export interface AuditTrailPdfExportOptions {
  summaries: AssetAuditSummary[];
  buildingHotspots: BuildingProblemHotspot[];
  companyName: string;
  totalPhysicalAssets: number;
  timeWindow: AuditTimeWindow;
  selectedBuilding: string;
  selectedSystem: string;
  workTypeFocus: string;
  reviewFilter: string;
  sortMode: AuditSortMode;
  searchQuery: string;
}

const TIME_WINDOW_LABELS: Record<AuditTimeWindow, string> = {
  all: 'All Time',
  '30d': 'Last 30 Days',
  '90d': 'Last 90 Days',
  '365d': 'Last 12 Months',
};

const SORT_MODE_LABELS: Record<AuditSortMode, string> = {
  problem_score: 'Problem Score',
  faults_only: 'Most Faults (Callouts + In-House)',
  callouts_desc: 'Most Contractor Callouts',
  reactives_desc: 'Most In-House Jobs',
  total_work: 'Highest Total Work',
  most_recent: 'Most Recent Work',
};

const WORK_TYPE_LABELS: Record<string, string> = {
  all: 'All Work',
  faults: 'Faults Only (Callouts + In-House)',
  callouts: 'Contractor Callouts Only',
  reactives: 'In-House Jobs Only',
  ppm: 'PPM Logs Only',
};

const REVIEW_LABEL_MAP = new Map<string, string>([
  ['all', 'All Review Statuses'],
  ['problem_high', 'Problem Assets (Score >= 40)'],
  ['flagged_active', 'All Active Flags'],
  ...AUDIT_REVIEW_STATUS_OPTIONS.map((o): [string, string] => [o.value, o.label]),
]);

function sanitizePdfText(value: string | number | undefined | null): string {
  if (value === undefined || value === null) return '';
  return String(value)
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00B7/g, '|')
    .replace(/\u2265/g, '>=')
    .replace(/\u2264/g, '<=')
    .replace(/[^\x20-\x7E\n\r\t]/g, '');
}

function buildSafeFileSlug(name: string): string {
  return (
    (name || 'estates')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'estates'
  );
}

function stampRunningFooters(doc: jsPDF, companyName: string, timestamp: string, reportTitle: string): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const safeOrg = sanitizePdfText(companyName || 'Estates CAFM');

  for (let pageNum = 1; pageNum <= totalPages; pageNum += 1) {
    doc.setPage(pageNum);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(14, pageHeight - 10.5, pageWidth - 14, pageHeight - 10.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(`${safeOrg} - ${reportTitle}`, 14, pageHeight - 6);
    doc.text(
      `Generated: ${timestamp} | SFG20 & BSRIA BG 5/2012 Audit Evidence`,
      pageWidth / 2,
      pageHeight - 6,
      { align: 'center' }
    );
    doc.setFont('helvetica', 'bold');
    doc.text(`Page ${pageNum} of ${totalPages}`, pageWidth - 14, pageHeight - 6, { align: 'right' });
  }
}

/**
 * Generates a formatted landscape A4 PDF Compliance Report for the Maintenance & Callout Audit Trail.
 */
export function generateMaintenanceAuditTrailPdf(options: AuditTrailPdfExportOptions): string {
  const {
    summaries,
    buildingHotspots,
    companyName,
    totalPhysicalAssets,
    timeWindow,
    selectedBuilding,
    selectedSystem,
    workTypeFocus,
    reviewFilter,
    sortMode,
    searchQuery,
  } = options;

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const todayStr = new Date().toISOString().split('T')[0];
  const timestamp = new Date().toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const orgTitle = sanitizePdfText(companyName || 'ESTATES CAFM').toUpperCase();

  // Compute executive compliance metrics across exported summaries
  let totalCallouts = 0;
  let openCallouts = 0;
  let totalReactives = 0;
  let openReactives = 0;
  let totalReactiveSeconds = 0;
  let totalPpms = 0;
  let totalPpmRemedials = 0;
  let problemAssets = 0;
  let criticalAssets = 0;
  let watchlistCount = 0;
  let underReviewCount = 0;
  let replacePlannedCount = 0;

  for (const s of summaries) {
    totalCallouts += s.calloutCount;
    openCallouts += s.openCalloutCount;
    totalReactives += s.reactiveCount;
    openReactives += s.openReactiveCount;
    totalReactiveSeconds += s.reactiveWorkSeconds;
    totalPpms += s.ppmLogCount;
    totalPpmRemedials += s.ppmRemedialCount;
    if (s.problemScore >= 40) problemAssets += 1;
    if (s.problemScore >= 65) criticalAssets += 1;
    if (s.reviewStatus === 'watchlist') watchlistCount += 1;
    else if (s.reviewStatus === 'under_review') underReviewCount += 1;
    else if (s.reviewStatus === 'replace_planned') replacePlannedCount += 1;
  }

  const totalFlagged = watchlistCount + underReviewCount + replacePlannedCount;
  const openFaultsTotal = openCallouts + openReactives;
  const coveragePct =
    totalPhysicalAssets > 0
      ? Math.min(100, Math.round((summaries.length / totalPhysicalAssets) * 100))
      : 0;

  // 1. Header Banner
  doc.setFillColor(15, 23, 42); // Slate 900 (#0F172A)
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setFillColor(234, 88, 12); // Safety Orange accent hairline (#EA580C)
  doc.rect(0, 24, pageWidth, 1.2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14.5);
  doc.text(`${orgTitle} - MAINTENANCE & CALLOUT AUDIT TRAIL`, 14, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(203, 213, 225);
  doc.text(
    'COMPLIANCE AUDIT REPORT | UNIFIED PPM LOGS, CONTRACTOR CALLOUTS & IN-HOUSE REACTIVE FAULT LEDGER',
    14,
    18
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text(`Report Date: ${todayStr}`, pageWidth - 14, 11, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(253, 186, 116);
  doc.text(`Window: ${TIME_WINDOW_LABELS[timeWindow]}`, pageWidth - 14, 18, { align: 'right' });

  // 2. Scope & Applied Filter Summary Bar
  const scopeParts: string[] = [
    `Window: ${TIME_WINDOW_LABELS[timeWindow]}`,
    `Building: ${selectedBuilding === 'all' ? 'All Buildings' : sanitizePdfText(selectedBuilding)}`,
    `System: ${selectedSystem === 'all' ? 'All Systems' : sanitizePdfText(selectedSystem)}`,
    `Work Focus: ${WORK_TYPE_LABELS[workTypeFocus] || 'All Work'}`,
    `Review Filter: ${REVIEW_LABEL_MAP.get(reviewFilter) || reviewFilter}`,
    `Ranked By: ${SORT_MODE_LABELS[sortMode] || 'Problem Score'}`,
  ];
  if (searchQuery.trim()) {
    scopeParts.push(`Search: "${sanitizePdfText(searchQuery.trim())}"`);
  }

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, 28, pageWidth - 28, 9, 1.2, 1.2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(30, 41, 59);
  doc.text('AUDIT SCOPE:', 17.5, 33.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(71, 85, 105);
  const scopeLine = doc.splitTextToSize(scopeParts.join('  |  '), pageWidth - 58)[0] || '';
  doc.text(scopeLine, 39, 33.5);

  // 3. Executive 6-Column Compliance KPI Strip
  const cardY = 40;
  const cardHeight = 16.5;
  const cardGap = 3.5;
  const cardWidth = (pageWidth - 28 - cardGap * 5) / 6;

  const kpiCards: Array<{
    label: string;
    value: string;
    sub: string;
    bg: [number, number, number];
    border: [number, number, number];
    valueColor: [number, number, number];
  }> = [
    {
      label: 'AUDITED ASSETS',
      value: `${summaries.length}`,
      sub: `${coveragePct}% of ${totalPhysicalAssets} physical`,
      bg: [248, 250, 252],
      border: [203, 213, 225],
      valueColor: [15, 23, 42],
    },
    {
      label: 'CONTRACTOR CALLOUTS',
      value: `${totalCallouts}`,
      sub: openCallouts > 0 ? `${openCallouts} currently open` : 'All callouts closed',
      bg: totalCallouts > 0 ? [254, 242, 242] : [248, 250, 252],
      border: totalCallouts > 0 ? [252, 165, 165] : [203, 213, 225],
      valueColor: totalCallouts > 0 ? [185, 28, 28] : [15, 23, 42],
    },
    {
      label: 'IN-HOUSE JOBS',
      value: `${totalReactives}`,
      sub:
        totalReactiveSeconds > 0
          ? `${formatDurationCompact(totalReactiveSeconds)} repair time`
          : openReactives > 0
          ? `${openReactives} open`
          : 'Reactive breakdowns',
      bg: totalReactives > 0 ? [255, 251, 235] : [248, 250, 252],
      border: totalReactives > 0 ? [252, 211, 77] : [203, 213, 225],
      valueColor: totalReactives > 0 ? [180, 83, 9] : [15, 23, 42],
    },
    {
      label: 'PPM SERVICE LOGS',
      value: `${totalPpms}`,
      sub: totalPpmRemedials > 0 ? `${totalPpmRemedials} remedial findings` : 'Completed servicing',
      bg: [240, 253, 244],
      border: [134, 239, 172],
      valueColor: [21, 128, 61],
    },
    {
      label: 'PROBLEM PLANT (>=40)',
      value: `${problemAssets}`,
      sub:
        criticalAssets > 0
          ? `${criticalAssets} critical | ${openFaultsTotal} open`
          : `${openFaultsTotal} open faults total`,
      bg: problemAssets > 0 ? [254, 242, 242] : [240, 253, 244],
      border: problemAssets > 0 ? [248, 113, 113] : [134, 239, 172],
      valueColor: problemAssets > 0 ? [185, 28, 28] : [21, 128, 61],
    },
    {
      label: 'FLAGGED FOR REVIEW',
      value: `${totalFlagged}`,
      sub: `${watchlistCount} Watch | ${underReviewCount} Rev | ${replacePlannedCount} Rep`,
      bg: totalFlagged > 0 ? [255, 247, 237] : [248, 250, 252],
      border: totalFlagged > 0 ? [253, 186, 116] : [203, 213, 225],
      valueColor: totalFlagged > 0 ? [194, 65, 12] : [15, 23, 42],
    },
  ];

  kpiCards.forEach((card, i) => {
    const x = 14 + i * (cardWidth + cardGap);
    doc.setFillColor(card.bg[0], card.bg[1], card.bg[2]);
    doc.setDrawColor(card.border[0], card.border[1], card.border[2]);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, cardY, cardWidth, cardHeight, 1.4, 1.4, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(100, 116, 139);
    doc.text(card.label, x + cardWidth / 2, cardY + 4.8, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(card.valueColor[0], card.valueColor[1], card.valueColor[2]);
    doc.text(card.value, x + cardWidth / 2, cardY + 10.6, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.1);
    doc.setTextColor(71, 85, 105);
    doc.text(card.sub, x + cardWidth / 2, cardY + 14.7, { align: 'center' });
  });

  let cursorY = 61;

  // 4. Section 1: Priority Focus Assets (Top 5 Issue Assets)
  const priorityFocusList = [...summaries]
    .filter((s) => s.calloutCount > 0 || s.reactiveCount > 0)
    .sort((a, b) => {
      if (b.problemScore !== a.problemScore) return b.problemScore - a.problemScore;
      if (b.openFaultCount !== a.openFaultCount) return b.openFaultCount - a.openFaultCount;
      return b.faultCount - a.faultCount;
    })
    .slice(0, 5);

  if (priorityFocusList.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('1. PRIORITY FOCUS ASSETS - REPEAT FAULT & CAPEX ATTENTION', 14, cursorY);
    cursorY += 2.5;

    const focusRows = priorityFocusList.map((item, idx) => {
      const insight = getAssetFocusInsight(item);
      const reviewLabel = REVIEW_LABEL_MAP.get(item.reviewStatus) || 'Unflagged';
      return [
        `#${idx + 1}`,
        `${sanitizePdfText(item.asset.assetCode)}\n${sanitizePdfText(item.asset.assetDescription)}`,
        `${sanitizePdfText(item.asset.building || 'Unassigned')}\n${sanitizePdfText(item.asset.assetSystem)}`,
        `${item.calloutCount}${item.openCalloutCount > 0 ? ` (${item.openCalloutCount} open)` : ''}`,
        `${item.reactiveCount}${item.openReactiveCount > 0 ? ` (${item.openReactiveCount} open)` : ''}`,
        `${item.problemScore}/100\n${insight.tier}`,
        `${sanitizePdfText(insight.primaryDriver)}\n${sanitizePdfText(insight.actionSummary)}`,
        item.reviewNote
          ? `${reviewLabel}\n${sanitizePdfText(item.reviewNote)}`
          : reviewLabel,
      ];
    });

    autoTable(doc, {
      startY: cursorY,
      margin: { left: 14, right: 14, bottom: 14 },
      head: [[
        'Pri',
        'Asset Code & Description',
        'Building & System',
        'Callouts',
        'In-House',
        'Score / Focus',
        'Primary Driver & Recommended Action',
        'Review Flag & Notes',
      ]],
      body: focusRows,
      theme: 'grid',
      styles: {
        fontSize: 6.8,
        cellPadding: 1.9,
        font: 'helvetica',
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.2,
        overflow: 'linebreak',
        valign: 'top',
      },
      headStyles: {
        fillColor: [153, 27, 27], // Deep Crimson for Priority Focus header
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7,
      },
      alternateRowStyles: {
        fillColor: [254, 248, 248],
      },
      columnStyles: {
        0: { cellWidth: 11, halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: 50, fontStyle: 'bold' },
        2: { cellWidth: 36 },
        3: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
        4: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
        5: { cellWidth: 25, halign: 'center', fontStyle: 'bold' },
        6: { cellWidth: 65 },
        7: { cellWidth: 42 },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 5) {
          const val = String(data.cell.raw);
          if (val.includes('Immediate Focus')) {
            data.cell.styles.textColor = [185, 28, 28];
            data.cell.styles.fillColor = [254, 226, 226];
          } else if (val.includes('High Priority')) {
            data.cell.styles.textColor = [180, 83, 9];
            data.cell.styles.fillColor = [254, 243, 199];
          }
        }
      },
    });

    cursorY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY) + 7;
  }

  // 5. Section 2: Building Fault Concentration Summary
  if (buildingHotspots.length > 0) {
    if (cursorY > pageHeight - 45) {
      doc.addPage();
      cursorY = 16;
    }

    const sectionNumber = priorityFocusList.length > 0 ? '2' : '1';
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`${sectionNumber}. BUILDING FAULT CONCENTRATION SUMMARY`, 14, cursorY);
    cursorY += 2.5;

    const maxBuildingFaults = Math.max(1, ...buildingHotspots.map((b) => b.faults));
    const buildingRows = buildingHotspots.slice(0, 10).map((b) => [
      sanitizePdfText(b.building),
      `${b.callouts}`,
      `${b.reactives}`,
      `${b.faults}`,
      `${b.ppmLogs}`,
      `${b.totalWork}`,
      `${b.problemAssetsCount}`,
      '', // Drawn visually in didDrawCell
    ]);

    autoTable(doc, {
      startY: cursorY,
      margin: { left: 14, right: 14, bottom: 14 },
      head: [[
        'Building',
        'Callouts',
        'In-House Jobs',
        'Total Faults',
        'PPM Logs',
        'Total Work',
        'Problem Assets',
        'Relative Fault Intensity (Callouts / In-House)',
      ]],
      body: buildingRows,
      theme: 'grid',
      styles: {
        fontSize: 7,
        cellPadding: 2,
        font: 'helvetica',
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.2,
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: {
        0: { cellWidth: 56, fontStyle: 'bold' },
        1: { cellWidth: 22, halign: 'center' },
        2: { cellWidth: 24, halign: 'center' },
        3: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
        4: { cellWidth: 22, halign: 'center' },
        5: { cellWidth: 22, halign: 'center' },
        6: { cellWidth: 25, halign: 'center', fontStyle: 'bold' },
        7: { cellWidth: 76 },
      },
      didDrawCell: (data) => {
        if (data.section === 'body' && data.column.index === 7) {
          const b = buildingHotspots[data.row.index];
          if (!b) return;
          const padX = 3;
          const barW = Math.max(10, data.cell.width - padX * 2);
          const barH = 3.2;
          const barX = data.cell.x + padX;
          const barY = data.cell.y + (data.cell.height - barH) / 2;

          // Track background
          doc.setFillColor(226, 232, 240);
          doc.roundedRect(barX, barY, barW, barH, 0.8, 0.8, 'F');

          const calloutW = (b.callouts / maxBuildingFaults) * barW;
          const reactiveW = (b.reactives / maxBuildingFaults) * barW;

          if (calloutW > 0.2) {
            doc.setFillColor(220, 38, 38); // Crimson callouts
            doc.rect(barX, barY, calloutW, barH, 'F');
          }
          if (reactiveW > 0.2) {
            doc.setFillColor(217, 119, 6); // Amber in-house jobs
            doc.rect(barX + calloutW, barY, Math.min(reactiveW, barW - calloutW), barH, 'F');
          }
        }
      },
    });

    cursorY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY) + 7;
  }

  // 6. Section 3: Complete Ranked Asset Audit Trail Table
  if (cursorY > pageHeight - 45) {
    doc.addPage();
    cursorY = 16;
  }

  const ledgerSectionNum =
    (priorityFocusList.length > 0 ? 1 : 0) + (buildingHotspots.length > 0 ? 1 : 0) + 1;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `${ledgerSectionNum}. COMPLETE RANKED ASSET AUDIT LEDGER (${summaries.length} ASSETS)`,
    14,
    cursorY
  );
  cursorY += 2.5;

  const ledgerRows = summaries.map((item, idx) => {
    const reviewLabel = REVIEW_LABEL_MAP.get(item.reviewStatus) || 'Unflagged';
    return [
      `#${idx + 1}`,
      `${sanitizePdfText(item.asset.assetCode)}\n${sanitizePdfText(item.asset.assetDescription)}`,
      `${sanitizePdfText(item.asset.building || 'Unassigned')}\n${sanitizePdfText(item.asset.assetSystem)}`,
      `${sanitizePdfText(item.asset.sfg20Tier)}\nBSRIA ${sanitizePdfText(item.asset.bsriaRisk)}`,
      `${item.calloutCount}${item.openCalloutCount > 0 ? `\n(${item.openCalloutCount} open)` : ''}`,
      `${item.reactiveCount}${item.openReactiveCount > 0 ? `\n(${item.openReactiveCount} open)` : ''}`,
      `${item.ppmLogCount}${item.ppmRemedialCount > 0 ? `\n(${item.ppmRemedialCount} rem)` : ''}`,
      `${item.totalWorkCount}\n(${item.faultCount} faults)`,
      `${item.problemScore}/100\n${item.severityBand}`,
      sanitizePdfText(item.lastWorkDisplay),
      item.reviewNote ? `${reviewLabel}\n${sanitizePdfText(item.reviewNote)}` : reviewLabel,
    ];
  });

  autoTable(doc, {
    startY: cursorY,
    margin: { left: 14, right: 14, bottom: 14 },
    head: [[
      'Rank',
      'Asset Code & Description',
      'Building & System',
      'SFG20 / BSRIA',
      'Callouts',
      'In-House',
      'PPM Logs',
      'Total Work',
      'Problem Score',
      'Last Work',
      'Review Status & Note',
    ]],
    body: ledgerRows,
    theme: 'grid',
    styles: {
      fontSize: 6.6,
      cellPadding: 1.7,
      font: 'helvetica',
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      overflow: 'linebreak',
      valign: 'top',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 6.9,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 11, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 48, fontStyle: 'bold' },
      2: { cellWidth: 34 },
      3: { cellWidth: 23, halign: 'center' },
      4: { cellWidth: 17, halign: 'center', fontStyle: 'bold' },
      5: { cellWidth: 17, halign: 'center', fontStyle: 'bold' },
      6: { cellWidth: 17, halign: 'center' },
      7: { cellWidth: 19, halign: 'center', fontStyle: 'bold' },
      8: { cellWidth: 23, halign: 'center', fontStyle: 'bold' },
      9: { cellWidth: 21, halign: 'center' },
      10: { cellWidth: 39 },
    },
    didParseCell: (data) => {
      if (data.section !== 'body') return;

      // Callout count emphasis
      if (data.column.index === 4) {
        const num = parseInt(String(data.cell.raw), 10) || 0;
        if (num >= 2 || String(data.cell.raw).includes('open')) {
          data.cell.styles.textColor = [185, 28, 28];
          data.cell.styles.fillColor = [254, 242, 242];
        } else if (num === 0) {
          data.cell.styles.textColor = [148, 163, 184];
          data.cell.styles.fontStyle = 'normal';
        }
      }

      // In-house job count emphasis
      if (data.column.index === 5) {
        const num = parseInt(String(data.cell.raw), 10) || 0;
        if (num >= 2 || String(data.cell.raw).includes('open')) {
          data.cell.styles.textColor = [180, 83, 9];
          data.cell.styles.fillColor = [255, 251, 235];
        } else if (num === 0) {
          data.cell.styles.textColor = [148, 163, 184];
          data.cell.styles.fontStyle = 'normal';
        }
      }

      // Problem score severity band color coding
      if (data.column.index === 8) {
        const val = String(data.cell.raw);
        if (val.includes('Critical')) {
          data.cell.styles.textColor = [185, 28, 28];
          data.cell.styles.fillColor = [254, 226, 226];
        } else if (val.includes('High')) {
          data.cell.styles.textColor = [180, 83, 9];
          data.cell.styles.fillColor = [254, 243, 199];
        } else if (val.includes('Elevated')) {
          data.cell.styles.textColor = [29, 78, 216];
          data.cell.styles.fillColor = [239, 246, 255];
        } else {
          data.cell.styles.textColor = [21, 128, 61];
        }
      }

      // Review Status emphasis
      if (data.column.index === 10) {
        const val = String(data.cell.raw);
        if (val.startsWith('Replace Planned')) {
          data.cell.styles.textColor = [185, 28, 28];
          data.cell.styles.fontStyle = 'bold';
        } else if (val.startsWith('Under Review') || val.startsWith('Watchlist')) {
          data.cell.styles.textColor = [180, 83, 9];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
  });

  // 7. Stamp consistent page X of Y footers across every generated page
  stampRunningFooters(
    doc,
    companyName,
    timestamp,
    'Maintenance & Callout Audit Trail Compliance Report'
  );

  const filename = `${buildSafeFileSlug(companyName)}-maintenance-audit-compliance-${timeWindow}-${todayStr}.pdf`;
  doc.save(filename);
  return filename;
}

/**
 * Generates a formatted portrait A4 Single-Asset Chronological Audit Compliance Dossier PDF.
 */
export function generateSingleAssetAuditPdf(summary: AssetAuditSummary, companyName: string): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const todayStr = new Date().toISOString().split('T')[0];
  const timestamp = new Date().toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const { asset } = summary;
  const insight = getAssetFocusInsight(summary);
  const reviewLabel = REVIEW_LABEL_MAP.get(summary.reviewStatus) || 'Unflagged';

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 26, 'F');
  doc.setFillColor(234, 88, 12);
  doc.rect(0, 26, pageWidth, 1.2, 'F');

  doc.setTextColor(253, 186, 116);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(
    `${sanitizePdfText(companyName || 'ESTATES CAFM').toUpperCase()}  |  ASSET AUDIT COMPLIANCE DOSSIER`,
    14,
    8.5
  );

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  const titleLine = doc.splitTextToSize(
    `${sanitizePdfText(asset.assetCode)} - ${sanitizePdfText(asset.assetDescription)}`,
    pageWidth - 52
  )[0] || sanitizePdfText(asset.assetCode);
  doc.text(titleLine, 14, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `${sanitizePdfText(asset.building || 'Unassigned')} | ${sanitizePdfText(asset.assetSystem)} | SFG20 ${sanitizePdfText(asset.sfg20Tier)} | BSRIA ${sanitizePdfText(asset.bsriaRisk)}`,
    14,
    22
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text(`Date: ${todayStr}`, pageWidth - 14, 8.5, { align: 'right' });

  // 4-Box KPI Summary
  const cardY = 31;
  const cardW = (pageWidth - 28 - 9) / 4;
  const miniCards = [
    { label: 'PROBLEM SCORE', val: `${summary.problemScore}/100 (${summary.severityBand})`, color: summary.problemScore >= 65 ? [185, 28, 28] : summary.problemScore >= 40 ? [180, 83, 9] : [15, 23, 42] },
    { label: 'CONTRACTOR CALLOUTS', val: `${summary.calloutCount} (${summary.openCalloutCount} open)`, color: summary.calloutCount > 0 ? [185, 28, 28] : [71, 85, 105] },
    { label: 'IN-HOUSE JOBS', val: `${summary.reactiveCount} (${summary.openReactiveCount} open)`, color: summary.reactiveCount > 0 ? [180, 83, 9] : [71, 85, 105] },
    { label: 'PPM SERVICE LOGS', val: `${summary.ppmLogCount} completed`, color: [21, 128, 61] },
  ];

  miniCards.forEach((c, idx) => {
    const x = 14 + idx * (cardW + 3);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(x, cardY, cardW, 14, 1.2, 1.2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(100, 116, 139);
    doc.text(c.label, x + cardW / 2, cardY + 4.8, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(c.color[0], c.color[1], c.color[2]);
    doc.text(c.val, x + cardW / 2, cardY + 10.6, { align: 'center' });
  });

  let cursorY = 50;

  // Escalation & Focus Assessment Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  const reviewNoteText = summary.reviewNote
    ? sanitizePdfText(summary.reviewNote)
    : 'No manager review note recorded.';
  const noteLines = doc.splitTextToSize(`Manager Note: ${reviewNoteText}`, pageWidth - 36);
  const boxHeight = 17 + noteLines.length * 3.8;
  doc.roundedRect(14, cursorY, pageWidth - 28, boxHeight, 1.4, 1.4, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(`ESTATES REVIEW STATUS: ${reviewLabel.toUpperCase()}  |  FOCUS TIER: ${insight.tier.toUpperCase()}`, 18, cursorY + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Assessment: ${sanitizePdfText(insight.primaryDriver)} - ${sanitizePdfText(insight.actionSummary)}`,
    18,
    cursorY + 10.5
  );
  doc.text(noteLines, 18, cursorY + 15.5);

  cursorY += boxHeight + 6;

  // Score Factors Table (if any)
  if (summary.scoreFactors.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text('PROBLEM SCORE BREAKDOWN', 14, cursorY);
    cursorY += 2.5;

    autoTable(doc, {
      startY: cursorY,
      margin: { left: 14, right: 14, bottom: 14 },
      head: [['Scoring Factor', 'Weighting']],
      body: summary.scoreFactors.map((f) => [sanitizePdfText(f.label), `+${f.points} pts`]),
      theme: 'grid',
      styles: { fontSize: 7.2, cellPadding: 1.8, textColor: [30, 41, 59], lineColor: [226, 232, 240] },
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
      columnStyles: { 1: { cellWidth: 26, halign: 'right', fontStyle: 'bold' } },
    });

    cursorY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY) + 7;
  }

  // Chronological Work History Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(`CHRONOLOGICAL WORK HISTORY (${summary.timeline.length} EVENTS)`, 14, cursorY);
  cursorY += 2.5;

  const historyRows = summary.timeline.map((ev) => [
    sanitizePdfText(ev.displayDate),
    ev.source === 'callout' ? 'Callout' : ev.source === 'reactive' ? 'In-House' : 'PPM',
    `${sanitizePdfText(ev.reference)}\n${sanitizePdfText(ev.severityLabel)}`,
    `${sanitizePdfText(ev.title)}${ev.summary ? `\n${sanitizePdfText(ev.summary)}` : ''}`,
    `${sanitizePdfText(ev.performer)}${ev.workDurationSeconds && ev.workDurationSeconds > 0 ? `\n(${formatDurationCompact(ev.workDurationSeconds)})` : ''}`,
    sanitizePdfText(ev.statusLabel),
  ]);

  autoTable(doc, {
    startY: cursorY,
    margin: { left: 14, right: 14, bottom: 14 },
    head: [['Date', 'Stream', 'Ref / Priority', 'Work Description & Resolution', 'Performer', 'Status']],
    body:
      historyRows.length > 0
        ? historyRows
        : [['-', '-', '-', 'No maintenance or breakdown work recorded in this window.', '-', '-']],
    theme: 'grid',
    styles: {
      fontSize: 6.8,
      cellPadding: 1.9,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      overflow: 'linebreak',
      valign: 'top',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7,
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 18, halign: 'center', fontStyle: 'bold' },
      2: { cellWidth: 26 },
      3: { cellWidth: 66 },
      4: { cellWidth: 30 },
      5: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 1) {
        const val = String(data.cell.raw);
        if (val === 'Callout') {
          data.cell.styles.textColor = [185, 28, 28];
          data.cell.styles.fillColor = [254, 242, 242];
        } else if (val === 'In-House') {
          data.cell.styles.textColor = [180, 83, 9];
          data.cell.styles.fillColor = [255, 251, 235];
        } else if (val === 'PPM') {
          data.cell.styles.textColor = [21, 128, 61];
          data.cell.styles.fillColor = [240, 253, 244];
        }
      }
    },
  });

  stampRunningFooters(
    doc,
    companyName,
    timestamp,
    `Asset Audit Dossier (${sanitizePdfText(asset.assetCode)})`
  );

  const safeCode = buildSafeFileSlug(asset.assetCode || asset.id);
  const filename = `${buildSafeFileSlug(companyName)}-asset-audit-${safeCode}-${todayStr}.pdf`;
  doc.save(filename);
  return filename;
}
