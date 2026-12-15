import React, { useState, useEffect } from 'react';
import { AssetItem, SFG20Tier, BSRIARisk, ContractorSupplier, CalloutRecord } from '../types';
import { toNaturalLanguageSystem, getSystemCoverage } from '../utils/assetSystems';
import { getSFG20Meaning, getSFG20Code, inferSFG20Frequency, getSFG20FrequencyExplanation } from '../utils/sfg20Codes';
import { generateQrDataUrl, getAssetScanUrl } from '../utils/qrCodeGenerator';
import { findMatchingContractor } from '../utils/storage';
import { BRAND_ICON_SRC, BRAND_NAME } from '../utils/branding';
import { getCalloutsForAsset } from '../utils/calloutAssetLink';
import {
  X,
  QrCode,
  Calendar,
  Clock,
  ShieldAlert,
  User,
  CheckCircle2,
  AlertTriangle,
  Building,
  MapPin,
  Wrench,
  FileCheck2,
  Copy,
  Check,
  Printer,
  Edit3,
  ExternalLink,
  ShieldCheck,
  Flame,
  Zap,
  Info,
  CalendarCheck2,
  Building2,
  PhoneCall,
  Phone,
  Mail,
  History,
  Eye
} from 'lucide-react';

interface AssetPassportModalProps {
  asset: AssetItem | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenEdit?: (asset: AssetItem) => void;
  onOpenFullEditor?: (asset: AssetItem) => void;
  onOpenMaintenanceLog?: (asset: AssetItem, callout?: CalloutRecord) => void;
  onOpenStickerPrint?: (asset: AssetItem) => void;
  contractors?: ContractorSupplier[];
  onOpenContractorPassport?: (contractor: ContractorSupplier) => void;
  callouts?: CalloutRecord[];
  onOpenCalloutModal?: (callout: CalloutRecord) => void;
  onLogNewCallout?: (asset: AssetItem) => void;
  onCompletePpm?: (asset: AssetItem) => void;
}

