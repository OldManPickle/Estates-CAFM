import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  History,
  Loader2,
  Lock,
  Plus,
  PoundSterling,
  Receipt,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UploadCloud,
  Wrench,
  XCircle,
} from 'lucide-react';
import type {
  ContractorMagicLink,
  ContractorPortalSubmission,
  ContractorSubmissionType,
  CostLineCategory,
  DocumentCategory,
  DocumentOutcome,
  QuoteLineItem,
  VatRate,
} from '../../types';
import {
  SCOPE_TYPE_LABELS,
  SUBMISSION_TYPE_LABELS,
  getContractorLinkEffectiveStatus,
  resolveContractorMagicLink,
  submitToContractorMagicLink,
  uploadContractorPortalFile,
} from '../../services/contractorPortalService';
import {
  DOCUMENT_OUTCOME_OPTIONS,
  UK_CERTIFICATE_TYPES,
  formatFileSize,
  validateDocumentFile,
} from '../../services/documentVaultService';
import {
  COST_LINE_CATEGORY_LABELS,
  VAT_RATE_OPTIONS,
  computeInvoiceVariance,
  formatGbp,
  roundCurrency,
} from '../../services/jobCostingService';
import { calculateQuoteTotals } from '../../utils/commercialQuotes';
import { BRAND_ICON_SRC, BRAND_NAME } from '../../utils/branding';
import {
  loadLocalCompanyBranding,
  type ResolvedWorkspaceBranding,
} from '../../utils/companyBranding';

interface ContractorMagicLinkPageProps {
  token: string;
  /** Optional in-app preview mode props so Estates staff / demo visitors can test the contractor view live */
  previewLink?: ContractorMagicLink | null;
  previewSubmissions?: ContractorPortalSubmission[];
  onPreviewSubmitted?: (submission: ContractorPortalSubmission) => void;
  onExitPreview?: () => void;
  companyBranding?: ResolvedWorkspaceBranding | null;
}

const CERTIFICATE_CATEGORIES: { value: DocumentCategory; label: string }[] = [
  { value: 'statutory_certificate', label: 'Statutory Certificate (CP15 / LOLER / L8 / BS 5839 / EICR)' },
  { value: 'service_sheet', label: 'Service Sheet / Engineer Job Report' },
  { value: 'rams', label: 'RAMS (Risk Assessment & Method Statement)' },
  { value: 'insurance', label: 'Public & Employers Liability Insurance' },
  { value: 'accreditation', label: 'Accreditation (SafeContractor / CHAS / BAFE / NICEIC)' },
];

