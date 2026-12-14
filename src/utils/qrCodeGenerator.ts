import QRCode from 'qrcode';
import { AssetItem } from '../types';

/**
 * Generate a direct web URL that opens the read-only asset passport when scanned.
 */
export function getAssetScanUrl(assetId: string): string {
  if (typeof window === 'undefined') return `https://jamcollege-estates.ac.uk/?asset=${encodeURIComponent(assetId)}`;
  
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
  ctx.fillText('JAM COLLEGE', 24, 42);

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

  // System
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('SYSTEM / DISCIPLINE', leftX, 284);

  ctx.fillStyle = '#334155';
  ctx.font = '14px sans-serif';
  const sysInfo = `${asset.assetSystem}`;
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

export interface BrandedStickerRenderOptions {
  companyName: string;
  primaryColor: string;
  logoUrl?: string;
  qrUrl: string;
  primaryLabel: string;
  secondaryLabel: string;
  scopeLabel: string;
  footerCta?: string;
}

/**
 * Renders a crisp high-resolution print-ready PNG sticker for Company, Location, or Asset QR codes.
 */
export async function renderBrandedPortalStickerPng(
  options: BrandedStickerRenderOptions
): Promise<string> {
  const canvas = document.createElement('canvas');
  const width = 900;
  const height = 540;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const primary = /^#[0-9A-Fa-f]{6}$/.test(options.primaryColor) ? options.primaryColor : '#0F766E';
  const qrDataUrl = await generateQrDataUrl(options.qrUrl, 360);

  // Clean white sticker card canvas
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Outer crisp border
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, width - 4, height - 4);

  // Top Branded Header Bar
  ctx.fillStyle = primary;
  ctx.fillRect(4, 4, width - 8, 92);

  // Company Logo or Monogram Emblem
  let drewLogo = false;
  if (options.logoUrl) {
    try {
      const logoImg = new Image();
      logoImg.crossOrigin = 'anonymous';
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(() => resolve(), 2000);
        logoImg.onload = () => {
          window.clearTimeout(timer);
          drewLogo = true;
          resolve();
        };
        logoImg.onerror = () => {
          window.clearTimeout(timer);
          resolve();
        };
        logoImg.src = options.logoUrl!;
      });
      if (drewLogo) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(26, 20, 56, 56);
        ctx.drawImage(logoImg, 30, 24, 48, 48);
      }
    } catch {
      drewLogo = false;
    }
  }

  if (!drewLogo) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.fillRect(26, 20, 56, 56);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(26, 20, 56, 56);
    const initials = options.companyName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || 'EC';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(initials, 54, 57);
    ctx.textAlign = 'left';
  }

  // Company Name in Header
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 28px sans-serif';
  const companyTrunc =
    options.companyName.length > 34
      ? `${options.companyName.slice(0, 32)}...`
      : options.companyName;
  ctx.fillText(companyTrunc, 98, 52);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.font = '600 14px sans-serif';
  ctx.fillText(options.scopeLabel.toUpperCase(), 98, 76);

  // Main Body: Left Human-Readable Asset / Location Info
  const leftX = 34;
  ctx.fillStyle = '#64748B';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('TAG / LOCATION IDENTIFIER', leftX, 146);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 30px monospace';
  const primaryTrunc =
    options.primaryLabel.length > 26
      ? `${options.primaryLabel.slice(0, 24)}...`
      : options.primaryLabel;
  ctx.fillText(primaryTrunc, leftX, 186);

  // Secondary label (wrapped to 2 lines cleanly)
  ctx.fillStyle = '#334155';
  ctx.font = '600 20px sans-serif';
  const words = options.secondaryLabel.split(' ');
  const lines: string[] = [];
  let currentLine = '';
  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width > 470 && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) lines.push(currentLine);
  lines.slice(0, 3).forEach((line, idx) => {
    ctx.fillText(line, leftX, 232 + idx * 30);
  });

  // Quick instruction strip
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(leftX, 342, 470, 92);
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.strokeRect(leftX, 342, 470, 92);

  ctx.fillStyle = primary;
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('1. Point your smartphone camera at the QR code', leftX + 18, 376);
  ctx.fillStyle = '#475569';
  ctx.font = '600 14px sans-serif';
  ctx.fillText('2. Choose fault type, add a photo & tap Submit', leftX + 18, 408);

  // Right QR Code Card
  const qrSize = 276;
  const qrX = width - qrSize - 44;
  const qrY = 128;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(qrX - 12, qrY - 12, qrSize + 24, qrSize + 24);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.strokeRect(qrX - 12, qrY - 12, qrSize + 24, qrSize + 24);

  if (qrDataUrl) {
    const qrImg = new Image();
    await new Promise<void>((resolve) => {
      qrImg.onload = () => resolve();
      qrImg.onerror = () => resolve();
      qrImg.src = qrDataUrl;
    });
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
  }

  // Bottom Call-to-Action Footer Bar
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(4, height - 74, width - 8, 70);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 21px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    options.footerCta || 'Scan to Report a Fault or Breakdown',
    width / 2,
    height - 32
  );

  return canvas.toDataURL('image/png');
}

