import express from 'express';
import type { Request, Response } from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  buildHelpdeskKnowledgeContext,
  getViewFriendlyName,
  HELPDESK_ACTIONS,
  KNOWLEDGE_BASE_ARTICLES,
  KNOWLEDGE_BASE_CATEGORIES,
  VALID_HELPDESK_ACTION_IDS,
} from './src/data/helpdeskKnowledgeBase.ts';
import type {
  HelpdeskActionId,
  HelpdeskAskHistoryItem,
  HelpdeskAskRequest,
  HelpdeskAskResponse,
  HelpdeskCategoryId,
  HelpdeskResponseMode,
  HelpdeskSuggestedAction,
} from './src/types/helpdesk.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const VALID_CATEGORY_IDS = new Set<HelpdeskCategoryId>(
  KNOWLEDGE_BASE_CATEGORIES.map((c) => c.id)
);
const VALID_ARTICLE_IDS = new Set<string>(KNOWLEDGE_BASE_ARTICLES.map((a) => a.id));
const VALID_ACTION_SET = new Set<HelpdeskActionId>(VALID_HELPDESK_ACTION_IDS);

const KNOWLEDGE_CONTEXT = buildHelpdeskKnowledgeContext();

const HELPDESK_SYSTEM_INSTRUCTION = `You are the built-in Estates CAFM AI Helpdesk Agent.
Your sole role is to help users understand and use every section, tab, filter, workflow, and administrative option of this Estates CAFM platform using clear, friendly, practical natural language.

STRICT RULES:
1. Ground every answer exclusively in the Estates CAFM Knowledge Base below. Never invent buttons, menus, or features that do not exist. Use the exact current UI labels: "Home", "Asset Register", "PPM Schedule", "In-House Reactives", "Contractor Callouts", "My Jobs", "Contractors & Suppliers", "Risk & Compliance", "Data Hub", "Change Log", "Users", "Companies", "Standards", "SOP", and "Tour".
2. Clarification & Confirmation Behavior:
   - When the user's question is broad, ambiguous, short (e.g., "how do I log a job?", "help with exports", "QR codes", "backups", "compliance"), or could reasonably refer to two or more workflows, DO NOT guess blindly.
   - Instead, set mode to "confirm" (if you have a strong best guess you want the user to confirm) OR "clarify" (if you need them to choose between 2-4 options).
   - Provide a concise, helpful framing reply (1-3 sentences), set "confirmationQuestion" to a direct confirmation question starting naturally (e.g., "Just to confirm — are you asking about logging an internal breakdown in In-House Reactives, or dispatching an external vendor in Contractor Callouts?"), and provide 2 to 4 short clickable "quickReplies" (under 10 words each) so the user can narrow or confirm with one tap.
   - If the user just confirmed ("confirmationAction: confirm") OR their question is already clear and specific (e.g., "How do I use the collapsible filters in Asset Register?", "How do I export a Statutory Pack?"), set mode to "answer", leave "confirmationQuestion" as an empty string "", give clear numbered step-by-step instructions in "reply" (concise, scannable, max ~180 words), include 1-3 relevant "suggestedActions" using ONLY valid action IDs, include 1-3 matching "relatedArticleIds", and optionally include 2-3 helpful follow-up "quickReplies".
   - If the user clicked Refine ("confirmationAction: refine"), set mode to "clarify", acknowledge that you want to pinpoint the exact task, ask a targeted "confirmationQuestion", and offer 3-4 distinct "quickReplies" covering alternative workflows.
3. Formatting:
   - Keep "reply" crisp plain text with numbered steps (1., 2., 3.) separated by newlines. Avoid heavy markdown headings or code blocks.
   - Always choose the single best matching "detectedCategory" from the valid category IDs.
   - Only emit action IDs from the Available One-Click Navigation Actions list and article IDs from the Knowledge Base list.

${KNOWLEDGE_CONTEXT}`;

