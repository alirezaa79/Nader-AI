import React, { useMemo, useState } from 'react';
import { Check, Copy, KeyRound, Link2, RefreshCw, Terminal } from 'lucide-react';
import { t } from '../i18n/translations';
import { Language, PhaseNumber, WorkerConfig } from '../types/studio';

interface DeployViewProps {
  lang: Language;
  phase: PhaseNumber;
  config: WorkerConfig;
  onChangeConfig: (next: WorkerConfig) => void;
}

function generateSecureToken(length: number): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

export const DeployView: React.FC<DeployViewProps> = ({
  lang,
  phase,
  config,
  onChangeConfig,
}) => {
  const copy = t(lang);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [botTokenDraft, setBotTokenDraft] = useState('');
  const [botSecretDraft, setBotSecretDraft] = useState(() => generateSecureToken(24));
  const [encryptionSecretDraft, setEncryptionSecretDraft] = useState(() => generateSecureToken(32));
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});

  const copyText = async (id: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const cliCommands = useMemo(() => {
    const list = [
      {
        id: 'd1-create',
        label: lang === 'fa' ? 'ساخت دیتابیس D1 در کلادفلر' : 'Create Cloudflare D1 database',
        cmd: 'npx wrangler d1 create telegram_agent_db',
      },
      {
        id: 'd1-schema',
        label: lang === 'fa' ? `اجرای اسکیمای کامل فاز ${phase}` : `Apply Phase ${phase} full schema`,
        cmd: 'npx wrangler d1 execute telegram_agent_db --remote --file=schema.sql',
      },
    ];
    if (phase >= 2) {
      list.push({
        id: 'd1-migrate',
        label: lang === 'fa' ? 'مهاجرت افزایشی (در صورت ارتقا از فاز قبل)' : 'Incremental migration (when upgrading)',
        cmd: 'npx wrangler d1 execute telegram_agent_db --remote --file=migrations.sql',
      });
    }
    list.push({
      id: 'deploy',
      label: lang === 'fa' ? 'دیپلوی ورکر روی کلادفلر' : 'Deploy Worker to Cloudflare',
      cmd: 'npx wrangler deploy',
    });
    return list;
  }, [lang, phase]);

  const secretsList = useMemo(() => {
    const items = [
      {
        key: 'BOT_TOKEN',
        descFa: 'توکن ربات دریافت‌شده از @BotFather در تلگرام',
        descEn: 'Bot token obtained from @BotFather in Telegram',
        value: '',
      },
      {
        key: 'BOT_SECRET',
        descFa: 'رمز تصادفی برای اعتبارسنجی هدر X-Telegram-Bot-Api-Secret-Token',
        descEn: 'Random secret validating X-Telegram-Bot-Api-Secret-Token header',
        value: botSecretDraft,
        onRegenerate: () => setBotSecretDraft(generateSecureToken(24)),
      },
      {
        key: 'DEFAULT_OPENROUTER_KEY',
        descFa: 'کلید OpenRouter شما برای پاسخ به سهمیه رایگان کاربران',
        descEn: 'Your OpenRouter key powering the Free Tier quota',
        value: '',
      },
      {
        key: 'ENCRYPTION_SECRET',
        descFa: 'کلید ۳۲ کاراکتری برای رمزنگاری AES-GCM کلید کاربران در D1',
        descEn: '32-character secret for AES-GCM encryption of BYOK user keys',
        value: encryptionSecretDraft,
        onRegenerate: () => setEncryptionSecretDraft(generateSecureToken(32)),
      },
      {
        key: 'ADMIN_ID',
        descFa: 'آیدی عددی تلگرام شما (دریافت از @userinfobot)',
        descEn: 'Your numeric Telegram user ID (from @userinfobot)',
        value: config.adminId,
      },
    ];

    if (phase >= 4) {
      items.push({
        key: 'TAVILY_API_KEY',
        descFa: 'اختیاری (فاز ۴) — فعال‌سازی ابزار web_search در ربات',
        descEn: 'Optional (Phase 4) — enables live Tavily web_search tool',
        value: '',
      });
    }
    return items;
  }, [botSecretDraft, encryptionSecretDraft, config.adminId, phase]);

  const cleanWorkerUrl = (config.workerUrl || 'https://your-worker.workers.dev').replace(/\/$/, '');
  const webhookUrl = `https://api.telegram.org/bot${botTokenDraft.trim() || '<BOT_TOKEN>'}/setWebhook?url=${encodeURIComponent(
    cleanWorkerUrl
  )}&secret_token=${encodeURIComponent(botSecretDraft)}`;

  const toggleCheck = (id: string) => {
    setCheckedSteps((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">{copy.deploy.title}</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{copy.deploy.subtitle}</p>
      </div>

      {/* 1. D1 CLI Commands */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-4">
        <div className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
          <Terminal className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
          <span>{copy.deploy.cliTitle}</span>
        </div>

        <div className="flex flex-col gap-3">
          {cliCommands.map((item) => (
            <div
              key={item.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
            >
              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(checkedSteps[item.id])}
                  onChange={() => toggleCheck(item.id)}
                  className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <span className={checkedSteps[item.id] ? 'line-through text-slate-400' : ''}>{item.label}</span>
              </label>

              <div className="flex items-center gap-2 min-w-0">
                <code
                  dir="ltr"
                  className="text-xs font-mono text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 rounded-md truncate"
                >
                  {item.cmd}
                </code>
                <button
                  onClick={() => copyText(item.id, item.cmd)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
                >
                  {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedId === item.id ? copy.builder.copied : copy.deploy.copyCmd}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Secrets */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-4">
        <div className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
          <KeyRound className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
          <span>{copy.deploy.secretsTitle}</span>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {secretsList.map((sec) => (
            <div key={sec.key} className="py-3 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(checkedSteps[`sec-${sec.key}`])}
                  onChange={() => toggleCheck(`sec-${sec.key}`)}
                  className="mt-1 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <div>
                  <div className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100" dir="ltr">
                    {sec.key}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {lang === 'fa' ? sec.descFa : sec.descEn}
                  </div>
                </div>
              </label>

              {sec.value && (
                <div className="flex items-center gap-2 shrink-0">
                  <code
                    dir="ltr"
                    className="text-xs font-mono px-2.5 py-1.5 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 max-w-[220px] truncate"
                  >
                    {sec.value}
                  </code>
                  {sec.onRegenerate && (
                    <button
                      onClick={sec.onRegenerate}
                      title={copy.deploy.genSecret}
                      className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    onClick={() => copyText(`sec-${sec.key}`, sec.value)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
                  >
                    {copiedId === `sec-${sec.key}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 3. Vars + Webhook Builder */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-4">
        <div className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
          <Link2 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
          <span>{copy.deploy.webhookTitle}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5 text-xs text-slate-600 dark:text-slate-400">
            <span>{copy.deploy.workerUrlInput}</span>
            <input
              type="url"
              dir="ltr"
              value={config.workerUrl}
              onChange={(e) => onChangeConfig({ ...config, workerUrl: e.target.value })}
              placeholder="https://telegram-agent.your-name.workers.dev"
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-xs text-slate-600 dark:text-slate-400">
            <span>{copy.deploy.botTokenInput}</span>
            <input
              type="text"
              dir="ltr"
              value={botTokenDraft}
              onChange={(e) => setBotTokenDraft(e.target.value)}
              placeholder="1234567890:AAH..."
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </label>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-400">{copy.deploy.webhookReady}</div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <code
              dir="ltr"
              className="flex-1 text-xs font-mono p-3 rounded-lg bg-slate-950 text-sky-300 overflow-x-auto whitespace-nowrap"
            >
              {webhookUrl}
            </code>
            <button
              onClick={() => copyText('webhook-url', webhookUrl)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-700 text-white transition-colors whitespace-nowrap shrink-0"
            >
              {copiedId === 'webhook-url' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedId === 'webhook-url' ? copy.builder.copied : copy.deploy.copyWebhook}</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
