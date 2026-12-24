/* ==========================================================================
   NOVA | نوفا — Shared Catalog & API Configuration
   Works seamlessly in two modes:
   1. Connected Server Mode: talks to Node.js backend (/api/*) & real database
   2. Local Demo Mode (GitHub Pages before server is hosted): saves to localStorage
   ========================================================================== */

window.NOVA_CONFIG = {
  brandName: 'نوفا',
  brandLatin: 'NOVA',
  currency: 'ج.م',
  freeShippingThreshold: 1500,
  shippingFee: 75,
  promoCodes: {
    NOVA10: 0.10,
    WELCOME15: 0.15
  },
  // Override this with your deployed backend URL (e.g. "https://nova-api.onrender.com")
  // or configure it live inside admin.html -> "إعدادات السيرفر"
  defaultApiBaseUrl: '',
  storageKeys: {
    apiBase: 'nova_api_base_url',
    cart: 'nova_cart_v1',
    localOrders: 'nova_local_orders_v1',
    localLeads: 'nova_local_leads_v1',
    adminToken: 'nova_admin_token_v1'
  }
};

window.NOVA_PRODUCTS = [
  {
    id: 'nova-amber',
    name: 'نوفا عنبر',
    latin: 'NOVA Amber',
    family: 'شرقي',
    familyLabel: 'شرقي / دافئ',
    badge: 'الأكثر مبيعاً',
    concentration: 'Extrait de Parfum 30%',
    image: 'assets/nova-amber.jpg',
    shortDesc: 'دفء العنبر الذهبي ممزوجاً بالعود الكمبودي وفانيليا مدغشقر الناعمة.',
    description: 'توقيع نوفا الأيقوني؛ يفتتح بنفحات الزعفران والبرغموت الدافئ قبل أن ينكشف عن قلبٍ غني بالعنبر النقي وخشب الأرز، ويستقر على قاعدة مخملية من الفانيليا والعود الكمبودي تدوم طوال اليوم.',
    prices: { '50ml': 980, '100ml': 1450 },
    notes: {
      top: 'زعفران إيراني، برغموت، قرفة ناعمة',
      heart: 'عنبر ذهبي، لابدانوم، ورد جوري',
      base: 'عود كمبودي، فانيليا مدغشقر، مسك دافئ'
    },
    longevity: 94,
    projection: 88,
    occasions: ['evening', 'special'],
    vibe: ['warm', 'luxurious'],
    intensity: 'strong'
  },
  {
    id: 'nova-rose',
    name: 'نوفا روز',
    latin: 'NOVA Rose',
    family: 'زهري',
    familyLabel: 'زهري / ناعم',
    badge: 'إصدار ناعم',
    concentration: 'Eau de Parfum 22%',
    image: 'assets/nova-rose.jpg',
    shortDesc: 'أناقة الورد الدمشقي المنعش مع لمسة برغموت صافية ومسك أبيض ناعم.',
    description: 'قصيدة زهرية عصرية بعيدة عن التقليدية. يجمع بين بتلات الورد الطائفي والكمثرى الندية فوق طبقة شفافة من المسك الأبيض وخشب الكشمير تمنحك حضوراً راقياً يدوم بنعومة.',
    prices: { '50ml': 890, '100ml': 1320 },
    notes: {
      top: 'كمثرى بيضاء، برغموت، فلفل وردي',
      heart: 'ورد دمشقي، فاوانيا، ياسمين سامباك',
      base: 'مسك أبيض، خشب الكشمير، أمبروكسان'
    },
    longevity: 84,
    projection: 76,
    occasions: ['daily', 'special'],
    vibe: ['floral', 'elegant'],
    intensity: 'balanced'
  },
  {
    id: 'nova-oud',
    name: 'نوفا عود',
    latin: 'NOVA Oud',
    family: 'عود',
    familyLabel: 'عود / ملكي',
    badge: 'إصدار محدود',
    concentration: 'Extrait de Parfum 32%',
    image: 'assets/nova-oud.jpg',
    shortDesc: 'هيبة العود الملكي المعتّق مع الزعفران الفاخر ولمسة جلد طبيعي مدخّن.',
    description: 'لأصحاب الحضور الواثق والمناسبات الكبرى. يمزج بين أخشاب العود الطبيعي المدخّن وخيوط الزعفران مع نفحات الجلود الإيطالية والبخور الشرقي لإبداع أثر ملكي لا يُنسى.',
    prices: { '50ml': 1250, '100ml': 1850 },
    notes: {
      top: 'زعفران، جوزة الطيب، هيل أخضر',
      heart: 'عود طبيعي معتّق، بخور عماني، ورد أسود',
      base: 'جلد طبيعي، عنبر رمادي، خشب الصندل'
    },
    longevity: 98,
    projection: 95,
    occasions: ['evening', 'special'],
    vibe: ['luxurious', 'bold'],
    intensity: 'strong'
  },
  {
    id: 'nova-noir',
    name: 'نوفا نوار',
    latin: 'NOVA Noir',
    family: 'خشبي',
    familyLabel: 'خشبي / مسائي',
    badge: 'اختيار المحررين',
    concentration: 'Extrait de Parfum 28%',
    image: 'assets/nova-noir.jpg',
    shortDesc: 'غموض الفلفل الأسود والباتشولي العميق مع دفء حبوب التونكا المحمّصة.',
    description: 'عطر المساء الواثق. تباين جريء بين انتعاش الفلفل الأسود والأيليمي في المقدمة، وعمق الباتشولي الإندونيسي مع لمسة قهوة محمّصة وحبوب التونكا في القاعدة.',
    prices: { '50ml': 1060, '100ml': 1580 },
    notes: {
      top: 'فلفل أسود، هيل، إليمي عطري',
      heart: 'باتشولي إندونيسي، سوسن، قهوة داكنة',
      base: 'حبوب التونكا، نجيل الهند، أرز أطلس'
    },
    longevity: 91,
    projection: 86,
    occasions: ['evening', 'daily'],
    vibe: ['bold', 'warm'],
    intensity: 'strong'
  },
  {
    id: 'nova-breeze',
    name: 'نوفا بريز',
    latin: 'NOVA Breeze',
    family: 'منعش',
    familyLabel: 'منعش / يومي',
    badge: 'مثالي للصيف',
    concentration: 'Eau de Parfum 20%',
    image: 'assets/nova-breeze.jpg',
    shortDesc: 'انتعاش الحمضيات الصقلية وأوراق الشاي الأخضر فوق خشب الأرز النظيف.',
    description: 'نسيم صباحي نقي مستوحى من السواحل المتوسطية. ينفجر بحمضيات البرغموت واليوسفي الأخضر، يتبعه هدوء الشاي الأخضر والنيرولي على قاعدة نقية من الأرز والمسك.',
    prices: { '50ml': 820, '100ml': 1190 },
    notes: {
      top: 'برغموت صقلي، يوسفي أخضر، نعناع طازج',
      heart: 'شاي أخضر، زهر البرتقال، نسيم بحري',
      base: 'خشب الأرز الأبيض، مسك نقي، عنبر أبيض'
    },
    longevity: 79,
    projection: 74,
    occasions: ['daily'],
    vibe: ['fresh', 'elegant'],
    intensity: 'light'
  },
  {
    id: 'nova-discovery',
    name: 'مجموعة الاكتشاف',
    latin: 'Discovery Set',
    family: 'مجموعات',
    familyLabel: '5 عطور × 10 مل',
    badge: 'أفضل هدية',
    concentration: 'Extrait & EDP',
    image: 'assets/nova-amber.jpg',
    shortDesc: 'جرّب جميع توقيعات نوفا الخمسة في علبة هدايا مخملية أنيقة.',
    description: 'تضم زجاجات سفر فاخرة بحجم 10 مل لكل من: نوفا عنبر، نوفا روز، نوفا عود، نوفا نوار، ونوفا بريز. مثالية لاكتشاف عطرك القادم أو كهدية راقية.',
    prices: { '5×10ml': 980 },
    notes: {
      top: 'مجموعة متكاملة من 5 عطور',
      heart: 'مناسبة للرجال والنساء',
      base: 'تغليف هدايا فاخر مع بطاقة إهداء'
    },
    longevity: 92,
    projection: 85,
    occasions: ['special', 'daily'],
    vibe: ['luxurious'],
    intensity: 'balanced'
  }
];

