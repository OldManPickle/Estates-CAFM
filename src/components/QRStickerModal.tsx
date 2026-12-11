import React, { useState, useEffect } from 'react';
import { AssetItem } from '../types';
import { generateQrDataUrl, renderAssetStickerPng, getAssetScanUrl } from '../utils/qrCodeGenerator';
import { toNaturalLanguageSystem } from '../utils/assetSystems';
import { BRAND_ICON_SRC, BRAND_NAME } from '../utils/branding';
import {
  X,
  Printer,
  Download,
  QrCode,
  Check,
  Copy,
  ExternalLink,
  Layers,
  Sparkles,
  Info,
  Search
} from 'lucide-react';

interface QRStickerModalProps {
  assets: AssetItem[];
  isOpen: boolean;
  onClose: () => void;
  onViewPassport?: (asset: AssetItem) => void;
}

export const QRStickerModal: React.FC<QRStickerModalProps> = ({
  assets,
  isOpen,
  onClose,
  onViewPassport,
}) => {
  const [selectedAssetIndex, setSelectedAssetIndex] = useState<number>(0);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [isGenerating, setIsGenerating] = useState<boolean>(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [stickerFormat, setStickerFormat] = useState<'standard' | 'compact'>('standard');

  const filteredList = assets.filter((a) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      a.assetCode.toLowerCase().includes(q) ||
      a.assetDescription.toLowerCase().includes(q) ||
      a.building.toLowerCase().includes(q) ||
      a.location.toLowerCase().includes(q)
    );
  });

  const activeAsset = filteredList[selectedAssetIndex] || filteredList[0] || assets[0];

  useEffect(() => {
    if (!isOpen || assets.length === 0) return;

    let isMounted = true;
    setIsGenerating(true);

    const generateAll = async () => {
      const map: Record<string, string> = {};
      // Generate QR data URLs
      for (const asset of assets) {
        const url = getAssetScanUrl(asset.id);
        const dataUrl = await generateQrDataUrl(url, 280);
        map[asset.id] = dataUrl;
      }
      if (isMounted) {
        setQrMap(map);
        setIsGenerating(false);
      }
    };

    generateAll();

    return () => {
      isMounted = false;
    };
  }, [isOpen, assets]);

  if (!isOpen || assets.length === 0) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadSinglePng = async (asset: AssetItem) => {
    const dataUrl = await renderAssetStickerPng(asset);
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `QR_Sticker_${asset.assetCode || asset.id}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyLink = (asset: AssetItem) => {
    const url = getAssetScanUrl(asset.id);
    navigator.clipboard.writeText(url);
    setCopiedId(asset.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 dark:bg-slate-950/85 backdrop-blur-xs overflow-y-auto animate-fadeIn print:p-0 print:bg-white print:static">
      
      {/* Printable Sheet Wrapper (Hidden on screen when in interactive modal mode, visible on print) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl border-2 border-slate-200 dark:border-slate-700 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden animate-scaleUp print:border-none print:shadow-none print:max-h-none print:max-w-none print:w-full print:rounded-none print:bg-white">
        
        {/* Modal Header (Hidden on Print) */}
        <div className="bg-blue-900 dark:bg-blue-950 text-white px-5 py-4 flex items-center justify-between gap-3 border-b-4 border-blue-950 dark:border-slate-800 print:hidden">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center border border-blue-700 shadow-inner p-1 shrink-0">
              <img
                src={BRAND_ICON_SRC}
                alt={BRAND_NAME}
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black tracking-widest text-blue-200 uppercase bg-blue-950/60 px-2 py-0.5 rounded border border-blue-700">
                  ESTATES CAFM
                </span>
                <span className="text-[10px] font-bold text-cyan-200">
                  {assets.length === 1 ? '1 Asset Tag Sticker' : `${assets.length} Asset Tag Stickers`}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-black tracking-tight text-white mt-0.5">
                Generate QR Code Stickers &amp; Asset Tags
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              id="btn-print-qr-stickers"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-800 hover:bg-blue-700 text-white rounded-lg text-xs font-black transition border border-blue-700 cursor-pointer shadow-xs uppercase tracking-wider"
            >
              <Printer className="w-4 h-4 text-cyan-300" />
              <span>Print Sticker Sheet</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-blue-200 hover:text-white hover:bg-blue-800 rounded-lg transition cursor-pointer"
              title="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Controls & Toolbar (Hidden on Print) */}
        <div className="bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs font-bold text-slate-700 dark:text-slate-300 print:hidden">
          <div className="flex items-center gap-3">
            <span className="text-slate-500 dark:text-slate-400 uppercase text-[10px] tracking-wider font-black">Layout:</span>
            <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 p-0.5 bg-white dark:bg-slate-900 shadow-2xs">
              <button
                type="button"
                onClick={() => setStickerFormat('standard')}
                className={`px-3 py-1 text-xs font-bold rounded-md transition cursor-pointer ${
                  stickerFormat === 'standard' ? 'bg-blue-900 dark:bg-blue-600 text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                Standard Industrial (80x45mm)
              </button>
              <button
                type="button"
                onClick={() => setStickerFormat('compact')}
                className={`px-3 py-1 text-xs font-bold rounded-md transition cursor-pointer ${
                  stickerFormat === 'compact' ? 'bg-blue-900 dark:bg-blue-600 text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                Compact Valve/Luminaire (50x25mm)
              </button>
            </div>
          </div>

          {assets.length > 1 && (
            <div className="relative max-w-xs w-full">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter sticker batch..."
                className="w-full pl-8 pr-3 py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-blue-700"
              />
            </div>
          )}

          <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <Info className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
            <span>Scanning opens the live Read-Only Asset Passport &amp; PPM Schedule.</span>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 bg-slate-50 dark:bg-slate-950/70 space-y-6 print:p-0 print:bg-white print:overflow-visible">
          
          {/* Notice Banner */}
          <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/70 rounded-xl p-3.5 flex items-center justify-between gap-3 text-xs text-blue-950 dark:text-blue-200 print:hidden">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
              <span>
                Ready to print on adhesive vinyl label sheets (Avery standard 2x4 grid or thermal roll). Each QR code directly accesses the live CAFM maintenance history.
              </span>
            </div>
          </div>

          {/* Grid of Printable Stickers (intentionally white paper surface for accurate print preview) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:grid-cols-2 print:gap-4 print:p-4">
            {filteredList.map((asset) => {
              const qr = qrMap[asset.id];
              const scanUrl = getAssetScanUrl(asset.id);
              const isCopied = copiedId === asset.id;

              return (
                <div
                  key={asset.id}
                  className="bg-white rounded-xl border-2 border-slate-900 dark:border-slate-600 shadow-md overflow-hidden flex flex-col justify-between print:break-inside-avoid print:shadow-none print:border-2 print:border-black"
                >
                  {/* Sticker Top Header Bar */}
                  <div className="bg-blue-900 text-white px-3.5 py-2 flex items-center justify-between border-b-2 border-slate-900 print:bg-blue-950">
                    <div className="flex items-center gap-2">
                      <img
                        src={BRAND_ICON_SRC}
                        alt={BRAND_NAME}
                        className="w-5 h-5 rounded-xs bg-white p-0.5 object-contain shrink-0"
                      />
                      <span className="font-black text-xs tracking-wider uppercase text-white">
                        ESTATES CAFM
                      </span>
                    </div>
                    <span className="text-[9px] font-black tracking-widest text-cyan-200 uppercase bg-blue-950/80 px-2 py-0.5 rounded border border-blue-700">
                      ASSET PASSPORT TAG
                    </span>
                  </div>

                  {/* Sticker Main Body */}
                  <div className="p-3.5 flex items-start gap-3.5 flex-1">
                    {/* Left Details */}
                    <div className="flex-1 space-y-1 text-xs">
                      <div>
                        <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block">
                          ASSET CODE
                        </span>
                        <span className="text-sm font-black font-mono text-slate-950 block">
                          {asset.assetCode}
                        </span>
                      </div>

                      <div>
                        <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block">
                          DESCRIPTION
                        </span>
                        <span className="text-xs font-bold text-slate-900 line-clamp-2 leading-tight">
                          {asset.assetDescription}
                        </span>
                      </div>

                      <div className="pt-1">
                        <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block">
                          LOCATION
                        </span>
                        <span className="text-[11px] font-bold text-slate-700 truncate block">
                          {asset.building} • {asset.location}
                        </span>
                      </div>

                      {/* SFG20 & PPM Frequency Strip */}
                      <div className="pt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                          asset.sfg20Tier === 'Statutory' ? 'bg-red-100 text-red-800 border border-red-300' :
                          asset.sfg20Tier === 'Mandatory' ? 'bg-orange-100 text-orange-800 border border-orange-300' :
                          'bg-slate-100 text-slate-700 border border-slate-300'
                        }`}>
                          SFG20: {asset.sfg20Tier} ({asset.sfg20Code || 'GEN'})
                        </span>

                        <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-blue-100 text-blue-900 border border-blue-200">
                          PPM: {asset.ppmFrequency}
                        </span>
                      </div>
                    </div>

                    {/* Right QR Code */}
                    <div className="shrink-0 flex flex-col items-center justify-center p-1 bg-white border border-slate-300 rounded-lg shadow-2xs text-center">
                      {qr ? (
                        <img 
                          src={qr} 
                          alt={`QR for ${asset.assetCode}`} 
                          className="w-24 h-24 object-contain" 
                        />
                      ) : (
                        <div className="w-24 h-24 bg-slate-100 flex items-center justify-center">
                          <QrCode className="w-6 h-6 text-slate-400 animate-pulse" />
                        </div>
                      )}
                      <span className="text-[8px] font-black text-blue-950 uppercase tracking-tight mt-1">
                        SCAN PASSPORT
                      </span>
                    </div>
                  </div>

                  {/* Sticker Footer Actions (Hidden on Print) */}
                  <div className="bg-slate-100 dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 px-3.5 py-2 flex items-center justify-between gap-2 text-xs font-bold print:hidden">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDownloadSinglePng(asset)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:text-blue-900 dark:hover:text-blue-300 cursor-pointer"
                        title="Download High-Resolution PNG Sticker"
                      >
                        <Download className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                        <span>Download PNG</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyLink(asset)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:text-blue-900 dark:hover:text-blue-300 cursor-pointer"
                        title="Copy mobile QR scan link"
                      >
                        {isCopied ? <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3 h-3 text-slate-500 dark:text-slate-400" />}
                        <span>{isCopied ? 'Copied' : 'Copy Link'}</span>
                      </button>
                    </div>

                    {onViewPassport && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onViewPassport(asset);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-black text-blue-800 dark:text-blue-300 hover:text-blue-950 dark:hover:text-blue-200 underline cursor-pointer"
                      >
                        <span>Preview Passport</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

        </div>

        {/* Modal Footer (Hidden on Print) */}
        <div className="p-4 bg-white dark:bg-slate-900 border-t-2 border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 print:hidden">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-bold">
            Showing <strong className="text-slate-900 dark:text-white">{filteredList.length}</strong> of <strong className="text-slate-900 dark:text-white">{assets.length}</strong> stickers
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-black text-white bg-blue-800 hover:bg-blue-900 dark:bg-blue-700 dark:hover:bg-blue-600 rounded-lg transition uppercase tracking-wider cursor-pointer shadow-xs"
            >
              <Printer className="w-4 h-4" />
              <span>Print Sticker Sheet</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border-2 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 rounded-lg transition uppercase cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
