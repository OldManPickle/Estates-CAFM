export type SFG20Tier = 'Statutory' | 'Mandatory' | 'Optimal' | 'Discretionary';

export type Sfg20SkillSet =
  | 'Gas Safe'
  | 'Electrical / 18th Ed'
  | 'L8 Water Hygiene'
  | 'BAFE Fire'
  | 'LOLER / LEIA Lift'
  | 'F-Gas / HVAC'
  | 'Asbestos / H&S'
  | 'General / Caretaker';

export type Sfg20ClosedLoopStatus =
  | 'compliant'
  | 'remedial_open'
  | 'awaiting_certificate';

export type BSRIARisk = 'Critical' | 'High' | 'Medium' | 'Low';

export type PPMFrequency = 
  | 'Daily'
  | 'Weekly'
  | 'Monthly'
  | 'Bi-Monthly'
  | 'Quarterly'
  | 'Semi-Annual'
  | 'Annual'
  | '2-Year'
  | '3-Year'
  | '5-Year'
  | 'None';

export type AssetStatus = 'Active' | 'Under Repair' | 'Decommissioned' | 'Redundant' | 'Inactive';

export interface MaintenanceLogEntry {
  id: string;
  completedDate: string; // YYYY-MM-DD
  scheduledMonth?: string; // YYYY-MM scheduled PPM bucket this completion satisfies
  notes: string;
  performedBy?: string; // Technician or Contractor name
  workOrderNumber?: string; // CAFM / WO Ref
  conditionFound?: string; // Satisfactory, Remediated, Follow-up Required, etc.
  documentIds?: string[]; // Linked ComplianceDocument IDs in Document Vault
  certificateSummary?: string; // Short human-readable summary of attached certificate
  regimeId?: string; // Linked AssetPpmRegime ID (for multi-frequency PPMs)
  regimeName?: string; // Human-readable regime title (e.g. "Weekly Call-Point Test")
  checklistTemplateId?: string; // Linked SFG20 ChecklistTemplate ID
  checklistResults?: ChecklistStepResult[]; // Recorded pass/fail & numeric test readings
  failedStepCount?: number; // Number of failed checklist steps on this sign-off
  inspectionOutcome?: PerAssetInspectionOutcome; // Per-unit Pass / Fail / N/A sign-off for grouped PPMs
  serialNumberSnapshot?: string; // Serial / tag recorded during grouped unit sign-off
  unitInspectionNote?: string; // Optional per-unit defect or inspection remark
  closedLoopStatus?: Sfg20ClosedLoopStatus; // SFG20 closed-loop statutory sign-off state
  remedialJobId?: string; // Linked reactive breakdown ID raised from checklist failure
  certificateHoldUntil?: string; // YYYY-MM-DD chase deadline when closed awaiting contractor cert
  retestPassedAt?: string; // ISO timestamp when post-remedial re-test passed
  retestPassedBy?: string; // Competent person signing off closed-loop re-test
  retestNotes?: string; // Re-test reading / certificate reference
  createdAt?: string; // ISO Timestamp
}

export type PerAssetInspectionOutcome = 'Pass' | 'Fail' | 'N/A';

export interface PerAssetInspectionSignOff {
  assetId: string;
  assetCode: string;
  serialNumber?: string;
  location?: string;
  outcome: PerAssetInspectionOutcome;
  note?: string;
}

export type AssetAuditReviewStatus =
  | 'none'
  | 'watchlist'
  | 'under_review'
  | 'replace_planned'
  | 'resolved';

export interface AssetItem {
  id: string; // Unique identifier or asset code
  assetCode: string;
  assetDescription: string;
  building: string;
  location: string;
  assetSystem: string;
  assetStatus: AssetStatus;
  assetGroup: string; // e.g., 'Physical Asset', 'Parent Eyebolts', 'Parent Asset', 'System Header'
  isVirtualParent: boolean; // Computed flag: true if virtual parent category
  assetQuantity: number;
  
  // CAFM & Compliance Fields
  sfg20Tier: SFG20Tier;
  sfg20Code?: string; // e.g. 'ACCE', 'ACON', 'BFAB', 'CATE', 'COMB', 'CONT', 'HEAT', 'MNGT', 'PUBH', 'SECU', 'WATR', 'VENT', 'ZZ'
  bsriaRisk: BSRIARisk;
  bsriaScore?: number; // 1 to 25 or 1 to 5
  
  // PPM Scheduling Fields (Stored/Editable)
  ppmFrequency: PPMFrequency;
  lastCompletedDate?: string; // YYYY-MM-DD
  nextDueDate?: string; // YYYY-MM-DD
  assignedTo?: string; // e.g. "In-House Estates", "PTS Lifts Ltd", "Aqua Legionella UK"
  contractorId?: string; // Explicit foreign key to ContractorSupplier.id
  permitRequired?: string; // e.g. "Roof Permit (WAH)", "Hot Work", "Confined Space", "None"
  estimatedHours?: number;
  maintenanceNotes?: string;
  clocOwner?: string; // Clear Lines of Communication Lead
  
  // Historical Maintenance Logs
  maintenanceLogs?: MaintenanceLogEntry[];

  // Maintenance & Callout Audit Trail Review Fields
  auditReviewStatus?: AssetAuditReviewStatus;
  auditReviewNote?: string;
  auditReviewedAt?: string;
  auditReviewedBy?: string;
  
  // Parent Plant Group & Lifecycle Metadata (Asset 360 & Grouped Assets)
  parentGroupId?: string;
  parentGroupName?: string;
  manufacturer?: string;
  modelNumber?: string;
  serialNumber?: string;
  installDate?: string; // YYYY-MM-DD
  warrantyExpiry?: string; // YYYY-MM-DD
  expectedLifeYears?: number; // Expected useful lifespan in years
  midLifeOverhaulDate?: string; // YYYY-MM-DD optional mid-life overhaul marker
  replacementCost?: number; // GBP estimated replacement cost

  orgId?: string;
  updatedAt?: string;
}

export interface FilterState {
  searchQuery: string;
  building: string;
  location: string;
  assetSystem: string;
  sfg20Tier: string;
  sfg20Code: string;
  bsriaRisk: string;
  assetStatus: string;
  assetGroupFilter: 'all' | 'physical_only' | 'parents_only';
  ppmFrequency: string;
  ppmDueStatus: 'all' | 'overdue' | 'due_30_days' | 'scheduled' | 'unscheduled';
  assignedContractor?: string;
}

export type ContractorStatus = 'Active' | 'Inactive' | 'Suspended';

