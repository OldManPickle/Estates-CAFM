import React, { useState } from 'react';
import {
  X,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  UserCheck,
  ShieldCheck,
  FileText,
  Package,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { CalloutRecord, CalloutStatus, ManagedTeamMember } from '../../types';
import { isInHouseCallout } from '../../utils/calloutStorage';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';

interface UpdateCalloutModalProps {
  isOpen: boolean;
  onClose: () => void;
  callout: CalloutRecord | null;
  onSave: (updated: CalloutRecord) => void;
  teamMembers?: ManagedTeamMember[];
  currentUser?: string | null;
}

const INPUT_CLASS =
  'w-full min-w-0 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-600 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-600/15 dark:focus:ring-blue-400/20 outline-none transition-colors';

const LABEL_CLASS = 'block text-xs font-semibold text-slate-700 dark:text-slate-300';

export const UpdateCalloutModal: React.FC<UpdateCalloutModalProps> = ({
  isOpen,
  onClose,
  callout,
  onSave,
  teamMembers = [],
  currentUser,
}) => {
  const [isMaximized, setIsMaximized] = useState(false);

  if (!isOpen || !callout) return null;

  const inHouse = isInHouseCallout(callout);
  const activeTeamMembers = teamMembers
    .filter((m) => m.status !== 'suspended')
    .sort((a, b) => a.name.localeCompare(b.name));

  const nowLocal = new Date().toISOString().slice(0, 16);

  // Attendance fields
  const [contractorAttended, setContractorAttended] = useState<boolean>(
    callout.contractorAttended !== undefined ? callout.contractorAttended : true
  );
  const [attendedDateTime, setAttendedDateTime] = useState<string>(
    callout.attendedDateTime ? callout.attendedDateTime.slice(0, 16) : nowLocal
  );
  const [attendingEngineerName, setAttendingEngineerName] = useState<string>(
    callout.attendingEngineerName || callout.assignedEngineerName || ''
  );
  const [engineerNotes, setEngineerNotes] = useState<string>(callout.engineerNotes || '');

  // Resolution status toggle: true = Closed, false = Ongoing
  const [isResolved, setIsResolved] = useState<boolean>(
    callout.status === 'closed' || callout.isResolved
  );

  // Ongoing Issues fields (if NOT resolved)
  const [unresolvedReason, setUnresolvedReason] = useState<string>(callout.unresolvedReason || '');
  const [partsRequired, setPartsRequired] = useState<string>(callout.partsRequired || '');
  const [temporaryMitigations, setTemporaryMitigations] = useState<string>(
    callout.temporaryMitigations || ''
  );
  const [nextScheduledVisit, setNextScheduledVisit] = useState<string>(
    callout.nextScheduledVisit || ''
  );

  // Closed fields (if resolved)
  const [resolvedDateTime, setResolvedDateTime] = useState<string>(
    callout.resolvedDateTime ? callout.resolvedDateTime.slice(0, 16) : nowLocal
  );
  const [resolutionNotes, setResolutionNotes] = useState<string>(callout.resolutionNotes || '');
  const [signedOffBy, setSignedOffBy] = useState<string>(
    callout.signedOffBy || currentUser || 'Estates Staff'
  );

  const [error, setError] = useState<string>('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (contractorAttended && !attendingEngineerName.trim()) {
      setError(
        inHouse
          ? "Please provide the attending in-house engineer's name."
          : "Please provide the attending contractor engineer's name."
      );
      return;
    }

    if (contractorAttended && !engineerNotes.trim()) {
      setError("Please enter the engineer's diagnostic or arrival work notes.");
      return;
    }

    if (isResolved) {
      if (!resolutionNotes.trim()) {
        setError('Please describe how the issue was successfully resolved.');
        return;
      }
    } else {
      if (contractorAttended && !unresolvedReason.trim()) {
        setError('Please explain why the issue could not be resolved during this visit.');
        return;
      }
    }

    let finalStatus: CalloutStatus = 'active';
    if (contractorAttended) {
      finalStatus = isResolved ? 'closed' : 'ongoing';
    }

    const updatedRecord: CalloutRecord = {
      ...callout,
      contractorAttended,
      attendedDateTime: contractorAttended ? new Date(attendedDateTime).toISOString() : undefined,
      attendingEngineerName: contractorAttended ? attendingEngineerName.trim() : undefined,
      engineerNotes: contractorAttended ? engineerNotes.trim() : undefined,
      isResolved,
      status: finalStatus,
      unresolvedReason: !isResolved ? unresolvedReason.trim() : undefined,
      partsRequired: !isResolved ? partsRequired.trim() : undefined,
      temporaryMitigations: !isResolved ? temporaryMitigations.trim() : undefined,
      nextScheduledVisit: !isResolved && nextScheduledVisit ? nextScheduledVisit : undefined,
      resolvedDateTime: isResolved ? new Date(resolvedDateTime).toISOString() : undefined,
      resolutionNotes: isResolved ? resolutionNotes.trim() : undefined,
      signedOffBy: isResolved ? signedOffBy.trim() : undefined,
      updatedAt: new Date().toISOString(),
      updatedBy: currentUser || 'Estates Staff',
    };

    onSave(updatedRecord);
    onClose();
  };

  const priorityTextClass =
    callout.priority === 'Emergency'
      ? 'text-rose-400'
      : callout.priority === 'Urgent'
      ? 'text-amber-300'
      : 'text-blue-300';

  return (
    <SlideOverDrawer
      size="3xl"
      isMaximized={isMaximized}
      ariaLabel={`Update Job ${callout.referenceNumber}`}
      onClose={onClose}
    >
      {/* Unified Dark Drawer Header */}
      <header className="shrink-0 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 px-5 sm:px-6 py-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border mt-0.5 ${
                inHouse
                  ? 'bg-teal-600/20 border-teal-500/40 text-teal-300'
                  : 'bg-blue-600/20 border-blue-500/40 text-blue-300'
              }`}
            >
              <UserCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-[11px] font-mono text-slate-400">
                <span className="font-semibold text-blue-300">
                  {callout.referenceNumber}
                </span>
                <span className="text-slate-600">·</span>
                <span className={`font-semibold ${priorityTextClass}`}>
                  {callout.priority} Priority
                </span>
                <span className="text-slate-600">·</span>
                <span className="font-sans font-medium text-slate-300">
                  {inHouse ? 'In-House Reactive' : 'External Contractor'}
                </span>
              </div>
              <h2 className="text-base font-bold tracking-tight text-white leading-snug">
                Update Attendance &amp; Job Outcome
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsMaximized(!isMaximized)}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title={isMaximized ? 'Restore drawer width' : 'Expand drawer'}
              aria-label={isMaximized ? 'Restore drawer width' : 'Expand drawer'}
            >
              {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Close panel"
              title="Close panel"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Subtle Context Strip */}
      <div className="shrink-0 bg-slate-50/70 dark:bg-slate-900/80 px-5 sm:px-6 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="min-w-0">
          <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
            {callout.assetCode}
          </span>
          <span className="mx-1.5 text-slate-300 dark:text-slate-700">·</span>
          <span className="font-medium text-slate-700 dark:text-slate-300">
            {callout.assetDescription}
          </span>
          <span className="mx-1.5 text-slate-300 dark:text-slate-700">·</span>
          <span className="text-slate-500 dark:text-slate-400">
            {inHouse ? (
              <>
                Team:{' '}
                <strong className="font-medium text-teal-700 dark:text-teal-300">
                  {callout.contractorName}
                </strong>
                {callout.assignedEngineerName ? ` (${callout.assignedEngineerName})` : ''}
              </>
            ) : (
              <>
                Contractor:{' '}
                <strong className="font-medium text-slate-700 dark:text-slate-300">
                  {callout.contractorName}
                </strong>
                {callout.contractorPhone ? ` (${callout.contractorPhone})` : ''}
              </>
            )}
          </span>
        </div>
        <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
          Dispatched{' '}
          {new Date(callout.calloutDateTime).toLocaleString('en-GB', {
            dateStyle: 'short',
            timeStyle: 'short',
          })}
        </span>
      </div>

      {/* Form Container: Scrollable Content + Sticky Footer */}
      <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 py-5 space-y-5 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300">
          {error && (
            <div className="px-3.5 py-2.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl flex items-center gap-2 text-xs font-semibold text-rose-800 dark:text-rose-300">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {/* Section 1: Engineer Attendance */}
          <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>
                  {inHouse ? 'In-House Engineer Attendance' : 'Contractor Engineer Attendance'}
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={contractorAttended}
                  onChange={(e) => setContractorAttended(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-300 dark:bg-slate-600 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 dark:after:border-slate-500 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-700" />
                <span className="ml-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {contractorAttended ? 'Attended on site' : 'Awaiting attendance'}
                </span>
              </label>
            </div>

            {contractorAttended && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="space-y-1.5">
                  <label className={LABEL_CLASS}>
                    Date &amp; Time Attended <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 absolute left-3 top-2.5 text-slate-400 pointer-events-none" />
                    <input
                      type="datetime-local"
                      value={attendedDateTime}
                      onChange={(e) => setAttendedDateTime(e.target.value)}
                      required={contractorAttended}
                      className={`${INPUT_CLASS} pl-9 font-mono tabular-nums`}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className={LABEL_CLASS}>
                    {inHouse ? 'Attending In-House Engineer' : 'Attending Engineer Name'}{' '}
                    <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    list={
                      inHouse && activeTeamMembers.length > 0
                        ? 'inhouse-attending-engineers'
                        : undefined
                    }
                    value={attendingEngineerName}
                    onChange={(e) => setAttendingEngineerName(e.target.value)}
                    required={contractorAttended}
                    placeholder={
                      inHouse
                        ? 'Select or enter in-house engineer name'
                        : 'e.g. John Taylor (Senior Tech)'
                    }
                    className={INPUT_CLASS}
                  />
                  {inHouse && activeTeamMembers.length > 0 && (
                    <datalist id="inhouse-attending-engineers">
                      {activeTeamMembers.map((m) => (
                        <option key={m.id} value={m.name} />
                      ))}
                    </datalist>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Section 2: Engineer Arrival & Technical Notes */}
          {contractorAttended && (
            <div className="space-y-1.5">
              <label className={`${LABEL_CLASS} flex items-center gap-1.5`}>
                <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>
                  Engineer Diagnostic &amp; Work Notes <span className="text-rose-600">*</span>
                </span>
              </label>
              <textarea
                rows={3}
                value={engineerNotes}
                onChange={(e) => setEngineerNotes(e.target.value)}
                required={contractorAttended}
                placeholder="Record inspection findings, diagnostic readings, and work carried out on site..."
                className={INPUT_CLASS}
              />
            </div>
          )}

          {/* Section 3: Resolution Status Assessment */}
          {contractorAttended && (
            <div className="space-y-2">
              <label className={LABEL_CLASS}>
                Has the issue been completely resolved? <span className="text-rose-600">*</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setIsResolved(false)}
                  className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-3 ${
                    !isResolved
                      ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/35 ring-1 ring-amber-500'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div
                    className={`p-2 rounded-lg shrink-0 ${
                      !isResolved
                        ? 'bg-amber-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      No, Defect Ongoing
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Move to Ongoing Issues — requires parts, quote, or follow-up visit.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setIsResolved(true)}
                  className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-3 ${
                    isResolved
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/35 ring-1 ring-emerald-600'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div
                    className={`p-2 rounded-lg shrink-0 ${
                      isResolved
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Yes, Fully Resolved
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Close job — equipment tested and safe to return to service.
                    </p>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Section 4A: Ongoing Issues Tracking */}
          {contractorAttended && !isResolved && (
            <div className="p-4 rounded-xl bg-amber-50/60 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/70 space-y-4">
              <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-semibold text-sm">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>Ongoing Defect Tracking</span>
              </div>

              <div className="space-y-1.5">
                <label className={LABEL_CLASS}>
                  Why could the issue not be fixed today? <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={unresolvedReason}
                  onChange={(e) => setUnresolvedReason(e.target.value)}
                  required={!isResolved}
                  placeholder="e.g. Burner control actuator failed; replacement part on order"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className={`${LABEL_CLASS} flex items-center gap-1`}>
                    <Package className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>Parts / Spares Required</span>
                  </label>
                  <input
                    type="text"
                    value={partsRequired}
                    onChange={(e) => setPartsRequired(e.target.value)}
                    placeholder="e.g. Siemens LFL1.333 Control Unit"
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className={LABEL_CLASS}>Next Scheduled Return Visit</label>
                  <input
                    type="date"
                    value={nextScheduledVisit}
                    onChange={(e) => setNextScheduledVisit(e.target.value)}
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className={LABEL_CLASS}>Temporary Operational Mitigations</label>
                <textarea
                  rows={2}
                  value={temporaryMitigations}
                  onChange={(e) => setTemporaryMitigations(e.target.value)}
                  placeholder="e.g. Boiler 01 isolated and locked off; Boiler 02 carrying campus load."
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          )}

          {/* Section 4B: Closed Verification */}
          {contractorAttended && isResolved && (
            <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/70 space-y-4">
              <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200 font-semibold text-sm">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Job Completion &amp; Handover Verification</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className={LABEL_CLASS}>
                    Date &amp; Time Resolved <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    value={resolvedDateTime}
                    onChange={(e) => setResolvedDateTime(e.target.value)}
                    required={isResolved}
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className={LABEL_CLASS}>
                    Estates Staff Sign-Off <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={signedOffBy}
                    onChange={(e) => setSignedOffBy(e.target.value)}
                    required={isResolved}
                    placeholder="Staff member verifying fix"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className={LABEL_CLASS}>
                  Resolution Notes &amp; Final Testing <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={2}
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  required={isResolved}
                  placeholder="Describe final commissioning and functional tests performed..."
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          )}
        </div>

        {/* Sticky Bottom Action Footer — matching CAFM Editor */}
        <footer className="shrink-0 px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/75">
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`px-4 py-2 text-xs font-semibold text-white rounded-lg transition-colors shadow-2xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                isResolved
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : contractorAttended
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-blue-700 hover:bg-blue-800'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Save Attendance &amp; Update</span>
            </button>
          </div>
        </footer>
      </form>
    </SlideOverDrawer>
  );
};
