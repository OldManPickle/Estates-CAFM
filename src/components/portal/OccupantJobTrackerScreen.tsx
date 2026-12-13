import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  DoorOpen,
  Droplets,
  Flame,
  MapPin,
  PauseCircle,
  Search,
  Sparkles,
  Thermometer,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  PublicTrackedTicket,
  PublicTrackerPriority,
  PublicTrackerStatus,
} from '../../types/occupantPortal';
import {
  buildTimelineForStatus,
  getCategoryDisplayLabel,
  loadLocalTrackedTickets,
  lookupPublicTrackedTicket,
  SAMPLE_TRACKED_TICKETS,
} from '../../services/occupantPortalService';

interface OccupantJobTrackerScreenProps {
  activeTicket: PublicTrackedTicket;
  onSelectTicket: (ticket: PublicTrackedTicket) => void;
}

const LIFECYCLE_SIMULATOR_STATES: Array<{
  status: PublicTrackerStatus;
  label: string;
}> = [
  { status: 'triage', label: 'Triage' },
  { status: 'open', label: 'Assigned' },
  { status: 'in_progress', label: 'In Progress' },
  { status: 'on_hold_parts', label: 'Paused • Parts' },
  { status: 'closed', label: 'Resolved' },
];

function getCategoryIcon(category: string): React.ComponentType<{ className?: string }> {
  switch (category) {
    case 'plumbing':
      return Droplets;
    case 'electrical':
      return Zap;
    case 'hvac':
      return Thermometer;
    case 'fabric':
      return DoorOpen;
    case 'fire_safety':
      return Flame;
    default:
      return Wrench;
  }
}

function getPriorityStyle(priority: PublicTrackerPriority): {
  label: string;
  badgeClass: string;
} {
  switch (priority) {
    case 'red':
      return {
        label: 'Emergency',
        badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
      };
    case 'pink':
      return {
        label: 'High Priority',
        badgeClass: 'bg-pink-100 text-pink-800 border-pink-200',
      };
    case 'amber':
      return {
        label: 'Urgent',
        badgeClass: 'bg-amber-100 text-amber-900 border-amber-200',
      };
    case 'green':
    default:
      return {
        label: 'Routine',
        badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      };
  }
}

function getStatusHeroCopy(status: PublicTrackerStatus): {
  headline: string;
  subtitle: string;
  accentBg: string;
  accentBorder: string;
  iconBg: string;
  badgeText: string;
} {
  switch (status) {
    case 'triage':
      return {
        headline: 'Received — Helpdesk reviewing your report',
        subtitle:
          'Our Estates Helpdesk has logged your request and is assigning the right specialist trade.',
        accentBg: 'bg-sky-50/70',
        accentBorder: 'border-sky-200',
        iconBg: 'bg-sky-600 text-white',
        badgeText: 'In Triage',
      };
    case 'open':
      return {
        headline: 'Scheduled — Assigned to an estates engineer',
        subtitle:
          'An engineer has been allocated to your job and will attend within your SLA target window.',
        accentBg: 'bg-indigo-50/70',
        accentBorder: 'border-indigo-200',
        iconBg: 'bg-indigo-600 text-white',
        badgeText: 'Engineer Assigned',
      };
    case 'in_progress':
      return {
        headline: 'In Progress — Engineer is attending',
        subtitle:
          'Your assigned engineer is actively investigating and carrying out repair works on site.',
        accentBg: 'bg-blue-50/80',
        accentBorder: 'border-blue-200',
        iconBg: 'bg-blue-600 text-white',
        badgeText: 'Attending Now',
      };
    case 'on_hold_parts':
      return {
        headline: 'Paused — Area made safe, waiting on replacement parts',
        subtitle:
          'Temporary safety measures are in place while specialist components are delivered.',
        accentBg: 'bg-amber-50/85',
        accentBorder: 'border-amber-300',
        iconBg: 'bg-amber-600 text-white',
        badgeText: 'Waiting on Parts',
      };
    case 'awaiting_signoff':
      return {
        headline: 'Work Completed — Final quality check underway',
        subtitle:
          'Repair work is complete and an Estates supervisor is verifying safety and finish.',
        accentBg: 'bg-teal-50/80',
        accentBorder: 'border-teal-200',
        iconBg: 'bg-teal-600 text-white',
        badgeText: 'Final Check',
      };
    case 'closed':
      return {
        headline: 'Resolved — Maintenance completed',
        subtitle:
          'This maintenance job has been signed off and closed. Thank you for reporting it.',
        accentBg: 'bg-emerald-50/85',
        accentBorder: 'border-emerald-200',
        iconBg: 'bg-emerald-600 text-white',
        badgeText: 'Completed',
      };
  }
}

