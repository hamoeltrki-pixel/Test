/* ==========================================================================
   NOVA | نوفا — Admin Dashboard Logic
   ========================================================================== */

(() => {
  const { currency, storageKeys } = window.NOVA_CONFIG;
  const STATUS_LIST = ['جديد', 'قيد التجهيز', 'تم التوصيل', 'ملغي'];

  const state = {
    mode: 'local', // 'server' | 'local'
    baseUrl: '',
    dbMode: '',
    telegramEnabled: false,
    token: localStorage.getItem(storageKeys.adminToken) || '',
    activeTab: 'orders',
    orders: [],
    leads: [],
    search: '',
    statusFilter: 'الكل'
  };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtMoney(n) {
    return `${Math.round(Number(n) || 0).toLocaleString('en-US')} ${currency}`;
  }

  function fmtDate(iso) {
    if (!iso) return '—';
    try {
      return new Intl.DateTimeFormat('ar-EG', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  }

  function cleanWaNumber(phone) {
    const digits = String(phone || '').replace(/\D/g, '');
    if (digits.startsWith('01') && digits.length === 11) return `2${digits}`;
    return digits;
  }

  function toast(msg) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  function authHeaders() {
    const h = { 'Content-Type': 'application/json' };
    if (state.token) h.Authorization = `Bearer ${state.token}`;
    return h;
  }

  function setModeUI() {
    const badge = document.getElementById('modeBadge');
    const text = document.getElementById('modeBadgeText');
    const banner = document.getElementById('localNoticeBanner');
    const logoutBtn = document.getElementById('logoutBtn');
    const capBox = document.getElementById('serverCapabilitiesBox');
    const capDb = document.getElementById('capDbMode');
    const capTg = document.getElementById('capTelegram');

    if (state.mode === 'server') {
      badge.classList.add('server');
      const dbLabel = state.dbMode === 'postgres' ? 'PostgreSQL / Supabase' : 'JSON محلي';
      const tgLabel = state.telegramEnabled ? '• تليجرام ✓' : '';
      text.textContent = `متصل بالسيرفر (${dbLabel}) ${tgLabel}`.trim();
      banner.style.display = 'none';
      logoutBtn.style.display = state.token ? 'inline-flex' : 'none';
      if (capBox) {
        capBox.style.display = 'block';
        capDb.textContent = state.dbMode === 'postgres' ? 'PostgreSQL / Supabase (دائمة)' : 'ملف JSON محلي (احتياطي)';
        capTg.textContent = state.telegramEnabled ? 'مفعّلة ✓' : 'غير مضبوطة';
        capTg.style.color = state.telegramEnabled ? 'var(--success)' : 'var(--warning)';
      }
    } else {
      badge.classList.remove('server');
      text.textContent = 'وضع محلي (المتصفح)';
      banner.style.display = 'flex';
      logoutBtn.style.display = 'none';
      if (capBox) capBox.style.display = 'none';
    }
  }

  async function boot() {
    const health = await window.NOVA_API.checkHealth();
    if (health.online) {
      state.mode = 'server';
      state.baseUrl = health.baseUrl;
      state.dbMode = (health.info && health.info.dbMode) || 'json';
      state.telegramEnabled = Boolean(health.info && health.info.telegramEnabled);
      setModeUI();
      await loadServerData();
    } else {
      state.mode = 'local';
      state.baseUrl = '';
      state.dbMode = '';
      state.telegramEnabled = false;
      setModeUI();
      document.getElementById('loginGate').style.display = 'none';
      document.getElementById('dashboardSection').style.display = 'block';
      loadLocalData();
    }
  }

  async function loadServerData() {
    try {
      const [ordersRes, leadsRes] = await Promise.all([
        fetch(`${state.baseUrl}/api/admin/orders`, { headers: authHeaders() }),
        fetch(`${state.baseUrl}/api/admin/leads`, { headers: authHeaders() })
      ]);

      if (ordersRes.status === 401 || leadsRes.status === 401) {
        state.token = '';
        localStorage.removeItem(storageKeys.adminToken);
        document.getElementById('dashboardSection').style.display = 'none';
        document.getElementById('loginGate').style.display = 'block';
        setModeUI();
        return;
      }

      if (!ordersRes.ok || !leadsRes.ok) {
        throw new Error('Server fetch failed');
      }

      state.orders = await ordersRes.json();
      state.leads = await leadsRes.json();
      document.getElementById('loginGate').style.display = 'none';
      document.getElementById('dashboardSection').style.display = 'block';
      setModeUI();
      renderAll();
    } catch {
      toast('تعذّر جلب البيانات من السيرفر، تأكد من الرابط.');
    }
  }

  function loadLocalData() {
    state.orders = window.NOVA_API.getLocal(storageKeys.localOrders);
    state.leads = window.NOVA_API.getLocal(storageKeys.localLeads);
    renderAll();
  }

  /* ------------------------------------------------------------------------
     Admin Login
     ------------------------------------------------------------------------ */
  document.getElementById('adminLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = document.getElementById('loginError');
    err.textContent = '';
    const password = document.getElementById('adminPasswordInput').value;

    try {
      const res = await fetch(`${state.baseUrl}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const data = await res.json();
      if (!res.ok || !data.token) {
        err.textContent = data.error || 'كلمة المرور غير صحيحة';
        return;
      }
      state.token = data.token;
      localStorage.setItem(storageKeys.adminToken, data.token);
      document.getElementById('adminPasswordInput').value = '';
      await loadServerData();
      toast('تم تسجيل الدخول بنجاح');
    } catch {
      err.textContent = 'تعذر الاتصال بالسيرفر';
    }
  });

  document.getElementById('logoutBtn').addEventListener('click', () => {
    state.token = '';
    localStorage.removeItem(storageKeys.adminToken);
    document.getElementById('dashboardSection').style.display = 'none';
    document.getElementById('loginGate').style.display = 'block';
    setModeUI();
  });

  /* ------------------------------------------------------------------------
     Rendering
     ------------------------------------------------------------------------ */
  function renderAll() {
    renderKpis();
    renderOrders();
    renderLeads();
  }

  function renderKpis() {
    const validOrders = state.orders.filter((o) => o.status !== 'ملغي');
    const revenue = validOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const pending = state.orders.filter((o) => o.status === 'جديد').length;

    document.getElementById('kpiTotalOrders').textContent = state.orders.length;
    document.getElementById('kpiRevenue').textContent = fmtMoney(revenue);
    document.getElementById('kpiPending').textContent = pending;
    document.getElementById('kpiLeads').textContent = state.leads.length;
    document.getElementById('tabOrdersCount').textContent = state.orders.length;
    document.getElementById('tabLeadsCount').textContent = state.leads.length;

    const avg = validOrders.length ? Math.round(revenue / validOrders.length) : 0;
    document.getElementById('kpiOrdersSub').textContent = avg ? `متوسط الطلب: ${fmtMoney(avg)}` : 'من المتجر الإلكتروني';
  }

  function getFilteredOrders() {
    const q = state.search.trim().toLowerCase();
    return state.orders.filter((o) => {
      if (state.statusFilter !== 'الكل' && o.status !== state.statusFilter) return false;
      if (!q) return true;
      return (
        String(o.id || '').toLowerCase().includes(q) ||
        String(o.customerName || '').toLowerCase().includes(q) ||
        String(o.phone || '').toLowerCase().includes(q) ||
        String(o.governorate || '').toLowerCase().includes(q) ||
        String(o.address || '').toLowerCase().includes(q)
      );
    });
  }

  function renderOrders() {
    const tbody = document.getElementById('ordersTableBody');
    const empty = document.getElementById('ordersEmptyState');
    const rows = getFilteredOrders();

    if (!rows.length) {
      tbody.innerHTML = '';
      empty.style.display = 'block';
      return;
    }
    empty.style.display = 'none';

    tbody.innerHTML = rows.map((o) => {
      const itemsHtml = (o.items || []).map((i) =>
        `${escapeHtml(i.name)} (${escapeHtml(i.size)}) × ${i.qty}`
      ).join('<br>');
      const wa = cleanWaNumber(o.phone);
      const options = STATUS_LIST.map((s) =>
        `<option value="${s}" ${o.status === s ? 'selected' : ''}>${s}</option>`
      ).join('');

      return `
        <tr>
          <td><span class="mono">${escapeHtml(o.id)}</span></td>
          <td>
            <strong>${escapeHtml(o.customerName)}</strong><br>
            <span class="mono">${escapeHtml(o.phone)}</span><br>
            ${wa ? `<a class="wa-link" href="https://wa.me/${wa}" target="_blank" rel="noopener noreferrer">محادثة واتساب ↗</a>` : ''}
          </td>
          <td>
            <strong>${escapeHtml(o.governorate || '—')}</strong><br>
            <span style="font-size:0.8rem;color:var(--ink-secondary);">${escapeHtml(o.address || '—')}</span>
          </td>
          <td class="items-list">${itemsHtml || '—'}</td>
          <td><strong>${fmtMoney(o.total)}</strong>${o.promoCode ? `<br><small style="color:var(--success);">كود: ${escapeHtml(o.promoCode)}</small>` : ''}</td>
          <td style="font-size:0.8rem;">${escapeHtml(o.paymentMethod || '—')}</td>
          <td>
            <select class="status-select" data-order-status="${escapeHtml(o.id)}" aria-label="حالة الطلب">
              ${options}
            </select>
          </td>
          <td style="font-size:0.78rem;color:var(--ink-secondary);white-space:nowrap;">${fmtDate(o.createdAt)}</td>
          <td style="white-space:nowrap;">
            <button class="btn btn-outline" style="padding:5px 10px;font-size:0.78rem;" data-view-order="${escapeHtml(o.id)}" type="button">عرض</button>
            <button class="btn btn-danger-soft" data-del-order="${escapeHtml(o.id)}" type="button">حذف</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  function renderLeads() {
    const tbody = document.getElementById('leadsTableBody');
    const empty = document.getElementById('leadsEmptyState');
    const q = state.search.trim().toLowerCase();

    const rows = state.leads.filter((l) => {
      if (!q) return true;
      return (
        String(l.name || '').toLowerCase().includes(q) ||
        String(l.phone || '').toLowerCase().includes(q) ||
        String(l.email || '').toLowerCase().includes(q) ||
        String(l.preferredFamily || '').toLowerCase().includes(q) ||
        String(l.notes || '').toLowerCase().includes(q)
      );
    });

    if (!rows.length) {
      tbody.innerHTML = '';
      empty.style.display = 'block';
      return;
    }
    empty.style.display = 'none';

    tbody.innerHTML = rows.map((l) => {
      const wa = cleanWaNumber(l.phone);
      return `
        <tr>
          <td><span class="mono">${escapeHtml(l.id)}</span></td>
          <td><strong>${escapeHtml(l.name)}</strong></td>
          <td>
            <span class="mono">${escapeHtml(l.phone)}</span><br>
            ${wa ? `<a class="wa-link" href="https://wa.me/${wa}" target="_blank" rel="noopener noreferrer">محادثة واتساب ↗</a>` : ''}
          </td>
          <td style="font-size:0.82rem;">${escapeHtml(l.email || '—')}</td>
          <td>${escapeHtml(l.preferredFamily || '—')}</td>
          <td style="font-size:0.82rem;color:var(--ink-secondary);max-width:260px;">${escapeHtml(l.notes || '—')}</td>
          <td style="font-size:0.78rem;color:var(--ink-secondary);white-space:nowrap;">${fmtDate(l.createdAt)}</td>
          <td>
            <button class="btn btn-danger-soft" data-del-lead="${escapeHtml(l.id)}" type="button">حذف</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  /* ------------------------------------------------------------------------
     Mutations (Status Update / Delete)
     ------------------------------------------------------------------------ */
  document.getElementById('ordersTableBody').addEventListener('change', async (e) => {
    const sel = e.target.closest('select[data-order-status]');
    if (!sel) return;
    const id = sel.dataset.orderStatus;
    const status = sel.value;

    if (state.mode === 'server') {
      const res = await fetch(`${state.baseUrl}/api/admin/orders/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ status })
      });
      if (!res.ok) {
        toast('تعذّر تحديث الحالة على السيرفر');
        return;
      }
      const updated = await res.json();
      state.orders = state.orders.map((o) => (o.id === id ? updated : o));
    } else {
      state.orders = state.orders.map((o) => (o.id === id ? { ...o, status } : o));
      window.NOVA_API.setLocal(storageKeys.localOrders, state.orders);
    }

    renderKpis();
    toast(`تم تحديث حالة الطلب ${id} إلى «${status}»`);
  });

  document.getElementById('ordersTableBody').addEventListener('click', async (e) => {
    const viewBtn = e.target.closest('button[data-view-order]');
    if (viewBtn) {
      const order = state.orders.find((o) => o.id === viewBtn.dataset.viewOrder);
      if (!order) return;
      document.getElementById('detailContent').innerHTML = `
        <p><strong>رقم الطلب:</strong> <span class="mono">${escapeHtml(order.id)}</span></p>
        <p><strong>العميل:</strong> ${escapeHtml(order.customerName)}</p>
        <p><strong>الهاتف:</strong> <span class="mono">${escapeHtml(order.phone)}</span></p>
        <p><strong>البريد:</strong> ${escapeHtml(order.email || '—')}</p>
        <p><strong>المحافظة:</strong> ${escapeHtml(order.governorate || '—')}</p>
        <p><strong>العنوان:</strong> ${escapeHtml(order.address || '—')}</p>
        <p><strong>طريقة الدفع:</strong> ${escapeHtml(order.paymentMethod || '—')}</p>
        <p><strong>الحالة:</strong> ${escapeHtml(order.status)}</p>
        <p><strong>ملاحظات / إهداء:</strong> ${escapeHtml(order.notes || 'لا توجد')}</p>
        <hr style="border:none;border-top:1px solid var(--border);margin:14px 0;">
        <p><strong>المنتجات:</strong></p>
        <ul style="padding-right:18px;margin-bottom:12px;">
          ${(order.items || []).map((i) => `<li>${escapeHtml(i.name)} (${escapeHtml(i.size)}) × ${i.qty} — ${fmtMoney((i.unitPrice || 0) * i.qty)}</li>`).join('')}
        </ul>
        <p><strong>الإجمالي:</strong> <span style="color:var(--gold-deep);font-size:1.1rem;font-weight:700;">${fmtMoney(order.total)}</span></p>
      `;
      document.getElementById('detailModal').classList.add('open');
      return;
    }

    const delBtn = e.target.closest('button[data-del-order]');
    if (delBtn) {
      const id = delBtn.dataset.delOrder;
      if (!confirm(`هل تريد حذف الطلب ${id}؟`)) return;
      if (state.mode === 'server') {
        const res = await fetch(`${state.baseUrl}/api/admin/orders/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: authHeaders()
        });
        if (!res.ok) {
          toast('تعذّر حذف الطلب');
          return;
        }
      }
      state.orders = state.orders.filter((o) => o.id !== id);
      if (state.mode === 'local') {
        window.NOVA_API.setLocal(storageKeys.localOrders, state.orders);
      }
      renderAll();
      toast('تم حذف الطلب');
    }
  });

  document.getElementById('leadsTableBody').addEventListener('click', async (e) => {
    const delBtn = e.target.closest('button[data-del-lead]');
    if (!delBtn) return;
    const id = delBtn.dataset.delLead;
    if (!confirm('هل تريد حذف بيانات هذا العميل؟')) return;

    if (state.mode === 'server') {
      const res = await fetch(`${state.baseUrl}/api/admin/leads/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: authHeaders()
      });
      if (!res.ok) {
        toast('تعذّر الحذف');
        return;
      }
    }
    state.leads = state.leads.filter((l) => l.id !== id);
    if (state.mode === 'local') {
      window.NOVA_API.setLocal(storageKeys.localLeads, state.leads);
    }
    renderAll();
    toast('تم حذف السجل');
  });

  /* ------------------------------------------------------------------------
     Tabs, Filters & CSV Export
     ------------------------------------------------------------------------ */
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.activeTab = btn.dataset.tab;
      document.getElementById('ordersTableWrap').style.display = state.activeTab === 'orders' ? 'block' : 'none';
      document.getElementById('leadsTableWrap').style.display = state.activeTab === 'leads' ? 'block' : 'none';
      document.getElementById('statusFilter').style.display = state.activeTab === 'orders' ? 'inline-block' : 'none';
    });
  });

  document.getElementById('searchInput').addEventListener('input', (e) => {
    state.search = e.target.value;
    renderOrders();
    renderLeads();
  });

  document.getElementById('statusFilter').addEventListener('change', (e) => {
    state.statusFilter = e.target.value;
    renderOrders();
  });

  document.getElementById('refreshBtn').addEventListener('click', async () => {
    await boot();
    toast('تم تحديث البيانات');
  });

  function csvCell(val) {
    let s = String(val ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  }

  document.getElementById('exportCsvBtn').addEventListener('click', () => {
    let csv = '\uFEFF';
    if (state.activeTab === 'orders') {
      csv += ['رقم الطلب', 'الاسم', 'الهاتف', 'البريد', 'المحافظة', 'العنوان', 'المنتجات', 'الإجمالي', 'طريقة الدفع', 'الحالة', 'الملاحظات', 'التاريخ'].map(csvCell).join(',') + '\n';
      state.orders.forEach((o) => {
        const itemsText = (o.items || []).map((i) => `${i.name} (${i.size}) x${i.qty}`).join(' | ');
        csv += [o.id, o.customerName, o.phone, o.email, o.governorate, o.address, itemsText, o.total, o.paymentMethod, o.status, o.notes, o.createdAt].map(csvCell).join(',') + '\n';
      });
    } else {
      csv += ['المعرف', 'الاسم', 'الهاتف', 'البريد', 'العائلة المفضلة', 'الملاحظات', 'التاريخ'].map(csvCell).join(',') + '\n';
      state.leads.forEach((l) => {
        csv += [l.id, l.name, l.phone, l.email, l.preferredFamily, l.notes, l.createdAt].map(csvCell).join(',') + '\n';
      });
    }

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = state.activeTab === 'orders' ? 'nova-orders.csv' : 'nova-leads.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast('تم تصدير ملف CSV بنجاح');
  });

  /* ------------------------------------------------------------------------
     Modals
     ------------------------------------------------------------------------ */
  const settingsModal = document.getElementById('settingsModal');
  const openSettings = () => {
    document.getElementById('apiUrlInput').value = localStorage.getItem(storageKeys.apiBase) || '';
    settingsModal.classList.add('open');
  };
  document.getElementById('openSettingsBtn').addEventListener('click', openSettings);
  document.getElementById('bannerSettingsBtn').addEventListener('click', openSettings);
  document.getElementById('closeSettingsBtn').addEventListener('click', () => settingsModal.classList.remove('open'));
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) settingsModal.classList.remove('open');
  });

  document.getElementById('settingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = document.getElementById('apiUrlInput').value.trim();
    window.NOVA_API.setBaseUrl(url);
    settingsModal.classList.remove('open');
    await boot();
    toast(state.mode === 'server' ? 'تم الاتصال بالسيرفر بنجاح!' : 'تعذر الوصول للسيرفر — ما زلنا في الوضع المحلي');
  });

  document.getElementById('clearApiUrlBtn').addEventListener('click', async () => {
    window.NOVA_API.setBaseUrl('');
    document.getElementById('apiUrlInput').value = '';
    settingsModal.classList.remove('open');
    await boot();
  });

  const testTgBtn = document.getElementById('testTelegramBtn');
  if (testTgBtn) {
    testTgBtn.addEventListener('click', async () => {
      if (state.mode !== 'server') {
        toast('اربط السيرفر أولاً لاختبار تليجرام');
        return;
      }
      if (!state.token) {
        toast('سجّل دخول لوحة الإدارة أولاً');
        return;
      }
      testTgBtn.disabled = true;
      testTgBtn.textContent = 'جاري الإرسال...';
      try {
        const res = await fetch(`${state.baseUrl}/api/admin/telegram/test`, {
          method: 'POST',
          headers: authHeaders()
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          toast(data.message || 'تم إرسال إشعار الاختبار لتليجرام بنجاح!');
        } else {
          toast(data.error || 'تعذر إرسال الإشعار لتليجرام');
        }
      } catch {
        toast('خطأ في الاتصال بالسيرفر');
      } finally {
        testTgBtn.disabled = false;
        testTgBtn.textContent = 'إرسال إشعار تجريبي للتليجرام';
      }
    });
  }

  const detailModal = document.getElementById('detailModal');
  document.getElementById('closeDetailBtn').addEventListener('click', () => detailModal.classList.remove('open'));
  detailModal.addEventListener('click', (e) => {
    if (e.target === detailModal) detailModal.classList.remove('open');
  });

  boot();
})();
