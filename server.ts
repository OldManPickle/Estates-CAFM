import express from 'express';
import type { Request, Response } from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  AI_HELPDESK_ACTIONS,
  getAiHelpdeskActionById,
  type AiHelpdeskActionTarget,
} from './src/data/aiHelpdeskCatalog.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

let cachedAiClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedAiClient || cachedApiKey !== apiKey) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedApiKey = apiKey;
  }
  return cachedAiClient;
}

interface HelpdeskHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

interface HelpdeskAssetMatch {
  code: string;
  description: string;
  building: string;
  system: string;
  ppmStatus: string;
  contractor: string;
}

interface HelpdeskWorkspaceContext {
  activeView?: string;
  userRoleLabel?: string;
  isAdmin?: boolean;
  isSuperAdmin?: boolean;
  canManageJobs?: boolean;
  isDemoMode?: boolean;
  stats?: {
    totalAssets?: number;
    overdueCount?: number;
    dueSoonCount?: number;
    statutoryRedCount?: number;
    openCalloutsCount?: number;
    openReactiveCount?: number;
    myJobsCount?: number;
  };
  buildingsSample?: string[];
  topAssetMatches?: HelpdeskAssetMatch[];
}

function isActionPermitted(action: AiHelpdeskActionTarget, ctx: HelpdeskWorkspaceContext): boolean {
  if (action.requiresSuperAdmin && (!ctx.isSuperAdmin || ctx.isDemoMode)) return false;
  if (action.requiresAdmin && (!ctx.isAdmin || ctx.isDemoMode)) return false;
  if (action.requiresManager && !ctx.canManageJobs) return false;
  return true;
}

function buildSystemInstruction(ctx: HelpdeskWorkspaceContext): string {
  const catalogLines = AI_HELPDESK_ACTIONS.map((action) => {
    const permitted = isActionPermitted(action, ctx);
    const permTag = !permitted
      ? action.requiresSuperAdmin
        ? ' [RESTRICTED: Super Admin only]'
        : action.requiresAdmin
        ? ' [RESTRICTED: Company Admin only]'
        : ' [RESTRICTED: Manager or Admin only]'
      : '';
    const searchTag = action.supportsSearchPrefill ? ' [supports searchQuery]' : '';
    return `- ${action.id} (view: ${action.targetView})${permTag}${searchTag}: ${action.label} — ${action.summary}`;
  }).join('\n');

  const stats = ctx.stats || {};
  const assetMatchesText =
    ctx.topAssetMatches && ctx.topAssetMatches.length > 0
      ? ctx.topAssetMatches
          .slice(0, 8)
          .map(
            (a) =>
              `  * ${a.code} | ${a.description} | Building: ${a.building} | System: ${a.system} | PPM: ${a.ppmStatus} | Contractor: ${a.contractor}`
          )
          .join('\n')
      : '  (No direct asset code/name matches pre-fetched for this prompt.)';

  const buildingsText =
    ctx.buildingsSample && ctx.buildingsSample.length > 0
      ? ctx.buildingsSample.slice(0, 15).join(', ')
      : 'Not provided';

  return `You are the built-in AI Helpdesk & Guided Navigator for the Estates & Facilities CAFM Compliance Platform.
Your job is to help staff search the workspace, learn how features work, and immediately take them to the exact screen and highlight the exact button or control they need.

CURRENT USER CONTEXT:
- Active screen: ${ctx.activeView || 'home'}
- Role: ${ctx.userRoleLabel || 'Standard User'}${ctx.isDemoMode ? ' (Demo Mode)' : ''}
- Permissions: isAdmin=${Boolean(ctx.isAdmin)}, isSuperAdmin=${Boolean(ctx.isSuperAdmin)}, canManageJobs=${Boolean(ctx.canManageJobs)}
- Workspace metrics: ${stats.totalAssets ?? 0} total assets, ${stats.overdueCount ?? 0} overdue PPMs, ${stats.dueSoonCount ?? 0} due soon, ${stats.statutoryRedCount ?? 0} statutory SFG20 Red assets, ${stats.openCalloutsCount ?? 0} open contractor callouts, ${stats.openReactiveCount ?? 0} open in-house reactive jobs, ${stats.myJobsCount ?? 0} My Jobs cards.
- Sample buildings: ${buildingsText}
- Matching assets from live register for this question:
${assetMatchesText}

VERIFIED ACTION CATALOG (ONLY use exact actionId values from this list):
${catalogLines}

STRICT RESPONSE RULES:
1. Keep "answer" concise, warm, direct, and practical (2–4 plain-English sentences). Never use markdown code blocks or raw CSS selectors in your prose.
2. Provide 1–4 short, clear "steps" when explaining a workflow (or an empty array if unnecessary).
3. Whenever the user wants to find something, open a screen, search equipment, or learn where a button/tool is, select the single best PERMITTED actionId from the catalog as "primaryAction".
   - NEVER return a RESTRICTED actionId as "primaryAction". If the user asks about a restricted feature, clearly explain what role is required and omit primaryAction (or point to an allowed related view).
   - Set "autoNavigate": true whenever the user asks "take me to", "go to", "open", "where is", "show me", "find", "search", or asks how to do a specific action right now. Set "autoNavigate": false only for purely conceptual questions (like explaining SFG20 tiers) where they might want to read first.
   - If using "search-assets", populate "searchQuery" with the clean search term (e.g. an asset code, building name, equipment keyword like "boiler", or contractor name) so the Asset Register filters automatically. Otherwise set "searchQuery" to "".
   - Write "calloutTitle" (3–6 words) and "calloutInstruction" (1 concise sentence telling the user exactly what to click or type in the highlighted control).
4. Optionally include up to 2 permitted "secondaryActions" if closely related.
5. Always include 2–3 helpful, short "followUpPrompts" the user could ask next.`;
}

