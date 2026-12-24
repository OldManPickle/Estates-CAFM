import {
  fetchPpmRegimesFromCloud,
  savePpmRegimeToCloud,
  deletePpmRegimeFromCloud,
  fetchChecklistTemplatesFromCloud,
  saveChecklistTemplateToCloud,
  isFirestoreQuotaError,
  isQuotaCooldownActive,
  markQuotaExceededNow,
} from '../firebase';
import type {
  AssetItem,
  AssetPpmRegime,
  ChecklistStep,
  ChecklistStepResult,
  ChecklistTemplate,
} from '../types';
import { getActiveCompanyId, sanitizeCompanyId, scopedStorageKey } from '../utils/companyContext';

export const PPM_REGIMES_STORAGE_KEY_BASE = 'estates_cafm_ppm_regimes_v1';
export const CHECKLIST_TEMPLATES_STORAGE_KEY_BASE = 'estates_cafm_checklist_templates_v1';

export function loadLocalPpmRegimes(companyId?: string): AssetPpmRegime[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
    const raw = localStorage.getItem(scopedStorageKey(PPM_REGIMES_STORAGE_KEY_BASE, cid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AssetPpmRegime[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalPpmRegimes(regimes: AssetPpmRegime[], companyId?: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
    localStorage.setItem(
      scopedStorageKey(PPM_REGIMES_STORAGE_KEY_BASE, cid),
      JSON.stringify(regimes)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function loadLocalChecklistTemplates(companyId?: string): ChecklistTemplate[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
    const raw = localStorage.getItem(scopedStorageKey(CHECKLIST_TEMPLATES_STORAGE_KEY_BASE, cid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ChecklistTemplate[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalChecklistTemplates(
  templates: ChecklistTemplate[],
  companyId?: string
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
    localStorage.setItem(
      scopedStorageKey(CHECKLIST_TEMPLATES_STORAGE_KEY_BASE, cid),
      JSON.stringify(templates)
    );
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchAllCompanyPpmRegimes(companyId?: string): Promise<AssetPpmRegime[]> {
  const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
  const local = loadLocalPpmRegimes(cid);
  if (isQuotaCooldownActive()) return local;
  try {
    const cloud = await fetchPpmRegimesFromCloud(cid);
    saveLocalPpmRegimes(cloud, cid);
    return cloud;
  } catch (err) {
    if (isFirestoreQuotaError(err)) markQuotaExceededNow();
    return local;
  }
}

export async function upsertCompanyPpmRegime(
  regime: AssetPpmRegime,
  options?: { isDemoMode?: boolean; companyId?: string }
): Promise<AssetPpmRegime> {
  const cid = sanitizeCompanyId(options?.companyId || regime.orgId || getActiveCompanyId());
  const normalized: AssetPpmRegime = {
    ...regime,
    orgId: cid,
    updatedAt: new Date().toISOString(),
  };
  if (!options?.isDemoMode) {
    const existing = loadLocalPpmRegimes(cid).filter((r) => r.id !== normalized.id);
    saveLocalPpmRegimes([normalized, ...existing], cid);
    if (!isQuotaCooldownActive()) {
      try {
        await savePpmRegimeToCloud(normalized, cid);
      } catch (err) {
        if (isFirestoreQuotaError(err)) markQuotaExceededNow();
        console.warn('PPM regime cloud sync warning:', err);
      }
    }
  }
  return normalized;
}

export async function removeCompanyPpmRegime(
  regimeId: string,
  options?: { isDemoMode?: boolean; companyId?: string }
): Promise<void> {
  const cid = sanitizeCompanyId(options?.companyId || getActiveCompanyId());
  if (!options?.isDemoMode) {
    const remaining = loadLocalPpmRegimes(cid).filter((r) => r.id !== regimeId);
    saveLocalPpmRegimes(remaining, cid);
    if (!isQuotaCooldownActive()) {
      try {
        await deletePpmRegimeFromCloud(regimeId, cid);
      } catch (err) {
        if (isFirestoreQuotaError(err)) markQuotaExceededNow();
        console.warn('PPM regime cloud delete warning:', err);
      }
    }
  }
}

export async function fetchAllCompanyChecklistTemplates(
  companyId?: string
): Promise<ChecklistTemplate[]> {
  const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
  const local = loadLocalChecklistTemplates(cid);
  if (isQuotaCooldownActive()) return local;
  try {
    const cloud = await fetchChecklistTemplatesFromCloud(cid);
    saveLocalChecklistTemplates(cloud, cid);
    return cloud;
  } catch (err) {
    if (isFirestoreQuotaError(err)) markQuotaExceededNow();
    return local;
  }
}

export async function upsertCompanyChecklistTemplate(
  template: ChecklistTemplate,
  options?: { isDemoMode?: boolean; companyId?: string }
): Promise<ChecklistTemplate> {
  const cid = sanitizeCompanyId(options?.companyId || template.orgId || getActiveCompanyId());
  const normalized: ChecklistTemplate = {
    ...template,
    orgId: cid,
    updatedAt: new Date().toISOString(),
  };
  if (!options?.isDemoMode) {
    const existing = loadLocalChecklistTemplates(cid).filter((t) => t.id !== normalized.id);
    saveLocalChecklistTemplates([normalized, ...existing], cid);
    if (!isQuotaCooldownActive()) {
      try {
        await saveChecklistTemplateToCloud(normalized, cid);
      } catch (err) {
        if (isFirestoreQuotaError(err)) markQuotaExceededNow();
        console.warn('Checklist template cloud sync warning:', err);
      }
    }
  }
  return normalized;
}

export function getRegimesForAsset(
  regimes: AssetPpmRegime[],
  assetId: string
): AssetPpmRegime[] {
  return regimes
    .filter((r) => r.assetId === assetId)
    .sort((a, b) => {
      if (a.active !== b.active) return a.active ? -1 : 1;
      return (a.nextDueDate || '9999-12-31').localeCompare(b.nextDueDate || '9999-12-31');
    });
}

/**
 * Evaluates a single SFG20 checklist step's value against its pass/fail or min/max thresholds.
 */
export function evaluateChecklistStep(
  step: ChecklistStep,
  rawValue: string | number | undefined
): {
  answered: boolean;
  passed: boolean;
  breachReason?: string;
} {
  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === '') {
    return { answered: false, passed: true };
  }

  if (step.inputType === 'pass_fail') {
    const norm = String(rawValue).trim().toLowerCase();
    const passed = norm !== 'fail';
    return {
      answered: true,
      passed,
      ...(passed ? {} : { breachReason: 'Marked Fail' }),
    };
  }

  if (step.inputType === 'yes_no_na') {
    const norm = String(rawValue).trim().toLowerCase();
    const passed = norm !== 'no';
    return {
      answered: true,
      passed,
      ...(passed ? {} : { breachReason: 'Answered No' }),
    };
  }

  if (step.inputType === 'numeric_reading') {
    const num = typeof rawValue === 'number' ? rawValue : Number(String(rawValue).trim());
    if (!Number.isFinite(num)) {
      return { answered: false, passed: true };
    }
    const unitSuffix = step.unit ? ` ${step.unit}` : '';
    if (typeof step.minThreshold === 'number' && num < step.minThreshold) {
      return {
        answered: true,
        passed: false,
        breachReason: `Below min threshold (${num}${unitSuffix} < ${step.minThreshold}${unitSuffix})`,
      };
    }
    if (typeof step.maxThreshold === 'number' && num > step.maxThreshold) {
      return {
        answered: true,
        passed: false,
        breachReason: `Exceeds max threshold (${num}${unitSuffix} > ${step.maxThreshold}${unitSuffix})`,
      };
    }
    return { answered: true, passed: true };
  }

  // Free text step
  return { answered: true, passed: true };
}

export interface ChecklistEvaluationSummary {
  totalSteps: number;
  answeredCount: number;
  passedCount: number;
  failedCount: number;
  autoEscalationTriggered: boolean;
  failedResults: ChecklistStepResult[];
  results: ChecklistStepResult[];
}

export function evaluateChecklistResponses(
  template: ChecklistTemplate,
  valuesByStepId: Record<string, string | number>,
  notesByStepId: Record<string, string> = {}
): ChecklistEvaluationSummary {
  const sortedSteps = [...template.steps].sort((a, b) => a.order - b.order);
  const results: ChecklistStepResult[] = [];
  const failedResults: ChecklistStepResult[] = [];
  let answeredCount = 0;
  let passedCount = 0;
  let autoEscalationTriggered = false;

  for (const step of sortedSteps) {
    const rawVal = valuesByStepId[step.id];
    const evalRes = evaluateChecklistStep(step, rawVal);
    if (!evalRes.answered) continue;

    answeredCount += 1;
    const result: ChecklistStepResult = {
      stepId: step.id,
      label: step.label,
      value: step.inputType === 'numeric_reading' ? Number(rawVal) : String(rawVal),
      passed: evalRes.passed,
      ...(step.unit ? { unit: step.unit } : {}),
      ...(evalRes.breachReason ? { breachReason: evalRes.breachReason } : {}),
      ...(notesByStepId[step.id]?.trim() ? { notes: notesByStepId[step.id].trim() } : {}),
    };
    results.push(result);

    if (evalRes.passed) {
      passedCount += 1;
    } else {
      failedResults.push(result);
      if (step.autoRaiseRemedialOnFail) {
        autoEscalationTriggered = true;
      }
    }
  }

  return {
    totalSteps: sortedSteps.length,
    answeredCount,
    passedCount,
    failedCount: failedResults.length,
    autoEscalationTriggered,
    failedResults,
    results,
  };
}

export function buildChecklistFailureSummary(
  templateName: string,
  failedResults: ChecklistStepResult[]
): string {
  if (failedResults.length === 0) return '';
  const lines = failedResults.map((r) => {
    const valDisplay = r.unit ? `${r.value} ${r.unit}` : String(r.value);
    const reason = r.breachReason ? ` [${r.breachReason}]` : '';
    const note = r.notes ? ` — ${r.notes}` : '';
    return `• ${r.label}: ${valDisplay}${reason}${note}`;
  });
  return `SFG20 Checklist Failures (${templateName}):\n${lines.join('\n')}`;
}

/**
 * Recomputes an AssetItem's summary PPM fields (`nextDueDate`, `ppmFrequency`, `lastCompletedDate`)
 * from its active AssetPpmRegime[] records so legacy single-frequency views stay synchronized.
 */
export function syncAssetSummaryFromRegimes(
  asset: AssetItem,
  regimesForAsset: AssetPpmRegime[]
): AssetItem {
  const active = regimesForAsset.filter((r) => r.active && r.nextDueDate);
  if (active.length === 0) return asset;

  const sortedByNextDue = [...active].sort((a, b) =>
    a.nextDueDate.localeCompare(b.nextDueDate)
  );
  const nextUp = sortedByNextDue[0];

  const latestCompleted = active
    .map((r) => r.lastCompletedDate)
    .filter((d): d is string => Boolean(d && /^\d{4}-\d{2}-\d{2}$/.test(d)))
    .sort((a, b) => b.localeCompare(a))[0];

  return {
    ...asset,
    nextDueDate: nextUp.nextDueDate,
    ppmFrequency: nextUp.frequency,
    ...(latestCompleted && (!asset.lastCompletedDate || latestCompleted > asset.lastCompletedDate)
      ? { lastCompletedDate: latestCompleted }
      : {}),
  };
}
