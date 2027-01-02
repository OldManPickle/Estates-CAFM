import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Download,
  Flame,
  LogOut,
  Printer,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  AssetItem,
  ComplianceDocument,
  ContractorSiteVisitRecord,
  ContractorSupplier,
  PermitToWorkRecord,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import {
  evaluateContractorComplianceGate,
  exportEmergencyMusterRollPdf,
  generateNextBadgeCode,
  getBuildingAsbestosAdvisory,
} from '../../utils/permitToWorkEngine';
import { BRAND_ICON_SRC, BRAND_NAME } from '../../utils/branding';
import type { ResolvedWorkspaceBranding } from '../../utils/companyBranding';

export interface ReceptionQrKioskModalProps {
  isOpen: boolean;
  standaloneMode?: boolean; // True when opened directly via ?gate=1 public reception URL
  orgId: string;
  companyName: string;
  companyCode?: string;
  companyBranding?: ResolvedWorkspaceBranding;
  contractors: ContractorSupplier[];
  assets: AssetItem[];
  reactiveJobs: ReactiveBreakdownJob[];
  documents: ComplianceDocument[];
  visits: ContractorSiteVisitRecord[];
  permits: PermitToWorkRecord[];
  onClose?: () => void;
  onRecordSiteVisit: (visit: ContractorSiteVisitRecord) => Promise<void> | void;
  onSignOutVisit: (visit: ContractorSiteVisitRecord) => Promise<void> | void;
}