window.NOVA_API = {
  getBaseUrl() {
    const saved = localStorage.getItem(window.NOVA_CONFIG.storageKeys.apiBase);
    if (saved !== null && saved.trim() !== '') {
      return saved.trim().replace(/\/+$/, '');
    }
    if (window.NOVA_CONFIG.defaultApiBaseUrl) {
      return window.NOVA_CONFIG.defaultApiBaseUrl.replace(/\/+$/, '');
    }
    // If hosted via Node/Express backend directly (not file:// or github.io), default to same origin
    const host = window.location.hostname;
    if (
      window.location.protocol.startsWith('http') &&
      !host.endsWith('github.io')
    ) {
      return window.location.origin;
    }
    return '';
  },

  setBaseUrl(url) {
    const cleaned = (url || '').trim().replace(/\/+$/, '');
    if (cleaned) {
      localStorage.setItem(window.NOVA_CONFIG.storageKeys.apiBase, cleaned);
    } else {
      localStorage.removeItem(window.NOVA_CONFIG.storageKeys.apiBase);
    }
  },

  async checkHealth(baseUrlOverride) {
    const base = baseUrlOverride !== undefined ? baseUrlOverride.replace(/\/+$/, '') : this.getBaseUrl();
    if (!base) return { online: false, mode: 'local' };
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3200);
      const res = await fetch(`${base}/api/health`, { signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) return { online: false, mode: 'local' };
      const data = await res.json();
      return { online: true, mode: 'server', baseUrl: base, info: data };
    } catch {
      return { online: false, mode: 'local' };
    }
  },

  getLocal(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || '[]');
    } catch {
      return [];
    }
  },

  setLocal(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
  }
};
