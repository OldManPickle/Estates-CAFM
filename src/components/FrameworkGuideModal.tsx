import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Zap,
  ShieldAlert,
  AlertTriangle,
  Info,
  BookOpen,
  Layers,
  CheckCircle2,
  Cpu,
  FileSpreadsheet,
  Search,
  CalendarRange,
  PhoneCall,
  ClipboardList,
  Activity,
  Users,
  History,
  Building2,
  QrCode,
  MessageSquareText,
  Sparkles,
  LayoutDashboard,
  Database,
  Link2,
  SlidersHorizontal,
  Wrench,
} from 'lucide-react';
import { STANDARD_ASSET_SYSTEMS, SYSTEM_DISCIPLINE_COVERAGE } from '../utils/assetSystems';
import { SFG20_CODES } from '../utils/sfg20Codes';

interface FrameworkGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type StandardsTabId = 'core' | 'sfg20' | 'bsria' | 'data-rules' | 'platform-map';

const TABS: { id: StandardsTabId; label: string; shortLabel: string; icon: React.ElementType }[] = [
  { id: 'core', label: 'CLOC & PLR Principles', shortLabel: 'CLOC & PLR', icon: Zap },
  { id: 'sfg20', label: 'SFG20 Tiers & Codes', shortLabel: 'SFG20', icon: ShieldAlert },
  { id: 'bsria', label: 'BSRIA Risk Scale (1–5)', shortLabel: 'BSRIA Risk', icon: Activity },
  { id: 'data-rules', label: 'Clean Data & Disciplines', shortLabel: 'Data Rules', icon: Cpu },
  { id: 'platform-map', label: 'Where Standards Live', shortLabel: 'App Map', icon: Layers },
];

const BSRIA_LEVELS = [
  {
    score: 5,
    name: 'Critical',
    summary: 'Life safety or full campus shutdown risk',
    dot: 'bg-red-600 dark:bg-red-500',
    scoreColor: 'text-red-700 dark:text-red-400',
    examples: 'Fire alarm panels, gas safety valves, passenger lifts, main HV/LV switchgear, Legionella hot water.',
    action: 'Never let go overdue. Escalate immediately if a visit slips.',
  },
  {
    score: 4,
    name: 'High',
    summary: 'Major building service loss if equipment fails',
    dot: 'bg-orange-500 dark:bg-orange-400',
    scoreColor: 'text-orange-700 dark:text-orange-400',
    examples: 'Main heating boilers, roof chillers, primary booster pumps, main kitchen extraction.',
    action: 'Book contractors 2 weeks ahead; log same-day reactive callout on fault.',
  },
  {
    score: 3,
    name: 'Moderate',
    summary: 'Affects one wing, floor, or local plant zone',
    dot: 'bg-amber-500 dark:bg-amber-400',
    scoreColor: 'text-amber-700 dark:text-amber-400',
    examples: 'Local air handling units (AHUs), secondary pumps, split AC units, CCTV servers.',
    action: 'Keep on normal monthly PPM schedule; re-book within 7 days if missed.',
  },
  {
    score: 2,
    name: 'Low',
    summary: 'Minor inconvenience with an easy backup',
    dot: 'bg-blue-600 dark:bg-blue-400',
    scoreColor: 'text-blue-700 dark:text-blue-400',
    examples: 'Duty/standby equipment with built-in redundancy, small local extract fans.',
    action: 'Bundle with routine contractor site visits during the scheduled month.',
  },
  {
    score: 1,
    name: 'Minimal',
    summary: 'Comfort, appearance, or reserve equipment',
    dot: 'bg-slate-400 dark:bg-slate-500',
    scoreColor: 'text-slate-600 dark:text-slate-400',
    examples: 'Decorative lighting, historic fixtures, spare standby units.',
    action: 'Maintain on an annual or opportunistic schedule.',
  },
];

