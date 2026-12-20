import * as XLSX from 'xlsx';
import { AssetItem, SFG20Tier, BSRIARisk } from '../types';
import { toNaturalLanguageSystem } from './assetSystems';
import { getSFG20Meaning, getSFG20Code } from './sfg20Codes';

/**
 * Helper to infer SFG20 Tier based on Asset Description, System, or Group
 */
export function inferSFG20Tier(desc: string, system: string, group: string): SFG20Tier {
  const combined = `${desc} ${system} ${group}`.toLowerCase();

  if (
    combined.includes('fire') ||
    combined.includes('loler') ||
    combined.includes('eyebolt') ||
    combined.includes('fall arrest') ||
    combined.includes('lift') ||
    combined.includes('elevator') ||
    combined.includes('gas') ||
    combined.includes('legionella') ||
    combined.includes('calorifier') ||
    combined.includes('water hygiene') ||
    combined.includes('emergency light') ||
    combined.includes('pressure vessel') ||
    combined.includes('asbestos') ||
    combined.includes('statutory')
  ) {
    return 'Statutory';
  }

  if (
    combined.includes('hvac') ||
    combined.includes('chiller') ||
    combined.includes('boiler') ||
    combined.includes('ahu') ||
    combined.includes('air handling') ||
    combined.includes('pump') ||
    combined.includes('cctv') ||
    combined.includes('security') ||
    combined.includes('bms') ||
    combined.includes('generator') ||
    combined.includes('mandatory')
  ) {
    return 'Mandatory';
  }

  return 'Discretionary';
}

/**
 * Helper to infer BSRIA Risk
 */
export function inferBSRIARisk(sfgTier: SFG20Tier, desc: string): { risk: BSRIARisk; score: number } {
  const combined = desc.toLowerCase();
  if (sfgTier === 'Statutory' && (combined.includes('fire') || combined.includes('gas') || combined.includes('lift') || combined.includes('boiler'))) {
    return { risk: 'Critical', score: 5 };
  }
  if (sfgTier === 'Statutory') {
    return { risk: 'High', score: 4 };
  }
  if (sfgTier === 'Mandatory') {
    return { risk: 'High', score: 4 };
  }
  return { risk: 'Low', score: 1 };
}

/**
 * Checks whether an asset is a virtual parent grouping (e.g. Parent Eyebolts)
 */
export function checkIsVirtualParent(group: string, code: string, desc: string): boolean {
  const checkStr = `${group} ${code} ${desc}`.toLowerCase();
  return (
    checkStr.includes('parent') ||
    checkStr.includes('virtual') ||
    checkStr.includes('header') ||
    checkStr.includes('summary group') ||
    checkStr.includes('grouping')
  );
}

/**
 * Exports current assets with PPM schedules, SFG20, BSRIA & sanitized fields back into .xlsx
 */
