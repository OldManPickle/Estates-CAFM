import React from 'react';
import { 
  X, 
  PhoneCall, 
  Wrench, 
  Building2, 
  MapPin, 
  Calendar, 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  Printer, 
  User, 
  Users,
  ShieldCheck, 
  Package, 
  ShieldAlert, 
  Edit3,
  ExternalLink,
  History
} from 'lucide-react';
import { AssetItem, CalloutRecord } from '../../types';
import { isInHouseCallout } from '../../utils/calloutStorage';

interface CalloutDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  callout: CalloutRecord | null;
  onOpenUpdateModal: (callout: CalloutRecord) => void;
  linkedAsset?: AssetItem | null;
  onOpenAssetCard?: (asset: AssetItem) => void;
  onOpenAssetMaintenanceLog?: (asset: AssetItem, callout: CalloutRecord) => void;
}

export const CalloutDetailModal: React.FC<CalloutDetailModalProps> = ({
  isOpen,
  onClose,
  callout,
  onOpenUpdateModal,
  linkedAsset,
  onOpenAssetCard,
  onOpenAssetMaintenanceLog,
}) => {
  if (!isOpen || !callout) return null;

  const inHouse = isInHouseCallout(callout);

  const handlePrint = () => {
    window.print();
  };

  const getStatusBadge = () => {
    switch (callout.status) {
      case 'active':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-900 border border-blue-300 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-800">
            <span className="w-2 h-2 rounded-full bg-blue-600 animate-ping"></span>
            Active Dispatched
          </span>
        );
      case 'ongoing':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            Ongoing Unresolved Defect
          </span>
        );
      case 'closed':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Closed & Resolved
          </span>
        );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto animate-fadeIn"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-3xl overflow-hidden my-auto animate-scaleUp print:border-none print:shadow-none print:max-w-full">
        {/* Header */}
        <div className="bg-slate-900 text-white p-5 flex items-center justify-between border-b border-slate-800 print:bg-white print:text-black">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-400 flex items-center justify-center shrink-0">
              <PhoneCall className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-sm text-amber-300 print:text-black">
                  {callout.referenceNumber}
                </span>
                <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded ${
                  callout.priority === 'Emergency'
                    ? 'bg-red-500/30 text-red-300 border border-red-500/40'
                    : callout.priority === 'Urgent'
                    ? 'bg-amber-500/30 text-amber-300 border border-amber-500/40'
                    : 'bg-blue-500/30 text-blue-300 border border-blue-500/40'
                }`}>
                  {callout.priority} Priority
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight mt-0.5 print:text-black">
                Maintenance Callout Record & Lifecycle
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <button
              onClick={handlePrint}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              title="Print Callout Slip"
            >
              <Printer className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Status Banner */}
          <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">Current Status:</span>
              {getStatusBadge()}
            </div>
            <span className="text-xs text-slate-500 font-mono">
              Logged by: <strong>{callout.loggedBy}</strong> ({new Date(callout.calloutDateTime).toLocaleString('en-GB')})
            </span>
          </div>

          {/* Asset & Contractor Two-Column Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Linked Asset */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col justify-between gap-2.5">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400 flex items-center gap-1.5 mb-2">
                  <Wrench className="w-3.5 h-3.5" />
                  Linked Equipment Asset
                </span>
                {linkedAsset && onOpenAssetCard ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAssetCard(linkedAsset);
                    }}
                    className="group text-left block w-full cursor-pointer"
                    title="Open Asset Card (Passport)"
                  >
                    <div className="font-mono text-xs font-bold text-blue-700 dark:text-blue-300 group-hover:underline bg-white dark:bg-slate-800 px-2 py-1 rounded border border-blue-200 dark:border-blue-800 inline-flex items-center gap-1.5 mb-1">
                      <span>{linkedAsset.assetCode || callout.assetCode}</span>
                      <ExternalLink className="w-3 h-3 opacity-70" />
                    </div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-blue-300 transition-colors">
                      {linkedAsset.assetDescription || callout.assetDescription}
                    </h4>
                  </button>
                ) : (
                  <>
                    <div className="font-mono text-xs font-bold text-slate-900 dark:text-white bg-white dark:bg-slate-800 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 inline-block mb-1">
                      {callout.assetCode}
                    </div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {callout.assetDescription}
                    </h4>
                  </>
                )}
                <div className="mt-2 text-[11px] text-slate-500 space-y-1">
                  <p className="flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-slate-400" />
                    Building: <strong>{callout.building}</strong>
                  </p>
                  {callout.location && (
                    <p className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      Location: <strong>{callout.location}</strong>
                    </p>
                  )}
                  {callout.assetSystem && (
                    <p className="text-[10px] font-semibold text-slate-400">
                      System: {callout.assetSystem}
                    </p>
                  )}
                </div>
              </div>

              {linkedAsset && (onOpenAssetCard || onOpenAssetMaintenanceLog) && (
                <div className="print:hidden flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200 dark:border-slate-700">
                  {onOpenAssetCard && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAssetCard(linkedAsset);
                      }}
                      className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg inline-flex items-center gap-1 transition cursor-pointer"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Open Asset Card</span>
                    </button>
                  )}
                  {onOpenAssetMaintenanceLog && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAssetMaintenanceLog(linkedAsset, callout);
                      }}
                      className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-blue-800 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 rounded-lg inline-flex items-center gap-1 transition cursor-pointer"
                    >
                      <History className="w-3 h-3" />
                      <span>Asset Maintenance Log</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Linked Contractor or In-House Team */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <span
                className={`text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 mb-2 ${
                  inHouse
                    ? 'text-teal-700 dark:text-teal-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {inHouse ? (
                  <>
                    <Users className="w-3.5 h-3.5" />
                    In-House Engineer Team
                  </>
                ) : (
                  <>
                    <PhoneCall className="w-3.5 h-3.5" />
                    Called Out Contractor
                  </>
                )}
              </span>
              <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {callout.contractorName}
              </h4>
              <div className="mt-2 text-[11px] text-slate-500 space-y-1">
                {inHouse && callout.assignedEngineerName && (
                  <p className="text-slate-700 dark:text-slate-300">
                    Assigned Engineer: <strong>{callout.assignedEngineerName}</strong>
                  </p>
                )}
                {!inHouse && callout.contractorPhone && (
                  <p className="font-bold text-blue-600 dark:text-blue-400">
                    Telephone: {callout.contractorPhone}
                  </p>
                )}
                {callout.tradeCategory && (
                  <p className="text-slate-600 dark:text-slate-400">
                    {inHouse ? 'Discipline' : 'Trade'}: <strong>{callout.tradeCategory}</strong>
                  </p>
                )}
                <p className="text-[10px] text-slate-400 pt-1">
                  {inHouse ? 'Dispatch Type: Internal Estates Team' : `Contractor ID: ${callout.contractorId}`}
                </p>
              </div>
            </div>
          </div>

          {/* Section: Reported Defect */}
          <div className="p-4 rounded-xl bg-red-50/50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/40">
            <span className="text-[10px] font-black uppercase tracking-wider text-red-700 dark:text-red-400 flex items-center gap-1.5 mb-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              Initial Defect / Fault Logged
            </span>
            <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap font-medium">
              {callout.defectDescription}
            </p>
          </div>

          {/* Section: Engineer Attendance & Notes */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5" />
                {inHouse
                  ? 'In-House Engineer Attendance & Arrival Diagnostic'
                  : 'Contractor Engineer Attendance & Arrival Diagnostic'}
              </span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                callout.contractorAttended
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
              }`}>
                {callout.contractorAttended ? 'Attended on Site' : 'Pending Attendance'}
              </span>
            </div>

            {callout.contractorAttended ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-400 pb-2 border-b border-slate-200 dark:border-slate-700">
                  <p>
                    Attending Engineer: <strong className="text-slate-900 dark:text-white">{callout.attendingEngineerName || 'Unspecified'}</strong>
                  </p>
                  <p>
                    Arrival Date & Time: <strong className="text-slate-900 dark:text-white">{callout.attendedDateTime ? new Date(callout.attendedDateTime).toLocaleString('en-GB') : 'Recorded'}</strong>
                  </p>
                </div>
                <div>
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Engineer Findings & Work Completed:
                  </span>
                  <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed bg-white dark:bg-slate-800 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
                    {callout.engineerNotes || 'No additional notes provided by engineer.'}
                  </p>
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-500 italic py-2">
                {inHouse
                  ? `In-house engineer${callout.assignedEngineerName ? ` (${callout.assignedEngineerName})` : ''} has not yet recorded site attendance. Dispatched with priority SLA (${callout.priority}).`
                  : `Contractor engineer has not yet arrived on site. Dispatched with priority SLA (${callout.priority}).`}
              </p>
            )}
          </div>

          {/* Section: Ongoing Defect Tracking (If status is Ongoing) */}
          {callout.status === 'ongoing' && (
            <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/40 border-2 border-amber-400/80 dark:border-amber-700 space-y-3">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                Ongoing Defect & Follow-Up Requirements
              </span>

              {callout.unresolvedReason && (
                <div>
                  <span className="text-[11px] font-bold text-amber-950 dark:text-amber-200 block mb-0.5">
                    Reason Unresolved:
                  </span>
                  <p className="text-xs text-slate-800 dark:text-slate-200 bg-white/80 dark:bg-slate-800 p-2.5 rounded-lg border border-amber-200 dark:border-amber-800">
                    {callout.unresolvedReason}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {callout.partsRequired && (
                  <div>
                    <span className="text-[11px] font-bold text-amber-950 dark:text-amber-200 flex items-center gap-1 mb-0.5">
                      <Package className="w-3.5 h-3.5 text-amber-600" />
                      Parts / Spares Required:
                    </span>
                    <p className="text-xs text-slate-800 dark:text-slate-200 bg-white/80 dark:bg-slate-800 p-2 rounded-lg border border-amber-200 dark:border-amber-800">
                      {callout.partsRequired}
                    </p>
                  </div>
                )}

                {callout.nextScheduledVisit && (
                  <div>
                    <span className="text-[11px] font-bold text-amber-950 dark:text-amber-200 flex items-center gap-1 mb-0.5">
                      <Calendar className="w-3.5 h-3.5 text-amber-600" />
                      Next Return Visit ETA:
                    </span>
                    <p className="text-xs font-mono font-bold text-slate-900 dark:text-slate-100 bg-white/80 dark:bg-slate-800 p-2 rounded-lg border border-amber-200 dark:border-amber-800">
                      {callout.nextScheduledVisit}
                    </p>
                  </div>
                )}
              </div>

              {callout.temporaryMitigations && (
                <div>
                  <span className="text-[11px] font-bold text-amber-950 dark:text-amber-200 block mb-0.5">
                    Temporary Mitigations / Isolations:
                  </span>
                  <p className="text-xs text-slate-800 dark:text-slate-200 bg-white/80 dark:bg-slate-800 p-2.5 rounded-lg border border-amber-200 dark:border-amber-800">
                    {callout.temporaryMitigations}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Section: Resolution & Sign-Off (If Closed) */}
          {callout.status === 'closed' && (
            <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 space-y-2.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Job Completion & Estates Sign-Off
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 dark:text-slate-300">
                <p>
                  Resolved On: <strong className="text-slate-900 dark:text-white">{callout.resolvedDateTime ? new Date(callout.resolvedDateTime).toLocaleString('en-GB') : 'Recorded'}</strong>
                </p>
                <p>
                  Signed Off By: <strong className="text-slate-900 dark:text-white">{callout.signedOffBy || 'Estates Staff'}</strong>
                </p>
              </div>
              {callout.resolutionNotes && (
                <div className="pt-1">
                  <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 block mb-1">
                    Resolution Verification & Tests:
                  </span>
                  <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed bg-white dark:bg-slate-800 p-3 rounded-lg border border-emerald-200 dark:border-emerald-800">
                    {callout.resolutionNotes}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition cursor-pointer"
          >
            Close
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Slip
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenUpdateModal(callout);
              }}
              className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Update / Log Attendance
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
