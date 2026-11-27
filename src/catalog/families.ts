import type { FamilyId, RightsModel } from '../contract/model';

export type FieldType = 'text' | 'textarea' | 'number' | 'select' | 'multiselect' | 'boolean';
export type FieldValue = string | number | boolean | string[];

export interface FieldOption {
  value: string;
  label: string;
}

export interface FieldDef {
  id: string;
  label: string;
  help?: string;
  type: FieldType;
  options?: FieldOption[];
  required?: boolean;
  min?: number;
  max?: number;
  unit?: string;
  placeholder?: string;
  default?: FieldValue;
  /** Only shown for these subtypes (all if omitted). */
  subtypes?: string[];
  /** Conditional display based on other answers. */
  showIf?: (f: Record<string, FieldValue>) => boolean;
  /** How the answer is printed in the contract (default: "label: value"). Return null to omit. */
  print?: (v: FieldValue, f: Record<string, FieldValue>) => string | null;
}

export interface SubtypeDef {
  id: string;
  title: string;
  description: string;
  deliverables: string[];
}

export interface FamilyDef {
  id: FamilyId;
  title: string;
  short: string;
  description: string;
  examples: string;
  /** Lucide icon name used in the UI and landing page. */
  icon: string;
  subtypes: SubtypeDef[];
  fields: FieldDef[];
  /** Deliverable catalog keys offered for this family. */
  deliverables: string[];
  defaults: {
    durationDays: number;
    rounds: number;
    rights: RightsModel;
    milestones: { title: string; dayOffset: number }[];
  };
  /** Article title + body paragraphs for the family-specific obligations article. */
  specificTitle: string;
  specific: (f: Record<string, FieldValue>, subtype: string) => string[];
  /** Which IP statute primarily governs. */
  law: 'literary' | 'software';
}

/** Old drafts may carry a retired subtype id; map it to the current equivalent. */
export const LEGACY_SUBTYPE: Partial<Record<FamilyId, Record<string, string>>> = {
  graphic: { print: 'other_print' },
  content: { single: 'visual' },
  uiux: { app: 'mobile_app', web: 'web_pages' },
  web: { site: 'website', webapp: 'website', feature: 'module' },
  motion: { social_video: 'teaser' },
};

const yesNo = (v: FieldValue) => (v ? 'بله' : 'خیر');
const list = (v: FieldValue, opts?: FieldOption[]) =>
  (Array.isArray(v) ? v : [String(v)])
    .filter(Boolean)
    .map((x) => opts?.find((o) => o.value === x)?.label ?? x)
    .join('، ');

export function optLabel(field: FieldDef, v: FieldValue): string {
  if (field.type === 'boolean') return yesNo(v);
  if (field.type === 'multiselect') return list(v, field.options);
  if (field.type === 'select') return field.options?.find((o) => o.value === v)?.label ?? String(v);
  return String(v);
}

const PLATFORMS: FieldOption[] = [
  { value: 'instagram', label: 'اینستاگرام' },
  { value: 'telegram', label: 'تلگرام' },
  { value: 'linkedin', label: 'لینکدین' },
  { value: 'x', label: 'ایکس (توییتر)' },
  { value: 'youtube', label: 'یوتیوب' },
  { value: 'aparat', label: 'آپارات' },
  { value: 'iran_messengers', label: 'پیام‌رسان‌های داخلی (بله، ایتا، روبیکا…)' },
  { value: 'website', label: 'وب‌سایت' },
];

const VIDEO_RATIOS: FieldOption[] = [
  { value: '16:9', label: 'افقی 16:9' },
  { value: '9:16', label: 'عمودی 9:16' },
  { value: '1:1', label: 'مربع 1:1' },
  { value: '4:5', label: '4:5' },
];

/** Graphic subtypes that describe a printed or size-bound item. */
const PRINT_ITEMS = [
  'poster', 'banner', 'social_post', 'story', 'carousel', 'cover_image', 'business_card',
  'letterhead', 'envelope', 'office_items', 'stationery_set', 'brochure', 'catalog', 'flyer',
  'menu', 'book_cover', 'other_print',
];

