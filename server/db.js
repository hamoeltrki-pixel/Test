const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const CATALOG = {
  'nova-amber': { name: 'نوفا عنبر', prices: { '50ml': 980, '100ml': 1450 } },
  'nova-rose': { name: 'نوفا روز', prices: { '50ml': 890, '100ml': 1320 } },
  'nova-oud': { name: 'نوفا عود', prices: { '50ml': 1250, '100ml': 1850 } },
  'nova-noir': { name: 'نوفا نوار', prices: { '50ml': 1060, '100ml': 1580 } },
  'nova-breeze': { name: 'نوفا بريز', prices: { '50ml': 820, '100ml': 1190 } },
  'nova-discovery': { name: 'مجموعة الاكتشاف', prices: { '5×10ml': 980 } }
};

const PROMO_CODES = {
  NOVA10: 0.10,
  WELCOME15: 0.15
};

const FREE_SHIPPING_THRESHOLD = 1500;
const SHIPPING_FEE = 75;
const ALLOWED_STATUSES = ['جديد', 'قيد التجهيز', 'تم التوصيل', 'ملغي'];

function generateId(prefix) {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `${prefix}-${ts}-${rand}`;
}

function buildVerifiedOrder(input) {
  const verifiedItems = [];
  let subtotal = 0;

  for (const rawItem of input.items) {
    const product = CATALOG[rawItem.id];
    if (!product) {
      throw new Error(`منتج غير موجود: ${rawItem.id}`);
    }
    const unitPrice = product.prices[rawItem.size];
    if (typeof unitPrice !== 'number') {
      throw new Error(`حجم غير صالح للمنتج ${product.name}`);
    }
    const qty = Math.max(1, Math.min(50, Math.floor(Number(rawItem.qty) || 1)));
    subtotal += unitPrice * qty;
    verifiedItems.push({
      id: rawItem.id,
      name: product.name,
      size: rawItem.size,
      qty,
      unitPrice
    });
  }

  const promoCode = String(input.promoCode || '').trim().toUpperCase();
  const discountRate = PROMO_CODES[promoCode] || 0;
  const discount = Math.round(subtotal * discountRate);
  const afterDiscount = Math.max(0, subtotal - discount);
  const shipping = afterDiscount >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const total = afterDiscount + shipping;
  const now = new Date().toISOString();

  return {
    id: generateId('NV'),
    customerName: input.customerName,
    phone: input.phone,
    email: input.email || '',
    governorate: input.governorate || 'غير محدد',
    address: input.address,
    paymentMethod: input.paymentMethod || 'الدفع عند الاستلام',
    notes: input.notes || '',
    adminNotes: '',
    promoCode: discountRate > 0 ? promoCode : '',
    items: verifiedItems,
    subtotal,
    discount,
    shipping,
    total,
    status: 'جديد',
    createdAt: now,
    updatedAt: now
  };
}

function mapOrderRow(row) {
  return {
    id: row.id,
    customerName: row.customer_name,
    phone: row.phone,
    email: row.email || '',
    governorate: row.governorate || 'غير محدد',
    address: row.address,
    paymentMethod: row.payment_method,
    notes: row.notes || '',
    adminNotes: row.admin_notes || '',
    promoCode: row.promo_code || '',
    items: Array.isArray(row.items) ? row.items : [],
    subtotal: Number(row.subtotal) || 0,
    discount: Number(row.discount) || 0,
    shipping: Number(row.shipping) || 0,
    total: Number(row.total) || 0,
    status: row.status,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at
  };
}

function mapLeadRow(row) {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email || '',
    preferredFamily: row.preferred_family || '',
    notes: row.notes || '',
    source: row.source || 'الموقع',
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at
  };
}

/* ==========================================================================
   PostgreSQL / Supabase Adapter
   ========================================================================== */