const MODULE_ALIGNMENT_ROWS = [
  {
    icon: LayoutDashboard,
    module: 'Home & Daily Work Hub',
    location: 'Main Tab',
    plainRole: 'Morning estates command centre with live Statutory Compliance ring, building health, unified Daily Work Hub (PPM, Reactives, Callouts & My Jobs), live 4-stage Visual Job Status Steppers, clickable open-callout asset codes, and 24/7 hotlines.',
    standardEnforced: 'CLOC Daily Triage · Executive Visibility',
  },
  {
    icon: Layers,
    module: 'Asset Register & Maintenance Log',
    location: 'Main Tab',
    plainRole: 'Clutter-free master register with collapsible-by-default filter panels (Hierarchy, SFG20/BSRIA Standards, PPM Operations), QR Asset Card (Passport), clickable callout badges, and Tab 5 Asset Maintenance History & Completion Log unifying PPM sign-offs and reactive repairs.',
    standardEnforced: 'SFG20 Coding · BSRIA 1–5 · Per-Asset Golden Thread',
  },
  {
    icon: CalendarRange,
    module: 'PPM Schedule',
    location: 'Main Tab',
    plainRole: 'Visual 12-month stacked chart, urgency triage tabs (Overdue, Statutory, Unassigned, Major Annual), clean 3-stage PPM status steppers (Scheduled → In Progress → Completed), plus Contractor Board, Calendar Grid, and 52-Week / 12-Month Matrix views.',
    standardEnforced: 'PLR 1-Click Sign-Off · CLOC Contractor Briefs · SFG20 Frequencies',
  },
  {
    icon: Wrench,
    module: 'In-House Reactives & Engineer Mobile',
    location: 'Main Tab + Mobile PWA',
    plainRole: 'Dedicated Reported → In Progress → Parts / On Hold → Completed breakdown pipeline fed by zero-login Occupant QR Fault Portals (/report & /track with P1–P3 priorities), manager dispatch, engineer self-claim, live work timers, pause reasons, and an offline-ready Engineer Mobile PWA.',
    standardEnforced: 'CLOC First-Response SLAs · Offline Field Audit Trail',
  },
  {
    icon: PhoneCall,
    module: 'Contractor Callouts & QR Portals',
    location: 'Main Tab',
    plainRole: 'Shared external vendor callout log with visual status steppers, shift-handover notes, PO references, and universal default linking to a clickable Asset Code (Asset Card) and Asset Maintenance History, plus QR Portals & Printable Sticker Studio.',
    standardEnforced: 'CLOC Escalation SLAs · Universal Asset-Callout Traceability',
  },
  {
    icon: ClipboardList,
    module: 'My Jobs',
    location: 'Main Tab',
    plainRole: 'Private 4-column drag-and-drop Kanban board (Aware → Started → Ongoing → Completed) with inline status steppers, optional plant passport links, and visual progress analytics scoped strictly to the signed-in user.',
    standardEnforced: 'PLR Personal Workflow · Zero Shared-Register Clutter',
  },
  {
    icon: Database,
    module: 'Data Hub & Data ▾ Menu',
    location: 'Top-Right Data ▾ / More ▾',
    plainRole: 'Wide 2-column Data menu & full Data Hub: interactive column mapping for spreadsheets exported from legacy systems, Smart Merge by Asset Code, row-by-row validation, starter templates, scoped All/Filtered/Selected exports, and one-click Statutory & Overdue Compliance Packs.',
    standardEnforced: 'Zero-Duplicate Ingestion · Audit-Ready Reporting · 1-Click Undo',
  },
  {
    icon: Activity,
    module: 'Risk & Compliance',
    location: 'More ▾ Menu',
    plainRole: 'Executive KPI cards, quarterly completion trend chart, interactive BSRIA Risk × Building heatmap with one-click register drill-down, and automatic >5 overdue alert banner.',
    standardEnforced: 'BSRIA BG 6 Surveillance · Board-Ready Governance',
  },
  {
    icon: Users,
    module: 'Contractors & Suppliers',
    location: 'More ▾ Menu',
    plainRole: 'Approved specialist vendor directory with 24/7 trade-filtered emergency hotlines, insurance & SLA tracking, batch PPM sign-off, and two-way asset portfolio links.',
    standardEnforced: 'CLOC Named Accountability · Out-of-Hours Readiness',
  },
  {
    icon: SlidersHorizontal,
    module: 'Customize Navigation Bar',
    location: 'More ▾ → Customize Navigation',
    plainRole: 'Drag-and-drop navigation editor allowing each user to organize sections across the Main Navigation Bar, More Dropdown Menu, and Hidden Sections, rename labels, or switch between Default and Compact presets.',
    standardEnforced: 'PLR Role-Focused Ergonomics · Zero Menu Bloat',
  },
  {
    icon: History,
    module: 'Change Log & Cloud Backups',
    location: 'More ▾ / Data ▾',
    plainRole: 'Immutable company-scoped audit trail of edits, PPM completions, and reactive updates plus daily cloud snapshots with section-scoped restore (Assets, PPM, Contractors, Callouts, My Jobs).',
    standardEnforced: 'Golden Thread Audit Trail · Safe Disaster Recovery',
  },
  {
    icon: Building2,
    module: 'Workspaces, PINs, RLS Audit & 11-Step Tour',
    location: 'Header / More ▾',
    plainRole: 'Isolated multi-company workspaces with full Edit, Suspend/Reactivate, and Delete controls, on-demand Row-Level Security (RLS) isolation probes, Google Sign-In for managers + 6-digit PIN login for engineers, Light/Dark mode, and an 11-step interactive Floating Tab Guided Tour.',
    standardEnforced: 'Verified Multi-Tenant Isolation · Frictionless Field Auth',
  },
];