const HELPDESK_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    mode: {
      type: 'string',
      enum: ['answer', 'clarify', 'confirm'],
      description:
        'Use "confirm" to verify your understanding before giving full steps, "clarify" when multiple workflows apply and you need the user to narrow down, or "answer" when intent is clear or confirmed.',
    },
    detectedCategory: {
      type: 'string',
      enum: KNOWLEDGE_BASE_CATEGORIES.map((c) => c.id),
      description: 'The structured Knowledge Base category that best matches the user question.',
    },
    reply: {
      type: 'string',
      description:
        'Helpful natural-language response or clear numbered step-by-step instructions tailored to the site.',
    },
    confirmationQuestion: {
      type: 'string',
      description:
        'When mode is "confirm" or "clarify", an explicit question asking the user to confirm or refine what their question is about. Empty string when mode is "answer".',
    },
    quickReplies: {
      type: 'array',
      items: { type: 'string' },
      description: '2 to 4 concise clickable follow-up options or clarifying choices (max 10 words each).',
    },
    suggestedActions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          actionId: {
            type: 'string',
            enum: VALID_HELPDESK_ACTION_IDS,
          },
          label: {
            type: 'string',
          },
        },
        required: ['actionId', 'label'],
      },
      description: '0 to 3 direct one-click shortcut buttons to jump to relevant app sections or modals.',
    },
    relatedArticleIds: {
      type: 'array',
      items: { type: 'string' },
      description: '0 to 3 matching Knowledge Base article IDs from the reference list.',
    },
  },
  required: [
    'mode',
    'detectedCategory',
    'reply',
    'confirmationQuestion',
    'quickReplies',
    'suggestedActions',
    'relatedArticleIds',
  ],
};

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Please check your API key in the Settings > Secrets panel.'
    );
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function sanitizeHelpdeskResponse(raw: unknown, fallbackCategory: HelpdeskCategoryId): HelpdeskAskResponse {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;

  const rawMode = String(data.mode || 'answer');
  const mode: HelpdeskResponseMode =
    rawMode === 'clarify' || rawMode === 'confirm' || rawMode === 'answer' ? rawMode : 'answer';

  const rawCategory = String(data.detectedCategory || fallbackCategory) as HelpdeskCategoryId;
  const detectedCategory: HelpdeskCategoryId = VALID_CATEGORY_IDS.has(rawCategory)
    ? rawCategory
    : fallbackCategory;

  const reply =
    typeof data.reply === 'string' && data.reply.trim().length > 0
      ? data.reply.trim().slice(0, 3500)
      : 'I can help guide you through this section. Could you share a little more detail about what you are trying to do?';

  const confirmationQuestion =
    mode !== 'answer' && typeof data.confirmationQuestion === 'string'
      ? data.confirmationQuestion.trim().slice(0, 400)
      : '';

  const quickReplies = Array.isArray(data.quickReplies)
    ? data.quickReplies
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim().slice(0, 90))
        .slice(0, 4)
    : [];

  const seenActions = new Set<HelpdeskActionId>();
  const suggestedActions: HelpdeskSuggestedAction[] = [];
  if (Array.isArray(data.suggestedActions)) {
    for (const entry of data.suggestedActions) {
      if (!entry || typeof entry !== 'object') continue;
      const actionId = String((entry as { actionId?: unknown }).actionId || '') as HelpdeskActionId;
      if (!VALID_ACTION_SET.has(actionId) || seenActions.has(actionId)) continue;
      seenActions.add(actionId);
      const rawLabel = (entry as { label?: unknown }).label;
      const label =
        typeof rawLabel === 'string' && rawLabel.trim().length > 0
          ? rawLabel.trim().slice(0, 50)
          : HELPDESK_ACTIONS[actionId].label;
      suggestedActions.push({ actionId, label });
      if (suggestedActions.length >= 3) break;
    }
  }

  const seenArticles = new Set<string>();
  const relatedArticleIds: string[] = [];
  if (Array.isArray(data.relatedArticleIds)) {
    for (const id of data.relatedArticleIds) {
      if (typeof id !== 'string') continue;
      const cleanId = id.trim();
      if (!VALID_ARTICLE_IDS.has(cleanId) || seenArticles.has(cleanId)) continue;
      seenArticles.add(cleanId);
      relatedArticleIds.push(cleanId);
      if (relatedArticleIds.length >= 3) break;
    }
  }

  return {
    mode,
    detectedCategory,
    reply,
    confirmationQuestion,
    quickReplies,
    suggestedActions,
    relatedArticleIds,
  };
}

