/* ==========================================================================
   NOVA | نوفا — Telegram Instant Notification Service
   Sends formatted Arabic alerts on new orders, customer leads, and test checks.
   Never leaks bot token in logs and never blocks database persistence on failure.
   ========================================================================== */

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function cleanWaNumber(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('01') && digits.length === 11) return `2${digits}`;
  return digits;
}

function createTelegramNotifier({ botToken, chatId, apiBaseUrl = 'https://api.telegram.org' }) {
  const token = String(botToken || '').trim();
  const targetChatId = String(chatId || '').trim();
  const enabled = Boolean(token && targetChatId);

  async function sendHtmlMessage(html) {
    if (!enabled) {
      return { sent: false, skipped: true, reason: 'Telegram not configured' };
    }

    const endpoint = `${apiBaseUrl.replace(/\/+$/, '')}/bot${token}/sendMessage`;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: targetChatId,
          text: html,
          parse_mode: 'HTML',
          disable_web_page_preview: true
        }),
        signal: controller.signal
      });
      clearTimeout(timer);

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        const desc = errBody.description || `HTTP ${res.status}`;
        console.warn(`[NOVA Telegram] Send failed: ${desc}`);
        return { sent: false, error: desc };
      }

      return { sent: true };
    } catch (err) {
      const msg = err.name === 'AbortError' ? 'Telegram request timed out' : err.message;
      console.warn(`[NOVA Telegram] Network error: ${msg}`);
      return { sent: false, error: msg };
    }
  }

  return {
    enabled,

    async notifyNewOrder(order) {
      const itemsLines = (order.items || [])
        .map((i) => `• ${escapeHtml(i.name)} (${escapeHtml(i.size)}) × ${i.qty} — ${Number(i.unitPrice) * Number(i.qty)} ج.م`)
        .join('\n');

      const wa = cleanWaNumber(order.phone);
      const waLine = wa ? `\n📲 <a href="https://wa.me/${wa}">مراسلة العميل واتساب</a>` : '';
      const promoLine = order.promoCode ? `\n🏷️ كود الخصم: <code>${escapeHtml(order.promoCode)}</code> (−${order.discount} ج.م)` : '';
      const notesLine = order.notes ? `\n📝 ملاحظة: ${escapeHtml(order.notes)}` : '';

      const message = [
        `✨ <b>طلب جديد — دار نوفا للعطور (NOVA)</b>`,
        ``,
        `🆔 رقم الطلب: <code>${escapeHtml(order.id)}</code>`,
        `👤 العميل: ${escapeHtml(order.customerName)}`,
        `📞 الهاتف: <code>${escapeHtml(order.phone)}</code>${waLine}`,
        `📍 العنوان: ${escapeHtml(order.governorate)} — ${escapeHtml(order.address)}`,
        `💳 الدفع: ${escapeHtml(order.paymentMethod)}`,
        ``,
        `🧴 <b>المنتجات:</b>`,
        itemsLines,
        promoLine,
        `🚚 الشحن: ${order.shipping === 0 ? 'مجاني' : `${order.shipping} ج.م`}`,
        `💰 <b>الإجمالي: ${Number(order.total).toLocaleString('en-US')} ج.م</b>`,
        notesLine
      ]
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

      return sendHtmlMessage(message);
    },

    async notifyNewLead(lead) {
      const wa = cleanWaNumber(lead.phone);
      const waLine = wa ? `\n📲 <a href="https://wa.me/${wa}">مراسلة العميل واتساب</a>` : '';
      const emailLine = lead.email ? `\n📧 البريد: ${escapeHtml(lead.email)}` : '';
      const notesLine = lead.notes ? `\n📝 ملاحظة: ${escapeHtml(lead.notes)}` : '';

      const message = [
        `🌿 <b>تسجيل عميل / استشارة عطرية — نوفا</b>`,
        ``,
        `🆔 المعرّف: <code>${escapeHtml(lead.id)}</code>`,
        `👤 الاسم: ${escapeHtml(lead.name)}`,
        `📞 الهاتف: <code>${escapeHtml(lead.phone)}</code>${waLine}`,
        emailLine,
        `✨ العائلة المفضلة: ${escapeHtml(lead.preferredFamily || 'غير محددة')}`,
        notesLine
      ]
        .filter(Boolean)
        .join('\n');

      return sendHtmlMessage(message);
    },

    async sendTestNotification() {
      const now = new Date().toLocaleString('ar-EG', { timeZone: 'Africa/Cairo' });
      return sendHtmlMessage(
        `✅ <b>اختبار إشعارات دار نوفا (NOVA)</b>\n\nتم ربط بوت التليجرام بنجاح!\n🕒 الوقت: ${escapeHtml(now)}\n\nأي طلب أو تسجيل عميل جديد سيصلك هنا فوراً.`
      );
    }
  };
}

module.exports = { createTelegramNotifier, escapeHtml };
