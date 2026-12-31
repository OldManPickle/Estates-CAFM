import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  Loader2,
  Network,
  Plus,
  PoundSterling,
  Receipt,
  ShieldAlert,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import type {
  AssetItem,
  CommercialVisibilitySettings,
  ComplianceDocument,
  ContractorQuote,
  ContractorSupplier,
  CostCodeBudget,
  CostLineCategory,
  DocumentCategory,
  PurchaseOrderAssetAllocation,
  PurchaseOrderLineItem,
  PurchaseOrderRecord,
  PurchaseOrderSourceType,
  PurchaseOrderStatus,
  VatRate,
} from '../../types';
import {
  COST_LINE_CATEGORY_LABELS,
  PURCHASE_ORDER_STATUS_META,
  VAT_RATE_OPTIONS,
  calculateLineTotals,
  computeInvoiceVariance,
  evaluateApprovalRequirement,
  formatGbp,
  generateNextPoNumber,
  roundCurrency,
} from '../../services/jobCostingService';
import {
  computeThreeWayCommercialVariance,
  createDefaultCommercialVisibilitySettings,
} from '../../utils/commercialQuotes';
import {
  buildEqualAssetCostAllocations,
  recomputeAllocationAmountsFromPercents,
} from '../../utils/assetCostAllocation';
import { MultiAssetCostAllocationCard } from './MultiAssetCostAllocationCard';
import { formatFileSize, validateDocumentFile } from '../../services/documentVaultService';
import type { DocumentUploadPayload } from '../documents/DocumentUploadModal';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';
import { DrawerBreadcrumbBar } from '../shared/DrawerBreadcrumbBar';
import {
  LifecycleTraceabilityStrip,
  type TraceabilityNode,
} from '../shared/LifecycleTraceabilityStrip';
import {
  ConnectedRecordsPanel,
  type EntityLinkActionPayload,
} from '../shared/ConnectedRecordsPanel';
import type { DrawerStackEntry } from '../../hooks/useDrawerStack';
import { useConnectedRecords } from '../../hooks/useConnectedRecords';
import type {
  RelationalDataset,
  RelationalEntityType,
} from '../../utils/relationalGraph';

const EMPTY_PO_DATASET: RelationalDataset = {
  assets: [],
  contractors: [],
  ppmRegimes: [],
  callouts: [],
  reactiveJobs: [],
  purchaseOrders: [],
};

export interface PurchaseOrderPrefillContext {
  sourceType?: PurchaseOrderSourceType;
  title?: string;
  description?: string;
  personalJobId?: string;
  personalJobTitle?: string;
  assetId?: string;
  assetCode?: string;
  building?: string;
  contractorId?: string;
  contractorName?: string;
  calloutId?: string;
  calloutRef?: string;
  reactiveJobId?: string;
  reactiveJobRef?: string;
  ppmRegimeId?: string;
  ppmRegimeName?: string;
  isExternalPo?: boolean;
}

interface PurchaseOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingPo?: PurchaseOrderRecord | null;
  prefill?: PurchaseOrderPrefillContext | null;
  existingPurchaseOrders: PurchaseOrderRecord[];
  quotes?: ContractorQuote[];
  commercialVisibilitySettings?: CommercialVisibilitySettings;
  costCodes: CostCodeBudget[];
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  buildings: string[];
  documents: ComplianceDocument[];
  relationalDataset?: RelationalDataset;
  drawerStack?: DrawerStackEntry[];
  onStackBack?: () => void;
  onStackJumpTo?: (index: number) => void;
  onStackCloseAll?: () => void;
  onNavigateEntity?: (type: RelationalEntityType, id: string, label: string) => void;
  onOpenConnectionMap?: (type: RelationalEntityType, id: string, label: string) => void;
  onOpenQuote?: (quote: ContractorQuote) => void;
  onCompareRfqGroup?: (rfqGroupId: string) => void;
  canLinkRecords?: boolean;
  onLinkRecord?: (payload: EntityLinkActionPayload) => void | Promise<void>;
  onUnlinkRecord?: (payload: EntityLinkActionPayload) => void | Promise<void>;
  approvalThresholdGbp: number;
  currentUserName: string;
  isAdminOrManager: boolean;
  orgId: string;
  onSave: (po: PurchaseOrderRecord) => Promise<void> | void;
  onUploadDocument: (payload: DocumentUploadPayload) => Promise<ComplianceDocument>;
  onDownloadPoPdf?: (po: PurchaseOrderRecord) => void;
}

type UploadSlotKey = 'po' | 'quote' | 'invoice';

const createEmptyLineItem = (): PurchaseOrderLineItem => ({
  id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  description: '',
  category: 'labour',
  quantity: 1,
  unitCost: 0,
  vatRate: 20,
});

