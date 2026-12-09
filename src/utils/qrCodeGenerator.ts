import QRCode from 'qrcode';
import { AssetItem } from '../types';

/**
 * Generate a direct web URL that opens the read-only asset passport when scanned.
 */
export function getAssetScanUrl(assetId: string): string {
  if (typeof window === 'undefined') return `https://goodenough-estates.ac.uk/?asset=${encodeURIComponent(assetId)}`;
  
  const origin = window.location.origin;
  const pathname = window.location.pathname;
  return `${origin}${pathname}?asset=${encodeURIComponent(assetId)}`;
}

/**
 * Generate a QR Code as a Data URL image (PNG).
 */
export async function generateQrDataUrl(text: string, size = 300): Promise<string> {
  try {
    return await QRCode.toDataURL(text, {
      width: size,
      margin: 1,
      color: {
        dark: '#0f172a', // Deep slate navy for maximum scanner contrast
        light: '#ffffff',
      },
      errorCorrectionLevel: 'M',
    });
  } catch (err) {
    console.error('Failed to generate QR Data URL', err);
    return '';
  }
}

/**
 * Generate a QR Code as an SVG string.
 */
export async function generateQrSvg(text: string): Promise<string> {
  try {
    return await QRCode.toString(text, {
      type: 'svg',
      margin: 1,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
      errorCorrectionLevel: 'M',
    });
  } catch (err) {
    console.error('Failed to generate QR SVG', err);
    return '';
  }
}

/**
 * Render a high-resolution Asset Tag Sticker on an HTML5 canvas and return a downloadable PNG data URL.
 */
export async function renderAssetStickerPng(asset: AssetItem): Promise<string> {
  const canvas = document.createElement('canvas');
  const width = 800;
  const height = 450;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const scanUrl = getAssetScanUrl(asset.id);
  const qrDataUrl = await generateQrDataUrl(scanUrl, 360);

  // Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Outer Border
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, width - 4, height - 4);

  // Top Header Bar
  ctx.fillStyle = '#1e3a8a'; // Goodenough Navy Blue
  ctx.fillRect(4, 4, width - 8, 64);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('GOODENOUGH COLLEGE', 24, 42);

  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = '#bfdbfe';
  ctx.fillText('ESTATES CAFM • ASSET PASSPORT TAG', width - 24, 42);
  ctx.textAlign = 'right';

  // Reset text align
  ctx.textAlign = 'left';

  // Left Content area
  const leftX = 24;
  
  // Asset Code
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('ASSET CODE / IDENTIFIER', leftX, 102);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(asset.assetCode || asset.id, leftX, 134);

  // Description
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('EQUIPMENT DESCRIPTION', leftX, 168);

  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 16px sans-serif';
  // Truncate description if too long
  const desc = asset.assetDescription.length > 38 ? asset.assetDescription.substring(0, 36) + '...' : asset.assetDescription;
  ctx.fillText(desc, leftX, 192);

  // Building & Location
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('LOCATION', leftX, 226);

  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 15px sans-serif';
  const loc = `${asset.building} • ${asset.location}`;
  const locTrunc = loc.length > 40 ? loc.substring(0, 38) + '...' : loc;
  ctx.fillText(locTrunc, leftX, 250);

  // System & Cost Centre
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('SYSTEM / COST CENTRE', leftX, 284);

  ctx.fillStyle = '#334155';
  ctx.font = '14px sans-serif';
  const sysInfo = `${asset.assetSystem}${asset.costCentre ? ` (${asset.costCentre})` : ''}`;
  const sysTrunc = sysInfo.length > 42 ? sysInfo.substring(0, 40) + '...' : sysInfo;
  ctx.fillText(sysTrunc, leftX, 308);

  // SFG20 & PPM Info Pills
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(leftX, 332, 450, 80);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(leftX, 332, 450, 80);

  // Criticality Tier Tag
  const tierColor = asset.sfg20Tier === 'Statutory' ? '#b91c1c' : asset.sfg20Tier === 'Mandatory' ? '#c2410c' : '#475569';
  ctx.fillStyle = tierColor;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(`SFG20: ${asset.sfg20Tier.toUpperCase()} (${asset.sfg20Code || 'GEN'})`, leftX + 16, 360);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(`PPM: ${asset.ppmFrequency.toUpperCase()} • NEXT DUE: ${asset.nextDueDate || 'TBD'}`, leftX + 16, 390);

  // QR Code on the Right
  const qrImg = new Image();
  await new Promise<void>((resolve) => {
    qrImg.onload = () => resolve();
    qrImg.onerror = () => resolve();
    qrImg.src = qrDataUrl;
  });

  const qrSize = 250;
  const qrX = width - qrSize - 32;
  const qrY = 88;

  // QR background border box
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.strokeRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20);

  ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

  // QR prompt label
  ctx.fillStyle = '#1e3a8a';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SCAN FOR LIVE ASSET PASSPORT', qrX + qrSize / 2, qrY + qrSize + 22);

  ctx.fillStyle = '#64748b';
  ctx.font = '10px sans-serif';
  ctx.fillText('& PPM MAINTENANCE SCHEDULE', qrX + qrSize / 2, qrY + qrSize + 38);

  return canvas.toDataURL('image/png');
}
