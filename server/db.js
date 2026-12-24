const fs = require('fs');
const path = require('path');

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

function createDatabase(dataFilePath) {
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

  function generateId(prefix) {
    const ts = Date.now().toString(36).toUpperCase();
    const rand = Math.random().toString(36).slice(2, 5).toUpperCase();
    return `${prefix}-${ts}-${rand}`;
  }

  return {
    getCatalog() {
      return CATALOG;
    },

    listOrders({ status, q } = {}) {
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

    createOrder(input) {
      const state = readState();

      // Recompute prices and totals server-side from canonical catalog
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

      const order = {
        id: generateId('NV'),
        customerName: input.customerName,
        phone: input.phone,
        email: input.email || '',
        governorate: input.governorate,
        address: input.address,
        paymentMethod: input.paymentMethod || 'الدفع عند الاستلام',
        notes: input.notes || '',
        promoCode: discountRate > 0 ? promoCode : '',
        items: verifiedItems,
        subtotal,
        discount,
        shipping,
        total,
        status: 'جديد',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      state.orders.unshift(order);
      writeState(state);
      return order;
    },

    updateOrder(id, patch) {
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

    deleteOrder(id) {
      const state = readState();
      const before = state.orders.length;
      state.orders = state.orders.filter((o) => o.id !== id);
      if (state.orders.length === before) return false;
      writeState(state);
      return true;
    },

    listLeads({ q } = {}) {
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

    createLead(input) {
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

    deleteLead(id) {
      const state = readState();
      const before = state.leads.length;
      state.leads = state.leads.filter((l) => l.id !== id);
      if (state.leads.length === before) return false;
      writeState(state);
      return true;
    },

    getSummary() {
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

module.exports = { createDatabase, ALLOWED_STATUSES };
