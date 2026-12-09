import * as XLSX from 'xlsx';
import { ContractorSupplier, ContractorStatus, ContractorTrade } from '../types';

export interface ContractorParseResult {
  contractors: ContractorSupplier[];
  totalParsed: number;
  validCount: number;
  activeCount: number;
  emergencyHotlineCount: number;
  tradesRepresented: string[];
  warnings: string[];
  fileName: string;
}

function cleanHeaderKey(str: any): string {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function normalizeDate(val: any): string {
  if (!val) return '';
  if (val instanceof Date) {
    return val.toISOString().split('T')[0];
  }
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }
  // Try parsing Date
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    return parsed.toISOString().split('T')[0];
  }
  return str;
}

function normalizeStatus(val: any): ContractorStatus {
  const str = String(val || '').trim().toLowerCase();
  if (str.includes('suspend') || str.includes('hold') || str.includes('block')) {
    return 'Suspended';
  }
  if (str.includes('inact') || str.includes('dormant') || str.includes('terminat')) {
    return 'Inactive';
  }
  return 'Active';
}

function normalizeTrade(val: any): ContractorTrade {
  const str = String(val || '').trim();
  if (!str) return 'General Building Services';

  const lower = str.toLowerCase();
  if (lower.includes('hvac') || lower.includes('air cond') || lower.includes('chiller') || lower.includes('ventilation')) {
    return 'HVAC';
  }
  if (lower.includes('electric') || lower.includes('niceic') || lower.includes('power') || lower.includes('lighting')) {
    return 'Electrical';
  }
  if (lower.includes('plumb') || lower.includes('drain') || lower.includes('pipe')) {
    return 'Plumbing';
  }
  if (lower.includes('clean') || lower.includes('janitor') || lower.includes('window')) {
    return 'Cleaning';
  }
  if (lower.includes('lift') || lower.includes('elevator') || lower.includes('hoist') || lower.includes('escalator')) {
    return 'Lifts & Escalators';
  }
  if (lower.includes('fire') || lower.includes('alarm') || lower.includes('extinguish') || lower.includes('security') || lower.includes('cctv')) {
    return 'Fire & Security';
  }
  if (lower.includes('fall') || lower.includes('eyebolt') || lower.includes('latchway') || lower.includes('roof access')) {
    return 'Fall Protection & Access';
  }
  if (lower.includes('water') || lower.includes('legionella') || lower.includes('calorifier') || lower.includes('chlorin')) {
    return 'Water Hygiene & Legionella';
  }
  if (lower.includes('fabric') || lower.includes('roof') || lower.includes('glazing') || lower.includes('carpentry') || lower.includes('joiner')) {
    return 'Building Fabric & Roofing';
  }
  if (lower.includes('cater') || lower.includes('kitchen') || lower.includes('oven') || lower.includes('rational') || lower.includes('hobart')) {
    return 'Catering & Kitchen Equipment';
  }
  if (lower.includes('pest') || lower.includes('rodent') || lower.includes('vermin')) {
    return 'Pest Control';
  }
  if (lower.includes('waste') || lower.includes('environ') || lower.includes('recycle') || lower.includes('refuse')) {
    return 'Waste & Environmental';
  }

  return str;
}