export const OccupantJobTrackerScreen: React.FC<OccupantJobTrackerScreenProps> = ({
  activeTicket,
  onSelectTicket,
}) => {
  const [tokenInput, setTokenInput] = useState<string>(activeTicket.trackingToken);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [simulatedStatus, setSimulatedStatus] = useState<PublicTrackerStatus | null>(null);

  // Keep lookup box synced when switching ticket externally
  useEffect(() => {
    setTokenInput(activeTicket.trackingToken);
    setSimulatedStatus(null);
    setLookupError(null);
  }, [activeTicket.trackingToken]);

  const knownTickets = useMemo(() => {
    const local = loadLocalTrackedTickets();
    const seen = new Set<string>();
    const list: PublicTrackedTicket[] = [];
    for (const t of [activeTicket, ...local, ...SAMPLE_TRACKED_TICKETS]) {
      const key = t.trackingToken.toUpperCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(t);
      }
    }
    return list.slice(0, 6);
  }, [activeTicket]);

  const displayedStatus: PublicTrackerStatus = simulatedStatus ?? activeTicket.status;

  const displayedTicket: PublicTrackedTicket = useMemo(() => {
    if (!simulatedStatus) return activeTicket;
    return {
      ...activeTicket,
      status: simulatedStatus,
      holdMessage:
        activeTicket.holdMessage ||
        'Area made safe. Waiting on replacement actuator valve (est. 24h).',
      resolutionNote:
        activeTicket.resolutionNote ||
        'Fault resolved, equipment tested under normal load, and area left clean and safe.',
      timeline: buildTimelineForStatus(simulatedStatus, activeTicket.submittedAt),
    };
  }, [activeTicket, simulatedStatus]);

  const handleLookupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = tokenInput.trim();
    if (!trimmed) return;

    setIsSearching(true);
    setLookupError(null);
    try {
      const found = await lookupPublicTrackedTicket(trimmed);
      if (!found) {
        setLookupError(
          `No ticket matched "${trimmed}". Try a tracking token like TRK-LH-408219 or reference REA-408219.`
        );
        return;
      }
      onSelectTicket(found);
    } finally {
      setIsSearching(false);
    }
  };

  const CategoryIcon = getCategoryIcon(displayedTicket.category);
  const priorityStyle = getPriorityStyle(displayedTicket.priority);
  const heroCopy = getStatusHeroCopy(displayedStatus);

  return (
    <div className="flex-1 px-4 py-4 pb-8 space-y-4">
      {/* 1. Ticket Lookup Bar & Header */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
        <form onSubmit={handleLookupSubmit} className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="tracker-token-input"
              type="text"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Enter tracking token or REA-..."
              aria-label="Tracking token or reference number"
              className="w-full h-12 pl-10 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0F172A] focus:ring-2 focus:ring-slate-900/10"
            />
          </div>
          <button
            type="submit"
            id="btn-lookup-ticket"
            disabled={isSearching}
            className="h-12 px-4 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold shrink-0 transition cursor-pointer"
          >
            {isSearching ? '...' : 'Track'}
          </button>
        </form>

        {lookupError && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span>{lookupError}</span>
          </div>
        )}

        {/* Quick sample / recent ticket chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {knownTickets.map((ticket) => {
            const isCurrent =
              ticket.trackingToken.toUpperCase() === activeTicket.trackingToken.toUpperCase();
            return (
              <button
                key={ticket.trackingToken}
                type="button"
                onClick={() => onSelectTicket(ticket)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-bold border whitespace-nowrap transition cursor-pointer ${
                  isCurrent
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {ticket.woNumber}
              </button>
            );
          })}
        </div>

        {/* Ticket Header Meta */}
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center shrink-0">
              <CategoryIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold font-mono text-slate-900 tracking-tight">
                  {displayedTicket.woNumber}
                </h1>
              </div>
              <p className="text-xs font-medium text-slate-500 truncate">
                {getCategoryDisplayLabel(displayedTicket.category)}
              </p>
            </div>
          </div>

          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 ${priorityStyle.badgeClass}`}
          >
            {priorityStyle.label}
          </span>
        </div>
      </section>

      {/* 2. Plain-English Status Hero Card */}
      <section
        id="tracker-status-hero-card"
        className={`rounded-2xl border p-4 shadow-2xs space-y-3.5 ${heroCopy.accentBg} ${heroCopy.accentBorder}`}
      >
        <div className="flex items-start gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${heroCopy.iconBg}`}>
            {displayedStatus === 'closed' ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : displayedStatus === 'on_hold_parts' ? (
              <PauseCircle className="w-5 h-5" />
            ) : (
              <Wrench className="w-5 h-5" />
            )}
          </div>
          <div className="space-y-1 min-w-0">
            <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
              Live Status · {heroCopy.badgeText}
            </span>
            <h2 className="text-base font-extrabold text-slate-900 leading-snug">
              {heroCopy.headline}
            </h2>
            <p className="text-xs text-slate-700 leading-relaxed">
              {heroCopy.subtitle}
            </p>
          </div>
        </div>

        {/* Reassuring On-Hold Parts Info Box */}
        {displayedStatus === 'on_hold_parts' && displayedTicket.holdMessage && (
          <div
            id="tracker-hold-message-box"
            className="rounded-xl bg-white border border-amber-300 p-3.5 flex items-start gap-2.5 shadow-2xs"
          >
            <PauseCircle className="w-4.5 h-4.5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                Engineer Update
              </p>
              <p className="text-xs font-medium text-slate-800 leading-relaxed">
                {displayedTicket.holdMessage}
              </p>
            </div>
          </div>
        )}

        {/* Resolution Note Box */}
        {displayedStatus === 'closed' && displayedTicket.resolutionNote && (
          <div
            id="tracker-resolution-note-box"
            className="rounded-xl bg-white border border-emerald-300 p-3.5 flex items-start gap-2.5 shadow-2xs"
          >
            <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                Resolution Summary
              </p>
              <p className="text-xs font-medium text-slate-800 leading-relaxed">
                {displayedTicket.resolutionNote}
              </p>
            </div>
          </div>
        )}

        {/* Summary & Metadata Card */}
        <div className="bg-white/95 rounded-xl border border-slate-200/90 p-3.5 space-y-2.5 text-xs">
          <p className="text-slate-800 font-medium leading-relaxed">
            {displayedTicket.summary}
          </p>
          <div className="pt-2 border-t border-slate-100 space-y-1.5 text-[11px] text-slate-600">
            <div className="flex items-start gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
              <span className="font-semibold text-slate-800">{displayedTicket.locationText}</span>
            </div>
            {displayedTicket.assetName && (
              <div className="flex items-start gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <span>{displayedTicket.assetName}</span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2 pt-1 text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                <span>Logged {displayedTicket.submittedAt}</span>
              </span>
              <span className="font-semibold text-slate-700">{displayedTicket.slaTargetLabel}</span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Vertical Step-by-Step Progress Timeline */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Progress Timeline</h3>
          <span className="text-[11px] font-mono text-slate-500">
            {displayedTicket.trackingToken}
          </span>
        </div>

        <ol className="space-y-0">
          {displayedTicket.timeline.map((stage, idx) => {
            const isLast = idx === displayedTicket.timeline.length - 1;
            const isPausedHere =
              displayedStatus === 'on_hold_parts' && stage.active && !stage.completed;
            return (
              <li key={stage.step} className="relative flex items-start gap-3.5 pb-5 last:pb-0">
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className={`absolute left-[13px] top-7 bottom-0 w-0.5 ${
                      stage.completed ? 'bg-emerald-500' : 'bg-slate-200'
                    }`}
                  />
                )}

                <div className="relative z-10 mt-0.5 shrink-0">
                  {stage.completed && !stage.active ? (
                    <span className="w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-2xs">
                      <Check className="w-4 h-4 stroke-[2.5]" />
                    </span>
                  ) : stage.active ? (
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center ring-4 ${
                        isPausedHere
                          ? 'bg-amber-500 text-white ring-amber-100'
                          : 'bg-[#EA580C] text-white ring-orange-100'
                      }`}
                    >
                      <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" />
                    </span>
                  ) : (
                    <span className="w-7 h-7 rounded-full bg-slate-100 border-2 border-slate-300 flex items-center justify-center" />
                  )}
                </div>

                <div className="flex-1 min-w-0 pt-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-sm font-bold ${
                        stage.active || stage.completed ? 'text-slate-900' : 'text-slate-400'
                      }`}
                    >
                      {stage.step}
                    </span>
                    {stage.timestamp && (
                      <span className="text-[11px] font-mono text-slate-500 shrink-0 tabular-nums">
                        {stage.timestamp}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {stage.active
                      ? isPausedHere
                        ? 'Area made safe · awaiting replacement part delivery'
                        : 'Current active stage'
                      : stage.completed
                      ? 'Completed'
                      : 'Pending'}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {/* 4. Interactive Demo State Simulator */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <Sparkles className="w-3.5 h-3.5 text-[#EA580C]" />
            <span>Preview Lifecycle State</span>
          </div>
          {simulatedStatus && (
            <button
              type="button"
              onClick={() => setSimulatedStatus(null)}
              className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
            >
              Reset to Live
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {LIFECYCLE_SIMULATOR_STATES.map((item) => {
            const isActive = displayedStatus === item.status;
            return (
              <button
                key={item.status}
                type="button"
                id={`sim-state-${item.status}`}
                onClick={() => setSimulatedStatus(item.status)}
                className={`min-h-10 px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                  isActive
                    ? 'bg-[#0F172A] text-white border-[#0F172A] shadow-2xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