const AI_HELPDESK_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    answer: { type: 'string' },
    steps: {
      type: 'array',
      items: { type: 'string' },
    },
    primaryAction: {
      type: 'object',
      properties: {
        actionId: { type: 'string' },
        buttonLabel: { type: 'string' },
        calloutTitle: { type: 'string' },
        calloutInstruction: { type: 'string' },
        autoNavigate: { type: 'boolean' },
        searchQuery: { type: 'string' },
      },
      required: [
        'actionId',
        'buttonLabel',
        'calloutTitle',
        'calloutInstruction',
        'autoNavigate',
      ],
    },
    secondaryActions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          actionId: { type: 'string' },
          label: { type: 'string' },
        },
        required: ['actionId', 'label'],
      },
    },
    followUpPrompts: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: ['answer', 'steps', 'secondaryActions', 'followUpPrompts'],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/ai-helpdesk', async (req: Request, res: Response) => {
    try {
      const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
      if (!rawMessage) {
        res.status(400).json({ error: 'Please enter a question for the Helpdesk.' });
        return;
      }
      const message = rawMessage.slice(0, 1200);

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Helpdesk is not configured yet. Please add GEMINI_API_KEY in Settings > Secrets and retry.',
        });
        return;
      }

      const history: HelpdeskHistoryItem[] = Array.isArray(req.body?.history)
        ? req.body.history
            .filter(
              (item: unknown): item is HelpdeskHistoryItem =>
                Boolean(item) &&
                typeof item === 'object' &&
                ((item as HelpdeskHistoryItem).role === 'user' ||
                  (item as HelpdeskHistoryItem).role === 'assistant') &&
                typeof (item as HelpdeskHistoryItem).text === 'string'
            )
            .slice(-8)
        : [];

      const context: HelpdeskWorkspaceContext =
        req.body?.context && typeof req.body.context === 'object' ? req.body.context : {};

      const historyTranscript =
        history.length > 0
          ? `Recent conversation:\n${history
              .map(
                (turn) =>
                  `${turn.role === 'user' ? 'User' : 'Helpdesk'}: ${turn.text.slice(0, 400)}`
              )
              .join('\n')}\n\nCurrent user question:\n${message}`
          : message;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: historyTranscript,
        system_instruction: buildSystemInstruction(context),
        store: false,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: AI_HELPDESK_RESPONSE_SCHEMA,
        },
      });

      const rawText = (interaction.output_text || '').trim();
      if (!rawText) {
        res.status(502).json({
          error: 'The Helpdesk returned an empty response. Please try asking again.',
        });
        return;
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        const jsonMatch = rawText.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
          res.status(502).json({
            error: 'Could not parse the Helpdesk response. Please try again.',
          });
          return;
        }
        parsed = JSON.parse(jsonMatch[0]);
      }

      const answer =
        typeof parsed.answer === 'string' && parsed.answer.trim()
          ? parsed.answer.trim()
          : 'I found the relevant area of the platform for you.';

      const steps = Array.isArray(parsed.steps)
        ? parsed.steps
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim())
            .slice(0, 4)
        : [];

      let primaryAction: {
        actionId: string;
        buttonLabel: string;
        calloutTitle: string;
        calloutInstruction: string;
        autoNavigate: boolean;
        searchQuery?: string;
      } | null = null;

      if (parsed.primaryAction && typeof parsed.primaryAction === 'object') {
        const candidate = parsed.primaryAction as Record<string, unknown>;
        const candidateId = typeof candidate.actionId === 'string' ? candidate.actionId.trim() : '';
        const catalogAction = getAiHelpdeskActionById(candidateId);
        if (catalogAction && isActionPermitted(catalogAction, context)) {
          const searchQuery =
            catalogAction.supportsSearchPrefill && typeof candidate.searchQuery === 'string'
              ? candidate.searchQuery.trim().slice(0, 120)
              : undefined;
          primaryAction = {
            actionId: catalogAction.id,
            buttonLabel:
              typeof candidate.buttonLabel === 'string' && candidate.buttonLabel.trim()
                ? candidate.buttonLabel.trim().slice(0, 64)
                : catalogAction.label,
            calloutTitle:
              typeof candidate.calloutTitle === 'string' && candidate.calloutTitle.trim()
                ? candidate.calloutTitle.trim().slice(0, 72)
                : catalogAction.label,
            calloutInstruction:
              typeof candidate.calloutInstruction === 'string' && candidate.calloutInstruction.trim()
                ? candidate.calloutInstruction.trim().slice(0, 220)
                : catalogAction.summary,
            autoNavigate: Boolean(candidate.autoNavigate),
            ...(searchQuery ? { searchQuery } : {}),
          };
        }
      }

      const secondaryActions = Array.isArray(parsed.secondaryActions)
        ? parsed.secondaryActions
            .map((item) => {
              if (!item || typeof item !== 'object') return null;
              const rec = item as Record<string, unknown>;
              const id = typeof rec.actionId === 'string' ? rec.actionId.trim() : '';
              const catalogAction = getAiHelpdeskActionById(id);
              if (!catalogAction || !isActionPermitted(catalogAction, context)) return null;
              if (primaryAction && primaryAction.actionId === catalogAction.id) return null;
              return {
                actionId: catalogAction.id,
                label:
                  typeof rec.label === 'string' && rec.label.trim()
                    ? rec.label.trim().slice(0, 56)
                    : catalogAction.label,
              };
            })
            .filter((x): x is { actionId: string; label: string } => x !== null)
            .slice(0, 2)
        : [];

      const followUpPrompts = Array.isArray(parsed.followUpPrompts)
        ? parsed.followUpPrompts
            .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
            .map((p) => p.trim().slice(0, 90))
            .slice(0, 3)
        : [];

      res.json({
        answer,
        steps,
        primaryAction,
        secondaryActions,
        followUpPrompts,
      });
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;
      console.error('AI Helpdesk route error:', err);

      if (status === 401 || status === 403) {
        res.status(503).json({
          error:
            'Helpdesk authentication failed. Please verify GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error: 'Helpdesk is temporarily busy due to rate limits. Please wait a moment and retry.',
        });
        return;
      }

      res.status(500).json({
        error: 'Unable to reach the Helpdesk right now. Please try again in a moment.',
      });
    }
  });

  const httpServer = http.createServer(app);

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      plugins: disableHmr
        ? [
            {
              name: 'disable-hmr-client-ws',
              enforce: 'post',
              transform(code, id) {
                if (id.includes('vite/dist/client/client.mjs')) {
                  return code.replace(
                    /const transport = normalizeModuleRunnerTransport\([\s\S]*?\n(?=\s*let willUnload = false;)/,
                    'const transport = normalizeModuleRunnerTransport({ connect() {}, disconnect() {}, send() {} });\n'
                  );
                }
                return undefined;
              },
            },
          ]
        : [],
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Estates CAFM server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Estates CAFM server:', err);
  process.exit(1);
});
