import React, { useState, useRef } from 'react';
import { 
  X, 
  UploadCloud, 
  FileSpreadsheet, 
  AlertCircle, 
  CheckCircle2, 
  Layers 
} from 'lucide-react';
import { parseExcelFile, ParseResult } from '../utils/excelParser';
import { AssetItem } from '../types';

interface FileUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAssetsImported: (assets: AssetItem[], isAppend: boolean) => void;
}

export const FileUploadModal: React.FC<FileUploadModalProps> = ({
  isOpen,
  onClose,
  onAssetsImported,
}) => {
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [importMode, setImportMode] = useState<'replace' | 'append'>('replace');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileProcess = async (file: File) => {
    setError(null);
    setLoading(true);
    try {
      const result = await parseExcelFile(file);

      if (result.assets.length === 0) {
        throw new Error('No valid asset records found in the uploaded file. Please ensure column headers match CAFM format.');
      }

      setParseResult(result);
    } catch (err: any) {
      setError(err?.message || 'Failed to parse Excel file. Please ensure it is a valid .xlsx or .xls file.');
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
    if (parseResult) {
      onAssetsImported(parseResult.assets, importMode === 'append');
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs overflow-y-auto animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 rounded-lg shadow-2xl border-2 border-slate-200 dark:border-slate-700 w-full max-w-xl overflow-hidden my-8">
        
        {/* Header - Bold Typography */}
        <div className="bg-blue-900 dark:bg-blue-950 text-white px-6 py-4 flex items-center justify-between border-b-2 border-blue-950 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded bg-blue-800 dark:bg-blue-900 text-white font-bold shrink-0">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black tracking-tight uppercase">Import CAFM Register</h2>
              <p className="text-xs font-bold text-slate-300 mt-0.5 uppercase tracking-wider">
                Direct client-side ingestion of Excel (.xlsx) files
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-300 hover:text-white p-1 rounded cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 text-xs">
          
          {/* Dropzone */}
          {!parseResult && (
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-all ${
                dragOver 
                  ? 'border-blue-700 dark:border-blue-500 bg-blue-50 dark:bg-blue-950/40' 
                  : 'border-slate-300 dark:border-slate-700 hover:border-blue-700 dark:hover:border-blue-500 bg-slate-50 dark:bg-slate-800/60'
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
                <div className="p-3 bg-blue-100 dark:bg-blue-900/50 text-blue-900 dark:text-blue-200 rounded-lg font-bold">
                  <FileSpreadsheet className="w-8 h-8" />
                </div>
                <div>
                  <p className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                    CLICK TO BROWSE OR DRAG &amp; DROP
                  </p>
                  <p className="text-xs text-slate-400 dark:text-slate-400 font-bold uppercase tracking-wider mt-1">
                    Upload &quot;Asset list from Concept Feb2026.xlsx&quot; or CAFM export
                  </p>
                </div>
              </div>
            </div>
          )}

          {loading && (
            <div className="p-8 text-center space-y-3">
              <div className="w-8 h-8 border-4 border-blue-700 dark:border-blue-400 border-t-transparent rounded-full animate-spin mx-auto"></div>
              <p className="font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider">Parsing workbook &amp; sanitizing registers...</p>
            </div>
          )}

          {error && (
            <div className="p-4 bg-red-50 dark:bg-red-950/40 border-2 border-red-200 dark:border-red-800 rounded-lg text-red-900 dark:text-red-200 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-black uppercase tracking-wider">Parsing Error</p>
                <p className="text-xs text-red-700 dark:text-red-300 font-semibold mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {/* Parsed Result Preview */}
          {parseResult && (
            <div className="space-y-4">
              <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border-2 border-emerald-200 dark:border-emerald-800 rounded-lg flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-black text-emerald-950 dark:text-emerald-200 uppercase tracking-wider text-xs">
                    Worksheet Ingested: {parseResult.sheetName}
                  </p>
                  <p className="text-xs text-emerald-800 dark:text-emerald-300 font-semibold">
                    Successfully extracted <strong className="font-black">{parseResult.totalParsed}</strong> total rows from CAFM sheet.
                  </p>
                </div>
              </div>

              {/* Breakdown Grid */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border-2 border-slate-200 dark:border-slate-700 rounded-lg">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Physical Assets</span>
                  <span className="text-xl font-black text-slate-900 dark:text-white">{parseResult.physicalCount}</span>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase mt-1">Active equipment needing PPMs</p>
                </div>
                <div className="p-3 bg-purple-50 dark:bg-purple-950/40 border-2 border-purple-200 dark:border-purple-800 rounded-lg">
                  <span className="text-[10px] font-black text-purple-600 dark:text-purple-300 uppercase tracking-widest block">Virtual Parents</span>
                  <span className="text-xl font-black text-purple-900 dark:text-purple-200">{parseResult.parentCount}</span>
                  <p className="text-[10px] text-purple-700 dark:text-purple-300/80 font-bold uppercase mt-1">Segregated from task loads</p>
                </div>
              </div>

              {(parseResult.sanitizedBuildingCount > 0 || parseResult.sanitizedLocationCount > 0) && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-200 dark:border-amber-800 rounded-lg text-[11px] text-amber-900 dark:text-amber-200 font-bold uppercase">
                  Data Sanitization Applied: {parseResult.sanitizedBuildingCount} blank buildings defaulted to &quot;Estate Overheads&quot; &amp; {parseResult.sanitizedLocationCount} blank locations defaulted to &quot;General Campus&quot;.
                </div>
              )}

              {/* Ingestion Mode */}
              <div className="pt-2">
                <label className="block text-[10px] font-black tracking-widest uppercase text-slate-500 dark:text-slate-400 mb-1.5">
                  Import Action
                </label>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === 'replace'}
                      onChange={() => setImportMode('replace')}
                      className="text-blue-800 dark:text-blue-500"
                    />
                    Replace Current Register
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === 'append'}
                      onChange={() => setImportMode('append')}
                      className="text-blue-800 dark:text-blue-500"
                    />
                    Append to Existing Register
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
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

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/90 border-t-2 border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border-2 border-slate-200 dark:border-slate-700 rounded-lg uppercase tracking-wider cursor-pointer"
          >
            Cancel
          </button>
          
          {parseResult && (
            <button
              type="button"
              onClick={handleConfirmImport}
              className="px-5 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors shadow-xs uppercase tracking-wider cursor-pointer"
            >
              Apply Ingested Register
            </button>
          )}
        </div>

      </div>
    </div>
  );
};
