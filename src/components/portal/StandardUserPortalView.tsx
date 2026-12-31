import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Camera,
  Check,
  CheckCircle2,
  ClipboardList,
  FileText,
  Loader2,
  LogOut,
  MapPin,
  PlusCircle,
  QrCode,
  ThumbsDown,
  ThumbsUp,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AssetItem as Asset, CompanyRecord, ContractorQuote, PurchaseOrderRecord } from '../../types';
import {
  CreateReactiveJobInput,
  ReactiveBreakdownJob,
  ReactiveJobUrgency,
} from '../../types/reactiveJob';
import { PublicFaultCategory } from '../../types/tenantPortal';
import { DuplicateJobAlert, RbacActorContext } from '../../utils/rbac';
import { compressCameraPhotoToThumbnail } from '../../services/tenantPortalService';

type StandardPortalTab = 'report' | 'my-requests' | 'client-approvals';

interface StandardUserPortalViewProps {
  activeCompany: CompanyRecord;
  actor: RbacActorContext;
  /** Strictly own submitted jobs ONLY, already query-redacted (zero internalNotes/margins) */
  myRequests: ReactiveBreakdownJob[];
  /** Basic read-only assets ONLY (name/code/building/location — zero cost/history) */
  basicAssets: Asset[];
  /** Optional anonymous duplicate-job checker across today's open tenant tickets */
  checkDuplicateAlert: (query: {
    site?: string;
    location?: string;
    assetId?: string;
  }) => DuplicateJobAlert | null;
  /** Only populated when actor.isReadOnlyClientApprover === true (already query-redacted) */
  clientPurchaseOrders?: PurchaseOrderRecord[];
  clientQuotes?: ContractorQuote[];
  isLoading?: boolean;
  errorMessage?: string | null;
  onSubmitFault: (
    input: Omit<CreateReactiveJobInput, 'tenantId' | 'tenantSlug' | 'source'>
  ) => Promise<ReactiveBreakdownJob>;
  onConfirmResolution: (
    job: ReactiveBreakdownJob,
    confirmation: 'fixed' | 'still_an_issue',
    note?: string
  ) => Promise<void>;
  onSignOut?: () => void;
}

/**
 * Plain-language impact options — zero raw P1 / P2 / P3 SLA jargon.
 */
const PLAIN_LANGUAGE_IMPACTS: {
  id: string;
  label: string;
  detail: string;
  mappedUrgency: ReactiveJobUrgency;
}[] = [
  {
    id: 'minor',
    label: 'Minor inconvenience',
    detail: 'Can be scheduled as part of routine building maintenance.',
    mappedUrgency: 'Routine',
  },
  {
    id: 'room',
    label: 'Affects a room or team',
    detail: 'Needs prompt attention (e.g. no heating, active drip, door issue).',
    mappedUrgency: 'Urgent',
  },
  {
    id: 'safety',
    label: 'Urgent safety or building disruption',
    detail: 'Immediate hazard, power loss, flood, or safety equipment issue.',
    mappedUrgency: 'Emergency',
  },
];

const PLAIN_CATEGORIES: { value: PublicFaultCategory; label: string }[] = [
  { value: 'HVAC', label: 'Heating, Cooling & Air' },
  { value: 'Plumbing', label: 'Water, Taps & Toilets' },
  { value: 'Electrical', label: 'Lighting & Power' },
  { value: 'Fabric', label: 'Doors, Windows & Room Fixtures' },
  { value: 'Fire/Safety', label: 'Safety & Security' },
  { value: 'Other', label: 'Something Else' },
];

/**
 * Clean 4-step horizontal status stepper for Standard Users:
 * Logged -> Assigned -> In Progress -> Completed
 */
function getFourStepIndex(job: ReactiveBreakdownJob): number {
  if (job.status === 'completed') return 3;
  if (job.status === 'ongoing') return 2;
  if (job.assignedEngineerId || job.assignedEngineerName) return 1;
  return 0;
}

const FOUR_STEP_LABELS = ['Logged', 'Assigned', 'In Progress', 'Completed'] as const;

