import React, { useEffect, useState, useMemo } from 'react';
import { ContractorSupplier, ContractorStatus, AssetItem } from '../../types';
import { 
  Building2, 
  Search, 
  Plus, 
  PhoneCall, 
  Phone, 
  Mail, 
  User, 
  Edit3, 
  Trash2, 
  Copy, 
  Check, 
  Filter, 
  FileSpreadsheet, 
  FileText, 
  Layers, 
  CheckCircle2, 
  LayoutGrid,
  Table as TableIcon,
  ArrowRight,
  Hash,
  UploadCloud,
  Info,
  Calendar,
  AlertTriangle,
} from 'lucide-react';
import { SFG20_CODES, getSFG20Code } from '../../utils/sfg20Codes';
import { doesAssetMatchContractor } from '../../utils/storage';
import { isAssetPpmDueOrOverdue } from '../../utils/ppmCompletion';
import {
  CONTRACT_EXPIRY_THRESHOLD_OPTIONS,
  DEFAULT_CONTRACT_EXPIRY_THRESHOLD_DAYS,
  formatContractDateUk,
  resolvePrimaryContractorContract,
  type EvaluatedContractorContract,
} from '../../utils/contractorContracts';
import { LoadMoreBar } from '../shared/LoadMoreBar';

const sanitizePhoneHref = (raw?: string): string =>
  `tel:${(raw || '').replace(/[^0-9+*#()-]/g, '')}`;

const sanitizeMailtoHref = (raw?: string): string =>
  `mailto:${(raw || '').replace(/[\r\n\s<>"]/g, '')}`;

type ContractExpiryFilter =
  | 'all'
  | 'expiring_or_expired'
  | 'expiring_soon'
  | 'expired'
  | 'active';

function renderContractPeriodLabel(evaluated: EvaluatedContractorContract | null): string {
  if (!evaluated) return 'No contract set';
  const start = evaluated.contract.startDate
    ? formatContractDateUk(evaluated.contract.startDate)
    : '—';
  const end = evaluated.hasEndDate
    ? formatContractDateUk(evaluated.contract.endDate)
    : 'No end date set';
  return `${start} → ${end}`;
}

// Direct mapping of approved contractor trades to standard SFG20 discipline codes
const TRADE_TO_SFG20_CODES: Record<string, string[]> = {
  'Fall Protection & Access': ['ACCE'],
  'Lifts & Escalators': ['ACCE', 'ZZ'],
  'HVAC': ['ACON', 'VENT', 'HEAT', 'COMB'],
  'Building Fabric & Roofing': ['BFAB'],
  'Catering & Kitchen Equipment': ['CATE'],
  'Electrical': ['CONT', 'SECU', 'ZZ'],
  'Fire & Security': ['SECU', 'VENT'],
  'Water Hygiene & Legionella': ['WATR'],
  'Plumbing': ['PUBH', 'WATR'],
  'Waste & Environmental': ['PUBH', 'MNGT'],
  'Pest Control': ['MNGT', 'ZZ'],
  'Cleaning': ['PUBH', 'ZZ'],
  'General Building Services': ['BFAB', 'MNGT', 'ZZ'],
};

// Keyword matcher to ensure comprehensive discovery by discipline
function matchKeywordsForSfg20(code: string, text: string): boolean {
  const t = text.toLowerCase();
  switch (code) {
    case 'ACCE':
      return t.includes('access') || t.includes('fall') || t.includes('mansafe') || t.includes('man-safe') || t.includes('eyebolt') || t.includes('cradle') || t.includes('lift') || t.includes('loler') || t.includes('hoist') || t.includes('abseil');
    case 'ACON':
      return t.includes('air cond') || t.includes('chiller') || t.includes('vrf') || t.includes('vrv') || t.includes('fcu') || t.includes('cooling') || t.includes('hvac') || t.includes('refrigeration') || t.includes('split');
    case 'BFAB':
      return t.includes('fabric') || t.includes('roof') || t.includes('glazing') || t.includes('window') || t.includes('door') || t.includes('envelope') || t.includes('cladding') || t.includes('masonry');
    case 'CATE':
      return t.includes('catering') || t.includes('kitchen') || t.includes('rational') || t.includes('hobart') || t.includes('oven') || t.includes('canopy') || t.includes('cooker') || t.includes('dishwasher');
    case 'COMB':
      return t.includes('boiler') || t.includes('burner') || t.includes('combustion') || t.includes('gas safe') || t.includes('flue');
    case 'CONT':
      return t.includes('bms') || t.includes('bacs') || t.includes('controls') || t.includes('automation') || t.includes('trend') || t.includes('outstation');
    case 'HEAT':
      return t.includes('heating') || t.includes('boiler') || t.includes('radiator') || t.includes('lphw') || t.includes('calorifier') || t.includes('underfloor');
    case 'MNGT':
      return t.includes('management') || t.includes('audit') || t.includes('compliance') || t.includes('survey') || t.includes('pest') || t.includes('risk assessment');
    case 'PUBH':
      return t.includes('plumbing') || t.includes('drainage') || t.includes('sewage') || t.includes('waste') || t.includes('ejector') || t.includes('pump') || t.includes('grease') || t.includes('drain');
    case 'SECU':
      return t.includes('security') || t.includes('cctv') || t.includes('access control') || t.includes('intruder') || t.includes('alarm') || t.includes('fire') || t.includes('intercom') || t.includes('barrier');
    case 'WATR':
      return t.includes('water') || t.includes('legionella') || t.includes('acop l8') || t.includes('calorifier') || t.includes('tvc') || t.includes('hygiene') || t.includes('cwst') || t.includes('flushing');
    case 'VENT':
      return t.includes('ventilat') || t.includes('ahu') || t.includes('extract') || t.includes('fan') || t.includes('damper') || t.includes('duct') || t.includes('air handling');
    case 'ZZ':
      return true;
    default:
      return false;
  }
}

