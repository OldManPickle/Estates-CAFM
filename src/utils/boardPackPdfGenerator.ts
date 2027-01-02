import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  BoardCompliancePackData,
  BoardPackConfig,
  BoardRagStatus,
  BoardSlideId,
  formatGbpCompact,
} from './boardCompliancePack';
import { formatDateUk } from '../components/ppm/ppmScheduleTypes';
import type { ResolvedWorkspaceBranding } from './companyBranding';

function hexToRgbTuple(hex?: string | null): [number, number, number] {
  if (!hex || !/^#[0-9A-Fa-f]{6}$/.test(hex.trim())) return [15, 23, 42];
  const clean = hex.trim().slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function getRagRgb(rag: BoardRagStatus): {
  bg: [number, number, number];
  border: [number, number, number];
  text: [number, number, number];
  label: string;
} {
  if (rag === 'RED') {
    return {
      bg: [254, 242, 242],
      border: [248, 113, 113],
      text: [185, 28, 28],
      label: 'RED · ACTION REQUIRED',
    };
  }
  if (rag === 'AMBER') {
    return {
      bg: [255, 251, 235],
      border: [251, 191, 36],
      text: [180, 83, 9],
      label: 'AMBER · MONITOR',
    };
  }
  return {
    bg: [236, 253, 245],
    border: [52, 211, 153],
    text: [4, 120, 87],
    label: 'GREEN · ON TARGET',
  };
}

function drawSlideChrome(
  doc: jsPDF,
  data: BoardCompliancePackData,
  config: BoardPackConfig,
  slideTitle: string,
  slideSubtitle: string,
  slideNumber: number,
  totalSlides: number,
  branding?: ResolvedWorkspaceBranding | null
): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const activeBrand = branding?.applyToPdfs ? branding : null;

  // Top Header Bar (uses custom brand colour when configured)
  const [hr, hg, hb] = activeBrand ? hexToRgbTuple(activeBrand.primaryColor) : [15, 23, 42];
  doc.setFillColor(hr, hg, hb);
  doc.rect(0, 0, pageWidth, 24, 'F');

  // Subtle Accent Strip
  doc.setFillColor(activeBrand ? Math.min(255, hr + 40) : 234, activeBrand ? Math.min(255, hg + 40) : 88, activeBrand ? Math.min(255, hb + 40) : 12);
  doc.rect(0, 24, pageWidth, 1.2, 'F');

  let titleLeftX = 14;
  if (activeBrand?.hasCustomLogo && activeBrand.logoSrc) {
    const isPng = activeBrand.logoSrc.startsWith('data:image/png');
    const isJpeg =
      activeBrand.logoSrc.startsWith('data:image/jpeg') ||
      activeBrand.logoSrc.startsWith('data:image/jpg');
    if (isPng || isJpeg) {
      try {
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(14, 4, 16, 16, 1.8, 1.8, 'F');
        doc.addImage(activeBrand.logoSrc, isPng ? 'PNG' : 'JPEG', 15, 5, 14, 14);
        titleLeftX = 34;
      } catch {
        titleLeftX = 14;
      }
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(255, 255, 255);
  doc.text(slideTitle, titleLeftX, 11.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(226, 232, 240);
  doc.text(slideSubtitle, titleLeftX, 18.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text((activeBrand?.displayName || data.companyName).toUpperCase(), pageWidth - 14, 11, {
    align: 'right',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(203, 213, 225);
  const scopeLabel = data.buildingScope === 'ALL' ? 'Entire Estate' : data.buildingScope;
  doc.text(`${data.reportMonthLabel} · ${scopeLabel}`, pageWidth - 14, 18, { align: 'right' });

  // Clean Footer
  doc.setDrawColor(226, 232, 240);
  doc.line(14, pageHeight - 12, pageWidth - 14, pageHeight - 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  const baseFooter = `${config.committeeName || 'Board / Governors Compliance Pack'} · Prepared by ${config.preparedBy || 'Estates Admin'} · ${formatDateUk(config.meetingDate || data.todayIso)}`;
  doc.text(
    activeBrand?.pdfFooterText ? `${baseFooter} · ${activeBrand.pdfFooterText}` : baseFooter,
    14,
    pageHeight - 6.5
  );
  doc.setFont('helvetica', 'bold');
  doc.text(`Slide ${slideNumber} of ${totalSlides}`, pageWidth - 14, pageHeight - 6.5, {
    align: 'right',
  });
}

function drawKpiRow(
  doc: jsPDF,
  y: number,
  cards: Array<{
    label: string;
    value: string;
    sublabel: string;
    accent?: [number, number, number];
  }>
): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const gap = 5;
  const cardW = (pageWidth - 28 - gap * (cards.length - 1)) / cards.length;
  const cardH = 26;

  cards.forEach((c, idx) => {
    const x = 14 + idx * (cardW + gap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, y, cardW, cardH, 2.5, 2.5, 'FD');

    if (c.accent) {
      doc.setFillColor(c.accent[0], c.accent[1], c.accent[2]);
      doc.rect(x, y + 3, 1.5, cardH - 6, 'F');
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(c.label.toUpperCase(), x + 5, y + 7);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.setTextColor(15, 23, 42);
    doc.text(c.value, x + 5, y + 16.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(c.sublabel, x + 5, y + 22.5, { maxWidth: cardW - 9 });
  });
}

export function generateBoardCompliancePackPdf(
  data: BoardCompliancePackData,
  config: BoardPackConfig,
  branding?: ResolvedWorkspaceBranding | null
): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const slides: BoardSlideId[] =
    config.includedSlides.length > 0 ? config.includedSlides : ['executive_summary'];
  const totalSlides = slides.length;
  const pageWidth = doc.internal.pageSize.getWidth();
  const isAnnual = data.periodType === 'annual';
  const periodNoun = isAnnual ? data.reportYear : 'month';

  slides.forEach((slideId, idx) => {
    if (idx > 0) doc.addPage();
    const slideNum = idx + 1;

    if (slideId === 'executive_summary') {
      drawSlideChrome(
        doc,
        data,
        config,
        `${config.committeeName || (isAnnual ? 'Annual Governor & Board Compliance Review' : 'Monthly Governor & Board Compliance Pack')}`,
        `Executive Estates Assurance Summary · ${data.reportMonthLabel}`,
        slideNum,
        totalSlides,
        branding
      );

      // RAG Banner
      const ragStyle = getRagRgb(data.overallRag);
      doc.setFillColor(...ragStyle.bg);
      doc.setDrawColor(...ragStyle.border);
      doc.roundedRect(14, 31, pageWidth - 28, 16, 2.5, 2.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...ragStyle.text);
      doc.text(`BOARD ASSURANCE STATUS: ${ragStyle.label}`, 19, 38);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(51, 65, 85);
      doc.text(data.overallRagReason, 19, 43.5, { maxWidth: pageWidth - 38 });

      // 4 Headline KPI Cards
      drawKpiRow(doc, 52, [
        {
          label: 'Statutory PPM Compliance',
          value: `${data.headlines.compliancePct}%`,
          sublabel: `Target ${data.slaTargetPct}% · ${data.headlines.overdueStatutory} statutory overdue`,
          accent: data.headlines.compliancePct >= data.slaTargetPct ? [16, 185, 129] : [225, 29, 72],
        },
        {
          label: 'Certificate Vault Health',
          value: `${data.headlines.certValidPct}%`,
          sublabel: `${data.headlines.certExpiredCount} expired · ${data.headlines.certExpiring30dCount} due <=30d`,
          accent: data.headlines.certExpiredCount > 0 ? [225, 29, 72] : [37, 99, 235],
        },
        {
          label: isAnnual ? `${data.reportYear} Reactive Faults` : 'Open Reactive Faults',
          value: `${isAnnual ? data.headlines.reactiveReportedInPeriod : data.headlines.reactiveOpenNow}`,
          sublabel: isAnnual
            ? `${data.headlines.reactiveCompletedInPeriod} closed · ${data.headlines.reactiveOpenNow} open now`
            : `${data.headlines.reactiveEmergencyOpen} emergency · ${data.headlines.reactiveCompletedInPeriod} closed in ${periodNoun}`,
          accent: data.headlines.reactiveEmergencyOpen > 0 ? [225, 29, 72] : [245, 158, 11],
        },
        {
          label: isAnnual ? `${data.reportYear} Committed Spend` : 'YTD Budget Committed',
          value: formatGbpCompact(
            isAnnual ? data.headlines.periodSpendGross : data.headlines.ytdCommittedGross
          ),
          sublabel:
            data.headlines.totalAnnualBudget > 0
              ? `${data.headlines.budgetUtilizationPct}% of ${formatGbpCompact(data.headlines.totalAnnualBudget)} budget`
              : `${formatGbpCompact(data.headlines.periodSpendGross)} in ${data.periodShortLabel}`,
          accent: data.headlines.budgetUtilizationPct > 100 ? [225, 29, 72] : [13, 148, 136],
        },
      ]);

      // Director's Executive Commentary Box
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(14, 84, pageWidth - 28, 52, 2.5, 2.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text("Estates Director's Executive Commentary", 20, 92);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(51, 65, 85);
      const commentary = (config.executiveCommentary || data.autoExecutiveCommentary).trim();
      const wrapped = doc.splitTextToSize(commentary, pageWidth - 40);
      doc.text(wrapped.slice(0, 8), 20, 100);

      // Governance Metadata Row
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(14, 142, pageWidth - 28, 44, 2.5, 2.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text('Estate Portfolio Scope & Statutory Snapshot', 20, 150);

      const metaPairs = [
        ['Total Physical Assets', `${data.headlines.totalPhysicalAssets} (${data.headlines.activeRegimesCount} active multi-frequency regimes)`],
        ['SFG20 Tier Mix', `${data.headlines.statutoryAssetsCount} Statutory · ${data.headlines.mandatoryAssetsCount} Mandatory · ${data.headlines.discretionaryAssetsCount} Discretionary`],
        ['Buildings Covered', `${data.buildingScorecards.length} building${data.buildingScorecards.length === 1 ? '' : 's'} (${data.buildingScope === 'ALL' ? 'Full Estate' : data.buildingScope})`],
        ['Prepared By / Meeting Date', `${config.preparedBy || 'Estates Administration'} · ${formatDateUk(config.meetingDate || data.todayIso)}`],
      ];
      metaPairs.forEach(([k, v], rowIdx) => {
        const colX = rowIdx % 2 === 0 ? 20 : pageWidth / 2 + 4;
        const rowY = 160 + Math.floor(rowIdx / 2) * 12;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(k.toUpperCase(), colX, rowY);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(15, 23, 42);
        doc.text(v, colX, rowY + 5);
      });
    } else if (slideId === 'building_health') {
      drawSlideChrome(
        doc,
        data,
        config,
        'Estate Compliance & Building Health Scorecard',
        'Per-building statutory PPM posture, active faults, and certificate renewals',
        slideNum,
        totalSlides,
        branding
      );

      autoTable(doc, {
        startY: 32,
        margin: { left: 14, right: 14 },
        head: [[
          'Building / Site',
          'Assets',
          'PPM Compliance',
          'Overdue PPMs',
          'Statutory Overdue',
          'Open Faults',
          'Expired Certs',
          'Certs <=30d',
          'Board RAG',
        ]],
        body:
          data.buildingScorecards.length > 0
            ? data.buildingScorecards.slice(0, 14).map((b) => [
                b.building,
                String(b.assetCount),
                `${b.compliancePct}%`,
                String(b.overdueCount),
                String(b.overdueStatutoryCount),
                String(b.openFaultsCount),
                String(b.certExpiredCount),
                String(b.certExpiring30dCount),
                b.rag,
              ])
            : [['No buildings registered in selected scope', '-', '-', '-', '-', '-', '-', '-', 'GREEN']],
        headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 8.5, fontStyle: 'bold' },
        bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59], cellPadding: 3 },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        didParseCell: (hookData) => {
          if (hookData.section === 'body' && hookData.column.index === 8) {
            const val = String(hookData.cell.raw || '');
            if (val === 'RED') {
              hookData.cell.styles.textColor = [185, 28, 28];
              hookData.cell.styles.fontStyle = 'bold';
            } else if (val === 'AMBER') {
              hookData.cell.styles.textColor = [180, 83, 9];
              hookData.cell.styles.fontStyle = 'bold';
            } else {
              hookData.cell.styles.textColor = [4, 120, 87];
              hookData.cell.styles.fontStyle = 'bold';
            }
          }
        },
      });
    } else if (slideId === 'ppm_statutory') {
      drawSlideChrome(
        doc,
        data,
        config,
        'Statutory PPM & SFG20 Maintenance Performance',
        'Compliance against board SLA target, overdue statutory plant, and 30-day lookahead',
        slideNum,
        totalSlides,
        branding
      );

      drawKpiRow(doc, 32, [
        {
          label: 'On-Time PPM Score',
          value: `${data.headlines.compliancePct}%`,
          sublabel: `${data.headlines.scheduledAssetsCount} scheduled physical assets`,
          accent: data.headlines.compliancePct >= data.slaTargetPct ? [16, 185, 129] : [225, 29, 72],
        },
        {
          label: 'Statutory Overdue',
          value: `${data.headlines.overdueStatutory}`,
          sublabel: `${data.headlines.overdueTotal} total overdue across all tiers`,
          accent: data.headlines.overdueStatutory > 0 ? [225, 29, 72] : [16, 185, 129],
        },
        {
          label: 'Due Next 30 Days',
          value: `${data.headlines.dueNext30Days}`,
          sublabel: `${data.upcomingStatutory30d.length} statutory visits upcoming`,
          accent: [37, 99, 235],
        },
        {
          label: 'Active PPM Regimes',
          value: `${data.headlines.activeRegimesCount}`,
          sublabel: `${data.headlines.statutoryAssetsCount} SFG20 Statutory assets`,
          accent: [13, 148, 136],
        },
      ]);

      const focusRows = [
        ...data.overdueStatutoryAssets.slice(0, 6).map((a) => [
          'OVERDUE',
          a.assetCode,
          a.assetDescription,
          a.building || 'Campus',
          a.ppmFrequency || 'Scheduled',
          formatDateUk(a.nextDueDate),
          a.assignedTo || 'Unassigned',
        ]),
        ...data.upcomingStatutory30d.slice(0, 6).map((a) => [
          'DUE <=30D',
          a.assetCode,
          a.assetDescription,
          a.building || 'Campus',
          a.ppmFrequency || 'Scheduled',
          formatDateUk(a.nextDueDate),
          a.assignedTo || 'Unassigned',
        ]),
      ];

      autoTable(doc, {
        startY: 64,
        margin: { left: 14, right: 14 },
        head: [['Status', 'Asset Code', 'Statutory Plant / Equipment', 'Building', 'Frequency', 'Due Date', 'Servicing Team']],
        body:
          focusRows.length > 0
            ? focusRows
            : [['ON TRACK', '-', 'No overdue or 30-day statutory PPMs requiring escalation', '-', '-', '-', '-']],
        headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8, fontStyle: 'bold' },
        bodyStyles: { fontSize: 8, textColor: [30, 41, 59], cellPadding: 2.8 },
        alternateRowStyles: { fillColor: [248, 250, 252] },
      });
    } else if (slideId === 'certificate_vault') {
      drawSlideChrome(
        doc,
        data,
        config,
        'Statutory Certificate Vault Assurance',
        'Centralised statutory evidence coverage (CP15, BS 5839, L8, EICR, LOLER) & urgent renewals',
        slideNum,
        totalSlides,
        branding
      );

      drawKpiRow(doc, 32, [
        {
          label: 'In-Date Certificates',
          value: `${data.headlines.certValidPct}%`,
          sublabel: `${data.headlines.certTotal} total statutory documents tracked`,
          accent: data.headlines.certExpiredCount > 0 ? [225, 29, 72] : [16, 185, 129],
        },
        {
          label: 'Expired Now',
          value: `${data.headlines.certExpiredCount}`,
          sublabel: 'Immediate contractor follow-up required',
          accent: data.headlines.certExpiredCount > 0 ? [225, 29, 72] : [16, 185, 129],
        },
        {
          label: 'Expiring <= 30 Days',
          value: `${data.headlines.certExpiring30dCount}`,
          sublabel: 'Renewals scheduled ahead of expiry',
          accent: data.headlines.certExpiring30dCount > 0 ? [245, 158, 11] : [16, 185, 129],
        },
        {
          label: 'Categories Monitored',
          value: `${data.statutoryCategories.length}`,
          sublabel: 'UK statutory & compliance streams',
          accent: [37, 99, 235],
        },
      ]);

      autoTable(doc, {
        startY: 64,
        margin: { left: 14, right: 14 },
        head: [['Status', 'Certificate / Document Title', 'Category', 'Building', 'Asset Ref', 'Expiry Date']],
        body:
          data.urgentCertificateActions.length > 0
            ? data.urgentCertificateActions.slice(0, 10).map((c) => [
                c.status === 'expired' ? 'EXPIRED' : 'EXPIRING <=30D',
                c.title,
                c.category,
                c.building,
                c.assetCode || 'Site-wide',
                formatDateUk(c.expiryDate),
              ])
            : [['ALL VALID', 'All statutory compliance certificates in the Vault are currently in date.', '-', '-', '-', '-']],
        headStyles: { fillColor: [13, 148, 136], textColor: 255, fontSize: 8, fontStyle: 'bold' },
        bodyStyles: { fontSize: 8, textColor: [30, 41, 59], cellPadding: 2.8 },
        alternateRowStyles: { fillColor: [248, 250, 252] },
      });
    } else if (slideId === 'reactive_operations') {
      drawSlideChrome(
        doc,
        data,
        config,
        'Reactive Maintenance & Operational Demand',
        isAnnual
          ? `Annual breakdown volume (Jan – Dec ${data.reportYear}), priority mix, delivery split, and active jobs`
          : 'Monthly breakdown volume, priority mix, delivery split, and active high-priority jobs',
        slideNum,
        totalSlides,
        branding
      );

      drawKpiRow(doc, 32, [
        {
          label: isAnnual ? `Logged in ${data.reportYear}` : 'Logged This Month',
          value: `${data.headlines.reactiveReportedInPeriod}`,
          sublabel: `${data.headlines.reactiveCompletedInPeriod} jobs completed in ${data.periodShortLabel}`,
          accent: [37, 99, 235],
        },
        {
          label: 'Open Faults Now',
          value: `${data.headlines.reactiveOpenNow}`,
          sublabel: `${data.headlines.reactiveEmergencyOpen} emergency · ${data.headlines.reactiveUrgentOpen} urgent`,
          accent: data.headlines.reactiveEmergencyOpen > 0 ? [225, 29, 72] : [245, 158, 11],
        },
        {
          label: 'In-House Delivery',
          value: `${data.headlines.inHouseSharePct}%`,
          sublabel: `${data.headlines.contractorSharePct}% specialist contractor callouts`,
          accent: [13, 148, 136],
        },
        {
          label: `Priority Profile (${isAnnual ? data.reportYear : 'All'})`,
          value: `${data.reactivePriorityMix.emergency} Emg`,
          sublabel: `${data.reactivePriorityMix.urgent} Urgent · ${data.reactivePriorityMix.routine} Routine`,
          accent: [15, 23, 42],
        },
      ]);

      if (isAnnual) {
        autoTable(doc, {
          startY: 63,
          margin: { left: 14, right: 14 },
          head: [['12-Month Demand', ...data.monthlyBreakdown.map((m) => m.shortLabel)]],
          body: [
            ['Logged', ...data.monthlyBreakdown.map((m) => String(m.reactiveReported))],
            ['Closed', ...data.monthlyBreakdown.map((m) => String(m.reactiveCompleted))],
          ],
          headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 7.5, fontStyle: 'bold' },
          bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59], cellPadding: 2 },
          alternateRowStyles: { fillColor: [248, 250, 252] },
        });
      }

      autoTable(doc, {
        startY: isAnnual ? 92 : 64,
        margin: { left: 14, right: 14 },
        head: [['Ref', 'Priority', 'Fault Summary', 'Building / Location', 'Route', 'Assigned To']],
        body:
          data.openHighPriorityFaults.length > 0
            ? data.openHighPriorityFaults.slice(0, isAnnual ? 6 : 8).map((f) => [
                f.referenceNumber,
                f.priority,
                f.description.length > 72 ? `${f.description.slice(0, 72)}...` : f.description,
                `${f.building} · ${f.location}`,
                f.source,
                f.assignee,
              ])
            : [['-', 'CLEAR', 'Zero open reactive breakdowns or emergency callouts across the estate.', '-', '-', '-']],
        headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8, fontStyle: 'bold' },
        bodyStyles: { fontSize: 8, textColor: [30, 41, 59], cellPadding: 2.8 },
        alternateRowStyles: { fillColor: [248, 250, 252] },
      });
    } else if (slideId === 'financial_governance') {
      drawSlideChrome(
        doc,
        data,
        config,
        'Financial Governance, Budgets & Purchase Orders',
        isAnnual
          ? `Full-year ${data.reportYear} cost code utilisation, monthly spend profile, and 3-way match invoice control`
          : 'Annual cost code utilisation, monthly PO commitments, and 3-way match invoice control',
        slideNum,
        totalSlides,
        branding
      );

      drawKpiRow(doc, 32, [
        {
          label: 'Total Annual Budget',
          value: formatGbpCompact(data.headlines.totalAnnualBudget),
          sublabel: `${data.costCodeSummaries.length} active estate cost codes`,
          accent: [30, 58, 138],
        },
        {
          label: isAnnual ? `${data.reportYear} Committed Spend` : 'YTD Committed Spend',
          value: formatGbpCompact(data.headlines.ytdCommittedGross),
          sublabel: `${data.headlines.budgetUtilizationPct}% of annual budget utilised`,
          accent: data.headlines.budgetUtilizationPct > 100 ? [225, 29, 72] : [16, 185, 129],
        },
        {
          label: `${data.periodShortLabel} Spend`,
          value: formatGbpCompact(data.headlines.periodSpendGross),
          sublabel: isAnnual
            ? `${data.headlines.periodPoCount} POs raised · ${data.headlines.pendingApprovalPosCount} pending`
            : `${data.headlines.pendingApprovalPosCount} POs pending approval (${formatGbpCompact(data.headlines.pendingApprovalGross)})`,
          accent: [245, 158, 11],
        },
        {
          label: '3-Way Match Variance',
          value: `${data.headlines.threeWayVarianceGross >= 0 ? '+' : ''}${formatGbpCompact(data.headlines.threeWayVarianceGross)}`,
          sublabel: 'Invoiced vs approved PO value',
          accent: Math.abs(data.headlines.threeWayVarianceGross) > 500 ? [225, 29, 72] : [13, 148, 136],
        },
      ]);

      if (isAnnual) {
        autoTable(doc, {
          startY: 63,
          margin: { left: 14, right: 14 },
          head: [['12-Month Spend', ...data.monthlyBreakdown.map((m) => m.shortLabel)]],
          body: [
            ['PO Gross', ...data.monthlyBreakdown.map((m) => (m.poSpendGross > 0 ? formatGbpCompact(m.poSpendGross) : '£0'))],
            ['PO Count', ...data.monthlyBreakdown.map((m) => String(m.poCount))],
          ],
          headStyles: { fillColor: [234, 88, 12], textColor: 255, fontSize: 7.2, fontStyle: 'bold' },
          bodyStyles: { fontSize: 7.2, textColor: [30, 41, 59], cellPadding: 2 },
          alternateRowStyles: { fillColor: [248, 250, 252] },
        });
      }

      autoTable(doc, {
        startY: isAnnual ? 92 : 64,
        margin: { left: 14, right: 14 },
        head: [['Cost Code', 'Budget Stream', 'Annual Budget', isAnnual ? `${data.reportYear} Committed` : 'YTD Committed', 'Remaining', 'Utilisation', 'RAG']],
        body:
          data.costCodeSummaries.length > 0
            ? data.costCodeSummaries.slice(0, isAnnual ? 6 : 9).map((cc) => [
                cc.code,
                cc.name,
                formatGbpCompact(cc.annualBudget),
                formatGbpCompact(cc.committedGross),
                formatGbpCompact(cc.remaining),
                `${cc.utilizationPct}%`,
                cc.rag,
              ])
            : [['-', 'No cost code budgets configured yet', '-', formatGbpCompact(data.headlines.ytdCommittedGross), '-', '-', 'GREEN']],
        headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8, fontStyle: 'bold' },
        bodyStyles: { fontSize: 8, textColor: [30, 41, 59], cellPadding: 2.8 },
        alternateRowStyles: { fillColor: [248, 250, 252] },
      });
    } else if (slideId === 'risks_decisions') {
      drawSlideChrome(
        doc,
        data,
        config,
        'Key Risks, Priorities & Decisions for the Board',
        'Escalated statutory/financial risks, capital requests, and formal governance sign-off',
        slideNum,
        totalSlides,
        branding
      );

      // Left column: Auto-surfaced Risks
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text('Top Operational & Compliance Risks', 14, 34);

      autoTable(doc, {
        startY: 38,
        margin: { left: 14, right: pageWidth / 2 + 4 },
        head: [['Domain', 'Risk & Recommended Action']],
        body:
          data.autoRisks.length > 0
            ? data.autoRisks.slice(0, 5).map((r) => [
                `${r.severity === 'critical' ? 'CRITICAL' : 'MONITOR'}\n${r.domain}`,
                `${r.title}\n${r.recommendedAction}`,
              ])
            : [['ASSURED', `No critical statutory, certificate, or budget risks escalated for ${data.reportMonthLabel}.`]],
        headStyles: { fillColor: [185, 28, 28], textColor: 255, fontSize: 8, fontStyle: 'bold' },
        bodyStyles: { fontSize: 8, textColor: [30, 41, 59], cellPadding: 3 },
      });

      // Right column: Decisions / Approvals for Governors
      const rightX = pageWidth / 2 + 4;
      const rightW = pageWidth - rightX - 14;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text('Decisions & Approvals Requested from the Board', rightX, 34);

      const decisions =
        config.boardDecisions.filter((d) => d.trim()).length > 0
          ? config.boardDecisions.filter((d) => d.trim())
          : data.autoBoardDecisions;

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(rightX, 38, rightW, 92, 2.5, 2.5, 'FD');

      let curY = 46;
      decisions.slice(0, 6).forEach((dec, i) => {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(30, 58, 138);
        doc.text(`${i + 1}.`, rightX + 5, curY);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(30, 41, 59);
        const lines = doc.splitTextToSize(dec, rightW - 16);
        doc.text(lines.slice(0, 3), rightX + 11, curY);
        curY += Math.max(12, lines.slice(0, 3).length * 4.8 + 4);
      });

      // Sign-Off Block
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(rightX, 138, rightW, 44, 2.5, 2.5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text('Governance Sign-Off', rightX + 6, 146);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(`Prepared By: ${config.preparedBy || 'Estates Manager'}`, rightX + 6, 155);
      doc.text(`Committee: ${config.committeeName || 'Board of Governors'}`, rightX + 6, 162);
      doc.text(`Meeting Date: ${formatDateUk(config.meetingDate || data.todayIso)}`, rightX + 6, 169);
      doc.text('Chair Signature: _______________________________', rightX + 6, 177);
    }
  });

  const safeOrg = data.companyName.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'Estates';
  const periodSuffix = isAnnual ? `Annual_${data.reportYear}` : data.reportMonth;
  const fileName = `${safeOrg}_Board_Compliance_Pack_${periodSuffix}.pdf`;
  doc.save(fileName);
}
