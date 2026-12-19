export type HelpdeskCategoryId =
  | 'quick-start'
  | 'asset-management'
  | 'sfg20-compliance'
  | 'ppm-schedules'
  | 'work-orders'
  | 'contractors'
  | 'data-hub'
  | 'admin-backups';

export type HelpdeskActionId =
  | 'open_home'
  | 'open_register'
  | 'open_new_asset'
  | 'open_ppm_schedule'
  | 'open_reactive'
  | 'open_callouts'
  | 'open_audit_trail'
  | 'open_my_jobs'
  | 'open_risk'
  | 'open_contractors'
  | 'open_data_hub'
  | 'open_import_assets'
  | 'open_changelog'
  | 'open_customize_nav'
  | 'open_users'
  | 'open_companies'
  | 'open_standards'
  | 'open_sop'
  | 'open_tour'
  | 'open_cloud_sync'
  | 'open_qr_stickers'
  | 'open_occupant_portal'
  | 'open_engineer_mobile';

export interface HelpdeskActionMeta {
  id: HelpdeskActionId;
  label: string;
  description: string;
  categoryId: HelpdeskCategoryId;
}

export interface KnowledgeBaseCategory {
  id: HelpdeskCategoryId;
  title: string;
  shortTitle: string;
  description: string;
  iconKey:
    | 'compass'
    | 'layers'
    | 'shield'
    | 'calendar'
    | 'wrench'
    | 'users'
    | 'database'
    | 'lock';
}

export interface KnowledgeBaseArticle {
  id: string;
  categoryId: HelpdeskCategoryId;
  title: string;
  summary: string;
  keywords: string[];
  steps: string[];
  tips?: string[];
  targetAction?: HelpdeskActionId;
  secondaryAction?: HelpdeskActionId;
}

export type HelpdeskResponseMode = 'answer' | 'clarify' | 'confirm';

export type HelpdeskConfirmationState = 'pending' | 'confirmed' | 'refined';

export interface HelpdeskSuggestedAction {
  actionId: HelpdeskActionId;
  label: string;
}

export interface HelpdeskMessage {
  id: string;
  sessionId: string;
  ownerUid: string;
  role: 'user' | 'assistant';
  text: string;
  mode?: HelpdeskResponseMode;
  detectedCategory?: HelpdeskCategoryId;
  confirmationQuestion?: string;
  confirmationState?: HelpdeskConfirmationState;
  quickReplies?: string[];
  suggestedActions?: HelpdeskSuggestedAction[];
  relatedArticleIds?: string[];
  createdAt: string;
}

export interface HelpdeskSession {
  id: string;
  ownerUid: string;
  title: string;
  categoryId: HelpdeskCategoryId;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface HelpdeskAskHistoryItem {
  role: 'user' | 'assistant';
  text: string;
  confirmationQuestion?: string;
  mode?: HelpdeskResponseMode;
}

export interface HelpdeskAskRequest {
  message: string;
  history: HelpdeskAskHistoryItem[];
  activeView?: string;
  selectedCategory?: HelpdeskCategoryId | null;
  confirmationAction?: 'confirm' | 'refine' | null;
}

export interface HelpdeskAskResponse {
  mode: HelpdeskResponseMode;
  detectedCategory: HelpdeskCategoryId;
  reply: string;
  confirmationQuestion: string;
  quickReplies: string[];
  suggestedActions: HelpdeskSuggestedAction[];
  relatedArticleIds: string[];
}
