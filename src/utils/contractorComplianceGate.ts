import type { ComplianceDocument, ContractorSupplier } from '../types';
import { getDaysUntilExpiry } from '../services/documentVaultService';

export interface ContractorComplianceGateResult {
  blocked: boolean;
  blockReasons: string[];
  warnings: string[];
  requiresAdminOverride: boolean;
  insuranceDaysRemaining: number | null;
}

/**
 * Evaluates Hard Compliance Gates before dispatching a contractor callout or issuing a PO.
 * - Blocks when contractor is Suspended.
 * - Blocks when Public Liability Insurance is expired (either on Contractor Passport or latest Vault insurance cert).
 * - Warns when insurance expires within 30 days or when no RAMS/insurance doc is on file.
 */
export function evaluateContractorDispatchGate(
  contractor: ContractorSupplier | undefined | null,
  documents: ComplianceDocument[] = [],
  options?: { enforceGate?: boolean; referenceDate?: Date }
): ContractorComplianceGateResult {
  if (!contractor) {
    return {
      blocked: false,
      blockReasons: [],
      warnings: [],
      requiresAdminOverride: false,
      insuranceDaysRemaining: null,
    };
  }

  const enforceGate = options?.enforceGate !== false;
  const refDate = options?.referenceDate || new Date();
  const blockReasons: string[] = [];
  const warnings: string[] = [];

  if (contractor.status === 'Suspended') {
    blockReasons.push(
      `${contractor.companyName} is marked as SUSPENDED in the Approved Contractor Directory.`
    );
  } else if (contractor.status === 'Inactive') {
    warnings.push(`${contractor.companyName} is currently marked Inactive — confirm onboarding & insurance before dispatch.`);
  }

  // Check contractor passport insuranceExpiry and Vault insurance certificates
  const contractorDocs = documents.filter(
    (d) =>
      d.recordStatus !== 'archived' &&
      d.recordStatus !== 'voided' &&
      (d.contractorId === contractor.id ||
        (d.contractorName || '').trim().toLowerCase() ===
          contractor.companyName.trim().toLowerCase())
  );

  const insuranceDocs = contractorDocs
    .filter(
      (d) =>
        d.category === 'insurance' ||
        (d.certificateType || '').toLowerCase().includes('insurance') ||
        (d.certificateType || '').toLowerCase().includes('liability')
    )
    .sort((a, b) => (b.expiryDate || '').localeCompare(a.expiryDate || ''));

  const effectiveInsuranceExpiry =
    (insuranceDocs[0]?.expiryDate &&
      (!contractor.insuranceExpiry || insuranceDocs[0].expiryDate > contractor.insuranceExpiry)
      ? insuranceDocs[0].expiryDate
      : contractor.insuranceExpiry) || insuranceDocs[0]?.expiryDate;

  const insuranceDaysRemaining = getDaysUntilExpiry(effectiveInsuranceExpiry, refDate);

  if (insuranceDaysRemaining !== null) {
    if (insuranceDaysRemaining < 0) {
      blockReasons.push(
        `Public Liability Insurance expired ${Math.abs(insuranceDaysRemaining)} day${
          Math.abs(insuranceDaysRemaining) === 1 ? '' : 's'
        } ago (${effectiveInsuranceExpiry}).`
      );
    } else if (insuranceDaysRemaining <= 30) {
      warnings.push(
        `Public Liability Insurance expires in ${insuranceDaysRemaining} day${
          insuranceDaysRemaining === 1 ? '' : 's'
        } (${effectiveInsuranceExpiry}).`
      );
    }
  } else {
    warnings.push('No Public Liability Insurance expiry date recorded on Contractor Passport.');
  }

  // Check expired statutory accreditations in Vault
  const expiredAccreditations = contractorDocs.filter((d) => {
    if (d.category !== 'accreditation') return false;
    const days = getDaysUntilExpiry(d.expiryDate, refDate);
    return days !== null && days < 0;
  });
  if (expiredAccreditations.length > 0) {
    warnings.push(
      `${expiredAccreditations.length} contractor accreditation certificate${
        expiredAccreditations.length === 1 ? ' has' : 's have'
      } expired (${expiredAccreditations[0].title}).`
    );
  }

  const blocked = enforceGate && blockReasons.length > 0;
  return {
    blocked,
    blockReasons,
    warnings,
    requiresAdminOverride: blocked,
    insuranceDaysRemaining,
  };
}
