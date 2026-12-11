import React, { useState } from 'react';
import { 
  Building2, 
  X, 
  Phone, 
  PhoneCall, 
  Mail, 
  User, 
  MapPin, 
  ShieldCheck, 
  AlertTriangle, 
  Calendar, 
  Clock, 
  Copy, 
  Check, 
  CheckCircle2,
  Edit3, 
  Layers, 
  ArrowRight,
  ExternalLink
} from 'lucide-react';
import { ContractorSupplier, AssetItem } from '../../types';
import { doesAssetMatchContractor } from '../../utils/storage';
import { isAssetPpmDueOrOverdue, isAssetPpmOverdue } from '../../utils/ppmCompletion';

interface ContractorPassportModalProps {
  isOpen: boolean;
  contractor: ContractorSupplier | null;
  assets?: AssetItem[];
  onClose: () => void;
  onEdit?: (contractor: ContractorSupplier) => void;
  onViewContractorAssets?: (companyName: string) => void;
  onCompleteAssetPpm?: (asset: AssetItem, contractorName: string) => void;
  onCompleteContractorPpms?: (contractor: ContractorSupplier, linkedAssets: AssetItem[]) => void;
}

export const ContractorPassportModal: React.FC<ContractorPassportModalProps> = ({
  isOpen,
  contractor,
  assets = [],
  onClose,
  onEdit,
  onViewContractorAssets,
  onCompleteAssetPpm,
  onCompleteContractorPpms,
}) => {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  if (!isOpen || !contractor) return null;

  const handleCopy = (fieldKey: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldKey);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Find assets assigned to this contractor
  const assignedAssets = assets.filter((a) =>
    doesAssetMatchContractor(a.assignedTo, contractor.companyName)
  );

  const isSuspended = contractor.status === 'Suspended';
  const isInactive = contractor.status === 'Inactive';

  // Check insurance expiry
  let insuranceStatus: 'valid' | 'expiring_soon' | 'expired' | 'unknown' = 'unknown';
  if (contractor.insuranceExpiry) {
    const today = new Date();
    const expDate = new Date(contractor.insuranceExpiry);
    const diffDays = Math.ceil((expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) {
      insuranceStatus = 'expired';
    } else if (diffDays <= 60) {
      insuranceStatus = 'expiring_soon';
    } else {
      insuranceStatus = 'valid';
    }
  }

  return (
    <div
      id="contractor-passport-modal-backdrop"
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contractor-passport-title"
    >
      <div
        id="contractor-passport-dialog"
        className="bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-700 rounded-xl shadow-2xl max-w-3xl w-full max-h-[92vh] flex flex-col animate-in fade-in zoom-in-95 duration-150 overflow-hidden"
      >
        {/* Modal Header */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between border-b-2 border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-blue-700 text-white shadow-xs">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 id="contractor-passport-title" className="text-base sm:text-lg font-black uppercase tracking-wider">
                  {contractor.companyName}
                </h2>
                <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                  contractor.status === 'Active'
                    ? 'bg-emerald-500 text-white'
                    : contractor.status === 'Suspended'
                    ? 'bg-amber-500 text-white'
                    : 'bg-slate-500 text-white'
                }`}>
                  {contractor.status}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 font-medium mt-0.5">
                Contractor &amp; Supplier Information Passport • Account: <span className="font-mono text-white font-bold">{contractor.accountNumber}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onEdit && (
              <button
                id="passport-edit-contractor-btn"
                type="button"
                onClick={() => onEdit(contractor)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-700 hover:bg-blue-600 text-white text-xs font-black uppercase rounded-lg transition cursor-pointer shadow-xs"
                title="Edit contractor profile"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Edit Profile</span>
              </button>
            )}
            <button
              id="close-contractor-passport-btn"
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Suspended Warning Notice */}
          {isSuspended && (
            <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-200 rounded-xl text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <strong className="font-black uppercase tracking-wider block">Compliance Hold / Suspended Vendor</strong>
                <p className="mt-0.5 text-amber-900 dark:text-amber-300/90 font-medium">
                  This contractor is currently suspended from estate work orders pending documentation or compliance review. Do not issue work permits or keys without Estates Director sign-off.
                </p>
              </div>
            </div>
          )}

          {/* Quick Metrics & Badges */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-50 dark:bg-slate-800/60 border-2 border-slate-200 dark:border-slate-700 rounded-lg p-3">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-400 block">Trade Specialism</span>
              <span className="text-xs font-black text-slate-900 dark:text-white uppercase block mt-1">{contractor.tradeCategory}</span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/60 border-2 border-slate-200 dark:border-slate-700 rounded-lg p-3">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-400 block">Account Ref</span>
              <div className="flex items-center gap-1.5 mt-1">
                <span className="font-mono text-xs font-black text-slate-800 dark:text-slate-200">{contractor.accountNumber}</span>
                <button
                  type="button"
                  onClick={() => handleCopy('accountNumber', contractor.accountNumber)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  title="Copy account reference"
                >
                  {copiedField === 'accountNumber' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/60 border-2 border-slate-200 dark:border-slate-700 rounded-lg p-3">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-400 block">SLA Response</span>
              <span className="text-xs font-bold text-blue-900 dark:text-blue-300 block mt-1">{contractor.slaLevel || 'Standard Terms'}</span>
            </div>
            <div className="bg-blue-50 dark:bg-blue-950/50 border-2 border-blue-200 dark:border-blue-800 rounded-lg p-3">
              <span className="text-[10px] font-black uppercase tracking-wider text-blue-800 dark:text-blue-300 block">Assigned CAFM Assets</span>
              <span className="text-lg font-black text-blue-950 dark:text-blue-200 block mt-0.5">{assignedAssets.length} Assets</span>
            </div>
          </div>

          {/* Emergency Escalation Banner */}
          <div className="bg-red-50 dark:bg-red-950/40 border-2 border-red-300 dark:border-red-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-red-700 text-white rounded-lg">
                <PhoneCall className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-red-900 dark:text-red-300 block">
                  24/7 Out-of-Hours Emergency Escalation Line
                </span>
                <a
                  href={`tel:${contractor.emergencyPhone.replace(/\s+/g, '')}`}
                  className="font-mono text-base sm:text-lg font-black text-red-950 dark:text-red-200 hover:underline"
                >
                  {contractor.emergencyPhone}
                </a>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy('emergencyPhone', contractor.emergencyPhone)}
                className="px-3 py-2 bg-white dark:bg-slate-800 border-2 border-red-200 dark:border-red-800 hover:border-red-400 dark:hover:border-red-600 text-red-900 dark:text-red-200 rounded-lg text-xs font-bold uppercase transition flex items-center gap-1.5 cursor-pointer"
                title="Copy phone number"
              >
                {copiedField === 'emergencyPhone' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 stroke-[3]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>Copy</span>
              </button>
              <a
                id="passport-emergency-call-btn"
                href={`tel:${contractor.emergencyPhone.replace(/\s+/g, '')}`}
                className="px-4 py-2 bg-red-700 hover:bg-red-800 dark:bg-red-600 dark:hover:bg-red-500 text-white rounded-lg text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>Call Hotline</span>
              </a>
            </div>
          </div>

          {/* Contact Details & Office Communication */}
          <div className="bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 shadow-xs">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
              <User className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              Primary Contact &amp; Office Details
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {/* Primary Contact */}
              <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-200 dark:border-slate-700 space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-400 block">Lead Contact Name</span>
                <span className="text-sm font-bold text-slate-900 dark:text-white block">{contractor.primaryContactName}</span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">Designated Account Manager</span>
              </div>

              {/* Office Phone */}
              <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-200 dark:border-slate-700 space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-400 block">Standard Office Line</span>
                <div className="flex items-center justify-between">
                  <a
                    href={`tel:${contractor.officePhone.replace(/\s+/g, '')}`}
                    className="font-mono text-sm font-bold text-blue-900 dark:text-blue-300 hover:underline"
                  >
                    {contractor.officePhone}
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopy('officePhone', contractor.officePhone)}
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    title="Copy office phone"
                  >
                    {copiedField === 'officePhone' ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Email Address */}
              <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-200 dark:border-slate-700 space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-400 block">Dispatch / Billing Email</span>
                <div className="flex items-center justify-between">
                  <a
                    href={`mailto:${contractor.email}`}
                    className="font-medium text-blue-800 dark:text-blue-400 hover:underline truncate mr-2"
                  >
                    {contractor.email}
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopy('email', contractor.email)}
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0 cursor-pointer"
                    title="Copy email"
                  >
                    {copiedField === 'email' ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Physical Address */}
              <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-200 dark:border-slate-700 space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-400 block">Registered Address</span>
                <div className="flex items-start gap-1.5 text-slate-700 dark:text-slate-300">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0 mt-0.5" />
                  <span className="text-xs">{contractor.address || 'London & Home Counties Depot'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Compliance, Insurance & Contract Schedule */}
          <div className="bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 shadow-xs">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              Compliance, Insurance &amp; Service Agreement
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              {/* Public Liability Insurance */}
              <div className={`p-3 rounded-lg border-2 ${
                insuranceStatus === 'expired'
                  ? 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 text-red-950 dark:text-red-200'
                  : insuranceStatus === 'expiring_soon'
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-200'
                  : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
              }`}>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">Public Liability Expiry</span>
                <div className="flex items-center gap-1.5 mt-1 font-mono font-bold text-xs">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{contractor.insuranceExpiry || 'Document on File'}</span>
                </div>
                {insuranceStatus === 'expired' && (
                  <span className="text-[10px] font-black text-red-700 dark:text-red-400 uppercase block mt-1">Expired - Renew Required</span>
                )}
                {insuranceStatus === 'expiring_soon' && (
                  <span className="text-[10px] font-black text-amber-700 dark:text-amber-400 uppercase block mt-1">Expiring within 60 days</span>
                )}
              </div>

              {/* Contract Renewal Date */}
              <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border-2 border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">Contract Renewal Date</span>
                <div className="flex items-center gap-1.5 mt-1 font-mono font-bold text-xs text-slate-800 dark:text-slate-200">
                  <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                  <span>{contractor.contractRenewalDate || 'Annual Review'}</span>
                </div>
              </div>

              {/* SLA Details */}
              <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border-2 border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">SLA Commitment</span>
                <span className="text-xs font-bold text-slate-900 dark:text-white block mt-1">{contractor.slaLevel || 'Standard Response Terms'}</span>
              </div>
            </div>

            {/* Operational Notes */}
            {contractor.notes && (
              <div className="bg-blue-50/50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-lg p-3 text-xs text-slate-700 dark:text-slate-300 space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-blue-900 dark:text-blue-300 block">Operational Notes &amp; Access Guidance</span>
                <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap">{contractor.notes}</p>
              </div>
            )}
          </div>

          {/* Assigned CAFM Assets List */}
          <div className="bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                Equipment Assets Assigned ({assignedAssets.length})
              </h3>
              <div className="flex items-center gap-2 flex-wrap">
                {onCompleteContractorPpms && assignedAssets.length > 0 && (
                  <button
                    id="contractor-passport-complete-all-btn"
                    type="button"
                    onClick={() => onCompleteContractorPpms(contractor, assignedAssets)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-[11px] font-bold transition cursor-pointer shadow-2xs"
                    title={`Mark multiple PPMs done for ${contractor.companyName}`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Complete PPMs</span>
                  </button>
                )}
                {onViewContractorAssets && assignedAssets.length > 0 && (
                  <button
                    id="view-all-assigned-assets-btn"
                    type="button"
                    onClick={() => {
                      onViewContractorAssets(contractor.companyName);
                      onClose();
                    }}
                    className="text-xs font-black text-blue-800 dark:text-blue-400 hover:text-blue-950 dark:hover:text-blue-300 uppercase flex items-center gap-1 cursor-pointer"
                  >
                    <span>Filter in Register</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            {assignedAssets.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 italic py-2">
                No CAFM assets are currently linked to {contractor.companyName}. You can assign equipment to this contractor in the Asset Register or when registering new plant.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto">
                {assignedAssets.map((asset) => {
                  const overdue = isAssetPpmOverdue(asset);
                  const dueSoon = !overdue && isAssetPpmDueOrOverdue(asset, 30);

                  return (
                    <div key={asset.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-blue-900 dark:text-blue-400">{asset.assetCode}</span>
                          <span className="font-bold text-slate-800 dark:text-slate-200 truncate">{asset.assetDescription}</span>
                        </div>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                          {asset.building} • {asset.location || 'Location Not Specified'} • PPM: {asset.ppmFrequency}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`font-mono tabular-nums text-[10px] font-bold px-2 py-0.5 rounded inline-flex items-center gap-1 ${
                            overdue
                              ? 'ppm-overdue-pulse bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
                              : dueSoon
                              ? 'ppm-due-soon-pulse bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                              : 'compliance-status-badge text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {overdue && <AlertTriangle className="w-2.5 h-2.5 text-rose-600 dark:text-rose-400 ppm-overdue-icon-pulse" />}
                          <span>
                            {overdue
                              ? `Overdue · ${asset.nextDueDate}`
                              : `Due: ${asset.nextDueDate || 'Unscheduled'}`}
                          </span>
                        </span>
                        {onCompleteAssetPpm && (
                          <button
                            type="button"
                            onClick={() => onCompleteAssetPpm(asset, contractor.companyName)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 rounded text-[11px] font-bold transition cursor-pointer"
                            title={`Mark PPM done for ${asset.assetCode} and move next due date`}
                          >
                            <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            <span>Done</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="bg-slate-50 dark:bg-slate-900/90 px-5 py-3 border-t-2 border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium hidden sm:block">
            Contractor ID: <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{contractor.id}</span>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(contractor)}
                className="px-4 py-2 bg-blue-800 hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-500 text-white rounded-lg text-xs font-black uppercase tracking-wider transition cursor-pointer shadow-xs flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>
            )}

            <button
              id="close-passport-footer-btn"
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-bold uppercase transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
