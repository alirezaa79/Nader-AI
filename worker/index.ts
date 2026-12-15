import {
  createPanelToken,
  decryptSecret,
  encryptSecret,
  maskApiKey,
  verifyPanelToken,
  verifyTelegramInitData,
} from './crypto';
import {
  appendMessage,
  clearAllMemories,
  clearMessages,
  clearUserKey,
  deleteMemory,
  deleteWebApp,
  getAdminStats,
  getDynamicSetting,
  getOrCreateUser,
  getRecentMessages,
  getWebApp,
  incrementDailyCount,
  listMemories,
  listUserApps,
  saveUserEncryptedKey,
  setDynamicSetting,
  setUserBanned,
  updateUserModel,
} from './db';
import { detectProviderFromKey, isValidByokKeyFormat, runAgentCompletion } from './openrouter';
import { renderMiniAppHtml } from './panel';
import {
  answerCallbackQuery,
  deleteMessage,
  getTelegramFileBytes,
  sendChatAction,
  sendMessage,
} from './telegram';
import {
  Env,
  OpenRouterContentPart,
  TelegramInlineButton,
  TelegramMessage,
  TelegramUpdate,
  ToolContext,
  WorkerExecutionContext,
} from './types';

const POPULAR_MODELS = [
  { id: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', label: 'Cloudflare Workers AI (رایگان بدون کلید)' },
  { id: 'gemini-2.5-flash', label: 'Google Gemini 2.5 Flash (کلید AIza)' },
  { id: 'llama-3.3-70b-versatile', label: 'Groq Llama 3.3 70B (کلید gsk_)' },
  { id: 'gpt-4o-mini', label: 'OpenAI GPT-4o Mini (کلید sk-)' },
  { id: 'openrouter/free', label: 'OpenRouter Free (کلید sk-or-)' },
  { id: 'anthropic/claude-3.5-sonnet', label: 'Claude 3.5 Sonnet (OpenRouter)' },
];

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function isAdminUser(chatId: number, env: Env): boolean {
  return Boolean(env.ADMIN_ID && String(chatId) === String(env.ADMIN_ID).trim());
}

async function resolveDefaultModel(env: Env): Promise<string> {
  const dynamic = await getDynamicSetting(env.DB, 'DEFAULT_MODEL');
  if (dynamic) return dynamic;
  if (!env.DEFAULT_OPENROUTER_KEY) return '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
  return env.DEFAULT_MODEL || 'openrouter/free';
}

async function resolveFreeLimit(env: Env): Promise<number> {
  const dynamic = await getDynamicSetting(env.DB, 'FREE_DAILY_LIMIT');
  if (dynamic && Number(dynamic) > 0) return Number(dynamic);
  return Number(env.FREE_DAILY_LIMIT || '15');
}

async function handleCommand(
  command: string,
  argText: string,
  msg: TelegramMessage,
  env: Env,
  workerOrigin: string
): Promise<void> {
  const chatId = msg.chat.id;
  const user = await getOrCreateUser(env.DB, chatId);
  const admin = isAdminUser(chatId, env);
  const byok = Boolean(user.encrypted_key);
  const defaultModel = await resolveDefaultModel(env);
  const freeLimit = await resolveFreeLimit(env);

  switch (command) {
    case '/start': {
      const panelToken = await createPanelToken(
        chatId,
        `${(env.BOT_TOKEN || '').trim()}:${(env.ENCRYPTION_SECRET || 'panel').trim()}`
      );
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        [
          'سلام! به ربات دستیار هوشمند خوش آمدید.',
          '',
          `• سهمیه رایگان روزانه: <b>${freeLimit} پیام در روز</b> (بازنشانی خودکار هر نیمه‌شب UTC)`,
          '• دسترسی نامحدود (BYOK): می‌توانید کلید اختصاصی خودتان (<b>Gemini</b>، <b>Groq</b>، <b>OpenAI</b> یا <b>OpenRouter</b>) را با دستور <code>/setkey</code> ثبت کنید تا محدودیت روزانه برداشته شود.',
          '',
          'برای مشاهده راهنما دستور <code>/help</code> را بفرستید.',
        ].join('\n'),
        {
          parseMode: 'HTML',
          inlineKeyboard: [
            [{ text: '🎛 باز کردن پنل کاربری', web_app: { url: `${workerOrigin}/panel?token=${encodeURIComponent(panelToken)}` } }],
          ],
        }
      );
      return;
    }

    case '/help': {
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        [
          '<b>راهنمای دستورات ربات:</b>',
          '/status - وضعیت اشتراک و سهمیه امروز',
          '/model - انتخاب مدل (ویژه BYOK و ادمین)',
          '/setkey &lt;key&gt; - ثبت کلید اختصاصی (Gemini / Groq / OpenAI / OpenRouter)',
          '/delkey - حذف کلید و بازگشت به حالت رایگان',
          '/clear - پاک کردن تاریخچه گفتگو',
          '/myapps - لیست وب‌اپ‌ها و بازی‌های ساخته‌شده',
          '/memories - مشاهده حافظه بلندمدت ربات',
          '/forgetall - پاک کردن تمام حافظه بلندمدت',
          '/panel - باز کردن مینی‌اپ تنظیمات',
          '',
          '<b>کلیدهای پشتیبانی‌شده برای BYOK:</b>',
          '• <b>Google Gemini:</b> از aistudio.google.com (شروع با <code>AIza</code>)',
          '• <b>Groq:</b> از console.groq.com (شروع با <code>gsk_</code>)',
          '• <b>OpenRouter:</b> از openrouter.ai (شروع با <code>sk-or-</code>)',
          '• <b>OpenAI:</b> شروع با <code>sk-</code>',
          'کافی است <code>/setkey کلید_شما</code> را بفرستید؛ پیام بلافاصله برای امنیت حذف می‌شود.',
        ].join('\n'),
        { parseMode: 'HTML' }
      );
      return;
    }

    case '/status': {
      const modeLabel = admin ? 'ادمین (نامحدود)' : byok ? 'BYOK اختصاصی (نامحدود)' : 'رایگان';
      const remaining = admin || byok ? 'نامحدود' : `${Math.max(0, freeLimit - user.daily_count)} از ${freeLimit}`;
      const activeModel = (byok || admin) && user.model ? user.model : defaultModel;
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        [
          '<b>وضعیت حساب شما:</b>',
          `• حالت اشتراک: <b>${modeLabel}</b>`,
          `• پیام‌های باقی‌مانده امروز: <b>${remaining}</b>`,
          `• مدل فعال: <code>${escapeHtml(activeModel)}</code>`,
        ].join('\n'),
        { parseMode: 'HTML' }
      );
      return;
    }

    case '/model': {
      if (!byok && !admin) {
        await sendMessage(
          env.BOT_TOKEN,
          chatId,
          `در حالت رایگان فقط مدل پیش‌فرض <code>${escapeHtml(defaultModel)}</code> فعال است.\nبرای انتخاب مدل دلخواه، کلید OpenRouter خود را با دستور <code>/setkey</code> ثبت کنید.`,
          { parseMode: 'HTML' }
        );
        return;
      }

      if (argText) {
        await updateUserModel(env.DB, chatId, argText.trim());
        await sendMessage(
          env.BOT_TOKEN,
          chatId,
          `مدل فعال شما به <code>${escapeHtml(argText.trim())}</code> تغییر یافت.`,
          { parseMode: 'HTML' }
        );
        return;
      }

      const keyboard: TelegramInlineButton[][] = POPULAR_MODELS.map((m) => [
        { text: m.label, callback_data: `model:${m.id}` },
      ]);
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        'یک مدل را انتخاب کنید یا نام مدل دلخواه را به صورت <code>/model provider/model-id</code> ارسال نمایید:',
        { parseMode: 'HTML', inlineKeyboard: keyboard }
      );
      return;
    }

    case '/setkey': {
      await deleteMessage(env.BOT_TOKEN, chatId, msg.message_id);
      const key = argText.trim();
      if (!isValidByokKeyFormat(key)) {
        await sendMessage(
          env.BOT_TOKEN,
          chatId,
          'فرمت کلید معتبر نیست. کلید باید از یکی از سرویس‌های <b>Gemini (AIza...)</b>، <b>Groq (gsk_...)</b>، <b>OpenRouter (sk-or-...)</b> یا <b>OpenAI (sk-...)</b> باشد. پیام قبلی برای امنیت حذف شد.',
          { parseMode: 'HTML' }
        );
        return;
      }
      const provider = detectProviderFromKey(key);
      const encrypted = await encryptSecret(key, env.ENCRYPTION_SECRET);
      await saveUserEncryptedKey(env.DB, chatId, encrypted);
      await updateUserModel(env.DB, chatId, provider.defaultModel);
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        `کلید <b>${provider.labelFa}</b> شما با رمزنگاری AES-GCM ذخیره شد و پیام قبلی برای امنیت از چت پاک گردید.\nمدل پیش‌فرض روی <code>${escapeHtml(provider.defaultModel)}</code> تنظیم شد و محدودیت روزانه شما برداشته شد.`,
        { parseMode: 'HTML' }
      );
      return;
    }

    case '/delkey': {
      await clearUserKey(env.DB, chatId);
      await sendMessage(env.BOT_TOKEN, chatId, 'کلید اختصاصی شما حذف شد و حساب شما به حالت رایگان بازگشت.');
      return;
    }

    case '/clear': {
      await clearMessages(env.DB, chatId);
      await sendMessage(env.BOT_TOKEN, chatId, 'تاریخچه گفتگوی اخیر پاک شد.');
      return;
    }

    case '/stats': {
      if (!admin) {
        await sendMessage(env.BOT_TOKEN, chatId, 'این دستور فقط برای ادمین ربات در دسترس است.');
        return;
      }
      const stats = await getAdminStats(env.DB);
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        [
          '<b>آمار ربات:</b>',
          `• کل کاربران: <b>${stats.totalUsers}</b>`,
          `• کاربران فعال امروز: <b>${stats.activeToday}</b>`,
          `• کاربران BYOK: <b>${stats.byokUsers}</b>`,
          `• وب‌اپ‌های ساخته‌شده: <b>${stats.totalApps}</b>`,
        ].join('\n'),
        { parseMode: 'HTML' }
      );
      return;
    }

    case '/myapps': {
      const apps = await listUserApps(env.DB, chatId, 10);
      if (apps.length === 0) {
        await sendMessage(env.BOT_TOKEN, chatId, 'شما هنوز وب‌اپی نساخته‌اید. از من بخواهید یک بازی یا ابزار HTML بسازم!');
        return;
      }
      const keyboard: TelegramInlineButton[][] = apps.map((app) => [
        { text: `🚀 ${app.title}`, web_app: { url: `${workerOrigin}/app/${app.id}` } },
        { text: '🗑 حذف', callback_data: `delapp:${app.id}` },
      ]);
      await sendMessage(env.BOT_TOKEN, chatId, 'آخرین وب‌اپ‌ها و بازی‌های ساخته‌شده شما:', {
        inlineKeyboard: keyboard,
      });
      return;
    }

    case '/memories': {
      const mems = await listMemories(env.DB, chatId, 20);
      if (mems.length === 0) {
        await sendMessage(env.BOT_TOKEN, chatId, 'حافظه بلندمدت شما خالی است.');
        return;
      }
      const keyboard: TelegramInlineButton[][] = mems.map((m) => [
        { text: `🗑 ${m.content.slice(0, 32)}`, callback_data: `delmem:${m.id}` },
      ]);
      const lines = mems.map((m) => `• [#${m.id}] ${escapeHtml(m.content)}`).join('\n');
      await sendMessage(env.BOT_TOKEN, chatId, `<b>حافظه‌های ذخیره‌شده:</b>\n${lines}`, {
        parseMode: 'HTML',
        inlineKeyboard: keyboard,
      });
      return;
    }

    case '/forgetall': {
      await clearAllMemories(env.DB, chatId);
      await sendMessage(env.BOT_TOKEN, chatId, 'تمام حافظه بلندمدت شما پاک شد.');
      return;
    }

    case '/panel': {
      const panelToken = await createPanelToken(
        chatId,
        `${(env.BOT_TOKEN || '').trim()}:${(env.ENCRYPTION_SECRET || 'panel').trim()}`
      );
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        'برای مدیریت اشتراک، انتخاب مدل و مشاهده اپ‌ها دکمه زیر را لمس کنید:',
        {
          inlineKeyboard: [
            [{ text: '🎛 باز کردن پنل مینی‌اپ', web_app: { url: `${workerOrigin}/panel?token=${encodeURIComponent(panelToken)}` } }],
          ],
        }
      );
      return;
    }

    default:
      await sendMessage(env.BOT_TOKEN, chatId, 'دستور ناشناخته است. برای راهنما <code>/help</code> را بفرستید.', {
        parseMode: 'HTML',
      });
  }
}