export function exportToExcel(assets: AssetItem[], filename = 'Estates_CAFM_Asset_PPM_Register_2026.xlsx') {
  const exportData = assets.map((a) => ({
    'Asset Code': a.assetCode,
    'Asset Description': a.assetDescription,
    'Building': a.building,
    'Location': a.location,
    'Asset System': toNaturalLanguageSystem(a.assetSystem),
    'Asset Status': a.assetStatus,
    'Asset Group': a.assetGroup,
    'Is Virtual Parent': a.isVirtualParent ? 'Yes (Virtual Category)' : 'No (Physical Asset)',
    'Asset Quantity': a.assetQuantity,
    'SFG20 Compliance Tier': a.sfg20Tier,
    'SFG20 Code': a.sfg20Code || getSFG20Code(a.assetSystem),
    'SFG20 Meaning': getSFG20Meaning(a.sfg20Code || a.assetSystem),
    'BSRIA Risk Level': a.bsriaRisk,
    'BSRIA Score (1-5)': a.bsriaScore || 1,
    'PPM Frequency': a.ppmFrequency,
    'Next Due Date': a.nextDueDate || 'Unscheduled',
    'Last Completed Date': a.lastCompletedDate || 'Not Recorded',
    'Assigned To': a.assignedTo || 'Unassigned',
    'Permit Required': a.permitRequired || 'None',
    'CLOC Owner': a.clocOwner || 'Estates Lead',
    'Maintenance Logs Count': a.maintenanceLogs?.length || 0,
    'Latest Service Log': a.maintenanceLogs && a.maintenanceLogs.length > 0
      ? `[${a.maintenanceLogs[0].completedDate}] ${a.maintenanceLogs[0].conditionFound || ''}: ${a.maintenanceLogs[0].notes}`
      : '',
    'Maintenance Notes': a.maintenanceNotes || '',
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportData);

  const colWidths = [
    { wch: 18 },
    { wch: 45 },
    { wch: 25 },
    { wch: 30 },
    { wch: 22 },
    { wch: 14 },
    { wch: 18 },
    { wch: 20 },
    { wch: 14 },
    { wch: 20 },
    { wch: 14 },
    { wch: 45 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
    { wch: 15 },
    { wch: 18 },
    { wch: 26 },
    { wch: 22 },
    { wch: 20 },
    { wch: 22 },
    { wch: 45 },
    { wch: 40 },
  ];
  worksheet['!cols'] = colWidths;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Asset & PPM Register');

  XLSX.writeFile(workbook, filename);
}

/**
 * Exports current assets with PPM schedules, SFG20, BSRIA & sanitized fields into RFC-4180 compliant .csv format
 */
export function exportToCsv(assets: AssetItem[], filename = 'Estates_CAFM_Asset_PPM_Register_2026.csv') {
  const exportData = assets.map((a) => ({
    'Asset Code': a.assetCode,
    'Asset Description': a.assetDescription,
    'Building': a.building,
    'Location': a.location,
    'Asset System': toNaturalLanguageSystem(a.assetSystem),
    'Asset Status': a.assetStatus,
    'Asset Group': a.assetGroup,
    'Is Virtual Parent': a.isVirtualParent ? 'Yes (Virtual Category)' : 'No (Physical Asset)',
    'Asset Quantity': a.assetQuantity,
    'SFG20 Compliance Tier': a.sfg20Tier,
    'SFG20 Code': a.sfg20Code || getSFG20Code(a.assetSystem),
    'SFG20 Meaning': getSFG20Meaning(a.sfg20Code || a.assetSystem),
    'BSRIA Risk Level': a.bsriaRisk,
    'BSRIA Score (1-5)': a.bsriaScore || 1,
    'PPM Frequency': a.ppmFrequency,
    'Next Due Date': a.nextDueDate || 'Unscheduled',
    'Last Completed Date': a.lastCompletedDate || 'Not Recorded',
    'Assigned To': a.assignedTo || 'Unassigned',
    'Permit Required': a.permitRequired || 'None',
    'CLOC Owner': a.clocOwner || 'Estates Lead',
    'Maintenance Logs Count': a.maintenanceLogs?.length || 0,
    'Latest Service Log': a.maintenanceLogs && a.maintenanceLogs.length > 0
      ? `[${a.maintenanceLogs[0].completedDate}] ${a.maintenanceLogs[0].conditionFound || ''}: ${a.maintenanceLogs[0].notes}`
      : '',
    'Maintenance Notes': a.maintenanceNotes || '',
  }));

  const headers = [
    'Asset Code',
    'Asset Description',
    'Building',
    'Location',
    'Asset System',
    'Asset Status',
    'Asset Group',
    'Is Virtual Parent',
    'Asset Quantity',
    'SFG20 Compliance Tier',
    'BSRIA Risk Level',
    'BSRIA Score (1-5)',
    'PPM Frequency',
    'Next Due Date',
    'Last Completed Date',
    'Assigned To',
    'Permit Required',
    'CLOC Owner',
    'Maintenance Logs Count',
    'Latest Service Log',
    'Maintenance Notes',
  ];

  const formatCell = (value: unknown) => {
    if (value === null || value === undefined) return '""';
    const str = String(value);
    const escaped = str.replace(/"/g, '""');
    return `"${escaped}"`;
  };

  const headerRow = headers.map(formatCell).join(',');
  const dataRows = exportData.map((row) =>
    headers.map((h) => formatCell((row as Record<string, unknown>)[h])).join(',')
  );

  const csvContent = '\uFEFF' + [headerRow, ...dataRows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
