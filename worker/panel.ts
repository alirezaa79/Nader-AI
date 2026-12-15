// Standalone RTL Persian Telegram Mini App HTML for Cloudflare Worker deployment
export function renderMiniAppHtml(): string {
  // This file is self-contained for Wrangler deployment.
  return PANEL_HTML;
}

const PANEL_HTML = `<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>پنل کاربری ربات هوش مصنوعی</title>
  <script src="https://telegram.org/js/telegram-web-app.js" async></script>
  <style>
    :root {
      --bg: #f8fafc;
      --surface: #ffffff;
      --text: #0f172a;
      --muted: #64748b;
      --border: #e2e8f0;
      --accent: #0284c7;
      --accent-text: #ffffff;
      --danger: #dc2626;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: Tahoma, Vazirmatn, system-ui, -apple-system, sans-serif;
      background: var(--bg);
      color: var(--text);
      padding: 16px;
      line-height: 1.6;
    }
    .container { max-width: 640px; margin: 0 auto; display: flex; flex-direction: column; gap: 16px; }
    .header { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .title { font-size: 18px; font-weight: 700; }
    .subtitle { font-size: 12px; color: var(--muted); }
    .tabs { display: flex; gap: 6px; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 4px; overflow-x: auto; }
    .tab {
      flex: 1; white-space: nowrap; border: none; background: transparent; color: var(--muted);
      font-size: 13px; font-weight: 600; padding: 8px 12px; border-radius: 7px; cursor: pointer;
    }
    .tab.active { background: var(--accent); color: var(--accent-text); }
    .card {
      background: var(--surface); border: 1px solid var(--border); border-radius: 12px;
      padding: 16px; display: flex; flex-direction: column; gap: 12px;
    }
    .card-title { font-size: 15px; font-weight: 700; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 13px; }
    .progress-track { width: 100%; height: 8px; background: var(--border); border-radius: 999px; overflow: hidden; }
    .progress-fill { height: 100%; background: var(--accent); transition: width 0.2s ease; }
    input {
      width: 100%; padding: 10px 12px; border-radius: 8px; border: 1px solid var(--border);
      background: var(--bg); color: var(--text); font-size: 13px; outline: none;
    }
    input:focus { border-color: var(--accent); }
    .btn { border: none; border-radius: 8px; padding: 10px 14px; font-size: 13px; font-weight: 600; cursor: pointer; white-space: nowrap; }
    .btn-primary { background: var(--accent); color: var(--accent-text); }
    .btn-danger { background: var(--danger); color: #ffffff; }
    .btn-ghost { background: transparent; border: 1px solid var(--border); color: var(--text); }
    .list { display: flex; flex-direction: column; gap: 8px; }
    .list-item { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; border: 1px solid var(--border); border-radius: 8px; }
    .item-meta { font-size: 12px; color: var(--muted); }
    .toast {
      position: fixed; bottom: 16px; left: 16px; right: 16px; max-width: 608px; margin: 0 auto;
      padding: 10px 14px; border-radius: 8px; background: #0f172a; color: #ffffff;
      font-size: 13px; text-align: center; display: none;
    }
    .hidden { display: none !important; }
    .mono { font-family: ui-monospace, SFMono-Regular, monospace; font-variant-numeric: tabular-nums; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div>
        <div class="title">پنل مدیریت دستیار هوشمند</div>
        <div class="subtitle" id="userSubtitle">در حال بارگذاری اطلاعات...</div>
      </div>
    </div>
    <div class="tabs" id="tabBar">
      <button class="tab active" data-tab="overview">وضعیت و کلید</button>
      <button class="tab" data-tab="models">مدل‌ها</button>
      <button class="tab" data-tab="apps">وب‌اپ‌ها</button>
      <button class="tab" data-tab="memories">حافظه</button>
      <button class="tab hidden" id="adminTabBtn" data-tab="admin">پنل مدیریت</button>
    </div>
    <section id="tab-overview" class="card">
      <div class="card-title">اشتراک و سهمیه روزانه</div>
      <div class="row"><span>سطح دسترسی:</span><strong id="tierLabel">-</strong></div>
      <div class="row"><span>مدل فعال:</span><span class="mono" id="activeModelLabel">-</span></div>
      <div>
        <div class="row" style="margin-bottom:6px;"><span>مصرف امروز</span><span class="mono" id="quotaLabel">0 / 15</span></div>
        <div class="progress-track"><div class="progress-fill" id="quotaBar" style="width:0%"></div></div>
      </div>
      <hr style="border:none;border-top:1px solid var(--border);margin:4px 0;" />
      <div class="card-title">کلید اختصاصی هوش مصنوعی (BYOK)</div>
      <div class="item-meta" id="keyStatusText">کلیدی ثبت نشده است (حالت رایگان)</div>
      <input type="password" id="apiKeyInput" placeholder="AIza... / gsk_... / sk-or-... / sk-..." dir="ltr" />
      <div style="display:flex;gap:8px;">
        <button class="btn btn-primary" style="flex:1;" id="saveKeyBtn">ذخیره امن کلید</button>
        <button class="btn btn-danger hidden" id="deleteKeyBtn">حذف کلید</button>
      </div>
    </section>
    <section id="tab-models" class="card hidden">
      <div class="card-title">انتخاب مدل هوش مصنوعی</div>
      <div class="item-meta" id="modelsNotice">برای انتخاب مدل دلخواه، ابتدا کلید BYOK خود را ثبت کنید.</div>
      <input type="search" id="modelSearch" placeholder="جستجوی مدل (claude, gpt, gemini, deepseek)..." />
      <div class="list" id="modelsList"></div>
    </section>
    <section id="tab-apps" class="card hidden">
      <div class="card-title">وب‌اپ‌ها و بازی‌های ساخته‌شده</div>
      <div class="list" id="appsList"></div>
    </section>
    <section id="tab-memories" class="card hidden">
      <div class="card-title">حافظه بلندمدت ربات</div>
      <div class="list" id="memoriesList"></div>
    </section>
    <section id="tab-admin" class="card hidden">
      <div class="card-title">پنل مدیریت ادمین</div>
      <div class="list" id="adminStatsBox"></div>
      <hr style="border:none;border-top:1px solid var(--border);margin:4px 0;" />
      <div class="card-title">تنظیمات پویا (بدون نیاز به دیپلوی مجدد)</div>
      <label class="item-meta">سقف پیام روزانه کاربران رایگان</label>
      <input type="number" id="adminDailyLimit" min="1" max="1000" dir="ltr" />
      <label class="item-meta">مدل پیش‌فرض کاربران رایگان</label>
      <input type="text" id="adminDefaultModel" dir="ltr" />
      <button class="btn btn-primary" id="saveAdminSettingsBtn">ذخیره تنظیمات سراسری</button>
      <hr style="border:none;border-top:1px solid var(--border);margin:4px 0;" />
      <div class="card-title">مدیریت مسدودسازی کاربر</div>
      <input type="number" id="banChatIdInput" placeholder="آیدی عددی کاربر (chat_id)" dir="ltr" />
      <div style="display:flex;gap:8px;">
        <button class="btn btn-danger" style="flex:1;" id="banUserBtn">مسدود کردن</button>
        <button class="btn btn-ghost" style="flex:1;" id="unbanUserBtn">رفع مسدودیت</button>
      </div>
    </section>
  </div>
  <div class="toast" id="toast"></div>
  <script>
    function readHashParam(name) {
      try {
        const rawHash = (window.location.hash || '').replace(/^#/, '');
        if (!rawHash) return '';
        return new URLSearchParams(rawHash).get(name) || '';
      } catch {
        return '';
      }
    }

    function applyThemeParams(tp) {
      if (!tp || typeof tp !== 'object') return;
      const root = document.documentElement.style;
      if (tp.bg_color) root.setProperty('--bg', tp.bg_color);
      if (tp.secondary_bg_color) root.setProperty('--surface', tp.secondary_bg_color);
      if (tp.text_color) root.setProperty('--text', tp.text_color);
      if (tp.hint_color) root.setProperty('--muted', tp.hint_color);
      if (tp.button_color) root.setProperty('--accent', tp.button_color);
      if (tp.button_text_color) root.setProperty('--accent-text', tp.button_text_color);
    }

    const tg = window.Telegram && window.Telegram.WebApp;
    if (tg) {
      tg.ready();
      tg.expand();
      applyThemeParams(tg.themeParams);
    } else {
      const hashTheme = readHashParam('tgWebAppThemeParams');
      if (hashTheme) {
        try { applyThemeParams(JSON.parse(hashTheme)); } catch {}
      }
    }

    function resolveInitData() {
      const fromTg = (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData) || '';
      if (fromTg) {
        try { sessionStorage.setItem('tg_init_data', fromTg); } catch {}
        return fromTg;
      }
      const fromHash = readHashParam('tgWebAppData');
      if (fromHash) {
        try { sessionStorage.setItem('tg_init_data', fromHash); } catch {}
        return fromHash;
      }
      try { return sessionStorage.getItem('tg_init_data') || ''; } catch { return ''; }
    }

    function resolvePanelToken() {
      const urlParams = new URLSearchParams(window.location.search);
      const fromQuery = urlParams.get('token') || '';
      if (fromQuery) {
        try { sessionStorage.setItem('panel_auth_token', fromQuery); } catch {}
        try {
          urlParams.delete('token');
          const cleanUrl = window.location.pathname + (urlParams.toString() ? '?' + urlParams.toString() : '') + window.location.hash;
          window.history.replaceState(null, '', cleanUrl);
        } catch {}
        return fromQuery;
      }
      try { return sessionStorage.getItem('panel_auth_token') || ''; } catch { return ''; }
    }

    let initData = resolveInitData();
    const panelToken = resolvePanelToken();
    let state = { me: null, models: [], apps: [], memories: [] };
    function showToast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.style.display = 'block';
      setTimeout(() => { el.style.display = 'none'; }, 3500);
    }
    async function api(path, options = {}) {
      if (!initData) initData = resolveInitData();
      const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
      if (initData) headers['X-Telegram-Init-Data'] = initData;
      if (panelToken) headers['X-Panel-Token'] = panelToken;
      const res = await fetch(path, { ...options, headers });
      const rawText = await res.text();
      let data = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        throw new Error('پاسخ غیرمعتبر از سرور (کد ' + res.status + ') — لطفاً تنظیمات ورکر و دیتابیس D1 را بررسی کنید.');
      }
      if (!res.ok) throw new Error(data.error || ('خطای سرور (کد ' + res.status + ')'));
      return data;
    }
    document.querySelectorAll('.tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const target = btn.dataset.tab;
        ['overview', 'models', 'apps', 'memories', 'admin'].forEach((name) => {
          document.getElementById('tab-' + name).classList.toggle('hidden', name !== target);
        });
      });
    });
    function renderOverview() {
      const me = state.me;
      if (!me) return;
      document.getElementById('userSubtitle').textContent = 'شناسه: ' + me.chat_id + (me.is_admin ? ' · مدیر سیستم' : '');
      document.getElementById('tierLabel').textContent = me.is_admin ? 'ادمین (نامحدود)' : me.has_key ? 'BYOK اختصاصی (نامحدود)' : 'رایگان روزانه';
      document.getElementById('activeModelLabel').textContent = me.active_model;
      if (me.has_key || me.is_admin) {
        document.getElementById('quotaLabel').textContent = me.daily_count + ' / نامحدود';
        document.getElementById('quotaBar').style.width = '100%';
      } else {
        const pct = Math.min(100, Math.round((me.daily_count / me.daily_limit) * 100));
        document.getElementById('quotaLabel').textContent = me.daily_count + ' / ' + me.daily_limit;
        document.getElementById('quotaBar').style.width = pct + '%';
      }
      const keyStatus = document.getElementById('keyStatusText');
      const delBtn = document.getElementById('deleteKeyBtn');
      if (me.has_key) {
        keyStatus.textContent = 'کلید فعال: ' + (me.key_masked || 'sk-or-***');
        delBtn.classList.remove('hidden');
      } else {
        keyStatus.textContent = 'کلیدی ثبت نشده است (در حال استفاده از سهمیه رایگان)';
        delBtn.classList.add('hidden');
      }
      document.getElementById('adminTabBtn').classList.toggle('hidden', !me.is_admin);
    }
    function renderModels() {
      const listEl = document.getElementById('modelsList');
      const query = (document.getElementById('modelSearch').value || '').trim().toLowerCase();
      const canSelect = state.me && (state.me.has_key || state.me.is_admin);
      document.getElementById('modelsNotice').textContent = canSelect
        ? 'مدل مورد نظر خود را برای گفتگو انتخاب کنید:'
        : 'برای باز کردن تمام مدل‌ها، ابتدا در تب «وضعیت و کلید» کلید OpenRouter خود را وارد کنید.';
      const filtered = state.models.filter((m) => !query || m.id.toLowerCase().includes(query) || (m.name || '').toLowerCase().includes(query)).slice(0, 40);
      if (!filtered.length) { listEl.innerHTML = '<div class="item-meta">مدلی یافت نشد.</div>'; return; }
      listEl.innerHTML = '';
      filtered.forEach((m) => {
        const item = document.createElement('div');
        item.className = 'list-item';
        const isSelected = state.me && state.me.active_model === m.id;
        item.innerHTML = '<div><div style="font-size:13px;font-weight:600;">' + (m.name || m.id) + '</div><div class="item-meta mono">' + m.id + '</div></div>';
        const btn = document.createElement('button');
        btn.className = isSelected ? 'btn btn-primary' : 'btn btn-ghost';
        btn.textContent = isSelected ? 'فعال' : 'انتخاب';
        btn.disabled = !canSelect || isSelected;
        btn.onclick = async () => {
          try { await api('/api/settings', { method: 'POST', body: JSON.stringify({ model: m.id }) }); showToast('مدل با موفقیت تغییر کرد'); await refreshAll(); }
          catch (e) { showToast(e.message); }
        };
        item.appendChild(btn);
        listEl.appendChild(item);
      });
    }
    function renderApps() {
      const el = document.getElementById('appsList');
      if (!state.apps.length) { el.innerHTML = '<div class="item-meta">هنوز وب‌اپی نساخته‌اید.</div>'; return; }
      el.innerHTML = '';
      state.apps.forEach((app) => {
        const row = document.createElement('div');
        row.className = 'list-item';
        row.innerHTML = '<div><div style="font-size:13px;font-weight:600;">' + app.title + '</div><div class="item-meta mono">/app/' + app.id + '</div></div>';
        const actions = document.createElement('div');
        actions.style.display = 'flex'; actions.style.gap = '6px';
        const openLink = document.createElement('a');
        openLink.href = '/app/' + app.id; openLink.target = '_blank'; openLink.className = 'btn btn-primary'; openLink.textContent = 'اجرا'; openLink.style.textDecoration = 'none';
        const delBtn = document.createElement('button');
        delBtn.className = 'btn btn-danger'; delBtn.textContent = 'حذف';
        delBtn.onclick = async () => { await api('/api/apps?id=' + encodeURIComponent(app.id), { method: 'DELETE' }); showToast('وب‌اپ حذف شد'); await refreshAll(); };
        actions.appendChild(openLink); actions.appendChild(delBtn); row.appendChild(actions); el.appendChild(row);
      });
    }
    function renderMemories() {
      const el = document.getElementById('memoriesList');
      if (!state.memories.length) { el.innerHTML = '<div class="item-meta">هیچ خاطره‌ای ثبت نشده است.</div>'; return; }
      el.innerHTML = '';
      state.memories.forEach((mem) => {
        const row = document.createElement('div'); row.className = 'list-item';
        const text = document.createElement('div'); text.style.fontSize = '13px'; text.textContent = mem.content;
        const delBtn = document.createElement('button'); delBtn.className = 'btn btn-danger'; delBtn.textContent = 'حذف';
        delBtn.onclick = async () => { await api('/api/memories?id=' + mem.id, { method: 'DELETE' }); showToast('حافظه حذف شد'); await refreshAll(); };
        row.appendChild(text); row.appendChild(delBtn); el.appendChild(row);
      });
    }
    async function loadAdminStats() {
      if (!state.me || !state.me.is_admin) return;
      const stats = await api('/api/admin/stats');
      const box = document.getElementById('adminStatsBox');
      box.innerHTML =
        '<div class="list-item"><span>کل کاربران</span><strong class="mono">' + stats.totalUsers + '</strong></div>' +
        '<div class="list-item"><span>فعال امروز</span><strong class="mono">' + stats.activeToday + '</strong></div>' +
        '<div class="list-item"><span>کاربران BYOK</span><strong class="mono">' + stats.byokUsers + '</strong></div>' +
        '<div class="list-item"><span>وب‌اپ‌های ساخته‌شده</span><strong class="mono">' + stats.totalApps + '</strong></div>';
      document.getElementById('adminDailyLimit').value = stats.freeDailyLimit;
      document.getElementById('adminDefaultModel').value = stats.defaultModel;
    }
    async function refreshAll() {
      const me = await api('/api/me');
      state.me = me;
      renderOverview();

      const [modelsRes, appsRes, memRes] = await Promise.all([
        api('/api/models').catch(() => ({ models: [] })),
        api('/api/apps').catch(() => ({ apps: [] })),
        api('/api/memories').catch(() => ({ memories: [] })),
      ]);
      state.models = modelsRes.models || [];
      state.apps = appsRes.apps || [];
      state.memories = memRes.memories || [];
      renderModels();
      renderApps();
      renderMemories();
      await loadAdminStats().catch(() => undefined);
    }
    document.getElementById('modelSearch').addEventListener('input', renderModels);
    document.getElementById('saveKeyBtn').addEventListener('click', async () => {
      const key = document.getElementById('apiKeyInput').value.trim();
      const valid = key.length >= 20 && (key.startsWith('sk-or-') || key.startsWith('AIza') || key.startsWith('gsk_') || key.startsWith('sk-'));
      if (!valid) return showToast('فرمت کلید معتبر نیست (AIza / gsk_ / sk-or- / sk-)');
      try { await api('/api/settings', { method: 'POST', body: JSON.stringify({ openrouter_key: key }) }); document.getElementById('apiKeyInput').value = ''; showToast('کلید با رمزنگاری AES-GCM ذخیره شد'); await refreshAll(); }
      catch (e) { showToast(e.message); }
    });
    document.getElementById('deleteKeyBtn').addEventListener('click', async () => {
      try { await api('/api/settings', { method: 'POST', body: JSON.stringify({ delete_key: true }) }); showToast('کلید حذف شد'); await refreshAll(); }
      catch (e) { showToast(e.message); }
    });
    document.getElementById('saveAdminSettingsBtn').addEventListener('click', async () => {
      try {
        await api('/api/admin/settings', { method: 'POST', body: JSON.stringify({ FREE_DAILY_LIMIT: Number(document.getElementById('adminDailyLimit').value), DEFAULT_MODEL: document.getElementById('adminDefaultModel').value.trim() }) });
        showToast('تنظیمات سراسری ذخیره شد'); await refreshAll();
      } catch (e) { showToast(e.message); }
    });
    document.getElementById('banUserBtn').addEventListener('click', async () => {
      const chatId = Number(document.getElementById('banChatIdInput').value);
      if (!chatId) return showToast('آیدی عددی کاربر را وارد کنید');
      await api('/api/admin/ban', { method: 'POST', body: JSON.stringify({ chat_id: chatId, is_banned: true }) });
      showToast('کاربر مسدود شد');
    });
    document.getElementById('unbanUserBtn').addEventListener('click', async () => {
      const chatId = Number(document.getElementById('banChatIdInput').value);
      if (!chatId) return showToast('آیدی عددی کاربر را وارد کنید');
      await api('/api/admin/ban', { method: 'POST', body: JSON.stringify({ chat_id: chatId, is_banned: false }) });
      showToast('مسدودیت کاربر رفع شد');
    });
    refreshAll().catch((e) => {
      document.getElementById('userSubtitle').textContent = e.message;
      showToast(e.message);
    });
  </script>
</body>
</html>`;
