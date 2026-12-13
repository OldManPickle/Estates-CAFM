export type PortalFaultCategory =
  | 'plumbing'
  | 'electrical'
  | 'hvac'
  | 'fabric'
  | 'fire_safety';

export type PortalUrgency = 'emergency' | 'urgent' | 'routine';

export type PublicTrackerStatus =
  | 'triage'
  | 'open'
  | 'in_progress'
  | 'on_hold_parts'
  | 'awaiting_signoff'
  | 'closed';

export type PublicTrackerPriority = 'red' | 'pink' | 'amber' | 'green';

export interface QrLocationPreset {
  locationCode: string;
  siteName: string;
  displayName: string;
  defaultAssetName?: string;
  defaultAssetTag?: string;
}

export interface PortalSubmissionInput {
  requesterName: string;
  requesterEmail: string;
  requesterPhone?: string;
  locationCode?: string;
  locationText: string;
  assetTag?: string;
  category: PortalFaultCategory;
  urgency: PortalUrgency;
  description: string;
  photoPreviews: string[];
  confirmDuplicate?: boolean;
}

export interface PublicTrackerTimelineStep {
  step: string;
  timestamp?: string;
  completed: boolean;
  active: boolean;
}

export interface PublicTrackedTicket {
  woNumber: string;
  trackingToken: string;
  status: PublicTrackerStatus;
  priority: PublicTrackerPriority;
  category: string;
  locationText: string;
  assetName?: string;
  summary: string;
  submittedAt: string;
  slaTargetLabel: string;
  holdMessage?: string;
  resolutionNote?: string;
  timeline: PublicTrackerTimelineStep[];
}

export interface PortalDuplicateConflict {
  status: 409;
  code: 'POTENTIAL_DUPLICATE';
  existingTicket: PublicTrackedTicket;
  message: string;
}

export type PortalSubmissionResult =
  | {
      ok: true;
      ticket: PublicTrackedTicket;
      syncedToCloud: boolean;
    }
  | {
      ok: false;
      conflict: PortalDuplicateConflict;
    };
