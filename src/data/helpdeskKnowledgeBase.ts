import type {
  HelpdeskActionId,
  HelpdeskActionMeta,
  HelpdeskCategoryId,
  KnowledgeBaseArticle,
  KnowledgeBaseCategory,
} from '../types/helpdesk.ts';

export const HELPDESK_ACTIONS: Record<HelpdeskActionId, HelpdeskActionMeta> = {
  open_home: {
    id: 'open_home',
    label: 'Open Home Overview',
    description: 'Single-vantage dashboard, compliance ring, Daily Work Hub, and 24/7 hotlines',
    categoryId: 'quick-start',
  },
  open_register: {
    id: 'open_register',
    label: 'Open Asset Register',
    description: 'Search, filter, bulk-edit, and inspect all registered assets',
    categoryId: 'asset-management',
  },
  open_new_asset: {
    id: 'open_new_asset',
    label: 'Register New Asset',
    description: 'Open the New Asset form to commission equipment',
    categoryId: 'asset-management',
  },
  open_ppm_schedule: {
    id: 'open_ppm_schedule',
    label: 'Open PPM Schedule',
    description: '12-month stacked compliance chart, Contractor Board, Calendar Grid & Matrix',
    categoryId: 'ppm-schedules',
  },
  open_reactive: {
    id: 'open_reactive',
    label: 'Open In-House Reactives',
    description: 'In-house breakdown board, live engineer timers, and company breakdown QR code',
    categoryId: 'work-orders',
  },
  open_callouts: {
    id: 'open_callouts',
    label: 'Open Contractor Callouts',
    description: 'Shared external contractor callout register, monthly trends, and QR Sticker Studio',
    categoryId: 'work-orders',
  },
  open_audit_trail: {
    id: 'open_audit_trail',
    label: 'Open Maintenance & Callout Audit Trail',
    description: 'Rank repeat-fault problem assets across PPMs, Callouts & Reactives, flag Watchlist/Replace, and export CSV',
    categoryId: 'asset-management',
  },
  open_my_jobs: {
    id: 'open_my_jobs',
    label: 'Open My Jobs',
    description: 'Private 4-column Kanban board synced only to your account',
    categoryId: 'work-orders',
  },
  open_risk: {
    id: 'open_risk',
    label: 'Open Risk & Compliance',
    description: 'SFG20 analytics, quarterly compliance trends, and BSRIA Risk × Building heatmap',
    categoryId: 'sfg20-compliance',
  },
  open_contractors: {
    id: 'open_contractors',
    label: 'Open Contractors & Suppliers',
    description: 'Approved vendor directory, SLA contacts, and 24/7 emergency phone lines',
    categoryId: 'contractors',
  },
  open_data_hub: {
    id: 'open_data_hub',
    label: 'Open Data Hub',
    description: 'Smart ingestion, templates, scoped exports, and compliance audit packs',
    categoryId: 'data-hub',
  },
  open_import_assets: {
    id: 'open_import_assets',
    label: 'Import Asset Register',
    description: 'Launch the Excel/CSV column mapper and smart merge wizard',
    categoryId: 'data-hub',
  },
  open_changelog: {
    id: 'open_changelog',
    label: 'Open Change Log',
    description: 'Shared CAFM audit trail of asset edits, sign-offs, and imports',
    categoryId: 'admin-backups',
  },
  open_customize_nav: {
    id: 'open_customize_nav',
    label: 'Customize Navigation',
    description: 'Drag and drop tabs between the compact Main Bar, More menu, and Hidden list',
    categoryId: 'quick-start',
  },
  open_users: {
    id: 'open_users',
    label: 'Open User Management',
    description: 'Manage team members, 6-digit PIN access, and portal roles (Admin)',
    categoryId: 'admin-backups',
  },
  open_companies: {
    id: 'open_companies',
    label: 'Open Companies Admin',
    description: 'Manage multi-company workspaces and access codes (Super Admin)',
    categoryId: 'admin-backups',
  },
  open_standards: {
    id: 'open_standards',
    label: 'Open Standards Guide',
    description: 'View CLOC, PLR, SFG20 compliance tiers, and BSRIA risk definitions',
    categoryId: 'sfg20-compliance',
  },
  open_sop: {
    id: 'open_sop',
    label: 'Open Printable SOP',
    description: 'Open the printable Standard Operating Procedure & User Guide modal',
    categoryId: 'quick-start',
  },
  open_tour: {
    id: 'open_tour',
    label: 'Launch Guided Tour',
    description: 'Start the interactive 8-step floating-tab walkthrough',
    categoryId: 'quick-start',
  },
  open_cloud_sync: {
    id: 'open_cloud_sync',
    label: 'Open Cloud Sync & Backups',
    description: 'Inspect Firebase live sync status, create snapshots, or restore backups',
    categoryId: 'admin-backups',
  },
  open_qr_stickers: {
    id: 'open_qr_stickers',
    label: 'Open QR Sticker Sheet',
    description: 'Generate printable plant-room QR code labels for registered assets',
    categoryId: 'asset-management',
  },
  open_occupant_portal: {
    id: 'open_occupant_portal',
    label: 'Open Occupant Fault Portal',
    description: 'Preview public fault intake (/report) and live status tracker (/track)',
    categoryId: 'work-orders',
  },
  open_engineer_mobile: {
    id: 'open_engineer_mobile',
    label: 'Open Engineer Mobile App',
    description: 'Launch the mobile-first Engineer Breakdown Console',
    categoryId: 'work-orders',
  },
};

export const VALID_HELPDESK_ACTION_IDS: HelpdeskActionId[] = Object.keys(
  HELPDESK_ACTIONS
) as HelpdeskActionId[];

