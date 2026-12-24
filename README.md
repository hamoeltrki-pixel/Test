# دار نوفا للعطور | NOVA Perfumes

متجر إلكتروني فاخر لبراند عطور **نوفا (NOVA)** مع **هوية بصرية متكاملة**، **سيرفر Node.js يدعم PostgreSQL / Supabase**، **إشعارات تليجرام فورية**، و**لوحة إدارة (`admin.html`)** لعرض ومتابعة وتصدير كل الطلبات وبيانات العملاء.

## الروابط المباشرة
- **المتجر (GitHub Pages):** https://hamoeltrki-pixel.github.io/Test/
- **لوحة الإدارة (GitHub Pages):** https://hamoeltrki-pixel.github.io/Test/admin.html

## المميزات
- **هوية براند كاملة:** شعار نجمة نوفا الهندسية، لوحة ألوان (`#FBF8F3`، `#14110F`، `#A68247`)، وخطوط عربية راقية (`Amiri` + `Cairo`).
- **متجر تفاعلي متكامل:** تصنيف العطور، بحث مباشر، اختيار الحجم (`50 مل` / `100 مل`)، نافذة هرم العطر والثبات والفوحان، **مستشار العطور الذكي**، وسلة تسوق بأكواد خصم (`NOVA10` / `WELCOME15`).
- **سيرفر Node.js + قاعدة بيانات دائمة (`server/`):**
  - يدعم **PostgreSQL / Supabase / Neon** عبر `DATABASE_URL` مع إنشاء الجداول تلقائياً (`schema.sql`).
  - يعمل تلقائياً بوضع احتياطي محلي (`JSON`) عند التشغيل بدون `DATABASE_URL`.
  - يعيد حساب الأسعار والخصومات والشحن من السيرفر لمنع التلاعب، ويحمي مسارات الإدارة بتوكن HMAC.
- **إشعارات تليجرام فورية (`server/telegram.js`):** رسالة عربية منظمة تصل لك فوراً على تليجرام عند وصول أي **طلب جديد** أو **تسجيل عميل / استشارة** مع رابط واتساب مباشر للعميل.
- **لوحة إدارة كاملة (`admin.html`):** إحصائيات المبيعات، تحديث حالة الطلب، تواصل واتساب بضغطة واحدة، حالة قاعدة البيانات والتليجرام، زر اختبار إشعار التليجرام، وتصدير **Excel (CSV)** بالعربي.

---

## 1. ربط قاعدة بيانات دائمة مجانية (Supabase / PostgreSQL)
1. أنشئ مشروعاً مجانياً على [Supabase](https://supabase.com) (أو Neon / Render Postgres).
2. انسخ رابط الاتصال (**Connection String — Transaction/Session Pooler URI**) وضعه في المتغير `DATABASE_URL`.
3. عند أول تشغيل للسيرفر، سيقوم تلقائياً بإنشاء جدولي `nova_orders` و`nova_leads` (المخطط متاح أيضاً في `server/schema.sql`).

## 2. تفعيل إشعارات تليجرام الفورية
1. افتح تليجرام وتحدث مع **`@BotFather`** وأرسل `/newbot` ← اتبع الخطوات لتحصل على **`TELEGRAM_BOT_TOKEN`**.
2. ابحث عن البوت الجديد الذي أنشأته واضغط **Start** (مهم حتى يستطيع إرسال رسائل لك).
3. لمعرفة الـ **`TELEGRAM_CHAT_ID`** الخاص بك: تحدث مع **`@userinfobot`** أو افتح الرابط `https://api.telegram.org/bot<TOKEN>/getUpdates` بعد إرسال رسالة للبوت.
4. أضف `TELEGRAM_BOT_TOKEN` و`TELEGRAM_CHAT_ID` في ملف `.env` أو في إعدادات **Render**، ويمكنك اختبارهما من زر **«إرسال إشعار تجريبي للتليجرام»** داخل `admin.html`.

## 3. رفع السيرفر أونلاين وربطه بـ GitHub Pages
1. ادخل على [Render](https://render.com) → **New → Blueprint** واختر مستودع `hamoeltrki-pixel/Test` (سيقرأ ملف `render.yaml` تلقائياً).
2. أدخل القيم التالية:
   - `DATABASE_URL` (رابط Supabase)
   - `TELEGRAM_BOT_TOKEN` (توكن البوت)
   - `TELEGRAM_CHAT_ID` (الـ Chat ID)
   - (`ADMIN_PASSWORD` و`SESSION_SECRET` سيولّدهما Render تلقائياً — ويمكنك تعديل كلمة المرور لاحقاً).
3. بعد النشر انسخ رابط السيرفر (مثل `https://nova-perfumes.onrender.com`) وضعه في `defaultApiBaseUrl` داخل ملف `config.js` أو من زر **«إعدادات السيرفر»** في `admin.html`.

## تشغيل السيرفر محلياً للتجربة
```bash
cd server
npm install
cp .env.example .env
npm start
```
ثم افتح `http://localhost:3000/` و`http://localhost:3000/admin.html` (كلمة المرور الافتراضية للتجربة المحلية إن لم تعدّل `.env` هي: `nova2026`).
