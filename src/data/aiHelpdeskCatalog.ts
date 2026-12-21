export type AiHelpdeskViewId =
  | 'home'
  | 'table'
  | 'ppm-schedule'
  | 'reactive'
  | 'callouts'
  | 'audit-trail'
  | 'my-jobs'
  | 'risk-intelligence'
  | 'contractors'
  | 'data-hub'
  | 'changelog'
  | 'users'
  | 'companies'
  | 'helpdesk'
  | 'customize-nav';

export type AiHelpdeskActionSubBehavior =
  | 'expand-asset-filters'
  | 'open-occupant-portal'
  | 'open-engineer-mobile'
  | 'open-emergency-directory'
  | 'open-framework-guide'
  | 'open-sop-guide'
  | 'open-cloud-sync'
  | 'open-quick-create-menu'
  | 'open-data-menu';

export interface AiHelpdeskActionTarget {
  id: string;
  label: string;
  targetView: AiHelpdeskViewId | 'current';
  domSelector: string;
  fallbackSelector?: string;
  summary: string;
  keywords: string[];
  requiresManager?: boolean;
  requiresAdmin?: boolean;
  requiresSuperAdmin?: boolean;
  subBehavior?: AiHelpdeskActionSubBehavior;
  supportsSearchPrefill?: boolean;
}

