import React, { useState, useRef, useMemo } from 'react';
import { 
  X, 
  UploadCloud, 
  FileSpreadsheet, 
  AlertCircle, 
  CheckCircle2, 
  Download, 
  PhoneCall, 
  Building2, 
  ShieldCheck, 
  ArrowRight,
  RefreshCw,
  PlusCircle,
  Replace
} from 'lucide-react';
import { ContractorSupplier } from '../../types';
import { 
  parseContractorsFile, 
  ContractorParseResult, 
  downloadContractorSampleTemplate 
} from '../../utils/contractorParser';

interface ContractorImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingContractors: ContractorSupplier[];
  onContractorsImported: (contractors: ContractorSupplier[], mode: 'merge' | 'append' | 'replace') => void;
}

export const ContractorImportModal: React.FC<ContractorImportModalProps> = ({
  isOpen,
  onClose,
  existingContractors,
  onContractorsImported,
}) => {
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [parseResult, setParseResult] = useState<ContractorParseResult | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'append' | 'replace'>('merge');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileProcess = async (file: File) => {
    setError(null);
    setLoading(true);
    try {
      const result = await parseContractorsFile(file);
      setParseResult(result);
    } catch (err: any) {
      setError(err?.message || 'Failed to parse file. Please verify it is a valid .xlsx, .xls, or .csv workbook.');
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

  // Check matching/duplicate vendors against existing records
  const matchingStats = useMemo(() => {
    if (!parseResult) return { matches: 0, newCount: 0 };
    const existingCompanyKeys = new Set(
      existingContractors.map((c) => c.companyName.trim().toLowerCase())
    );
    const existingAccKeys = new Set(
      existingContractors
        .map((c) => c.accountNumber.trim().toLowerCase())
        .filter(Boolean)
    );

    let matches = 0;
    for (const c of parseResult.contractors) {
      const compKey = c.companyName.trim().toLowerCase();
      const accKey = c.accountNumber.trim().toLowerCase();
      if (existingCompanyKeys.has(compKey) || (accKey && existingAccKeys.has(accKey))) {
        matches++;
      }
    }

    return {
      matches,
      newCount: parseResult.contractors.length - matches,
    };
  }, [parseResult, existingContractors]);

  const handleConfirm = () => {
    if (!parseResult) return;
    onContractorsImported(parseResult.contractors, importMode);
    handleResetAndClose();
  };

  const handleResetAndClose = () => {
    setParseResult(null);
    setError(null);
    setLoading(false);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div 
      onClick={handleResetAndClose}
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[1px] animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-contractors-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 shadow-2xl border-l border-slate-200 dark:border-slate-800 w-full max-w-3xl h-full flex flex-col overflow-hidden animate-drawer-slide-in"
      >
        
        {/* Modal Header */}
        <div className="bg-blue-900 text-white px-6 py-4 flex items-center justify-between border-b-2 border-blue-950 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-800 text-white font-bold shrink-0">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div>
              <h2 id="import-contractors-modal-title" className="text-base font-black tracking-tight uppercase">
                Import Contractors &amp; Suppliers
              </h2>
              <p className="text-xs font-bold text-blue-200 mt-0.5 uppercase tracking-wider">
                Bulk ingest approved vendor directory, SLAs, and 24/7 hotlines
              </p>
            </div>
          </div>
          <button 
            type="button"
            onClick={handleResetAndClose} 
            className="text-slate-300 hover:text-white p-1 rounded transition cursor-pointer"
            title="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">

          {/* Download Template Strip */}
          <div className="bg-slate-50 dark:bg-slate-800/60 border-2 border-slate-200 dark:border-slate-700 rounded-lg p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet className="w-5 h-5 text-blue-800 dark:text-blue-400 shrink-0" />
              <div>
                <span className="font-black text-slate-900 dark:text-slate-100 uppercase tracking-wide block">
                  Need a standard spreadsheet template?
                </span>
                <span className="text-slate-500 dark:text-slate-400 font-medium text-[11px]">
                  Download our pre-formatted template with sample trades, accounts, and emergency hotlines.
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => downloadContractorSampleTemplate('xlsx')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-700 hover:border-emerald-600 text-slate-700 dark:text-slate-200 hover:text-emerald-800 dark:hover:text-emerald-300 rounded-lg font-bold text-xs uppercase transition shadow-2xs cursor-pointer"
                title="Download Excel (.xlsx) Template"
              >
                <Download className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={() => downloadContractorSampleTemplate('csv')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-700 hover:border-blue-600 text-slate-700 dark:text-slate-200 hover:text-blue-800 dark:hover:text-blue-300 rounded-lg font-bold text-xs uppercase transition shadow-2xs cursor-pointer"
                title="Download CSV Template"
              >
                <Download className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          {/* Upload Dropzone (When not parsed) */}
          {!parseResult && (
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
                dragOver 
                  ? 'border-blue-700 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/40' 
                  : 'border-slate-300 dark:border-slate-700 hover:border-blue-700 dark:hover:border-blue-500 bg-slate-50/60 dark:bg-slate-800/40'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx, .xls, .csv"
                onChange={handleFileChange}
                className="hidden"
              />

              <div className="flex flex-col items-center justify-center gap-3">
                <div className="p-3 bg-blue-100 dark:bg-blue-950/70 text-blue-900 dark:text-blue-300 rounded-xl shadow-xs">
                  <FileSpreadsheet className="w-8 h-8" />
                </div>
                <div>
                  <p className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                    Click to browse or drag &amp; drop contractor spreadsheet
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider mt-1">
                    Supports Excel (.xlsx, .xls) and Comma-Separated Values (.csv)
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                  <span>Auto-detects Company, Trade, Phone, SLA &amp; 24/7 Lines</span>
                </div>
              </div>
            </div>
          )}

          {/* Loading Indicator */}
          {loading && (
            <div className="p-8 text-center space-y-3">
              <div className="w-8 h-8 border-4 border-blue-700 dark:border-blue-400 border-t-transparent rounded-full animate-spin mx-auto"></div>
              <p className="font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                Parsing vendor workbook &amp; mapping estate trades...
              </p>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="p-4 bg-red-50 dark:bg-red-950/50 border-2 border-red-200 dark:border-red-800 rounded-lg text-red-900 dark:text-red-200 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-black uppercase tracking-wider">Spreadsheet Ingestion Error</p>
                <p className="text-xs text-red-700 dark:text-red-300 font-semibold mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {/* Parsed Result Preview */}
          {parseResult && (
            <div className="space-y-4">
              
              {/* Success Badge Banner */}
              <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border-2 border-emerald-300 dark:border-emerald-800 rounded-xl flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1 flex-1">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="font-black text-emerald-950 dark:text-emerald-200 uppercase tracking-wider text-xs">
                      Spreadsheet Parsed Successfully
                    </p>
                    <span className="font-mono text-[11px] text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/60 px-2 py-0.5 rounded font-bold border border-emerald-300 dark:border-emerald-700">
                      {parseResult.fileName}
                    </span>
                  </div>
                  <p className="text-xs text-emerald-800 dark:text-emerald-300/90 font-medium">
                    Identified <strong className="font-black">{parseResult.validCount}</strong> valid contractor &amp; supplier records ready for ingestion.
                  </p>
                </div>
              </div>

              {/* Parsed Metrics Grid */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border-2 border-slate-200 dark:border-slate-700 rounded-lg">
                  <span className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest block">
                    Total Vendors
                  </span>
                  <span className="text-xl font-black text-slate-900 dark:text-white mt-0.5 block">
                    {parseResult.validCount}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase mt-1 block">
                    {matchingStats.matches > 0 ? `${matchingStats.matches} match existing` : 'All new entries'}
                  </span>
                </div>

                <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/40 border-2 border-emerald-200 dark:border-emerald-800 rounded-lg">
                  <span className="text-[10px] font-black text-emerald-800 dark:text-emerald-300 uppercase tracking-widest block">
                    Active Approved
                  </span>
                  <span className="text-xl font-black text-emerald-950 dark:text-emerald-200 mt-0.5 block">
                    {parseResult.activeCount}
                  </span>
                  <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold uppercase mt-1 block">
                    Ready for dispatch
                  </span>
                </div>

                <div className="p-3 bg-red-50/70 dark:bg-red-950/40 border-2 border-red-200 dark:border-red-800 rounded-lg">
                  <span className="text-[10px] font-black text-red-800 dark:text-red-300 uppercase tracking-widest block">
                    24/7 Hotlines
                  </span>
                  <span className="text-xl font-black text-red-950 dark:text-red-200 mt-0.5 block">
                    {parseResult.emergencyHotlineCount}
                  </span>
                  <span className="text-[10px] text-red-700 dark:text-red-400 font-bold uppercase mt-1 block">
                    Out-of-hours coverage
                  </span>
                </div>
              </div>

              {/* Trade Categories Summary */}
              {parseResult.tradesRepresented.length > 0 && (
                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg">
                  <span className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1.5">
                    Trades Represented ({parseResult.tradesRepresented.length}):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {parseResult.tradesRepresented.map((t) => (
                      <span
                        key={t}
                        className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 font-bold text-[10px] uppercase"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Data Table Preview (First 5 records) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Preview of Ingested Records (Showing top {Math.min(parseResult.contractors.length, 5)} of {parseResult.contractors.length})
                  </span>
                </div>
                <div className="max-h-48 overflow-y-auto border-2 border-slate-200 dark:border-slate-700 rounded-lg">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-black uppercase tracking-wider text-[10px] sticky top-0 border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="py-2 px-3">Company Name</th>
                        <th className="py-2 px-3">Trade</th>
                        <th className="py-2 px-3">Account</th>
                        <th className="py-2 px-3">Status</th>
                        <th className="py-2 px-3">Emergency Line</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {parseResult.contractors.slice(0, 5).map((c, i) => (
                        <tr key={c.id || i} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                          <td className="py-2 px-3 font-bold text-slate-900 dark:text-slate-100">
                            {c.companyName}
                          </td>
                          <td className="py-2 px-3 text-slate-600 dark:text-slate-300 font-semibold">
                            {c.tradeCategory}
                          </td>
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                            {c.accountNumber}
                          </td>
                          <td className="py-2 px-3">
                            <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-black uppercase ${
                              c.status === 'Active'
                                ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                                : c.status === 'Suspended'
                                ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                            }`}>
                              {c.status}
                            </span>
                          </td>
                          <td className="py-2 px-3 font-mono text-[11px] text-red-700 dark:text-red-400 font-bold">
                            {c.emergencyPhone || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Ingestion Mode Choice */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                <label className="block text-[10px] font-black tracking-widest uppercase text-slate-600 dark:text-slate-400 mb-2">
                  Select Ingestion Mode
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  
                  {/* Merge Mode */}
                  <label 
                    className={`p-3 rounded-lg border-2 cursor-pointer transition flex flex-col justify-between ${
                      importMode === 'merge' 
                        ? 'border-blue-700 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/40 text-blue-950 dark:text-blue-200 shadow-2xs' 
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:border-slate-300 dark:hover:border-slate-600 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <input
                        type="radio"
                        name="contractorImportMode"
                        value="merge"
                        checked={importMode === 'merge'}
                        onChange={() => setImportMode('merge')}
                        className="text-blue-700"
                      />
                      <RefreshCw className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                      <span className="font-black uppercase text-xs">Merge &amp; Update</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium pl-5">
                      Updates matching companies/accounts with new details, and inserts new records. (Recommended)
                    </p>
                  </label>

                  {/* Append Mode */}
                  <label 
                    className={`p-3 rounded-lg border-2 cursor-pointer transition flex flex-col justify-between ${
                      importMode === 'append' 
                        ? 'border-blue-700 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/40 text-blue-950 dark:text-blue-200 shadow-2xs' 
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:border-slate-300 dark:hover:border-slate-600 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <input
                        type="radio"
                        name="contractorImportMode"
                        value="append"
                        checked={importMode === 'append'}
                        onChange={() => setImportMode('append')}
                        className="text-blue-700"
                      />
                      <PlusCircle className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                      <span className="font-black uppercase text-xs">Append Only</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium pl-5">
                      Adds all parsed rows as new contractors without overwriting existing entries.
                    </p>
                  </label>

                  {/* Replace Mode */}
                  <label 
                    className={`p-3 rounded-lg border-2 cursor-pointer transition flex flex-col justify-between ${
                      importMode === 'replace' 
                        ? 'border-red-700 dark:border-red-500 bg-red-50/70 dark:bg-red-950/40 text-red-950 dark:text-red-200 shadow-2xs' 
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:border-slate-300 dark:hover:border-slate-600 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <input
                        type="radio"
                        name="contractorImportMode"
                        value="replace"
                        checked={importMode === 'replace'}
                        onChange={() => setImportMode('replace')}
                        className="text-red-700"
                      />
                      <Replace className="w-3.5 h-3.5 text-red-700 dark:text-red-400" />
                      <span className="font-black uppercase text-xs">Replace All</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium pl-5">
                      Replaces current contractor directory entirely with this spreadsheet.
                    </p>
                  </label>

                </div>
              </div>

              {/* Action Reset */}
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setParseResult(null)}
                  className="text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 uppercase tracking-wider underline cursor-pointer"
                >
                  Choose Different File
                </button>
              </div>

            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/90 border-t-2 border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleResetAndClose}
            className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg uppercase tracking-wider cursor-pointer"
          >
            Cancel
          </button>

          {parseResult && (
            <button
              id="confirm-import-contractors-btn"
              type="button"
              onClick={handleConfirm}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-black text-white bg-blue-800 hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors shadow-xs uppercase tracking-wider cursor-pointer"
            >
              <span>Apply Ingested Directory ({parseResult.validCount})</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>

      </div>
    </div>
  );
};