async function processUpdate(update: TelegramUpdate, env: Env, workerOrigin: string): Promise<void> {
  if (update.callback_query) {
    const cq = update.callback_query;
    const chatId = cq.message?.chat.id ?? cq.from.id;
    const data = cq.data || '';

    if (data.startsWith('model:')) {
      const modelId = data.slice('model:'.length);
      await updateUserModel(env.DB, chatId, modelId);
      await answerCallbackQuery(env.BOT_TOKEN, cq.id, 'مدل با موفقیت انتخاب شد');
      await sendMessage(env.BOT_TOKEN, chatId, `مدل فعال به <code>${escapeHtml(modelId)}</code> تغییر یافت.`, {
        parseMode: 'HTML',
      });
      return;
    }

    if (data.startsWith('delapp:')) {
      const appId = data.slice('delapp:'.length);
      await deleteWebApp(env.DB, appId, chatId);
      await answerCallbackQuery(env.BOT_TOKEN, cq.id, 'وب‌اپ حذف شد');
      return;
    }

    if (data.startsWith('delmem:')) {
      const memId = Number(data.slice('delmem:'.length));
      await deleteMemory(env.DB, memId, chatId);
      await answerCallbackQuery(env.BOT_TOKEN, cq.id, 'حافظه حذف شد');
      return;
    }

    await answerCallbackQuery(env.BOT_TOKEN, cq.id);
    return;
  }

  const msg = update.message;
  if (!msg) return;
  const chatId = msg.chat.id;
  const user = await getOrCreateUser(env.DB, chatId);

  if (user.is_banned === 1) {
    await sendMessage(env.BOT_TOKEN, chatId, 'دسترسی شما به این ربات محدود شده است.');
    return;
  }

  const rawText = (msg.text || msg.caption || '').trim();
  if (rawText.startsWith('/')) {
    const spaceIdx = rawText.indexOf(' ');
    const command = (spaceIdx === -1 ? rawText : rawText.slice(0, spaceIdx)).split('@')[0].toLowerCase();
    const argText = spaceIdx === -1 ? '' : rawText.slice(spaceIdx + 1).trim();
    await handleCommand(command, argText, msg, env, workerOrigin);
    return;
  }

  const admin = isAdminUser(chatId, env);
  const byok = Boolean(user.encrypted_key);
  const freeLimit = await resolveFreeLimit(env);

  if (!admin && !byok && user.daily_count >= freeLimit) {
    await sendMessage(
      env.BOT_TOKEN,
      chatId,
      [
        `سهمیه رایگان امروز شما (<b>${freeLimit} پیام</b>) به پایان رسیده است.`,
        'سهمیه شما فردا به‌صورت خودکار ریست می‌شود.',
        '',
        'برای استفاده نامحدود، می‌توانید کلید رایگان یا اختصاصی خود را از Gemini، Groq، OpenRouter یا OpenAI با دستور زیر ثبت کنید:',
        '<code>/setkey YOUR_API_KEY</code>',
      ].join('\n'),
      { parseMode: 'HTML' }
    );
    return;
  }

  await sendChatAction(env.BOT_TOKEN, chatId, 'typing');

  let userContent: string | OpenRouterContentPart[] = rawText;
  let storedUserText = rawText;

  if (msg.voice || msg.audio) {
    const fileId = (msg.voice || msg.audio)!.file_id;
    const { bytes } = await getTelegramFileBytes(env.BOT_TOKEN, fileId, 8 * 1024 * 1024);
    const whisperRes = (await env.AI.run('@cf/openai/whisper', {
      audio: [...bytes],
    })) as { text?: string };
    const transcript = (whisperRes?.text || '').trim();
    if (!transcript) {
      await sendMessage(env.BOT_TOKEN, chatId, 'متأسفانه نتوانستم صدای شما را تشخیص دهم. لطفاً دوباره تلاش کنید.');
      return;
    }
    await sendMessage(env.BOT_TOKEN, chatId, `🎙 متن شنیده‌شده: <i>${escapeHtml(transcript)}</i>`, {
      parseMode: 'HTML',
    });
    userContent = transcript;
    storedUserText = transcript;
  } else if (msg.photo && msg.photo.length > 0) {
    const bestPhoto =
      [...msg.photo].reverse().find((p) => !p.file_size || p.file_size < 4 * 1024 * 1024) ?? msg.photo[0];
    const { bytes } = await getTelegramFileBytes(env.BOT_TOKEN, bestPhoto.file_id, 4 * 1024 * 1024);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    const dataUrl = `data:image/jpeg;base64,${btoa(binary)}`;
    const caption = rawText || 'این تصویر را تحلیل کن و توضیح بده.';
    userContent = [
      { type: 'text', text: caption },
      { type: 'image_url', image_url: { url: dataUrl } },
    ];
    storedUserText = `[تصویر] ${caption}`;
  }

  if (!storedUserText) return;

  const apiKey =
    byok && user.encrypted_key
      ? await decryptSecret(user.encrypted_key, env.ENCRYPTION_SECRET)
      : env.DEFAULT_OPENROUTER_KEY;

  const defaultModel = await resolveDefaultModel(env);
  const model = (byok || admin) && user.model ? user.model : defaultModel;
  const history = await getRecentMessages(env.DB, chatId, 12);
  const memories = await listMemories(env.DB, chatId, 20);

  const toolCtx: ToolContext = {
    env,
    chatId,
    workerOrigin,
    isAdmin: admin,
    isByok: byok,
    createdApps: [],
  };

  try {
    const reply = await runAgentCompletion({
      apiKey,
      model,
      history,
      userContent,
      memories,
      toolCtx,
    });

    await appendMessage(env.DB, chatId, 'user', storedUserText);
    await appendMessage(env.DB, chatId, 'assistant', reply);
    if (!admin && !byok) {
      await incrementDailyCount(env.DB, chatId);
    }

    const buttons: TelegramInlineButton[][] = [];
    for (const app of toolCtx.createdApps) {
      buttons.push([
        { text: `🚀 اجرای ${app.title}`, web_app: { url: app.url } },
        { text: '🌐 مرورگر', url: app.url },
      ]);
    }

    await sendMessage(env.BOT_TOKEN, chatId, reply, {
      parseMode: 'HTML',
      inlineKeyboard: buttons.length ? buttons : undefined,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'خطای نامشخص';
    await sendMessage(env.BOT_TOKEN, chatId, `خطا در پردازش درخواست: ${message}`);
  }
}

let modelsCache: { fetchedAt: number; data: Array<{ id: string; name?: string }> } | null = null;

async function handleApiRequest(request: Request, url: URL, env: Env): Promise<Response> {
  try {
    if (!env.DB) {
      return Response.json(
        { error: 'دیتابیس D1 با نام DB به این ورکر متصل نیست. در تنظیمات کلادفلر بخش Bindings را بررسی کنید.' },
        { status: 500 }
      );
    }
    if (!env.BOT_TOKEN) {
      return Response.json(
        { error: 'متغیر BOT_TOKEN در بخش Secrets ورکر تنظیم نشده است.' },
        { status: 500 }
      );
    }

    const initData = request.headers.get('X-Telegram-Init-Data') || '';
    const panelToken = request.headers.get('X-Panel-Token') || '';
    const panelSecret = `${(env.BOT_TOKEN || '').trim()}:${(env.ENCRYPTION_SECRET || 'panel').trim()}`;

    let userId: number | null = null;
    if (initData) {
      const verified = await verifyTelegramInitData(initData, env.BOT_TOKEN);
      if (verified.valid && verified.userId) {
        userId = verified.userId;
      }
    }

    if (!userId && panelToken) {
      const tokenRes = await verifyPanelToken(panelToken, panelSecret);
      if (tokenRes.valid && tokenRes.userId) {
        userId = tokenRes.userId;
      }
    }

    if (!userId) {
      return Response.json(
        { error: 'احراز هویت تلگرام نامعتبر است. لطفاً پنل را از طریق دستور /panel داخل ربات باز کنید.' },
        { status: 401 }
      );
    }

    const chatId = userId;
    const admin = isAdminUser(chatId, env);
    const user = await getOrCreateUser(env.DB, chatId);

  if (url.pathname === '/api/me' && request.method === 'GET') {
    let keyMasked: string | null = null;
    if (user.encrypted_key) {
      try {
        const plain = await decryptSecret(user.encrypted_key, env.ENCRYPTION_SECRET);
        keyMasked = maskApiKey(plain);
      } catch {
        keyMasked = 'sk-or-***';
      }
    }
    const defaultModel = await resolveDefaultModel(env);
    const freeLimit = await resolveFreeLimit(env);
    return Response.json({
      chat_id: chatId,
      is_admin: admin,
      has_key: Boolean(user.encrypted_key),
      key_masked: keyMasked,
      active_model: (user.encrypted_key || admin) && user.model ? user.model : defaultModel,
      daily_count: user.daily_count,
      daily_limit: freeLimit,
    });
  }

  if (url.pathname === '/api/settings' && request.method === 'POST') {
    const body = (await request.json()) as {
      openrouter_key?: string;
      delete_key?: boolean;
      model?: string;
    };
    if (body.delete_key) {
      await clearUserKey(env.DB, chatId);
      return Response.json({ ok: true });
    }
    if (body.openrouter_key) {
      const key = body.openrouter_key.trim();
      if (!isValidByokKeyFormat(key)) {
        return Response.json({ error: 'فرمت کلید معتبر نیست (AIza / gsk_ / sk-or- / sk-)' }, { status: 400 });
      }
      const provider = detectProviderFromKey(key);
      const enc = await encryptSecret(key, env.ENCRYPTION_SECRET);
      await saveUserEncryptedKey(env.DB, chatId, enc);
      await updateUserModel(env.DB, chatId, provider.defaultModel);
    }
    if (body.model) {
      if (!user.encrypted_key && !admin) {
        return Response.json({ error: 'تغییر مدل فقط برای کاربران BYOK فعال است' }, { status: 403 });
      }
      await updateUserModel(env.DB, chatId, body.model.trim());
    }
    return Response.json({ ok: true });
  }

  if (url.pathname === '/api/models' && request.method === 'GET') {
    const builtinModels = POPULAR_MODELS.map((m) => ({ id: m.id, name: m.label }));
    const now = Date.now();
    if (!modelsCache || now - modelsCache.fetchedAt > 5 * 60 * 1000) {
      try {
        const res = await fetch('https://openrouter.ai/api/v1/models');
        const json = (await res.json()) as { data?: Array<{ id: string; name?: string }> };
        modelsCache = { fetchedAt: now, data: [...builtinModels, ...(json.data ?? [])] };
      } catch {
        modelsCache = { fetchedAt: now, data: builtinModels };
      }
    }
    return Response.json({ models: modelsCache.data });
  }

  if (url.pathname === '/api/apps') {
    if (request.method === 'GET') {
      const apps = await listUserApps(env.DB, chatId, 30);
      return Response.json({ apps });
    }
    if (request.method === 'DELETE') {
      const id = url.searchParams.get('id') || '';
      await deleteWebApp(env.DB, id, chatId);
      return Response.json({ ok: true });
    }
  }

  if (url.pathname === '/api/memories') {
    if (request.method === 'GET') {
      const memories = await listMemories(env.DB, chatId, 50);
      return Response.json({ memories });
    }
    if (request.method === 'DELETE') {
      const id = Number(url.searchParams.get('id'));
      await deleteMemory(env.DB, id, chatId);
      return Response.json({ ok: true });
    }
  }

  if (url.pathname.startsWith('/api/admin/')) {
    if (!admin) return Response.json({ error: 'دسترسی غیرمجاز' }, { status: 403 });
    if (url.pathname === '/api/admin/stats' && request.method === 'GET') {
      const stats = await getAdminStats(env.DB);
      return Response.json({
        ...stats,
        freeDailyLimit: await resolveFreeLimit(env),
        defaultModel: await resolveDefaultModel(env),
      });
    }
    if (url.pathname === '/api/admin/settings' && request.method === 'POST') {
      const body = (await request.json()) as { FREE_DAILY_LIMIT?: number; DEFAULT_MODEL?: string };
      if (body.FREE_DAILY_LIMIT && body.FREE_DAILY_LIMIT > 0) {
        await setDynamicSetting(env.DB, 'FREE_DAILY_LIMIT', String(body.FREE_DAILY_LIMIT));
      }
      if (body.DEFAULT_MODEL) {
        await setDynamicSetting(env.DB, 'DEFAULT_MODEL', body.DEFAULT_MODEL.trim());
      }
      return Response.json({ ok: true });
    }
    if (url.pathname === '/api/admin/ban' && request.method === 'POST') {
      const body = (await request.json()) as { chat_id: number; is_banned: boolean };
      await setUserBanned(env.DB, Number(body.chat_id), Boolean(body.is_banned));
      return Response.json({ ok: true });
    }
  }

    return Response.json({ error: 'Not Found' }, { status: 404 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'خطای داخلی سرور';
    return Response.json({ error: `خطای سرور: ${message}` }, { status: 500 });
  }
}

export default {
  async fetch(request: Request, env: Env, ctx: WorkerExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const workerOrigin = url.origin;

    if (request.method === 'GET' && url.pathname.startsWith('/app/')) {
      const appId = url.pathname.slice('/app/'.length).replace(/[^a-zA-Z0-9_-]/g, '');
      const app = appId ? await getWebApp(env.DB, appId) : null;
      if (!app) {
        return new Response(
          '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>یافت نشد</title></head><body style="font-family:Tahoma,sans-serif;text-align:center;padding:48px;"><h2>وب‌اپ مورد نظر یافت نشد</h2><p>این لینک معتبر نیست یا حذف شده است.</p></body></html>',
          { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      }
      return new Response(app.html, {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }

    if (request.method === 'GET' && (url.pathname === '/panel' || url.pathname === '/panel/')) {
      return new Response(renderMiniAppHtml(), {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      });
    }

    if (url.pathname.startsWith('/api/')) {
      return handleApiRequest(request, url, env);
    }

    if (request.method === 'POST') {
      const secretHeader = request.headers.get('X-Telegram-Bot-Api-Secret-Token');
      if (env.BOT_SECRET && secretHeader !== env.BOT_SECRET) {
        return new Response('Unauthorized', { status: 401 });
      }
      const update = (await request.json()) as TelegramUpdate;
      ctx.waitUntil(processUpdate(update, env, workerOrigin));
      return new Response('OK', { status: 200 });
    }

    return new Response('Nader-AI Telegram Agent Worker is running.', { status: 200 });
  },
};