function buildConversationInput(body: HelpdeskAskRequest): string {
  const parts: string[] = [];
  const activeViewName = getViewFriendlyName(body.activeView);
  parts.push(`Current Screen: ${activeViewName} (${body.activeView || 'home'})`);
  if (body.selectedCategory && VALID_CATEGORY_IDS.has(body.selectedCategory)) {
    parts.push(`User Browsing Knowledge Base Category: ${body.selectedCategory}`);
  }
  if (body.confirmationAction === 'confirm') {
    parts.push(
      'User Action: CONFIRMED the previous confirmation question ("Yes, that is what I mean"). Now provide the clear step-by-step answer with mode="answer", suggestedActions, and relatedArticleIds.'
    );
  } else if (body.confirmationAction === 'refine') {
    parts.push(
      'User Action: REFINE requested ("No, that is not quite what I meant"). Acknowledge politely, ask a short clarifying question (mode="clarify"), and offer 3-4 distinct alternative quickReplies.'
    );
  }

  const recentHistory: HelpdeskAskHistoryItem[] = Array.isArray(body.history)
    ? body.history.slice(-10)
    : [];

  if (recentHistory.length > 0) {
    const transcript = recentHistory
      .map((turn) => {
        const speaker = turn.role === 'user' ? 'User' : 'Helpdesk AI';
        const suffix =
          turn.role === 'assistant' && turn.confirmationQuestion
            ? ` [Asked to confirm: ${turn.confirmationQuestion}]`
            : '';
        return `${speaker}: ${String(turn.text || '').slice(0, 800)}${suffix}`;
      })
      .join('\n');
    parts.push(`Recent Conversation:\n${transcript}`);
  }

  parts.push(`Latest User Message:\n${body.message.trim().slice(0, 1500)}`);
  return parts.join('\n\n');
}

async function callHelpdeskWithRetry(inputText: string): Promise<string> {
  const ai = getGeminiClient();
  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: inputText,
        system_instruction: HELPDESK_SYSTEM_INSTRUCTION,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: HELPDESK_RESPONSE_SCHEMA,
        },
      });
      const text = interaction.output_text?.trim();
      if (!text) {
        throw new Error('The AI Helpdesk returned an empty response. Please try again.');
      }
      return text;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isNonRetryable =
        msg.includes('API_KEY_INVALID') ||
        msg.includes('PERMISSION_DENIED') ||
        msg.includes('400') ||
        msg.includes('403') ||
        msg.includes('404');
      if (isNonRetryable || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }

  throw lastError;
}

function mapGeminiError(error: unknown): { status: number; message: string } {
  const errObj = error as { statusCode?: number; status?: number; message?: string };
  const rawMessage = error instanceof Error ? error.message : String(error);
  const lower = rawMessage.toLowerCase();

  if (errObj?.statusCode === 503) {
    return { status: 503, message: rawMessage };
  }
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || errObj?.status === 403) {
    return {
      status: 403,
      message:
        'AI Helpdesk could not authenticate with Gemini. Please check your API key in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || errObj?.status === 429) {
    return {
      status: 429,
      message:
        'AI Helpdesk is temporarily rate-limited. Please wait a moment and try again, or browse the Knowledge Base articles directly.',
    };
  }
  return {
    status: 502,
    message:
      'Unable to reach the AI Helpdesk service right now. Please try again or browse the Knowledge Base categories.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/helpdesk/ask', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Partial<HelpdeskAskRequest>;
      const message = typeof body.message === 'string' ? body.message.trim() : '';

      if (!message || message.length > 2000) {
        res.status(400).json({
          error: 'Please enter a helpdesk question between 1 and 2,000 characters.',
        });
        return;
      }

      const fallbackCategory: HelpdeskCategoryId =
        body.selectedCategory && VALID_CATEGORY_IDS.has(body.selectedCategory)
          ? body.selectedCategory
          : 'quick-start';

      const inputText = buildConversationInput({
        message,
        history: Array.isArray(body.history) ? body.history : [],
        activeView: typeof body.activeView === 'string' ? body.activeView : 'home',
        selectedCategory: body.selectedCategory || null,
        confirmationAction: body.confirmationAction || null,
      });

      const rawJson = await callHelpdeskWithRetry(inputText);
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawJson);
      } catch {
        parsed = {
          mode: 'answer',
          detectedCategory: fallbackCategory,
          reply: rawJson,
          confirmationQuestion: '',
          quickReplies: [],
          suggestedActions: [],
          relatedArticleIds: [],
        };
      }

      const sanitized = sanitizeHelpdeskResponse(parsed, fallbackCategory);
      res.json(sanitized);
    } catch (error) {
      console.error('[AI Helpdesk API Error]:', error);
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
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
