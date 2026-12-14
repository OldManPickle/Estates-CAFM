export type PublicFaultCategory =
  | 'HVAC'
  | 'Plumbing'
  | 'Electrical'
  | 'Fabric'
  | 'Fire/Safety'
  | 'Other';

export type PublicFaultUrgency = 'Routine' | 'Urgent';

export type QrStickerScope = 'company' | 'location' | 'asset';

export interface TenantBrandingSettings {
  tenantId: string;
  companyName: string;
  tenantSlug: string;
  logoUrl: string;
  primaryColor: string; // Hex string e.g. #0F766E
  welcomeMessage: string;
  emergencyBannerText: string;
  sites: string[];
  updatedAt: string;
  updatedBy?: string;
}

export interface PortalSlugLookup {
  tenantSlug: string;
  tenantId: string;
  companyName: string;
  updatedAt: string;
}

export interface PublicQrAssetCard {
  assetId: string;
  tenantId: string;
  assetCode: string;
  assetDescription: string;
  building: string;
  location: string;
  assetSystem?: string;
  updatedAt: string;
}

export interface PublicAssetActiveTicketAlert {
  assetId: string;
  tenantId: string;
  referenceNumber: string; // e.g. RX-1042 or CAL-2026-0042
  status: 'active' | 'ongoing';
  category: string;
  summary: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicReactiveReport {
  id: string; // Document ID, e.g. RX-4821
  referenceNumber: string; // e.g. RX-4821
  tenantId: string;
  tenantSlug: string;
  site: string;
  location: string;
  assetId?: string;
  assetCode?: string;
  assetDescription?: string;
  category: PublicFaultCategory;
  urgency: PublicFaultUrgency;
  description: string;
  reporterName?: string;
  reporterEmail?: string;
  photoThumbnail?: string; // Compressed JPEG data URL (<= 90KB)
  status: 'active' | 'ongoing' | 'closed';
  slaTargetLabel: string;
  convertedCalloutId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PortalRouteParams {
  portal: string; // tenantSlug or tenantId
  site?: string;
  loc?: string;
  asset?: string;
}

export interface PublicReportSubmitInput {
  tenantId: string;
  tenantSlug: string;
  site: string;
  location: string;
  assetId?: string;
  assetCode?: string;
  assetDescription?: string;
  category: PublicFaultCategory;
  urgency: PublicFaultUrgency;
  description: string;
  reporterName?: string;
  reporterEmail?: string;
  photoThumbnail?: string;
}

export interface StickerPrintItem {
  id: string;
  scope: QrStickerScope;
  url: string;
  primaryLabel: string; // e.g. BLR-LH-01 or Kitchen / Washroom or General Helpdesk
  secondaryLabel: string; // e.g. London House · Basement Plant Room
  assetCode?: string;
  assetId?: string;
  siteName?: string;
  locationName?: string;
}
