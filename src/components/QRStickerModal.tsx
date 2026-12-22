import React, { useState, useEffect, useMemo } from 'react';
import { AssetItem, CalloutRecord } from '../types';
import {
  PortalRouteParams,
  PublicAssetActiveTicketAlert,
  PublicQrAssetCard,
  PublicReactiveReport,
  TenantBrandingSettings,
} from '../types/tenantPortal';
import {
  buildAssetPortalUrl,
  getContrastingTextColor,
  isSafeLogoUrl,
  publishPublicQrAssetCard,
} from '../services/tenantPortalService';
import {
  generateQrDataUrl,
  renderAssetStickerPng,
  renderBrandedPortalStickerPng,
  getAssetScanUrl,
} from '../utils/qrCodeGenerator';
import { BRAND_ICON_SRC, BRAND_NAME } from '../utils/branding';
import { BrandedPublicPortalPage } from './portal/BrandedPublicPortalPage';
import { sanitizeDocId } from '../utils/storage';
import { SlideOverDrawer } from './shared/SlideOverDrawer';
import {
  X,
  Printer,
  Download,
  QrCode,
  Check,
  Copy,
  ExternalLink,
  Info,
  Search,
  Eye,
  Sliders,
  ShieldCheck,
  Maximize2,
  Minimize2,
} from 'lucide-react';

interface QRStickerModalProps {
  assets: AssetItem[];
  isOpen: boolean;
  onClose: () => void;
  onViewPassport?: (asset: AssetItem) => void;
  branding?: TenantBrandingSettings;
  tenantId?: string;
  isDemoMode?: boolean;
  callouts?: CalloutRecord[];
  publicReports?: PublicReactiveReport[];
  onOpenQrStudioForAsset?: (asset: AssetItem) => void;
  onPublicReportSubmitted?: (report: PublicReactiveReport) => void;
}

type StickerMode = 'fault_portal' | 'asset_passport';

