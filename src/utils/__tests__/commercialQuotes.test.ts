import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type {
  ComplianceDocument,
  ContractorQuote,
  ContractorSupplier,
  QuoteLineItem,
} from '../../types';
import {
  buildConvertedPurchaseOrderFromQuote,
  buildCustomerCommercialCsv,
  buildQuoteComparisonMatrix,
  calculateQuoteTotals,
  computeThreeWayCommercialVariance,
  createDefaultCommercialVisibilitySettings,
  createNextQuoteVersion,
  evaluateContractorComplianceWarnings,
  evaluateQuoteValidity,
  generateNextQuoteNumber,
  isQuoteLockedForEdits,
  projectQuoteForCustomerView,
} from '../commercialQuotes';

function makeBaseQuote(overrides: Partial<ContractorQuote> = {}): ContractorQuote {
  const lineItems: QuoteLineItem[] = overrides.lineItems || [
    {
      id: 'li-parts',
      description: 'OEM Commercial Burner Control PCB',
      category: 'parts',
      consumableId: 'SKU-BLR-PCB-500',
      quantity: 1,
      unitCost: 1000,
      vatRate: 20,
    },
    {
      id: 'li-labour',
      description: 'Gas Safe Engineer Labour (5 hrs)',
      category: 'labour',
      quantity: 5,
      unitCost: 100,
      vatRate: 20,
    },
  ];
  const totals = calculateQuoteTotals(lineItems, overrides.retentionPercent || 0, 10);
  return {
    id: 'QT-TEST-1',
    orgId: 'tenant-alpha',
    quoteNumber: 'QT-2026-0001',
    quoteGroupId: 'QG-1',
    version: 1,
    rfqGroupId: 'RFQ-2026-01',
    title: 'Boiler Control PCB Replacement',
    scopeSummary: 'Supply, fit, and commission burner control module.',
    internalNotes: 'Negotiated 5% supplier trade discount — internal only.',
    status: 'submitted',
    sourceType: 'asset',
    contractorId: 'con-1',
    contractorName: 'Apex HVAC Ltd',
    assetId: 'asset-blr-1',
    assetCode: 'BLR-01',
    building: 'London House',
    lineItems,
    netAmount: totals.netAmount,
    vatAmount: totals.vatAmount,
    retentionPercent: overrides.retentionPercent,
    retentionAmount: totals.retentionAmount > 0 ? totals.retentionAmount : undefined,
    grossAmount: totals.grossAmount,
    clientNetAmount: totals.clientNetAmount,
    clientVatAmount: totals.clientVatAmount,
    clientGrossAmount: totals.clientGrossAmount,
    validUntil: '2026-12-31',
    submittedBy: 'Liam Walsh',
    submittedAt: '2026-06-01T09:00:00.000Z',
    updatedAt: '2026-06-01T09:00:00.000Z',
    ...overrides,
  };
}

