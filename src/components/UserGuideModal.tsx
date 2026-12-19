import React, { useEffect, useMemo, useState } from 'react';
import { BRAND_ICON_SRC, BRAND_NAME } from '../utils/branding';
import {
  X,
  FileText,
  Printer,
  Search,
  CheckCircle2,
  AlertTriangle,
  Shield,
  Users,
  Layers,
  FileCheck,
  QrCode,
  BarChart3,
  HelpCircle,
  ClipboardList,
  Building2,
  PhoneCall,
  Trash2,
  UploadCloud,
  CloudDownload,
  RotateCcw,
  TableProperties,
  Download,
  CalendarRange,
  Copy,
  ListTree,
  MessageSquareText,
  History,
  Lock,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  SunMoon,
  LayoutDashboard,
  Database,
  Link2,
  Compass,
  Wrench,
  SlidersHorizontal,
} from 'lucide-react';

interface UserGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type GuideSectionId =
  | 'overview'
  | 'assets'
  | 'ppm_schedule'
  | 'callouts_jobs'
  | 'risk_contractors'
  | 'ingestion_exports'
  | 'governance_backups'
  | 'troubleshooting';

interface GuideSectionDef {
  id: GuideSectionId;
  number: string;
  title: string;
  shortTitle: string;
  keywords: string;
  isNew?: boolean;
  icon: React.ElementType;
}

const GUIDE_SECTIONS: GuideSectionDef[] = [
  {
    id: 'overview',
    number: '01',
    title: 'Quick Start, Home, Navigation & Customizing Your Bar',
    shortTitle: 'Quick Start',
    keywords: 'overview navigation header home daily work hub register ppm in-house reactives callouts my jobs more menu customize navigation drag drop hide reorder rename preset compact data hub dark mode floating tab guided tour 11 step pin workspace jam college live demo explain',
    isNew: true,
    icon: Shield,
  },
  {
    id: 'assets',
    number: '02',
    title: 'Asset Register, Collapsible Filters, History & QR Stickers',
    shortTitle: 'Asset Register',
    keywords: 'asset new add commission filter collapsible collapsed panels bulk batch edit clone delete qr sticker card passport maintenance history completion log audit trail callout badge plant room',
    icon: Layers,
  },
  {
    id: 'ppm_schedule',
    number: '03',
    title: 'Visual 52-Week PPM Schedule, Steppers & Servicing Companies',
    shortTitle: 'PPM Schedule',
    keywords: 'ppm monthly 52 week schedule servicing companies stacked bar chart visual status stepper scheduled in progress completed overdue statutory unassigned major annual contractor board calendar grid day detail 12 month matrix brief email sign off advance',
    icon: CalendarRange,
  },
  {
    id: 'callouts_jobs',
    number: '04',
    title: 'In-House Reactives, Callouts, QR Portals & My Jobs',
    shortTitle: 'Reactives & Jobs',
    keywords: 'in-house reactive breakdown defect fault occupant portal report track p1 p2 p3 priority visual status stepper parts on hold offline engineer mobile pwa timer pause claim callout po reference clickable asset code audit trail maintenance history completion log asset card qr sticker studio my jobs private kanban board aware started ongoing completed drag drop personal analytics',
    isNew: true,
    icon: ClipboardList,
  },
  {
    id: 'risk_contractors',
    number: '05',
    title: 'Risk & Compliance & Approved Contractors',
    shortTitle: 'Risk & Contractors',
    keywords: 'risk compliance intelligence kpi quarterly trend heatmap bsria drill down overdue alert banner contractor vendor directory 24/7 emergency hotline insurance sla assign two-way batch sign off',
    icon: BarChart3,
  },
  {
    id: 'ingestion_exports',
    number: '06',
    title: 'Data Hub: Legacy System Imports, 1-Click Undo & Packs',
    shortTitle: 'Data Hub & Exports',
    keywords: 'data hub menu import excel csv legacy systems migration ingestion column mapping smart merge asset code validation template ppm schedule contractors callouts undo rollback export scoped filtered selected statutory pack overdue compliance pack 52 week matrix pdf audit report qr sheet',
    icon: UploadCloud,
  },
  {
    id: 'governance_backups',
    number: '07',
    title: 'Change Log, Team Access, Companies & Cloud Backups',
    shortTitle: 'Access & Backups',
    keywords: 'change log audit trail per asset history users google sign in 6 digit pin role admin super admin companies workspace suspend reactivate delete primary rls row level security isolation audit probe jam college live demo cloud sync firebase snapshot backup restore selective disaster recovery offline',
    isNew: true,
    icon: CloudDownload,
  },
  {
    id: 'troubleshooting',
    number: '08',
    title: 'Quick Answers & Troubleshooting',
    shortTitle: 'Quick Answers',
    keywords: 'troubleshooting faq help missing assets collapsed filters customize navigation drag drop clickable asset code callout history legacy systems smart merge duplicates floating tab guided tour 11 step undo qr sticker hotline dark mode print binder my jobs private',
    icon: HelpCircle,
  },
];

