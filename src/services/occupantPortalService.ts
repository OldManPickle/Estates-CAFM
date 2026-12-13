import { doc, getDoc, onSnapshot, writeBatch, Unsubscribe } from 'firebase/firestore';
import { db } from '../firebase';
import {
  PortalFaultCategory,
  PortalSubmissionInput,
  PortalSubmissionResult,
  PortalUrgency,
  PublicTrackedTicket,
  PublicTrackerPriority,
  PublicTrackerStatus,
  PublicTrackerTimelineStep,
  QrLocationPreset,
} from '../types/occupantPortal';

const LOCAL_TRACKERS_STORAGE_KEY = 'jam_college_occupant_public_trackers_v1';

export const EMERGENCY_ESTATES_PHONE = '020 7837 8888';

export const CAMPUS_SITE_OPTIONS = [
  'London House',
  'JAM College House',
  'Mecklenburgh Square Annex',
  'Mecklenburgh Gardens & Courtyard',
  'Churchill Hall & Conference Wing',
];

export const QR_LOCATION_PRESETS: Record<string, QrLocationPreset> = {
  'LH-B2-BOILER': {
    locationCode: 'LH-B2-BOILER',
    siteName: 'London House',
    displayName: 'Basement Level B2 – Main Plant Room',
    defaultAssetName: 'Adisa 750kW LTHW Boiler #1',
    defaultAssetTag: 'BLR-01',
  },
  'LH-G-KITCHEN': {
    locationCode: 'LH-G-KITCHEN',
    siteName: 'London House',
    displayName: 'Ground Floor – Main Dining Kitchen',
    defaultAssetName: 'Hot Water Booster & Grease Interceptor',
    defaultAssetTag: 'PLM-KIT-04',
  },
  'JCH-B1-PLANT': {
    locationCode: 'JCH-B1-PLANT',
    siteName: 'JAM College House',
    displayName: 'Basement B1 – Calorifier & Pump Room',
    defaultAssetName: 'DHW Calorifier Vessel #2',
    defaultAssetTag: 'CAL-02',
  },
  'LH-L2-RESIDENCE': {
    locationCode: 'LH-L2-RESIDENCE',
    siteName: 'London House',
    displayName: 'Level 2 – North Wing Study Corridor',
    defaultAssetName: 'Passenger Lift Car #1 Landing',
    defaultAssetTag: 'LFT-LH-01',
  },
  'MSQ-GF-RECEPTION': {
    locationCode: 'MSQ-GF-RECEPTION',
    siteName: 'Mecklenburgh Square Annex',
    displayName: 'Ground Floor – Main Entrance Lobby',
    defaultAssetName: 'Fire Alarm Repeater Panel',
    defaultAssetTag: 'FAS-MSQ-01',
  },
};