export const ReceptionQrKioskModal: React.FC<ReceptionQrKioskModalProps> = ({
  isOpen,
  standaloneMode = false,
  orgId,
  companyName,
  companyCode,
  companyBranding,
  contractors,
  assets,
  reactiveJobs,
  documents,
  visits,
  permits,
  onClose,
  onRecordSiteVisit,
  onSignOutVisit,
}) => {
  const [selectedSite, setSelectedSite] = useState('London House');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Contractor Arrival Gate Form State
  const [selectedContractorId, setSelectedContractorId] = useState('');
  const [engineerName, setEngineerName] = useState('');
  const [engineerPhone, setEngineerPhone] = useState('');
  const [vehicleReg, setVehicleReg] = useState('');
  const [selectedJobId, setSelectedJobId] = useState('');
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [purpose, setPurpose] = useState('Scheduled Maintenance & Inspection');
  const [asbestosAck, setAsbestosAck] = useState(false);
  const [activePassVisit, setActivePassVisit] = useState<ContractorSiteVisitRecord | null>(null);
  const [gateFeedback, setGateFeedback] = useState<{ type: 'ok' | 'blocked'; message: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const sites = useMemo(() => {
    const set = new Set<string>(['London House', 'William Goodenough House', 'The Burn']);
    for (const a of assets) {
      if (a.building) set.add(a.building);
    }
    return Array.from(set).sort();
  }, [assets]);

  const onSiteCount = useMemo(
    () => visits.filter((v) => v.gateStatus === 'on_site').length,
    [visits]
  );
  const activePermitCount = useMemo(
    () => permits.filter((p) => p.status === 'active' || p.status === 'fire_watch').length,
    [permits]
  );

  const gatePublicUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://estatescafm.com';
    const params = new URLSearchParams();
    params.set('gate', '1');
    if (companyCode) params.set('org', companyCode);
    if (selectedSite) params.set('site', selectedSite);
    return `${origin}/?${params.toString()}`;
  }, [companyCode, selectedSite]);

  useEffect(() => {
    if (!isOpen && !standaloneMode) return;
    let mounted = true;
    QRCode.toDataURL(gatePublicUrl, {
      width: 220,
      margin: 1,
      color: { dark: '#111827', light: '#FFFFFF' },
    })
      .then((url) => {
        if (mounted) setQrDataUrl(url);
      })
      .catch(() => {
        if (mounted) setQrDataUrl('');
      });
    return () => {
      mounted = false;
    };
  }, [isOpen, standaloneMode, gatePublicUrl]);

  useEffect(() => {
    if (!isOpen && !standaloneMode) return;
    setGateFeedback(null);
    setActivePassVisit(null);
    const defaultContractor = contractors.find((c) => c.status === 'Active') || contractors[0];
    if (defaultContractor && !selectedContractorId) {
      setSelectedContractorId(defaultContractor.id);
      setEngineerName(defaultContractor.primaryContactName || '');
      setEngineerPhone(defaultContractor.emergencyPhone || defaultContractor.officePhone || '');
    }
  }, [isOpen, standaloneMode, contractors, selectedContractorId]);

  const selectedContractor = useMemo(
    () => contractors.find((c) => c.id === selectedContractorId) || null,
    [contractors, selectedContractorId]
  );

  const selectedJob = useMemo(
    () => reactiveJobs.find((j) => j.id === selectedJobId) || null,
    [reactiveJobs, selectedJobId]
  );

  const selectedAsset = useMemo(
    () => assets.find((a) => a.id === selectedAssetId) || null,
    [assets, selectedAssetId]
  );

  const linkedPermitForContractor = useMemo(() => {
    if (!selectedContractor) return null;
    return (
      permits.find(
        (p) =>
          (p.status === 'active' || p.status === 'fire_watch') &&
          (p.contractorId === selectedContractor.id ||
            p.contractorName.toLowerCase() === selectedContractor.companyName.toLowerCase())
      ) || null
    );
  }, [permits, selectedContractor]);

  const asbestosInfo = useMemo(
    () => getBuildingAsbestosAdvisory(selectedSite, selectedAsset?.location, assets, documents),
    [selectedSite, selectedAsset, assets, documents]
  );

  const liveGate = useMemo(
    () =>
      evaluateContractorComplianceGate({
        contractor: selectedContractor,
        documents,
        asbestosAcknowledged: asbestosAck,
        requiresRams: false,
      }),
    [selectedContractor, documents, asbestosAck]
  );

  if (!isOpen && !standaloneMode) return null;

  const handleCopyGateLink = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(gatePublicUrl).catch(() => {});
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    }
  };

  const handlePrintPoster = () => {
    if (typeof window === 'undefined') return;
    const win = window.open('', '_blank', 'width=760,height=980');
    if (!win) return;
    win.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>${companyName} — Contractor Reception Sign-In QR Poster</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; padding: 48px; text-align: center; }
            .card { max-width: 560px; margin: 0 auto; border: 2px solid #111827; border-radius: 20px; padding: 40px; }
            .badge { display: inline-block; background: #111827; color: #fff; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; padding: 6px 14px; border-radius: 999px; text-transform: uppercase; }
            h1 { font-size: 28px; margin: 18px 0 8px; }
            p { color: #4B5563; font-size: 15px; line-height: 1.5; }
            img { width: 260px; height: 260px; margin: 24px auto; display: block; border: 1px solid #E5E7EB; border-radius: 12px; padding: 12px; }
            .rules { text-align: left; background: #F8F9FA; border: 1px solid #E5E7EB; border-radius: 12px; padding: 16px 20px; margin-top: 20px; font-size: 13px; }
            .rules li { margin: 6px 0; }
          </style>
        </head>
        <body>
          <div class="card">
            <span class="badge">${BRAND_NAME} · Site Reception Gate</span>
            <h1>Contractors: Scan to Sign In</h1>
            <p><strong>${companyName}</strong> — ${selectedSite}<br/>Verify Insurance, RAMS, Asbestos Register &amp; Permit-to-Work in 30 seconds.</p>
            ${qrDataUrl ? `<img src="${qrDataUrl}" alt="Reception Sign-In QR Code" />` : ''}
            <div class="rules">
              <strong>Mandatory UK Site Entry Controls:</strong>
              <ul>
                <li>Valid Public Liability Insurance &amp; trade accreditation verified automatically</li>
                <li>Mandatory Asbestos Management Register (CAR 2012) acknowledgement</li>
                <li>Digital Permit-to-Work required for Hot Works, LOTO, Height or Confined Space</li>
                <li>Sign out on departure to auto-log verified hours against your Job / PO</li>
              </ul>
            </div>
          </div>
          <script>window.onload = () => window.print();</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const handleContractorCheckIn = async () => {
    setGateFeedback(null);
    if (!selectedContractor) {
      setGateFeedback({ type: 'blocked', message: 'Select a contractor company first.' });
      return;
    }
    if (!engineerName.trim()) {
      setGateFeedback({ type: 'blocked', message: 'Enter the visiting engineer’s full name.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const isBlocked = liveGate.overallStatus === 'blocked';
    const newVisit: ContractorSiteVisitRecord = {
      id: `vis-${orgId}-${Date.now()}`,
      orgId,
      badgeCode: generateNextBadgeCode(visits),
      contractorId: selectedContractor.id,
      contractorName: selectedContractor.companyName,
      engineerName: engineerName.trim(),
      engineerPhone: engineerPhone.trim() || undefined,
      vehicleReg: vehicleReg.trim().toUpperCase() || undefined,
      building: selectedSite,
      location: selectedAsset?.location || 'Site Reception',
      purpose: purpose.trim() || 'Contractor site visit',
      assetId: selectedAsset?.id,
      assetCode: selectedAsset?.assetCode,
      reactiveJobId: selectedJob?.id,
      reactiveJobRef: selectedJob?.referenceNumber,
      permitId: linkedPermitForContractor?.id,
      permitNumber: linkedPermitForContractor?.permitNumber,
      gateStatus: isBlocked ? 'blocked' : 'on_site',
      pliCheckPassed: liveGate.pli.status !== 'fail',
      pliStatusLabel: liveGate.pli.label,
      accreditationCheckPassed: liveGate.accreditation.status !== 'fail',
      accreditationLabel: liveGate.accreditation.label,
      ramsCheckPassed: liveGate.rams.status !== 'fail',
      ramsStatusLabel: liveGate.rams.label,
      asbestosAcknowledged: asbestosAck,
      asbestosAdvisoryText: asbestosInfo.advisory,
      blockedReasons: liveGate.blockedReasons,
      signedInAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setIsSubmitting(true);
    try {
      await onRecordSiteVisit(newVisit);
      if (isBlocked) {
        setActivePassVisit(null);
        setGateFeedback({
          type: 'blocked',
          message: `ACCESS BLOCKED AT GATE: ${liveGate.blockedReasons.join(' · ')}. Estates team has been alerted.`,
        });
      } else {
        setActivePassVisit(newVisit);
        setGateFeedback({
          type: 'ok',
          message: `Digital Site Pass ${newVisit.badgeCode} issued for ${newVisit.engineerName} (${newVisit.contractorName}).`,
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOutPass = async () => {
    if (!activePassVisit) return;
    setIsSubmitting(true);
    try {
      await onSignOutVisit(activePassVisit);
      setActivePassVisit(null);
      setGateFeedback({
        type: 'ok',
        message: `${activePassVisit.engineerName} signed out cleanly and verified site hours logged.`,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const content = (
    <div
      className={`${
        standaloneMode
          ? 'min-h-screen bg-[#F8F9FA] dark:bg-slate-950 p-4 sm:p-8'
          : 'w-full max-w-5xl bg-[#F8F9FA] dark:bg-slate-950 rounded-2xl shadow-2xl border border-[#E5E7EB] dark:border-slate-800 max-h-[92vh] flex flex-col overflow-hidden'
      }`}
    >
      {/* Header */}
      <div
        className="px-5 py-3.5 bg-white dark:bg-slate-900 border-b border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between gap-3"
        style={
          companyBranding?.applyToPortals && companyBranding.isCustomised
            ? { borderTop: `3px solid ${companyBranding.primaryColor}` }
            : undefined
        }
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 p-0.5">
            <img
              src={
                companyBranding?.applyToPortals && companyBranding.hasCustomLogo
                  ? companyBranding.logoSrc
                  : BRAND_ICON_SRC
              }
              alt={
                companyBranding?.applyToPortals
                  ? companyBranding.displayName
                  : BRAND_NAME
              }
              className="w-6 h-6 object-contain"
            />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#111827] dark:text-white truncate">
              {companyBranding?.applyToPortals && companyBranding.isCustomised
                ? `${companyBranding.displayName} — Reception QR Kiosk & Contractor Gate`
                : `${BRAND_NAME} — Zero-Hardware Reception QR Kiosk & Contractor Arrival Gate`}
            </h2>
            <p className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate">
              {companyName} · Instant mobile check-in, live Vault compliance check &amp; Asbestos acknowledgement
            </p>
          </div>
        </div>
        {!standaloneMode && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Reception QR Kiosk"
            className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Side-by-Side Split: Left Reception QR Kiosk | Right Mobile Contractor Check-In Gate */}
      <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* LEFT PANEL: SITE RECEPTION SIGN-IN KIOSK */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[#111827] dark:text-white">
                  Site Reception Sign-In Kiosk
                </h3>
                <p className="text-xs text-[#6B7280] dark:text-slate-400">
                  {companyName} · {selectedSite}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>Active Kiosk</span>
              </span>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 mb-1">
                Reception Site / Building
              </label>
              <select
                value={selectedSite}
                onChange={(e) => setSelectedSite(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-white"
              >
                {sites.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {/* Crisp Scannable QR Card */}
            <div className="rounded-xl bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-800 p-5 text-center space-y-3">
              <div className="inline-flex items-center justify-center p-3 rounded-xl bg-white border border-[#E5E7EB] shadow-xs">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="Scan to open Contractor Sign-In Gate"
                    className="w-44 h-44 object-contain"
                  />
                ) : (
                  <QrCode className="w-36 h-36 text-[#111827]" />
                )}
              </div>
              <div>
                <div className="text-sm font-bold text-[#111827] dark:text-white">
                  Contractors: Scan to Sign In &amp; Verify Permit
                </div>
                <p className="text-[11px] text-[#6B7280] dark:text-slate-400 mt-0.5">
                  Zero-login mobile check-in — works on any smartphone camera or reception tablet.
                </p>
              </div>
            </div>

            {/* Live On-Site Strip + Emergency Muster Roll */}
            <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 px-4 py-3 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[#111827] dark:text-white inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>
                    {onSiteCount} {onSiteCount === 1 ? 'Contractor' : 'Contractors'} Currently On Site
                  </span>
                </div>
                <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
                  {activePermitCount} active high-risk {activePermitCount === 1 ? 'permit' : 'permits'} live
                </div>
              </div>
              <button
                type="button"
                onClick={() => exportEmergencyMusterRollPdf(visits, permits, companyName)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-50 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-white cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-rose-600" />
                <span>Emergency Muster Roll</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E5E7EB] dark:border-slate-800">
            <button
              type="button"
              onClick={handleCopyGateLink}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedUrl ? 'Gate URL Copied!' : 'Copy Gate URL'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrintPoster}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print QR Poster</span>
            </button>
          </div>
        </div>

        {/* RIGHT PANEL: INTERACTIVE ZERO-LOGIN CONTRACTOR ARRIVAL GATE */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#111827] dark:text-white">
                Contractor Arrival Gate
              </h3>
              <p className="text-xs text-[#6B7280] dark:text-slate-400">
                Zero-Login Mobile / Tablet Check-In
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F3F4F6] dark:bg-slate-800 text-[#111827] dark:text-slate-200">
              <Smartphone className="w-3 h-3" />
              <span>Live Flow</span>
            </span>
          </div>

          {gateFeedback && (
            <div
              role="status"
              className={`p-3 rounded-xl border text-xs font-medium flex items-start gap-2 ${
                gateFeedback.type === 'blocked'
                  ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                  : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              }`}
            >
              {gateFeedback.type === 'blocked' ? (
                <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              )}
              <span>{gateFeedback.message}</span>
            </div>
          )}

          {/* Step 1: Select Company & Job */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#111827] dark:text-white">
                Step 1: Select Company, Engineer &amp; Job
              </span>
              {linkedPermitForContractor && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  <ShieldCheck className="w-3 h-3" />
                  <span>{linkedPermitForContractor.permitNumber} Linked</span>
                </span>
              )}
            </div>

            <select
              id="gate-contractor-select"
              value={selectedContractorId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedContractorId(nextId);
                const c = contractors.find((item) => item.id === nextId);
                if (c) {
                  setEngineerName(c.primaryContactName || '');
                  setEngineerPhone(c.emergencyPhone || c.officePhone || '');
                }
              }}
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-white font-medium"
            >
              <option value="">Select Contractor Company…</option>
              {contractors.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.companyName} — {c.tradeCategory}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                id="gate-engineer-name"
                value={engineerName}
                onChange={(e) => setEngineerName(e.target.value)}
                placeholder="Visiting Engineer Name *"
                className="px-3 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-white"
              />
              <input
                type="text"
                value={vehicleReg}
                onChange={(e) => setVehicleReg(e.target.value)}
                placeholder="Vehicle Reg (optional)"
                className="px-3 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                className="px-2.5 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-white"
              >
                <option value="">Link Reactive Job (optional)</option>
                {reactiveJobs
                  .filter((j) => j.status !== 'completed')
                  .slice(0, 30)
                  .map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.referenceNumber} · {j.site}
                    </option>
                  ))}
              </select>
              <select
                value={selectedAssetId}
                onChange={(e) => setSelectedAssetId(e.target.value)}
                className="px-2.5 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-white"
              >
                <option value="">Link Plant Asset (optional)</option>
                {assets
                  .filter((a) => !a.isVirtualParent)
                  .slice(0, 50)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.assetCode}
                    </option>
                  ))}
              </select>
            </div>

            <input
              type="text"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Purpose of visit / work scope"
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-white"
            />
          </div>

          {/* Step 2: Live Automated Compliance Gate */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#111827] dark:text-white">
              Step 2: Live Automated Compliance Gate
            </div>

            <div className="space-y-1.5">
              {[liveGate.pli, liveGate.accreditation, liveGate.rams].map((chk, idx) => (
                <div
                  key={idx}
                  className={`px-3 py-2 rounded-lg border text-xs flex items-start gap-2 ${
                    chk.status === 'fail'
                      ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                      : chk.status === 'warning'
                      ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                      : 'bg-white dark:bg-slate-950 border-[#E5E7EB] dark:border-slate-800 text-[#111827] dark:text-slate-100'
                  }`}
                >
                  {chk.status === 'fail' ? (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  ) : chk.status === 'warning' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="font-semibold leading-snug">{chk.label}</div>
                    <div className="text-[10px] text-[#6B7280] dark:text-slate-400 leading-snug mt-0.5">
                      {chk.detail}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Mandatory UK HSE Asbestos Register Advisory */}
            <div className="p-3 rounded-lg bg-amber-50/80 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 space-y-2">
              <div className="flex items-start gap-2 text-xs text-amber-950 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">
                    Asbestos Register &amp; Site Rules ({asbestosInfo.registerRef})
                  </div>
                  <p className="text-[11px] leading-snug mt-0.5">{asbestosInfo.advisory}</p>
                </div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  id="gate-asbestos-ack"
                  checked={asbestosAck}
                  onChange={(e) => setAsbestosAck(e.target.checked)}
                  className="w-4 h-4 rounded border-amber-500 text-amber-600"
                />
                <span className="text-xs font-semibold text-[#111827] dark:text-white">
                  I have read the Asbestos advisory &amp; site safety rules
                </span>
              </label>
            </div>
          </div>

          {/* Issued Digital Pass OR Sign-In Action */}
          {activePassVisit ? (
            <div className="space-y-2.5">
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900 dark:text-emerald-200">
                    <UserCheck className="w-4 h-4 text-emerald-600" />
                    <span>
                      Digital Site Pass {activePassVisit.badgeCode}
                      {activePassVisit.permitNumber ? ` & ${activePassVisit.permitNumber}` : ''} Issued
                    </span>
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                    In: {activePassVisit.signedInAt.slice(11, 16)}
                  </span>
                </div>
                {linkedPermitForContractor?.permitType === 'hot_works' && (
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 text-[10px] font-semibold">
                    <Flame className="w-3 h-3 text-amber-600" />
                    <span>Fire-Watch Reminder: Hot works require 60-min post-job check</span>
                  </div>
                )}
              </div>

              <button
                type="button"
                id="gate-signout-pass-btn"
                disabled={isSubmitting}
                onClick={handleSignOutPass}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-[#111827] dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out &amp; Auto-Log Hours to Job</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              id="gate-verify-signin-btn"
              disabled={isSubmitting}
              onClick={handleContractorCheckIn}
              className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                liveGate.overallStatus === 'blocked'
                  ? 'bg-rose-700 hover:bg-rose-800 text-white'
                  : 'bg-[#111827] dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {isSubmitting
                  ? 'Verifying Compliance Gate…'
                  : liveGate.overallStatus === 'blocked'
                  ? 'Attempt Gate Check-In (Will Log Blocked Exception)'
                  : 'Verify Gate & Issue Digital Site Pass'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  if (standaloneMode) {
    return content;
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Reception QR Kiosk and Contractor Sign-In Gate"
    >
      {content}
    </div>
  );
};
