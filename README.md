# Design-Contract — قرارداد طراحی

بستر امن تنظیم، تبادل و ثبت پذیرش قراردادهای طراحی بین ارائه‌دهنده (طراح) و کارفرما —
با متن قرارداد تغییرناپذیر (SHA-256)، پیوند خصوصی برای کارفرما بدون نیاز به حساب کاربری،
و تولید PDF فارسی با فونت لهزه.

## معماری

```
browser (React SPA, HashRouter)
  ├─ provider flows  →  Edge Function «provider» (verify_jwt)  →  SECURITY DEFINER RPCs (auth.uid())
  ├─ client flows    →  Edge Function «client» (no jwt, token-only + rate_hit)  →  service-role RPCs
  ├─ read own data   →  PostgREST directly (RLS: owner_id = auth.uid())
  └─ PDF generation  →  pdf-lib + Lahzeh fonts, fully client-side (lazy chunk)
```

- **متن تغییرناپذیر:** هر ارسال، نسخه‌ای در `contract_versions` ثبت می‌کند و تریگر دیتابیس
  برای هر گزینه پرداخت هش SHA-256 متن (`docs`) را در `doc_hashes` می‌نویسد. پذیرش به همان
  هش گره می‌خورد؛ پس چیزی که کارفرما می‌بیند، می‌پذیرد و در PDF می‌آید یک چیز است.
- **پذیرش دوطرفه:** با پذیرش کارفرما و ارائه‌دهنده روی یک نسخه و یک گزینه، وضعیت
  `agreed` می‌شود؛ زمان، نام وارد‌شده، IP و User-Agent در `acceptance_evidence` ثبت می‌شود.
- **پیوند خصوصی:** `share_links` توکن تصادفی ۱۲۸ بیتی دارد و فقط هش آن ذخیره می‌شود؛
  لغو و انقضا دارد و نرخ دسترسی آن در `rate_limits` کنترل می‌شود.

## توسعه

```bash
npm install
npm run dev        # http://localhost:5173  (فونت‌ها را آماده می‌کند)
npm test           # vitest (تست‌های واحد دامنه)
npm run typecheck  # tsc -b
npm run build      # خروجی dist/
npm run test:db    # تست‌های درون‌داد dیتابیس (نیازمند متغیرهای محیطی پایین)
node supabase/tests/run-db-tests.mjs   # مستقیم؛ به این متغیرها نیاز دارد:
#   SUPABASE_URL=https://<ref>.supabase.co
#   SUPABASE_SECRET_KEY=<کلید secret — هرگز کامیت نشود>
```

پیکربندی عمومی کلاینت در `src/config.ts` است و فقط **کلید publishable** دارد.
کلیدهای service/secret هرگز نباید در مخزن یا فرانت‌اند قرار گیرند؛ توابع Edge از
متغیرهای محیطی خودِ Supabase (`SUPABASE_SERVICE_ROLE_KEY` و …) استفاده می‌کنند.

## استقرار

- خروجی پروداکشن در پوشه `docs/` کامیت می‌شود تا GitHub Pages از همین شاخه
  (Settings → Pages → Branch: `<این شاخه>` / folder: `/docs`) سرو شود.
  پس از هر تغییر، `npm run build && rm -rf docs && cp -r dist docs` را دوباره اجرا کنید.
- Auth در پروژه Supabase: `site_url` روی آدرس Pages و `uri_allow_list` شامل
  Pages، پیش‌نمایش‌های `*.e2b.app` و localhost تنظیم شده است.

## لایه‌های امنیتی (خلاصه)

1. RLS همه جدول‌ها فعال است؛ مالک فقط داده خودش را می‌بیند (`owner_id = auth.uid()`).
2. همه عملیات جریان کاری از توابع `SECURITY DEFINER` با `search_path=''` می‌گذرد؛
   توابع سمت کارفرما (`resolve_share_link`, `token_contract_id`, `rate_hit`) از
   anon/authenticated گرفته شده‌اند و فقط از داخل Edge Function صدا زده می‌شوند.
3. Edge «client» هیچ JWT‌ای نمی‌پذیرد — همه‌چیز از توکن خصوصی ناشی می‌شود و با
   `rate_hit` محدود نرخ می‌شود.
4. ذخیره‌ساز: باکت خصوصی `contracts`؛ سیاست‌های SELECT/INSERT/UPDATE فقط برای
   مالک قراردادِ هم‌مسیر.

سلب مسئولیت: این پلتفرم ابزار تنظیم قرارداد است و مشاوره حقوقی نیست.
