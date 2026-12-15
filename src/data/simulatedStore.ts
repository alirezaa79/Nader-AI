import { PhaseNumber, SimRole, SimulatedD1Store, SimUser, WorkerConfig } from '../types/studio';

const STORE_KEY = 'cf_tg_agent_d1_store_v1';
const CONFIG_KEY = 'cf_tg_agent_worker_config_v1';

export const POPULAR_OPENROUTER_MODELS = [
  { id: 'openrouter/free', name: 'OpenRouter Free (Auto Router)' },
  { id: 'google/gemini-2.5-flash', name: 'Google Gemini 2.5 Flash' },
  { id: 'anthropic/claude-3.5-sonnet', name: 'Anthropic Claude 3.5 Sonnet' },
  { id: 'openai/gpt-4o-mini', name: 'OpenAI GPT-4o Mini' },
  { id: 'deepseek/deepseek-chat', name: 'DeepSeek V3 Chat' },
  { id: 'meta-llama/llama-3.3-70b-instruct', name: 'Meta Llama 3.3 70B' },
];

export const DEFAULT_WORKER_CONFIG: WorkerConfig = {
  workerName: 'telegram-agent-worker',
  workerUrl: 'https://telegram-agent-worker.your-subdomain.workers.dev',
  defaultModel: 'openrouter/free',
  freeDailyLimit: 15,
  freeImageLimit: 3,
  adminId: '987654321',
  enableTavily: false,
};

export function roleToChatId(role: SimRole, adminId: string): number {
  if (role === 'admin') return Number(adminId) || 987654321;
  if (role === 'byok') return 22004411;
  return 11002233;
}

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createInitialStore(config: WorkerConfig): SimulatedD1Store {
  const today = todayUtc();
  const adminNumeric = Number(config.adminId) || 987654321;
  return {
    users: [
      {
        chat_id: 11002233,
        username: 'sara_dev',
        first_name: 'سارا',
        tier: 'free',
        key_masked: null,
        model: null,
        daily_count: 2,
        daily_date: today,
        image_count: 0,
        image_date: today,
        is_banned: false,
      },
      {
        chat_id: 22004411,
        username: 'amir_byok',
        first_name: 'امیر',
        tier: 'byok',
        key_masked: 'sk-or-v1...9f3a',
        model: 'anthropic/claude-3.5-sonnet',
        daily_count: 9,
        daily_date: today,
        image_count: 1,
        image_date: today,
        is_banned: false,
      },
      {
        chat_id: adminNumeric,
        username: 'bot_admin',
        first_name: 'مدیر سیستم',
        tier: 'byok',
        key_masked: 'sk-or-v1...adm1',
        model: 'google/gemini-2.5-flash',
        daily_count: 4,
        daily_date: today,
        image_count: 0,
        image_date: today,
        is_banned: false,
      },
    ],
    messages: [
      {
        id: 'seed-1',
        chat_id: 11002233,
        role: 'assistant',
        content:
          'سلام سارا! من ربات هوشمند کلادفلر ورکرز هستم. هر روز ۱۵ پیام رایگان داری و می‌توانی بازی HTML بسازی یا سوالت را بپرسی.',
        timestamp: '10:15',
      },
    ],
    apps: [
      {
        id: 'pomodoro1',
        chat_id: 11002233,
        title: 'تایمر پومودورو فارسی',
        created_at: today,
        html: `<!doctype html>
<html lang="fa" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>تایمر پومودورو</title>
<style>
  body{font-family:Tahoma,sans-serif;background:#0f172a;color:#f8fafc;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}
  .card{background:#1e293b;padding:28px;border-radius:16px;text-align:center;width:300px;border:1px solid #334155}
  .time{font-size:48px;font-weight:700;margin:16px 0;font-variant-numeric:tabular-nums;color:#38bdf8}
  button{background:#0284c7;color:#fff;border:none;padding:10px 18px;border-radius:8px;font-size:14px;cursor:pointer;margin:4px}
  button.sec{background:#334155}
</style></head>
<body><div class="card"><h3>تایمر تمرکز ۲۵ دقیقه‌ای</h3><div class="time" id="t">25:00</div>
<button onclick="start()">شروع</button><button class="sec" onclick="reset()">ریست</button></div>
<script>
let s=1500,iv=null;
function draw(){const m=String(Math.floor(s/60)).padStart(2,'0'),sec=String(s%60).padStart(2,'0');document.getElementById('t').textContent=m+':'+sec;}
function start(){if(iv)return;iv=setInterval(()=>{if(s>0){s--;draw();}else{clearInterval(iv);iv=null;}},1000);}
function reset(){clearInterval(iv);iv=null;s=1500;draw();}
</script></body></html>`,
      },
    ],
    memories: [
      {
        id: 101,
        chat_id: 11002233,
        content: 'پاسخ‌های کوتاه و کاربردی با مثال کد تایپ‌اسکریپت را ترجیح می‌دهد.',
        created_at: today,
      },
      {
        id: 102,
        chat_id: 22004411,
        content: 'روی پروژه‌های کلادفلر ورکرز و مینی‌اپ‌های تلگرام کار می‌کند.',
        created_at: today,
      },
    ],
    settings: {
      FREE_DAILY_LIMIT: config.freeDailyLimit,
      DEFAULT_MODEL: config.defaultModel,
    },
  };
}

