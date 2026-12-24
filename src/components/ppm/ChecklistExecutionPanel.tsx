import React, { useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  XCircle,
} from 'lucide-react';
import type { ChecklistStep, ChecklistTemplate } from '../../types';
import {
  evaluateChecklistResponses,
  evaluateChecklistStep,
} from '../../services/ppmRegimeService';

interface ChecklistExecutionPanelProps {
  template: ChecklistTemplate;
  values: Record<string, string | number>;
  notes: Record<string, string>;
  onChangeValue: (stepId: string, value: string | number) => void;
  onChangeNote: (stepId: string, note: string) => void;
}

function formatThresholdHint(step: ChecklistStep): string | null {
  if (step.inputType !== 'numeric_reading') return null;
  const u = step.unit || '';
  if (typeof step.minThreshold === 'number' && typeof step.maxThreshold === 'number') {
    return `Target: ${step.minThreshold}–${step.maxThreshold}${u ? ` ${u}` : ''}`;
  }
  if (typeof step.minThreshold === 'number') {
    return `Target: ≥ ${step.minThreshold}${u ? ` ${u}` : ''}`;
  }
  if (typeof step.maxThreshold === 'number') {
    return `Target: ≤ ${step.maxThreshold}${u ? ` ${u}` : ''}`;
  }
  return null;
}

export const ChecklistExecutionPanel: React.FC<ChecklistExecutionPanelProps> = ({
  template,
  values,
  notes,
  onChangeValue,
  onChangeNote,
}) => {
  const sortedSteps = useMemo(
    () => [...template.steps].sort((a, b) => a.order - b.order),
    [template.steps]
  );

  const evaluation = useMemo(
    () => evaluateChecklistResponses(template, values, notes),
    [template, values, notes]
  );

  return (
    <div className="rounded-xl border border-teal-200 dark:border-teal-800/80 bg-teal-50/30 dark:bg-teal-950/20 p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ClipboardCheck className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
              [{template.sfg20ScheduleCode}] {template.name}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {evaluation.answeredCount}/{evaluation.totalSteps} steps recorded
              {evaluation.failedCount > 0 && (
                <span className="text-rose-600 dark:text-rose-400 font-semibold">
                  {' '}
                  · {evaluation.failedCount} failed
                </span>
              )}
            </div>
          </div>
        </div>

        {evaluation.failedCount > 0 ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
            <AlertTriangle className="w-3 h-3" />
            <span>Remedial Triggered</span>
          </span>
        ) : evaluation.answeredCount === evaluation.totalSteps && evaluation.totalSteps > 0 ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="w-3 h-3" />
            <span>All Steps Passed</span>
          </span>
        ) : null}
      </div>

      <div className="space-y-2.5">
        {sortedSteps.map((step, idx) => {
          const val = values[step.id];
          const stepEval = evaluateChecklistStep(step, val);
          const thresholdHint = formatThresholdHint(step);
          const isFailed = stepEval.answered && !stepEval.passed;

          return (
            <div
              key={step.id}
              className={`p-3 rounded-lg border transition-colors space-y-2 ${
                isFailed
                  ? 'bg-rose-50/80 dark:bg-rose-950/35 border-rose-300 dark:border-rose-800'
                  : stepEval.answered
                  ? 'bg-white dark:bg-slate-900 border-emerald-200 dark:border-emerald-900/70'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono text-[11px] text-slate-400">{idx + 1}.</span>
                    <span>{step.label}</span>
                    {step.criticality === 'statutory' && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                        Statutory
                      </span>
                    )}
                  </div>
                  {thresholdHint && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                      {thresholdHint}
                    </div>
                  )}
                </div>

                {/* Controls by inputType */}
                <div className="shrink-0">
                  {step.inputType === 'pass_fail' && (
                    <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 overflow-hidden text-xs">
                      <button
                        type="button"
                        onClick={() => onChangeValue(step.id, 'Pass')}
                        className={`px-2.5 py-1 font-semibold cursor-pointer ${
                          val === 'Pass'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        Pass
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeValue(step.id, 'Fail')}
                        className={`px-2.5 py-1 font-semibold cursor-pointer ${
                          val === 'Fail'
                            ? 'bg-rose-600 text-white'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        Fail
                      </button>
                    </div>
                  )}

                  {step.inputType === 'yes_no_na' && (
                    <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 overflow-hidden text-xs">
                      {(['Yes', 'No', 'N/A'] as const).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => onChangeValue(step.id, opt)}
                          className={`px-2 py-1 font-semibold cursor-pointer ${
                            val === opt
                              ? opt === 'No'
                                ? 'bg-rose-600 text-white'
                                : 'bg-emerald-600 text-white'
                              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  )}

                  {step.inputType === 'numeric_reading' && (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        step="any"
                        value={val ?? ''}
                        onChange={(e) => onChangeValue(step.id, e.target.value)}
                        placeholder="Reading"
                        className={`w-24 px-2 py-1 text-xs font-mono rounded-md border bg-white dark:bg-slate-950 text-slate-900 dark:text-white ${
                          isFailed
                            ? 'border-rose-500 text-rose-700 dark:text-rose-300'
                            : 'border-slate-300 dark:border-slate-700'
                        }`}
                      />
                      {step.unit && (
                        <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400">
                          {step.unit}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {step.inputType === 'text' && (
                <input
                  type="text"
                  value={val ?? ''}
                  onChange={(e) => onChangeValue(step.id, e.target.value)}
                  placeholder="Enter zone, MCP ref, or test observation..."
                  className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-white"
                />
              )}

              {isFailed && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                    <XCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {stepEval.breachReason || 'Failed check'}
                      {step.autoRaiseRemedialOnFail
                        ? ' — Remedial defect escalation auto-armed'
                        : ''}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={notes[step.id] || ''}
                    onChange={(e) => onChangeNote(step.id, e.target.value)}
                    placeholder="Optional defect detail or temporary mitigation..."
                    className="w-full px-2.5 py-1 text-xs bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-800 rounded-md text-slate-900 dark:text-white"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