export const FrameworkGuideModal: React.FC<FrameworkGuideModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<StandardsTabId>('core');
  const [lookupQuery, setLookupQuery] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const query = lookupQuery.trim().toLowerCase();

  const filteredSfg20 = useMemo(() => {
    if (!query) return SFG20_CODES;
    return SFG20_CODES.filter(
      (item) =>
        item.code.toLowerCase().includes(query) ||
        item.meaning.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query),
    );
  }, [query]);

  const filteredSystems = useMemo(() => {
    if (!query) return STANDARD_ASSET_SYSTEMS;
    return STANDARD_ASSET_SYSTEMS.filter(
      (sys) =>
        sys.toLowerCase().includes(query) ||
        (SYSTEM_DISCIPLINE_COVERAGE[sys] || '').toLowerCase().includes(query),
    );
  }, [query]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[1px] overflow-hidden animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="standards-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-950 shadow-2xl border-l border-slate-200 dark:border-slate-800 w-full max-w-3xl h-full flex flex-col overflow-hidden animate-drawer-slide-in"
      >
        {/* Header */}
        <header className="bg-slate-900 dark:bg-slate-950 text-white px-5 sm:px-6 py-4 flex items-center justify-between gap-4 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-lg bg-blue-700 text-white shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="standards-modal-title"
                className="text-sm sm:text-base font-bold tracking-tight text-white truncate"
              >
                Estates Standards &amp; CAFM Alignment
              </h2>
              <p className="text-xs text-slate-300 mt-0.5 truncate">
                Plain-English guide to CLOC, PLR, SFG20, BSRIA Risk &amp; how every tool enforces them
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-300 hover:text-white hover:bg-slate-800 p-1.5 rounded-md transition-colors cursor-pointer shrink-0"
            aria-label="Close Standards guide"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Clean Tab Bar */}
        <div className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-2 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setLookupQuery('');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-blue-700 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{tab.label}</span>
                <span className="sm:hidden">{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="p-5 sm:p-6 space-y-5 text-xs text-slate-700 dark:text-slate-300 flex-1 overflow-y-auto bg-white dark:bg-slate-950">
          {/* ============================================================== */}
          {/* TAB 1: CLOC & PLR PRINCIPLES                                   */}
          {/* ============================================================== */}
          {activeTab === 'core' && (
            <div className="space-y-5">
              {/* Plain-English Elevator Pitch */}
              <div className="p-4 rounded-lg border border-blue-200 dark:border-blue-900/70 bg-blue-50/60 dark:bg-blue-950/30 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-blue-900 dark:text-blue-300">
                  <MessageSquareText className="w-4 h-4 shrink-0" />
                  <span>How to explain this system in one sentence</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                  &ldquo;Every piece of estate plant has a clear owner, a clear legal priority,
                  visual status tracking, and a fast one-click way to plan, complete, and prove
                  maintenance without legacy-system bloat.&rdquo;
                </p>
              </div>

              {/* CLOC & PLR Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-3">
                  <div>
                    <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                      Rule 01 · Accountability
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 flex items-center gap-1.5">
                      <Zap className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                      CLOC — Clear Lines of Communication
                    </h3>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    <strong className="text-slate-900 dark:text-white">In plain English:</strong>{' '}
                    No asset is left unowned. Everyone can see who maintains a machine, what safety
                    permits are needed (Hot Works, Working at Height, Gas Safe), and who to call
                    24/7 if it breaks down.
                  </p>

                  <div className="p-3 rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="text-[11px] font-bold text-slate-900 dark:text-slate-100">
                      Where you see CLOC in the app:
                    </div>
                    <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                      <li className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                        <span>
                          <strong>PPM Schedule &rarr; Unassigned Triage</strong> flags any asset missing a contractor.
                        </span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                        <span>
                          <strong>Contractor Briefs</strong> copy or email exact asset lists and permit notes in 1 click.
                        </span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                        <span>
                          <strong>Callouts, QR Portals &amp; Asset History</strong> link every breakdown to a clickable Asset Code, its Asset Card, and 24/7 contractor hotlines across every company.
                        </span>
                      </li>
                    </ul>
                  </div>
                </div>

                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-3">
                  <div>
                    <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                      Rule 02 · Simplicity &amp; Speed
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      PLR — Path of Least Resistance
                    </h3>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    <strong className="text-slate-900 dark:text-white">In plain English:</strong>{' '}
                    If software is slow or clunky, people stop updating it. PLR removes repetitive
                    typing so engineers can update records on the spot in seconds.
                  </p>

                  <div className="p-3 rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="text-[11px] font-bold text-slate-900 dark:text-slate-100">
                      Where you see PLR in the app:
                    </div>
                    <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                      <li className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>
                          <strong>1-Click PPM Sign-Off &amp; Visual Steppers</strong> mark work done, auto-advance Next Due Dates (+1M, +3M, +1Y), and show live progress at a glance.
                        </span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>
                          <strong>Collapsible Filters &amp; Customize Navigation</strong> keep deep filter panels tucked away until needed and let every user drag-and-drop their ideal top bar.
                        </span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>
                          <strong>Data Hub, Smart Merge &amp; 11-Step Floating Tour</strong> import legacy system spreadsheets cleanly with 1-Click Undo and guide staff live without blocking the screen.
                        </span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Three-Pillar Summary Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    1. What MUST be done?
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    Answered by <strong>SFG20 Colours</strong> (Red = Legal, Orange = Critical, Blue = Good Practice).
                  </p>
                </div>
                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    2. What goes FIRST?
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    Answered by <strong>BSRIA Risk Scores (1–5)</strong>, the <strong>Daily Work Hub</strong>, and the <strong>Risk &amp; Compliance</strong> heatmap.
                  </p>
                </div>
                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    3. How do we PROVE it?
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    Answered by each asset&apos;s <strong>Maintenance History &amp; Completion Log</strong> (PPM + Callouts), the <strong>Change Log</strong>, <strong>Compliance Packs</strong>, and <strong>Daily Cloud Backups</strong>.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: SFG20 TIERS & CODES                                     */}
          {/* ============================================================== */}
          {activeTab === 'sfg20' && (
            <div className="space-y-5">
              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  <strong className="text-slate-900 dark:text-white">How to explain SFG20:</strong>{' '}
                  SFG20 is the UK industry rulebook for building maintenance. Instead of guessing
                  how often to service a boiler, fire alarm, or lift, we use a simple{' '}
                  <strong>3-colour priority system</strong> so everyone instantly knows what is
                  required by law versus good practice.
                </p>
              </div>

              {/* 3 Colour Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <div className="p-4 rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50/50 dark:bg-red-950/25 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-900 dark:text-red-300 uppercase">
                      <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400" />
                      Statutory (Red)
                    </span>
                    <span className="font-mono text-[11px] text-red-700 dark:text-red-400">
                      Required by Law
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    <strong>Plain meaning:</strong> We are legally required to test and certify this
                    on time under UK Health &amp; Safety law. Missing a date creates legal exposure.
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 pt-1.5 border-t border-red-200/70 dark:border-red-900/50">
                    <strong>Examples:</strong> LOLER lifts &amp; eyebolts, Gas Safety, BS 5839 fire
                    alarms, BS 9999 fire dampers, ACOP L8 water hygiene, BS 5266 emergency lighting.
                  </p>
                </div>

                <div className="p-4 rounded-lg border border-orange-200 dark:border-orange-900/70 bg-orange-50/50 dark:bg-orange-950/25 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-900 dark:text-orange-300 uppercase">
                      <AlertTriangle className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                      Mandatory (Orange)
                    </span>
                    <span className="font-mono text-[11px] text-orange-700 dark:text-orange-400">
                      Business Critical
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    <strong>Plain meaning:</strong> Essential to keep buildings running, protect
                    manufacturer warranties, and prevent expensive breakdowns.
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 pt-1.5 border-t border-orange-200/70 dark:border-orange-900/50">
                    <strong>Examples:</strong> Chiller F-Gas checks, AHU filter changes, booster
                    pumps, BMS controls, and campus CCTV / access servers.
                  </p>
                </div>

                <div className="p-4 rounded-lg border border-blue-200 dark:border-blue-900/70 bg-blue-50/50 dark:bg-blue-950/25 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-900 dark:text-blue-300 uppercase">
                      <Info className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      Discretionary (Blue)
                    </span>
                    <span className="font-mono text-[11px] text-blue-700 dark:text-blue-400">
                      Good Practice
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    <strong>Plain meaning:</strong> Recommended upkeep for comfort, presentation,
                    and extending equipment lifespan when time and budget allow.
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 pt-1.5 border-t border-blue-200/70 dark:border-blue-900/50">
                    <strong>Examples:</strong> Great Hall chandelier winches, decorative lighting,
                    and spare standby equipment inspections.
                  </p>
                </div>
              </div>

              {/* Searchable SFG20 Code Table */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="bg-slate-50 dark:bg-slate-900 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[11px] uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                    SFG20 Standard Codes &amp; Plain-Language Meanings ({filteredSfg20.length})
                  </span>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={lookupQuery}
                      onChange={(e) => setLookupQuery(e.target.value)}
                      placeholder="Filter SFG20 codes..."
                      className="pl-7 pr-2.5 py-1 text-xs rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 w-44"
                    />
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-white dark:bg-slate-950 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 font-semibold text-[11px] uppercase">
                      <tr>
                        <th className="py-2 px-4 w-28">Code</th>
                        <th className="py-2 px-4">Plain-Language Meaning</th>
                        <th className="py-2 px-4 w-44 text-right">Category</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {filteredSfg20.map((item, idx) => (
                        <tr
                          key={item.code}
                          className={
                            idx % 2 === 0
                              ? 'bg-white dark:bg-slate-950'
                              : 'bg-slate-50/50 dark:bg-slate-900/40'
                          }
                        >
                          <td className="py-2 px-4 font-mono font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                            {item.code}
                          </td>
                          <td className="py-2 px-4 font-semibold text-slate-800 dark:text-slate-200">
                            {item.meaning}
                          </td>
                          <td className="py-2 px-4 text-right text-slate-500 dark:text-slate-400">
                            {item.category}
                          </td>
                        </tr>
                      ))}
                      {filteredSfg20.length === 0 && (
                        <tr>
                          <td colSpan={3} className="py-6 text-center text-slate-500 dark:text-slate-400">
                            No SFG20 codes matched &ldquo;{lookupQuery}&rdquo;.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3: BSRIA RISK SCALE (1–5)                                  */}
          {/* ============================================================== */}
          {activeTab === 'bsria' && (
            <div className="space-y-5">
              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  <strong className="text-slate-900 dark:text-white">How to explain BSRIA Risk Scoring:</strong>{' '}
                  Every asset gets a simple score from <strong>1 (Minimal)</strong> to{' '}
                  <strong>5 (Critical)</strong> based on what happens if it fails. The app uses
                  these scores to power the <strong>Risk &amp; Compliance Heatmap</strong> (under{' '}
                  <strong>More &rarr; Risk &amp; Compliance</strong>) and tell engineers which jobs
                  must be tackled first on a busy day.
                </p>
              </div>

              <div className="space-y-2.5">
                {BSRIA_LEVELS.map((level) => (
                  <div
                    key={level.score}
                    className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 flex flex-col sm:flex-row sm:items-start gap-3"
                  >
                    <div className="sm:w-32 shrink-0 flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${level.dot}`} />
                      <span className={`font-mono font-bold text-xs tabular-nums ${level.scoreColor}`}>
                        Score {level.score}/5 · {level.name}
                      </span>
                    </div>
                    <div className="flex-1 space-y-1 min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {level.summary}
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        <strong>Typical plant:</strong> {level.examples}
                      </p>
                      <p className="text-[11px] text-slate-700 dark:text-slate-300">
                        <strong>Team action:</strong> {level.action}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-3.5 rounded-lg border border-amber-200 dark:border-amber-900/70 bg-amber-50/50 dark:bg-amber-950/25 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  <strong className="text-slate-900 dark:text-white">Automatic Overdue Trigger:</strong>{' '}
                  If more than <strong>5 assets</strong> become overdue across the estate, the
                  platform highlights a proactive alert banner in <strong>Risk &amp; Compliance</strong>{' '}
                  and surfaces them immediately under <strong>PPM Schedule &rarr; Overdue Triage</strong>.
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 4: CLEAN DATA RULES & 14 DISCIPLINES                       */}
          {/* ============================================================== */}
          {activeTab === 'data-rules' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    Virtual Parent Segregation (Legacy Systems)
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    <strong>In plain English:</strong> Spreadsheets exported from legacy systems
                    often include folder-style header rows like{' '}
                    <strong>&ldquo;Parent Eyebolts&rdquo;</strong> that aren&apos;t actual machines.
                    Our tracker automatically separates these virtual parents so they never inflate
                    monthly PPM counts or skew compliance percentages.
                  </p>
                </div>

                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                    <QrCode className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                    Standard Codes, Locations &amp; Verified Isolation
                  </h3>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                    <li>• <strong>Asset Codes:</strong> Automatically formatted uppercase with clean hyphens for reliable QR scanning and duplicate-free matching.</li>
                    <li>• <strong>Blank Locations:</strong> Automatically labelled <em>General Campus</em> so no row goes missing in filters.</li>
                    <li>• <strong>Verified Tenant Isolation:</strong> Every company workspace is strictly separated in Firestore Security Rules, with on-demand RLS isolation probes and full Suspend/Delete lifecycle governance.</li>
                  </ul>
                </div>

                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    CAFM Data Hub &amp; Smart Merge Hygiene
                  </h3>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                    <li>• <strong>Interactive Column Mapping:</strong> Standardizes spreadsheets exported from legacy systems or contractors into CAFM fields with live row-by-row validation before saving.</li>
                    <li>• <strong>Smart Merge by Asset Code:</strong> Updates matching assets in place and appends new plant cleanly with zero duplicate records.</li>
                    <li>• <strong>Scoped Exports &amp; Packs:</strong> Export All, Filtered, or Selected assets or generate Statutory/Overdue Compliance Packs in one click.</li>
                  </ul>
                </div>

                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Link2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    Universal Callout &harr; Asset Integrity
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    <strong>Default across every company:</strong> Every reactive callout resolves to a real asset in that workspace&apos;s register. Clicking any <strong>Asset Code</strong> opens the Asset Card, and every callout automatically feeds into the asset&apos;s chronological <strong>Maintenance History &amp; Completion Log</strong> alongside PPM sign-offs.
                  </p>
                </div>
              </div>

              {/* Searchable 14 Disciplines Table */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="bg-slate-50 dark:bg-slate-900 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[11px] uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                    14 Standard Asset System Disciplines ({filteredSystems.length})
                  </span>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={lookupQuery}
                      onChange={(e) => setLookupQuery(e.target.value)}
                      placeholder="Filter disciplines..."
                      className="pl-7 pr-2.5 py-1 text-xs rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 w-44"
                    />
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-white dark:bg-slate-950 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 font-semibold text-[11px] uppercase">
                      <tr>
                        <th className="py-2 px-4 w-2/5">Natural-Language Discipline</th>
                        <th className="py-2 px-4 w-3/5">What Equipment Belongs Here</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {filteredSystems.map((sys, idx) => (
                        <tr
                          key={sys}
                          className={
                            idx % 2 === 0
                              ? 'bg-white dark:bg-slate-950'
                              : 'bg-slate-50/50 dark:bg-slate-900/40'
                          }
                        >
                          <td className="py-2 px-4 font-semibold text-slate-900 dark:text-slate-100">
                            {sys}
                          </td>
                          <td className="py-2 px-4 text-slate-600 dark:text-slate-400">
                            {SYSTEM_DISCIPLINE_COVERAGE[sys] || 'General Equipment'}
                          </td>
                        </tr>
                      ))}
                      {filteredSystems.length === 0 && (
                        <tr>
                          <td colSpan={2} className="py-6 text-center text-slate-500 dark:text-slate-400">
                            No disciplines matched &ldquo;{lookupQuery}&rdquo;.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 5: WHERE STANDARDS LIVE IN THE APP                         */}
          {/* ============================================================== */}
          {activeTab === 'platform-map' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  <strong className="text-slate-900 dark:text-white">Quick Cheat-Sheet for Presentations &amp; Audits:</strong>{' '}
                  Use this table whenever you need to show a new team member, contractor, or
                  college governor exactly where each standard is enforced in the software.
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 font-semibold text-[11px] uppercase">
                      <tr>
                        <th className="py-2.5 px-4 w-44">Section</th>
                        <th className="py-2.5 px-4">What It Does (Plain English)</th>
                        <th className="py-2.5 px-4 w-56">Standards Enforced</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {MODULE_ALIGNMENT_ROWS.map((row, idx) => {
                        const Icon = row.icon;
                        return (
                          <tr
                            key={row.module}
                            className={
                              idx % 2 === 0
                                ? 'bg-white dark:bg-slate-950'
                                : 'bg-slate-50/50 dark:bg-slate-900/40'
                            }
                          >
                            <td className="py-2.5 px-4 align-top">
                              <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                                <Icon className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                                <span>{row.module}</span>
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 pl-5.5">
                                {row.location}
                              </div>
                            </td>
                            <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300 leading-relaxed align-top">
                              {row.plainRole}
                            </td>
                            <td className="py-2.5 px-4 text-[11px] font-medium text-blue-800 dark:text-blue-300 align-top">
                              {row.standardEnforced}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="px-5 sm:px-6 py-3.5 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Estates CAFM Standards · Need step-by-step instructions? Open <strong>SOP</strong> next to Standards.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors cursor-pointer"
          >
            Understood &amp; Close
          </button>
        </footer>
      </div>
    </div>
  );
};