export type ContractorTrade = 
  | 'HVAC'
  | 'Electrical'
  | 'Plumbing'
  | 'Cleaning'
  | 'Lifts & Escalators'
  | 'Fire & Security'
  | 'Fall Protection & Access'
  | 'Water Hygiene & Legionella'
  | 'Building Fabric & Roofing'
  | 'Catering & Kitchen Equipment'
  | 'Pest Control'
  | 'Waste & Environmental'
  | 'General Building Services'
  | string;

export type ContractorContractStatus = 'Active' | 'Expiring Soon' | 'Expired' | 'Renewed';

export interface ContractorContract {
  contractId: string;
  contractRef?: string;
  title: string;
  startDate: string; // YYYY-MM-DD
  endDate?: string | null; // YYYY-MM-DD or null when open-ended / rolling
  noticePeriodDays?: number;
  status: ContractorContractStatus;
  scopeSummary?: string;
  documentRef?: string;
  isPrimary?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ContractorSupplier {
  id: string; // Unique ID, e.g. "CON-001"
  orgId?: string;
  
  // Company Profile
  companyName: string;
  tradeCategory: ContractorTrade;
  accountNumber: string;
  status: ContractorStatus;

  // Contact Information
  primaryContactName: string;
  email: string;
  officePhone: string;
  emergencyPhone: string; // 24/7 Out-of-Hours Emergency Number

  // Operational Metadata
  address?: string;
  notes?: string;
  slaLevel?: string; // e.g. "Gold - 2hr Emergency Callout"
  insuranceExpiry?: string; // YYYY-MM-DD
  contractRenewalDate?: string; // YYYY-MM-DD (legacy primary end date compatibility)
  contractStartDate?: string; // YYYY-MM-DD (denormalized primary contract start)
  contractEndDate?: string; // YYYY-MM-DD (denormalized primary contract end)
  contractNoticePeriodDays?: number;
  contractExpiryThresholdDays?: number; // Default 30 (supports 30/60/90)
  contracts?: ContractorContract[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ContractorFilterState {
  searchQuery: string;
  tradeCategory: string;
  status: string;
  hasEmergencyNumber: boolean;
}

export interface SummaryStats {
  totalAssets: number;
  totalPhysicalAssets: number;
  totalParentCategories: number;
  statutoryAssets: number;
  mandatoryAssets: number;
  discretionaryAssets: number;
  activePPMs: number;
  overduePPMs: number;
  dueSoonPPMs: number; // Next 30 days
  totalQuantity: number;
  highRiskCount: number;
}

export interface AppChangeLogEntry {
  version: string;
  date: string;
  title: string;
  badge: string;
  type: 'feature' | 'enhancement' | 'compliance' | 'foundation' | 'fix';
  summary: string;
  phase?: string;
  prNumber?: number;
  commitHash?: string;
  source?: 'curated' | 'git_auto';
  keyChanges: {
    category: string;
    items: string[];
  }[];
}

export interface SessionChangeLogEntry {
  id: string;
  timestamp: string;
  isoTimestamp?: string;
  userName?: string;
  action: 'create' | 'clone' | 'update' | 'delete' | 'batch_edit' | 'sfg20_assign' | 'reset' | 'export';
  title: string;
  details: string;
  assetCode?: string;
  count?: number;
  orgId?: string;
}

export type SnapshotTarget = 'browser_storage' | 'cloud_json' | 'both' | 'firestore_cloud';

export type BackupSectionKey =
  | 'register'
  | 'compliance_risk'
  | 'contractors'
  | 'callouts'
  | 'my_jobs'
  | 'changelog'
  | 'users';

export type BackupType =
  | 'all'
  | BackupSectionKey
  | 'assets'
  | 'ppm_schedule'
  | 'full';

export interface ComplianceRiskSnapshotItem {
  id: string;
  assetId: string;
  assetCode: string;
  assetDescription?: string;
  building?: string;
  assetSystem?: string;
  sfg20Tier: SFG20Tier;
  sfg20Code?: string;
  bsriaRisk: BSRIARisk;
  bsriaScore?: number;
  ppmFrequency: PPMFrequency;
  lastCompletedDate?: string;
  nextDueDate?: string;
  assignedTo?: string;
  permitRequired?: string;
  estimatedHours?: number;
  maintenanceNotes?: string;
  clocOwner?: string;
  maintenanceLogs?: MaintenanceLogEntry[];
  updatedAt?: string;
}

export interface PpmScheduleItem {
  id: string; // Document ID, matches asset ID
  assetId: string;
  assetCode: string;
  assetDescription: string;
  building: string;
  assetSystem: string;
  location?: string;
  ppmFrequency: PPMFrequency;
  nextDueDate: string; // YYYY-MM-DD
  lastCompletedDate?: string;
  assignedTo?: string;
  estimatedHours?: number;
  sfg20Code?: string;
  sfg20Tier?: SFG20Tier;
  maintenanceNotes?: string;
  updatedAt?: string;
  updatedBy?: string;
  orgId?: string;
}

export interface DatabaseSnapshot {
  id: string;
  fileName: string;
  snapshotDate: string; // YYYY-MM-DD
  createdAt: string; // ISO string
  version: string;
  organization: string;
  companyId?: string;
  backupType?: BackupType;
  includedSections?: BackupSectionKey[];
  ownerUid?: string;
  ownerName?: string;
  assetsCount: number;
  contractorsCount: number;
  ppmScheduleCount?: number;
  complianceRiskCount?: number;
  calloutsCount?: number;
  personalJobsCount?: number;
  changeLogCount?: number;
  usersCount?: number;
  fileSizeBytes?: number;
  target: SnapshotTarget;
  triggeredBy: string;
  autoTriggered?: boolean;
  stats?: SummaryStats;
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  ppmScheduleItems?: PpmScheduleItem[];
  complianceRiskItems?: ComplianceRiskSnapshotItem[];
  callouts?: CalloutRecord[];
  personalJobs?: PersonalJob[];
  changeLogEntries?: SessionChangeLogEntry[];
  teamMembers?: ManagedTeamMember[];
  metadata?: {
    appVersion?: string;
    exportedFrom?: string;
    environment?: string;
    backupScope?: string;
  };
}

export type PPMGroupCategory =
  | 'Heating & Boilers'
  | 'Chillers & Cooling'
  | 'Life Safety & Compliance'
  | 'Ventilation & Air Handling'
  | 'Water Hygiene & L8'
  | 'Vertical Transportation (LOLER)'
  | 'Electrical & Distribution'
  | 'Commercial Catering & Gas'
  | 'Roof Safety & Fall Arrest'
  | 'Security & Access Control'
  | 'BMS & Controls'
  | 'Building Fabric & Estates';

export interface PPMTaskRecord {
  asset_id: string;
  asset_type: string;
  group_category: PPMGroupCategory | string;
  task_frequency: PPMFrequency | string;
  scheduled_month: number; // 1 to 12
  scheduled_week_num: number; // 1 to 52
  target_date: string; // YYYY-MM-DD
  
  // CAFM & Estates context
  id: string;
  asset_code: string;
  asset_description: string;
  building: string;
  location: string;
  asset_status?: AssetStatus;
  next_service_date?: string;
  sfg20_tier: SFG20Tier;
  sfg20_code?: string;
  bsria_risk: BSRIARisk;
  assigned_to?: string;
  permit_required?: string;
  estimated_hours?: number;
  is_major_annual?: boolean;
  // Multi-frequency regime & SFG20 checklist linkage
  regime_id?: string;
  regime_name?: string;
  checklist_template_id?: string;
  requires_certificate?: boolean;
}

export type CalloutPriority = 'Emergency' | 'Urgent' | 'Routine';
export type CalloutStatus = 'active' | 'ongoing' | 'closed';
export type CalloutAssignmentType = 'contractor' | 'in_house';

export interface CalloutRecord {
  id: string; // e.g. CAL-2026-0042
  referenceNumber: string;
  calloutDateTime: string; // ISO date-time string when callout was made
  assignmentType?: CalloutAssignmentType;
  contractorId: string;
  contractorName: string;
  contractorPhone?: string;
  assignedEngineerId?: string;
  assignedEngineerName?: string;
  tradeCategory?: string;
  assetId: string;
  assetCode: string;
  assetDescription: string;
  building: string;
  location?: string;
  assetSystem?: string;
  defectDescription: string;
  priority: CalloutPriority;
  contractorAttended: boolean;
  attendedDateTime?: string;
  attendingEngineerName?: string;
  engineerNotes?: string;
  isResolved: boolean;
  status: CalloutStatus;
  unresolvedReason?: string;
  partsRequired?: string;
  temporaryMitigations?: string;
  nextScheduledVisit?: string;
  resolvedDateTime?: string;
  resolutionNotes?: string;
  signedOffBy?: string;
  ppmRegimeId?: string;
  ppmRegimeName?: string;
  loggedBy: string;
  updatedAt: string;
  updatedBy: string;
  orgId?: string;
}

export type PersonalJobStage = 'aware' | 'started' | 'ongoing' | 'completed';

export type PersonalJobPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export interface PersonalJob {
  id: string;
  ownerUid: string;
  ownerName: string;
  ownerMemberId?: string; // Sanitized team_members doc ID for reliable manager-to-user delivery
  ownerUsername?: string; // Lowercase login handle of the owning team member
  assignedByUid?: string; // Firebase Auth UID of the manager/admin who assigned this job
  assignedByName?: string; // Display name of the manager/admin who assigned this job
  companyId?: string;
  title: string;
  stage: PersonalJobStage;
  priority: PersonalJobPriority;
  dueDate?: string; // YYYY-MM-DD
  notes?: string;
  linkedAssetId?: string;
  linkedAssetCode?: string;
  linkedBuilding?: string;
  linkedCalloutId?: string;
  linkedCalloutRef?: string;
  linkedReactiveJobId?: string;
  linkedReactiveJobRef?: string;
  linkedPoId?: string;
  linkedPoNumber?: string;
  linkedQuoteId?: string;
  linkedContractorId?: string;
  linkedContractorName?: string;
  createdAt: string; // ISO 8601 timestamp
  updatedAt: string; // ISO 8601 timestamp
  completedAt?: string; // ISO 8601 timestamp
}

export type CompanyStatus = 'active' | 'suspended';

export type CompanyMemberRole = 'standard' | 'company_admin' | 'manager' | 'engineer';

export type PortalAccessRole = 'super_admin' | 'company_admin' | 'manager' | 'engineer' | 'standard' | 'guest';

export type CompanySubscriptionStatus =
  | 'active'
  | 'trialing'
  | 'past_due'
  | 'canceled'
  | 'unpaid'
  | 'incomplete'
  | 'none';

export type RbacBaseRole = 'admin' | 'engineer' | 'standard_user';

export interface UserSubRoleFlags {
  canApprovePOs?: boolean;
  canManageCompliance?: boolean;
  isReadOnlyClientApprover?: boolean;
  tradeTags?: string[];
  siteIds?: string[];
}

export type TenantPlanTier = 'trial' | 'starter' | 'standard' | 'enterprise';

export interface TenantFeatureFlags {
  qrReactivePortal?: boolean;
  poModule?: boolean;
  contractorPortal?: boolean;
  documentVault?: boolean;
  betaModules?: boolean;
}

export interface CompanyBrandingConfig {
  /** Custom uploaded logo (compressed PNG/JPG/WebP data URL or HTTPS URL) */
  logoUrl?: string;
  /** Optional square mark for collapsed sidebar / favicon */
  iconUrl?: string;
  /** Primary brand accent hex colour (e.g. '#1E3A5F') */
  primaryColor: string;
  /** Optional custom workspace header display name (defaults to company.name) */
  displayName?: string;
  /** Optional subtitle / estates tagline */
  tagline?: string;
  /** Optional Purchase Order prefix (e.g. 'STJ-PO') */
  poPrefix?: string;
  /** Optional PDF letterhead footer text */
  pdfFooterText?: string;
  /** Apply custom logo & colour to Sidebar & Top Bar */
  applyToSidebar: boolean;
  /** Stamp custom logo & colour onto POs, Board Packs & Audit PDFs */
  applyToPdfs: boolean;
  /** Apply custom logo & colour to Public QR Portal, Login & Reception Gate */
  applyToPortals: boolean;
  /** Optional: hide subtle "Powered by Estates CAFM" caption */
  hidePoweredByBadge?: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface CompanyRecord {
  id: string; // 'goodenough' for primary default company, or 'co-<slug>-<rand>'
  name: string;
  code: string; // Normalized uppercase private access code (e.g. 'ESTATES-HQ')
  status: CompanyStatus;
  industry?: string;
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt: string;
  // Tenant-level controlled self-assignment toggle (default false)
  allowEngineerSelfAssign?: boolean;
  // Tenant-isolated Company Logo & White-Label Branding settings
  branding?: CompanyBrandingConfig;
  // Server-managed Stripe per-seat subscription fields (read-only on client)
  stripeCustomerId?: string | null;
  stripeSubscriptionId?: string | null;
  subscriptionStatus?: CompanySubscriptionStatus;
  seatCount?: number;
  currentPeriodEnd?: string | null;
  cancelAtPeriodEnd?: boolean;
  billingUpdatedAt?: string;
  // Super User Platform Governance fields (server-managed)
  planTier?: TenantPlanTier;
  trialEndsAt?: string | null;
  suspensionReason?: string | null;
  graceSeatOverride?: number | null;
  graceSeatOverrideExpiresAt?: string | null;
  featureFlags?: TenantFeatureFlags;
}

export interface CompanyCodeLookup {
  code: string;
  companyId: string;
  companyName: string;
  status: CompanyStatus;
  brandingLogoUrl?: string;
  brandingPrimaryColor?: string;
  brandingDisplayName?: string;
  updatedAt: string;
}

export interface UserMembershipRecord extends UserSubRoleFlags {
  uid: string;
  companyId: string;
  memberId: string;
  username: string;
  displayName: string;
  role: CompanyMemberRole;
  status: 'active' | 'revoked';
  email?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ManagedTeamMember extends UserSubRoleFlags {
  id: string; // Sanitized Firestore document ID (e.g. margarita-miller)
  username: string; // Lowercase login handle (e.g. margarita.miller)
  name: string; // Full display name
  role: CompanyMemberRole;
  companyId?: string;
  authUid?: string; // Linked Firebase Auth UID for immediate membership revocation
  email?: string; // Optional Google email for Google-linked Company Admins
  status?: 'active' | 'suspended';
  jobTitle?: string;
  hasPinConfigured?: boolean;
  createdAt: string; // ISO 8601 timestamp
  createdBy?: string;
  updatedAt: string; // ISO 8601 timestamp
}

export type DocumentCategory =
  | 'statutory_certificate'
  | 'service_sheet'
  | 'rams'
  | 'insurance'
  | 'accreditation'
  | 'om_manual'
  | 'commissioning'
  | 'warranty'
  | 'fault_photo'
  | 'quote_or_invoice'
  | 'purchase_order'
  | 'contractor_quote'
  | 'invoice'
  | 'permit_to_work';

export type DocumentEntityType =
  | 'asset'
  | 'ppm_log'
  | 'contractor'
  | 'callout'
  | 'reactive_job'
  | 'purchase_order';

export type DocumentOutcome = 'Pass' | 'Advisory' | 'Fail' | 'N/A';

export type DocumentExpiryStatus =
  | 'expired'
  | 'expiring_30d'
  | 'expiring_60d'
  | 'valid'
  | 'no_expiry';

export interface ComplianceDocument {
  id: string;
  orgId: string;
  entityType: DocumentEntityType;
  entityId: string;
  assetId?: string;
  assetCode?: string;
  additionalAssetIds?: string[];
  building?: string;
  contractorId?: string;
  contractorName?: string;
  category: DocumentCategory;
  title: string;
  certificateType?: string;
  certificateNumber?: string;
  issuedDate?: string; // YYYY-MM-DD
  expiryDate?: string; // YYYY-MM-DD
  outcome?: DocumentOutcome;
  ramsReviewStatus?: 'pending_review' | 'approved' | 'rejected';
  storagePath: string; // tenants/{orgId}/{entityType}/{entityId}/{docId}_{fileName}
  downloadUrl: string;
  fileName: string;
  contentType: string;
  fileSizeBytes: number;
  notes?: string;
  verifiedAt?: string; // ISO 8601 timestamp when verified by staff
  verifiedBy?: string; // Display name / email of verifier
  recordStatus?: 'active' | 'archived' | 'voided';
  archivedAt?: string;
  archivedBy?: string;
  archiveReason?: string;
  uploadedBy: string;
  uploadedAt: string; // ISO 8601 timestamp
  updatedAt?: string;
  isLocalFallback?: boolean;
}

export type ChecklistStepInputType = 'pass_fail' | 'numeric_reading' | 'yes_no_na' | 'text';

export interface ChecklistStep {
  id: string;
  order: number;
  label: string;
  inputType: ChecklistStepInputType;
  unit?: string;
  minThreshold?: number;
  maxThreshold?: number;
  criticality: 'statutory' | 'advisory';
  autoRaiseRemedialOnFail: boolean;
}

export interface ChecklistTemplate {
  id: string;
  orgId: string; // 'system_default' or companyId
  sfg20ScheduleCode: string;
  name: string;
  assetSystem: string;
  frequency: PPMFrequency;
  steps: ChecklistStep[];
  updatedAt?: string;
}

export interface ChecklistStepResult {
  stepId: string;
  label: string;
  value: string | number;
  passed: boolean;
  unit?: string;
  breachReason?: string;
  notes?: string;
}

export interface AssetPpmRegime {
  id: string;
  orgId: string;
  assetId: string;
  regimeName: string;
  sfg20ScheduleCode?: string;
  sfg20Tier: SFG20Tier;
  sfg20SkillSet?: Sfg20SkillSet; // Official SFG20 competency / trade set required
  frequency: PPMFrequency;
  baselineFrequency?: PPMFrequency; // Original SFG20 baseline frequency when tailored
  tailoredReason?: string; // Formal risk-assessed justification when frequency deviates from baseline
  riskAssessmentRef?: string; // Linked RA document / reference code
  tailoredApprovedBy?: string; // Competent person / Estates Director approving deviation
  tailoredApprovedAt?: string; // YYYY-MM-DD approval date
  tailoredReviewDate?: string; // YYYY-MM-DD mandatory review date for tailored frequency
  besaScheduleVersion?: string; // e.g. 'SFG20 v2027.01' from BYO BESA import
  closedLoopStatus?: Sfg20ClosedLoopStatus; // 'compliant' | 'remedial_open' | 'awaiting_certificate'
  remedialJobId?: string; // Linked open remedial job holding SFG20 compliance
  certificateHoldUntil?: string; // YYYY-MM-DD deadline for contractor cert upload
  retestPassedAt?: string; // ISO timestamp when post-remedial re-test cleared compliance
  retestPassedBy?: string;
  retestNotes?: string;
  anchorMode: 'from_completion' | 'fixed_schedule';
  nextDueDate: string; // YYYY-MM-DD
  lastCompletedDate?: string; // YYYY-MM-DD
  assignedTo: string;
  contractorId?: string; // Explicit foreign key to ContractorSupplier.id
  checklistTemplateId?: string;
  requiresCertificate: boolean;
  estimatedHours: number;
  active: boolean;
  notes?: string;
  updatedAt: string;
}

// Phase 3: Job Costing, Purchase Orders & Budget Tracking
export type PurchaseOrderStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'issued'
  | 'invoiced'
  | 'paid'
  | 'rejected'
  | 'cancelled';

export type CostLineCategory =
  | 'labour'
  | 'parts'
  | 'callout_fee'
  | 'plant_hire'
  | 'subcontractor'
  | 'other';

export type VatRate = 0 | 5 | 20;

export type PurchaseOrderSourceType =
  | 'callout'
  | 'reactive'
  | 'ppm'
  | 'asset'
  | 'general';

export interface PurchaseOrderLineItem {
  id: string;
  description: string;
  category: CostLineCategory;
  consumableId?: string;
  quantity: number;
  unitCost: number;
  clientUnitPrice?: number;
  vatRate: VatRate;
}

export interface AcceptedQuoteSnapshot {
  quoteId: string;
  quoteNumber: string;
  version: number;
  title: string;
  contractorId?: string;
  contractorName: string;
  netAmount: number;
  vatAmount: number;
  retentionPercent?: number;
  retentionAmount?: number;
  grossAmount: number;
  clientGrossAmount?: number;
  validUntil?: string;
  leadTime?: string;
  warrantyPeriod?: string;
  lineItems: QuoteLineItem[];
  acceptedBy: string;
  acceptedAt: string; // ISO 8601 timestamp
}

export type QuoteStatus =
  | 'draft'
  | 'submitted'
  | 'revision_requested'
  | 'approved'
  | 'rejected'
  | 'superseded'
  | 'converted_to_po';

export interface QuoteLineItem {
  id: string;
  description: string;
  category: CostLineCategory;
  consumableId?: string; // Optional inventory / consumable SKU reference
  quantity: number;
  unitCost: number; // Supplier / contractor unit cost (GBP)
  clientUnitPrice?: number; // Optional client-facing unit price (defaults to unitCost)
  vatRate: VatRate;
}

export interface ContractorQuote {
  id: string;
  orgId: string;
  quoteNumber: string; // e.g. QT-2026-0001
  quoteGroupId: string; // Shared across revisions v1, v2, v3 of the same contractor quote
  version: number; // 1, 2, 3...
  supersededByQuoteId?: string;
  rfqGroupId?: string; // Shared across competing multi-bid contractor quotes on the same job
  title: string;
  scopeSummary?: string;
  internalNotes?: string; // Hidden from Customer View unless admin toggles visibility on
  status: QuoteStatus;
  sourceType: PurchaseOrderSourceType;
  contractorId?: string;
  contractorName: string;
  contractorEmail?: string;
  assetId?: string;
  assetCode?: string;
  additionalAssetIds?: string[];
  building?: string;
  location?: string;
  calloutId?: string;
  calloutRef?: string;
  reactiveJobId?: string;
  reactiveJobRef?: string;
  ppmRegimeId?: string;
  ppmRegimeName?: string;
  linkedPoId?: string;
  linkedPoNumber?: string;
  magicLinkToken?: string;
  sourceSubmissionId?: string;
  lineItems: QuoteLineItem[];
  netAmount: number;
  vatAmount: number;
  retentionPercent?: number; // Optional 0–20% defects retention
  retentionAmount?: number;
  grossAmount: number; // Supplier total (net + VAT - retention)
  clientNetAmount?: number;
  clientVatAmount?: number;
  clientGrossAmount?: number; // Client-facing total (when markup applied)
  validUntil: string; // YYYY-MM-DD
  leadTime?: string; // e.g. "3–5 working days", "Next-day urgent"
  warrantyPeriod?: string; // e.g. "12 months parts & labour", "24 months OEM"
  quoteDocumentId?: string;
  ramsDocumentId?: string;
  attachmentFileName?: string;
  attachmentDownloadUrl?: string;
  ramsFileName?: string;
  ramsDownloadUrl?: string;
  submittedBy: string;
  submittedAt: string; // ISO 8601 timestamp
  customerDecisionBy?: string;
  customerDecisionAt?: string;
  customerDecisionNotes?: string;
  revisionRequestReason?: string;
  lockedAt?: string; // Set once approved, converted_to_po, rejected, or superseded
  updatedAt: string;
}

export interface CommercialVisibilitySettings {
  orgId: string;
  showInternalNotesToCustomer: boolean;
  showLabourRateBreakdown: boolean;
  showSupplierCostVsClientTotal: boolean;
  defaultClientMarkupPct: number;
  allowCustomerApproveQuotes: boolean;
  allowCustomerRequestRevision: boolean;
  approvalThresholdGbp?: number;
  invoiceVarianceTolerancePct?: number;
  inHouseHourlyRateGbp?: number;
  enforceContractorComplianceGate?: boolean;
  requireSegregationOfDuties?: boolean;
  updatedBy?: string;
  updatedAt: string;
}

export interface PurchaseOrderAssetAllocation {
  assetId: string;
  assetCode: string;
  assetDescription?: string;
  building?: string;
  percent: number; // 0-100
  amountGbp: number; // Allocated gross GBP
}

export interface PurchaseOrderRecord {
  id: string;
  orgId: string;
  poNumber: string; // e.g. PO-2026-0001 (or external PO ref when uploaded)
  isExternalPo?: boolean;
  externalPoReference?: string;
  title: string;
  description?: string;
  internalNotes?: string;
  status: PurchaseOrderStatus;
  sourceType: PurchaseOrderSourceType;
  quoteId?: string; // Linked ContractorQuote.id when converted from a quote
  quoteNumber?: string;
  quoteVersion?: number;
  acceptedQuoteSnapshot?: AcceptedQuoteSnapshot;
  personalJobId?: string; // Linked In-House PersonalJob.id when escalated or linked
  personalJobTitle?: string;
  calloutId?: string;
  calloutRef?: string;
  reactiveJobId?: string;
  reactiveJobRef?: string;
  ppmRegimeId?: string;
  ppmRegimeName?: string;
  assetId?: string;
  assetCode?: string;
  additionalAssetIds?: string[];
  assetCostAllocations?: PurchaseOrderAssetAllocation[];
  building?: string;
  contractorId?: string;
  contractorName: string;
  costCodeId?: string;
  costCodeLabel?: string;
  lineItems: PurchaseOrderLineItem[];
  netAmount: number;
  vatAmount: number;
  retentionPercent?: number;
  retentionAmount?: number;
  grossAmount: number;
  clientGrossAmount?: number;
  quotedAmount?: number; // Gross quoted figure from contractor estimate
  invoicedNetAmount?: number;
  invoicedGrossAmount?: number; // Final invoice gross for 3-way match variance
  invoiceNumber?: string;
  invoiceDate?: string; // YYYY-MM-DD
  paidDate?: string; // YYYY-MM-DD
  poDocumentId?: string; // Linked ComplianceDocument ID (uploaded PO PDF)
  quoteDocumentId?: string; // Linked ComplianceDocument ID (uploaded contractor quote)
  invoiceDocumentId?: string; // Linked ComplianceDocument ID (uploaded contractor invoice / job costing)
  approvalThresholdExceeded?: boolean;
  requestedBy: string;
  requestedAt: string; // ISO 8601 timestamp
  approvedBy?: string;
  approvedAt?: string;
  rejectedReason?: string;
  issuedAt?: string;
  paidAt?: string;
  // Audit Guardrail: Void / Archive metadata (replaces hard-delete for approved POs)
  voidedAt?: string;
  voidedBy?: string;
  voidReason?: string;
  archivedAt?: string;
  archivedBy?: string;
  archiveReason?: string;
  // Sensitive internal commercial fields (stripped at API/query layer for non-admin roles)
  internalMargin?: number;
  costCentreNotes?: string;
  supplierRawQuotes?: unknown[];
  notes?: string;
  updatedAt: string;
}

export interface CostCodeBudget {
  id: string;
  orgId: string;
  code: string; // e.g. "6100"
  name: string; // e.g. "Statutory PPM"
  annualBudget: number; // GBP
  building?: string;
  notes?: string;
  updatedAt: string;
}

export interface InventorySkuItem {
  id: string;
  orgId: string;
  skuCode: string;
  name: string;
  category: string;
  unit: string;
  unitCostGbp: number;
  quantityOnHand: number;
  reorderLevel: number;
  binLocation?: string;
  preferredSupplierName?: string;
  updatedAt: string;
  updatedBy?: string;
}

export type TenantNotificationEventType =
  | 'fault_logged'
  | 'p1_dispatch'
  | 'sla_warning'
  | 'quote_submitted'
  | 'revision_requested'
  | 'po_approved'
  | 'po_issued'
  | 'invoice_variance'
  | 'cert_expiring'
  | 'ppm_failed'
  | 'requester_reopened'
  | 'compliance_override'
  | 'low_stock_alert'
  | 'job_completed';

export interface TenantNotificationRecord {
  id: string;
  orgId: string;
  eventType: TenantNotificationEventType;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  entityType?: 'asset' | 'ppm' | 'reactive_job' | 'callout' | 'quote' | 'po' | 'contractor';
  entityId?: string;
  entityRef?: string;
  actorName?: string;
  read: boolean;
  createdAt: string;
}

// Phase 4: Magic-Link Contractor Portal (Zero-Login External Uploads & Review Queue)
export type ContractorLinkScopeType =
  | 'rfq_quote'
  | 'purchase_order'
  | 'callout'
  | 'compliance_renewal'
  | 'ppm';

export type ContractorLinkStatus = 'active' | 'revoked';

export type ContractorSubmissionType =
  | 'attendance_eta'
  | 'quote'
  | 'certificate'
  | 'invoice'
  | 'ppm_completion';

export type ContractorSubmissionReviewStatus =
  | 'pending_review'
  | 'accepted'
  | 'rejected';

export interface ContractorMagicLink {
  token: string; // Unguessable token e.g. c_9f3a... (24+ chars)
  orgId: string;
  companyName: string;
  scopeType: ContractorLinkScopeType;
  status: ContractorLinkStatus;
  expiresAt: string; // ISO 8601 timestamp
  contractorId?: string;
  contractorName: string;
  contractorEmail?: string;
  // Target entity references (scoped strictly to ONE RFQ, PO, Callout, PPM, or Contractor renewal)
  rfqGroupId?: string;
  purchaseOrderId?: string;
  poNumber?: string;
  poGrossAmount?: number;
  calloutId?: string;
  calloutRef?: string;
  reactiveJobId?: string;
  reactiveJobRef?: string;
  ppmRegimeId?: string;
  ppmRegimeName?: string;
  ppmChecklistSteps?: ChecklistStep[];
  assetId?: string;
  assetCode?: string;
  assetDescription?: string;
  building?: string;
  location?: string;
  title: string;
  jobBrief?: string;
  siteRules?: string;
  photoThumbnails?: string[];
  complianceWarnings?: string[];
  isQuoteLocked?: boolean;
  quoteLockReason?: string;
  instructions?: string;
  allowedSubmissions: ContractorSubmissionType[];
  createdBy: string;
  createdAt: string; // ISO 8601 timestamp
  revokedAt?: string;
  revokedBy?: string;
  updatedAt: string;
}

export interface ContractorPortalSubmission {
  id: string;
  token: string;
  orgId: string;
  scopeType: ContractorLinkScopeType;
  submissionType: ContractorSubmissionType;
  contractorId?: string;
  contractorName: string;
  submittedByName: string;
  submittedByEmail?: string;
  submittedAt: string; // ISO 8601 timestamp
  // Target links copied from magic link for clean reconciliation
  rfqGroupId?: string;
  purchaseOrderId?: string;
  poNumber?: string;
  calloutId?: string;
  calloutRef?: string;
  reactiveJobId?: string;
  reactiveJobRef?: string;
  ppmRegimeId?: string;
  ppmRegimeName?: string;
  assetId?: string;
  assetCode?: string;
  building?: string;
  // Attendance / ETA payload
  attendanceStatus?: 'accepted' | 'scheduled' | 'attended' | 'completed';
  scheduledEta?: string; // YYYY-MM-DD or YYYY-MM-DDTHH:mm
  engineerName?: string;
  // Contractor PPM completion payload
  ppmCompletedDate?: string; // YYYY-MM-DD
  ppmConditionFound?: string;
  ppmChecklistResults?: ChecklistStepResult[];
  // Financial payload (Quote or Final Invoice)
  quotedGrossAmount?: number;
  quoteLineItems?: QuoteLineItem[];
  quoteValidUntil?: string; // YYYY-MM-DD
  quoteLeadTime?: string;
  quoteWarrantyPeriod?: string;
  quoteRetentionPercent?: number;
  quoteVersion?: number;
  quoteGroupId?: string;
  linkedQuoteId?: string;
  invoicedNetAmount?: number;
  invoicedGrossAmount?: number;
  invoiceNumber?: string;
  invoiceDate?: string; // YYYY-MM-DD
  // Certificate / RAMS / Insurance payload
  documentCategory?: DocumentCategory;
  certificateType?: string;
  certificateNumber?: string;
  issuedDate?: string; // YYYY-MM-DD
  expiryDate?: string; // YYYY-MM-DD
  outcome?: DocumentOutcome;
  // Attached file metadata (stored under /contractor_portal/{orgId}/{token}/...)
  fileName?: string;
  contentType?: string;
  fileSizeBytes?: number;
  storagePath?: string;
  downloadUrl?: string;
  ramsFileName?: string;
  ramsStoragePath?: string;
  ramsDownloadUrl?: string;
  isLocalFallback?: boolean;
  notes?: string;
  // Estates Review Queue state (staff-only write)
  reviewStatus: ContractorSubmissionReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  filedDocumentId?: string; // Linked ComplianceDocument ID once accepted into Vault
  updatedAt: string;
}

// ============================================================================
// Super User (Platform Admin) Control Plane Types
// ============================================================================

export type PlatformAdminModuleId =
  | 'overview'
  | 'tenants'
  | 'users-roles'
  | 'billing-sync'
  | 'master-libraries'
  | 'health-support'
  | 'broadcasts-controls'
  | 'software-changelog'
  | 'helpdesk-learning';

export interface PlatformAuditLogEntry {
  id: string;
  actorId: string;
  actorEmail?: string;
  actorName?: string;
  impersonatedUserId?: string | null;
  action: string;
  targetType: string;
  targetId: string;
  tenantId?: string | null;
  tenantName?: string | null;
  metadata?: Record<string, unknown>;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  severity?: 'info' | 'warning' | 'critical';
  timestamp: string;
}

export type RoleTemplatePermissionKey =
  | 'viewAssets'
  | 'editAssets'
  | 'completePpms'
  | 'manageReactiveJobs'
  | 'manageContractors'
  | 'managePurchaseOrders'
  | 'manageDocuments'
  | 'manageUsers'
  | 'exportData';

export interface PlatformRoleTemplate {
  id: string; // 'company_admin' | 'manager' | 'engineer' | 'standard'
  displayName: string; // 'Admin' | 'Supervisor' | 'Technician' | 'Requester'
  internalRole: CompanyMemberRole;
  description: string;
  permissions: Record<RoleTemplatePermissionKey, boolean>;
  updatedAt: string;
  updatedBy?: string;
}

export interface PlatformPpmTemplate {
  id: string;
  code: string; // e.g., 'SFG20-05-01', 'L8-TMV', 'BS5839-FA', 'CP12-GAS'
  title: string;
  category: string; // e.g., 'Statutory Water (L8)', 'Fire Safety (BS 5839-1)', 'Gas Safety (CP12)', 'HVAC / SFG20'
  sfg20Tier: SFG20Tier;
  frequency: PPMFrequency;
  version: string; // e.g., 'v1.0', 'v1.1'
  estimatedMinutes: number;
  checklistItems: string[];
  regulatoryNotes?: string;
  updateNoticePublishedAt?: string | null;
  updateNoticeSummary?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface AssetBlueprintField {
  key: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'boolean';
  required?: boolean;
  unit?: string;
}

export interface PlatformAssetBlueprint {
  id: string;
  name: string; // e.g., 'Air Handling Unit (AHU)', 'Commercial Gas Boiler', 'Boosted Cold Water Pump', 'Fire Alarm Control Panel'
  categoryCode: string; // e.g., 'AHU', 'BLR', 'PMP', 'FACP'
  assetSystem: string;
  defaultSfg20Code?: string;
  defaultSfg20Tier: SFG20Tier;
  expectedLifespanYears: number;
  customFields: AssetBlueprintField[];
  notes?: string;
  updatedAt: string;
  updatedBy?: string;
}

export type BackgroundJobType =
  | 'ppm_generation'
  | 'email_notification'
  | 'sms_notification'
  | 'push_notification'
  | 'stripe_webhook';

export interface PlatformBackgroundJob {
  id: string;
  jobType: BackgroundJobType;
  status: 'failed' | 'retrying' | 'resolved';
  tenantId?: string | null;
  tenantName?: string | null;
  summary: string;
  errorMessage: string;
  attempts: number;
  canSafeRetry: boolean;
  payloadSummary?: string;
  createdAt: string;
  lastAttemptAt: string;
  resolvedAt?: string | null;
}

export interface StripeWebhookEventLog {
  id: string;
  type: string;
  status: 'success' | 'failed';
  companyId?: string | null;
  summary?: string;
  errorMessage?: string | null;
  processedAt: string;
}

export type BroadcastTargetType = 'all' | 'tenant_admins' | 'specific_tenant';
export type BroadcastSeverity = 'info' | 'warning' | 'critical';

export interface PlatformBroadcast {
  id: string;
  title: string;
  message: string;
  severity: BroadcastSeverity;
  targetType: BroadcastTargetType;
  targetTenantId?: string | null;
  targetTenantName?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  isActive: boolean;
  dismissible: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

export interface PlatformGlobalFeatureFlagConfig {
  key: keyof TenantFeatureFlags;
  label: string;
  description: string;
  enabledGlobally: boolean;
  canaryTenantId?: string | null;
}

export interface PlatformGlobalSettings {
  id: 'global';
  maintenanceMode: boolean;
  maintenanceMessage: string;
  featureFlags: Record<keyof TenantFeatureFlags, { enabledGlobally: boolean; canaryTenantId?: string | null }>;
  updatedAt: string;
  updatedBy?: string;
}

// ============================================================================
// Company Admin 3-Slot Full Database Backup & Safe Rollback Types
// ============================================================================

export type CompanyBackupTrigger = 'manual' | 'auto_daily' | 'pre_rollback';

export type CompanyBackupModuleKey =
  | 'assets_ppm'
  | 'contractors'
  | 'callouts_reactive'
  | 'finance'
  | 'documents_checklists'
  | 'contractor_portal'
  | 'team_users'
  | 'changelog';

export interface CompanyBackupCounts {
  assets: number;
  ppmRegimes: number;
  checklistTemplates: number;
  documents: number;
  contractors: number;
  callouts: number;
  reactiveJobs: number;
  purchaseOrders: number;
  costCodes: number;
  contractorLinks: number;
  contractorSubmissions: number;
  teamMembers: number;
  changeLogs: number;
}

export interface CompanyBackupRecord {
  id: string;
  companyId: string;
  companyName: string;
  companyCode?: string;
  createdAt: string;
  createdBy: string;
  trigger: CompanyBackupTrigger;
  fileName: string;
  fileSizeBytes: number;
  storagePath?: string;
  downloadUrl?: string;
  counts: CompanyBackupCounts;
  schemaVersion: number;
  note?: string;
  isLocalFallback?: boolean;
}

export interface CompanyBackupDataset {
  assets: AssetItem[];
  ppmRegimes: AssetPpmRegime[];
  checklistTemplates: ChecklistTemplate[];
  documents: ComplianceDocument[];
  contractors: ContractorSupplier[];
  callouts: CalloutRecord[];
  reactiveJobs: unknown[];
  purchaseOrders: PurchaseOrderRecord[];
  costCodes: CostCodeBudget[];
  contractorLinks: ContractorMagicLink[];
  contractorSubmissions: ContractorPortalSubmission[];
  teamMembers: ManagedTeamMember[];
  changeLogs: SessionChangeLogEntry[];
}

export interface CompanyFullBackupPayload {
  schemaVersion: number;
  exportedAt: string;
  meta: CompanyBackupRecord;
  data: CompanyBackupDataset;
}

export type AssetRegisterGroupByMode =
  | 'none'
  | 'type_category'
  | 'same_name_site'
  | 'explicit_groups';

export type AssetGroupKind = 'explicit' | 'same_name_site' | 'type_category';

export interface AssetGroupAutoMatchRules {
  /** Optional site / building match (case-insensitive) */
  siteId?: string;
  building?: string;
  /** Optional assetSystem / category match (case-insensitive) */
  category?: string;
  /** Optional normalized base asset name match (e.g. "6kg co2 fire extinguisher") */
  normalizedName?: string;
  /** Optional manual alias/typo variants that also auto-match into this group */
  aliases?: string[];
}

export interface ExplicitAssetGroup {
  id: string;
  orgId: string;
  name: string;
  code: string;
  building: string;
  location?: string;
  assetSystem: string;
  /** Explicit member AssetItem IDs */
  assetIds: string[];
  /** Optional automatic matching criteria (site + category/normalizedName/aliases) */
  autoMatchRules?: AssetGroupAutoMatchRules;
  installDate?: string;
  expectedLifeYears?: number;
  warrantyExpiry?: string;
  midLifeOverhaulDate?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

export interface AssetNameAliasRule {
  id: string;
  orgId: string;
  /** Canonical display name shown for the merged Smart Same-Name group */
  canonicalName: string;
  /** Normalized canonical key (computed via normalizeAssetNameForGrouping) */
  canonicalNormalizedKey: string;
  /** Variant / typo names (raw or normalized) that map to canonicalName */
  aliases: string[];
  /** Optional site/building restriction; omit to apply across all sites in the tenant */
  building?: string;
  updatedAt: string;
  updatedBy?: string;
}

// ============================================================================
// DIGITAL PERMITS-TO-WORK (PTW) & CONTRACTOR SIGN-IN GATE
// ============================================================================

export type PermitToWorkType =
  | 'hot_works'
  | 'working_at_height'
  | 'electrical_isolation'
  | 'confined_space'
  | 'roof_access'
  | 'excavation';

export type PermitToWorkStatus =
  | 'draft'
  | 'active'
  | 'fire_watch'
  | 'suspended'
  | 'closed'
  | 'expired';

export interface PermitSafetyChecklistItem {
  id: string;
  label: string;
  checked: boolean;
  mandatory: boolean;
  notes?: string;
}

export interface PermitToWorkRecord {
  id: string;
  orgId: string;
  permitNumber: string; // e.g. "PTW-2027-014"
  permitType: PermitToWorkType;
  title: string;
  scopeDescription?: string;
  status: PermitToWorkStatus;

  // Location & Personnel
  building: string;
  location: string;
  contractorId?: string;
  contractorName: string;
  engineerName: string;
  engineerPhone?: string;

  // Bidirectional Module Linking
  assetId?: string;
  assetCode?: string;
  reactiveJobId?: string;
  reactiveJobRef?: string;
  calloutId?: string;
  calloutRef?: string;
  ppmRegimeId?: string;
  ppmRegimeName?: string;
  purchaseOrderId?: string;
  purchaseOrderNumber?: string;
  siteVisitId?: string;

  // Validity Window (ISO 8601)
  validFrom: string;
  validUntil: string;

  // UK HSE Safety, Fire Panel Isolation & Asbestos Register Checks
  asbestosZoneAdvisory?: string;
  asbestosAcknowledged: boolean;
  asbestosAcknowledgedAt?: string;
  firePanelZoneIsolated?: string;
  checklist: PermitSafetyChecklistItem[];

  // Mandatory 60-Minute Hot Works Post-Work Fire-Watch Timer
  fireWatchDurationMinutes?: number; // Default 60 for hot_works
  fireWatchStartedAt?: string;
  fireWatchEndsAt?: string;
  fireWatchCompletedAt?: string;
  fireWatchCompletedBy?: string;
  fireWatchNotes?: string;

  // Dual Digital Signatures (Issuing Estates Officer + Accepting Competent Person)
  issuerName: string;
  issuerRole?: string;
  issuerSignatureDataUrl?: string;
  issuerSignedAt?: string;
  acceptorName: string;
  acceptorCompany?: string;
  acceptorSignatureDataUrl?: string;
  acceptorSignedAt?: string;

  // Suspension, Handback & Vault PDF Auto-Filing
  suspendedReason?: string;
  suspendedAt?: string;
  suspendedBy?: string;
  closedAt?: string;
  closedBy?: string;
  handbackNotes?: string;
  vaultDocumentId?: string;

  createdAt: string;
  updatedAt: string;
}

export type ContractorGateStatus = 'on_site' | 'signed_out' | 'blocked';

export interface ContractorSiteVisitRecord {
  id: string;
  orgId: string;
  badgeCode: string; // e.g. "VIS-041"
  contractorId?: string;
  contractorName: string;
  engineerName: string;
  engineerPhone?: string;
  vehicleReg?: string;
  building: string;
  location?: string;
  purpose: string;

  // Bidirectional Module Linking
  assetId?: string;
  assetCode?: string;
  reactiveJobId?: string;
  reactiveJobRef?: string;
  calloutId?: string;
  calloutRef?: string;
  ppmRegimeId?: string;
  ppmRegimeName?: string;
  purchaseOrderId?: string;
  purchaseOrderNumber?: string;
  permitId?: string;
  permitNumber?: string;

  // Live Automated Compliance Gate Snapshot
  gateStatus: ContractorGateStatus;
  pliCheckPassed: boolean;
  pliStatusLabel?: string;
  accreditationCheckPassed: boolean;
  accreditationLabel?: string;
  ramsCheckPassed: boolean;
  ramsStatusLabel?: string;
  asbestosAcknowledged: boolean;
  asbestosAdvisoryText?: string;
  blockedReasons: string[];
  overrideApprovedBy?: string;
  overrideReason?: string;
  overrideAt?: string;

  // Arrival, Departure & Verified Timesheet Hours
  signedInAt: string;
  signedOutAt?: string;
  durationMinutes?: number;
  signedOutBy?: string;
  timeLoggedToJob?: boolean;

  createdAt: string;
  updatedAt: string;
}