export async function parseContractorsFile(file: File): Promise<ContractorParseResult> {
  const data = await file.arrayBuffer();
  const workbook = XLSX.read(data, { type: 'array', cellDates: true });

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('The uploaded file does not contain any readable sheets.');
  }

  // Find the first sheet with data
  let targetSheetName = workbook.SheetNames[0];
  let sheet = workbook.Sheets[targetSheetName];

  for (const name of workbook.SheetNames) {
    const candidate = workbook.Sheets[name];
    if (candidate && candidate['!ref']) {
      targetSheetName = name;
      sheet = candidate;
      break;
    }
  }

  const rawRows: any[][] = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });

  if (rawRows.length === 0) {
    throw new Error('The selected worksheet is completely empty.');
  }

  // Find header row (usually row 0, but scan first 5 rows for keyword matches)
  let headerIndex = -1;
  let headerKeys: Record<string, number> = {};

  for (let i = 0; i < Math.min(rawRows.length, 6); i++) {
    const row = rawRows[i];
    const cleaned = row.map(cleanHeaderKey);
    const hasCompany = cleaned.some((h) =>
      ['companyname', 'company', 'contractorname', 'contractor', 'vendorname', 'vendor', 'suppliername', 'supplier', 'name'].includes(h)
    );
    const hasContactOrTrade = cleaned.some((h) =>
      ['trade', 'tradecategory', 'contact', 'primarycontact', 'email', 'phone', 'accountnumber', 'account'].includes(h)
    );

    if (hasCompany || hasContactOrTrade) {
      headerIndex = i;
      row.forEach((col, colIdx) => {
        const key = cleanHeaderKey(col);
        if (key) {
          headerKeys[key] = colIdx;
        }
      });
      break;
    }
  }

  // If no header found, assume row 0 is headers
  if (headerIndex === -1) {
    headerIndex = 0;
    rawRows[0].forEach((col, colIdx) => {
      const key = cleanHeaderKey(col);
      if (key) headerKeys[key] = colIdx;
    });
  }

  // Helper to get column value by multiple possible header keys
  const getCol = (row: any[], possibleKeys: string[]): string => {
    for (const k of possibleKeys) {
      const idx = headerKeys[k];
      if (idx !== undefined && row[idx] !== undefined && row[idx] !== null) {
        return String(row[idx]).trim();
      }
    }
    return '';
  };

  const contractors: ContractorSupplier[] = [];
  const warnings: string[] = [];
  const tradeSet = new Set<string>();

  for (let r = headerIndex + 1; r < rawRows.length; r++) {
    const row = rawRows[r];
    if (!row || row.every((c) => !c || String(c).trim() === '')) {
      continue; // skip blank row
    }

    const companyName = getCol(row, [
      'companyname',
      'company',
      'contractorname',
      'contractor',
      'vendorname',
      'vendor',
      'suppliername',
      'supplier',
      'businessname',
      'name',
    ]);

    if (!companyName) {
      // If row has no company name, check if there's an account number or contact
      const acc = getCol(row, ['accountnumber', 'accountno', 'account', 'suppliercode', 'vendorcode']);
      const contact = getCol(row, ['primarycontactname', 'primarycontact', 'contactname', 'contact']);
      if (!acc && !contact) {
        continue; // Skip noise line
      }
    }

    const resolvedCompany = companyName || `Unnamed Vendor (Row ${r + 1})`;
    const rawTrade = getCol(row, ['tradecategory', 'trade', 'category', 'discipline', 'service', 'trades']);
    const tradeCategory = normalizeTrade(rawTrade);
    tradeSet.add(tradeCategory);

    const rawAccount = getCol(row, [
      'accountnumber',
      'accountno',
      'accountnum',
      'account',
      'accountref',
      'suppliercode',
      'vendorcode',
      'code',
      'ref',
    ]);

    const resolvedAccount = rawAccount || `GC-VND-${String(contractors.length + 101).padStart(3, '0')}`;

    const rawStatus = getCol(row, ['status', 'state', 'approvalstatus', 'condition']);
    const status = normalizeStatus(rawStatus);

    const primaryContactName = getCol(row, [
      'primarycontactname',
      'primarycontact',
      'contactname',
      'contactperson',
      'contact',
      'manager',
      'engineer',
    ]) || 'Operations Helpdesk';

    const email = getCol(row, ['email', 'emailaddress', 'contactemail', 'mail', 'helpdeskemail']) || 'estates-records@goodenough.ac.uk';

    const officePhone = getCol(row, [
      'officephone',
      'officetel',
      'phone',
      'telephone',
      'officenumber',
      'tel',
      'landline',
    ]) || '020 7837 8888';

    const emergencyPhone = getCol(row, [
      '247emergencyphone',
      'emergencyphone',
      'emergency',
      '247phone',
      'emergencyline',
      'emergencyhotline',
      'hotline',
      'outofhours',
      'oohphone',
      'ooh',
      '247',
    ]);

    const slaLevel = getCol(row, ['slalevel', 'sla', 'servicelevel', 'callouttime', 'responsetime']) || 'Standard SLA';

    const address = getCol(row, ['address', 'companyaddress', 'location', 'officeaddress', 'street', 'postcode']);
    const notes = getCol(row, ['notes', 'comments', 'remarks', 'description', 'scope', 'tradecovered']);

    const insuranceExpiry = normalizeDate(
      getCol(row, ['insuranceexpiry', 'insuranceexp', 'insurance', 'pliexpiry', 'publicliabilityexpiry'])
    );

    const contractRenewalDate = normalizeDate(
      getCol(row, ['contractrenewaldate', 'contractrenewal', 'renewaldate', 'contractexpiry', 'renewal'])
    );

    const id = `CON-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    contractors.push({
      id,
      companyName: resolvedCompany,
      tradeCategory,
      accountNumber: resolvedAccount,
      status,
      primaryContactName,
      email,
      officePhone,
      emergencyPhone,
      address: address || undefined,
      notes: notes || undefined,
      slaLevel,
      insuranceExpiry: insuranceExpiry || undefined,
      contractRenewalDate: contractRenewalDate || undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  if (contractors.length === 0) {
    throw new Error('No valid contractor records could be identified. Please verify the spreadsheet has column headers like "Company Name", "Trade", and "Contact".');
  }

  const activeCount = contractors.filter((c) => c.status === 'Active').length;
  const emergencyHotlineCount = contractors.filter((c) => Boolean(c.emergencyPhone && c.emergencyPhone.trim())).length;

  return {
    contractors,
    totalParsed: rawRows.length - (headerIndex + 1),
    validCount: contractors.length,
    activeCount,
    emergencyHotlineCount,
    tradesRepresented: Array.from(tradeSet),
    warnings,
    fileName: file.name,
  };
}

/**
 * Generates and triggers download of a standardized Contractor / Supplier template
 */
export function downloadContractorSampleTemplate(format: 'xlsx' | 'csv' = 'xlsx'): void {
  const sampleData = [
    {
      'Account Number': 'GC-VND-001',
      'Company Name': 'Apex HVAC Solutions Ltd',
      'Trade / Category': 'HVAC',
      'Status': 'Active',
      'Primary Contact': 'Mark Spencer',
      'Email': 'dispatch@apexhvac.co.uk',
      'Office Phone': '020 7946 0192',
      '24/7 Emergency Phone': '0800 783 9912',
      'SLA Level': 'Gold - 2hr Emergency Callout',
      'Insurance Expiry': '2027-04-30',
      'Contract Renewal': '2026-11-30',
      'Address': 'Units 4-5 Brunswick Industrial Park, London N11 1JL',
      'Notes': 'Daikin & Mitsubishi VRV service partner. Full plant room access authorized.',
    },
    {
      'Account Number': 'GC-VND-002',
      'Company Name': 'Premier Boilers & Gas Safe Ltd',
      'Trade / Category': 'Mechanical & Boilers / Heating',
      'Status': 'Active',
      'Primary Contact': 'Sarah Jenkins',
      'Email': 'callout@premierboilers.co.uk',
      'Office Phone': '020 8555 4910',
      '24/7 Emergency Phone': '07700 900341',
      'SLA Level': 'Gold - 2hr Emergency Callout',
      'Insurance Expiry': '2026-12-31',
      'Contract Renewal': '2026-10-15',
      'Address': '12 Commercial Way, London SE15 1PD',
      'Notes': 'Central gas tightness testing & Hoval/Hamworthy burner maintenance.',
    },
    {
      'Account Number': 'GC-VND-003',
      'Company Name': 'Otis UK Lift Engineers',
      'Trade / Category': 'Lifts & Escalators',
      'Status': 'Active',
      'Primary Contact': 'Liam Davies',
      'Email': 'service@otis-direct.co.uk',
      'Office Phone': '0800 085 0055',
      '24/7 Emergency Phone': '0800 085 0055',
      'SLA Level': 'Gold - 2hr Emergency Callout',
      'Insurance Expiry': '2027-01-31',
      'Contract Renewal': '2026-12-01',
      'Address': '100 Thames Avenue, London SE1 8TH',
      'Notes': 'Comprehensive passenger & goods lift emergency entrapment coverage.',
    },
  ];

  if (format === 'csv') {
    const headers = Object.keys(sampleData[0]);
    const rows = sampleData.map((row) =>
      headers.map((h) => `"${(row as any)[h].replace(/"/g, '""')}"`).join(',')
    );
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'Goodenough_College_Contractor_Import_Template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } else {
    const ws = XLSX.utils.json_to_sheet(sampleData);
    // Set column widths for great readability
    ws['!cols'] = [
      { wch: 16 }, // Account Number
      { wch: 32 }, // Company Name
      { wch: 28 }, // Trade / Category
      { wch: 12 }, // Status
      { wch: 20 }, // Primary Contact
      { wch: 28 }, // Email
      { wch: 16 }, // Office Phone
      { wch: 22 }, // 24/7 Emergency Phone
      { wch: 28 }, // SLA Level
      { wch: 16 }, // Insurance Expiry
      { wch: 16 }, // Contract Renewal
      { wch: 45 }, // Address
      { wch: 45 }, // Notes
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Contractor_Template');
    XLSX.writeFile(wb, 'Goodenough_College_Contractor_Import_Template.xlsx');
  }
}
