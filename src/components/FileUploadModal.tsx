import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  GitMerge,
  RefreshCw,
  RotateCcw,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import { AssetItem } from '../types';
import { SlideOverDrawer } from './shared/SlideOverDrawer';
import {
  AssetColumnMapping,
  AssetImportMode,
  buildAutoFixOverrides,
  buildImportPreviewRows,
  CAFM_ASSET_FIELD_DEFS,
  CafmAssetFieldKey,
  downloadAssetRegisterTemplate,
  finalizeImportedAssets,
  InlineRowOverrides,
  InspectedWorkbook,
  inspectSpreadsheetFile,
  suggestAssetColumnMapping,
} from '../utils/cafmDataEngine';

export interface AssetImportCommitMeta {
  mode: AssetImportMode;
  fileName: string;
  sheetName: string;
  createdCount: number;
  updatedCount: number;
  unchangedCount: number;
  skippedCount: number;
  isFullFinalRegister: boolean;
}

interface FileUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingAssets?: AssetItem[];
  activeCompanyName?: string;
  onAssetsImported: (
    assets: AssetItem[],
    isAppend: boolean,
    meta?: AssetImportCommitMeta
  ) => void;
}

type WizardStep = 1 | 2 | 3 | 4;
type PreviewFilter = 'all' | 'errors' | 'warnings' | 'new' | 'update' | 'unchanged';

const STEP_LABELS: { step: WizardStep; title: string }[] = [
  { step: 1, title: 'Upload & Sheet' },
  { step: 2, title: 'Map Columns' },
  { step: 3, title: 'Validate & Fix' },
  { step: 4, title: 'Confirm Merge' },
];

