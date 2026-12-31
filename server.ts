import express from 'express';
import type { Request, Response } from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  buildGeminiGroundingContext,
  buildLocalHelpdeskAnswer,
  type HelpdeskLearnedQa,
} from './src/utils/helpdeskEngine';
import type { HelpdeskRoleTag } from './src/data/helpdeskKnowledgeBase';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/helpdesk/ask', async (req: Request, res: Response) => {
    try {
      const body = req.body || {};
      const question = typeof body.question === 'string' ? body.question.trim().slice(0, 800) : '';
      if (!question) {
        res.status(400).json({ error: 'Question is required.' });
        return;
      }

      const validRoles: HelpdeskRoleTag[] = [
        'admin',
        'manager',
        'engineer',
        'standard_user',
        'super_admin',
      ];
      const userRole: HelpdeskRoleTag = validRoles.includes(body.userRole)
        ? body.userRole
        : 'admin';
      const currentView =
        typeof body.currentView === 'string' && body.currentView.trim()
          ? body.currentView.trim().slice(0, 60)
          : 'home';
      const learnedQas: HelpdeskLearnedQa[] = Array.isArray(body.learnedQas)
        ? body.learnedQas.slice(0, 25)
        : [];
      const history: Array<{ role: 'user' | 'assistant'; text: string }> = Array.isArray(body.history)
        ? body.history
            .filter(
              (h: unknown): h is { role: 'user' | 'assistant'; text: string } =>
                Boolean(h) &&
                typeof h === 'object' &&
                ((h as { role?: string }).role === 'user' ||
                  (h as { role?: string }).role === 'assistant') &&
                typeof (h as { text?: string }).text === 'string'
            )
            .slice(-6)
        : [];

      const localFallback = buildLocalHelpdeskAnswer(question, {
        role: userRole,
        currentView,
        learnedQas,
      });

      const apiKey = (process.env.GEMINI_API_KEY || '').trim();
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        res.json(localFallback);
        return;
      }

      const grounding = buildGeminiGroundingContext(question, {
        role: userRole,
        currentView,
        learnedQas,
      });

      const ai = new GoogleGenAI({ apiKey });
      const model = process.env.GEMINI_HELPDESK_MODEL || 'gemini-2.5-flash';

      const conversationHistoryText =
        history.length > 0
          ? `\nRECENT CONVERSATION:\n${history
              .map((h) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.text.slice(0, 400)}`)
              .join('\n')}`
          : '';

      const systemInstruction = [
        'You are the Estates CAFM Helpdesk Assistant for UK facilities management and estates teams.',
        'Always write in clear, concise British English (e.g. "customise", "optimise", "organisation", "programme").',
        'Ground EVERY answer strictly in the provided ESTATES CAFM HELPDESK KNOWLEDGE BASE, APPROVED TEAM KNOWLEDGE, and RECENT PLATFORM RELEASES.',
        'Always name the exact button labels, where they sit on screen, what happens when clicked, and which modules/records they connect to.',
        'Respect the user role strictly: never instruct an Engineer or Standard User to click Admin/Manager-only buttons; if they ask about a restricted feature, explain politely that it requires Manager or Admin access.',
        'If the user asks for something not yet built (a feature request), acknowledge it warmly, note that it has been logged for the platform team, and suggest the closest existing workflow.',
        'Keep replies structured with short bullet points or numbered steps (under 220 words). Do not invent features or buttons that are not in the grounding context.',
      ].join(' ');

      const prompt = `${grounding}${conversationHistoryText}\n\nUSER QUESTION: ${question}`;

      const result = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.2,
          maxOutputTokens: 550,
        },
      });

      const geminiText = (result.text || '').trim();
      if (!geminiText) {
        res.json(localFallback);
        return;
      }

      res.json({
        ...localFallback,
        answer: geminiText,
        answeredBy: 'gemini',
        model,
      });
    } catch (err) {
      console.error('[api/helpdesk/ask] Gemini error, falling back to local knowledge:', err);
      const body = req.body || {};
      const fallback = buildLocalHelpdeskAnswer(
        typeof body.question === 'string' ? body.question : '',
        {
          role: body.userRole || 'admin',
          currentView: body.currentView || 'home',
          learnedQas: Array.isArray(body.learnedQas) ? body.learnedQas : [],
        }
      );
      res.json(fallback);
    }
  });

  // Automated Workflow Notification Dispatch Endpoint (in-app + optional webhook relay)
  app.post('/api/notifications/dispatch', async (req, res) => {
    try {
      const body = req.body || {};
      const eventType = typeof body.eventType === 'string' ? body.eventType.slice(0, 64) : 'general';
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 180) : '';
      const message = typeof body.message === 'string' ? body.message.trim().slice(0, 600) : '';
      const orgId = typeof body.orgId === 'string' ? body.orgId.slice(0, 80) : 'default';
      if (!title || !message) {
        res.status(400).json({ error: 'title and message are required' });
        return;
      }

      const webhookUrl = (process.env.NOTIFICATION_WEBHOOK_URL || '').trim();
      let relayed = false;
      if (webhookUrl && /^https?:\/\//i.test(webhookUrl)) {
        try {
          await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              orgId,
              eventType,
              severity: body.severity || 'info',
              title,
              message,
              entityType: body.entityType,
              entityRef: body.entityRef,
              recipientEmail: body.recipientEmail,
              timestamp: new Date().toISOString(),
            }),
          });
          relayed = true;
        } catch (relayErr) {
          console.warn('[api/notifications/dispatch] Webhook relay warning:', relayErr);
        }
      }

      res.json({ dispatched: true, relayed, eventType });
    } catch (err) {
      console.error('[api/notifications/dispatch] error:', err);
      res.status(500).json({ error: 'Failed to dispatch notification' });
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