export const StandardUserPortalView: React.FC<StandardUserPortalViewProps> = ({
  activeCompany,
  actor,
  myRequests,
  basicAssets,
  checkDuplicateAlert,
  clientPurchaseOrders = [],
  clientQuotes = [],
  isLoading = false,
  errorMessage = null,
  onSubmitFault,
  onConfirmResolution,
  onSignOut,
}) => {
  const [activeTab, setActiveTab] = useState<StandardPortalTab>('report');
  const [site, setSite] = useState('');
  const [location, setLocation] = useState('');
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [category, setCategory] = useState<PublicFaultCategory>('HVAC');
  const [impactId, setImpactId] = useState<string>('minor');
  const [description, setDescription] = useState('');
  const [photoThumbnail, setPhotoThumbnail] = useState<string | undefined>(undefined);
  const [followedDuplicates, setFollowedDuplicates] = useState<DuplicateJobAlert[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // 1-tap Fixed / Still an issue follow-up state
  const [stillIssueJobId, setStillIssueJobId] = useState<string | null>(null);
  const [stillIssueNote, setStillIssueNote] = useState('');
  const [confirmingJobId, setConfirmingJobId] = useState<string | null>(null);

  // Own profile & notification preferences drawer (only settings accessible to standard_user)
  const prefsStorageKey = `estates_std_prefs_${actor.uid || actor.username || actor.displayName}`;
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [emailUpdatesEnabled, setEmailUpdatesEnabled] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(prefsStorageKey) || '{}');
      return typeof saved.emailUpdatesEnabled === 'boolean' ? saved.emailUpdatesEnabled : true;
    } catch {
      return true;
    }
  });
  const [completionPromptEnabled, setCompletionPromptEnabled] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(prefsStorageKey) || '{}');
      return typeof saved.completionPromptEnabled === 'boolean' ? saved.completionPromptEnabled : true;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        prefsStorageKey,
        JSON.stringify({ emailUpdatesEnabled, completionPromptEnabled })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [prefsStorageKey, emailUpdatesEnabled, completionPromptEnabled]);

  const sites = useMemo(() => {
    const s = new Set<string>();
    for (const a of basicAssets) {
      if (a.building) s.add(a.building);
    }
    return Array.from(s).sort();
  }, [basicAssets]);

  useEffect(() => {
    if (!site && sites.length > 0) {
      setSite(sites[0]);
    }
  }, [sites, site]);

  // Support QR-code URL auto-fill (?asset=...&location=...&site=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const qrAssetParam = params.get('asset') || params.get('assetCode');
    const qrLocParam = params.get('location');
    const qrSiteParam = params.get('site');

    if (qrAssetParam) {
      const matched = basicAssets.find(
        (a) =>
          a.id === qrAssetParam ||
          a.assetCode.toLowerCase() === qrAssetParam.trim().toLowerCase()
      );
      if (matched) {
        setSelectedAssetId(matched.id);
        setSite(matched.building);
        setLocation(matched.location);
      }
    } else {
      if (qrSiteParam) setSite(qrSiteParam);
      if (qrLocParam) setLocation(qrLocParam);
    }
  }, [basicAssets]);

  // Live anonymous duplicate-job deflection check on same room/asset reported today
  const duplicateAlert = useMemo(
    () =>
      checkDuplicateAlert({
        site,
        location,
        assetId: selectedAssetId || undefined,
      }),
    [checkDuplicateAlert, site, location, selectedAssetId]
  );

  const handleQrAssetPick = (assetId: string) => {
    setSelectedAssetId(assetId);
    const matched = basicAssets.find((a) => a.id === assetId);
    if (matched) {
      setSite(matched.building);
      setLocation(matched.location);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!location.trim() || description.trim().length < 3) {
      setNotice({
        type: 'error',
        message: 'Please tell us where the problem is and briefly describe what needs fixing.',
      });
      return;
    }
    const impact =
      PLAIN_LANGUAGE_IMPACTS.find((i) => i.id === impactId) || PLAIN_LANGUAGE_IMPACTS[0];
    const matchedAsset = basicAssets.find((a) => a.id === selectedAssetId);

    setIsSubmitting(true);
    setNotice(null);
    try {
      const created = await onSubmitFault({
        site: site || activeCompany.name,
        location: location.trim(),
        assetId: matchedAsset?.id,
        assetCode: matchedAsset?.assetCode,
        assetDescription: matchedAsset?.assetDescription,
        category,
        urgency: impact.mappedUrgency,
        isStatutory: category === 'Fire/Safety',
        description: description.trim(),
        reporterUid: actor.uid,
        reporterName: actor.displayName,
        reporterEmail: actor.email,
        photoThumbnail,
        createdBy: actor.displayName,
      });
      setDescription('');
      setLocation('');
      setSelectedAssetId('');
      setPhotoThumbnail(undefined);
      setNotice({
        type: 'success',
        message: `Thanks — your request (${created.referenceNumber}) has been logged with the Estates team.`,
      });
      setActiveTab('my-requests');
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not submit your request.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirm = async (
    job: ReactiveBreakdownJob,
    confirmation: 'fixed' | 'still_an_issue',
    note?: string
  ) => {
    setConfirmingJobId(job.id);
    setNotice(null);
    try {
      await onConfirmResolution(job, confirmation, note);
      setStillIssueJobId(null);
      setStillIssueNote('');
      setNotice({
        type: 'success',
        message:
          confirmation === 'fixed'
            ? `Thank you for confirming ${job.referenceNumber} is fixed.`
            : `We have notified the Estates team that ${job.referenceNumber} still needs attention.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not save your confirmation.',
      });
    } finally {
      setConfirmingJobId(null);
    }
  };

  const showClientCommercialTab = actor.isReadOnlyClientApprover;

  return (
    <div
      id="standard-user-portal-view"
      className="min-h-screen bg-[#F8F9FA] text-[#111827] flex flex-col"
    >
      {/* Ultra-Minimal Portal Top Bar (Zero sidebar, zero admin navigation) */}
      <header className="bg-white border-b border-[#E5E7EB]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-[#111827] truncate">
              {activeCompany.name} · Fault Portal
            </h1>
            <p className="text-xs text-[#6B7280] truncate">
              Signed in as {actor.displayName}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              id="standard-portal-profile-btn"
              type="button"
              onClick={() => setIsProfileOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-[#E5E7EB] text-[#111827] hover:bg-[#F3F4F6] cursor-pointer"
            >
              <UserIcon className="w-3.5 h-3.5 text-[#6B7280]" />
              <span className="hidden sm:inline">Preferences</span>
            </button>
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-[#E5E7EB] text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            )}
          </div>
        </div>

        {/* Minimal 2-Tab Navigation (Report a Fault | My Requests [+ Client Approvals only if flagged]) */}
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pb-3 flex flex-wrap items-center gap-2">
          <button
            id="standard-tab-report"
            type="button"
            onClick={() => setActiveTab('report')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
              activeTab === 'report'
                ? 'bg-[#111827] text-white border-[#111827]'
                : 'bg-white text-[#111827] border-[#E5E7EB] hover:bg-[#F3F4F6]'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            <span>Report a Fault</span>
          </button>

          <button
            id="standard-tab-my-requests"
            type="button"
            onClick={() => setActiveTab('my-requests')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
              activeTab === 'my-requests'
                ? 'bg-[#111827] text-white border-[#111827]'
                : 'bg-white text-[#111827] border-[#E5E7EB] hover:bg-[#F3F4F6]'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            <span>My Requests</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-xs font-mono ${
                activeTab === 'my-requests'
                  ? 'bg-white/20 text-white'
                  : 'bg-[#F3F4F6] text-[#111827]'
              }`}
            >
              {myRequests.length + followedDuplicates.length}
            </span>
          </button>

          {showClientCommercialTab && (
            <button
              id="standard-tab-client-approvals"
              type="button"
              onClick={() => setActiveTab('client-approvals')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
                activeTab === 'client-approvals'
                  ? 'bg-[#111827] text-white border-[#111827]'
                  : 'bg-white text-[#111827] border-[#E5E7EB] hover:bg-[#F3F4F6]'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Commercial Summary</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Portal Body */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 flex items-start gap-2.5"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-sm flex items-center justify-between gap-3 ${
              notice.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-800'
                : 'border-[#E5E7EB] bg-white text-[#111827]'
            }`}
          >
            <div className="flex items-center gap-2">
              {notice.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
              <span>{notice.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="p-1 text-[#6B7280] hover:text-[#111827] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 space-y-3 animate-pulse">
            <div className="h-4 w-48 bg-[#E5E7EB] rounded" />
            <div className="h-10 w-full bg-[#F3F4F6] rounded-lg" />
            <div className="h-24 w-full bg-[#F3F4F6] rounded-lg" />
          </div>
        ) : activeTab === 'report' ? (
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-7 space-y-5"
          >
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-[#111827]">Report a Fault</h2>
              <p className="text-sm text-[#6B7280]">
                Tell us what needs attention — no technical codes needed.
              </p>
            </div>

            {/* Optional QR / Equipment Auto-Fill (Read-only basic name/location only) */}
            <div className="rounded-xl border border-[#E5E7EB] bg-[#F8F9FA] p-3.5 space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#111827]">
                <QrCode className="w-3.5 h-3.5 text-[#6B7280]" />
                <span>QR Tag or Equipment (Optional — auto-fills location)</span>
              </label>
              <select
                id="standard-portal-asset-select"
                value={selectedAssetId}
                onChange={(e) => handleQrAssetPick(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] bg-white text-sm text-[#111827]"
              >
                <option value="">General room or area (no QR tag)</option>
                {basicAssets.slice(0, 60).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.assetDescription} ({a.building} · {a.location})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1">Building</label>
                <select
                  value={site}
                  onChange={(e) => setSite(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-[#E5E7EB] bg-white text-sm text-[#111827]"
                >
                  {sites.length === 0 ? (
                    <option value={activeCompany.name}>{activeCompany.name}</option>
                  ) : (
                    sites.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1">
                  Room or Area
                </label>
                <input
                  id="standard-portal-location-input"
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Room 204, Main Reception, Kitchen"
                  className="w-full px-3 py-2.5 rounded-lg border border-[#E5E7EB] bg-white text-sm text-[#111827]"
                />
              </div>
            </div>

            {/* Anonymous Duplicate-Job Deflection Banner */}
            {duplicateAlert && (
              <div
                id="standard-duplicate-alert-banner"
                className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-amber-900">
                      Already reported today — follow existing ticket ({duplicateAlert.referenceNumber})
                    </p>
                    <p className="text-xs text-amber-800">
                      An open request for {duplicateAlert.site} · {duplicateAlert.location} is already
                      being handled by the Estates team.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFollowedDuplicates((prev) =>
                      prev.some((d) => d.referenceNumber === duplicateAlert.referenceNumber)
                        ? prev
                        : [duplicateAlert, ...prev]
                    );
                    setNotice({
                      type: 'success',
                      message: `You are now following existing ticket ${duplicateAlert.referenceNumber}.`,
                    });
                    setActiveTab('my-requests');
                  }}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#111827] text-white hover:bg-black cursor-pointer shrink-0"
                >
                  Follow Existing Ticket
                </button>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#111827] mb-1">
                What type of issue is it?
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as PublicFaultCategory)}
                className="w-full px-3 py-2.5 rounded-lg border border-[#E5E7EB] bg-white text-sm text-[#111827]"
              >
                {PLAIN_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Plain-Language Impact Selector (Zero raw P1/P2/P3 jargon) */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#111827]">
                How is this affecting people?
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {PLAIN_LANGUAGE_IMPACTS.map((opt) => {
                  const selected = impactId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setImpactId(opt.id)}
                      className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#111827] bg-[#F8F9FA] ring-1 ring-[#111827]'
                          : 'border-[#E5E7EB] bg-white hover:bg-[#F8F9FA]'
                      }`}
                    >
                      <p className="text-xs font-bold text-[#111827]">{opt.label}</p>
                      <p className="text-[11px] text-[#6B7280] mt-1 leading-relaxed">{opt.detail}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111827] mb-1">
                What&apos;s wrong?
              </label>
              <textarea
                id="standard-portal-description-input"
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Radiator is cold and dripping slightly onto the carpet."
                className="w-full px-3 py-2.5 rounded-lg border border-[#E5E7EB] bg-white text-sm text-[#111827]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] text-xs font-semibold text-[#111827] hover:bg-[#F3F4F6] cursor-pointer">
                <Camera className="w-4 h-4 text-[#6B7280]" />
                <span>{photoThumbnail ? 'Photo Added' : 'Add a Photo (Optional)'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const compressed = await compressCameraPhotoToThumbnail(file);
                      setPhotoThumbnail(compressed);
                    } catch (err) {
                      setNotice({
                        type: 'error',
                        message:
                          err instanceof Error
                            ? err.message
                            : 'Could not attach image. Please try another photo.',
                      });
                    }
                  }}
                />
              </label>

              <button
                id="standard-portal-submit-btn"
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-[#111827] text-white hover:bg-black transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Send Request</span>
              </button>
            </div>
          </form>
        ) : activeTab === 'my-requests' ? (
          <section className="space-y-4">
            {myRequests.length === 0 && followedDuplicates.length === 0 ? (
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-10 text-center space-y-2">
                <ClipboardList className="w-8 h-8 text-[#6B7280] mx-auto" />
                <p className="text-sm font-semibold text-[#111827]">
                  You haven&apos;t reported any faults yet
                </p>
                <p className="text-xs text-[#6B7280]">
                  When you submit a fault, you can track its progress here step by step.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('report')}
                  className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#111827] text-white cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Report a Fault</span>
                </button>
              </div>
            ) : (
              <>
                {followedDuplicates.map((dup) => (
                  <div
                    key={dup.referenceNumber}
                    className="rounded-xl border border-[#E5E7EB] bg-white p-4 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#111827]">
                        {dup.referenceNumber} · Following Existing Ticket
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F3F4F6] text-[#111827]">
                        {dup.status === 'ongoing' ? 'In Progress' : 'Logged'}
                      </span>
                    </div>
                    <p className="text-xs text-[#6B7280]">
                      {dup.site} · {dup.location}
                    </p>
                  </div>
                ))}

                {myRequests.map((job) => {
                  const stepIdx = getFourStepIndex(job);
                  const isBusy = confirmingJobId === job.id;
                  return (
                    <article
                      key={job.id}
                      data-testid={`standard-request-card-${job.id}`}
                      className="rounded-2xl border border-[#E5E7EB] bg-white p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#111827]">
                              {job.referenceNumber}
                            </span>
                            <span className="text-xs text-[#6B7280]">
                              {new Date(job.createdAt).toLocaleDateString('en-GB', {
                                day: '2-digit',
                                month: 'short',
                              })}
                            </span>
                          </div>
                          <p className="text-sm font-semibold text-[#111827]">{job.description}</p>
                          <p className="text-xs text-[#6B7280] flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" />
                            <span>
                              {job.site} · {job.location}
                            </span>
                          </p>
                        </div>

                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB]">
                          {FOUR_STEP_LABELS[stepIdx]}
                        </span>
                      </div>

                      {/* Clean 4-Step Horizontal Status Stepper: Logged -> Assigned -> In Progress -> Completed */}
                      <div
                        aria-label="Request progress"
                        className="grid grid-cols-4 gap-2 pt-1"
                      >
                        {FOUR_STEP_LABELS.map((label, idx) => {
                          const isDone = idx <= stepIdx;
                          return (
                            <div key={label} className="space-y-1.5">
                              <div
                                className={`h-1.5 rounded-full transition-colors ${
                                  isDone ? 'bg-[#111827]' : 'bg-[#E5E7EB]'
                                }`}
                              />
                              <div className="flex items-center gap-1 text-[11px]">
                                {isDone && <Check className="w-3 h-3 text-[#111827] shrink-0" />}
                                <span
                                  className={
                                    isDone
                                      ? 'font-semibold text-[#111827]'
                                      : 'text-[#6B7280]'
                                  }
                                >
                                  {label}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Two-Way Client-Facing Updates Thread (never internalNotes) */}
                      {Array.isArray(job.clientUpdates) && job.clientUpdates.length > 0 && (
                        <div className="rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] p-3 space-y-2">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                            Estates Team Updates
                          </p>
                          <div className="space-y-1.5">
                            {job.clientUpdates.slice(-4).map((cu) => (
                              <div key={cu.id} className="text-xs text-[#111827] flex items-start justify-between gap-2">
                                <span>
                                  <span className="font-semibold">{cu.authorName}: </span>
                                  {cu.text}
                                </span>
                                <span className="text-[10px] text-[#6B7280] shrink-0">
                                  {new Date(cu.timestamp).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Client-Facing Completion Summary (never internalNotes) */}
                      {job.completionSummary && (
                        <div className="rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] px-3.5 py-2.5 text-xs text-[#111827]">
                          <span className="font-semibold">Resolution Summary: </span>
                          {job.completionSummary}
                        </div>
                      )}

                      {/* Post-Completion 1-Tap Fixed / Still an issue Confirmation Window */}
                      {job.status === 'completed' && !job.requesterConfirmation && (
                        <div className="rounded-xl border border-[#E5E7EB] bg-[#F8F9FA] p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <p className="text-xs font-semibold text-[#111827]">
                              Is everything resolved to your satisfaction?
                            </p>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleConfirm(job, 'fixed')}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#111827] text-white hover:bg-black cursor-pointer disabled:opacity-50"
                              >
                                <ThumbsUp className="w-3.5 h-3.5" />
                                <span>Fixed</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  setStillIssueJobId(stillIssueJobId === job.id ? null : job.id)
                                }
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white border border-amber-300 text-amber-900 hover:bg-amber-50 cursor-pointer disabled:opacity-50"
                              >
                                <ThumbsDown className="w-3.5 h-3.5" />
                                <span>Still an issue</span>
                              </button>
                            </div>
                          </div>

                          {stillIssueJobId === job.id && (
                            <div className="space-y-2 pt-2 border-t border-[#E5E7EB]">
                              <input
                                type="text"
                                value={stillIssueNote}
                                onChange={(e) => setStillIssueNote(e.target.value)}
                                placeholder="Briefly tell us what is still happening..."
                                className="w-full px-3 py-2 rounded-lg border border-[#E5E7EB] bg-white text-xs text-[#111827]"
                              />
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleConfirm(job, 'still_an_issue', stillIssueNote)
                                  }
                                  className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 text-white hover:bg-amber-700 cursor-pointer"
                                >
                                  Re-open &amp; Notify Estates Team
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {job.requesterConfirmation && (
                        <div className="text-xs text-[#6B7280] flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>
                            {job.requesterConfirmation === 'fixed'
                              ? 'You confirmed this issue is fixed.'
                              : 'Flagged as still an issue — Estates team notified.'}
                          </span>
                        </div>
                      )}
                    </article>
                  );
                })}
              </>
            )}
          </section>
        ) : (
          /* Read-Only Client Commercial Summary (ONLY if isReadOnlyClientApprover === true; margins & raw supplier quotes stripped at query layer) */
          <section className="space-y-4">
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
              <h2 className="text-sm font-bold text-[#111827]">
                Client Commercial Summary (Read-Only)
              </h2>
              <p className="text-xs text-[#6B7280] mt-0.5">
                Showing approved client totals and scope only. Internal margins, cost-centre notes,
                and raw supplier quote breakdowns are stripped automatically.
              </p>
            </div>

            {clientPurchaseOrders.length === 0 && clientQuotes.length === 0 ? (
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-8 text-center text-sm text-[#6B7280]">
                No client-facing Purchase Orders or Quotes available yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {clientPurchaseOrders.map((po) => (
                  <div
                    key={po.id}
                    className="rounded-xl border border-[#E5E7EB] bg-white p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#111827]">
                          {po.poNumber}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F3F4F6] text-[#111827]">
                          {po.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#111827]">{po.title}</p>
                      <p className="text-xs text-[#6B7280]">
                        {po.building || activeCompany.name}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-[#6B7280]">Client Total (Inc. VAT)</p>
                      <p className="text-base font-bold font-mono text-[#111827]">
                        £{(po.clientGrossAmount ?? po.grossAmount).toLocaleString('en-GB', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Own Profile & Notification Preferences Drawer (Only settings allowed for standard_user) */}
      {isProfileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Profile and notification preferences"
          className="fixed inset-0 z-50 bg-black/35 flex justify-end"
        >
          <div className="w-full max-w-sm bg-white h-full border-l border-[#E5E7EB] p-5 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
                <h3 className="text-sm font-bold text-[#111827]">Profile &amp; Notifications</h3>
                <button
                  type="button"
                  onClick={() => setIsProfileOpen(false)}
                  className="p-1 text-[#6B7280] hover:text-[#111827] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-xl border border-[#E5E7EB] bg-[#F8F9FA] p-3.5 space-y-1">
                <p className="text-sm font-bold text-[#111827]">{actor.displayName}</p>
                <p className="text-xs text-[#6B7280]">{actor.email || actor.username || 'Standard User'}</p>
                <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white border border-[#E5E7EB] text-[#111827]">
                  Standard User
                  {actor.isReadOnlyClientApprover ? ' · Client Approver (Read-Only)' : ''}
                </span>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#6B7280] flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5" />
                  <span>Notification Preferences</span>
                </p>
                <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#E5E7EB] cursor-pointer">
                  <span className="text-xs font-medium text-[#111827]">
                    Status updates when my fault is assigned or started
                  </span>
                  <input
                    type="checkbox"
                    checked={emailUpdatesEnabled}
                    onChange={(e) => setEmailUpdatesEnabled(e.target.checked)}
                    className="accent-[#111827]"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#E5E7EB] cursor-pointer">
                  <span className="text-xs font-medium text-[#111827]">
                    Ask me to confirm &ldquo;Fixed / Still an issue&rdquo; on completion
                  </span>
                  <input
                    type="checkbox"
                    checked={completionPromptEnabled}
                    onChange={(e) => setCompletionPromptEnabled(e.target.checked)}
                    className="accent-[#111827]"
                  />
                </label>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsProfileOpen(false)}
              className="w-full py-2.5 rounded-xl text-xs font-semibold bg-[#111827] text-white cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
