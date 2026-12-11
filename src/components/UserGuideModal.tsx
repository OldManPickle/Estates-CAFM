import React, { useState } from 'react';
import { BRAND_ICON_SRC, BRAND_NAME } from '../utils/branding';
import { 
  X, 
  FileText, 
  Printer, 
  Search, 
  CheckCircle2, 
  AlertTriangle, 
  ShieldAlert, 
  Info, 
  Users, 
  Shield, 
  Clock, 
  Layers, 
  Wrench, 
  FileCheck, 
  QrCode, 
  BarChart3, 
  HelpCircle, 
  ClipboardList,
  Building2,
  PhoneCall,
  SlidersHorizontal,
  Check,
  Trash2,
  UploadCloud,
  CloudDownload,
  RotateCcw,
  TableProperties,
  ArrowRight,
  Download,
  Database,
  CalendarRange,
  Copy
} from 'lucide-react';

interface UserGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type GuideSectionId = 
  | 'overview' 
  | 'assets' 
  | 'contractors' 
  | 'ingestion' 
  | 'reporting' 
  | 'cloud_backups' 
  | 'troubleshooting';

interface GuideSectionDef {
  id: GuideSectionId;
  number: string;
  title: string;
  shortTitle: string;
  icon: React.ElementType;
}

const GUIDE_SECTIONS: GuideSectionDef[] = [
  { id: 'overview', number: '01', title: 'System Overview & Navigation', shortTitle: '01. Overview', icon: Shield },
  { id: 'assets', number: '02', title: 'Asset Lifecycle & Bulk Management', shortTitle: '02. Asset Management', icon: Layers },
  { id: 'contractors', number: '03', title: 'Contractor Directory & Two-Way Assignments', shortTitle: '03. Contractors', icon: Users },
  { id: 'ingestion', number: '04', title: 'Data Ingestion & One-Click Undo Rollback', shortTitle: '04. Data Ingestion & Undo', icon: UploadCloud },
  { id: 'reporting', number: '05', title: 'Reporting, Auditing & Compliance Exports', shortTitle: '05. Exports & Audits', icon: FileCheck },
  { id: 'cloud_backups', number: '06', title: 'Cloud Sync, Daily Snapshots & Disaster Recovery', shortTitle: '06. Cloud & Backups', icon: CloudDownload },
  { id: 'troubleshooting', number: '07', title: 'Troubleshooting, FAQs & Plant Room Reference', shortTitle: '07. Troubleshooting', icon: HelpCircle },
];

