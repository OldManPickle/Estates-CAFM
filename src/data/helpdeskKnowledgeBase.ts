import type { AppViewId } from '../utils/rbac';

export type HelpdeskCategory =
  | 'Core Operations'
  | 'Assets & Lifecycle'
  | 'Compliance & Finance'
  | 'Portals & Mobile'
  | 'Governance & Administration';

export type HelpdeskRoleTag = 'admin' | 'manager' | 'engineer' | 'standard_user' | 'super_admin';

export interface HelpdeskScreenshotCallout {
  num: number;
  label: string;
  detail: string;
}

export interface HelpdeskScreenshot {
  src: string;
  title: string;
  caption: string;
  callouts: HelpdeskScreenshotCallout[];
}

export interface HelpdeskButtonDoc {
  id: string;
  label: string;
  location: string;
  action: string;
  connectsTo: string[];
  roles: HelpdeskRoleTag[];
  shortcut?: string;
  targetView?: AppViewId;
}

export interface HelpdeskWorkflowDoc {
  title: string;
  outcome: string;
  steps: string[];
}

export interface HelpdeskConnectionDoc {
  targetSectionId: string;
  targetLabel: string;
  relationship: string;
}

export interface HelpdeskSectionDoc {
  id: string;
  number: string;
  title: string;
  shortTitle: string;
  category: HelpdeskCategory;
  viewId?: AppViewId;
  roles: HelpdeskRoleTag[];
  summary: string;
  purpose: string;
  keywords: string[];
  screenshots: HelpdeskScreenshot[];
  buttons: HelpdeskButtonDoc[];
  workflows: HelpdeskWorkflowDoc[];
  connections: HelpdeskConnectionDoc[];
  tips: string[];
}

export const HELPDESK_CATEGORIES: HelpdeskCategory[] = [
  'Core Operations',
  'Assets & Lifecycle',
  'Compliance & Finance',
  'Portals & Mobile',
  'Governance & Administration',
];

