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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-fadeIn">
      <div className="bg-white rounded-lg shadow-2xl border-2 border-slate-200 w-full max-w-xl overflow-hidden my-8">
        
        {/* Header - Bold Typography */}
        <div className="bg-blue-900 text-white px-6 py-4 flex items-center justify-between border-b-2 border-blue-950">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded bg-blue-800 text-white font-bold shrink-0">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black tracking-tight uppercase">Import CAFM Register</h2>
              <p className="text-xs font-bold text-slate-300 mt-0.5 uppercase tracking-wider">
                Direct client-side ingestion of Excel (.xlsx) files
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-300 hover:text-white p-1 rounded">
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
                  ? 'border-blue-700 bg-blue-50' 
                  : 'border-slate-300 hover:border-blue-700 bg-slate-50'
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
                <div className="p-3 bg-blue-100 text-blue-900 rounded-lg font-bold">
                  <FileSpreadsheet className="w-8 h-8" />
                </div>
                <div>
                  <p className="text-sm font-black uppercase tracking-wider text-slate-900">
                    CLICK TO BROWSE OR DRAG &amp; DROP
                  </p>
                  <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mt-1">
                    Upload &quot;Asset list from Concept Feb2026.xlsx&quot; or CAFM export
                  </p>
                </div>
              </div>
            </div>
          )}

          {loading && (
            <div className="p-8 text-center space-y-3">
              <div className="w-8 h-8 border-4 border-blue-700 border-t-transparent rounded-full animate-spin mx-auto"></div>
              <p className="font-black text-slate-800 uppercase tracking-wider">Parsing workbook &amp; sanitizing registers...</p>
            </div>
          )}

          {error && (
            <div className="p-4 bg-red-50 border-2 border-red-200 rounded-lg text-red-900 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-black uppercase tracking-wider">Parsing Error</p>
                <p className="text-xs text-red-700 font-semibold mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {/* Parsed Result Preview */}
          {parseResult && (
            <div className="space-y-4">
              <div className="p-4 bg-emerald-50 border-2 border-emerald-200 rounded-lg flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-black text-emerald-950 uppercase tracking-wider text-xs">
                    Worksheet Ingested: {parseResult.sheetName}
                  </p>
                  <p className="text-xs text-emerald-800 font-semibold">
                    Successfully extracted <strong className="font-black">{parseResult.totalParsed}</strong> total rows from CAFM sheet.
                  </p>
                </div>
              </div>

              {/* Breakdown Grid */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-slate-50 border-2 border-slate-200 rounded-lg">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Physical Assets</span>
                  <span className="text-xl font-black text-slate-900">{parseResult.physicalCount}</span>
                  <p className="text-[10px] text-slate-500 font-bold uppercase mt-1">Active equipment needing PPMs</p>
                </div>
                <div className="p-3 bg-purple-50 border-2 border-purple-200 rounded-lg">
                  <span className="text-[10px] font-black text-purple-600 uppercase tracking-widest block">Virtual Parents</span>
                  <span className="text-xl font-black text-purple-900">{parseResult.parentCount}</span>
                  <p className="text-[10px] text-purple-700 font-bold uppercase mt-1">Segregated from task loads</p>
                </div>
              </div>

              {(parseResult.sanitizedBuildingCount > 0 || parseResult.sanitizedLocationCount > 0) && (
                <div className="p-3 bg-amber-50 border-2 border-amber-200 rounded-lg text-[11px] text-amber-900 font-bold uppercase">
                  Data Sanitization Applied: {parseResult.sanitizedBuildingCount} blank buildings defaulted to &quot;Estate Overheads&quot; &amp; {parseResult.sanitizedLocationCount} blank locations defaulted to &quot;General Campus&quot;.
                </div>
              )}

              {/* Ingestion Mode */}
              <div className="pt-2">
                <label className="block text-[10px] font-black tracking-widest uppercase text-slate-500 mb-1.5">
                  Import Action
                </label>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800 uppercase">
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === 'replace'}
                      onChange={() => setImportMode('replace')}
                      className="text-blue-800"
                    />
                    Replace Current Register
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800 uppercase">
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === 'append'}
                      onChange={() => setImportMode('append')}
                      className="text-blue-800"
                    />
                    Append to Existing Register
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setParseResult(null)}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 uppercase tracking-wider underline"
                >
                  Choose Different File
                </button>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t-2 border-slate-200 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 bg-white border-2 border-slate-200 rounded-lg uppercase tracking-wider"
          >
            Cancel
          </button>
          
          {parseResult && (
            <button
              type="button"
              onClick={handleConfirmImport}
              className="px-5 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors shadow-xs uppercase tracking-wider"
            >
              Apply Ingested Register
            </button>
          )}
        </div>

      </div>
    </div>
  );
};
