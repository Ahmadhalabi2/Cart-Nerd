# كرت ونرد | Kart & Nard

منصة سورية لإيجار وشراء ألعاب الطاولة، مع اشتراكات شهرية ومقاهي ألعاب شريكة.
المشروع من فريق 6 في Freelancers Hub Bootcamp.

- الموقع: https://kartnard.aishat.duckdns.org
- واجهة الـ API (Swagger): http://116.203.254.150:8015/api/docs

## بنية المستودع

هالمستودع فيه **الواجهة الأمامية فقط**. الـ backend (NestJS + PostgreSQL + Redis) بمستودع منفصل وبيشتغل على السيرفر.

```
.
├── client/            # تطبيق React 18 + Vite 5 + TypeScript (npm workspace)
│   ├── src/
│   │   ├── components/   # مكوّنات مشتركة (القوائم، التقويم، النوافذ…)
│   │   ├── pages/        # صفحة لكل مسار (lazy-loaded)
│   │   ├── context/      # الحساب، السلة، التفضيلات (لغة/ثيم)، التنبيهات
│   │   ├── lib/          # api.ts (عميل HTTP)، endpoints.ts، format.ts، الأنواع
│   │   └── mocks/        # بيانات تجريبية (للتطوير بدون backend)
│   └── public/
├── design-reference/  # شاشات التصميم المرجعية
├── docs/              # قوائم النشر والاختبار ودليل التحسين
└── README.md
```

## التشغيل المحلي

المتطلبات: Node.js 20+ و npm.

```bash
npm ci                 # من جذر المستودع
npm run dev            # يشغّل الواجهة على http://localhost:5173
npm run build          # فحص الأنواع (tsc) + بناء الإنتاج → client/dist
```

الواجهة بتحكي مع الـ API عبر `/api/v1` (proxy بـ Vite). متغيّرات البيئة (ملف `client/.env`):

| المتغيّر | الاستعمال |
| --- | --- |
| `VITE_API_TARGET` | عنوان الـ backend للـ proxy، مثلاً `http://116.203.254.150:8015` (الافتراضي `http://localhost:3000`) |
| `VITE_SITE_URL` | عنوان الموقع العلني، لتوليد `sitemap.xml` وروابط المعاينة |

> تنبيه: لا تبعتوا طلبات POST / PUT / PATCH / DELETE للـ API الحي، لأنه فيه بيانات العرض.

## النشر

كل push على فرع `main` بينبني تلقائياً على السيرفر: بيفحص الأنواع ويبني، وبينشر فقط إذا نجح البناء.
إذا فشل البناء بيضل آخر إصدار سليم، فتأكدوا من `npm run build` قبل أي push.

## ملاحظات للمطوّرين

- الأسلوب: CSS عادي مع متغيّرات بـ `client/src/styles/variables.css` (ثيم فاتح وداكن عبر `data-theme`).
- النصوص ثنائية اللغة بـ `usePreferences().t('عربي', 'English')`، والواجهة RTL افتراضياً.
- كل الاستدعاءات بـ `client/src/lib/endpoints.ts` وكل الأخطاء بتمرّ عبر `ApiError`.
- رسائل الـ commit بصيغة `type(scope): وصف`.