export const PurchaseOrderModal: React.FC<PurchaseOrderModalProps> = ({
  isOpen,
  onClose,
  existingPo,
  prefill,
  existingPurchaseOrders,
  quotes = [],
  commercialVisibilitySettings,
  costCodes,
  assets,
  contractors,
  buildings,
  documents,
  relationalDataset,
  drawerStack = [],
  onStackBack,
  onStackJumpTo,
  onStackCloseAll,
  onNavigateEntity,
  onOpenConnectionMap,
  onOpenQuote,
  onCompareRfqGroup,
  canLinkRecords = false,
  onLinkRecord,
  onUnlinkRecord,
  approvalThresholdGbp,
  currentUserName,
  isAdminOrManager,
  orgId,
  onSave,
  onUploadDocument,
  onDownloadPoPdf,
}) => {
  const isEditing = Boolean(existingPo);
  const [showClientFacingView, setShowClientFacingView] = useState(false);
  const [personalJobId, setPersonalJobId] = useState<string>('');
  const [personalJobTitle, setPersonalJobTitle] = useState<string>('');
  const [assetCostAllocations, setAssetCostAllocations] = useState<PurchaseOrderAssetAllocation[]>([]);
  const resolvedVisibility = useMemo(
    () => commercialVisibilitySettings || createDefaultCommercialVisibilitySettings(orgId),
    [commercialVisibilitySettings, orgId]
  );
  const [linkTargetRequest, setLinkTargetRequest] = useState<RelationalEntityType | null>(null);
  const [draftId, setDraftId] = useState<string>('');
  const [poNumber, setPoNumber] = useState<string>('');
  const [isExternalPo, setIsExternalPo] = useState<boolean>(false);
  const [externalPoReference, setExternalPoReference] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [sourceType, setSourceType] = useState<PurchaseOrderSourceType>('general');
  const [status, setStatus] = useState<PurchaseOrderStatus>('approved');
  const [contractorId, setContractorId] = useState<string>('');
  const [contractorName, setContractorName] = useState<string>('');
  const [costCodeId, setCostCodeId] = useState<string>('');
  const [assetId, setAssetId] = useState<string>('');
  const [assetCode, setAssetCode] = useState<string>('');
  const [building, setBuilding] = useState<string>('');
  const [calloutId, setCalloutId] = useState<string>('');
  const [calloutRef, setCalloutRef] = useState<string>('');
  const [reactiveJobId, setReactiveJobId] = useState<string>('');
  const [ppmRegimeId, setPpmRegimeId] = useState<string>('');
  const [ppmRegimeName, setPpmRegimeName] = useState<string>('');

  const connectedPo = useConnectedRecords(
    'po',
    existingPo?.id,
    relationalDataset || EMPTY_PO_DATASET,
    { tenantId: orgId }
  );
  const [reactiveJobRef, setReactiveJobRef] = useState<string>('');

  // Cost Entry Mode: Quick Lump Sum vs Detailed Line Items
  const [entryMode, setEntryMode] = useState<'lump_sum' | 'itemised'>('lump_sum');
  const [lumpSumNet, setLumpSumNet] = useState<string>('');
  const [lumpSumVatRate, setLumpSumVatRate] = useState<VatRate>(20);
  const [lumpSumCategory, setLumpSumCategory] = useState<CostLineCategory>('subcontractor');
  const [lineItems, setLineItems] = useState<PurchaseOrderLineItem[]>([createEmptyLineItem()]);

  // 3-Way Match: Quote -> PO -> Final Invoice
  const [quotedAmount, setQuotedAmount] = useState<string>('');
  const [invoicedGrossAmount, setInvoicedGrossAmount] = useState<string>('');
  const [invoiceNumber, setInvoiceNumber] = useState<string>('');
  const [invoiceDate, setInvoiceDate] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  // Linked Document IDs (synced with Document Vault / Firebase Storage)
  const [poDocumentId, setPoDocumentId] = useState<string>('');
  const [quoteDocumentId, setQuoteDocumentId] = useState<string>('');
  const [invoiceDocumentId, setInvoiceDocumentId] = useState<string>('');
  const [uploadedDocsLocal, setUploadedDocsLocal] = useState<Record<string, ComplianceDocument>>({});
  const [uploadingSlot, setUploadingSlot] = useState<UploadSlotKey | null>(null);
  const [uploadError, setUploadError] = useState<string>('');
  const [formError, setFormError] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const poFileInputRef = useRef<HTMLInputElement | null>(null);
  const quoteFileInputRef = useRef<HTMLInputElement | null>(null);
  const invoiceFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFormError('');
    setUploadError('');
    setUploadingSlot(null);
    setUploadedDocsLocal({});

    if (existingPo) {
      setDraftId(existingPo.id);
      setPoNumber(existingPo.poNumber);
      setIsExternalPo(Boolean(existingPo.isExternalPo));
      setExternalPoReference(existingPo.externalPoReference || '');
      setTitle(existingPo.title || '');
      setDescription(existingPo.description || '');
      setSourceType(existingPo.sourceType || 'general');
      setStatus(existingPo.status);
      setContractorId(existingPo.contractorId || '');
      setContractorName(existingPo.contractorName || '');
      setCostCodeId(existingPo.costCodeId || '');
      setAssetId(existingPo.assetId || '');
      setAssetCode(existingPo.assetCode || '');
      setBuilding(existingPo.building || '');
      setPersonalJobId(existingPo.personalJobId || '');
      setPersonalJobTitle(existingPo.personalJobTitle || '');
      if (Array.isArray(existingPo.assetCostAllocations) && existingPo.assetCostAllocations.length > 0) {
        setAssetCostAllocations(existingPo.assetCostAllocations);
      } else {
        const linkedAssets: AssetItem[] = [];
        const primary = assets.find(
          (a) =>
            (existingPo.assetId && a.id === existingPo.assetId) ||
            (existingPo.assetCode && a.assetCode.toLowerCase() === existingPo.assetCode.toLowerCase())
        );
        if (primary) linkedAssets.push(primary);
        if (Array.isArray(existingPo.additionalAssetIds)) {
          for (const extraId of existingPo.additionalAssetIds) {
            const extra = assets.find((a) => a.id === extraId);
            if (extra) linkedAssets.push(extra);
          }
        }
        setAssetCostAllocations(
          buildEqualAssetCostAllocations(linkedAssets, existingPo.grossAmount || 0)
        );
      }
      setCalloutId(existingPo.calloutId || '');
      setCalloutRef(existingPo.calloutRef || '');
      setReactiveJobId(existingPo.reactiveJobId || '');
      setReactiveJobRef(existingPo.reactiveJobRef || '');
      setPpmRegimeId(existingPo.ppmRegimeId || '');
      setPpmRegimeName(existingPo.ppmRegimeName || '');
      setQuotedAmount(
        typeof existingPo.quotedAmount === 'number' ? String(existingPo.quotedAmount) : ''
      );
      setInvoicedGrossAmount(
        typeof existingPo.invoicedGrossAmount === 'number'
          ? String(existingPo.invoicedGrossAmount)
          : ''
      );
      setInvoiceNumber(existingPo.invoiceNumber || '');
      setInvoiceDate(existingPo.invoiceDate || '');
      setPoDocumentId(existingPo.poDocumentId || '');
      setQuoteDocumentId(existingPo.quoteDocumentId || '');
      setInvoiceDocumentId(existingPo.invoiceDocumentId || '');
      setNotes(existingPo.notes || '');

      if (existingPo.lineItems && existingPo.lineItems.length > 1) {
        setEntryMode('itemised');
        setLineItems(existingPo.lineItems);
        setLumpSumNet(String(existingPo.netAmount || ''));
        setLumpSumVatRate(existingPo.lineItems[0]?.vatRate ?? 20);
        setLumpSumCategory(existingPo.lineItems[0]?.category ?? 'subcontractor');
      } else if (existingPo.lineItems && existingPo.lineItems.length === 1) {
        const only = existingPo.lineItems[0];
        setEntryMode(only.quantity > 1 ? 'itemised' : 'lump_sum');
        setLineItems(existingPo.lineItems);
        setLumpSumNet(String(roundCurrency(only.quantity * only.unitCost)));
        setLumpSumVatRate(only.vatRate);
        setLumpSumCategory(only.category);
      } else {
        setEntryMode('lump_sum');
        setLumpSumNet(existingPo.netAmount ? String(existingPo.netAmount) : '');
        setLumpSumVatRate(20);
        setLumpSumCategory('subcontractor');
        setLineItems([createEmptyLineItem()]);
      }
    } else {
      const nextId = `po-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const nextPoNum = generateNextPoNumber(existingPurchaseOrders);
      setDraftId(nextId);
      setPoNumber(nextPoNum);
      setIsExternalPo(Boolean(prefill?.isExternalPo));
      setExternalPoReference('');
      setTitle(prefill?.title || '');
      setDescription(prefill?.description || '');
      setSourceType(
        prefill?.sourceType ||
          (prefill?.calloutId
            ? 'callout'
            : prefill?.reactiveJobId
            ? 'reactive'
            : prefill?.ppmRegimeId
            ? 'ppm'
            : prefill?.assetId
            ? 'asset'
            : 'general')
      );
      setStatus('approved');
      setContractorId(prefill?.contractorId || '');
      setContractorName(prefill?.contractorName || '');
      setCostCodeId(costCodes[0]?.id || '');
      setAssetId(prefill?.assetId || '');
      setAssetCode(prefill?.assetCode || '');
      setBuilding(prefill?.building || '');
      setPersonalJobId(prefill?.personalJobId || '');
      setPersonalJobTitle(prefill?.personalJobTitle || '');
      const prefillAsset = prefill?.assetId
        ? assets.find((a) => a.id === prefill.assetId)
        : undefined;
      setAssetCostAllocations(
        prefillAsset ? buildEqualAssetCostAllocations([prefillAsset], 0) : []
      );
      setCalloutId(prefill?.calloutId || '');
      setCalloutRef(prefill?.calloutRef || '');
      setReactiveJobId(prefill?.reactiveJobId || '');
      setReactiveJobRef(prefill?.reactiveJobRef || '');
      setPpmRegimeId(prefill?.ppmRegimeId || '');
      setPpmRegimeName(prefill?.ppmRegimeName || '');
      setEntryMode('lump_sum');
      setLumpSumNet('');
      setLumpSumVatRate(20);
      setLumpSumCategory(prefill?.calloutId || prefill?.reactiveJobId ? 'callout_fee' : 'subcontractor');
      setLineItems([createEmptyLineItem()]);
      setQuotedAmount('');
      setInvoicedGrossAmount('');
      setInvoiceNumber('');
      setInvoiceDate('');
      setPoDocumentId('');
      setQuoteDocumentId('');
      setInvoiceDocumentId('');
      setNotes('');
    }
  }, [isOpen, existingPo, prefill, existingPurchaseOrders, costCodes]);

  const effectiveLineItems = useMemo<PurchaseOrderLineItem[]>(() => {
    if (entryMode === 'lump_sum') {
      const net = Math.max(0, Number(lumpSumNet) || 0);
      return [
        {
          id: 'line-lump-1',
          description: title.trim() || 'Works / Services Total',
          category: lumpSumCategory,
          quantity: 1,
          unitCost: roundCurrency(net),
          vatRate: lumpSumVatRate,
        },
      ];
    }
    return lineItems;
  }, [entryMode, lumpSumNet, lumpSumVatRate, lumpSumCategory, lineItems, title]);

  const totals = useMemo(() => calculateLineTotals(effectiveLineItems), [effectiveLineItems]);

  const approvalCheck = useMemo(
    () =>
      evaluateApprovalRequirement({
        grossAmount: totals.grossAmount,
        approvalThresholdGbp,
        isAdminOrDirector: isAdminOrManager,
      }),
    [totals.grossAmount, approvalThresholdGbp, isAdminOrManager]
  );

  const parsedInvoicedGross = useMemo(() => {
    const n = Number(invoicedGrossAmount);
    return invoicedGrossAmount.trim() !== '' && Number.isFinite(n) && n > 0 ? roundCurrency(n) : undefined;
  }, [invoicedGrossAmount]);

  const liveVariance = useMemo(
    () =>
      computeInvoiceVariance({
        grossAmount: totals.grossAmount,
        invoicedGrossAmount: parsedInvoicedGross,
      }),
    [totals.grossAmount, parsedInvoicedGross]
  );

  const docLookup = useMemo(() => {
    const map = new Map<string, ComplianceDocument>();
    for (const d of documents) map.set(d.id, d);
    for (const d of Object.values(uploadedDocsLocal) as ComplianceDocument[]) {
      map.set(d.id, d);
    }
    return map;
  }, [documents, uploadedDocsLocal]);

  const poDoc = poDocumentId ? docLookup.get(poDocumentId) : undefined;
  const quoteDoc = quoteDocumentId ? docLookup.get(quoteDocumentId) : undefined;
  const invoiceDoc = invoiceDocumentId ? docLookup.get(invoiceDocumentId) : undefined;

  if (!isOpen) return null;

  const handleContractorSelect = (selectedId: string) => {
    setContractorId(selectedId);
    const found = contractors.find((c) => c.id === selectedId);
    if (found) {
      setContractorName(found.companyName);
    }
  };

  const handleAssetSelect = (selectedAssetId: string) => {
    setAssetId(selectedAssetId);
    const found = assets.find((a) => a.id === selectedAssetId);
    if (found) {
      setAssetCode(found.assetCode);
      if (found.building) setBuilding(found.building);
    } else {
      setAssetCode('');
    }
  };

  const updateLineItem = (
    id: string,
    patch: Partial<PurchaseOrderLineItem>
  ) => {
    setLineItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeLineItem = (id: string) => {
    setLineItems((prev) => (prev.length > 1 ? prev.filter((item) => item.id !== id) : prev));
  };

  const handleSlotFileUpload = async (slot: UploadSlotKey, file: File | null) => {
    if (!file) return;
    setUploadError('');
    const validation = validateDocumentFile(file);
    if (!validation.valid) {
      setUploadError(validation.error || 'Unsupported file.');
      return;
    }

    const categoryMap: Record<UploadSlotKey, DocumentCategory> = {
      po: 'purchase_order',
      quote: 'contractor_quote',
      invoice: 'invoice',
    };
    const certTypeMap: Record<UploadSlotKey, string> = {
      po: 'Purchase Order (External / Finance PO)',
      quote: 'Contractor Quote / Remedial Estimate',
      invoice: 'Contractor Invoice / Job Costing',
    };
    const labelMap: Record<UploadSlotKey, string> = {
      po: `Purchase Order ${isExternalPo && externalPoReference.trim() ? externalPoReference.trim() : poNumber}`,
      quote: `Contractor Quote — ${title.trim() || contractorName.trim() || poNumber}`,
      invoice: `Invoice ${invoiceNumber.trim() ? `${invoiceNumber.trim()} — ` : ''}${title.trim() || contractorName.trim() || poNumber}`,
    };

    setUploadingSlot(slot);
    try {
      const saved = await onUploadDocument({
        file,
        entityType: 'purchase_order',
        entityId: draftId,
        assetId: assetId || undefined,
        assetCode: assetCode || undefined,
        building: building || undefined,
        contractorId: contractorId || undefined,
        contractorName: contractorName.trim() || undefined,
        category: categoryMap[slot],
        title: labelMap[slot],
        certificateType: certTypeMap[slot],
        certificateNumber:
          slot === 'po'
            ? (externalPoReference.trim() || poNumber)
            : slot === 'invoice'
            ? invoiceNumber.trim() || undefined
            : undefined,
        issuedDate: slot === 'invoice' && invoiceDate ? invoiceDate : new Date().toISOString().slice(0, 10),
        outcome: 'N/A',
        notes: `Linked to ${poNumber}${title.trim() ? ` (${title.trim()})` : ''}`,
      });

      setUploadedDocsLocal((prev) => ({ ...prev, [saved.id]: saved }));
      if (slot === 'po') setPoDocumentId(saved.id);
      if (slot === 'quote') setQuoteDocumentId(saved.id);
      if (slot === 'invoice') setInvoiceDocumentId(saved.id);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to upload document.');
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!title.trim()) {
      setFormError('Please enter a short job or PO description.');
      return;
    }
    if (!contractorName.trim()) {
      setFormError('Please select a contractor or enter a supplier name.');
      return;
    }
    if (isExternalPo && !externalPoReference.trim()) {
      setFormError('Please enter the External Finance PO reference number.');
      return;
    }
    if (totals.grossAmount <= 0 && !parsedInvoicedGross && !poDocumentId && !quoteDocumentId && !invoiceDocumentId) {
      setFormError('Enter at least one cost amount (Net £) or attach a PO / Quote / Invoice document.');
      return;
    }

    const chosenCostCode = costCodes.find((c) => c.id === costCodeId);
    const nowIso = new Date().toISOString();

    let finalStatus: PurchaseOrderStatus = status;
    if (!isEditing) {
      if (parsedInvoicedGross && status !== 'paid') {
        finalStatus = 'invoiced';
      } else if (approvalCheck.requiresApproval && status !== 'draft') {
        finalStatus = 'pending_approval';
      } else if (status === 'approved' && isExternalPo) {
        finalStatus = 'issued';
      }
    } else if (
      approvalCheck.requiresApproval &&
      (finalStatus === 'approved' || finalStatus === 'issued') &&
      !existingPo?.approvedBy
    ) {
      finalStatus = 'pending_approval';
    }

    const parsedQuote =
      quotedAmount.trim() !== '' && Number.isFinite(Number(quotedAmount))
        ? roundCurrency(Number(quotedAmount))
        : undefined;

    const normalizedAllocations =
      assetCostAllocations.length > 0
        ? recomputeAllocationAmountsFromPercents(assetCostAllocations, totals.grossAmount)
        : undefined;
    const effectivePrimaryAssetId =
      normalizedAllocations?.[0]?.assetId || assetId || undefined;
    const effectivePrimaryAssetCode =
      normalizedAllocations?.[0]?.assetCode || assetCode || undefined;
    const effectiveAdditionalAssetIds =
      normalizedAllocations && normalizedAllocations.length > 1
        ? normalizedAllocations.slice(1).map((a) => a.assetId)
        : existingPo?.additionalAssetIds;

    const computedInvoicedNet =
      parsedInvoicedGross !== undefined
        ? existingPo?.invoicedGrossAmount === parsedInvoicedGross && existingPo?.invoicedNetAmount !== undefined
          ? existingPo.invoicedNetAmount
          : roundCurrency(parsedInvoicedGross / 1.2)
        : undefined;

    const record: PurchaseOrderRecord = {
      ...(existingPo || {}),
      id: draftId,
      orgId: existingPo?.orgId || orgId,
      poNumber: poNumber.trim() || generateNextPoNumber(existingPurchaseOrders),
      isExternalPo,
      externalPoReference: isExternalPo ? externalPoReference.trim() : undefined,
      title: title.trim(),
      description: description.trim() || undefined,
      status: finalStatus,
      sourceType,
      personalJobId: personalJobId || undefined,
      personalJobTitle: personalJobTitle || undefined,
      calloutId: calloutId || undefined,
      calloutRef: calloutRef || undefined,
      reactiveJobId: reactiveJobId || undefined,
      reactiveJobRef: reactiveJobRef || undefined,
      ppmRegimeId: ppmRegimeId || undefined,
      ppmRegimeName: ppmRegimeName || undefined,
      assetId: effectivePrimaryAssetId,
      assetCode: effectivePrimaryAssetCode,
      additionalAssetIds: effectiveAdditionalAssetIds,
      assetCostAllocations: normalizedAllocations,
      building: building || normalizedAllocations?.[0]?.building || undefined,
      contractorId: contractorId || undefined,
      contractorName: contractorName.trim(),
      costCodeId: chosenCostCode?.id || undefined,
      costCodeLabel: chosenCostCode ? `${chosenCostCode.code} - ${chosenCostCode.name}` : existingPo?.costCodeLabel,
      lineItems: effectiveLineItems.map((li) => ({
        ...li,
        description: li.description.trim() || title.trim(),
        quantity: Math.max(0, Number(li.quantity) || 0),
        unitCost: roundCurrency(Math.max(0, Number(li.unitCost) || 0)),
      })),
      netAmount: totals.netAmount,
      vatAmount: totals.vatAmount,
      grossAmount: totals.grossAmount,
      quotedAmount: parsedQuote,
      invoicedNetAmount: computedInvoicedNet,
      invoicedGrossAmount: parsedInvoicedGross,
      invoiceNumber: invoiceNumber.trim() || undefined,
      invoiceDate: invoiceDate || undefined,
      poDocumentId: poDocumentId || undefined,
      quoteDocumentId: quoteDocumentId || undefined,
      invoiceDocumentId: invoiceDocumentId || undefined,
      approvalThresholdExceeded: totals.grossAmount > approvalThresholdGbp,
      requestedBy: existingPo?.requestedBy || currentUserName,
      requestedAt: existingPo?.requestedAt || nowIso,
      approvedBy:
        existingPo?.approvedBy ||
        (finalStatus === 'approved' || finalStatus === 'issued' || finalStatus === 'invoiced' || finalStatus === 'paid'
          ? isAdminOrManager || !approvalCheck.requiresApproval
            ? currentUserName
            : undefined
          : undefined),
      approvedAt:
        existingPo?.approvedAt ||
        (finalStatus === 'approved' || finalStatus === 'issued' || finalStatus === 'invoiced' || finalStatus === 'paid'
          ? isAdminOrManager || !approvalCheck.requiresApproval
            ? nowIso
            : undefined
          : undefined),
      rejectedReason: existingPo?.rejectedReason,
      issuedAt:
        existingPo?.issuedAt || (finalStatus === 'issued' || finalStatus === 'invoiced' || finalStatus === 'paid' ? nowIso : undefined),
      paidDate:
        existingPo?.paidDate || (finalStatus === 'paid' ? nowIso.slice(0, 10) : undefined),
      paidAt:
        existingPo?.paidAt || (finalStatus === 'paid' ? nowIso : undefined),
      notes: notes.trim() || undefined,
      updatedAt: nowIso,
    };

    setIsSaving(true);
    try {
      await onSave(record);
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save purchase order.');
    } finally {
      setIsSaving(false);
    }
  };

  const renderUploadSlot = (
    slot: UploadSlotKey,
    label: string,
    hint: string,
    doc: ComplianceDocument | undefined,
    onClear: () => void,
    inputRef: React.RefObject<HTMLInputElement | null>
  ) => {
    const isUploading = uploadingSlot === slot;
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex flex-col justify-between gap-2">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800">{label}</span>
            {doc && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                <FileCheck2 className="w-3 h-3" /> Attached
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">{hint}</p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept=".pdf,image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0] || null;
            void handleSlotFileUpload(slot, file);
            e.target.value = '';
          }}
        />

        {doc ? (
          <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-2.5 py-2">
            <div className="min-w-0 flex items-center gap-2">
              <FileText className="w-4 h-4 text-teal-600 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-800 truncate">{doc.fileName}</p>
                <p className="text-[10px] text-slate-400">{formatFileSize(doc.fileSizeBytes)}</p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {doc.downloadUrl && (
                <a
                  href={doc.downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-md"
                  title="Open uploaded file"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={isUploading}
                className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100"
              >
                Replace
              </button>
              <button
                type="button"
                onClick={onClear}
                className="p-1 text-slate-400 hover:text-rose-600 rounded"
                title="Unlink document from PO"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={isUploading}
            onClick={() => inputRef.current?.click()}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-slate-300 bg-white hover:border-teal-400 hover:bg-teal-50/40 text-xs font-semibold text-slate-700 transition-colors disabled:opacity-60"
          >
            {isUploading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
                Uploading to Vault...
              </>
            ) : (
              <>
                <UploadCloud className="w-3.5 h-3.5 text-teal-600" />
                Upload PDF / Image
              </>
            )}
          </button>
        )}
      </div>
    );
  };

  const relatedQuotesForPo = useMemo(() => {
    if (!existingPo) return [];
    const directQuote = existingPo.quoteId
      ? quotes.find((q) => q.id === existingPo.quoteId)
      : undefined;
    if (directQuote?.rfqGroupId) {
      return quotes.filter(
        (q) => q.rfqGroupId === directQuote.rfqGroupId && q.status !== 'superseded'
      );
    }
    return quotes.filter(
      (q) =>
        q.status !== 'superseded' &&
        (q.id === existingPo.quoteId ||
          q.linkedPoId === existingPo.id ||
          (existingPo.calloutId && q.calloutId === existingPo.calloutId) ||
          (existingPo.reactiveJobId && q.reactiveJobId === existingPo.reactiveJobId) ||
          (existingPo.ppmRegimeId && q.ppmRegimeId === existingPo.ppmRegimeId))
    );
  }, [existingPo, quotes]);

  const poTraceabilityNodes: TraceabilityNode[] = useMemo(() => {
    if (!existingPo) return [];
    const primaryAsset = connectedPo.assets[0]?.asset;
    const linkedCallout = connectedPo.callouts[0]?.callout;
    const linkedReactive = connectedPo.reactiveJobs[0]?.job;
    const linkedPpm = connectedPo.ppms[0]?.ppm;

    const workNode: TraceabilityNode = linkedCallout
      ? {
          slot: 'work',
          title: 'Call-Out',
          entityType: 'callout',
          entityId: linkedCallout.id,
          label: linkedCallout.referenceNumber,
          sublabel: linkedCallout.status,
        }
      : linkedReactive
      ? {
          slot: 'work',
          title: 'Breakdown',
          entityType: 'reactive',
          entityId: linkedReactive.id,
          label: linkedReactive.referenceNumber,
          sublabel: linkedReactive.status,
        }
      : linkedPpm
      ? {
          slot: 'work',
          title: 'PPM Schedule',
          entityType: 'ppm',
          entityId: linkedPpm.id,
          label: linkedPpm.regimeName,
          sublabel: linkedPpm.frequency,
        }
      : {
          slot: 'work',
          title: 'Breakdown / PPM',
          entityType: 'callout',
          missingLabel: 'Link Job / PPM',
          onLinkMissing: canLinkRecords ? () => setLinkTargetRequest('callout') : undefined,
        };

    const primaryLinkedQuote =
      (existingPo.quoteId ? quotes.find((q) => q.id === existingPo.quoteId) : undefined) ||
      relatedQuotesForPo[0];
    const quoteCount = relatedQuotesForPo.length || (existingPo.quoteNumber ? 1 : 0);
    const rfqGroupId = primaryLinkedQuote?.rfqGroupId;
    const poStatusLabel =
      PURCHASE_ORDER_STATUS_META[existingPo.status]?.label || existingPo.status;

    const quotesNode: TraceabilityNode =
      quoteCount > 0
        ? {
            slot: 'quotes',
            title: 'Quotes',
            entityType: 'po',
            label: `${quoteCount} ${quoteCount === 1 ? 'Quote' : 'Quotes'}`,
            sublabel: existingPo.quoteNumber
              ? `${existingPo.quoteNumber}${existingPo.quoteVersion ? ` v${existingPo.quoteVersion}` : ''}`
              : rfqGroupId || undefined,
            onClick:
              rfqGroupId && relatedQuotesForPo.length >= 2 && onCompareRfqGroup
                ? () => {
                    onClose();
                    onCompareRfqGroup(rfqGroupId);
                  }
                : primaryLinkedQuote && onOpenQuote
                ? () => {
                    onClose();
                    onOpenQuote(primaryLinkedQuote);
                  }
                : undefined,
          }
        : {
            slot: 'quotes',
            title: 'Quotes',
            entityType: 'po',
            label: '0 Quotes',
            sublabel: 'Direct PO',
          };

    const primaryDoc =
      (existingPo.invoiceDocumentId
        ? documents.find((d) => d.id === existingPo.invoiceDocumentId)
        : undefined) || connectedPo.documents[0]?.document;
    const invoiceOrCertNode: TraceabilityNode = primaryDoc
      ? {
          slot: primaryDoc.category === 'invoice' ? 'invoice' : 'certificate',
          title: primaryDoc.category === 'invoice' ? 'Invoice' : 'Cert / Vault',
          entityType: 'document',
          entityId: primaryDoc.id,
          label: primaryDoc.title || primaryDoc.fileName,
          sublabel: existingPo.invoiceNumber || (primaryDoc.verifiedAt ? 'Verified' : undefined),
          statusDot: primaryDoc.verifiedAt ? 'ok' : 'neutral',
          hoverSummary: `${primaryDoc.title || primaryDoc.fileName} (${primaryDoc.category.replace(/_/g, ' ')})`,
        }
      : {
          slot: 'certificate',
          title: 'Invoice / Cert',
          entityType: 'document',
          label: existingPo.invoiceNumber || undefined,
          sublabel: existingPo.invoicedAmount ? formatGbp(existingPo.invoicedAmount) : undefined,
        };

    return [
      {
        slot: 'asset',
        title: 'Asset',
        entityType: 'asset',
        entityId: primaryAsset?.id,
        label: primaryAsset?.assetCode,
        sublabel: primaryAsset?.building,
        missingLabel: 'Link Asset',
        onLinkMissing: canLinkRecords ? () => setLinkTargetRequest('asset') : undefined,
      },
      workNode,
      quotesNode,
      {
        slot: 'po',
        title: 'Purchase Order',
        entityType: 'po',
        entityId: existingPo.id,
        label: existingPo.poNumber,
        sublabel: poStatusLabel,
        isCurrent: true,
      },
      invoiceOrCertNode,
    ];
  }, [
    existingPo,
    connectedPo,
    canLinkRecords,
    quotes,
    relatedQuotesForPo,
    documents,
    onCompareRfqGroup,
    onOpenQuote,
    onClose,
  ]);

  const threeWayPreview = useMemo(
    () =>
      computeThreeWayCommercialVariance({
        quotedGross:
          Number(quotedAmount) > 0
            ? Number(quotedAmount)
            : existingPo?.quotedAmount ?? existingPo?.acceptedQuoteSnapshot?.grossAmount,
        poGross: existingPo?.grossAmount ?? 0,
        invoicedGross:
          Number(invoicedGrossAmount) > 0
            ? Number(invoicedGrossAmount)
            : existingPo?.invoicedGrossAmount,
      }),
    [quotedAmount, invoicedGrossAmount, existingPo]
  );

  return (
    <SlideOverDrawer
      isOpen={isOpen}
      onClose={onClose}
      size="2xl"
      zIndexClass="z-[60]"
      ariaLabel={isEditing ? `Edit Purchase Order ${poNumber}` : 'Create Purchase Order or Upload Job Costing'}
    >
      <div className="flex flex-col h-full bg-[#F8F9FA]">
        {/* Breadcrumb Stack Bar */}
        {drawerStack.length > 1 && onStackBack && onStackJumpTo && onStackCloseAll && (
          <DrawerBreadcrumbBar
            stack={drawerStack}
            onBack={onStackBack}
            onJumpTo={onStackJumpTo}
            onCloseAll={onStackCloseAll}
          />
        )}

        {/* Header (Minimalist High-Contrast Light Mode) */}
        <div className="bg-white border-b border-[#E5E7EB] px-6 py-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] flex items-center justify-center shrink-0">
              <Receipt className="w-4 h-4 text-[#111827]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#111827] truncate">
                {isEditing ? `${poNumber} — ${title || 'Purchase Order'}` : 'New Purchase Order / Job Costing'}
              </h2>
              <p className="text-xs text-[#6B7280] truncate">
                Raise an Estates PO or reconcile contractor quotes, budgets &amp; final invoices
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {isEditing && existingPo && onOpenConnectionMap && (
              <button
                type="button"
                id="po-open-connection-map-btn"
                onClick={() => onOpenConnectionMap('po', existingPo.id, existingPo.poNumber)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                title="Open interactive Visual Connection Map for this PO"
              >
                <Network className="w-3.5 h-3.5" />
                <span>Visual Map</span>
              </button>
            )}
            {/* Inline Customer Visibility Toggle */}
            <button
              type="button"
              id="po-drawer-client-view-toggle"
              onClick={() => setShowClientFacingView((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                showClientFacingView
                  ? 'bg-[#111827] text-white border-[#111827]'
                  : 'bg-white text-[#111827] border-[#E5E7EB] hover:bg-[#F3F4F6]'
              }`}
              title="Toggle client-facing PO view (hides internal notes, supplier margins & masked labour rates)"
            >
              {showClientFacingView ? (
                <EyeOff className="w-3.5 h-3.5" />
              ) : (
                <Eye className="w-3.5 h-3.5 text-[#6B7280]" />
              )}
              <span>
                {showClientFacingView
                  ? 'Client-Facing View (Margins Hidden)'
                  : 'Show Client-Facing View'}
              </span>
            </button>
            {isEditing && existingPo && onDownloadPoPdf && (
              <button
                type="button"
                onClick={() => onDownloadPoPdf(existingPo)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#F3F4F6] border border-[#E5E7EB] text-xs font-semibold text-[#111827] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#6B7280]" />
                PO PDF
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-lg transition-colors cursor-pointer"
              aria-label="Close drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Form / Client-Facing View Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Horizontal Lifecycle Chain: Asset -> Breakdown / PPM -> Quotes (count) -> PO (status) */}
          {isEditing && existingPo && relationalDataset && (
            <div className="space-y-4">
              <LifecycleTraceabilityStrip
                nodes={poTraceabilityNodes}
                onNavigate={onNavigateEntity}
              />
              {!showClientFacingView && (
                <MultiAssetCostAllocationCard
                  assets={assets}
                  allocations={assetCostAllocations}
                  grossAmountGbp={totals.grossAmount || existingPo.grossAmount || 0}
                  onChange={(next) => {
                    setAssetCostAllocations(next);
                    if (next[0]) {
                      setAssetId(next[0].assetId);
                      setAssetCode(next[0].assetCode);
                      if (next[0].building) setBuilding(next[0].building);
                    }
                  }}
                  onInspectAsset={
                    onNavigateEntity
                      ? (aid, code) => onNavigateEntity('asset', aid, code)
                      : undefined
                  }
                />
              )}
              {!showClientFacingView && (
                <ConnectedRecordsPanel
                  entityType="po"
                  entityId={existingPo.id}
                  dataset={relationalDataset}
                  tenantId={orgId}
                  canLinkRecords={canLinkRecords}
                  onNavigate={onNavigateEntity}
                  onOpenConnectionMap={onOpenConnectionMap}
                  onLinkRecord={onLinkRecord}
                  onUnlinkRecord={onUnlinkRecord}
                  initialLinkTargetType={linkTargetRequest}
                  onClearInitialLinkTarget={() => setLinkTargetRequest(null)}
                />
              )}
            </div>
          )}

          {!isEditing && !showClientFacingView && (
            <MultiAssetCostAllocationCard
              assets={assets}
              allocations={assetCostAllocations}
              grossAmountGbp={totals.grossAmount}
              onChange={(next) => {
                setAssetCostAllocations(next);
                if (next[0]) {
                  setAssetId(next[0].assetId);
                  setAssetCode(next[0].assetCode);
                  if (next[0].building) setBuilding(next[0].building);
                }
              }}
              onInspectAsset={
                onNavigateEntity
                  ? (aid, code) => onNavigateEntity('asset', aid, code)
                  : undefined
              }
            />
          )}

          {showClientFacingView && (
            <section className="rounded-xl bg-white border border-[#E5E7EB] p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                    Client-Facing Commercial Summary · Internal Margins &amp; Notes Hidden
                  </div>
                  <h3 className="text-base font-bold text-[#111827] mt-1">
                    {poNumber} — {title || 'Purchase Order'}
                  </h3>
                  <p className="text-xs text-[#6B7280]">
                    {contractorName || 'Assigned Contractor'}
                    {building ? ` · ${building}` : ''}
                    {existingPo?.quoteNumber ? ` · Snapshot from ${existingPo.quoteNumber} v${existingPo.quoteVersion || 1}` : ''}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-bold uppercase text-[#6B7280]">
                    Client PO Total (inc. VAT)
                  </div>
                  <div className="text-xl font-extrabold font-mono text-[#111827]">
                    {formatGbp(existingPo?.clientGrossAmount ?? existingPo?.grossAmount ?? 0)}
                  </div>
                  <div className="text-[11px] text-[#6B7280]">
                    Status: <strong className="text-[#111827]">{PURCHASE_ORDER_STATUS_META[status]?.label || status}</strong>
                  </div>
                </div>
              </div>

              {/* 3-Way Quoted vs. PO vs. Invoiced Summary Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] px-3 py-2">
                  <div className="text-[10px] font-bold uppercase text-[#6B7280]">Quoted</div>
                  <div className="text-sm font-extrabold font-mono text-[#111827] mt-0.5">
                    {threeWayPreview.quotedGross !== null ? formatGbp(threeWayPreview.quotedGross) : '—'}
                  </div>
                </div>
                <div className="rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] px-3 py-2">
                  <div className="text-[10px] font-bold uppercase text-[#6B7280]">Purchase Order</div>
                  <div className="text-sm font-extrabold font-mono text-[#111827] mt-0.5">
                    {formatGbp(existingPo?.clientGrossAmount ?? existingPo?.grossAmount ?? 0)}
                  </div>
                </div>
                <div
                  className={`rounded-lg border px-3 py-2 ${
                    threeWayPreview.severity === 'critical'
                      ? 'bg-rose-50 border-rose-200'
                      : threeWayPreview.severity === 'warning'
                      ? 'bg-amber-50 border-amber-200'
                      : 'bg-[#F8F9FA] border-[#E5E7EB]'
                  }`}
                >
                  <div className="text-[10px] font-bold uppercase text-[#6B7280]">Invoiced</div>
                  <div className="text-sm font-extrabold font-mono text-[#111827] mt-0.5">
                    {threeWayPreview.invoicedGross !== null ? formatGbp(threeWayPreview.invoicedGross) : 'Pending'}
                  </div>
                  <div className="text-[10px] text-[#6B7280]">{threeWayPreview.summaryLabel}</div>
                </div>
              </div>

              {lineItems.filter((li) => li.description.trim()).length > 0 && (
                <div className="overflow-x-auto border border-[#E5E7EB] rounded-lg">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#F8F9FA] border-b border-[#E5E7EB] text-[#6B7280]">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Line Item</th>
                        <th className="px-3 py-2 font-semibold">Category</th>
                        <th className="px-3 py-2 font-semibold text-right">Qty / Rate</th>
                        <th className="px-3 py-2 font-semibold text-right">Client Net</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {lineItems
                        .filter((li) => li.description.trim())
                        .map((li) => {
                          const clientUnit =
                            typeof li.clientUnitPrice === 'number'
                              ? li.clientUnitPrice
                              : roundCurrency(
                                  li.unitCost * (1 + (resolvedVisibility.defaultClientMarkupPct || 0) / 100)
                                );
                          const hideRate =
                            li.category === 'labour' && !resolvedVisibility.showLabourRateBreakdown;
                          return (
                            <tr key={li.id}>
                              <td className="px-3 py-2 font-medium text-[#111827]">{li.description}</td>
                              <td className="px-3 py-2 text-[#6B7280]">
                                {COST_LINE_CATEGORY_LABELS[li.category]}
                              </td>
                              <td className="px-3 py-2 text-right font-mono text-[#6B7280]">
                                {hideRate ? 'Consolidated' : `${li.quantity} × ${formatGbp(clientUnit)}`}
                              </td>
                              <td className="px-3 py-2 text-right font-mono font-bold text-[#111827]">
                                {formatGbp(roundCurrency(li.quantity * clientUnit))}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="text-[11px] text-[#6B7280]">
                Internal finance notes, supplier cost margins, and restricted labour breakdowns are hidden in Client-Facing View. Switch the toggle above to return to full Estates editing.
              </div>
            </section>
          )}

          {!showClientFacingView && formError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
              {formError}
            </div>
          )}

          {!showClientFacingView && (
          <div className="space-y-6">

          {/* PO Mode Switcher */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setIsExternalPo(false)}
              className={`p-3 rounded-xl border text-left transition-all ${
                !isExternalPo
                  ? 'border-teal-500 bg-teal-50/70 ring-1 ring-teal-500/30'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">In-App Estates PO</span>
                <span className="text-[11px] font-mono font-bold text-teal-700 bg-white px-2 py-0.5 rounded border border-teal-200">
                  {poNumber}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Auto-numbered PO with branded PDF export & approval sign-off
              </p>
            </button>

            <button
              type="button"
              onClick={() => setIsExternalPo(true)}
              className={`p-3 rounded-xl border text-left transition-all ${
                isExternalPo
                  ? 'border-blue-500 bg-blue-50/70 ring-1 ring-blue-500/30'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">External Finance PO</span>
                <span className="text-[10px] font-bold text-blue-700 bg-white px-2 py-0.5 rounded border border-blue-200">
                  Upload PDF
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Enter PO ref from Sage / Xero / Finance team & upload the PO document
              </p>
            </button>
          </div>

          {/* Reference & Status Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                CAFM Tracking Ref
              </label>
              <input
                type="text"
                value={poNumber}
                onChange={(e) => setPoNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono font-semibold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                placeholder="PO-2026-0001"
              />
            </div>

            {isExternalPo ? (
              <div>
                <label className="block text-xs font-bold text-blue-800 mb-1">
                  External Finance PO Ref *
                </label>
                <input
                  type="text"
                  value={externalPoReference}
                  onChange={(e) => setExternalPoReference(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono font-semibold border border-blue-300 bg-blue-50/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g. FIN-88412"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Work Stream
                </label>
                <select
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value as PurchaseOrderSourceType)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  <option value="callout">Contractor Callout</option>
                  <option value="reactive">Reactive Breakdown</option>
                  <option value="ppm">Planned PPM / Compliance</option>
                  <option value="asset">Asset Lifecycle / Remedial</option>
                  <option value="general">General Estates Works</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PurchaseOrderStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                {(Object.keys(PURCHASE_ORDER_STATUS_META) as PurchaseOrderStatus[]).map((s) => (
                  <option key={s} value={s}>
                    {PURCHASE_ORDER_STATUS_META[s].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Scope & Linked Ticket Badges */}
          <div className="space-y-3">
            {(calloutRef || reactiveJobRef) && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {calloutRef && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                    Linked Callout: {calloutRef}
                  </span>
                )}
                {reactiveJobRef && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200 font-semibold">
                    Linked Reactive Job: {reactiveJobRef}
                  </span>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Job / Purchase Order Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                placeholder="e.g. Emergency Burner PCB Replacement — Main Plantroom Boiler 1"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Scope of Works / Delivery Instructions
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                placeholder="Specify access hours, RAMS requirements, or parts included..."
              />
            </div>
          </div>

          {/* Supplier, Cost Code, Asset & Building */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Contractor / Supplier *
              </label>
              <select
                value={contractorId}
                onChange={(e) => handleContractorSelect(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 mb-1.5"
              >
                <option value="">-- Select from Contractor Directory (or type below) --</option>
                {contractors.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName}
                    {c.tradeCategory ? ` (${c.tradeCategory})` : ''}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={contractorName}
                onChange={(e) => {
                  setContractorName(e.target.value);
                  if (contractorId) {
                    const match = contractors.find((c) => c.id === contractorId);
                    if (match && match.companyName !== e.target.value) setContractorId('');
                  }
                }}
                className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                placeholder="Supplier company name"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Budget Cost Code
              </label>
              <select
                value={costCodeId}
                onChange={(e) => setCostCodeId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="">-- Unallocated --</option>
                {costCodes.map((cc) => (
                  <option key={cc.id} value={cc.id}>
                    {cc.code} — {cc.name} (Budget: {formatGbp(cc.annualBudget)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Linked Asset (for Asset TCO)
              </label>
              <select
                value={assetId}
                onChange={(e) => handleAssetSelect(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="">-- General / No Single Asset --</option>
                {assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.assetCode} — {a.assetDescription} ({a.building})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                Building / Site
              </label>
              <select
                value={building}
                onChange={(e) => setBuilding(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="">Estate-Wide / Multiple</option>
                {buildings.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Cost Breakdown Section */}
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PoundSterling className="w-4 h-4 text-teal-600" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  PO Costing & UK VAT
                </span>
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setEntryMode('lump_sum')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                    entryMode === 'lump_sum'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Quick Lump Sum
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (entryMode === 'lump_sum' && lineItems.length === 1 && !lineItems[0].description) {
                      setLineItems([
                        {
                          ...lineItems[0],
                          description: title.trim() || 'Works / Services',
                          category: lumpSumCategory,
                          unitCost: Number(lumpSumNet) || 0,
                          vatRate: lumpSumVatRate,
                        },
                      ]);
                    }
                    setEntryMode('itemised');
                  }}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                    entryMode === 'itemised'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Detailed Line Items
                </button>
              </div>
            </div>

            <div className="p-4 space-y-3">
              {entryMode === 'lump_sum' ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Net Amount (£ ex VAT)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={lumpSumNet}
                      onChange={(e) => setLumpSumNet(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-semibold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                      placeholder="0.00"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      UK VAT Rate
                    </label>
                    <select
                      value={lumpSumVatRate}
                      onChange={(e) => setLumpSumVatRate(Number(e.target.value) as VatRate)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                    >
                      {VAT_RATE_OPTIONS.map((rate) => (
                        <option key={rate} value={rate}>
                          {rate}% {rate === 20 ? '(Standard UK)' : rate === 5 ? '(Reduced)' : '(Zero / Exempt)'}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Cost Category
                    </label>
                    <select
                      value={lumpSumCategory}
                      onChange={(e) => setLumpSumCategory(e.target.value as CostLineCategory)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                    >
                      {(Object.keys(COST_LINE_CATEGORY_LABELS) as CostLineCategory[]).map((cat) => (
                        <option key={cat} value={cat}>
                          {COST_LINE_CATEGORY_LABELS[cat]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {lineItems.map((item, idx) => (
                    <div
                      key={item.id}
                      className="grid grid-cols-12 gap-2 items-end bg-slate-50/70 p-2.5 rounded-lg border border-slate-200"
                    >
                      <div className="col-span-12 sm:col-span-4">
                        {idx === 0 && (
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                            Description
                          </label>
                        )}
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) => updateLineItem(item.id, { description: e.target.value })}
                          placeholder="e.g. Engineer labour (4 hrs)"
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                        />
                      </div>
                      <div className="col-span-6 sm:col-span-3">
                        {idx === 0 && (
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                            Category
                          </label>
                        )}
                        <select
                          value={item.category}
                          onChange={(e) =>
                            updateLineItem(item.id, {
                              category: e.target.value as CostLineCategory,
                            })
                          }
                          className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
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
                      <div className="col-span-2 sm:col-span-1">
                        {idx === 0 && (
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                            Qty
                          </label>
                        )}
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={item.quantity}
                          onChange={(e) =>
                            updateLineItem(item.id, { quantity: Number(e.target.value) || 0 })
                          }
                          className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                        />
                      </div>
                      <div className="col-span-4 sm:col-span-2">
                        {idx === 0 && (
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                            Unit £
                          </label>
                        )}
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.unitCost}
                          onChange={(e) =>
                            updateLineItem(item.id, { unitCost: Number(e.target.value) || 0 })
                          }
                          className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                        />
                      </div>
                      <div className="col-span-9 sm:col-span-1">
                        {idx === 0 && (
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                            VAT
                          </label>
                        )}
                        <select
                          value={item.vatRate}
                          onChange={(e) =>
                            updateLineItem(item.id, {
                              vatRate: Number(e.target.value) as VatRate,
                            })
                          }
                          className="w-full px-1.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                        >
                          {VAT_RATE_OPTIONS.map((rate) => (
                            <option key={rate} value={rate}>
                              {rate}%
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-3 sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => removeLineItem(item.id)}
                          disabled={lineItems.length <= 1}
                          className="p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-30 rounded-md"
                          title="Remove line item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => setLineItems((prev) => [...prev, createEmptyLineItem()])}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800 px-2.5 py-1.5 rounded-lg hover:bg-teal-50 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Cost Line (Labour, Parts, Plant Hire…)
                  </button>
                </div>
              )}

              {/* Totals Strip */}
              <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-100">
                <div className="bg-slate-50 rounded-lg px-3 py-2">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Net Total</div>
                  <div className="text-sm font-bold text-slate-800">{formatGbp(totals.netAmount)}</div>
                </div>
                <div className="bg-slate-50 rounded-lg px-3 py-2">
                  <div className="text-[10px] font-bold uppercase text-slate-400">UK VAT</div>
                  <div className="text-sm font-bold text-slate-800">{formatGbp(totals.vatAmount)}</div>
                </div>
                <div className="bg-slate-900 rounded-lg px-3 py-2 text-white">
                  <div className="text-[10px] font-bold uppercase text-teal-300">PO Gross Total</div>
                  <div className="text-sm font-extrabold">{formatGbp(totals.grossAmount)}</div>
                </div>
              </div>

              {/* Delegated Approval Threshold Indicator */}
              {totals.grossAmount > approvalThresholdGbp && (
                <div
                  className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${
                    approvalCheck.requiresApproval
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-teal-50 border-teal-200 text-teal-900'
                  }`}
                >
                  <ShieldAlert
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      approvalCheck.requiresApproval ? 'text-amber-600' : 'text-teal-600'
                    }`}
                  />
                  <div>
                    <span className="font-bold">
                      Exceeds {formatGbp(approvalThresholdGbp)} delegated spend limit.
                    </span>{' '}
                    {approvalCheck.requiresApproval
                      ? 'This PO will automatically submit as Pending Approval until signed off by a Manager or Company Admin.'
                      : 'As an Admin / Manager, you have delegated authority to approve this PO directly.'}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3-Way Match: Quote -> PO -> Final Invoice */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Quote → PO → Final Invoice (3-Way Match)
              </h3>
              {liveVariance.hasInvoice && (
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                    liveVariance.status === 'over_critical'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : liveVariance.status === 'over_warning'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : liveVariance.status === 'under_budget'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-teal-50 text-teal-700 border-teal-200'
                  }`}
                >
                  {liveVariance.status === 'over_critical' || liveVariance.status === 'over_warning' ? (
                    <AlertTriangle className="w-3 h-3" />
                  ) : (
                    <CheckCircle2 className="w-3 h-3" />
                  )}
                  {liveVariance.varianceAmount === 0
                    ? 'Exact Match'
                    : `${liveVariance.varianceAmount > 0 ? '+' : ''}${formatGbp(
                        liveVariance.varianceAmount
                      )} (${liveVariance.variancePct > 0 ? '+' : ''}${liveVariance.variancePct}%)`}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Quoted Gross (£)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={quotedAmount}
                  onChange={(e) => setQuotedAmount(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Final Invoiced Gross (£)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={invoicedGrossAmount}
                  onChange={(e) => setInvoicedGrossAmount(e.target.value)}
                  placeholder="When received"
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Supplier Invoice #
                </label>
                <input
                  type="text"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  placeholder="e.g. INV-40219"
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Invoice Date
                </label>
                <input
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>

          {/* Attached Commercial Documents (Direct Vault Sync) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Commercial Documents (Synced to Document Vault)
              </h3>
              <span className="text-[11px] text-slate-400">PDF up to 15 MB · JPG/PNG up to 5 MB</span>
            </div>

            {uploadError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {uploadError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {renderUploadSlot(
                'po',
                'Purchase Order PDF',
                isExternalPo ? 'Upload Finance-issued PO PDF' : 'Optional signed PO copy',
                poDoc,
                () => setPoDocumentId(''),
                poFileInputRef
              )}
              {renderUploadSlot(
                'quote',
                'Contractor Quote / Costing',
                'Upload supplier estimate or job costing sheet',
                quoteDoc,
                () => setQuoteDocumentId(''),
                quoteFileInputRef
              )}
              {renderUploadSlot(
                'invoice',
                'Final Invoice / Account',
                'Upload final invoice for 3-way reconciliation',
                invoiceDoc,
                () => setInvoiceDocumentId(''),
                invoiceFileInputRef
              )}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-bold text-[#111827] mb-1">
              Internal Finance / Audit Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E5E7EB] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#111827]/20"
              placeholder="Any variance justification, warranty notes, or Sage/Xero posting comments..."
            />
          </div>
          </div>
          )}
        </form>

        {/* Footer */}
        <div className="px-6 py-4 bg-white border-t border-[#E5E7EB] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-[#6B7280] hover:text-[#111827] rounded-lg border border-[#E5E7EB] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
          >
            {showClientFacingView ? 'Close' : 'Cancel'}
          </button>
          {!showClientFacingView && (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSaving || uploadingSlot !== null}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#111827] hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              {isSaving ? (
                <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Saving...
              </>
            ) : isEditing ? (
              'Save Purchase Order Changes'
            ) : approvalCheck.requiresApproval ? (
              'Submit PO for Approval'
            ) : (
              'Save Purchase Order'
            )}
            </button>
          )}
        </div>
      </div>
    </SlideOverDrawer>
  );
};
