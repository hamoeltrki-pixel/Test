require('dotenv').config();
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const { createDatabase } = require('./db');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data', 'nova-db.json');
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'nova2026';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

if (!process.env.ADMIN_PASSWORD) {
  console.warn('⚠️  [NOVA] ADMIN_PASSWORD غير مضبوط في .env — يتم استخدام كلمة المرور الافتراضية للتجربة: nova2026');
}

const db = createDatabase(DATA_FILE);

// Security headers & middleware
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(
  cors({
    origin: CORS_ORIGIN === '*' ? true : CORS_ORIGIN.split(',').map((s) => s.trim()),
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);
app.use(express.json({ limit: '1mb' }));

// Signed token helpers (stateless HMAC-SHA256)
function signToken() {
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', exp: Date.now() + TOKEN_TTL_MS })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return false;

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return data.role === 'admin' && typeof data.exp === 'number' && data.exp > Date.now();
  } catch {
    return false;
  }
}

function safePasswordMatch(inputPassword) {
  const a = crypto.createHash('sha256').update(String(inputPassword || '')).digest();
  const b = crypto.createHash('sha256').update(String(ADMIN_PASSWORD)).digest();
  return crypto.timingSafeEqual(a, b);
}

function requireAdmin(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!verifyToken(token)) {
    return res.status(401).json({ error: 'يرجى تسجيل الدخول للوصول إلى لوحة الإدارة' });
  }
  return next();
}

function cleanText(val, maxLen = 300) {
  return String(val || '').trim().slice(0, maxLen);
}

/* --------------------------------------------------------------------------
   Public Endpoints
   -------------------------------------------------------------------------- */
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'NOVA Perfumes API',
    timestamp: new Date().toISOString()
  });
});

app.get('/api/products', (req, res) => {
  res.json(db.getCatalog());
});

app.post('/api/orders', (req, res) => {
  try {
    const customerName = cleanText(req.body.customerName, 120);
    const phone = cleanText(req.body.phone, 40);
    const email = cleanText(req.body.email, 160);
    const governorate = cleanText(req.body.governorate, 80);
    const address = cleanText(req.body.address, 400);
    const paymentMethod = cleanText(req.body.paymentMethod, 80);
    const notes = cleanText(req.body.notes, 500);
    const promoCode = cleanText(req.body.promoCode, 40);
    const items = req.body.items;

    if (!customerName || !phone || !address) {
      return res.status(400).json({ error: 'الاسم ورقم الهاتف والعنوان حقول مطلوبة' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'يجب إضافة منتج واحد على الأقل للطلب' });
    }

    const order = db.createOrder({
      customerName,
      phone,
      email,
      governorate: governorate || 'غير محدد',
      address,
      paymentMethod,
      notes,
      promoCode,
      items
    });

    return res.status(201).json(order);
  } catch (err) {
    return res.status(400).json({ error: err.message || 'حدث خطأ أثناء حفظ الطلب' });
  }
});

app.post('/api/leads', (req, res) => {
  const name = cleanText(req.body.name, 120);
  const phone = cleanText(req.body.phone, 40);
  const email = cleanText(req.body.email, 160);
  const preferredFamily = cleanText(req.body.preferredFamily, 120);
  const notes = cleanText(req.body.notes, 800);
  const source = cleanText(req.body.source, 120);

  if (!name || !phone) {
    return res.status(400).json({ error: 'الاسم ورقم الهاتف حقول مطلوبة' });
  }

  const lead = db.createLead({ name, phone, email, preferredFamily, notes, source });
  return res.status(201).json(lead);
});

/* --------------------------------------------------------------------------
   Admin Authentication & Protected Endpoints
   -------------------------------------------------------------------------- */
app.post('/api/admin/login', (req, res) => {
  const { password } = req.body || {};
  if (!safePasswordMatch(password)) {
    return res.status(401).json({ error: 'كلمة المرور غير صحيحة' });
  }
  return res.json({ token: signToken(), expiresInMs: TOKEN_TTL_MS });
});

app.get('/api/admin/summary', requireAdmin, (req, res) => {
  res.json(db.getSummary());
});

app.get('/api/admin/orders', requireAdmin, (req, res) => {
  res.json(db.listOrders({ status: req.query.status, q: req.query.q }));
});

app.patch('/api/admin/orders/:id', requireAdmin, (req, res) => {
  try {
    const updated = db.updateOrder(req.params.id, {
      status: req.body.status,
      adminNotes: req.body.adminNotes
    });
    if (!updated) return res.status(404).json({ error: 'الطلب غير موجود' });
    return res.json(updated);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

app.delete('/api/admin/orders/:id', requireAdmin, (req, res) => {
  const deleted = db.deleteOrder(req.params.id);
  if (!deleted) return res.status(404).json({ error: 'الطلب غير موجود' });
  return res.json({ ok: true });
});

app.get('/api/admin/leads', requireAdmin, (req, res) => {
  res.json(db.listLeads({ q: req.query.q }));
});

app.delete('/api/admin/leads/:id', requireAdmin, (req, res) => {
  const deleted = db.deleteLead(req.params.id);
  if (!deleted) return res.status(404).json({ error: 'السجل غير موجود' });
  return res.json({ ok: true });
});

app.get('/api/admin/export/orders.csv', requireAdmin, (req, res) => {
  const orders = db.listOrders();
  const csvCell = (val) => {
    let s = String(val ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  let csv = '\uFEFF';
  csv += ['رقم الطلب', 'الاسم', 'الهاتف', 'البريد', 'المحافظة', 'العنوان', 'المنتجات', 'الإجمالي', 'طريقة الدفع', 'الحالة', 'الملاحظات', 'التاريخ'].map(csvCell).join(',') + '\n';
  for (const o of orders) {
    const itemsText = (o.items || []).map((i) => `${i.name} (${i.size}) x${i.qty}`).join(' | ');
    csv += [o.id, o.customerName, o.phone, o.email, o.governorate, o.address, itemsText, o.total, o.paymentMethod, o.status, o.notes, o.createdAt].map(csvCell).join(',') + '\n';
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="nova-orders.csv"');
  res.send(csv);
});

/* --------------------------------------------------------------------------
   Serve Storefront & Admin Static Frontend from Parent Directory
   -------------------------------------------------------------------------- */
const staticRoot = path.resolve(__dirname, '..');
app.use('/assets', express.static(path.join(staticRoot, 'assets')));
app.get(['/', '/index.html'], (req, res) => res.sendFile(path.join(staticRoot, 'index.html')));
app.get(['/admin', '/admin.html'], (req, res) => res.sendFile(path.join(staticRoot, 'admin.html')));
for (const file of ['styles.css', 'admin.css', 'config.js', 'app.js', 'admin.js']) {
  app.get(`/${file}`, (req, res) => res.sendFile(path.join(staticRoot, file)));
}

app.use('/api/*', (req, res) => {
  res.status(404).json({ error: 'المسار غير موجود' });
});

app.listen(PORT, () => {
  console.log(`✨ [NOVA Server] running on http://localhost:${PORT}`);
  console.log(`   Storefront : http://localhost:${PORT}/`);
  console.log(`   Admin Panel: http://localhost:${PORT}/admin.html`);
  console.log(`   Data File  : ${path.resolve(DATA_FILE)}`);
});
