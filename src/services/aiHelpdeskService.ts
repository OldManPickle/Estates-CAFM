export interface AiHelpdeskHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface AiHelpdeskAssetMatch {
  code: string;
  description: string;
  building: string;
  system: string;
  ppmStatus: string;
  contractor: string;
}

export interface AiHelpdeskWorkspaceStats {
  totalAssets: number;
  overdueCount: number;
  dueSoonCount: number;
  statutoryRedCount: number;
  openCalloutsCount: number;
  openReactiveCount: number;
  myJobsCount: number;
}

export interface AiHelpdeskWorkspaceContext {
  activeView: string;
  userRoleLabel: string;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  canManageJobs: boolean;
  isDemoMode: boolean;
  stats: AiHelpdeskWorkspaceStats;
  buildingsSample: string[];
  topAssetMatches?: AiHelpdeskAssetMatch[];
}

export interface AiHelpdeskPrimaryAction {
  actionId: string;
  buttonLabel: string;
  calloutTitle: string;
  calloutInstruction: string;
  autoNavigate: boolean;
  searchQuery?: string;
}

export interface AiHelpdeskSecondaryAction {
  actionId: string;
  label: string;
}

export interface AiHelpdeskResponse {
  answer: string;
  steps: string[];
  primaryAction: AiHelpdeskPrimaryAction | null;
  secondaryActions: AiHelpdeskSecondaryAction[];
  followUpPrompts: string[];
}

export interface ActiveAiSpotlight {
  actionId: string;
  domSelector: string;
  fallbackSelector?: string;
  calloutTitle: string;
  calloutInstruction: string;
  targetViewLabel?: string;
  nonce: number;
}

export async function askAiHelpdesk(params: {
  message: string;
  history: AiHelpdeskHistoryTurn[];
  context: AiHelpdeskWorkspaceContext;
  signal?: AbortSignal;
}): Promise<AiHelpdeskResponse> {
  const response = await fetch('/api/ai-helpdesk', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: params.message,
      history: params.history.slice(-8),
      context: params.context,
    }),
    signal: params.signal,
  });

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const serverMessage =
      payload &&
      typeof payload === 'object' &&
      'error' in payload &&
      typeof (payload as { error?: unknown }).error === 'string'
        ? (payload as { error: string }).error
        : `Helpdesk request failed (${response.status}).`;
    throw new Error(serverMessage);
  }

  const data = payload as Partial<AiHelpdeskResponse>;
  return {
    answer: typeof data.answer === 'string' ? data.answer : '',
    steps: Array.isArray(data.steps) ? data.steps : [],
    primaryAction: data.primaryAction ?? null,
    secondaryActions: Array.isArray(data.secondaryActions) ? data.secondaryActions : [],
    followUpPrompts: Array.isArray(data.followUpPrompts) ? data.followUpPrompts : [],
  };
}