export const HELPDESK_SECTIONS: HelpdeskSectionDoc[] = [
  {
    id: 'navigation-global',
    number: '01',
    title: 'Global Navigation Bar, Command Palette & Customise Navigation',
    shortTitle: 'Navigation & Global Tools',
    category: 'Core Operations',
    viewId: 'customize-nav',
    roles: ['admin', 'manager', 'engineer', 'super_admin'],
    summary:
      'Master the persistent top header, instant Quick-Create (+), ⌘K Command Palette, More dropdown, drag-and-drop navigation bar customiser, theme switcher, and company/impersonation switcher.',
    purpose:
      'Every workspace screen shares one fast, predictable command header so teams can jump between modules, raise jobs or assets from anywhere, and tailor which tabs sit permanently on the main bar.',
    keywords: [
      'header',
      'navigation',
      'nav bar',
      'more menu',
      'customize navigation',
      'customise',
      'drag and drop',
      'rename tab',
      'hide tab',
      'command palette',
      'ctrl k',
      'cmd k',
      'quick create',
      'plus button',
      'dark mode',
      'light mode',
      'cloud sync',
      'company switcher',
      'impersonate',
      'guided tour',
    ],
    screenshots: [
      {
        src: '/screenshots/home-overview.png',
        title: 'Expandable Light Sidebar Shell & Single 56px Top Utility Bar',
        caption:
          'All Estates CAFM modules sit cleanly inside a collapsible 256px pure-white left sidebar grouped under Operations, Compliance & Suppliers, and Governance & Admin — with expandable inline sub-option trees, a 64px collapsed icon rail with hover flyouts, and a single 56px top utility bar.',
        callouts: [
          { num: 1, label: 'Expandable Sidebar & 64px Icon Rail', detail: 'Click chevrons (▸) beside modules to jump straight to sub-views (52-Week Matrix, Quotes & RFQs, Spares, QR Portal), or click « to collapse to a 64px icon rail.' },
          { num: 2, label: 'Single 56px Top Utility Bar', detail: 'Holds Global Search (⌘K), one dark + New Quick Create CTA, Live Action Inbox Bell, Data menu, ? Help menu, Theme toggle, and Account switcher.' },
          { num: 3, label: 'Docked AI Helpdesk & Engineer Mobile', detail: 'Pinned cleanly to the bottom of the sidebar so zero floating buttons ever overlap table rows or triage buttons.' },
        ],
      },
      {
        src: '/screenshots/action-inbox-drawer.png',
        title: 'Live Action Inbox Bell & Slide-Over Drawer',
        caption:
          'Click the top-bar Bell icon from any screen to open the slide-over Action Inbox with All, Approvals, Alerts, and Feed filters plus 1-click PO approval, PPM sign-off, and contractor renewal dispatch.',
        callouts: [
          { num: 1, label: 'Live Pending Badge', detail: 'Displays real-time RBAC-scoped counts of pending PO approvals, contractor uploads, urgent faults, and unread workflow notifications.' },
          { num: 2, label: 'Inline 1-Click Actions', detail: 'Approve POs (with Segregation of Duties checks), Assign faults, Sign Off PPMs, Review uploads, or Restock low spares directly from the drawer.' },
        ],
      },
      {
        src: '/screenshots/command-palette.png',
        title: 'Global Command Palette (⌘K / Ctrl+K)',
        caption:
          'Press ⌘K or Ctrl+K anywhere in Estates CAFM to jump directly to any asset, contractor, reactive job, PO, or module without lifting your hands from the keyboard.',
        callouts: [
          { num: 1, label: 'Universal Search Input', detail: 'Matches asset codes, building names, contractors, work orders, PO numbers, and navigation actions.' },
          { num: 2, label: 'Direct Record Jump', detail: 'Selecting an asset or contractor opens its slide-over drawer immediately on top of your current view.' },
          { num: 3, label: 'Quick Actions', detail: 'Trigger New Asset, Log Reactive Breakdown, Raise Purchase Order, or Board Presentations in one keystroke.' },
        ],
      },
      {
        src: '/screenshots/customize-navigation.png',
        title: 'Customise Navigation — Sidebar Visibility & Label Studio',
        caption:
          'Show or hide sections, rename module labels for your estate terminology, or reset to Compact / Default presets — changes sync live into the expandable sidebar.',
        callouts: [
          { num: 1, label: 'Visible Sidebar Modules', detail: 'Active items appear under Operations, Compliance & Suppliers, and Governance & Admin with live badge counts.' },
          { num: 2, label: 'Hidden Modules', detail: 'Tuck away modules your team does not use while keeping Home protected.' },
          { num: 3, label: 'Inline Rename & Presets', detail: 'Click the pencil icon on any section card to rename it (up to 28 chars) or click Reset to Default.' },
        ],
      },
    ],
    buttons: [
      {
        id: 'btn-nav-quick-create',
        label: '+ New ▾ (Quick Create)',
        location: '56px Top Utility Bar',
        action:
          'Opens the universal quick-create menu from any screen: Log Reactive Fault, Raise Contractor Callout, New Purchase Order, Sign Off PPM, Upload Certificate, New Plant Asset, Add Personal Job, or 24/7 Emergency Directory.',
        connectsTo: ['Reactive & Callouts', 'Job Costing & POs', 'PPM Schedule', 'Certificate Vault', 'Asset Register'],
        roles: ['admin', 'manager', 'engineer'],
      },
      {
        id: 'btn-nav-action-inbox',
        label: 'Action Inbox Bell',
        location: '56px Top Utility Bar (beside + New)',
        action:
          'Opens the slide-over Action Inbox Drawer displaying RBAC-scoped pending PO approvals, contractor uploads, urgent unassigned faults, overdue PPMs, expiring compliance items, and workflow notifications with 1-click actions.',
        connectsTo: ['Job Costing & POs', 'Reactive & Callouts', 'PPM Schedule', 'Certificate Vault', 'Contractors & Suppliers'],
        roles: ['admin', 'manager', 'engineer'],
      },
      {
        id: 'btn-nav-command-palette',
        label: 'Search... ⌘K',
        location: '56px Top Utility Bar',
        action:
          'Opens the instant keyboard Command Palette to search across all assets, jobs, contractors, POs, and modules, or trigger global actions.',
        connectsTo: ['All 16 Modules', 'Universal Slide-Over Drawer Stack'],
        roles: ['admin', 'manager', 'engineer', 'super_admin'],
        shortcut: '⌘K / Ctrl+K',
      },
      {
        id: 'btn-nav-more',
        label: 'Sidebar Collapse («) & Sub-Tree Chevrons (▸)',
        location: 'Left Expandable Sidebar',
        action:
          'Expand chevrons beside Connected Hub, Asset Register, PPM Schedule, Reactive & Callouts, Contractors, and Job Costing & POs for 1-click sub-view jumps, or click « to collapse to a 64px icon rail with hover flyouts.',
        connectsTo: ['All 16 Modules', 'Customise Sidebar'],
        roles: ['admin', 'manager', 'engineer', 'super_admin'],
      },
      {
        id: 'btn-nav-data',
        label: 'Data ▾',
        location: '56px Top Utility Bar',
        action:
          'Quick dropdown for Smart Imports, Excel/CSV/PDF exports, Statutory & 30-Day Compliance Packs, Board Compliance Pack Studio, QR Sticker Sheets, and Full Data Hub.',
        connectsTo: ['Data Hub', 'Board Presentations', 'Compliance Bundles'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-nav-helpdesk',
        label: 'AI Helpdesk & ? Help Menu',
        location: 'Bottom of Left Sidebar & 56px Top Utility Bar',
        action:
          'Docked AI Helpdesk button opens the conversational Gemini assistant without covering rows; ? Help menu provides SFG20 & BSRIA Standards, SOP User Guide, Guided Tour, and the full Visual Helpdesk Manual.',
        connectsTo: ['Full-Page Helpdesk', 'Docked Gemini AI Assistant'],
        roles: ['admin', 'manager', 'engineer', 'standard_user', 'super_admin'],
        targetView: 'helpdesk',
      },
      {
        id: 'btn-nav-customize',
        label: 'Customise Sidebar',
        location: 'Bottom of Sidebar Module List',
        action:
          'Opens the Navigation Customiser so each user can show/hide modules and save custom labels locally.',
        connectsTo: ['Left Expandable Sidebar'],
        roles: ['admin', 'manager', 'super_admin'],
        targetView: 'customize-nav',
      },
      {
        id: 'btn-nav-theme',
        label: 'Light / Dark Theme Toggle',
        location: '56px Top Utility Bar',
        action: 'Switches instantly between Estates CAFM minimalist high-contrast Light Mode and Dark Mode across the sidebar, top bar, and workspace.',
        connectsTo: ['Workspace Appearance Preference'],
        roles: ['admin', 'manager', 'engineer', 'standard_user', 'super_admin'],
      },
      {
        id: 'btn-nav-cloud-sync',
        label: 'Workspace Switcher & Cloud Sync',
        location: 'Top of Left Sidebar & User Account Menu',
        action:
          'Displays the active tenant workspace and real-time Firebase Firestore connection health (Synced / Syncing / Offline), plus instant company switching for Super Admins.',
        connectsTo: ['Firestore Tenant Database', 'Offline Sync Queue'],
        roles: ['admin', 'manager', 'engineer', 'super_admin'],
      },
    ],
    workflows: [
      {
        title: 'Jump directly to any sub-tab from the Expandable Sidebar',
        outcome: 'Reach 52-Week PPM Matrix, Quotes & RFQs, Spares & Stock, or Occupant QR Portal in 1 click.',
        steps: [
          'Click the chevron (▸) beside PPM Schedule, Reactive & Callouts, Asset Register, Contractors, Connected Hub, or Job Costing & POs.',
          'Select the indented sub-option directly under the module tree.',
          'Click « at the top of the sidebar whenever you want a 64px icon rail with hover flyouts for maximum table width.',
        ],
      },
      {
        title: 'Clear approvals & urgent items from the Action Inbox Bell',
        outcome: 'Approve POs, assign urgent faults, or sign off PPMs without losing your place.',
        steps: [
          'Click the Action Inbox Bell beside + New in the 56px top utility bar.',
          'Filter by Approvals, Alerts, or Feed to focus on what needs your sign-off.',
          'Click Approve PO, Sign Off PPM, Review Upload, or Assign Now directly inside the slide-over drawer.',
        ],
      },
      {
        title: 'Jump to any asset or PO from anywhere using ⌘K',
        outcome: 'Open an Asset Passport or PO drawer in under 2 seconds without switching pages.',
        steps: [
          'Press ⌘K (Mac) or Ctrl+K (Windows/Linux) on any screen.',
          'Type an asset code (e.g. BOIL-01), building name, contractor name, or PO number.',
          'Press Enter to push the record directly onto the Universal Slide-Over Drawer Stack.',
        ],
      },
    ],
    connections: [
      { targetSectionId: 'home-overview', targetLabel: 'Home Overview', relationship: 'Home tab is locked visible as the starting daily command screen.' },
      { targetSectionId: 'connected-hub', targetLabel: 'Connected Hub', relationship: 'Pinned directly to the main bar for visual cross-module tracing.' },
      { targetSectionId: 'board-presentations', targetLabel: 'Board Presentations', relationship: 'Pinned prominently with an orange highlight pill for Managers & Admins.' },
    ],
    tips: [
      'Home cannot be hidden in Customize Navigation so users always have a safe landing screen.',
      'Navigation layouts are saved per user account — rearranging your bar will not disrupt other colleagues.',
      'RBAC rules always take precedence: Engineers and Standard Users will never see Admin/Manager-only modules even if customised.',
    ],
  },

  {
    id: 'home-overview',
    number: '02',
    title: 'Home Overview & Daily Estates Command',
    shortTitle: 'Home Overview',
    category: 'Core Operations',
    viewId: 'home',
    roles: ['admin', 'manager', 'super_admin'],
    summary:
      'Your calm, high-contrast daily briefing screen showing live estate compliance health, urgent exceptions, building health scorecards, quick launches, and today’s priority actions.',
    purpose:
      'Gives Estates Managers and Admins an immediate morning overview without drowning in spreadsheets — highlighting only overdue statutory items, expiring certificates, open urgent breakdowns, and quick 1-click launches.',
    keywords: [
      'home',
      'dashboard',
      'overview',
      'morning briefing',
      'kpi',
      'compliance ring',
      'building health',
      'board pack button',
      'quick actions',
      'emergency directory',
      'priorities',
    ],
    screenshots: [
      {
        src: '/screenshots/home-overview.png',
        title: 'Visual Home Overview & Inline Morning Triage Queue',
        caption:
          'Single-vantage executive summary pairing 4 live KPI health cards with the inline Needs Your Action Today triage queue and clickable Campus Building Health cards inside the Expandable Light Sidebar Shell.',
        callouts: [
          { num: 1, label: 'Headline KPI Strip', detail: 'Compliance Health ring, Overdue PPMs, Open Faults, and Expiring Certs — click any metric card to jump directly into the filtered module.' },
          { num: 2, label: 'Needs Your Action Today (Morning Triage)', detail: 'Filter by All, Faults, PPMs, Approvals, or Compliance; assign urgent faults via the 1-click Assign ▾ popover, sign off PPMs, approve POs, or send contractor renewal links right on Home.' },
          { num: 3, label: 'Building Health Scoping', detail: 'Click any Campus Building Health card (or the All Buildings ▾ filter) to scope KPIs and Morning Triage instantly to that building.' },
        ],
      },
      {
        src: '/screenshots/action-inbox-drawer.png',
        title: 'Action Inbox Slide-Over Drawer (Accessible from Any Module)',
        caption:
          'Click the top-bar Bell icon from anywhere in Estates CAFM to clear PO approvals, contractor uploads, urgent faults, and overdue PPMs inline.',
        callouts: [
          { num: 1, label: 'Approvals, Alerts & Feed Tabs', detail: 'Focus quickly on commercial approvals, compliance alerts, or workflow feed items.' },
          { num: 2, label: 'Governance-Safe 1-Click Actions', detail: 'Inline PO approval automatically enforces delegated thresholds and Segregation of Duties.' },
        ],
      },
    ],
    buttons: [
      {
        id: 'btn-home-log-fault',
        label: 'Log Reactive Fault',
        location: 'Home Quick Actions Header',
        action: 'Opens the Reactive Breakdown modal to log an in-house fault or escalate immediately to a contractor callout.',
        connectsTo: ['Reactive & Callouts', 'Asset Register', 'Engineer Dispatch'],
        roles: ['admin', 'manager'],
        targetView: 'reactive',
      },
      {
        id: 'btn-home-board-pack',
        label: 'Board Pack',
        location: 'Home Quick Actions Header',
        action: 'Navigates directly to the full-page Board Presentations Studio (Monthly & Yearly/Annual governance packs).',
        connectsTo: ['Board Presentations', 'Live 16:9 Deck', 'PDF Generator'],
        roles: ['admin', 'manager'],
        targetView: 'board-presentations',
      },
      {
        id: 'btn-home-emergency-dir',
        label: 'Emergency 24/7 Directory',
        location: 'Home Quick Actions Header',
        action: 'Opens the rapid-dial emergency contractor directory sorted by trade (Gas, Electrical, Lifts, Fire, Water) with 24/7 SLA numbers.',
        connectsTo: ['Contractors & Suppliers', 'Contractor Callouts'],
        roles: ['admin', 'manager', 'engineer'],
      },
      {
        id: 'btn-home-building-card',
        label: 'Building Health Card (Click)',
        location: 'Home Building Scorecards Grid',
        action: 'Drills directly into that building’s assets, commercial PO/quote summary, or overdue statutory schedule.',
        connectsTo: ['Asset Register (Building Filtered)', 'Site Commercial View', 'PPM Schedule'],
        roles: ['admin', 'manager'],
        targetView: 'table',
      },
      {
        id: 'btn-home-priority-item',
        label: 'Priority Exception Row (Click)',
        location: 'Today’s Priorities Feed',
        action: 'Opens the linked Asset Passport, Reactive Job, or Certificate drawer directly without losing your place on Home.',
        connectsTo: ['Asset Passport Drawer', 'Reactive Job Drawer', 'Certificate Vault'],
        roles: ['admin', 'manager'],
      },
    ],
    workflows: [
      {
        title: 'Run a 2-minute morning compliance check',
        outcome: 'Verify zero overdue statutory PPMs, review overnight breakdowns, and check 30-day certificate renewals.',
        steps: [
          'Open Home and inspect the Compliance Ring and amber/red exception counters.',
          'Click any overdue statutory asset in Today’s Priorities to open its Asset Passport and assign or chase the servicing contractor.',
          'Click any open Emergency or Urgent fault to dispatch an in-house engineer or escalate to a contractor callout.',
        ],
      },
    ],
    connections: [
      { targetSectionId: 'ppm-schedule', targetLabel: 'PPM Schedule', relationship: 'Compliance ring and overdue counters derive live from scheduled SFG20 regimes.' },
      { targetSectionId: 'reactive-callouts', targetLabel: 'Reactive & Callouts', relationship: 'Open breakdowns and callouts appear in Today’s Priorities for instant dispatch.' },
      { targetSectionId: 'certificate-vault', targetLabel: 'Certificate Vault', relationship: 'Expired and ≤30-day expiring statutory certificates surface directly on Home.' },
      { targetSectionId: 'board-presentations', targetLabel: 'Board Presentations', relationship: 'Board Pack shortcut compiles the exact same live metrics into Monthly or Annual slides.' },
    ],
    tips: [
      'Home uses exception-only colour: neutral white/slate when healthy, amber for approaching deadlines, and red only for overdue statutory items or breaches.',
      'Engineers automatically land on their streamlined Mobile/Shift Workspace instead of the Admin Home screen; Standard Users land on their zero-training Self-Service Fault Portal.',
    ],
  },

  {
    id: 'connected-hub',
    number: '03',
    title: 'Connected Hub — Workstreams, Connector Map & 3-Way Paperwork Gate',
    shortTitle: 'Connected Hub',
    category: 'Core Operations',
    viewId: 'connected-hub',
    roles: ['admin', 'manager', 'super_admin'],
    summary:
      'See how every Asset, PPM, Reactive Breakdown, Contractor Callout, Quote, Purchase Order, RAMS, Certificate, and Invoice connects together in one interactive visual workspace.',
    purpose:
      'Eliminates disconnected silos by letting managers trace entire maintenance threads end-to-end, illuminate cross-module relationships on hover, and verify paperwork completeness before signing off invoices.',
    keywords: [
      'connected hub',
      'workstreams',
      'connector map',
      'hover to illuminate',
      'paperwork gate',
      'rams',
      'cert',
      'po',
      'inv',
      '3-way match',
      'hover peek',
      'entity chip',
      'traceability',
      'thread',
      'visual map',
    ],
    screenshots: [
      {
        src: '/screenshots/connected-hub-workstreams.png',
        title: 'Tab 1 — Visual Workstreams Canvas',
        caption:
          'Traces live maintenance lifecycles left-to-right (Asset → PPM / Reactive → Contractor → PO → Cost/Cert) with inline [RAMS] [CERT] [PO] [INV] completeness pills.',
        callouts: [
          { num: 1, label: '3-Tab Hub Switcher', detail: 'Switch seamlessly between Workstreams, Connector Map, and Paperwork Gate.' },
          { num: 2, label: 'Completeness Pills [RAMS][CERT][PO][INV]', detail: 'Green = verified/present, Amber = pending/awaiting, Red = missing or overdue.' },
          { num: 3, label: 'Hover-Peek Entity Chips', detail: 'Hover over any Asset, Contractor, Job, or PO pill to preview live status & spend; click to open its drawer.' },
        ],
      },
      {
        src: '/screenshots/connected-hub-connector-map.png',
        title: 'Tab 2 — Hover-to-Illuminate Connector Map',
        caption:
          '4-column interactive estate matrix (Assets | Work Orders & PPMs | Contractors | Purchase Orders). Hovering or clicking any card illuminates every connected record across the estate.',
        callouts: [
          { num: 1, label: 'Interactive 4-Column Columns', detail: 'Shows live Assets, Jobs/PPMs, Contractors, and Purchase Orders side-by-side.' },
          { num: 2, label: 'Live Connection Highlighting', detail: 'Hover a PO to instantly highlight which Assets, Reactive Job, and Contractor it pays for.' },
          { num: 3, label: 'Lock Focus & Open Drawer', detail: 'Click a card to lock its highlight across columns, or click Open to inspect its full slide-over drawer.' },
        ],
      },
      {
        src: '/screenshots/connected-hub-paperwork-gate.png',
        title: 'Tab 3 — 3-Way Paperwork & Compliance Gate',
        caption:
          'Audit-ready sign-off board verifying RAMS, Compliance Certificate, Approved PO, and Final Invoice before approving payment or closing a statutory job.',
        callouts: [
          { num: 1, label: 'Filter by Missing Paperwork', detail: 'Filter instantly to show only jobs missing RAMS, missing Certificates, or with PO/Invoice variances.' },
          { num: 2, label: '4-Gate Status Columns', detail: 'Visual checkmarks and amber/red flags across RAMS, CERT, PO, and INV for every active workstream.' },
          { num: 3, label: 'One-Click Resolution', detail: 'Click any missing gate badge to open the exact drawer or upload prompt needed to close the gap.' },
        ],
      },
    ],
    buttons: [
      {
        id: 'btn-hub-tab-workstreams',
        label: 'Workstreams Tab',
        location: 'Connected Hub Sub-Navigation',
        action: 'Displays end-to-end horizontal lifecycle threads linking Assets, PPM/Reactive jobs, Contractors, POs, and Paperwork status.',
        connectsTo: ['Asset 360°', 'Reactive & Callouts', 'PPM Schedule', 'Job Costing & POs'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-hub-tab-connector-map',
        label: 'Connector Map Tab',
        location: 'Connected Hub Sub-Navigation',
        action: 'Opens the 4-column Hover-to-Illuminate relational board where hovering any record lights up all connected entities across modules.',
        connectsTo: ['Assets', 'Work Orders', 'Contractors', 'Purchase Orders'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-hub-tab-paperwork-gate',
        label: 'Paperwork Gate Tab',
        location: 'Connected Hub Sub-Navigation',
        action: 'Opens the [RAMS] [CERT] [PO] [INV] compliance & commercial completeness checklist for every active contractor thread.',
        connectsTo: ['Certificate Vault', 'Job Costing & POs', 'Contractor Portal Review Queue'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-hub-building-filter',
        label: 'Building & Search Filters',
        location: 'Connected Hub Toolbar',
        action: 'Scopes all 3 visual tabs simultaneously to a single building, search keyword, or exception filter (e.g. Missing Paperwork Only).',
        connectsTo: ['Workstreams', 'Connector Map', 'Paperwork Gate'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-hub-entity-chip',
        label: 'Clickable <EntityChip /> Pill',
        location: 'Every Row & Column across Connected Hub',
        action: 'Hovering reveals a rich Hover-Peek Card (live status, spend, contractor, cert expiry); clicking pushes that record onto the Universal Slide-Over Drawer Stack with breadcrumb navigation.',
        connectsTo: ['Asset Passport / Asset 360°', 'Contractor Profile', 'Reactive Job Drawer', 'PO Drawer'],
        roles: ['admin', 'manager'],
      },
    ],
    workflows: [
      {
        title: 'Audit paperwork before approving contractor invoices',
        outcome: 'Ensure RAMS, statutory certificate, approved PO, and invoice all match before finance sign-off.',
        steps: [
          'Open Connected Hub from the main navigation bar and select the Paperwork Gate tab.',
          'Toggle "Missing Paperwork" to isolate jobs with amber or red [RAMS], [CERT], [PO], or [INV] badges.',
          'Click any amber/red badge to jump straight into the linked PO or Certificate Vault drawer to upload or chase the contractor via Magic Link.',
        ],
      },
      {
        title: 'Trace which assets a multi-asset Purchase Order covers',
        outcome: 'Visually confirm all assets, breakdowns, and cost allocations linked to one PO.',
        steps: [
          'Open Connected Hub and switch to the Connector Map tab.',
          'Hover or click the Purchase Order in column 4 — all covered Assets (column 1), linked Jobs (column 2), and the Supplier (column 3) illuminate immediately.',
          'Click the PO chip to open the PO drawer and view or edit the Multi-Asset Cost Split.',
        ],
      },
    ],
    connections: [
      { targetSectionId: 'asset-360', targetLabel: 'Asset 360°', relationship: 'Clicking any asset chip can open its full lifecycle 360° view or slide-over passport.' },
      { targetSectionId: 'job-costing-pos', targetLabel: 'Job Costing & POs', relationship: 'PO amounts, 3-way match status, and invoice completeness feed directly into Paperwork Gate.' },
      { targetSectionId: 'certificate-vault', targetLabel: 'Certificate Vault', relationship: 'Uploaded RAMS and statutory certificates automatically turn [RAMS] and [CERT] pills green.' },
    ],
    tips: [
      'Hover-Peek Cards work across the entire Estates CAFM app — not only in Connected Hub — whenever you hover an Asset, Contractor, Job, PPM, or PO chip.',
      'Opening a linked record inside any slide-over drawer pushes onto a breadcrumb stack (e.g. Asset → Breakdown → PO) so you never lose your starting context.',
    ],
  },

  {
    id: 'asset-register',
    number: '04',
    title: 'Asset Register, Smart Grouping, Passports & QR Stickers',
    shortTitle: 'Asset Register',
    category: 'Assets & Lifecycle',
    viewId: 'table',
    roles: ['admin', 'manager', 'engineer', 'super_admin'],
    summary:
      'Your master UK equipment register with SFG20 criticality tiers, BSRIA risk ratings, collapsible multi-filters, same-name automatic grouping, batch editing, multi-frequency PPM regimes, and printable QR stickers.',
    purpose:
      'Acts as the single authoritative asset database feeding PPM schedules, reactive fault tagging, statutory compliance tracking, and lifecycle Total Cost of Ownership (TCO).',
    keywords: [
      'asset register',
      'equipment',
      'add asset',
      'new asset',
      'batch edit',
      'clone asset',
      'qr sticker',
      'asset passport',
      'multi frequency regimes',
      'sfg20',
      'bsria',
      'group by',
      'same name grouping',
      'filter',
      'tco',
      'retire',
    ],
    screenshots: [
      {
        src: '/screenshots/asset-lifecycle-pipeline.png',
        title: 'Asset & Grouped Plant Lifecycle Pipeline (5-Stage Tracker)',
        caption:
          'Switch the Asset Register into Pipeline mode to inspect both Grouped Plant Sets and Single Serial Assets across Commissioned, In Service, Mid-Life Overhaul, End-of-Life Watch, and Replace / Retire.',
        callouts: [
          { num: 1, label: 'Hero 5-Stage Lifecycle Stepper', detail: 'Click any grouped fleet or individual asset row to inspect its full 5-stage lifespan bar, % elapsed, and worst-case compliance cue.' },
          { num: 2, label: 'Grouped & Single Asset Filters', detail: 'Filter instantly by All, Grouped Assets, Single Assets, PPM Overdue, End-of-Life Watch, or With PO Spend.' },
          { num: 3, label: '1-Click Group 360° & PO Spend', detail: 'See cumulative Lifetime PO Spend and jump directly into Group 360° or Asset 360° from the rightmost Next Action button.' },
        ],
      },
      {
        src: '/screenshots/asset-register.png',
        title: 'Asset Register — Filterable Table & Grouping Controls',
        caption:
          'Clean light-mode asset register with Building, System, SFG20 Tier, Status, and Grouping filters plus inline bulk selection and quick passport slide-over.',
        callouts: [
          { num: 1, label: 'Search & Collapsible Filters', detail: 'Filter by Building, Asset System, SFG20 Tier (Statutory/Mandatory/Discretionary), Compliance Status, or Servicing Company.' },
          { num: 2, label: 'Group By Switcher', detail: 'Toggle between Flat List, Group by Type/Category, Explicit Asset Groups, or Same Name (Site-Scoped) for fleets like boilers or fire extinguishers.' },
          { num: 3, label: 'Asset Code & Actions', detail: 'Click any row to slide out the Asset Passport, or click Asset 360° to inspect full lifecycle, timeline, vault, and PO cost splits.' },
        ],
      },
      {
        src: '/screenshots/asset-passport-regimes.png',
        title: 'Asset Passport — Multi-Frequency PPM Regimes',
        caption:
          'Attach multiple independent SFG20 frequencies (e.g. Monthly Visual, 6-Monthly LOLER, Annual Thorough Inspection) to a single physical asset.',
        callouts: [
          { num: 1, label: 'Linked PPM Regimes', detail: 'Each regime maintains its own due date, servicing contractor, and completion history.' },
          { num: 2, label: 'Connected Records Strip', detail: 'Jump directly from the passport to linked Contractors, Callouts, Certificates, and Purchase Orders.' },
        ],
      },
      {
        src: '/screenshots/asset-passport-tco.png',
        title: 'Asset Passport — Lifetime Spend & TCO Breakdown',
        caption:
          'Automatic Total Cost of Ownership tracking combining PPM spend, Reactive Repairs, and Spares/Parts from all linked Purchase Orders.',
        callouts: [
          { num: 1, label: 'Cost Breakdown Bar', detail: 'Visual split between Planned PPM, Reactive Repairs, and Parts/Spares.' },
          { num: 2, label: 'Linked PO Rows', detail: 'Click any PO row to push the Purchase Order drawer onto your breadcrumb stack.' },
        ],
      },
    ],
    buttons: [
      {
        id: 'btn-asset-new',
        label: '+ Add Asset',
        location: 'Asset Register Toolbar & + Quick Create',
        action: 'Opens the Asset Creation drawer to commission a new physical asset (Code, Building, Location, System, SFG20 Tier, BSRIA Risk, Frequency, Install Date, Lifespan, Contractor).',
        connectsTo: ['Asset Register', 'PPM Schedule', 'Company Change Log'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-asset-group-by',
        label: 'Group By: None | Type | Same Name',
        location: 'Asset Register Filter Bar',
        action: 'Dynamically clusters identical equipment (e.g. 24 Fire Extinguishers or 3 Boilers) into collapsible rows with worst-case compliance badges while preserving individual serial records.',
        connectsTo: ['Asset 360° Group View', 'Plant Timeline', 'Compliance Bundle Export'],
        roles: ['admin', 'manager', 'engineer'],
      },
      {
        id: 'btn-asset-batch-edit',
        label: 'Batch Edit Selected',
        location: 'Header Selection Bar (appears when 1+ checkboxes ticked)',
        action: 'Bulk-update Building, Servicing Contractor, SFG20 Tier, Frequency, or Asset Status across dozens of selected assets in one audited operation.',
        connectsTo: ['Asset Register', 'PPM Schedule', 'Company Change Log'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-asset-clone',
        label: 'Clone Selected',
        location: 'Header Selection Bar',
        action: 'Duplicates selected asset templates (auto-incrementing asset codes) to rapidly onboard identical plant rooms, flats, or fire assets.',
        connectsTo: ['Asset Register', 'PPM Regimes'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-asset-complete-ppm',
        label: 'Complete PPM (Selected)',
        location: 'Header Selection Bar & Row Action',
        action: 'Opens the Digital PPM Sign-Off modal for one or multiple selected assets, advancing next due dates and recording Pass/Fail/N/A sign-offs.',
        connectsTo: ['PPM Schedule', 'Certificate Vault', 'Maintenance Audit Trail'],
        roles: ['admin', 'manager', 'engineer'],
      },
      {
        id: 'btn-asset-qr-sheet',
        label: 'QR Sticker Sheet',
        location: 'Data ▾ Menu & Asset Passport Drawer',
        action: 'Generates printable A4 QR code plant-room stickers linking each physical unit directly to its Occupant Fault Report (/report) or Engineer Asset Passport.',
        connectsTo: ['Occupant Fault Portal', 'Mobile Engineer PWA'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-asset-open-360',
        label: 'Open Asset 360°',
        location: 'Asset Row Action & Asset Passport Header',
        action: 'Launches the full-screen Asset 360° & Grouped Assets lifecycle command view for that unit or its entire plant group.',
        connectsTo: ['Asset 360° & Grouped Assets'],
        roles: ['admin', 'manager', 'engineer'],
        targetView: 'asset-360',
      },
    ],
    workflows: [
      {
        title: 'Onboard a bank of identical boilers or fire extinguishers',
        outcome: 'Create individual serial-tracked records that roll up cleanly into one manageable plant group.',
        steps: [
          'Click + Add Asset to create the first unit with accurate SFG20 Tier, frequency, install date, and servicing contractor.',
          'Tick its checkbox and click Clone Selected to generate the remaining units with sequential asset codes.',
          'Switch Group By to "Same Name (Site-Scoped)" or create an Explicit Asset Group, then open Asset 360° to manage the entire bank together.',
        ],
      },
    ],
    connections: [
      { targetSectionId: 'asset-360', targetLabel: 'Asset 360°', relationship: 'Drills from any table row or group header into the full lifecycle & cost console.' },
      { targetSectionId: 'ppm-schedule', targetLabel: 'PPM Schedule', relationship: 'Every active asset with a due date or regime automatically populates the 52-week PPM calendar.' },
      { targetSectionId: 'reactive-callouts', targetLabel: 'Reactive & Callouts', relationship: 'Breakdowns and callouts link directly to assetId so repeat faults surface automatically.' },
      { targetSectionId: 'certificate-vault', targetLabel: 'Certificate Vault', relationship: 'Statutory certificates attach to specific assets and display expiry dots right inside the passport.' },
    ],
    tips: [
      'Inactive or Retired assets are automatically excluded from PPM compliance denominators so decommissioned plant never skews your board KPIs.',
      'Engineers can inspect asset specs, manuals, and history and flag defects, while asset cost/PO data stays restricted to Admins and Managers.',
    ],
  },

  {
    id: 'asset-360',
    number: '05',
    title: 'Asset 360°, Grouped Assets & Visual Connection Map',
    shortTitle: 'Asset 360° & Groups',
    category: 'Assets & Lifecycle',
    viewId: 'asset-360',
    roles: ['admin', 'manager', 'engineer', 'super_admin'],
    summary:
      'Inspect a single asset or an entire plant system (boiler bank, AHU set, riser, or same-name fleet) on one screen: Lifespan bar, SFG20 compliance, Unified Activity Timeline, Paperwork Vault, Cost Breakdown, and 1-click Audit Bundle.',
    purpose:
      'Provides risk-honest lifecycle governance — summing additive costs and callouts across a group while never averaging away risk (always surfacing the soonest expiring certificate or oldest overdue statutory task).',
    keywords: [
      'asset 360',
      'grouped assets',
      'group view',
      'single asset',
      'lifespan',
      'mid life overhaul',
      'warranty',
      'paperwork vault',
      'verify certificate',
      'cost breakdown bar',
      'audit bundle',
      'visual map',
      'same name group',
      'edit group',
    ],
    screenshots: [
      {
        src: '/screenshots/asset-360-single-lifecycle.png',
        title: 'Asset 360° — Single Asset Lifecycle & 4-Strip KPIs',
        caption:
          'Top 4-strip summary displaying Lifecycle Progress (Installed → Expected End + Warranty/Overhaul markers), SFG20 Red/Pink vs Amber/Green compliance, Reactives, and YTD/Lifetime Spend.',
        callouts: [
          { num: 1, label: 'Group / Single Toggle', detail: 'Switch between aggregated plant-group health and any individual member unit via clickable sub-asset chips.' },
          { num: 2, label: '4-Strip Risk-Honest KPIs', detail: 'Additive spend/callouts are summed; compliance and certificate expiry always show the worst-case unit.' },
          { num: 3, label: 'Export Audit Bundle', detail: 'Pre-scoped one-click tamper-evident compliance pack for just this asset or plant group.' },
        ],
      },
      {
        src: '/screenshots/asset-360-group-overview.png',
        title: 'Asset 360° — Grouped Plant Overview',
        caption:
          'Manage boiler banks, AHU sets, or multi-unit risers as a cohesive group with member chips and worst-case risk roll-ups.',
        callouts: [
          { num: 1, label: 'Member Sub-Asset Chips', detail: 'Click any chip to drill into that individual unit without losing your group context.' },
          { num: 2, label: 'Edit Group Button', detail: 'Add/remove member units or configure automatic matching rules (site + category/name).' },
        ],
      },
      {
        src: '/screenshots/asset-360-timeline-vault.png',
        title: 'Unified Activity Timeline, Paperwork Vault & Cost Breakdown',
        caption:
          'Chronological feed of PPMs, reactives, contractor callouts, and POs paired with the Certificate Vault (View, Verify, Upload) and stacked Cost Breakdown Bar.',
        callouts: [
          { num: 1, label: 'Activity Filter Tabs', detail: 'Filter timeline events by All Events, PPM Visits, Reactives, Contractor Callouts, or POs.' },
          { num: 2, label: 'Paperwork & Compliance Vault', detail: 'Verify certificates with timestamped audit logging, inspect expiry countdowns, or upload replacements.' },
          { num: 3, label: 'Cost Breakdown & PO Roll-Up', detail: 'Stacked bar separating PPM Maintenance, Reactive Repairs, and Spares & Parts with clickable PO rows.' },
        ],
      },
      {
        src: '/screenshots/connection-map-asset-hub.png',
        title: 'Visual Connection Map (Asset Hub)',
        caption:
          'Interactive node graph radiating from the selected asset to its servicing contractor, PPM regimes, reactive breakdowns, certificates, and Purchase Orders.',
        callouts: [
          { num: 1, label: 'Central Asset Node', detail: 'Displays live asset health and lifetime spend at the hub.' },
          { num: 2, label: 'Clickable Spoke Cards', detail: 'Click any surrounding Contractor, PPM, Reactive, or PO card to pivot the map or open its drawer.' },
        ],
      },
    ],
    buttons: [
      {
        id: 'btn-a360-mode-toggle',
        label: 'Group View / Single Asset Toggle',
        location: 'Asset 360° Header',
        action: 'Switches between the aggregated plant-group view (including same-name virtual groups) and an individual physical asset view.',
        connectsTo: ['Asset Register', 'Plant Timeline'],
        roles: ['admin', 'manager', 'engineer'],
      },
      {
        id: 'btn-a360-export-bundle',
        label: 'Export Audit Bundle',
        location: 'Asset 360° Header Right',
        action: 'Generates a pre-scoped compliance evidence bundle (asset specs, PPM log, certificates, and PO history) for the currently viewed asset or group.',
        connectsTo: ['Compliance Audit Bundles', 'Certificate Vault'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-a360-edit-group',
        label: 'Edit Group',
        location: 'Asset 360° Header Right (Group Mode)',
        action: 'Opens the Group Editor to add/remove member assets, rename the group, or merge naming aliases.',
        connectsTo: ['Explicit Asset Groups', 'Asset Register'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-a360-verify-cert',
        label: 'Verify Certificate',
        location: 'Paperwork & Compliance Vault Row',
        action: 'Marks a statutory certificate as verified by the current admin/manager, recording verifiedAt and verifiedBy in the immutable audit trail.',
        connectsTo: ['Certificate Vault', 'Company Change Log'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-a360-upload-doc',
        label: '+ Upload Document',
        location: 'Paperwork & Compliance Vault Header',
        action: 'Uploads a new certificate, OEM manual, commissioning sheet, or warranty PDF pre-linked to this asset/group.',
        connectsTo: ['Firebase Storage', 'Certificate Vault'],
        roles: ['admin', 'manager', 'engineer'],
      },
      {
        id: 'btn-a360-visual-map',
        label: 'Visual Connection Map',
        location: 'Asset 360° / Drawer Action Bar',
        action: 'Opens the interactive hub-and-spoke relational graph connecting this asset across all 10 CAFM modules.',
        connectsTo: ['Connected Hub', 'Universal Drawer Stack'],
        roles: ['admin', 'manager'],
      },
    ],
    workflows: [
      {
        title: 'Prepare an inspector-ready evidence pack for one plant room or boiler bank',
        outcome: 'Verify all certificates and download a scoped Compliance Audit Bundle in under 60 seconds.',
        steps: [
          'Open Asset Register, click your Boiler Bank group (or any single boiler), and click Open Asset 360°.',
          'Review the 4-Strip Summary for any amber/red statutory flags and click Verify on newly uploaded CP15 certificates in the Paperwork Vault.',
          'Click Export Audit Bundle in the top-right header to download the pre-scoped compliance pack.',
        ],
      },
    ],
    connections: [
      { targetSectionId: 'asset-register', targetLabel: 'Asset Register', relationship: 'Back to Register returns smoothly with your table filters preserved.' },
      { targetSectionId: 'job-costing-pos', targetLabel: 'Job Costing & POs', relationship: 'Every PO linked directly or via multi-asset cost split updates the Cost Breakdown Bar live.' },
      { targetSectionId: 'certificate-vault', targetLabel: 'Certificate Vault', relationship: 'Paperwork Vault reads and verifies directly against tenant compliance documents.' },
    ],
    tips: [
      'Even if 9 of 10 boilers are compliant and 1 has an expired CP15 certificate, the Group View highlights RED — risk is never averaged away.',
      'Timeline rows flag repeat faults (e.g. ↻ 3x in 30d) so managers spot failing plant ready for CapEx replacement.',
    ],
  },

  {
    id: 'ppm-schedule',
    number: '06',
    title: '52-Week PPM Schedule, SFG20 Criticality & Digital Checklists',
    shortTitle: 'PPM Schedule',
    category: 'Core Operations',
    viewId: 'ppm-schedule',
    roles: ['admin', 'manager', 'engineer', 'super_admin'],
    summary:
      'Plan, dispatch, and sign off planned preventative maintenance across a rolling 12-month / 52-week compliance matrix, calendar grid, contractor lanes, and Plant Timeline.',
    purpose:
      'Keeps every statutory (SFG20 Red), mandatory (Pink), optimal (Amber), and discretionary (Green) visit visible weeks ahead so nothing slips overdue.',
    keywords: [
      'ppm',
      'ppm schedule',
      '52 week',
      '12 month matrix',
      'sfg20',
      'statutory',
      'mandatory',
      'calendar',
      'complete ppm',
      'checklist',
      'pass fail',
      'sign off',
      'advance due date',
      'servicing company',
      'plant timeline',
      'brief email',
    ],
    screenshots: [
      {
        src: '/screenshots/ppm-visual-pipeline.png',
        title: 'SFG20 PPM Lifecycle Pipeline — Single & Grouped Assets (6 Stages)',
        caption:
          'Visualise every single asset and grouped plant PPM across 6 stages: Scheduled (SFG20) → Contractor Booked → RAMS & Gate OK → SFG20 Checklist → Cert to Vault → PO & Closed.',
        callouts: [
          { num: 1, label: '6-Stage Hero Stepper Card', detail: 'Highlights the active or blocked stage (such as RAMS Missing or Overdue Statutory PPM) with clickable group/asset and PO chips.' },
          { num: 2, label: 'Grouped Assets & Exception Filters', detail: 'Filter by All, Grouped Assets, Overdue, Due ≤14d, In-House, or Contractor with overdue items automatically sorted to the top.' },
          { num: 3, label: '1-Click Resolve, Upload Cert & Complete', detail: 'Trigger overdue sign-offs, upload certificates to the Vault, or open linked Purchase Orders straight from each swimlane row.' },
        ],
      },
      {
        src: '/screenshots/ppm-schedule.png',
        title: 'Rolling 12-Month / 52-Week PPM Schedule',
        caption:
          'View scheduled visits by month, servicing company, or Plant Timeline with SFG20 Red/Pink statutory highlights and visual progress steppers.',
        callouts: [
          { num: 1, label: 'View Mode Switcher', detail: 'Switch between Monthly Schedule, 52-Week Compliance Matrix, Calendar Grid, and Plant Timeline.' },
          { num: 2, label: 'SFG20 Criticality Badges', detail: 'Statutory (Red) and Mandatory (Pink) visits are prioritised ahead of Optimal/Discretionary work.' },
          { num: 3, label: 'One-Click Sign-Off & Brief', detail: 'Complete PPM checklists, email a contractor visit brief, or launch a PO straight from any scheduled visit.' },
        ],
      },
      {
        src: '/screenshots/ppm-checklist-modal.png',
        title: 'Digital PPM Completion & Multi-Asset Pass/Fail Sign-Off',
        caption:
          'Record completion date, engineer/contractor name, per-asset Pass / Fail / N/A results, upload the service certificate, and auto-advance the next due date.',
        callouts: [
          { num: 1, label: 'Per-Asset Pass / Fail / N/A', detail: 'Sign off an entire asset group in one visit while flagging any individual failed unit for a remedial job.' },
          { num: 2, label: 'Attach Certificate & Auto-Advance', detail: 'Uploading the PDF files it into Certificate Vault automatically and recalculates the next due date.' },
        ],
      },
    ],
    buttons: [
      {
        id: 'btn-ppm-view-modes',
        label: 'Monthly / 52-Week Matrix / Calendar / Plant Timeline',
        location: 'PPM Schedule Header Tabs',
        action: 'Switches between monthly servicing cards, the 52-week colour-coded compliance matrix, a day-by-day calendar, and the interactive Plant Timeline with clash borders.',
        connectsTo: ['Asset Register', 'Universal Visual Timeline'],
        roles: ['admin', 'manager', 'engineer'],
      },
      {
        id: 'btn-ppm-complete',
        label: 'Complete PPM / Sign Off',
        location: 'PPM Visit Card & Checklist Modal',
        action: 'Opens the digital sign-off drawer to log Pass/Fail/N/A results, attach the PDF service sheet, automatically file it in Certificate Vault, and roll forward the next due date.',
        connectsTo: ['Certificate Vault', 'Maintenance Audit Trail', 'Reactive & Callouts (on Fail)'],
        roles: ['admin', 'manager', 'engineer'],
      },
      {
        id: 'btn-ppm-raise-remedial',
        label: 'Raise Remedial Breakdown / Quote',
        location: 'PPM Checklist Modal (when Defect / Fail logged)',
        action: 'Creates a linked Reactive Breakdown or Contractor Callout referencing the originating ppmId and assetId so traceability stays intact.',
        connectsTo: ['Reactive & Callouts', 'Quotes & POs', 'Connected Hub'],
        roles: ['admin', 'manager', 'engineer'],
      },
      {
        id: 'btn-ppm-contractor-brief',
        label: 'Send Contractor Visit Brief / Magic Link',
        location: 'Servicing Company Group Header',
        action: 'Packages that contractor’s upcoming monthly assets into a shareable brief or zero-login Magic-Link Portal session.',
        connectsTo: ['Contractor Magic-Link Portal', 'Contractors & Suppliers'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-ppm-export-matrix',
        label: 'Export 52-Week Matrix / Schedule',
        location: 'PPM Schedule Toolbar & Data ▾ Menu',
        action: 'Downloads an Excel/CSV/PDF 12-month maintenance planner formatted for site noticeboards or contractor mobilisation.',
        connectsTo: ['Data Hub Exports'],
        roles: ['admin', 'manager'],
      },
    ],
    workflows: [
      {
        title: 'Complete a statutory PPM visit and handle a failed inspection item',
        outcome: 'Close the PPM, archive the service certificate, advance next due date, and automatically track the remedial repair.',
        steps: [
          'Open PPM Schedule, find the scheduled visit, and click Complete PPM.',
          'Mark each asset Pass, Fail, or N/A and attach the engineer’s PDF certificate.',
          'If any unit fails, tick "Raise Remedial Breakdown" — Estates CAFM automatically creates a linked Reactive job referencing the PPM and Asset.',
          'Click Save Completion to roll the next due date forward and log the audit entry.',
        ],
      },
    ],
    connections: [
      { targetSectionId: 'certificate-vault', targetLabel: 'Certificate Vault', relationship: 'Every PDF attached during PPM sign-off is stored and expiry-tracked automatically.' },
      { targetSectionId: 'reactive-callouts', targetLabel: 'Reactive & Callouts', relationship: 'Failed PPM checks spawn linked remedial jobs with full source-PPM traceability.' },
      { targetSectionId: 'contractors-portal', targetLabel: 'Contractors & Portal', relationship: 'Contractors can complete assigned PPMs and upload service reports directly via Magic Link.' },
    ],
    tips: [
      'Completed SFG20 compliance records cannot be hard-deleted (even by Admins) — they can only be voided/archived with a mandatory audit reason.',
      'Use the Plant Timeline view to spot overlapping contractor visits on the same asset or plant room before clashes happen.',
    ],
  },

  {
    id: 'reactive-callouts',
    number: '07',
    title: 'Reactive Maintenance, Contractor Callouts & Unified Dispatch Desk',
    shortTitle: 'Reactive & Callouts',
    category: 'Core Operations',
    viewId: 'reactive',
    roles: ['admin', 'manager', 'engineer', 'super_admin'],
    summary:
      'Manage both in-house reactive breakdowns and external specialist contractor callouts in one unified dispatch desk with Kanban/stage pipeline, dual SLA hairlines, engineer capacity cards, and 1-click escalation.',
    purpose:
      'Eliminates bouncing between separate helpdesk and contractor spreadsheets: triage incoming QR faults, dispatch in-house engineers with trade-match hints, or escalate to a specialist contractor with full cost and PO linkage.',
    keywords: [
      'reactive',
      'breakdown',
      'callout',
      'dispatch',
      'kanban',
      'sla',
      'triage',
      'assign engineer',
      'escalate to contractor',
      'on hold parts',
      'timer',
      'emergency',
      'urgent',
      'routine',
      'self assign',
      'open pool',
      'dispatch timeline',
      'visual job pipeline',
      '7 stage',
      'lifecycle pipeline',
      'next action',
      'resolve block',
      'fire watch',
    ],
    screenshots: [
      {
        src: '/screenshots/job-lifecycle-pipeline.png',
        title: 'Visual Job Lifecycle Pipeline — 7-Stage End-to-End Tracker',
        caption:
          'Default view inside Reactive & Callouts showing every in-house and contractor job across 7 connected operational, safety, and commercial stages (Reported QR → In-House Triage → Quotes → PO Approved → Gate & PTW → Cert & Vault → Invoiced & Paid).',
        callouts: [
          { num: 1, label: 'Expanded 7-Step Hero Stepper', detail: 'Click any job row below to load its full 7-stage progress bar at the top; click any numbered stage circle to jump straight to that Job, Quote, PO, Permit-to-Work, or Vault Certificate.' },
          { num: 2, label: 'Live Exception Highlights & Paperwork Badges', detail: 'Blocked at Gate (expired PLI) rows highlight in rose red and active 60-minute Hot Works Fire-Watch timers tick in amber, alongside live RAMS, PTW, CERT, and PO status.' },
          { num: 3, label: '1-Click Context-Aware Next Action', detail: 'Move any job forward directly from the row using Resolve Block, View PTW Permit, Approve Quote, Approve PO, Raise PO, or Sign Off Cert.' },
        ],
      },
      {
        src: '/screenshots/reactive-dispatch.png',
        title: 'Unified Reactive & Contractor Callouts Desk',
        caption:
          'Stage pipeline bar (New → Assigned → In Progress → On Hold / Parts → Completed), dual Triage/Fix SLA hairlines, and 1-click engineer assignment.',
        callouts: [
          { num: 1, label: 'Clickable Stage Pipeline', detail: 'Filter instantly by New, Assigned, In Progress, On Hold / Parts, or Completed Today.' },
          { num: 2, label: 'Dual SLA Hairlines', detail: '2px progress bars turn amber near SLA threshold and red on breach.' },
          { num: 3, label: 'Log Breakdown / Escalate', detail: 'Log new faults or escalate an in-house ticket to an external specialist contractor with one click.' },
        ],
      },
      {
        src: '/screenshots/unified-dispatch-desk.png',
        title: 'Engineer Capacity Cards & 1-Click Trade-Match Assignment',
        caption:
          'See each in-house engineer’s live workload bar and trade tags before assigning a job, with reviewing avatars preventing double-handling.',
        callouts: [
          { num: 1, label: 'Engineer Capacity Strip', detail: 'Shows live assigned job count and trade-match green dots for every engineer.' },
          { num: 2, label: 'Quick Assign Popover', detail: 'Reassign or dispatch directly from the job row without opening a separate modal.' },
        ],
      },
      {
        src: '/screenshots/unified-dispatch-timeline.png',
        title: 'Dispatch & Plant Timeline (People & Contractors vs Assets)',
        caption:
          'Interactive shift timeline (08:00–18:00) switchable across Day, Week, Month, Quarter, and Year with a live Today vertical divider.',
        callouts: [
          { num: 1, label: 'People vs Assets Toggle', detail: 'Inspect engineer shift availability or switch to plant rows to catch overlapping works.' },
          { num: 2, label: 'Clickable Job Bars', detail: 'Click any scheduled block to slide out its full job drawer and lifecycle strip.' },
        ],
      },
    ],
    buttons: [
      {
        id: 'btn-reactive-visual-pipeline',
        label: 'Visual Job Pipeline (7-Stage End-to-End Tracker)',
        location: 'Reactive & Callouts → Sub-Tab Bar (Leftmost Tab) & Sidebar Sub-Item',
        action: 'Displays the live 7-stage Hero Stepper and multi-row active swimlane table joining Reactive Jobs, Contractor Call-Outs, In-House Personal Jobs, Quotes, Purchase Orders, Reception Sign-In Gate visits, Permits-to-Work, and Compliance Vault documents.',
        connectsTo: ['Job Costing & POs', 'Permits & Sign-In Gate', 'SFG20 Document Vault', 'Asset Register'],
        roles: ['admin', 'manager', 'engineer'],
        targetView: 'reactive',
      },
      {
        id: 'btn-reactive-pipeline-next-action',
        label: 'Next Action (Resolve Block / View PTW / Approve PO / Sign Off Cert)',
        location: 'Visual Job Pipeline → Rightmost Column on Every Row',
        action: 'Executes the exact next operational, safety, or commercial step needed to unblock or advance the job without searching other modules.',
        connectsTo: ['Permits & Sign-In Gate', 'Quote Comparison', 'Purchase Order Approval', 'Document Vault'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-reactive-log-new',
        label: '+ Log Reactive Fault / Callout',
        location: 'Reactive & Callouts Header Right',
        action: 'Opens the fault intake drawer to record Building, Location, linked Asset, Urgency (Emergency/Urgent/Routine), Description, Photos, and either In-House Engineer or External Contractor.',
        connectsTo: ['Asset Register', 'Engineer Mobile PWA', 'Contractors & Suppliers'],
        roles: ['admin', 'manager', 'engineer'],
      },
      {
        id: 'btn-reactive-stage-pill',
        label: 'Stage Flow Pills (New / Assigned / In Progress / Hold / Completed)',
        location: 'Dispatch Stage Bar',
        action: 'Filters the active queue to that exact lifecycle stage with live counts.',
        connectsTo: ['Reactive Dispatch Table'],
        roles: ['admin', 'manager', 'engineer'],
      },
      {
        id: 'btn-reactive-assign',
        label: 'Assign / Reassign Engineer',
        location: 'Job Row Action & Job Drawer',
        action: 'Opens the trade-matched engineer popover showing live workload bars; assigning immediately pushes the job to that engineer’s mobile workbench.',
        connectsTo: ['Mobile Engineer PWA', 'Dispatch Timeline'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-reactive-escalate',
        label: 'Escalate to External Contractor',
        location: 'In-House Reactive Job Drawer',
        action: 'Converts or links an in-house fault to a specialist Contractor Callout (preserving original fault notes & asset link) and offers 1-click RFQ / PO creation.',
        connectsTo: ['Contractors & Suppliers', 'Quotes & POs', 'Connected Hub'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-reactive-raise-po',
        label: 'Raise PO / Request Quote',
        location: 'Job Drawer Lifecycle Strip (+ Link)',
        action: 'Opens the Purchase Order or RFQ Quote drawer pre-filled with the Asset, Building, Contractor, and Job Reference.',
        connectsTo: ['Job Costing & POs', 'Contractor Magic-Link Portal'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-reactive-claim-open',
        label: 'Claim Job (Open Pool)',
        location: 'Engineer Workspace (when allowEngineerSelfAssign is enabled)',
        action: 'Atomically locks a routine, trade-matched Open Pool job to the claiming engineer so two engineers cannot pick up the same ticket.',
        connectsTo: ['Engineer Execution Workspace', 'Audit Trail'],
        roles: ['engineer'],
      },
    ],
    workflows: [
      {
        title: 'Escalate an in-house breakdown to a specialist contractor and raise a PO',
        outcome: 'Full unbroken audit trail from occupant report → in-house inspection → contractor callout → Quote → PO → Certificate.',
        steps: [
          'Open the reactive job drawer from Reactive & Callouts and review the engineer’s site notes.',
          'Click Escalate to External Contractor, choose the trade-approved supplier, and confirm SLA priority.',
          'Click + Link PO in the top Lifecycle Chain strip to raise a Purchase Order or send an RFQ via Magic Link.',
          'Track RAMS, Certificate, PO, and Invoice completion automatically in Connected Hub → Paperwork Gate.',
        ],
      },
    ],
    connections: [
      { targetSectionId: 'engineer-mobile-pwa', targetLabel: 'Mobile Engineer PWA', relationship: 'Assigned jobs stream straight to engineers’ phones with live Start/Hold/Complete timers.' },
      { targetSectionId: 'job-costing-pos', targetLabel: 'Job Costing & POs', relationship: 'Quotes and POs attach directly via workOrderId/calloutId and roll spend back to the Asset.' },
      { targetSectionId: 'my-jobs-occupant', targetLabel: 'Occupant Portal', relationship: 'Zero-login QR fault submissions land directly in the New queue with duplicate-ticket protection.' },
    ],
    tips: [
      'Internal Notes and cost-centre remarks are stripped at the data layer before Standard Users ever view ticket updates.',
      'Admins can enable or disable controlled Engineer Self-Assign (routine, trade-matched jobs only — never Emergency/Statutory) in Users & Backups → Company Settings.',
    ],
  },

  {
    id: 'engineer-mobile-pwa',
    number: '08',
    title: 'Installable Mobile Engineer PWA, 6-Digit PIN & Offline Queue',
    shortTitle: 'Mobile Engineer PWA',
    category: 'Portals & Mobile',
    viewId: 'engineer-workspace',
    roles: ['engineer', 'admin', 'manager'],
    summary:
      'Thumb-friendly, installable mobile workbench (/?engineer=1) built for field engineers in basements and plant rooms — with 6-digit PIN login, Start/Pause/Complete timers, barcode/QR scanning, photo capture, and IndexedDB offline sync.',
    purpose:
      'Lets technicians execute assigned reactive jobs and PPMs in just a few taps with zero clutter, hiding billing, margins, and admin menus completely.',
    keywords: [
      'mobile',
      'pwa',
      'engineer',
      '6 digit pin',
      'pin login',
      'offline',
      'indexeddb',
      'pending sync',
      'start job',
      'pause',
      'complete job',
      'barcode scan',
      'camera',
      'plant room',
      'my shift',
    ],
    screenshots: [
      {
        src: '/screenshots/engineer-mobile.png',
        title: 'Standalone Mobile Engineer PWA (/?engineer=1)',
        caption:
          'High-contrast mobile cards with large Start / Pause / Complete controls, live timer, photo upload, and automatic Offline · Pending Sync badge.',
        callouts: [
          { num: 1, label: 'Offline & Pending Sync Badge', detail: 'When signal drops in a basement plant room, actions queue safely in IndexedDB and auto-sync on reconnect.' },
          { num: 2, label: 'Thumb-Friendly Execution Controls', detail: 'One-tap Start Job, Hold / Parts, Add Site Note, Photo Upload, and Complete Job.' },
          { num: 3, label: '6-Digit PIN Quick Sign-In', detail: 'Ideal for shared workshop tablets or field phones without remembering complex passwords.' },
        ],
      },
    ],
    buttons: [
      {
        id: 'btn-eng-start',
        label: 'Start Job',
        location: 'Mobile Job Card',
        action: 'Marks the job In Progress, starts the live elapsed time tracker, and notifies dispatch/occupant status steppers.',
        connectsTo: ['Reactive Dispatch Desk', 'Occupant Tracker (/track)', 'Offline Queue'],
        roles: ['engineer', 'admin', 'manager'],
      },
      {
        id: 'btn-eng-pause',
        label: 'Pause / Hold for Parts',
        location: 'Mobile Job Card',
        action: 'Pauses active work timer and records a reason (e.g. awaiting spares or site access) visible to managers on the dispatch desk.',
        connectsTo: ['Reactive Dispatch Desk', 'Offline Queue'],
        roles: ['engineer', 'admin', 'manager'],
      },
      {
        id: 'btn-eng-complete',
        label: 'Complete Job',
        location: 'Mobile Job Card',
        action: 'Captures resolution summary, optional before/after photos, and closes the job (triggering the occupant "Fixed / Still an issue" check).',
        connectsTo: ['Reactive Dispatch Desk', 'Asset History', 'Occupant Portal'],
        roles: ['engineer', 'admin', 'manager'],
      },
      {
        id: 'btn-eng-sync-now',
        label: 'Pending Sync (N) Badge',
        location: 'Sticky Mobile Header',
        action: 'Shows queued offline transitions stored in IndexedDB; flushes automatically when online or manually on tap.',
        connectsTo: ['Firestore Cloud Sync'],
        roles: ['engineer', 'admin', 'manager'],
      },
      {
        id: 'btn-eng-log-fault',
        label: '+ Log Site Fault',
        location: 'Engineer Workspace Navigation',
        action: 'Allows engineers to log newly spotted defects while walking a building directly against the nearest asset.',
        connectsTo: ['Reactive & Callouts', 'Asset Register'],
        roles: ['engineer', 'admin', 'manager'],
      },
    ],
    workflows: [
      {
        title: 'Complete a repair in a zero-signal basement plant room',
        outcome: 'Job timestamps and completion notes sync reliably once back in reception.',
        steps: [
          'Open the installed Estates CAFM app (or /?engineer=1) and sign in with your 6-digit PIN.',
          'Tap Start Job when arriving at the plant room — if offline, the header shows "Offline · Pending Sync (1)".',
          'Add completion notes and tap Complete Job; as soon as mobile data or Wi-Fi returns, the queue auto-flushes to Firestore.',
        ],
      },
    ],
    connections: [
      { targetSectionId: 'reactive-callouts', targetLabel: 'Reactive & Callouts', relationship: 'Live status transitions sync bi-directionally with the office dispatch desk.' },
      { targetSectionId: 'asset-register', targetLabel: 'Asset Register', relationship: 'Engineers can tap any asset code to read OEM specs, RAMS, and history (without commercial costs).' },
    ],
    tips: [
      'Engineers can install Estates CAFM to their iOS or Android home screen via "Add to Home Screen" for a native full-screen PWA experience.',
      'Billing, quote comparisons, margin data, and admin settings are strictly hidden from Engineer accounts.',
    ],
  },

  {
    id: 'certificate-vault',
    number: '09',
    title: 'Compliance Certificate Vault & Tamper-Evident Audit Bundles',
    shortTitle: 'Certificate Vault',
    category: 'Compliance & Finance',
    viewId: 'document-vault',
    roles: ['admin', 'manager', 'super_admin'],
    summary:
      'Centralised UK statutory evidence vault tracking CP15/CP12 Gas Safety, EICR Fixed Wire, BS 5839 Fire Alarms, L8 Legionella, LOLER, F-Gas, PAT, RAMS, and Contractor Insurance with automated 30-day expiry alerts.',
    purpose:
      'Ends frantic folder hunting before HSE, Ofsted, CQC, or insurer audits by keeping every certificate linked to its exact asset, building, and contractor with 1-click Audit Bundle export.',
    keywords: [
      'certificate vault',
      'document vault',
      'statutory',
      'cp12',
      'cp15',
      'eicr',
      'loler',
      'l8',
      'legionella',
      'bs 5839',
      'fire alarm',
      'f-gas',
      'pat',
      'rams',
      'insurance',
      'expiry alert',
      '30 day',
      'audit bundle',
      'upload certificate',
    ],
    screenshots: [
      {
        src: '/screenshots/compliance-vault-pipeline.png',
        title: 'Statutory Compliance Vault Pipeline — Single & Grouped Certificates (5 Stages)',
        caption:
          'Track every legal certificate visually from Statutory Rule Active and 60d Reminder through Certificate Uploaded, Expiry Gate countdown, and SHA-256 Verified & Sealed.',
        callouts: [
          { num: 1, label: '5-Stage Compliance Stepper', detail: 'Inspect exact expiry countdowns (e.g. Expired 12d ago or 18d Left) and verification status for single and grouped asset certificates.' },
          { num: 2, label: 'Expired, Expiring & Grouped Filters', detail: 'Filter immediately by Expired, Expiring ≤30d, Grouped Assets, Awaiting Verify, or Verified with CSV export.' },
          { num: 3, label: '1-Click Upload Renewed PDF & Verify', detail: 'Launch a pre-filled renewal upload modal or verify and SHA-256 seal certificates directly from each pipeline row.' },
        ],
      },
      {
        src: '/screenshots/certificate-vault.png',
        title: 'SFG20 Compliance Folder Explorer — 10 Statutory & Operational Folders',
        caption:
          'Browse all compliance files organised by SFG20 Discipline, Building / Site, or Document Type—with plain-English guidance on what belongs in each folder, SFG20 Red Coverage %, and 1-click Download All (.zip).',
        callouts: [
          { num: 1, label: '4 SFG20 Executive KPI Cards', detail: 'Track SFG20 Red Statutory Coverage %, Missing Legal Certs, Expiring renewals (30/60/90d), and Total Files & Size.' },
          { num: 2, label: 'Statutory Upload Reminders Banner', detail: 'Highlights missing, expired, and soon-to-expire legal certificates synced live to Home Morning Triage and Action Inbox.' },
          { num: 3, label: 'Smart Folder Cards + ZIP Export', detail: 'Switch between SFG20 Discipline, Building / Site, and Document Type folders with 1-click ZIP downloads and pre-tagged Upload.' },
        ],
      },
      {
        src: '/screenshots/vault-folder-inspector.png',
        title: 'Split Folder Inspector — Persistent Tree, Drag-and-Drop & 1-Click Downloads',
        caption:
          'Open any SFG20 folder to browse files beside a persistent folder tree, drag-and-drop PDFs directly into the folder, view folder-level legal gaps, and preview or download every file or folder .zip.',
        callouts: [
          { num: 1, label: 'Left Vault Folders Tree', detail: 'Jump rapidly between all 10 SFG20 folders with live file counts and red/amber compliance exception dots.' },
          { num: 2, label: 'Inline Drag-and-Drop Zone', detail: 'Drop any PDF or photo directly into the folder to auto-fill category, UK statutory standard, and building.' },
          { num: 3, label: 'Preview, Download & Folder .zip', detail: 'Every file is 100% downloadable in 1 click, alongside structured folder .zip bundles with an SFG20 CSV audit index.' },
        ],
      },
      {
        src: '/screenshots/vault-legal-reminders.png',
        title: 'SFG20 Legal Paperwork Reminders & Compliance Gap Tracker',
        caption:
          'Automatically cross-checks all SFG20 Red (Statutory) & Pink (Mandatory) assets, regimes, certificates, and contractor insurance against a configurable 30d / 60d / 90d renewal window.',
        callouts: [
          { num: 1, label: 'Configurable 30d / 60d / 90d Window', detail: 'Choose your company renewal warning threshold and filter by Missing Cert, Expired, Expiring, or SFG20 Red Only.' },
          { num: 2, label: 'Upload Certificate & Chase Contractor', detail: 'Pre-fill the Upload Drawer with the exact Asset & UK Standard, or send a zero-login Magic Link to the assigned contractor.' },
          { num: 3, label: 'Export Legal Gap Report (PDF)', detail: 'Download a landscape A4 audit PDF detailing every statutory gap and UK legislation citation for governors or HSE inspections.' },
        ],
      },
      {
        src: '/screenshots/vault-all-files.png',
        title: 'Searchable All Files Register — Plain-English Summaries & Instant Downloads',
        caption:
          'Filter across Document Types, Expiry States, and Buildings with clickable SFG20 Folder chips, linked Asset/Contractor passports, and 1-click Preview & Download on every row.',
        callouts: [
          { num: 1, label: 'Document & What It Is', detail: 'Plain-English description of every certificate or report alongside its certificate reference number.' },
          { num: 2, label: 'SFG20 Folder & Linked Record Chips', detail: 'Click any SFG20 folder chip to inspect that folder, or click the Asset/Contractor chip to open its passport.' },
          { num: 3, label: '100% Downloadable Actions', detail: 'Preview, Download, or Delete directly from the register without dead links.' },
        ],
      },
      {
        src: '/screenshots/unified-compliance-bundles.png',
        title: 'Compliance Audit Bundle Builder',
        caption:
          'Assemble inspector-ready compliance packs scoped by Building, Asset Group, SFG20 Criticality, or Contractor with live item previews.',
        callouts: [
          { num: 1, label: 'Live Scope Preview', detail: 'Shows exact counts of assets, PPM completions, and statutory certificates included before export.' },
          { num: 2, label: 'One-Click Export', detail: 'Downloads a structured tamper-evident audit pack for governors, insurers, or regulators.' },
        ],
      },
    ],
    buttons: [
      {
        id: 'btn-vault-upload',
        label: '+ Upload Certificate / Document',
        location: 'Certificate Vault Header',
        action: 'Uploads a PDF or image to tenant-isolated cloud storage, tagging Category, Certificate Type, Expiry Date, Building, Linked Asset, and Linked Contractor.',
        connectsTo: ['Asset 360° Paperwork Vault', 'Connected Hub Paperwork Gate', 'Board Presentations'],
        roles: ['admin', 'manager', 'engineer'],
      },
      {
        id: 'btn-vault-filter-status',
        label: 'Status Filter (All / Valid / Expiring ≤30d / Expired)',
        location: 'Certificate Vault Filter Strip',
        action: 'Isolates expiring or expired statutory documents requiring immediate contractor follow-up.',
        connectsTo: ['Certificate Vault Table'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-vault-verify',
        label: 'Verify Document',
        location: 'Document Row Action',
        action: 'Stamps the certificate with verifiedBy and verifiedAt in the audit log, confirming an Estates Manager has inspected it.',
        connectsTo: ['Company Change Log', 'Asset 360° Vault'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-vault-bundle',
        label: 'Build Compliance Audit Bundle',
        location: 'Certificate Vault & Data Hub',
        action: 'Opens the Compliance Bundle Builder to export scoped statutory records, PPM logs, and certificate indexes.',
        connectsTo: ['Data Hub', 'Asset 360°'],
        roles: ['admin', 'manager'],
      },
    ],
    workflows: [
      {
        title: 'Clear expiring certificates ahead of a compliance audit',
        outcome: '100% in-date statutory coverage across all buildings.',
        steps: [
          'Open Certificate Vault via More ▾ and click the Expiring ≤30d (amber) or Expired (red) filter pill.',
          'Click the linked Contractor chip to send a Magic Link requesting the renewed certificate upload.',
          'Once uploaded, review the PDF, click Verify, and watch your Board Presentations Certificate Vault score update to 100%.',
        ],
      },
    ],
    connections: [
      { targetSectionId: 'board-presentations', targetLabel: 'Board Presentations', relationship: 'Slide 4 (Certificate Vault Assurance) compiles live category coverage and urgent renewals.' },
      { targetSectionId: 'contractors-portal', targetLabel: 'Contractor Portal', relationship: 'Certificates uploaded by contractors flow into the Review Queue and then into the Vault.' },
      { targetSectionId: 'connected-hub', targetLabel: 'Connected Hub', relationship: 'Verified RAMS and Certificates automatically mark [RAMS] and [CERT] gates complete.' },
    ],
    tips: [
      'Every uploaded file is strictly isolated under your company’s Firebase Storage path — other organisations can never access your certificates.',
      'Closed statutory compliance records follow the Void/Archive audit rule and cannot be silently hard-deleted.',
    ],
  },

  {
    id: 'job-costing-pos',
    number: '10',
    title: 'Job Costing, Quote Comparison, Multi-Asset POs & 3-Way Match',
    shortTitle: 'Job Costing & POs',
    category: 'Compliance & Finance',
    viewId: 'job-costing',
    roles: ['admin', 'manager', 'super_admin'],
    summary:
      'Complete commercial control: compare competing contractor quotes side-by-side, convert winning quotes to Purchase Orders in 1 click, split one PO across multiple assets, track Cost Code budgets, and enforce 3-way match (Quote vs PO vs Invoice).',
    purpose:
      'Gives Estates Managers and Finance teams total spend visibility down to individual assets while protecting internal margins and supplier quotes with strict Customer Visibility controls.',
    keywords: [
      'job costing',
      'purchase order',
      'po',
      'quote',
      'quote comparison',
      'convert quote to po',
      'multi asset split',
      'cost split',
      'cost code',
      'budget',
      'invoice',
      '3-way match',
      'variance',
      'customer visibility',
      'client view',
      'approve po',
      'ledger',
    ],
    screenshots: [
      {
        src: '/screenshots/commercial-po-pipeline.png',
        title: 'Commercial, Quote & PO Pipeline — Single & Multi-Asset Splits (6 Stages)',
        caption:
          'Track every Quote and Purchase Order across Job & Asset Linked → Quotes Compared → PO Approved → Verified On Site → 3-Way Match → Paid & Synced, with grouped multi-asset cost splits and variance alerts.',
        callouts: [
          { num: 1, label: '6-Stage Commercial Hero Stepper', detail: 'Shows linked asset or grouped plant network, cost code, PO total, and live approval or 3-way match status.' },
          { num: 2, label: 'Variance & Grouped Split Filters', detail: 'Filter by Quotes, PO Approval, Variance Alerts (e.g. +£156 vs Quote), Grouped / Multi-Asset Splits, or Ready to Pay.' },
          { num: 3, label: '1-Click Approve PO, Review Variance & Convert', detail: 'Approve Purchase Orders, inspect invoice variances, or convert winning quotes into POs in a single click.' },
        ],
      },
      {
        src: '/screenshots/job-costing-pos.png',
        title: 'Job Costing & Purchase Orders Workspace',
        caption:
          'Manage Draft, Pending Approval, Approved, Invoiced, and Paid Purchase Orders alongside real-time Cost Code budget utilisation bars.',
        callouts: [
          { num: 1, label: 'Raise New PO / Compare Quotes', detail: 'Create a Purchase Order directly or compare multi-bid contractor quotes before awarding.' },
          { num: 2, label: 'Cost Code Utilisation Bars', detail: 'Automatically turn amber at ≥85% and red at >100% of annual budget.' },
          { num: 3, label: '3-Way Match Variance Indicator', detail: 'Flags any gap between Quoted, PO Approved, and Final Invoiced amounts.' },
        ],
      },
      {
        src: '/screenshots/visual-map-quote-comparison.png',
        title: 'Side-by-Side Contractor Quote Comparison Matrix & Client Toggle',
        caption:
          'Compare Total Ex VAT, VAT, Lead Time, Labour vs Parts split, Warranty, RAMS PDF badges, and Contractor Compliance dots before converting to a PO.',
        callouts: [
          { num: 1, label: 'Lifecycle Chain Strip', detail: 'Clickable breadcrumb: Asset → Breakdown / PPM → Quotes → PO.' },
          { num: 2, label: 'Customer Visibility Toggle', detail: 'Switch to client-facing view to hide internal margins, cost-centre notes, and raw competitor bids.' },
          { num: 3, label: 'Convert Quote to PO', detail: 'Snapshots the winning quote lines into a formal Purchase Order and locks superseded bids.' },
        ],
      },
      {
        src: '/screenshots/po-multi-asset-cost-split.png',
        title: 'Multi-Asset Purchase Order Cost Split',
        caption:
          'Allocate a single contractor Purchase Order across multiple assets (Equal Split, % Allocation, or Exact GBP) so every asset’s TCO stays accurate.',
        callouts: [
          { num: 1, label: 'Covered Assets Picker', detail: 'Attach one or many assets (or an entire Asset Group) to a single PO.' },
          { num: 2, label: 'Live Allocation Balance', detail: 'Ensures split percentages equal 100% before saving so Asset 360° spend totals reconcile to the penny.' },
        ],
      },
      {
        src: '/screenshots/connection-map-po-hub.png',
        title: 'Visual Connection Map (PO Hub)',
        caption:
          'Inspect exactly which Assets, Breakdowns, PPMs, Quotes, and Contractor a Purchase Order links to in one glance.',
        callouts: [
          { num: 1, label: 'PO Financial Hub', detail: 'Displays Approved PO value, Invoiced variance, and Cost Code.' },
          { num: 2, label: 'Connected Spoke Cards', detail: 'Click any connected Asset or Contractor to push its drawer onto your stack.' },
        ],
      },
    ],
    buttons: [
      {
        id: 'btn-po-create',
        label: '+ Raise Purchase Order',
        location: 'Job Costing & POs Header',
        action: 'Opens the Purchase Order drawer to build line items (Labour, Parts, Callout, VAT), assign Cost Code, link Assets/Job, and submit for approval.',
        connectsTo: ['Cost Code Budgets', 'Asset 360° Cost Bar', 'Connected Hub'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-po-compare-quotes',
        label: 'Compare Quotes / Award',
        location: 'Quotes Tab & Job Drawer',
        action: 'Opens the Side-by-Side Quote Comparison Matrix with RAMS badges, contractor compliance dots, Request Revision, and 1-click Convert Quote to PO.',
        connectsTo: ['Contractor Portal', 'Purchase Orders', 'Audit Trail'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-po-customer-toggle',
        label: 'Customer Visibility Toggle',
        location: 'Quote / PO Drawer Header',
        action: 'Toggles client-facing commercial mode, hiding internal notes, labour-rate margins, and raw competitor bids for safe client review or export.',
        connectsTo: ['Customer Commercial View', 'PDF/CSV Export'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-po-approve',
        label: 'Approve PO',
        location: 'PO Drawer Footer',
        action: 'Approves a pending Purchase Order (requires Admin/Manager or canApprovePOs sub-role flag), locking the commitment against the Cost Code budget and logging to the audit trail.',
        connectsTo: ['Board Presentations Financial Slide', 'Company Change Log'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-po-multi-split',
        label: 'Multi-Asset Cost Split',
        location: 'Purchase Order Editor',
        action: 'Distributes one PO total across multiple linked assets by equal share, percentage, or exact GBP so Asset 360° TCO stays exact.',
        connectsTo: ['Asset 360° Cost Breakdown', 'Visual Connection Map'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-po-manage-budgets',
        label: 'Manage Cost Codes & Budgets',
        location: 'Job Costing & POs Sub-Tab',
        action: 'Create and edit annual estate cost codes (e.g. 6100 Statutory PPM, 6200 Reactive Repairs, 6600 CapEx) tracked across the dashboard and Board Packs.',
        connectsTo: ['Board Presentations', 'Job Costing Ledger'],
        roles: ['admin', 'manager'],
      },
    ],
    workflows: [
      {
        title: 'Compare 2–3 contractor quotes and convert the winner into a PO',
        outcome: 'Transparent best-value award with automatic variance tracking and contractor notification.',
        steps: [
          'Open Job Costing & POs → Quotes (or click Quotes in a Reactive Job’s Lifecycle Chain).',
          'Review Total Inc VAT, Lead Time, Warranty, RAMS PDF badge, and Contractor Compliance dots side-by-side.',
          'Select the preferred bid (or click Request Revision to ask for v2 pricing) and click Convert Quote to PO.',
          'Assign the Cost Code and Multi-Asset Cost Split, then click Approve PO.',
        ],
      },
    ],
    connections: [
      { targetSectionId: 'contractors-portal', targetLabel: 'Contractor Portal', relationship: 'Contractors submit versioned quotes (v1, v2) and final invoices straight through their Magic Link.' },
      { targetSectionId: 'asset-360', targetLabel: 'Asset 360°', relationship: 'Approved and invoiced PO splits feed every asset’s YTD and Lifetime Spend bar.' },
      { targetSectionId: 'board-presentations', targetLabel: 'Board Presentations', relationship: 'Cost code utilisation, monthly/annual PO spend, and 3-way match variance populate Slide 6.' },
    ],
    tips: [
      'Approved POs cannot be hard-deleted — use Void / Archive with a reason so financial governance remains audit-proof.',
      'Users with the optional isReadOnlyClientApprover flag can review and approve client-facing quotes/POs while internal margins remain stripped at the query layer.',
    ],
  },

  {
    id: 'contractors-portal',
    number: '11',
    title: 'Contractors Directory, Contract Tracking & Zero-Login Magic-Link Portal',
    shortTitle: 'Contractors & Portal',
    category: 'Portals & Mobile',
    viewId: 'contractors',
    roles: ['admin', 'manager', 'super_admin'],
    summary:
      'Manage approved servicing vendors, track contract start/end dates with expiry warnings, inspect unified callout history & PO spend, and issue zero-login Magic Links for contractors to submit quotes, RAMS, certificates, and invoices.',
    purpose:
      'Removes endless contractor email chains by giving external engineers a clean, scoped, token-secured web portal while automatically enforcing insurance/accreditation expiry gates.',
    keywords: [
      'contractors',
      'suppliers',
      'contract expiry',
      'renew contract',
      'callout history',
      'magic link',
      'contractor portal',
      'share link',
      'review queue',
      'gas safe',
      'f-gas',
      'insurance',
      'accreditations',
      'submit quote',
      'submit invoice',
      '24/7 hotline',
    ],
    screenshots: [
      {
        src: '/screenshots/contractors-directory.png',
        title: 'Contractors & Suppliers Directory with Contract Status',
        caption:
          'Searchable supplier list displaying Trade, 24/7 SLA Contact, Contract Period (Start → End), and exception-only Expiring Soon / Expired pills.',
        callouts: [
          { num: 1, label: 'Contracts Expiring / Expired Filter', detail: 'One-click filter pill surfacing contracts needing renewal within 30 days.' },
          { num: 2, label: 'Share Magic Link & Review Queue', detail: 'Generate scoped contractor portal links or approve incoming contractor submissions.' },
        ],
      },
      {
        src: '/screenshots/unified-contractor-profile.png',
        title: 'Contractor Profile Drawer — Contracts, History Timeline & Spend',
        caption:
          '3 summary KPIs (YTD PO Spend, On-Time SLA, Active Jobs), Contract Summary Card, unified Callout History across Assets/Breakdowns/PPMs, and Compliance Accreditations.',
        callouts: [
          { num: 1, label: 'Contract Summary & Renew', detail: 'Shows days remaining/overdue and lets admins add renewal contracts without overwriting history.' },
          { num: 2, label: 'Unified Callout History', detail: 'Filterable feed across Assets, Breakdowns, and PPMs — click any row to push its record onto the drawer stack.' },
          { num: 3, label: 'Accreditation Expiry Gates', detail: 'Flags amber warnings if Gas Safe, F-Gas, or Public Liability Insurance expires before a scheduled visit.' },
        ],
      },
      {
        src: '/screenshots/contractor-share-link-modal.png',
        title: 'Generate Zero-Login Contractor Magic Link',
        caption:
          'Issue an expiring, scoped portal link for a specific contractor with optional scope restrictions and 1-click Copy / Email handover.',
        callouts: [
          { num: 1, label: 'Scoped Token Permissions', detail: 'Contractor sees only their own assigned jobs, RFQs, and uploads — never other suppliers’ data.' },
          { num: 2, label: 'Preview Portal Live', detail: 'Click Preview to see the exact view the contractor will experience before sending.' },
        ],
      },
      {
        src: '/screenshots/contractor-portal-public.png',
        title: 'External Contractor Portal (Zero-Login View)',
        caption:
          'Contractors view job briefs, site rules, submit versioned line-item quotes (v1/v2), upload RAMS/certificates, and submit invoices against approved POs.',
        callouts: [
          { num: 1, label: 'Compliance Expiry Banner', detail: 'Reminds contractors to upload renewed insurance or Gas Safe certificates directly.' },
          { num: 2, label: 'Quote & Invoice Submission', detail: 'Once a quote is awarded or superseded, edits lock automatically to protect commercial integrity.' },
        ],
      },
      {
        src: '/screenshots/contractor-review-queue.png',
        title: 'Admin Contractor Submission Review Queue',
        caption:
          'Inspect incoming contractor completions, certificates, quotes, and invoices in one inbox and approve or request revisions in one click.',
        callouts: [
          { num: 1, label: 'Approve & File to Vault', detail: 'Approving a submission automatically files its certificate into Certificate Vault and updates the linked job/PPM.' },
        ],
      },
    ],
    buttons: [
      {
        id: 'btn-con-add',
        label: '+ Add Contractor',
        location: 'Contractors Directory Header',
        action: 'Creates a new supplier record with Trade Category, 24/7 Emergency Phone, Email, SLA hours, Contract Dates, and Insurance/Accreditation details.',
        connectsTo: ['Asset Register', 'PPM Schedule', 'Emergency Directory'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-con-expiring-filter',
        label: 'Contracts Expiring Soon / Expired',
        location: 'Contractors Filter Bar',
        action: 'Filters the directory to suppliers whose primary contract is within 30 days of expiry or already expired.',
        connectsTo: ['Contract Renewal Editor'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-con-renew-contract',
        label: 'Edit / Renew Contract',
        location: 'Contractor Profile Drawer → Contract Card',
        action: 'Adds a renewal contract or updates Start/End dates and Notice Period while preserving historical contract records and logging to the audit trail.',
        connectsTo: ['Company Change Log', 'Contractor Profile'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-con-magic-link',
        label: 'Share Magic Link',
        location: 'Contractor Row & Profile Drawer',
        action: 'Creates a zero-login, token-authenticated portal URL scoped strictly to that contractor’s jobs, RFQs, and POs.',
        connectsTo: ['External Contractor Portal', 'Review Queue'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-con-review-queue',
        label: 'Contractor Review Queue',
        location: 'Contractors Header & Notification Badge',
        action: 'Opens the approval inbox for contractor-submitted quotes, RAMS, completion certificates, and invoices.',
        connectsTo: ['Certificate Vault', 'Job Costing & POs', 'PPM Schedule'],
        roles: ['admin', 'manager'],
      },
    ],
    workflows: [
      {
        title: 'Invite a contractor to quote and upload RAMS without creating a user login',
        outcome: 'Contractor submits an itemised quote + RAMS PDF straight into your Quote Comparison Matrix.',
        steps: [
          'Open Contractors & Suppliers and click Share Magic Link on the contractor’s row.',
          'Copy or email the secure link to the contractor (they need no account or password).',
          'Once submitted, open Contractor Review Queue (or Job Costing → Quotes) to review, compare, and convert the quote into a PO.',
        ],
      },
    ],
    connections: [
      { targetSectionId: 'job-costing-pos', targetLabel: 'Job Costing & POs', relationship: 'Quotes and invoices submitted on the portal link directly into POs and 3-way matching.' },
      { targetSectionId: 'certificate-vault', targetLabel: 'Certificate Vault', relationship: 'Approved contractor RAMS, Gas Safe, and service certificates populate the Vault automatically.' },
      { targetSectionId: 'ppm-schedule', targetLabel: 'PPM Schedule', relationship: 'Assigned servicing companies link directly to monthly PPM visits and plant timelines.' },
    ],
    tips: [
      'Invalid date ranges (End Date earlier than Start Date) are blocked automatically with inline validation; contracts without an end date display "No end date set".',
      'Contractors never see competing quotes, internal notes, or other tenants’ data through their Magic Link.',
    ],
  },

  {
    id: 'board-presentations',
    number: '12',
    title: 'Board Presentations Studio — Monthly & Yearly (Annual) Decks',
    shortTitle: 'Board Presentations',
    category: 'Governance & Administration',
    viewId: 'board-presentations',
    roles: ['admin', 'manager', 'super_admin'],
    summary:
      'Dedicated full-page executive studio for Estates Managers and Admins to compile, present live in full-screen 16:9, or export as a landscape PDF for Monthly Governor/Trustee meetings and Yearly (Annual) estate reviews.',
    purpose:
      'Eliminates hours of manual PowerPoint copy-pasting every month and year by compiling live RAG status, per-building scorecards, SFG20 compliance, Certificate Vault coverage, 12-month Jan–Dec trends, and PO budgets automatically.',
    keywords: [
      'board presentations',
      'board pack',
      'governor',
      'trustees',
      'monthly',
      'yearly',
      'annual',
      'annual review',
      'period switcher',
      '12 month chart',
      'live deck',
      'presentation',
      'present',
      '16:9 pdf',
      'download pdf',
      'executive commentary',
      'decisions',
    ],
    screenshots: [
      {
        src: '/screenshots/board-presentations-annual-studio.png',
        title: 'Board Compliance Pack Studio — Monthly / Yearly (Annual) Manager Section',
        caption:
          'Full-page 2-column Manager workspace with Monthly vs Yearly (Annual) cadence switcher, Live Board Assurance preview, 12-Month Trajectory chart, and quick-jump Live Deck Outline.',
        callouts: [
          { num: 1, label: 'Monthly / Yearly (Annual) Switcher', detail: 'Flip instantly between a single Reporting Month and a Full-Year (Jan–Dec) Annual Review with independent saved drafts.' },
          { num: 2, label: 'Live Board Assurance & 12-Month Trajectory', detail: 'Previews overall RAG status, 4 headline KPIs, and full-year Jan–Dec spend & reactive demand bars.' },
          { num: 3, label: 'Present Live Deck & Download PDF', detail: 'Launch the full-screen 7-slide interactive presenter or download a crisp 16:9 landscape PDF.' },
        ],
      },
      {
        src: '/screenshots/board-pack-presentation.png',
        title: 'Full-Screen Live Presentation Deck (16:9 Executive Stage)',
        caption:
          'Present straight from Estates CAFM in board meetings using keyboard navigation (← / →, G for slide grid, F for fullscreen, Esc to exit).',
        callouts: [
          { num: 1, label: 'Presenter Header Dock', detail: 'Jump via Slides Grid (G), Configure, Export PDF, Fullscreen (F), or Exit.' },
          { num: 2, label: 'Annual 12-Month Charts', detail: 'In Yearly (Annual) mode, Slides 5 and 6 automatically embed 12-month Jan–Dec Reactive Volume and PO Expenditure bar charts.' },
        ],
      },
      {
        src: '/screenshots/board-pack-buildings.png',
        title: 'Slide 2 — Estate Compliance & Building Health Scorecards',
        caption:
          'Per-building compliance rings, overdue statutory counts, open faults, and certificate alerts colour-coded by Board RAG.',
        callouts: [
          { num: 1, label: 'Worst-First Ordering', detail: 'RED and AMBER buildings surface first so governors immediately focus on priority estates.' },
        ],
      },
    ],
    buttons: [
      {
        id: 'btn-board-cadence-toggle',
        label: 'Monthly | Yearly (Annual) Switcher',
        location: 'Section 1: Reporting Period Card',
        action: 'Switches between Monthly reporting (last 12 months) and Yearly (Annual) full-year review (Jan–Dec), automatically updating presets, commentary, 12-month charts, and PDF filename.',
        connectsTo: ['Live 7-Slide Deck', '16:9 PDF Export', 'Per-Period Draft Store'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-board-present',
        label: 'Present Live Deck (7 Slides)',
        location: 'Studio Header Right & Quick-Jump Slide Outline',
        action: 'Launches the full-screen interactive executive presentation inside the browser with keyboard controls (Arrow keys, G, F, Esc).',
        connectsTo: ['Full-Screen Presenter Stage', 'Company Change Log'],
        roles: ['admin', 'manager'],
        shortcut: '←/→, G, F, Esc',
      },
      {
        id: 'btn-board-pdf',
        label: 'Download Monthly / Annual PDF',
        location: 'Studio Header Right & Presenter Header',
        action: 'Generates a print-ready 16:9 landscape PDF containing all selected slides, 12-month Annual summary tables, auto-surfaced risks, and formal Chair Sign-Off block.',
        connectsTo: ['PDF Export Engine', 'Company Change Log'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-board-slide-toggle',
        label: 'Include / Exclude Slide Toggles (1–7)',
        location: 'Section 2: Presentation Slides Included',
        action: 'Customises which of the 7 executive slides appear in your deck and PDF while preserving canonical ordering.',
        connectsTo: ['Live Deck Outline', 'PDF Export'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-board-refresh-narrative',
        label: 'Refresh from Live Data',
        location: 'Section 3: Director’s Commentary & Board Decisions',
        action: 'Re-generates the executive narrative and governor decision list directly from the latest live estate metrics.',
        connectsTo: ['Live Estate Metrics'],
        roles: ['admin', 'manager'],
      },
    ],
    workflows: [
      {
        title: 'Prepare and present an Annual Estates Review for Governors',
        outcome: 'Full 12-month compliance & expenditure deck ready to present live and distribute as a PDF in 2 minutes.',
        steps: [
          'Click Board Presentations (orange pill) in the main top navigation bar.',
          'Switch Reporting Cadence to Yearly (Annual) and pick the target year (e.g. 2026 Annual Review).',
          'Review or tailor the auto-drafted Director’s Commentary and add any CapEx decisions requested on Slide 7.',
          'Click Download Annual PDF to email governors beforehand, then click Present Live Deck in the meeting room.',
        ],
      },
    ],
    connections: [
      { targetSectionId: 'ppm-schedule', targetLabel: 'PPM Schedule', relationship: 'Slide 3 pulls live SFG20 compliance %, overdue statutory plant, and 30-day lookahead.' },
      { targetSectionId: 'certificate-vault', targetLabel: 'Certificate Vault', relationship: 'Slide 4 pulls statutory certificate coverage and urgent renewals.' },
      { targetSectionId: 'reactive-callouts', targetLabel: 'Reactive & Callouts', relationship: 'Slide 5 aggregates Monthly or 12-Month Jan–Dec fault volume and open urgent work.' },
      { targetSectionId: 'job-costing-pos', targetLabel: 'Job Costing & POs', relationship: 'Slide 6 reports Cost Code budgets, 12-month PO expenditure, and 3-way match variance.' },
    ],
    tips: [
      'Monthly drafts (e.g. 2026-12) and Annual drafts (e.g. annual-2026) save independently per company so switching modes never overwrites your commentary.',
      'Accessible to Estates Managers, Company Admins, and Super Admins; hidden completely from Engineers and Standard Users.',
    ],
  },

  {
    id: 'audit-risk',
    number: '13',
    title: 'Maintenance Audit Trail & Estate Risk Intelligence',
    shortTitle: 'Audit Trail & Risk',
    category: 'Compliance & Finance',
    viewId: 'risk-intelligence',
    roles: ['admin', 'manager', 'super_admin'],
    summary:
      'Spot repeat-failing "problem assets" ranked across PPM logs, reactive breakdowns, and contractor callouts, alongside BSRIA criticality matrices and quarterly risk trends.',
    purpose:
      'Turns historical maintenance records into clear CapEx replacement business cases and early warning signals before critical plant fails.',
    keywords: [
      'audit trail',
      'problem assets',
      'repeat failure',
      'risk intelligence',
      'bsria',
      'heatmap',
      'quarterly trend',
      'compliance matrix',
      'capex',
      'failure ranking',
    ],
    screenshots: [
      {
        src: '/screenshots/audit-trail.png',
        title: 'Maintenance & Callout Audit Trail — Problem-Asset Ranking',
        caption:
          'Ranks assets by combined reactive breakdowns, contractor callouts, and PPM defects so managers immediately see which units consume disproportionate spend.',
        callouts: [
          { num: 1, label: 'Problem Asset Ranking', detail: 'Click any ranked asset row to open its full Asset 360° or Passport history.' },
          { num: 2, label: 'Export Audit Trail PDF', detail: 'Generate a clean PDF evidence trail for CapEx committees or warranty claims.' },
        ],
      },
      {
        src: '/screenshots/risk-compliance.png',
        title: 'Estate Risk & Compliance Intelligence',
        caption:
          'BSRIA risk matrix, SFG20 compliance analytics, and building-level exposure drill-downs.',
        callouts: [
          { num: 1, label: 'BSRIA Risk Matrix', detail: 'Click any risk cell (Critical/High/Medium/Low) to drill straight into those exact assets.' },
          { num: 2, label: 'Quarterly Compliance Trend', detail: 'Track whether statutory performance is improving or slipping across quarters.' },
        ],
      },
    ],
    buttons: [
      {
        id: 'btn-audit-export-pdf',
        label: 'Export Audit Trail PDF',
        location: 'Maintenance Audit Trail Header',
        action: 'Downloads a formatted PDF detailing repeat-fault assets, callout frequency, and PPM completion logs.',
        connectsTo: ['PDF Export Engine'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-risk-drilldown',
        label: 'Clickable Risk Matrix Cell / Building Bar',
        location: 'Risk & Compliance Charts',
        action: 'Filters and opens the exact matching set of high-risk or overdue assets in the Asset Register.',
        connectsTo: ['Asset Register', 'Asset 360°'],
        roles: ['admin', 'manager'],
      },
    ],
    workflows: [
      {
        title: 'Build a CapEx replacement case for a failing AHU or Boiler',
        outcome: 'Objective breakdown history and lifetime PO cost evidence to present to the Board.',
        steps: [
          'Open More ▾ → Maintenance & Callout Audit Trail to identify the highest-frequency failing asset.',
          'Click the asset to open Asset 360° and review its Lifespan progress bar and Lifetime Reactive vs PPM Cost Breakdown.',
          'Add the replacement proposal directly to Slide 7 (Board Decisions) in Board Presentations.',
        ],
      },
    ],
    connections: [
      { targetSectionId: 'asset-360', targetLabel: 'Asset 360°', relationship: 'Click any ranked problem asset to inspect its full lifecycle and PO cost breakdown.' },
      { targetSectionId: 'board-presentations', targetLabel: 'Board Presentations', relationship: 'High-risk findings feed directly into executive board decisions.' },
    ],
    tips: [
      'Both Maintenance Audit Trail and Risk & Compliance are accessible via More ▾ and can be pinned to your main bar via Customize Navigation.',
    ],
  },

  {
    id: 'my-jobs-occupant',
    number: '14',
    title: 'My Jobs Personal Kanban & Occupant QR Self-Service Portal',
    shortTitle: 'My Jobs & QR Portal',
    category: 'Portals & Mobile',
    viewId: 'my-jobs',
    roles: ['admin', 'manager', 'engineer', 'standard_user'],
    summary:
      'A private personal Kanban board (Aware → Started → Ongoing → Completed) for staff to manage their own tasks, plus the zero-training Occupant QR Self-Service Fault Portal (/report & /track) for building users.',
    purpose:
      'Gives maintenance staff a distraction-free personal checklist while letting teachers, residents, or office staff report faults in 15 seconds via QR code with automatic duplicate deflection.',
    keywords: [
      'my jobs',
      'personal kanban',
      'aware',
      'started',
      'ongoing',
      'completed',
      'occupant portal',
      'qr code',
      'report a fault',
      'track ticket',
      'standard user',
      'duplicate alert',
      'fixed still an issue',
      'self service',
    ],
    screenshots: [
      {
        src: '/screenshots/my-jobs.png',
        title: 'My Jobs — Private Personal Kanban Board',
        caption:
          'Drag and drop personal maintenance follow-ups across Aware, Started, Ongoing, and Completed with priority badges and private progress analytics.',
        callouts: [
          { num: 1, label: '+ New Personal Job', detail: 'Capture quick private reminders, contractor follow-ups, or site walk items.' },
          { num: 2, label: '4-Stage Drag-and-Drop Board', detail: 'Move cards seamlessly across Aware, Started, Ongoing, and Completed.' },
        ],
      },
    ],
    buttons: [
      {
        id: 'btn-myjobs-add',
        label: '+ Add Personal Job',
        location: 'My Jobs Header',
        action: 'Creates a private task card visible only to your own signed-in account (never visible to other colleagues or companies).',
        connectsTo: ['My Jobs Kanban Board'],
        roles: ['admin', 'manager', 'engineer'],
      },
      {
        id: 'btn-occupant-open',
        label: 'Occupant Fault Portal (/report & /track)',
        location: 'More ▾ Menu & Printed QR Stickers',
        action: 'Opens the branded, zero-login fault submission and live 4-step ticket tracker (Logged → Assigned → In Progress → Completed).',
        connectsTo: ['Reactive & Callouts Dispatch Queue', 'QR Sticker Sheet'],
        roles: ['admin', 'manager', 'standard_user'],
      },
      {
        id: 'btn-standard-confirm',
        label: 'Fixed / Still an Issue Check',
        location: 'Standard User Portal → Completed Ticket',
        action: 'Lets the reporting occupant confirm a repair resolved the problem or flag it straight back to the estates team.',
        connectsTo: ['Reactive & Callouts'],
        roles: ['standard_user'],
      },
    ],
    workflows: [
      {
        title: 'Report a room or asset fault via QR sticker (Standard User)',
        outcome: 'Fault logged in seconds with location/asset pre-filled and live 4-step tracking.',
        steps: [
          'Scan the Estates CAFM QR sticker on the room door or plant item (or open /report).',
          'Check for any anonymous "Already reported today" duplicate alert before submitting.',
          'Select plain-language Impact, add a short description/photo, and tap Submit Fault.',
          'Follow live progress under My Requests (Logged → Assigned → In Progress → Completed) and tap Fixed when resolved.',
        ],
      },
    ],
    connections: [
      { targetSectionId: 'reactive-callouts', targetLabel: 'Reactive & Callouts', relationship: 'Every Occupant Portal submission appears immediately in the New queue with SLA timers.' },
      { targetSectionId: 'asset-register', targetLabel: 'Asset Register', relationship: 'QR stickers printed from Asset Register pre-fill the exact Asset Code and Building on /report.' },
    ],
    tips: [
      'My Jobs is strictly private to your own user UID — even when a Super Admin views a company, personal job cards stay private.',
      'Standard Users never see internal notes, P1/P2/P3 jargon, asset costs, or the full admin sidebar.',
    ],
  },

  {
    id: 'data-hub-backups',
    number: '15',
    title: 'Data Hub, Smart Imports, 3-Slot Cloud Backups & Company Change Log',
    shortTitle: 'Data Hub & Backups',
    category: 'Governance & Administration',
    viewId: 'data-hub',
    roles: ['admin', 'manager', 'super_admin'],
    summary:
      'Migrate from spreadsheets or legacy CAFM tools using Smart Ingestion with column mapping and 1-click Undo, export scoped compliance packs, manage 3 rolling full-database cloud backups with instant rollback, and audit your company’s isolated Change Log.',
    purpose:
      'Protects every organisation’s data integrity — making onboarding effortless, exports flexible, and accidental edits 100% recoverable without calling support.',
    keywords: [
      'data hub',
      'import',
      'excel',
      'csv',
      'template',
      'smart ingestion',
      'undo import',
      'export',
      'backup',
      '3 backups',
      'rollback',
      'restore',
      'download json',
      'change log',
      'audit log',
      'company isolated',
    ],
    screenshots: [
      {
        src: '/screenshots/data-hub.png',
        title: 'Data Hub — Smart Ingestion, Templates & Scoped Exports',
        caption:
          'Unified import/export console for Assets, PPM Schedules, Contractors, Callouts, Statutory Packs, and 1-click Undo Rollback.',
        callouts: [
          { num: 1, label: 'Smart Imports & Templates', detail: 'Download clean Excel/CSV templates or upload legacy spreadsheets with automatic column mapping.' },
          { num: 2, label: 'Scoped Exports & Audit Packs', detail: 'Export All, Filtered, Selected, Statutory Only, or Overdue/30-Day Packs to Excel, CSV, or PDF.' },
        ],
      },
      {
        src: '/screenshots/company-backups-slots.png',
        title: 'Company Admin — 3 Rolling Full-Database Cloud Backups',
        caption:
          'Each company holds 3 rolling cloud snapshots (Assets, PPMs, Contractors, Callouts, POs, Budgets, Settings) ready for 1-click JSON download or full restore.',
        callouts: [
          { num: 1, label: 'Create Backup Now', detail: 'Takes an instant point-in-time snapshot and rotates the 3 rolling slots safely.' },
          { num: 2, label: 'Download JSON / Restore Slot', detail: 'Export a local archive for governance or trigger guided rollback if a mistake occurs.' },
        ],
      },
      {
        src: '/screenshots/company-backups-rollback-modal.png',
        title: 'Guarded Backup Rollback Confirmation',
        caption:
          'Previews exact record counts before restoring and automatically creates a safety pre-restore snapshot.',
        callouts: [
          { num: 1, label: 'Typed Confirmation Safeguard', detail: 'Prevents accidental overwrites while logging the restore action to the Company Change Log.' },
        ],
      },
      {
        src: '/screenshots/company-isolated-changelog.png',
        title: 'Company-Isolated Change Log',
        caption:
          'Records every user mutation inside your organisation with before/after context, strictly isolated per company and hiding platform Super Admin sign-ins.',
        callouts: [
          { num: 1, label: 'Search & Module Filters', detail: 'Filter company audit events by user, module, or action type and export CSV/TXT.' },
        ],
      },
    ],
    buttons: [
      {
        id: 'btn-datahub-import',
        label: 'Smart Import (Assets / PPMs / Contractors)',
        location: 'Data Hub Ingestion Cards',
        action: 'Validates uploaded Excel/CSV rows, flags duplicates or missing required fields, previews changes, and imports with 1-click Undo.',
        connectsTo: ['Asset Register', 'PPM Schedule', 'Contractors & Suppliers'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-datahub-export',
        label: 'Scoped Export (Excel / CSV / PDF)',
        location: 'Data Hub Export Cards & Data ▾ Menu',
        action: 'Exports your entire register, currently filtered view, Statutory-only assets, or 30-day overdue compliance pack.',
        connectsTo: ['Asset Register', 'PPM Schedule', 'Compliance Audit Packs'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-backup-create',
        label: 'Create Cloud Backup Now',
        location: 'Users & Backups → Database Backups',
        action: 'Captures a complete company-scoped snapshot across all collections into your 3 rolling cloud slots.',
        connectsTo: ['Firestore Company Backups', 'Company Change Log'],
        roles: ['admin'],
      },
      {
        id: 'btn-backup-restore',
        label: 'Restore / Rollback Slot',
        location: 'Users & Backups → Backup Slot Card',
        action: 'Safely rolls back your company database to any of the 3 saved snapshots after confirmation, automatically logging the action.',
        connectsTo: ['All Company Collections', 'Company Change Log'],
        roles: ['admin'],
      },
      {
        id: 'btn-changelog-view',
        label: 'Change Log',
        location: 'More ▾ Menu',
        action: 'Displays your organisation’s private, immutable operational activity history (never shared across companies).',
        connectsTo: ['All Company Mutations'],
        roles: ['admin', 'manager'],
        targetView: 'changelog',
      },
    ],
    workflows: [
      {
        title: 'Safely test a bulk import with backup & rollback protection',
        outcome: 'Zero risk when migrating hundreds of legacy assets from Excel.',
        steps: [
          'Open Users & Backups → Database Backups and click Create Cloud Backup Now (saves Slot 1).',
          'Open Data Hub, download the Asset Template or upload your existing Excel/CSV file, and verify column mappings.',
          'Complete the import — if anything looks off, click Undo Last Import in Data Hub or restore Slot 1 in Users & Backups.',
        ],
      },
    ],
    connections: [
      { targetSectionId: 'rbac-users-superadmin', targetLabel: 'Users & RBAC', relationship: '3-Slot Cloud Backups live directly inside Users & Backups for Company Admins.' },
      { targetSectionId: 'asset-register', targetLabel: 'Asset Register', relationship: 'Imported assets immediately populate the register and generate QR sticker codes.' },
    ],
    tips: [
      'Company Change Logs never show Super Admin platform sign-ins, and no company can ever view another company’s logs or backups.',
      'Download a JSON backup anytime for offline GDPR or trustee archiving.',
    ],
  },

  {
    id: 'rbac-users-superadmin',
    number: '16',
    title: '3-Tier RBAC Roles, Company Logo & Brand Customisation & Super Admin Console',
    shortTitle: 'Users, Branding & RBAC',
    category: 'Governance & Administration',
    viewId: 'users',
    roles: ['admin', 'super_admin'],
    summary:
      'Configure your team with 3 clean base roles (Admin/Manager, Engineer, Standard User), optional sub-role flags, 6-digit PINs, Branded Staff Welcome Cards, and full white-label Company Logo & Brand Customisation across the sidebar, QR fault portal, reception gate, and PDF exports.',
    purpose:
      'Enforces least-privilege security at both the database/API query layer and UI navigation layer while giving every company a custom-branded workspace with their own logo, WCAG-verified accent colour, and branded staff onboarding cards.',
    keywords: [
      'rbac',
      'roles',
      'permissions',
      'admin',
      'manager',
      'engineer',
      'standard user',
      'sub role',
      'canApprovePOs',
      'canManageCompliance',
      'isReadOnlyClientApprover',
      'allowEngineerSelfAssign',
      'trade tags',
      'site ids',
      'team members',
      'pin',
      'super admin',
      'software change log',
      'helpdesk ai insights',
      'teach helpdesk',
      'company logo',
      'branding',
      'white label',
      'brand colour',
      'customise logo',
      'po prefix',
      'pdf letterhead',
      'welcome card',
      'branded invite',
      'onboarding branding',
    ],
    screenshots: [
      {
        src: '/screenshots/company-branding-studio.png',
        title: 'Users & Branding — Company Logo & Workspace Brand Customisation Studio',
        caption:
          'Switch to the Company Logo & Branding tab inside Users & Backups to upload your organisation logo (PNG/SVG/JPG/WebP on a crisp pure-white tile), choose a WCAG-verified accent colour, set a PO Prefix and PDF footer, and preview live updates across the Sidebar, Staff Sign-In, QR Portal, and Purchase Order PDFs.',
        callouts: [
          { num: 1, label: 'Team & Users | Company Logo & Branding Tabs', detail: 'Switch seamlessly between team seat administration and tenant-scoped white-label branding controls.' },
          { num: 2, label: 'Logo Upload & Pure-White Tile', detail: 'Auto-resises uploaded logos cleanly onto a crisp #FFFFFF tile in both collapsed and expanded sidebar states.' },
          { num: 3, label: 'Executive Colour Swatches & WCAG Contrast Badge', detail: '6 curated shades plus custom hex picker with live WCAG AA/AAA readability verification while keeping SFG20 amber and red safety alerts locked.' },
          { num: 4, label: 'Real-Time Split-Screen Live Preview', detail: 'Instant preview of your custom brand across the Workspace Sidebar, Staff Sign-In & QR Fault Portal, and Official PO & Board Pack PDF letterhead.' },
        ],
      },
      {
        src: '/screenshots/onboarding-branding-wizard.png',
        title: 'Self-Serve Company Onboarding — Step 2: Logo & Branding',
        caption:
          'New companies configure their logo, brand accent colour, Workspace Display Name, and PO Prefix during Step 2 of onboarding so their private workspace, staff welcome invites, and QR portals launch white-labelled from day one.',
        callouts: [
          { num: 1, label: '5-Step Guided Onboarding Bar', detail: 'Company → Logo & Branding → Team & Seats → Estate Setup → Review & Pay.' },
          { num: 2, label: 'Instant Day-One Brand Sync', detail: 'Logo and colour chosen at sign-up flow directly into the provisioned company record, sidebar, and Branded Staff Welcome Cards.' },
        ],
      },
      {
        src: '/screenshots/company-backups-slots.png',
        title: 'Users, RBAC, Billing & Backups Console',
        caption:
          'Manage company seats, 6-digit PINs, role matrices, optional permission flags, Engineer Self-Assign toggle, Stripe seat sync, and 3-slot database backups.',
        callouts: [
          { num: 1, label: '3-Tier RBAC & Sub-Role Flags', detail: 'Assign Admin/Manager, Engineer, or Standard User plus fine-grained flags (PO Approval, Compliance, Read-Only Client Approver).' },
          { num: 2, label: 'Engineer Self-Assign Setting', detail: 'Tenant-level toggle (default OFF) allowing engineers to atomically claim routine trade-matched Open Pool jobs.' },
        ],
      },
    ],
    buttons: [
      {
        id: 'btn-users-branding-tab',
        label: 'Company Logo & Branding Tab',
        location: 'Users & Backups → Top Tab Bar',
        action: 'Opens the split-screen Company Logo & Workspace Brand Customisation studio with logo upload, 6 executive colour swatches, custom hex picker with WCAG AA/AAA contrast check, PO Prefix, PDF footer, and live preview.',
        connectsTo: ['Sidebar & Top Utility Bar', 'Public QR Fault Portal', 'Reception QR Gate', 'Contractor Portal', 'PO & Board Pack PDFs'],
        roles: ['admin', 'super_admin'],
      },
      {
        id: 'btn-users-save-branding',
        label: 'Save & Apply Company Branding',
        location: 'Users & Backups → Company Logo & Branding',
        action: 'Saves sanitised logo, primary colour, display name, PO prefix, and PDF footer strictly to your company workspace and updates the sidebar, top CTA, public QR portal, reception gate, and PDF exports immediately.',
        connectsTo: ['Firestore Tenant Branding', 'Public QR Fault Portal', 'Purchase Order PDF', 'Board Compliance Pack PDF'],
        roles: ['admin', 'super_admin'],
      },
      {
        id: 'btn-users-invite-card',
        label: 'Invite Card (Branded Staff Handover)',
        location: 'Users & Backups → Team Directory Row (or automatically after adding a user)',
        action: 'Opens a white-labelled Staff Welcome & Sign-In Handover Card showing your company logo, brand colour header, private Company Code, Sign-In Handle, and PIN instructions with 1-click Copy Branded Invite and Open in Email actions.',
        connectsTo: ['Staff Sign-In Modal', 'Mobile Engineer PWA', 'Standard User Portal'],
        roles: ['admin', 'super_admin'],
      },
      {
        id: 'btn-users-add-member',
        label: '+ Add User to Company',
        location: 'Users & Backups → Team Directory',
        action: 'Creates a new user seat with Name, Sign-In Handle, Role (Admin, Manager, Engineer, Standard User), 6-digit PIN, Trade Tags, Site Scope, and automatically generates their Branded Staff Welcome Card.',
        connectsTo: ['Branded Staff Welcome Card', 'RBAC Route Guards', 'Stripe Per-Seat Sync', 'Mobile Engineer PWA'],
        roles: ['admin', 'super_admin'],
      },
      {
        id: 'btn-users-self-assign-toggle',
        label: 'Allow Engineer Self-Assign (Open Pool)',
        location: 'Users & Backups → Workspace Controls',
        action: 'Enables or disables the routine Open Pool for engineers (strictly excludes Emergency and Statutory jobs and enforces atomic claim locks).',
        connectsTo: ['Engineer Execution Workspace', 'Reactive Dispatch Desk'],
        roles: ['admin', 'super_admin'],
      },
      {
        id: 'btn-users-billing-portal',
        label: 'Manage Subscription / Stripe Portal',
        location: 'Users & Backups → Billing Card',
        action: 'Opens the secure Stripe Customer Portal for invoices, payment methods, and transparent £166/user/month seat billing.',
        connectsTo: ['Stripe Billing Sync'],
        roles: ['admin', 'super_admin'],
      },
      {
        id: 'btn-superadmin-console',
        label: 'Super Admin Platform Console',
        location: 'Top Bar / More ▾ (Super Admin Only)',
        action: 'Opens the 9-module platform control plane: Overview, Tenants & Impersonation, Users & Roles, Billing Sync, Master Libraries, System Health, Broadcasts & Flags, Software Change Log, and Helpdesk AI & Learning.',
        connectsTo: ['All Platform Modules', 'Helpdesk AI & Learning Insights', 'Software Change Log'],
        roles: ['super_admin'],
        targetView: 'companies',
      },
    ],
    workflows: [
      {
        title: 'Customise your company logo, brand colour, and share a Branded Staff Welcome Card',
        outcome: 'Your workspace sidebar, staff sign-in modal, QR fault portal, reception contractor gate, and Purchase Order PDFs display your organisation logo and brand colour immediately.',
        steps: [
          'Open Users & Backups from the left sidebar and click the Company Logo & Branding tab.',
          'Upload your organisation logo (PNG, SVG, JPG, or WebP) and choose an executive brand swatch or custom hex colour (verifying the green WCAG AA/AAA contrast badge).',
          'Set your Workspace Display Name, Purchase Order Prefix (e.g. JAM-PO), and optional PDF letterhead footer, then click Save & Apply Company Branding.',
          'Switch back to Team & Users and click Invite Card on any team member (or add a new user) to copy or email their branded Welcome & Sign-In credentials.',
        ],
      },
      {
        title: 'Add a field engineer with 6-digit PIN and Mechanical/HVAC scoping',
        outcome: 'Engineer signs in cleanly on mobile, sees only their assigned jobs (and routine Mechanical Open Pool if enabled), with all commercial costs hidden.',
        steps: [
          'Open Users & Backups and click + Add User to Company.',
          'Select Role: Engineer, assign Trade Tags (e.g. Mechanical, HVAC) and Sites, and set a 6-digit PIN.',
          'Copy or email the generated Branded Staff Welcome Card and share the Mobile PWA link (/?engineer=1) — all billing, quotes, and admin settings are automatically stripped.',
        ],
      },
    ],
    connections: [
      { targetSectionId: 'engineer-mobile-pwa', targetLabel: 'Mobile Engineer PWA', relationship: 'Engineer role, PIN, Trade Tags, and Self-Assign setting directly drive mobile access.' },
      { targetSectionId: 'board-presentations', targetLabel: 'Board Presentations', relationship: 'Uploaded company logo, brand colour, and PDF footer automatically stamp exported Board Compliance Pack PDFs.' },
      { targetSectionId: 'job-costing-pos', targetLabel: 'Job Costing & POs', relationship: 'Custom brand colour, logo, PO prefix, and letterhead footer flow straight into downloaded Purchase Order PDFs.' },
      { targetSectionId: 'permits-to-work-gate', targetLabel: 'Permits & Sign-In Gate', relationship: 'Reception QR Kiosk and Contractor Arrival Gate inherit your company logo and accent colour automatically.' },
      { targetSectionId: 'data-hub-backups', targetLabel: 'Data Hub & Backups', relationship: 'Company Admin backup slots and restore controls sit alongside User Management.' },
    ],
    tips: [
      'Statutory SFG20 amber warnings and overdue/expired red compliance alerts always remain locked regardless of your chosen brand colour so urgent risks are never disguised.',
      'Super Admins viewing a tenant see a persistent high-contrast IMPERSONATING banner and every platform action is recorded in the immutable admin audit trail.',
      'Software Release Change Log and Helpdesk AI Learning Insights are strictly Super Admin only — regular company users never see platform-wide logs.',
    ],
  },
  {
    id: 'permits-to-work-gate',
    number: '17',
    title: 'Digital Permits-to-Work (PTW) & Contractor Sign-In Gate',
    shortTitle: 'Permits & Sign-In Gate',
    category: 'Compliance & Finance',
    viewId: 'contractors',
    roles: ['admin', 'manager', 'engineer'],
    summary:
      'Replaces paper clipboard permits and standalone £5k/yr contractor sign-in apps with an integrated UK HSE Digital Permit-to-Work workspace, 60-minute Hot Works fire-watch countdown, Dual Digital Signatures, automatic Vault PDF filing, Emergency Fire Muster Roll, and Zero-Hardware Reception QR Kiosk.',
    purpose:
      'Enforce live Public Liability Insurance, trade accreditation, RAMS, and UK HSE Asbestos Register (CAR 2012) verification the moment any contractor arrives on site — blocking expired suppliers automatically and linking every active permit and verified hours log directly back to your Assets, Reactive Jobs, POs, and SFG20 Document Vault.',
    keywords: [
      'permit to work',
      'ptw',
      'hot works',
      'fire watch',
      '60 minute',
      'working at height',
      'electrical isolation',
      'loto',
      'confined space',
      'roof access',
      'contractor sign in',
      'reception kiosk',
      'qr gate',
      'blocked at gate',
      'asbestos register',
      'car 2012',
      'muster roll',
      'dual digital signature',
    ],
    screenshots: [
      {
        src: '/screenshots/ptw-gate-command-desk.png',
        title: 'Permits-to-Work & Contractor Sign-In Gate Command Desk',
        caption:
          'Live Reception & Estates Command Desk under Contractors & Suppliers → Permits & Sign-In Gate showing 4 exception KPI cards, Live On-Site & Gate Log, red Blocked at Gate alerts, and active permit timers.',
        callouts: [
          {
            num: 1,
            label: '4 Live Exception KPI Cards',
            detail:
              'Real-time counts for Contractors On Site Now, Active Permits-to-Work, Blocked at Gate (red alert border), and Hot Works Fire-Watch Active with a live ticking countdown.',
          },
          {
            num: 2,
            label: 'Blocked at Gate Exception Row',
            detail:
              'Automatically highlights contractors whose Public Liability Insurance or RAMS expired with 1-click Send Renewal Link (Contractor Magic Link) and Admin Override with mandatory audit justification.',
          },
          {
            num: 3,
            label: 'Muster Roll PDF, Reception QR Kiosk & + Issue Permit-to-Work',
            detail:
              'Instant Emergency Fire Muster Roll export of everyone currently on site, zero-hardware Reception QR Kiosk launch, and new Digital PTW issuance.',
          },
        ],
      },
      {
        src: '/screenshots/ptw-digital-permit-drawer.png',
        title: 'Digital Permit-to-Work Drawer & 60-Minute Hot Works Fire-Watch',
        caption:
          'Full UK HSE Digital Permit-to-Work workspace with clickable Lifecycle Chain, Automated Live Vault Pre-Checks, Red Asbestos CAR 2012 warning, safety checklist, live 60-minute Fire-Watch timer, and Dual Digital Signatures.',
        callouts: [
          {
            num: 1,
            label: 'Clickable Lifecycle Chain',
            detail:
              'Trace Asset → Breakdown / Job → Contractor → Purchase Order → Permit-to-Work in one horizontal strip; click any node to inspect the connected record.',
          },
          {
            num: 2,
            label: '60-Minute Post-Work Fire-Watch Timer',
            detail:
              'Enforces the UK RC7 / HSG168 60-minute post-brazing fire-watch countdown and Fire Panel Zone isolation tracking before handback can close the permit.',
          },
          {
            num: 3,
            label: 'Dual Digital Signatures & Auto-File to Vault',
            detail:
              'Issuing Estates Officer and Accepting Competent Person sign digitally (draw pad or typed); signed Permit PDFs auto-file into the SFG20 Document Vault under Asbestos & H&S.',
          },
        ],
      },
      {
        src: '/screenshots/ptw-reception-qr-kiosk.png',
        title: 'Zero-Hardware Reception QR Kiosk & Mobile Contractor Arrival Gate',
        caption:
          'Side-by-side Site Reception QR Kiosk (with scannable QR poster & Emergency Muster Roll) and Zero-Login Mobile Contractor Arrival Gate verifying PLI, accreditation, RAMS, and Asbestos acknowledgement in 30 seconds.',
        callouts: [
          {
            num: 1,
            label: 'Scannable Reception QR Code & Print Poster',
            detail:
              'Display on any reception tablet or click Print QR Poster for the Plant Room or Gatehouse door — zero proprietary kiosk hardware needed.',
          },
          {
            num: 2,
            label: 'Live Automated Compliance Gate',
            detail:
              'Instant checks against Contractor Directory & Document Vault for Public Liability Insurance expiry, trade accreditation, RAMS, and mandatory CAR 2012 Asbestos acknowledgement.',
          },
          {
            num: 3,
            label: 'Digital Site Pass & Verified Sign-Out Hours',
            detail:
              'Issues a Digital Site Pass (VIS-xxx) linked to any active Permit-to-Work and auto-logs verified on-site hours onto the linked job when signing out.',
          },
        ],
      },
      {
        src: '/screenshots/contractor-onsite-ledger.png',
        title: 'Admin & Manager Contractor On-Site Log & Commercial Guide (Monthly / Yearly)',
        caption:
          'Dedicated Admin & Manager view under Contractors & Suppliers → On-Site Log & Cost Guide showing who was on site, when they signed in, which building/zone they worked in, and how every visit ties into Quotes, Purchase Orders, Invoiced spend, and £/hr.',
        callouts: [
          {
            num: 1,
            label: 'Monthly (Days 1–31) & Yearly (Jan–Dec) Visual Charts',
            detail:
              'Compare on-site contractor visits against linked PO spend (£) month by month; click any month column to drill straight into its daily attendance log.',
          },
          {
            num: 2,
            label: 'Where Contractors Were On Site (Building & Zone Presence)',
            detail:
              'Shows live headcount, total visits, verified hours, zones visited, and linked PO spend per building; click any building to filter the entire view.',
          },
          {
            num: 3,
            label: 'Work-Type Cost Split, Quote → PO → Invoiced Funnel & + Raise PO',
            detail:
              'Splits spend across PPM, Reactive, and Spares, flags unlinked visits missing a Purchase Order with 1-click + Raise PO, and exports CSV or A4 PDF reports.',
          },
        ],
      },
    ],
    buttons: [
      {
        id: 'btn-ptw-onsite-ledger',
        label: 'On-Site Log & Cost Guide (Monthly / Yearly)',
        location: 'Contractors & Suppliers → Sub-Tab Bar & Sidebar Sub-Item (Admin & Manager)',
        action:
          'Opens the Monthly & Yearly Contractor On-Site Attendance visual guide and chronological log tied directly to Contractor Profiles, Quotes, Purchase Orders, Invoiced spend, effective £/hr, CSV/PDF reports, and 1-click + Raise PO on unlinked visits.',
        connectsTo: ['Vendor Directory (YTD pills)', 'Contractor Passport (12-Month Strip)', 'Quotes & RFQs', 'Purchase Orders'],
        roles: ['admin', 'manager'],
        targetView: 'contractors',
      },
      {
        id: 'btn-ptw-issue-new',
        label: '+ Issue Permit-to-Work',
        location: 'Contractors & Suppliers → Permits & Sign-In Gate (Top Right)',
        action:
          'Opens the Digital Permit-to-Work drawer to issue a shift-limited UK HSE permit (Hot Works, Working at Height, Electrical Isolation LOTO, Confined Space, Roof Access, or Excavation) with live Vault compliance pre-checks, Asbestos acknowledgement, and Dual Digital Signatures.',
        connectsTo: ['SFG20 Document Vault (auto-filed PDF)', 'Asset Passport', 'Reactive Jobs', 'Purchase Orders'],
        roles: ['admin', 'manager'],
        targetView: 'contractors',
      },
      {
        id: 'btn-ptw-launch-kiosk',
        label: 'Launch Reception QR Kiosk',
        location: 'Permits & Sign-In Gate Header',
        action:
          'Opens the Zero-Hardware Reception QR Kiosk & interactive Contractor Arrival Gate with scannable QR code, Copy Gate URL, Print A4 QR Poster, and live check-in/sign-out.',
        connectsTo: ['Contractor Directory (live PLI check)', 'SFG20 Document Vault (RAMS)', 'Emergency Muster Roll'],
        roles: ['admin', 'manager', 'engineer'],
        targetView: 'contractors',
      },
      {
        id: 'btn-ptw-muster-roll',
        label: 'Muster Roll PDF / Export CSV',
        location: 'Permits & Sign-In Gate Header & Toolbar',
        action:
          'Generates an instant Emergency Fire Evacuation Muster Roll PDF or CSV listing every contractor currently signed onto site, their mobile phone, building, active permit, and check-box column for Assembly Point roll-call.',
        connectsTo: ['Live On-Site & Gate Log', 'Active Permits-to-Work'],
        roles: ['admin', 'manager', 'engineer'],
      },
      {
        id: 'btn-ptw-send-renewal',
        label: 'Send Renewal Link',
        location: 'Blocked at Gate Row → Actions',
        action:
          'Opens the Contractor Magic Link drawer pre-filled for the blocked supplier so they can upload renewed Public Liability Insurance or RAMS immediately to unlock gate access.',
        connectsTo: ['Contractor Magic Link Portal', 'SFG20 Document Vault'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-ptw-override',
        label: 'Override (Admin Escorted Entry)',
        location: 'Blocked at Gate Row → Actions',
        action:
          'Allows an Estates Admin to grant temporary escorted site access on a blocked arrival after entering a mandatory risk justification permanently recorded in the audit trail.',
        connectsTo: ['Live On-Site & Gate Log', 'Immutable Audit Trail'],
        roles: ['admin'],
      },
      {
        id: 'btn-ptw-handback',
        label: 'Complete Fire-Watch & Handback Permit',
        location: 'Digital Permit-to-Work Drawer Footer',
        action:
          'Locks and closes the Permit-to-Work once the 60-minute Hot Works Fire-Watch completes (or Estates Officer verifies thermal clearance), archiving the signed PDF into the SFG20 Document Vault as an immutable UK HSE record.',
        connectsTo: ['Permit History & Audit', 'SFG20 Document Vault (Asbestos & H&S folder)'],
        roles: ['admin', 'manager'],
      },
      {
        id: 'btn-ptw-signout',
        label: 'Sign Out',
        location: 'Live On-Site Row → Actions & Digital Site Pass',
        action:
          'Signs the visiting engineer off site, removes them from the live Fire Muster Roll, calculates exact elapsed duration, and logs verified attendance hours into the linked Reactive Job notes.',
        connectsTo: ['Reactive Breakdowns & Callouts', 'Purchase Orders (timesheet check)'],
        roles: ['admin', 'manager', 'engineer'],
      },
    ],
    workflows: [
      {
        title: 'Check in a visiting contractor & verify live Insurance, RAMS and Asbestos Register',
        outcome:
          'Compliant contractors receive an instant Digital Site Pass (VIS-xxx); expired insurance is automatically blocked and flagged in Home Morning Triage & Action Inbox.',
        steps: [
          'Open Contractors & Suppliers → Permits & Sign-In Gate and click Launch Reception QR Kiosk (or scan the printed Reception QR Poster).',
          'Select the contractor company, enter the visiting engineer name, and optionally link an active Breakdown or Asset.',
          'Review the live Automated Compliance Gate checks (PLI, Accreditation, RAMS) and tick the mandatory CAR 2012 Asbestos Register acknowledgement.',
          'Click Verify Gate & Issue Digital Site Pass — compliant visitors appear immediately on the live Fire Muster Roll, while expired PLI is logged as Blocked at Gate.',
        ],
      },
      {
        title: 'Issue a Hot Works Permit-to-Work with 60-minute Fire-Watch & Vault PDF auto-filing',
        outcome:
          'Dual-signed Hot Works permit is active with a live 60-minute post-work countdown, and the closed PDF is permanently filed inside the SFG20 Document Vault.',
        steps: [
          'Click + Issue Permit-to-Work and select Hot Works; link the Asset, Breakdown Job, Contractor, and Purchase Order.',
          'Verify all 4 mandatory Hot Works safety controls, record the isolated Fire Alarm Panel Zone, and confirm the UK HSE Asbestos warning acknowledgement.',
          'Sign digitally as Issuing Estates Officer and Accepting Competent Person, then click Issue Permit & File to Vault.',
          'When brazing/welding finishes, click Start 60-Min Fire-Watch Countdown; once clear, click Complete Fire-Watch & Handback Permit to lock the audit record.',
        ],
      },
    ],
    connections: [
      {
        targetSectionId: 'contractors-portal',
        targetLabel: 'Contractors & Magic Link Portal',
        relationship: 'Reads live PLI expiry and dispatches 1-click renewal Magic Links whenever a contractor is Blocked at Gate.',
      },
      {
        targetSectionId: 'certificate-vault',
        targetLabel: 'Compliance Certificate & Document Vault',
        relationship: 'Checks live RAMS/Insurance files and auto-files every signed Permit-to-Work PDF into the Asbestos & H&S folder.',
      },
      {
        targetSectionId: 'reactive-callouts',
        targetLabel: 'Reactive Maintenance & Callouts',
        relationship: 'Links permits directly to breakdown tickets and logs verified gate sign-in/sign-out hours into job notes.',
      },
      {
        targetSectionId: 'home-overview',
        targetLabel: 'Home Morning Triage & Action Inbox',
        relationship: 'Surfaces critical Blocked at Gate arrivals and active Hot Works Fire-Watch alerts in the top Bell and Morning Triage.',
      },
    ],
    tips: [
      'Closed Permits-to-Work and Site Reception attendance records are protected by immutable Firestore audit rules — they can never be hard-deleted after handback.',
      'Print the A4 Reception QR Poster from the Kiosk modal and laminate it on your Plant Room or Gatehouse door for instant zero-hardware contractor sign-in.',
    ],
  },
];

export const HELPDESK_SECTION_MAP: Record<string, HelpdeskSectionDoc> = HELPDESK_SECTIONS.reduce(
  (acc, s) => {
    acc[s.id] = s;
    return acc;
  },
  {} as Record<string, HelpdeskSectionDoc>
);

export const HELPDESK_VIEW_TO_SECTION: Partial<Record<AppViewId, string>> = {
  home: 'home-overview',
  'connected-hub': 'connected-hub',
  table: 'asset-register',
  'asset-360': 'asset-360',
  'ppm-schedule': 'ppm-schedule',
  reactive: 'reactive-callouts',
  callouts: 'reactive-callouts',
  'engineer-workspace': 'engineer-mobile-pwa',
  'document-vault': 'certificate-vault',
  'job-costing': 'job-costing-pos',
  contractors: 'contractors-portal',
  'board-presentations': 'board-presentations',
  'audit-trail': 'audit-risk',
  'risk-intelligence': 'audit-risk',
  'my-jobs': 'my-jobs-occupant',
  'standard-portal': 'my-jobs-occupant',
  'data-hub': 'data-hub-backups',
  changelog: 'data-hub-backups',
  users: 'rbac-users-superadmin',
  companies: 'rbac-users-superadmin',
  'customize-nav': 'navigation-global',
};