export const FAMILIES: FamilyDef[] = [
  // =========================================================================
  {
    id: 'graphic',
    title: 'طراحی گرافیک و اقلام گرافیکی',
    short: 'گرافیک',
    description: 'لوگو، هویت بصری، اقلام چاپی و تبلیغاتی، بسته‌بندی، تصویرسازی و طراحی فونت.',
    examples: 'لوگو، هویت بصری، ست اداری، پوستر، بنر، بروشور، کاتالوگ، بسته‌بندی، تصویرسازی، فونت',
    icon: 'PenTool',
    law: 'literary',
    subtypes: [
      { id: 'poster', title: 'طراحی پوستر', description: 'طرح پوستر برای چاپ یا نمایش دیجیتال با ابعاد مشخص.', deliverables: ['poster', 'print_pdf', 'digital_pdf'] },
      { id: 'banner', title: 'طراحی بنر تبلیغاتی', description: 'بنر چاپی (فلکسی، بیلبورد) یا بنر وب با ابعاد و کاربرد مشخص.', deliverables: ['banner', 'print_pdf', 'digital_pdf'] },
      { id: 'social_post', title: 'طراحی پست شبکه اجتماعی', description: 'طرح پست تک‌تصویری در ابعاد استاندارد پلتفرم.', deliverables: ['social_posts', 'raster_images'] },
      { id: 'story', title: 'طراحی استوری', description: 'طرح استوری عمودی برای شبکه‌های اجتماعی.', deliverables: ['social_stories', 'raster_images'] },
      { id: 'carousel', title: 'طراحی کاروسل', description: 'پست چنداسلایدی با تعداد اسلاید مشخص.', deliverables: ['social_carousels', 'raster_images'] },
      { id: 'cover_image', title: 'طراحی کاور و تصویر شاخص', description: 'تصویر کاور ویدئو، هایلایت یا تصویر شاخص وبلاگ.', deliverables: ['social_covers', 'raster_images'] },
      { id: 'business_card', title: 'طراحی کارت ویزیت', description: 'طرح کارت ویزیت دورو یا یک‌رو با مشخصات چاپ.', deliverables: ['business_card', 'print_pdf'] },
      { id: 'letterhead', title: 'طراحی سربرگ', description: 'طرح سربرگ چاپی و نسخه دیجیتال (Word/PDF).', deliverables: ['letterhead', 'print_pdf'] },
      { id: 'envelope', title: 'طراحی پاکت', description: 'طرح پاکت نامه یا پاکت سفارش در ابعاد استاندارد.', deliverables: ['envelope_del', 'print_pdf'] },
      { id: 'office_items', title: 'طراحی یادداشت و اقلام اداری', description: 'اقلام اداری پراکنده مانند یادداشت، فاکتور، برگه رسید.', deliverables: ['office_print', 'print_pdf'] },
      { id: 'stationery_set', title: 'طراحی ست اداری', description: 'مجموعه کامل ست اداری: کارت ویزیت، سربرگ، پاکت و اقلام توافق‌شده.', deliverables: ['stationery', 'print_pdf'] },
      { id: 'brochure', title: 'طراحی بروشور', description: 'بروشور با تعداد لت و صفحه توافق‌شده.', deliverables: ['brochure', 'print_pdf', 'digital_pdf'] },
      { id: 'catalog', title: 'طراحی کاتالوگ', description: 'صفحه‌آرایی کاتالوگ محصول با تعداد صفحات مشخص.', deliverables: ['catalog', 'print_pdf', 'digital_pdf'] },
      { id: 'flyer', title: 'طراحی تراکت و فلایر', description: 'تراکت تک‌برگی برای توزیع یا نمایشگاه.', deliverables: ['brochure', 'print_pdf'] },
      { id: 'menu', title: 'طراحی منو', description: 'منوی رستوران، کافه یا خدمات با صفحه‌آرایی مشخص.', deliverables: ['menu_del', 'print_pdf', 'digital_pdf'] },
      { id: 'packaging', title: 'طراحی بسته‌بندی', description: 'طراحی گرافیک سطوح بسته‌بندی و در صورت توافق، قالب برش.', deliverables: ['packaging_design', 'print_pdf', 'mockups'] },
      { id: 'book_cover', title: 'طراحی جلد', description: 'جلد کتاب، مجله یا گزارش با پشت و رو.', deliverables: ['book_cover_del', 'print_pdf', 'digital_pdf'] },
      { id: 'other_print', title: 'طراحی سایر اقلام چاپی', description: 'هر قلم چاپی دیگر که در فهرست بالا نیست.', deliverables: ['print_pdf', 'digital_pdf'] },
      { id: 'logo', title: 'طراحی لوگو', description: 'طراحی نشانه و نوشته برند با نسخه‌های کاربردی.', deliverables: ['logo_master', 'logo_variants', 'logo_mono', 'png_transparent', 'vector_files', 'logo_usage'] },
      { id: 'identity', title: 'طراحی هویت بصری', description: 'لوگو به همراه رنگ، تایپوگرافی، اقلام هویتی و ست اداری.', deliverables: ['logo_master', 'logo_variants', 'logo_mono', 'vector_files', 'stationery', 'brand_guide'] },
      { id: 'brand_guide', title: 'طراحی راهنمای هویت بصری', description: 'تدوین سند راهنمای برند بر پایه هویت موجود یا طراحی‌شده.', deliverables: ['brand_guide', 'vector_files'] },
      { id: 'typography', title: 'طراحی تایپوگرافی', description: 'تایپوگرافی اختصاصی برای تیتر، لوگوتایپ یا اثر گرافیکی.', deliverables: ['typography_art', 'vector_files'] },
      { id: 'typeface', title: 'طراحی حروف و فونت', description: 'طراحی فونت یا خانواده حروف سفارشی با وزن‌های مشخص.', deliverables: ['font_files', 'font_specimen'] },
      { id: 'illustration', title: 'تصویرسازی', description: 'تصویرسازی سفارشی برای کتاب، تبلیغات، وب یا محصول.', deliverables: ['illustration_final'] },
      { id: 'photomontage', title: 'فوتومونتاژ و ترکیب تصاویر', description: 'ترکیب، روتوش و ساخت تصویر نهایی از تصاویر ورودی.', deliverables: ['photomontage_final', 'raster_images'] },
      { id: 'other_graphic', title: 'سایر خدمات گرافیکی', description: 'خدمت گرافیکی مرتبط دیگر با شرح دقیق.', deliverables: ['raster_images', 'vector_files'] },
    ],
    deliverables: ['logo_master', 'logo_variants', 'logo_mono', 'png_transparent', 'raster_images', 'vector_files', 'brand_guide', 'logo_usage', 'stationery', 'poster', 'banner', 'brochure', 'catalog', 'menu_del', 'book_cover_del', 'business_card', 'letterhead', 'envelope_del', 'office_print', 'typography_art', 'print_pdf', 'digital_pdf', 'packaging_design', 'dieline', 'mockups', 'illustration_final', 'photomontage_final', 'font_files', 'font_specimen', 'source_files', 'third_party_list'],
    defaults: { durationDays: 21, rounds: 2, rights: 'transfer', milestones: [{ title: 'ارائه طرح‌های اولیه', dayOffset: 7 }, { title: 'تحویل نهایی', dayOffset: 21 }] },
    fields: [
      { id: 'brand', label: 'نام برند یا کسب‌وکار', type: 'text', required: true, placeholder: 'مثلاً کافه نارنج' },
      { id: 'industry', label: 'حوزه فعالیت کارفرما', type: 'text', placeholder: 'مثلاً کافه و شیرینی' },
      { id: 'concepts', label: 'تعداد طرح‌های اولیه پیشنهادی', help: 'هر طرح اولیه یک ایده مستقل است؛ کارفرما یکی را برای ادامه انتخاب می‌کند.', type: 'number', min: 1, max: 10, default: 2, unit: 'طرح' },
      { id: 'dims', label: 'اقلام و ابعاد', help: 'برای هر قلم: نام، ابعاد، تعداد و کاربرد. مثال: پوستر ۵۰×۷۰ سانتی‌متر، دو نسخه.', type: 'textarea', required: true, subtypes: PRINT_ITEMS, placeholder: 'پوستر ۵۰×۷۰ سانتی‌متر — برای دیوار نمایشگاه\nبنر ۳×۱ متر — فلکسی' },
      { id: 'usage', label: 'محل انتشار یا کاربرد', type: 'text', subtypes: PRINT_ITEMS, placeholder: 'مثلاً شبکه اجتماعی، ویترین مغازه، نمایشگاه' },
      { id: 'outputFormat', label: 'نوع خروجی', type: 'select', default: 'both', subtypes: PRINT_ITEMS, options: [{ value: 'print', label: 'فقط آماده چاپ' }, { value: 'digital', label: 'فقط نسخه دیجیتال' }, { value: 'both', label: 'هم چاپ و هم دیجیتال' }] },
      { id: 'printing', label: 'مسئولیت چاپ', type: 'select', default: 'client', subtypes: [...PRINT_ITEMS, 'packaging'], options: [{ value: 'client', label: 'چاپ با کارفرماست؛ طراح فایل آماده چاپ تحویل می‌دهد' }, { value: 'supervise', label: 'طراح در هماهنگی با چاپخانه نظارت می‌کند (بدون مسئولیت کیفیت چاپ)' }] },
      { id: 'logoType', label: 'نوع لوگو', type: 'multiselect', subtypes: ['logo', 'identity'], options: [{ value: 'wordmark', label: 'نوشتاری (لوگوتایپ)' }, { value: 'symbol', label: 'نشانه تصویری' }, { value: 'combo', label: 'ترکیب نشانه و نوشته' }, { value: 'monogram', label: 'حروف اختصاری (مونوگرام)' }], default: ['combo'] },
      { id: 'scripts', label: 'زبان نوشتار', type: 'multiselect', subtypes: ['logo', 'identity', 'brand_guide', 'typography', 'typeface'], options: [{ value: 'fa', label: 'فارسی' }, { value: 'en', label: 'لاتین' }, { value: 'ar', label: 'عربی' }], default: ['fa'] },
      { id: 'identityItems', label: 'اقلام هویتی مشمول', type: 'textarea', subtypes: ['identity'], placeholder: 'مثلاً کارت ویزیت، سربرگ، پاکت، مهر، قالب پست اینستاگرام' },
      { id: 'guideScope', label: 'گستره راهنما', type: 'select', default: 'basic', subtypes: ['brand_guide'], options: [{ value: 'basic', label: 'پایه: لوگو، رنگ، فونت و کاربردهای اصلی' }, { value: 'full', label: 'کامل: به‌همراه اقلام اداری، محیطی و نمونه‌های کاربرد' }] },
      { id: 'illustrationStyle', label: 'سبک تصویرسازی', type: 'select', default: 'flat', subtypes: ['illustration'], options: [{ value: 'flat', label: 'تخت (Flat)' }, { value: 'line', label: 'خطی (Line art)' }, { value: 'watercolor', label: 'آبرنگی' }, { value: 'realistic', label: 'واقع‌گرایانه' }, { value: 'other', label: 'سایر (در شرح بنویسید)' }] },
      { id: 'illustrationUse', label: 'کاربرد تصویرسازی', type: 'text', subtypes: ['illustration'], placeholder: 'مثلاً جلد کتاب کودک و صفحات داخلی' },
      { id: 'illustrationCount', label: 'تعداد تصویر', type: 'number', min: 1, max: 500, default: 1, unit: 'تصویر', subtypes: ['illustration'] },
      { id: 'photoCount', label: 'تعداد تصویر ورودی', type: 'number', min: 1, max: 200, default: 1, unit: 'تصویر', subtypes: ['photomontage'] },
      { id: 'retouchLevel', label: 'سطح کار', type: 'select', default: 'basic', subtypes: ['photomontage'], options: [{ value: 'basic', label: 'روتوش و اصلاح رنگ' }, { value: 'advanced', label: 'ترکیب چند تصویر و ساخت صحنه' }, { value: 'reconstruct', label: 'بازسازی و تغییر عناصر اصلی تصویر' }] },
      { id: 'photoLicense', label: 'مجوز تصاویر ورودی', type: 'select', default: 'client_has', subtypes: ['photomontage'], options: [{ value: 'client_has', label: 'تصاویر متعلق به کارفرماست و مجوز دارد' }, { value: 'stock', label: 'تصاویر استوک؛ تهیه مجوز مناسب با کارفرماست' }] },
      { id: 'typographyUse', label: 'کاربرد تایپوگرافی', type: 'text', subtypes: ['typography'], placeholder: 'مثلاً تیتر پوستر جشنواره یا لوگوتایپ اختصاصی' },
      { id: 'weights', label: 'تعداد وزن فونت', type: 'number', min: 1, max: 20, default: 2, unit: 'وزن', subtypes: ['typeface'] },
      { id: 'glyphSet', label: 'گستره حروف', type: 'select', default: 'basic', subtypes: ['typeface'], options: [{ value: 'basic', label: 'حروف و اعداد پایه زبان‌های انتخاب‌شده' }, { value: 'extended', label: 'گسترده (علائم، اعداد جدولی و…)' }] },
      { id: 'itemDesc', label: 'شرح دقیق خدمت', type: 'textarea', required: true, subtypes: ['other_print', 'other_graphic'], placeholder: 'چه چیزی، با چه ابعاد و چه کاربردی؟' },
    ],
    specificTitle: 'تعهدات ویژه خدمات طراحی گرافیک',
    specific: (f, st) => {
      const out = [
        'طراح متعهد است اثر را به‌صورت اصیل و توسط خود یا تیم تحت مسئولیت خود پدید آورد و از کپی‌برداری از آثار دیگران خودداری کند. شباهت‌های ناشی از عناصر رایج و عمومی (مانند اشکال هندسی ساده یا حروف استاندارد) نقض این تعهد محسوب نمی‌شود.',
      ];
      if (['logo', 'identity', 'brand_guide'].includes(st)) {
        out.push('بررسی امکان ثبت لوگو به‌عنوان علامت تجاری و انجام تشریفات ثبت آن، جزو تعهدات طراح نیست و بر عهده کارفرماست؛ مگر آنکه به‌صراحت در این قرارداد آمده باشد. طراح در حد اطلاع خود و پیش از تحویل، شباهت آشکار طرح با علائم شناخته‌شده را بررسی می‌کند.');
      }
      if (PRINT_ITEMS.includes(st) || st === 'packaging' || f.printing) {
        out.push('رنگ‌ها در نمایشگرها و در چاپ ممکن است متفاوت دیده شوند. پیش از چاپ انبوه، کارفرما مسئول دریافت و تأیید نمونه چاپی (نمونه رنگ) از چاپخانه است. کیفیت چاپ، کاغذ و برش بر عهده چاپخانه است و طراح مسئول خطاهای چاپی خارج از فایل تحویلی نیست.');
        out.push('کارفرما پیش از ارسال فایل به چاپ، متن، اعداد، اطلاعات تماس و مشخصات درج‌شده در طرح را بازبینی و تأیید می‌کند. پس از تأیید کارفرما، مسئولیت خطای محتوایی تأییدشده با طراح نیست.');
      }
      if (st === 'typeface' || st === 'typography') {
        out.push('مجوز استفاده از فونت یا طرح تایپوگرافی (نوع کاربرد، تعداد دستگاه، استفاده در وب یا اپلیکیشن و امکان جاسازی در محصولات) مطابق ماده مالکیت فکری این قرارداد تعیین می‌شود و کارفرما بدون اجازه حق فروش یا توزیع فایل‌های فونت را ندارد.');
      }
      if (st === 'photomontage') {
        out.push('مسئولیت داشتن مجوز قانونی تصاویر ورودی که کارفرما ارائه می‌کند بر عهده اوست. کار با تصاویر اشخاص، برندها یا آثار دارای مالکیت، فقط با اطمینان از مجوز مربوطه انجام می‌شود.');
      }
      return out;
    },
  },
  // =========================================================================
  {
    id: 'content',
    title: 'تولید محتوای دیجیتال',
    short: 'محتوا',
    description: 'تولید محتوای تصویری و ویدئویی برای شبکه‌های اجتماعی؛ تکی یا بسته دوره‌ای.',
    examples: 'پست، استوری، ریلز، بسته محتوایی ماهانه، برنامه محتوا، تیزر',
    icon: 'Images',
    law: 'literary',
    subtypes: [
      { id: 'visual', title: 'تولید محتوای تصویری', description: 'طرح‌های تصویری تکی یا مجموعه مشخص برای یک کمپین.', deliverables: ['social_posts', 'raster_images'] },
      { id: 'video', title: 'تولید محتوای ویدئویی', description: 'ویدئوهای کوتاه با هدف مشخص برای پلتفرم‌های اجتماعی.', deliverables: ['video_master', 'video_ratios', 'subtitles'] },
      { id: 'reels', title: 'تولید ریلز', description: 'ویدئوهای عمودی کوتاه سبک ریلز/شورت.', deliverables: ['video_master', 'video_ratios', 'social_covers'] },
      { id: 'stories', title: 'تولید استوری', description: 'استوری‌های تصویری یا ویدئویی برای صفحه کارفرما.', deliverables: ['social_stories', 'video_master'] },
      { id: 'package', title: 'بسته محتوایی شبکه‌های اجتماعی', description: 'تعداد مشخصی خروجی در هر دوره، برای چند دوره متوالی.', deliverables: ['social_posts', 'social_stories', 'social_carousels'] },
      { id: 'teaser', title: 'ساخت تیزر دیجیتال', description: 'تیزر کوتاه معرفی محصول، کمپین یا رویداد.', deliverables: ['video_master', 'storyboard'] },
      { id: 'plan', title: 'برنامه تولید محتوا', description: 'تقویم و برنامه محتوایی پروژه‌ای یا دوره‌ای؛ تولید ایده و تقویم، نه لزوماً اجرا.', deliverables: ['content_plan_doc'] },
      { id: 'other_content', title: 'سایر خدمات محتوا', description: 'خدمت مرتبط دیگر با شرح دقیق.', deliverables: ['raster_images', 'source_files'] },
    ],
    deliverables: ['social_posts', 'social_carousels', 'social_stories', 'social_covers', 'social_templates', 'captions', 'raster_images', 'content_plan_doc', 'video_master', 'video_ratios', 'source_files', 'third_party_list'],
    defaults: { durationDays: 30, rounds: 1, rights: 'transfer', milestones: [] },
    fields: [
      { id: 'brand', label: 'نام برند یا صفحه', type: 'text', required: true },
      { id: 'platforms', label: 'پلتفرم‌ها', type: 'multiselect', required: true, options: PLATFORMS, default: ['instagram'] },
      { id: 'postsPer', label: 'تعداد طرح پست', help: 'در بسته دوره‌ای، تعداد در هر دوره.', type: 'number', min: 0, max: 500, default: 8, unit: 'عدد', subtypes: ['visual', 'package'] },
      { id: 'carouselsPer', label: 'تعداد پست چنداسلایدی', type: 'number', min: 0, max: 200, default: 0, unit: 'عدد', subtypes: ['visual', 'package'] },
      { id: 'slidesMax', label: 'حداکثر اسلاید در هر پست چنداسلایدی', type: 'number', min: 2, max: 20, default: 5, unit: 'اسلاید', showIf: (f) => Number(f.carouselsPer) > 0 },
      { id: 'videoCount', label: 'تعداد ویدئو', help: 'در بسته دوره‌ای، تعداد در هر دوره.', type: 'number', min: 0, max: 500, default: 4, unit: 'ویدئو', subtypes: ['video', 'reels', 'stories', 'teaser'] },
      { id: 'videoLen', label: 'مدت هر ویدئو', type: 'number', min: 3, max: 3600, default: 30, unit: 'ثانیه', subtypes: ['video', 'reels', 'stories', 'teaser'] },
      { id: 'ratios', label: 'نسبت تصویر', type: 'multiselect', default: ['9:16'], options: VIDEO_RATIOS, subtypes: ['video', 'reels', 'stories', 'teaser'] },
      { id: 'periodUnit', label: 'طول هر دوره', type: 'select', subtypes: ['package'], default: 'month', options: [{ value: 'month', label: 'ماهانه' }, { value: 'week', label: 'هفتگی' }] },
      { id: 'periods', label: 'تعداد دوره‌ها', type: 'number', subtypes: ['package'], min: 1, max: 24, default: 3, unit: 'دوره' },
      { id: 'unused', label: 'اقلام استفاده‌نشده در پایان دوره', type: 'select', subtypes: ['package'], default: 'carry_once', options: [{ value: 'expire', label: 'منقضی می‌شود' }, { value: 'carry_once', label: 'فقط یک دوره به دوره بعد منتقل می‌شود' }] },
      { id: 'planWeeks', label: 'پوشش برنامه', type: 'number', min: 1, max: 52, default: 4, unit: 'هفته', subtypes: ['plan'] },
      { id: 'planScope', label: 'اقلام برنامه', help: 'در هر هفته/دوره چه چیزی تحویل داده می‌شود؛ مثلاً ایده‌ها، تقویم انتشار، متن کپشن‌ها.', type: 'textarea', required: true, subtypes: ['plan'], placeholder: 'هر هفته: ۷ ایده پست + تقویم انتشار + متن کپشن‌ها' },
      { id: 'copy', label: 'متن و محتوای نوشتاری', type: 'select', default: 'client', options: [{ value: 'client', label: 'متن‌ها را کارفرما می‌دهد؛ تعهد تولیدکننده فقط ساخت بصری است' }, { value: 'on_image', label: 'متن روی تصویر بر اساس اطلاعات کارفرما نوشته می‌شود' }, { value: 'captions', label: 'متن روی تصویر و کپشن نوشته می‌شود' }] },
      { id: 'publishing', label: 'انتشار در صفحه', type: 'select', default: 'no', options: [{ value: 'no', label: 'جزو تعهد نیست؛ کارفرما منتشر می‌کند' }, { value: 'yes', label: 'طبق تقویم انتشار، با دسترسی محدود منتشر می‌شود' }] },
      { id: 'schedule', label: 'تقویم تحویل', type: 'textarea', placeholder: 'مثلاً تحویل هر هفته روز شنبه برای محتوای همان هفته', default: '' },
      { id: 'otherDesc', label: 'شرح دقیق خدمت', type: 'textarea', required: true, subtypes: ['other_content'] },
    ],
    specificTitle: 'تعهدات ویژه تولید محتوای دیجیتال',
    specific: (f, st) => {
      const out = [
        'صحت اطلاعات، ادعاهای تبلیغاتی، قیمت‌ها و انطباق محتوای ارائه‌شده توسط کارفرما با قوانین و مقررات (از جمله مقررات تبلیغات و حقوق مصرف‌کننده) بر عهده کارفرماست. تولیدکننده می‌تواند از اجرای محتوایی که به‌وضوح خلاف قانون یا حقوق دیگران است خودداری کند.',
        'تغییر قوانین، الگوریتم یا ابعاد پلتفرم‌ها خارج از اختیار تولیدکننده است. میزان بازدید، دنبال‌کننده یا فروش تضمین نمی‌شود، مگر آنکه به‌صراحت در این قرارداد تعهد شده باشد.',
        'کارفرما مواد لازم هر دوره (متن، تصاویر محصول، مناسبت‌ها) را دست‌کم سه روز کاری پیش از موعد تحویل در اختیار تولیدکننده قرار می‌دهد. تأخیر کارفرما در ارسال مواد، به همان اندازه موعد تحویل را به تعویق می‌اندازد.',
      ];
      if (st === 'package') {
        out.push(
          f.unused === 'expire'
            ? 'اقلامی که به سبب عدم ارسال مواد یا درخواست کارفرما در یک دوره استفاده نشوند، در پایان همان دوره منقضی می‌شوند و از مبلغ دوره کسر نمی‌گردند.'
            : 'اقلامی که در یک دوره به سبب عدم ارسال مواد یا درخواست کارفرما استفاده نشوند، فقط یک بار به دوره بعد منتقل می‌شوند و پس از آن منقضی می‌گردند.',
        );
        out.push('افزایش یا کاهش تعداد یا نوع اقلام هر دوره، فقط با توافق کتبی دو طرف (ثبت نسخه جدید یا الحاقیه) و از دوره بعد اعمال می‌شود و مبلغ به نسبت تغییر تعداد، اصلاح می‌گردد.');
      }
      if (st === 'plan') {
        out.push('برنامه محتوایی شامل ایده، تقویم و ساختار است؛ تولید و اجرای محتوای هر ردیف فقط در صورت درج صریح در خروجی‌ها جزو تعهد است.');
      }
      if (f.publishing === 'yes') {
        out.push('در صورت انتشار توسط تولیدکننده، کارفرما فقط دسترسی محدود و لازم را می‌دهد. تولیدکننده از دسترسی‌ها صرفاً برای انتشار محتوای تأییدشده استفاده می‌کند و پس از پایان قرارداد، کارفرما دسترسی را لغو می‌کند.');
      }
      return out;
    },
  },
  // =========================================================================
  {
    id: 'uiux',
    title: 'طراحی UI/UX',
    short: 'UI/UX',
    description: 'طراحی رابط و تجربه کاربری، وایرفریم، پروتوتایپ و سیستم طراحی؛ بدون برنامه‌نویسی.',
    examples: 'طراحی رابط اپلیکیشن، تحلیل تجربه کاربری، وایرفریم، پروتوتایپ، دیزاین سیستم',
    icon: 'Layers',
    law: 'literary',
    subtypes: [
      { id: 'ui', title: 'طراحی رابط کاربری (UI)', description: 'طراحی بصری صفحات و حالت‌های محصول دیجیتال.', deliverables: ['ui_screens', 'ui_assets', 'handoff'] },
      { id: 'ux', title: 'طراحی تجربه کاربری (UX)', description: 'تحلیل، معماری اطلاعات و بهبود مسیر کاربر.', deliverables: ['ux_research', 'wireframes', 'handoff'] },
      { id: 'wireframe', title: 'طراحی وایرفریم', description: 'نقشه چیدمان و جریان صفحات پیش از طراحی بصری.', deliverables: ['wireframes', 'handoff'] },
      { id: 'prototype', title: 'طراحی پروتوتایپ', description: 'نمونه قابل کلیک برای آزمودن مسیر کاربر.', deliverables: ['prototype', 'ui_screens'] },
      { id: 'design_system', title: 'طراحی Design System', description: 'کتابخانه کامپوننت و قواعد طراحی برای تیم محصول.', deliverables: ['design_system', 'ui_assets', 'handoff'] },
      { id: 'web_pages', title: 'طراحی صفحات وب', description: 'طراحی صفحات وب‌سایت در دسکتاپ و موبایل.', deliverables: ['ui_screens', 'ui_assets', 'handoff'] },
      { id: 'mobile_app', title: 'طراحی اپلیکیشن موبایل', description: 'طراحی صفحات و جریان‌های اپلیکیشن موبایل.', deliverables: ['wireframes', 'ui_screens', 'prototype', 'ui_assets', 'handoff'] },
      { id: 'redesign', title: 'بازطراحی محصول دیجیتال', description: 'بهبود تجربه و ظاهر یک محصول فعلی.', deliverables: ['ux_research', 'ui_screens', 'prototype', 'handoff'] },
    ],
    deliverables: ['ux_research', 'wireframes', 'ui_screens', 'prototype', 'design_system', 'ui_assets', 'handoff', 'source_files', 'third_party_list'],
    defaults: { durationDays: 30, rounds: 2, rights: 'transfer', milestones: [{ title: 'تأیید وایرفریم و جریان‌ها', dayOffset: 10 }, { title: 'تأیید طرح نهایی', dayOffset: 25 }, { title: 'تحویل به برنامه‌نویس', dayOffset: 30 }] },
    fields: [
      { id: 'product', label: 'نام محصول', type: 'text', required: true },
      { id: 'platforms', label: 'بستر‌ها', type: 'multiselect', required: true, options: [{ value: 'ios', label: 'iOS' }, { value: 'android', label: 'Android' }, { value: 'desktop', label: 'وب دسکتاپ' }, { value: 'mobile_web', label: 'وب موبایل' }], default: ['mobile_web', 'desktop'] },
      { id: 'screens', label: 'تعداد صفحات منحصربه‌فرد', help: 'صفحات تکراری با محتوای متفاوت (مثلاً صفحه هر محصول) یک صفحه حساب می‌شوند.', type: 'number', min: 1, max: 500, default: 12, unit: 'صفحه', required: true },
      { id: 'flows', label: 'جریان‌های اصلی کاربر', type: 'textarea', placeholder: 'مثلاً ثبت‌نام، جست‌وجو، خرید، پیگیری سفارش', required: true },
      { id: 'research', label: 'شامل پژوهش و تحلیل کاربر', type: 'boolean', default: false, subtypes: ['ux', 'redesign'] },
      { id: 'uxMethods', label: 'روش‌های تحلیل', type: 'multiselect', subtypes: ['ux', 'redesign'], options: [{ value: 'interview', label: 'مصاحبه با کاربران' }, { value: 'usability', label: 'آزمون کاربردپذیری' }, { value: 'persona', label: 'پرسونا' }, { value: 'journey', label: 'سفر مشتری' }, { value: 'heuristic', label: 'ارزیابی اصولی (Heuristic)' }] },
      { id: 'prototypeLevel', label: 'پروتوتایپ', type: 'select', default: 'clickable', options: [{ value: 'none', label: 'ندارد' }, { value: 'clickable', label: 'قابل کلیک بین صفحات' }, { value: 'interactive', label: 'تعاملی با حالت‌ها و انیمیشن‌های اصلی' }] },
      { id: 'states', label: 'طراحی حالت‌های خالی، خطا و بارگذاری', type: 'boolean', default: true },
      { id: 'darkMode', label: 'نسخه تیره (Dark mode)', type: 'boolean', default: false },
      { id: 'tool', label: 'ابزار طراحی و تحویل', type: 'select', default: 'figma', options: [{ value: 'figma', label: 'Figma' }, { value: 'other', label: 'سایر (در توضیحات)' }] },
    ],
    specificTitle: 'تعهدات ویژه طراحی رابط کاربری',
    specific: () => [
      'موضوع این قرارداد طراحی است و برنامه‌نویسی، پیاده‌سازی، انتشار در فروشگاه‌های اپلیکیشن و تست فنی نرم‌افزار جزو تعهدات طراح نیست، مگر آنکه صریحاً در خروجی‌ها آمده باشد.',
      'پروتوتایپ صرفاً شبیه‌سازی رفتار رابط است و نرم‌افزار قابل استفاده محسوب نمی‌شود. طراح در دوره تحویل به برنامه‌نویس، به پرسش‌های معقول تیم فنی درباره طرح پاسخ می‌دهد؛ تغییر طرح پس از تأیید، تابع ماده اصلاحات است.',
      'طراح تلاش معقول برای رعایت اصول دسترس‌پذیری پایه (کنتراست خوانا، اندازه مناسب اهداف لمسی و ترتیب منطقی) به کار می‌گیرد. انطباق کامل با استانداردهای دسترس‌پذیری یا الزامات فروشگاه‌ها فقط در صورت ذکر صریح، تعهد است.',
    ],
  },
  // =========================================================================
  {
    id: 'web',
    title: 'طراحی و توسعه وب',
    short: 'وب',
    description: 'طراحی و ساخت وب‌سایت، لندینگ‌پیج، فروشگاه اینترنتی و پیاده‌سازی قابلیت با دامنه کار قابل سنجش.',
    examples: 'سایت شرکتی، لندینگ‌پیج، فروشگاه، فرانت‌اند، بک‌اند، وردپرس، نگهداری',
    icon: 'Globe',
    law: 'software',
    subtypes: [
      { id: 'website', title: 'طراحی وب‌سایت', description: 'وب‌سایت معرفی، شرکتی یا شخصی با صفحات مشخص.', deliverables: ['website_live', 'source_code', 'admin_guide', 'credentials'] },
      { id: 'landing', title: 'طراحی لندینگ‌پیج', description: 'صفحه فرود تک‌منظوره برای کمپین یا محصول.', deliverables: ['website_live', 'source_code', 'credentials'] },
      { id: 'shop', title: 'طراحی فروشگاه اینترنتی', description: 'نمایش محصولات، سبد خرید و اتصال به درگاه پرداخت کارفرما.', deliverables: ['website_live', 'source_code', 'admin_guide', 'credentials', 'training'] },
      { id: 'frontend', title: 'پیاده‌سازی فرانت‌اند', description: 'تبدیل طرح‌های تأییدشده به رابط کاربری اجراشده.', deliverables: ['source_code', 'tech_docs'] },
      { id: 'backend', title: 'توسعه بک‌اند', description: 'سرویس، پایگاه داده و منطق سمت سرور.', deliverables: ['source_code', 'tech_docs', 'api_docs'] },
      { id: 'fullstack', title: 'طراحی و توسعه کامل وب‌سایت', description: 'از طراحی تا پیاده‌سازی و راه‌اندازی.', deliverables: ['website_live', 'source_code', 'tech_docs', 'admin_guide', 'credentials'] },
      { id: 'cms', title: 'پیاده‌سازی CMS', description: 'راه‌اندازی سامانه مدیریت محتوا و آموزش کار با آن.', deliverables: ['website_live', 'source_code', 'admin_guide', 'credentials', 'training'] },
      { id: 'module', title: 'توسعه قابلیت یا ماژول', description: 'پیاده‌سازی یا اصلاح بخش مشخصی از یک محصول موجود.', deliverables: ['source_code', 'tech_docs'] },
      { id: 'maintenance', title: 'نگهداری و پشتیبانی فنی قراردادی', description: 'خدمات دوره‌ای نگهداری، به‌روزرسانی و رفع اشکال.', deliverables: ['maintenance_log', 'tech_docs'] },
      { id: 'optimization', title: 'اصلاح و بهینه‌سازی فنی', description: 'بهبود سرعت، سئوی فنی یا کیفیت اجرای محصول موجود.', deliverables: ['perf_report', 'tech_docs'] },
    ],
    deliverables: ['website_live', 'source_code', 'tech_docs', 'admin_guide', 'credentials', 'training', 'api_docs', 'maintenance_log', 'perf_report', 'ui_screens', 'third_party_list'],
    defaults: { durationDays: 45, rounds: 2, rights: 'transfer', milestones: [{ title: 'تأیید طرح صفحات', dayOffset: 14 }, { title: 'نسخه آزمایشی برای بررسی', dayOffset: 35 }, { title: 'راه‌اندازی نهایی', dayOffset: 45 }] },
    fields: [
      { id: 'project', label: 'نام وب‌سایت یا محصول', type: 'text', required: true },
      { id: 'platform', label: 'بستر فنی', type: 'select', default: 'wordpress', options: [{ value: 'wordpress', label: 'وردپرس' }, { value: 'custom', label: 'برنامه‌نویسی اختصاصی' }, { value: 'other', label: 'سایر' }] },
      { id: 'platformDetail', label: 'جزئیات فناوری', type: 'text', placeholder: 'مثلاً React و Node.js یا قالب و افزونه‌های مشخص', showIf: (f) => f.platform !== 'wordpress' },
      { id: 'techStack', label: 'فناوری‌ها و ابزارها', type: 'text', subtypes: ['frontend', 'backend', 'fullstack', 'module', 'optimization'], placeholder: 'مثلاً Next.js، PostgreSQL، Docker' },
      { id: 'landingGoal', label: 'هدف لندینگ‌پیج', type: 'text', subtypes: ['landing'], placeholder: 'مثلاً ثبت‌نام در رویداد یا پیش‌فروش محصول' },
      { id: 'pages', label: 'فهرست صفحات', help: 'هر صفحه را در یک خط بنویسید. صفحات خارج از این فهرست خارج از محدوده‌اند.', type: 'textarea', required: true, subtypes: ['website', 'landing', 'shop', 'fullstack', 'cms'], placeholder: 'صفحه اصلی\nدرباره ما\nخدمات\nتماس با ما' },
      { id: 'features', label: 'امکانات و معیار پذیرش هر امکان', help: 'هر امکان را در یک خط و با معیار قابل سنجش بنویسید؛ عبارت‌هایی مثل «سایت کامل» کافی نیست.', type: 'textarea', required: true, subtypes: ['website', 'landing', 'shop', 'fullstack', 'cms', 'frontend', 'backend', 'module'], placeholder: 'فرم تماس: ارسال پیام به ایمیل کارفرما\nوبلاگ: افزودن و دسته‌بندی مطلب از پنل' },
      { id: 'maintenanceItems', label: 'فهرست خدمات نگهداری', help: 'چه کارهایی با چه تناوبی انجام می‌شود.', type: 'textarea', required: true, subtypes: ['maintenance', 'optimization'], placeholder: 'پشتیبان‌گیری هفتگی\nبه‌روزرسانی امنیتی ماهانه\nرفع اشکال حداکثر ۲ روز کاری' },
      { id: 'design', label: 'طراحی ظاهر', type: 'select', default: 'provider', options: [{ value: 'provider', label: 'طراحی با ارائه‌دهنده است' }, { value: 'client', label: 'طرح آماده را کارفرما می‌دهد' }, { value: 'template', label: 'بر پایه قالب آماده با شخصی‌سازی' }] },
      { id: 'content', label: 'ورود محتوا', type: 'select', default: 'client', options: [{ value: 'client', label: 'کارفرما محتوا را وارد می‌کند' }, { value: 'provider', label: 'ارائه‌دهنده محتوای تحویلی کارفرما را وارد می‌کند' }] },
      { id: 'hosting', label: 'دامنه و میزبانی (هاست)', type: 'select', default: 'client', options: [{ value: 'client', label: 'کارفرما به نام خود تهیه و پرداخت می‌کند' }, { value: 'provider_for_client', label: 'ارائه‌دهنده به نام کارفرما و با هزینه کارفرما تهیه می‌کند' }] },
      { id: 'responsive', label: 'سازگار با موبایل و تبلت', type: 'boolean', default: true },
      { id: 'browsers', label: 'مرورگرهای پشتیبانی‌شده', type: 'text', default: 'دو نسخه آخر Chrome، Firefox، Safari و Edge' },
      { id: 'warrantyDays', label: 'دوره رفع رایگان اشکالات پس از تحویل', help: 'اشکال یعنی کارنکردن امکانات توافق‌شده؛ درخواست امکان جدید اشکال نیست.', type: 'number', min: 0, max: 365, default: 30, unit: 'روز' },
      { id: 'support', label: 'پشتیبانی و نگهداری پس از دوره رفع اشکال', type: 'select', default: 'none', options: [{ value: 'none', label: 'جزو این قرارداد نیست' }, { value: 'included', label: 'برای مدت مشخص جزو مبلغ قرارداد است' }] },
      { id: 'supportMonths', label: 'مدت پشتیبانی', type: 'number', min: 1, max: 36, default: 3, unit: 'ماه', showIf: (f) => f.support === 'included' },
      { id: 'thirdParty', label: 'قالب‌ها، افزونه‌ها و سرویس‌های پولی', type: 'textarea', placeholder: 'نام هر مورد و اینکه هزینه مجوز آن با کیست' },
    ],
    specificTitle: 'تعهدات ویژه طراحی و توسعه وب',
    specific: (f, st) => {
      const out: string[] = [];
      if (['website', 'landing', 'shop', 'fullstack', 'cms', 'frontend', 'backend', 'module'].includes(st)) {
        out.push('امکانات و صفحات خارج از فهرست ماده موضوع قرارداد، خارج از محدوده‌اند. پذیرش هر امکان بر اساس معیار ذکرشده برای همان امکان سنجیده می‌شود.');
      }
      if (['website', 'landing', 'shop', 'fullstack', 'cms', 'frontend', 'backend', 'module', 'optimization'].includes(st)) {
        out.push(
          f.hosting === 'client'
            ? 'تهیه، تمدید و پرداخت هزینه دامنه و میزبانی بر عهده کارفرماست و این دارایی‌ها به نام کارفرما ثبت می‌شوند. اختلال، تعلیق یا محدودیت سرویس میزبان، خارج از تعهد ارائه‌دهنده است.'
            : 'ارائه‌دهنده دامنه و میزبانی را به نام کارفرما و با هزینه کارفرما تهیه می‌کند و همه دسترسی‌های مالکانه آن را هنگام تحویل به کارفرما می‌سپارد. اختلال یا تعلیق سرویس میزبان، خارج از تعهد ارائه‌دهنده است.',
        );
      }
      if (st !== 'maintenance' && st !== 'optimization') {
        out.push(`ارائه‌دهنده به مدت ${f.warrantyDays ?? 30} روز از تاریخ تحویل نهایی، اشکالات مربوط به کارکرد امکانات توافق‌شده را بدون هزینه رفع می‌کند. تغییرات ناشی از دخالت اشخاص دیگر، به‌روزرسانی افزونه‌ها یا میزبان توسط دیگران، یا درخواست امکان جدید، مشمول این تعهد نیست.`);
        out.push(
          f.support === 'included'
            ? `پشتیبانی پس از دوره رفع اشکال به مدت ${f.supportMonths ?? 3} ماه جزو مبلغ قرارداد است و شامل رفع اشکال، به‌روزرسانی‌های امنیتی ضروری و پاسخ‌گویی در روزهای کاری است؛ توسعه امکانات جدید شامل آن نمی‌شود.`
            : 'پشتیبانی، نگهداری و به‌روزرسانی پس از پایان دوره رفع اشکال، جزو این قرارداد نیست و در صورت نیاز با قرارداد جداگانه انجام می‌شود.',
        );
      }
      if (st === 'maintenance' || st === 'optimization') {
        out.push('خدمات نگهداری و بهینه‌سازی محدود به فهرست ماده موضوع قرارداد است. هر درخواست خارج از آن، پس از توافق طرفین به‌صورت نسخه جدید یا الحاقیه انجام می‌شود.');
        out.push('در دوره قرارداد، تغییرات عمده در محصول (تغییر میزبان، ارتقای نسخه اصلی، نصب افزونه توسط دیگران) پیش از اعمال به ارائه‌دهنده اطلاع داده می‌شود؛ در غیر این صورت مسئولیت کارکرد پس از آن تغییر با کارفرماست.');
      }
      out.push('ارائه‌دهنده در طراحی و پیاده‌سازی، اصول متعارف امنیت (مانند به‌روز بودن اجزا در زمان تحویل و نگه‌داری امن رمزها) را رعایت می‌کند؛ با این حال هیچ سامانه‌ای مصون مطلق از حمله نیست و ارائه‌دهنده مسئول حملات یا خسارات ناشی از عوامل خارج از کنترل خود پس از تحویل نیست.');
      out.push('کارفرما مسئول تهیه پشتیبان دوره‌ای از اطلاعات پس از تحویل است، مگر آنکه پشتیبان‌گیری صریحاً جزو خدمات پشتیبانی آمده باشد. ارائه‌دهنده هنگام تحویل، همه دسترسی‌های مدیریتی را به کارفرما می‌سپارد و پس از تحویل، دسترسی خود را حذف یا به درخواست کارفرما محدود می‌کند.');
      return out;
    },
  },
  // =========================================================================
  {
    id: 'software',
    title: 'برنامه‌نویسی و توسعه نرم‌افزار',
    short: 'نرم‌افزار',
    description: 'ساخت نرم‌افزار تحت وب، اپلیکیشن موبایل، دسکتاپ، سامانه اختصاصی و سرویس‌های نرم‌افزاری.',
    examples: 'نرم‌افزار تحت وب، اپلیکیشن موبایل، سامانه اختصاصی، API، ارتقا و نگهداری نرم‌افزار',
    icon: 'Cpu',
    law: 'software',
    subtypes: [
      { id: 'web_app', title: 'نرم‌افزار تحت وب', description: 'سامانه وب‌محور با کاربران و نقش‌های مشخص.', deliverables: ['website_live', 'source_code', 'tech_docs', 'credentials'] },
      { id: 'mobile_app', title: 'اپلیکیشن موبایل', description: 'اپلیکیشن iOS/Android با بیلد قابل نصب.', deliverables: ['app_builds', 'source_code', 'tech_docs', 'credentials'] },
      { id: 'desktop_app', title: 'نرم‌افزار دسکتاپ', description: 'برنامه ویندوز، مک یا لینوکس با نصب‌کننده.', deliverables: ['app_builds', 'source_code', 'tech_docs'] },
      { id: 'custom_system', title: 'سامانه اختصاصی', description: 'سامانه چندبخشی سفارشی برای کسب‌وکار کارفرما.', deliverables: ['website_live', 'source_code', 'tech_docs', 'credentials', 'training'] },
      { id: 'api_service', title: 'API و سرویس نرم‌افزاری', description: 'سرویس برنامه‌نویسی‌پذیر با مستندات.', deliverables: ['api_docs', 'source_code', 'tech_docs'] },
      { id: 'new_feature', title: 'توسعه قابلیت جدید', description: 'افزودن قابلیت مشخص به نرم‌افزار موجود کارفرما.', deliverables: ['source_code', 'tech_docs'] },
      { id: 'software_maintenance', title: 'اصلاح، ارتقا و نگهداری نرم‌افزار', description: 'رفع اشکال، ارتقا و نگهداری دوره‌ای محصول موجود.', deliverables: ['maintenance_log', 'source_code', 'tech_docs'] },
    ],
    deliverables: ['website_live', 'app_builds', 'source_code', 'tech_docs', 'api_docs', 'admin_guide', 'credentials', 'training', 'maintenance_log', 'third_party_list'],
    defaults: { durationDays: 60, rounds: 2, rights: 'transfer', milestones: [{ title: 'تأیید مستندات قابلیت‌ها', dayOffset: 10 }, { title: 'نسخه آزمایشی', dayOffset: 40 }, { title: 'تحویل و استقرار', dayOffset: 60 }] },
    fields: [
      { id: 'project', label: 'نام نرم‌افزار یا سامانه', type: 'text', required: true },
      { id: 'swPlatforms', label: 'بسترهای هدف', type: 'multiselect', required: true, options: [{ value: 'web', label: 'تحت وب' }, { value: 'ios', label: 'iOS' }, { value: 'android', label: 'Android' }, { value: 'windows', label: 'ویندوز' }, { value: 'mac', label: 'مک' }, { value: 'linux', label: 'لینوکس' }], default: ['web'] },
      { id: 'techStack', label: 'فناوری‌های اصلی', type: 'text', required: true, placeholder: 'مثلاً React، Node.js، PostgreSQL' },
      { id: 'modulesSpec', label: 'قابلیت‌ها و معیار پذیرش', help: 'هر قابلیت را در یک خط با معیار قابل سنجش بنویسید؛ این فهرست مبنای پذیرش است.', type: 'textarea', required: true, placeholder: 'ثبت‌نام و ورود: با ایمیل و رمز، بازیابی رمز کار می‌کند\nپنل مدیریت: افزودن کاربر و تعیین نقش از پنل' },
      { id: 'userRoles', label: 'نقش‌های کاربری', type: 'textarea', placeholder: 'مدیر: همه دسترسی‌ها\nکارمند: فقط ثبت سفارش' },
      { id: 'integrations', label: 'اتصال به سرویس‌های خارجی', type: 'textarea', placeholder: 'مثلاً درگاه پرداخت، پیامک، سرویس نقشه — و اینکه حساب و هزینه آن با کیست' },
      { id: 'deployment', label: 'استقرار و زیرساخت', type: 'select', default: 'client', options: [{ value: 'client', label: 'روی سرور و حساب کارفرما؛ هزینه زیرساخت با کارفرما' }, { value: 'provider_for_client', label: 'ارائه‌دهنده استقرار می‌کند؛ زیرساخت به نام کارفرما و با هزینه او' }] },
      { id: 'dataBackup', label: 'پشتیبان‌گیری داده‌ها', type: 'select', default: 'client', options: [{ value: 'client', label: 'مسئولیت پشتیبان‌گیری با کارفرماست' }, { value: 'provider', label: 'پشتیبان‌گیری دوره‌ای جزو خدمات است (تناوب در شرح)' }] },
      { id: 'testScope', label: 'دامنه آزمون و تحویل', help: 'آزمون در چه حدی انجام می‌شود؛ مثلاً سناریوهای اصلی روی مرورگرهای رایج.', type: 'textarea', placeholder: 'آزمون سناریوهای اصلی روی Chrome و Firefox؛ بار سنگین جزو تعهد نیست' },
      { id: 'warrantyDays', label: 'دوره رفع رایگان اشکالات پس از تحویل', type: 'number', min: 0, max: 365, default: 30, unit: 'روز' },
      { id: 'support', label: 'پشتیبانی پس از دوره رفع اشکال', type: 'select', default: 'none', options: [{ value: 'none', label: 'جزو این قرارداد نیست' }, { value: 'included', label: 'برای مدت مشخص جزو مبلغ قرارداد است' }] },
      { id: 'supportMonths', label: 'مدت پشتیبانی', type: 'number', min: 1, max: 36, default: 3, unit: 'ماه', showIf: (f) => f.support === 'included' },
      { id: 'thirdParty', label: 'کتابخانه‌ها و سرویس‌های شخص ثالث', type: 'textarea', placeholder: 'نام هر مورد و اینکه هزینه مجوز آن با کیست' },
    ],
    specificTitle: 'تعهدات ویژه توسعه نرم‌افزار',
    specific: (f) => [
      'محدوده کار همان قابلیت‌های ماده موضوع قرارداد است و پذیرش هر قابلیت بر اساس معیار ذکرشده برای همان قابلیت سنجیده می‌شود. درخواست قابلیت جدید پس از تأیید این فهرست، مستلزم توافق جداگانه است.',
      `ارائه‌دهنده به مدت ${f.warrantyDays ?? 30} روز از تاریخ تحویل نهایی، اشکالات مربوط به کارکرد قابلیت‌های توافق‌شده را بدون هزینه رفع می‌کند. اشکال ناشی از تغییر زیرساخت، دستکاری کد توسط دیگران یا داده نامعتبر ورودی کارفرما، مشمول این تعهد نیست.`,
      'کارایی زیر بار سنگین، نرخ دسترسی پایدار سرویس و امنیت در برابر حملات هدفمند، فقط در صورت ذکر صریح در قرارداد تعهد است. ارائه‌دهنده اصول متعارف امنیت را رعایت می‌کند اما هیچ سامانه‌ای مصون مطلق از حمله نیست.',
      f.dataBackup === 'provider'
        ? 'پشتیبان‌گیری دوره‌ای جزو خدمات است و تناوب و محل نگهداری پشتیبان در شرح خدمات آمده است؛ مسئولیت یکپارچگی داده ورودی با کارفرماست.'
        : 'مسئولیت تهیه پشتیبان دوره‌ای از داده‌ها پس از تحویل با کارفرماست. ارائه‌دهنده روش پیشنهادی پشتیبان‌گیری را در مستندات توضیح می‌دهد.',
      'مجوز استفاده از کتابخانه‌ها، افزونه‌ها و سرویس‌های شخص ثالث تابع مجوز سازنده آن‌هاست؛ هزینه و تمدید آن‌ها طبق ماده موضوع و توضیحات همین قرارداد بر عهده کارفرماست.',
      f.deployment === 'client'
        ? 'استقرار روی زیرساخت معرفی‌شده کارفرما انجام می‌شود؛ هزینه و نگهداری زیرساخت با کارفرماست و اختلال آن خارج از تعهد ارائه‌دهنده است.'
        : 'ارائه‌دهنده استقرار را انجام می‌دهد؛ زیرساخت به نام کارفرما ثبت می‌شود و همه دسترسی‌های مالکانه هنگام تحویل به او سپرده می‌شود.',
    ],
  },
  // =========================================================================
  {
    id: 'motion',
    title: 'موشن‌گرافیک، انیمیشن و ویدئو',
    short: 'موشن',
    description: 'موشن‌گرافیک، تیزر، انیمیشن دوبعدی و سه‌بعدی، لوگوی متحرک و تدوین ویدئو.',
    examples: 'موشن‌گرافیک تبلیغاتی، تیزر، انیمیشن دوبعدی، لوگوموشن، تدوین ویدئو',
    icon: 'Clapperboard',
    law: 'literary',
    subtypes: [
      { id: 'motion', title: 'موشن‌گرافیک', description: 'ویدئوی متحرک‌سازی‌شده با سناریو و گفتار.', deliverables: ['script', 'storyboard', 'video_master'] },
      { id: 'teaser', title: 'تیزر موشن‌گرافیک', description: 'تیزر کوتاه تبلیغاتی برای کمپین یا معرفی.', deliverables: ['script', 'storyboard', 'video_master'] },
      { id: 'animation_2d', title: 'انیمیشن دوبعدی', description: 'انیمیشن دوبعدی سفارشی با کاراکتر یا بدون کاراکتر.', deliverables: ['storyboard', 'video_master', 'source_files'] },
      { id: 'animation_3d', title: 'انیمیشن سه‌بعدی', description: 'مدل‌سازی و انیمیشن سه‌بعدی در محدوده توافق‌شده.', deliverables: ['storyboard', 'video_master', 'source_files'] },
      { id: 'logo_animation', title: 'انیمیشن لوگو', description: 'متحرک‌سازی لوگوی موجود برای ویدئو و وب.', deliverables: ['animated_logo'] },
      { id: 'video_editing', title: 'تدوین ویدئو', description: 'تدوین متریال خام کارفرما به نسخه نهایی.', deliverables: ['video_master', 'video_ratios', 'subtitles'] },
      { id: 'video_optimization', title: 'اصلاح و بهینه‌سازی ویدئو', description: 'بهبود کیفیت، رنگ، صدا و فرمت ویدئوی موجود.', deliverables: ['video_optimized'] },
      { id: 'other_motion', title: 'سایر خدمات متحرک و ویدئویی', description: 'خدمت مرتبط دیگر با شرح دقیق.', deliverables: ['video_master', 'source_files'] },
    ],
    deliverables: ['script', 'storyboard', 'video_master', 'video_ratios', 'video_cutdowns', 'animated_logo', 'video_optimized', 'subtitles', 'source_files', 'third_party_list'],
    defaults: { durationDays: 25, rounds: 2, rights: 'transfer', milestones: [{ title: 'تأیید سناریو', dayOffset: 5 }, { title: 'تأیید استوری‌بورد', dayOffset: 12 }, { title: 'تحویل نهایی', dayOffset: 25 }] },
    fields: [
      { id: 'brand', label: 'نام برند یا پروژه', type: 'text', required: true },
      { id: 'duration', label: 'مدت ویدئوی اصلی', type: 'number', min: 1, max: 3600, default: 60, unit: 'ثانیه', required: true },
      { id: 'ratios', label: 'نسبت تصویر', type: 'multiselect', default: ['16:9'], options: VIDEO_RATIOS },
      { id: 'resolution', label: 'کیفیت خروجی', type: 'select', default: '1080', options: [{ value: '1080', label: 'Full HD (1080p)' }, { value: '4k', label: '4K' }] },
      { id: 'fps', label: 'نرخ فریم', help: 'اگر نمی‌دانید، پیش‌فرض را نگه دارید.', type: 'select', default: '25', options: [{ value: '25', label: '۲۵ فریم' }, { value: '30', label: '۳۰ فریم' }, { value: '60', label: '۶۰ فریم' }] },
      { id: 'script', label: 'سناریو و متن', type: 'select', default: 'provider', options: [{ value: 'provider', label: 'نوشتن سناریو با ارائه‌دهنده است' }, { value: 'client', label: 'سناریو را کارفرما می‌دهد' }] },
      { id: 'voice', label: 'گفتار (صداگذاری)', type: 'select', default: 'none', options: [{ value: 'none', label: 'ندارد' }, { value: 'client', label: 'فایل صدا را کارفرما می‌دهد' }, { value: 'provider_included', label: 'ارائه‌دهنده تهیه می‌کند؛ هزینه در مبلغ قرارداد' }, { value: 'provider_extra', label: 'ارائه‌دهنده هماهنگ می‌کند؛ هزینه گوینده جدا با کارفرما' }] },
      { id: 'music', label: 'موسیقی', type: 'select', default: 'licensed', options: [{ value: 'none', label: 'ندارد' }, { value: 'licensed', label: 'موسیقی دارای مجوز استفاده که ارائه‌دهنده تهیه می‌کند' }, { value: 'client', label: 'موسیقی را کارفرما با مجوز لازم می‌دهد' }] },
      { id: 'subs', label: 'زیرنویس', type: 'select', default: 'none', options: [{ value: 'none', label: 'ندارد' }, { value: 'fa', label: 'فارسی' }, { value: 'fa_en', label: 'فارسی و انگلیسی' }] },
      { id: 'cutdowns', label: 'تعداد نسخه کوتاه‌شده', type: 'number', min: 0, max: 20, default: 0, unit: 'نسخه' },
      { id: 'footage', label: 'متریال خام', type: 'select', default: 'client', subtypes: ['video_editing', 'video_optimization', 'teaser'], options: [{ value: 'client', label: 'فایل‌های خام را کارفرما می‌دهد' }, { value: 'mixed', label: 'بخشی از کارفرما و بخشی از آرشیو ارائه‌دهنده (در شرح)' }] },
      { id: 'modeling', label: 'مدل‌سازی سه‌بعدی', type: 'select', default: 'provider', subtypes: ['animation_3d'], options: [{ value: 'provider', label: 'مدل‌سازی با ارائه‌دهنده است' }, { value: 'client', label: 'مدل‌های آماده را کارفرما می‌دهد' }] },
    ],
    specificTitle: 'تعهدات ویژه موشن‌گرافیک و ویدئو',
    specific: (f, st) => {
      const out = [
        'کار به ترتیب مراحل سناریو، استوری‌بورد و متحرک‌سازی انجام می‌شود و هر مرحله پس از تأیید کارفرما به مرحله بعد می‌رود. تغییر در سناریو یا استوری‌بورد پس از تأیید و شروع متحرک‌سازی، تغییر خارج از محدوده محسوب می‌شود.',
      ];
      if (f.music === 'licensed') out.push('ارائه‌دهنده برای موسیقی و جلوه‌های صوتی، منابع دارای مجوز استفاده متناسب با کاربرد توافق‌شده تهیه می‌کند و نام منبع و نوع مجوز را به کارفرما اعلام می‌کند. استفاده خارج از حدود آن مجوز، بر عهده کارفرماست.');
      if (f.music === 'client' || f.voice === 'client' || f.footage === 'client') out.push('مسئولیت داشتن مجوز قانونی برای فایل‌های صدا، موسیقی، تصاویر یا متریال خامی که کارفرما می‌دهد بر عهده کارفرماست.');
      if (f.voice === 'provider_extra') out.push('هزینه گوینده جدا از مبلغ این قرارداد است و پیش از ضبط، با تأیید کارفرما و مستقیماً توسط او پرداخت می‌شود. ضبط مجدد گفتار به دلیل تغییر متن پس از تأیید، هزینه جداگانه دارد.');
      if (st === 'animation_3d' && f.modeling === 'client') out.push('مدل‌های سه‌بعدی تحویلی کارفرما باید سالم و قابل استفاده باشند؛ بازسازی مدل‌های معیوب در صورت امکان با توافق جداگانه انجام می‌شود.');
      if (st === 'video_optimization') out.push('بهینه‌سازی تا حد امکان فنی متریال موجود انجام می‌شود؛ بازیابی کیفیت از دست‌رفته یا تغییر اساسی محتوا جزو این خدمت نیست.');
      return out;
    },
  },
];

export const familyById = (id: string) => FAMILIES.find((f) => f.id === id);

export function subtypeOf(family: FamilyDef, id: string) {
  return family.subtypes.find((s) => s.id === id) ?? family.subtypes[0];
}

/** All subtypes flattened — used by the service picker and landing page. */
export function allSubtypes(): { family: FamilyDef; subtype: SubtypeDef }[] {
  const out: { family: FamilyDef; subtype: SubtypeDef }[] = [];
  for (const f of FAMILIES) for (const s of f.subtypes) out.push({ family: f, subtype: s });
  return out;
}

export function visibleFields(family: FamilyDef, subtype: string, values: Record<string, FieldValue>) {
  return family.fields.filter((f) => (!f.subtypes || f.subtypes.includes(subtype)) && (!f.showIf || f.showIf(values)));
}
