import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  Link2,
  Loader2,
  Mail,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ContractorLinkScopeType,
  ContractorMagicLink,
  ContractorSubmissionType,
} from '../../types';
import {
  LINK_EXPIRY_PRESET_DAYS,
  SCOPE_TYPE_LABELS,
  SUBMISSION_TYPE_LABELS,
  buildContractorEmailDraft,
  buildContractorPortalUrl,
  createExpiryIso,
  generateContractorMagicToken,
  getContractorLinkEffectiveStatus,
  getDefaultAllowedSubmissions,
} from '../../services/contractorPortalService';
import { formatGbp } from '../../services/jobCostingService';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';

export interface ShareContractorLinkTarget {
  scopeType: ContractorLinkScopeType;
  title: string;
  contractorId?: string;
  contractorName: string;
  contractorEmail?: string;
  rfqGroupId?: string;
  purchaseOrderId?: string;
  poNumber?: string;
  poGrossAmount?: number;
  calloutId?: string;
  calloutRef?: string;
  reactiveJobId?: string;
  reactiveJobRef?: string;
  ppmRegimeId?: string;
  ppmRegimeName?: string;
  ppmChecklistSteps?: string[];
  assetId?: string;
  assetCode?: string;
  assetDescription?: string;
  building?: string;
  location?: string;
  defaultInstructions?: string;
  defaultJobBrief?: string;
  defaultSiteRules?: string;
  photoThumbnails?: string[];
  complianceWarnings?: string[];
}

interface ShareContractorLinkModalProps {
  isOpen: boolean;
  onClose: () => void;
  target: ShareContractorLinkTarget | null;
  existingLinks: ContractorMagicLink[];
  companyName: string;
  orgId: string;
  currentUserName: string;
  onCreateLink: (link: ContractorMagicLink) => Promise<ContractorMagicLink>;
  onRevokeLink: (link: ContractorMagicLink) => Promise<void>;
  onPreviewPortal: (link: ContractorMagicLink) => void;
}

const ALL_SUBMISSION_TYPES: ContractorSubmissionType[] = [
  'attendance_eta',
  'ppm_completion',
  'quote',
  'certificate',
  'invoice',
];