export const UserGuideModal: React.FC<UserGuideModalProps> = ({ isOpen, onClose }) => {
  const [activeSection, setActiveSection] = useState<GuideSectionId | 'all'>('overview');
  const [searchQuery, setSearchQuery] = useState('');

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const isSearchMatch = (text: string) => {
    if (!searchQuery.trim()) return true;
    return text.toLowerCase().includes(searchQuery.toLowerCase().trim());
  };

  return (
    <div 
      id="user-guide-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/70 dark:bg-slate-950/85 backdrop-blur-xs overflow-y-auto animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-guide-title"
    >
      <div 
        id="user-guide-modal-container"
        className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl border-2 border-slate-300 dark:border-slate-700 w-full max-w-5xl overflow-hidden my-4 sm:my-8 flex flex-col max-h-[92vh]"
      >
        {/* Modal Top Header */}
        <div className="bg-slate-900 dark:bg-slate-950 text-white px-5 sm:px-7 py-4 flex flex-wrap items-center justify-between gap-3 border-b-2 border-slate-950 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 p-1 rounded-lg bg-white border border-slate-700 shrink-0 shadow-xs flex items-center justify-center">
              <img
                src={BRAND_ICON_SRC}
                alt={BRAND_NAME}
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-400/30">
                  Document Ref: SOP-EST-2026-V3
                </span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest hidden sm:inline">
                  Approved CAFM Protocol &amp; Contractor Framework
                </span>
              </div>
              <h2 id="user-guide-title" className="text-base sm:text-lg font-black tracking-tight text-white uppercase mt-0.5">
                Standard Operating Procedure (SOP) &amp; CAFM User Guide
              </h2>
              <p className="text-xs text-slate-300 font-medium hidden sm:block">
                Operational Compliance Manual for Estates Engineering, Supervisors &amp; Facilities Management
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              id="print-sop-btn"
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors cursor-pointer"
              title="Print standard operating procedure for plant room binder"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Print SOP</span>
            </button>
            <button
              id="close-guide-modal-btn"
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              aria-label="Close user manual"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Sub-toolbar: Search & Section Selector */}
        <div className="bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 px-4 sm:px-7 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          {/* Quick Search */}
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="guide-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Quick search procedures (e.g. add asset, batch edit, undo, cloud backup, contractor)..."
              className="w-full pl-9 pr-8 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Section Navigation Tabs */}
        <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-7 overflow-x-auto shrink-0 flex gap-2 py-2">
          {GUIDE_SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const isCurrent = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                id={`guide-nav-tab-${sec.id}`}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer border ${
                  isCurrent
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200 border-blue-300 dark:border-blue-700 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 border-transparent'
                }`}
              >
                <span className={`text-[10px] font-black px-1.5 py-0.5 rounded ${
                  isCurrent ? 'bg-blue-800 dark:bg-blue-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}>
                  {sec.number}
                </span>
                <Icon className={`w-3.5 h-3.5 ${isCurrent ? 'text-blue-700 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}`} />
                <span>{sec.shortTitle}</span>
              </button>
            );
          })}
        </div>

        {/* Main Content Area */}
        <div className="p-5 sm:p-8 overflow-y-auto flex-1 space-y-10 text-slate-800 dark:text-slate-200 text-xs sm:text-sm leading-relaxed">
          
          {/* ========================================== */}
          {/* SECTION 1: System Overview & Navigation */}
          {/* ========================================== */}
          {(activeSection === 'overview' || activeSection === 'all') && isSearchMatch('overview navigation header register compliance contractors view') && (
            <section id="sop-section-1" className="space-y-5 pb-6 border-b border-slate-200 dark:border-slate-800 last:border-b-0">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-blue-900 dark:bg-blue-800 text-white font-black flex items-center justify-center text-sm shrink-0">
                  01
                </span>
                <div>
                  <h3 className="text-base sm:text-lg font-black uppercase tracking-tight text-slate-900 dark:text-white">
                    System Overview &amp; Core Navigation
                  </h3>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Application Architecture, View Modes &amp; Global Actions
                  </p>
                </div>
              </div>

              {/* Core Purpose Callout */}
              <div className="p-4 rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border-2 border-blue-200 dark:border-blue-800/70 space-y-2">
                <h4 className="text-xs sm:text-sm font-black text-blue-950 dark:text-blue-200 uppercase flex items-center gap-2">
                  <Shield className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  Statutory Duty &amp; Golden Thread Verification
                </h4>
                <p className="text-xs text-blue-900 dark:text-blue-200/90">
                  The Estates CAFM &amp; Planned Preventative Maintenance (PPM) Tracker enforces statutory compliance under the <strong>Building Safety Act 2022</strong>, <strong>SFG20 maintenance standards</strong>, and <strong>BSRIA BG 29 risk scoring</strong>. It maintains an immutable audit trail for every asset, service schedule, and assigned contractor.
                </p>
              </div>

              {/* Primary Views Breakdown */}
              <div className="space-y-3">
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                  Primary Application Views
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Switch between functional views using the central segmented tabs in the top navigation bar:
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 shadow-2xs space-y-1.5">
                    <div className="flex items-center gap-2">
                      <TableProperties className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                      <span className="font-bold text-slate-900 dark:text-white text-xs">Asset Register</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      High-density operational table showing all equipment, building locations, SFG20 codes, service frequencies, next due dates, and assigned contractors.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 shadow-2xs space-y-1.5">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
                      <span className="font-bold text-slate-900 dark:text-white text-xs">Estate Compliance &amp; Risk</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Live KPI cards, BSRIA risk matrix, statutory SFG20 tier distributions, overdue maintenance alerts, and 52-week compliance heatmaps.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 shadow-2xs space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                      <span className="font-bold text-slate-900 dark:text-white text-xs">Contractors Directory</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Approved vendor directory with trade categories, primary engineer contacts, 24/7 emergency hotlines, SLA response terms, and linked asset inventories.
                    </p>
                  </div>
                </div>
              </div>

              {/* Global Header Actions */}
              <div className="space-y-2">
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                  Top Bar Action Controls
                </h4>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <li className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-start gap-2">
                    <strong className="text-blue-900 dark:text-blue-300 font-bold whitespace-nowrap">+ New Asset:</strong>
                    <span className="text-slate-600 dark:text-slate-300">Opens the modal window to commission and log a new physical or virtual asset.</span>
                  </li>
                  <li className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-start gap-2">
                    <strong className="text-blue-900 dark:text-blue-300 font-bold whitespace-nowrap">Data:</strong>
                    <span className="text-slate-600 dark:text-slate-300">Accesses Ingestion (Excel registers, PPM schedules, Contractors) and Exports (Excel, CSV, PDF, PPM Matrix).</span>
                  </li>
                  <li className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-start gap-2">
                    <strong className="text-blue-900 dark:text-blue-300 font-bold whitespace-nowrap">Sync / Cloud:</strong>
                    <span className="text-slate-600 dark:text-slate-300">Monitors real-time Firestore database connection, Google login status, and manual push/pull options.</span>
                  </li>
                  <li className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-start gap-2">
                    <strong className="text-blue-900 dark:text-blue-300 font-bold whitespace-nowrap">SOP:</strong>
                    <span className="text-slate-600 dark:text-slate-300">Launches this Standard Operating Procedure manual with quick keyword searching and printable layout.</span>
                  </li>
                </ul>
              </div>
            </section>
          )}

          {/* ========================================== */}
          {/* SECTION 2: Asset Lifecycle & Bulk Management */}
          {/* ========================================== */}
          {(activeSection === 'assets' || activeSection === 'all') && isSearchMatch('asset new bulk batch edit clone delete qr create commission') && (
            <section id="sop-section-2" className="space-y-6 pb-6 border-b border-slate-200 dark:border-slate-800 last:border-b-0">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-blue-900 dark:bg-blue-800 text-white font-black flex items-center justify-center text-sm shrink-0">
                  02
                </span>
                <div>
                  <h3 className="text-base sm:text-lg font-black uppercase tracking-tight text-slate-900 dark:text-white">
                    Asset Lifecycle &amp; Bulk Management
                  </h3>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Commissioning New Plant, Mass Attribute Updates, QR Badging &amp; Deletion
                  </p>
                </div>
              </div>

              {/* 2.1 Adding a New Asset (Single Entry) */}
              <div className="space-y-3 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 shadow-2xs">
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white uppercase flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-900 dark:text-blue-200 text-[10px] font-black">2.1</span>
                  Adding a New Asset (Single Entry Procedure)
                </h4>
                
                <ol className="list-decimal list-inside space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  <li>
                    Click the <strong>[+ New Asset]</strong> button located at the top-right of the navigation bar.
                  </li>
                  <li>
                    Fill in the required <strong>General Details</strong>:
                    <ul className="list-disc list-inside pl-4 mt-1 space-y-0.5 text-slate-600 dark:text-slate-400">
                      <li><strong>Asset Code:</strong> Must follow the Estates CAFM standard format (e.g., <code className="font-mono bg-slate-100 dark:bg-slate-700/80 text-slate-800 dark:text-slate-200 px-1 rounded">ME-AHU-001</code>, <code className="font-mono bg-slate-100 dark:bg-slate-700/80 text-slate-800 dark:text-slate-200 px-1 rounded">LH-BLR-002</code>).</li>
                      <li><strong>Description:</strong> Clear engineering title (e.g., <em>Air Handling Unit Supply Fan</em>).</li>
                      <li><strong>Building &amp; Floor/Room:</strong> Select from London House, William Goodenough House, The Mecklenburgh, etc.</li>
                      <li><strong>Asset System:</strong> Categorize under HVAC, Electrical, Public Health, Life Safety, Fabric, or Mechanical.</li>
                    </ul>
                  </li>
                  <li>
                    Assign <strong>Statutory Compliance &amp; PPM Parameters</strong>:
                    <ul className="list-disc list-inside pl-4 mt-1 space-y-0.5 text-slate-600 dark:text-slate-400">
                      <li><strong>SFG20 Tier:</strong> Select <em>Statutory</em> (legal duty), <em>Mandatory</em> (building regs), or <em>Advisory</em> (manufacturer best practice).</li>
                      <li><strong>PPM Frequency:</strong> Set maintenance cycle (e.g. <em>Monthly</em>, <em>Quarterly</em>, <em>Annually</em>).</li>
                      <li><strong>Assigned Contractor:</strong> Pick an approved specialist vendor from the directory dropdown.</li>
                    </ul>
                  </li>
                  <li>
                    Optionally verify the live <strong>QR Code Preview</strong> generated in real time for plant room labelling.
                  </li>
                  <li>
                    Click <strong>[Commission &amp; Save Asset]</strong> to log the record into the database, or check <strong>Save &amp; Add Another</strong> to rapidly register multiple plant items sequentially.
                  </li>
                </ol>

                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 rounded-lg text-emerald-900 dark:text-emerald-200 text-xs flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>Tip:</strong> The Asset Code automatically forces clean uppercase letters and replaces invalid punctuation with standard hyphens to ensure barcode scanner and mobile camera compatibility.</span>
                </div>
              </div>

              {/* 2.2 Bulk Asset Managing & Batch Operations */}
              <div className="space-y-3 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 shadow-2xs">
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white uppercase flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-900 dark:text-blue-200 text-[10px] font-black">2.2</span>
                  Bulk Asset Managing &amp; Batch Operations
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  When performing estate-wide adjustments, reallocating maintenance vendors, or updating locations, manage assets in bulk rather than editing records one by one:
                </p>

                <ol className="list-decimal list-inside space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  <li>
                    <strong>Select Assets:</strong> Use the row checkboxes on the left side of the Asset Register table. To select all visible rows matching current filters, click the master checkbox in the table header.
                  </li>
                  <li>
                    <strong>Open Batch Edit:</strong> The floating batch action bar will appear showing the number of selected assets. Click <strong>[Batch Edit Selected]</strong>.
                  </li>
                  <li>
                    <strong>Select Attributes to Mass-Update:</strong>
                    <ul className="list-disc list-inside pl-4 mt-1 space-y-0.5 text-slate-600 dark:text-slate-400">
                      <li><strong>Operational Status:</strong> Mass switch assets between <em>In Service</em>, <em>Requires Maintenance</em>, <em>Offline</em>, or <em>Decommissioned</em>.</li>
                      <li><strong>Building &amp; Location:</strong> Bulk move assets to a new building or wing.</li>
                      <li><strong>Asset System:</strong> Reclassify a group of equipment.</li>
                      <li><strong>PPM Frequency:</strong> Align maintenance cycles across an entire system.</li>
                      <li><strong>Assigned Contractor:</strong> Bulk reassign all selected assets to a new contractor or service provider in one click.</li>
                    </ul>
                  </li>
                  <li>
                    Click <strong>[Apply Batch Changes]</strong>. The changes are immediately written to local storage and mirrored to the Firestore database.
                  </li>
                </ol>

                {/* Additional Bulk Actions */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                  <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                    <strong className="text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Copy className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                      Bulk Clone Selected
                    </strong>
                    <span className="text-[11px] text-slate-600 dark:text-slate-400">Duplicates chosen assets with an auto-incremented suffix (e.g. <code className="font-mono text-slate-700 dark:text-slate-300">-CLONE1</code>) for rapid repeat commissioning.</span>
                  </div>

                  <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                    <strong className="text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5 text-purple-700 dark:text-purple-400" />
                      Batch QR Sticker Sheet
                    </strong>
                    <span className="text-[11px] text-slate-600 dark:text-slate-400">Click <strong>[QR Sheet]</strong> in the toolbar to generate an Avery-compliant printable sticker sheet for physical asset labelling.</span>
                  </div>

                  <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                    <strong className="text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Trash2 className="w-3.5 h-3.5 text-rose-700 dark:text-rose-400" />
                      Batch Deletion
                    </strong>
                    <span className="text-[11px] text-slate-600 dark:text-slate-400">Click <strong>[Delete Selected]</strong> in the batch bar. A safety modal will require typing <strong>DELETE</strong> before purging the records.</span>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ========================================== */}
          {/* SECTION 3: Contractor Management & Two-Way Assignments */}
          {/* ========================================== */}
          {(activeSection === 'contractors' || activeSection === 'all') && isSearchMatch('contractor vendor assign assignment telephone emergency trade directory') && (
            <section id="sop-section-3" className="space-y-6 pb-6 border-b border-slate-200 dark:border-slate-800 last:border-b-0">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-blue-900 dark:bg-blue-800 text-white font-black flex items-center justify-center text-sm shrink-0">
                  03
                </span>
                <div>
                  <h3 className="text-base sm:text-lg font-black uppercase tracking-tight text-slate-900 dark:text-white">
                    Contractor Directory &amp; Two-Way Asset Assignments
                  </h3>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Vendor Onboarding, Emergency Hotlines, SLA Governance &amp; Machinery Allocation
                  </p>
                </div>
              </div>

              {/* 3.1 Adding a New Contractor */}
              <div className="space-y-3 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 shadow-2xs">
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white uppercase flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-900 dark:text-blue-200 text-[10px] font-black">3.1</span>
                  Adding a New Contractor / Specialist Vendor
                </h4>
                
                <ol className="list-decimal list-inside space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  <li>
                    Switch to the <strong>Contractors Directory</strong> view by clicking the <strong>[Contractors]</strong> tab in the top navigation bar.
                  </li>
                  <li>
                    Click the <strong>[+ Add Contractor]</strong> button at the top-right of the directory header.
                  </li>
                  <li>
                    Complete the vendor onboarding fields:
                    <ul className="list-disc list-inside pl-4 mt-1 space-y-0.5 text-slate-600 dark:text-slate-400">
                      <li><strong>Company Name &amp; Account Number:</strong> Unique trade identifier (e.g., <em>Apex Water Hygiene Ltd</em>, Ref: <code className="font-mono bg-slate-100 dark:bg-slate-700/80 text-slate-800 dark:text-slate-200 px-1 rounded">APEX-HYG-01</code>).</li>
                      <li><strong>Primary Trade Category:</strong> Select from Water Hygiene, Mechanical &amp; Gas, Electrical &amp; Fire, Lifts &amp; Conveyance, Refrigeration, etc.</li>
                      <li><strong>Key Contacts:</strong> Lead engineer/account manager name, office telephone, and email address.</li>
                      <li><strong>24/7 Emergency Hotline:</strong> Mandatory phone number for after-hours plant room callouts (e.g. major burst pipe, lift entrapment, boiler lock-out).</li>
                      <li><strong>SLA Response Tier:</strong> Defined SLA agreement (e.g., <em>2-Hour Emergency / 24-Hour Routine</em>).</li>
                      <li><strong>SFG20 Disciplines:</strong> Select statutory and advisory disciplines the vendor is accredited to certify.</li>
                    </ul>
                  </li>
                  <li>
                    Click <strong>[Save Contractor Record]</strong>. The vendor is immediately available throughout all asset assignment pickers across the CAFM platform.
                  </li>
                </ol>
              </div>

              {/* 3.2 Two-Way Assignment Workflows */}
              <div className="space-y-4 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 shadow-2xs">
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white uppercase flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-900 dark:text-blue-200 text-[10px] font-black">3.2</span>
                  Two-Way Assignment Workflows
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Estates CAFM enforces <strong>two-way relational assignment</strong>: you can assign contractors to equipment from the Asset Register, or inspect and reassign machinery from the Contractors Directory.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Flow A: Assign Contractor to Asset */}
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2">
                    <h5 className="font-bold text-blue-950 dark:text-blue-300 text-xs flex items-center gap-1.5 uppercase">
                      <Layers className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                      A. Assign Contractor &rarr; To Asset
                    </h5>
                    <ol className="list-decimal list-inside space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      <li><strong>Individual Asset:</strong> In the Asset Register table, click the <strong>Edit</strong> icon on any row. Under the <em>Assigned Contractor / Supplier</em> field, pick the vendor from the approved list. Click Save.</li>
                      <li><strong>Bulk Assets:</strong> Check the boxes next to multiple assets in the register, click <strong>[Batch Edit Selected]</strong>, select the target contractor in the <em>Assigned Contractor</em> dropdown, and click <strong>Apply</strong>. All chosen assets are immediately linked.</li>
                    </ol>
                  </div>

                  {/* Flow B: Assign Asset to Contractor */}
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2">
                    <h5 className="font-bold text-emerald-950 dark:text-emerald-300 text-xs flex items-center gap-1.5 uppercase">
                      <Users className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                      B. Assign Asset &rarr; To Contractor
                    </h5>
                    <ol className="list-decimal list-inside space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      <li><strong>From Contractor Card:</strong> In the Contractors Directory, click <strong>[View Assigned Assets]</strong> on any contractor's card. This instantly filters the Asset Register to display only equipment maintained by that vendor.</li>
                      <li><strong>Reassigning Machinery:</strong> From this filtered view, select any unassigned or transferred assets, click <strong>[Batch Edit Selected]</strong>, and reassign them to a new specialist vendor.</li>
                    </ol>
                  </div>
                </div>

                <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-lg text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <span><strong>Warning:</strong> Deleting a contractor who currently has active assets assigned will prompt a safety verification showing the number of affected plant items. Those assets will automatically have their contractor status updated to <em>Unassigned</em> to avoid orphan links.</span>
                </div>
              </div>
            </section>
          )}

          {/* ========================================== */}
          {/* SECTION 4: Data Ingestion & Undo Operations */}
          {/* ========================================== */}
          {(activeSection === 'ingestion' || activeSection === 'all') && isSearchMatch('import excel ingestion undo rollback data contractor register ppm') && (
            <section id="sop-section-4" className="space-y-6 pb-6 border-b border-slate-200 dark:border-slate-800 last:border-b-0">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-blue-900 dark:bg-blue-800 text-white font-black flex items-center justify-center text-sm shrink-0">
                  04
                </span>
                <div>
                  <h3 className="text-base sm:text-lg font-black uppercase tracking-tight text-slate-900 dark:text-white">
                    Data Ingestion &amp; One-Click Undo Rollback
                  </h3>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Importing Excel Registers, Ingesting Contractors, PPM Schedules &amp; Instant Rollback
                  </p>
                </div>
              </div>

              {/* 4.1 Importing Asset Registers */}
              <div className="space-y-3 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 shadow-2xs">
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white uppercase flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-900 dark:text-blue-200 text-[10px] font-black">4.1</span>
                  Importing Asset Registers (.xlsx / .xls)
                </h4>
                
                <ol className="list-decimal list-inside space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  <li>
                    In the top navigation bar, click the <strong>[Data]</strong> dropdown menu and select <strong>Import Asset Register</strong> (`#import-excel-btn`).
                  </li>
                  <li>
                    Drag and drop your CAFM Excel file or click <strong>Browse Files</strong>. Supported column headers include <em>Asset Code</em>, <em>Description</em>, <em>Building</em>, <em>Level/Room</em>, <em>Asset System</em>, <em>SFG20 Code</em>, <em>PPM Frequency</em>, and <em>Assigned Contractor</em>.
                  </li>
                  <li>
                    Select your <strong>Ingestion Mode</strong>:
                    <ul className="list-disc list-inside pl-4 mt-1 space-y-0.5 text-slate-600 dark:text-slate-400">
                      <li><strong>Replace Entire Register:</strong> Wipes current assets and initializes the register strictly with the uploaded file.</li>
                      <li><strong>Append to Existing Register:</strong> Merges new rows into the current register while preserving existing assets.</li>
                    </ul>
                  </li>
                  <li>
                    Click <strong>[Confirm &amp; Import Assets]</strong>. The system automatically creates a local database snapshot before applying the file.
                  </li>
                </ol>
              </div>

              {/* 4.2 Importing Contractors Directory */}
              <div className="space-y-3 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 shadow-2xs">
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white uppercase flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-900 dark:text-blue-200 text-[10px] font-black">4.2</span>
                  Importing Contractors Directory (Excel / CSV)
                </h4>
                
                <ol className="list-decimal list-inside space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  <li>
                    Click the <strong>[Data]</strong> dropdown menu and select <strong>Import Contractors</strong> (`#import-contractors-btn`), or click <strong>[Import Contractors]</strong> within the Contractors Directory.
                  </li>
                  <li>
                    Upload your spreadsheet. The parser reads Company Name, Account Number, Primary Contact, Phone, Emergency Hotline, Email, and Trade Category.
                  </li>
                  <li>
                    Choose the merge behavior:
                    <ul className="list-disc list-inside pl-4 mt-1 space-y-0.5 text-slate-600 dark:text-slate-400">
                      <li><strong>Merge:</strong> Matches existing contractors by account number or company name and updates their details without duplicating entries.</li>
                      <li><strong>Append:</strong> Adds imported vendors as new directory entries.</li>
                      <li><strong>Replace:</strong> Completely overwrites the existing directory with the new vendor list.</li>
                    </ul>
                  </li>
                  <li>
                    Click <strong>[Ingest Contractors]</strong>.
                  </li>
                </ol>
              </div>

              {/* 4.3 Undoing Imports (One-Click Rollback) */}
              <div className="space-y-3 p-4 rounded-xl bg-sky-50/80 dark:bg-sky-950/40 border-2 border-sky-300 dark:border-sky-800/70 shadow-2xs">
                <h4 className="text-xs sm:text-sm font-black text-sky-950 dark:text-sky-200 uppercase flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-sky-800 dark:text-sky-400" />
                  4.3 How to Undo an Import (Instant Rollback)
                </h4>
                <p className="text-xs text-sky-900 dark:text-sky-200/90">
                  If an accidental file was uploaded, incorrect columns were mapped, or wrong ingestion mode was selected, you can immediately roll back the change without data loss:
                </p>

                <div className="p-3 rounded-lg bg-white dark:bg-slate-900/80 border border-sky-200 dark:border-sky-800/60 space-y-2 text-xs text-slate-800 dark:text-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-900/60 text-sky-900 dark:text-sky-200 font-bold text-[11px]">Notice Banner:</span>
                    <span className="text-slate-600 dark:text-slate-300">Immediately following any import, a prominent status banner appears at the top of the screen.</span>
                  </div>
                  
                  <div className="flex items-center gap-3 p-2 rounded bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                    <button type="button" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider text-sky-950 dark:text-sky-100 bg-white dark:bg-sky-950/80 border-2 border-sky-400 dark:border-sky-600 pointer-events-none">
                      <RotateCcw className="w-3.5 h-3.5 text-sky-800 dark:text-sky-300" />
                      <span>Undo</span>
                    </button>
                    <span className="text-xs text-slate-600 dark:text-slate-300">
                      Click the <strong>[Undo]</strong> button in the banner.
                    </span>
                  </div>

                  <ul className="list-disc list-inside space-y-1 text-slate-600 dark:text-slate-400 pt-1">
                    <li>The system immediately restores the exact pre-import state of the asset register or contractor directory.</li>
                    <li>Synchronously updates both local storage and live cloud Firestore collections.</li>
                    <li>Records the rollback event in the immutable Session Audit Log.</li>
                  </ul>
                </div>
              </div>
            </section>
          )}

          {/* ========================================== */}
          {/* SECTION 5: Reporting, Auditing & Compliance Exports */}
          {/* ========================================== */}
          {(activeSection === 'reporting' || activeSection === 'all') && isSearchMatch('export report audit excel csv pdf ppm matrix sfg20 compliance') && (
            <section id="sop-section-5" className="space-y-6 pb-6 border-b border-slate-200 dark:border-slate-800 last:border-b-0">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-blue-900 dark:bg-blue-800 text-white font-black flex items-center justify-center text-sm shrink-0">
                  05
                </span>
                <div>
                  <h3 className="text-base sm:text-lg font-black uppercase tracking-tight text-slate-900 dark:text-white">
                    Reporting, Auditing &amp; Compliance Exports
                  </h3>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Statutory Audits, Spreadsheets, PDF Registers &amp; 52-Week Compliance Matrices
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  All export functions are accessible under the <strong>[Data]</strong> dropdown menu &gt; <em>Export &amp; Reports</em> section:
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Download className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                      <strong className="text-xs text-slate-900 dark:text-white uppercase">Export Excel Register (.xlsx)</strong>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Generates a styled, multi-column Microsoft Excel workbook containing full asset metadata, statutory tiers, next maintenance dates, and assigned contractor details. Respects all currently active search filters.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                      <strong className="text-xs text-slate-900 dark:text-white uppercase">Export Raw CSV Data (.csv)</strong>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Outputs raw comma-separated values compatible with third-party CAFM platforms, Microsoft PowerBI, and SQL database import routines.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Printer className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
                      <strong className="text-xs text-slate-900 dark:text-white uppercase">Export PDF Summary Report</strong>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Compiles a formal executive summary document formatted for college governors, insurance underwriters, and plant room engineering binders.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <CalendarRange className="w-4 h-4 text-rose-700 dark:text-rose-400" />
                      <strong className="text-xs text-slate-900 dark:text-white uppercase">Export 52-Week PPM Schedule</strong>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Produces the annual 52-week compliance schedule showing week-by-week planned service cycles across all mechanical, electrical, and public health systems.
                    </p>
                  </div>
                </div>
              </div>

              {/* Audit Trail Note */}
              <div className="p-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-xs space-y-1">
                <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <ClipboardList className="w-3.5 h-3.5 text-slate-700 dark:text-slate-300" />
                  Immutable Audit Trail &amp; Session Changes
                </span>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Every asset edit, contractor reassignment, batch modification, and import operation is recorded in the session audit trail. Click the <strong>Session Changes</strong> badge in the footer to review timestamps, user actions, and affected asset counts.
                </p>
              </div>
            </section>
          )}

          {/* ========================================== */}
          {/* SECTION 6: Cloud Sync, Daily Snapshots & Disaster Recovery */}
          {/* ========================================== */}
          {(activeSection === 'cloud_backups' || activeSection === 'all') && isSearchMatch('cloud backup sync snapshot restore disaster recovery firebase google') && (
            <section id="sop-section-6" className="space-y-6 pb-6 border-b border-slate-200 dark:border-slate-800 last:border-b-0">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-blue-900 dark:bg-blue-800 text-white font-black flex items-center justify-center text-sm shrink-0">
                  06
                </span>
                <div>
                  <h3 className="text-base sm:text-lg font-black uppercase tracking-tight text-slate-900 dark:text-white">
                    Cloud Database Sync, Daily Snapshots &amp; Disaster Recovery
                  </h3>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Firebase Multi-Device Real-Time Mirroring, Automated Snapshots &amp; Granular Restoration
                  </p>
                </div>
              </div>

              {/* 6.1 How Cloud Backup Works */}
              <div className="space-y-3 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 shadow-2xs">
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white uppercase flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-900 dark:text-blue-200 text-[10px] font-black">6.1</span>
                  How Real-Time Cloud Synchronization Works
                </h4>
                
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  The Estates CAFM application uses Google Firebase Firestore for cloud persistence:
                </p>

                <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  <li>
                    <strong>Authentication:</strong> Users log in using their verified Google institutional account via the <strong>[Sync / Cloud]</strong> button in the top navigation bar.
                  </li>
                  <li>
                    <strong>Real-Time Snapshot Listeners:</strong> When signed in, any change made on one terminal (e.g. an engineer commissioning a pump in London House) immediately updates all other connected devices in real time without refreshing.
                  </li>
                  <li>
                    <strong>Automated Daily Snapshots:</strong> Once per calendar day upon launch, the system automatically archives an immutable local snapshot containing all assets, PPM schedules, and contractor directories.
                  </li>
                  <li>
                    <strong>Offline Resilience:</strong> If internet connectivity is interrupted in a basement plant room, the application operates offline using browser LocalStorage. When internet is restored, changes automatically sync with the cloud.
                  </li>
                </ul>
              </div>

              {/* 6.2 Restoring Backups */}
              <div className="space-y-3 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 shadow-2xs">
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white uppercase flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-900 dark:text-blue-200 text-[10px] font-black">6.2</span>
                  Restoring Backups &amp; Disaster Recovery
                </h4>

                <ol className="list-decimal list-inside space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  <li>
                    Click the <strong>[Data]</strong> dropdown menu and select <strong>Restore Backup</strong> (`#restore-backup-btn`).
                  </li>
                  <li>
                    Review the list of available snapshots, which include:
                    <ul className="list-disc list-inside pl-4 mt-1 space-y-0.5 text-slate-600 dark:text-slate-400">
                      <li><strong>Automated Daily Backups:</strong> Saved with date and time stamps.</li>
                      <li><strong>Pre-Import Snapshots:</strong> Created automatically before any major Excel import or total database purge.</li>
                      <li><strong>Live Cloud Repository:</strong> Pulls the live production database directly from Firestore.</li>
                    </ul>
                  </li>
                  <li>
                    Choose your <strong>Restoration Scope</strong>:
                    <ul className="list-disc list-inside pl-4 mt-1 space-y-0.5 text-slate-600 dark:text-slate-400">
                      <li><strong>Full System Restore:</strong> Restores the entire asset register, contractor directory, and PPM schedules simultaneously.</li>
                      <li><strong>Contractors Only:</strong> Replaces the contractor directory while keeping active assets untouched.</li>
                      <li><strong>PPM Schedule Only:</strong> Updates maintenance frequencies and service dates while preserving asset IDs and locations.</li>
                    </ul>
                  </li>
                  <li>
                    Click <strong>[Restore Snapshot]</strong>. The system loads the selected records, unflags any previous purge sentinels, and syncs the recovered data.
                  </li>
                </ol>
              </div>
            </section>
          )}

          {/* ========================================== */}
          {/* SECTION 7: Troubleshooting & Quick Reference */}
          {/* ========================================== */}
          {(activeSection === 'troubleshooting' || activeSection === 'all') && isSearchMatch('troubleshooting faq print error quota filter search support') && (
            <section id="sop-section-7" className="space-y-6 pb-6">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-blue-900 dark:bg-blue-800 text-white font-black flex items-center justify-center text-sm shrink-0">
                  07
                </span>
                <div>
                  <h3 className="text-base sm:text-lg font-black uppercase tracking-tight text-slate-900 dark:text-white">
                    Troubleshooting, FAQs &amp; Plant Room Quick Reference
                  </h3>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Common Resolutions, Filter Combinations &amp; Fast Help
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 space-y-1">
                  <strong className="text-xs text-slate-900 dark:text-white flex items-center gap-1.5 font-bold">
                    <HelpCircle className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                    Q: Why are my assets not appearing in the table after searching?
                  </strong>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Check if active filters (Building, System, SFG20 Tier, or Contractor) are restricting visible records. Look at the toolbar filter indicators and click <strong>[Clear Filters]</strong> to reset the view.
                  </p>
                </div>

                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 space-y-1">
                  <strong className="text-xs text-slate-900 dark:text-white flex items-center gap-1.5 font-bold">
                    <HelpCircle className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                    Q: I accidentally imported an Excel file with the wrong columns. What do I do?
                  </strong>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Immediately click the <strong>[Undo]</strong> button in the banner at the top of the screen. Alternatively, open <strong>Data &gt; Restore Backup</strong> and select the auto-snapshot created prior to the import.
                  </p>
                </div>

                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 space-y-1">
                  <strong className="text-xs text-slate-900 dark:text-white flex items-center gap-1.5 font-bold">
                    <HelpCircle className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                    Q: How do I print physical QR code stickers for machinery?
                  </strong>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Select the equipment rows using table checkboxes, then click <strong>[QR Sheet]</strong> in the toolbar. A printable sheet of high-contrast QR labels will open ready for physical asset tagging.
                  </p>
                </div>

                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 space-y-1">
                  <strong className="text-xs text-slate-900 dark:text-white flex items-center gap-1.5 font-bold">
                    <HelpCircle className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                    Q: What should I do if a contractor's 24/7 hotline is unavailable during an emergency?
                  </strong>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Switch to the <strong>Contractors Directory</strong> and review secondary approved vendors listed under the same Trade Category (e.g. alternative Gas Safe or Lift engineers) for immediate escalation.
                  </p>
                </div>
              </div>

              {/* Plant Room Print Notice */}
              <div className="p-4 rounded-xl bg-slate-900 dark:bg-slate-800 dark:border dark:border-slate-700 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="font-bold text-xs uppercase tracking-wider text-slate-200">
                    Plant Room Engineering Binder Copy
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Click "Print SOP" at the top-right of this window to print this complete manual for the London House &amp; William Goodenough House estates control room.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-900 bg-white hover:bg-slate-100 rounded-lg shadow-xs cursor-pointer shrink-0"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-800" />
                  <span>Print Manual</span>
                </button>
              </div>
            </section>
          )}

        </div>

        {/* Modal Bottom Footer */}
        <div className="bg-slate-50 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 px-5 sm:px-7 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0 text-xs">
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-[11px]">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Estates CAFM Operating Standard</span>
            <span aria-hidden="true">&bull;</span>
            <span>Version 3.0</span>
          </div>
          <button
            id="btn-close-sop-footer"
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 transition-colors cursor-pointer"
          >
            Close Guide
          </button>
        </div>

      </div>
    </div>
  );
};