export const AI_HELPDESK_ACTIONS: AiHelpdeskActionTarget[] = [
  // Top Header & Global Actions
  {
    id: 'open-home-overview',
    label: 'Go to Home Overview',
    targetView: 'home',
    domSelector: '#home-mode-work-btn',
    fallbackSelector: '#view-home-btn',
    summary: 'Open the Home Overview dashboard for daily work priorities, overdue alerts, and KPI insights.',
    keywords: ['home', 'dashboard', 'overview', 'daily work', 'kpi', 'start'],
  },
  {
    id: 'home-insights-mode',
    label: 'View Home Charts & Insights',
    targetView: 'home',
    domSelector: '#home-mode-insights-btn',
    fallbackSelector: '#home-ppm-sla-bar',
    summary: 'Switch the Home Overview to Charts & Insights to inspect PPM SLA completion rates and estate charts.',
    keywords: ['insights', 'charts', 'sla', 'completion rate', 'analytics', 'metrics'],
  },
  {
    id: 'quick-create-menu',
    label: 'Open + Create Menu',
    targetView: 'current',
    domSelector: '#header-quick-create-btn',
    summary: 'Use the orange + Create button in the top bar to add a new Plant Asset, Log a Contractor Callout, or Add a Personal Job.',
    keywords: ['create', 'add', 'new', 'quick create', 'plus'],
  },
  {
    id: 'customize-navigation',
    label: 'Customize Navigation Bar',
    targetView: 'customize-nav',
    domSelector: '#nav-preset-compact-btn',
    fallbackSelector: '#nav-customizer-done-btn',
    summary: 'Reorder, rename, hide, or reset tabs between the Main Navigation Bar and the More dropdown.',
    keywords: ['customize', 'navigation', 'tabs', 'reorder', 'menu', 'bar', 'hide tab', 'rename tab', 'reset nav'],
  },
  {
    id: 'switch-theme',
    label: 'Toggle Light / Dark Theme',
    targetView: 'current',
    domSelector: '#theme-toggle-btn',
    summary: 'Switch the application appearance between Light, Dark, and System themes.',
    keywords: ['dark mode', 'light mode', 'theme', 'appearance', 'color'],
  },
  {
    id: 'open-cloud-sync',
    label: 'Cloud Sync & Backups',
    targetView: 'current',
    domSelector: '#cloud-sync-status-badge',
    summary: 'Check real-time Firestore cloud sync status, push/pull data, or manage database snapshots.',
    keywords: ['cloud', 'sync', 'backup', 'snapshot', 'restore', 'firebase', 'save'],
  },
  {
    id: 'open-sop-guide',
    label: 'Open SOP & User Guide',
    targetView: 'current',
    domSelector: '#sop-guide-btn',
    fallbackSelector: '#framework-guide-btn',
    summary: 'Open the printable Standard Operating Procedure (SOP) User Guide.',
    keywords: ['sop', 'manual', 'documentation', 'print guide', 'instructions'],
  },
  {
    id: 'open-framework-guide',
    label: 'SFG20 & BSRIA Standards Guide',
    targetView: 'current',
    domSelector: '#framework-guide-btn',
    summary: 'Learn about SFG20 statutory compliance tiers (Red, Amber, Green) and BSRIA BG 60 risk scoring.',
    keywords: ['sfg20', 'bsria', 'standards', 'statutory', 'compliance rules', 'framework'],
  },

  // Asset Register
  {
    id: 'search-assets',
    label: 'Search Asset Register',
    targetView: 'table',
    domSelector: '#filter-search-input',
    summary: 'Search all plant assets by asset code, description, building, location, manufacturer, or contractor.',
    keywords: ['search', 'find asset', 'asset register', 'table', 'equipment', 'boiler', 'chiller', 'plant'],
    supportsSearchPrefill: true,
  },
  {
    id: 'add-new-asset',
    label: 'Add New Plant Asset',
    targetView: 'table',
    domSelector: '#toolbar-new-asset-btn',
    fallbackSelector: '#header-quick-create-btn',
    summary: 'Register a new piece of plant or equipment with SFG20 code, servicing frequency, contractor, and QR passport.',
    keywords: ['add asset', 'new asset', 'create asset', 'register equipment', 'plant'],
  },
  {
    id: 'filter-assets-advanced',
    label: 'Filter Assets by Building, SFG20, or PPM Status',
    targetView: 'table',
    domSelector: '#toggle-advanced-filters-btn',
    fallbackSelector: '#filter-building-select',
    summary: 'Open the advanced filter panel to filter assets by Building, System, SFG20 Statutory Tier, BSRIA Risk, PPM Status, or Servicing Contractor.',
    keywords: ['filter', 'building', 'overdue assets', 'sfg20 filter', 'bsria', 'contractor filter', 'advanced filters'],
    subBehavior: 'expand-asset-filters',
  },

  // PPM Schedule
  {
    id: 'open-ppm-schedule',
    label: 'Open PPM Schedule Board',
    targetView: 'ppm-schedule',
    domSelector: '#ppm-view-mode-board',
    fallbackSelector: '#ppm-schedule-search-input',
    summary: 'View planned preventative maintenance grouped by servicing contractor for the current month.',
    keywords: ['ppm', 'schedule', 'planned maintenance', 'monthly', 'servicing'],
  },
  {
    id: 'view-ppm-calendar',
    label: 'Open PPM Calendar Grid',
    targetView: 'ppm-schedule',
    domSelector: '#ppm-view-mode-calendar',
    summary: 'Switch the PPM Schedule into the interactive Calendar Grid view to inspect due dates day by day.',
    keywords: ['calendar', 'ppm calendar', 'due dates', 'month grid'],
  },
  {
    id: 'view-ppm-matrix',
    label: 'Open 12-Month PPM Matrix',
    targetView: 'ppm-schedule',
    domSelector: '#ppm-view-mode-matrix',
    summary: 'Inspect the 52-week / 12-month rolling PPM compliance matrix across all plant assets.',
    keywords: ['matrix', '12 month', '52 week', 'rolling schedule', 'annual ppm'],
  },
  {
    id: 'complete-monthly-ppm',
    label: 'Batch Complete Monthly PPMs',
    targetView: 'ppm-schedule',
    domSelector: '#ppm-complete-month-batch-btn',
    fallbackSelector: '#ppm-view-mode-board',
    summary: 'Sign off completed monthly PPM visits in bulk and automatically roll forward next due dates.',
    keywords: ['complete ppm', 'sign off', 'mark done', 'rollover', 'finish ppm'],
  },
  {
    id: 'filter-ppm-by-contractor',
    label: 'Filter PPM by Contractor',
    targetView: 'ppm-schedule',
    domSelector: '#ppm-quick-company-filter-btn',
    summary: 'Focus the PPM Schedule on a single servicing company or contractor.',
    keywords: ['ppm contractor', 'servicing company', 'filter ppm'],
  },

  // Reactive Maintenance & Engineer Mobile
  {
    id: 'open-reactive-jobs',
    label: 'Open In-House Reactive Jobs',
    targetView: 'reactive',
    domSelector: '#reactive-popout-intake-btn',
    fallbackSelector: '#view-reactive-btn',
    summary: 'Manage in-house breakdown repairs, assign engineers, and track reactive work orders.',
    keywords: ['reactive', 'breakdown', 'repair', 'in-house', 'engineer job', 'work order'],
  },
  {
    id: 'open-engineer-mobile',
    label: 'Open Engineer Mobile Console',
    targetView: 'current',
    domSelector: '#header-engineer-mobile-btn',
    summary: 'Launch the mobile-friendly Engineer Breakdown Console for claiming, starting, pausing, and completing field jobs.',
    keywords: ['engineer mobile', 'mobile console', 'field app', 'phone', 'technician'],
  },

  // Contractor Callouts & QR Studio
  {
    id: 'log-contractor-callout',
    label: 'Log Contractor Callout',
    targetView: 'callouts',
    domSelector: '#header-quick-create-btn',
    fallbackSelector: '#reactive-subtab-log',
    summary: 'Open Contractor Callouts to log specialist callouts, track attendance, and link faults directly to assets.',
    keywords: ['callout', 'contractor callout', 'log callout', 'fault', 'dispatch', 'breakdown'],
  },
  {
    id: 'open-qr-studio',
    label: 'Open QR Asset Passport & Sticker Studio',
    targetView: 'callouts',
    domSelector: '#reactive-subtab-qr-studio',
    summary: 'Generate and print QR code stickers and digital asset passports for campus equipment.',
    keywords: ['qr', 'qr code', 'sticker', 'passport', 'scan', 'label'],
  },
  {
    id: 'open-occupant-portal',
    label: 'Open Occupant Fault Portal',
    targetView: 'current',
    domSelector: '#view-more-menu-btn',
    summary: 'Open the public-facing Occupant Fault Reporting & Tracking Portal for residents and staff.',
    keywords: ['occupant', 'resident', 'tenant portal', 'report fault', 'public portal'],
    subBehavior: 'open-occupant-portal',
  },

  // My Jobs (Personal & Manager Assignment)
  {
    id: 'add-personal-job',
    label: 'Add a Personal Job in My Jobs',
    targetView: 'my-jobs',
    domSelector: '#new-personal-job-btn',
    summary: 'Create a private task card in your 4-stage My Jobs Kanban board (Aware, Started, Ongoing, Completed).',
    keywords: ['my jobs', 'personal job', 'todo', 'task', 'kanban', 'private task'],
  },
  {
    id: 'assign-my-job',
    label: 'Assign a Job to Another User’s My Jobs',
    targetView: 'my-jobs',
    domSelector: '#assign-personal-job-btn',
    fallbackSelector: '#new-personal-job-btn',
    summary: 'Managers and Admins can click Assign to User in My Jobs to add a task directly into another teammate’s My Jobs board and track it under Assigned by Me.',
    keywords: ['assign job', 'delegate', 'add job for user', 'other user', 'assigned by me', 'team task', 'manager assign'],
    requiresManager: true,
  },

  // Audit Trail & Risk Intelligence
  {
    id: 'open-audit-trail',
    label: 'Open Maintenance & Callout Audit Trail',
    targetView: 'audit-trail',
    domSelector: '#audit-search-input',
    fallbackSelector: '#audit-export-csv-btn',
    summary: 'Review immutable maintenance history, problem assets, and flagged compliance reviews.',
    keywords: ['audit', 'audit trail', 'history', 'problem assets', 'review', 'compliance log'],
  },
  {
    id: 'export-audit-csv',
    label: 'Export Audit Trail CSV',
    targetView: 'audit-trail',
    domSelector: '#audit-export-csv-btn',
    summary: 'Download the full maintenance and callout audit trail as a CSV spreadsheet.',
    keywords: ['export audit', 'audit csv', 'download audit'],
  },
  {
    id: 'open-risk-intelligence',
    label: 'Open Risk & Compliance Intelligence',
    targetView: 'risk-intelligence',
    domSelector: '#view-more-menu-btn',
    summary: 'Inspect BSRIA risk heatmaps, statutory compliance scores, and high-risk plant hotspots.',
    keywords: ['risk', 'heatmap', 'compliance', 'intelligence', 'statutory score', 'bsria'],
  },

  // Contractors & Emergency Directory
  {
    id: 'add-contractor',
    label: 'Add Contractor or Supplier',
    targetView: 'contractors',
    domSelector: '#new-contractor-btn',
    summary: 'Add a servicing contractor with trade disciplines, SLA response times, insurance renewal dates, and 24/7 emergency contacts.',
    keywords: ['contractor', 'supplier', 'vendor', 'add contractor', 'trade'],
  },
  {
    id: 'search-contractors',
    label: 'Search Contractors Directory',
    targetView: 'contractors',
    domSelector: '#contractor-search-input',
    summary: 'Search servicing companies by name, SFG20 discipline, or trade.',
    keywords: ['find contractor', 'search contractor', 'servicing company'],
  },
  {
    id: 'open-emergency-directory',
    label: 'Open 24/7 Emergency Directory',
    targetView: 'contractors',
    domSelector: '#emergency-directory-btn',
    fallbackSelector: '#home-emergency-dir-btn',
    summary: 'Access immediate 24/7 emergency contractor phone numbers and out-of-hours escalation contacts.',
    keywords: ['emergency', '24/7', 'out of hours', 'urgent phone', 'emergency contacts'],
  },

  // Data Hub, Imports & Exports
  {
    id: 'open-data-hub',
    label: 'Open Data Hub (Imports, Exports & Templates)',
    targetView: 'data-hub',
    domSelector: '#cafm-data-hub-view',
    fallbackSelector: '#import-export-dropdown-btn',
    summary: 'Central hub for importing Excel/CSV asset registers, PPM schedules, contractors, downloading templates, and exporting statutory packs.',
    keywords: ['data hub', 'import', 'export', 'excel', 'csv', 'pdf', 'template', 'upload', 'statutory pack'],
  },
  {
    id: 'header-data-menu',
    label: 'Open Quick Data Import / Export Menu',
    targetView: 'current',
    domSelector: '#import-export-dropdown-btn',
    summary: 'Quickly import Excel files, export PDF/Excel/CSV reports, generate QR sticker sheets, or create database snapshots.',
    keywords: ['export pdf', 'export excel', 'download', 'import excel', 'statutory pack', 'overdue pack', 'qr stickers'],
  },

  // Admin: Users, Companies & Change Log
  {
    id: 'add-team-user',
    label: 'Manage & Add Team Users',
    targetView: 'users',
    domSelector: '#admin-add-user-btn',
    fallbackSelector: '#admin-users-search-input',
    summary: 'Add authorized staff members, set roles (Company Admin, Manager, Engineer, Standard), and configure PIN access.',
    keywords: ['users', 'add user', 'team', 'pin', 'role', 'permissions', 'staff', 'account'],
    requiresAdmin: true,
  },
  {
    id: 'manage-companies',
    label: 'Manage Isolated Company Workspaces',
    targetView: 'companies',
    domSelector: '#super-admin-add-company-btn',
    fallbackSelector: '#company-switcher-btn',
    summary: 'Create, switch, seed, or audit multi-tenant company workspaces (Super Admin only).',
    keywords: ['companies', 'workspace', 'tenant', 'switch company', 'super admin', 'rls'],
    requiresSuperAdmin: true,
  },
  {
    id: 'open-changelog',
    label: 'View Shared Change Log',
    targetView: 'changelog',
    domSelector: '#view-more-menu-btn',
    summary: 'Inspect the chronological log of asset edits, imports, sign-ins, and system updates.',
    keywords: ['change log', 'changelog', 'activity log', 'recent changes', 'who changed'],
  },
  {
    id: 'open-helpdesk-guides',
    label: 'Browse Visual Section Guides',
    targetView: 'helpdesk',
    domSelector: '#helpdesk-global-search',
    summary: 'Browse visual control maps and detailed guides for every section of the platform.',
    keywords: ['helpdesk', 'section guide', 'visual guide', 'reference', 'learn'],
  },
];

export const AI_HELPDESK_ACTION_MAP: Record<string, AiHelpdeskActionTarget> = Object.fromEntries(
  AI_HELPDESK_ACTIONS.map((action) => [action.id, action])
);

export function getAiHelpdeskActionById(id?: string | null): AiHelpdeskActionTarget | undefined {
  if (!id) return undefined;
  return AI_HELPDESK_ACTION_MAP[id];
}