export const KNOWLEDGE_BASE_CATEGORIES: KnowledgeBaseCategory[] = [
  {
    id: 'quick-start',
    title: 'Quick Start & Navigation',
    shortTitle: 'Quick Start',
    description: 'Home dashboard, compact 5-tab bar, Ctrl+K command search, universal slide-over sidebars, and guided tour.',
    iconKey: 'compass',
  },
  {
    id: 'asset-management',
    title: 'Asset Management',
    shortTitle: 'Asset Management',
    description: 'Asset Register, Maintenance & Callout Audit Trail, filters, bulk actions, slide-over passports, and QR labels.',
    iconKey: 'layers',
  },
  {
    id: 'sfg20-compliance',
    title: 'SFG20 Compliance',
    shortTitle: 'SFG20 Compliance',
    description: 'Statutory, Mandatory & Discretionary tiers, BSRIA risk matrix, CLOC standards, and audit packs.',
    iconKey: 'shield',
  },
  {
    id: 'ppm-schedules',
    title: 'PPM Schedules',
    shortTitle: 'PPM Schedules',
    description: '12-month stacked chart, urgency triage, Contractor Board, Calendar Grid, Matrix, and sign-off rollover.',
    iconKey: 'calendar',
  },
  {
    id: 'work-orders',
    title: 'Work Orders & Reactives',
    shortTitle: 'Work Orders',
    description: 'In-House Reactives, Contractor Callouts, My Jobs Kanban, Job Status Stepper, QR portals, and Engineer Mobile.',
    iconKey: 'wrench',
  },
  {
    id: 'contractors',
    title: 'Contractors & Suppliers',
    shortTitle: 'Contractors',
    description: 'Approved vendor directory, 24/7 emergency hotlines, SLA tracking, and asset assignments.',
    iconKey: 'users',
  },
  {
    id: 'data-hub',
    title: 'Data Hub, Imports & Exports',
    shortTitle: 'Data Hub',
    description: 'Smart Merge Excel/CSV ingestion, column mapping, 1-click Undo, templates, and scoped exports.',
    iconKey: 'database',
  },
  {
    id: 'admin-backups',
    title: 'Admin, Security & Backups',
    shortTitle: 'Admin & Backups',
    description: 'Change Log, team PIN & Google access, multi-company workspaces, Firebase sync, and disaster recovery.',
    iconKey: 'lock',
  },
];

