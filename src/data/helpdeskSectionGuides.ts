import type { NavSectionId } from '../utils/navigationLayout';

export type HelpdeskSectionId =
  | 'top-bar'
  | 'home'
  | 'table'
  | 'ppm-schedule'
  | 'reactive'
  | 'callouts'
  | 'audit-trail'
  | 'my-jobs'
  | 'risk-intelligence'
  | 'contractors'
  | 'occupant-portal'
  | 'data-hub'
  | 'changelog'
  | 'users'
  | 'companies';

export type HelpdeskCategory =
  | 'Navigation & Global'
  | 'Operations'
  | 'Compliance & Suppliers'
  | 'Governance & Admin';

export type ControlKind =
  | 'Button'
  | 'Dropdown Menu'
  | 'Segmented Tabs'
  | 'Search & Filter'
  | 'Interactive Matrix'
  | 'Form Control';

export type ScreenshotIconName =
  | 'plus'
  | 'search'
  | 'filter'
  | 'chevron'
  | 'download'
  | 'upload'
  | 'calendar'
  | 'wrench'
  | 'phone'
  | 'clipboard'
  | 'activity'
  | 'users'
  | 'smartphone'
  | 'database'
  | 'history'
  | 'user-cog'
  | 'building'
  | 'qr'
  | 'play'
  | 'check'
  | 'shield'
  | 'alert'
  | 'sun'
  | 'book'
  | 'file'
  | 'compass'
  | 'sliders'
  | 'copy'
  | 'trash'
  | 'edit'
  | 'key'
  | 'cloud'
  | 'external'
  | 'pause'
  | 'eye'
  | 'layout'
  | 'list'
  | 'table'
  | 'lock';

export interface ScreenshotItem {
  label: string;
  sublabel?: string;
  tone?: 'default' | 'primary' | 'teal' | 'blue' | 'rose' | 'emerald' | 'amber' | 'indigo' | 'slate';
  kind?: 'button' | 'select' | 'tab' | 'input';
  active?: boolean;
  target?: boolean;
  value?: string;
  icon?: ScreenshotIconName;
}

export interface ScreenshotDropdownOption {
  label: string;
  detail?: string;
  selected?: boolean;
  tone?: 'default' | 'rose' | 'amber' | 'emerald' | 'teal' | 'blue' | 'indigo';
}

export interface ControlScreenshotSpec {
  windowPath: string;
  caption: string;
  calloutText: string;
  rowItems: ScreenshotItem[];
  dropdownTitle?: string;
  dropdownOptions?: ScreenshotDropdownOption[];
  dropdownColumns?: 1 | 2;
  secondaryRowItems?: ScreenshotItem[];
}

export interface HelpdeskControlGuide {
  id: string;
  name: string;
  kind: ControlKind;
  locationLabel: string;
  whatItDoes: string;
  howToUse: string[];
  tip?: string;
  accessNote?: string;
  screenshot: ControlScreenshotSpec;
}

export interface HelpdeskSectionGuide {
  id: HelpdeskSectionId;
  title: string;
  shortTitle: string;
  category: HelpdeskCategory;
  liveNavTarget?: NavSectionId | 'customize-nav';
  tagline: string;
  overview: string;
  whoUsesIt: string;
  keyOutcomes: string[];
  accessLevel?: string;
  controls: HelpdeskControlGuide[];
}

export const HELPDESK_CATEGORIES: HelpdeskCategory[] = [
  'Navigation & Global',
  'Operations',
  'Compliance & Suppliers',
  'Governance & Admin',
];