export const FileUploadModal: React.FC<FileUploadModalProps> = ({
  isOpen,
  onClose,
  existingAssets = [],
  activeCompanyName = 'Active Company',
  onAssetsImported,
}) => {
  const [step, setStep] = useState<WizardStep>(1);
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [workbook, setWorkbook] = useState<InspectedWorkbook | null>(null);
  const [selectedSheetName, setSelectedSheetName] = useState<string>('');
  const [columnMapping, setColumnMapping] = useState<AssetColumnMapping | null>(null);
  const [rowOverrides, setRowOverrides] = useState<Record<number, InlineRowOverrides>>({});
  const [skippedRows, setSkippedRows] = useState<Set<number>>(new Set());
  const [importMode, setImportMode] = useState<AssetImportMode>('upsert');
  const [confirmReplaceChecked, setConfirmReplaceChecked] = useState(false);
  const [previewFilter, setPreviewFilter] = useState<PreviewFilter>('all');
  const [visibleRowLimit, setVisibleRowLimit] = useState(100);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeSheet = useMemo(() => {
    if (!workbook || !selectedSheetName) return null;
    return workbook.sheets[selectedSheetName] || null;
  }, [workbook, selectedSheetName]);

  const previewResult = useMemo(() => {
    if (!activeSheet || !columnMapping) return null;
    return buildImportPreviewRows({
      sheet: activeSheet,
      mapping: columnMapping,
      existingAssets,
      rowOverrides,
      skippedRows,
    });
  }, [activeSheet, columnMapping, existingAssets, rowOverrides, skippedRows]);

  const filteredPreviewRows = useMemo(() => {
    if (!previewResult) return [];
    return previewResult.rows.filter((row) => {
      if (previewFilter === 'errors') return !row.skipped && row.errors.length > 0;
      if (previewFilter === 'warnings') return !row.skipped && row.warnings.length > 0;
      if (previewFilter === 'new') return !row.skipped && row.errors.length === 0 && row.mergeAction === 'new';
      if (previewFilter === 'update') return !row.skipped && row.errors.length === 0 && row.mergeAction === 'update';
      if (previewFilter === 'unchanged') return !row.skipped && row.errors.length === 0 && row.mergeAction === 'unchanged';
      return true;
    });
  }, [previewResult, previewFilter]);

  const mappedFieldCount = useMemo(() => {
    if (!columnMapping) return 0;
    return (Object.values(columnMapping) as number[]).filter((idx) => idx >= 0).length;
  }, [columnMapping]);

  const resetWizardState = () => {
    setStep(1);
    setError(null);
    setWorkbook(null);
    setSelectedSheetName('');
    setColumnMapping(null);
    setRowOverrides({});
    setSkippedRows(new Set());
    setImportMode('upsert');
    setConfirmReplaceChecked(false);
    setPreviewFilter('all');
    setVisibleRowLimit(100);
  };

  const handleClose = () => {
    resetWizardState();
    onClose();
  };

  const selectSheet = (wb: InspectedWorkbook, sheetName: string) => {
    const sheet = wb.sheets[sheetName];
    setSelectedSheetName(sheetName);
    setRowOverrides({});
    setSkippedRows(new Set());
    setPreviewFilter('all');
    if (sheet && sheet.headers.length > 0) {
      setColumnMapping(suggestAssetColumnMapping(sheet.headers));
    } else {
      setColumnMapping(null);
    }
  };

  const handleFileProcess = async (file: File) => {
    setError(null);
    setLoading(true);
    try {
      const inspected = await inspectSpreadsheetFile(file);
      const firstNonEmpty =
        inspected.sheetNames.find((name) => (inspected.sheets[name]?.totalRows || 0) > 0) ||
        inspected.sheetNames[0];

      if (!firstNonEmpty || (inspected.sheets[firstNonEmpty]?.totalRows || 0) === 0) {
        throw new Error('No data rows were found in the uploaded file.');
      }

      setWorkbook(inspected);
      selectSheet(inspected, firstNonEmpty);

      // If single worksheet, jump straight to interactive column mapping
      if (inspected.sheetNames.length === 1) {
        setStep(2);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to read spreadsheet. Please upload a valid .xlsx, .xls, or .csv file.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      void handleFileProcess(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      void handleFileProcess(e.target.files[0]);
    }
    e.target.value = '';
  };

  const handleMappingChange = (fieldKey: CafmAssetFieldKey, colIndex: number) => {
    setColumnMapping((prev) => (prev ? { ...prev, [fieldKey]: colIndex } : prev));
  };

  const handleInlineCellEdit = (rowIndex: number, field: keyof InlineRowOverrides, value: string) => {
    setRowOverrides((prev) => ({
      ...prev,
      [rowIndex]: {
        ...(prev[rowIndex] || {}),
        [field]: value,
      },
    }));
  };

  const handleToggleSkipRow = (rowIndex: number) => {
    setSkippedRows((prev) => {
      const next = new Set(prev);
      if (next.has(rowIndex)) next.delete(rowIndex);
      else next.add(rowIndex);
      return next;
    });
  };

  const handleAutoFixIssues = () => {
    if (!previewResult) return;
    const prefix = activeCompanyName
      .replace(/[^A-Za-z0-9]/g, '')
      .slice(0, 3)
      .toUpperCase() || 'AST';
    setRowOverrides((prev) => buildAutoFixOverrides(previewResult.rows, prev, prefix));
  };

  const handleSkipAllErrorRows = () => {
    if (!previewResult) return;
    setSkippedRows((prev) => {
      const next = new Set(prev);
      for (const r of previewResult.rows) {
        if (r.errors.length > 0) next.add(r.rowIndex);
      }
      return next;
    });
  };

  const handleCommitImport = () => {
    if (!previewResult || !workbook) return;
    const finalized = finalizeImportedAssets({
      previewRows: previewResult.rows,
      existingAssets,
      mode: importMode,
    });

    onAssetsImported(finalized.finalAssets, importMode === 'append', {
      mode: finalized.mode,
      fileName: workbook.fileName,
      sheetName: selectedSheetName,
      createdCount: finalized.createdCount,
      updatedCount: finalized.updatedCount,
      unchangedCount: finalized.unchangedCount,
      skippedCount: finalized.skippedCount,
      isFullFinalRegister: true,
    });
    handleClose();
  };

  if (!isOpen) return null;

  const canProceedFromStep2 = Boolean(activeSheet && columnMapping && activeSheet.totalRows > 0);
  const canProceedFromStep3 = Boolean(
    previewResult &&
      previewResult.summary.validCount > 0 &&
      previewResult.summary.errorRowCount === 0 &&
      (importMode !== 'replace' || confirmReplaceChecked)
  );

  return (
    <SlideOverDrawer
      size="4xl"
      ariaLabel="CAFM Asset Register Import Wizard"
      onClose={handleClose}
    >
        {/* Header */}
        <header className="px-5 py-4 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 flex items-center justify-center shrink-0">
              <UploadCloud className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                <span className="text-blue-300 font-semibold">ASSET REGISTER IMPORT</span>
                <span className="text-slate-600">·</span>
                <span className="truncate">{activeCompanyName}</span>
              </div>
              <h2 className="text-base font-bold text-white tracking-tight leading-snug truncate">
                CAFM Asset Register Import Wizard
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="text-slate-400 hover:text-white p-2 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            aria-label="Close import wizard"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Step Indicator Bar */}
        <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 overflow-x-auto shrink-0">
          <div className="flex items-center gap-2 sm:gap-4">
            {STEP_LABELS.map((item, idx) => {
              const isCurrent = step === item.step;
              const isCompleted = step > item.step;
              const isClickable =
                item.step === 1 ||
                (item.step === 2 && Boolean(workbook)) ||
                (item.step === 3 && Boolean(workbook && columnMapping)) ||
                (item.step === 4 && canProceedFromStep3);

              return (
                <React.Fragment key={item.step}>
                  <button
                    type="button"
                    disabled={!isClickable}
                    onClick={() => isClickable && setStep(item.step)}
                    className={`inline-flex items-center gap-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      isCurrent
                        ? 'text-blue-700 dark:text-blue-400'
                        : isCompleted
                          ? 'text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 cursor-pointer'
                          : isClickable
                            ? 'text-slate-600 dark:text-slate-300 hover:text-slate-900 cursor-pointer'
                            : 'text-slate-400 dark:text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-mono tabular-nums font-bold ${
                        isCurrent
                          ? 'bg-blue-700 text-white'
                          : isCompleted
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {isCompleted ? <Check className="w-3 h-3 stroke-[3]" /> : item.step}
                    </span>
                    <span>{item.title}</span>
                  </button>
                  {idx < STEP_LABELS.length - 1 && (
                    <span className="text-slate-300 dark:text-slate-700 text-xs select-none">/</span>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {workbook && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate max-w-[240px]">
              {workbook.fileName}
              {selectedSheetName ? ` · ${selectedSheetName}` : ''}
            </div>
          )}
        </div>

        {/* Main Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {error && (
            <div className="p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-lg text-red-900 dark:text-red-200 flex items-start gap-2.5 text-xs">
              <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Spreadsheet Error</p>
                <p className="text-red-700 dark:text-red-300 mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {/* STEP 1: Upload & Worksheet Selection */}
          {step === 1 && (
            <div className="space-y-5">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-8 sm:p-10 text-center cursor-pointer transition-colors ${
                  dragOver
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                    : 'border-slate-300 dark:border-slate-700 hover:border-blue-500 bg-slate-50/70 dark:bg-slate-800/40'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />

                {loading ? (
                  <div className="py-4 space-y-3">
                    <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      Reading workbook sheets &amp; auto-detecting CAFM headers...
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center gap-3">
                    <div className="p-3 bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 rounded-xl">
                      <FileSpreadsheet className="w-8 h-8" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        Drop any CAFM Excel (.xlsx / .xls) or CSV register here, or click to browse
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Works with exports from legacy systems, SFG20 registers, or contractor spreadsheets
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Multi-Sheet Selector (shown if workbook uploaded with multiple sheets) */}
              {workbook && (
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-white dark:bg-slate-900 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                        Select Worksheet Tab
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Workbook <span className="font-mono text-slate-700 dark:text-slate-300">{workbook.fileName}</span> contains{' '}
                        <span className="font-mono tabular-nums font-semibold">{workbook.sheetNames.length}</span> worksheets.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {workbook.sheetNames.map((name) => {
                      const sheetInfo = workbook.sheets[name];
                      const selected = name === selectedSheetName;
                      const empty = !sheetInfo || sheetInfo.totalRows === 0;
                      return (
                        <button
                          key={name}
                          type="button"
                          disabled={empty}
                          onClick={() => selectSheet(workbook, name)}
                          className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                            selected
                              ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200'
                              : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <div className="font-semibold text-xs truncate">{name}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                            {sheetInfo?.totalRows || 0} rows · {sheetInfo?.headers.length || 0} columns
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Download CAFM Templates Strip */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Need a clean CAFM import template?
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Download a pre-structured Asset Register with SFG20 columns, sample rows, and field guidance.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => downloadAssetRegisterTemplate('xlsx', activeCompanyName)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Excel Template (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadAssetRegisterTemplate('csv', activeCompanyName)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>CSV Template</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Interactive Column Mapper */}
          {step === 2 && activeSheet && columnMapping && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Map Spreadsheet Columns to CAFM Fields
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    <span className="font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                      {mappedFieldCount}
                    </span>{' '}
                    of {CAFM_ASSET_FIELD_DEFS.length} CAFM fields matched ·{' '}
                    <span className="font-mono tabular-nums">{activeSheet.totalRows}</span> rows detected in{' '}
                    <span className="font-mono">{activeSheet.sheetName}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {workbook && workbook.sheetNames.length > 1 && (
                    <select
                      value={selectedSheetName}
                      onChange={(e) => selectSheet(workbook, e.target.value)}
                      className="px-2.5 py-1.5 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200"
                    >
                      {workbook.sheetNames.map((s) => (
                        <option key={s} value={s}>
                          Sheet: {s} ({workbook.sheets[s]?.totalRows || 0})
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => setColumnMapping(suggestAssetColumnMapping(activeSheet.headers))}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Auto-Match Headers</span>
                  </button>
                </div>
              </div>

              {(['Core Identity', 'Compliance & Risk', 'PPM & Operations'] as const).map((groupName) => {
                const fields = CAFM_ASSET_FIELD_DEFS.filter((f) => f.group === groupName);
                return (
                  <div key={groupName} className="space-y-2">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {groupName}
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {fields.map((field) => {
                        const selectedIdx = columnMapping[field.key];
                        const isMapped = selectedIdx >= 0;
                        const samples = isMapped
                          ? activeSheet.sampleRows
                              .map((r) => r[selectedIdx])
                              .filter(Boolean)
                              .slice(0, 2)
                          : [];

                        return (
                          <div
                            key={field.key}
                            className={`p-3 rounded-lg border transition-colors ${
                              isMapped
                                ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                                : field.required
                                  ? 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800'
                                  : 'bg-slate-50/70 dark:bg-slate-800/30 border-slate-200/70 dark:border-slate-800'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                {field.label}
                                {field.required && (
                                  <span className="text-rose-600 dark:text-rose-400 ml-1">*</span>
                                )}
                              </label>
                              <span
                                className={`text-[10px] font-semibold ${
                                  isMapped
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-slate-400 dark:text-slate-500'
                                }`}
                              >
                                {isMapped ? 'Mapped' : 'Auto / Default'}
                              </span>
                            </div>

                            <select
                              value={selectedIdx}
                              onChange={(e) => handleMappingChange(field.key, Number(e.target.value))}
                              className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                            >
                              <option value={-1}>— Not Mapped (Use existing / smart default) —</option>
                              {activeSheet.headers.map((header, idx) => (
                                <option key={`${header}-${idx}`} value={idx}>
                                  {header}
                                </option>
                              ))}
                            </select>

                            <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {samples.length > 0 ? (
                                <span>
                                  Sample:{' '}
                                  <span className="font-mono text-slate-700 dark:text-slate-300">
                                    {samples.join(' · ')}
                                  </span>
                                </span>
                              ) : (
                                <span>{field.hint}</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* STEP 3: Row Validation, Inline Fixes & Smart Merge */}
          {step === 3 && previewResult && (
            <div className="space-y-4">
              {/* Merge Strategy Selector */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {(
                  [
                    {
                      mode: 'upsert' as AssetImportMode,
                      title: 'Smart Merge by Asset Code',
                      desc: 'Updates matched Asset Codes, adds new ones, preserves untouched assets. No duplicates.',
                      tag: 'Recommended',
                    },
                    {
                      mode: 'append' as AssetImportMode,
                      title: 'Append as New Records',
                      desc: 'Adds all valid rows as brand-new assets alongside your existing register.',
                      tag: '',
                    },
                    {
                      mode: 'replace' as AssetImportMode,
                      title: 'Replace Company Register',
                      desc: `Overwrites all ${existingAssets.length} current assets in ${activeCompanyName}.`,
                      tag: 'Caution',
                    },
                  ] as const
                ).map((opt) => {
                  const active = importMode === opt.mode;
                  return (
                    <button
                      key={opt.mode}
                      type="button"
                      onClick={() => setImportMode(opt.mode)}
                      className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? opt.mode === 'replace'
                            ? 'border-rose-500 bg-rose-50/60 dark:bg-rose-950/30'
                            : 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <GitMerge className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                          {opt.title}
                        </span>
                        {opt.tag && (
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider ${
                              opt.mode === 'replace'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-blue-700 dark:text-blue-400'
                            }`}
                          >
                            {opt.tag}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>

              {importMode === 'replace' && (
                <label className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmReplaceChecked}
                    onChange={(e) => setConfirmReplaceChecked(e.target.checked)}
                    className="mt-0.5 rounded border-rose-400 text-rose-600"
                  />
                  <span>
                    I understand this will replace all{' '}
                    <strong className="font-mono tabular-nums">{existingAssets.length}</strong> current assets in{' '}
                    <strong>{activeCompanyName}</strong> (one-click Undo remains available immediately after import).
                  </span>
                </label>
              )}

              {/* Validation & Merge Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                {[
                  { label: 'New Assets', value: previewResult.summary.newCount, tone: 'text-emerald-700 dark:text-emerald-400' },
                  { label: 'Updated', value: previewResult.summary.updateCount, tone: 'text-blue-700 dark:text-blue-400' },
                  { label: 'Unchanged', value: previewResult.summary.unchangedCount, tone: 'text-slate-600 dark:text-slate-400' },
                  { label: 'Warnings', value: previewResult.summary.warningRowCount, tone: 'text-amber-700 dark:text-amber-400' },
                  { label: 'Errors', value: previewResult.summary.errorRowCount, tone: previewResult.summary.errorRowCount > 0 ? 'text-rose-700 dark:text-rose-400' : 'text-slate-500 dark:text-slate-400' },
                  { label: 'Skipped', value: previewResult.summary.skippedCount, tone: 'text-slate-500 dark:text-slate-400' },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40"
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {metric.label}
                    </div>
                    <div className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${metric.tone}`}>
                      {metric.value}
                    </div>
                  </div>
                ))}
              </div>

              {/* Filter Tabs + Quick Fix Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-1 flex-wrap">
                  {(
                    [
                      { id: 'all', label: `All (${previewResult.summary.totalRows})` },
                      { id: 'errors', label: `Errors (${previewResult.summary.errorRowCount})` },
                      { id: 'warnings', label: `Warnings (${previewResult.summary.warningRowCount})` },
                      { id: 'new', label: `New (${previewResult.summary.newCount})` },
                      { id: 'update', label: `Updates (${previewResult.summary.updateCount})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPreviewFilter(tab.id)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        previewFilter === tab.id
                          ? 'bg-slate-900 dark:bg-blue-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {previewResult.summary.errorRowCount > 0 && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleAutoFixIssues}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Auto-Fix Common Issues</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSkipAllErrorRows}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>Skip Error Rows</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Editable Row-by-Row Validation Table */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="overflow-x-auto max-h-[340px]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="px-2.5 py-2 font-semibold w-10 text-center">Use</th>
                        <th className="px-2 py-2 font-semibold w-12 font-mono">Row</th>
                        <th className="px-2.5 py-2 font-semibold w-28">Action / State</th>
                        <th className="px-2 py-2 font-semibold min-w-[130px]">Asset Code *</th>
                        <th className="px-2 py-2 font-semibold min-w-[200px]">Asset Description *</th>
                        <th className="px-2 py-2 font-semibold min-w-[135px]">Building</th>
                        <th className="px-2 py-2 font-semibold min-w-[135px]">Location</th>
                        <th className="px-2 py-2 font-semibold min-w-[115px]">Next Due</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredPreviewRows.slice(0, visibleRowLimit).map((row) => {
                        const hasErrors = !row.skipped && row.errors.length > 0;
                        const hasWarnings = !row.skipped && row.warnings.length > 0;
                        return (
                          <tr
                            key={row.rowIndex}
                            className={`${
                              row.skipped
                                ? 'bg-slate-50/70 dark:bg-slate-900/40 opacity-55'
                                : hasErrors
                                  ? 'bg-rose-50/50 dark:bg-rose-950/20'
                                  : hasWarnings
                                    ? 'bg-amber-50/30 dark:bg-amber-950/10'
                                    : 'bg-white dark:bg-slate-900'
                            }`}
                          >
                            <td className="px-2.5 py-1.5 text-center align-top">
                              <input
                                type="checkbox"
                                checked={!row.skipped}
                                onChange={() => handleToggleSkipRow(row.rowIndex)}
                                className="mt-1.5 rounded border-slate-300 text-blue-600 cursor-pointer"
                                title={row.skipped ? 'Include row in import' : 'Skip row'}
                              />
                            </td>
                            <td className="px-2 py-2 font-mono tabular-nums text-slate-500 dark:text-slate-400 align-top">
                              {row.excelRowNumber}
                            </td>
                            <td className="px-2.5 py-2 align-top">
                              {row.skipped ? (
                                <span className="text-[11px] font-semibold text-slate-400">Skipped</span>
                              ) : hasErrors ? (
                                <div className="space-y-0.5">
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-400">
                                    <AlertCircle className="w-3 h-3 shrink-0" />
                                    Error
                                  </span>
                                  {row.errors.map((errMsg, i) => (
                                    <p key={i} className="text-[10px] text-rose-600 dark:text-rose-300 leading-tight">
                                      {errMsg}
                                    </p>
                                  ))}
                                </div>
                              ) : (
                                <div className="space-y-0.5">
                                  <span
                                    className={`text-[11px] font-bold ${
                                      row.mergeAction === 'new'
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : row.mergeAction === 'update'
                                          ? 'text-blue-700 dark:text-blue-400'
                                          : 'text-slate-500 dark:text-slate-400'
                                    }`}
                                  >
                                    {row.mergeAction === 'new'
                                      ? 'New'
                                      : row.mergeAction === 'update'
                                        ? 'Update'
                                        : 'Unchanged'}
                                  </span>
                                  {row.changedFields.length > 0 && (
                                    <p className="text-[10px] text-blue-600 dark:text-blue-300 leading-tight">
                                      {row.changedFields.slice(0, 3).join(' · ')}
                                      {row.changedFields.length > 3 ? ` +${row.changedFields.length - 3}` : ''}
                                    </p>
                                  )}
                                  {hasWarnings && (
                                    <p className="text-[10px] text-amber-700 dark:text-amber-400 leading-tight flex items-start gap-1">
                                      <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                                      <span>{row.warnings[0]}</span>
                                    </p>
                                  )}
                                </div>
                              )}
                            </td>

                            <td className="px-2 py-1.5 align-top">
                              <input
                                type="text"
                                value={row.rawValues.assetCode}
                                disabled={row.skipped}
                                onChange={(e) => handleInlineCellEdit(row.rowIndex, 'assetCode', e.target.value)}
                                placeholder="Required"
                                className={`w-full px-2 py-1 text-xs font-mono rounded border bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${
                                  !row.skipped && !row.rawValues.assetCode
                                    ? 'border-rose-400 dark:border-rose-600'
                                    : 'border-slate-200 dark:border-slate-700'
                                }`}
                              />
                            </td>

                            <td className="px-2 py-1.5 align-top">
                              <input
                                type="text"
                                value={row.rawValues.assetDescription}
                                disabled={row.skipped}
                                onChange={(e) => handleInlineCellEdit(row.rowIndex, 'assetDescription', e.target.value)}
                                placeholder="Required"
                                className={`w-full px-2 py-1 text-xs rounded border bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${
                                  !row.skipped && !row.rawValues.assetDescription
                                    ? 'border-rose-400 dark:border-rose-600'
                                    : 'border-slate-200 dark:border-slate-700'
                                }`}
                              />
                            </td>

                            <td className="px-2 py-1.5 align-top">
                              <input
                                type="text"
                                value={row.rawValues.building}
                                disabled={row.skipped}
                                onChange={(e) => handleInlineCellEdit(row.rowIndex, 'building', e.target.value)}
                                className="w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                              />
                            </td>

                            <td className="px-2 py-1.5 align-top">
                              <input
                                type="text"
                                value={row.rawValues.location}
                                disabled={row.skipped}
                                onChange={(e) => handleInlineCellEdit(row.rowIndex, 'location', e.target.value)}
                                className="w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                              />
                            </td>

                            <td className="px-2 py-1.5 align-top">
                              <input
                                type="text"
                                value={row.rawValues.nextDueDate}
                                disabled={row.skipped}
                                onChange={(e) => handleInlineCellEdit(row.rowIndex, 'nextDueDate', e.target.value)}
                                placeholder="YYYY-MM-DD"
                                className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {filteredPreviewRows.length > visibleRowLimit && (
                  <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>
                      Showing <span className="font-mono tabular-nums">{visibleRowLimit}</span> of{' '}
                      <span className="font-mono tabular-nums">{filteredPreviewRows.length}</span> rows
                    </span>
                    <button
                      type="button"
                      onClick={() => setVisibleRowLimit((n) => n + 150)}
                      className="font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Show 150 more rows
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 4: Final Review & Commit */}
          {step === 4 && previewResult && workbook && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-emerald-950 dark:text-emerald-200">
                    Ready to Commit to {activeCompanyName}
                  </h3>
                  <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5">
                    Zero blocking errors across{' '}
                    <span className="font-mono tabular-nums font-bold">{previewResult.summary.validCount}</span> validated rows from{' '}
                    <span className="font-mono">{workbook.fileName}</span> ({selectedSheetName}).
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Import Strategy</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                    {importMode === 'upsert'
                      ? 'Smart Merge (Upsert)'
                      : importMode === 'append'
                        ? 'Append New Only'
                        : 'Full Register Replace'}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">New Assets Added</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                    +{importMode === 'upsert' ? previewResult.summary.newCount : previewResult.summary.validCount}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Existing Updated</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400 mt-0.5">
                    {importMode === 'upsert' ? previewResult.summary.updateCount : 0}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Skipped / Unchanged</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-slate-600 dark:text-slate-300 mt-0.5">
                    {previewResult.summary.skippedCount + (importMode === 'upsert' ? previewResult.summary.unchangedCount : 0)}
                  </div>
                </div>
              </div>

              {previewResult.summary.newBuildings.length > 0 && (
                <div className="p-3.5 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/20 text-xs text-amber-900 dark:text-amber-200">
                  <span className="font-bold">New buildings detected for {activeCompanyName}:</span>{' '}
                  {previewResult.summary.newBuildings.join(', ')}
                </div>
              )}

              <p className="text-xs text-slate-500 dark:text-slate-400">
                Existing maintenance logs and internal Asset IDs are preserved on updated records. A pre-import snapshot is automatically captured so you can click <strong>Undo</strong> immediately if needed.
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s > 1 ? ((s - 1) as WizardStep) : s))}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}
            {workbook && (
              <button
                type="button"
                onClick={resetWizardState}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Choose Different File</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Cancel
            </button>

            {step === 1 && workbook && selectedSheetName && (
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Map Columns</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            {step === 2 && (
              <button
                type="button"
                disabled={!canProceedFromStep2}
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Validate &amp; Preview Merge</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            {step === 3 && (
              <button
                type="button"
                disabled={!canProceedFromStep3}
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title={
                  previewResult && previewResult.summary.errorRowCount > 0
                    ? 'Fix or skip error rows before continuing'
                    : undefined
                }
              >
                <span>Review Commit</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            {step === 4 && (
              <button
                type="button"
                onClick={handleCommitImport}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>Apply to Company Register</span>
              </button>
            )}
          </div>
        </div>
    </SlideOverDrawer>
  );
};