export function loadStore(config: WorkerConfig): SimulatedD1Store {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return JSON.parse(raw) as SimulatedD1Store;
  } catch {
    // ignore storage errors
  }
  return createInitialStore(config);
}

export function saveStore(store: SimulatedD1Store): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota errors
  }
}

export function loadWorkerConfig(): WorkerConfig {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (raw) return { ...DEFAULT_WORKER_CONFIG, ...(JSON.parse(raw) as Partial<WorkerConfig>) };
  } catch {
    // ignore
  }
  return DEFAULT_WORKER_CONFIG;
}

export function saveWorkerConfig(config: WorkerConfig): void {
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }
}

export function getActiveUser(store: SimulatedD1Store, role: SimRole, config: WorkerConfig): SimUser {
  const chatId = roleToChatId(role, config.adminId);
  const found = store.users.find((u) => u.chat_id === chatId);
  if (found) return found;
  return store.users[0];
}

export function runDeterministicSlashCommand(params: {
  rawCommand: string;
  store: SimulatedD1Store;
  role: SimRole;
  phase: PhaseNumber;
  config: WorkerConfig;
}): {
  handled: boolean;
  nextStore: SimulatedD1Store;
  botReplies: Array<{
    content: string;
    inlineButtons?: Array<Array<{ text: string; callbackData?: string; webAppId?: string; url?: string }>>;
  }>;
  deleteUserMessage?: boolean;
  openPanelModal?: boolean;
} {
  const trimmed = params.rawCommand.trim();
  if (!trimmed.startsWith('/')) {
    return { handled: false, nextStore: params.store, botReplies: [] };
  }

  const spaceIdx = trimmed.indexOf(' ');
  const cmd = (spaceIdx === -1 ? trimmed : trimmed.slice(0, spaceIdx)).toLowerCase();
  const arg = spaceIdx === -1 ? '' : trimmed.slice(spaceIdx + 1).trim();

  const chatId = roleToChatId(params.role, params.config.adminId);
  const isAdmin = params.role === 'admin';
  const nextStore: SimulatedD1Store = structuredClone(params.store);
  const user = nextStore.users.find((u) => u.chat_id === chatId) ?? nextStore.users[0];
  const isByok = user.tier === 'byok';
  const freeLimit = nextStore.settings.FREE_DAILY_LIMIT || params.config.freeDailyLimit;
  const defaultModel = nextStore.settings.DEFAULT_MODEL || params.config.defaultModel;

  switch (cmd) {
    case '/start': {
      const buttons =
        params.phase >= 5
          ? [[{ text: '🎛 باز کردن پنل کاربری', callbackData: 'open_panel' }]]
          : undefined;
      return {
        handled: true,
        nextStore,
        botReplies: [
          {
            content: [
              `سلام ${user.first_name}! به ربات دستیار هوشمند خوش آمدید.`,
              '',
              `• سهمیه رایگان روزانه: ${freeLimit} پیام در روز`,
              '• دسترسی نامحدود (BYOK): با دستور /setkey کلید OpenRouter خود را ثبت کنید تا محدودیت برداشته شود.',
              '',
              'برای راهنما دستور /help را بفرستید.',
            ].join('\n'),
            inlineButtons: buttons,
          },
        ],
      };
    }

    case '/help': {
      const lines = [
        'راهنمای دستورات ربات:',
        '/status - وضعیت اشتراک و سهمیه امروز',
        '/model - انتخاب مدل (ویژه BYOK و ادمین)',
        '/setkey <key> - ثبت کلید اختصاصی OpenRouter',
        '/delkey - حذف کلید و بازگشت به حالت رایگان',
        '/clear - پاک کردن تاریخچه گفتگو',
      ];
      if (params.phase >= 2) lines.push('/myapps - لیست وب‌اپ‌ها و بازی‌های ساخته‌شده');
      if (params.phase >= 4) {
        lines.push('/memories - مشاهده حافظه بلندمدت ربات');
        lines.push('/forgetall - پاک کردن تمام حافظه بلندمدت');
      }
      if (params.phase >= 5) lines.push('/panel - باز کردن مینی‌اپ تنظیمات');
      lines.push('', 'برای دریافت کلید OpenRouter به openrouter.ai مراجعه کنید.');
      return { handled: true, nextStore, botReplies: [{ content: lines.join('\n') }] };
    }

    case '/status': {
      const mode = isAdmin ? 'ادمین (نامحدود)' : isByok ? 'BYOK اختصاصی (نامحدود)' : 'رایگان';
      const remaining = isAdmin || isByok ? 'نامحدود' : `${Math.max(0, freeLimit - user.daily_count)} از ${freeLimit}`;
      const model = (isByok || isAdmin) && user.model ? user.model : defaultModel;
      return {
        handled: true,
        nextStore,
        botReplies: [
          {
            content: [
              'وضعیت حساب شما:',
              `• حالت اشتراک: ${mode}`,
              `• پیام‌های باقی‌مانده امروز: ${remaining}`,
              `• مدل فعال: ${model}`,
            ].join('\n'),
          },
        ],
      };
    }

    case '/model': {
      if (!isByok && !isAdmin) {
        return {
          handled: true,
          nextStore,
          botReplies: [
            {
              content: `در حالت رایگان فقط مدل پیش‌فرض (${defaultModel}) فعال است.\nبرای انتخاب مدل دلخواه، کلید خود را با /setkey ثبت کنید.`,
            },
          ],
        };
      }
      if (arg) {
        user.model = arg;
        return {
          handled: true,
          nextStore,
          botReplies: [{ content: `مدل فعال شما به ${arg} تغییر یافت.` }],
        };
      }
      const kb = POPULAR_OPENROUTER_MODELS.slice(0, 5).map((m) => [
        { text: m.name, callbackData: `model:${m.id}` },
      ]);
      return {
        handled: true,
        nextStore,
        botReplies: [
          {
            content: 'یک مدل را انتخاب کنید یا نام مدل را با /model provider/model-id بفرستید:',
            inlineButtons: kb,
          },
        ],
      };
    }

    case '/setkey': {
      const valid =
        arg.length >= 14 &&
        (arg.startsWith('sk-or-') || arg.startsWith('AIza') || arg.startsWith('gsk_') || arg.startsWith('sk-'));
      if (!valid) {
        return {
          handled: true,
          nextStore,
          deleteUserMessage: true,
          botReplies: [
            {
              content: 'فرمت کلید معتبر نیست (AIza / gsk_ / sk-or- / sk-). پیام شما برای امنیت حذف شد.',
            },
          ],
        };
      }
      user.tier = 'byok';
      user.key_masked = `${arg.slice(0, 6)}...${arg.slice(-4)}`;
      const providerLabel = arg.startsWith('AIza')
        ? 'Google Gemini'
        : arg.startsWith('gsk_')
          ? 'Groq'
          : arg.startsWith('sk-or-')
            ? 'OpenRouter'
            : 'OpenAI';
      return {
        handled: true,
        nextStore,
        deleteUserMessage: true,
        botReplies: [
          {
            content:
              `کلید ${providerLabel} شما با رمزنگاری AES-GCM ذخیره شد و پیام قبلی برای امنیت حذف گردید. دسترسی نامحدود و دستور /model فعال شد.`,
          },
        ],
      };
    }

    case '/delkey': {
      user.tier = 'free';
      user.key_masked = null;
      user.model = null;
      return {
        handled: true,
        nextStore,
        botReplies: [{ content: 'کلید اختصاصی حذف شد و حساب شما به حالت رایگان بازگشت.' }],
      };
    }

    case '/clear': {
      nextStore.messages = nextStore.messages.filter((m) => m.chat_id !== chatId);
      return {
        handled: true,
        nextStore,
        botReplies: [{ content: 'تاریخچه گفتگوی اخیر پاک شد.' }],
      };
    }

    case '/stats': {
      if (!isAdmin) {
        return {
          handled: true,
          nextStore,
          botReplies: [{ content: 'این دستور فقط برای ادمین ربات در دسترس است.' }],
        };
      }
      const totalUsers = nextStore.users.length;
      const activeToday = nextStore.users.filter((u) => u.daily_count > 0).length;
      const byokUsers = nextStore.users.filter((u) => u.tier === 'byok').length;
      return {
        handled: true,
        nextStore,
        botReplies: [
          {
            content: [
              'آمار زنده دیتابیس D1:',
              `• کل کاربران: ${totalUsers}`,
              `• فعال امروز: ${activeToday}`,
              `• کاربران BYOK: ${byokUsers}`,
              ...(params.phase >= 2 ? [`• وب‌اپ‌های ساخته‌شده: ${nextStore.apps.length}`] : []),
            ].join('\n'),
          },
        ],
      };
    }

    case '/myapps': {
      if (params.phase < 2) {
        return {
          handled: true,
          nextStore,
          botReplies: [{ content: 'این قابلیت از فاز ۲ فعال می‌شود. فاز را در نوار بالا به ۲ یا بالاتر تغییر دهید.' }],
        };
      }
      const myApps = nextStore.apps.filter((a) => a.chat_id === chatId);
      if (myApps.length === 0) {
        return {
          handled: true,
          nextStore,
          botReplies: [{ content: 'شما هنوز وب‌اپی نساخته‌اید. از من بخواهید یک بازی یا ابزار HTML بسازم!' }],
        };
      }
      return {
        handled: true,
        nextStore,
        botReplies: [
          {
            content: 'آخرین وب‌اپ‌ها و بازی‌های ساخته‌شده شما:',
            inlineButtons: myApps.map((app) => [
              { text: `🚀 ${app.title}`, webAppId: app.id },
              { text: '🗑 حذف', callbackData: `delapp:${app.id}` },
            ]),
          },
        ],
      };
    }

    case '/memories': {
      if (params.phase < 4) {
        return {
          handled: true,
          nextStore,
          botReplies: [{ content: 'حافظه بلندمدت از فاز ۴ فعال می‌شود.' }],
        };
      }
      const mems = nextStore.memories.filter((m) => m.chat_id === chatId);
      if (mems.length === 0) {
        return { handled: true, nextStore, botReplies: [{ content: 'حافظه بلندمدت شما خالی است.' }] };
      }
      return {
        handled: true,
        nextStore,
        botReplies: [
          {
            content: 'حافظه‌های ذخیره‌شده:\n' + mems.map((m) => `• [#${m.id}] ${m.content}`).join('\n'),
            inlineButtons: mems.map((m) => [
              { text: `🗑 حذف #${m.id}`, callbackData: `delmem:${m.id}` },
            ]),
          },
        ],
      };
    }

    case '/forgetall': {
      if (params.phase < 4) {
        return { handled: true, nextStore, botReplies: [{ content: 'حافظه بلندمدت از فاز ۴ فعال می‌شود.' }] };
      }
      nextStore.memories = nextStore.memories.filter((m) => m.chat_id !== chatId);
      return {
        handled: true,
        nextStore,
        botReplies: [{ content: 'تمام حافظه بلندمدت شما پاک شد.' }],
      };
    }

    case '/panel': {
      if (params.phase < 5) {
        return { handled: true, nextStore, botReplies: [{ content: 'مینی‌اپ پنل کاربری از فاز ۵ فعال می‌شود.' }] };
      }
      return {
        handled: true,
        nextStore,
        botReplies: [
          {
            content: 'برای مدیریت اشتراک، مدل‌ها و اپ‌ها دکمه زیر را لمس کنید:',
            inlineButtons: [[{ text: '🎛 باز کردن پنل مینی‌اپ', callbackData: 'open_panel' }]],
          },
        ],
      };
    }

    default:
      return {
        handled: true,
        nextStore,
        botReplies: [{ content: 'دستور ناشناخته است. برای راهنما /help را بفرستید.' }],
      };
  }
}
