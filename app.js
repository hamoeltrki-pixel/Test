/* ==========================================================================
   NOVA | نوفا — Storefront Interactive Logic
   ========================================================================== */

(() => {
  const { currency, freeShippingThreshold, shippingFee, promoCodes, storageKeys } = window.NOVA_CONFIG;
  const products = window.NOVA_PRODUCTS;

  const state = {
    family: 'الكل',
    search: '',
    selectedSizes: {},
    cart: [],
    promoCode: '',
    discountRate: 0,
    finder: { occasion: 'evening', vibe: 'warm', intensity: 'strong' },
    serverOnline: false,
    apiBase: ''
  };

  // Initialize default sizes
  products.forEach((p) => {
    const keys = Object.keys(p.prices);
    state.selectedSizes[p.id] = keys.includes('100ml') ? '100ml' : keys[0];
  });

  // Load persisted cart
  try {
    state.cart = JSON.parse(localStorage.getItem(storageKeys.cart) || '[]');
  } catch {
    state.cart = [];
  }

  const fmt = (n) => `${Math.round(n).toLocaleString('ar-EG')} ${currency}`;
  const fmtPlain = (n) => `${Math.round(n).toLocaleString('en-US')} ${currency}`;

  function saveCart() {
    localStorage.setItem(storageKeys.cart, JSON.stringify(state.cart));
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message) {
    const container = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'all 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3000);
  }

  /* ------------------------------------------------------------------------
     Server Connectivity Check
     ------------------------------------------------------------------------ */
  async function initServerStatus() {
    const dot = document.getElementById('serverStatusDot');
    const text = document.getElementById('serverStatusText');
    const health = await window.NOVA_API.checkHealth();
    state.serverOnline = health.online;
    state.apiBase = health.baseUrl || '';

    if (health.online) {
      dot.classList.add('online');
      text.textContent = `متصل بالسيرفر وقاعدة البيانات الحية (${health.baseUrl})`;
    } else {
      dot.classList.remove('online');
      text.textContent = 'وضع العرض المحلي: تُحفظ البيانات مؤقتاً بالمتصفح ويمكن ربطها بسيرفر Node.js من لوحة الإدارة.';
    }
  }

  /* ------------------------------------------------------------------------
     Header & Mobile Menu
     ------------------------------------------------------------------------ */
  const header = document.getElementById('siteHeader');
  window.addEventListener('scroll', () => {
    header.classList.toggle('scrolled', window.scrollY > 36);
  }, { passive: true });

  const mobileNav = document.getElementById('mobileNav');
  document.getElementById('openMobileMenuBtn').addEventListener('click', () => {
    mobileNav.classList.add('open');
    mobileNav.setAttribute('aria-hidden', 'false');
  });
  document.getElementById('closeMobileMenuBtn').addEventListener('click', closeMobileNav);
  mobileNav.addEventListener('click', (e) => {
    if (e.target === mobileNav) closeMobileNav();
  });
  mobileNav.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeMobileNav));
  function closeMobileNav() {
    mobileNav.classList.remove('open');
    mobileNav.setAttribute('aria-hidden', 'true');
  }

  /* ------------------------------------------------------------------------
     Reveal on Scroll
     ------------------------------------------------------------------------ */
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));

  /* ------------------------------------------------------------------------
     Catalog Rendering
     ------------------------------------------------------------------------ */
  function renderProducts() {
    const grid = document.getElementById('productsGrid');
    const q = state.search.trim().toLowerCase();

    // Display the 5 signature single bottles in the main grid (Discovery Set has its own feature banner)
    const filtered = products
      .filter((p) => p.id !== 'nova-discovery')
      .filter((p) => state.family === 'الكل' || p.family === state.family)
      .filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.latin.toLowerCase().includes(q) ||
          p.familyLabel.toLowerCase().includes(q) ||
          p.shortDesc.toLowerCase().includes(q) ||
          p.notes.top.toLowerCase().includes(q) ||
          p.notes.heart.toLowerCase().includes(q) ||
          p.notes.base.toLowerCase().includes(q)
        );
      });

    if (!filtered.length) {
      grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:48px 16px;color:var(--ink-muted);">لا توجد عطور مطابقة للبحث الحالي. جرّب كلمة أخرى مثل «عود» أو «ورد».</div>`;
      return;
    }

    grid.innerHTML = filtered.map((p) => {
      const size = state.selectedSizes[p.id];
      const price = p.prices[size];
      const sizeButtons = Object.keys(p.prices).map((s) => `
        <button type="button" class="size-chip ${s === size ? 'active' : ''}" data-action="size" data-id="${p.id}" data-size="${s}">
          ${s === '50ml' ? '50 مل' : '100 مل'}
        </button>
      `).join('');

      return `
        <article class="product-card" data-product-id="${p.id}">
          <div class="product-media">
            <img src="${p.image}" alt="${escapeHtml(p.name)} — ${escapeHtml(p.latin)}" loading="lazy" />
            <span class="product-badge">${escapeHtml(p.badge)}</span>
            <button type="button" class="product-quick-btn" data-action="quickview" data-id="${p.id}">عرض هرم العطر والتفاصيل</button>
          </div>
          <div class="product-body">
            <span class="product-family">${escapeHtml(p.familyLabel)} • ${escapeHtml(p.concentration)}</span>
            <div class="product-title-row">
              <h3 class="product-title">${escapeHtml(p.name)}</h3>
              <span class="product-en">${escapeHtml(p.latin)}</span>
            </div>
            <p class="product-notes">${escapeHtml(p.shortDesc)}</p>
            <div class="size-toggle">${sizeButtons}</div>
            <div class="product-footer">
              <div class="product-price">${fmtPlain(price)}</div>
              <button type="button" class="btn btn-primary btn-sm" data-action="add" data-id="${p.id}">أضف للسلة</button>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  document.getElementById('productsGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const { action, id, size } = btn.dataset;
    if (action === 'size') {
      state.selectedSizes[id] = size;
      renderProducts();
    } else if (action === 'add') {
      addToCart(id, state.selectedSizes[id]);
    } else if (action === 'quickview') {
      openQuickView(id);
    }
  });

  document.querySelectorAll('.filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.family = btn.dataset.family;
      renderProducts();
    });
  });

  document.getElementById('catalogSearch').addEventListener('input', (e) => {
    state.search = e.target.value;
    renderProducts();
  });

  document.getElementById('addDiscoveryBtn').addEventListener('click', () => {
    addToCart('nova-discovery', '5×10ml');
  });

  /* ------------------------------------------------------------------------
     Quick View Modal
     ------------------------------------------------------------------------ */
  const qvModal = document.getElementById('quickViewModal');
  document.getElementById('closeQvBtn').addEventListener('click', () => qvModal.classList.remove('open'));
  qvModal.addEventListener('click', (e) => {
    if (e.target === qvModal) qvModal.classList.remove('open');
  });

  function openQuickView(id) {
    const p = products.find((item) => item.id === id);
    if (!p) return;
    const size = state.selectedSizes[p.id];
    const content = document.getElementById('quickViewContent');

    const renderQv = () => {
      const currentSize = state.selectedSizes[p.id];
      const price = p.prices[currentSize];
      content.innerHTML = `
        <div class="quickview-grid">
          <div class="quickview-img">
            <img src="${p.image}" alt="${escapeHtml(p.name)}" />
          </div>
          <div class="quickview-body">
            <span class="eyebrow">${escapeHtml(p.familyLabel)} • ${escapeHtml(p.concentration)}</span>
            <h3 id="qvTitle" style="font-family:var(--font-display);font-size:2rem;line-height:1.2;">${escapeHtml(p.name)}</h3>
            <div style="font-family:var(--font-latin);color:var(--ink-muted);letter-spacing:0.12em;direction:ltr;text-align:right;margin-bottom:14px;">${escapeHtml(p.latin)}</div>
            <p style="font-size:0.92rem;color:var(--ink-secondary);line-height:1.8;">${escapeHtml(p.description)}</p>

            <div class="pyramid-list">
              <div class="pyramid-row"><strong>المقدمة:</strong><span>${escapeHtml(p.notes.top)}</span></div>
              <div class="pyramid-row"><strong>القلب:</strong><span>${escapeHtml(p.notes.heart)}</span></div>
              <div class="pyramid-row"><strong>القاعدة:</strong><span>${escapeHtml(p.notes.base)}</span></div>
            </div>

            <div class="perf-bar">
              <div class="perf-bar-head"><span>الثبات (Longevity)</span><span>${p.longevity}%</span></div>
              <div class="perf-track"><div class="perf-fill" style="width:${p.longevity}%;"></div></div>
            </div>
            <div class="perf-bar" style="margin-bottom:18px;">
              <div class="perf-bar-head"><span>الفوحان (Sillage)</span><span>${p.projection}%</span></div>
              <div class="perf-track"><div class="perf-fill" style="width:${p.projection}%;background:var(--gold);"></div></div>
            </div>

            <div class="size-toggle" style="margin-bottom:18px;">
              ${Object.keys(p.prices).map((s) => `
                <button type="button" class="size-chip ${s === currentSize ? 'active' : ''}" data-qv-size="${s}">
                  ${s === '50ml' ? '50 مل' : s === '100ml' ? '100 مل' : s} — ${fmtPlain(p.prices[s])}
                </button>
              `).join('')}
            </div>

            <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;">
              <strong style="font-size:1.35rem;">${fmtPlain(price)}</strong>
              <button type="button" class="btn btn-primary" id="qvAddBtn">أضف للسلة</button>
            </div>
          </div>
        </div>
      `;

      content.querySelectorAll('[data-qv-size]').forEach((b) => {
        b.addEventListener('click', () => {
          state.selectedSizes[p.id] = b.dataset.qvSize;
          renderQv();
          renderProducts();
        });
      });

      document.getElementById('qvAddBtn').addEventListener('click', () => {
        addToCart(p.id, state.selectedSizes[p.id]);
        qvModal.classList.remove('open');
      });
    };

    renderQv();
    qvModal.classList.add('open');
  }

  /* ------------------------------------------------------------------------
     Interactive Fragrance Finder
     ------------------------------------------------------------------------ */
  function computeFinderMatch() {
    const candidates = products.filter((p) => p.id !== 'nova-discovery');
    let best = candidates[0];
    let bestScore = -1;

    candidates.forEach((p) => {
      let score = 0;
      if (p.vibe.includes(state.finder.vibe)) score += 5;
      if (p.occasions.includes(state.finder.occasion)) score += 3;
      if (p.intensity === state.finder.intensity) score += 2;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    });

    return best;
  }

  function renderFinderResult() {
    const match = computeFinderMatch();
    const box = document.getElementById('finderResult');
    box.innerHTML = `
      <div>
        <span class="finder-match-tag">أفضل ترشيح لك من نوفا</span>
        <div class="finder-result-media" style="margin-top:10px;">
          <img src="${match.image}" alt="${escapeHtml(match.name)}" />
          <div>
            <h4>${escapeHtml(match.name)}</h4>
            <div style="font-family:var(--font-latin);font-size:0.85rem;color:var(--ink-muted);direction:ltr;text-align:right;margin-bottom:6px;">${escapeHtml(match.latin)}</div>
            <p style="font-size:0.85rem;color:var(--ink-secondary);line-height:1.6;">${escapeHtml(match.shortDesc)}</p>
          </div>
        </div>
      </div>
      <div style="padding-top:12px;border-top:1px solid rgba(24,20,17,0.1);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <div>
          <small style="display:block;color:var(--ink-muted);font-size:0.75rem;">حجم 100 مل • ${escapeHtml(match.concentration)}</small>
          <strong style="font-size:1.18rem;">${fmtPlain(match.prices['100ml'])}</strong>
        </div>
        <button class="btn btn-primary btn-sm" id="finderAddBtn" type="button">أضفه للسلة</button>
      </div>
    `;
    document.getElementById('finderAddBtn').addEventListener('click', () => {
      addToCart(match.id, '100ml');
    });
  }

  document.querySelectorAll('.finder-options').forEach((group) => {
    const key = group.dataset.finderGroup;
    group.addEventListener('click', (e) => {
      const btn = e.target.closest('.finder-opt');
      if (!btn) return;
      group.querySelectorAll('.finder-opt').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.finder[key] = btn.dataset.val;
      renderFinderResult();
    });
  });

  /* ------------------------------------------------------------------------
     Cart Drawer
     ------------------------------------------------------------------------ */
  const cartDrawer = document.getElementById('cartDrawer');
  const cartBackdrop = document.getElementById('cartBackdrop');

  function openCart() {
    cartDrawer.classList.add('open');
    cartBackdrop.classList.add('open');
    cartDrawer.setAttribute('aria-hidden', 'false');
    renderCart();
  }

  function closeCart() {
    cartDrawer.classList.remove('open');
    cartBackdrop.classList.remove('open');
    cartDrawer.setAttribute('aria-hidden', 'true');
  }

  document.getElementById('openCartBtn').addEventListener('click', openCart);
  document.getElementById('closeCartBtn').addEventListener('click', closeCart);
  cartBackdrop.addEventListener('click', closeCart);

  function addToCart(productId, size) {
    const p = products.find((item) => item.id === productId);
    if (!p) return;
    const chosenSize = p.prices[size] ? size : Object.keys(p.prices)[0];
    const existing = state.cart.find((i) => i.id === productId && i.size === chosenSize);
    if (existing) {
      existing.qty += 1;
    } else {
      state.cart.push({ id: productId, size: chosenSize, qty: 1 });
    }
    saveCart();
    renderCart();
    showToast(`تمت إضافة «${p.name}» إلى السلة`);
  }

  function getCartTotals() {
    let subtotal = 0;
    let count = 0;
    const expanded = state.cart
      .map((item) => {
        const p = products.find((pr) => pr.id === item.id);
        if (!p || !p.prices[item.size]) return null;
        const unitPrice = p.prices[item.size];
        subtotal += unitPrice * item.qty;
        count += item.qty;
        return { ...item, product: p, unitPrice, lineTotal: unitPrice * item.qty };
      })
      .filter(Boolean);

    const discount = Math.round(subtotal * state.discountRate);
    const afterDiscount = Math.max(0, subtotal - discount);
    const shipping = afterDiscount === 0 || afterDiscount >= freeShippingThreshold ? 0 : shippingFee;
    const total = afterDiscount + shipping;
    return { items: expanded, count, subtotal, discount, shipping, total };
  }

  function renderCart() {
    const totals = getCartTotals();
    document.getElementById('cartCount').textContent = totals.count;

    const progressPct = Math.min(100, Math.round((totals.subtotal / freeShippingThreshold) * 100));
    document.getElementById('shippingProgressFill').style.width = `${progressPct}%`;
    document.getElementById('shippingProgressText').textContent =
      totals.subtotal >= freeShippingThreshold
        ? 'مبروك! حصلت على شحن مجاني لطلبك.'
        : `أضف منتجات بقيمة ${fmtPlain(freeShippingThreshold - totals.subtotal)} للحصول على شحن مجاني`;

    const container = document.getElementById('cartItemsContainer');
    if (!totals.items.length) {
      container.innerHTML = `<div class="cart-empty"><p>سلة التسوق فارغة حالياً.</p><p style="font-size:0.84rem;margin-top:6px;">اختر عطرك المفضل من المجموعة للبدء.</p></div>`;
    } else {
      container.innerHTML = totals.items.map((item) => `
        <div class="cart-item">
          <img src="${item.product.image}" alt="${escapeHtml(item.product.name)}" />
          <div class="cart-item-info">
            <h4>${escapeHtml(item.product.name)}</h4>
            <div class="cart-item-meta">${item.size === '50ml' ? '50 مل' : item.size === '100ml' ? '100 مل' : item.size} • ${fmtPlain(item.unitPrice)}</div>
            <div class="cart-item-controls">
              <div class="qty-box">
                <button type="button" data-cart-op="dec" data-id="${item.id}" data-size="${item.size}" aria-label="تقليل">−</button>
                <span>${item.qty}</span>
                <button type="button" data-cart-op="inc" data-id="${item.id}" data-size="${item.size}" aria-label="زيادة">+</button>
              </div>
              <button type="button" class="remove-btn" data-cart-op="rm" data-id="${item.id}" data-size="${item.size}">حذف</button>
            </div>
          </div>
        </div>
      `).join('');
    }

    document.getElementById('cartSubtotal').textContent = fmtPlain(totals.subtotal);
    const discountLine = document.getElementById('discountLine');
    if (totals.discount > 0) {
      discountLine.style.display = 'flex';
      document.getElementById('cartDiscount').textContent = `− ${fmtPlain(totals.discount)}`;
    } else {
      discountLine.style.display = 'none';
    }
    document.getElementById('cartShipping').textContent = totals.shipping === 0 && totals.subtotal > 0 ? 'مجاني' : fmtPlain(totals.shipping);
    document.getElementById('cartTotal').textContent = fmtPlain(totals.total);
    document.getElementById('coTotalPreview').textContent = fmtPlain(totals.total);
  }

  document.getElementById('cartItemsContainer').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-cart-op]');
    if (!btn) return;
    const { cartOp, id, size } = btn.dataset;
    const idx = state.cart.findIndex((i) => i.id === id && i.size === size);
    if (idx === -1) return;
    if (cartOp === 'inc') state.cart[idx].qty += 1;
    if (cartOp === 'dec') {
      state.cart[idx].qty -= 1;
      if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);
    }
    if (cartOp === 'rm') state.cart.splice(idx, 1);
    saveCart();
    renderCart();
  });

  document.getElementById('applyPromoBtn').addEventListener('click', () => {
    const code = document.getElementById('promoInput').value.trim().toUpperCase();
    if (promoCodes[code]) {
      state.promoCode = code;
      state.discountRate = promoCodes[code];
      renderCart();
      showToast(`تم تطبيق كود الخصم ${code} بنجاح!`);
    } else {
      state.promoCode = '';
      state.discountRate = 0;
      renderCart();
      showToast('كود الخصم غير صحيح. جرّب NOVA10');
    }
  });

  /* ------------------------------------------------------------------------
     Checkout Modal & Order Submission -> Backend / Local Fallback
     ------------------------------------------------------------------------ */
  const checkoutModal = document.getElementById('checkoutModal');
  document.getElementById('openCheckoutBtn').addEventListener('click', () => {
    const totals = getCartTotals();
    if (!totals.items.length) {
      showToast('أضف منتجاً واحداً على الأقل قبل إتمام الطلب');
      return;
    }
    closeCart();
    document.getElementById('coTotalPreview').textContent = fmtPlain(totals.total);
    checkoutModal.classList.add('open');
  });

  document.getElementById('closeCheckoutBtn').addEventListener('click', () => {
    checkoutModal.classList.remove('open');
  });
  checkoutModal.addEventListener('click', (e) => {
    if (e.target === checkoutModal) checkoutModal.classList.remove('open');
  });

  document.getElementById('checkoutForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const totals = getCartTotals();
    if (!totals.items.length) return;

    const btn = document.getElementById('submitOrderBtn');
    btn.disabled = true;
    btn.textContent = 'جاري حفظ الطلب...';

    const payload = {
      customerName: document.getElementById('coName').value.trim(),
      phone: document.getElementById('coPhone').value.trim(),
      email: document.getElementById('coEmail').value.trim(),
      governorate: document.getElementById('coGov').value,
      address: document.getElementById('coAddress').value.trim(),
      paymentMethod: document.getElementById('coPayment').value,
      notes: document.getElementById('coNotes').value.trim(),
      promoCode: state.promoCode,
      items: totals.items.map((i) => ({
        id: i.id,
        name: i.product.name,
        size: i.size,
        qty: i.qty,
        unitPrice: i.unitPrice
      }))
    };

    let savedOrder = null;
    let savedToServer = false;

    const base = window.NOVA_API.getBaseUrl();
    if (base) {
      try {
        const res = await fetch(`${base}/api/orders`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          savedOrder = await res.json();
          savedToServer = true;
        }
      } catch {
        savedToServer = false;
      }
    }

    if (!savedToServer) {
      const localOrders = window.NOVA_API.getLocal(storageKeys.localOrders);
      savedOrder = {
        id: `NV-L-${Date.now().toString().slice(-6)}`,
        ...payload,
        subtotal: totals.subtotal,
        discount: totals.discount,
        shipping: totals.shipping,
        total: totals.total,
        status: 'جديد',
        source: 'local',
        createdAt: new Date().toISOString()
      };
      localOrders.unshift(savedOrder);
      window.NOVA_API.setLocal(storageKeys.localOrders, localOrders);
    }

    // Clear cart
    state.cart = [];
    state.promoCode = '';
    state.discountRate = 0;
    saveCart();
    renderCart();

    const modeMsg = savedToServer
      ? 'تم حفظ طلبك بنجاح في قاعدة بيانات السيرفر.'
      : 'تم حفظ طلبك محلياً في المتصفح (اربط سيرفر Node.js من لوحة الإدارة لمزامنته مع كل الأجهزة).';

    document.getElementById('checkoutContent').innerHTML = `
      <div class="confirmation-box">
        <div class="confirmation-check">✓</div>
        <h3 style="font-family:var(--font-display);font-size:1.9rem;margin-bottom:8px;">تم استلام طلبك بنجاح!</h3>
        <p style="color:var(--ink-secondary);margin-bottom:16px;">شكراً لثقتك في دار نوفا للعطور، ${escapeHtml(payload.customerName)}.</p>
        <div style="background:var(--bg-sand);padding:14px 18px;border-radius:var(--radius-sm);display:inline-block;margin-bottom:16px;">
          <span style="font-size:0.84rem;color:var(--ink-muted);">رقم الطلب: </span>
          <strong style="font-family:ui-monospace,monospace;">${escapeHtml(savedOrder.id)}</strong>
        </div>
        <p style="font-size:0.84rem;color:var(--ink-muted);margin-bottom:24px;">${modeMsg}</p>
        <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
          <a href="admin.html" class="btn btn-primary btn-sm">عرض الطلب في لوحة الإدارة</a>
          <button class="btn btn-outline btn-sm" type="button" onclick="window.location.reload()">العودة للمتجر</button>
        </div>
      </div>
    `;
  });

  /* ------------------------------------------------------------------------
     Customer Lead / Registration Form -> Backend / Local Fallback
     ------------------------------------------------------------------------ */
  document.getElementById('leadForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('leadSubmitBtn');
    btn.disabled = true;
    btn.textContent = 'جاري التسجيل...';

    const payload = {
      name: document.getElementById('leadName').value.trim(),
      phone: document.getElementById('leadPhone').value.trim(),
      email: document.getElementById('leadEmail').value.trim(),
      preferredFamily: document.getElementById('leadFamily').value,
      notes: document.getElementById('leadNotes').value.trim(),
      source: 'نموذج التسجيل بالموقع'
    };

    let savedToServer = false;
    const base = window.NOVA_API.getBaseUrl();
    if (base) {
      try {
        const res = await fetch(`${base}/api/leads`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (res.ok) savedToServer = true;
      } catch {
        savedToServer = false;
      }
    }

    if (!savedToServer) {
      const localLeads = window.NOVA_API.getLocal(storageKeys.localLeads);
      localLeads.unshift({
        id: `LD-L-${Date.now().toString().slice(-6)}`,
        ...payload,
        createdAt: new Date().toISOString()
      });
      window.NOVA_API.setLocal(storageKeys.localLeads, localLeads);
    }

    e.target.reset();
    btn.disabled = false;
    btn.textContent = 'تسجيل البيانات الآن';
    showToast(
      savedToServer
        ? 'تم تسجيل بياناتك بنجاح في السيرفر! استخدم كود NOVA10 للخصم.'
        : 'تم حفظ بياناتك في المتصفح وتظهر الآن في لوحة الإدارة!'
    );
  });

  // Boot
  renderProducts();
  renderFinderResult();
  renderCart();
  initServerStatus();
})();
