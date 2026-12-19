import React, { useState, useRef } from 'react';
import {
  X,
  UploadCloud,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
  CalendarRange,
  Download,
  ArrowRight,
  ShieldCheck,
  Search,
  Filter,
  Check,
  RefreshCw,
  PlusCircle,
  HelpCircle,
  Trash2,
} from 'lucide-react';
import {
  parsePpmScheduleFile,
  applyPpmScheduleImport,
  downloadSamplePpmScheduleTemplate,
  PpmScheduleImportResult,
  ScheduleRowDiff,
} from '../utils/ppmScheduleImporter';
import { AssetItem } from '../types';

export interface ImportPpmSummary {
  fileName: string;
  totalRows: number;
  matchedCount: number;
  unmatchedCount: number;
  overriddenCount: number;
  preservedCount: number;
  createdCount: number;
}

interface ImportPpmScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingAssets: AssetItem[];
  onImportComplete: (updatedAssets: AssetItem[], summary: ImportPpmSummary) => void;
  onDeleteExistingSchedule?: () => void;
}

export const ImportPpmScheduleModal: React.FC<ImportPpmScheduleModalProps> = ({
  isOpen,
  onClose,
  existingAssets,
  onImportComplete,
  onDeleteExistingSchedule,
}) => {
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [parseResult, setParseResult] = useState<PpmScheduleImportResult | null>(null);

  // Configuration options
  const [overrideExisting, setOverrideExisting] = useState(true);
  const [createNewAssets, setCreateNewAssets] = useState(false);

  // Filter diff table
  const [filterMode, setFilterMode] = useState<'all' | 'changed' | 'new' | 'unchanged'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resetState = () => {
    setParseResult(null);
    setError(null);
    setSearchQuery('');
    setFilterMode('all');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileProcess = async (file: File) => {
    setError(null);
    setLoading(true);
    try {
      const result = await parsePpmScheduleFile(file, existingAssets);

      if (result.totalRows === 0) {
        throw new Error('No data rows found in the uploaded file. Please ensure column headers match PPM format.');
      }

      setParseResult(result);
      if (result.unmatchedCount > 0) {
        setCreateNewAssets(true);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to parse PPM schedule file. Please ensure it is a valid .xlsx, .xls, or .csv file.');
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileProcess(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileProcess(e.target.files[0]);
    }
  };

  const handleConfirmImport = () => {
    if (!parseResult) return;

    const { updatedAssets, overriddenCount, preservedCount, createdCount } = applyPpmScheduleImport(
      existingAssets,
      parseResult.diffs,
      {
        overrideExisting,
        createNewAssets,
      }
    );

    const summary: ImportPpmSummary = {
      fileName: parseResult.fileName,
      totalRows: parseResult.totalRows,
      matchedCount: parseResult.matchedCount,
      unmatchedCount: parseResult.unmatchedCount,
      overriddenCount,
      preservedCount,
      createdCount,
    };

    onImportComplete(updatedAssets, summary);
    onClose();
  };

  if (!isOpen) return null;

  // Filtered diffs for table preview
  const filteredDiffs = (parseResult?.diffs || []).filter((diff) => {
    if (filterMode === 'changed' && !diff.hasScheduleChanges && !diff.isNewAsset) return false;
    if (filterMode === 'new' && !diff.isNewAsset) return false;
    if (filterMode === 'unchanged' && (diff.hasScheduleChanges || diff.isNewAsset)) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        diff.assetCode.toLowerCase().includes(q) ||
        diff.assetDescription.toLowerCase().includes(q) ||
        diff.building.toLowerCase().includes(q) ||
        (diff.assignedTo && diff.assignedTo.toLowerCase().includes(q))
      );
    }

    return true;
  });

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[1px] animate-fadeIn"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 shadow-2xl border-l border-slate-200 dark:border-slate-800 w-full max-w-3xl h-full flex flex-col overflow-hidden animate-drawer-slide-in"
      >
        
        {/* Header */}
        <div className="bg-rose-950 text-white px-6 py-4 flex items-center justify-between border-b-2 border-rose-900 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-rose-800 text-white font-bold shrink-0">
              <CalendarRange className="w-5 h-5 text-rose-200" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black tracking-tight uppercase">Import PPM Schedule</h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-800 text-rose-100 uppercase">
                  SFG20 &amp; CAFM
                </span>
              </div>
              <p className="text-xs text-rose-200/90 mt-0.5">
                Ingest updated statutory service dates, frequencies, contractors, and asset statuses
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-rose-200 hover:text-white p-1 rounded-lg hover:bg-rose-900 transition-colors cursor-pointer"
            title="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {error && (
            <div className="p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-lg flex items-start gap-3 text-red-800 dark:text-red-200 text-xs">
              <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 mt-0.5 shrink-0" />
              <div>
                <p className="font-bold">Schedule Ingestion Error</p>
                <p className="mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {!parseResult ? (
            /* Upload Zone Screen */
            <div className="space-y-5">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-8 sm:p-10 text-center cursor-pointer transition-all flex flex-col items-center justify-center ${
                  dragOver
                    ? 'border-rose-600 dark:border-rose-500 bg-rose-50/70 dark:bg-rose-950/40 scale-[0.99]'
                    : 'border-slate-300 dark:border-slate-700 hover:border-rose-500 bg-slate-50/60 dark:bg-slate-800/60 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  className="hidden"
                  onChange={handleFileChange}
                />

                <div className="p-3 bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300 rounded-2xl mb-3 shadow-xs">
                  <UploadCloud className="w-8 h-8" />
                </div>

                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {loading ? 'Analyzing PPM Schedule...' : 'Drop your PPM Schedule file here, or browse'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md">
                  Supports Microsoft Excel (<span className="font-semibold text-slate-700 dark:text-slate-200">.xlsx, .xls</span>) and Comma-Separated Values (<span className="font-semibold text-slate-700 dark:text-slate-200">.csv</span>)
                </p>

                <div className="mt-4 flex items-center gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 shadow-2xs">
                  <ShieldCheck className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  <span>Automatic fuzzy header matching for Asset Code, Frequency &amp; Next Due Date</span>
                </div>
              </div>

              {/* Delete Existing Schedule Action if needed */}
              {onDeleteExistingSchedule && (
                <div className="bg-rose-50/60 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/70 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 rounded-lg shrink-0">
                      <Trash2 className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">Need to wipe existing schedule first?</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Clear all current Next Service Dates before uploading a clean master schedule.</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onDeleteExistingSchedule();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-700 dark:text-rose-300 hover:text-rose-900 dark:hover:text-rose-100 bg-white dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-300 dark:border-rose-700 rounded-lg shadow-2xs transition-colors shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                    <span>Delete Existing Schedule</span>
                  </button>
                </div>
              )}

              {/* Sample Template & Help Box */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-4 flex flex-col justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5 uppercase tracking-wider">
                      <Download className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                      <span>Download Sample Schedule Template</span>
                    </h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                      Pre-formatted spreadsheet template with sample HVAC, Electrical, Lifts (LOLER), and Fire Safety rows.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      downloadSamplePpmScheduleTemplate();
                    }}
                    className="mt-3 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-rose-900 dark:text-rose-200 bg-rose-100 dark:bg-rose-950/60 hover:bg-rose-200 dark:hover:bg-rose-900/70 border border-rose-300 dark:border-rose-800 rounded-lg transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download CSV Template</span>
                  </button>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-4">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5 uppercase tracking-wider">
                    <HelpCircle className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Supported Column Headers</span>
                  </h4>
                  <ul className="text-[11px] text-slate-600 dark:text-slate-400 mt-2 space-y-1">
                    <li><strong className="text-slate-800 dark:text-slate-200">Asset Code:</strong> Code / Asset ID / Tag (used to match existing assets)</li>
                    <li><strong className="text-slate-800 dark:text-slate-200">PPM Frequency:</strong> Annual, Quarterly, Monthly, Semi-Annual, Weekly</li>
                    <li><strong className="text-slate-800 dark:text-slate-200">Next Service Date:</strong> YYYY-MM-DD or DD/MM/YYYY</li>
                    <li><strong className="text-slate-800 dark:text-slate-200">PPM Status:</strong> Active, Under Repair, Decommissioned</li>
                    <li><strong className="text-slate-800 dark:text-slate-200">Assigned To:</strong> Contractor or trade specialist name</li>
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            /* Diff Preview & Import Configuration Screen */
            <div className="space-y-4">
              
              {/* Summary KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg p-3">
                  <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">Total Rows</div>
                  <div className="text-lg font-black text-slate-900 dark:text-white mt-0.5">{parseResult.totalRows}</div>
                  <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 truncate">{parseResult.fileName}</div>
                </div>

                <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 rounded-lg p-3">
                  <div className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">Matched Assets</div>
                  <div className="text-lg font-black text-emerald-900 dark:text-emerald-200 mt-0.5">{parseResult.matchedCount}</div>
                  <div className="text-[10px] text-emerald-700/80 dark:text-emerald-300/80 mt-0.5">Found in CAFM register</div>
                </div>

                <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 rounded-lg p-3">
                  <div className="text-[10px] font-bold uppercase text-rose-700 dark:text-rose-300">Schedule Changes</div>
                  <div className="text-lg font-black text-rose-900 dark:text-rose-200 mt-0.5">{parseResult.changedCount}</div>
                  <div className="text-[10px] text-rose-700/80 dark:text-rose-300/80 mt-0.5">Frequencies / dates updated</div>
                </div>

                <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-lg p-3">
                  <div className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">Unmatched / New</div>
                  <div className="text-lg font-black text-amber-900 dark:text-amber-200 mt-0.5">{parseResult.unmatchedCount}</div>
                  <div className="text-[10px] text-amber-700/80 dark:text-amber-300/80 mt-0.5">Not currently in register</div>
                </div>
              </div>

              {/* Import Options */}
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-4 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                  Import Ingestion Mode &amp; Conflict Resolution
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-600 transition-colors cursor-pointer">
                    <input
                      type="radio"
                      name="overrideOption"
                      checked={overrideExisting}
                      onChange={() => setOverrideExisting(true)}
                      className="mt-0.5 text-rose-600 focus:ring-rose-500"
                    />
                    <div className="text-xs">
                      <div className="font-bold text-slate-900 dark:text-white">Override Existing Schedules</div>
                      <div className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                        Replace frequencies, next due dates, statuses, and assigned contractors with imported values.
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-600 transition-colors cursor-pointer">
                    <input
                      type="radio"
                      name="overrideOption"
                      checked={!overrideExisting}
                      onChange={() => setOverrideExisting(false)}
                      className="mt-0.5 text-rose-600 focus:ring-rose-500"
                    />
                    <div className="text-xs">
                      <div className="font-bold text-slate-900 dark:text-white">Preserve Existing Schedules</div>
                      <div className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                        Only fill missing or blank schedule fields; keep currently configured frequencies and dates intact.
                      </div>
                    </div>
                  </label>
                </div>

                {parseResult.unmatchedCount > 0 && (
                  <label className="flex items-center gap-2 pt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createNewAssets}
                      onChange={(e) => setCreateNewAssets(e.target.checked)}
                      className="rounded text-rose-600 focus:ring-rose-500"
                    />
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Also create {parseResult.unmatchedCount} new asset{parseResult.unmatchedCount > 1 ? 's' : ''} for unmatched codes
                    </span>
                  </label>
                )}
              </div>

              {/* Diff Table Filter & Search Controls */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setFilterMode('all')}
                    className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                      filterMode === 'all'
                        ? 'bg-rose-900 dark:bg-rose-700 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    All ({parseResult.diffs.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterMode('changed')}
                    className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                      filterMode === 'changed'
                        ? 'bg-rose-900 dark:bg-rose-700 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    Changes Only ({parseResult.changedCount})
                  </button>
                  {parseResult.unmatchedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setFilterMode('new')}
                      className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                        filterMode === 'new'
                          ? 'bg-rose-900 dark:bg-rose-700 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      New ({parseResult.unmatchedCount})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setFilterMode('unchanged')}
                    className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                      filterMode === 'unchanged'
                        ? 'bg-rose-900 dark:bg-rose-700 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    Unchanged ({parseResult.unchangedCount})
                  </button>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search diffs..."
                    className="w-full sm:w-48 pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-rose-500"
                  />
                </div>
              </div>

              {/* Diff Preview Table */}
              <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-900 max-h-72 overflow-y-auto">
                <table className="w-full text-left text-xs divide-y divide-slate-200 dark:divide-slate-800">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 sticky top-0 z-10 shadow-2xs">
                    <tr>
                      <th className="px-3 py-2">Asset Code</th>
                      <th className="px-3 py-2">Description</th>
                      <th className="px-3 py-2">PPM Frequency</th>
                      <th className="px-3 py-2">Next Service Due</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Contractor</th>
                      <th className="px-3 py-2">Match Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredDiffs.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-6 text-slate-400 dark:text-slate-500 italic">
                          No schedule rows match the selected filter.
                        </td>
                      </tr>
                    ) : (
                      filteredDiffs.map((diff, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/60 transition-colors">
                          <td className="px-3 py-2 font-mono font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {diff.assetCode}
                          </td>
                          <td className="px-3 py-2 text-slate-700 dark:text-slate-300 max-w-[200px] truncate" title={diff.assetDescription}>
                            {diff.assetDescription || diff.matchedAsset?.assetDescription || '—'}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {diff.changes.frequencyChanged ? (
                              <div className="flex items-center gap-1 text-[11px]">
                                <span className="line-through text-slate-400 dark:text-slate-500">{diff.changes.frequencyChanged.from}</span>
                                <ArrowRight className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                                <span className="font-bold text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/60 px-1.5 py-0.5 rounded">
                                  {diff.changes.frequencyChanged.to}
                                </span>
                              </div>
                            ) : (
                              <span className="text-slate-600 dark:text-slate-400">{diff.ppmFrequency}</span>
                            )}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap font-mono">
                            {diff.changes.dateChanged ? (
                              <div className="flex items-center gap-1 text-[11px]">
                                <span className="line-through text-slate-400 dark:text-slate-500">
                                  {diff.changes.dateChanged.from || 'None'}
                                </span>
                                <ArrowRight className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                                <span className="font-bold text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/60 px-1.5 py-0.5 rounded">
                                  {diff.changes.dateChanged.to || 'None'}
                                </span>
                              </div>
                            ) : (
                              <span className="text-slate-600 dark:text-slate-400">{diff.nextServiceDate || 'Unscheduled'}</span>
                            )}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {diff.changes.statusChanged ? (
                              <div className="flex items-center gap-1 text-[11px]">
                                <span className="line-through text-slate-400 dark:text-slate-500">{diff.changes.statusChanged.from}</span>
                                <ArrowRight className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                                <span className="font-bold text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/60 px-1.5 py-0.5 rounded">
                                  {diff.changes.statusChanged.to}
                                </span>
                              </div>
                            ) : (
                              <span className="text-slate-600 dark:text-slate-400">{diff.ppmStatus}</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-slate-600 dark:text-slate-400 max-w-[150px] truncate" title={diff.assignedTo || ''}>
                            {diff.assignedTo || 'Estates Department'}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {diff.isNewAsset ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200">
                                <PlusCircle className="w-3 h-3" />
                                <span>New Code</span>
                              </span>
                            ) : diff.hasScheduleChanges ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200">
                                <RefreshCw className="w-3 h-3" />
                                <span>Schedule Update</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                <Check className="w-3 h-3" />
                                <span>No Change</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 px-6 py-3.5 flex items-center justify-between shrink-0">
          <div>
            {parseResult ? (
              <button
                type="button"
                onClick={resetState}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Upload Another File</span>
              </button>
            ) : (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Current Register: <strong className="text-slate-800 dark:text-slate-200">{existingAssets.length} assets</strong>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>

            {parseResult && (
              <button
                type="button"
                onClick={handleConfirmImport}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-white bg-rose-900 hover:bg-rose-950 dark:bg-rose-700 dark:hover:bg-rose-600 rounded-lg transition-colors shadow-2xs cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  Apply PPM Schedule ({parseResult.matchedCount} Matched{createNewAssets && parseResult.unmatchedCount > 0 ? `, +${parseResult.unmatchedCount} New` : ''})
                </span>
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
