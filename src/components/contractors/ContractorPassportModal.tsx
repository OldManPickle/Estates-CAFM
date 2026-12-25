import React, { useState } from 'react';
import {
  Building2,
  X,
  PhoneCall,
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
  Link2,
  ExternalLink,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { ContractorSupplier, AssetItem, ComplianceDocument, PurchaseOrderRecord } from '../../types';
import { doesAssetMatchContractor } from '../../utils/storage';
import { isAssetPpmDueOrOverdue, isAssetPpmOverdue } from '../../utils/ppmCompletion';
import { getDocumentsForContractor } from '../../services/documentVaultService';
import { EntityDocumentsPanel } from '../documents/EntityDocumentsPanel';
import type { DocumentUploadPayload } from '../documents/DocumentUploadModal';
import { EntityCostingPanel } from '../finance/EntityCostingPanel';
import type { PurchaseOrderPrefillContext } from '../finance/PurchaseOrderModal';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';

interface ContractorPassportModalProps {
  isOpen: boolean;
  contractor: ContractorSupplier | null;
  assets?: AssetItem[];
  documents?: ComplianceDocument[];
  purchaseOrders?: PurchaseOrderRecord[];
  canDeleteDocuments?: boolean;
  canApprovePurchaseOrders?: boolean;
  onUploadDocument?: (payload: DocumentUploadPayload) => Promise<ComplianceDocument>;
  onDeleteDocument?: (doc: ComplianceDocument) => Promise<void> | void;
  onCreatePurchaseOrder?: (prefill: PurchaseOrderPrefillContext) => void;
  onEditPurchaseOrder?: (po: PurchaseOrderRecord) => void;
  onDownloadPurchaseOrderPdf?: (po: PurchaseOrderRecord) => void;
  onApprovePurchaseOrder?: (po: PurchaseOrderRecord) => void;
  onShareComplianceLink?: (contractor: ContractorSupplier) => void;
  onClose: () => void;
  onEdit?: (contractor: ContractorSupplier) => void;
  onViewContractorAssets?: (companyName: string) => void;
  onCompleteAssetPpm?: (asset: AssetItem, contractorName: string) => void;
  onCompleteContractorPpms?: (contractor: ContractorSupplier, linkedAssets: AssetItem[]) => void;
}

const FIELD_LABEL_CLASS = 'block text-xs font-semibold text-slate-700 dark:text-slate-300';
const READONLY_FIELD_CLASS =
  'w-full min-w-0 px-3 py-2 bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 rounded-lg text-sm text-slate-900 dark:text-slate-100';

export const ContractorPassportModal: React.FC<ContractorPassportModalProps> = ({
  isOpen,
  contractor,
  assets = [],
  documents = [],
  purchaseOrders = [],
  canDeleteDocuments = false,
  canApprovePurchaseOrders = false,
  onUploadDocument,
  onDeleteDocument,
  onCreatePurchaseOrder,
  onEditPurchaseOrder,
  onDownloadPurchaseOrderPdf,
  onApprovePurchaseOrder,
  onShareComplianceLink,
  onClose,
  onEdit,
  onViewContractorAssets,
  onCompleteAssetPpm,
  onCompleteContractorPpms,
}) => {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isMaximized, setIsMaximized] = useState(false);

  if (!isOpen || !contractor) return null;

  const handleCopy = (fieldKey: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldKey);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const assignedAssets = assets.filter((a) =>
    doesAssetMatchContractor(a.assignedTo, contractor.companyName)
  );

  const isSuspended = contractor.status === 'Suspended';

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

  const statusTextClass =
    contractor.status === 'Active'
      ? 'text-emerald-400'
      : contractor.status === 'Suspended'
      ? 'text-amber-300'
      : 'text-slate-300';

  return (
    <SlideOverDrawer
      id="contractor-passport-modal-backdrop"
      panelId="contractor-passport-dialog"
      size="3xl"
      isMaximized={isMaximized}
      ariaLabelledBy="contractor-passport-title"
      onClose={onClose}
    >
      {/* Unified Dark Drawer Header */}
      <header className="shrink-0 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 px-5 sm:px-6 py-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-lg bg-teal-600/20 border border-teal-500/40 text-teal-300 flex items-center justify-center shrink-0 mt-0.5">
              <Building2 className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-[11px] font-mono text-slate-400">
                <span className="font-semibold text-blue-300 inline-flex items-center gap-1">
                  <span>{contractor.accountNumber}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy('accountNumber', contractor.accountNumber)}
                    className="text-slate-400 hover:text-blue-200 transition-colors cursor-pointer"
                    title="Copy account reference"
                    aria-label="Copy account reference"
                  >
                    {copiedField === 'accountNumber' ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                </span>
                <span className="text-slate-600">·</span>
                <span className="font-sans font-medium text-slate-300">
                  {contractor.tradeCategory}
                </span>
                <span className="text-slate-600">·</span>
                <span className={`font-semibold ${statusTextClass}`}>{contractor.status}</span>
                <span className="text-slate-600">·</span>
                <span className="font-sans">Contractor Passport</span>
              </div>

              <h2
                id="contractor-passport-title"
                className="text-base font-bold tracking-tight text-white leading-snug break-words"
              >
                {contractor.companyName}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onEdit && (
              <button
                id="passport-edit-contractor-btn"
                type="button"
                onClick={() => onEdit(contractor)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                title="Edit contractor profile"
              >
                <Edit3 className="w-3.5 h-3.5 text-blue-300" />
                <span className="hidden sm:inline">Edit Profile</span>
              </button>
            )}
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
              id="close-contractor-passport-btn"
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Close"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 py-5 space-y-6 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300">
        {/* Suspended Warning Notice */}
        {isSuspended && (
          <div className="px-3.5 py-3 bg-amber-50/80 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/80 text-amber-950 dark:text-amber-200 rounded-xl text-xs flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-amber-900 dark:text-amber-100">
                Compliance Hold — Suspended Vendor
              </div>
              <p className="mt-0.5 text-amber-900/90 dark:text-amber-300 leading-relaxed">
                This contractor is currently suspended from estate work orders pending compliance
                review. Do not issue work permits or keys without Estates Director sign-off.
              </p>
            </div>
          </div>
        )}

        {/* 24/7 Emergency Escalation Line (Top priority for on-site engineers) */}
        <div className="p-4 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 bg-rose-600 text-white rounded-lg shrink-0">
              <PhoneCall className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-rose-800 dark:text-rose-300">
                24/7 Out-of-Hours Emergency Escalation Line
              </div>
              <a
                href={`tel:${contractor.emergencyPhone.replace(/\s+/g, '')}`}
                className="font-mono tabular-nums text-base font-semibold text-rose-950 dark:text-rose-100 hover:underline block"
              >
                {contractor.emergencyPhone}
              </a>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleCopy('emergencyPhone', contractor.emergencyPhone)}
              className="px-3 py-2 bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-800 dark:text-rose-200 rounded-lg text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              title="Copy phone number"
            >
              {copiedField === 'emergencyPhone' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedField === 'emergencyPhone' ? 'Copied' : 'Copy'}</span>
            </button>
            <a
              id="passport-emergency-call-btn"
              href={`tel:${contractor.emergencyPhone.replace(/\s+/g, '')}`}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Call Hotline</span>
            </a>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
              Trade Specialism
            </span>
            <span className="text-sm font-semibold text-slate-900 dark:text-white block mt-0.5 truncate">
              {contractor.tradeCategory}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
              Account Reference
            </span>
            <span className="font-mono text-sm font-semibold text-slate-900 dark:text-white block mt-0.5 truncate">
              {contractor.accountNumber}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
              SLA Response
            </span>
            <span className="text-sm font-semibold text-blue-700 dark:text-blue-400 block mt-0.5 truncate">
              {contractor.slaLevel || 'Standard Terms'}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
              Assigned Assets
            </span>
            <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white block mt-0.5">
              {assignedAssets.length} asset{assignedAssets.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        {/* Contact Details & Office Communication */}
        <div className="space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <User className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Primary Contact &amp; Office Details</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Direct account contact, office switchboard, dispatch email, and depot address.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <span className={FIELD_LABEL_CLASS}>Lead Contact Name</span>
              <div className={`${READONLY_FIELD_CLASS} font-medium`}>
                {contractor.primaryContactName}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className={FIELD_LABEL_CLASS}>Standard Office Line</span>
              <div className={`${READONLY_FIELD_CLASS} flex items-center justify-between gap-2`}>
                <a
                  href={`tel:${contractor.officePhone.replace(/\s+/g, '')}`}
                  className="font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400 hover:underline truncate"
                >
                  {contractor.officePhone}
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy('officePhone', contractor.officePhone)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
                  title="Copy office phone"
                  aria-label="Copy office phone"
                >
                  {copiedField === 'officePhone' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className={FIELD_LABEL_CLASS}>Dispatch / Billing Email</span>
              <div className={`${READONLY_FIELD_CLASS} flex items-center justify-between gap-2`}>
                <a
                  href={`mailto:${contractor.email}`}
                  className="text-blue-700 dark:text-blue-400 hover:underline truncate"
                >
                  {contractor.email}
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy('email', contractor.email)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
                  title="Copy email"
                  aria-label="Copy email"
                >
                  {copiedField === 'email' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className={FIELD_LABEL_CLASS}>Registered Address</span>
              <div className={`${READONLY_FIELD_CLASS} flex items-start gap-2`}>
                <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <span className="truncate">
                  {contractor.address || 'London & Home Counties Depot'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Compliance, Insurance & Service Agreement */}
        <div className="space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Compliance, Insurance &amp; Service Agreement</span>
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div
              className={`p-3.5 rounded-xl border ${
                insuranceStatus === 'expired'
                  ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/80'
                  : insuranceStatus === 'expiring_soon'
                  ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/80'
                  : 'bg-slate-50/80 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/80'
              }`}
            >
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                Public Liability Expiry
              </span>
              <div className="flex items-center gap-1.5 mt-1 font-mono tabular-nums font-semibold text-sm text-slate-900 dark:text-slate-100">
                <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{contractor.insuranceExpiry || 'On file'}</span>
              </div>
              {insuranceStatus === 'expired' && (
                <span className="text-[11px] font-semibold text-rose-700 dark:text-rose-400 block mt-1">
                  Expired — renewal required
                </span>
              )}
              {insuranceStatus === 'expiring_soon' && (
                <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 block mt-1">
                  Expiring within 60 days
                </span>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                Contract Renewal Date
              </span>
              <div className="flex items-center gap-1.5 mt-1 font-mono tabular-nums font-semibold text-sm text-slate-900 dark:text-slate-100">
                <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{contractor.contractRenewalDate || 'Annual review'}</span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                SLA Commitment
              </span>
              <span className="text-sm font-semibold text-slate-900 dark:text-white block mt-1">
                {contractor.slaLevel || 'Standard Response Terms'}
              </span>
            </div>
          </div>

          {contractor.notes && (
            <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 text-xs space-y-1">
              <span className="font-semibold text-slate-900 dark:text-slate-100 block">
                Operational Notes &amp; Access Guidance
              </span>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                {contractor.notes}
              </p>
            </div>
          )}

          {/* Contractor Insurance PDFs, Accreditations & RAMS Vault */}
          <div className="pt-2">
            <EntityDocumentsPanel
              documents={getDocumentsForContractor(documents, contractor.id, contractor.companyName)}
              entityType="contractor"
              entityId={contractor.id}
              contractor={contractor}
              defaultCategory="insurance"
              heading="Insurance Certificates, RAMS & Accreditations"
              emptyLabel="No Public/Employers Liability PDFs, SafeContractor/CHAS accreditations, or RAMS uploaded for this contractor yet."
              canUpload={Boolean(onUploadDocument)}
              canDelete={canDeleteDocuments}
              compact
              onUploadDocument={onUploadDocument}
              onDeleteDocument={onDeleteDocument}
            />
          </div>

          {/* Supplier Purchase Orders, Quotes & Spend History */}
          {onCreatePurchaseOrder && (
            <div className="pt-2">
              <EntityCostingPanel
                title="Supplier Purchase Orders & Spend"
                subtitle="POs, contractor quotes, and invoices linked to this service partner"
                purchaseOrders={purchaseOrders}
                documents={documents}
                contractorId={contractor.id}
                contractorName={contractor.companyName}
                prefill={{
                  sourceType: 'general',
                  contractorId: contractor.id,
                  contractorName: contractor.companyName,
                }}
                canEdit={Boolean(onCreatePurchaseOrder)}
                canApprove={canApprovePurchaseOrders}
                onCreatePo={(pf) => onCreatePurchaseOrder(pf)}
                onEditPo={(po) => onEditPurchaseOrder?.(po)}
                onDownloadPoPdf={onDownloadPurchaseOrderPdf}
                onApprovePo={onApprovePurchaseOrder}
              />
            </div>
          )}
        </div>

        {/* Assigned CAFM Assets List */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Assigned Equipment Assets</span>
              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                ({assignedAssets.length})
              </span>
            </h3>
            <div className="flex items-center gap-2 flex-wrap">
              {onCompleteContractorPpms && assignedAssets.length > 0 && (
                <button
                  id="contractor-passport-complete-all-btn"
                  type="button"
                  onClick={() => onCompleteContractorPpms(contractor, assignedAssets)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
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
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
                >
                  <span>Filter in Register</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {assignedAssets.length === 0 ? (
            <div className="p-6 text-center bg-slate-50/70 dark:bg-slate-800/30 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-500 dark:text-slate-400">
              No CAFM assets are currently linked to {contractor.companyName}.
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
              {assignedAssets.map((asset) => {
                const overdue = isAssetPpmOverdue(asset);
                const dueSoon = !overdue && isAssetPpmDueOrOverdue(asset, 30);

                return (
                  <div
                    key={asset.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 shrink-0">
                          {asset.assetCode}
                        </span>
                        <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                          {asset.assetDescription}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {asset.building} · {asset.location || 'Location not specified'} ·{' '}
                        {asset.ppmFrequency}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-mono tabular-nums text-[11px] font-semibold inline-flex items-center gap-1 ${
                          overdue
                            ? 'text-rose-700 dark:text-rose-400'
                            : dueSoon
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {overdue && <AlertTriangle className="w-3 h-3 shrink-0" />}
                        <span>
                          {overdue
                            ? `Overdue · ${asset.nextDueDate}`
                            : asset.nextDueDate || 'Unscheduled'}
                        </span>
                      </span>
                      {onCompleteAssetPpm && (
                        <button
                          type="button"
                          onClick={() => onCompleteAssetPpm(asset, contractor.companyName)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 rounded-md text-xs font-medium transition-colors cursor-pointer"
                          title={`Mark PPM done for ${asset.assetCode}`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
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

      {/* Sticky Bottom Action Footer — matching CAFM Editor */}
      <footer className="shrink-0 px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/75">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500 dark:text-slate-400 hidden sm:flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-slate-400" />
            <span>
              ID <span className="font-mono text-slate-700 dark:text-slate-300">{contractor.id}</span>
            </span>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {onShareComplianceLink && (
              <button
                type="button"
                onClick={() => onShareComplianceLink(contractor)}
                className="px-3 py-2 text-xs font-bold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 border border-teal-200 dark:border-teal-800 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                title="Send zero-login magic link so contractor can upload renewed Insurance, RAMS, or SafeContractor PDFs"
              >
                <Link2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Send Compliance Link</span>
              </button>
            )}
            <button
              id="close-passport-footer-btn"
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              Close
            </button>
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(contractor)}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-2xs"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>
            )}
          </div>
        </div>
      </footer>
    </SlideOverDrawer>
  );
};
