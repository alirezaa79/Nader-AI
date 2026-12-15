import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Content, FunctionDeclaration, GoogleGenAI, Part, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '10mb' }));

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host === '::1') return true;
  if (host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (/^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) return true;
  if (/^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(host)) return true;
  return false;
}

function stripHtmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function shortId(): string {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

interface SimulateChatBody {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  memories: Array<{ id: number; content: string }>;
  phase: number;
  imageDataUrl?: string;
  enableTavily?: boolean;
  canGenerateImage?: boolean;
}

app.post('/api/simulate/chat', async (req, res) => {
  try {
    const body = req.body as SimulateChatBody;
    const phase = Number(body.phase || 1);
    const ai = getAiClient();

    const declarations: FunctionDeclaration[] = [
      {
        name: 'get_current_time',
        description: 'Returns the current UTC and Tehran (Asia/Tehran) date and time.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            timezone: {
              type: Type.STRING,
              description: 'Optional timezone name, defaults to Asia/Tehran',
            },
          },
        },
      },
    ];

    if (phase >= 2) {
      declarations.push({
        name: 'create_web_app',
        description:
          'Creates a complete, self-contained, mobile-friendly single-file HTML/CSS/JS interactive web app or game with RTL Persian support when appropriate.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: 'Short Persian or English title' },
            html: {
              type: Type.STRING,
              description: 'Complete self-contained <!doctype html> document with inline <style> and <script>',
            },
          },
          required: ['title', 'html'],
        },
      });
    }

    if (phase >= 3) {
      declarations.push({
        name: 'generate_image',
        description:
          'Generates an illustration for the user based on a detailed English prompt. Translate Persian requests to descriptive English first.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            prompt: { type: Type.STRING, description: 'Detailed English visual description' },
          },
          required: ['prompt'],
        },
      });
    }

    if (phase >= 4) {
      declarations.push(
        {
          name: 'save_memory',
          description: 'Saves an important long-term fact or preference about the user to persistent D1 memory.',
          parameters: {
            type: Type.OBJECT,
            properties: {
              fact: { type: Type.STRING, description: 'Concise fact to remember' },
            },
            required: ['fact'],
          },
        },
        {
          name: 'delete_memory',
          description: 'Deletes a saved long-term memory entry by its numeric ID.',
          parameters: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.NUMBER, description: 'Memory ID to delete' },
            },
            required: ['id'],
          },
        },
        {
          name: 'fetch_webpage',
          description: 'Fetches a public http/https webpage and extracts readable text (max 8000 chars).',
          parameters: {
            type: Type.OBJECT,
            properties: {
              url: { type: Type.STRING, description: 'Public http or https URL' },
            },
            required: ['url'],
          },
        }
      );

      if (body.enableTavily) {
        declarations.push({
          name: 'web_search',
          description: 'Searches the live web for recent information, news, or documentation.',
          parameters: {
            type: Type.OBJECT,
            properties: {
              query: { type: Type.STRING, description: 'Search query' },
            },
            required: ['query'],
          },
        });
      }
    }

    let systemInstruction =
      'You are a friendly, helpful Telegram AI Agent running on Cloudflare Workers + D1. ' +
      'Always reply in natural Persian (Farsi) unless the user clearly writes in English. ' +
      'Keep replies concise, clear, and well-structured.';

    if (phase >= 2) {
      systemInstruction +=
        ' When the user asks to create a web app, calculator, dashboard, or game, invoke create_web_app with a polished, self-contained HTML5 document (clean styling, responsive layout, RTL Persian UI when relevant, and zero external dependencies).';
    }
    if (phase >= 3) {
      systemInstruction +=
        ' When the user asks to draw, paint, or generate an image, translate their request into a vivid English prompt and call generate_image.';
    }
    if (phase >= 4) {
      systemInstruction +=
        ' Proactively call save_memory when the user shares preferences, profession, name, or lasting facts, and call fetch_webpage when asked to read or summarize a URL.';
      if (body.memories && body.memories.length > 0) {
        systemInstruction +=
          '\n\nUser Long-Term Memories:\n' +
          body.memories.map((m) => `- [#${m.id}] ${m.content}`).join('\n');
      }
    }

    const contents: Content[] = (body.history || []).slice(-12).map((h) => ({
      role: h.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: h.content }],
    }));

    const userParts: Part[] = [{ text: body.message || 'این تصویر را بررسی کن.' }];
    if (phase >= 3 && body.imageDataUrl) {
      const match = body.imageDataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        userParts.push({
          inlineData: {
            mimeType: match[1],
            data: match[2],
          },
        });
      }
    }
    contents.push({ role: 'user', parts: userParts });

    const toolEvents: Array<{ name: string; args: Record<string, unknown>; resultSummary: string }> = [];
    const createdApps: Array<{ id: string; title: string; html: string }> = [];
    const addedMemories: Array<{ fact: string }> = [];
    const deletedMemoryIds: number[] = [];
    const generatedImages: Array<{ prompt: string; dataUrl: string }> = [];

    let finalReply = '';

    for (let step = 0; step < 5; step++) {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
          tools: [{ functionDeclarations: declarations }],
        },
      });

      const candidateContent = response.candidates?.[0]?.content;
      const calls = response.functionCalls;

      if (calls && calls.length > 0 && candidateContent) {
        contents.push(candidateContent);

        const responseParts: Part[] = [];
        for (const call of calls) {
          const args = (call.args ?? {}) as Record<string, unknown>;
          let toolResult: Record<string, unknown> = { ok: true };

          if (call.name === 'get_current_time') {
            const now = new Date();
            const tehran = new Intl.DateTimeFormat('fa-IR', {
              timeZone: 'Asia/Tehran',
              dateStyle: 'full',
              timeStyle: 'medium',
            }).format(now);
            toolResult = { utc: now.toISOString(), tehran };
            toolEvents.push({ name: call.name, args, resultSummary: tehran });
          } else if (call.name === 'create_web_app') {
            const id = shortId();
            const title = String(args.title || 'وب‌اپ تعاملی');
            const html = String(args.html || '<!doctype html><html><body>Empty</body></html>');
            createdApps.push({ id, title, html });
            toolResult = { ok: true, id, title, url: `/app/${id}` };
            toolEvents.push({ name: call.name, args: { title }, resultSummary: `/app/${id}` });
          } else if (call.name === 'generate_image') {
            const prompt = String(args.prompt || 'Minimalist abstract geometric artwork');
            if (body.canGenerateImage === false) {
              toolResult = { error: 'Daily free image quota reached.' };
              toolEvents.push({ name: call.name, args: { prompt }, resultSummary: 'Quota reached' });
            } else {
              const svgRes = await ai.models.generateContent({
                model: 'gemini-4-hydrogen',
                contents: `Create a rich, artistic, layered standalone SVG artwork (512x512 viewBox="0 0 512 512") depicting: "${prompt}". Include gradients, clean vector shapes, atmosphere, and depth. Output ONLY valid <svg ...>...</svg> markup with no markdown fences.`,
              });
              let svg = (svgRes.text || '').trim();
              svg = svg.replace(/^```[a-z]*\n?/i, '').replace(/```$/i, '').trim();
              if (!svg.startsWith('<svg')) {
                svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0284c7"/><stop offset="100%" stop-color="#0f172a"/></linearGradient></defs><rect width="512" height="512" fill="url(#g)"/><circle cx="256" cy="220" r="96" fill="#38bdf8" opacity="0.85"/><path d="M64 420 Q256 280 448 420 Z" fill="#e0f2fe" opacity="0.25"/></svg>`;
              }
              const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg, 'utf-8').toString('base64')}`;
              generatedImages.push({ prompt, dataUrl });
              toolResult = { ok: true, delivered_to_telegram: true, prompt };
              toolEvents.push({ name: call.name, args: { prompt }, resultSummary: 'Image rendered' });
            }
          } else if (call.name === 'save_memory') {
            const fact = String(args.fact || '').trim();
            if (fact) {
              addedMemories.push({ fact });
              toolResult = { ok: true, saved: fact };
              toolEvents.push({ name: call.name, args: { fact }, resultSummary: fact });
            } else {
              toolResult = { error: 'Empty fact' };
            }
          } else if (call.name === 'delete_memory') {
            const id = Number(args.id);
            deletedMemoryIds.push(id);
            toolResult = { ok: true, deleted_id: id };
            toolEvents.push({ name: call.name, args: { id }, resultSummary: `Deleted #${id}` });
          } else if (call.name === 'fetch_webpage') {
            const rawUrl = String(args.url || '').trim();
            try {
              const parsed = new URL(rawUrl);
              if (
                (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
                isPrivateOrLocalHostname(parsed.hostname)
              ) {
                toolResult = { error: 'Blocked URL protocol or private host' };
                toolEvents.push({ name: call.name, args: { url: rawUrl }, resultSummary: 'Blocked (SSRF)' });
              } else {
                const controller = new AbortController();
                const timer = setTimeout(() => controller.abort(), 8000);
                const pageRes = await fetch(parsed.toString(), {
                  signal: controller.signal,
                  headers: { 'User-Agent': 'CloudflareTelegramAgentSimulator/1.0' },
                });
                clearTimeout(timer);
                const html = await pageRes.text();
                const text = stripHtmlToText(html).slice(0, 8000);
                toolResult = { url: parsed.toString(), status: pageRes.status, text };
                toolEvents.push({
                  name: call.name,
                  args: { url: parsed.toString() },
                  resultSummary: `${pageRes.status} · ${text.length} chars`,
                });
              }
            } catch (fetchErr) {
              const msg = fetchErr instanceof Error ? fetchErr.message : 'Fetch error';
              toolResult = { error: msg };
              toolEvents.push({ name: call.name, args: { url: rawUrl }, resultSummary: msg });
            }
          } else if (call.name === 'web_search') {
            const query = String(args.query || '').trim();
            const searchRes = await ai.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: query,
              config: {
                tools: [{ googleSearch: {} }],
              },
            });
            const summary = searchRes.text || '';
            toolResult = { query, summary };
            toolEvents.push({ name: call.name, args: { query }, resultSummary: 'Live web results' });
          }

          responseParts.push({
            functionResponse: {
              id: call.id,
              name: call.name,
              response: toolResult,
            },
          });
        }

        contents.push({ role: 'user', parts: responseParts });
        continue;
      }

      finalReply = (response.text || '').trim();
      break;
    }

    res.json({
      reply: finalReply || 'پاسخ آماده نشد. لطفاً دوباره امتحان کنید.',
      toolEvents,
      createdApps,
      addedMemories,
      deletedMemoryIds,
      generatedImages,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Server simulation error';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
