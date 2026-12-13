import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  DoorOpen,
  Droplets,
  Flame,
  Info,
  Loader2,
  Mail,
  MapPin,
  Phone,
  QrCode,
  Send,
  ShieldAlert,
  Thermometer,
  User,
  X,
  Zap,
} from 'lucide-react';
import {
  PortalDuplicateConflict,
  PortalFaultCategory,
  PortalUrgency,
  PublicTrackedTicket,
  QrLocationPreset,
} from '../../types/occupantPortal';
import {
  CAMPUS_SITE_OPTIONS,
  EMERGENCY_ESTATES_PHONE,
  submitOccupantFaultReport,
} from '../../services/occupantPortalService';

interface OccupantFaultReportScreenProps {
  qrPreset: QrLocationPreset | null;
  onClearQrPreset: () => void;
  onOpenTracker: (ticket: PublicTrackedTicket) => void;
  onTicketCreated: (ticket: PublicTrackedTicket) => void;
}

interface PhotoAttachment {
  id: string;
  url: string;
  name: string;
}

const CATEGORY_TILES: Array<{
  id: PortalFaultCategory;
  label: string;
  sublabel: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
  selectedClass: string;
}> = [
  {
    id: 'plumbing',
    label: 'Plumbing & Water',
    sublabel: 'Leaks, sinks, toilets, drainage',
    icon: Droplets,
    accentClass: 'text-sky-600 bg-sky-50',
    selectedClass: 'border-sky-600 bg-sky-50/70 ring-2 ring-sky-500/20',
  },
  {
    id: 'electrical',
    label: 'Electrical & Lighting',
    sublabel: 'Lights, sockets, power trips',
    icon: Zap,
    accentClass: 'text-amber-600 bg-amber-50',
    selectedClass: 'border-amber-600 bg-amber-50/70 ring-2 ring-amber-500/20',
  },
  {
    id: 'hvac',
    label: 'Heating / HVAC',
    sublabel: 'Boilers, radiators, air con',
    icon: Thermometer,
    accentClass: 'text-orange-600 bg-orange-50',
    selectedClass: 'border-[#EA580C] bg-orange-50/70 ring-2 ring-orange-500/20',
  },
  {
    id: 'fabric',
    label: 'Doors, Windows & Fabric',
    sublabel: 'Locks, hinges, glazing, walls',
    icon: DoorOpen,
    accentClass: 'text-indigo-600 bg-indigo-50',
    selectedClass: 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-500/20',
  },
  {
    id: 'fire_safety',
    label: 'Fire & Life Safety',
    sublabel: 'Alarms, extinguishers, exits',
    icon: Flame,
    accentClass: 'text-rose-600 bg-rose-50',
    selectedClass: 'border-rose-600 bg-rose-50/70 ring-2 ring-rose-500/20',
  },
];

const URGENCY_OPTIONS: Array<{
  id: PortalUrgency;
  label: string;
  subtitle: string;
  badgeText: string;
  activeClass: string;
  dotClass: string;
}> = [
  {
    id: 'routine',
    label: 'Routine',
    subtitle: 'Standard repair',
    badgeText: '3 Days',
    activeClass: 'border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-500/15',
    dotClass: 'bg-emerald-600',
  },
  {
    id: 'urgent',
    label: 'Urgent',
    subtitle: 'Affecting room/work',
    badgeText: '4 Hours',
    activeClass: 'border-amber-600 bg-amber-50/75 ring-2 ring-amber-500/15',
    dotClass: 'bg-amber-600',
  },
  {
    id: 'emergency',
    label: 'Emergency',
    subtitle: 'Active leak, power loss, or safety hazard',
    badgeText: '< 1 Hour',
    activeClass: 'border-rose-600 bg-rose-50/80 ring-2 ring-rose-500/20',
    dotClass: 'bg-rose-600',
  },
];

function formatStatusLabel(status: PublicTrackedTicket['status']): string {
  switch (status) {
    case 'triage':
      return 'Received · In Triage';
    case 'open':
      return 'Scheduled · Assigned';
    case 'in_progress':
      return 'Engineer Attending';
    case 'on_hold_parts':
      return 'Paused · Waiting Parts';
    case 'awaiting_signoff':
      return 'Quality Check';
    case 'closed':
      return 'Resolved';
  }
}