export const KNOWLEDGE_BASE_ARTICLES: KnowledgeBaseArticle[] = [
  // =========================================================================
  // 1. QUICK START & NAVIGATION
  // =========================================================================
  {
    id: 'qs-home-dashboard',
    categoryId: 'quick-start',
    title: 'Using the Home Command Dashboard & Daily Work Hub',
    summary:
      'Start every shift on Home to review overall compliance health, overdue alerts, open requests with live progress steppers, and 24/7 contractor hotlines.',
    keywords: ['home', 'dashboard', 'overview', 'daily work hub', 'compliance ring', 'hotlines', 'open requests'],
    steps: [
      'Click Home in the top navigation bar to open the single-vantage overview.',
      'Check the Live Compliance Ring and Building Health cards to spot buildings with overdue or approaching statutory PPMs.',
      'Use the Daily Work Hub and Open Requests feed to inspect active In-House Reactives, Contractor Callouts, and personal tasks—each card displays a compact horizontal Job Status Stepper.',
      'Click any metric card or open request row to drill straight into the filtered register, PPM schedule, or job detail drawer.',
    ],
    tips: [
      'Use the 24/7 Emergency Hotlines strip on Home during out-of-hours incidents to dial the right specialist vendor immediately.',
    ],
    targetAction: 'open_home',
    secondaryAction: 'open_tour',
  },
  {
    id: 'qs-navigation-header',
    categoryId: 'quick-start',
    title: 'Compact 5-Tab Bar, More Menu, + Create & Customize Navigation',
    summary:
      'Keep your top navigation clean with 5 pinned daily tabs, grouped secondary modules under More ▾, a unified + Create menu, and drag-and-drop navigation customization.',
    keywords: ['navigation', 'header', 'tabs', '5-tab', 'more menu', 'customize navigation', 'create', 'dark mode', 'light mode', 'theme'],
    steps: [
      'By default, 5 high-frequency tabs stay pinned in the top bar: Home, Asset Register, PPM Schedule, In-House Reactives, and Helpdesk.',
      'Open the More ▾ menu for Contractor Callouts, Maintenance & Callout Audit Trail, My Jobs, Risk & Compliance, Contractors & Suppliers, Occupant Fault Portal, Data Hub, Change Log, and Admin views (Users and Companies).',
      'Click Customize Navigation at the bottom of More ▾ to drag any section between the Main Bar, More dropdown, or Hidden list—saved automatically to your profile.',
      'Use the orange + Create ▾ menu to register a New Plant Asset, Log a Contractor Callout, Add a Personal Job, or open the 24/7 Emergency Directory from any screen.',
    ],
    tips: [
      'Super Admins can also use the Company Switcher next to the brand title to jump between isolated multi-company workspaces.',
    ],
    targetAction: 'open_customize_nav',
    secondaryAction: 'open_home',
  },
  {
    id: 'qs-command-palette',
    categoryId: 'quick-start',
    title: 'Instant Ctrl+K / ⌘K Global Search, Recent Items & Quick Actions',
    summary:
      'Search across Assets, Contractor Callouts, In-House Reactives, Contractors, Recently Viewed records, and Manager Quick Actions from any screen in milliseconds.',
    keywords: ['ctrl+k', 'cmd+k', 'command palette', 'global search', 'recent items', 'quick actions', 'shortcut', 'keyboard'],
    steps: [
      'Press Ctrl+K (Windows/Linux) or ⌘K (Mac)—or click the Search… ⌘K button in the top bar—from anywhere in the app.',
      'Before typing, reopen your Recently Viewed assets, callouts, and contractors or trigger one-click actions such as Filter Overdue Statutory PPMs or Open Maintenance & Callout Audit Trail.',
      'Type any asset code, building, defect, or contractor name and use the scope tabs (All, Assets, Callouts, Reactives, Contractors, Actions) to narrow results immediately.',
      'On matching asset rows, click Done PPM or Log Callout inline without even opening the Asset Register first.',
    ],
    tips: [
      'Use ↑ and ↓ arrow keys with Enter to navigate hands-free, and press Esc to dismiss the palette.',
    ],
    targetAction: 'open_register',
    secondaryAction: 'open_audit_trail',
  },
  {
    id: 'qs-slideover-drawers',
    categoryId: 'quick-start',
    title: 'Universal Slide-Over Inspection Sidebars Across Every Module',
    summary:
      'Inspect and edit any Asset Passport, Contractor, Callout, Reactive job, PPM sign-off, Audit Timeline, or admin record in a consistent right-hand slide-over sidebar without losing table context.',
    keywords: ['sidebar', 'slide-over', 'drawer', 'side panel', 'inspect', 'escape', 'maximize', 'expand', 'backdrop'],
    steps: [
      'Click any record in Asset Register, Maintenance Audit Trail, PPM Schedule, In-House Reactives, Contractor Callouts, Contractors, My Jobs, or Admin tables to slide open its full-height inspection or edit panel on the right.',
      'Your underlying register, filters, and scroll position stay visible on the left while you inspect or update the record.',
      'On wide passports and forms, use the Maximize/Restore button in the sidebar header to toggle full-width viewing when inspecting dense tables or maintenance logs.',
      'Close the active sidebar anytime by clicking X, clicking outside on the shaded backdrop (text drag-selection is drag-safe and will not accidentally dismiss), or pressing Esc to close the topmost drawer cleanly.',
    ],
    tips: [
      'When you chain from one drawer to another (for example, Audit Timeline → Asset Passport → Edit Asset), pressing Esc closes only the topmost panel step by step.',
    ],
    targetAction: 'open_register',
    secondaryAction: 'open_audit_trail',
  },
  {
    id: 'qs-guided-tour-demo',
    categoryId: 'quick-start',
    title: 'Running the 8-Step Guided Tour & Interactive Live Demo',
    summary:
      'Onboard new colleagues in minutes with the non-blocking floating-tab Guided Tour or explore safely in the read-only Live Demo.',
    keywords: ['tour', 'guided tour', 'walkthrough', 'onboarding', 'training', 'live demo', 'jam college'],
    steps: [
      'Click Tour in the header reference strip to launch the compact bottom-docked floating tab.',
      'Step forward or backward through all 8 core workflows—each step highlights the matching workspace tab without blocking your screen.',
      'Dock the floating tab Left or Right, expand the corner drawer for detailed tips, or click Try It Live to test the real screen unobstructed.',
    ],
    targetAction: 'open_tour',
    secondaryAction: 'open_sop',
  },

  // =========================================================================
  // 2. ASSET MANAGEMENT
  // =========================================================================
  {
    id: 'am-register-new-asset',
    categoryId: 'asset-management',
    title: 'Registering & Commissioning a New Asset',
    summary:
      'Add physical equipment or virtual parent records with auto-formatted CAFM asset codes, SFG20 compliance tiers, BSRIA risk ratings, and PPM schedules.',
    keywords: ['new asset', 'add asset', 'register', 'commission', 'asset code', 'system', 'cloc', 'permit'],
    steps: [
      'Click the orange + New Asset button in the top-right header (or inside the Asset Register toolbar).',
      'Fill in the Asset Info tab: Asset Code (auto-formats to uppercase with clean hyphens), Description, Building, Location/Room, and one of the 14 Asset Systems.',
      'Switch to the PPM Schedule tab to choose PPM Frequency, Next Due Date, Estimated Hours, and Assigned Contractor.',
      'Switch to the Compliance & Risk tab to set the SFG20 Tier (Statutory / Mandatory / Discretionary), SFG20 Discipline Code, BSRIA Risk Rating, and any Safe Systems of Work Permit.',
      'Click Save Asset—or tick Save & Add Another to commission multiple machines back-to-back.',
    ],
    tips: [
      'Clean uppercase hyphenated asset codes ensure plant-room QR stickers scan reliably on every mobile device.',
    ],
    targetAction: 'open_new_asset',
    secondaryAction: 'open_register',
  },
  {
    id: 'am-filters-scope',
    categoryId: 'asset-management',
    title: 'Using Collapsible Filter Groups & the Physical vs Virtual Scope Toggle',
    summary:
      'Narrow down hundreds of assets instantly using the keyword search bar, Scope selector, and the collapsible 3-group advanced filter panel.',
    keywords: ['filter', 'search', 'collapsible', 'location', 'asset hierarchy', 'scope', 'physical only', 'virtual parents', 'building'],
    steps: [
      'Open the Asset Register tab and use the top search bar to filter instantly by code, building, location, system, SFG20 code, or contractor.',
      'Choose your record Scope: Physical Only (default, excludes virtual header rows so counts stay accurate), All Records, or Virtual Parents.',
      'Click the Filters button next to Scope to expand the collapsible filter groups: Location & Asset Hierarchy, Compliance & Risk Standards (SFG20 / BSRIA), and PPM Schedules & Contractor Operations.',
      'When collapsed, the Filters button shows an active badge count and active filter chips stay visible and dismissible in the results bar below.',
    ],
    tips: [
      'Selecting a Building automatically narrows the Location dropdown to rooms and plant areas inside that specific building.',
    ],
    targetAction: 'open_register',
  },
  {
    id: 'am-bulk-operations',
    categoryId: 'asset-management',
    title: 'Bulk Operations: Batch Edit, Bulk Clone, Mark PPM Done & Safe Delete',
    summary:
      'Update dozens of assets simultaneously by selecting checkboxes in the Asset Register table.',
    keywords: ['bulk', 'batch edit', 'clone', 'duplicate', 'delete', 'mark ppm done', 'checkbox', 'multiple'],
    steps: [
      'In the Asset Register, tick the checkboxes beside the assets you want to update (or tick the top-left header box to select all filtered rows).',
      'Use the action bar that appears in the header to choose Mark PPM Done, Clone, or Batch Edit.',
      'In Batch Edit, select only the fields you wish to change (such as Assigned Contractor, Building, Asset Status, SFG20 Tier, or PPM Frequency) and apply in one click.',
      'To permanently remove assets, use Safe Batch Delete—you must type DELETE to confirm, preventing accidental removal.',
    ],
    targetAction: 'open_register',
  },
  {
    id: 'am-passport-history-qr',
    categoryId: 'asset-management',
    title: 'Slide-Over Asset Passports, Unified Maintenance History & Plant-Room QR Stickers',
    summary:
      'Inspect an asset’s complete lifetime audit trail (PPM sign-offs + reactive callouts) in a slide-over sidebar and print scannable QR stickers for plant rooms.',
    keywords: ['passport', 'asset card', 'sidebar', 'slide-over', 'maintenance history', 'completion log', 'audit trail', 'qr sticker', 'print', 'callout badge'],
    steps: [
      'Click any Asset Code in the Asset Register (or click a linked Asset Code inside Contractor Callouts or Maintenance Audit Trail) to open its slide-over Asset Passport sidebar.',
      'Review live compliance status, servicing contractor contact details, permits, and the Reactive Callout Audit Trail without losing your register filters.',
      'Open the Maintenance History & Completion Log tab on an asset to see one unified chronological timeline of PPM Sign-Offs and Reactive Callouts, filterable by All, Callouts, or PPM.',
      'To label physical plant, open Data ▾ → QR Stickers (or select assets first) to print crisp A4 plant-room QR sticker sheets.',
    ],
    targetAction: 'open_qr_stickers',
    secondaryAction: 'open_register',
  },
  {
    id: 'am-maintenance-audit-trail',
    categoryId: 'asset-management',
    title: 'Spotting Problem Plant with the Maintenance & Callout Audit Trail',
    summary:
      'Rank every asset that has had work done across PPM logs, Contractor Callouts, and In-House Reactives using transparent 0–100 Problem Scores, hotspot charts, review flags, and CSV export.',
    keywords: ['audit trail', 'maintenance audit', 'problem asset', 'problem score', 'hotspot', 'watchlist', 'under review', 'replace planned', 'capex', 'csv', 'repeat fault'],
    steps: [
      'Open More ▾ → Maintenance & Callout Audit Trail (or click Audit Trail on Home, or press Ctrl+K and search "Audit Trail").',
      'Choose a Time Window (All Time, Last 30 Days, Last 90 Days, or Last 12 Months) and inspect the Top 10 Problem Assets stacked bar chart alongside the Building Fault Concentration panel.',
      'Filter by Building, System, Work Type (All Work, Faults Only, Callouts, Reactives, PPM Logs), or Review Status, and rank by Problem Score, Highest Total Work, Most Faults, or Most Recent Work.',
      'Set persistent review flags (Watchlist, Under Review, Replace Planned, Resolved) directly in the table, click Timeline to open the slide-over Audit Timeline sidebar for manager CapEx notes and 1-click Callout/Passport links, or click Export CSV for committee papers.',
    ],
    tips: [
      'Every review-status change and manager note persists automatically to the asset record and logs an entry in the company Change Log.',
    ],
    targetAction: 'open_audit_trail',
    secondaryAction: 'open_register',
  },

  // =========================================================================
  // 3. SFG20 COMPLIANCE
  // =========================================================================
  {
    id: 'sfg-tiers-codes',
    categoryId: 'sfg20-compliance',
    title: 'Understanding SFG20 Compliance Tiers & Discipline Codes',
    summary:
      'Apply UK industry-standard SFG20 color-coded maintenance priorities and discipline codes across your estate.',
    keywords: ['sfg20', 'statutory', 'mandatory', 'discretionary', 'tier', 'discipline', 'code', 'legal', 'compliance'],
    steps: [
      'Statutory (Red): Legally mandated inspections and servicing under UK legislation (such as Gas Safety, LOLER lifts, Legionella ACOP L8, Fire Alarms, and EICR).',
      'Mandatory (Orange): Required by Building Regulations, OEM warranty terms, CIBSE standards, or insurer conditions.',
      'Discretionary (Blue): Good engineering practice and reliability maintenance that can be scheduled flexibly.',
      'Assign both an SFG20 Tier and SFG20 Discipline Code when creating or editing an asset, or filter by them inside the Asset Register Filters panel.',
    ],
    tips: [
      'Click Standards in the top header anytime to open the full CLOC, PLR & SFG20 reference guide.',
    ],
    targetAction: 'open_standards',
    secondaryAction: 'open_risk',
  },
  {
    id: 'sfg-bsria-risk-intelligence',
    categoryId: 'sfg20-compliance',
    title: 'BSRIA BG 22/2012 Risk Scoring & Risk Intelligence Heatmap',
    summary:
      'Monitor compliance KPIs, quarterly completion trends, and high-risk buildings using the Risk & Compliance Intelligence dashboard.',
    keywords: ['bsria', 'risk', 'score', 'heatmap', 'critical', 'high', 'medium', 'low', 'overdue alert', 'intelligence', 'kpi'],
    steps: [
      'Open More ▾ → Risk & Compliance from the top navigation bar.',
      'Inspect the executive KPI strip, Quarterly Compliance Trend chart, and the interactive BSRIA Risk × Building Heatmap.',
      'BSRIA severity ranks assets from Score 5 (Critical — life safety or statutory shutdown) and Score 4 (High) down to Score 3 (Medium) and Scores 1–2 (Low).',
      'Click any cell on the Risk × Building Heatmap or the Overdue Alert Banner to jump straight to the matching assets in the Asset Register.',
    ],
    targetAction: 'open_risk',
    secondaryAction: 'open_standards',
  },
  {
    id: 'sfg-compliance-packs',
    categoryId: 'sfg20-compliance',
    title: 'Exporting Statutory Compliance Packs & Overdue Exception Reports',
    summary:
      'Generate audit-ready Excel packs for statutory assets or overdue/due-within-30-day exceptions in one click.',
    keywords: ['statutory pack', 'overdue pack', 'exception report', 'audit', 'export', 'excel', 'pdf', 'inspector'],
    steps: [
      'Open the Data ▾ menu in the top header (or open the Full Data Hub).',
      'Under Export & Reports, click Statutory Pack to download a formatted Excel workbook of all SFG20 Statutory assets.',
      'Click Overdue & ≤30d to download an exception workbook listing every past-due and upcoming 30-day maintenance item for rapid triage.',
      'Use PDF Audit if you need a formatted printable compliance summary for management or external auditors.',
    ],
    targetAction: 'open_data_hub',
    secondaryAction: 'open_risk',
  },

  // =========================================================================
  // 4. PPM SCHEDULES
  // =========================================================================
  {
    id: 'ppm-chart-triage',
    categoryId: 'ppm-schedules',
    title: 'Using the 12-Month Stacked PPM Chart & Urgency Triage Filters',
    summary:
      'Visualize monthly maintenance workload across Statutory, Mandatory, and Discretionary tiers and isolate urgent work in one click.',
    keywords: ['ppm', 'schedule', 'stacked chart', '12 month', 'triage', 'overdue', 'unassigned', 'major annual'],
    steps: [
      'Open the PPM Schedule tab from the top navigation bar.',
      'Review the 12-Month Stacked Compliance Bar Chart at the top—each bar splits workload into Statutory (Red), Mandatory (Amber), and Discretionary (Slate).',
      'Click any month bar to focus immediately on that month’s scheduled maintenance.',
      'Use the Urgency Triage tabs directly below the chart (Overdue, Statutory, Unassigned, Major Annual) to isolate priority visits without scrolling.',
    ],
    targetAction: 'open_ppm_schedule',
  },
  {
    id: 'ppm-three-views',
    categoryId: 'ppm-schedules',
    title: 'Switching Between Contractor Board, Calendar Grid & 12-Month Matrix',
    summary:
      'Pick the best layout for briefing vendors, checking daily permit clashes, or planning annual contractor peaks.',
    keywords: ['contractor board', 'calendar grid', 'day detail', '12 month matrix', 'copy brief', 'email brief', 'permit'],
    steps: [
      'Contractor Board: Groups due assets under each Servicing Company. Click Copy Brief or Email Brief to send vendors their exact monthly asset list.',
      'Calendar Grid: Displays exact due dates across the month. Click any day to open the Day Detail panel, check roof/hot-work permit clashes, and sign off visits.',
      '12-Month Matrix: Shows every Servicing Company across all 12 months in one grid. Click any numbered cell to jump straight to that vendor and month.',
    ],
    tips: [
      'Send contractor briefs two weeks before the start of each month so engineers can confirm access and permits early.',
    ],
    targetAction: 'open_ppm_schedule',
  },
  {
    id: 'ppm-signoff-rollover',
    categoryId: 'ppm-schedules',
    title: 'Signing Off Completed PPMs & Automated Frequency Roll-Over',
    summary:
      'Sign off single or batched PPM visits to record completion logs and automatically calculate the next due date.',
    keywords: ['sign off', 'complete ppm', 'rollover', 'roll over', 'next due date', 'frequency', 'certificate', 'progress stepper'],
    steps: [
      'Once a service certificate or engineer sheet is received, locate the asset in PPM Schedule (Contractor Board or Calendar Day Detail) or select rows in Asset Register.',
      'Click Complete / Sign Off (or Mark PPM Done for multiple selected assets).',
      'The platform records the completion date in the asset’s Maintenance History log, updates the PPM Job Status Stepper to Completed, and automatically advances the Next Due Date based on the configured SFG20 frequency (+1M, +3M, +6M, +1Y, etc.).',
    ],
    targetAction: 'open_ppm_schedule',
    secondaryAction: 'open_register',
  },

  // =========================================================================
  // 5. WORK ORDERS & REACTIVES
  // =========================================================================
  {
    id: 'wo-which-module',
    categoryId: 'work-orders',
    title: 'Choosing Between In-House Reactives, Contractor Callouts & My Jobs',
    summary:
      'Know which work order board to use depending on whether work is handled internally, dispatched to a vendor, or tracked privately.',
    keywords: ['in-house reactives', 'contractor callouts', 'my jobs', 'difference', 'which', 'breakdown', 'work order', 'stepper'],
    steps: [
      'Use In-House Reactives for internal breakdown jobs worked by your own estates engineers (tracked through Reported → In Progress → Parts / On Hold → Completed with live timers).',
      'Use Contractor Callouts when an external specialist vendor is dispatched for a fault or defect that the whole estates team needs to monitor and tie to an asset audit trail.',
      'Use My Jobs for your strictly private personal to-dos, quote follow-ups, or snagging reminders visible only to your login.',
    ],
    targetAction: 'open_reactive',
    secondaryAction: 'open_callouts',
  },
  {
    id: 'wo-inhouse-reactives',
    categoryId: 'work-orders',
    title: 'Managing In-House Reactives, Live Work Timers & Company Breakdown QR Code',
    summary:
      'Log internal breakdowns, assign engineers, track live work time or parts-on-hold pauses, escalate to contractors, and share the Breakdown QR Code.',
    keywords: ['in-house', 'reactive', 'breakdown', 'timer', 'pause', 'parts', 'on hold', 'assign engineer', 'escalate', 'breakdown qr'],
    steps: [
      'Open In-House Reactives in the top navigation bar to view jobs across Reported, Ongoing, and Completed with compact Job Status Steppers.',
      'Click Log Breakdown to create a manual job, or share the Company Breakdown QR Code (which opens cleanly in a new tab or mobile camera) so staff can submit faults directly into the Reported queue.',
      'Assign an engineer (or self-claim), start the live work timer when attending, and use Pause with a reason (such as Parts Ordered) when waiting on spares.',
      'Add timestamped engineer notes, escalate a specialist fault directly to Contractor Callouts if external support is required, or complete the job with a resolution summary.',
    ],
    targetAction: 'open_reactive',
    secondaryAction: 'open_engineer_mobile',
  },
  {
    id: 'wo-contractor-callouts',
    categoryId: 'work-orders',
    title: 'Logging Contractor Callouts, Asset Linking & Monthly Callout Trends',
    summary:
      'Dispatch specialist contractors, track active/ongoing defects in the Callout Log Register, and review Monthly Callout Trends.',
    keywords: ['callout', 'contractor callouts', 'callout log register', 'monthly callout trends', 'defect', 'emergency', 'urgent', 'resolve'],
    steps: [
      'Open Contractor Callouts from the top navigation bar. The Callout Log Register appears first at the top for immediate triage, followed by Monthly Callout Trends below.',
      'Click Log New Callout, select the linked asset (automatically linking the callout to that asset’s lifetime audit trail), pick the specialist contractor, and set priority (Emergency, Urgent, or Routine).',
      'Record contractor attendance, attending engineer notes, parts required, temporary mitigations, and next scheduled visits while the callout is Ongoing.',
      'Once fixed, mark the callout Closed with resolution notes and sign-off details.',
    ],
    targetAction: 'open_callouts',
    secondaryAction: 'open_contractors',
  },
  {
    id: 'wo-qr-portals-mobile',
    categoryId: 'work-orders',
    title: 'QR Portals, Public Occupant Fault Portal & Engineer Mobile App',
    summary:
      'Print public fault-reporting QR stickers, let occupants track tickets without logging in, and use the mobile-first Engineer Breakdown Console.',
    keywords: ['qr portal', 'sticker studio', 'occupant portal', 'report', 'track', 'engineer mobile', 'phone', 'public'],
    steps: [
      'Inside Contractor Callouts, switch to QR Portals & Stickers to customize your company branding and print asset or area fault-reporting QR stickers.',
      'When an occupant scans a sticker (or visits More ▾ → Occupant Fault Portal), they submit a fault on /report and receive a live tracking link on /track—without exposing private estate data.',
      'For field engineers on phones or tablets, click Engineer Mobile in the top header to launch the touch-friendly Engineer Breakdown Console (saveable to the phone home screen as a PWA).',
    ],
    targetAction: 'open_occupant_portal',
    secondaryAction: 'open_engineer_mobile',
  },
  {
    id: 'wo-my-jobs-kanban',
    categoryId: 'work-orders',
    title: 'Tracking Private Tasks on the My Jobs Kanban Board',
    summary:
      'Organize personal jobs across Aware, Started, Ongoing, and Completed with drag-and-drop cards and optional asset links.',
    keywords: ['my jobs', 'kanban', 'private', 'personal', 'drag', 'drop', 'aware', 'started', 'ongoing', 'completed'],
    steps: [
      'Open My Jobs from the top navigation bar—every card here is strictly private to your signed-in account.',
      'Click Add Personal Job to record a title, priority, due date, notes, and optional linked asset or building.',
      'Drag and drop cards across Aware → Started → Ongoing → Completed (or use the stage buttons on mobile) to update your personal progress analytics automatically.',
    ],
    targetAction: 'open_my_jobs',
  },

  // =========================================================================
  // 6. CONTRACTORS & SUPPLIERS
  // =========================================================================
  {
    id: 'cs-vendor-directory',
    categoryId: 'contractors',
    title: 'Managing Contractors & Suppliers, SLAs & 24/7 Hotlines',
    summary:
      'Maintain approved servicing companies with trade categories, account numbers, SLAs, insurance expiries, and emergency phone numbers.',
    keywords: ['contractors', 'suppliers', 'vendor', 'sla', 'hotline', 'emergency phone', 'insurance', 'renewal', 'account number'],
    steps: [
      'Open More ▾ → Contractors & Suppliers from the top navigation bar.',
      'Click Add Contractor to enter company name, trade category, finance account number, SLA response tier, primary contact, office phone, and 24/7 emergency hotline.',
      'Track Public/Employer Liability Insurance expiry dates and contract renewal dates to stay ahead of vendor compliance.',
      'Assigned contractors automatically populate dropdowns in the Asset Register, PPM Schedule Contractor Board, and Contractor Callouts.',
    ],
    targetAction: 'open_contractors',
    secondaryAction: 'open_ppm_schedule',
  },
  {
    id: 'cs-import-export-vendors',
    categoryId: 'contractors',
    title: 'Importing & Exporting the Contractors & Suppliers Directory',
    summary:
      'Bulk-upload vendor lists from Excel/CSV or export your current approved supplier register with asset counts.',
    keywords: ['import contractors', 'export contractors', 'csv', 'excel', 'xlsx', 'bulk upload vendor'],
    steps: [
      'Open Data ▾ in the top header.',
      'On the left under Data Ingestion, click Import Contractors to upload a spreadsheet of vendor contacts, SLAs, and 24/7 hotlines.',
      'On the right under Export & Reports, click .xlsx or .csv next to Contractors & Suppliers to download your current directory.',
    ],
    targetAction: 'open_data_hub',
    secondaryAction: 'open_contractors',
  },

  // =========================================================================
  // 7. DATA HUB, IMPORTS & EXPORTS
  // =========================================================================
  {
    id: 'dh-smart-ingestion-undo',
    categoryId: 'data-hub',
    title: 'Smart Merge Imports, Column Mapping & 1-Click Undo Rollback',
    summary:
      'Import Asset Registers, PPM Schedules, or Contractors from Excel or CSV with automatic column mapping, upsert matching, and instant rollback.',
    keywords: ['import', 'upload', 'excel', 'csv', 'smart merge', 'column mapper', 'upsert', 'undo', 'rollback', 'duplicates'],
    steps: [
      'Click Data ▾ → Import Asset Register (or Import PPM Schedule / Import Contractors), or open the Full Data Hub.',
      'Upload your .xlsx or .csv file—the Column Mapper automatically matches headers and flags any missing or invalid rows for inline fixes.',
      'Choose Smart Merge (Upsert by Asset Code) to update existing equipment without creating duplicates while inserting any new asset codes.',
      'If an import needs reversing immediately, click the 1-Click Undo Rollback action to restore the previous register state safely.',
    ],
    targetAction: 'open_import_assets',
    secondaryAction: 'open_data_hub',
  },
  {
    id: 'dh-scoped-exports-templates',
    categoryId: 'data-hub',
    title: 'Scoped Exports (All / Filtered / Selected), Templates & 52-Week PPM Matrix',
    summary:
      'Download clean CAFM import templates or export exactly the records you need in Excel, CSV, or PDF format.',
    keywords: ['export', 'data hub', 'template', 'scoped', 'filtered', 'selected', '52 week', 'pdf audit', 'csv', 'xlsx'],
    steps: [
      'Open Data ▾ → Open Full Data Hub to access Ingestion, Exports, and Templates tabs in one workspace.',
      'Under Exports, choose your scope: All Assets, Current Filtered View, or Selected Rows.',
      'Export Assets Excel (.xlsx), Assets CSV, PDF Audit Report, 52-Week PPM Schedule, Statutory Pack, or Overdue ≤30d Exception Pack.',
      'Under Templates, download ready-to-fill Asset, PPM, or Contractor .xlsx/.csv templates formatted for zero-error re-import.',
    ],
    targetAction: 'open_data_hub',
  },

  // =========================================================================
  // 8. ADMIN, SECURITY & BACKUPS
  // =========================================================================
  {
    id: 'ab-changelog-audit',
    categoryId: 'admin-backups',
    title: 'Reviewing the Shared Change Log & Audit History',
    summary:
      'Inspect every user-attributed creation, edit, clone, batch update, PPM sign-off, and export across your workspace.',
    keywords: ['change log', 'audit', 'history', 'who changed', 'activity stream', 'track changes'],
    steps: [
      'Open More ▾ → Change Log from the top navigation bar.',
      'Filter entries by action type (Create, Update, Batch Edit, Clone, Delete, Export) or search by asset code or team member name.',
      'Every entry includes a UK date-time timestamp, user attribution, and summary of affected records for full compliance traceability.',
    ],
    targetAction: 'open_changelog',
  },
  {
    id: 'ab-users-roles-companies',
    categoryId: 'admin-backups',
    title: 'Managing Team Users, 6-Digit PIN Access, Roles & Multi-Company Workspaces',
    summary:
      'Provision team members with role-based permissions and manage tenant-isolated company workspaces with private access codes.',
    keywords: ['users', 'team', 'pin', 'login', 'role', 'admin', 'manager', 'engineer', 'standard', 'companies', 'workspace', 'company code'],
    steps: [
      'Company Admins and Super Admins can open More ▾ → Users to add team members, assign roles (Company Admin, Manager, Engineer, Standard User), and provision 6-digit PIN sign-in access.',
      'Super Admins can open More ▾ → Companies (or click Manage Companies inside the Company Switcher) to create isolated tenant workspaces with unique Company Access Codes.',
      'All assets, PPM schedules, callouts, reactive jobs, and contractors remain strictly isolated per company workspace.',
    ],
    targetAction: 'open_users',
    secondaryAction: 'open_companies',
  },
  {
    id: 'ab-cloud-sync-backups',
    categoryId: 'admin-backups',
    title: 'Cloud Live Sync, Snapshots & Selective Disaster Recovery Restore',
    summary:
      'Monitor real-time Firebase synchronization, capture manual database snapshots, and restore specific modules or full backups safely.',
    keywords: ['cloud sync', 'firebase', 'backup', 'snapshot', 'restore', 'disaster recovery', 'offline', 'quota', 'saved'],
    steps: [
      'Click the Cloud Live status button in the top header (or Data ▾ → Snapshots) to open the Cloud Sync & Backup center.',
      'Create on-demand snapshots covering the full estate or individual sections (Asset Register, PPM Schedule, Compliance & Risk, Contractors, Callouts, Change Log, or private My Jobs).',
      'To recover data, click Restore Cloud Backup in the header to choose a date-stamped cloud snapshot and perform a selective or full restore.',
    ],
    targetAction: 'open_cloud_sync',
  },
];