export const AssetPassportModal: React.FC<AssetPassportModalProps> = ({
  asset,
  isOpen,
  onClose,
  onOpenEdit,
  onOpenFullEditor,
  onOpenMaintenanceLog,
  onOpenStickerPrint,
  contractors = [],
  onOpenContractorPassport,
  callouts = [],
  onOpenCalloutModal,
  onLogNewCallout,
  onCompletePpm,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  useEffect(() => {
    if (asset) {
      const scanUrl = getAssetScanUrl(asset.id);
      generateQrDataUrl(scanUrl, 260).then(setQrDataUrl);
    }
  }, [asset]);

  if (!isOpen || !asset) return null;

  const todayStr = new Date().toISOString().split('T')[0];
  const isOverdue = Boolean(asset.nextDueDate && asset.nextDueDate < todayStr);
  const in30DaysStr = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const isDueSoon = Boolean(asset.nextDueDate && asset.nextDueDate >= todayStr && asset.nextDueDate <= in30DaysStr);

  const sfgCode = asset.sfg20Code || getSFG20Code(asset.assetSystem);
  const sfgMeaning = getSFG20Meaning(asset.sfg20Code || asset.assetSystem);
  const sfgRecFreq = inferSFG20Frequency(asset.assetDescription, asset.assetSystem, asset.assetGroup, asset.sfg20Code, asset.sfg20Tier);
  const sfgFreqExplanation = getSFG20FrequencyExplanation(sfgRecFreq, asset.sfg20Code);
  const scanUrl = getAssetScanUrl(asset.id);
  const linkedCallouts = getCalloutsForAsset(asset, callouts);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(scanUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(asset.assetCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  // Render SFG20 Criticality Tier Badge
  const renderTierBadge = (tier: SFG20Tier) => {
    switch (tier) {
      case 'Statutory':
        return (
          <span className="compliance-status-badge inline-flex items-center gap-1 px-3 py-1 bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-200 rounded-md text-xs font-black tracking-wider uppercase border border-red-200 dark:border-red-800">
            <Flame className="w-3.5 h-3.5 fill-red-600 text-red-600 dark:fill-red-400 dark:text-red-400" />
            <span>STATUTORY COMPLIANCE (RED)</span>
          </span>
        );
      case 'Mandatory':
        return (
          <span className="compliance-status-badge inline-flex items-center gap-1 px-3 py-1 bg-orange-100 dark:bg-orange-950/60 text-orange-800 dark:text-orange-200 rounded-md text-xs font-black tracking-wider uppercase border border-orange-200 dark:border-orange-800">
            <ShieldAlert className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
            <span>MANDATORY / BUSINESS CRITICAL (PINK)</span>
          </span>
        );
      default:
        return (
          <span className="compliance-status-badge inline-flex items-center gap-1 px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-md text-xs font-black tracking-wider uppercase border border-slate-300 dark:border-slate-600">
            <ShieldCheck className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>DISCRETIONARY / LONGEVITY (GREEN)</span>
          </span>
        );
    }
  };

  // Render BSRIA Risk Badge (Material Design 3 hover-elevated risk score indicator)
  const renderRiskBadge = (risk: BSRIARisk, score?: number) => {
    switch (risk) {
      case 'Critical':
        return (
          <span className="risk-score-indicator risk-score-critical inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-black bg-red-700 text-white uppercase tracking-wider tabular-nums select-none">
            <span className="risk-score-dot w-1.5 h-1.5 rounded-full bg-red-200 shrink-0" />
            <span>CRITICAL RISK (SCORE: {score || 5}/5)</span>
          </span>
        );
      case 'High':
        return (
          <span className="risk-score-indicator risk-score-high inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-black bg-orange-600 text-white uppercase tracking-wider tabular-nums select-none">
            <span className="risk-score-dot w-1.5 h-1.5 rounded-full bg-orange-200 shrink-0" />
            <span>HIGH RISK (SCORE: {score || 4}/5)</span>
          </span>
        );
      case 'Medium':
        return (
          <span className="risk-score-indicator risk-score-medium inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-black bg-amber-500 text-white uppercase tracking-wider tabular-nums select-none">
            <span className="risk-score-dot w-1.5 h-1.5 rounded-full bg-amber-100 shrink-0" />
            <span>MEDIUM RISK (SCORE: {score || 3}/5)</span>
          </span>
        );
      default:
        return (
          <span className="risk-score-indicator risk-score-low inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-black bg-emerald-700 text-white uppercase tracking-wider tabular-nums select-none">
            <span className="risk-score-dot w-1.5 h-1.5 rounded-full bg-emerald-200 shrink-0" />
            <span>LOW RISK (SCORE: {score || 2}/5)</span>
          </span>
        );
    }
  };

  return (
    <div
      id="asset-passport-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 dark:bg-slate-950/85 backdrop-blur-xs overflow-y-auto animate-fadeIn print:bg-white"
    >
      <div 
        id="asset-passport-modal-card"
        className="bg-white dark:bg-slate-900 print:bg-white rounded-xl shadow-2xl border-2 border-slate-200 dark:border-slate-700 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-scaleUp text-slate-900 dark:text-slate-100 print:text-slate-900 my-auto"
      >
        {/* Top Header */}
        <div
          id="asset-passport-modal-header"
          className="bg-blue-900 dark:bg-blue-950 text-white px-5 py-4 flex items-center justify-between gap-3 border-b-4 border-blue-950 dark:border-slate-800"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center border border-blue-700 shadow-inner p-1 shrink-0">
              <img
                src={BRAND_ICON_SRC}
                alt={BRAND_NAME}
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black tracking-widest text-blue-200 uppercase bg-blue-950/60 px-2 py-0.5 rounded border border-blue-700">
                  ESTATES CAFM • READ-ONLY PASSPORT
                </span>
                <span className="text-[10px] font-bold text-emerald-300 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Live Verified
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-black tracking-tight text-white flex items-center gap-2 mt-0.5">
                {asset.assetCode}
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="no-print text-blue-300 hover:text-white p-0.5 transition cursor-pointer"
                  title="Copy Asset Code"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </h2>
            </div>
          </div>

          <div className="no-print flex items-center gap-2">
            <button
              type="button"
              id="passport-copy-link-btn"
              onClick={handleCopyLink}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-800 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition border border-blue-700 cursor-pointer shadow-xs"
              title="Copy mobile QR scan link"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Link Copied!</span>
                </>
              ) : (
                <>
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Share Scan Link</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-blue-200 hover:text-white hover:bg-blue-800 rounded-lg transition cursor-pointer"
              title="Close Asset Passport"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body - Scrollable */}
        <div
          id="asset-passport-modal-body"
          className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-1 bg-slate-50 dark:bg-slate-950/70 print:bg-white"
        >
          
          {/* Overdue Warning Banner if applicable */}
          {isOverdue && (
            <div className="passport-print-section ppm-overdue-banner-pulse bg-red-50 dark:bg-red-950/40 border-2 border-red-300 dark:border-red-800 rounded-xl p-4 flex items-start gap-3 text-red-900 dark:text-red-200">
              <AlertTriangle className="w-5 h-5 text-red-700 dark:text-red-400 shrink-0 mt-0.5 ppm-overdue-icon-pulse" />
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-red-800 dark:text-red-200">
                  STATUTORY / PPM MAINTENANCE OVERDUE
                </h4>
                <p className="text-xs text-red-700 dark:text-red-300 mt-0.5">
                  Scheduled Next Due Date was <strong className="font-mono font-bold tabular-nums">{asset.nextDueDate}</strong>. Immediate inspection or contractor sign-off is required to maintain college compliance.
                </p>
              </div>
            </div>
          )}

          {/* Active Callout Alert Banner */}
          {(() => {
            const activeCallout = linkedCallouts.find((c) => c.status === 'active');
            const ongoingCallout = linkedCallouts.find((c) => c.status === 'ongoing');

            if (activeCallout) {
              return (
                <div className="bg-rose-50 dark:bg-rose-950/40 border-2 border-rose-400 dark:border-rose-700 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-950 dark:text-rose-100 shadow-xs animate-pulse">
                  <div className="flex items-start gap-3">
                    <PhoneCall className="w-5 h-5 text-rose-700 dark:text-rose-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-black uppercase tracking-wider text-rose-900 dark:text-rose-200 bg-rose-200 dark:bg-rose-900/70 px-2 py-0.5 rounded border border-rose-300 dark:border-rose-700">
                          Active Callout Dispatched: {activeCallout.referenceNumber}
                        </span>
                        <span className="text-[11px] font-bold text-rose-800 dark:text-rose-300">
                          Priority: {activeCallout.priority}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-rose-950 dark:text-rose-100 mt-1">
                        {activeCallout.defectDescription}
                      </p>
                      <p className="text-[11px] text-rose-800 dark:text-rose-300 mt-0.5">
                        Contractor: <strong>{activeCallout.contractorName}</strong> &bull; Dispatched: {new Date(activeCallout.calloutDateTime).toLocaleString('en-GB')}
                      </p>
                    </div>
                  </div>
                  {onOpenCalloutModal && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenCalloutModal(activeCallout);
                      }}
                      className="no-print px-3 py-1.5 bg-rose-700 hover:bg-rose-800 text-white rounded-lg text-xs font-black uppercase tracking-wider shrink-0 transition cursor-pointer shadow-2xs"
                    >
                      View Callout
                    </button>
                  )}
                </div>
              );
            }

            if (ongoingCallout) {
              return (
                <div className="bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-400 dark:border-amber-700 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-950 dark:text-amber-100 shadow-xs">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-black uppercase tracking-wider text-amber-900 dark:text-amber-200 bg-amber-200 dark:bg-amber-900/70 px-2 py-0.5 rounded border border-amber-300 dark:border-amber-700">
                          Ongoing Defect / Return Required: {ongoingCallout.referenceNumber}
                        </span>
                        <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                          Attended by: {ongoingCallout.attendingEngineerName || ongoingCallout.contractorName}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-amber-950 dark:text-amber-100 mt-1">
                        {ongoingCallout.defectDescription}
                      </p>
                      {ongoingCallout.unresolvedReason && (
                        <p className="text-[11px] text-amber-900 dark:text-amber-200 mt-0.5">
                          <strong>Reason Unresolved:</strong> {ongoingCallout.unresolvedReason}
                          {ongoingCallout.partsRequired ? ` • Parts: ${ongoingCallout.partsRequired}` : ''}
                        </p>
                      )}
                    </div>
                  </div>
                  {onOpenCalloutModal && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenCalloutModal(ongoingCallout);
                      }}
                      className="no-print px-3 py-1.5 bg-amber-700 hover:bg-amber-800 text-white rounded-lg text-xs font-black uppercase tracking-wider shrink-0 transition cursor-pointer shadow-2xs"
                    >
                      View Defect
                    </button>
                  )}
                </div>
              );
            }

            return null;
          })()}

          {/* Top Info Grid: Asset Description & QR Sticker Preview */}
          <div className="passport-print-section bg-white dark:bg-slate-900 print:bg-white rounded-xl border-2 border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                {renderTierBadge(asset.sfg20Tier)}
                {renderRiskBadge(asset.bsriaRisk, asset.bsriaScore)}
                <span className={`compliance-status-badge px-2.5 py-0.5 rounded text-xs font-black uppercase tracking-wider ${
                  asset.assetStatus === 'Active' ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800' : 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200'
                }`}>
                  {asset.assetStatus}
                </span>
              </div>

              <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white print:text-slate-900 leading-tight">
                {asset.assetDescription}
              </h1>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-1.5 gap-x-4 text-xs pt-2">
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <Building className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                  <span><strong>Building:</strong> {asset.building}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <MapPin className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0" />
                  <span><strong>Location:</strong> {asset.location}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <Wrench className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0" />
                  <span><strong>System:</strong> {toNaturalLanguageSystem(asset.assetSystem)}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <User className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0" />
                  <span><strong>CLOC Lead:</strong> {asset.clocOwner || 'Estates Responsible Person'}</span>
                </div>
              </div>
            </div>

            {/* Live QR Tag Badge */}
            <div className="shrink-0 flex flex-col items-center p-3 bg-slate-50 dark:bg-slate-800/70 print:bg-slate-50 border-2 border-slate-200 dark:border-slate-700 rounded-xl shadow-2xs text-center w-full md:w-auto">
              {qrDataUrl ? (
                <img 
                  src={qrDataUrl} 
                  alt={`QR Code for ${asset.assetCode}`} 
                  className="w-28 h-28 border border-slate-200 rounded-lg shadow-2xs bg-white p-1" 
                />
              ) : (
                <div className="w-28 h-28 bg-slate-200 dark:bg-slate-700 animate-pulse rounded-lg flex items-center justify-center">
                  <QrCode className="w-8 h-8 text-slate-400" />
                </div>
              )}
              <span className="text-[10px] font-black text-blue-900 dark:text-blue-300 uppercase tracking-widest mt-1.5">
                Scan for Mobile
              </span>
              {onOpenStickerPrint && (
                <button
                  type="button"
                  onClick={() => onOpenStickerPrint(asset)}
                  className="no-print mt-1 text-[10px] font-bold text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 underline cursor-pointer"
                >
                  Print Tag Sticker
                </button>
              )}
            </div>
          </div>

          {/* PPM Maintenance & Statutory Compliance Card */}
          <div className="passport-print-section bg-white dark:bg-slate-900 print:bg-white rounded-xl border-2 border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2 border-b-2 border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <CalendarCheck2 className="w-5 h-5 text-blue-800 dark:text-blue-400" />
                <h3 className="text-sm font-black text-slate-900 dark:text-white print:text-slate-900 uppercase tracking-wider">
                  Planned Preventative Maintenance (PPM) Schedule
                </h3>
              </div>
              <span className="text-xs font-bold text-blue-800 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/60 px-2.5 py-1 rounded border border-blue-200 dark:border-blue-800">
                SFG20 Standard: {sfgCode}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-slate-50 dark:bg-slate-800/60 print:bg-slate-50 rounded-lg p-3 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                  PPM Frequency
                </span>
                <span className="text-base font-black text-slate-900 dark:text-white block mt-0.5">
                  {asset.ppmFrequency}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                  {asset.ppmFrequency === sfgRecFreq ? '✓ Standard Compliant' : `SFG20 Baseline: ${sfgRecFreq}`}
                </span>
              </div>

              <div className={`rounded-lg p-3 border transition-all duration-200 ${
                isOverdue
                  ? 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 ppm-overdue-pulse'
                  : isDueSoon
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 ppm-due-soon-pulse'
                  : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
              }`}>
                <span className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                  Next Due Date
                </span>
                <span className={`text-base font-mono tabular-nums font-black block mt-0.5 transition-colors ${
                  isOverdue ? 'text-red-700 dark:text-red-300' : isDueSoon ? 'text-amber-800 dark:text-amber-300' : 'text-slate-900 dark:text-white'
                }`}>
                  {asset.nextDueDate || 'Not Scheduled'}
                </span>
                <span className={`text-[10px] font-bold inline-flex items-center gap-1 transition-colors ${
                  isOverdue ? 'text-red-700 dark:text-red-300' : isDueSoon ? 'text-amber-800 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-400'
                }`}>
                  {isOverdue ? (
                    <>
                      <AlertTriangle className="w-3 h-3 text-red-600 dark:text-red-400 ppm-overdue-icon-pulse" />
                      <span>Overdue</span>
                    </>
                  ) : isDueSoon ? (
                    <>
                      <Clock className="w-3 h-3 text-amber-700 dark:text-amber-400" />
                      <span>Due within 30 days</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                      <span>On Schedule</span>
                    </>
                  )}
                </span>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/60 print:bg-slate-50 rounded-lg p-3 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                  Last Completed
                </span>
                <span className="text-base font-black text-slate-900 dark:text-white block mt-0.5">
                  {asset.lastCompletedDate || 'Initial Baseline'}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                  Prior service log
                </span>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/60 print:bg-slate-50 rounded-lg p-3 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                  Assigned Team / Contractor
                </span>
                <span className="text-xs font-black text-slate-900 dark:text-white block mt-1 truncate" title={asset.assignedTo}>
                  {asset.assignedTo || 'In-House Estates'}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                  Est. Hours: {asset.estimatedHours || 1} hr
                </span>
              </div>
            </div>

            {/* Additional Safety / Notes */}
            <div className="bg-blue-50/70 dark:bg-blue-950/35 border border-blue-200 dark:border-blue-800/70 rounded-lg p-3 text-xs space-y-1 text-slate-800 dark:text-slate-200">
              <div className="flex items-center gap-2 text-blue-900 dark:text-blue-200 font-bold">
                <Info className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                <span>SFG20 Guidance &amp; Task Scope ({sfgCode}: {sfgMeaning})</span>
              </div>
              <p className="text-slate-700 dark:text-slate-300 text-xs leading-relaxed">
                {sfgFreqExplanation}
                {asset.maintenanceNotes && ` Special Instructions: ${asset.maintenanceNotes}`}
              </p>
              {asset.permitRequired && asset.permitRequired !== 'None' && (
                <div className="pt-1 flex items-center gap-1.5 text-red-800 dark:text-red-300 font-black text-[11px]">
                  <AlertTriangle className="w-3 h-3 text-red-600 dark:text-red-400" />
                  <span>Permit to Work Required: {asset.permitRequired}</span>
                </div>
              )}
            </div>
          </div>

          {/* Approved Contractor & 24/7 Emergency Escalation Card */}
          {(() => {
            const matchedContractor = findMatchingContractor(asset.assignedTo, contractors);
            if (!matchedContractor) return null;

            const isSuspended = matchedContractor.status === 'Suspended';

            return (
              <div 
                id="passport-contractor-card"
                className={`passport-print-section rounded-xl border-2 p-4 sm:p-5 shadow-xs space-y-3 transition-all ${
                  isSuspended 
                    ? 'bg-amber-50/70 dark:bg-amber-950/35 border-amber-300 dark:border-amber-700' 
                    : 'bg-white dark:bg-slate-900 print:bg-white border-slate-200 dark:border-slate-700'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b-2 border-slate-100 dark:border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-5 h-5 text-blue-800 dark:text-blue-400" />
                    <div>
                      <h3 className="text-sm font-black text-slate-900 dark:text-white print:text-slate-900 uppercase tracking-wider">
                        Assigned Maintenance Contractor &amp; Escalation
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                        Approved service provider contracted for this equipment asset
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                      Ref: {matchedContractor.accountNumber}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                      matchedContractor.status === 'Active'
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800'
                        : matchedContractor.status === 'Suspended'
                        ? 'bg-amber-200 dark:bg-amber-950/60 text-amber-950 dark:text-amber-200 border border-amber-400 dark:border-amber-700'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-600'
                    }`}>
                      {matchedContractor.status}
                    </span>
                    {onOpenContractorPassport && (
                      <button
                        id="passport-view-contractor-info-btn"
                        type="button"
                        onClick={() => onOpenContractorPassport(matchedContractor)}
                        className="no-print px-2.5 py-1 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-900 dark:text-blue-200 border border-blue-200 dark:border-blue-800 rounded-md text-[10px] font-black uppercase tracking-wider flex items-center gap-1 transition cursor-pointer"
                        title="View full contractor information passport"
                      >
                        <Building2 className="w-3 h-3 text-blue-700 dark:text-blue-400" />
                        <span>Contractor Information</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-1">
                  <div>
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">
                      Company / Trade
                    </span>
                    <span className="text-xs font-black text-slate-900 dark:text-white uppercase block mt-0.5">
                      {matchedContractor.companyName}
                    </span>
                    <span className="text-[10px] font-bold text-blue-800 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.2 rounded border border-blue-200 dark:border-blue-800 inline-block mt-1">
                      {matchedContractor.tradeCategory}
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">
                      Primary Contact &amp; Office
                    </span>
                    <div className="flex items-center gap-1 text-xs font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span>{matchedContractor.primaryContactName}</span>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400 mt-1">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <a 
                        href={`tel:${matchedContractor.officePhone.replace(/\s+/g, '')}`}
                        className="font-mono hover:text-blue-800 dark:hover:text-blue-300 hover:underline"
                      >
                        {matchedContractor.officePhone}
                      </a>
                    </div>
                  </div>

                  <div className="sm:col-span-2 md:col-span-1">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">
                      Service Agreement (SLA)
                    </span>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block mt-0.5">
                      {matchedContractor.slaLevel || 'Standard Terms'}
                    </span>
                    {matchedContractor.email && (
                      <a 
                        href={`mailto:${matchedContractor.email}`}
                        className="text-[11px] text-blue-700 dark:text-blue-400 hover:underline flex items-center gap-1 mt-1 truncate"
                      >
                        <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate">{matchedContractor.email}</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* 24/7 Out-of-Hours Line Banner */}
                <div className="bg-red-50 dark:bg-red-950/40 border-2 border-red-200 dark:border-red-800/70 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 mt-2">
                  <div className="flex items-center gap-2">
                    <PhoneCall className="w-4 h-4 text-red-600 dark:text-red-400 animate-pulse shrink-0" />
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-red-900 dark:text-red-300 block">
                        24/7 Out-of-Hours Emergency Escalation Line
                      </span>
                      <span className="font-mono text-sm font-black text-red-950 dark:text-red-100">
                        {matchedContractor.emergencyPhone}
                      </span>
                    </div>
                  </div>

                  <a
                    href={`tel:${matchedContractor.emergencyPhone.replace(/\s+/g, '')}`}
                    className="no-print px-3 py-1.5 bg-red-700 hover:bg-red-800 text-white rounded-lg text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-2xs transition active:scale-95 cursor-pointer"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    <span>Call Emergency Line</span>
                  </a>
                </div>
              </div>
            );
          })()}

          {/* Reactive Callout Audit Trail */}
          <div className="passport-print-section bg-white dark:bg-slate-900 print:bg-white rounded-xl border-2 border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <PhoneCall className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white print:text-slate-900 uppercase tracking-wider">
                    Reactive Callout Audit Trail
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    Chronological reactive defect history, contractor attendances, and sign-offs
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                  {linkedCallouts.length} {linkedCallouts.length === 1 ? 'Callout' : 'Callouts'}
                </span>
                {onOpenMaintenanceLog && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenMaintenanceLog(asset);
                    }}
                    className="no-print inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-blue-800 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 rounded-md transition cursor-pointer"
                  >
                    <History className="w-3 h-3" />
                    <span>Open Maintenance Log</span>
                  </button>
                )}
              </div>
            </div>

            {linkedCallouts.length > 0 ? (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border rounded-lg border-slate-200 dark:border-slate-700 overflow-hidden">
                {linkedCallouts.map((c) => {
                  const statusClass =
                    c.status === 'active'
                      ? 'bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-800'
                      : c.status === 'ongoing'
                      ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border-amber-200 dark:border-amber-800'
                      : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800';

                  return (
                    <div
                      key={c.id}
                      className="p-3.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition text-xs space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-black text-blue-800 dark:text-blue-300">
                            {c.referenceNumber}
                          </span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider border ${statusClass}`}>
                            {c.status === 'active' ? 'Active' : c.status === 'ongoing' ? 'Ongoing' : 'Closed'}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                            {c.priority}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                            {new Date(c.calloutDateTime).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}
                          </span>
                        </div>
                        <div className="no-print flex items-center gap-1.5">
                          {onOpenMaintenanceLog && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenMaintenanceLog(asset, c);
                              }}
                              className="px-2 py-1 text-[10px] font-bold uppercase text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 rounded inline-flex items-center gap-1 cursor-pointer transition"
                              title="Inspect in Asset Maintenance History & Completion Log"
                            >
                              <History className="w-3 h-3" />
                              <span>In Audit Log</span>
                            </button>
                          )}
                          {onOpenCalloutModal && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenCalloutModal(c);
                              }}
                              className="px-2 py-1 text-[10px] font-bold uppercase text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded inline-flex items-center gap-1 cursor-pointer transition"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Slip</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="text-slate-800 dark:text-slate-200 font-medium leading-relaxed">
                        {c.defectDescription}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
                        <span>Contractor: <strong className="text-slate-700 dark:text-slate-200">{c.contractorName}</strong></span>
                        {c.attendingEngineerName && (
                          <span>Engineer: <strong className="text-slate-700 dark:text-slate-200">{c.attendingEngineerName}</strong></span>
                        )}
                        {c.status === 'closed' && c.resolutionNotes && (
                          <span className="text-emerald-700 dark:text-emerald-400">
                            Resolved: {c.resolutionNotes}
                          </span>
                        )}
                        {c.status === 'ongoing' && c.unresolvedReason && (
                          <span className="text-amber-700 dark:text-amber-400">
                            Ongoing: {c.unresolvedReason}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-5 text-center bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-dashed border-slate-300 dark:border-slate-700">
                <PhoneCall className="w-6 h-6 text-slate-400 mx-auto mb-1.5 opacity-50" />
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">No reactive callouts recorded for this asset.</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Reactive faults and contractor callouts raised against this asset will appear here automatically.
                </p>
              </div>
            )}
          </div>

          {/* Historical Maintenance Logs & Service Records */}
          <div className="passport-print-section bg-white dark:bg-slate-900 print:bg-white rounded-xl border-2 border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                <h3 className="text-sm font-black text-slate-900 dark:text-white print:text-slate-900 uppercase tracking-wider">
                  Asset Maintenance History &amp; Completion Log
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                  {asset.maintenanceLogs && asset.maintenanceLogs.length > 0
                    ? `${asset.maintenanceLogs.length} PPM Record(s)`
                    : 'Baseline Register'}
                </span>
                {onOpenMaintenanceLog && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenMaintenanceLog(asset);
                    }}
                    className="no-print inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded-md transition cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>Manage Log</span>
                  </button>
                )}
              </div>
            </div>

            {asset.maintenanceLogs && asset.maintenanceLogs.length > 0 ? (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border rounded-lg border-slate-200 dark:border-slate-700 overflow-hidden">
                {asset.maintenanceLogs.map((log) => (
                  <div key={log.id} className="p-3.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-black text-slate-900 dark:text-white">
                        <Calendar className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                        <span>{log.completedDate}</span>
                        {log.workOrderNumber && (
                          <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded font-mono text-[10px]">
                            WO #{log.workOrderNumber}
                          </span>
                        )}
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800">
                        {log.conditionFound || 'Satisfactory'}
                      </span>
                    </div>

                    <p className="text-slate-800 dark:text-slate-200 font-medium leading-relaxed">
                      {log.notes}
                    </p>

                    {log.performedBy && (
                      <div className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase">
                        <User className="w-3 h-3 text-slate-400" />
                        <span>Signed by: {log.performedBy}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-dashed border-slate-300 dark:border-slate-700">
                <Calendar className="w-8 h-8 text-slate-400 mx-auto mb-2 opacity-50" />
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">No prior PPM maintenance logs recorded yet.</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Use the CAFM Editor to log completed PPM work orders and statutory inspection certificates.
                </p>
              </div>
            )}
          </div>

        </div>

        {/* Footer Actions */}
        <div
          id="asset-passport-modal-footer"
          className="no-print p-4 bg-white dark:bg-slate-900 border-t-2 border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              id="passport-print-page-btn"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-black text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition uppercase tracking-wider cursor-pointer shadow-2xs"
              title="Print this Asset Passport for physical documentation"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Passport</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                const { generateSingleAssetPdf } = await import('../utils/pdfGenerator');
                generateSingleAssetPdf(asset);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-black text-red-800 dark:text-red-200 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/60 border border-red-200 dark:border-red-800 rounded-lg transition uppercase tracking-wider cursor-pointer shadow-2xs"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>Download PDF Passport</span>
            </button>

            {onOpenStickerPrint && (
              <button
                type="button"
                onClick={() => onOpenStickerPrint(asset)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-black text-blue-800 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 rounded-lg transition uppercase tracking-wider cursor-pointer shadow-2xs"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Print QR Sticker</span>
              </button>
            )}

            {onLogNewCallout && (
              <button
                type="button"
                id="passport-log-callout-btn"
                onClick={() => {
                  onClose();
                  onLogNewCallout(asset);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-black text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800 rounded-lg transition uppercase tracking-wider cursor-pointer shadow-2xs"
                title="Log emergency or urgent contractor callout for this asset"
              >
                <PhoneCall className="w-3.5 h-3.5 text-rose-700 dark:text-rose-400" />
                <span>Log Callout</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onCompletePpm && (
              <button
                type="button"
                id="passport-complete-ppm-btn"
                onClick={() => onCompletePpm(asset)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition uppercase tracking-wider cursor-pointer shadow-xs"
                title="Mark PPM done, log maintenance record, and move next due date"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Mark PPM Done</span>
              </button>
            )}

            {(onOpenEdit || onOpenFullEditor) && (
              <button
                type="button"
                id="passport-open-editor-btn"
                onClick={() => {
                  onClose();
                  if (onOpenFullEditor) {
                    onOpenFullEditor(asset);
                  } else if (onOpenEdit) {
                    onOpenEdit(asset);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-black text-white bg-blue-800 hover:bg-blue-900 dark:bg-blue-700 dark:hover:bg-blue-600 rounded-lg transition uppercase tracking-wider cursor-pointer shadow-xs"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Open in CAFM Editor</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border-2 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 rounded-lg transition uppercase cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