export const QRStickerModal: React.FC<QRStickerModalProps> = ({
  assets,
  isOpen,
  onClose,
  onViewPassport,
  branding,
  tenantId,
  isDemoMode = false,
  callouts = [],
  publicReports = [],
  onOpenQrStudioForAsset,
  onPublicReportSubmitted,
}) => {
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [stickerMode, setStickerMode] = useState<StickerMode>(
    branding ? 'fault_portal' : 'asset_passport'
  );
  const [stickerFormat, setStickerFormat] = useState<'standard' | 'compact'>('standard');
  const [logoFailed, setLogoFailed] = useState(false);
  const [previewAsset, setPreviewAsset] = useState<AssetItem | null>(null);
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [branding?.logoUrl]);

  const effectiveBranding = branding;
  const headerBg = effectiveBranding?.primaryColor || '#0F766E';
  const headerText = getContrastingTextColor(headerBg);
  const hasSafeLogo = Boolean(
    effectiveBranding?.logoUrl && isSafeLogoUrl(effectiveBranding.logoUrl) && !logoFailed
  );

  const filteredList = useMemo(() => {
    if (!searchQuery.trim()) return assets;
    const q = searchQuery.toLowerCase();
    return assets.filter(
      (a) =>
        a.assetCode.toLowerCase().includes(q) ||
        a.assetDescription.toLowerCase().includes(q) ||
        a.building.toLowerCase().includes(q) ||
        a.location.toLowerCase().includes(q)
    );
  }, [assets, searchQuery]);

  const getUrlForAsset = (asset: AssetItem): string => {
    if (stickerMode === 'fault_portal' && effectiveBranding) {
      return buildAssetPortalUrl(effectiveBranding.tenantSlug, asset.id);
    }
    return getAssetScanUrl(asset.id);
  };

  useEffect(() => {
    if (!isOpen || assets.length === 0) return;

    let isMounted = true;

    const generateAll = async () => {
      const map: Record<string, string> = {};
      for (const asset of assets) {
        const url =
          stickerMode === 'fault_portal' && effectiveBranding
            ? buildAssetPortalUrl(effectiveBranding.tenantSlug, asset.id)
            : getAssetScanUrl(asset.id);
        map[asset.id] = await generateQrDataUrl(url, 280);
      }
      if (isMounted) {
        setQrMap(map);
      }

      // Publish zero-PII public asset cards so scanning the QR immediately auto-fills context
      if (stickerMode === 'fault_portal' && tenantId) {
        const batchToPublish = assets.slice(0, 12);
        for (const asset of batchToPublish) {
          publishPublicQrAssetCard(tenantId, asset, !isDemoMode).catch(() => {
            // Non-blocking sync; local cache already updated
          });
        }
      }
    };

    generateAll();

    return () => {
      isMounted = false;
    };
  }, [isOpen, assets, stickerMode, effectiveBranding?.tenantSlug, tenantId, isDemoMode]);

  if (!isOpen || assets.length === 0) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadSinglePng = async (asset: AssetItem) => {
    let dataUrl = '';
    if (stickerMode === 'fault_portal' && effectiveBranding) {
      dataUrl = await renderBrandedPortalStickerPng({
        companyName: effectiveBranding.companyName,
        logoUrl: effectiveBranding.logoUrl,
        primaryColor: effectiveBranding.primaryColor,
        scopeLabel: 'ASSET FAULT QR',
        primaryLabel: `${asset.assetDescription || asset.assetCode} — ${asset.assetCode}`,
        secondaryLabel: `${asset.building} • ${asset.location || 'Main Area'}`,
        qrUrl: buildAssetPortalUrl(effectiveBranding.tenantSlug, asset.id),
      });
    } else {
      dataUrl = await renderAssetStickerPng(asset);
    }
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    const suffix = stickerMode === 'fault_portal' ? 'Portal_QR' : 'Passport_QR';
    link.download = `${suffix}_${asset.assetCode || asset.id}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyLink = (asset: AssetItem) => {
    const url = getUrlForAsset(asset);
    navigator.clipboard.writeText(url).catch(() => {
      // ignore clipboard errors
    });
    setCopiedId(asset.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Build preview route + active ticket alert for the live customer portal preview overlay
  const previewContext = (() => {
    if (!previewAsset || !effectiveBranding) return null;
    const resolvedTenantId = tenantId || effectiveBranding.tenantId;
    const routeParams: PortalRouteParams = {
      portal: effectiveBranding.tenantSlug,
      asset: previewAsset.id,
    };
    const assetCard: PublicQrAssetCard = {
      assetId: sanitizeDocId(previewAsset.id),
      tenantId: resolvedTenantId,
      assetCode: previewAsset.assetCode,
      assetDescription: previewAsset.assetDescription,
      building: previewAsset.building,
      location: previewAsset.location || '',
      assetSystem: previewAsset.assetSystem,
      updatedAt: new Date().toISOString(),
    };
    const matchingOpenReport = publicReports.find(
      (r) =>
        r.status !== 'closed' &&
        (r.assetId === previewAsset.id ||
          (r.assetCode && r.assetCode.toLowerCase() === previewAsset.assetCode.toLowerCase()))
    );
    const matchingOpenCallout = callouts.find(
      (c) =>
        c.status !== 'closed' &&
        (c.assetId === previewAsset.id ||
          c.assetCode.toLowerCase() === previewAsset.assetCode.toLowerCase())
    );
    let activeAlert: PublicAssetActiveTicketAlert | null = null;
    if (matchingOpenReport) {
      activeAlert = {
        assetId: sanitizeDocId(previewAsset.id),
        tenantId: resolvedTenantId,
        referenceNumber: matchingOpenReport.referenceNumber,
        status: matchingOpenReport.status === 'ongoing' ? 'ongoing' : 'active',
        category: matchingOpenReport.category,
        summary: matchingOpenReport.description,
        createdAt: matchingOpenReport.createdAt,
        updatedAt: matchingOpenReport.updatedAt,
      };
    } else if (matchingOpenCallout) {
      activeAlert = {
        assetId: sanitizeDocId(previewAsset.id),
        tenantId: resolvedTenantId,
        referenceNumber: matchingOpenCallout.referenceNumber,
        status: matchingOpenCallout.status === 'ongoing' ? 'ongoing' : 'active',
        category: matchingOpenCallout.tradeCategory || 'Reactive',
        summary: matchingOpenCallout.defectDescription,
        createdAt: matchingOpenCallout.calloutDateTime,
        updatedAt: matchingOpenCallout.updatedAt || matchingOpenCallout.calloutDateTime,
      };
    }
    return { routeParams, assetCard, activeAlert };
  })();

  const companyMonogram = (effectiveBranding?.companyName || BRAND_NAME)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <>
      <SlideOverDrawer
        size="4xl"
        isMaximized={isMaximized}
        closeOnEscape={!previewAsset}
        ariaLabel={
          stickerMode === 'fault_portal'
            ? 'Branded Fault Reporting QR Stickers'
            : 'Engineer Asset Passport QR Tags'
        }
        backdropClassName="print:p-0 print:bg-white print:static"
        panelClassName="print:border-none print:shadow-none print:max-h-none print:max-w-none print:w-full print:h-auto print:rounded-none print:bg-white"
        onClose={onClose}
      >
        {/* Unified Black Window Header (Hidden on Print) */}
        <header className="shrink-0 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 px-5 py-4 print:hidden">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border bg-teal-600/20 border-teal-500/40 text-teal-300">
                <QrCode className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap text-[11px] font-mono text-slate-400">
                  <span className="font-semibold text-teal-300">
                    {(stickerMode === 'fault_portal' && effectiveBranding
                      ? effectiveBranding.companyName
                      : 'ESTATES CAFM'
                    ).toUpperCase()}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="tabular-nums text-slate-300">
                    {assets.length === 1
                      ? '1 QR STICKER'
                      : `${assets.length} QR STICKERS`}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span>
                    {stickerFormat === 'standard' ? '80×45MM' : '50×25MM'}
                  </span>
                </div>
                <h2 className="text-base font-bold tracking-tight text-white mt-0.5 leading-snug truncate">
                  {stickerMode === 'fault_portal'
                    ? 'Branded Fault Reporting QR Stickers'
                    : 'Engineer Asset Passport QR Tags'}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {onOpenQrStudioForAsset && assets.length === 1 && (
                <button
                  type="button"
                  onClick={() => onOpenQrStudioForAsset(assets[0])}
                  className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium transition-colors border border-slate-700 cursor-pointer"
                  title="Open full QR Portals & Stickers Studio"
                >
                  <Sliders className="w-3.5 h-3.5 text-slate-300" />
                  <span>QR Studio</span>
                </button>
              )}

              <button
                type="button"
                id="btn-print-qr-stickers"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Sheet</span>
              </button>

              <button
                type="button"
                onClick={() => setIsMaximized(!isMaximized)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                title={isMaximized ? 'Restore drawer width' : 'Expand drawer'}
                aria-label={isMaximized ? 'Restore drawer width' : 'Expand drawer'}
              >
                {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                title="Close drawer"
                aria-label="Close drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </header>

        {/* Controls & Toolbar (Hidden on Print) */}
        <div className="shrink-0 bg-slate-50/70 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 px-5 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex flex-wrap items-center gap-2.5">
            {effectiveBranding && (
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-white dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setStickerMode('fault_portal')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    stickerMode === 'fault_portal'
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>Fault Reporting QR</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStickerMode('asset_passport')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    stickerMode === 'asset_passport'
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Engineer Passport QR</span>
                </button>
              </div>
            )}

            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-white dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setStickerFormat('standard')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  stickerFormat === 'standard'
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                Standard (80×45mm)
              </button>
              <button
                type="button"
                onClick={() => setStickerFormat('compact')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  stickerFormat === 'compact'
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                Compact (50×25mm)
              </button>
            </div>
          </div>

          {assets.length > 1 && (
            <div className="relative max-w-xs w-full">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter sticker batch…"
                className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-600/15 outline-none"
              />
            </div>
          )}

          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Info className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
            <span>
              {stickerMode === 'fault_portal'
                ? 'Scanning opens your branded zero-login fault form pre-locked to this asset.'
                : 'Scanning opens the internal Read-Only Asset Passport & PPM Schedule.'}
            </span>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 py-5 bg-white dark:bg-slate-900 space-y-5 print:p-0 print:bg-white print:overflow-visible">
          {/* Print Format Guidance */}
          <div className="bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 rounded-xl px-4 py-3 flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300 print:hidden">
            <Printer className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
            <span>
              {stickerMode === 'fault_portal'
                ? 'Formatted for adhesive vinyl labels (Avery 2×4 A4 sheet or thermal roll). Asset tags automatically detect open tickets to prevent duplicate callouts.'
                : 'Formatted for adhesive vinyl label sheets (Avery standard 2×4 grid or thermal roll). Each QR code opens the live CAFM maintenance passport.'}
            </span>
          </div>

            {/* Grid of Printable Stickers */}
            <div
              className={`grid grid-cols-1 ${
                stickerFormat === 'compact' ? 'md:grid-cols-3 print:grid-cols-3' : 'md:grid-cols-2 print:grid-cols-2'
              } gap-5 print:gap-3 print:p-3`}
            >
              {filteredList.map((asset) => {
                const qr = qrMap[asset.id];
                const isCopied = copiedId === asset.id;
                const isFaultPortal = stickerMode === 'fault_portal' && Boolean(effectiveBranding);

                return (
                  <div
                    key={asset.id}
                    className="bg-white rounded-xl border-2 border-slate-900 dark:border-slate-600 shadow-md overflow-hidden flex flex-col justify-between print:break-inside-avoid print:shadow-none print:border-2 print:border-black"
                  >
                    {/* Sticker Top Header Bar */}
                    <div
                      className="px-3.5 py-2 flex items-center justify-between border-b-2 border-slate-900"
                      style={
                        isFaultPortal
                          ? { backgroundColor: headerBg, color: headerText }
                          : { backgroundColor: '#1E3A8A', color: '#FFFFFF' }
                      }
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {isFaultPortal ? (
                          hasSafeLogo && effectiveBranding ? (
                            <img
                              src={effectiveBranding.logoUrl}
                              alt={effectiveBranding.companyName}
                              onError={() => setLogoFailed(true)}
                              className="w-5 h-5 rounded-xs bg-white p-0.5 object-contain shrink-0"
                            />
                          ) : (
                            <span
                              className="w-5 h-5 rounded-xs bg-white text-[9px] font-black flex items-center justify-center shrink-0"
                              style={{ color: headerBg }}
                            >
                              {companyMonogram || 'QR'}
                            </span>
                          )
                        ) : (
                          <img
                            src={BRAND_ICON_SRC}
                            alt={BRAND_NAME}
                            className="w-5 h-5 rounded-xs bg-white p-0.5 object-contain shrink-0"
                          />
                        )}
                        <span className="font-black text-xs tracking-wider uppercase truncate">
                          {isFaultPortal && effectiveBranding
                            ? effectiveBranding.companyName
                            : 'ESTATES CAFM'}
                        </span>
                      </div>
                      <span className="text-[9px] font-black tracking-widest uppercase bg-black/20 px-2 py-0.5 rounded shrink-0">
                        {isFaultPortal ? 'FAULT QR TAG' : 'ASSET PASSPORT'}
                      </span>
                    </div>

                    {/* Sticker Main Body */}
                    <div className="p-3.5 flex items-start gap-3.5 flex-1">
                      <div className="flex-1 space-y-1 text-xs min-w-0">
                        <div>
                          <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block">
                            ASSET TAG
                          </span>
                          <span className="text-sm font-black font-mono text-slate-950 block truncate">
                            {asset.assetCode}
                          </span>
                        </div>

                        <div>
                          <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block">
                            EQUIPMENT
                          </span>
                          <span className="text-xs font-bold text-slate-900 line-clamp-2 leading-tight">
                            {asset.assetDescription}
                          </span>
                        </div>

                        <div className="pt-0.5">
                          <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block">
                            LOCATION
                          </span>
                          <span className="text-[11px] font-bold text-slate-700 truncate block">
                            {asset.building} • {asset.location || 'Main Area'}
                          </span>
                        </div>

                        {!isFaultPortal && (
                          <div className="pt-1.5 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                                asset.sfg20Tier === 'Statutory'
                                  ? 'bg-red-100 text-red-800 border border-red-300'
                                  : asset.sfg20Tier === 'Mandatory'
                                  ? 'bg-orange-100 text-orange-800 border border-orange-300'
                                  : 'bg-slate-100 text-slate-700 border border-slate-300'
                              }`}
                            >
                              SFG20: {asset.sfg20Tier} ({asset.sfg20Code || 'GEN'})
                            </span>
                            <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-blue-100 text-blue-900 border border-blue-200">
                              PPM: {asset.ppmFrequency}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Right QR Code */}
                      <div className="shrink-0 flex flex-col items-center justify-center p-1 bg-white border border-slate-300 rounded-lg shadow-2xs text-center">
                        {qr ? (
                          <img
                            src={qr}
                            alt={`QR for ${asset.assetCode}`}
                            className={stickerFormat === 'compact' ? 'w-20 h-20 object-contain' : 'w-24 h-24 object-contain'}
                          />
                        ) : (
                          <div className="w-24 h-24 bg-slate-100 flex items-center justify-center">
                            <QrCode className="w-6 h-6 text-slate-400" />
                          </div>
                        )}
                        <span className="text-[8px] font-black text-slate-900 uppercase tracking-tight mt-1">
                          {isFaultPortal ? 'SCAN TO REPORT' : 'SCAN PASSPORT'}
                        </span>
                      </div>
                    </div>

                    {/* Printable CTA Footer Strip for Fault Portal Mode */}
                    {isFaultPortal && (
                      <div className="bg-slate-50 border-t border-slate-200 px-3.5 py-1.5 flex items-center justify-between text-[10px] font-bold text-slate-700">
                        <span>Scan to Report a Fault or Breakdown</span>
                        <span className="font-mono text-[9px] text-slate-500">
                          /{effectiveBranding?.tenantSlug}
                        </span>
                      </div>
                    )}

                    {/* Interactive Footer Actions (Hidden on Print) */}
                    <div className="bg-slate-50 dark:bg-slate-800/90 border-t border-slate-200 dark:border-slate-700/80 px-3.5 py-2 flex items-center justify-between gap-2 text-xs print:hidden">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleDownloadSinglePng(asset)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-300 transition-colors cursor-pointer"
                          title="Download high-resolution PNG sticker"
                        >
                          <Download className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                          <span>PNG</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyLink(asset)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-300 transition-colors cursor-pointer"
                          title="Copy QR destination link"
                        >
                          {isCopied ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                          )}
                          <span>{isCopied ? 'Copied' : 'Copy Link'}</span>
                        </button>
                      </div>

                      {isFaultPortal ? (
                        <button
                          type="button"
                          onClick={() => setPreviewAsset(asset)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Preview Page</span>
                        </button>
                      ) : (
                        onViewPassport && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onViewPassport(asset);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                          >
                            <span>Preview Passport</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        {/* Sticky Footer (Hidden on Print) */}
        <footer className="shrink-0 px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/75 flex items-center justify-between gap-3 print:hidden">
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Showing <strong className="font-semibold text-slate-900 dark:text-slate-100">{filteredList.length}</strong> of{' '}
            <strong className="font-semibold text-slate-900 dark:text-slate-100">{assets.length}</strong> stickers
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              Done
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors shadow-2xs cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print Sticker Sheet</span>
            </button>
          </div>
        </footer>
      </SlideOverDrawer>

      {/* Interactive Live Customer Portal Preview Overlay */}
      {previewAsset && previewContext && effectiveBranding && (
        <div className="fixed inset-0 z-[70] bg-slate-950/90 overflow-y-auto print:hidden">
          <div className="sticky top-0 z-10 bg-slate-900 dark:bg-slate-950 text-white px-5 py-3 border-b border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs min-w-0">
              <span className="font-semibold text-blue-400 shrink-0">Live Preview</span>
              <span className="text-slate-600">·</span>
              <span className="truncate text-slate-300 font-mono">
                {buildAssetPortalUrl(effectiveBranding.tenantSlug, previewAsset.id)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPreviewAsset(null)}
              className="px-3 py-1.5 rounded-lg bg-white text-slate-900 hover:bg-slate-100 text-xs font-semibold cursor-pointer shrink-0 transition-colors"
            >
              Close Preview
            </button>
          </div>
          <BrandedPublicPortalPage
            routeParams={previewContext.routeParams}
            previewContext={{
              tenantId: tenantId || effectiveBranding.tenantId,
              branding: effectiveBranding,
              assetCard: previewContext.assetCard,
              activeAlert: previewContext.activeAlert,
            }}
            onReportSubmitted={onPublicReportSubmitted}
          />
        </div>
      )}
    </>
  );
};