export function getArticlesByCategory(categoryId: HelpdeskCategoryId): KnowledgeBaseArticle[] {
  return KNOWLEDGE_BASE_ARTICLES.filter((a) => a.categoryId === categoryId);
}

export function getArticleById(articleId: string): KnowledgeBaseArticle | undefined {
  return KNOWLEDGE_BASE_ARTICLES.find((a) => a.id === articleId);
}

export function getCategoryById(categoryId: HelpdeskCategoryId): KnowledgeBaseCategory | undefined {
  return KNOWLEDGE_BASE_CATEGORIES.find((c) => c.id === categoryId);
}

export function searchKnowledgeBase(
  queryText: string,
  categoryFilter?: HelpdeskCategoryId | 'all'
): KnowledgeBaseArticle[] {
  const q = queryText.trim().toLowerCase();
  return KNOWLEDGE_BASE_ARTICLES.filter((article) => {
    if (categoryFilter && categoryFilter !== 'all' && article.categoryId !== categoryFilter) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      article.title,
      article.summary,
      article.keywords.join(' '),
      article.steps.join(' '),
      (article.tips || []).join(' '),
    ]
      .join(' ')
      .toLowerCase();
    return q.split(/\s+/).every((token) => haystack.includes(token));
  });
}

export function getContextStarterPrompts(activeView?: string): string[] {
  switch (activeView) {
    case 'table':
      return [
        'How do I use the collapsible Asset Register filters?',
        'How do I bulk-update contractors or mark multiple PPMs done?',
        'How do I print QR stickers for plant rooms?',
      ];
    case 'ppm-schedule':
      return [
        'How do I sign off a completed PPM and roll over the due date?',
        'What is the difference between Contractor Board, Calendar, and Matrix?',
        'How do I find overdue or unassigned statutory PPMs?',
      ];
    case 'reactive':
      return [
        'How do I pause a breakdown job for parts or escalate to a contractor?',
        'How does the Company Breakdown QR Code work?',
        'When should I use In-House Reactives vs Contractor Callouts?',
      ];
    case 'callouts':
      return [
        'How do I log a contractor callout linked to an asset?',
        'How do I set up public QR fault reporting stickers?',
        'Where can I see monthly callout trends and asset history?',
      ];
    case 'my-jobs':
      return [
        'Are my tasks in My Jobs private from the rest of the team?',
        'How do I link a personal job to an asset or building?',
        'What is the difference between My Jobs and In-House Reactives?',
      ];
    case 'risk-intelligence':
      return [
        'How do SFG20 Statutory, Mandatory, and Discretionary tiers work?',
        'How do I read the BSRIA Risk × Building heatmap?',
        'How do I export a Statutory or Overdue compliance pack?',
      ];
    case 'contractors':
      return [
        'How do I add a new contractor with a 24/7 emergency hotline?',
        'How do I bulk import or export our Contractors & Suppliers list?',
        'How do contractor assignments connect to the PPM Schedule?',
      ];
    case 'audit-trail':
      return [
        'How is the 0–100 Problem Score calculated in Maintenance & Callout Audit Trail?',
        'How do I flag a repeat-fault asset for Watchlist or Replace Planned?',
        'How do I export the filtered problem-asset ranking to CSV?',
      ];
    case 'data-hub':
      return [
        'How does Smart Merge import avoid duplicate asset codes?',
        'How do I undo an Excel import if something went wrong?',
        'How do I export only my filtered or selected assets?',
      ];
    default:
      return [
        'How do I spot repeat-fault problem assets in Maintenance & Callout Audit Trail?',
        'How do I use Ctrl+K global search and the slide-over inspection sidebars?',
        'How do SFG20 compliance tiers and BSRIA risk scores work?',
      ];
  }
}