function createEmptyQuoteLine(idx = 1): QuoteLineItem {
  return {
    id: `qli-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
    description: '',
    category: 'labour',
    quantity: 1,
    unitCost: 0,
    vatRate: 20,
  };
}

function defaultValidUntilDate(): string {
  return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export const ContractorMagicLinkPage: React.FC<ContractorMagicLinkPageProps> = ({
  token,
  previewLink,
  previewSubmissions,
  onPreviewSubmitted,
  onExitPreview,
  companyBranding,
}) => {
  const [loading, setLoading] = useState<boolean>(!previewLink);
  const [link, setLink] = useState<ContractorMagicLink | null>(previewLink || null);
  const portalBrand = useMemo(() => {
    if (companyBranding?.applyToPortals && companyBranding.isCustomised) {
      return {
        logoSrc: companyBranding.hasCustomLogo ? companyBranding.logoSrc : BRAND_ICON_SRC,
        primaryColor: companyBranding.primaryColor,
        displayName: companyBranding.displayName,
      };
    }
    const local = link?.orgId ? loadLocalCompanyBranding(link.orgId) : null;
    if (local && local.applyToPortals) {
      return {
        logoSrc: local.logoUrl || BRAND_ICON_SRC,
        primaryColor: local.primaryColor,
        displayName: local.displayName || link?.companyName || BRAND_NAME,
      };
    }
    return null;
  }, [companyBranding, link?.orgId, link?.companyName]);
  const [submissions, setSubmissions] = useState<ContractorPortalSubmission[]>(
    previewSubmissions || []
  );
  const [activeTab, setActiveTab] = useState<ContractorSubmissionType>('attendance_eta');

  // Shared submitter identity
  const [submittedByName, setSubmittedByName] = useState<string>('');
  const [submittedByEmail, setSubmittedByEmail] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedRamsFile, setSelectedRamsFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const ramsFileInputRef = useRef<HTMLInputElement | null>(null);

  // Tab-specific fields
  const [attendanceStatus, setAttendanceStatus] = useState<
    'accepted' | 'scheduled' | 'attended' | 'completed'
  >('scheduled');
  const [scheduledEta, setScheduledEta] = useState<string>('');
  const [engineerName, setEngineerName] = useState<string>('');
  const [quotedGross, setQuotedGross] = useState<string>('');
  const [quoteLineItems, setQuoteLineItems] = useState<QuoteLineItem[]>([createEmptyQuoteLine(1)]);
  const [quoteValidUntil, setQuoteValidUntil] = useState<string>(defaultValidUntilDate());
  const [quoteLeadTime, setQuoteLeadTime] = useState<string>('');
  const [quoteWarrantyPeriod, setQuoteWarrantyPeriod] = useState<string>('');
  const [quoteRetentionPercent, setQuoteRetentionPercent] = useState<number>(0);
  const [invoicedGross, setInvoicedGross] = useState<string>('');
  const [invoiceNumber, setInvoiceNumber] = useState<string>('');
  const [invoiceDate, setInvoiceDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [docCategory, setDocCategory] = useState<DocumentCategory>('statutory_certificate');
  const [certType, setCertType] = useState<string>(UK_CERTIFICATE_TYPES[0]);
  const [certNumber, setCertNumber] = useState<string>('');
  const [issuedDate, setIssuedDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [expiryDate, setExpiryDate] = useState<string>('');
  const [outcome, setOutcome] = useState<DocumentOutcome>('Pass');

  // PPM Execution Portal (scopeType: 'ppm') state
  const [ppmCompletedDate, setPpmCompletedDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [ppmConditionFound, setPpmConditionFound] = useState<string>('Satisfactory');
  const [ppmSteps, setPpmSteps] = useState<
    Array<{ label: string; passed: boolean; readingValue?: string; notes?: string }>
  >([]);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successBanner, setSuccessBanner] = useState<string>('');

  const initPpmStepsFromLink = (loadedLink: ContractorMagicLink | null) => {
    const rawSteps =
      loadedLink?.ppmChecklistSteps && loadedLink.ppmChecklistSteps.length > 0
        ? loadedLink.ppmChecklistSteps
        : [
            'Visual inspection & safety isolation verified',
            'Operational & statutory test checks completed per SFG20',
            'Controls, interlocks & safety devices verified',
            'Site left clean, safe & equipment returned to service',
          ];
    setPpmSteps(rawSteps.map((label) => ({ label, passed: true })));
  };

  useEffect(() => {
    if (previewLink) {
      setLink(previewLink);
      setSubmissions(previewSubmissions || []);
      initPpmStepsFromLink(previewLink);
      setLoading(false);
      if (previewLink.allowedSubmissions.length > 0) {
        setActiveTab(previewLink.allowedSubmissions[0]);
      }
      if (previewLink.contractorEmail) setSubmittedByEmail(previewLink.contractorEmail);
      return;
    }

    let cancelled = false;
    setLoading(true);
    resolveContractorMagicLink(token)
      .then((res) => {
        if (cancelled) return;
        setLink(res.link);
        setSubmissions(res.submissions);
        initPpmStepsFromLink(res.link);
        if (res.link?.allowedSubmissions?.length) {
          setActiveTab(res.link.allowedSubmissions[0]);
        }
        if (res.link?.contractorEmail) {
          setSubmittedByEmail(res.link.contractorEmail);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, previewLink, previewSubmissions]);

  const statusInfo = useMemo(
    () => (link ? getContractorLinkEffectiveStatus(link) : null),
    [link]
  );

  const quoteSubmissions = useMemo(
    () =>
      submissions
        .filter((s) => s.submissionType === 'quote')
        .sort((a, b) => (b.quoteVersion || 1) - (a.quoteVersion || 1) || (b.submittedAt || '').localeCompare(a.submittedAt || '')),
    [submissions]
  );

  const nextQuoteVersion = useMemo(() => {
    if (quoteSubmissions.length === 0) return 1;
    const maxV = quoteSubmissions.reduce((acc, s) => Math.max(acc, s.quoteVersion || 1), 0);
    return maxV + 1;
  }, [quoteSubmissions]);

  const isQuoteLockedForPortal = useMemo(() => {
    if (!link) return false;
    // Respect explicit unlock when Estates requests a revision (isQuoteLocked === false)
    if (link.isQuoteLocked === true) return true;
    if (link.isQuoteLocked === false) return false;
    return quoteSubmissions.some((s) => s.reviewStatus === 'accepted');
  }, [link, quoteSubmissions]);

  const quoteLockBannerText = useMemo(() => {
    if (!isQuoteLockedForPortal) return '';
    if (link?.quoteLockReason) return link.quoteLockReason;
    return 'A quote for this scope has already been approved or awarded to a Purchase Order. Further quote edits are locked.';
  }, [isQuoteLockedForPortal, link?.quoteLockReason]);

  const validLineItems = useMemo(
    () =>
      quoteLineItems.filter(
        (li) => li.description.trim().length > 0 && Number(li.quantity) > 0 && Number(li.unitCost) >= 0
      ),
    [quoteLineItems]
  );

  const quoteTotals = useMemo(
    () => calculateQuoteTotals(validLineItems, quoteRetentionPercent, 0),
    [validLineItems, quoteRetentionPercent]
  );

  const liveInvoiceVariance = useMemo(() => {
    if (!link?.poGrossAmount || !invoicedGross.trim()) return null;
    const val = Number(invoicedGross);
    if (!Number.isFinite(val) || val <= 0) return null;
    return computeInvoiceVariance({
      grossAmount: link.poGrossAmount,
      invoicedGrossAmount: roundCurrency(val),
    });
  }, [link?.poGrossAmount, invoicedGross]);

  const handleFileChange = (file: File | null) => {
    setErrorMsg('');
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const check = validateDocumentFile(file);
    if (!check.valid) {
      setErrorMsg(check.error || 'Unsupported file.');
      return;
    }
    setSelectedFile(file);
  };

  const handleRamsFileChange = (file: File | null) => {
    setErrorMsg('');
    if (!file) {
      setSelectedRamsFile(null);
      return;
    }
    const check = validateDocumentFile(file);
    if (!check.valid) {
      setErrorMsg(check.error || 'Unsupported RAMS file.');
      return;
    }
    setSelectedRamsFile(file);
  };

  const updateQuoteLine = (id: string, patch: Partial<QuoteLineItem>) => {
    setQuoteLineItems((prev) => prev.map((li) => (li.id === id ? { ...li, ...patch } : li)));
  };

  const addQuoteLine = () => {
    setQuoteLineItems((prev) => [...prev, createEmptyQuoteLine(prev.length + 1)]);
  };

  const removeQuoteLine = (id: string) => {
    setQuoteLineItems((prev) => (prev.length > 1 ? prev.filter((li) => li.id !== id) : prev));
  };

  const loadPreviousQuoteAsRevision = (prior: ContractorPortalSubmission) => {
    if (isQuoteLockedForPortal) return;
    if (Array.isArray(prior.quoteLineItems) && prior.quoteLineItems.length > 0) {
      setQuoteLineItems(
        prior.quoteLineItems.map((li, idx) => ({
          ...li,
          id: `qli-rev-${Date.now()}-${idx}`,
        }))
      );
    }
    if (prior.quoteValidUntil) setQuoteValidUntil(prior.quoteValidUntil);
    if (prior.quoteLeadTime) setQuoteLeadTime(prior.quoteLeadTime);
    if (prior.quoteWarrantyPeriod) setQuoteWarrantyPeriod(prior.quoteWarrantyPeriod);
    if (typeof prior.quoteRetentionPercent === 'number') {
      setQuoteRetentionPercent(prior.quoteRetentionPercent);
    }
    if (prior.notes) setNotes(prior.notes);
    setActiveTab('quote');
    setSuccessBanner(
      `Loaded v${prior.quoteVersion || 1} line items into draft v${nextQuoteVersion}. Adjust pricing and submit your revision below.`
    );
  };

  const resetCurrentTabInputs = () => {
    setNotes('');
    setSelectedFile(null);
    setSelectedRamsFile(null);
    setQuotedGross('');
    setQuoteLineItems([createEmptyQuoteLine(1)]);
    setQuoteLeadTime('');
    setQuoteWarrantyPeriod('');
    setQuoteRetentionPercent(0);
    setInvoicedGross('');
    setInvoiceNumber('');
    setCertNumber('');
    setExpiryDate('');
    setScheduledEta('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!link || !statusInfo?.isUsable) return;
    setErrorMsg('');
    setSuccessBanner('');

    if (!submittedByName.trim()) {
      setErrorMsg('Please enter your name so the Estates team knows who submitted this update.');
      return;
    }

    if (activeTab === 'quote') {
      if (isQuoteLockedForPortal) {
        setErrorMsg(quoteLockBannerText || 'Quote editing is locked for this link.');
        return;
      }
      const computedGross = quoteTotals.grossAmount > 0 ? quoteTotals.grossAmount : Number(quotedGross);
      if ((!Number.isFinite(computedGross) || computedGross <= 0) && !selectedFile) {
        setErrorMsg(
          'Please add at least one quote line item (with unit cost), enter a quoted total (£), or attach your Quote PDF.'
        );
        return;
      }
    }

    if (activeTab === 'certificate' && !selectedFile) {
      setErrorMsg('Please attach the PDF or photo of your certificate, RAMS, insurance, or service sheet.');
      return;
    }

    if (activeTab === 'invoice') {
      const invVal = Number(invoicedGross);
      if (!Number.isFinite(invVal) || invVal <= 0) {
        setErrorMsg('Please enter the Final Invoiced Gross amount (£ inc. VAT).');
        return;
      }
      if (!invoiceNumber.trim()) {
        setErrorMsg('Please enter your Invoice Reference Number.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const nowIso = new Date().toISOString();
      const subId = `csub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      let fileMeta:
        | {
            fileName: string;
            contentType: string;
            fileSizeBytes: number;
            storagePath: string;
            downloadUrl: string;
            isLocalFallback: boolean;
          }
        | undefined;
      let ramsMeta:
        | {
            fileName: string;
            storagePath: string;
            downloadUrl: string;
          }
        | undefined;

      if (selectedFile) {
        fileMeta = await uploadContractorPortalFile({
          file: selectedFile,
          orgId: link.orgId,
          token: link.token,
          submissionId: subId,
          isDemoOrg: link.orgId === 'demo-jam-college' || Boolean(previewLink),
        });
      }

      if (activeTab === 'quote' && selectedRamsFile) {
        const uploadedRams = await uploadContractorPortalFile({
          file: selectedRamsFile,
          orgId: link.orgId,
          token: link.token,
          submissionId: `${subId}_rams`,
          isDemoOrg: link.orgId === 'demo-jam-college' || Boolean(previewLink),
        });
        ramsMeta = {
          fileName: uploadedRams.fileName,
          storagePath: uploadedRams.storagePath,
          downloadUrl: uploadedRams.downloadUrl,
        };
      }

      const effectiveQuotedGross =
        activeTab === 'quote'
          ? quoteTotals.grossAmount > 0
            ? quoteTotals.grossAmount
            : Number(quotedGross) > 0
            ? roundCurrency(Number(quotedGross))
            : undefined
          : undefined;
      const existingQuoteGroupId = quoteSubmissions[0]?.quoteGroupId;

      const submission: ContractorPortalSubmission = {
        id: subId,
        token: link.token,
        orgId: link.orgId,
        scopeType: link.scopeType,
        submissionType: activeTab,
        rfqGroupId: link.rfqGroupId,
        contractorId: link.contractorId,
        contractorName: link.contractorName,
        submittedByName: submittedByName.trim(),
        submittedByEmail: submittedByEmail.trim() || undefined,
        submittedAt: nowIso,
        purchaseOrderId: link.purchaseOrderId,
        poNumber: link.poNumber,
        calloutId: link.calloutId,
        calloutRef: link.calloutRef,
        reactiveJobId: link.reactiveJobId,
        reactiveJobRef: link.reactiveJobRef,
        ppmRegimeId: link.ppmRegimeId,
        ppmRegimeName: link.ppmRegimeName,
        assetId: link.assetId,
        assetCode: link.assetCode,
        building: link.building,
        attendanceStatus: activeTab === 'attendance_eta' ? attendanceStatus : undefined,
        scheduledEta: activeTab === 'attendance_eta' && scheduledEta ? scheduledEta : undefined,
        engineerName:
          activeTab === 'attendance_eta' ? engineerName.trim() || submittedByName.trim() : undefined,
        quotedGrossAmount: effectiveQuotedGross,
        quoteLineItems: activeTab === 'quote' && validLineItems.length > 0 ? validLineItems : undefined,
        quoteValidUntil: activeTab === 'quote' && quoteValidUntil ? quoteValidUntil : undefined,
        quoteLeadTime: activeTab === 'quote' && quoteLeadTime.trim() ? quoteLeadTime.trim() : undefined,
        quoteWarrantyPeriod:
          activeTab === 'quote' && quoteWarrantyPeriod.trim()
            ? quoteWarrantyPeriod.trim()
            : undefined,
        quoteRetentionPercent:
          activeTab === 'quote' && quoteRetentionPercent > 0 ? quoteRetentionPercent : undefined,
        quoteVersion: activeTab === 'quote' ? nextQuoteVersion : undefined,
        quoteGroupId:
          activeTab === 'quote'
            ? existingQuoteGroupId || `QG-${link.token.slice(0, 12)}`
            : undefined,
        invoicedGrossAmount:
          activeTab === 'invoice' && Number(invoicedGross) > 0
            ? roundCurrency(Number(invoicedGross))
            : undefined,
        invoiceNumber: activeTab === 'invoice' ? invoiceNumber.trim() : undefined,
        invoiceDate: activeTab === 'invoice' ? invoiceDate : undefined,
        documentCategory:
          activeTab === 'certificate'
            ? docCategory
            : activeTab === 'ppm_completion' && fileMeta
            ? 'statutory_certificate'
            : undefined,
        certificateType:
          activeTab === 'certificate' || (activeTab === 'ppm_completion' && fileMeta)
            ? certType
            : undefined,
        certificateNumber:
          (activeTab === 'certificate' || activeTab === 'ppm_completion') && certNumber.trim()
            ? certNumber.trim()
            : undefined,
        issuedDate:
          activeTab === 'certificate'
            ? issuedDate || undefined
            : activeTab === 'ppm_completion'
            ? ppmCompletedDate
            : undefined,
        expiryDate:
          (activeTab === 'certificate' || activeTab === 'ppm_completion') && expiryDate
            ? expiryDate
            : undefined,
        outcome:
          activeTab === 'certificate' || activeTab === 'ppm_completion' ? outcome : undefined,
        ppmCompletedDate: activeTab === 'ppm_completion' ? ppmCompletedDate : undefined,
        ppmConditionFound: activeTab === 'ppm_completion' ? ppmConditionFound : undefined,
        ppmChecklistResults: activeTab === 'ppm_completion' ? ppmSteps : undefined,
        fileName: fileMeta?.fileName,
        contentType: fileMeta?.contentType,
        fileSizeBytes: fileMeta?.fileSizeBytes,
        storagePath: fileMeta?.storagePath,
        downloadUrl: fileMeta?.downloadUrl,
        ramsFileName: ramsMeta?.fileName,
        ramsStoragePath: ramsMeta?.storagePath,
        ramsDownloadUrl: ramsMeta?.downloadUrl,
        isLocalFallback: fileMeta?.isLocalFallback,
        notes: notes.trim() || undefined,
        reviewStatus: 'pending_review',
        updatedAt: nowIso,
      };

      const saved = await submitToContractorMagicLink(link, submission);
      setSubmissions((prev) => [saved, ...prev.filter((s) => s.id !== saved.id)]);
      onPreviewSubmitted?.(saved);
      resetCurrentTabInputs();
      setSuccessBanner(
        activeTab === 'quote'
          ? `Quote v${nextQuoteVersion} submitted securely to ${link.companyName}. It is now awaiting commercial review.`
          : `${SUBMISSION_TYPE_LABELS[activeTab]} submitted securely to ${link.companyName}. It is now in their Estates review queue.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm font-semibold text-slate-600">
          <Loader2 className="w-5 h-5 animate-spin text-teal-600" />
          <span>Verifying secure contractor link...</span>
        </div>
      </div>
    );
  }

  if (!link || !statusInfo) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-white border border-slate-200 p-8 text-center shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6 text-rose-600" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">Contractor Link Not Found</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            This secure portal link is invalid or has been removed. Please ask the Estates team to
            issue a fresh magic link.
          </p>
          {onExitPreview && (
            <button
              type="button"
              onClick={onExitPreview}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Return to Estates CAFM
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Preview Banner when opened inside Estates CAFM */}
      {onExitPreview && (
        <div className="bg-amber-500 text-slate-950 px-4 py-2 text-xs font-bold flex flex-wrap items-center justify-between gap-2">
          <span>
            Live Contractor Portal Preview — Anything you submit here lands straight in your
            Pending Estates Review queue!
          </span>
          <button
            type="button"
            onClick={onExitPreview}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-slate-950 text-white hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Estates Workspace
          </button>
        </div>
      )}

      {/* Isolated Branded Header (zero internal CAFM navigation) */}
      <header
        className="bg-slate-900 text-white border-b border-slate-800"
        style={portalBrand ? { backgroundColor: portalBrand.primaryColor } : undefined}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={portalBrand?.logoSrc || BRAND_ICON_SRC}
              alt={portalBrand?.displayName || BRAND_NAME}
              className="w-10 h-10 rounded-lg object-contain bg-white p-1 border border-white/30 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-white/90">
                  {portalBrand?.displayName || link.companyName}
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300">
                  Zero-Login Contractor Portal
                </span>
              </div>
              <h1 className="text-base sm:text-lg font-extrabold truncate mt-0.5">
                {link.contractorName}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs shrink-0">
            {statusInfo.isUsable ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                Active · {statusInfo.daysRemaining}d left
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-200 font-semibold">
                <Lock className="w-3.5 h-3.5" />
                {statusInfo.effectiveStatus === 'revoked' ? 'Link Revoked' : 'Link Expired'}
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Scoped Job / PO / Compliance Summary Card */}
        <section className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                  {SCOPE_TYPE_LABELS[link.scopeType]}
                </span>
                {link.poNumber && (
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                    {link.poNumber}
                  </span>
                )}
                {link.calloutRef && (
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                    {link.calloutRef}
                  </span>
                )}
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">{link.title}</h2>
            </div>

            {typeof link.poGrossAmount === 'number' && link.poGrossAmount > 0 && (
              <div className="rounded-xl bg-slate-900 text-white px-4 py-2.5 text-right shrink-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-teal-300">
                  Approved PO Value (inc. VAT)
                </div>
                <div className="text-lg font-extrabold">{formatGbp(link.poGrossAmount)}</div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2 border-t border-slate-100">
            {link.building && (
              <div className="flex items-start gap-2">
                <Building2 className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-slate-400 font-semibold">Site / Building</div>
                  <div className="font-bold text-slate-800">
                    {link.building}
                    {link.location ? ` · ${link.location}` : ''}
                  </div>
                </div>
              </div>
            )}
            {link.assetCode && (
              <div className="flex items-start gap-2">
                <Wrench className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-slate-400 font-semibold">Linked Plant Asset</div>
                  <div className="font-bold text-slate-800">
                    {link.assetCode}
                    {link.assetDescription ? ` — ${link.assetDescription}` : ''}
                  </div>
                </div>
              </div>
            )}
            <div className="flex items-start gap-2">
              <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-slate-400 font-semibold">Issued By</div>
                <div className="font-bold text-slate-800">
                  {link.createdBy} · {(link.createdAt || '').slice(0, 10)}
                </div>
              </div>
            </div>
          </div>

          {link.jobBrief && (
            <div className="rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] px-4 py-3 text-xs text-[#111827] leading-relaxed">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] mb-1">
                Job Brief &amp; Scope of Works
              </div>
              <p>{link.jobBrief}</p>
            </div>
          )}

          {link.siteRules && (
            <div className="rounded-xl bg-white border border-[#E5E7EB] px-4 py-3 text-xs text-[#111827] leading-relaxed">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] mb-1">
                Site Rules &amp; Permit Requirements
              </div>
              <p>{link.siteRules}</p>
            </div>
          )}

          {link.photoThumbnails && link.photoThumbnails.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                Reference Photos ({link.photoThumbnails.length})
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {link.photoThumbnails.map((src, idx) => (
                  <a
                    key={idx}
                    href={src}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-lg overflow-hidden border border-[#E5E7EB] bg-[#F8F9FA] aspect-video"
                  >
                    <img
                      src={src}
                      alt={`Job reference ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </a>
                ))}
              </div>
            </div>
          )}

          {link.instructions && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-700 leading-relaxed">
              <span className="font-bold text-slate-900">Estates Instructions: </span>
              {link.instructions}
            </div>
          )}

          {link.complianceWarnings && link.complianceWarnings.length > 0 && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-950 space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-amber-900">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Compliance &amp; Document Expiry Notice</span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5 text-amber-900">
                {link.complianceWarnings.map((warning, idx) => (
                  <li key={idx}>{warning}</li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Expired / Revoked Lock Notice OR Interactive Upload Form */}
        {!statusInfo.isUsable ? (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-6 text-center space-y-2">
            <Lock className="w-8 h-8 text-rose-600 mx-auto" />
            <h3 className="text-base font-bold text-rose-900">
              This secure portal link is {statusInfo.effectiveStatus}
            </h3>
            <p className="text-xs text-rose-800 max-w-md mx-auto">
              New uploads are closed for this link. Please contact {link.companyName} Estates if you
              need to submit additional documents or invoices.
            </p>
          </div>
        ) : (
          <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            {/* Action Tabs */}
            <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex flex-wrap gap-2">
              {link.allowedSubmissions.map((tabId) => {
                const isActive = activeTab === tabId;
                const icon =
                  tabId === 'attendance_eta' ? (
                    <CalendarClock className="w-4 h-4" />
                  ) : tabId === 'quote' ? (
                    <PoundSterling className="w-4 h-4" />
                  ) : tabId === 'certificate' ? (
                    <FileCheck2 className="w-4 h-4" />
                  ) : (
                    <Receipt className="w-4 h-4" />
                  );
                return (
                  <button
                    key={tabId}
                    type="button"
                    onClick={() => {
                      setActiveTab(tabId);
                      setErrorMsg('');
                      setSuccessBanner('');
                    }}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      isActive
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {icon}
                    <span>{SUBMISSION_TYPE_LABELS[tabId]}</span>
                    {tabId === 'quote' && isQuoteLockedForPortal && (
                      <Lock className="w-3 h-3 text-amber-400" />
                    )}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  {errorMsg}
                </div>
              )}

              {successBanner && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  {successBanner}
                </div>
              )}

              {/* Submitter Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    value={submittedByName}
                    onChange={(e) => setSubmittedByName(e.target.value)}
                    placeholder="e.g. Sam Patel (Senior Engineer)"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Contact Email (optional)
                  </label>
                  <input
                    type="email"
                    value={submittedByEmail}
                    onChange={(e) => setSubmittedByEmail(e.target.value)}
                    placeholder="service@contractor.co.uk"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              {/* TAB 1: Attendance & ETA */}
              {activeTab === 'attendance_eta' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Job Status Update
                    </label>
                    <select
                      value={attendanceStatus}
                      onChange={(e) =>
                        setAttendanceStatus(
                          e.target.value as 'accepted' | 'scheduled' | 'attended' | 'completed'
                        )
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="accepted">Job Accepted</option>
                      <option value="scheduled">Visit Scheduled / ETA Confirmed</option>
                      <option value="attended">Engineer Attended Site</option>
                      <option value="completed">Works Completed</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Attending Engineer Name
                    </label>
                    <input
                      type="text"
                      value={engineerName}
                      onChange={(e) => setEngineerName(e.target.value)}
                      placeholder="Engineer on site"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Confirmed Arrival Date / ETA
                    </label>
                    <input
                      type="datetime-local"
                      value={scheduledEta}
                      onChange={(e) => setScheduledEta(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              )}

              {/* TAB 1B: SFG20 PPM Checklist & Completion Sign-Off */}
              {activeTab === 'ppm_completion' && (
                <div className="space-y-4 pt-2 border-t border-slate-100">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        PPM Completion Date <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="date"
                        value={ppmCompletedDate}
                        onChange={(e) => setPpmCompletedDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Overall Condition Found
                      </label>
                      <select
                        value={ppmConditionFound}
                        onChange={(e) => setPpmConditionFound(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="Satisfactory">Satisfactory</option>
                        <option value="Minor Advisory">Minor Advisory</option>
                        <option value="Remedial Action Required">Remedial Action Required</option>
                        <option value="Follow-up Visit Booked">Follow-up Visit Booked</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Certificate Outcome
                      </label>
                      <select
                        value={outcome}
                        onChange={(e) => setOutcome(e.target.value as DocumentOutcome)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        {DOCUMENT_OUTCOME_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">
                        SFG20 Inspection Checklist ({ppmSteps.filter((s) => s.passed).length}/
                        {ppmSteps.length} Passed)
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Failed items automatically flag a remedial work order on review
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {ppmSteps.map((step, idx) => (
                        <div
                          key={idx}
                          className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white"
                        >
                          <div className="text-xs font-medium text-slate-900 flex-1">
                            {idx + 1}. {step.label}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <input
                              type="text"
                              value={step.readingValue || ''}
                              onChange={(e) =>
                                setPpmSteps((prev) =>
                                  prev.map((s, i) =>
                                    i === idx ? { ...s, readingValue: e.target.value } : s
                                  )
                                )
                              }
                              placeholder="Reading / value..."
                              className="w-32 px-2 py-1 text-xs border border-slate-200 rounded-md"
                            />
                            <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold">
                              <button
                                type="button"
                                onClick={() =>
                                  setPpmSteps((prev) =>
                                    prev.map((s, i) => (i === idx ? { ...s, passed: true } : s))
                                  )
                                }
                                className={`px-2 py-0.5 rounded cursor-pointer ${
                                  step.passed ? 'bg-slate-900 text-white' : 'text-slate-600'
                                }`}
                              >
                                Pass
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPpmSteps((prev) =>
                                    prev.map((s, i) => (i === idx ? { ...s, passed: false } : s))
                                  );
                                  setPpmConditionFound('Remedial Action Required');
                                }}
                                className={`px-2 py-0.5 rounded cursor-pointer ${
                                  !step.passed ? 'bg-rose-600 text-white' : 'text-slate-600'
                                }`}
                              >
                                Fail
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Certificate Ref / Sheet No. (optional)
                      </label>
                      <input
                        type="text"
                        value={certNumber}
                        onChange={(e) => setCertNumber(e.target.value)}
                        placeholder="e.g. CP15-2026-441"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Certificate Expiry Date (optional)
                      </label>
                      <input
                        type="date"
                        value={expiryDate}
                        onChange={(e) => setExpiryDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: Structured Contractor Quote & Revision Builder */}
              {activeTab === 'quote' && (
                <div className="space-y-4 pt-2 border-t border-slate-100">
                  {isQuoteLockedForPortal ? (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3">
                      <Lock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <div className="text-xs font-bold text-amber-950">
                          Quote Edits Locked (Awarded / Superseded)
                        </div>
                        <p className="text-xs text-amber-900 leading-relaxed">
                          {quoteLockBannerText}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#111827]">
                            Itemised Quote Breakdown
                          </span>
                          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB]">
                            Draft v{nextQuoteVersion}
                          </span>
                          {link.rfqGroupId && (
                            <span className="text-[11px] font-mono text-[#6B7280] px-2 py-0.5 rounded bg-[#F8F9FA] border border-[#E5E7EB]">
                              RFQ {link.rfqGroupId}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={addQuoteLine}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F8F9FA] text-xs font-semibold text-[#111827] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add Line Item
                        </button>
                      </div>

                      <div className="space-y-2">
                        {quoteLineItems.map((line, idx) => (
                          <div
                            key={line.id}
                            className="rounded-xl border border-[#E5E7EB] bg-[#F8F9FA] p-3 space-y-2"
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                              <div className="sm:col-span-6">
                                <label className="block text-[10px] font-semibold text-[#6B7280] mb-0.5">
                                  Description #{idx + 1} *
                                </label>
                                <input
                                  type="text"
                                  value={line.description}
                                  onChange={(e) =>
                                    updateQuoteLine(line.id, { description: e.target.value })
                                  }
                                  placeholder="e.g. Gas Safe Engineer Labour (6 hrs) or OEM Control PCB"
                                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                                />
                              </div>
                              <div className="sm:col-span-3">
                                <label className="block text-[10px] font-semibold text-[#6B7280] mb-0.5">
                                  Category
                                </label>
                                <select
                                  value={line.category}
                                  onChange={(e) =>
                                    updateQuoteLine(line.id, {
                                      category: e.target.value as CostLineCategory,
                                    })
                                  }
                                  className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                                >
                                  {(Object.keys(COST_LINE_CATEGORY_LABELS) as CostLineCategory[]).map(
                                    (cat) => (
                                      <option key={cat} value={cat}>
                                        {COST_LINE_CATEGORY_LABELS[cat]}
                                      </option>
                                    )
                                  )}
                                </select>
                              </div>
                              <div className="sm:col-span-3">
                                <label className="block text-[10px] font-semibold text-[#6B7280] mb-0.5">
                                  Part / Consumable SKU
                                </label>
                                <input
                                  type="text"
                                  value={line.consumableId || ''}
                                  onChange={(e) =>
                                    updateQuoteLine(line.id, {
                                      consumableId: e.target.value || undefined,
                                    })
                                  }
                                  placeholder="Optional SKU"
                                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-end">
                              <div className="sm:col-span-2">
                                <label className="block text-[10px] font-semibold text-[#6B7280] mb-0.5">
                                  Qty
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.5"
                                  value={line.quantity}
                                  onChange={(e) =>
                                    updateQuoteLine(line.id, {
                                      quantity: Math.max(0, Number(e.target.value) || 0),
                                    })
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                                />
                              </div>
                              <div className="sm:col-span-3">
                                <label className="block text-[10px] font-semibold text-[#6B7280] mb-0.5">
                                  Unit Rate (£ Net)
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={line.unitCost}
                                  onChange={(e) =>
                                    updateQuoteLine(line.id, {
                                      unitCost: Math.max(0, Number(e.target.value) || 0),
                                    })
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                                />
                              </div>
                              <div className="sm:col-span-3">
                                <label className="block text-[10px] font-semibold text-[#6B7280] mb-0.5">
                                  VAT Rate
                                </label>
                                <select
                                  value={line.vatRate}
                                  onChange={(e) =>
                                    updateQuoteLine(line.id, {
                                      vatRate: Number(e.target.value) as VatRate,
                                    })
                                  }
                                  className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                                >
                                  {VAT_RATE_OPTIONS.map((rate) => (
                                    <option key={rate} value={rate}>
                                      {rate}% VAT
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="sm:col-span-3 text-right">
                                <div className="text-[10px] font-semibold text-[#6B7280]">
                                  Line Net
                                </div>
                                <div className="text-xs font-bold font-mono text-[#111827] py-1">
                                  {formatGbp(roundCurrency(line.quantity * line.unitCost))}
                                </div>
                              </div>
                              <div className="sm:col-span-1 flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => removeQuoteLine(line.id)}
                                  disabled={quoteLineItems.length <= 1}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                                  title="Remove line"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Commercial Terms: Validity, Lead Time, Warranty, Retention & Fallback */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Quote Valid Until *
                          </label>
                          <input
                            type="date"
                            value={quoteValidUntil}
                            onChange={(e) => setQuoteValidUntil(e.target.value)}
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Lead Time
                          </label>
                          <input
                            type="text"
                            value={quoteLeadTime}
                            onChange={(e) => setQuoteLeadTime(e.target.value)}
                            placeholder="e.g. 3–5 working days"
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Warranty
                          </label>
                          <input
                            type="text"
                            value={quoteWarrantyPeriod}
                            onChange={(e) => setQuoteWarrantyPeriod(e.target.value)}
                            placeholder="e.g. 12 months P&L"
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Defects Retention (%)
                          </label>
                          <input
                            type="number"
                            min="0"
                            max="20"
                            step="0.5"
                            value={quoteRetentionPercent}
                            onChange={(e) =>
                              setQuoteRetentionPercent(
                                Math.max(0, Math.min(20, Number(e.target.value) || 0))
                              )
                            }
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Lump-Sum Fallback (£)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={quotedGross}
                            onChange={(e) => setQuotedGross(e.target.value)}
                            placeholder="Auto from lines"
                            disabled={quoteTotals.grossAmount > 0}
                            className="w-full px-3 py-2 text-xs font-bold border border-slate-300 rounded-lg disabled:bg-slate-100 disabled:text-slate-500"
                          />
                        </div>
                      </div>

                      {/* Live Quote Summary Strip */}
                      <div className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex flex-wrap items-center gap-4 text-[#6B7280]">
                          <span>
                            Net: <strong className="text-[#111827] font-mono">{formatGbp(quoteTotals.netAmount)}</strong>
                          </span>
                          <span>
                            VAT: <strong className="text-[#111827] font-mono">{formatGbp(quoteTotals.vatAmount)}</strong>
                          </span>
                          {quoteTotals.retentionAmount > 0 && (
                            <span>
                              Retention ({quoteRetentionPercent}%):{' '}
                              <strong className="text-[#111827] font-mono">
                                -{formatGbp(quoteTotals.retentionAmount)}
                              </strong>
                            </span>
                          )}
                        </div>
                        <div className="text-sm font-extrabold text-[#111827] font-mono">
                          Total Quoted: {formatGbp(quoteTotals.grossAmount > 0 ? quoteTotals.grossAmount : Number(quotedGross) || 0)}
                        </div>
                      </div>

                      {/* Dedicated RAMS / Method Statement Attachment */}
                      <div className="rounded-xl border border-[#E5E7EB] bg-[#F8F9FA] p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-[#111827]">
                              RAMS / Method Statement Attachment (Optional)
                            </div>
                            <div className="text-[11px] text-[#6B7280]">
                              Attach task-specific Risk Assessment &amp; Method Statement alongside your quotation PDF
                            </div>
                          </div>
                          <input
                            ref={ramsFileInputRef}
                            type="file"
                            accept=".pdf,image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e) => handleRamsFileChange(e.target.files?.[0] || null)}
                          />
                          {selectedRamsFile ? (
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-semibold text-[#111827] truncate max-w-[180px]">
                                {selectedRamsFile.name}
                              </span>
                              <button
                                type="button"
                                onClick={() => setSelectedRamsFile(null)}
                                className="text-rose-600 font-bold hover:underline cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => ramsFileInputRef.current?.click()}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-slate-50 text-xs font-semibold text-[#111827] cursor-pointer shrink-0"
                            >
                              <UploadCloud className="w-3.5 h-3.5" />
                              Attach RAMS PDF
                            </button>
                          )}
                        </div>
                      </div>
                    </>
                  )}

                  {/* Revision History on this Magic Link */}
                  {quoteSubmissions.length > 0 && (
                    <div className="rounded-xl border border-[#E5E7EB] bg-white overflow-hidden">
                      <div className="px-3.5 py-2 bg-[#F8F9FA] border-b border-[#E5E7EB] flex items-center justify-between text-xs">
                        <span className="font-bold text-[#111827] inline-flex items-center gap-1.5">
                          <History className="w-3.5 h-3.5 text-[#6B7280]" />
                          Quote Revision History ({quoteSubmissions.length})
                        </span>
                        <span className="text-[11px] text-[#6B7280]">
                          {isQuoteLockedForPortal ? 'Locked' : 'Select a prior version to revise'}
                        </span>
                      </div>
                      <div className="divide-y divide-[#E5E7EB]">
                        {quoteSubmissions.map((qs) => (
                          <div
                            key={qs.id}
                            className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-[#111827]">
                                  v{qs.quoteVersion || 1}
                                </span>
                                <span className="font-bold font-mono text-[#111827]">
                                  {formatGbp(qs.quotedGrossAmount || 0)}
                                </span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F3F4F6] text-[#111827] font-semibold">
                                  {qs.reviewStatus === 'accepted'
                                    ? 'Accepted'
                                    : qs.reviewStatus === 'rejected'
                                    ? 'Revision Requested'
                                    : 'Submitted'}
                                </span>
                                {qs.ramsFileName && (
                                  <span className="text-[10px] text-[#6B7280]">
                                    + RAMS ({qs.ramsFileName})
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#6B7280]">
                                {(qs.submittedAt || '').slice(0, 16).replace('T', ' ')}
                                {qs.quoteValidUntil ? ` · Valid until ${qs.quoteValidUntil}` : ''}
                                {qs.quoteLeadTime ? ` · Lead: ${qs.quoteLeadTime}` : ''}
                                {qs.quoteWarrantyPeriod ? ` · Warranty: ${qs.quoteWarrantyPeriod}` : ''}
                                {qs.quoteLineItems?.length
                                  ? ` · ${qs.quoteLineItems.length} line items`
                                  : ''}
                              </div>
                            </div>
                            {!isQuoteLockedForPortal && (
                              <button
                                type="button"
                                onClick={() => loadPreviousQuoteAsRevision(qs)}
                                className="px-2.5 py-1 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F8F9FA] text-[11px] font-semibold text-[#111827] cursor-pointer"
                              >
                                Revise as v{nextQuoteVersion}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: Statutory Certificate / RAMS / Insurance / Service Sheet */}
              {activeTab === 'certificate' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Document Category *
                    </label>
                    <select
                      value={docCategory}
                      onChange={(e) => setDocCategory(e.target.value as DocumentCategory)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {CERTIFICATE_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Certificate / Document Type
                    </label>
                    <select
                      value={certType}
                      onChange={(e) => setCertType(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {UK_CERTIFICATE_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Certificate / Policy Reference #
                    </label>
                    <input
                      type="text"
                      value={certNumber}
                      onChange={(e) => setCertNumber(e.target.value)}
                      placeholder="e.g. CP15-2026-9941"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Inspection Outcome
                    </label>
                    <select
                      value={outcome}
                      onChange={(e) => setOutcome(e.target.value as DocumentOutcome)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {DOCUMENT_OUTCOME_OPTIONS.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Issued Date
                    </label>
                    <input
                      type="date"
                      value={issuedDate}
                      onChange={(e) => setIssuedDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Expiry / Next Renewal Date
                    </label>
                    <input
                      type="date"
                      value={expiryDate}
                      onChange={(e) => setExpiryDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              )}

              {/* TAB 4: Final Invoice / Account */}
              {activeTab === 'invoice' && (
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Supplier Invoice # *
                      </label>
                      <input
                        type="text"
                        value={invoiceNumber}
                        onChange={(e) => setInvoiceNumber(e.target.value)}
                        placeholder="e.g. INV-50988"
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Invoice Date
                      </label>
                      <input
                        type="date"
                        value={invoiceDate}
                        onChange={(e) => setInvoiceDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Final Invoiced Gross (£ inc. VAT) *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={invoicedGross}
                        onChange={(e) => setInvoicedGross(e.target.value)}
                        placeholder="e.g. 576.00"
                        className="w-full px-3 py-2 text-sm font-bold border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  {liveInvoiceVariance &&
                    (liveInvoiceVariance.status === 'over_warning' ||
                      liveInvoiceVariance.status === 'over_critical') && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <span>
                          This invoice is{' '}
                          <strong>
                            +{formatGbp(liveInvoiceVariance.varianceAmount)} (
                            +{liveInvoiceVariance.variancePct}%)
                          </strong>{' '}
                          above the approved PO ({formatGbp(liveInvoiceVariance.baselineGross)}).
                          Please explain any agreed variation in the notes below to speed up
                          payment approval.
                        </span>
                      </div>
                    )}
                </div>
              )}

              {/* File Upload Dropzone */}
              {!(activeTab === 'quote' && isQuoteLockedForPortal) && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {activeTab === 'quote'
                      ? 'Attach Quotation PDF (Optional · PDF up to 15 MB or JPG/PNG up to 5 MB)'
                      : `Attach Document ${activeTab === 'certificate' ? '(Required · PDF or Photo)' : '(Optional · PDF up to 15 MB or JPG/PNG up to 5 MB)'}`}
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                  />
                  {selectedFile ? (
                    <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-teal-50 border border-teal-200">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="w-5 h-5 text-teal-700 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {selectedFile.name}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {formatFileSize(selectedFile.size)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedFile(null)}
                        className="text-xs font-bold text-rose-600 hover:underline shrink-0"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full py-5 px-4 rounded-xl border-2 border-dashed border-slate-300 hover:border-teal-500 bg-slate-50/60 hover:bg-teal-50/40 transition-colors flex flex-col items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <UploadCloud className="w-6 h-6 text-teal-600" />
                      <span className="text-xs font-bold text-slate-800">
                        Click to choose PDF, JPG, PNG, or WebP
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Uploaded directly to {link.companyName}&apos;s secure review queue
                      </span>
                    </button>
                  )}
                </div>
              )}

              {/* Notes */}
              {!(activeTab === 'quote' && isQuoteLockedForPortal) && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Engineer / Commercial Notes
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Parts lead times, warranty period, shutdown requirements, or variation details..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={submitting || (activeTab === 'quote' && isQuoteLockedForPortal)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Submitting Securely...
                    </>
                  ) : activeTab === 'quote' ? (
                    <>
                      <Send className="w-4 h-4" />
                      Submit Quote v{nextQuoteVersion} to {link.companyName}
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Submit to {link.companyName} Estates
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Submitted Items Receipt History */}
        <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Submitted Items Receipt ({submissions.length})
            </h3>
            <span className="text-[11px] text-slate-400">Live review status from Estates</span>
          </div>

          {submissions.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No updates or documents submitted on this link yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {submissions.map((sub) => (
                <div key={sub.id} className="p-4 flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">
                        {SUBMISSION_TYPE_LABELS[sub.submissionType]}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          sub.reviewStatus === 'accepted'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : sub.reviewStatus === 'rejected'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {sub.reviewStatus === 'accepted' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : sub.reviewStatus === 'rejected' ? (
                          <XCircle className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        {sub.reviewStatus === 'accepted'
                          ? 'Accepted & Filed'
                          : sub.reviewStatus === 'rejected'
                          ? 'Revision Requested'
                          : 'Pending Estates Review'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Submitted by {sub.submittedByName} · {(sub.submittedAt || '').slice(0, 16).replace('T', ' ')}
                      {sub.fileName ? ` · File: ${sub.fileName}` : ''}
                    </p>
                    {sub.invoicedGrossAmount && (
                      <p className="text-xs font-semibold text-slate-800">
                        Invoice {sub.invoiceNumber || ''} · {formatGbp(sub.invoicedGrossAmount)}
                      </p>
                    )}
                    {sub.quotedGrossAmount && (
                      <p className="text-xs font-semibold text-slate-800">
                        Quoted Gross: {formatGbp(sub.quotedGrossAmount)}
                      </p>
                    )}
                    {sub.expiryDate && (
                      <p className="text-xs text-slate-700">
                        {sub.certificateType || 'Certificate'} · Expires {sub.expiryDate} ({sub.outcome || 'N/A'})
                      </p>
                    )}
                    {sub.reviewNotes && (
                      <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5 mt-1">
                        Estates feedback: {sub.reviewNotes}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="py-5 text-center text-[11px] text-slate-400">
        Powered by {BRAND_NAME} · Scoped Zero-Login Contractor Upload Portal
      </footer>
    </div>
  );
};
