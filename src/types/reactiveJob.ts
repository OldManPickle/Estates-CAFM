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
  description: string;
  reporterName?: string;
  reporterEmail?: string;
  photoThumbnail?: string; // Compressed JPEG data URL (<= 90KB)

  // Three-Stage Workflow Status
  status: ReactiveJobStatus;

  // Engineer Assignment (Manager-assigned or Engineer self-claimed)
  assignedEngineerId?: string;
  assignedEngineerUsername?: string;
  assignedEngineerName?: string;
  assignedAt?: string;
  assignedBy?: string;

  // Live Work Timer & Pause State
  isPaused: boolean;
  pauseReason?: string;
  accumulatedWorkSeconds: number;
  activeTimerStartedAt?: string; // ISO timestamp while timer is actively ticking
  startedAt?: string;
  pausedAt?: string;
  completedAt?: string;
  completionSummary?: string;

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
  description: string;
  reporterName?: string;
  reporterEmail?: string;
  photoThumbnail?: string;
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