export const OccupantFaultReportScreen: React.FC<OccupantFaultReportScreenProps> = ({
  qrPreset,
  onClearQrPreset,
  onOpenTracker,
  onTicketCreated,
}) => {
  const [selectedSite, setSelectedSite] = useState<string>(CAMPUS_SITE_OPTIONS[0]);
  const [manualLocation, setManualLocation] = useState<string>('');
  const [category, setCategory] = useState<PortalFaultCategory>('hvac');
  const [urgency, setUrgency] = useState<PortalUrgency>('routine');
  const [description, setDescription] = useState<string>('');
  const [photos, setPhotos] = useState<PhotoAttachment[]>([]);
  const [requesterName, setRequesterName] = useState<string>('');
  const [requesterEmail, setRequesterEmail] = useState<string>('');
  const [requesterPhone, setRequesterPhone] = useState<string>('');

  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [duplicateConflict, setDuplicateConflict] = useState<PortalDuplicateConflict | null>(null);
  const [submittedTicket, setSubmittedTicket] = useState<PublicTrackedTicket | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const duplicateCardRef = useRef<HTMLDivElement>(null);
  const photosRef = useRef<PhotoAttachment[]>([]);
  photosRef.current = photos;

  // Revoke object URLs on unmount to avoid memory leaks
  useEffect(() => {
    return () => {
      for (const photo of photosRef.current) {
        URL.revokeObjectURL(photo.url);
      }
    };
  }, []);

  // Reset duplicate conflict when user changes location or category
  useEffect(() => {
    setDuplicateConflict(null);
  }, [qrPreset?.locationCode, category]);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remaining = Math.max(0, 5 - photos.length);
    if (remaining === 0) {
      e.target.value = '';
      return;
    }

    const added: PhotoAttachment[] = [];
    for (let i = 0; i < Math.min(files.length, remaining); i += 1) {
      const file = files[i];
      if (!file.type.startsWith('image/')) continue;
      added.push({
        id: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
        url: URL.createObjectURL(file),
        name: file.name,
      });
    }

    if (added.length > 0) {
      setPhotos((prev) => [...prev, ...added]);
    }
    e.target.value = '';
  };

  const handleRemovePhoto = (id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) {
        URL.revokeObjectURL(target.url);
      }
      return prev.filter((p) => p.id !== id);
    });
  };

  const resolvedLocationText = qrPreset
    ? `${qrPreset.siteName} — ${qrPreset.displayName}`
    : manualLocation.trim()
    ? `${selectedSite} — ${manualLocation.trim()}`
    : '';

  const performSubmit = async (confirmDuplicate: boolean) => {
    setFormError(null);

    if (!resolvedLocationText) {
      setFormError('Please enter your room, floor, or area so our engineer can find the fault.');
      return;
    }
    if (description.trim().length < 5) {
      setFormError('Please briefly describe what is wrong (at least a few words).');
      return;
    }
    if (!requesterName.trim()) {
      setFormError('Please enter your full name.');
      return;
    }
    const emailTrimmed = requesterEmail.trim();
    if (!emailTrimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      setFormError('Please enter a valid email address so we can send your live tracking link.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await submitOccupantFaultReport({
        requesterName: requesterName.trim(),
        requesterEmail: emailTrimmed,
        requesterPhone: requesterPhone.trim() || undefined,
        locationCode: qrPreset?.locationCode,
        locationText: resolvedLocationText,
        assetTag: qrPreset?.defaultAssetTag,
        category,
        urgency,
        description: description.trim(),
        photoPreviews: photos.map((p) => p.url),
        confirmDuplicate,
      });

      if ('conflict' in result) {
        setDuplicateConflict(result.conflict);
        setTimeout(() => {
          duplicateCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 60);
        return;
      }

      setDuplicateConflict(null);
      setSubmittedTicket(result.ticket);
      onTicketCreated(result.ticket);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void performSubmit(false);
  };

  const handleCopyTrackingLink = async () => {
    if (!submittedTicket) return;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const trackingUrl = `${origin}/track?token=${encodeURIComponent(submittedTicket.trackingToken)}`;
    try {
      await navigator.clipboard.writeText(trackingUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const handleResetForm = () => {
    for (const photo of photos) {
      URL.revokeObjectURL(photo.url);
    }
    setPhotos([]);
    setDescription('');
    setUrgency('routine');
    setDuplicateConflict(null);
    setSubmittedTicket(null);
    setFormError(null);
  };

  // Submission Confirmation Screen
  if (submittedTicket) {
    return (
      <div className="flex-1 px-4 py-6 space-y-5 animate-fadeIn">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Fault Report Received
            </p>
            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Reference {submittedTicket.woNumber}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Your maintenance request has been logged with the Estates Helpdesk. No login is needed to follow live updates.
            </p>
          </div>

          <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 text-left space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 font-medium">Location</span>
              <span className="font-semibold text-slate-900 text-right truncate max-w-[210px]">
                {submittedTicket.locationText}
              </span>
            </div>
            {submittedTicket.assetName && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 font-medium">Linked Asset</span>
                <span className="font-semibold text-slate-900 text-right truncate max-w-[210px]">
                  {submittedTicket.assetName}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 font-medium">Target SLA</span>
              <span className="font-semibold text-slate-900">{submittedTicket.slaTargetLabel}</span>
            </div>
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200">
              <span className="text-slate-500 font-medium">Tracking Token</span>
              <span className="font-mono font-bold text-slate-900">{submittedTicket.trackingToken}</span>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              id="btn-view-live-tracker-cta"
              onClick={() => onOpenTracker(submittedTicket)}
              className="w-full h-12 rounded-xl bg-[#0F172A] hover:bg-slate-800 active:scale-[0.99] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
            >
              <span>View Live Status Tracker</span>
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              id="btn-copy-tracking-link"
              onClick={handleCopyTrackingLink}
              className={`w-full h-12 rounded-xl border font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer ${
                copiedLink
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
              }`}
            >
              {copiedLink ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>Tracking Link Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-slate-500" />
                  <span>Copy Tracking Link</span>
                </>
              )}
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleResetForm}
          className="w-full h-12 rounded-xl text-sm font-semibold text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent hover:border-slate-200 transition cursor-pointer"
        >
          Report Another Fault
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleFormSubmit} className="flex-1 px-4 py-4 pb-8 space-y-4">
      {/* 1. Organization & Location Banner */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0F172A] text-white flex items-center justify-center shrink-0">
              <Building2 className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#EA580C]">
                Zero-Login Portal
              </p>
              <h1 className="text-sm font-extrabold text-slate-900 truncate">
                JAM College • Estates Helpdesk
              </h1>
            </div>
          </div>
        </div>

        {qrPreset ? (
          <div
            id="qr-location-detected-card"
            className="rounded-xl bg-emerald-50/85 border border-emerald-200 p-3.5 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <QrCode className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                    QR Location Detected
                  </p>
                  <p className="text-sm font-bold text-slate-900 leading-snug">
                    {qrPreset.siteName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                id="btn-change-qr-location"
                onClick={onClearQrPreset}
                className="text-xs font-semibold text-blue-700 hover:text-blue-900 underline underline-offset-2 shrink-0 py-1 px-1.5 cursor-pointer"
              >
                Change location
              </button>
            </div>

            <div className="pl-9 space-y-1 text-xs text-slate-700">
              <div className="flex items-center gap-1.5 font-medium">
                <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>{qrPreset.displayName}</span>
              </div>
              {qrPreset.defaultAssetName && (
                <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-white/90 border border-emerald-200/90 text-[11px] font-semibold text-slate-800 mt-1">
                  <span>{qrPreset.defaultAssetName}</span>
                  {qrPreset.defaultAssetTag && (
                    <span className="font-mono text-emerald-800 bg-emerald-100 px-1.5 py-0.2 rounded">
                      #{qrPreset.defaultAssetTag}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3 pt-1">
            <div>
              <label
                htmlFor="portal-site-select"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Building / Site
              </label>
              <select
                id="portal-site-select"
                value={selectedSite}
                onChange={(e) => setSelectedSite(e.target.value)}
                className="w-full h-12 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-medium text-slate-900 focus:outline-none focus:bg-white focus:border-[#0F172A] focus:ring-2 focus:ring-slate-900/10"
              >
                {CAMPUS_SITE_OPTIONS.map((site) => (
                  <option key={site} value={site}>
                    {site}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="portal-location-input"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Room, Floor or Specific Area <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="portal-location-input"
                  type="text"
                  required
                  value={manualLocation}
                  onChange={(e) => setManualLocation(e.target.value)}
                  placeholder="e.g., Floor 2 — Study Room 204 or Kitchen Sink"
                  className="w-full h-12 pl-10 pr-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0F172A] focus:ring-2 focus:ring-slate-900/10"
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 2. Visual Category Grid (2-Column Tap Tiles) */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">What type of issue is it?</h2>
          <p className="text-xs text-slate-500">Tap the closest category to route to the right trade.</p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {CATEGORY_TILES.map((tile, idx) => {
            const Icon = tile.icon;
            const isSelected = category === tile.id;
            const isLastOdd = idx === CATEGORY_TILES.length - 1 && CATEGORY_TILES.length % 2 === 1;
            return (
              <button
                key={tile.id}
                type="button"
                id={`category-tile-${tile.id}`}
                onClick={() => setCategory(tile.id)}
                className={`min-h-16 p-3 rounded-xl border text-left flex items-center gap-2.5 transition-all active:scale-[0.98] cursor-pointer ${
                  isLastOdd ? 'col-span-2' : ''
                } ${
                  isSelected
                    ? tile.selectedClass
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${tile.accentClass}`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 leading-tight">
                    {tile.label}
                  </div>
                  <div className="text-[11px] text-slate-500 leading-tight mt-0.5 line-clamp-1">
                    {tile.sublabel}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Urgency Selector Pills */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">How urgent is this?</h2>
          <p className="text-xs text-slate-500">Select priority so our team can schedule attendance.</p>
        </div>

        <div className="space-y-2" role="radiogroup" aria-label="Fault urgency">
          {URGENCY_OPTIONS.map((opt) => {
            const selected = urgency === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selected}
                id={`urgency-option-${opt.id}`}
                onClick={() => setUrgency(opt.id)}
                className={`w-full min-h-12 px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                  selected
                    ? opt.activeClass
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      selected ? 'border-slate-900' : 'border-slate-300'
                    }`}
                  >
                    {selected && <span className={`w-2 h-2 rounded-full ${opt.dotClass}`} />}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 leading-tight">{opt.label}</div>
                    <div className="text-xs text-slate-600 leading-snug">{opt.subtitle}</div>
                  </div>
                </div>
                <span className="text-[11px] font-mono font-bold text-slate-600 bg-white/90 border border-slate-200 px-2 py-0.5 rounded-md shrink-0">
                  {opt.badgeText}
                </span>
              </button>
            );
          })}
        </div>

        {urgency === 'emergency' && (
          <div
            id="emergency-phone-callout"
            className="rounded-xl bg-rose-50 border border-rose-300 p-3.5 flex items-start gap-3 animate-fadeIn"
          >
            <div className="w-9 h-9 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0 mt-0.5">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="space-y-1.5 min-w-0 flex-1">
              <p className="text-xs font-extrabold text-rose-950">
                Immediate Safety or Active Flood? Call Now
              </p>
              <p className="text-xs text-rose-900 leading-relaxed">
                For gas smells, active flooding, fire hazards, or total power loss, call 24/7 Estates Security immediately:
              </p>
              <a
                href={`tel:${EMERGENCY_ESTATES_PHONE.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-2 h-10 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Call 24/7 Estates: {EMERGENCY_ESTATES_PHONE}</span>
              </a>
            </div>
          </div>
        )}
      </section>

      {/* 4. Fault Description & Mobile Camera Upload */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3.5">
        <div>
          <label
            htmlFor="portal-fault-description"
            className="block text-sm font-bold text-slate-900 mb-1"
          >
            Describe the fault <span className="text-rose-600">*</span>
          </label>
          <textarea
            id="portal-fault-description"
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what's wrong..."
            className="w-full p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0F172A] focus:ring-2 focus:ring-slate-900/10 resize-none"
          />
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">
              Add Photos <span className="font-normal text-slate-500">(optional, up to 5)</span>
            </span>
            <span className="text-[11px] font-mono text-slate-500 tabular-nums">
              {photos.length}/5
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            onChange={handlePhotoSelect}
            className="sr-only"
            aria-label="Upload or capture fault photos"
          />

          <button
            type="button"
            disabled={photos.length >= 5}
            onClick={() => fileInputRef.current?.click()}
            className="w-full h-12 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 disabled:opacity-50 text-slate-700 font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Camera className="w-4.5 h-4.5 text-slate-600" />
            <span>
              {photos.length >= 5 ? 'Maximum 5 photos attached' : 'Take Photo or Choose from Gallery'}
            </span>
          </button>

          {photos.length > 0 && (
            <div className="grid grid-cols-5 gap-2 pt-1">
              {photos.map((photo) => (
                <div
                  key={photo.id}
                  className="relative aspect-square rounded-xl overflow-hidden border border-slate-200 bg-slate-100"
                >
                  <img
                    src={photo.url}
                    alt={photo.name}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemovePhoto(photo.id)}
                    aria-label={`Remove photo ${photo.name}`}
                    className="absolute top-1 right-1 w-6 h-6 rounded-full bg-slate-900/80 text-white flex items-center justify-center hover:bg-rose-600 transition cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. Contact Details (No Login Required) */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Your Details</h2>
          <p className="text-xs text-slate-500">
            No account needed — we only use these to send your live tracking link.
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="portal-requester-name" className="block text-xs font-bold text-slate-700 mb-1">
              Full Name <span className="text-rose-600">*</span>
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="portal-requester-name"
                type="text"
                required
                autoComplete="name"
                value={requesterName}
                onChange={(e) => setRequesterName(e.target.value)}
                placeholder="e.g., Hannah Patel"
                className="w-full h-12 pl-10 pr-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0F172A] focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
          </div>

          <div>
            <label htmlFor="portal-requester-email" className="block text-xs font-bold text-slate-700 mb-1">
              Email Address <span className="text-rose-600">*</span>
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="portal-requester-email"
                type="email"
                required
                autoComplete="email"
                value={requesterEmail}
                onChange={(e) => setRequesterEmail(e.target.value)}
                placeholder="name@college.ac.uk"
                className="w-full h-12 pl-10 pr-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0F172A] focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
          </div>

          <div>
            <label htmlFor="portal-requester-phone" className="block text-xs font-bold text-slate-700 mb-1">
              Mobile Number <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="portal-requester-phone"
                type="tel"
                autoComplete="tel"
                value={requesterPhone}
                onChange={(e) => setRequesterPhone(e.target.value)}
                placeholder="07700 900123"
                className="w-full h-12 pl-10 pr-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0F172A] focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
              <Info className="w-3 h-3 shrink-0" />
              <span>Optional — helps attending engineers coordinate room access quickly.</span>
            </p>
          </div>
        </div>
      </section>

      {/* 6. 24-Hour Duplicate Ticket Interception (409 POTENTIAL_DUPLICATE) */}
      {duplicateConflict && (
        <section
          ref={duplicateCardRef}
          id="duplicate-ticket-interception-card"
          className="rounded-2xl bg-amber-50 border-2 border-amber-400 p-4 shadow-sm space-y-3.5 animate-fadeIn"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-extrabold text-amber-950">
                  Already Reported Nearby
                </h3>
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-200/80 text-amber-950">
                  409 · 24h Match
                </span>
              </div>
              <p className="text-xs text-amber-900 leading-relaxed">
                {duplicateConflict.message}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-amber-200 p-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-extrabold text-slate-900">
                {duplicateConflict.existingTicket.woNumber}
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                {formatStatusLabel(duplicateConflict.existingTicket.status)}
              </span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              {duplicateConflict.existingTicket.summary}
            </p>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              id="btn-track-existing-ticket"
              onClick={() => onOpenTracker(duplicateConflict.existingTicket)}
              className="w-full h-12 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-xs transition cursor-pointer"
            >
              <span>Track Existing Ticket Instead</span>
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              id="btn-submit-separate-issue"
              disabled={isSubmitting}
              onClick={() => void performSubmit(true)}
              className="w-full h-12 rounded-xl bg-white hover:bg-amber-100/70 border border-amber-300 text-amber-950 font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <span>No, Submit as Separate Issue</span>
            </button>
          </div>
        </section>
      )}

      {formError && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-3 text-xs font-semibold text-rose-800 flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{formError}</span>
        </div>
      )}

      {/* Primary Submit CTA */}
      <button
        type="submit"
        id="btn-submit-occupant-fault"
        disabled={isSubmitting}
        className="w-full h-13 rounded-2xl bg-[#EA580C] hover:bg-[#C2410C] active:scale-[0.99] disabled:opacity-60 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="w-4.5 h-4.5 animate-spin" />
            <span>Submitting Fault Report...</span>
          </>
        ) : (
          <>
            <Send className="w-4 h-4" />
            <span>Submit Fault Report</span>
          </>
        )}
      </button>
    </form>
  );
};