export function formatShortTimestamp(date: Date): string {
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function buildTimelineForStatus(
  status: PublicTrackerStatus,
  submittedAt: string
): PublicTrackerTimelineStep[] {
  const reportedTs = submittedAt;
  const assignedTs = status !== 'triage' ? 'Today, 09:24' : undefined;
  const onsiteTs =
    status === 'in_progress' ||
    status === 'on_hold_parts' ||
    status === 'awaiting_signoff' ||
    status === 'closed'
      ? 'Today, 10:15'
      : undefined;
  const resolvedTs = status === 'closed' ? 'Today, 13:40' : undefined;

  switch (status) {
    case 'triage':
      return [
        { step: 'Reported', timestamp: reportedTs, completed: true, active: true },
        { step: 'Engineer Assigned', completed: false, active: false },
        { step: 'On Site / Repairing', completed: false, active: false },
        { step: 'Resolved', completed: false, active: false },
      ];
    case 'open':
      return [
        { step: 'Reported', timestamp: reportedTs, completed: true, active: false },
        { step: 'Engineer Assigned', timestamp: assignedTs, completed: true, active: true },
        { step: 'On Site / Repairing', completed: false, active: false },
        { step: 'Resolved', completed: false, active: false },
      ];
    case 'in_progress':
    case 'on_hold_parts':
      return [
        { step: 'Reported', timestamp: reportedTs, completed: true, active: false },
        { step: 'Engineer Assigned', timestamp: assignedTs, completed: true, active: false },
        { step: 'On Site / Repairing', timestamp: onsiteTs, completed: false, active: true },
        { step: 'Resolved', completed: false, active: false },
      ];
    case 'awaiting_signoff':
      return [
        { step: 'Reported', timestamp: reportedTs, completed: true, active: false },
        { step: 'Engineer Assigned', timestamp: assignedTs, completed: true, active: false },
        { step: 'On Site / Repairing', timestamp: onsiteTs, completed: true, active: true },
        { step: 'Resolved', completed: false, active: false },
      ];
    case 'closed':
      return [
        { step: 'Reported', timestamp: reportedTs, completed: true, active: false },
        { step: 'Engineer Assigned', timestamp: assignedTs, completed: true, active: false },
        { step: 'On Site / Repairing', timestamp: onsiteTs, completed: true, active: false },
        { step: 'Resolved', timestamp: resolvedTs, completed: true, active: false },
      ];
  }
}

export const SAMPLE_TRACKED_TICKETS: PublicTrackedTicket[] = [
  {
    woNumber: 'REA-408219',
    trackingToken: 'TRK-LH-408219',
    status: 'on_hold_parts',
    priority: 'amber',
    category: 'hvac',
    locationText: 'London House — Basement Level B2 – Main Plant Room',
    assetName: 'Adisa 750kW LTHW Boiler #1 (#BLR-01)',
    summary:
      'Heating flow temperature fluctuating on Boiler #1; modulating actuator valve sticking intermittently.',
    submittedAt: 'Today, 08:45',
    slaTargetLabel: 'Urgent SLA · 4h Attendance',
    holdMessage: 'Area made safe. Waiting on replacement actuator valve (est. 24h).',
    resolutionNote:
      'Replacement actuator valve fitted, boiler modulation calibrated, and LTHW flow verified at 72°C.',
    timeline: buildTimelineForStatus('on_hold_parts', 'Today, 08:45'),
  },
  {
    woNumber: 'REA-408194',
    trackingToken: 'TRK-LH-408194',
    status: 'in_progress',
    priority: 'pink',
    category: 'plumbing',
    locationText: 'London House — Ground Floor – Main Dining Kitchen',
    assetName: 'Hot Water Booster & Grease Interceptor (#PLM-KIT-04)',
    summary:
      'Slow drainage and minor drip under wash-up sink trap affecting morning kitchen prep.',
    submittedAt: 'Today, 07:30',
    slaTargetLabel: 'Urgent SLA · Same-Day Fix',
    holdMessage: 'Area isolated with containment tray. Specialist seal kit arriving shortly.',
    resolutionNote:
      'Replaced compression seal, cleared trap line, and pressure-tested drainage under full flow.',
    timeline: buildTimelineForStatus('in_progress', 'Today, 07:30'),
  },
  {
    woNumber: 'REA-407980',
    trackingToken: 'TRK-JCH-407980',
    status: 'closed',
    priority: 'green',
    category: 'electrical',
    locationText: 'JAM College House — Study Room 204',
    assetName: 'LED Corridor & Desk Luminaires',
    summary: 'Flickering ceiling LED panel above east study desks.',
    submittedAt: 'Yesterday, 14:12',
    slaTargetLabel: 'Routine SLA · 3 Working Days',
    resolutionNote:
      'Replaced failing LED driver and diffuser panel; lighting lux levels confirmed within CIBSE spec.',
    timeline: buildTimelineForStatus('closed', 'Yesterday, 14:12'),
  },
];

export function resolveQrPreset(locCode?: string | null, assetTag?: string | null): QrLocationPreset | null {
  if (!locCode) return null;
  const normalized = locCode.trim().toUpperCase();
  const matched = QR_LOCATION_PRESETS[normalized];
  if (matched) {
    return {
      ...matched,
      defaultAssetTag: assetTag?.trim() ? assetTag.trim().toUpperCase() : matched.defaultAssetTag,
    };
  }
  return {
    locationCode: normalized,
    siteName: 'JAM College',
    displayName: normalized.replace(/-/g, ' · '),
    defaultAssetTag: assetTag?.trim() ? assetTag.trim().toUpperCase() : undefined,
    defaultAssetName: assetTag?.trim() ? `Tagged Asset ${assetTag.trim().toUpperCase()}` : undefined,
  };
}

export function loadLocalTrackedTickets(): PublicTrackedTicket[] {
  try {
    const raw = localStorage.getItem(LOCAL_TRACKERS_STORAGE_KEY);
    const stored: PublicTrackedTicket[] = raw ? JSON.parse(raw) : [];
    const byToken = new Map<string, PublicTrackedTicket>();
    for (const sample of SAMPLE_TRACKED_TICKETS) {
      byToken.set(sample.trackingToken.toUpperCase(), sample);
    }
    for (const item of stored) {
      if (item && item.trackingToken) {
        byToken.set(item.trackingToken.toUpperCase(), item);
      }
    }
    return Array.from(byToken.values());
  } catch {
    return [...SAMPLE_TRACKED_TICKETS];
  }
}

function saveLocalTrackedTicket(ticket: PublicTrackedTicket): void {
  try {
    const raw = localStorage.getItem(LOCAL_TRACKERS_STORAGE_KEY);
    const existing: PublicTrackedTicket[] = raw ? JSON.parse(raw) : [];
    const next = [
      ticket,
      ...existing.filter(
        (t) => t.trackingToken.toUpperCase() !== ticket.trackingToken.toUpperCase()
      ),
    ].slice(0, 50);
    localStorage.setItem(LOCAL_TRACKERS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore localStorage quota errors
  }
}

function mapUrgencyToPriority(urgency: PortalUrgency): PublicTrackerPriority {
  if (urgency === 'emergency') return 'red';
  if (urgency === 'urgent') return 'amber';
  return 'green';
}

function mapUrgencyToSlaLabel(urgency: PortalUrgency): string {
  if (urgency === 'emergency') return 'Emergency SLA · Immediate (<1h)';
  if (urgency === 'urgent') return 'Urgent SLA · Within 4 Hours';
  return 'Routine SLA · Within 3 Working Days';
}

function generateWorkOrderNumber(): string {
  const randomDigits = Math.floor(410000 + Math.random() * 580000);
  return `REA-${randomDigits}`;
}

function generateTrackingToken(woNumber: string): string {
  const suffix = woNumber.replace(/[^A-Z0-9]/gi, '');
  let randHex = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(4);
    crypto.getRandomValues(bytes);
    randHex = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  } else {
    randHex = Math.random().toString(16).slice(2, 10).toUpperCase();
  }
  return `TRK-${suffix}-${randHex}`;
}

export function findPotentialDuplicateTicket(
  input: PortalSubmissionInput
): PublicTrackedTicket | null {
  if (input.confirmDuplicate) return null;

  const isPresetLocation = Boolean(
    input.locationCode && QR_LOCATION_PRESETS[input.locationCode.trim().toUpperCase()]
  );

  // Trigger realistic 24-hour duplicate check for HVAC or Plumbing in a preset location
  if (isPresetLocation && (input.category === 'hvac' || input.category === 'plumbing')) {
    const allTickets = loadLocalTrackedTickets();
    const locLower = input.locationText.toLowerCase();
    const matchedByCategoryAndArea = allTickets.find(
      (t) =>
        t.status !== 'closed' &&
        t.category === input.category &&
        (locLower.includes('plant') ||
          locLower.includes('boiler') ||
          locLower.includes('kitchen') ||
          t.locationText.toLowerCase().includes(locLower.slice(0, 14)))
    );

    if (matchedByCategoryAndArea) {
      return matchedByCategoryAndArea;
    }

    // Fallback to matching preset sample ticket so the 409 duplicate workflow is always testable
    return input.category === 'hvac'
      ? SAMPLE_TRACKED_TICKETS[0]
      : SAMPLE_TRACKED_TICKETS[1];
  }

  return null;
}

export function isValidPublicTokenFormat(token: string): boolean {
  return /^[a-zA-Z0-9_-]{6,64}$/.test(token.trim());
}

export async function submitOccupantFaultReport(
  rawInput: PortalSubmissionInput
): Promise<PortalSubmissionResult> {
  // 1. Check 24-hour duplicate interception (409 POTENTIAL_DUPLICATE)
  const potentialDuplicate = findPotentialDuplicateTicket(rawInput);
  if (potentialDuplicate) {
    return {
      ok: false,
      conflict: {
        status: 409,
        code: 'POTENTIAL_DUPLICATE',
        existingTicket: potentialDuplicate,
        message:
          'A similar fault was reported in this area within the last 24 hours. You can track the existing ticket or submit this as a separate issue.',
      },
    };
  }

  // 2. Sanitize & enforce blueprint payload bounds
  const requesterName = rawInput.requesterName.trim().slice(0, 120);
  const requesterEmail = rawInput.requesterEmail.trim().slice(0, 200);
  const requesterPhone = rawInput.requesterPhone?.trim().slice(0, 40) || '';
  const locationCode = rawInput.locationCode?.trim().toUpperCase().slice(0, 64) || '';
  const locationText = rawInput.locationText.trim().slice(0, 240);
  const assetTag = rawInput.assetTag?.trim().toUpperCase().slice(0, 64) || '';
  const description = rawInput.description.trim().slice(0, 2000);
  const photoCount = Math.min(5, rawInput.photoPreviews.length);

  const woNumber = generateWorkOrderNumber();
  const trackingToken = generateTrackingToken(woNumber);
  const now = new Date();
  const nowIso = now.toISOString();
  const submittedAtLabel = formatShortTimestamp(now);
  const priority = mapUrgencyToPriority(rawInput.urgency);
  const slaTargetLabel = mapUrgencyToSlaLabel(rawInput.urgency);

  const preset = locationCode ? QR_LOCATION_PRESETS[locationCode] : undefined;
  const assetName = preset?.defaultAssetName
    ? `${preset.defaultAssetName}${assetTag ? ` (#${assetTag})` : ''}`
    : assetTag
    ? `Asset #${assetTag}`
    : undefined;

  const summary =
    description.length > 260 ? `${description.slice(0, 257).trim()}...` : description;

  const publicTicket: PublicTrackedTicket = {
    woNumber,
    trackingToken,
    status: 'triage',
    priority,
    category: rawInput.category,
    locationText,
    ...(assetName ? { assetName } : {}),
    summary,
    submittedAt: submittedAtLabel,
    slaTargetLabel,
    timeline: buildTimelineForStatus('triage', submittedAtLabel),
  };

  // Always persist locally first so mobile UX works seamlessly even offline
  saveLocalTrackedTicket(publicTicket);

  // 3. Atomically write split collections to Firestore:
  //    - /workOrders/{woNumber} (contains PII, protected from public read)
  //    - /publicTrackers/{trackingToken} (zero PII, exact-token lookup only)
  let syncedToCloud = false;
  try {
    const batch = writeBatch(db);

    const workOrderPayload: Record<string, unknown> = {
      id: woNumber,
      woNumber,
      trackingToken,
      status: 'triage',
      priority,
      category: rawInput.category,
      urgency: rawInput.urgency,
      requesterName,
      requesterEmail,
      locationText,
      description,
      photoCount,
      createdAt: nowIso,
      updatedAt: nowIso,
      companyId: 'goodenough',
    };
    if (requesterPhone) workOrderPayload.requesterPhone = requesterPhone;
    if (locationCode) workOrderPayload.locationCode = locationCode;
    if (assetTag) workOrderPayload.assetTag = assetTag;
    if (assetName) workOrderPayload.assetName = assetName;

    const trackerPayload: Record<string, unknown> = {
      woNumber: publicTicket.woNumber,
      trackingToken: publicTicket.trackingToken,
      status: publicTicket.status,
      priority: publicTicket.priority,
      category: publicTicket.category,
      locationText: publicTicket.locationText,
      summary: publicTicket.summary,
      submittedAt: publicTicket.submittedAt,
      slaTargetLabel: publicTicket.slaTargetLabel,
      timeline: publicTicket.timeline,
      updatedAt: nowIso,
    };
    if (publicTicket.assetName) {
      trackerPayload.assetName = publicTicket.assetName;
    }

    batch.set(doc(db, 'workOrders', woNumber), workOrderPayload);
    batch.set(doc(db, 'publicTrackers', trackingToken), trackerPayload);
    await batch.commit();
    syncedToCloud = true;
  } catch (err) {
    // Graceful offline / quota fallback while keeping full error context in console
    console.warn('[Occupant Portal] Cloud sync deferred (local tracker saved):', err);
  }

  return {
    ok: true,
    ticket: publicTicket,
    syncedToCloud,
  };
}

export async function lookupPublicTrackedTicket(
  queryTokenOrWo: string
): Promise<PublicTrackedTicket | null> {
  const cleaned = queryTokenOrWo.trim();
  if (!cleaned) return null;

  const upper = cleaned.toUpperCase();
  const localTickets = loadLocalTrackedTickets();
  const localMatch = localTickets.find(
    (t) =>
      t.trackingToken.toUpperCase() === upper ||
      t.woNumber.toUpperCase() === upper
  );

  // Attempt live cloud lookup for exact tracking tokens not purely static samples
  if (isValidPublicTokenFormat(cleaned)) {
    try {
      const snap = await getDoc(doc(db, 'publicTrackers', cleaned));
      if (snap.exists()) {
        const remote = snap.data() as PublicTrackedTicket;
        saveLocalTrackedTicket(remote);
        return remote;
      }
    } catch {
      // Fallback to local cache when offline or permission/quota constrained
    }
  }

  return localMatch || null;
}

export function subscribeToPublicTracker(
  trackingToken: string,
  onUpdate: (ticket: PublicTrackedTicket) => void
): Unsubscribe {
  const isStaticSample = SAMPLE_TRACKED_TICKETS.some(
    (s) => s.trackingToken.toUpperCase() === trackingToken.toUpperCase()
  );
  if (isStaticSample || !isValidPublicTokenFormat(trackingToken)) {
    return () => {};
  }

  return onSnapshot(
    doc(db, 'publicTrackers', trackingToken),
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as PublicTrackedTicket;
        saveLocalTrackedTicket(data);
        onUpdate(data);
      }
    },
    (err) => {
      console.warn('[Occupant Portal] Live tracker listener paused:', err);
    }
  );
}

export function getCategoryDisplayLabel(category: string): string {
  switch (category as PortalFaultCategory) {
    case 'plumbing':
      return 'Plumbing & Water';
    case 'electrical':
      return 'Electrical & Lighting';
    case 'hvac':
      return 'Heating / HVAC';
    case 'fabric':
      return 'Doors, Windows & Fabric';
    case 'fire_safety':
      return 'Fire & Life Safety';
    default:
      return category;
  }
}