function createPostgresDatabase(databaseUrl) {
  const isLocal = /localhost|127\.0\.0\.1/.test(databaseUrl);
  const disableSsl = process.env.PGSSLMODE === 'disable' || isLocal;

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: disableSsl ? false : { rejectUnauthorized: false },
    max: 10,
    idleTimeoutMillis: 30000
  });

  return {
    mode: 'postgres',

    async init() {
      const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
      await pool.query(schemaSql);
    },

    async close() {
      await pool.end();
    },

    getCatalog() {
      return CATALOG;
    },

    async listOrders({ status, q } = {}) {
      const clauses = [];
      const values = [];

      if (status && status !== 'الكل') {
        values.push(status);
        clauses.push(`status = $${values.length}`);
      }
      if (q && String(q).trim()) {
        values.push(`%${String(q).trim()}%`);
        const idx = values.length;
        clauses.push(
          `(id ILIKE $${idx} OR customer_name ILIKE $${idx} OR phone ILIKE $${idx} OR governorate ILIKE $${idx} OR address ILIKE $${idx})`
        );
      }

      const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
      const { rows } = await pool.query(
        `SELECT * FROM nova_orders ${where} ORDER BY created_at DESC`,
        values
      );
      return rows.map(mapOrderRow);
    },

    async createOrder(input) {
      const order = buildVerifiedOrder(input);
      const { rows } = await pool.query(
        `INSERT INTO nova_orders
          (id, customer_name, phone, email, governorate, address, payment_method, notes, admin_notes, promo_code, items, subtotal, discount, shipping, total, status, created_at, updated_at)
         VALUES
          ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12, $13, $14, $15, $16, $17, $18)
         RETURNING *`,
        [
          order.id,
          order.customerName,
          order.phone,
          order.email,
          order.governorate,
          order.address,
          order.paymentMethod,
          order.notes,
          order.adminNotes,
          order.promoCode,
          JSON.stringify(order.items),
          order.subtotal,
          order.discount,
          order.shipping,
          order.total,
          order.status,
          order.createdAt,
          order.updatedAt
        ]
      );
      return mapOrderRow(rows[0]);
    },

    async updateOrder(id, patch) {
      const sets = [];
      const values = [];

      if (patch.status !== undefined) {
        if (!ALLOWED_STATUSES.includes(patch.status)) {
          throw new Error('حالة الطلب غير صالحة');
        }
        values.push(patch.status);
        sets.push(`status = $${values.length}`);
      }
      if (patch.adminNotes !== undefined) {
        values.push(String(patch.adminNotes).slice(0, 1000));
        sets.push(`admin_notes = $${values.length}`);
      }
      if (sets.length === 0) {
        const { rows } = await pool.query('SELECT * FROM nova_orders WHERE id = $1', [id]);
        return rows[0] ? mapOrderRow(rows[0]) : null;
      }

      values.push(new Date().toISOString());
      sets.push(`updated_at = $${values.length}`);
      values.push(id);

      const { rows } = await pool.query(
        `UPDATE nova_orders SET ${sets.join(', ')} WHERE id = $${values.length} RETURNING *`,
        values
      );
      return rows[0] ? mapOrderRow(rows[0]) : null;
    },

    async deleteOrder(id) {
      const result = await pool.query('DELETE FROM nova_orders WHERE id = $1', [id]);
      return result.rowCount > 0;
    },

    async listLeads({ q } = {}) {
      const values = [];
      let where = '';
      if (q && String(q).trim()) {
        values.push(`%${String(q).trim()}%`);
        where = `WHERE name ILIKE $1 OR phone ILIKE $1 OR email ILIKE $1 OR preferred_family ILIKE $1 OR notes ILIKE $1`;
      }
      const { rows } = await pool.query(
        `SELECT * FROM nova_leads ${where} ORDER BY created_at DESC`,
        values
      );
      return rows.map(mapLeadRow);
    },

    async createLead(input) {
      const id = generateId('LD');
      const now = new Date().toISOString();
      const { rows } = await pool.query(
        `INSERT INTO nova_leads
          (id, name, phone, email, preferred_family, notes, source, created_at)
         VALUES
          ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          id,
          input.name,
          input.phone,
          input.email || '',
          input.preferredFamily || '',
          input.notes || '',
          input.source || 'الموقع',
          now
        ]
      );
      return mapLeadRow(rows[0]);
    },

    async deleteLead(id) {
      const result = await pool.query('DELETE FROM nova_leads WHERE id = $1', [id]);
      return result.rowCount > 0;
    },

    async getSummary() {
      const [ordersRes, leadsRes] = await Promise.all([
        pool.query(`
          SELECT
            COUNT(*)::int AS total_orders,
            COUNT(*) FILTER (WHERE status <> 'ملغي')::int AS valid_orders,
            COUNT(*) FILTER (WHERE status = 'جديد')::int AS pending_orders,
            COALESCE(SUM(total) FILTER (WHERE status <> 'ملغي'), 0)::bigint AS total_revenue
          FROM nova_orders
        `),
        pool.query('SELECT COUNT(*)::int AS total_leads FROM nova_leads')
      ]);

      const o = ordersRes.rows[0];
      return {
        totalOrders: o.total_orders,
        validOrders: o.valid_orders,
        pendingOrders: o.pending_orders,
        totalRevenue: Number(o.total_revenue) || 0,
        totalLeads: leadsRes.rows[0].total_leads
      };
    }
  };
}

/* ==========================================================================
   Atomic JSON File Fallback (for zero-config local development)
   ========================================================================== */
function createJsonDatabase(dataFilePath) {
  const resolvedPath = path.resolve(dataFilePath);
  const dir = path.dirname(resolvedPath);
  fs.mkdirSync(dir, { recursive: true });

  function readState() {
    if (!fs.existsSync(resolvedPath)) {
      const initial = { orders: [], leads: [] };
      writeState(initial);
      return initial;
    }
    const raw = fs.readFileSync(resolvedPath, 'utf8');
    const parsed = JSON.parse(raw || '{}');
    return {
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      leads: Array.isArray(parsed.leads) ? parsed.leads : []
    };
  }

  function writeState(state) {
    const tmpPath = `${resolvedPath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmpPath, resolvedPath);
  }

  return {
    mode: 'json',
    filePath: resolvedPath,

    async init() {
      readState();
    },

    async close() {},

    getCatalog() {
      return CATALOG;
    },

    async listOrders({ status, q } = {}) {
      let { orders } = readState();
      if (status && status !== 'الكل') {
        orders = orders.filter((o) => o.status === status);
      }
      if (q) {
        const needle = String(q).trim().toLowerCase();
        orders = orders.filter(
          (o) =>
            String(o.id).toLowerCase().includes(needle) ||
            String(o.customerName).toLowerCase().includes(needle) ||
            String(o.phone).toLowerCase().includes(needle) ||
            String(o.governorate).toLowerCase().includes(needle) ||
            String(o.address).toLowerCase().includes(needle)
        );
      }
      return orders;
    },

    async createOrder(input) {
      const state = readState();
      const order = buildVerifiedOrder(input);
      state.orders.unshift(order);
      writeState(state);
      return order;
    },

    async updateOrder(id, patch) {
      const state = readState();
      const idx = state.orders.findIndex((o) => o.id === id);
      if (idx === -1) return null;

      if (patch.status !== undefined) {
        if (!ALLOWED_STATUSES.includes(patch.status)) {
          throw new Error('حالة الطلب غير صالحة');
        }
        state.orders[idx].status = patch.status;
      }
      if (patch.adminNotes !== undefined) {
        state.orders[idx].adminNotes = String(patch.adminNotes).slice(0, 1000);
      }
      state.orders[idx].updatedAt = new Date().toISOString();
      writeState(state);
      return state.orders[idx];
    },

    async deleteOrder(id) {
      const state = readState();
      const before = state.orders.length;
      state.orders = state.orders.filter((o) => o.id !== id);
      if (state.orders.length === before) return false;
      writeState(state);
      return true;
    },

    async listLeads({ q } = {}) {
      let { leads } = readState();
      if (q) {
        const needle = String(q).trim().toLowerCase();
        leads = leads.filter(
          (l) =>
            String(l.name).toLowerCase().includes(needle) ||
            String(l.phone).toLowerCase().includes(needle) ||
            String(l.email).toLowerCase().includes(needle) ||
            String(l.preferredFamily).toLowerCase().includes(needle) ||
            String(l.notes).toLowerCase().includes(needle)
        );
      }
      return leads;
    },

    async createLead(input) {
      const state = readState();
      const lead = {
        id: generateId('LD'),
        name: input.name,
        phone: input.phone,
        email: input.email || '',
        preferredFamily: input.preferredFamily || '',
        notes: input.notes || '',
        source: input.source || 'الموقع',
        createdAt: new Date().toISOString()
      };
      state.leads.unshift(lead);
      writeState(state);
      return lead;
    },

    async deleteLead(id) {
      const state = readState();
      const before = state.leads.length;
      state.leads = state.leads.filter((l) => l.id !== id);
      if (state.leads.length === before) return false;
      writeState(state);
      return true;
    },

    async getSummary() {
      const { orders, leads } = readState();
      const validOrders = orders.filter((o) => o.status !== 'ملغي');
      const totalRevenue = validOrders.reduce((acc, o) => acc + (Number(o.total) || 0), 0);
      const pendingOrders = orders.filter((o) => o.status === 'جديد').length;
      return {
        totalOrders: orders.length,
        validOrders: validOrders.length,
        pendingOrders,
        totalRevenue,
        totalLeads: leads.length
      };
    }
  };
}

function createDatabase({ databaseUrl, dataFilePath }) {
  if (databaseUrl && String(databaseUrl).trim()) {
    return createPostgresDatabase(String(databaseUrl).trim());
  }
  return createJsonDatabase(dataFilePath);
}

module.exports = { createDatabase, ALLOWED_STATUSES };