export const ShareContractorLinkModal: React.FC<ShareContractorLinkModalProps> = ({
  isOpen,
  onClose,
  target,
  existingLinks,
  companyName,
  orgId,
  currentUserName,
  onCreateLink,
  onRevokeLink,
  onPreviewPortal,
}) => {
  const [expiryDays, setExpiryDays] = useState<number>(14);
  const [contractorEmail, setContractorEmail] = useState<string>('');
  const [rfqGroupId, setRfqGroupId] = useState<string>('');
  const [jobBrief, setJobBrief] = useState<string>('');
  const [siteRules, setSiteRules] = useState<string>('');
  const [instructions, setInstructions] = useState<string>('');
  const [allowedSubmissions, setAllowedSubmissions] = useState<ContractorSubmissionType[]>([
    'attendance_eta',
    'quote',
    'certificate',
    'invoice',
  ]);
  const [creating, setCreating] = useState<boolean>(false);
  const [justCreatedLink, setJustCreatedLink] = useState<ContractorMagicLink | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !target) return;
    setExpiryDays(target.scopeType === 'compliance_renewal' ? 30 : 14);
    setContractorEmail(target.contractorEmail || '');
    setRfqGroupId(
      target.rfqGroupId ||
        (target.scopeType === 'rfq_quote'
          ? `RFQ-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`
          : '')
    );
    setJobBrief(target.defaultJobBrief || '');
    setSiteRules(
      target.defaultSiteRules ||
        (target.scopeType === 'rfq_quote'
          ? 'Sign in at Main Reception with photo ID. Site permit-to-work & task-specific RAMS must be approved before isolation.'
          : '')
    );
    setInstructions(target.defaultInstructions || '');
    setAllowedSubmissions(getDefaultAllowedSubmissions(target.scopeType));
    setJustCreatedLink(null);
    setCopiedToken(null);
  }, [isOpen, target]);

  const matchingLinks = useMemo(() => {
    if (!target) return [];
    return existingLinks.filter((l) => {
      if (target.rfqGroupId && l.rfqGroupId === target.rfqGroupId) return true;
      if (target.purchaseOrderId) return l.purchaseOrderId === target.purchaseOrderId;
      if (target.calloutId) return l.calloutId === target.calloutId;
      if (target.reactiveJobId) return l.reactiveJobId === target.reactiveJobId;
      if (target.contractorId) {
        return l.scopeType === target.scopeType && l.contractorId === target.contractorId;
      }
      return false;
    });
  }, [existingLinks, target]);

  if (!isOpen || !target) return null;

  const toggleSubmissionType = (type: ContractorSubmissionType) => {
    setAllowedSubmissions((prev) => {
      if (prev.includes(type)) {
        return prev.length > 1 ? prev.filter((t) => t !== type) : prev;
      }
      return [...prev, type];
    });
  };

  const handleCopy = async (token: string) => {
    const url = buildContractorPortalUrl(token);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedToken(token);
      window.setTimeout(() => setCopiedToken(null), 2000);
    } catch {
      // fallback ignored
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const nowIso = new Date().toISOString();
      const newLink: ContractorMagicLink = {
        token: generateContractorMagicToken(),
        orgId,
        companyName,
        scopeType: target.scopeType,
        status: 'active',
        expiresAt: createExpiryIso(expiryDays),
        contractorId: target.contractorId,
        contractorName: target.contractorName,
        contractorEmail: contractorEmail.trim() || undefined,
        rfqGroupId: rfqGroupId.trim() || undefined,
        purchaseOrderId: target.purchaseOrderId,
        poNumber: target.poNumber,
        poGrossAmount: target.poGrossAmount,
        calloutId: target.calloutId,
        calloutRef: target.calloutRef,
        reactiveJobId: target.reactiveJobId,
        reactiveJobRef: target.reactiveJobRef,
        ppmRegimeId: target.ppmRegimeId,
        ppmRegimeName: target.ppmRegimeName,
        assetId: target.assetId,
        assetCode: target.assetCode,
        assetDescription: target.assetDescription,
        building: target.building,
        location: target.location,
        title: target.title,
        jobBrief: jobBrief.trim() || undefined,
        siteRules: siteRules.trim() || undefined,
        photoThumbnails: target.photoThumbnails?.length ? target.photoThumbnails : undefined,
        complianceWarnings: target.complianceWarnings?.length
          ? target.complianceWarnings
          : undefined,
        ppmChecklistSteps: target.ppmChecklistSteps?.length
          ? target.ppmChecklistSteps
          : undefined,
        instructions: instructions.trim() || undefined,
        allowedSubmissions,
        createdBy: currentUserName,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const saved = await onCreateLink(newLink);
      setJustCreatedLink(saved);
    } finally {
      setCreating(false);
    }
  };

  const renderLinkCard = (link: ContractorMagicLink, highlight = false) => {
    const url = buildContractorPortalUrl(link.token);
    const st = getContractorLinkEffectiveStatus(link);
    const emailDraft = buildContractorEmailDraft(link, url);
    return (
      <div
        key={link.token}
        className={`rounded-xl border p-4 space-y-3 ${
          highlight
            ? 'border-teal-400 bg-teal-50/50 ring-1 ring-teal-400/30'
            : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                st.isUsable
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              {st.isUsable
                ? `Active · ${st.daysRemaining}d left`
                : st.effectiveStatus === 'revoked'
                ? 'Revoked'
                : 'Expired'}
            </span>
            <span className="text-[11px] text-slate-500">
              Expires {(link.expiresAt || '').slice(0, 10)}
            </span>
          </div>
          {st.isUsable && (
            <button
              type="button"
              onClick={() => void onRevokeLink(link)}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50 px-2 py-1 rounded-md cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              Revoke
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          <input
            type="text"
            readOnly
            value={url}
            className="flex-1 bg-transparent text-xs font-mono text-slate-700 focus:outline-none truncate"
          />
          <button
            type="button"
            onClick={() => void handleCopy(link.token)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 text-white text-[11px] font-bold hover:bg-slate-800 shrink-0 cursor-pointer"
          >
            {copiedToken === link.token ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                Copy
              </>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onPreviewPortal(link)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            Preview Contractor Portal
          </button>
          <a
            href={emailDraft.mailtoHref}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
          >
            <Mail className="w-3.5 h-3.5 text-blue-600" />
            Open Email Draft
          </a>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-semibold"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            New Tab
          </a>
        </div>
      </div>
    );
  };

  return (
    <SlideOverDrawer
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      zIndexClass="z-[70]"
      ariaLabel="Share Magic-Link Contractor Portal"
    >
      <div className="flex flex-col h-full bg-white">
        {/* Header */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center shrink-0">
              <Link2 className="w-5 h-5 text-teal-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold truncate">Magic-Link Contractor Portal</h2>
              <p className="text-xs text-slate-300 truncate">
                Send a secure zero-login link scoped strictly to this item
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Target Scope Summary */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                {SCOPE_TYPE_LABELS[target.scopeType]}
              </span>
              {target.poNumber && (
                <span className="text-xs font-mono font-bold text-slate-800">{target.poNumber}</span>
              )}
              {target.calloutRef && (
                <span className="text-xs font-mono font-bold text-amber-800">{target.calloutRef}</span>
              )}
              {typeof target.poGrossAmount === 'number' && target.poGrossAmount > 0 && (
                <span className="text-xs font-bold text-slate-900 ml-auto">
                  {formatGbp(target.poGrossAmount)}
                </span>
              )}
            </div>
            <p className="text-sm font-bold text-slate-900">{target.title}</p>
            <p className="text-xs text-slate-500">
              Contractor: <strong className="text-slate-700">{target.contractorName}</strong>
              {target.building ? ` · ${target.building}` : ''}
              {target.assetCode ? ` · Asset ${target.assetCode}` : ''}
            </p>
          </div>

          {justCreatedLink && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-teal-800 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-teal-600" />
                Secure Magic Link Ready — Share with {target.contractorName}
              </div>
              {renderLinkCard(justCreatedLink, true)}
            </div>
          )}

          {/* Create New Magic Link Form */}
          <form onSubmit={handleGenerate} className="space-y-4 rounded-xl border border-slate-200 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Generate New Time-Limited Link
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Contractor Email (for mailto draft)
                </label>
                <input
                  type="email"
                  value={contractorEmail}
                  onChange={(e) => setContractorEmail(e.target.value)}
                  placeholder="service@contractor.co.uk"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Auto-Expire After
                </label>
                <select
                  value={expiryDays}
                  onChange={(e) => setExpiryDays(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {LINK_EXPIRY_PRESET_DAYS.map((d) => (
                    <option key={d} value={d}>
                      {d} days
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Allowed Contractor Uploads & Actions
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ALL_SUBMISSION_TYPES.map((type) => {
                  const checked = allowedSubmissions.includes(type);
                  return (
                    <label
                      key={type}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                        checked
                          ? 'bg-teal-50/70 border-teal-400 text-teal-900'
                          : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSubmissionType(type)}
                        className="rounded text-teal-600 focus:ring-teal-500"
                      />
                      <span>{SUBMISSION_TYPE_LABELS[type]}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Job Brief / Scope of Works (shown to contractor)
              </label>
              <textarea
                rows={2}
                value={jobBrief}
                onChange={(e) => setJobBrief(e.target.value)}
                placeholder="Describe fault symptoms, required spares/scope, and statutory test deliverables..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Site Rules &amp; Permit Requirements
                </label>
                <textarea
                  rows={2}
                  value={siteRules}
                  onChange={(e) => setSiteRules(e.target.value)}
                  placeholder="Reception sign-in, LOTO/Hot Work permit, working hours..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Additional Access / Submission Instructions
                </label>
                <textarea
                  rows={2}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Attach itemised PDF quote & task-specific RAMS..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            {target.scopeType === 'rfq_quote' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Multi-Bid RFQ Group Ref (use the same ref across contractors to compare bids side-by-side)
                </label>
                <input
                  type="text"
                  value={rfqGroupId}
                  onChange={(e) => setRfqGroupId(e.target.value)}
                  placeholder="e.g. RFQ-2026-0042"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
            )}

            {target.complianceWarnings && target.complianceWarnings.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900 space-y-1">
                <div className="font-bold">
                  Compliance warnings that will be surfaced on the contractor portal:
                </div>
                <ul className="list-disc pl-4 space-y-0.5">
                  {target.complianceWarnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            <button
              type="submit"
              disabled={creating}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {creating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating Secure Token...
                </>
              ) : (
                <>
                  <Link2 className="w-4 h-4 text-teal-300" />
                  Generate Contractor Magic Link
                </>
              )}
            </button>
          </form>

          {/* Existing Links for this PO / Callout / Contractor */}
          {matchingLinks.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Existing Links for This Item ({matchingLinks.length})
              </h3>
              <div className="space-y-2.5">
                {matchingLinks
                  .filter((l) => l.token !== justCreatedLink?.token)
                  .map((l) => renderLinkCard(l))}
              </div>
            </div>
          )}
        </div>
      </div>
    </SlideOverDrawer>
  );
};
