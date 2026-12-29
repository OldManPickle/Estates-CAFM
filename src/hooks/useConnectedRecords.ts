import { useMemo } from 'react';
import {
  resolveConnectedRecords,
  type ConnectedRecordsResult,
  type RelationalDataset,
  type RelationalEntityType,
} from '../utils/relationalGraph';

export interface UseConnectedRecordsOptions {
  tenantId?: string;
  isLoading?: boolean;
}

export interface UseConnectedRecordsReturn extends ConnectedRecordsResult {
  isLoading: boolean;
}

/**
 * Shared React hook resolving and deduplicating bidirectional connected records across all 10 CAFM modules:
 * Assets, Contractors, PPM Schedules, Reactive Jobs, Call-Outs, In-House Personal Jobs,
 * Quotes, Purchase Orders, Cost Code Budgets, and Compliance Vault Documents.
 */
export function useConnectedRecords(
  entityType: RelationalEntityType | null,
  entityId: string | null | undefined,
  dataset: RelationalDataset,
  options?: UseConnectedRecordsOptions
): UseConnectedRecordsReturn {
  const { tenantId, isLoading = false } = options || {};

  const result = useMemo<ConnectedRecordsResult>(() => {
    if (!entityType || !entityId) {
      return {
        entityType: entityType || 'asset',
        entityId: entityId || '',
        found: false,
        label: '',
        assets: [],
        contractors: [],
        ppms: [],
        callouts: [],
        reactiveJobs: [],
        personalJobs: [],
        quotes: [],
        purchaseOrders: [],
        costCodes: [],
        documents: [],
        costSummary: {
          totalNetGbp: 0,
          totalVatGbp: 0,
          totalGrossGbp: 0,
          totalInvoicedGbp: 0,
          poCount: 0,
        },
        counts: {
          assets: 0,
          contractors: 0,
          ppms: 0,
          workOrders: 0,
          callouts: 0,
          reactiveJobs: 0,
          personalJobs: 0,
          quotes: 0,
          purchaseOrders: 0,
          costCodes: 0,
          documents: 0,
          total: 0,
        },
      };
    }

    return resolveConnectedRecords({
      entityType,
      entityId,
      tenantId,
      dataset,
    });
  }, [
    entityType,
    entityId,
    tenantId,
    dataset.assets,
    dataset.contractors,
    dataset.ppmRegimes,
    dataset.callouts,
    dataset.reactiveJobs,
    dataset.purchaseOrders,
    dataset.personalJobs,
    dataset.quotes,
    dataset.costCodes,
    dataset.documents,
  ]);

  return {
    ...result,
    isLoading,
  };
}