export function getViewFriendlyName(activeView?: string): string {
  switch (activeView) {
    case 'home':
      return 'Home Overview';
    case 'table':
      return 'Asset Register';
    case 'ppm-schedule':
      return 'PPM Schedule';
    case 'reactive':
      return 'In-House Reactives';
    case 'callouts':
      return 'Contractor Callouts';
    case 'audit-trail':
      return 'Maintenance & Callout Audit Trail';
    case 'my-jobs':
      return 'My Jobs';
    case 'risk-intelligence':
      return 'Risk & Compliance';
    case 'contractors':
      return 'Contractors & Suppliers';
    case 'data-hub':
      return 'Data Hub';
    case 'changelog':
      return 'Change Log';
    case 'customize-nav':
      return 'Customize Navigation';
    case 'users':
      return 'User Management';
    case 'companies':
      return 'Companies Administration';
    case 'helpdesk':
      return 'AI Helpdesk';
    default:
      return 'Estates CAFM Workspace';
  }
}

/**
 * Produces a compact, authoritative plain-text Knowledge Base reference for grounding
 * the server-side Gemini Helpdesk prompt so it stays 100% accurate to every section & option.
 */
export function buildHelpdeskKnowledgeContext(): string {
  const categoryBlocks = KNOWLEDGE_BASE_CATEGORIES.map((cat) => {
    const articles = getArticlesByCategory(cat.id);
    const articleLines = articles
      .map(
        (a) =>
          `  - [${a.id}] ${a.title}: ${a.summary}\n    Steps: ${a.steps.join(' | ')}${
            a.targetAction ? `\n    Action: ${a.targetAction}` : ''
          }`
      )
      .join('\n');
    return `CATEGORY "${cat.id}" (${cat.title}): ${cat.description}\n${articleLines}`;
  }).join('\n\n');

  const actionLines = Object.values(HELPDESK_ACTIONS)
    .map((act) => `- ${act.id}: "${act.label}" — ${act.description}`)
    .join('\n');

  return `=== ESTATES CAFM KNOWLEDGE BASE ===\n${categoryBlocks}\n\n=== AVAILABLE ONE-CLICK NAVIGATION ACTIONS ===\n${actionLines}`;
}