interface ContractorsViewProps {
  contractors: ContractorSupplier[];
  assets: AssetItem[];
  siteVisits?: import('../../types').ContractorSiteVisitRecord[];
  onOpenNewContractor: () => void;
  onOpenImportContractors: () => void;
  onEditContractor: (contractor: ContractorSupplier) => void;
  onDeleteContractor: (contractor: ContractorSupplier) => void;
  onStatusChange: (id: string, newStatus: ContractorStatus) => void;
  onOpenEmergencyDirectory: () => void;
  onViewContractorAssets: (companyName: string) => void;
  onViewContractorDetails?: (contractor: ContractorSupplier) => void;
  onCompleteContractorPpms?: (contractor: ContractorSupplier, linkedAssets: AssetItem[]) => void;
  onOpenContractorAttendanceLog?: (contractor: ContractorSupplier) => void;
}

export const ContractorsView: React.FC<ContractorsViewProps> = React.memo(({
  contractors,
  assets,
  siteVisits = [],
  onOpenNewContractor,
  onOpenImportContractors,
  onEditContractor,
  onDeleteContractor,
  onStatusChange,
  onOpenEmergencyDirectory,
  onViewContractorAssets,
  onViewContractorDetails,
  onCompleteContractorPpms,
  onOpenContractorAttendanceLog,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTrade, setSelectedTrade] = useState<string>('all');
  const [selectedSfg20Discipline, setSelectedSfg20Discipline] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [contractExpiryFilter, setContractExpiryFilter] = useState<ContractExpiryFilter>('all');
  const [expiryThresholdDays, setExpiryThresholdDays] = useState<number>(
    DEFAULT_CONTRACT_EXPIRY_THRESHOLD_DAYS
  );
  const [emergencyOnly, setEmergencyOnly] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Map asset counts, linked assets, due counts, and SFG20 codes per contractor
  const {
    assetCountByContractorKey,
    linkedAssetsByContractorKey,
    dueCountByContractorKey,
    contractorSfg20CodesByKey,
  } = useMemo(() => {
    const counts: Record<string, number> = {};
    const linkedMap: Record<string, AssetItem[]> = {};
    const dueCounts: Record<string, number> = {};
    const sfgMap = new Map<string, Set<string>>();

    for (const c of contractors) {
      const key = c.companyName.trim().toLowerCase();
      const matchedAssets: AssetItem[] = [];
      let dueCount = 0;
      const codes = new Set<string>();

      for (const a of assets) {
        if (doesAssetMatchContractor(a.assignedTo, c.companyName)) {
          matchedAssets.push(a);
          if (isAssetPpmDueOrOverdue(a, 30)) {
            dueCount += 1;
          }
          const code = (a.sfg20Code || getSFG20Code(a.assetSystem)).toUpperCase();
          codes.add(code);
        }
      }

      counts[key] = matchedAssets.length;
      linkedMap[key] = matchedAssets;
      dueCounts[key] = dueCount;
      sfgMap.set(key, codes);
    }

    return {
      assetCountByContractorKey: counts,
      linkedAssetsByContractorKey: linkedMap,
      dueCountByContractorKey: dueCounts,
      contractorSfg20CodesByKey: sfgMap,
    };
  }, [contractors, assets]);

  const attendanceByContractorKey = useMemo(() => {
    const currentYear = new Date().getUTCFullYear();
    const map: Record<string, { onSiteNow: number; yearVisits: number }> = {};
    for (const c of contractors) {
      const key = c.companyName.trim().toLowerCase();
      map[key] = { onSiteNow: 0, yearVisits: 0 };
    }
    for (const v of siteVisits) {
      const key = (v.contractorName || '').trim().toLowerCase();
      const target =
        map[key] ||
        (v.contractorId
          ? (() => {
              const found = contractors.find((c) => c.id === v.contractorId);
              return found ? map[found.companyName.trim().toLowerCase()] : undefined;
            })()
          : undefined);
      if (!target) continue;
      if (v.gateStatus === 'on_site') target.onSiteNow += 1;
      const dt = new Date(v.signedInAt);
      if (!Number.isNaN(dt.getTime()) && dt.getUTCFullYear() === currentYear) {
        target.yearVisits += 1;
      }
    }
    return map;
  }, [contractors, siteVisits]);

  // Count of contractors matching each SFG20 discipline
  const sfg20DisciplineCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of SFG20_CODES) {
      const code = item.code.toUpperCase();
      let count = 0;
      for (const c of contractors) {
        const companyKey = c.companyName.trim().toLowerCase();
        const directAssetCodes = contractorSfg20CodesByKey.get(companyKey);
        const hasAssetMatch = Boolean(directAssetCodes && directAssetCodes.has(code));
        const tradeCodes = TRADE_TO_SFG20_CODES[c.tradeCategory] || [];
        const hasTradeMatch = tradeCodes.includes(code);
        const fullProfileText = `${c.companyName} ${c.tradeCategory} ${c.notes || ''}`;
        const hasKeywordMatch = matchKeywordsForSfg20(code, fullProfileText);
        if (hasAssetMatch || hasTradeMatch || hasKeywordMatch) {
          count++;
        }
      }
      counts[code] = count;
    }
    return counts;
  }, [contractors, contractorSfg20CodesByKey]);

  const getContractorAssetCount = (companyName: string) => {
    const key = companyName.trim().toLowerCase();
    if (key in assetCountByContractorKey) {
      return assetCountByContractorKey[key];
    }
    let count = 0;
    for (const a of assets) {
      if (doesAssetMatchContractor(a.assignedTo, companyName)) {
        count += 1;
      }
    }
    return count;
  };

  // KPIs memoized in a single pass
  const totalContractors = contractors.length;
  const { activeCount, suspendedCount, inactiveCount, emergencyCoverageCount } = useMemo(() => {
    let active = 0;
    let suspended = 0;
    let inactive = 0;
    let emergency = 0;
    for (const c of contractors) {
      if (c.status === 'Active') active++;
      else if (c.status === 'Suspended') suspended++;
      else if (c.status === 'Inactive') inactive++;
      if (c.emergencyPhone && c.emergencyPhone.trim().length > 0) emergency++;
    }
    return {
      activeCount: active,
      suspendedCount: suspended,
      inactiveCount: inactive,
      emergencyCoverageCount: emergency,
    };
  }, [contractors]);

  const totalAssignedAssets = useMemo(() => {
    let count = 0;
    for (const c of contractors) {
      count += getContractorAssetCount(c.companyName);
    }
    return count;
  }, [contractors, assetCountByContractorKey, assets]);

  // Unique trades present in the list
  const availableTrades = useMemo(() => {
    const set = new Set<string>();
    contractors.forEach((c) => {
      if (c.tradeCategory) set.add(c.tradeCategory);
    });
    return Array.from(set).sort();
  }, [contractors]);

  // Evaluate primary contract per contractor for table/grid columns and quick expiry filter
  const {
    primaryContractById,
    expiringSoonContractsCount,
    expiredContractsCount,
    expiringOrExpiredCount,
  } = useMemo(() => {
    const map = new Map<string, EvaluatedContractorContract | null>();
    let expiringSoon = 0;
    let expired = 0;

    for (const c of contractors) {
      const evaluated = resolvePrimaryContractorContract(c, {
        warningThresholdDays: expiryThresholdDays,
      });
      map.set(c.id, evaluated);
      if (evaluated?.computedStatus === 'Expiring Soon') expiringSoon += 1;
      else if (evaluated?.computedStatus === 'Expired') expired += 1;
    }

    return {
      primaryContractById: map,
      expiringSoonContractsCount: expiringSoon,
      expiredContractsCount: expired,
      expiringOrExpiredCount: expiringSoon + expired,
    };
  }, [contractors, expiryThresholdDays]);

  // Filtered list with early exit guards
  const filteredContractors = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const tradeLower = selectedTrade.toLowerCase();

    return contractors.filter((c) => {
      // 1. Status filter (O(1))
      if (selectedStatus !== 'all' && c.status !== selectedStatus) return false;

      // 1b. Contract Expiry Status filter
      if (contractExpiryFilter !== 'all') {
        const primary = primaryContractById.get(c.id) || null;
        const st = primary?.computedStatus;
        if (contractExpiryFilter === 'expiring_or_expired') {
          if (st !== 'Expiring Soon' && st !== 'Expired') return false;
        } else if (contractExpiryFilter === 'expiring_soon') {
          if (st !== 'Expiring Soon') return false;
        } else if (contractExpiryFilter === 'expired') {
          if (st !== 'Expired') return false;
        } else if (contractExpiryFilter === 'active') {
          if (st !== 'Active') return false;
        }
      }

      // 2. Emergency phone filter (O(1))
      if (emergencyOnly && (!c.emergencyPhone || !c.emergencyPhone.trim())) return false;

      // 3. Trade category filter (O(1))
      if (selectedTrade !== 'all' && c.tradeCategory.toLowerCase() !== tradeLower) return false;

      // 4. SFG20 Discipline Filter
      if (selectedSfg20Discipline !== 'all') {
        const targetCode = selectedSfg20Discipline.toUpperCase();
        const companyKey = c.companyName.trim().toLowerCase();

        // Direct assigned asset match
        const directAssetCodes = contractorSfg20CodesByKey.get(companyKey);
        const hasAssetMatch = Boolean(directAssetCodes && directAssetCodes.has(targetCode));

        // Direct trade category mapping
        const tradeCodes = TRADE_TO_SFG20_CODES[c.tradeCategory] || [];
        const hasTradeMatch = tradeCodes.includes(targetCode);

        // Descriptive keywords / notes match
        const fullProfileText = `${c.companyName} ${c.tradeCategory} ${c.notes || ''}`;
        const hasKeywordMatch = matchKeywordsForSfg20(targetCode, fullProfileText);

        if (!hasAssetMatch && !hasTradeMatch && !hasKeywordMatch) {
          return false;
        }
      }

      // 5. Text search query (only executed if all other filters match)
      if (q) {
        const matchesSearch =
          c.companyName.toLowerCase().includes(q) ||
          c.tradeCategory.toLowerCase().includes(q) ||
          c.primaryContactName.toLowerCase().includes(q) ||
          c.accountNumber.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.officePhone.toLowerCase().includes(q) ||
          c.emergencyPhone.toLowerCase().includes(q);
        if (!matchesSearch) return false;
      }

      return true;
    });
  }, [
    contractors,
    searchQuery,
    selectedTrade,
    selectedStatus,
    contractExpiryFilter,
    primaryContractById,
    emergencyOnly,
    selectedSfg20Discipline,
    contractorSfg20CodesByKey,
  ]);

  const [visibleLimit, setVisibleLimit] = useState<number>(30);

  useEffect(() => {
    setVisibleLimit(30);
  }, [
    searchQuery,
    selectedTrade,
    selectedStatus,
    contractExpiryFilter,
    emergencyOnly,
    selectedSfg20Discipline,
  ]);

  const visibleContractors = useMemo(
    () => filteredContractors.slice(0, visibleLimit),
    [filteredContractors, visibleLimit]
  );

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Export to Excel (dynamically loads spreadsheet engine on demand)
  const handleExportExcel = async () => {
    const data = filteredContractors.map((c) => {
      const primary = primaryContractById.get(c.id) || null;
      return {
        'Account Number': c.accountNumber,
        'Company Name': c.companyName,
        'Trade / Category': c.tradeCategory,
        'Status': c.status,
        'Primary Contact': c.primaryContactName,
        'Email': c.email,
        'Office Phone': c.officePhone,
        '24/7 Emergency Phone': c.emergencyPhone,
        'SLA Level': c.slaLevel || 'Standard',
        'Assigned Assets Count': getContractorAssetCount(c.companyName),
        'Insurance Expiry': c.insuranceExpiry || 'N/A',
        'Contract Start': primary?.contract.startDate || 'N/A',
        'Contract End': primary?.hasEndDate ? primary.contract.endDate : 'No end date set',
        'Contract Status': primary?.computedStatus || 'None',
        'Address': c.address || 'N/A',
        'Notes': c.notes || '',
      };
    });

    const XLSX = await import('xlsx');
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Contractors');
    XLSX.writeFile(wb, `Estates_CAFM_Contractors_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // Export to CSV
  const handleExportCsv = () => {
    const headers = [
      'Account Number',
      'Company Name',
      'Trade/Category',
      'Status',
      'Primary Contact',
      'Email',
      'Office Phone',
      '24/7 Emergency Phone',
      'SLA Level',
      'Contract Start',
      'Contract End',
      'Contract Status',
      'Assigned Assets Count',
    ];

    const rows = filteredContractors.map((c) => {
      const primary = primaryContractById.get(c.id) || null;
      return [
        `"${c.accountNumber}"`,
        `"${c.companyName.replace(/"/g, '""')}"`,
        `"${c.tradeCategory}"`,
        `"${c.status}"`,
        `"${c.primaryContactName}"`,
        `"${c.email}"`,
        `"${c.officePhone}"`,
        `"${c.emergencyPhone}"`,
        `"${c.slaLevel || 'Standard'}"`,
        `"${primary?.contract.startDate || ''}"`,
        `"${primary?.hasEndDate ? primary.contract.endDate : 'No end date set'}"`,
        `"${primary?.computedStatus || 'None'}"`,
        getContractorAssetCount(c.companyName),
      ];
    });

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Estates_CAFM_Contractors_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Module Overview Header */}
      <div className="bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-800 dark:bg-blue-700 text-white rounded-xl shadow-xs">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-blue-900 dark:text-slate-100">
                  Contractors &amp; Suppliers Register
                </h2>
                <span className="text-[11px] px-2.5 py-0.5 rounded font-black tracking-widest bg-blue-100 dark:bg-blue-950/70 text-blue-900 dark:text-blue-200 uppercase border border-blue-200 dark:border-blue-800">
                  Approved Vendor Network
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                Manage company profiles, trade specialisms, primary contacts, SLAs, and 24/7 out-of-hours emergency escalation hotlines.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              id="emergency-directory-btn"
              type="button"
              onClick={onOpenEmergencyDirectory}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-black tracking-wider text-white bg-red-700 hover:bg-red-800 dark:bg-red-600 dark:hover:bg-red-500 rounded-lg uppercase shadow-xs transition cursor-pointer"
              title="Open 24/7 Out-of-Hours Emergency Directory for on-call Duty Managers"
            >
              <PhoneCall className="w-4 h-4 animate-pulse" />
              <span>24/7 Emergency Lines</span>
            </button>

            <button
              id="import-contractors-btn"
              type="button"
              onClick={onOpenImportContractors}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-black tracking-wider text-blue-900 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/50 border-2 border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 hover:border-blue-600 dark:hover:border-blue-600 rounded-lg uppercase shadow-xs transition cursor-pointer"
              title="Bulk import contractors from Excel (.xlsx, .xls) or CSV"
            >
              <UploadCloud className="w-4 h-4 text-blue-800 dark:text-blue-400 stroke-[2.5]" />
              <span>Import Directory</span>
            </button>

            <button
              id="new-contractor-btn"
              type="button"
              onClick={onOpenNewContractor}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-black tracking-wider text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg uppercase shadow-xs transition cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>New Contractor</span>
            </button>
          </div>
        </div>

        {/* Top Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mt-5 pt-5 border-t-2 border-slate-100 dark:border-slate-800">
          {/* Card 1 */}
          <div className="bg-slate-50 dark:bg-slate-800/60 border-2 border-slate-200 dark:border-slate-700 rounded-xl p-3">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              Total Approved
            </span>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-2xl font-black text-slate-900 dark:text-white">{totalContractors}</span>
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Companies</span>
            </div>
            <span className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold block mt-0.5">
              Across {availableTrades.length} estate trades
            </span>
          </div>

          {/* Card 2 */}
          <div className="bg-emerald-50/70 dark:bg-emerald-950/40 border-2 border-emerald-200 dark:border-emerald-800/80 rounded-xl p-3">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300 block">
              Active Status
            </span>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-2xl font-black text-emerald-950 dark:text-emerald-200">{activeCount}</span>
              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">Approved</span>
            </div>
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400/80 font-semibold block mt-0.5">
              Ready for immediate dispatch
            </span>
          </div>

          {/* Card 3 */}
          <div className="bg-red-50/70 dark:bg-red-950/40 border-2 border-red-200 dark:border-red-800/80 rounded-xl p-3">
            <span className="text-[10px] font-black uppercase tracking-wider text-red-800 dark:text-red-300 block">
              24/7 Emergency Ready
            </span>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-2xl font-black text-red-950 dark:text-red-200">{emergencyCoverageCount}</span>
              <span className="text-[11px] font-bold text-red-700 dark:text-red-400">Hotlines</span>
            </div>
            <span className="text-[10px] text-red-600 dark:text-red-400/80 font-semibold block mt-0.5">
              Out-of-hours coverage verified
            </span>
          </div>

          {/* Card 4 */}
          <div className="bg-amber-50/70 dark:bg-amber-950/40 border-2 border-amber-200 dark:border-amber-800/80 rounded-xl p-3">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 dark:text-amber-300 block">
              Inactive / Suspended
            </span>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-2xl font-black text-amber-950 dark:text-amber-200">{inactiveCount + suspendedCount}</span>
              <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400">Vendors</span>
            </div>
            <span className="text-[10px] text-amber-600 dark:text-amber-400/80 font-semibold block mt-0.5">
              {suspendedCount} suspended on compliance hold
            </span>
          </div>

          {/* Card 5 */}
          <div className="bg-blue-50/70 dark:bg-blue-950/40 border-2 border-blue-200 dark:border-blue-800/80 rounded-xl p-3 col-span-2 sm:col-span-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-800 dark:text-blue-300 block">
              Maintained Assets
            </span>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-2xl font-black text-blue-950 dark:text-blue-200">{totalAssignedAssets}</span>
              <span className="text-[11px] font-bold text-blue-700 dark:text-blue-400">CAFM Items</span>
            </div>
            <span className="text-[10px] text-blue-600 dark:text-blue-400/80 font-semibold block mt-0.5">
              Assigned across contracts
            </span>
          </div>
        </div>
      </div>

      {/* Filter and Controls Toolbar */}
      <div className="bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
            {/* Search Box */}
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-2.5 pointer-events-none" />
              <input
                id="contractor-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search company, contact name, trade, phone, or account number..."
                className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-800 focus:border-blue-700 dark:focus:border-blue-500 outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2.5 text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 font-bold"
                >
                  ✕
                </button>
              )}
            </div>

            {/* SFG20 Discipline Drop Down Menu - To the right of search input */}
            <div className="relative sm:w-64 md:w-72 shrink-0">
              <select
                id="contractor-sfg20-discipline-select"
                value={selectedSfg20Discipline}
                onChange={(e) => setSelectedSfg20Discipline(e.target.value)}
                title={
                  selectedSfg20Discipline !== 'all'
                    ? `SFG20 Discipline Filter: ${selectedSfg20Discipline}`
                    : 'Filter contractors by SFG20 Discipline'
                }
                className={`w-full py-2 pl-3 pr-8 bg-slate-50 dark:bg-slate-800 border-2 rounded-lg text-xs font-bold uppercase transition-colors outline-none cursor-pointer truncate ${
                  selectedSfg20Discipline !== 'all'
                    ? 'border-blue-700 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/60 text-blue-950 dark:text-blue-200 ring-1 ring-blue-700/20 dark:ring-blue-500/20'
                    : 'border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:border-blue-700 dark:focus:border-blue-500 focus:bg-white dark:focus:bg-slate-800'
                }`}
              >
                <option value="all">ALL SFG20 DISCIPLINES ({SFG20_CODES.length})</option>
                {SFG20_CODES.map((item) => (
                  <option key={item.code} value={item.code} title={`${item.code} — ${item.meaning}`}>
                    {item.code} — {item.meaning.toUpperCase()} ({sfg20DisciplineCounts[item.code] || 0})
                  </option>
                ))}
              </select>
              {selectedSfg20Discipline !== 'all' && (
                <button
                  type="button"
                  id="clear-contractor-sfg20-discipline-btn"
                  onClick={() => setSelectedSfg20Discipline('all')}
                  className="absolute right-2.5 top-2 text-[11px] font-black text-blue-700 dark:text-blue-400 hover:text-red-700 dark:hover:text-red-400"
                  title="Clear SFG20 Discipline filter"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          {/* Controls Right */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Layout Toggle */}
            <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-lg flex items-center border-2 border-slate-200 dark:border-slate-700 text-xs">
              <button
                id="view-grid-btn"
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded transition cursor-pointer ${
                  viewMode === 'grid' ? 'bg-blue-800 dark:bg-blue-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Card Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                id="view-table-layout-btn"
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded transition cursor-pointer ${
                  viewMode === 'table' ? 'bg-blue-800 dark:bg-blue-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Tabular Data View"
              >
                <TableIcon className="w-4 h-4" />
              </button>
            </div>

            {/* Export & Import Dropdown / Buttons */}
            <button
              id="toolbar-import-contractors-btn"
              type="button"
              onClick={onOpenImportContractors}
              className="p-2 rounded-lg border-2 border-slate-200 dark:border-slate-700 hover:border-blue-600 dark:hover:border-blue-500 text-slate-700 dark:text-slate-200 hover:text-blue-900 dark:hover:text-blue-300 bg-white dark:bg-slate-800 transition cursor-pointer"
              title="Import Contractors from Excel (.xlsx) or CSV"
            >
              <UploadCloud className="w-4 h-4 text-blue-800 dark:text-blue-400" />
            </button>

            <button
              id="export-contractors-excel-btn"
              type="button"
              onClick={handleExportExcel}
              className="p-2 rounded-lg border-2 border-slate-200 dark:border-slate-700 hover:border-emerald-500 text-slate-700 dark:text-slate-200 hover:text-emerald-800 dark:hover:text-emerald-300 bg-white dark:bg-slate-800 transition cursor-pointer"
              title="Export Contractors to Excel (.xlsx)"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            </button>

            <button
              id="export-contractors-csv-btn"
              type="button"
              onClick={handleExportCsv}
              className="p-2 rounded-lg border-2 border-slate-200 dark:border-slate-700 hover:border-blue-500 text-slate-700 dark:text-slate-200 hover:text-blue-800 dark:hover:text-blue-300 bg-white dark:bg-slate-800 transition cursor-pointer"
              title="Export Contractors to CSV (.csv)"
            >
              <FileText className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            </button>
          </div>
        </div>

        {/* Trade & Status Pills Filter */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mr-1 flex items-center gap-1">
            <Filter className="w-3 h-3" />
            Trade:
          </span>

          <button
            type="button"
            onClick={() => setSelectedTrade('all')}
            className={`px-2.5 py-1 rounded text-xs font-bold uppercase transition cursor-pointer ${
              selectedTrade === 'all'
                ? 'bg-blue-800 dark:bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            All Trades ({contractors.length})
          </button>

          {availableTrades.map((t) => {
            const count = contractors.filter((c) => c.tradeCategory.toLowerCase() === t.toLowerCase()).length;
            const isSelected = selectedTrade.toLowerCase() === t.toLowerCase();
            return (
              <button
                key={t}
                type="button"
                onClick={() => setSelectedTrade(isSelected ? 'all' : t)}
                className={`px-2.5 py-1 rounded text-xs font-bold uppercase transition cursor-pointer ${
                  isSelected
                    ? 'bg-blue-800 dark:bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {t} ({count})
              </button>
            );
          })}

          <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1 hidden sm:block" />

          {/* Status Pills */}
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mr-1">
            Status:
          </span>
          {(['all', 'Active', 'Inactive', 'Suspended'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setSelectedStatus(st)}
              className={`px-2.5 py-1 rounded text-xs font-bold uppercase transition cursor-pointer ${
                selectedStatus === st
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {st === 'all' ? 'All Status' : st}
            </button>
          ))}

          <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1 hidden sm:block" />

          {/* Contract Expiry Quick Filter Pill + Configurable Threshold */}
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mr-1 flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            Contracts:
          </span>
          <button
            id="filter-contracts-expiring-expired-btn"
            type="button"
            onClick={() =>
              setContractExpiryFilter((prev) =>
                prev === 'expiring_or_expired' ? 'all' : 'expiring_or_expired'
              )
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-bold transition cursor-pointer border ${
              contractExpiryFilter === 'expiring_or_expired'
                ? 'bg-amber-600 text-white border-amber-700 shadow-xs'
                : expiringOrExpiredCount > 0
                ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/60'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
            title={`Show contractors with expired contracts (${expiredContractsCount}) or expiring within ${expiryThresholdDays} days (${expiringSoonContractsCount})`}
          >
            {expiringOrExpiredCount > 0 && (
              <AlertTriangle
                className={`w-3 h-3 ${
                  contractExpiryFilter === 'expiring_or_expired'
                    ? 'text-white'
                    : expiredContractsCount > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              />
            )}
            <span>Expiring / Expired ({expiringOrExpiredCount})</span>
          </button>

          <select
            id="contract-expiry-threshold-select"
            value={expiryThresholdDays}
            onChange={(e) => setExpiryThresholdDays(Number(e.target.value))}
            aria-label="Contract expiry warning window"
            title="Warning threshold for Expiring Soon contracts"
            className="px-2 py-1 rounded text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 outline-none cursor-pointer"
          >
            {CONTRACT_EXPIRY_THRESHOLD_OPTIONS.map((days) => (
              <option key={days} value={days}>
                Warn ≤ {days}d
              </option>
            ))}
          </select>

          {(searchQuery ||
            selectedSfg20Discipline !== 'all' ||
            selectedTrade !== 'all' ||
            selectedStatus !== 'all' ||
            contractExpiryFilter !== 'all' ||
            emergencyOnly) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedSfg20Discipline('all');
                setSelectedTrade('all');
                setSelectedStatus('all');
                setContractExpiryFilter('all');
                setEmergencyOnly(false);
              }}
              className="ml-auto text-xs text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 font-bold uppercase underline cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Main List Rendering */}
      {filteredContractors.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center space-y-3">
          <Building2 className="w-10 h-10 text-slate-400 dark:text-slate-500 mx-auto" />
          <h3 className="text-base font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide">
            No Contractors Found
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            No approved contractors or suppliers match your active search, SFG20 discipline, or trade filters. Try adjusting your filters or click below to register a new vendor.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenNewContractor}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-800 hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-500 text-white rounded-lg text-xs font-black uppercase tracking-wider transition cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>Add New Contractor</span>
            </button>

            <button
              type="button"
              onClick={onOpenImportContractors}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-900 dark:text-blue-200 border-2 border-blue-300 dark:border-blue-800 rounded-lg text-xs font-black uppercase tracking-wider transition cursor-pointer shadow-2xs"
            >
              <UploadCloud className="w-4 h-4 text-blue-800 dark:text-blue-400" />
              <span>Import Directory</span>
            </button>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        /* CARD GRID VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleContractors.map((c) => {
            const assetCount = getContractorAssetCount(c.companyName);
            const isSuspended = c.status === 'Suspended';
            const isInactive = c.status === 'Inactive';

            return (
              <div
                key={c.id}
                id={`contractor-card-${c.id}`}
                className={`bg-white dark:bg-slate-900 border-2 rounded-xl p-5 shadow-xs flex flex-col justify-between transition-all hover:shadow-md ${
                  isSuspended
                    ? 'border-amber-300 dark:border-amber-800/80 bg-amber-50/20 dark:bg-amber-950/20'
                    : isInactive
                    ? 'border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/60 opacity-80'
                    : 'border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600'
                }`}
              >
                <div className="space-y-4">
                  {/* Top Bar: Company Name & Status */}
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950/70 text-blue-900 dark:text-blue-200 border border-blue-200 dark:border-blue-800 inline-block">
                            {c.tradeCategory}
                          </span>
                          {(() => {
                            const att = attendanceByContractorKey[c.companyName.trim().toLowerCase()];
                            if (!att || (att.onSiteNow === 0 && att.yearVisits === 0)) return null;
                            return (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenContractorAttendanceLog?.(c);
                                }}
                                title="View monthly & yearly on-site sign-in log and linked PO spend"
                                className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border transition-colors cursor-pointer ${
                                  att.onSiteNow > 0
                                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100'
                                    : 'bg-[#F8F9FA] dark:bg-slate-800 text-[#111827] dark:text-slate-200 border-[#E5E7EB] dark:border-slate-700 hover:border-slate-400'
                                }`}
                              >
                                {att.onSiteNow > 0 && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                )}
                                <span>
                                  {att.onSiteNow > 0
                                    ? `On Site Now (${att.yearVisits} YTD)`
                                    : `${att.yearVisits} ${att.yearVisits === 1 ? 'visit' : 'visits'} YTD`}
                                </span>
                              </button>
                            );
                          })()}
                          {selectedSfg20Discipline !== 'all' && (
                            <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/70 text-amber-950 dark:text-amber-200 border border-amber-300 dark:border-amber-800 inline-flex items-center gap-1">
                              <span>SFG20: {selectedSfg20Discipline}</span>
                            </span>
                          )}
                        </div>
                        <h3 
                          onClick={() => onViewContractorDetails ? onViewContractorDetails(c) : onEditContractor(c)}
                          className="text-sm sm:text-base font-black uppercase tracking-tight text-slate-900 dark:text-slate-100 leading-snug cursor-pointer hover:text-blue-800 dark:hover:text-blue-400 transition"
                          title="Click to view full contractor information"
                        >
                          {c.companyName}
                        </h3>
                      </div>

                      {/* Status Selector Badge */}
                      <div className="relative group">
                        <select
                          id={`status-select-${c.id}`}
                          value={c.status}
                          onChange={(e) => onStatusChange(c.id, e.target.value as ContractorStatus)}
                          className={`text-[10px] font-black uppercase px-2 py-1 rounded-md border appearance-none pr-5 cursor-pointer outline-none transition ${
                            c.status === 'Active'
                              ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-950 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                              : c.status === 'Suspended'
                              ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-950 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                          }`}
                          title="Click to toggle status (Active / Inactive / Suspended)"
                        >
                          <option value="Active">Active</option>
                          <option value="Inactive">Inactive</option>
                          <option value="Suspended">Suspended</option>
                        </select>
                        <span className="absolute right-1.5 top-1.5 pointer-events-none text-[8px] text-slate-600 dark:text-slate-300 font-bold">
                          ▼
                        </span>
                      </div>
                    </div>

                    {/* Account Number Pill with Copy */}
                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">Account:</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(c.id, c.accountNumber)}
                        className="inline-flex items-center gap-1 font-mono text-xs font-black text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 transition cursor-pointer"
                        title="Click to copy account number"
                      >
                        <Hash className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                        <span>{c.accountNumber}</span>
                        {copiedId === c.id ? (
                          <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400 stroke-[3]" />
                        ) : (
                          <Copy className="w-3 h-3 text-slate-400 dark:text-slate-500" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Contact Information Box */}
                  <div className="bg-slate-50 dark:bg-slate-800/60 border-2 border-slate-100 dark:border-slate-700/80 rounded-lg p-3 space-y-2 text-xs">
                    {/* Primary Contact */}
                    <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200">
                      <User className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                      <span className="font-bold">{c.primaryContactName}</span>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-semibold">(Primary Contact)</span>
                    </div>

                    {/* Email */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 truncate">
                        <Mail className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                        <a
                          href={sanitizeMailtoHref(c.email)}
                          className="font-medium hover:text-blue-800 dark:hover:text-blue-400 hover:underline truncate"
                          title={`Email ${c.email}`}
                        >
                          {c.email}
                        </a>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(`email-${c.id}`, c.email)}
                        className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0 cursor-pointer"
                        title="Copy email"
                      >
                        {copiedId === `email-${c.id}` ? (
                          <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>

                    {/* Office Phone */}
                    <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                      <Phone className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                      <a
                        href={sanitizePhoneHref(c.officePhone)}
                        className="font-mono font-bold hover:text-blue-800 dark:hover:text-blue-400 hover:underline"
                        title="Call office phone"
                      >
                        {c.officePhone}
                      </a>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-semibold">(Office)</span>
                    </div>

                    {/* 24/7 Out-of-Hours Emergency Hotline */}
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                      <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/70 rounded-md p-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <PhoneCall className="w-4 h-4 text-red-600 dark:text-red-400 animate-pulse shrink-0" />
                          <div>
                            <span className="text-[9px] font-black uppercase tracking-wider text-red-800 dark:text-red-300 block">
                              24/7 Emergency Line
                            </span>
                            <a
                              href={sanitizePhoneHref(c.emergencyPhone)}
                              className="font-mono text-xs font-black text-red-950 dark:text-red-200 hover:underline"
                              title="Direct call out-of-hours line"
                            >
                              {c.emergencyPhone}
                            </a>
                          </div>
                        </div>

                        <a
                          id={`quick-call-btn-${c.id}`}
                          href={sanitizePhoneHref(c.emergencyPhone)}
                          className="px-2.5 py-1 bg-red-700 hover:bg-red-800 dark:bg-red-600 dark:hover:bg-red-500 text-white text-[10px] font-black uppercase rounded shadow-2xs transition active:scale-95"
                        >
                          Call
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Metadata: Contract Period & Status, SLA, Insurance */}
                  {(() => {
                    const primaryContract = primaryContractById.get(c.id) || null;
                    const cStatus = primaryContract?.computedStatus;
                    const isExpired = cStatus === 'Expired';
                    const isExpiringSoon = cStatus === 'Expiring Soon';
                    return (
                      <div className="space-y-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                          <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 shrink-0">
                            <Calendar className="w-3 h-3" />
                            <span>Contract:</span>
                          </span>
                          <div className="flex items-center gap-1.5 min-w-0 justify-end">
                            <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300 truncate">
                              {renderContractPeriodLabel(primaryContract)}
                            </span>
                            {primaryContract && (
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border shrink-0 ${
                                  isExpired
                                    ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                                    : isExpiringSoon
                                    ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                {cStatus}
                              </span>
                            )}
                          </div>
                        </div>
                        {c.slaLevel && (
                          <div className="flex items-center justify-between">
                            <span>SLA Framework:</span>
                            <span className="font-bold text-blue-900 dark:text-blue-300">{c.slaLevel}</span>
                          </div>
                        )}
                        {c.insuranceExpiry && (
                          <div className="flex items-center justify-between">
                            <span>Public Liability Exp:</span>
                            <span className="font-mono text-slate-700 dark:text-slate-300">{c.insuranceExpiry}</span>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Footer Actions */}
                <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  {/* Linked Assets Pill / Button */}
                  <button
                    type="button"
                    onClick={() => onViewContractorAssets(c.companyName)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-tight transition cursor-pointer ${
                      assetCount > 0
                        ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                    title={`Filter asset register for equipment assigned to ${c.companyName}`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>{assetCount} {assetCount === 1 ? 'Asset' : 'Assets'}</span>
                    <ArrowRight className="w-3 h-3 ml-0.5 opacity-70" />
                  </button>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {onCompleteContractorPpms && assetCount > 0 && (() => {
                      const cKey = c.companyName.trim().toLowerCase();
                      const linked = linkedAssetsByContractorKey[cKey] || [];
                      const dueCount = dueCountByContractorKey[cKey] || 0;
                      return (
                        <button
                          id={`complete-contractor-ppm-btn-${c.id}`}
                          type="button"
                          onClick={() => onCompleteContractorPpms(c, linked)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition cursor-pointer shadow-2xs whitespace-nowrap"
                          title={`Mark PPMs done for ${c.companyName} (${dueCount > 0 ? `${dueCount} due/overdue` : `${assetCount} linked`})`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{dueCount > 0 ? `PPM Done (${dueCount})` : 'PPM Done'}</span>
                        </button>
                      );
                    })()}
                    <button
                      id={`view-info-btn-${c.id}`}
                      type="button"
                      onClick={() => onViewContractorDetails ? onViewContractorDetails(c) : onEditContractor(c)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-blue-900 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 transition cursor-pointer"
                      title="View full contractor information passport"
                    >
                      <Info className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                      <span>Info</span>
                    </button>
                    <button
                      id={`edit-contractor-btn-${c.id}`}
                      type="button"
                      onClick={() => onEditContractor(c)}
                      className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-blue-800 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/60 border border-slate-200 dark:border-slate-700 transition cursor-pointer"
                      title="Edit contractor profile"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      id={`delete-contractor-btn-${c.id}`}
                      type="button"
                      onClick={() => onDeleteContractor(c)}
                      className="p-1.5 rounded-lg text-slate-400 dark:text-slate-500 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 border border-slate-200 dark:border-slate-700 transition cursor-pointer"
                      title="Delete contractor"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* COMPACT TABULAR VIEW */
        <div className="bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800/80 border-b-2 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-black uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Company Name &amp; Trade</th>
                  <th className="py-3 px-3">Contract Period</th>
                  <th className="py-3 px-3">Contract Status</th>
                  <th className="py-3 px-3">Primary Contact</th>
                  <th className="py-3 px-3">24/7 Emergency</th>
                  <th className="py-3 px-2.5 text-center">Assets</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium text-slate-800 dark:text-slate-200">
                {visibleContractors.map((c) => {
                  const assetCount = getContractorAssetCount(c.companyName);
                  const primaryContract = primaryContractById.get(c.id) || null;
                  const cStatus = primaryContract?.computedStatus;

                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/60 transition-colors duration-100"
                    >
                      {/* Status */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                          c.status === 'Active'
                            ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                            : c.status === 'Suspended'
                            ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700'
                        }`}>
                          {c.status}
                        </span>
                      </td>

                      {/* Company Name & Trade */}
                      <td className="py-3 px-3 max-w-[230px]">
                        <button
                          type="button"
                          onClick={() => onViewContractorDetails ? onViewContractorDetails(c) : onEditContractor(c)}
                          className="font-black text-slate-900 dark:text-slate-100 uppercase text-left hover:text-blue-800 dark:hover:text-blue-400 transition cursor-pointer flex items-center gap-1.5 group max-w-full"
                          title="Click to view full contractor information"
                        >
                          <span className="truncate">{c.companyName}</span>
                          <Info className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 opacity-0 group-hover:opacity-100 transition shrink-0" />
                        </button>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <span className="text-[10px] font-bold text-blue-800 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.2 rounded border border-blue-200 dark:border-blue-800 inline-block">
                            {c.tradeCategory}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            {c.accountNumber}
                          </span>
                          {selectedSfg20Discipline !== 'all' && (
                            <span className="text-[9px] font-black text-amber-950 dark:text-amber-200 bg-amber-100 dark:bg-amber-950/60 px-1.5 py-0.2 rounded border border-amber-300 dark:border-amber-800 inline-block">
                              SFG20: {selectedSfg20Discipline}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Contract Period */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-mono text-[11px] text-slate-700 dark:text-slate-200">
                          {renderContractPeriodLabel(primaryContract)}
                        </div>
                        {primaryContract?.hasEndDate && primaryContract.daysRemaining !== null && (
                          <div
                            className={`text-[10px] font-medium mt-0.5 ${
                              cStatus === 'Expired'
                                ? 'text-rose-700 dark:text-rose-400'
                                : cStatus === 'Expiring Soon'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {primaryContract.daysRemaining < 0
                              ? `${primaryContract.daysOverdue}d overdue`
                              : primaryContract.daysRemaining === 0
                              ? 'Expires today'
                              : `${primaryContract.daysRemaining}d remaining`}
                          </div>
                        )}
                      </td>

                      {/* Contract Status (Exception-Only Colour) */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        {primaryContract ? (
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                              cStatus === 'Expired'
                                ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                                : cStatus === 'Expiring Soon'
                                ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                cStatus === 'Expired'
                                  ? 'bg-rose-600'
                                  : cStatus === 'Expiring Soon'
                                  ? 'bg-amber-500'
                                  : 'bg-slate-400'
                              }`}
                            />
                            <span>{cStatus}</span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400 dark:text-slate-500">
                            Not set
                          </span>
                        )}
                      </td>

                      {/* Primary Contact */}
                      <td className="py-3 px-3 whitespace-nowrap max-w-[175px]">
                        <div className="flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                          <span className="font-bold text-slate-900 dark:text-slate-100 truncate">{c.primaryContactName}</span>
                        </div>
                        <a
                          href={sanitizeMailtoHref(c.email)}
                          className="text-[11px] text-slate-500 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 hover:underline truncate block max-w-40"
                        >
                          {c.email}
                        </a>
                      </td>

                      {/* 24/7 Emergency Line */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <a
                          href={sanitizePhoneHref(c.emergencyPhone)}
                          className="inline-flex items-center gap-1 font-mono text-[11px] font-black text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/50 px-2 py-1 rounded border border-red-200 dark:border-red-900/70 transition"
                        >
                          <PhoneCall className="w-3 h-3 text-red-600 dark:text-red-400 shrink-0" />
                          <span>{c.emergencyPhone}</span>
                        </a>
                      </td>

                      {/* Assets Count */}
                      <td className="py-3 px-2.5 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onViewContractorAssets(c.companyName)}
                          className={`px-2.5 py-1 rounded-md text-xs font-black uppercase transition cursor-pointer ${
                            assetCount > 0
                              ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                          title={`View ${assetCount} assets maintained by this company`}
                        >
                          {assetCount}
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {onCompleteContractorPpms && assetCount > 0 && (() => {
                            const cKey = c.companyName.trim().toLowerCase();
                            const linked = linkedAssetsByContractorKey[cKey] || [];
                            const dueCount = dueCountByContractorKey[cKey] || 0;
                            return (
                              <button
                                type="button"
                                onClick={() => onCompleteContractorPpms(c, linked)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 transition cursor-pointer whitespace-nowrap"
                                title={`Mark PPMs done for ${c.companyName}`}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                <span>{dueCount > 0 ? `Done (${dueCount})` : 'PPM Done'}</span>
                              </button>
                            );
                          })()}
                          <button
                            type="button"
                            onClick={() => onViewContractorDetails ? onViewContractorDetails(c) : onEditContractor(c)}
                            className="p-1.5 rounded hover:bg-blue-100 dark:hover:bg-blue-950/60 text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 transition cursor-pointer"
                            title="View contractor information passport"
                          >
                            <Info className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditContractor(c)}
                            className="p-1.5 rounded hover:bg-blue-50 dark:hover:bg-blue-950/60 text-slate-600 dark:text-slate-300 hover:text-blue-800 dark:hover:text-blue-300 transition cursor-pointer"
                            title="Edit contractor profile"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteContractor(c)}
                            className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/50 text-slate-400 dark:text-slate-500 hover:text-red-700 dark:hover:text-red-400 transition cursor-pointer"
                            title="Delete contractor"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {filteredContractors.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <LoadMoreBar
            shownCount={visibleContractors.length}
            totalCount={filteredContractors.length}
            itemLabel="contractors"
            stepSize={30}
            onLoadMore={() => setVisibleLimit((prev) => prev + 30)}
            onShowAll={() => setVisibleLimit(filteredContractors.length)}
          />
        </div>
      )}
    </div>
  );
});

ContractorsView.displayName = 'ContractorsView';