export const UserGuideModal: React.FC<UserGuideModalProps> = ({ isOpen, onClose }) => {
  const [activeSection, setActiveSection] = useState<GuideSectionId>('overview');
  const [showAllSections, setShowAllSections] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchingSectionIds = useMemo(() => {
    if (!normalizedQuery) return new Set<GuideSectionId>(GUIDE_SECTIONS.map((s) => s.id));
    const matches = new Set<GuideSectionId>();
    GUIDE_SECTIONS.forEach((sec) => {
      const haystack = `${sec.title} ${sec.shortTitle} ${sec.keywords}`.toLowerCase();
      if (haystack.includes(normalizedQuery)) {
        matches.add(sec.id);
      }
    });
    return matches;
  }, [normalizedQuery]);

  if (!isOpen) return null;

  const activeIndex = GUIDE_SECTIONS.findIndex((s) => s.id === activeSection);
  const prevSection = activeIndex > 0 ? GUIDE_SECTIONS[activeIndex - 1] : null;
  const nextSection = activeIndex < GUIDE_SECTIONS.length - 1 ? GUIDE_SECTIONS[activeIndex + 1] : null;

  const shouldShow = (id: GuideSectionId) => {
    if (normalizedQuery) return matchingSectionIds.has(id);
    if (showAllSections) return true;
    return activeSection === id;
  };

  const handlePrint = () => {
    setShowAllSections(true);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  return (
    <div
      id="user-guide-modal-backdrop"
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[1px] overflow-hidden animate-fadeIn print:static print:bg-white"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-guide-title"
    >
      <div
        id="user-guide-modal-container"
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-950 shadow-2xl border-l border-slate-200 dark:border-slate-800 w-full max-w-4xl h-full overflow-hidden flex flex-col animate-drawer-slide-in print:max-w-none print:h-auto print:border-none print:shadow-none"
      >
        {/* Top Header */}
        <header className="bg-slate-900 dark:bg-slate-950 text-white px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 p-1 rounded-lg bg-white border border-slate-700 shrink-0 flex items-center justify-center">
              <img
                src={BRAND_ICON_SRC}
                alt={BRAND_NAME}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-mono text-blue-300 truncate">
                SOP-EST-2026-V6 · Estates CAFM
              </div>
              <h2
                id="user-guide-title"
                className="text-sm sm:text-base font-bold tracking-tight text-white truncate"
              >
                Standard Operating Procedure (SOP) &amp; CAFM User Guide
              </h2>
              <p className="text-xs text-slate-300 hidden sm:block truncate">
                Simple, step-by-step instructions for engineers, supervisors &amp; facilities managers
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setShowAllSections((prev) => !prev);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                showAllSections
                  ? 'bg-blue-700 text-white border-blue-600'
                  : 'text-slate-200 bg-slate-800 hover:bg-slate-700 border-slate-700'
              }`}
              title="Toggle between single-section view and reading the entire SOP"
            >
              <ListTree className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{showAllSections ? 'Single Section' : 'Read All'}</span>
            </button>

            <button
              id="print-sop-btn"
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md transition-colors cursor-pointer"
              title="Expand all sections and print for the estates control room binder"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Print SOP</span>
            </button>

            <button
              id="close-guide-modal-btn"
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
              aria-label="Close user manual"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Search & Section Strip */}
        <div className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-2.5 space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="guide-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any task (e.g. Customize Navigation, Stepper, Reactive, Legacy Import, RLS, QR, Tour, Backup)..."
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:border-blue-600 text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {normalizedQuery && (
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Showing {matchingSectionIds.size} matching section{matchingSectionIds.size === 1 ? '' : 's'}
              </span>
            )}
          </div>

          {/* Section Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {GUIDE_SECTIONS.map((sec) => {
              const Icon = sec.icon;
              const isCurrent = !showAllSections && !normalizedQuery && activeSection === sec.id;
              const isMatch = matchingSectionIds.has(sec.id);
              return (
                <button
                  key={sec.id}
                  id={`guide-nav-tab-${sec.id}`}
                  type="button"
                  onClick={() => {
                    setShowAllSections(false);
                    setSearchQuery('');
                    setActiveSection(sec.id);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-blue-700 text-white shadow-2xs'
                      : isMatch
                      ? 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600'
                      : 'bg-white/60 dark:bg-slate-950/40 text-slate-400 dark:text-slate-600 border border-slate-200/60 dark:border-slate-800/60'
                  }`}
                >
                  <span className="font-mono text-[11px] opacity-75">{sec.number}</span>
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{sec.shortTitle}</span>
                  {sec.isNew && (
                    <span
                      className={`text-[10px] font-bold uppercase ${
                        isCurrent ? 'text-blue-200' : 'text-blue-700 dark:text-blue-400'
                      }`}
                    >
                      New
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-7 overflow-y-auto flex-1 space-y-10 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 text-xs leading-relaxed">
          {normalizedQuery && matchingSectionIds.size === 0 && (
            <div className="p-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-center space-y-2">
              <Search className="w-6 h-6 text-slate-400 mx-auto" />
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                No SOP sections matched &ldquo;{searchQuery}&rdquo;
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Try searching for PPM, Calendar, Matrix, Kanban, Callouts, QR, Undo, or Backup.
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="mt-2 px-3 py-1.5 rounded-md text-xs font-semibold bg-blue-700 text-white hover:bg-blue-800 cursor-pointer"
              >
                Clear Search
              </button>
            </div>
          )}

          {/* ============================================================== */}
          {/* SECTION 01: QUICK START & NAVIGATION                           */}
          {/* ============================================================== */}
          {shouldShow('overview') && (
            <section id="sop-section-1" className="space-y-5 pb-8 border-b border-slate-200 dark:border-slate-800 last:border-b-0">
              <div>
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                  Section 01 · Getting Oriented
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  Quick Start, Home Command &amp; Customizable Navigation
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Everything you need to know—and explain to a new colleague—in under a minute.
                </p>
              </div>

              {/* 30-Second Script */}
              <div className="p-4 rounded-lg border border-blue-200 dark:border-blue-900/70 bg-blue-50/60 dark:bg-blue-950/30 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-blue-900 dark:text-blue-300">
                  <MessageSquareText className="w-4 h-4 shrink-0" />
                  <span>30-Second Script: How to explain the whole app to a new starter</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                  &ldquo;There are six core tabs across the top bar by default—and you can drag and
                  drop them to match your role under <strong>More &rarr; Customize Navigation</strong>.{' '}
                  <strong>Home</strong> is your morning command dashboard with live Visual Job Status
                  Steppers. <strong>Asset Register</strong> lists every machine on site with
                  collapsible filters and unified maintenance history. <strong>PPM Schedule</strong>{' '}
                  manages 52-week statutory servicing. <strong>In-House Reactives</strong> tracks
                  internal breakdowns and public QR fault reports, <strong>Contractor Callouts</strong>{' '}
                  tracks specialist vendor callouts tied straight to each asset card, and{' '}
                  <strong>My Jobs</strong> is your private drag-and-drop to-do board. Reports,
                  Contractors, Occupant Fault Portal, Data Hub, Change Log, and Admin sit cleanly
                  under <strong>More ▾</strong>.&rdquo;
                </p>
              </div>

              {/* 6 Default Main Tabs */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  The 6 Default Main Navigation Tabs
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                      <LayoutDashboard className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <span>1. Home</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Live compliance ring, building health, <strong>Daily Work Hub</strong>, live status steppers, and 24/7 hotlines.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                      <TableProperties className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <span>2. Asset Register</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Clutter-free plant table with collapsible filters, bulk edits, QR stickers, and Maintenance History.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                      <CalendarRange className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <span>3. PPM Schedule</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      12-month stacked chart, 3-stage PPM steppers, triage tabs, Contractor Board, Calendar &amp; 52-Week Matrix.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                      <Wrench className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                      <span>4. In-House Reactives</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Internal breakdown dispatch board fed by zero-login QR portals, with 4-stage steppers &amp; Engineer Mobile PWA.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                      <PhoneCall className="w-4 h-4 text-rose-500" />
                      <span>5. Contractor Callouts</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Shared external vendor callout log with clickable asset codes, PO refs, audit links, and QR Portals.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                      <ClipboardList className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <span>6. My Jobs</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Private 4-column drag-and-drop Kanban board &amp; progress analytics synced strictly to your login.
                    </p>
                  </div>
                </div>
              </div>

              {/* More Menu & Top-Right Tools */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                    Inside the &ldquo;More ▾&rdquo; Menu
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <li>• <strong>Risk &amp; Compliance:</strong> KPIs, quarterly trends &amp; interactive BSRIA Risk × Building heatmap.</li>
                    <li>• <strong>Contractors &amp; Suppliers:</strong> Approved vendors, 24/7 emergency phone lines &amp; SLAs.</li>
                    <li>• <strong>Occupant Fault Portal:</strong> Public zero-login QR fault intake (<code className="font-mono">/report</code>) &amp; status tracker (<code className="font-mono">/track</code>).</li>
                    <li>• <strong>Data Hub &amp; Change Log:</strong> Bulk imports/exports and immutable workspace audit history.</li>
                    <li>• <strong>Users / Companies:</strong> Team PINs, roles, RLS isolation audit &amp; multi-company workspace admin.</li>
                    <li>• <strong>Customize Navigation:</strong> Drag-and-drop editor to personalize your top bar and dropdown menu.</li>
                  </ul>
                </div>

                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                    Top-Right Everyday Controls
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <li>• <strong>+ New Asset:</strong> Quickly commission a single new piece of equipment.</li>
                    <li>• <strong>Engineer Mobile:</strong> Launch or install the offline-ready field engineer mobile view.</li>
                    <li>• <strong>Data ▾ (2-Column Menu &amp; Data Hub):</strong> Smart Data Ingestion (column mapping, merge, templates) on the left; Scoped Exports, Statutory/Overdue Compliance Packs, QR Sheets &amp; Backups on the right.</li>
                    <li>• <strong>Standards / SOP / Tour:</strong> Rules guide, this manual, and the <strong>11-step interactive Floating Tab Guided Tour</strong>.</li>
                    <li>• <strong>Sun / Moon Icon:</strong> Switch cleanly between Light Mode and Dark Mode anytime.</li>
                  </ul>
                </div>
              </div>

              {/* Drag-and-Drop Customize Navigation Callout */}
              <div className="p-4 rounded-lg border border-orange-200 dark:border-orange-900/60 bg-orange-50/40 dark:bg-orange-950/20 flex items-start gap-3">
                <SlidersHorizontal className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-xs font-bold text-orange-950 dark:text-orange-200">
                    Customize Navigation Bar (Drag &amp; Drop — Just Like My Jobs)
                  </div>
                  <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                    Open <strong>More ▾ &rarr; Customize Navigation</strong> to open a dedicated 3-column board (<strong>Main Navigation Bar</strong>, <strong>More Dropdown Menu</strong>, and <strong>Hidden Sections</strong>). Drag and drop sections between columns, reorder them left-to-right, optionally rename labels, or switch between <strong>Default</strong> and <strong>Compact</strong> presets. Changes preview live in the top bar and save automatically per user (<strong>Home</strong> stays locked visible so you never lose your dashboard).
                  </p>
                </div>
              </div>

              {/* Interactive Floating Tab Guided Tour Callout */}
              <div className="p-4 rounded-lg border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20 flex items-start gap-3">
                <Compass className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-xs font-bold text-indigo-950 dark:text-indigo-200">
                    Interactive 11-Step Guided Tour (Floating Tab — Fast, Clean &amp; Solid Workflow)
                  </div>
                  <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                    Click <strong>Tour</strong> in the header (or launch the <strong>Interactive Live Demo</strong>) to open a compact bottom-docked <strong>floating tab</strong> covering all 11 core areas from Home and Asset Register to Customize Navigation and Audit Standards. Step forward or back directly from the tab, dock it Left or Right, expand the corner drawer for full tips, or click any <strong>Try It Live</strong> button—the tab automatically minimizes out of your way so you can interact with real screens and modals unobstructed.
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* ============================================================== */}
          {/* SECTION 02: ASSET REGISTER, BULK EDITS & QR STICKERS           */}
          {/* ============================================================== */}
          {shouldShow('assets') && (
            <section id="sop-section-2" className="space-y-5 pb-8 border-b border-slate-200 dark:border-slate-800 last:border-b-0">
              <div>
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                  Section 02 · Register Tab
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  Asset Register, Maintenance History &amp; QR Stickers
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Adding plant, filtering in seconds, updating dozens of items at once, and inspecting full per-asset audit trails.
                </p>
              </div>

              {/* 2.1 Adding a Single Asset */}
              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  2.1 Adding a New Asset
                </h4>
                <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  <li>Click <strong>+ New Asset</strong> at the top right.</li>
                  <li>
                    Enter the <strong>Asset Code</strong> (e.g. <code className="font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 px-1 rounded">ME-AHU-001</code>), plain-English <strong>Description</strong>, <strong>Building / Location</strong>, and one of the 14 standard <strong>Asset Systems</strong>.
                  </li>
                  <li>
                    Pick the <strong>SFG20 Compliance Tier</strong> (Red = Statutory, Orange = Mandatory, Blue = Discretionary), <strong>BSRIA Risk Score (1–5)</strong>, <strong>PPM Frequency</strong>, and <strong>Assigned Contractor</strong>.
                  </li>
                  <li>
                    Click <strong>Save Asset</strong> (or tick <strong>Save &amp; Add Another</strong> to log multiple machines back-to-back).
                  </li>
                </ol>
                <div className="p-2.5 rounded-md bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/70 text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>Auto-clean codes:</strong> Asset codes automatically format to uppercase with clean hyphens so mobile QR scanners always read them reliably.
                  </span>
                </div>
              </div>

              {/* 2.2 Fast Filtering & Bulk Actions */}
              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  2.2 Collapsible Filter Architecture &amp; Bulk Operations
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  To keep the Asset Register fast and clutter-free, deep filter groups (<strong>Location &amp; Asset Hierarchy</strong>, <strong>Compliance &amp; Risk Standards (SFG20 / BSRIA)</strong>, and <strong>PPM &amp; Operations</strong>) stay <strong>collapsed by default</strong>—click any group header to expand it when narrowing by Building, System, SFG20 Tier, BSRIA Risk, or Contractor. Tick row checkboxes (or the top-left select-all box) to reveal the batch toolbar:
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div className="p-3 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
                    <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      Batch Edit
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                      Change status, building, system, PPM frequency, or contractor for all selected items in one step.
                    </p>
                  </div>

                  <div className="p-3 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
                    <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Copy className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      Bulk Clone
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                      Duplicate identical units (like twin pumps or fan coils) with automatic <code className="font-mono">-CLONE</code> codes.
                    </p>
                  </div>

                  <div className="p-3 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
                    <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      QR Sticker Sheet
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                      Print scannable QR plant-room labels so engineers can pull up an asset passport on their phone.
                    </p>
                  </div>

                  <div className="p-3 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
                    <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Trash2 className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                      Safe Batch Delete
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                      Protected by a confirmation screen requiring you to type <strong>DELETE</strong> to prevent accidents.
                    </p>
                  </div>
                </div>
              </div>

              {/* 2.3 Asset Card & Unified Maintenance History */}
              <div className="p-4 rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-blue-950 dark:text-blue-200 flex items-center gap-1.5">
                  <History className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  2.3 Asset Card (Passport) &amp; Maintenance History &amp; Completion Log
                </h4>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  Every asset maintains its own unified lifetime audit trail combining planned servicing and reactive callouts:
                </p>
                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  <li>• <strong>Register Callout Badges:</strong> Assets with reactive breakdowns show a clickable callout counter right in the table row—click it to jump straight into that asset&apos;s audit log.</li>
                  <li>• <strong>Asset Card (QR Passport):</strong> Click any Asset Code (or scan its plant-room QR sticker) to inspect live compliance status, contractor details, and the <strong>Reactive Callout Audit Trail</strong>.</li>
                  <li>• <strong>Asset Maintenance History &amp; Completion Log (Tab 5):</strong> Open an asset&apos;s Maintenance Log tab to view a single chronological timeline of <strong>PPM Sign-Offs</strong> and <strong>Reactive Callouts</strong>, with quick filters for <em>All</em>, <em>Callouts</em>, and <em>PPM</em>.</li>
                </ul>
              </div>
            </section>
          )}

          {/* ============================================================== */}
          {/* SECTION 03: VISUAL MONTHLY PPM SCHEDULE (NEW)                  */}
          {/* ============================================================== */}
          {shouldShow('ppm_schedule') && (
            <section id="sop-section-3" className="space-y-5 pb-8 border-b border-slate-200 dark:border-slate-800 last:border-b-0">
              <div>
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                  Section 03 · PPM Schedule Tab · 52-Week Planner &amp; Steppers
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  Visual 52-Week PPM Schedule, Status Steppers &amp; Servicing Companies
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Spot busy months at a glance, track every task through a 3-stage stepper (Scheduled &rarr; In Progress &rarr; Completed), filter urgent work in one click, and switch between three layouts.
                </p>
              </div>

              {/* Part 1: 12-Month Stacked Bar Chart + Quick Triage */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-2.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    1. The 12-Month Stacked Compliance Chart
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    At the top of PPM Schedule, each bar represents one month across the rolling year.
                    <strong> Click any month bar</strong> to immediately load that month&apos;s jobs.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-semibold">
                    <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-400">
                      <span className="w-2.5 h-2.5 rounded-xs bg-rose-600" />
                      Statutory (Legal)
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                      <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" />
                      Mandatory
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                      <span className="w-2.5 h-2.5 rounded-xs bg-slate-400" />
                      Discretionary
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-2.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    2. Quick Urgency Triage Tabs
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    One-click filters sit right below the chart so you never hunt through long lists:
                  </p>
                  <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                    <li>• <strong>Overdue:</strong> Past-due visits needing immediate action.</li>
                    <li>• <strong>Statutory:</strong> Legally mandated H&amp;S checks only.</li>
                    <li>• <strong>Unassigned:</strong> Assets with no contractor allocated yet.</li>
                    <li>• <strong>Major Annual:</strong> Heavy yearly overhauls needing extra planning.</li>
                  </ul>
                </div>
              </div>

              {/* Part 2: Pick Your View */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  3. Three Switchable Views — Pick the Best View for Your Task
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-1.5">
                    <div className="text-xs font-bold text-blue-700 dark:text-blue-400">
                      A. Contractor Board
                    </div>
                    <p className="text-[11px] text-slate-700 dark:text-slate-300">
                      <strong>Best for:</strong> Briefing vendors &amp; signing off monthly work.
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Groups due assets under each Servicing Company card. Click <strong>Copy Brief</strong> or{' '}
                      <strong>Email Brief</strong> to send their exact asset list, and tick assets to batch sign them off.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-1.5">
                    <div className="text-xs font-bold text-blue-700 dark:text-blue-400">
                      B. Calendar Grid
                    </div>
                    <p className="text-[11px] text-slate-700 dark:text-slate-300">
                      <strong>Best for:</strong> Day-by-day site access &amp; permit planning.
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Shows exact visit dates on a monthly calendar. Click any date to open the{' '}
                      <strong>Day Detail</strong> panel, see who is attending, and sign off visits on the spot.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-1.5">
                    <div className="text-xs font-bold text-blue-700 dark:text-blue-400">
                      C. 12-Month Matrix
                    </div>
                    <p className="text-[11px] text-slate-700 dark:text-slate-300">
                      <strong>Best for:</strong> Yearly planning &amp; spotting contractor peaks.
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Shows every Servicing Company across all 12 months in one clean grid. Click any numbered cell to jump straight to that vendor and month.
                    </p>
                  </div>
                </div>
              </div>

              {/* Monthly Step-by-Step Routine */}
              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  Monthly 4-Step Routine (Easy to Follow Every Month)
                </h4>
                <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  <li><strong>Clear Triage First:</strong> Click <em>Overdue</em> and <em>Unassigned</em> so no statutory item slips through the cracks.</li>
                  <li><strong>Send Briefs 2 Weeks Early:</strong> Click next month on the bar chart and send each contractor their brief from the Contractor Board.</li>
                  <li><strong>Check Clashes on Calendar:</strong> Switch to <em>Calendar</em> to avoid overlapping shutdowns or roof permits on the same day.</li>
                  <li><strong>Sign Off on Certificate Receipt:</strong> Once the service sheet arrives, click <strong>Complete / Sign Off</strong>—the system records today&apos;s date and automatically rolls the Next Due Date forward (+1M, +3M, +6M, or +1Y).</li>
                </ol>
              </div>
            </section>
          )}

          {/* ============================================================== */}
          {/* SECTION 04: REACTIVE CALLOUTS & MY JOBS KANBAN (NEW)           */}
          {/* ============================================================== */}
          {shouldShow('callouts_jobs') && (
            <section id="sop-section-4" className="space-y-5 pb-8 border-b border-slate-200 dark:border-slate-800 last:border-b-0">
              <div>
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                  Section 04 · Callouts &amp; My Jobs Tabs · Everyday Operations
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  Reactive Callouts, Asset Audit Trail, QR Portals &amp; My Jobs
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Every breakdown automatically connects to its asset card and maintenance log, while every engineer keeps a private Kanban board.
                </p>
              </div>

              {/* Plain-English Comparison Box */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold uppercase text-rose-900 dark:text-rose-300 flex items-center gap-1.5">
                      <PhoneCall className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                      Callouts (Shared Team Log)
                    </h4>
                    <span className="text-[11px] font-semibold text-rose-700 dark:text-rose-400">
                      Visible to Whole Team
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300">
                    <strong>Use Callouts when:</strong> Equipment breaks down, a contractor is
                    called out, or a defect affects the building and everyone on shift needs to see
                    its status.
                  </p>
                  <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400 pt-1">
                    <li>• <strong>Universal Asset Linking:</strong> Every callout in every company is linked by default to a real asset in that workspace&apos;s register.</li>
                    <li>• <strong>Live Open Counter:</strong> Open callouts show a live red badge count right in the top header and Home Overview.</li>
                    <li>• <strong>QR Portals &amp; Sticker Studio:</strong> Switch to <em>QR Portals &amp; Stickers</em> inside Callouts to print public fault-reporting stickers whose submissions land in an inbox ready to dispatch as linked callouts.</li>
                  </ul>
                </div>

                <div className="p-4 rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold uppercase text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                      <Lock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      My Jobs (Your Private Board)
                    </h4>
                    <span className="text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                      Private to Your Login
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300">
                    <strong>Use My Jobs when:</strong> You want to track your own personal to-dos,
                    quotes, follow-ups, or snagging reminders without cluttering the shared team log.
                  </p>
                  <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400 pt-1">
                    <li>• Strictly private—only your signed-in account can view or edit your board.</li>
                    <li>• Includes a visual <strong>My Jobs Progress Breakdown</strong> dashboard and syncs across desktop and mobile.</li>
                    <li>• Shows your active open count right on the <strong>My Jobs</strong> tab and <strong>Daily Work Hub</strong>.</li>
                  </ul>
                </div>
              </div>

              {/* Reactive Breakdown Dispatch, Company QR Page & Engineer Mobile App */}
              <div className="p-4 rounded-lg border border-teal-200 dark:border-teal-900/60 bg-teal-50/40 dark:bg-teal-950/20 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs font-bold uppercase tracking-wider text-teal-950 dark:text-teal-200">
                    In-House Reactives, Zero-Login Occupant QR Portal &amp; Offline Engineer Mobile PWA
                  </div>
                  <span className="text-[11px] font-semibold text-teal-700 dark:text-teal-400">
                    Reported &rarr; In Progress &rarr; Parts / On Hold &rarr; Completed
                  </span>
                </div>
                <ul className="space-y-1 text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                  <li>• <strong>Dedicated Company Breakdown QR &amp; Occupant Portal:</strong> Open <em>In-House Reactives &rarr; Company QR &amp; Mobile</em> (or <em>More &rarr; Occupant Fault Portal</em>) to print your scannable QR poster or share the zero-login <code className="font-mono">/report</code> form. Reporters select <strong>Type of Breakdown</strong> and <strong>Priority</strong> (P1 Emergency, P2 Urgent, P3 Routine), logging straight into <strong>Reported</strong> with a <span className="font-mono">BRK-XXXX</span> tracking reference.</li>
                  <li>• <strong>4-Stage Visual Job Status Steppers:</strong> Every reactive card, callout slip, and Home Overview work item shows a clean horizontal progress stepper—highlighting <em>Parts / On Hold</em> in amber and overdue jobs in red so bottlenecks stand out instantly.</li>
                  <li>• <strong>Assign or Self-Claim + Live Work Timer:</strong> Managers assign/reassign engineers from the board, or engineers tap <strong>Claim &amp; Start</strong>, run live work timers, pause with parts/access reasons, add timestamped notes, and close out with a resolution summary.</li>
                  <li>• <strong>Offline-Ready Engineer Mobile PWA:</strong> Click <strong>Engineer Mobile</strong> in the top bar (or scan the Engineer QR on a phone and sign in with Company Code + 6-digit PIN), then tap <strong>Save App</strong> to add it to your Home Screen—job cards keep working in basements and plant rooms and sync automatically when signal returns.</li>
                </ul>
              </div>

              {/* Callout-to-Asset Click-Through Audit Trail */}
              <div className="p-4 rounded-lg border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-950 dark:text-indigo-200">
                  <Link2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span>Connected Callout &harr; Asset Audit Trail (Default Across All Companies)</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-700 dark:text-slate-300">
                  <div className="p-3 rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="font-bold text-slate-900 dark:text-white">
                      Click any Asset Code &rarr; Opens Asset Card
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                      In the Callout Table, Callout Cards, Callout Detail Slip, Home Overview, or Daily Work Hub, click any blue <strong>Asset Code</strong> pill to immediately open that machine&apos;s <strong>Asset Card (Passport)</strong>.
                    </p>
                  </div>
                  <div className="p-3 rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="font-bold text-slate-900 dark:text-white">
                      Click Callout Ref / History &rarr; Opens Maintenance Log
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                      Click the <strong>History</strong> button on any callout (or a callout badge in the Register) to jump directly into that asset&apos;s <strong>Asset Maintenance History &amp; Completion Log</strong> with that callout highlighted in context alongside its PPM history.
                    </p>
                  </div>
                </div>
              </div>

              {/* Visual 4-Column Kanban Flow */}
              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-3">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  How the 4-Column My Jobs Kanban Board Works (Drag &amp; Drop)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  {[
                    { step: '1. Aware', desc: 'Logged on your radar; not started yet.' },
                    { step: '2. Started', desc: 'Initial check, quote, or parts order underway.' },
                    { step: '3. Ongoing', desc: 'Active work in progress or awaiting vendor visit.' },
                    { step: '4. Completed', desc: 'Done and archived cleanly off your active count.' },
                  ].map((col, i) => (
                    <div
                      key={col.step}
                      className="p-3 rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1"
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
                        <span>{col.step}</span>
                        {i < 3 && <ArrowRight className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />}
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">{col.desc}</p>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  <strong>Tip:</strong> Simply drag and drop any card from one column to the next (or use the status menu on mobile) as work progresses.
                </p>
              </div>
            </section>
          )}

          {/* ============================================================== */}
          {/* SECTION 05: RISK & COMPLIANCE + APPROVED CONTRACTORS           */}
          {/* ============================================================== */}
          {shouldShow('risk_contractors') && (
            <section id="sop-section-5" className="space-y-5 pb-8 border-b border-slate-200 dark:border-slate-800 last:border-b-0">
              <div>
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                  Section 05 · More ▾ Menu · Governance &amp; Vendors
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  Risk &amp; Compliance Intelligence &amp; Approved Contractors
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  How managers monitor campus compliance health and manage specialist servicing companies.
                </p>
              </div>

              {/* Risk & Compliance */}
              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                  <BarChart3 className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                  5.1 Using More &rarr; Risk &amp; Compliance
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  <li>• <strong>Live KPI Cards:</strong> Instant readouts of Statutory Compliance %, Overdue counts, and critical Score 5 exposure.</li>
                  <li>• <strong>Quarterly Completion Trend:</strong> Shows whether compliance is improving quarter-by-quarter for governors and auditors.</li>
                  <li>• <strong>BSRIA Risk × Building Heatmap:</strong> Highlights which campus buildings hold the most Score 4–5 critical plant so you can focus attention there first.</li>
                  <li>• <strong>&gt;5 Overdue Alert Banner:</strong> Appears automatically whenever more than 5 assets become overdue so nothing stays hidden.</li>
                </ul>
              </div>

              {/* Contractors Directory */}
              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  5.2 Using More &rarr; Contractors (Two-Way Linking)
                </h4>
                <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  <li>Click <strong>More &rarr; Contractors</strong> and press <strong>+ Add Contractor</strong> to onboard a vendor (Company Name, Trade, Account Ref, Lead Contact, <strong>24/7 Emergency Hotline</strong>, and SLA).</li>
                  <li><strong>Link Vendor &rarr; Assets:</strong> Assign a contractor inside any asset row or via <strong>Batch Edit</strong> in the Register.</li>
                  <li><strong>Inspect Vendor &rarr; Assets:</strong> Click <strong>View Assigned Assets</strong> on any contractor card to filter the Register instantly to just their equipment.</li>
                </ol>
                <div className="p-2.5 rounded-md bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/70 text-amber-900 dark:text-amber-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>Safe deletion:</strong> Removing a contractor automatically marks their linked assets as <em>Unassigned</em> (and flags them in PPM Triage) so no machine is silently forgotten.
                  </span>
                </div>
              </div>
            </section>
          )}

          {/* ============================================================== */}
          {/* SECTION 06: DATA HUB, SMART INGESTION & COMPLIANCE EXPORTS     */}
          {/* ============================================================== */}
          {shouldShow('ingestion_exports') && (
            <section id="sop-section-6" className="space-y-5 pb-8 border-b border-slate-200 dark:border-slate-800 last:border-b-0">
              <div>
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                  Section 06 · Data ▾ 2-Column Menu &amp; Full Data Hub
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  Data Hub: Legacy System Imports, 1-Click Undo &amp; Compliance Packs
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Bring in any spreadsheet exported from legacy systems cleanly with column mapping and smart merge, reverse mistakes in one click, and generate scoped audit-ready exports.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                    <UploadCloud className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    Left Column: Data Ingestion (Data ▾ / Data Hub)
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                    <li>• <strong>Interactive Column Mapping:</strong> Upload any Excel (.xlsx) or CSV register exported from legacy systems or contractors and map its columns visually to standard CAFM fields—no rigid template required.</li>
                    <li>• <strong>Smart Merge by Asset Code:</strong> Choose <em>Smart Merge</em> (updates matching Asset Codes &amp; adds new rows with zero duplicates), <em>Append</em>, or <em>Replace</em>.</li>
                    <li>• <strong>Row-by-Row Validation Preview:</strong> Review and fix missing codes, dates, or invalid statuses inline before anything is committed.</li>
                    <li>• <strong>CAFM Templates, PPM &amp; Contractors:</strong> Download clean Excel/CSV starter templates, bulk-update SFG20 PPM schedules, or merge Contractors &amp; Callouts.</li>
                  </ul>
                </div>

                <div className="p-4 rounded-lg border border-sky-200 dark:border-sky-900/70 bg-sky-50/60 dark:bg-sky-950/30 space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-sky-900 dark:text-sky-300 flex items-center gap-1.5">
                    <RotateCcw className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    Safety Net: 1-Click Undo &amp; Full Data Hub
                  </h4>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    Uploaded the wrong spreadsheet? Immediately click <strong>Undo</strong> on the
                    top notice banner. The app restores your exact pre-import data locally and in
                    the cloud—and logs the rollback in the Change Log.
                  </p>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    Need to run several imports or downloads together? Click{' '}
                    <strong>Open Full Data Hub</strong> at the bottom of the wide{' '}
                    <strong>Data ▾</strong> menu for a dedicated full-screen workspace.
                  </p>
                </div>
              </div>

              {/* Export Cards */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  Right Column: Export &amp; Reports (Scoped Exports &amp; Compliance Packs)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
                    <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      Scoped Asset Exports
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                      Export <strong>All</strong>, <strong>Filtered</strong>, or <strong>Selected</strong> assets as styled Excel (.xlsx) or raw CSV—plus direct <strong>Contractors</strong> and <strong>Callouts</strong> sheets.
                    </p>
                  </div>

                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
                    <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <FileCheck className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                      One-Click Compliance Packs
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                      Instantly generate a <strong>Statutory SFG20 Pack</strong> or <strong>Overdue / Due &le;30d Pack</strong> in Excel, CSV, or PDF for audits and governor meetings.
                    </p>
                  </div>

                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
                    <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <CalendarRange className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      52-Week PPM Matrix
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                      Full annual week-by-week statutory maintenance plan workbook formatted for contractors.
                    </p>
                  </div>

                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
                    <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      PDF Report &amp; QR Sheets
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                      Formal PDF compliance report for insurers plus printable A4 plant-room QR label sheets.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ============================================================== */}
          {/* SECTION 07: CHANGE LOG, ACCESS & CLOUD BACKUPS                 */}
          {/* ============================================================== */}
          {shouldShow('governance_backups') && (
            <section id="sop-section-7" className="space-y-5 pb-8 border-b border-slate-200 dark:border-slate-800 last:border-b-0">
              <div>
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                  Section 07 · Audit, Security &amp; Recovery
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  Change Log, Team Access &amp; Section-Scoped Cloud Backups
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  How data stays synced, audited, isolated to each company workspace, and easy to recover.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                    <History className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    Shared Change Log, Access &amp; Company Governance
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                    <li>• <strong>Estate Change Log &amp; Per-Asset History:</strong> Shared Change Log (More ▾) records every edit, sign-off, and import, while each asset&apos;s Maintenance History tab keeps its complete PPM &amp; Callout audit trail.</li>
                    <li>• <strong>Google Sign-In &amp; 6-Digit PINs (More &rarr; Users):</strong> Managers use Google Sign-In while Company Admins provision frictionless 6-digit plant-room PIN logins and manage team roles.</li>
                    <li>• <strong>Multi-Company Workspaces &amp; RLS Audit (More &rarr; Companies):</strong> Super Admins create isolated workspaces, rotate Private Company Codes, <strong>Suspend / Reactivate</strong> or <strong>Delete</strong> any registered company workspace (including JAM College), and run live <strong>Row-Level Security (RLS) Isolation Audit</strong> probes on demand.</li>
                  </ul>
                </div>

                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                    <CloudDownload className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    Real-Time Sync &amp; Offline Resilience
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                    <li>• <strong>Live Sync:</strong> Updates made on one device appear automatically on all signed-in team devices.</li>
                    <li>• <strong>Basement Plant-Room Safety:</strong> If Wi-Fi drops, your browser saves locally and syncs once reconnected.</li>
                    <li>• <strong>Daily Snapshots:</strong> The app saves an automatic daily snapshot plus a snapshot before every Excel import.</li>
                  </ul>
                </div>
              </div>

              {/* Section-Scoped Restore */}
              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  How to Restore Only One Section (Without Overwriting Everything Else)
                </h4>
                <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  <li>Open <strong>Data &rarr; Database Snapshots &amp; Backups</strong> (or the Restore Backup screen).</li>
                  <li>Choose a timestamped Daily Snapshot, Pre-Import Snapshot, or Live Cloud backup.</li>
                  <li>
                    Pick your exact <strong>Scope</strong>: restore the <strong>Full System</strong>, OR select only <strong>Asset Register</strong>, <strong>PPM Schedule</strong>, <strong>Contractors</strong>, or <strong>Reactive Callouts</strong> so healthy sections stay untouched.
                  </li>
                  <li>Click <strong>Restore</strong>—recovered records immediately sync back to your workspace.</li>
                </ol>
              </div>
            </section>
          )}

          {/* ============================================================== */}
          {/* SECTION 08: QUICK ANSWERS & TROUBLESHOOTING                    */}
          {/* ============================================================== */}
          {shouldShow('troubleshooting') && (
            <section id="sop-section-8" className="space-y-5 pb-4">
              <div>
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                  Section 08 · Everyday Help
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  Quick Answers &amp; Troubleshooting
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Fast plain-English solutions to the most common questions on site.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-1">
                  <div className="font-bold text-slate-900 dark:text-white">
                    Why are some assets hidden in the Register?
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    An active filter (Building, System, SFG20 Tier, or Contractor) is still selected. Click <strong>Clear Filters</strong> in the filter bar to show everything again.
                  </p>
                </div>

                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-1">
                  <div className="font-bold text-slate-900 dark:text-white">
                    Can anyone else see my &ldquo;My Jobs&rdquo; Kanban cards?
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    No. <strong>My Jobs</strong> is strictly private to your signed-in account. If the whole team needs to see a breakdown, log it in <strong>Callouts</strong> instead.
                  </p>
                </div>

                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-1">
                  <div className="font-bold text-slate-900 dark:text-white">
                    I imported the wrong Excel sheet—how do I fix it?
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Click <strong>Undo</strong> in the top notice banner right away, or open <strong>Data &rarr; Database Snapshots &amp; Backups</strong> to restore the automatic pre-import snapshot.
                  </p>
                </div>

                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-1">
                  <div className="font-bold text-slate-900 dark:text-white">
                    How do I sign off a PPM visit and update next year&apos;s date?
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Open <strong>PPM Schedule</strong>, tick the completed item on the Contractor Board (or click its date on the Calendar Grid), and sign it off—the Next Due Date advances automatically.
                  </p>
                </div>

                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-1">
                  <div className="font-bold text-slate-900 dark:text-white">
                    How do I print QR stickers for a plant room?
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Select the equipment checkboxes in the Register and click <strong>QR Sheet</strong> (or open <strong>Data &rarr; Print QR Sticker Sheet</strong>).
                  </p>
                </div>

                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-1">
                  <div className="font-bold text-slate-900 dark:text-white">
                    How do I jump from a Callout to its Asset Card or full repair history?
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Click any blue <strong>Asset Code</strong> in Callouts, Home Overview, or Daily Work Hub to open the <strong>Asset Card</strong>. Click the callout&apos;s <strong>History</strong> button (or its badge in the Register) to jump directly into that asset&apos;s <strong>Asset Maintenance History &amp; Completion Log</strong>.
                  </p>
                </div>

                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-1">
                  <div className="font-bold text-slate-900 dark:text-white">
                    How do I customize which tabs show in my top navigation bar?
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Open <strong>More ▾ &rarr; Customize Navigation</strong> and drag section cards between <strong>Main Navigation Bar</strong>, <strong>More Dropdown Menu</strong>, and <strong>Hidden Sections</strong>. You can also rename labels or switch between Default and Compact presets anytime.
                  </p>
                </div>

                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-1">
                  <div className="font-bold text-slate-900 dark:text-white">
                    How do I migrate a register exported from a legacy system without duplicates?
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Open <strong>Data &rarr; Data Ingestion</strong> (or <strong>Open Full Data Hub</strong>), drop in your Excel/CSV export from legacy systems, map your columns, and select <strong>Smart Merge by Asset Code</strong>. Virtual parent header rows are segregated automatically and matching codes update cleanly in place.
                  </p>
                </div>

                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-1">
                  <div className="font-bold text-slate-900 dark:text-white">
                    How do I move or minimize the 11-Step Guided Tour so it doesn&apos;t get in the way?
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    The Guided Tour opens as a compact bottom <strong>floating tab</strong>. Use the Left/Right dock button to move corners, click the tab to expand or collapse details, or hit any <strong>Try It Live</strong> button—it automatically collapses while you interact with the live screen.
                  </p>
                </div>

                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-1">
                  <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <SunMoon className="w-3.5 h-3.5 text-amber-500" />
                    How do I switch between Light and Dark Mode?
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Click the Sun / Moon icon in the top-right header. Every screen, filter bar, calendar, Data Hub, and guide remembers your preference.
                  </p>
                </div>
              </div>

              {/* Plant Room Binder Print Card */}
              <div className="p-4 rounded-lg bg-slate-900 dark:bg-slate-900 border border-slate-800 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="font-bold text-xs uppercase tracking-wider text-slate-100">
                    Plant Room &amp; Estates Office Binder Copy
                  </h4>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    Print all 8 sections of this manual for the estates control room or new-starter induction pack.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-slate-900 bg-white hover:bg-slate-100 rounded-md cursor-pointer shrink-0"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-800" />
                  <span>Print Complete SOP</span>
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Bottom Footer */}
        <footer className="bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-5 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0 text-xs">
          <div className="flex items-center gap-2">
            {!showAllSections && !normalizedQuery ? (
              <>
                <button
                  type="button"
                  disabled={!prevSection}
                  onClick={() => prevSection && setActiveSection(prevSection.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Previous</span>
                </button>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums px-1">
                  {String(activeIndex + 1).padStart(2, '0')} / {String(GUIDE_SECTIONS.length).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  disabled={!nextSection}
                  onClick={() => nextSection && setActiveSection(nextSection.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-[11px]">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Estates CAFM SOP · Version 6.0</span>
              </div>
            )}
          </div>

          <button
            id="btn-close-sop-footer"
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-md text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 transition-colors cursor-pointer"
          >
            Close Guide
          </button>
        </footer>
      </div>
    </div>
  );
};