describe('commercialQuotes pure engine', () => {
  it('calculates supplier net/VAT/retention, client totals, margin, and category split accurately', () => {
    const lines: QuoteLineItem[] = [
      { id: '1', description: 'Labour', category: 'labour', quantity: 4, unitCost: 100, vatRate: 20 },
      { id: '2', description: 'PCB', category: 'parts', consumableId: 'SKU-1', quantity: 1, unitCost: 600, vatRate: 20 },
    ];
    const totals = calculateQuoteTotals(lines, 5, 10);
    assert.equal(totals.netAmount, 1000);
    assert.equal(totals.vatAmount, 200);
    assert.equal(totals.retentionAmount, 50); // 5% of net £1,000
    assert.equal(totals.grossAmount, 1150); // 1000 + 200 - 50
    assert.equal(totals.clientNetAmount, 1100); // +10% markup
    assert.equal(totals.clientVatAmount, 220);
    assert.equal(totals.clientGrossAmount, 1265); // 1100 + 220 - 55 (5% client retention)
    assert.equal(totals.marginAmount, 100);
    assert.equal(totals.byCategory.labour, 400);
    assert.equal(totals.byCategory.parts, 600);
  });

  it('computes 3-way Quoted vs. PO vs. Invoiced variance and flags critical overruns', () => {
    const exact = computeThreeWayCommercialVariance({
      quotedGross: 888,
      poGross: 888,
      invoicedGross: 888,
    });
    assert.equal(exact.severity, 'ok');
    assert.equal(exact.quoteToInvoiceDiff, 0);

    const critical = computeThreeWayCommercialVariance({
      quotedGross: 888,
      poGross: 888,
      invoicedGross: 1044,
    });
    assert.equal(critical.severity, 'critical');
    assert.equal(critical.poToInvoiceDiff, 156);
    assert.equal(critical.poToInvoicePct, 17.6);
  });

  it('creates v2 revision and locks v1 as superseded', () => {
    const v1 = makeBaseQuote({ id: 'QT-1-V1', version: 1, status: 'revision_requested' });
    const { nextRevision, supersededPrevious } = createNextQuoteVersion({
      previousQuote: v1,
      nextLineItems: [
        { id: 'li-1', description: 'Revised Labour', category: 'labour', quantity: 4, unitCost: 90, vatRate: 20 },
      ],
      retentionPercent: 0,
      defaultClientMarkupPct: 10,
      validUntil: '2027-01-15',
      submittedBy: 'Liam Walsh',
    });

    assert.equal(nextRevision.version, 2);
    assert.equal(nextRevision.quoteNumber, v1.quoteNumber);
    assert.equal(nextRevision.quoteGroupId, v1.quoteGroupId);
    assert.equal(nextRevision.status, 'submitted');
    assert.equal(supersededPrevious.status, 'superseded');
    assert.equal(supersededPrevious.supersededByQuoteId, nextRevision.id);
    assert.ok(supersededPrevious.lockedAt);
    assert.equal(isQuoteLockedForEdits(supersededPrevious), true);
  });

  it('converts an accepted quote to a PO with immutable snapshot and locks competing RFQ bids', () => {
    const bidA = makeBaseQuote({
      id: 'QT-BID-A',
      quoteNumber: 'QT-2026-0001',
      rfqGroupId: 'RFQ-BOILER-1',
      contractorName: 'Apex HVAC Ltd',
    });
    const bidB = makeBaseQuote({
      id: 'QT-BID-B',
      quoteNumber: 'QT-2026-0002',
      quoteGroupId: 'QG-2',
      rfqGroupId: 'RFQ-BOILER-1',
      contractorName: 'Thermatech Ltd',
    });

    const { purchaseOrder, updatedQuote, supersededSiblings } =
      buildConvertedPurchaseOrderFromQuote({
        quote: bidA,
        siblingQuotes: [bidA, bidB],
        poNumber: 'PO-2026-0010',
        requestedBy: 'Marcus Reid',
        approvalThresholdGbp: 1000,
        autoApprove: true,
      });

    assert.equal(purchaseOrder.poNumber, 'PO-2026-0010');
    assert.equal(purchaseOrder.quoteId, bidA.id);
    assert.equal(purchaseOrder.quoteNumber, 'QT-2026-0001');
    assert.equal(purchaseOrder.quoteVersion, 1);
    assert.ok(purchaseOrder.acceptedQuoteSnapshot);
    assert.equal(purchaseOrder.acceptedQuoteSnapshot?.grossAmount, bidA.grossAmount);
    assert.equal(purchaseOrder.acceptedQuoteSnapshot?.lineItems.length, bidA.lineItems.length);
    assert.equal(updatedQuote.status, 'converted_to_po');
    assert.equal(updatedQuote.linkedPoId, purchaseOrder.id);
    assert.ok(updatedQuote.lockedAt);
    assert.equal(supersededSiblings.length, 1);
    assert.equal(supersededSiblings[0].id, bidB.id);
    assert.equal(supersededSiblings[0].status, 'rejected');
    assert.ok(supersededSiblings[0].lockedAt);
  });

  it('builds a side-by-side multi-bid comparison matrix sorted by gross with delta vs lowest', () => {
    const lowerBid = makeBaseQuote({
      id: 'QT-LOW',
      quoteNumber: 'QT-2026-0010',
      quoteGroupId: 'QG-LOW',
      contractorName: 'LowBid Mechanical',
      lineItems: [{ id: 'l1', description: 'Work', category: 'labour', quantity: 1, unitCost: 1000, vatRate: 20 }],
    });
    const higherBid = makeBaseQuote({
      id: 'QT-HIGH',
      quoteNumber: 'QT-2026-0011',
      quoteGroupId: 'QG-HIGH',
      contractorName: 'HighBid Mechanical',
      lineItems: [{ id: 'h1', description: 'Work', category: 'labour', quantity: 1, unitCost: 1250, vatRate: 20 }],
    });

    const matrix = buildQuoteComparisonMatrix([higherBid, lowerBid]);
    assert.equal(matrix.length, 2);
    assert.equal(matrix[0].quote.id, 'QT-LOW');
    assert.equal(matrix[0].isLowestGross, true);
    assert.equal(matrix[0].deltaFromLowestGbp, 0);
    assert.equal(matrix[1].quote.id, 'QT-HIGH');
    assert.equal(matrix[1].isLowestGross, false);
    assert.equal(matrix[1].deltaFromLowestGbp, 300); // £1500 - £1200
    assert.equal(matrix[1].deltaFromLowestPct, 25);
  });

  it('enforces Customer View visibility controls for internal notes, labour rate breakdown, and supplier cost', () => {
    const quote = makeBaseQuote();
    const strictSettings = {
      ...createDefaultCommercialVisibilitySettings('tenant-alpha'),
      showLabourRateBreakdown: false,
    };
    assert.equal(strictSettings.showInternalNotesToCustomer, false);
    assert.equal(strictSettings.showLabourRateBreakdown, false);
    assert.equal(strictSettings.showSupplierCostVsClientTotal, false);

    const masked = projectQuoteForCustomerView(quote, strictSettings);
    assert.equal(masked.visibleInternalNotes, null);
    assert.equal(masked.supplierGross, null);
    const labourLine = masked.visibleLineItems.find((l) => l.category === 'labour');
    assert.equal(labourLine?.quantity, null);
    assert.equal(labourLine?.unitPrice, null);

    const openSettings = {
      ...strictSettings,
      showInternalNotesToCustomer: true,
      showLabourRateBreakdown: true,
      showSupplierCostVsClientTotal: true,
    };
    const open = projectQuoteForCustomerView(quote, openSettings);
    assert.equal(open.visibleInternalNotes, quote.internalNotes);
    assert.equal(open.supplierGross, quote.grossAmount);
    const openLabour = open.visibleLineItems.find((l) => l.category === 'labour');
    assert.equal(openLabour?.quantity, 5);
    assert.ok((openLabour?.unitPrice || 0) > 0);
  });

  it('detects contractor compliance/expiry warnings and generates customer CSV respecting visibility policy', () => {
    const todayIso = '2026-06-15';
    const contractor: ContractorSupplier = {
      id: 'con-1',
      companyName: 'Apex HVAC Ltd',
      tradeCategory: 'HVAC',
      accountNumber: 'ACC-01',
      status: 'Active',
      primaryContactName: 'Liam Walsh',
      email: 'liam@apexhvac.co.uk',
      officePhone: '020 7946 0100',
      emergencyPhone: '07700 900123',
      insuranceExpiry: '2026-06-25', // 10 days away
      contractEndDate: '2026-06-01', // expired
    };
    const docs: ComplianceDocument[] = [
      {
        id: 'doc-1',
        orgId: 'tenant-alpha',
        entityType: 'contractor',
        entityId: 'con-1',
        contractorId: 'con-1',
        category: 'rams',
        title: 'Annual Site RAMS',
        expiryDate: '2026-06-10', // expired
        storagePath: 'x',
        downloadUrl: '',
        fileName: 'rams.pdf',
        contentType: 'application/pdf',
        fileSizeBytes: 1000,
        uploadedBy: 'Admin',
        uploadedAt: '2025-06-10T00:00:00.000Z',
      },
    ];
    const warnings = evaluateContractorComplianceWarnings(contractor, docs, todayIso);
    assert.ok(warnings.length >= 3);
    assert.ok(warnings.some((w) => w.includes('Public Liability Insurance')));
    assert.ok(warnings.some((w) => w.includes('Service contract term expired')));
    assert.ok(warnings.some((w) => w.includes('Annual Site RAMS')));

    const validity = evaluateQuoteValidity('2026-06-18', todayIso);
    assert.equal(validity.status, 'expiring_soon');

    const quote = makeBaseQuote();
    const nextNum = generateNextQuoteNumber([quote], 2026);
    assert.equal(nextNum, 'QT-2026-0002');

    const strictCsv = buildCustomerCommercialCsv({
      quotes: [quote],
      purchaseOrders: [],
      visibility: createDefaultCommercialVisibilitySettings('tenant-alpha'),
    });
    assert.ok(strictCsv.includes('QT-2026-0001'));
    assert.ok(strictCsv.includes('Lead Time'));
    assert.ok(strictCsv.includes('Warranty'));
    assert.ok(!strictCsv.includes('Supplier Cost (GBP)'));
  });

  it('recommends lowest compliant bid over cheaper expired-compliance bid and snapshots leadTime & warranty', () => {
    const todayIso = '2026-06-15';
    const expiredContractor: ContractorSupplier = {
      id: 'con-exp',
      companyName: 'Expired Gas Co',
      tradeCategory: 'HVAC',
      accountNumber: 'ACC-EXP',
      status: 'Active',
      primaryContactName: 'Sam',
      email: 'sam@exp.co.uk',
      officePhone: '020 0000 0001',
      emergencyPhone: '07700 000001',
      insuranceExpiry: '2026-06-01', // expired
    };
    const activeContractor: ContractorSupplier = {
      id: 'con-ok',
      companyName: 'Compliant Heating Ltd',
      tradeCategory: 'HVAC',
      accountNumber: 'ACC-OK',
      status: 'Active',
      primaryContactName: 'Alex',
      email: 'alex@ok.co.uk',
      officePhone: '020 0000 0002',
      emergencyPhone: '07700 000002',
      insuranceExpiry: '2027-06-01',
      contractEndDate: '2027-06-01',
    };

    const cheaperExpiredQuote = makeBaseQuote({
      id: 'q-cheap-exp',
      quoteNumber: 'QT-2026-0010',
      contractorId: 'con-exp',
      contractorName: 'Expired Gas Co',
      leadTime: '2 working days',
      warrantyPeriod: '12 months',
      lineItems: [
        { id: 'l1', description: 'Labour', category: 'labour', quantity: 4, unitCost: 80, vatRate: 20 },
        { id: 'l2', description: 'Parts', category: 'parts', quantity: 1, unitCost: 320, vatRate: 20 },
      ],
    });
    const compliantQuote = makeBaseQuote({
      id: 'q-compliant',
      quoteNumber: 'QT-2026-0011',
      contractorId: 'con-ok',
      contractorName: 'Compliant Heating Ltd',
      leadTime: '3–4 working days',
      warrantyPeriod: '24 months OEM',
      lineItems: [
        { id: 'l3', description: 'Labour', category: 'labour', quantity: 5, unitCost: 90, vatRate: 20 },
        { id: 'l4', description: 'Parts', category: 'parts', quantity: 1, unitCost: 450, vatRate: 20 },
      ],
    });

    const matrix = buildQuoteComparisonMatrix([cheaperExpiredQuote, compliantQuote], {
      contractors: [expiredContractor, activeContractor],
      documents: [],
      todayIso,
    });
    assert.equal(matrix.length, 2);
    assert.equal(matrix[0].quote.id, 'q-cheap-exp');
    assert.equal(matrix[0].complianceStatus.status, 'expired');
    assert.equal(matrix[0].isRecommended, false);
    assert.equal(matrix[1].quote.id, 'q-compliant');
    assert.equal(matrix[1].complianceStatus.status, 'active');
    assert.equal(matrix[1].isRecommended, true);
    assert.equal(matrix[1].labourSharePct, 50);
    assert.equal(matrix[1].partsSharePct, 50);

    const converted = buildConvertedPurchaseOrderFromQuote({
      quote: compliantQuote,
      poNumber: 'PO-2026-0050',
      requestedBy: 'Estates Manager',
      approvalThresholdGbp: 5000,
    });
    assert.equal(converted.purchaseOrder.acceptedQuoteSnapshot?.leadTime, '3–4 working days');
    assert.equal(converted.purchaseOrder.acceptedQuoteSnapshot?.warrantyPeriod, '24 months OEM');
  });
});
