import { PublicFaultCategory } from './tenantPortal';

export type ReactiveJobStatus = 'reported' | 'ongoing' | 'completed';

export type ReactiveJobUrgency = 'Routine' | 'Urgent' | 'Emergency';

export type ReactiveJobNoteType =
  | 'note'
  | 'started'
  | 'paused'
  | 'resumed'
  | 'completed'
  | 'assigned'
  | 'reopened';

export interface ReactiveJobNote {
  id: string;
  text: string;
  authorName: string;
  authorUid?: string;
  type: ReactiveJobNoteType;
  createdAt: string; // ISO 8601 timestamp
}

export interface ReactiveConsumedBarcode {
  code: string;
  label: string;
  quantity: number;
  scannedAt: string;
  scannedBy: string;
}

export interface ReactiveBreakdownJob {
  id: string; // Firestore document ID, e.g. BRK-4821-lx9a2
  referenceNumber: string; // Human-readable ref, e.g. BRK-4821
  tenantId: string;
  tenantSlug: string;
  source: 'qr_portal' | 'manual';

  // Location & Optional Linked Asset
  site: string;
  location: string;
  assetId?: string;
  assetCode?: string;
  assetDescription?: string;

  // Breakdown Description
  category: PublicFaultCategory;
  urgency: ReactiveJobUrgency;
  isStatutory?: boolean; // Statutory/safety jobs excluded from engineer Open Pool self-assign
  description: string;
  reporterUid?: string;
  reporterName?: string;
  reporterEmail?: string;
  photoThumbnail?: string; // Compressed JPEG data URL (<= 90KB)
  beforePhotoThumbnail?: string;
  afterPhotoThumbnail?: string;

  // Three-Stage Workflow Status
  status: ReactiveJobStatus;

  // Engineer Assignment (Manager-assigned or Engineer atomic self-claim)
  assignedEngineerId?: string;
  assignedEngineerUsername?: string;
  assignedEngineerName?: string;
  assignedAt?: string;
  assignedBy?: string;
  claimedByEngineerAt?: string; // ISO timestamp logged on atomic Open Pool self-claim
  claimedByEngineerId?: string;

  // Live Work Timer & Pause State
  isPaused: boolean;
  pauseReason?: string;
  accumulatedWorkSeconds: number;
  activeTimerStartedAt?: string; // ISO timestamp while timer is actively ticking
  startedAt?: string;
  pausedAt?: string;
  completedAt?: string;
  completionSummary?: string;

  // Standard-User Post-Completion 1-Tap Confirmation Window
  requesterConfirmation?: 'fixed' | 'still_an_issue';
  requesterConfirmedAt?: string;
  requesterConfirmationNote?: string;

  // Engineer Barcode Stock Consumption on Job
  consumedBarcodes?: ReactiveConsumedBarcode[];

  // Staff-Only Internal / Commercial Fields (stripped at API/query layer for standard_user)
  internalNotes?: string;
  internalMargin?: number;
  costCentreNotes?: string;
  supplierRawQuotes?: unknown[];

  // Optional Escalation to External Contractor Callout & Source PPM
  escalatedCalloutId?: string;
  contractorId?: string;
  contractorName?: string;
  ppmRegimeId?: string;
  ppmRegimeName?: string;

  // Chronological Timestamped Engineer Notes & Lifecycle Log (max 50)
  notes: ReactiveJobNote[];

  // Audit Fields
  createdAt: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface CreateReactiveJobInput {
  tenantId: string;
  tenantSlug: string;
  source: 'qr_portal' | 'manual';
  site: string;
  location: string;
  assetId?: string;
  assetCode?: string;
  assetDescription?: string;
  category: PublicFaultCategory;
  urgency: ReactiveJobUrgency;
  isStatutory?: boolean;
  description: string;
  reporterUid?: string;
  reporterName?: string;
  reporterEmail?: string;
  photoThumbnail?: string;
  internalNotes?: string;
  assignedEngineer?: {
    id?: string;
    username?: string;
    name: string;
  };
  createdBy?: string;
}

export interface EngineerActor {
  uid?: string;
  id?: string;
  username?: string;
  name: string;
}

export const PAUSE_REASON_PRESETS: string[] = [
  'Awaiting Parts',
  'Access / Permit Required',
  'Awaiting Specialist Support',
  'Escalated to Contractor',
  'Shift Handover',
  'Other',
];

export const REACTIVE_URGENCY_OPTIONS: {
  value: ReactiveJobUrgency;
  label: string;
  slaHint: string;
}[] = [
  { value: 'Routine', label: 'Routine', slaHint: 'Standard repair (within 3 working days)' },
  { value: 'Urgent', label: 'Urgent', slaHint: 'Active leak, heating/cooling or power loss (4h SLA)' },
  { value: 'Emergency', label: 'Emergency', slaHint: 'Immediate safety or critical plant failure (1h SLA)' },
];