export const HELPDESK_SECTION_GUIDES: HelpdeskSectionGuide[] = [
  // =========================================================================
  // 1. TOP BAR & GLOBAL NAVIGATION
  // =========================================================================
  {
    id: 'top-bar',
    title: 'Top Navigation Bar & Global Controls',
    shortTitle: 'Top Bar & Navigation',
    category: 'Navigation & Global',
    liveNavTarget: 'customize-nav',
    tagline: 'Switch workspaces, jump between CAFM modules, import or export data, and open guides from any screen.',
    overview:
      'The persistent Top Navigation Bar stays anchored across every screen so estates managers, coordinators, and engineers can switch views, create assets, export audit packs, or customize their navigation layout without losing context.',
    whoUsesIt: 'All signed-in users, Engineers, Managers, and Platform Super Admins',
    keyOutcomes: [
      'One-click access to primary operational sections and the grouped More menu',
      'Instant 2-column Data dropdown for spreadsheet imports, templates, and SFG20 audit packs',
      'Drag-and-drop navigation customization tailored per user',
    ],
    controls: [
      {
        id: 'topbar-company-switcher',
        name: 'Company Workspace Switcher',
        kind: 'Dropdown Menu',
        locationLabel: 'Top Bar · Left (next to Brand)',
        whatItDoes:
          'Allows Platform Super Admins to switch instantaneously between isolated company workspaces (such as JAM College, Meridian Estates, Northgate Health, or Crestline Logistics) without signing out.',
        howToUse: [
          'Click the blue company name button next to the Estates CAFM logo.',
          'Type a company name or code in the search field to filter workspaces.',
          'Select a workspace to switch all assets, PPM schedules, reactives, contractors, and users to that tenant.',
        ],
        accessNote: 'Visible to Platform Super Admins only',
        screenshot: {
          windowPath: 'Estates CAFM · Top Navigation Bar',
          caption: 'Company Switcher dropdown isolates every tenant workspace.',
          calloutText: 'Click to switch active company workspace',
          rowItems: [
            { label: 'JAM College', kind: 'select', tone: 'blue', icon: 'building', target: true },
            { label: 'Home', kind: 'tab', icon: 'layout' },
            { label: 'Asset Register', kind: 'tab', icon: 'table' },
            { label: 'PPM Schedule', kind: 'tab', icon: 'calendar' },
          ],
          dropdownTitle: 'Switch Company Workspace',
          dropdownOptions: [
            { label: 'JAM College', detail: 'Code: JAM-ESTATES · Active', selected: true, tone: 'blue' },
            { label: 'Meridian Commercial Estates', detail: 'Code: MERIDIAN-FM · Active' },
            { label: 'Northgate Health Trust', detail: 'Code: NORTHGATE-HC · Active' },
            { label: 'Crestline Logistics Group', detail: 'Code: CRESTLINE-LG · Active' },
          ],
        },
      },
      {
        id: 'topbar-more-menu',
        name: 'Compact 5-Tab Bar, More Menu & Customize Navigation',
        kind: 'Dropdown Menu',
        locationLabel: 'Top Bar · Center Navigation Strip',
        whatItDoes:
          'Keeps the top bar uncluttered with 5 core tabs by default (Home, Asset Register, PPM Schedule, In-House Reactives, Helpdesk) while grouping Contractor Callouts, Maintenance & Callout Audit Trail, My Jobs, Risk & Compliance, Contractors, Occupant Fault Portal, Data Hub, Change Log, Users, and Companies inside More ▾.',
        howToUse: [
          'Use the 5 pinned tabs for daily operations and Helpdesk lookup.',
          'Click "More ▾" to open Contractor Callouts, Maintenance & Callout Audit Trail, My Jobs, Risk & Compliance, Contractors, or admin sections; active secondary views display their label right on the trigger.',
          'Click "Customize Navigation" at the bottom of the menu to drag any section between the Main Bar, More dropdown, or Hidden list.',
        ],
        tip: 'Your custom tab order saves automatically to your browser profile.',
        screenshot: {
          windowPath: 'Estates CAFM · Compact 5-Tab Navigation Bar',
          caption: '5 core tabs stay visible while extra sections stay organized under More ▾.',
          calloutText: 'Opens additional modules & Customize Navigation',
          rowItems: [
            { label: 'Home', kind: 'tab', icon: 'layout' },
            { label: 'Asset Register', kind: 'tab', icon: 'table' },
            { label: 'PPM Schedule', kind: 'tab', icon: 'calendar' },
            { label: 'In-House Reactives', kind: 'tab', icon: 'wrench' },
            { label: 'Helpdesk', kind: 'tab', icon: 'book' },
            { label: 'More', kind: 'select', active: true, target: true },
          ],
          dropdownTitle: 'More Sections',
          dropdownOptions: [
            { label: 'Contractor Callouts', detail: 'Specialist callout log & ongoing defects', tone: 'rose' },
            { label: 'Maintenance & Callout Audit Trail', detail: 'Problem-asset hotspot chart, 0–100 scores & review flags', tone: 'amber' },
            { label: 'My Jobs', detail: '4-stage personal Kanban job board' },
            { label: 'Risk & Compliance', detail: 'BSRIA matrix & SFG20 compliance analytics', tone: 'teal' },
            { label: 'Contractors & Suppliers', detail: 'Servicing vendor directory & 24/7 SLA contacts', tone: 'blue' },
            { label: 'Customize Navigation', detail: 'Drag & drop tabs between Main Bar & More menu', selected: true },
          ],
        },
      },
      {
        id: 'topbar-global-search',
        name: 'Global Search & Command Palette (Ctrl+K / ⌘K)',
        kind: 'Search & Filter',
        locationLabel: 'Top Bar · Right Action Cluster (or press Ctrl+K / ⌘K)',
        whatItDoes:
          'Instantly searches across every Asset, Contractor Callout, In-House Reactive Job, Contractor, Recently Viewed record, and Manager Quick Action from any screen—with inline Done PPM and Log Callout shortcuts right on matching asset rows.',
        howToUse: [
          'Press Ctrl+K (Windows/Linux) or ⌘K (Mac), or click "Search… ⌘K" in the top bar.',
          'Before typing, reopen Recently Viewed assets/callouts/contractors or trigger one-click actions like Filter Overdue Statutory PPMs.',
          'Type any asset code, building, fault, or contractor name; use ↑↓ and Enter to jump straight there, or click Done PPM / Callout directly on any asset result.',
        ],
        tip: 'Use the scope tabs (All, Assets, Callouts, Reactives, Contractors, Actions) to narrow results immediately.',
        screenshot: {
          windowPath: 'Estates CAFM · Global Command Palette (⌘K)',
          caption: 'Instant cross-module search with Recently Viewed records and 1-click PPM & Callout shortcuts.',
          calloutText: 'Click Search… ⌘K or press Ctrl+K from any screen',
          rowItems: [
            { label: 'Engineer Mobile', kind: 'button', tone: 'teal', icon: 'smartphone' },
            { label: 'Search… ⌘K', kind: 'input', icon: 'search', target: true },
            { label: 'Create', kind: 'select', tone: 'primary', icon: 'plus' },
          ],
          dropdownTitle: 'Command Palette · Instant Cross-Module Results',
          dropdownOptions: [
            { label: 'BLR-LH-01 · Primary Boiler', detail: 'London House · Inline actions: Done PPM · Log Callout', selected: true, tone: 'amber' },
            { label: 'Filter Overdue Statutory PPMs', detail: 'Jump directly to overdue SFG20 statutory plant', tone: 'rose' },
            { label: 'Open 24/7 Emergency Contractors', detail: 'Trade-filtered out-of-hours dispatch directory', tone: 'blue' },
            { label: 'Recently Viewed Assets & Callouts', detail: 'Reopen your last inspected records in one click' },
          ],
        },
      },
      {
        id: 'topbar-new-asset-and-mobile',
        name: 'Unified + Create Menu & Engineer Mobile Button',
        kind: 'Dropdown Menu',
        locationLabel: 'Top Bar · Right Action Cluster',
        whatItDoes:
          'Unified + Create ▾ lets managers register a New Plant Asset, Log a Contractor Callout, Add a Personal Job, or open the 24/7 Emergency Directory from any screen in two clicks. Engineer Mobile launches the touch-optimised field technician console.',
        howToUse: [
          'Click "+ Create ▾" (orange primary button) from any module.',
          'Pick New Plant Asset, Log Contractor Callout, Add Personal Job, or Open 24/7 Emergency Directory.',
          'Click "Engineer Mobile" (teal button) to open the mobile-friendly breakdown console with live job timers.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM · Unified Quick Create Menu',
          caption: 'Create assets, callouts, or personal jobs from any workspace screen.',
          calloutText: 'Unified + Create dropdown for all core records',
          rowItems: [
            { label: 'Engineer Mobile', kind: 'button', tone: 'teal', icon: 'smartphone' },
            { label: 'Search… ⌘K', kind: 'input', icon: 'search' },
            { label: 'Create', kind: 'select', tone: 'primary', icon: 'plus', target: true },
            { label: 'Data', kind: 'select', icon: 'database' },
          ],
          dropdownTitle: 'Quick Create',
          dropdownOptions: [
            { label: 'New Plant Asset', detail: 'Register equipment with SFG20 & QR passport', selected: true, tone: 'amber' },
            { label: 'Log Contractor Callout', detail: 'Dispatch specialist or in-house breakdown linked to plant', tone: 'rose' },
            { label: 'Add Personal Job', detail: 'Create a card on your 4-stage My Jobs board' },
            { label: 'Open 24/7 Emergency Directory', detail: 'Trade-filtered emergency vendor contacts', tone: 'blue' },
          ],
        },
      },
      {
        id: 'topbar-data-dropdown',
        name: 'Data (Import / Export & Audit Packs) Menu',
        kind: 'Dropdown Menu',
        locationLabel: 'Top Bar · Right Action Cluster',
        whatItDoes:
          'Opens a wide 2-column menu with Smart Imports & Templates on the left, and one-click Compliance Packs, Excel/CSV/PDF exports, QR Stickers, and Database Snapshots on the right.',
        howToUse: [
          'Click "Data ▾" in the top bar.',
          'Left column: choose Import Asset Register, Import PPM Schedule, Import Contractors, or download blank .xlsx/.csv templates.',
          'Right column: download Statutory Pack, Overdue & ≤30d Exception Pack, Assets Excel/CSV, PDF Audit, 52-Wk PPM, QR Stickers, or open Snapshots.',
          'Click "Open Full Data Hub" in the menu footer to configure All / Filtered / Selected export scopes.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM · Data Dropdown Menu',
          caption: 'Two-column Data menu separates Ingestion/Templates from Exports/Audit Packs.',
          calloutText: 'Click Data ▾ for imports, templates & one-click audit packs',
          rowItems: [
            { label: 'New Asset', kind: 'button', tone: 'primary', icon: 'plus' },
            { label: 'Data', kind: 'select', tone: 'blue', active: true, target: true },
            { label: 'Standards', kind: 'button', icon: 'book' },
            { label: 'SOP', kind: 'button', icon: 'file' },
          ],
          dropdownTitle: 'Data Ingestion & Export Packs',
          dropdownColumns: 2,
          dropdownOptions: [
            { label: 'Import Asset Register', detail: 'Column mapper · Upsert by Asset Code', tone: 'blue' },
            { label: 'Statutory Pack (.xlsx)', detail: 'SFG20 statutory compliance workbook', tone: 'rose' },
            { label: 'Import PPM Schedule', detail: 'Update frequencies & SFG20 intervals', tone: 'amber' },
            { label: 'Overdue & ≤30d Pack', detail: 'Exception report for upcoming due dates', tone: 'amber' },
            { label: 'Import Contractors', detail: 'Bulk upload vendor SLAs & hotlines', tone: 'emerald' },
            { label: 'Assets Excel / CSV / PDF', detail: 'Scoped register & 52-Wk PPM exports' },
          ],
        },
      },
      {
        id: 'topbar-guides-theme-backup',
        name: 'Standards, SOP, Tour, Theme & Restore Backup',
        kind: 'Button',
        locationLabel: 'Top Bar · Far Right Utilities',
        whatItDoes:
          'Provides instant access to the CLOC/PLR/SFG20 Standards modal, the complete Standard Operating Procedure (SOP), the interactive Guided Tour, Light/Dark theme switcher, Cloud Backup Restore, and Profile/Sign-Out.',
        howToUse: [
          'Click "Standards" to review SFG20 statutory tiers, BSRIA BG 6 risk scoring, and CLOC ownership rules.',
          'Click "SOP" for the step-by-step Standard Operating Procedure manual.',
          'Click "Tour" to launch the guided walkthrough across key operational views.',
          'Click the Sun/Moon icon to switch Light and Dark themes, or "Restore Cloud Backup" to roll back to a cloud snapshot.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM · Utility Controls',
          caption: 'Reference guides, theme toggle, cloud backup recovery, and account profile.',
          calloutText: 'Open Standards, SOP, Guided Tour, or switch theme',
          rowItems: [
            { label: 'Standards', kind: 'button', icon: 'book', target: true },
            { label: 'SOP', kind: 'button', icon: 'file' },
            { label: 'Tour', kind: 'button', icon: 'compass' },
            { label: 'Theme', kind: 'button', icon: 'sun' },
            { label: 'Restore Cloud Backup', kind: 'button', tone: 'blue', icon: 'cloud' },
          ],
        },
      },
      {
        id: 'topbar-slideover-shell',
        name: 'Universal Slide-Over Inspection Sidebars (All Modules)',
        kind: 'Interactive Matrix',
        locationLabel: 'Global Workspace · Right-Hand Side-Panel Shell',
        whatItDoes:
          'Every inspection and edit window across Estates CAFM—including Asset Passports, Maintenance Audit Timelines, Contractor Profiles, PPM Sign-Offs, Reactive Breakdowns, Contractor Callouts, QR Sticker Studio, Guides, and Admin forms—opens as a consistent full-height right-hand slide-over sidebar so your underlying register and filters remain visible.',
        howToUse: [
          'Click any asset, contractor, callout, breakdown, or audit row to open its full-height inspection sidebar from the right edge.',
          'Use the Expand / Restore button in wide passport headers whenever you want full-screen width for detailed logs or tables.',
          'Press Esc to close only the topmost open sidebar when chaining across panels (e.g., Audit Timeline → Asset Passport → Edit Asset), or click outside on the shaded backdrop (drag-safe so highlighting text will never accidentally close it).',
        ],
        tip: 'Background scrolling locks automatically while a sidebar is open and restores smoothly once all sidebars close.',
        screenshot: {
          windowPath: 'Estates CAFM · Universal Slide-Over Inspection Sidebar',
          caption: 'Consistent right-hand side-panel shell across Assets, Audit Trail, PPMs, Reactives, Callouts & Contractors.',
          calloutText: 'Inspect or edit any record without losing your filtered register view',
          rowItems: [
            { label: 'Asset Passport', kind: 'button', tone: 'blue', icon: 'eye', target: true },
            { label: 'Audit Timeline', kind: 'button', tone: 'amber', icon: 'history' },
            { label: 'Contractor Detail', kind: 'button', tone: 'teal', icon: 'users' },
            { label: 'Esc / Close', kind: 'button', icon: 'check' },
          ],
        },
      },
    ],
  },

  // =========================================================================
  // 2. HOME OVERVIEW
  // =========================================================================
  {
    id: 'home',
    title: 'Home Overview',
    shortTitle: 'Home',
    category: 'Operations',
    liveNavTarget: 'home',
    tagline: 'Single-vantage operational command view showing compliance health, overdue tasks, and live reactive queues.',
    overview:
      'Home gives Estates Managers and engineers an immediate morning briefing. Filter the entire estate or narrow down to a single building, switch between Executive KPI and Operations dispatch modes, and click any metric card to drill directly into the filtered records.',
    whoUsesIt: 'Estates Directors, Facilities Managers, Duty Coordinators, and Engineers',
    keyOutcomes: [
      'Spot statutory overdue PPMs and emergency reactives within 3 seconds of signing in',
      'Filter KPIs, charts, and priority queues by individual site or building',
      'Click any metric tile to jump straight to pre-filtered Asset Register, PPM, or Reactive queues',
    ],
    controls: [
      {
        id: 'home-workspace-mode',
        name: 'Home Mode Switcher, Audit Trail & 24/7 Emergency Header',
        kind: 'Segmented Tabs',
        locationLabel: 'Home · Top Header Toolbar',
        whatItDoes:
          'Switches the Home canvas between Work Queue (calm daily dispatch across PPMs, reactives, callouts, and My Jobs) and Charts & Insights (executive compliance ring, risk donuts, and 12-month PPM workload), with direct top-bar buttons for Maintenance & Callout Audit Trail and 24/7 Emergency Contacts.',
        howToUse: [
          'Stay in "Work Queue" to action today’s due PPMs, active breakdowns, open callouts, and personal tasks.',
          'Switch to "Charts & Insights" for board-level compliance gauges, building progress bars, and Quick Workspace Tools.',
          'Click "Audit Trail" to inspect repeat-fault problem assets immediately, or "24/7 Emergency" to open the slide-over emergency hotline directory.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Home Overview',
          caption: 'Toggle between Work Queue and Charts & Insights, or jump straight to Audit Trail or 24/7 Emergency.',
          calloutText: 'Switch Home mode or open Audit Trail & Emergency Contacts',
          rowItems: [
            { label: 'Work Queue', kind: 'tab', active: true, target: true, icon: 'layout' },
            { label: 'Charts & Insights', kind: 'tab', icon: 'wrench' },
            { label: 'All Buildings', kind: 'select', icon: 'building' },
            { label: 'Audit Trail', kind: 'button', tone: 'amber', icon: 'history' },
            { label: '24/7 Emergency', kind: 'button', tone: 'rose', icon: 'shield' },
          ],
        },
      },
      {
        id: 'home-building-filter',
        name: 'Site / Building Scope Dropdown',
        kind: 'Dropdown Menu',
        locationLabel: 'Home · Top Right Filter',
        whatItDoes:
          'Scopes every KPI card, compliance chart, and priority task list on Home to a single building or resets back to the entire estate.',
        howToUse: [
          'Open the Building dropdown at the top-right of Home.',
          'Choose a specific building (e.g., London House, JAM College House, Great Hall).',
          'All cards recalculate immediately; choose "All Buildings" to restore estate-wide totals.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Home Overview',
          caption: 'Filter all Home KPIs and priority queues to one building.',
          calloutText: 'Select a site to scope all dashboard metrics',
          rowItems: [
            { label: 'Work Queue', kind: 'tab', active: true },
            { label: 'All Buildings', kind: 'select', target: true, icon: 'building' },
            { label: 'Audit Trail', kind: 'button', tone: 'amber', icon: 'history' },
          ],
          dropdownTitle: 'Filter by Building',
          dropdownOptions: [
            { label: 'All Buildings', detail: 'Full estate portfolio', selected: true },
            { label: 'London House', detail: 'Primary plant & residential block' },
            { label: 'JAM College House', detail: 'Main residential & catering wing' },
            { label: 'Great Hall', detail: 'Assembly hall & roof plant deck' },
          ],
        },
      },
      {
        id: 'home-kpi-drilldown',
        name: 'Interactive KPI Cards & Quick Workspace Tools',
        kind: 'Button',
        locationLabel: 'Home · Metric Grid & Quick Workspace Tools Panel',
        whatItDoes:
          'Each KPI summary card (Statutory Compliance, PPM Schedule Health, Active Contractor Callouts, My Jobs) drills straight into the matching filtered screen, while Quick Workspace Tools provides 1-click links to PPM Calendar, Risk Heatmap, PDF Audit Pack, Contractors, Audit Trail, Helpdesk Guides, Standards, and SOP Guide.',
        howToUse: [
          'Click "Overdue PPMs" or any building bar to jump straight to pre-filtered register or PPM rows.',
          'Click any asset or callout row to inspect it inside the right-hand slide-over sidebar without leaving Home.',
          'Use Quick Workspace Tools on the bottom right of Charts & Insights to launch Audit Trail, Helpdesk Guides, or PDF Audit Packs in one click.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Home Overview',
          caption: 'Metric tiles and Quick Workspace Tools navigate directly into live filtered modules.',
          calloutText: 'Click any KPI tile or Quick Tool to jump straight in',
          rowItems: [
            { label: 'Overdue PPMs (4)', kind: 'button', tone: 'rose', icon: 'alert', target: true },
            { label: 'Audit Trail', kind: 'button', tone: 'amber', icon: 'history' },
            { label: 'Helpdesk Guides', kind: 'button', tone: 'blue', icon: 'book' },
            { label: 'PDF Audit Pack', kind: 'button', tone: 'emerald', icon: 'file' },
          ],
        },
      },
    ],
  },

  // =========================================================================
  // 3. ASSET REGISTER
  // =========================================================================
  {
    id: 'table',
    title: 'Asset Register',
    shortTitle: 'Asset Register',
    category: 'Operations',
    liveNavTarget: 'table',
    tagline: 'Master SFG20 & BSRIA equipment database with multi-facet filters, batch editing, QR stickers, and asset passports.',
    overview:
      'The Asset Register stores every physical and grouped plant asset across your sites, complete with SFG20 statutory codes, BSRIA risk scores, servicing frequencies, assigned contractors, and full maintenance history logs.',
    whoUsesIt: 'Estates Managers, Compliance Officers, Maintenance Planners, and Engineers',
    keyOutcomes: [
      'Filter hundreds of assets instantaneously across 10+ compliance and operational dimensions',
      'Select multiple rows to Mark PPM Done, Clone assets, or Batch Edit contractors and schedules in seconds',
      'Click any asset row to open its full Asset Passport, print QR labels, or inspect maintenance logs',
    ],
    controls: [
      {
        id: 'assets-search-bar',
        name: 'Asset Search Input',
        kind: 'Search & Filter',
        locationLabel: 'Asset Register · Filter Toolbar (Left)',
        whatItDoes:
          'Instantly searches across Asset Code, Description, Building, Location, System, SFG20 Code, and Assigned Contractor as you type.',
        howToUse: [
          'Click the search box at the top of the Asset Register.',
          'Type any partial code (e.g., "BLR-LH"), room name ("Plant Room"), SFG20 code ("05-01"), or contractor name.',
          'Combine with dropdown filters to narrow down exact audit subsets.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Asset Register',
          caption: 'Instant free-text search works alongside all dropdown filters.',
          calloutText: 'Type asset code, building, SFG20 code, or vendor',
          rowItems: [
            {
              label: 'Search by code, building, location, system, SFG20...',
              kind: 'input',
              icon: 'search',
              target: true,
            },
            { label: 'All Buildings', kind: 'select' },
            { label: 'SFG20 Tier', kind: 'select' },
          ],
        },
      },
      {
        id: 'assets-filter-dropdowns',
        name: 'Compliance & Location Filter Dropdowns',
        kind: 'Dropdown Menu',
        locationLabel: 'Asset Register · Filter Toolbar',
        whatItDoes:
          'Provides structured dropdown selectors for Building, Asset System, Asset Status, SFG20 Tier (Statutory/Mandatory/Discretionary), BSRIA Risk (Critical/High/Medium/Low), PPM Frequency, Servicing Contractor, and PPM Due Status.',
        howToUse: [
          'Open any dropdown (e.g., "SFG20 Tier" or "Compliance Status") and pick a filter value.',
          'Stack multiple dropdowns together (e.g., Building = London House + SFG20 Tier = Statutory + Status = Overdue).',
          'Click "Clear Filters" whenever you want to return to the full register.',
        ],
        tip: 'Exporting from the Data menu while filters are active lets you export just the filtered subset.',
        screenshot: {
          windowPath: 'Estates CAFM / Asset Register · Filter Bar',
          caption: 'Stack Building, System, SFG20 Tier, BSRIA Risk, and Contractor dropdowns.',
          calloutText: 'Combine multiple dropdowns to isolate compliance risks',
          rowItems: [
            { label: 'Building: All', kind: 'select' },
            { label: 'SFG20 Tier: Statutory', kind: 'select', active: true, target: true, tone: 'rose' },
            { label: 'BSRIA Risk: All', kind: 'select' },
            { label: 'Contractor: All', kind: 'select' },
            { label: 'Clear Filters', kind: 'button' },
          ],
          dropdownTitle: 'SFG20 Compliance Tier',
          dropdownOptions: [
            { label: 'All SFG20 Tiers', detail: 'Show every asset regardless of tier' },
            { label: 'Statutory', detail: 'Legal requirement (Gas, Fire, LOLER, Legionella)', selected: true, tone: 'rose' },
            { label: 'Mandatory', detail: 'Business-critical plant & HVAC continuity', tone: 'amber' },
            { label: 'Discretionary', detail: 'Routine fabric & best-practice upkeep', tone: 'emerald' },
          ],
        },
      },
      {
        id: 'assets-batch-actions',
        name: 'Row Selection & Bulk Action Bar (Mark PPM Done, Clone, Batch Edit)',
        kind: 'Button',
        locationLabel: 'Top Bar · Appears when 1+ rows are checked',
        whatItDoes:
          'Checking one or more assets reveals three high-speed bulk controls in the top bar: Mark PPM Done (records completion & advances next due date), Clone (duplicates asset specs), and Batch Edit (updates shared fields across all selected rows at once).',
        howToUse: [
          'Tick checkboxes beside one or more assets in the Asset Register table (or tick the header checkbox to select all filtered rows).',
          'Click "Mark PPM Done (N)" to log service completion certificates and auto-roll next due dates.',
          'Click "Clone (N)" to duplicate similar plant items (e.g., adding Boiler #3 from Boiler #2).',
          'Click "Batch Edit (N)" to reassign contractor, building, SFG20 tier, or PPM frequency in one commit.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Asset Register · 3 Rows Selected',
          caption: 'Selecting rows activates Mark PPM Done, Clone, and Batch Edit.',
          calloutText: 'Bulk actions apply to all checked assets at once',
          rowItems: [
            { label: 'Mark PPM Done (3)', kind: 'button', tone: 'emerald', icon: 'check', target: true },
            { label: 'Clone (3)', kind: 'button', tone: 'teal', icon: 'copy' },
            { label: 'Batch Edit (3)', kind: 'button', tone: 'blue', icon: 'edit' },
          ],
        },
      },
      {
        id: 'assets-row-passport',
        name: 'Asset Row Actions: Passport, Done PPM, Log Callout, Edit & QR',
        kind: 'Button',
        locationLabel: 'Asset Register · Table Rows',
        whatItDoes:
          'Every physical asset row gives one-click access to its right-hand slide-over Asset Passport sidebar, instant PPM completion sign-off (Done), pre-linked Contractor Callout logging (Phone icon), slide-over Edit drawer, and printable QR Sticker.',
        howToUse: [
          'Click the Asset Code or row to open the full slide-over Asset Passport sidebar (with Maximize toggle and automatic Recently Viewed tracking in ⌘K).',
          'Click "Done" to record PPM service completion in a slide-over sign-off panel and auto-roll the next due date forward.',
          'Click the rose Phone icon to log a Contractor Callout with this exact asset, building, and servicing contractor pre-filled.',
          'Use Generate QR or Edit to print plant-room labels or update specifications without losing your filtered table.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Asset Register · Row Quick Actions',
          caption: 'Sign off PPMs, log linked callouts, inspect passports, or print QR labels in one click.',
          calloutText: 'End-to-end row shortcuts linked straight to PPMs & Callouts',
          rowItems: [
            { label: 'BLR-LH-01 · Primary Boiler', kind: 'button', icon: 'eye' },
            { label: 'Done', kind: 'button', tone: 'emerald', icon: 'check', target: true },
            { label: 'Log Callout', kind: 'button', tone: 'rose', icon: 'phone', target: true },
            { label: 'Edit', kind: 'button', icon: 'edit' },
            { label: 'Generate QR', kind: 'button', tone: 'teal', icon: 'qr' },
          ],
        },
      },
    ],
  },

  // =========================================================================
  // 4. PPM SCHEDULE
  // =========================================================================
  {
    id: 'ppm-schedule',
    title: 'PPM Schedule',
    shortTitle: 'PPM Schedule',
    category: 'Operations',
    liveNavTarget: 'ppm-schedule',
    tagline: 'Rolling 12-month SFG20 planned preventative maintenance schedule grouped by servicing contractor.',
    overview:
      'PPM Schedule transforms your Asset Register into an actionable 12-month calendar grouped by servicing company. Triage overdue visits, filter by contractor or SFG20 tier, record service completion in two clicks, and export clean 52-week Excel workbooks for vendor review meetings.',
    whoUsesIt: 'Maintenance Planners, Compliance Managers, and Contract Supervisors',
    keyOutcomes: [
      'See every planned visit due this month, overdue, or across the rolling 12-month horizon',
      'Group tasks by servicing contractor to prepare monthly vendor work packs effortlessly',
      'Log PPM completion with engineer sign-off and automatically calculate the next due date',
    ],
    controls: [
      {
        id: 'ppm-contractor-dropdown',
        name: 'Servicing Company Searchable Dropdown',
        kind: 'Dropdown Menu',
        locationLabel: 'PPM Schedule · Top Control Bar',
        whatItDoes:
          'Filters the entire 12-month PPM planner down to a single servicing contractor or trade (or In-House Estates Team) with an embedded search box inside the dropdown.',
        howToUse: [
          'Click the "Servicing Company" dropdown selector.',
          'Type part of a vendor name or trade (e.g., "HVAC" or "Apex") inside the dropdown search box.',
          'Select the vendor to inspect their upcoming workload and click the clear (×) icon to view all contractors again.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / PPM Schedule',
          caption: 'Searchable contractor dropdown isolates one vendor’s 12-month PPM workload.',
          calloutText: 'Filter schedule to a single servicing vendor',
          rowItems: [
            { label: 'Servicing Company: All Vendors', kind: 'select', active: true, target: true, icon: 'users' },
            { label: 'All Buildings', kind: 'select', icon: 'building' },
            { label: 'All SFG20 Tiers', kind: 'select', icon: 'shield' },
          ],
          dropdownTitle: 'Find Servicing Company or Trade',
          dropdownOptions: [
            { label: 'All Servicing Companies', detail: 'Show full estate schedule', selected: true },
            { label: 'In-House Estates Team', detail: 'Direct labour tasks & statutory checks', tone: 'teal' },
            { label: 'Apex Mechanical & HVAC', detail: 'Boilers, AHUs & Chillers', tone: 'blue' },
            { label: 'Thames Water Hygiene Ltd', detail: 'L8 Legionella & TMV3 servicing', tone: 'emerald' },
          ],
        },
      },
      {
        id: 'ppm-urgency-triage',
        name: 'Quick Urgency Triage & Display Mode Tabs',
        kind: 'Segmented Tabs',
        locationLabel: 'PPM Schedule · Toolbar',
        whatItDoes:
          'Quickly slices planned tasks by urgency (All, Overdue, Due This Month, Due ≤30 Days) and switches between Contractor Group Cards and Rolling 12-Month Matrix view.',
        howToUse: [
          'Click "Overdue" to isolate statutory or mandatory services that have passed their due date.',
          'Click "Due This Month" during weekly planning meetings to verify scheduled attendance.',
          'Toggle the Display Mode control to switch between detailed Vendor Cards and the 12-Month Planner Matrix.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / PPM Schedule · Triage Strip',
          caption: 'One-click urgency triage tabs paired with schedule display mode toggles.',
          calloutText: 'Isolate Overdue or Due This Month tasks immediately',
          rowItems: [
            { label: 'All Scheduled', kind: 'tab' },
            { label: 'Overdue (4)', kind: 'tab', active: true, target: true, tone: 'rose' },
            { label: 'Due This Month (18)', kind: 'tab', tone: 'amber' },
            { label: '12-Month Matrix', kind: 'button', icon: 'calendar' },
          ],
        },
      },
      {
        id: 'ppm-building-tier-filters',
        name: 'Building & SFG20 Tier Dropdowns + Search',
        kind: 'Dropdown Menu',
        locationLabel: 'PPM Schedule · Secondary Filter Row',
        whatItDoes:
          'Narrows planned maintenance visits by Building, SFG20 Statutory/Mandatory/Discretionary tier, or free-text search across asset code, location, and description.',
        howToUse: [
          'Select a Building from "Filter by building" to prepare a site-specific access permit list.',
          'Select "Statutory" from "Filter by SFG20 tier" to audit legal compliance visits first.',
          'Use the search input to pinpoint an individual plant code or room.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / PPM Schedule · Filters',
          caption: 'Combine text search with Building and SFG20 tier dropdowns.',
          calloutText: 'Refine planned visits by site and statutory tier',
          rowItems: [
            { label: 'Search asset code, contractor, SFG20...', kind: 'input', icon: 'search' },
            { label: 'Filter by Building', kind: 'select', icon: 'building' },
            { label: 'SFG20 Tier: Statutory', kind: 'select', active: true, target: true, tone: 'rose' },
          ],
          dropdownTitle: 'Filter by SFG20 Tier',
          dropdownOptions: [
            { label: 'All Tiers', detail: 'Statutory, Mandatory & Discretionary' },
            { label: 'Statutory', detail: 'Legally mandated compliance inspections', selected: true, tone: 'rose' },
            { label: 'Mandatory', detail: 'Critical plant reliability tasks', tone: 'amber' },
            { label: 'Discretionary', detail: 'General preventative upkeep' },
          ],
        },
      },
      {
        id: 'ppm-complete-and-more',
        name: 'Mark PPM Complete & Vendor More Actions Menu',
        kind: 'Button',
        locationLabel: 'PPM Schedule · Inside Each Vendor Group',
        whatItDoes:
          'Mark PPM Complete logs the service date, notes, and certificate reference and automatically advances the next due date. The Vendor More Actions menu lets you batch-complete or export a single contractor’s worklist.',
        howToUse: [
          'Click "Mark Done" on any scheduled task to record completion and roll forward the SFG20 interval.',
          'Click the More Actions button (⋯) on a servicing company header to export that vendor’s schedule or bulk-update its visits.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / PPM Schedule · Vendor Group',
          caption: 'Record service completions or open vendor-specific batch actions.',
          calloutText: 'Log completion & auto-advance next SFG20 due date',
          rowItems: [
            { label: 'Mark Done', kind: 'button', tone: 'emerald', icon: 'check', target: true },
            { label: 'Inspect Asset', kind: 'button', icon: 'eye' },
            { label: 'Vendor Actions', kind: 'select', icon: 'sliders' },
          ],
          dropdownTitle: 'Vendor Group Actions',
          dropdownOptions: [
            { label: 'Complete All Due This Month', detail: 'Batch sign-off for this contractor', tone: 'emerald' },
            { label: 'Export Vendor Workpack (.xlsx)', detail: 'Download contractor-scoped schedule', tone: 'blue' },
            { label: 'Open Contractor Passport', detail: 'View SLA & 24/7 emergency contact' },
          ],
        },
      },
    ],
  },

  // =========================================================================
  // 5. IN-HOUSE REACTIVES
  // =========================================================================
  {
    id: 'reactive',
    title: 'In-House Reactives & Breakdown Dispatch',
    shortTitle: 'In-House Reactives',
    category: 'Operations',
    liveNavTarget: 'reactive',
    tagline: 'End-to-end breakdown board (Reported → Ongoing → Completed) with live timers, QR intake, and offline engineer mobile.',
    overview:
      'In-House Reactives manages every direct-labour repair logged via QR codes or manual dispatch. Jobs progress cleanly from Reported to Ongoing (with live work timers and pause reasons) to Completed with full audit trails—assigned strictly to active users in your company’s Authorized Company Users list.',
    whoUsesIt: 'Maintenance Supervisors, Helpdesk Dispatchers, and In-House Engineers',
    keyOutcomes: [
      'Receive public QR-scanned breakdowns straight into the Reported queue in real time',
      'Assign jobs to listed company engineers or let technicians self-claim and track live repair durations',
      'Customise your branded Company Breakdown QR Page and download printable plant-room QR posters',
    ],
    controls: [
      {
        id: 'reactive-header-actions',
        name: 'Log Breakdown, Pop-Out Page, Engineer Mobile & QR Page Buttons',
        kind: 'Button',
        locationLabel: 'In-House Reactives · Top Action Row',
        whatItDoes:
          'Four primary dispatch buttons: Log Breakdown creates a manual job; Pop-Out Breakdown Page previews the public QR fault form; Engineer Mobile App opens the field console; Company QR Page configures your branded QR poster and URL slug.',
        howToUse: [
          'Click "+ Log Breakdown" (teal primary button) to log a new in-house repair and optionally assign an engineer immediately.',
          'Click "Pop-Out Breakdown Page" to test or submit a fault via your company’s QR intake form.',
          'Click "Engineer Mobile App" to open the touch-optimised mobile job card console.',
          'Click "Company QR Page" to edit welcome text, brand colour, or download printable QR stickers.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / In-House Reactives & Breakdown Dispatch',
          caption: 'Header action bar for logging jobs, testing QR intake, and launching Engineer Mobile.',
          calloutText: 'Log a new breakdown or open QR & Mobile tools',
          rowItems: [
            { label: 'Pop-Out Breakdown Page', kind: 'button', tone: 'teal', icon: 'external' },
            { label: 'Engineer Mobile App', kind: 'button', icon: 'smartphone' },
            { label: 'Company QR Page', kind: 'button', icon: 'qr' },
            { label: 'Log Breakdown', kind: 'button', tone: 'teal', icon: 'plus', target: true },
          ],
        },
      },
      {
        id: 'reactive-subtabs',
        name: 'View Switcher (Breakdown Board / Table View / Company QR & Mobile)',
        kind: 'Segmented Tabs',
        locationLabel: 'In-House Reactives · Sub-Navigation Bar',
        whatItDoes:
          'Switches between the 3-column Kanban Breakdown Board (Reported, Ongoing, Completed), the dense Table View for quick scanning, and the Company QR & Mobile setup studio.',
        howToUse: [
          'Click "Breakdown Board" for visual column tracking with live running work timers.',
          'Click "Table View" to scan job references, SLA progress, durations, and assignees in a sortable list.',
          'Click "Company QR & Mobile" to copy your QR portal link or download PNG poster stickers.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / In-House Reactives',
          caption: 'Switch between Kanban Board, Table View, and QR Poster configuration.',
          calloutText: 'Switch reactive workspace layout',
          rowItems: [
            { label: 'Breakdown Board', kind: 'tab', icon: 'layout' },
            { label: 'Table View', kind: 'tab', active: true, target: true, icon: 'list' },
            { label: 'Company QR & Mobile', kind: 'tab', icon: 'qr' },
          ],
        },
      },
      {
        id: 'reactive-urgency-engineer-dropdowns',
        name: 'Search, Urgency Dropdown & Engineer Filter Dropdown',
        kind: 'Dropdown Menu',
        locationLabel: 'In-House Reactives · Filter Bar (Right)',
        whatItDoes:
          'Filters the board or table by BRK reference/location search, Urgency level (Emergency, Urgent, Routine), and Assigned Engineer (All Engineers, Assigned to Me, Unassigned Queue, or any active user in Authorized Company Users).',
        howToUse: [
          'Type a reference (e.g., "BRK-3104"), room, or asset code into the search bar.',
          'Open "All Urgencies ▾" to isolate Emergency or Urgent breakdowns first.',
          'Open "All Engineers ▾" and pick "Unassigned Queue" to dispatch unclaimed jobs, or select a specific engineer to review their active workload.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / In-House Reactives · Filters',
          caption: 'Filter breakdown jobs by urgency level or specific listed company engineer.',
          calloutText: 'Filter by Unassigned Queue or any listed company engineer',
          rowItems: [
            { label: 'Search BRK ref, location, asset...', kind: 'input', icon: 'search' },
            { label: 'All Urgencies', kind: 'select' },
            { label: 'All Engineers', kind: 'select', active: true, target: true, icon: 'users' },
          ],
          dropdownTitle: 'Filter by Engineer',
          dropdownOptions: [
            { label: 'All Engineers', detail: 'Every job across the team', selected: true },
            { label: 'Assigned to Me', detail: 'Jobs allocated to your account', tone: 'teal' },
            { label: 'Unassigned Queue', detail: 'Open breakdowns ready to claim', tone: 'amber' },
            { label: "Liam O'Connor / Priya Patel / ...", detail: 'Active users from Authorized Company Users' },
          ],
        },
      },
      {
        id: 'reactive-job-card-actions',
        name: 'Claim & Start, Start, Pause, Resume, Complete & Assign Controls',
        kind: 'Button',
        locationLabel: 'In-House Reactives · Job Cards & Inspection Modal',
        whatItDoes:
          'Drives the full repair lifecycle: Claim & Start assigns an open ticket to the logged-in engineer and starts the work timer; Pause records hold reasons (e.g., Awaiting Parts); Complete captures the resolution summary and closes the job.',
        howToUse: [
          'Click "Claim & Start" on any unassigned Reported job to take ownership and begin timing immediately.',
          'Click any card or "Inspect" to open the full job drawer, reassign to another listed engineer, add timestamped site notes, or link an asset.',
          'Use "Pause" with a reason if waiting on parts or permits, then "Resume" and "Complete" once fixed.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / In-House Reactives · Job Lifecycle Controls',
          caption: 'Direct lifecycle controls on job cards and inside the job inspection modal.',
          calloutText: 'Claim, time, pause, or complete jobs with full audit logs',
          rowItems: [
            { label: 'Claim & Start', kind: 'button', tone: 'teal', icon: 'play', target: true },
            { label: 'Pause (Awaiting Parts)', kind: 'button', tone: 'amber', icon: 'pause' },
            { label: 'Complete Job', kind: 'button', tone: 'emerald', icon: 'check' },
            { label: 'Inspect', kind: 'button', icon: 'eye' },
          ],
        },
      },
    ],
  },

  // =========================================================================
  // 6. CONTRACTOR CALLOUTS
  // =========================================================================
  {
    id: 'callouts',
    title: 'Contractor Callouts',
    shortTitle: 'Contractor Callouts',
    category: 'Operations',
    liveNavTarget: 'callouts',
    tagline: 'Log specialist vendor dispatches, track attendance and parts on order, and manage remedial sign-off.',
    overview:
      'Contractor Callouts tracks external specialist breakdowns (lift engineers, chiller technicians, fire alarm specialists, and drainage contractors). Monitor SLA response times, capture ongoing defect mitigations and parts required, and keep an auditable record from dispatch through final sign-off.',
    whoUsesIt: 'Facilities Managers, Helpdesk Coordinators, and Duty Supervisors',
    keyOutcomes: [
      'Separate external contractor dispatches cleanly from in-house direct labour jobs',
      'Track unresolved defects, temporary safety mitigations, parts on order, and next scheduled visits',
      'Access 24/7 contractor emergency phone numbers in one click while logging a breakdown',
    ],
    controls: [
      {
        id: 'callouts-log-and-emergency',
        name: 'Log New Callout & 24/7 Emergency Directory Buttons',
        kind: 'Button',
        locationLabel: 'Contractor Callouts · Top Header Actions',
        whatItDoes:
          'Log New Callout opens the dispatch form linking an asset, servicing contractor, priority, and defect description. Emergency Directory displays all 24/7 out-of-hours vendor hotlines in one quick-dial modal.',
        howToUse: [
          'Click "Emergency Directory" when an urgent failure happens to call the specialist contractor immediately.',
          'Click "+ Log Callout" to record the reference number, linked asset, priority (Emergency/Urgent/Routine), and contractor dispatched.',
          'Save to add the ticket to the Active queue and automatically trigger public asset duplicate-report alerts.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Contractor Callouts',
          caption: 'Quickly open 24/7 vendor hotlines or log a new specialist callout.',
          calloutText: 'Dispatch a specialist contractor or check 24/7 numbers',
          rowItems: [
            { label: 'Emergency 24/7 Directory', kind: 'button', tone: 'rose', icon: 'phone' },
            { label: 'Log Callout', kind: 'button', tone: 'primary', icon: 'plus', target: true },
          ],
        },
      },
      {
        id: 'callouts-status-tabs',
        name: 'Callout Status Tabs (All / Active / Ongoing / Closed)',
        kind: 'Segmented Tabs',
        locationLabel: 'Contractor Callouts · Sub-Navigation',
        whatItDoes:
          'Switches between All callouts, Active (awaiting contractor attendance), Ongoing (attended but awaiting parts or remedial return visit), and Closed (resolved and signed off).',
        howToUse: [
          'Review "Active" first each morning to chase overdue vendor arrivals.',
          'Review "Ongoing" weekly to track spare parts ETAs and temporary safety mitigations.',
          'Open "Closed" whenever auditing historical contractor response performance.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Contractor Callouts · Lifecycle Tabs',
          caption: 'Segment external callouts by attendance and resolution stage.',
          calloutText: 'Switch between Active, Ongoing Defects, and Closed records',
          rowItems: [
            { label: 'All Callouts', kind: 'tab' },
            { label: 'Active (3)', kind: 'tab', tone: 'rose' },
            { label: 'Ongoing Defects (5)', kind: 'tab', active: true, target: true, tone: 'amber' },
            { label: 'Closed (67)', kind: 'tab', tone: 'emerald' },
          ],
        },
      },
      {
        id: 'callouts-filter-dropdowns',
        name: 'Callout Search, Priority, Trade & Contractor Dropdowns',
        kind: 'Dropdown Menu',
        locationLabel: 'Contractor Callouts · Filter Row',
        whatItDoes:
          'Filters callout records by free-text search (asset code, defect, contractor, or engineer) plus Priority, Trade Category, and Contractor dropdown menus.',
        howToUse: [
          'Use the search input to find a specific reference (e.g., "CAL-2026-0042") or asset.',
          'Select a Priority ("Emergency", "Urgent", "Routine") or Trade Category ("HVAC", "Lifts", "Fire & Life Safety") from the dropdowns.',
          'Click any callout row to inspect full details, or click "Update" to record attendance, parts required, or resolution sign-off.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Contractor Callouts · Filters',
          caption: 'Filter contractor callouts by priority, trade category, or vendor.',
          calloutText: 'Filter callouts by priority and specialist trade',
          rowItems: [
            { label: 'Search asset code, contractor, defect...', kind: 'input', icon: 'search' },
            { label: 'Priority: Emergency', kind: 'select', active: true, target: true, tone: 'rose' },
            { label: 'All Trades', kind: 'select' },
            { label: 'All Contractors', kind: 'select' },
          ],
          dropdownTitle: 'Filter by Priority',
          dropdownOptions: [
            { label: 'All Priorities', detail: 'Emergency, Urgent & Routine' },
            { label: 'Emergency', detail: 'Immediate life safety or critical plant outage', selected: true, tone: 'rose' },
            { label: 'Urgent', detail: 'Same-day / 24-hour SLA response', tone: 'amber' },
            { label: 'Routine', detail: 'Standard scheduled repair window' },
          ],
        },
      },
    ],
  },

  // =========================================================================
  // 6B. MAINTENANCE & CALLOUT AUDIT TRAIL
  // =========================================================================
  {
    id: 'audit-trail',
    title: 'Maintenance & Callout Audit Trail',
    shortTitle: 'Maintenance Audit Trail',
    category: 'Compliance & Suppliers',
    liveNavTarget: 'audit-trail',
    tagline: 'Visually rank repeat-fault problem assets across PPM logs, Contractor Callouts, and In-House Reactives.',
    overview:
      'Maintenance & Callout Audit Trail aggregates every completed PPM maintenance log, external Contractor Callout, and In-House Reactive Breakdown onto a single visual ledger. Spot which plant items absorb the highest volume of unplanned work, drill into their chronological history, assign persistent Watchlist or Replace Planned review flags with manager notes, and export CSV evidence for CapEx reviews.',
    whoUsesIt: 'Estates Directors, Facilities Managers, and Asset Lifecycle Planners',
    keyOutcomes: [
      'Identify repeat-offender problem assets immediately using transparent 0–100 Problem Scores and stacked hotspot charts',
      'Compare unplanned fault volume (Callouts + Reactives) against routine PPM maintenance across buildings and systems',
      'Flag assets for Watchlist, Under Review, or Replace Planned with persistent manager notes and one-click CSV audit exports',
    ],
    controls: [
      {
        id: 'audit-time-window-and-export',
        name: 'Time Window Selector & Export CSV Button',
        kind: 'Segmented Tabs',
        locationLabel: 'Maintenance & Callout Audit Trail · Header Bar',
        whatItDoes:
          'Scopes all Problem Scores, stacked charts, building fault hotspots, and table rows to All Time, Last 30 Days, Last 90 Days, or Last 12 Months, and exports the filtered ranking directly to CSV.',
        howToUse: [
          'Select "Last 90 Days" or "Last 12 Months" to focus on recent recurring faults rather than legacy closed issues.',
          'Review the updated KPI strip showing Assets With Work, Total Work Events, Problem Assets (Score ≥ 40), and Flagged For Review.',
          'Click "Export CSV" to download a date-stamped audit spreadsheet for estates committee or capital replacement papers.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / More / Maintenance & Callout Audit Trail',
          caption: 'Switch the audit time window or download a filtered CSV ranking report.',
          calloutText: 'Scope the audit window and export filtered problem-asset rankings',
          rowItems: [
            { label: 'All Time', kind: 'tab', active: true },
            { label: 'Last 30 Days', kind: 'tab' },
            { label: 'Last 90 Days', kind: 'tab', target: true, tone: 'primary' },
            { label: 'Last 12 Months', kind: 'tab' },
            { label: 'Export CSV (42)', kind: 'button', tone: 'slate', icon: 'download' },
          ],
        },
      },
      {
        id: 'audit-hotspot-chart-and-buildings',
        name: 'Top 10 Problem Assets Chart & Building Fault Concentration',
        kind: 'Interactive Matrix',
        locationLabel: 'Maintenance & Callout Audit Trail · Visual Analytics Row',
        whatItDoes:
          'Plots the top 10 highest-work assets in a stacked horizontal bar chart (Crimson = Callouts, Amber = In-House Reactives, Green = PPM Logs) alongside a clickable Building Fault Concentration panel.',
        howToUse: [
          'Hover over any bar in the Top 10 chart to inspect its exact Problem Score and Callout / Reactive / PPM split.',
          'Click any bar to open that asset’s slide-out Audit Timeline & Review Management drawer immediately.',
          'Click any building row on the right (or any Watchlist / Under Review / Replace card) to cross-filter the entire audit table.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Maintenance & Callout Audit Trail · Visual Hotspots',
          caption: 'Click any hotspot bar or building tile to drill straight into problem plant.',
          calloutText: 'Interactive hotspot chart + building fault concentration',
          rowItems: [
            { label: 'Problem Assets (≥40)', kind: 'button', tone: 'rose', icon: 'alert', target: true },
            { label: 'Flagged For Review', kind: 'button', tone: 'amber', icon: 'shield' },
            { label: 'Building Filter: London House', kind: 'button', tone: 'blue', icon: 'building' },
          ],
        },
      },
      {
        id: 'audit-filters-and-ranking',
        name: 'Audit Search, Building/System, Review Status & Rank By Dropdowns',
        kind: 'Dropdown Menu',
        locationLabel: 'Maintenance & Callout Audit Trail · Filter Toolbar',
        whatItDoes:
          'Filters the ranked ledger by search text, Building, System, Work Type (All Work / Faults Only / Callouts / Reactives / PPM Logs), and Review Flag status, and changes the ranking order.',
        howToUse: [
          'Switch "Rank:" between Problem Score (weights emergency/open faults highest), Highest Total Work, Most Faults, or Most Recent Work.',
          'Click "Faults Only" to hide routine PPM-only assets and focus purely on breakdowns and contractor callouts.',
          'Tick "Include zero-work assets" if you also want to verify which physical plant items have zero recorded maintenance activity.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Maintenance & Callout Audit Trail · Filters',
          caption: 'Combine search, building/system filters, work-type tabs, and ranking order.',
          calloutText: 'Switch ranking mode to surface problem assets by score or volume',
          rowItems: [
            { label: 'Search asset code, description, note...', kind: 'input', icon: 'search' },
            { label: 'All Buildings', kind: 'select' },
            { label: 'All Review Statuses', kind: 'select' },
            { label: 'Rank: Problem Score', kind: 'select', active: true, target: true, tone: 'primary' },
          ],
          dropdownTitle: 'Rank Audited Assets By',
          dropdownOptions: [
            { label: 'Problem Score (0–100)', detail: 'Prioritizes repeat, urgent, and unresolved faults', selected: true, tone: 'rose' },
            { label: 'Highest Total Work', detail: 'Ranks by combined Callouts + Reactives + PPMs', tone: 'amber' },
            { label: 'Most Faults (Callouts + Reactives)', detail: 'Excludes routine PPMs from ranking order', tone: 'rose' },
            { label: 'Most Recent Work', detail: 'Shows assets touched most recently at the top', tone: 'blue' },
          ],
        },
      },
      {
        id: 'audit-review-flag-and-drawer',
        name: 'Inline Review Status Dropdown, Timeline Drawer & 1-Click Escalation',
        kind: 'Dropdown Menu',
        locationLabel: 'Maintenance & Callout Audit Trail · Table Rows & Slide-Out Drawer',
        whatItDoes:
          'Lets managers assign a persistent review status (Watchlist, Under Review, Replace Planned, Resolved) directly from any table row, or open the universal right-hand slide-over Audit Timeline sidebar to log CapEx notes, inspect the chronological work feed, log a callout, or chain directly into the Asset Passport sidebar.',
        howToUse: [
          'Use the inline Review Status dropdown on any row to flag a problem asset in one click—changes sync automatically and log to the Change Log.',
          'Click "Timeline" (or the asset code) to open the right-hand slide-over sidebar showing the Problem Score breakdown, manager CapEx notes, and every Callout, Reactive, and PPM entry chronologically.',
          'Click "Callout" or the Passport icon to escalate a new specialist visit or inspect full asset documentation—press Esc anytime to close the topmost sidebar cleanly.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Maintenance & Callout Audit Trail · Row Actions',
          caption: 'Update review status inline or open the unified timeline drawer.',
          calloutText: 'Flag problem assets for Watchlist, Under Review, or Replace Planned',
          rowItems: [
            { label: 'Review: Replace Planned', kind: 'select', active: true, target: true, tone: 'rose' },
            { label: 'Timeline', kind: 'button', tone: 'slate', icon: 'history' },
            { label: 'Callout', kind: 'button', tone: 'rose', icon: 'phone' },
            { label: 'Passport', kind: 'button', tone: 'default', icon: 'external' },
          ],
          dropdownTitle: 'Asset Audit Review Status',
          dropdownOptions: [
            { label: 'Unflagged', detail: 'Standard monitoring' },
            { label: 'Watchlist', detail: 'Monitor recurring faults over next 30–90 days', tone: 'amber' },
            { label: 'Under Review', detail: 'Root-cause engineering investigation active', tone: 'amber' },
            { label: 'Replace Planned', detail: 'Targeted for capital replacement / overhaul', selected: true, tone: 'rose' },
            { label: 'Resolved', detail: 'Root cause fixed and verified', tone: 'emerald' },
          ],
        },
      },
    ],
  },

  // =========================================================================
  // 7. MY JOBS
  // =========================================================================
  {
    id: 'my-jobs',
    title: 'My Jobs (Private Personal Job Tracker)',
    shortTitle: 'My Jobs',
    category: 'Operations',
    liveNavTarget: 'my-jobs',
    tagline: 'Your private, user-isolated task board for tracking personal follow-ups across Aware, Started, Ongoing, and Completed.',
    overview:
      'My Jobs is a strictly private personal workspace tied exclusively to your signed-in account. Track contractor follow-ups, permit preparations, quote reviews, and asset inspections—linked optionally to specific assets—without cluttering shared team boards.',
    whoUsesIt: 'Every individual Estates Manager, Coordinator, and Engineer (private per user)',
    keyOutcomes: [
      'Keep personal follow-ups completely private to your own user account',
      'Move tasks smoothly across Aware → Started → Ongoing → Completed stages',
      'Filter by priority and due date window, and back up your personal jobs privately to the cloud',
    ],
    controls: [
      {
        id: 'myjobs-new-and-stages',
        name: 'New Personal Job Button & Stage Filter Tabs',
        kind: 'Segmented Tabs',
        locationLabel: 'My Jobs · Header & Stage Strip',
        whatItDoes:
          'New Personal Job adds a private task with optional asset link, priority, and due date. The Stage tabs filter tasks across All, Aware, Started, Ongoing, and Completed.',
        howToUse: [
          'Click "+ New Job" to create a personal task and optionally attach an asset from the Asset Register.',
          'Click any stage tab (Aware, Started, Ongoing, Completed) to focus on one phase of work.',
          'Click the quick stage-advance buttons on any card to move a task to the next stage.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / My Jobs (Private)',
          caption: 'Create private follow-ups and filter across the four workflow stages.',
          calloutText: 'Create a private task or filter by stage',
          rowItems: [
            { label: 'All (6)', kind: 'tab' },
            { label: 'Aware (2)', kind: 'tab' },
            { label: 'Started (1)', kind: 'tab' },
            { label: 'Ongoing (2)', kind: 'tab', active: true, target: true, tone: 'blue' },
            { label: 'New Job', kind: 'button', tone: 'primary', icon: 'plus' },
          ],
        },
      },
      {
        id: 'myjobs-priority-due-dropdowns',
        name: 'Search, Priority Dropdown & Due Window Dropdown',
        kind: 'Dropdown Menu',
        locationLabel: 'My Jobs · Filter Bar',
        whatItDoes:
          'Filters your personal job list by keyword search, Priority level (Urgent, High, Medium, Low), and Due Window (Overdue, Due Today, Next 7 Days, No Due Date).',
        howToUse: [
          'Type a keyword or linked asset code in the search box.',
          'Open the Priority dropdown to isolate Urgent or High priority tasks.',
          'Open the Due Window dropdown and select "Overdue" or "Next 7 Days" to plan your week.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / My Jobs · Filter Controls',
          caption: 'Filter private tasks by priority and upcoming deadline window.',
          calloutText: 'Isolate overdue or upcoming personal deadlines',
          rowItems: [
            { label: 'Search title, notes, asset...', kind: 'input', icon: 'search' },
            { label: 'All Priorities', kind: 'select' },
            { label: 'Due: Next 7 Days', kind: 'select', active: true, target: true, tone: 'amber' },
          ],
          dropdownTitle: 'Filter by Due Window',
          dropdownOptions: [
            { label: 'All Due Dates', detail: 'Include every scheduled and unscheduled job' },
            { label: 'Overdue', detail: 'Past target due date', tone: 'rose' },
            { label: 'Next 7 Days', detail: 'Due within the next week', selected: true, tone: 'amber' },
            { label: 'Completed', detail: 'Finished personal jobs', tone: 'emerald' },
          ],
        },
      },
    ],
  },

  // =========================================================================
  // 8. RISK & COMPLIANCE
  // =========================================================================
  {
    id: 'risk-intelligence',
    title: 'Risk & Compliance Intelligence',
    shortTitle: 'Risk & Compliance',
    category: 'Compliance & Suppliers',
    liveNavTarget: 'risk-intelligence',
    tagline: 'BSRIA BG 6 risk criticality matrix, SFG20 statutory compliance scores, and historical PPM completion trends.',
    overview:
      'Risk & Compliance turns your asset and PPM data into board-ready compliance intelligence. Inspect your 4×4 BSRIA criticality distribution, compare Statutory vs Mandatory vs Discretionary compliance rates, monitor month-by-month PPM completion history, and jump straight into high-risk exceptions.',
    whoUsesIt: 'Estates Directors, Health & Safety Leads, Statutory Auditors, and Compliance Managers',
    keyOutcomes: [
      'Quantify statutory compliance posture in real time for leadership and insurer audits',
      'Click any BSRIA risk band or SFG20 tier to drill directly into the underlying assets',
      'Track historical monthly PPM completion trends to spot recurring contractor bottlenecks',
    ],
    controls: [
      {
        id: 'risk-bsria-matrix',
        name: 'Interactive BSRIA Risk & SFG20 Tier Cards',
        kind: 'Interactive Matrix',
        locationLabel: 'Risk & Compliance · Top Analytics Grid',
        whatItDoes:
          'Displays asset counts and compliance percentages across Critical, High, Medium, and Low BSRIA bands alongside SFG20 Statutory, Mandatory, and Discretionary tiers. Clicking a segment filters directly to those assets.',
        howToUse: [
          'Review the Statutory Compliance percentage and Critical Risk count at the top of the screen.',
          'Click any BSRIA risk band (e.g., "Critical") or SFG20 tier card to open the Asset Register filtered to those exact assets.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Risk & Compliance',
          caption: 'Click any BSRIA criticality band or SFG20 tier to inspect matching assets.',
          calloutText: 'Drill straight into Critical or Statutory assets',
          rowItems: [
            { label: 'BSRIA Critical (14)', kind: 'button', tone: 'rose', icon: 'alert', target: true },
            { label: 'BSRIA High (38)', kind: 'button', tone: 'amber', icon: 'activity' },
            { label: 'SFG20 Statutory (112)', kind: 'button', tone: 'blue', icon: 'shield' },
            { label: 'Export Audit Pack', kind: 'button', icon: 'download' },
          ],
        },
      },
      {
        id: 'risk-trend-controls',
        name: 'Historical PPM Completion Trend & Scope Controls',
        kind: 'Dropdown Menu',
        locationLabel: 'Risk & Compliance · Trend Chart Panel',
        whatItDoes:
          'Visualises month-by-month planned vs completed PPM volumes and lets you toggle the chart timeframe or building scope to compare seasonal performance.',
        howToUse: [
          'Hover over any month bar to inspect planned, completed, and overdue counts.',
          'Use the timeframe or building selector above the chart to compare estate-wide vs single-site compliance trends.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Risk & Compliance · PPM Trend',
          caption: 'Inspect rolling monthly PPM completion rates across sites.',
          calloutText: 'Compare monthly compliance across sites or full estate',
          rowItems: [
            { label: 'Scope: Full Estate', kind: 'select', active: true, target: true, icon: 'building' },
            { label: '12-Month Trend', kind: 'tab', active: true },
            { label: 'Statutory Only', kind: 'tab' },
          ],
          dropdownTitle: 'Compliance Chart Scope',
          dropdownOptions: [
            { label: 'Full Estate', detail: 'All buildings combined', selected: true },
            { label: 'London House', detail: 'Site-specific compliance rate' },
            { label: 'JAM College House', detail: 'Site-specific compliance rate' },
            { label: 'Great Hall', detail: 'Site-specific compliance rate' },
          ],
        },
      },
    ],
  },

  // =========================================================================
  // 9. CONTRACTORS & SUPPLIERS
  // =========================================================================
  {
    id: 'contractors',
    title: 'Contractors & Suppliers',
    shortTitle: 'Contractors',
    category: 'Compliance & Suppliers',
    liveNavTarget: 'contractors',
    tagline: 'Central servicing vendor directory with account numbers, 24/7 emergency hotlines, insurance expiry, and linked assets.',
    overview:
      'Contractors & Suppliers keeps every approved servicing vendor in one place. Store office and out-of-hours emergency numbers, SLA tiers, insurance expiry dates, and contract renewal dates—automatically linked to both your Asset Register and Contractor Callouts.',
    whoUsesIt: 'Facilities Managers, Procurement Leads, and Helpdesk Staff',
    keyOutcomes: [
      'Maintain a single source of truth for vendor SLAs, account codes, and 24/7 emergency numbers',
      'See how many assets and open callouts are assigned to each contractor at a glance',
      'Bulk import vendor spreadsheets or export your approved supplier directory to Excel/CSV',
    ],
    controls: [
      {
        id: 'contractors-header-buttons',
        name: 'Add Contractor, Import Contractors & Emergency Directory Buttons',
        kind: 'Button',
        locationLabel: 'Contractors & Suppliers · Top Action Bar',
        whatItDoes:
          'Add Contractor opens the vendor creation modal; Import Contractors uploads a spreadsheet of suppliers; Emergency Directory opens the printable 24/7 quick-dial list.',
        howToUse: [
          'Click "+ Add Contractor" to register a new servicing supplier with trade category, SLA level, and emergency phone.',
          'Click "Import Contractors" to bulk-load vendors from an Excel or CSV file.',
          'Click "24/7 Emergency Directory" for an instant call sheet sorted by trade.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Contractors & Suppliers',
          caption: 'Add new vendors, bulk import spreadsheets, or launch the 24/7 call sheet.',
          calloutText: 'Register a supplier or bulk-import your vendor list',
          rowItems: [
            { label: 'Emergency 24/7 Directory', kind: 'button', tone: 'rose', icon: 'phone' },
            { label: 'Import Contractors', kind: 'button', icon: 'upload' },
            { label: 'Add Contractor', kind: 'button', tone: 'primary', icon: 'plus', target: true },
          ],
        },
      },
      {
        id: 'contractors-search-trade-status',
        name: 'Vendor Search, Trade Category & Status Dropdowns',
        kind: 'Dropdown Menu',
        locationLabel: 'Contractors & Suppliers · Filter Row',
        whatItDoes:
          'Searches across company name, primary contact, trade, phone, or account number, and filters the directory by Trade Category and Contract Status (Active, Inactive, Suspended).',
        howToUse: [
          'Enter a company name, contact, or account number in the search bar.',
          'Select a trade from the Trade Category dropdown (e.g., HVAC, Electrical, Fire & Life Safety, Lifts).',
          'Use the Status dropdown to view only Active approved contractors or review Suspended accounts.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Contractors & Suppliers · Filters',
          caption: 'Filter approved suppliers by trade discipline and active contract status.',
          calloutText: 'Narrow vendor directory by specialist trade',
          rowItems: [
            { label: 'Search company, contact, trade, phone...', kind: 'input', icon: 'search' },
            { label: 'Trade: HVAC', kind: 'select', active: true, target: true, tone: 'blue' },
            { label: 'Status: Active', kind: 'select', tone: 'emerald' },
          ],
          dropdownTitle: 'Filter by Trade Category',
          dropdownOptions: [
            { label: 'All Trades', detail: 'Every servicing discipline' },
            { label: 'HVAC & Mechanical', detail: 'Boilers, chillers, AHUs, BMS', selected: true, tone: 'blue' },
            { label: 'Electrical & Power', detail: 'HV/LV switchgear, generators, PAT' },
            { label: 'Fire & Life Safety', detail: 'Alarms, extinguishers, sprinklers', tone: 'rose' },
            { label: 'Water Hygiene & Plumbing', detail: 'L8 Legionella, boosters, TMVs', tone: 'teal' },
          ],
        },
      },
      {
        id: 'contractors-row-actions',
        name: 'Contractor Passport, Inline Status & Edit/Delete Controls',
        kind: 'Button',
        locationLabel: 'Contractors & Suppliers · Vendor Cards / Rows',
        whatItDoes:
          'Opens a vendor’s complete Contractor Passport (showing all assigned assets, active callouts, and contract renewal dates) and lets you edit details or change vendor status.',
        howToUse: [
          'Click any contractor name to open their full Contractor Passport.',
          'Use the Edit icon to update phone numbers, insurance expiry dates, or SLA terms.',
          'Change status to Suspended if insurance expires or a contract ends without deleting historical logs.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Contractors & Suppliers · Vendor Card',
          caption: 'Inspect linked assets, update SLAs, or suspend an expired vendor.',
          calloutText: 'Open full vendor profile & linked asset list',
          rowItems: [
            { label: 'View Passport', kind: 'button', tone: 'blue', icon: 'eye', target: true },
            { label: 'Status: Active', kind: 'select', tone: 'emerald' },
            { label: 'Edit', kind: 'button', icon: 'edit' },
            { label: 'Delete', kind: 'button', tone: 'rose', icon: 'trash' },
          ],
        },
      },
    ],
  },

  // =========================================================================
  // 10. OCCUPANT FAULT PORTAL
  // =========================================================================
  {
    id: 'occupant-portal',
    title: 'Occupant Fault Portal (Public QR Intake)',
    shortTitle: 'Occupant Portal',
    category: 'Compliance & Suppliers',
    liveNavTarget: 'occupant-portal',
    tagline: 'Zero-login QR fault reporting for building occupants with automatic asset tagging and live token status tracking.',
    overview:
      'The Occupant Fault Portal lets residents, students, tenants, or staff scan a QR sticker in any room or plant area and report a fault in under 20 seconds—no login or app download required. Submissions land directly on your In-House Reactives board and generate a private tracking token.',
    whoUsesIt: 'Building Occupants, Reception/Porters, and Facilities Managers configuring QR access',
    keyOutcomes: [
      'Eliminate email/phone fault chaos with structured, photo-ready QR submissions',
      'Automatically pre-fill Building, Location, and Asset Code when scanned from an Asset QR sticker',
      'Prevent duplicate tickets with an automatic live alert banner when a fault is already open on that asset',
    ],
    controls: [
      {
        id: 'portal-mode-switcher',
        name: 'Report a Fault / Track Existing Ticket Switcher',
        kind: 'Segmented Tabs',
        locationLabel: 'Occupant Portal · Top Mode Bar',
        whatItDoes:
          'Switches the public portal between submitting a brand-new fault report and checking real-time progress using a tracking reference token.',
        howToUse: [
          'Choose "Report a Fault" to fill out site, location, fault category, urgency, description, and optional photo.',
          'Choose "Track Existing Ticket" and paste the tracking token received on submission to view live progress (Triage → In Progress → Closed).',
        ],
        screenshot: {
          windowPath: 'Public Portal / ?portal=jam-college',
          caption: 'Zero-login public portal switches cleanly between Fault Intake and Live Tracker.',
          calloutText: 'Switch between logging a fault and checking status',
          rowItems: [
            { label: 'Report a Fault', kind: 'tab', active: true, target: true, icon: 'wrench' },
            { label: 'Track Existing Ticket', kind: 'tab', icon: 'search' },
          ],
        },
      },
      {
        id: 'portal-site-category-urgency',
        name: 'Site Dropdown, Fault Category & Urgency Selectors',
        kind: 'Form Control',
        locationLabel: 'Occupant Portal · Fault Form',
        whatItDoes:
          'Captures structured location and trade routing metadata (HVAC, Plumbing, Electrical, Fabric, Fire/Safety, Other) plus Routine or Urgent priority so engineers arrive with the right tools.',
        howToUse: [
          'Select the Building/Site from the dropdown (pre-filled automatically if opened via an Asset QR sticker).',
          'Pick the Fault Category and Urgency level, describe the issue, and optionally attach a mobile photo.',
          'Click "Submit Fault Report" to dispatch directly to the company’s Reported queue and receive a confirmation code.',
        ],
        screenshot: {
          windowPath: 'Public Portal / Submit Fault Report',
          caption: 'Structured form fields route breakdowns directly to the right engineering trade.',
          calloutText: 'Choose building, trade category, and urgency before submitting',
          rowItems: [
            { label: 'Site: London House', kind: 'select', icon: 'building' },
            { label: 'Category: Plumbing', kind: 'select', active: true, target: true },
            { label: 'Urgency: Urgent', kind: 'select', tone: 'amber' },
            { label: 'Submit Fault Report', kind: 'button', tone: 'teal', icon: 'check' },
          ],
          dropdownTitle: 'Fault Category',
          dropdownOptions: [
            { label: 'HVAC', detail: 'Heating, cooling, ventilation & radiators' },
            { label: 'Plumbing', detail: 'Leaks, hot water, taps & drainage', selected: true, tone: 'teal' },
            { label: 'Electrical', detail: 'Lighting, sockets & power trips' },
            { label: 'Fabric', detail: 'Doors, locks, glazing & ceilings' },
            { label: 'Fire / Safety', detail: 'Fire doors, alarms & emergency lights', tone: 'rose' },
          ],
        },
      },
    ],
  },

  // =========================================================================
  // 11. DATA HUB
  // =========================================================================
  {
    id: 'data-hub',
    title: 'Data Hub (Imports, Exports & Audit Packs)',
    shortTitle: 'Data Hub',
    category: 'Governance & Admin',
    liveNavTarget: 'data-hub',
    tagline: 'Central workspace for smart spreadsheet ingestion, blank CAFM templates, scoped exports, and compliance audit packs.',
    overview:
      'Data Hub replaces manual spreadsheet wrangling. Upload legacy registers using intelligent column mapping and upsert-by-asset-code merging, choose exact export scopes (All, Filtered, or Selected rows), generate one-click SFG20 audit packs, or download standardised blank templates.',
    whoUsesIt: 'Estates Administrators, Data Coordinators, and Compliance Auditors',
    keyOutcomes: [
      'Migrate from spreadsheets or legacy systems without overwriting existing asset histories',
      'Export All records, currently Filtered records, or Selected rows to Excel, CSV, or PDF',
      'Download blank ready-to-fill CAFM templates for Assets, PPM Schedules, and Contractors',
    ],
    controls: [
      {
        id: 'datahub-tabs',
        name: 'Data Hub Sub-Tabs (Smart Ingestion / Scoped Exports / Templates)',
        kind: 'Segmented Tabs',
        locationLabel: 'Data Hub · Primary Tab Bar',
        whatItDoes:
          'Organises the Data Hub into three dedicated workspaces: Smart Ingestion (imports), Scoped Exports & Compliance Packs, and Standardised CAFM Templates.',
        howToUse: [
          'Select "Smart Ingestion" to upload Asset Registers, PPM Schedules, or Contractor spreadsheets.',
          'Select "Exports & Audit Packs" to pick an export scope and download workbooks or PDFs.',
          'Select "Templates" to download clean starter spreadsheets with valid column headers and example rows.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Data Hub',
          caption: 'Three dedicated tabs separate Imports, Scoped Exports, and Blank Templates.',
          calloutText: 'Switch between Ingestion, Exports, and Templates',
          rowItems: [
            { label: 'Smart Ingestion', kind: 'tab', icon: 'upload' },
            { label: 'Exports & Audit Packs', kind: 'tab', active: true, target: true, icon: 'download' },
            { label: 'CAFM Templates', kind: 'tab', icon: 'file' },
          ],
        },
      },
      {
        id: 'datahub-export-scope',
        name: 'Export Scope Selector & One-Click Compliance Pack Buttons',
        kind: 'Button',
        locationLabel: 'Data Hub · Exports & Audit Packs Tab',
        whatItDoes:
          'Lets you choose whether exports include All Assets, only Currently Filtered Assets, or only Checked/Selected Assets, then generates formatted Excel, CSV, PDF Audit, Statutory Pack, or Overdue Exception packs.',
        howToUse: [
          'Choose your scope (All / Filtered / Selected) at the top of the Exports tab.',
          'Click "Statutory Compliance Pack" for a filtered SFG20 legal audit workbook, or "Overdue & ≤30d Pack" for an exception report.',
          'Use the Contractors, Callouts, and Database Snapshots cards below for full workspace backups.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Data Hub · Scoped Exports',
          caption: 'Pick export scope and generate audit-ready Excel, CSV, or PDF packs.',
          calloutText: 'Set scope then download audit-ready workbooks',
          rowItems: [
            { label: 'Scope: All Assets', kind: 'tab', active: true },
            { label: 'Filtered Only', kind: 'tab' },
            { label: 'Statutory Pack (.xlsx)', kind: 'button', tone: 'rose', icon: 'shield', target: true },
            { label: 'PDF Audit Report', kind: 'button', tone: 'blue', icon: 'file' },
          ],
        },
      },
    ],
  },

  // =========================================================================
  // 12. CHANGE LOG
  // =========================================================================
  {
    id: 'changelog',
    title: 'Change Log (Audit History)',
    shortTitle: 'Change Log',
    category: 'Governance & Admin',
    liveNavTarget: 'changelog',
    tagline: 'Timestamped, searchable audit trail recording every asset creation, batch edit, PPM sign-off, callout update, and user change.',
    overview:
      'Change Log delivers complete operational accountability. Every create, update, clone, batch edit, SFG20 assignment, export, and deletion is recorded with the exact user identity, timestamp, affected asset code, and plain-English details.',
    whoUsesIt: 'Estates Managers, Company Admins, and Internal/External Auditors',
    keyOutcomes: [
      'Trace who changed an asset, closed a callout, or updated a user role and exactly when',
      'Filter the audit stream by action type, user name, or asset code in seconds',
      'Provide verifiable change history during ISO 41001, SFG20, or statutory compliance inspections',
    ],
    controls: [
      {
        id: 'changelog-filters',
        name: 'Audit Search, Action Type Dropdown & User Filter Dropdown',
        kind: 'Dropdown Menu',
        locationLabel: 'Change Log · Top Filter Toolbar',
        whatItDoes:
          'Searches across change titles, details, user names, and asset codes, while dropdowns narrow the audit log by Action Type (Create, Update, Batch Edit, SFG20 Assign, Delete, Export) and specific User.',
        howToUse: [
          'Type an asset code (e.g., "BLR-LH-01") into the search bar to see every historical change to that asset.',
          'Open the "Action Type" dropdown to isolate e.g. all Deletions or all Batch Edits.',
          'Open the "User" dropdown to review actions taken by a specific staff member or administrator.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Change Log',
          caption: 'Filter audit history by keyword, action type, or staff member.',
          calloutText: 'Isolate specific audit actions like Batch Edit or Delete',
          rowItems: [
            { label: 'Search title, details, user, asset code...', kind: 'input', icon: 'search' },
            { label: 'Action: Batch Edit', kind: 'select', active: true, target: true, tone: 'blue' },
            { label: 'All Users', kind: 'select', icon: 'users' },
          ],
          dropdownTitle: 'Filter by Action Type',
          dropdownOptions: [
            { label: 'All Actions', detail: 'Complete chronological audit stream' },
            { label: 'Create / Clone', detail: 'New assets, users, or records', tone: 'emerald' },
            { label: 'Update / Batch Edit', detail: 'Field edits & PPM completions', selected: true, tone: 'blue' },
            { label: 'Delete / Reset', detail: 'Removed records or cloud restores', tone: 'rose' },
          ],
        },
      },
    ],
  },

  // =========================================================================
  // 13. USERS
  // =========================================================================
  {
    id: 'users',
    title: 'Users (Authorized Company Users)',
    shortTitle: 'Users',
    category: 'Governance & Admin',
    liveNavTarget: 'users',
    tagline: 'Manage your company’s authorized staff, assign access roles, and configure 6-digit PIN logins for field engineers.',
    overview:
      'The Users section controls who can sign in to your company workspace and who appears as an assignable engineer on In-House Reactives & Breakdown Dispatch. Add team members, assign roles (Company Admin, Manager, Engineer, Standard User), and configure frictionless 6-digit PIN logins.',
    whoUsesIt: 'Company Administrators and Platform Super Admins',
    accessLevel: 'Company Admin & Super Admin only',
    keyOutcomes: [
      'Create Engineers, Managers, Admins, and Standard Users in under 15 seconds',
      'Issue or reset 6-digit PINs so field engineers sign in fast without password resets',
      'Keep In-House Reactives assignments strictly synced to your active Authorized Company Users',
    ],
    controls: [
      {
        id: 'users-add-member',
        name: '+ Add User Button',
        kind: 'Button',
        locationLabel: 'Users · Top Right Header',
        whatItDoes:
          'Opens the Add Team Member modal to create a new Authorized Company User with full name, sign-in handle, job title, role (Company Admin, Manager, Engineer, Standard), and optional 6-digit PIN.',
        howToUse: [
          'Click "+ Add User" in the top-right corner of the Users section.',
          'Enter the person’s Full Name (sign-in handle auto-generates as firstname.lastname) and Job Title.',
          'Select their Access Level (choose "Engineer" for field technicians who work reactive breakdown job cards).',
          'Optionally enter and confirm a 6-digit PIN, then click "Create User" to activate access immediately.',
        ],
        tip: 'Engineers added here appear immediately in the In-House Reactives assignment dropdown.',
        accessNote: 'Company Admin & Super Admin only',
        screenshot: {
          windowPath: 'Estates CAFM / Users · Authorized Company Users',
          caption: 'Create authorized company users and assign 6-digit field PINs.',
          calloutText: 'Add an Engineer, Manager, or Admin to this company',
          rowItems: [
            { label: 'Search users by name, handle, or role...', kind: 'input', icon: 'search' },
            { label: 'All Roles', kind: 'select' },
            { label: 'Add User', kind: 'button', tone: 'emerald', icon: 'plus', target: true },
          ],
        },
      },
      {
        id: 'users-role-dropdown',
        name: 'Access Level Dropdown & Search / Role Filter',
        kind: 'Dropdown Menu',
        locationLabel: 'Users · Filter Bar & Each User Row',
        whatItDoes:
          'Lets administrators filter Authorized Company Users by name/handle/role and change any member’s Access Level inline (Company Admin, Manager, Engineer, or Standard User).',
        howToUse: [
          'Use the search box or role filter to locate a staff member.',
          'Change the Access Level dropdown on a user’s row to promote or adjust permissions immediately.',
          'Engineers have direct access to In-House Reactives and Engineer Mobile; Managers can dispatch and complete all jobs; Company Admins manage users and workspace settings.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Users · Row Access Control',
          caption: 'Adjust any team member’s permissions directly from their row.',
          calloutText: 'Change user role between Admin, Manager, Engineer, or Standard',
          rowItems: [
            { label: "Liam O'Connor · @liam.oconnor", kind: 'button', icon: 'user-cog' },
            { label: 'Role: Engineer', kind: 'select', active: true, target: true, tone: 'teal' },
            { label: 'Set PIN', kind: 'button', icon: 'key' },
            { label: 'Remove', kind: 'button', tone: 'rose', icon: 'trash' },
          ],
          dropdownTitle: 'Access Level',
          dropdownOptions: [
            { label: 'Company Admin', detail: 'Full company settings, users & data control', tone: 'emerald' },
            { label: 'Manager', detail: 'Dispatch reactives, edit assets & manage PPMs', tone: 'blue' },
            { label: 'Engineer', detail: 'Claim & complete reactive job cards + mobile app', selected: true, tone: 'teal' },
            { label: 'Standard User', detail: 'View estate data, log callouts & private My Jobs' },
          ],
        },
      },
      {
        id: 'users-pin-and-remove',
        name: 'Set / Reset 6-Digit PIN & Remove User Buttons',
        kind: 'Button',
        locationLabel: 'Users · Right Actions Column',
        whatItDoes:
          'Set/Reset PIN provisions or updates the user’s 6-digit login code for quick sign-in. Remove revokes the user’s membership immediately and removes them from Authorized Company Users.',
        howToUse: [
          'Click "Set PIN" (or "Reset PIN") beside any user to assign a new 6-digit login code.',
          'Share their Sign-In Handle, Company Code, and 6-digit PIN so they can sign in on desktop or Engineer Mobile.',
          'Click "Remove" to revoke a departing staff member’s access immediately (active sessions are signed out automatically).',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Users · Account Actions',
          caption: 'Manage 6-digit PIN access and immediate account revocation per user.',
          calloutText: 'Issue a 6-digit PIN or immediately revoke access',
          rowItems: [
            { label: 'Set / Reset PIN', kind: 'button', tone: 'blue', icon: 'key', target: true },
            { label: 'Remove User', kind: 'button', tone: 'rose', icon: 'trash' },
          ],
        },
      },
    ],
  },

  // =========================================================================
  // 14. COMPANIES
  // =========================================================================
  {
    id: 'companies',
    title: 'Companies (Multi-Tenant Workspaces)',
    shortTitle: 'Companies',
    category: 'Governance & Admin',
    liveNavTarget: 'companies',
    tagline: 'Provision isolated company workspaces, manage private company login codes, suspend access, or delete workspaces.',
    overview:
      'Companies is the Super Admin control plane for multi-tenant isolation. Create new client estates with dedicated private Company Codes, switch directly into any workspace to manage its records, suspend company access on demand, or permanently remove unused workspaces.',
    whoUsesIt: 'Platform Super Administrators',
    accessLevel: 'Platform Super Admin only',
    keyOutcomes: [
      'Spin up a fully isolated tenant workspace with its own Company Code and initial Admin in seconds',
      'Suspend or reactivate workspace access for any company (including primary workspaces)',
      'Seed realistic multi-tenant demonstration workspaces with one click for customer demos',
    ],
    controls: [
      {
        id: 'companies-create-and-seed',
        name: '+ Create Company & Seed Demo Workspaces Buttons',
        kind: 'Button',
        locationLabel: 'Companies · Top Action Header',
        whatItDoes:
          'Create Company provisions a new tenant workspace, private Company Code, and optional initial Company Admin with a 6-digit PIN. Seed Demo Workspaces populates realistic isolated client estates for testing or sales walkthroughs.',
        howToUse: [
          'Click "+ Create Company" to enter the Company Name, unique Company Code (e.g., HORIZON-FM), industry, and optional first Company Admin.',
          'Click "Seed Demo Workspaces" to populate or refresh isolated sample estates (Meridian Estates, Northgate Health, Crestline Logistics).',
        ],
        accessNote: 'Platform Super Admin only',
        screenshot: {
          windowPath: 'Estates CAFM / Companies · Registered Company Workspaces',
          caption: 'Provision new isolated client workspaces or generate demo tenants.',
          calloutText: 'Create a brand-new tenant workspace & Company Code',
          rowItems: [
            { label: 'Search companies by name, code, or sector...', kind: 'input', icon: 'search' },
            { label: 'Seed Demo Workspaces', kind: 'button', icon: 'database' },
            { label: 'Create Company', kind: 'button', tone: 'indigo', icon: 'plus', target: true },
          ],
        },
      },
      {
        id: 'companies-row-actions',
        name: 'Switch Workspace, Edit, Suspend Access & Delete Company Controls',
        kind: 'Button',
        locationLabel: 'Companies · Registered Company Workspaces Table',
        whatItDoes:
          'Every registered company row includes one-click controls to Switch into that workspace, Edit company name/code/status, Suspend or Reactivate company access immediately, or Delete the company workspace permanently.',
        howToUse: [
          'Click "Open Workspace" / "Switch" to load that company’s assets, PPM schedules, reactives, and users.',
          'Click "Edit" to update the company name, industry sector, notes, or Workspace Status dropdown (Active / Suspended).',
          'Click "Suspend Access" (amber lock) to immediately block company PIN sign-ins without deleting data, or "Reactivate" to restore access.',
          'Click "Delete" (trash icon) and type the confirmation phrase to permanently remove a workspace and its operational data.',
        ],
        screenshot: {
          windowPath: 'Estates CAFM / Companies · Workspace Row Actions',
          caption: 'Switch into, edit, suspend, or permanently delete any registered company workspace.',
          calloutText: 'Manage access status or switch directly into any workspace',
          rowItems: [
            { label: 'Switch Workspace', kind: 'button', tone: 'blue', icon: 'external' },
            { label: 'Edit', kind: 'button', icon: 'edit' },
            { label: 'Suspend Access', kind: 'button', tone: 'amber', icon: 'lock', target: true },
            { label: 'Delete', kind: 'button', tone: 'rose', icon: 'trash' },
          ],
        },
      },
    ],
  },
];

export function getHelpdeskSectionById(id: HelpdeskSectionId): HelpdeskSectionGuide | undefined {
  return HELPDESK_SECTION_GUIDES.find((s) => s.id === id);
}

export function getTotalDocumentedControlsCount(): number {
  return HELPDESK_SECTION_GUIDES.reduce((sum, sec) => sum + sec.controls.length, 0);
}
