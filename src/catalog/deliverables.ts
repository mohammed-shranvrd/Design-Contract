import type { DeliverableKind } from '../contract/model';

export interface DeliverableDef {
  key: string;
  title: string;
  /** Plain-language explanation for a non-expert client. Printed in the contract. */
  description: string;
  formats: string;
  kind: DeliverableKind;
  defaultQty?: number;
}

/**
 * Catalog of deliverables. Families reference the subset that makes sense for
 * them. Each item carries a plain-language explanation so the client knows
 * exactly what they receive — e.g. "source files" are explained as the editable
 * master files and are only delivered when explicitly listed.
 */
export const DELIVERABLES: Record<string, DeliverableDef> = {
  // --- logo & identity -----------------------------------------------------
  logo_master: { key: 'logo_master', kind: 'final', title: 'لوگوی نهایی', formats: 'SVG، PDF، PNG', description: 'نسخه نهایی و تأییدشده لوگو در قالب‌های مناسب چاپ و نمایش دیجیتال.' },
  logo_variants: { key: 'logo_variants', kind: 'final', title: 'نسخه‌های چیدمان لوگو', formats: 'SVG، PNG', description: 'نسخه‌های افقی، عمودی و نشانه تنها (بدون نوشته) برای کاربردهای مختلف.' },
  logo_mono: { key: 'logo_mono', kind: 'final', title: 'نسخه تک‌رنگ و معکوس', formats: 'SVG، PNG', description: 'نسخه سیاه، سفید و تک‌رنگ لوگو برای مهر، حکاکی، فکس و زمینه‌های رنگی.' },
  png_transparent: { key: 'png_transparent', kind: 'final', title: 'تصویر PNG با پس‌زمینه شفاف', formats: 'PNG', description: 'فایل تصویری بدون پس‌زمینه که روی هر رنگ یا عکسی قرار می‌گیرد؛ مناسب وب‌سایت و شبکه‌های اجتماعی.' },
  raster_images: { key: 'raster_images', kind: 'final', title: 'تصاویر نهایی (JPG/PNG)', formats: 'JPG، PNG', description: 'خروجی تصویری با کیفیت مناسب نمایش در وب و شبکه‌های اجتماعی؛ با بزرگ‌کردن زیاد کیفیت آن کاهش می‌یابد.' },
  vector_files: { key: 'vector_files', kind: 'final', title: 'فایل برداری (Vector)', formats: 'SVG، EPS، PDF', description: 'فایلی که بدون افت کیفیت در هر اندازه‌ای بزرگ می‌شود؛ برای چاپ، تابلو و تولید لازم است.' },
  brand_guide: { key: 'brand_guide', kind: 'doc', title: 'راهنمای هویت بصری (Brand Guideline)', formats: 'PDF', description: 'سندی که شیوه درست استفاده از لوگو، رنگ‌ها، فونت‌ها و عناصر هویت را توضیح می‌دهد.' },
  logo_usage: { key: 'logo_usage', kind: 'doc', title: 'راهنمای کوتاه استفاده از لوگو', formats: 'PDF', description: 'یک تا چند صفحه شامل حریم لوگو، حداقل اندازه، رنگ‌ها و نمونه‌های استفاده نادرست.' },
  stationery: { key: 'stationery', kind: 'final', title: 'ست اداری', formats: 'PDF آماده چاپ', description: 'طرح کارت ویزیت، سربرگ، پاکت و سایر اقلام اداری توافق‌شده.' },
  // --- print & advertising ---------------------------------------------------
  poster: { key: 'poster', kind: 'final', title: 'پوستر', formats: 'PDF آماده چاپ، JPG', description: 'طرح پوستر در ابعاد توافق‌شده؛ نسخه آماده چاپ همراه با حاشیه برش.' },
  banner: { key: 'banner', kind: 'final', title: 'بنر', formats: 'PDF/JPG با وضوح مناسب چاپ یا وب', description: 'طرح بنر چاپی (مثلاً بنر فلکسی) یا بنر وب در ابعاد توافق‌شده.' },
  brochure: { key: 'brochure', kind: 'final', title: 'بروشور یا تراکت', formats: 'PDF آماده چاپ', description: 'طرح بروشور یا تراکت با تعداد لت و صفحه توافق‌شده.' },
  catalog: { key: 'catalog', kind: 'final', title: 'کاتالوگ', formats: 'PDF آماده چاپ و PDF نمایشی', description: 'صفحه‌آرایی کاتالوگ با تعداد صفحات توافق‌شده.' },
  print_pdf: { key: 'print_pdf', kind: 'final', title: 'PDF آماده چاپ', formats: 'PDF (CMYK، حاشیه برش)', description: 'فایلی که مستقیماً به چاپخانه تحویل داده می‌شود؛ تنظیم رنگ چاپی و حاشیه برش در آن رعایت شده است.' },
  digital_pdf: { key: 'digital_pdf', kind: 'final', title: 'PDF نمایشی', formats: 'PDF (RGB)', description: 'نسخه سبک برای ارسال در پیام‌رسان، ایمیل یا نمایش روی صفحه؛ برای چاپ مناسب نیست.' },
  packaging_design: { key: 'packaging_design', kind: 'final', title: 'طرح بسته‌بندی', formats: 'PDF آماده چاپ', description: 'طرح گرافیکی سطوح بسته‌بندی روی قالب (دای‌لاین) توافق‌شده.' },
  dieline: { key: 'dieline', kind: 'final', title: 'قالب برش (دای‌لاین)', formats: 'PDF/AI', description: 'نقشه برش و تای بسته‌بندی؛ فقط در صورتی که طراحی سازه بسته‌بندی جزو تعهد باشد.' },
  mockups: { key: 'mockups', kind: 'final', title: 'تصاویر نمایشی (ماکاپ)', formats: 'JPG/PNG', description: 'تصاویر نمایشی از کاربرد طرح روی محصول یا محیط؛ برای ارائه و معرفی، نه برای چاپ.' },
  illustration_final: { key: 'illustration_final', kind: 'final', title: 'تصویرسازی نهایی', formats: 'PNG/JPG با وضوح بالا', description: 'تصویرسازی تأییدشده با وضوح مناسب کاربرد توافق‌شده.' },
  // --- typeface ----------------------------------------------------------------
  font_files: { key: 'font_files', kind: 'final', title: 'فایل‌های فونت', formats: 'OTF، TTF، WOFF2', description: 'فایل‌های قابل نصب فونت برای رایانه و وب در وزن‌های توافق‌شده.' },
  font_specimen: { key: 'font_specimen', kind: 'doc', title: 'نمونه‌نمای فونت (Specimen)', formats: 'PDF', description: 'سندی که حروف، وزن‌ها و نمونه کاربرد فونت را نمایش می‌دهد.' },
  // --- social & content ------------------------------------------------------
  social_posts: { key: 'social_posts', kind: 'final', title: 'طرح پست', formats: 'JPG/PNG در ابعاد پلتفرم', description: 'طرح پست تک‌تصویری در ابعاد استاندارد پلتفرم انتخاب‌شده.' },
  social_carousels: { key: 'social_carousels', kind: 'final', title: 'پست چندتصویری (اسلایدی)', formats: 'JPG/PNG', description: 'پست چنداسلایدی؛ تعداد اسلاید هر پست در توضیح قید می‌شود.' },
  social_stories: { key: 'social_stories', kind: 'final', title: 'طرح استوری', formats: 'JPG/PNG/MP4 عمودی', description: 'طرح استوری در ابعاد عمودی (۱۰۸۰×۱۹۲۰ پیکسل یا معادل پلتفرم).' },
  social_covers: { key: 'social_covers', kind: 'final', title: 'کاور ویدئو یا هایلایت', formats: 'JPG/PNG', description: 'تصویر کاور برای ویدئو، ریلز یا هایلایت‌ها.' },
  social_templates: { key: 'social_templates', kind: 'source', title: 'قالب‌های قابل‌استفاده مجدد', formats: 'فایل قابل ویرایش (مثلاً PSD یا Figma یا Canva)', description: 'قالب‌هایی که کارفرما بتواند خودش متن و تصویر آن‌ها را تغییر دهد.' },
  captions: { key: 'captions', kind: 'service', title: 'متن کپشن', formats: 'متن', description: 'نگارش متن همراه پست‌ها؛ فقط در صورت انتخاب، جزو تعهد است.' },
  // --- UI / UX ---------------------------------------------------------------
  ux_research: { key: 'ux_research', kind: 'doc', title: 'گزارش تحلیل و پژوهش کاربر', formats: 'PDF', description: 'جمع‌بندی نیازها، کاربران هدف، رقبا و یافته‌هایی که مبنای طراحی هستند.' },
  wireframes: { key: 'wireframes', kind: 'final', title: 'وایرفریم', formats: 'فایل طراحی (مثلاً Figma)', description: 'نقشه ساده و بدون جزئیات بصری صفحات برای توافق بر چیدمان و جریان کاربری.' },
  ui_screens: { key: 'ui_screens', kind: 'final', title: 'طرح نهایی صفحات (UI)', formats: 'فایل طراحی (مثلاً Figma)', description: 'طراحی کامل و نهایی صفحات توافق‌شده با رنگ، تایپوگرافی و جزئیات بصری.' },
  prototype: { key: 'prototype', kind: 'final', title: 'پروتوتایپ تعاملی', formats: 'لینک پروتوتایپ', description: 'نمونه قابل کلیک که حرکت بین صفحات را شبیه‌سازی می‌کند؛ نرم‌افزار واقعی و کدنویسی‌شده نیست.' },
  design_system: { key: 'design_system', kind: 'source', title: 'کتابخانه کامپوننت و سیستم طراحی', formats: 'فایل طراحی', description: 'مجموعه اجزای قابل استفاده مجدد (دکمه، فرم، رنگ، فونت و…) برای توسعه یکدست محصول.' },
  ui_assets: { key: 'ui_assets', kind: 'final', title: 'دارایی‌های گرافیکی برای توسعه', formats: 'SVG، PNG', description: 'آیکون‌ها، تصاویر و خروجی‌هایی که برنامه‌نویس برای پیاده‌سازی نیاز دارد.' },
  handoff: { key: 'handoff', kind: 'doc', title: 'تحویل به برنامه‌نویس (Handoff)', formats: 'فایل طراحی با مشخصات', description: 'آماده‌سازی فایل طراحی با اندازه‌ها، فاصله‌ها و حالت‌ها برای پیاده‌سازی.' },
  // --- web & software ----------------------------------------------------------
  website_live: { key: 'website_live', kind: 'final', title: 'وب‌سایت راه‌اندازی‌شده', formats: 'روی دامنه و میزبان کارفرما', description: 'وب‌سایت قابل استفاده با صفحات و امکانات توافق‌شده، نصب‌شده روی میزبان (هاست) معرفی‌شده.' },
  source_code: { key: 'source_code', kind: 'code', title: 'کد منبع (Source Code)', formats: 'مخزن کد یا فایل فشرده', description: 'متن کامل برنامه که برای تغییر و توسعه بعدی لازم است؛ کد کتابخانه‌ها و افزونه‌های شخص ثالث تابع مجوز سازنده آن‌هاست.' },
  tech_docs: { key: 'tech_docs', kind: 'doc', title: 'مستندات فنی و راه‌اندازی', formats: 'PDF یا فایل متنی', description: 'توضیح ساختار، نحوه نصب، پیکربندی و پشتیبان‌گیری برای فرد فنی بعدی.' },
  admin_guide: { key: 'admin_guide', kind: 'doc', title: 'راهنمای کار با پنل مدیریت', formats: 'PDF یا ویدئو', description: 'آموزش افزودن و ویرایش محتوا و مدیریت روزمره سایت برای کارفرما.' },
  credentials: { key: 'credentials', kind: 'access', title: 'تحویل دسترسی‌ها', formats: 'به‌صورت امن', description: 'تحویل نام‌های کاربری و دسترسی‌های مدیریتی (پنل سایت، میزبان، دامنه) به کارفرما و حذف دسترسی‌های غیرضروری.' },
  training: { key: 'training', kind: 'service', title: 'جلسه آموزش', formats: 'حضوری یا آنلاین', description: 'جلسه آموزشی با مدت توافق‌شده برای کار با محصول تحویلی.' },
  // --- motion & video ---------------------------------------------------------
  script: { key: 'script', kind: 'doc', title: 'متن و سناریو', formats: 'متن', description: 'متن گفتار و سناریوی ویدئو که پیش از ساخت به تأیید کارفرما می‌رسد.' },
  storyboard: { key: 'storyboard', kind: 'doc', title: 'استوری‌بورد و استایل‌فریم', formats: 'PDF/JPG', description: 'تصاویر کلیدی صحنه‌ها برای توافق بر سبک و روایت پیش از متحرک‌سازی.' },
  video_master: { key: 'video_master', kind: 'final', title: 'ویدئوی نهایی', formats: 'MP4 (H.264)', description: 'خروجی نهایی ویدئو با مدت، ابعاد و کیفیت توافق‌شده.' },
  video_ratios: { key: 'video_ratios', kind: 'final', title: 'نسخه‌های با نسبت تصویر دیگر', formats: 'MP4', description: 'نسخه‌های افقی، عمودی یا مربعی همان ویدئو برای پلتفرم‌های مختلف.' },
  video_cutdowns: { key: 'video_cutdowns', kind: 'final', title: 'نسخه‌های کوتاه (Cut-down)', formats: 'MP4', description: 'نسخه‌های کوتاه‌شده از ویدئوی اصلی (مثلاً ۱۵ یا ۶ ثانیه‌ای).' },
  animated_logo: { key: 'animated_logo', kind: 'final', title: 'لوگوی متحرک', formats: 'MP4، GIF، Lottie (JSON)', description: 'انیمیشن کوتاه لوگو برای ابتدا یا انتهای ویدئو و استفاده در وب.' },
  subtitles: { key: 'subtitles', kind: 'final', title: 'زیرنویس', formats: 'SRT یا زیرنویس سوخته در تصویر', description: 'زیرنویس فارسی یا زبان توافق‌شده؛ نوع آن در توضیح مشخص می‌شود.' },
  business_card: { key: 'business_card', kind: 'final', title: 'طرح کارت ویزیت', formats: 'PDF آماده چاپ', description: 'طرح کارت ویزیت در ابعاد استاندارد چاپ، دورو یا یک‌رو طبق توافق.' },
  letterhead: { key: 'letterhead', kind: 'final', title: 'طرح سربرگ', formats: 'PDF آماده چاپ + نسخه Word/PDF دیجیتال', description: 'سربرگ برای چاپ و نسخه دیجیتال برای مکاتبات روزمره.' },
  envelope_del: { key: 'envelope_del', kind: 'final', title: 'طرح پاکت', formats: 'PDF آماده چاپ', description: 'طرح پاکت نامه یا پاکت سفارش در ابعاد توافق‌شده.' },
  office_print: { key: 'office_print', kind: 'final', title: 'طرح اقلام اداری', formats: 'PDF آماده چاپ', description: 'اقلام اداری توافق‌شده مانند یادداشت، فاکتور یا برگه رسید.' },
  menu_del: { key: 'menu_del', kind: 'final', title: 'طرح منو', formats: 'PDF آماده چاپ، JPG', description: 'منو با صفحه‌آرایی و ابعاد توافق‌شده برای چاپ یا نمایش.' },
  book_cover_del: { key: 'book_cover_del', kind: 'final', title: 'طرح جلد', formats: 'PDF آماده چاپ، JPG', description: 'جلد با پشت و رو (و در صورت توافق، عطف) در ابعاد قطع کتاب.' },
  typography_art: { key: 'typography_art', kind: 'final', title: 'طرح تایپوگرافی', formats: 'PNG/JPG + فایل برداری', description: 'تایپوگرافی نهایی برای کاربرد توافق‌شده، همراه فایل برداری در صورت توافق.' },
  photomontage_final: { key: 'photomontage_final', kind: 'final', title: 'تصویر نهایی ترکیب/فوتومونتاژ', formats: 'JPG/TIFF با وضوح بالا', description: 'تصویر نهایی ترکیب‌شده با وضوح مناسب کاربرد توافق‌شده.' },
  content_plan_doc: { key: 'content_plan_doc', kind: 'doc', title: 'برنامه و تقویم محتوایی', formats: 'PDF یا جدول', description: 'سند برنامه محتوا شامل ایده‌ها، تقویم انتشار و ساختار هر ردیف طبق توافق.' },
  video_optimized: { key: 'video_optimized', kind: 'final', title: 'ویدئوی بهینه‌شده', formats: 'MP4', description: 'نسخه بهبودیافته ویدئوی موجود از نظر کیفیت تصویر، صدا و فرمت، در حد امکان فنی متریال.' },
  maintenance_log: { key: 'maintenance_log', kind: 'doc', title: 'گزارش نگهداری و تغییرات', formats: 'متن/PDF', description: 'گزارش دوره‌ای کارهای انجام‌شده، به‌روزرسانی‌ها و وضعیت سامانه.' },
  perf_report: { key: 'perf_report', kind: 'doc', title: 'گزارش بهینه‌سازی', formats: 'PDF/متن', description: 'توصیف کارهای بهینه‌سازی، وضعیت پیش و پس از تغییر و روش اندازه‌گیری.' },
  app_builds: { key: 'app_builds', kind: 'final', title: 'فایل‌های نصب (بیلد)', formats: 'APK/IPA/EXE/DMG یا لینک انتشار', description: 'بیلد قابل نصب نرم‌افزار برای بسترهای توافق‌شده.' },
  api_docs: { key: 'api_docs', kind: 'doc', title: 'مستندات API', formats: 'متن/PDF/OpenAPI', description: 'توصیف نقاط اتصال، ورودی و خروجی سرویس و نمونه فراخوانی برای توسعه‌دهنده بعدی.' },
  // --- generic ----------------------------------------------------------------
  source_files: {
    key: 'source_files',
    kind: 'source',
    title: 'فایل‌های اصلی و قابل ویرایش (لایه‌باز / سورس)',
    formats: 'مثلاً AI، PSD، Figma، After Effects',
    description: 'فایل اصلی پروژه در نرم‌افزار طراحی که امکان ویرایش و تغییر طرح را می‌دهد. تحویل آن فقط زمانی تعهد است که در همین فهرست آمده باشد.',
  },
  third_party_list: { key: 'third_party_list', kind: 'doc', title: 'فهرست منابع شخص ثالث', formats: 'متن', description: 'نام فونت‌ها، تصاویر، آیکون‌ها یا افزونه‌های متعلق به دیگران که در اثر استفاده شده و محل تهیه مجوز آن‌ها. خود مجوز جزو تحویل نیست مگر صریحاً قید شود.' },
};

export const DELIVERABLE_KIND_LABEL: Record<DeliverableKind, string> = {
  final: 'خروجی نهایی',
  source: 'فایل قابل ویرایش',
  doc: 'سند و راهنما',
  code: 'کد',
  access: 'دسترسی',
  service: 'خدمت',
};
