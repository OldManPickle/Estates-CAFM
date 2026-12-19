import React, { useState } from 'react';
import { 
  X, 
  Wrench, 
  Clock, 
  Calendar, 
  CheckCircle2, 
  AlertTriangle, 
  UserCheck, 
  ArrowRight,
  ShieldCheck,
  FileText,
  Package,
  Layers,
  HelpCircle
} from 'lucide-react';
import { CalloutRecord, CalloutStatus, ManagedTeamMember } from '../../types';
import { isInHouseCallout } from '../../utils/calloutStorage';

interface UpdateCalloutModalProps {
  isOpen: boolean;
  onClose: () => void;
  callout: CalloutRecord | null;
  onSave: (updated: CalloutRecord) => void;
  teamMembers?: ManagedTeamMember[];
  currentUser?: string | null;
}

export const UpdateCalloutModal: React.FC<UpdateCalloutModalProps> = ({
  isOpen,
  onClose,
  callout,
  onSave,
  teamMembers = [],
  currentUser,
}) => {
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
  const [engineerNotes, setEngineerNotes] = useState<string>(
    callout.engineerNotes || ''
  );

  // Resolution status toggle: true = Closed, false = Ongoing
  const [isResolved, setIsResolved] = useState<boolean>(
    callout.status === 'closed' || callout.isResolved
  );

  // Ongoing Issues fields (if NOT resolved)
  const [unresolvedReason, setUnresolvedReason] = useState<string>(
    callout.unresolvedReason || ''
  );
  const [partsRequired, setPartsRequired] = useState<string>(
    callout.partsRequired || ''
  );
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
  const [resolutionNotes, setResolutionNotes] = useState<string>(
    callout.resolutionNotes || ''
  );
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

    // Determine target category
    let finalStatus: CalloutStatus = 'active';
    if (contractorAttended) {
      if (isResolved) {
        finalStatus = 'closed';
      } else {
        finalStatus = 'ongoing';
      }
    } else {
      finalStatus = 'active';
    }

    const updatedRecord: CalloutRecord = {
      ...callout,
      contractorAttended,
      attendedDateTime: contractorAttended ? new Date(attendedDateTime).toISOString() : undefined,
      attendingEngineerName: contractorAttended ? attendingEngineerName.trim() : undefined,
      engineerNotes: contractorAttended ? engineerNotes.trim() : undefined,
      isResolved,
      status: finalStatus,
      // Ongoing fields
      unresolvedReason: !isResolved ? unresolvedReason.trim() : undefined,
      partsRequired: !isResolved ? partsRequired.trim() : undefined,
      temporaryMitigations: !isResolved ? temporaryMitigations.trim() : undefined,
      nextScheduledVisit: !isResolved && nextScheduledVisit ? nextScheduledVisit : undefined,
      // Resolved fields
      resolvedDateTime: isResolved ? new Date(resolvedDateTime).toISOString() : undefined,
      resolutionNotes: isResolved ? resolutionNotes.trim() : undefined,
      signedOffBy: isResolved ? signedOffBy.trim() : undefined,
      updatedAt: new Date().toISOString(),
      updatedBy: currentUser || 'Estates Staff',
    };

    onSave(updatedRecord);
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[1px] animate-fadeIn"
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 shadow-2xl border-l border-slate-200 dark:border-slate-800 w-full max-w-2xl h-full flex flex-col overflow-hidden animate-drawer-slide-in"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white p-5 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold text-xs text-amber-300 bg-amber-950/60 border border-amber-800/80 px-2 py-0.5 rounded">
                {callout.referenceNumber}
              </span>
              <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded ${
                callout.priority === 'Emergency'
                  ? 'bg-red-600/30 text-red-300 border border-red-500/40'
                  : callout.priority === 'Urgent'
                  ? 'bg-amber-600/30 text-amber-300 border border-amber-500/40'
                  : 'bg-blue-600/30 text-blue-300 border border-blue-500/40'
              }`}>
                {callout.priority} Priority
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight mt-1">
              Update Callout & Engineer Attendance
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-2 rounded-lg hover:bg-slate-800 transition cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Callout Summary Pill */}
        <div className="bg-slate-100 dark:bg-slate-800/70 px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div>
            <span className="font-bold text-slate-900 dark:text-white">
              {callout.assetCode} - {callout.assetDescription}
            </span>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {inHouse ? (
                <>
                  Assigned Team:{' '}
                  <strong className="text-teal-700 dark:text-teal-300">{callout.contractorName}</strong>
                  {callout.assignedEngineerName ? ` (${callout.assignedEngineerName})` : ''}
                </>
              ) : (
                <>
                  Contractor:{' '}
                  <strong className="text-slate-700 dark:text-slate-300">{callout.contractorName}</strong> ({callout.contractorPhone || 'No Phone'})
                </>
              )}
            </p>
          </div>
          <span className="text-[11px] text-slate-500">
            Dispatched: {new Date(callout.calloutDateTime).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}
          </span>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-lg flex items-center gap-2 text-xs font-semibold text-red-800 dark:text-red-300 animate-fadeIn">
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Section 1: Engineer Attendance */}
          <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                {inHouse ? 'In-House Engineer Attendance' : 'Contractor Engineer Attendance'}
              </label>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={contractorAttended}
                  onChange={(e) => setContractorAttended(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-300 dark:bg-slate-600 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 dark:after:border-slate-500 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                <span className="ml-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {contractorAttended ? 'Engineer Attended Site' : 'Awaiting Attendance'}
                </span>
              </label>
            </div>

            {contractorAttended && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Date & Time Attended <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 absolute left-3 top-2.5 text-slate-400 pointer-events-none" />
                    <input
                      type="datetime-local"
                      value={attendedDateTime}
                      onChange={(e) => setAttendedDateTime(e.target.value)}
                      required={contractorAttended}
                      className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {inHouse ? 'Attending In-House Engineer' : 'Attending Engineer Name'} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    list={inHouse && activeTeamMembers.length > 0 ? 'inhouse-attending-engineers' : undefined}
                    value={attendingEngineerName}
                    onChange={(e) => setAttendingEngineerName(e.target.value)}
                    required={contractorAttended}
                    placeholder={
                      inHouse
                        ? 'Select or enter in-house engineer name'
                        : 'e.g. John Taylor (Apex Senior Tech)'
                    }
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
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
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                Engineer's Notes When They Arrived / Diagnostic Work <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={3}
                value={engineerNotes}
                onChange={(e) => setEngineerNotes(e.target.value)}
                required={contractorAttended}
                placeholder="Record what the engineer inspected upon arrival, technical diagnostic readings, physical findings, and work completed on site..."
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
              />
            </div>
          )}

          {/* Section 3: Resolution Status Assessment (Radio Cards) */}
          {contractorAttended && (
            <div className="pt-1">
              <label className="block text-xs font-bold text-slate-900 dark:text-slate-100 mb-2">
                Has the issue been completely resolved? <span className="text-red-500">*</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Option NO -> Ongoing Issue */}
                <button
                  type="button"
                  onClick={() => setIsResolved(false)}
                  className={`p-3.5 rounded-xl border-2 text-left transition cursor-pointer flex items-start gap-3 ${
                    !isResolved
                      ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/40 ring-1 ring-amber-500'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className={`p-2 rounded-lg shrink-0 ${
                    !isResolved ? 'bg-amber-500 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
                  }`}>
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                      No, Defect Ongoing
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Move to <strong>Ongoing Issues</strong> section. Requires parts, quote, or follow-up visit.
                    </p>
                  </div>
                </button>

                {/* Option YES -> Closed Callout */}
                <button
                  type="button"
                  onClick={() => setIsResolved(true)}
                  className={`p-3.5 rounded-xl border-2 text-left transition cursor-pointer flex items-start gap-3 ${
                    isResolved
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 ring-1 ring-emerald-500'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className={`p-2 rounded-lg shrink-0 ${
                    isResolved ? 'bg-emerald-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
                  }`}>
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                      Yes, Fully Resolved
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Move to <strong>Closed Callouts</strong>. Equipment tested and safe to return to service.
                    </p>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Section 4A: Ongoing Issues Tracking (When NOT resolved) */}
          {contractorAttended && !isResolved && (
            <div className="bg-amber-50/80 dark:bg-amber-950/30 p-4 rounded-xl border border-amber-300 dark:border-amber-800/60 space-y-3 animate-fadeIn">
              <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-bold text-xs">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>Ongoing Defect Management Tracking</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  Why could the issue not be fixed today? <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={unresolvedReason}
                  onChange={(e) => setUnresolvedReason(e.target.value)}
                  required={!isResolved}
                  placeholder="e.g. Burner control actuator failed; specialized part required from Germany"
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1 flex items-center gap-1">
                    <Package className="w-3.5 h-3.5 text-amber-600" />
                    Parts / Spares Required
                  </label>
                  <input
                    type="text"
                    value={partsRequired}
                    onChange={(e) => setPartsRequired(e.target.value)}
                    placeholder="e.g. Siemens LFL1.333 Burner Control Unit"
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                    Next Scheduled Return Visit Date
                  </label>
                  <input
                    type="date"
                    value={nextScheduledVisit}
                    onChange={(e) => setNextScheduledVisit(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  Temporary Operational Mitigations in Place
                </label>
                <textarea
                  rows={2}
                  value={temporaryMitigations}
                  onChange={(e) => setTemporaryMitigations(e.target.value)}
                  placeholder="e.g. Boiler 01 isolated at gas cock and circuit breaker locked off. Boiler 02 bearing full campus load. Danger tag affixed."
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                />
              </div>
            </div>
          )}

          {/* Section 4B: Closed Callout Verification (When resolved) */}
          {contractorAttended && isResolved && (
            <div className="bg-emerald-50/80 dark:bg-emerald-950/30 p-4 rounded-xl border border-emerald-300 dark:border-emerald-800/60 space-y-3 animate-fadeIn">
              <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200 font-bold text-xs">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Job Completion & Handover Verification</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                    Date & Time Resolved <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    value={resolvedDateTime}
                    onChange={(e) => setResolvedDateTime(e.target.value)}
                    required={isResolved}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                    Estates Staff Sign-Off <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={signedOffBy}
                    onChange={(e) => setSignedOffBy(e.target.value)}
                    required={isResolved}
                    placeholder="Staff member verifying fix"
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  Resolution Notes & Final Testing <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={2}
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  required={isResolved}
                  placeholder="Describe final commissioning, functional tests performed (e.g. proof pull test passed, flame signal verified, heating restored)..."
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                />
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`px-5 py-2 text-xs font-bold text-white rounded-lg transition shadow-sm hover:shadow flex items-center gap-2 cursor-pointer ${
                isResolved
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : contractorAttended
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Save Attendance & Update Callout
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
