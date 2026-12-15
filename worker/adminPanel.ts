// Standalone RTL Persian Web Admin & Configuration Dashboard served at /admin
export function renderAdminPanelHtml(): string {
  return ADMIN_HTML;
}

const ADMIN_HTML = `<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>پنل مدیریت و تنظیمات ربات</title>
  <style>
    :root {
      --bg: #f8fafc;
      --surface: #ffffff;
      --text: #0f172a;
      --muted: #64748b;
      --border: #e2e8f0;
      --accent: #0284c7;
      --accent-hover: #0369a1;
      --danger: #dc2626;
      --success: #16a34a;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #0b1120;
        --surface: #111827;
        --text: #f1f5f9;
        --muted: #94a3b8;
        --border: #1e293b;
        --accent: #0284c7;
        --accent-hover: #0ea5e9;
      }
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: Tahoma, Vazirmatn, system-ui, -apple-system, sans-serif;
      background: var(--bg);
      color: var(--text);
      min-height: 100vh;
      line-height: 1.6;
      padding: 20px 16px 48px;
    }
    .shell { max-width: 960px; margin: 0 auto; display: flex; flex-direction: column; gap: 20px; }
    .topbar {
      display: flex; align-items: center; justify-content: space-between; gap: 16px;
      padding-bottom: 14px; border-bottom: 1px solid var(--border);
    }
    .brand { font-size: 18px; font-weight: 700; }
    .sub { font-size: 12px; color: var(--muted); }
    .card {
      background: var(--surface); border: 1px solid var(--border); border-radius: 12px;
      padding: 20px; display: flex; flex-direction: column; gap: 14px;
    }
    .card-title { font-size: 15px; font-weight: 700; }
    .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; }
    .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; }
    .stat-box {
      padding: 14px; border: 1px solid var(--border); border-radius: 10px;
      display: flex; flex-direction: column; gap: 4px;
    }
    .stat-val { font-size: 22px; font-weight: 700; font-family: ui-monospace, monospace; font-variant-numeric: tabular-nums; }
    .field { display: flex; flex-direction: column; gap: 5px; }
    .field label { font-size: 12px; font-weight: 600; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .status-note { font-size: 11px; color: var(--muted); font-weight: 400; font-family: ui-monospace, monospace; }
    input, select {
      width: 100%; padding: 10px 12px; border-radius: 8px; border: 1px solid var(--border);
      background: var(--bg); color: var(--text); font-size: 13px; outline: none;
    }
    input:focus, select:focus { border-color: var(--accent); }
    .input-row { display: flex; gap: 8px; }
    .btn {
      border: none; border-radius: 8px; padding: 9px 14px; font-size: 13px; font-weight: 600;
      cursor: pointer; white-space: nowrap; transition: opacity 0.15s;
    }
    .btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .btn-primary { background: var(--accent); color: #ffffff; }
    .btn-primary:hover:not(:disabled) { background: var(--accent-hover); }
    .btn-danger { background: var(--danger); color: #ffffff; }
    .btn-ghost { background: transparent; border: 1px solid var(--border); color: var(--text); }
    .tabs {
      display: flex; gap: 6px; background: var(--surface); border: 1px solid var(--border);
      border-radius: 10px; padding: 4px; overflow-x: auto;
    }
    .tab {
      flex: 1; white-space: nowrap; border: none; background: transparent; color: var(--muted);
      font-size: 13px; font-weight: 600; padding: 9px 14px; border-radius: 7px; cursor: pointer;
    }
    .tab.active { background: var(--accent); color: #ffffff; }
    .list { display: flex; flex-direction: column; gap: 8px; }
    .list-item {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
      gap: 10px; padding: 12px; border: 1px solid var(--border); border-radius: 10px;
    }
    .actions { display: flex; flex-wrap: wrap; gap: 6px; }
    .mono { font-family: ui-monospace, SFMono-Regular, monospace; font-variant-numeric: tabular-nums; }
    .msg-box {
      padding: 10px 14px; border-radius: 8px; font-size: 13px; border: 1px solid var(--border);
      background: var(--bg);
    }
    .msg-err { border-color: var(--danger); color: var(--danger); }
    .msg-ok { border-color: var(--success); color: var(--success); }
    .hidden { display: none !important; }
    .auth-wrap { max-width: 420px; margin: 48px auto; width: 100%; }
  </style>
</head>
<body>
  <div class="shell">
    <header class="topbar">
      <div>
        <div class="brand">پنل مدیریت و تنظیمات دیتابیس ربات</div>
        <div class="sub">ذخیره‌سازی رمزنگاری‌شده تنظیمات روی D1 و مدیریت کامل کاربران</div>
      </div>
      <button id="logoutBtn" class="btn btn-ghost hidden">خروج</button>
    </header>

    <!-- Auth Section -->
    <section id="authCard" class="card auth-wrap">
      <div class="card-title" id="authTitle">در حال بررسی وضعیت...</div>
      <p class="sub" id="authSubtitle"></p>
      <form id="authForm" class="list">
        <div class="field">
          <label for="authPassword">رمز عبور مدیریت</label>
          <input type="password" id="authPassword" required minlength="6" autocomplete="current-password" dir="ltr" />
        </div>
        <div class="field hidden" id="confirmWrap">
          <label for="authConfirm">تکرار رمز عبور</label>
          <input type="password" id="authConfirm" minlength="6" autocomplete="new-password" dir="ltr" />
        </div>
        <div id="authError" class="msg-box msg-err hidden"></div>
        <button type="submit" id="authSubmitBtn" class="btn btn-primary">ورود به پنل</button>
      </form>
    </section>

    <!-- Dashboard Section -->
    <div id="dashboard" class="hidden" style="display:flex;flex-direction:column;gap:18px;">
      <div class="tabs">
        <button class="tab active" data-tab="config">تنظیمات ربات و کلیدها</button>
        <button class="tab" data-tab="custom">حلقه کلیدها و سرویس‌دهنده‌ها</button>
        <button class="tab" data-tab="users">کاربران و دیتابیس D1</button>
        <button class="tab" data-tab="content">وب‌اپ‌ها و حافظه‌ها</button>
      </div>

      <div id="globalNotice" class="msg-box hidden"></div>

      <!-- Tab 1: Config & Secrets -->
      <section id="tab-config" class="card">
        <div class="card-title">متغیرها و کلیدهای ربات (ذخیره امن با رمزنگاری AES-GCM در D1)</div>
        <p class="sub">فیلدهای رمزنگاری‌شده برای امنیت نمایش داده نمی‌شوند. اگر فیلدی را خالی بگذارید، مقدار قبلی حفظ می‌شود.</p>

        <div class="grid-2">
          <div class="field">
            <label><span>BOT_TOKEN (توکن @BotFather)</span><span class="status-note" id="st_BOT_TOKEN"></span></label>
            <input type="password" id="in_BOT_TOKEN" placeholder="123456789:AAH..." dir="ltr" />
          </div>

          <div class="field">
            <label><span>ADMIN_ID (آیدی عددی ادمین تلگرام)</span><span class="status-note" id="st_ADMIN_ID"></span></label>
            <input type="text" id="in_ADMIN_ID" placeholder="123456789" dir="ltr" />
          </div>

          <div class="field">
            <label><span>BOT_SECRET (رمز امن وب‌هوک)</span><span class="status-note" id="st_BOT_SECRET"></span></label>
            <div class="input-row">
              <input type="text" id="in_BOT_SECRET" placeholder="رشته تصادفی انگلیسی" dir="ltr" />
              <button type="button" class="btn btn-ghost" id="genBotSecret">ساخت</button>
            </div>
          </div>

          <div class="field">
            <label><span>ENCRYPTION_SECRET (کلید ۳۲ کاراکتری)</span><span class="status-note" id="st_ENCRYPTION_SECRET"></span></label>
            <div class="input-row">
              <input type="text" id="in_ENCRYPTION_SECRET" placeholder="کلید تصادفی ۳۲ کاراکتری" dir="ltr" />
              <button type="button" class="btn btn-ghost" id="genEncSecret">ساخت</button>
            </div>
          </div>

          <div class="field">
            <label><span>DEFAULT_OPENROUTER_KEY (اختیاری)</span><span class="status-note" id="st_DEFAULT_OPENROUTER_KEY"></span></label>
            <input type="password" id="in_DEFAULT_OPENROUTER_KEY" placeholder="AIza... / gsk_... / sk-or-... (خالی = رایگان کلادفلر)" dir="ltr" />
          </div>

          <div class="field">
            <label><span>TAVILY_API_KEY (اختیاری - وب‌سرچ)</span><span class="status-note" id="st_TAVILY_API_KEY"></span></label>
            <input type="password" id="in_TAVILY_API_KEY" placeholder="tvly-..." dir="ltr" />
          </div>

          <div class="field">
            <label><span>DEFAULT_MODEL (مدل پیش‌فرض رایگان)</span></label>
            <input type="text" id="in_DEFAULT_MODEL" placeholder="@cf/meta/llama-3.3-70b-instruct-fp8-fast" dir="ltr" />
          </div>

          <div class="grid-2" style="gap:10px;">
            <div class="field">
              <label><span>FREE_DAILY_LIMIT</span></label>
              <input type="number" id="in_FREE_DAILY_LIMIT" min="1" max="5000" dir="ltr" />
            </div>
            <div class="field">
              <label><span>FREE_IMAGE_LIMIT</span></label>
              <input type="number" id="in_FREE_IMAGE_LIMIT" min="1" max="500" dir="ltr" />
            </div>
          </div>
        </div>

        <div class="actions" style="padding-top:6px;">
          <button type="button" id="saveConfigBtn" class="btn btn-primary">ذخیره تغییرات در دیتابیس D1</button>
          <button type="button" id="setWebhookBtn" class="btn btn-ghost">اتصال خودکار وب‌هوک تلگرام</button>
          <button type="button" id="clearDefaultKeyBtn" class="btn btn-danger">حذف کلید پیش‌فرض (حالت رایگان کلادفلر)</button>
        </div>
        <div id="webhookResult" class="msg-box hidden mono" dir="ltr"></div>
      </section>

      <!-- Tab 2: Unlimited Key Ring & Failover Providers -->
      <section id="tab-custom" class="card hidden">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
          <div>
            <div class="card-title">حلقه نامحدود کلیدها و جابجایی خودکار (Failover Ring)</div>
            <p class="sub">به تعداد نامحدود کلید از گوگل، گراک، اوپن‌روتر، دیپ‌سیک، آوال‌ای‌آی یا هر سایت دلخواه اضافه کنید؛ هر زمان یک کلید به لیمیت (429/Quota) بخورد، ربات خودکار و فوری سراغ کلید بعدی در حلقه می‌رود.</p>
          </div>
          <button type="button" id="toggleAddKeyBtn" class="btn btn-primary">+ افزودن کلید جدید به حلقه</button>
        </div>

        <div id="ringSummaryBox" class="msg-box">در حال بارگذاری حلقه کلیدها...</div>

        <!-- Step-by-step Add Key Form -->
        <div id="addKeyFormCard" class="card hidden" style="background:var(--bg);">
          <div class="card-title">افزودن کلید جدید به حلقه</div>

          <div class="grid-2">
            <!-- Step 1: Provider -->
            <div class="field">
              <label><span>۱. انتخاب سرویس‌دهنده</span></label>
              <select id="ringProvider"></select>
            </div>

            <!-- Optional Label -->
            <div class="field">
              <label><span>برچسب دلخواه (اختیاری)</span></label>
              <input type="text" id="ringLabel" placeholder="مثلاً: اکانت ۱ گوگل یا کلید بکاپ" />
            </div>
          </div>

          <!-- Custom URL field (shown only for custom provider) -->
          <div class="field hidden" id="ringCustomUrlWrap">
            <label><span>لینک Base URL سرویس‌دهنده دلخواه (HTTPS)</span></label>
            <input type="url" id="ringCustomBaseUrl" placeholder="https://api.example.com/v1" dir="ltr" />
          </div>

          <!-- Step 2: Model -->
          <div class="grid-2">
            <div class="field">
              <label><span>۲. انتخاب مدل</span><span class="status-note" id="ringModelsCount"></span></label>
              <select id="ringModelSelect" dir="ltr"></select>
            </div>

            <div class="field">
              <label><span>شناسه مدل نهایی (قابل ویرایش دستی)</span></label>
              <input type="text" id="ringModelInput" placeholder="مثلاً gemini-2.5-flash" dir="ltr" />
            </div>
          </div>

          <!-- Step 3: API Key -->
          <div class="field">
            <label><span>۳. وارد کردن API Key</span></label>
            <div class="input-row">
              <input type="password" id="ringApiKey" placeholder="کلید API را وارد کنید..." dir="ltr" />
              <button type="button" id="ringFetchModelsBtn" class="btn btn-ghost">دریافت زنده مدل‌ها</button>
            </div>
          </div>

          <div class="actions">
            <button type="button" id="ringAddSubmitBtn" class="btn btn-primary">افزودن کلید به حلقه</button>
            <button type="button" id="ringCancelBtn" class="btn btn-ghost">بستن فرم</button>
          </div>
        </div>

        <!-- Live Key Ring List -->
        <div class="card-title" style="padding-top:4px;">لیست کلیدهای حلقه (به ترتیب اولویت اجرا)</div>
        <div class="list" id="keyRingList"></div>
      </section>

      <!-- Tab 2: Users & Stats -->
      <section id="tab-users" class="card hidden">
        <div class="card-title">آمار زنده و مدیریت کاربران دیتابیس</div>
        <div class="stats-grid" id="statsGrid"></div>
        <div class="list" id="usersList"></div>
      </section>

      <!-- Tab 3: Apps & Memories -->
      <section id="tab-content" class="card hidden">
        <div class="card-title">وب‌اپ‌های ساخته‌شده (/app/:id)</div>
        <div class="list" id="adminAppsList"></div>
        <hr style="border:none;border-top:1px solid var(--border);margin:6px 0;" />
        <div class="card-title">حافظه‌های بلندمدت ذخیره‌شده</div>
        <div class="list" id="adminMemoriesList"></div>
      </section>
    </div>
  </div>

  <script>
    let sessionToken = '';
    let authMode = 'login';

    function randomToken(len) {
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
      const bytes = new Uint8Array(len);
      crypto.getRandomValues(bytes);
      return Array.from(bytes, (b) => chars[b % chars.length]).join('');
    }

    function showNotice(msg, isError) {
      const el = document.getElementById('globalNotice');
      el.textContent = msg;
      el.className = 'msg-box ' + (isError ? 'msg-err' : 'msg-ok');
      el.classList.remove('hidden');
      setTimeout(() => el.classList.add('hidden'), 5000);
    }

    async function api(path, options = {}) {
      const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
      if (sessionToken) headers['Authorization'] = 'Bearer ' + sessionToken;
      const res = await fetch(path, { ...options, headers });
      const raw = await res.text();
      let data = {};
      try { data = raw ? JSON.parse(raw) : {}; }
      catch { throw new Error('پاسخ غیرمعتبر از سرور (کد ' + res.status + ')'); }
      if (!res.ok) throw new Error(data.error || ('خطای سرور (کد ' + res.status + ')'));
      return data;
    }

    document.querySelectorAll('.tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const target = btn.dataset.tab;
        ['config', 'custom', 'users', 'content'].forEach((name) => {
          document.getElementById('tab-' + name).classList.toggle('hidden', name !== target);
        });
      });
    });

    document.getElementById('genBotSecret').addEventListener('click', () => {
      document.getElementById('in_BOT_SECRET').value = randomToken(24);
    });
    document.getElementById('genEncSecret').addEventListener('click', () => {
      document.getElementById('in_ENCRYPTION_SECRET').value = randomToken(32);
    });

    document.getElementById('logoutBtn').addEventListener('click', () => {
      sessionToken = '';
      document.getElementById('dashboard').classList.add('hidden');
      document.getElementById('logoutBtn').classList.add('hidden');
      document.getElementById('authCard').classList.remove('hidden');
      document.getElementById('authPassword').value = '';
    });

    async function checkAuthStatus() {
      try {
        const status = await api('/api/web-admin/status');
        if (status.needsSetup) {
          authMode = 'setup';
          document.getElementById('authTitle').textContent = 'تنظیم اولیه رمز عبور پنل مدیریت';
          document.getElementById('authSubtitle').textContent = 'رمز عبور دلخواه خود را برای قفل کردن این صفحه انتخاب کنید (فقط یک‌بار تنظیم می‌شود؛ یا می‌توانید ADMIN_PASSWORD را در کلادفلر ست کنید).';
          document.getElementById('confirmWrap').classList.remove('hidden');
          document.getElementById('authSubmitBtn').textContent = 'ثبت رمز و ورود';
        } else {
          authMode = 'login';
          document.getElementById('authTitle').textContent = 'ورود به پنل مدیریت ربات';
          document.getElementById('authSubtitle').textContent = status.envPasswordActive
            ? 'رمز عبور تعیین‌شده در ADMIN_PASSWORD کلادفلر را وارد کنید.'
            : 'رمز عبور مدیریت ذخیره‌شده در دیتابیس را وارد کنید.';
          document.getElementById('confirmWrap').classList.add('hidden');
          document.getElementById('authSubmitBtn').textContent = 'ورود به پنل';
        }
      } catch (err) {
        document.getElementById('authTitle').textContent = 'خطا در اتصال به سرور';
        const errBox = document.getElementById('authError');
        errBox.textContent = err.message;
        errBox.classList.remove('hidden');
      }
    }

    document.getElementById('authForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = document.getElementById('authError');
      errBox.classList.add('hidden');
      const password = document.getElementById('authPassword').value;
      if (authMode === 'setup') {
        const confirm = document.getElementById('authConfirm').value;
        if (password !== confirm) {
          errBox.textContent = 'رمز عبور و تکرار آن یکسان نیستند.';
          errBox.classList.remove('hidden');
          return;
        }
      }
      try {
        const endpoint = authMode === 'setup' ? '/api/web-admin/setup' : '/api/web-admin/login';
        const res = await api(endpoint, { method: 'POST', body: JSON.stringify({ password }) });
        sessionToken = res.token;
        document.getElementById('authCard').classList.add('hidden');
        document.getElementById('dashboard').classList.remove('hidden');
        document.getElementById('logoutBtn').classList.remove('hidden');
        await loadDashboard();
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove('hidden');
      }
    });

    function createStatBox(label, value) {
      const box = document.createElement('div');
      box.className = 'stat-box';
      const l = document.createElement('div');
      l.className = 'sub';
      l.textContent = label;
      const v = document.createElement('div');
      v.className = 'stat-val';
      v.textContent = String(value);
      box.appendChild(l);
      box.appendChild(v);
      return box;
    }

    async function loadDashboard() {
      const [cfg, ringData, usersData, contentData] = await Promise.all([
        api('/api/web-admin/config'),
        api('/api/web-admin/key-ring'),
        api('/api/web-admin/users'),
        api('/api/web-admin/content'),
      ]);

      document.getElementById('st_BOT_TOKEN').textContent = cfg.secrets.BOT_TOKEN || 'تنظیم نشده';
      document.getElementById('st_BOT_SECRET').textContent = cfg.secrets.BOT_SECRET || 'تنظیم نشده';
      document.getElementById('st_ENCRYPTION_SECRET').textContent = cfg.secrets.ENCRYPTION_SECRET || 'تنظیم نشده';
      document.getElementById('st_DEFAULT_OPENROUTER_KEY').textContent = cfg.secrets.DEFAULT_OPENROUTER_KEY || 'رایگان کلادفلر';
      document.getElementById('st_TAVILY_API_KEY').textContent = cfg.secrets.TAVILY_API_KEY || 'خاموش';
      document.getElementById('st_ADMIN_ID').textContent = cfg.values.ADMIN_ID ? 'فعال' : 'تنظیم نشده';

      document.getElementById('in_ADMIN_ID').value = cfg.values.ADMIN_ID || '';
      document.getElementById('in_DEFAULT_MODEL').value = cfg.values.DEFAULT_MODEL || '';
      document.getElementById('in_FREE_DAILY_LIMIT').value = cfg.values.FREE_DAILY_LIMIT || 15;
      document.getElementById('in_FREE_IMAGE_LIMIT').value = cfg.values.FREE_IMAGE_LIMIT || 3;

      renderKeyRingSection(ringData);

      const statsGrid = document.getElementById('statsGrid');
      statsGrid.textContent = '';
      statsGrid.appendChild(createStatBox('کل کاربران', usersData.stats.totalUsers));
      statsGrid.appendChild(createStatBox('فعال امروز', usersData.stats.activeToday));
      statsGrid.appendChild(createStatBox('کاربران BYOK', usersData.stats.byokUsers));
      statsGrid.appendChild(createStatBox('وب‌اپ‌های ساخته‌شده', usersData.stats.totalApps));

      const usersList = document.getElementById('usersList');
      usersList.textContent = '';
      if (!usersData.users.length) {
        const empty = document.createElement('div');
        empty.className = 'sub';
        empty.textContent = 'هنوز کاربری در دیتابیس ثبت نشده است.';
        usersList.appendChild(empty);
      } else {
        usersData.users.forEach((u) => {
          const row = document.createElement('div');
          row.className = 'list-item';

          const info = document.createElement('div');
          const title = document.createElement('div');
          title.className = 'mono';
          title.style.fontSize = '13px';
          title.style.fontWeight = '700';
          title.textContent = 'chat_id: ' + u.chat_id + (u.is_banned ? ' · مسدود' : '');
          const meta = document.createElement('div');
          meta.className = 'sub mono';
          meta.textContent = (u.has_key ? 'BYOK' : 'Free') + ' · امروز: ' + u.daily_count + ' · مدل: ' + (u.model || 'پیش‌فرض');
          info.appendChild(title);
          info.appendChild(meta);

          const actions = document.createElement('div');
          actions.className = 'actions';

          const resetBtn = document.createElement('button');
          resetBtn.className = 'btn btn-ghost';
          resetBtn.textContent = 'ریست سهمیه';
          resetBtn.onclick = async () => {
            await api('/api/web-admin/user-action', { method: 'POST', body: JSON.stringify({ chat_id: u.chat_id, action: 'reset_quota' }) });
            showNotice('سهمیه روزانه کاربر ریست شد', false);
            await loadDashboard();
          };

          const clearBtn = document.createElement('button');
          clearBtn.className = 'btn btn-ghost';
          clearBtn.textContent = 'پاک‌کردن چت';
          clearBtn.onclick = async () => {
            await api('/api/web-admin/user-action', { method: 'POST', body: JSON.stringify({ chat_id: u.chat_id, action: 'clear_messages' }) });
            showNotice('تاریخچه چت کاربر پاک شد', false);
          };

          const banBtn = document.createElement('button');
          banBtn.className = u.is_banned ? 'btn btn-primary' : 'btn btn-danger';
          banBtn.textContent = u.is_banned ? 'رفع مسدودیت' : 'مسدود';
          banBtn.onclick = async () => {
            await api('/api/web-admin/user-action', {
              method: 'POST',
              body: JSON.stringify({ chat_id: u.chat_id, action: u.is_banned ? 'unban' : 'ban' }),
            });
            showNotice(u.is_banned ? 'مسدودیت کاربر رفع شد' : 'کاربر مسدود شد', false);
            await loadDashboard();
          };

          actions.appendChild(resetBtn);
          actions.appendChild(clearBtn);
          actions.appendChild(banBtn);
          row.appendChild(info);
          row.appendChild(actions);
          usersList.appendChild(row);
        });
      }

      const appsEl = document.getElementById('adminAppsList');
      appsEl.textContent = '';
      if (!contentData.apps.length) {
        const empty = document.createElement('div');
        empty.className = 'sub';
        empty.textContent = 'وب‌اپی ثبت نشده است.';
        appsEl.appendChild(empty);
      } else {
        contentData.apps.forEach((app) => {
          const row = document.createElement('div');
          row.className = 'list-item';
          const info = document.createElement('div');
          const t = document.createElement('div');
          t.style.fontSize = '13px';
          t.style.fontWeight = '600';
          t.textContent = app.title;
          const m = document.createElement('div');
          m.className = 'sub mono';
          m.textContent = '/app/' + app.id + ' · chat_id: ' + app.chat_id;
          info.appendChild(t);
          info.appendChild(m);

          const actions = document.createElement('div');
          actions.className = 'actions';
          const openA = document.createElement('a');
          openA.href = '/app/' + encodeURIComponent(app.id);
          openA.target = '_blank';
          openA.rel = 'noopener noreferrer';
          openA.className = 'btn btn-primary';
          openA.style.textDecoration = 'none';
          openA.textContent = 'مشاهده';

          const delBtn = document.createElement('button');
          delBtn.className = 'btn btn-danger';
          delBtn.textContent = 'حذف';
          delBtn.onclick = async () => {
            await api('/api/web-admin/app?id=' + encodeURIComponent(app.id), { method: 'DELETE' });
            showNotice('وب‌اپ حذف شد', false);
            await loadDashboard();
          };

          actions.appendChild(openA);
          actions.appendChild(delBtn);
          row.appendChild(info);
          row.appendChild(actions);
          appsEl.appendChild(row);
        });
      }

      const memEl = document.getElementById('adminMemoriesList');
      memEl.textContent = '';
      if (!contentData.memories.length) {
        const empty = document.createElement('div');
        empty.className = 'sub';
        empty.textContent = 'حافظه‌ای ثبت نشده است.';
        memEl.appendChild(empty);
      } else {
        contentData.memories.forEach((mem) => {
          const row = document.createElement('div');
          row.className = 'list-item';
          const info = document.createElement('div');
          const txt = document.createElement('div');
          txt.style.fontSize = '13px';
          txt.textContent = mem.content;
          const m = document.createElement('div');
          m.className = 'sub mono';
          m.textContent = '#' + mem.id + ' · chat_id: ' + mem.chat_id;
          info.appendChild(txt);
          info.appendChild(m);

          const delBtn = document.createElement('button');
          delBtn.className = 'btn btn-danger';
          delBtn.textContent = 'حذف';
          delBtn.onclick = async () => {
            await api('/api/web-admin/memory?id=' + encodeURIComponent(mem.id), { method: 'DELETE' });
            showNotice('حافظه حذف شد', false);
            await loadDashboard();
          };
          row.appendChild(info);
          row.appendChild(delBtn);
          memEl.appendChild(row);
        });
      }
    }

    document.getElementById('saveConfigBtn').addEventListener('click', async () => {
      const payload = {
        BOT_TOKEN: document.getElementById('in_BOT_TOKEN').value.trim(),
        BOT_SECRET: document.getElementById('in_BOT_SECRET').value.trim(),
        ENCRYPTION_SECRET: document.getElementById('in_ENCRYPTION_SECRET').value.trim(),
        DEFAULT_OPENROUTER_KEY: document.getElementById('in_DEFAULT_OPENROUTER_KEY').value.trim(),
        TAVILY_API_KEY: document.getElementById('in_TAVILY_API_KEY').value.trim(),
        ADMIN_ID: document.getElementById('in_ADMIN_ID').value.trim(),
        DEFAULT_MODEL: document.getElementById('in_DEFAULT_MODEL').value.trim(),
        FREE_DAILY_LIMIT: document.getElementById('in_FREE_DAILY_LIMIT').value.trim(),
        FREE_IMAGE_LIMIT: document.getElementById('in_FREE_IMAGE_LIMIT').value.trim(),
      };
      try {
        await api('/api/web-admin/config', { method: 'POST', body: JSON.stringify(payload) });
        ['in_BOT_TOKEN', 'in_BOT_SECRET', 'in_ENCRYPTION_SECRET', 'in_DEFAULT_OPENROUTER_KEY', 'in_TAVILY_API_KEY'].forEach((id) => {
          document.getElementById(id).value = '';
        });
        showNotice('تمام تنظیمات با موفقیت در دیتابیس D1 ذخیره شد', false);
        await loadDashboard();
      } catch (err) {
        showNotice(err.message, true);
      }
    });

    document.getElementById('clearDefaultKeyBtn').addEventListener('click', async () => {
      try {
        await api('/api/web-admin/config', { method: 'POST', body: JSON.stringify({ CLEAR_DEFAULT_OPENROUTER_KEY: true }) });
        showNotice('کلید پیش‌فرض حذف شد؛ کاربران رایگان روی هوش مصنوعی رایگان کلادفلر قرار گرفتند.', false);
        await loadDashboard();
      } catch (err) {
        showNotice(err.message, true);
      }
    });

    document.getElementById('setWebhookBtn').addEventListener('click', async () => {
      const box = document.getElementById('webhookResult');
      box.classList.add('hidden');
      try {
        const res = await api('/api/web-admin/set-webhook', { method: 'POST' });
        box.textContent = JSON.stringify(res, null, 2);
        box.className = 'msg-box msg-ok mono';
        box.classList.remove('hidden');
        showNotice('وب‌هوک تلگرام با موفقیت متصل شد!', false);
      } catch (err) {
        box.textContent = err.message;
        box.className = 'msg-box msg-err mono';
        box.classList.remove('hidden');
      }
    });

    let ringProvidersCatalog = [];
    let ringProvidersInitialized = false;

    function getSelectedRingPreset() {
      const pid = document.getElementById('ringProvider').value;
      return ringProvidersCatalog.find((p) => p.id === pid) || null;
    }

    function populateRingModelOptions(models, keepCurrent) {
      const sel = document.getElementById('ringModelSelect');
      const input = document.getElementById('ringModelInput');
      const countEl = document.getElementById('ringModelsCount');
      const prevVal = input.value.trim();

      sel.textContent = '';
      if (!models || !models.length) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = 'مدل را دستی وارد کنید یا دکمه دریافت زنده مدل‌ها را بزنید';
        sel.appendChild(opt);
        countEl.textContent = '';
        if (!keepCurrent) input.value = '';
        return;
      }

      models.forEach((m) => {
        const opt = document.createElement('option');
        opt.value = m.id;
        opt.textContent = m.label || m.id;
        sel.appendChild(opt);
      });
      countEl.textContent = models.length + ' مدل';

      if (keepCurrent && prevVal && models.some((m) => m.id === prevVal)) {
        sel.value = prevVal;
      } else {
        sel.value = models[0].id;
        input.value = models[0].id;
      }
    }

    function onRingProviderChange() {
      const preset = getSelectedRingPreset();
      const customUrlWrap = document.getElementById('ringCustomUrlWrap');
      const apiKeyInput = document.getElementById('ringApiKey');
      if (!preset) return;
      customUrlWrap.classList.toggle('hidden', !preset.isCustom);
      apiKeyInput.placeholder = preset.keyHint || 'کلید API را وارد کنید...';
      populateRingModelOptions(preset.models || [], false);
    }

    function renderKeyRingSection(ringData) {
      ringProvidersCatalog = Array.isArray(ringData.providers) ? ringData.providers : [];
      const keys = Array.isArray(ringData.keys) ? ringData.keys : [];

      if (!ringProvidersInitialized && ringProvidersCatalog.length) {
        const providerSel = document.getElementById('ringProvider');
        providerSel.textContent = '';
        ringProvidersCatalog.forEach((p) => {
          const opt = document.createElement('option');
          opt.value = p.id;
          opt.textContent = p.label;
          providerSel.appendChild(opt);
        });
        ringProvidersInitialized = true;
        onRingProviderChange();
      }

      const enabledCount = keys.filter((k) => k.is_enabled).length;
      const readyCount = keys.filter((k) => k.is_enabled && k.cooldown_remaining === 0).length;
      const summaryEl = document.getElementById('ringSummaryBox');
      if (enabledCount > 0) {
        summaryEl.textContent = 'حلقه کلیدها فعال است: ' + readyCount + ' کلید آماده از مجموع ' + enabledCount + ' کلید فعال (در صورت لیمیت، جابجایی خودکار انجام می‌شود)';
        summaryEl.className = 'msg-box msg-ok';
      } else {
        summaryEl.textContent = 'هنوز کلید فعالی در حلقه وجود ندارد (ربات روی حالت پیش‌فرض / رایگان کلادفلر کار می‌کند). روی «+ افزودن کلید جدید به حلقه» بزنید.';
        summaryEl.className = 'msg-box';
        document.getElementById('addKeyFormCard').classList.remove('hidden');
      }

      const listEl = document.getElementById('keyRingList');
      listEl.textContent = '';
      if (!keys.length) {
        const empty = document.createElement('div');
        empty.className = 'sub';
        empty.textContent = 'هیچ کلیدی در حلقه ثبت نشده است.';
        listEl.appendChild(empty);
        return;
      }

      keys.forEach((k, idx) => {
        const row = document.createElement('div');
        row.className = 'list-item';

        const info = document.createElement('div');
        info.style.flex = '1';
        info.style.minWidth = '240px';

        const title = document.createElement('div');
        title.style.fontSize = '13px';
        title.style.fontWeight = '700';
        const labelPart = k.label ? ' — ' + k.label : '';
        title.textContent = '#' + (idx + 1) + ' ' + k.provider_label + labelPart;

        const meta = document.createElement('div');
        meta.className = 'sub mono';
        meta.textContent = 'مدل: ' + k.model + ' · کلید: ' + k.key_masked + ' · موفق: ' + k.success_count + ' · خطا: ' + k.fail_count;

        const statusLine = document.createElement('div');
        statusLine.className = 'sub';
        if (!k.is_enabled) {
          statusLine.textContent = 'وضعیت: غیرفعال';
        } else if (k.cooldown_remaining > 0) {
          const mins = Math.ceil(k.cooldown_remaining / 60);
          statusLine.style.color = 'var(--danger)';
          statusLine.textContent = 'وضعیت: در استراحت (بازگشت خودکار تا ' + mins + ' دقیقه دیگر)' + (k.last_error ? ' · خطا: ' + k.last_error : '');
        } else {
          statusLine.style.color = 'var(--success)';
          statusLine.textContent = 'وضعیت: آماده و فعال';
        }

        info.appendChild(title);
        info.appendChild(meta);
        info.appendChild(statusLine);

        const actions = document.createElement('div');
        actions.className = 'actions';

        if (idx > 0) {
          const upBtn = document.createElement('button');
          upBtn.className = 'btn btn-ghost';
          upBtn.textContent = 'بالا';
          upBtn.onclick = async () => {
            await api('/api/web-admin/key-ring/action', { method: 'POST', body: JSON.stringify({ id: k.id, action: 'move_up' }) });
            await loadDashboard();
          };
          actions.appendChild(upBtn);
        }

        if (idx < keys.length - 1) {
          const downBtn = document.createElement('button');
          downBtn.className = 'btn btn-ghost';
          downBtn.textContent = 'پایین';
          downBtn.onclick = async () => {
            await api('/api/web-admin/key-ring/action', { method: 'POST', body: JSON.stringify({ id: k.id, action: 'move_down' }) });
            await loadDashboard();
          };
          actions.appendChild(downBtn);
        }

        if (k.cooldown_remaining > 0 || k.fail_count > 0) {
          const resetBtn = document.createElement('button');
          resetBtn.className = 'btn btn-ghost';
          resetBtn.textContent = 'ریست';
          resetBtn.onclick = async () => {
            await api('/api/web-admin/key-ring/action', { method: 'POST', body: JSON.stringify({ id: k.id, action: 'reset_cooldown' }) });
            showNotice('وضعیت کلید ریست شد و دوباره آماده استفاده است.', false);
            await loadDashboard();
          };
          actions.appendChild(resetBtn);
        }

        const toggleBtn = document.createElement('button');
        toggleBtn.className = 'btn btn-ghost';
        toggleBtn.textContent = k.is_enabled ? 'غیرفعال' : 'فعال';
        toggleBtn.onclick = async () => {
          await api('/api/web-admin/key-ring/action', {
            method: 'POST',
            body: JSON.stringify({ id: k.id, action: 'toggle', is_enabled: !k.is_enabled }),
          });
          await loadDashboard();
        };
        actions.appendChild(toggleBtn);

        const delBtn = document.createElement('button');
        delBtn.className = 'btn btn-danger';
        delBtn.textContent = 'حذف';
        delBtn.onclick = async () => {
          await api('/api/web-admin/key-ring/action', { method: 'POST', body: JSON.stringify({ id: k.id, action: 'delete' }) });
          showNotice('کلید از حلقه حذف شد.', false);
          await loadDashboard();
        };
        actions.appendChild(delBtn);

        row.appendChild(info);
        row.appendChild(actions);
        listEl.appendChild(row);
      });
    }

    document.getElementById('toggleAddKeyBtn').addEventListener('click', () => {
      document.getElementById('addKeyFormCard').classList.toggle('hidden');
    });
    document.getElementById('ringCancelBtn').addEventListener('click', () => {
      document.getElementById('addKeyFormCard').classList.add('hidden');
    });
    document.getElementById('ringProvider').addEventListener('change', onRingProviderChange);
    document.getElementById('ringModelSelect').addEventListener('change', (e) => {
      if (e.target.value) document.getElementById('ringModelInput').value = e.target.value;
    });

    document.getElementById('ringFetchModelsBtn').addEventListener('click', async () => {
      const btn = document.getElementById('ringFetchModelsBtn');
      const preset = getSelectedRingPreset();
      const baseUrl = preset && !preset.isCustom ? preset.baseUrl : document.getElementById('ringCustomBaseUrl').value.trim();
      const apiKey = document.getElementById('ringApiKey').value.trim();
      if (!baseUrl) {
        showNotice('ابتدا لینک Base URL سرویس‌دهنده را وارد کنید.', true);
        return;
      }
      if (!apiKey) {
        showNotice('برای دریافت زنده مدل‌ها ابتدا API Key را وارد کنید.', true);
        return;
      }
      btn.disabled = true;
      btn.textContent = 'در حال دریافت...';
      try {
        const res = await api('/api/web-admin/custom-provider/models', {
          method: 'POST',
          body: JSON.stringify({ base_url: baseUrl, api_key: apiKey }),
        });
        if (preset && preset.isCustom && res.resolvedBaseUrl) {
          document.getElementById('ringCustomBaseUrl').value = res.resolvedBaseUrl;
        }
        populateRingModelOptions(res.models || [], true);
        showNotice((res.models || []).length + ' مدل به‌صورت زنده دریافت شد.', false);
      } catch (err) {
        showNotice(err.message, true);
      } finally {
        btn.disabled = false;
        btn.textContent = 'دریافت زنده مدل‌ها';
      }
    });

    document.getElementById('ringAddSubmitBtn').addEventListener('click', async () => {
      const provider = document.getElementById('ringProvider').value;
      const label = document.getElementById('ringLabel').value.trim();
      const baseUrl = document.getElementById('ringCustomBaseUrl').value.trim();
      const model = document.getElementById('ringModelInput').value.trim();
      const apiKey = document.getElementById('ringApiKey').value.trim();
      try {
        await api('/api/web-admin/key-ring', {
          method: 'POST',
          body: JSON.stringify({ provider, label, base_url: baseUrl, model, api_key: apiKey }),
        });
        document.getElementById('ringApiKey').value = '';
        document.getElementById('ringLabel').value = '';
        showNotice('کلید جدید با موفقیت به حلقه اضافه شد!', false);
        await loadDashboard();
      } catch (err) {
        showNotice(err.message, true);
      }
    });

    checkAuthStatus();
  </script>
</body>
</html>`;
