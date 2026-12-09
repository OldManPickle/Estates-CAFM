import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AssetItem, PPMGroupCategory, PPMTaskRecord, SFG20Tier } from '../types';
import { PPM_CATEGORY_CONFIGS } from '../utils/ppmScheduler';
import {
  X,
  Search,
  Filter,
  Calendar,
  Clock,
  MapPin,
  Building2,
  ShieldCheck,
  Flame,
  Snowflake,
  Wind,
  Droplets,
  ArrowUpRight,
  Zap,
  UtensilsCrossed,
  LifeBuoy,
  Lock,
  Cpu,
  Building,
  Download,
  ExternalLink,
  Layers,
  CalendarDays,
  Table as TableIcon,
  AlertTriangle,
  FileSpreadsheet,
} from 'lucide-react';

interface MonthTasksModalProps {
  isOpen: boolean;
  onClose: () => void;
  monthName: string;
  monthNum: number;
  year: number;
  tasks: PPMTaskRecord[];
  assets: AssetItem[];
  onEditAsset: (asset: AssetItem) => void;
}

type ModalViewType = 'categories' | 'weeks' | 'table';

export const MonthTasksModal: React.FC<MonthTasksModalProps> = ({
  isOpen,
  onClose,
  monthName,
  monthNum,
  year,
  tasks,
  assets,
  onEditAsset,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedTier, setSelectedTier] = useState<string>('all');
  const [selectedWeek, setSelectedWeek] = useState<string>('all');
  const [viewType, setViewType] = useState<ModalViewType>('categories');

  // Fast asset lookup map
  const assetMap = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets]);

  // Prevent background scrolling when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.classList.add('modal-open');
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.classList.remove('modal-open');
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen]);

  // Handle escape key to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Reset filters when month changes
  useEffect(() => {
    setSearchTerm('');
    setSelectedCategory('all');
    setSelectedTier('all');
    setSelectedWeek('all');
  }, [monthNum, year]);

  // Summary counts for this month
  const stats = useMemo(() => {
    let statutory = 0;
    let mandatory = 0;
    let discretionary = 0;
    let majorOverhauls = 0;
    let totalHours = 0;

    tasks.forEach((t) => {
      if (t.sfg20_tier === 'Statutory') statutory++;
      else if (t.sfg20_tier === 'Mandatory') mandatory++;
      else discretionary++;

      if (t.is_major_annual) majorOverhauls++;
      totalHours += t.estimated_hours || 2;
    });

    const uniqueCategories = Array.from(new Set(tasks.map((t) => t.group_category))).sort();
    const uniqueWeeks = Array.from(new Set(tasks.map((t) => t.scheduled_week_num))).sort(
      (a: number, b: number) => a - b
    );

    return {
      total: tasks.length,
      statutory,
      mandatory,
      discretionary,
      majorOverhauls,
      totalHours,
      categories: uniqueCategories,
      weeks: uniqueWeeks,
    };
  }, [tasks]);

  // Filter tasks inside the modal
  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      if (selectedCategory !== 'all' && task.group_category !== selectedCategory) {
        return false;
      }
      if (selectedTier !== 'all' && task.sfg20_tier !== selectedTier) {
        return false;
      }
      if (selectedWeek !== 'all' && task.scheduled_week_num.toString() !== selectedWeek) {
        return false;
      }
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matches =
          task.asset_code.toLowerCase().includes(q) ||
          task.asset_description.toLowerCase().includes(q) ||
          task.building.toLowerCase().includes(q) ||
          task.location.toLowerCase().includes(q) ||
          task.asset_type.toLowerCase().includes(q) ||
          (task.assigned_to || '').toLowerCase().includes(q) ||
          (task.sfg20_code || '').toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [tasks, selectedCategory, selectedTier, selectedWeek, searchTerm]);

  // Group filtered tasks by category
  const tasksByCategory = useMemo(() => {
    const map = new Map<string, PPMTaskRecord[]>();
    filteredTasks.forEach((t) => {
      const cat = t.group_category;
      if (!map.has(cat)) {
        map.set(cat, []);
      }
      map.get(cat)!.push(t);
    });
    return map;
  }, [filteredTasks]);

  // Group filtered tasks by week
  const tasksByWeek = useMemo(() => {
    const map = new Map<number, PPMTaskRecord[]>();
    filteredTasks.forEach((t) => {
      const w = t.scheduled_week_num;
      if (!map.has(w)) {
        map.set(w, []);
      }
      map.get(w)!.push(t);
    });
    return map;
  }, [filteredTasks]);

  const getTierBadgeColor = (tier: SFG20Tier) => {
    switch (tier) {
      case 'Statutory':
        return 'bg-red-600 text-white';
      case 'Mandatory':
        return 'bg-amber-600 text-white';
      case 'Discretionary':
      default:
        return 'bg-blue-600 text-white';
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'Heating & Boilers':
        return <Flame className="w-4 h-4 text-orange-600 shrink-0" />;
      case 'Chillers & Cooling':
        return <Snowflake className="w-4 h-4 text-sky-600 shrink-0" />;
      case 'Life Safety & Compliance':
        return <ShieldCheck className="w-4 h-4 text-red-600 shrink-0" />;
      case 'Ventilation & Air Handling':
        return <Wind className="w-4 h-4 text-emerald-600 shrink-0" />;
      case 'Water Hygiene & L8':
        return <Droplets className="w-4 h-4 text-cyan-600 shrink-0" />;
      case 'Vertical Transportation (LOLER)':
        return <ArrowUpRight className="w-4 h-4 text-violet-600 shrink-0" />;
      case 'Electrical & Distribution':
        return <Zap className="w-4 h-4 text-amber-600 shrink-0" />;
      case 'Commercial Catering & Gas':
        return <UtensilsCrossed className="w-4 h-4 text-orange-700 shrink-0" />;
      case 'Roof Safety & Fall Arrest':
        return <LifeBuoy className="w-4 h-4 text-slate-700 shrink-0" />;
      case 'Security & Access Control':
        return <Lock className="w-4 h-4 text-indigo-600 shrink-0" />;
      case 'BMS & Controls':
        return <Cpu className="w-4 h-4 text-teal-600 shrink-0" />;
      case 'Building Fabric & Estates':
      default:
        return <Building className="w-4 h-4 text-slate-600 shrink-0" />;
    }
  };

  // Export current modal's tasks as CSV
  const handleExportMonthCsv = () => {
    const headers = [
      'Task ID',
      'Asset Code',
      'Asset Description',
      'Group Category',
      'Asset Type',
      'SFG20 Tier',
      'SFG20 Code',
      'BSRIA Risk',
      'Frequency',
      'Scheduled Month',
      'Scheduled Week',
      'Target Date',
      'Building',
      'Location',
      'Assigned Contractor',
      'Estimated Hours',
      'Major Annual Overhaul',
      'Permit Required',
    ];

    const rows = filteredTasks.map((t) => [
      t.id,
      `"${t.asset_code.replace(/"/g, '""')}"`,
      `"${t.asset_description.replace(/"/g, '""')}"`,
      `"${t.group_category.replace(/"/g, '""')}"`,
      `"${t.asset_type.replace(/"/g, '""')}"`,
      t.sfg20_tier,
      t.sfg20_code || '',
      t.bsria_risk,
      t.task_frequency,
      t.scheduled_month,
      t.scheduled_week_num,
      t.target_date,
      `"${t.building.replace(/"/g, '""')}"`,
      `"${t.location.replace(/"/g, '""')}"`,
      `"${(t.assigned_to || '').replace(/"/g, '""')}"`,
      t.estimated_hours || '',
      t.is_major_annual ? 'YES' : 'NO',
      `"${(t.permit_required || '').replace(/"/g, '""')}"`,
    ]);

    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Goodenough_College_PPM_${monthName}_${year}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border-2 border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Modal Header */}
        <div className="bg-slate-900 text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-slate-800 shrink-0">
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-2.5 bg-blue-600/30 border border-blue-400/40 rounded-xl text-blue-400">
              <CalendarDays className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-black uppercase tracking-tight text-white flex items-center gap-2">
                  <span>{monthName} {year}</span>
                  <span className="text-xs bg-blue-500/20 text-blue-300 font-mono font-bold px-2 py-0.5 rounded border border-blue-400/30">
                    Month {monthNum}
                  </span>
                </h2>
                <span className="text-xs text-slate-400 font-bold uppercase tracking-wider hidden sm:inline">
                  • Planned Maintenance Schedule
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium mt-0.5">
                Detailed register of all batched assets and compliance work orders for this period.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center">
            <button
              type="button"
              onClick={handleExportMonthCsv}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-lg text-xs font-black uppercase tracking-wider flex items-center gap-1.5 border border-slate-700 transition cursor-pointer"
              title="Download CSV for this month"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-900/60 text-slate-400 hover:text-white transition cursor-pointer border border-slate-700"
              title="Close modal (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 2. Month KPI Summary Bar */}
        <div className="bg-slate-100 border-b border-slate-200 px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap font-bold">
            <span className="text-slate-800 font-black uppercase flex items-center gap-1">
              <span className="font-mono text-sm text-blue-900">{stats.total}</span> Total Tasks
            </span>
            <span className="text-slate-300">•</span>
            <span className="px-2 py-0.5 rounded-md bg-red-100 text-red-800 border border-red-200 text-[11px] font-black uppercase">
              {stats.statutory} Statutory
            </span>
            <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-black uppercase">
              {stats.mandatory} Mandatory
            </span>
            {stats.majorOverhauls > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-orange-100 text-orange-900 border border-orange-300 text-[11px] font-black uppercase flex items-center gap-1">
                <span>★ {stats.majorOverhauls} Major Overhaul</span>
              </span>
            )}
            <span className="text-slate-300 hidden sm:inline">•</span>
            <span className="text-slate-600 font-mono text-[11px] flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              ~{stats.totalHours} Est. Hours
            </span>
          </div>

          {/* View Mode Toggle Buttons */}
          <div className="flex items-center bg-white p-0.5 rounded-lg border border-slate-200 text-xs font-black uppercase">
            <button
              type="button"
              onClick={() => setViewType('categories')}
              className={`px-2.5 py-1 rounded flex items-center gap-1 transition cursor-pointer text-[11px] ${
                viewType === 'categories'
                  ? 'bg-blue-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Organized by Trade & Category"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>By Category</span>
            </button>
            <button
              type="button"
              onClick={() => setViewType('weeks')}
              className={`px-2.5 py-1 rounded flex items-center gap-1 transition cursor-pointer text-[11px] ${
                viewType === 'weeks'
                  ? 'bg-blue-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Organized by Week"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>By Week</span>
            </button>
            <button
              type="button"
              onClick={() => setViewType('table')}
              className={`px-2.5 py-1 rounded flex items-center gap-1 transition cursor-pointer text-[11px] ${
                viewType === 'table'
                  ? 'bg-blue-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Dense Table View"
            >
              <TableIcon className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
          </div>
        </div>

        {/* 3. Toolbar & Internal Filter Controls */}
        <div className="p-3 sm:p-4 bg-white border-b border-slate-200 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 shrink-0">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by code, description, room, building, or contractor..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:border-blue-700 outline-none"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-black text-slate-400 hover:text-slate-700"
              >
                ×
              </button>
            )}
          </div>

          {/* Filter Dropdowns */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            {/* Category Filter */}
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 outline-none focus:border-blue-700"
            >
              <option value="all">All Disciplines ({stats.categories.length})</option>
              {stats.categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            {/* Tier Filter */}
            <select
              value={selectedTier}
              onChange={(e) => setSelectedTier(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 outline-none focus:border-blue-700"
            >
              <option value="all">All Tiers</option>
              <option value="Statutory">Statutory</option>
              <option value="Mandatory">Mandatory</option>
              <option value="Discretionary">Discretionary</option>
            </select>

            {/* Week Filter */}
            {stats.weeks.length > 1 && (
              <select
                value={selectedWeek}
                onChange={(e) => setSelectedWeek(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 outline-none focus:border-blue-700"
              >
                <option value="all">All Weeks ({stats.weeks.map((w) => `W${w}`).join(', ')})</option>
                {stats.weeks.map((w) => (
                  <option key={w} value={w.toString()}>
                    Week {w}
                  </option>
                ))}
              </select>
            )}

            {(selectedCategory !== 'all' || selectedTier !== 'all' || selectedWeek !== 'all' || searchTerm) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setSelectedTier('all');
                  setSelectedWeek('all');
                  setSearchTerm('');
                }}
                className="text-xs font-black text-blue-700 hover:text-blue-900 underline px-1 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* 4. Modal Body: Tasks Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 bg-slate-50/50">
          {filteredTasks.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-xl border border-slate-200">
              <div className="p-3 bg-slate-100 rounded-full inline-flex text-slate-400 mb-2">
                <Search className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-black text-slate-800 uppercase">No Matching Tasks Found</h4>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                No scheduled maintenance items match your search or active filters for {monthName} {year}.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setSelectedTier('all');
                  setSelectedWeek('all');
                  setSearchTerm('');
                }}
                className="mt-3 px-3 py-1.5 bg-blue-900 text-white rounded-lg text-xs font-black uppercase"
              >
                Clear Filters
              </button>
            </div>
          ) : viewType === 'categories' ? (
            /* GROUPED BY CATEGORY */
            <div className="space-y-5">
              {Array.from(tasksByCategory.entries()).map(([catName, catTasks]) => {
                const cfg = PPM_CATEGORY_CONFIGS[catName as PPMGroupCategory];
                return (
                  <div
                    key={catName}
                    className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden"
                  >
                    {/* Category Header Strip */}
                    <div
                      className={`p-3 border-b flex items-center justify-between flex-wrap gap-2 ${
                        cfg ? `${cfg.badgeBg} ${cfg.borderColor}` : 'bg-slate-100 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {getCategoryIcon(catName)}
                        <span className="font-black text-xs sm:text-sm text-slate-900 uppercase">
                          {catName}
                        </span>
                        <span className="text-[10px] font-mono font-bold bg-white text-slate-800 px-2 py-0.5 rounded-full border border-slate-300">
                          {catTasks.length} {catTasks.length === 1 ? 'task' : 'tasks'}
                        </span>
                      </div>
                      {cfg?.tradeSpecialist && (
                        <div className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                          <span className="text-slate-400">Trade:</span>
                          <span className="text-slate-900">{cfg.tradeSpecialist}</span>
                        </div>
                      )}
                    </div>

                    {/* Category Asset Cards Grid */}
                    <div className="p-3 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {catTasks.map((task) => {
                        const fullAsset = assetMap.get(task.asset_id);
                        return (
                          <div
                            key={task.id}
                            onClick={() => {
                              if (fullAsset) {
                                onClose();
                                onEditAsset(fullAsset);
                              }
                            }}
                            className={`p-3 rounded-lg border transition-all cursor-pointer group flex flex-col justify-between ${
                              task.is_major_annual
                                ? 'bg-orange-50/50 hover:bg-orange-100/60 border-orange-200'
                                : 'bg-white hover:bg-blue-50/60 border-slate-200'
                            }`}
                            title="Click to view & edit asset record"
                          >
                            <div>
                              {/* Top Row: Code, Week, Tier */}
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="font-mono font-black text-xs text-blue-900 group-hover:underline truncate">
                                    {task.asset_code}
                                  </span>
                                  <span className="text-[9px] font-mono font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border border-slate-200">
                                    W{task.scheduled_week_num}
                                  </span>
                                  {task.is_major_annual && (
                                    <span className="text-[8px] font-black bg-orange-600 text-white px-1.5 py-0.2 rounded uppercase">
                                      MAJOR OVERHAUL
                                    </span>
                                  )}
                                </div>
                                <span
                                  className={`text-[8px] px-1.5 py-0.5 rounded font-black uppercase shrink-0 ${getTierBadgeColor(
                                    task.sfg20_tier
                                  )}`}
                                >
                                  {task.sfg20_tier}
                                </span>
                              </div>

                              {/* Asset Description */}
                              <h5 className="text-xs font-bold text-slate-900 mt-1.5 group-hover:text-blue-950 line-clamp-2">
                                {task.asset_description}
                              </h5>

                              {/* Location Details */}
                              <div className="flex items-center gap-2 text-[10px] text-slate-500 font-semibold mt-1.5">
                                <span className="flex items-center gap-1 truncate">
                                  <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                                  <span className="truncate">{task.building}</span>
                                </span>
                                {task.location && (
                                  <>
                                    <span>•</span>
                                    <span className="flex items-center gap-1 truncate">
                                      <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                                      <span className="truncate">{task.location}</span>
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>

                            {/* Bottom Detail Strip */}
                            <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-semibold text-slate-600">
                              <span className="truncate max-w-[160px]" title={task.assigned_to}>
                                {task.assigned_to || 'Estate Maintenance Team'}
                              </span>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-mono font-bold text-slate-700">
                                  {task.target_date}
                                </span>
                                <span className="text-blue-700 group-hover:translate-x-0.5 transition-transform">
                                  <ExternalLink className="w-3 h-3" />
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : viewType === 'weeks' ? (
            /* GROUPED BY WEEK */
            <div className="space-y-4">
              {Array.from(tasksByWeek.entries())
                .sort(([wA], [wB]: [number, PPMTaskRecord[]]) => wA - wB)
                .map(([weekNum, weekTasks]) => (
                  <div
                    key={weekNum}
                    className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden"
                  >
                    <div className="bg-slate-100 p-3 border-b border-slate-200 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-blue-800" />
                        <span className="font-black text-xs uppercase text-slate-900">
                          Calendar Week {weekNum}
                        </span>
                        <span className="text-[10px] font-mono font-bold bg-white text-slate-700 px-2 py-0.5 rounded border border-slate-300">
                          {weekTasks.length} {weekTasks.length === 1 ? 'task' : 'tasks'}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono font-bold text-slate-600">
                        Target Date: {weekTasks[0]?.target_date}
                      </span>
                    </div>

                    <div className="p-3 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {weekTasks.map((task) => {
                        const fullAsset = assetMap.get(task.asset_id);
                        return (
                          <div
                            key={task.id}
                            onClick={() => {
                              if (fullAsset) {
                                onClose();
                                onEditAsset(fullAsset);
                              }
                            }}
                            className="p-3 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded-lg cursor-pointer transition flex flex-col justify-between"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono font-black text-xs text-blue-900">
                                  {task.asset_code}
                                </span>
                                <span
                                  className={`text-[8px] px-1.5 py-0.5 rounded font-black uppercase ${getTierBadgeColor(
                                    task.sfg20_tier
                                  )}`}
                                >
                                  {task.sfg20_tier}
                                </span>
                              </div>
                              <div className="text-xs font-bold text-slate-900 mt-1">
                                {task.asset_description}
                              </div>
                              <div className="text-[10px] text-slate-500 font-medium mt-1">
                                {task.group_category} • {task.building}
                              </div>
                            </div>
                            <div className="mt-2 pt-1.5 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-600">
                              <span>{task.task_frequency}</span>
                              <span className="font-mono text-blue-800 font-bold">
                                {task.assigned_to}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
            </div>
          ) : (
            /* DENSE DATA TABLE */
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-600 font-black uppercase text-[10px] tracking-wider border-b border-slate-200">
                      <th className="p-3">Asset Code</th>
                      <th className="p-3">Description</th>
                      <th className="p-3">Discipline / Category</th>
                      <th className="p-3">Tier</th>
                      <th className="p-3">Freq</th>
                      <th className="p-3">Week</th>
                      <th className="p-3">Target Date</th>
                      <th className="p-3">Location</th>
                      <th className="p-3">Contractor / Assignee</th>
                      <th className="p-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {filteredTasks.map((task) => {
                      const fullAsset = assetMap.get(task.asset_id);
                      return (
                        <tr
                          key={task.id}
                          onClick={() => {
                            if (fullAsset) {
                              onClose();
                              onEditAsset(fullAsset);
                            }
                          }}
                          className="hover:bg-blue-50/70 transition-colors cursor-pointer"
                        >
                          <td className="p-3 font-mono font-black text-blue-900 whitespace-nowrap">
                            {task.asset_code}
                          </td>
                          <td className="p-3 font-bold text-slate-900 max-w-[200px] truncate" title={task.asset_description}>
                            {task.asset_description}
                          </td>
                          <td className="p-3 text-[11px] whitespace-nowrap flex items-center gap-1.5">
                            {getCategoryIcon(task.group_category)}
                            <span>{task.group_category}</span>
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <span
                              className={`text-[8px] px-1.5 py-0.5 rounded font-black uppercase ${getTierBadgeColor(
                                task.sfg20_tier
                              )}`}
                            >
                              {task.sfg20_tier}
                            </span>
                          </td>
                          <td className="p-3 font-mono text-[11px] whitespace-nowrap">
                            {task.task_frequency}
                          </td>
                          <td className="p-3 font-mono font-bold text-slate-800 whitespace-nowrap">
                            W{task.scheduled_week_num}
                          </td>
                          <td className="p-3 font-mono text-[11px] whitespace-nowrap">
                            {task.target_date}
                          </td>
                          <td className="p-3 text-[11px] max-w-[140px] truncate" title={`${task.building} - ${task.location}`}>
                            {task.building}
                          </td>
                          <td className="p-3 text-[11px] max-w-[140px] truncate" title={task.assigned_to}>
                            {task.assigned_to || 'Estates Team'}
                          </td>
                          <td className="p-3 text-right whitespace-nowrap">
                            <span className="text-[10px] font-black uppercase text-blue-700 hover:text-blue-950">
                              Edit Record →
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* 5. Modal Footer */}
        <div className="bg-slate-100 border-t border-slate-200 px-4 sm:px-5 py-3 flex items-center justify-between gap-3 shrink-0">
          <div className="text-xs font-semibold text-slate-500">
            Showing <span className="font-bold text-slate-800">{filteredTasks.length}</span> of {tasks.length} scheduled tasks for {monthName} {year}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-black uppercase tracking-wider transition cursor-pointer"
          >
            Close Window
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
