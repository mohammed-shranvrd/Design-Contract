import type { FamilyId, RightsModel } from '../contract/model';

/**
 * Service families. Each family shares the contract core (parties, payment,
 * timeline, rights, termination…) and adds its own fields, deliverables and
 * clauses. Adding a service = adding a subtype or a family entry here; no other
 * part of the system needs rewriting. Contracts snapshot the rendered text, so
 * later catalog changes never alter sent or agreed versions.
 *
 * Grouping decision (example from the brief): poster and banner are NOT separate
 * contract types — they share process, risks and rights; they are deliverable
 * items inside the "print & advertising" subtype with their own size/qty specs.
 * Web development is a separate family from UI design because software is
 * governed by a different law (قانون حمایت از حقوق پدیدآورندگان نرم‌افزارهای
 * رایانه‌ای) and carries hosting, warranty, code and support obligations.
 */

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

export const FAMILIES: FamilyDef[] = [
  // =========================================================================
  {
    id: 'graphic',
    title: 'طراحی گرافیک و هویت بصری',
    short: 'گرافیک و هویت',
    description: 'لوگو، هویت بصری، اقلام چاپی و تبلیغاتی، بسته‌بندی، تصویرسازی و طراحی فونت.',
    examples: 'لوگو، ست اداری، پوستر، بنر، بروشور، کاتالوگ، بسته‌بندی، تصویرسازی، فونت',
    law: 'literary',
    subtypes: [
      { id: 'logo', title: 'طراحی لوگو', description: 'طراحی نشانه و نوشته‌ی برند با نسخه‌های کاربردی.', deliverables: ['logo_master', 'logo_variants', 'logo_mono', 'png_transparent', 'vector_files', 'logo_usage'] },
      { id: 'identity', title: 'هویت بصری', description: 'لوگو به همراه رنگ، تایپوگرافی، اقلام هویتی و راهنمای برند.', deliverables: ['logo_master', 'logo_variants', 'logo_mono', 'vector_files', 'stationery', 'brand_guide'] },
      { id: 'print', title: 'اقلام چاپی و تبلیغاتی', description: 'پوستر، بنر، بروشور، کاتالوگ، تراکت و سایر اقلام؛ هر قلم با ابعاد و تعداد مشخص.', deliverables: ['poster', 'print_pdf', 'digital_pdf'] },
      { id: 'packaging', title: 'طراحی بسته‌بندی', description: 'طراحی گرافیک سطوح بسته‌بندی و در صورت توافق، قالب برش.', deliverables: ['packaging_design', 'print_pdf', 'mockups'] },
      { id: 'illustration', title: 'تصویرسازی', description: 'تصویرسازی سفارشی برای کتاب، تبلیغات، وب یا محصول.', deliverables: ['illustration_final'] },
      { id: 'typeface', title: 'طراحی فونت و تایپوگرافی', description: 'طراحی حروف یا فونت سفارشی برای برند.', deliverables: ['font_files', 'font_specimen'] },
    ],
    deliverables: ['logo_master', 'logo_variants', 'logo_mono', 'png_transparent', 'raster_images', 'vector_files', 'brand_guide', 'logo_usage', 'stationery', 'poster', 'banner', 'brochure', 'catalog', 'print_pdf', 'digital_pdf', 'packaging_design', 'dieline', 'mockups', 'illustration_final', 'font_files', 'font_specimen', 'social_templates', 'source_files', 'third_party_list'],
    defaults: { durationDays: 21, rounds: 2, rights: 'transfer', milestones: [{ title: 'ارائه طرح‌های اولیه', dayOffset: 7 }, { title: 'تحویل نهایی', dayOffset: 21 }] },
    fields: [
      { id: 'brand', label: 'نام برند یا کسب‌وکار', type: 'text', required: true, placeholder: 'مثلاً کافه نارنج' },
      { id: 'industry', label: 'حوزه فعالیت کارفرما', type: 'text', placeholder: 'مثلاً کافه و شیرینی' },
      { id: 'concepts', label: 'تعداد طرح‌های اولیه پیشنهادی', help: 'هر طرح اولیه یک ایده مستقل است؛ کارفرما یکی را برای ادامه انتخاب می‌کند.', type: 'number', min: 1, max: 10, default: 3, unit: 'طرح', subtypes: ['logo', 'identity', 'packaging', 'illustration'] },
      { id: 'logoType', label: 'نوع لوگو', type: 'multiselect', subtypes: ['logo', 'identity'], options: [{ value: 'wordmark', label: 'نوشتاری (لوگوتایپ)' }, { value: 'symbol', label: 'نشانه تصویری' }, { value: 'combo', label: 'ترکیب نشانه و نوشته' }, { value: 'monogram', label: 'حروف اختصاری (مونوگرام)' }], default: ['combo'] },
      { id: 'scripts', label: 'زبان نوشتار', type: 'multiselect', subtypes: ['logo', 'identity', 'typeface'], options: [{ value: 'fa', label: 'فارسی' }, { value: 'en', label: 'لاتین' }, { value: 'ar', label: 'عربی' }], default: ['fa'] },
      { id: 'identityItems', label: 'اقلام هویتی موردنظر', type: 'textarea', subtypes: ['identity'], placeholder: 'مثلاً کارت ویزیت، سربرگ، پاکت، مهر، قالب پست اینستاگرام' },
      { id: 'printSpecs', label: 'مشخصات اقلام چاپی', help: 'برای هر قلم: ابعاد، تعداد رو/صفحه و کاربرد. مثال: پوستر ۵۰×۷۰ سانتی‌متر، بنر ۳×۱ متر.', type: 'textarea', required: true, subtypes: ['print', 'packaging'] },
      { id: 'printing', label: 'مسئولیت چاپ', type: 'select', subtypes: ['print', 'packaging', 'identity'], default: 'client', options: [{ value: 'client', label: 'چاپ با کارفرماست؛ طراح فایل آماده چاپ تحویل می‌دهد' }, { value: 'supervise', label: 'طراح در هماهنگی با چاپخانه نظارت می‌کند (بدون مسئولیت کیفیت چاپ)' }] },
      { id: 'dieline', label: 'قالب برش بسته‌بندی', type: 'select', subtypes: ['packaging'], default: 'client', options: [{ value: 'client', label: 'کارفرما یا چاپخانه قالب را می‌دهد' }, { value: 'designer', label: 'طراحی قالب برش با طراح است' }] },
      { id: 'illustrationUse', label: 'کاربرد تصویرسازی', type: 'text', subtypes: ['illustration'], placeholder: 'مثلاً جلد کتاب کودک و صفحات داخلی' },
      { id: 'illustrationCount', label: 'تعداد تصویر', type: 'number', min: 1, max: 500, default: 1, unit: 'تصویر', subtypes: ['illustration'] },
      { id: 'weights', label: 'تعداد وزن فونت', type: 'number', min: 1, max: 20, default: 2, unit: 'وزن', subtypes: ['typeface'] },
      { id: 'glyphSet', label: 'گستره حروف', type: 'select', subtypes: ['typeface'], default: 'basic', options: [{ value: 'basic', label: 'حروف و اعداد پایه زبان‌های انتخاب‌شده' }, { value: 'extended', label: 'گسترده (علائم، اعداد جدولی، ...)' }] },
    ],
    specificTitle: 'تعهدات ویژه خدمات طراحی گرافیک',
    specific: (f, st) => {
      const out = [
        'طراح متعهد است اثر را به‌صورت اصیل و توسط خود یا تیم تحت مسئولیت خود پدید آورد و از کپی‌برداری از آثار دیگران خودداری کند. شباهت‌های ناشی از عناصر رایج و عمومی (مانند اشکال هندسی ساده یا حروف استاندارد) نقض این تعهد محسوب نمی‌شود.',
      ];
      if (st === 'logo' || st === 'identity') {
        out.push('بررسی امکان ثبت لوگو به‌عنوان علامت تجاری و انجام تشریفات ثبت آن، جزو تعهدات طراح نیست و بر عهده کارفرماست؛ مگر آنکه به‌صراحت در این قرارداد آمده باشد. طراح در حد اطلاع خود و پیش از تحویل، شباهت آشکار طرح با علائم شناخته‌شده را بررسی می‌کند.');
      }
      if (st === 'print' || st === 'packaging' || f.printing) {
        out.push('رنگ‌ها در نمایشگرها و در چاپ ممکن است متفاوت دیده شوند. پیش از چاپ انبوه، کارفرما مسئول دریافت و تأیید نمونه چاپی (نمونه رنگ) از چاپخانه است. کیفیت چاپ، کاغذ و برش بر عهده چاپخانه است و طراح مسئول خطاهای چاپی خارج از فایل تحویلی نیست.');
        out.push('کارفرما پیش از ارسال فایل به چاپ، متن، اعداد، اطلاعات تماس و مشخصات درج‌شده در طرح را بازبینی و تأیید می‌کند. پس از تأیید کارفرما، مسئولیت خطای محتوایی تأییدشده با طراح نیست.');
      }
      if (st === 'typeface') {
        out.push('مجوز استفاده از فونت (نوع کاربرد، تعداد دستگاه، استفاده در وب یا اپلیکیشن و امکان جاسازی در محصولات) مطابق ماده مالکیت فکری این قرارداد تعیین می‌شود و کارفرما بدون اجازه حق فروش یا توزیع فایل‌های فونت را ندارد.');
      }
      return out;
    },
  },
  // =========================================================================
  {
    id: 'content',
    title: 'تولید محتوای دیجیتال و شبکه‌های اجتماعی',
    short: 'محتوای دیجیتال',
    description: 'طراحی محتوای تصویری برای شبکه‌های اجتماعی، وب‌سایت و کانال‌ها؛ تکی یا پکیج دوره‌ای.',
    examples: 'پست، استوری، کاروسل، کاور، قالب، پکیج ماهانه',
    law: 'literary',
    subtypes: [
      { id: 'single', title: 'سفارش تکی یا مجموعه مشخص', description: 'تعداد مشخصی طرح برای یک کمپین یا نیاز مشخص.', deliverables: ['social_posts', 'social_stories'] },
      { id: 'package', title: 'پکیج دوره‌ای (ماهانه / هفتگی)', description: 'تعداد مشخصی خروجی در هر دوره، برای چند دوره متوالی.', deliverables: ['social_posts', 'social_stories', 'social_carousels'] },
    ],
    deliverables: ['social_posts', 'social_carousels', 'social_stories', 'social_covers', 'social_templates', 'captions', 'raster_images', 'source_files', 'third_party_list'],
    defaults: { durationDays: 30, rounds: 1, rights: 'transfer', milestones: [] },
    fields: [
      { id: 'brand', label: 'نام برند یا صفحه', type: 'text', required: true },
      { id: 'platforms', label: 'پلتفرم‌ها', type: 'multiselect', required: true, options: PLATFORMS, default: ['instagram'] },
      { id: 'periodUnit', label: 'طول هر دوره', type: 'select', subtypes: ['package'], default: 'month', options: [{ value: 'month', label: 'ماهانه' }, { value: 'week', label: 'هفتگی' }] },
      { id: 'periods', label: 'تعداد دوره‌ها', type: 'number', subtypes: ['package'], min: 1, max: 24, default: 3, unit: 'دوره' },
      { id: 'postsPer', label: 'تعداد پست', help: 'در پکیج دوره‌ای، تعداد در هر دوره.', type: 'number', min: 0, max: 500, default: 8, unit: 'عدد' },
      { id: 'storiesPer', label: 'تعداد استوری', type: 'number', min: 0, max: 500, default: 8, unit: 'عدد' },
      { id: 'carouselsPer', label: 'تعداد پست چنداسلایدی', type: 'number', min: 0, max: 200, default: 0, unit: 'عدد' },
      { id: 'slidesMax', label: 'حداکثر اسلاید در هر پست چنداسلایدی', type: 'number', min: 2, max: 20, default: 5, unit: 'اسلاید', showIf: (f) => Number(f.carouselsPer) > 0 },
      { id: 'copy', label: 'متن و محتوای نوشتاری', type: 'select', default: 'client', options: [{ value: 'client', label: 'متن‌ها را کارفرما می‌دهد؛ تعهد طراح فقط طراحی بصری است' }, { value: 'on_image', label: 'طراح متن روی تصویر را بر اساس اطلاعات کارفرما می‌نویسد' }, { value: 'captions', label: 'طراح متن روی تصویر و کپشن را می‌نویسد' }] },
      { id: 'publishing', label: 'انتشار در صفحه', type: 'select', default: 'no', options: [{ value: 'no', label: 'جزو تعهد نیست؛ کارفرما منتشر می‌کند' }, { value: 'yes', label: 'طراح طبق تقویم انتشار، با دسترسی محدود منتشر می‌کند' }] },
      { id: 'schedule', label: 'تقویم تحویل', type: 'textarea', placeholder: 'مثلاً تحویل هر هفته روز شنبه برای محتوای همان هفته', default: '' },
      { id: 'unused', label: 'اقلام استفاده‌نشده در پایان دوره', type: 'select', subtypes: ['package'], default: 'carry_once', options: [{ value: 'expire', label: 'منقضی می‌شود' }, { value: 'carry_once', label: 'فقط یک دوره به دوره بعد منتقل می‌شود' }] },
    ],
    specificTitle: 'تعهدات ویژه تولید محتوای دیجیتال',
    specific: (f, st) => {
      const out = [
        'صحت اطلاعات، ادعاهای تبلیغاتی، قیمت‌ها و انطباق محتوای ارائه‌شده توسط کارفرما با قوانین و مقررات (از جمله مقررات تبلیغات و حقوق مصرف‌کننده) بر عهده کارفرماست. طراح می‌تواند از اجرای محتوایی که به‌وضوح خلاف قانون یا حقوق دیگران است خودداری کند.',
        'تغییر قوانین، الگوریتم یا ابعاد پلتفرم‌ها خارج از اختیار طراح است. طراح نتیجه‌ای مانند میزان بازدید، دنبال‌کننده یا فروش را تضمین نمی‌کند، مگر آنکه به‌صراحت در این قرارداد تعهد شده باشد.',
        'کارفرما مواد لازم هر دوره (متن، تصاویر محصول، مناسبت‌ها) را دست‌کم سه روز کاری پیش از موعد تحویل در اختیار طراح قرار می‌دهد. تأخیر کارفرما در ارسال مواد، به همان اندازه موعد تحویل را به تعویق می‌اندازد.',
      ];
      if (st === 'package') {
        out.push(
          f.unused === 'expire'
            ? 'اقلامی که به سبب عدم ارسال مواد یا درخواست کارفرما در یک دوره استفاده نشوند، در پایان همان دوره منقضی می‌شوند و از مبلغ دوره کسر نمی‌گردند.'
            : 'اقلامی که در یک دوره به سبب عدم ارسال مواد یا درخواست کارفرما استفاده نشوند، فقط یک بار به دوره بعد منتقل می‌شوند و پس از آن منقضی می‌گردند.',
        );
        out.push('افزایش یا کاهش تعداد یا نوع اقلام هر دوره، فقط با توافق کتبی دو طرف (ثبت نسخه جدید یا الحاقیه) و از دوره بعد اعمال می‌شود و مبلغ به نسبت تغییر تعداد، اصلاح می‌گردد.');
      }
      if (f.publishing === 'yes') {
        out.push('در صورت انتشار توسط طراح، کارفرما فقط دسترسی محدود و لازم را به طراح می‌دهد. طراح از دسترسی‌ها صرفاً برای انتشار محتوای تأییدشده استفاده می‌کند و پس از پایان قرارداد، کارفرما دسترسی را لغو می‌کند.');
      }
      return out;
    },
  },
  // =========================================================================
  {
    id: 'uiux',
    title: 'طراحی تجربه و رابط کاربری (UI/UX)',
    short: 'رابط کاربری',
    description: 'طراحی رابط و تجربه کاربری وب‌سایت و اپلیکیشن، پروتوتایپ و سیستم طراحی؛ بدون برنامه‌نویسی.',
    examples: 'طراحی اپلیکیشن، طراحی صفحات وب، بازطراحی، پروتوتایپ، دیزاین سیستم',
    law: 'literary',
    subtypes: [
      { id: 'app', title: 'طراحی اپلیکیشن موبایل', description: 'طراحی صفحات و جریان‌های اپلیکیشن.', deliverables: ['wireframes', 'ui_screens', 'prototype', 'ui_assets', 'handoff'] },
      { id: 'web', title: 'طراحی وب‌سایت یا وب‌اپلیکیشن', description: 'طراحی صفحات وب در اندازه‌های دسکتاپ و موبایل.', deliverables: ['wireframes', 'ui_screens', 'prototype', 'ui_assets', 'handoff'] },
      { id: 'redesign', title: 'بازطراحی محصول موجود', description: 'بهبود تجربه و ظاهر یک محصول فعلی.', deliverables: ['ux_research', 'ui_screens', 'prototype', 'handoff'] },
      { id: 'design_system', title: 'سیستم طراحی و کتابخانه کامپوننت', description: 'مجموعه اجزای قابل استفاده مجدد برای تیم محصول.', deliverables: ['design_system', 'handoff'] },
    ],
    deliverables: ['ux_research', 'wireframes', 'ui_screens', 'prototype', 'design_system', 'ui_assets', 'handoff', 'source_files', 'third_party_list'],
    defaults: { durationDays: 30, rounds: 2, rights: 'transfer', milestones: [{ title: 'تأیید وایرفریم و جریان‌ها', dayOffset: 10 }, { title: 'تأیید طرح نهایی', dayOffset: 25 }, { title: 'تحویل به برنامه‌نویس', dayOffset: 30 }] },
    fields: [
      { id: 'product', label: 'نام محصول', type: 'text', required: true },
      { id: 'platforms', label: 'بستر‌ها', type: 'multiselect', required: true, options: [{ value: 'ios', label: 'iOS' }, { value: 'android', label: 'Android' }, { value: 'desktop', label: 'وب دسکتاپ' }, { value: 'mobile_web', label: 'وب موبایل' }], default: ['mobile_web', 'desktop'] },
      { id: 'screens', label: 'تعداد صفحات منحصربه‌فرد', help: 'صفحات تکراری با محتوای متفاوت (مثلاً صفحه هر محصول) یک صفحه حساب می‌شوند.', type: 'number', min: 1, max: 500, default: 12, unit: 'صفحه', required: true },
      { id: 'flows', label: 'جریان‌های اصلی کاربر', type: 'textarea', placeholder: 'مثلاً ثبت‌نام، جست‌وجو، خرید، پیگیری سفارش', required: true },
      { id: 'research', label: 'شامل پژوهش و تحلیل کاربر', type: 'boolean', default: false },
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
    title: 'طراحی و توسعه وب و نرم‌افزار',
    short: 'توسعه وب',
    description: 'ساخت وب‌سایت، فروشگاه اینترنتی، وب‌اپلیکیشن یا پیاده‌سازی قابلیت مشخص با دامنه کار قابل سنجش.',
    examples: 'سایت شرکتی، فروشگاه، پنل مدیریت، توسعه قابلیت، وردپرس',
    law: 'software',
    subtypes: [
      { id: 'site', title: 'وب‌سایت معرفی و شرکتی', description: 'صفحات معرفی، خدمات، وبلاگ و تماس.', deliverables: ['website_live', 'source_code', 'admin_guide', 'credentials'] },
      { id: 'shop', title: 'فروشگاه اینترنتی', description: 'نمایش محصولات، سبد خرید و اتصال به درگاه پرداخت کارفرما.', deliverables: ['website_live', 'source_code', 'admin_guide', 'credentials', 'training'] },
      { id: 'webapp', title: 'وب‌اپلیکیشن یا پنل اختصاصی', description: 'نرم‌افزار تحت وب با قابلیت‌های سفارشی.', deliverables: ['website_live', 'source_code', 'tech_docs', 'credentials'] },
      { id: 'feature', title: 'توسعه قابلیت در محصول موجود', description: 'پیاده‌سازی یا اصلاح بخش مشخصی از یک محصول.', deliverables: ['source_code', 'tech_docs'] },
    ],
    deliverables: ['website_live', 'source_code', 'tech_docs', 'admin_guide', 'credentials', 'training', 'ui_screens', 'third_party_list'],
    defaults: { durationDays: 45, rounds: 2, rights: 'transfer', milestones: [{ title: 'تأیید طرح صفحات', dayOffset: 14 }, { title: 'نسخه آزمایشی برای بررسی', dayOffset: 35 }, { title: 'راه‌اندازی نهایی', dayOffset: 45 }] },
    fields: [
      { id: 'project', label: 'نام وب‌سایت یا محصول', type: 'text', required: true },
      { id: 'platform', label: 'بستر فنی', type: 'select', default: 'wordpress', options: [{ value: 'wordpress', label: 'وردپرس' }, { value: 'custom', label: 'برنامه‌نویسی اختصاصی' }, { value: 'other', label: 'سایر' }] },
      { id: 'platformDetail', label: 'جزئیات فناوری', type: 'text', placeholder: 'مثلاً React و Node.js یا قالب و افزونه‌های مشخص', showIf: (f) => f.platform !== 'wordpress' },
      { id: 'pages', label: 'فهرست صفحات', help: 'هر صفحه را در یک خط بنویسید. صفحات خارج از این فهرست خارج از محدوده‌اند.', type: 'textarea', required: true, placeholder: 'صفحه اصلی\nدرباره ما\nخدمات\nتماس با ما' },
      { id: 'features', label: 'امکانات و معیار پذیرش هر امکان', help: 'هر امکان را در یک خط و با معیار قابل سنجش بنویسید؛ عبارت‌هایی مثل «سایت کامل» کافی نیست.', type: 'textarea', required: true, placeholder: 'فرم تماس: ارسال پیام به ایمیل کارفرما\nوبلاگ: افزودن و دسته‌بندی مطلب از پنل' },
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
    specific: (f) => {
      const out = [
        'امکانات و صفحات خارج از فهرست ماده موضوع قرارداد، خارج از محدوده‌اند. پذیرش هر امکان بر اساس معیار ذکرشده برای همان امکان سنجیده می‌شود.',
        f.hosting === 'client'
          ? 'تهیه، تمدید و پرداخت هزینه دامنه و میزبانی بر عهده کارفرماست و این دارایی‌ها به نام کارفرما ثبت می‌شوند. اختلال، تعلیق یا محدودیت سرویس میزبان، خارج از تعهد ارائه‌دهنده است.'
          : 'ارائه‌دهنده دامنه و میزبانی را به نام کارفرما و با هزینه کارفرما تهیه می‌کند و همه دسترسی‌های مالکانه آن را هنگام تحویل به کارفرما می‌سپارد. اختلال یا تعلیق سرویس میزبان، خارج از تعهد ارائه‌دهنده است.',
        `ارائه‌دهنده به مدت ${f.warrantyDays ?? 30} روز از تاریخ تحویل نهایی، اشکالات مربوط به کارکرد امکانات توافق‌شده را بدون هزینه رفع می‌کند. تغییرات ناشی از دخالت اشخاص دیگر، به‌روزرسانی افزونه‌ها یا میزبان توسط دیگران، یا درخواست امکان جدید، مشمول این تعهد نیست.`,
        f.support === 'included'
          ? `پشتیبانی پس از دوره رفع اشکال به مدت ${f.supportMonths ?? 3} ماه جزو مبلغ قرارداد است و شامل رفع اشکال، به‌روزرسانی‌های امنیتی ضروری و پاسخ‌گویی در روزهای کاری است؛ توسعه امکانات جدید شامل آن نمی‌شود.`
          : 'پشتیبانی، نگهداری و به‌روزرسانی پس از پایان دوره رفع اشکال، جزو این قرارداد نیست و در صورت نیاز با قرارداد جداگانه انجام می‌شود.',
        'ارائه‌دهنده در طراحی و پیاده‌سازی، اصول متعارف امنیت (مانند به‌روز بودن اجزا در زمان تحویل و نگه‌داری امن رمزها) را رعایت می‌کند؛ با این حال هیچ سامانه‌ای مصون مطلق از حمله نیست و ارائه‌دهنده مسئول حملات یا خسارات ناشی از عوامل خارج از کنترل خود پس از تحویل نیست.',
        'کارفرما مسئول تهیه پشتیبان دوره‌ای از اطلاعات پس از تحویل است، مگر آنکه پشتیبان‌گیری صریحاً جزو خدمات پشتیبانی آمده باشد. ارائه‌دهنده هنگام تحویل، همه دسترسی‌های مدیریتی را به کارفرما می‌سپارد و پس از تحویل، دسترسی خود را حذف یا به درخواست کارفرما محدود می‌کند.',
      ];
      return out;
    },
  },
  // =========================================================================
  {
    id: 'motion',
    title: 'موشن‌گرافیک، انیمیشن و ویدئوی دیجیتال',
    short: 'موشن و ویدئو',
    description: 'موشن‌گرافیک، ویدئوی توضیحی، ویدئوی کوتاه شبکه‌های اجتماعی و لوگوی متحرک.',
    examples: 'موشن‌گرافیک تبلیغاتی، اکسپلینر، ریلز، لوگوموشن، انیمیشن',
    law: 'literary',
    subtypes: [
      { id: 'motion', title: 'موشن‌گرافیک و ویدئوی توضیحی', description: 'ویدئوی متحرک‌سازی‌شده با سناریو و گفتار.', deliverables: ['script', 'storyboard', 'video_master'] },
      { id: 'social_video', title: 'ویدئوی کوتاه شبکه‌های اجتماعی', description: 'ویدئوهای کوتاه عمودی یا مربعی.', deliverables: ['video_master', 'video_ratios'] },
      { id: 'logo_animation', title: 'لوگوی متحرک', description: 'متحرک‌سازی لوگوی موجود.', deliverables: ['animated_logo'] },
    ],
    deliverables: ['script', 'storyboard', 'video_master', 'video_ratios', 'video_cutdowns', 'animated_logo', 'subtitles', 'source_files', 'third_party_list'],
    defaults: { durationDays: 25, rounds: 2, rights: 'transfer', milestones: [{ title: 'تأیید سناریو', dayOffset: 5 }, { title: 'تأیید استوری‌بورد', dayOffset: 12 }, { title: 'تحویل نهایی', dayOffset: 25 }] },
    fields: [
      { id: 'brand', label: 'نام برند یا پروژه', type: 'text', required: true },
      { id: 'duration', label: 'مدت ویدئوی اصلی', type: 'number', min: 1, max: 3600, default: 60, unit: 'ثانیه', required: true },
      { id: 'ratios', label: 'نسبت تصویر', type: 'multiselect', default: ['16:9'], options: [{ value: '16:9', label: 'افقی 16:9' }, { value: '9:16', label: 'عمودی 9:16' }, { value: '1:1', label: 'مربع 1:1' }, { value: '4:5', label: '4:5' }] },
      { id: 'resolution', label: 'کیفیت خروجی', type: 'select', default: '1080', options: [{ value: '1080', label: 'Full HD (1080p)' }, { value: '4k', label: '4K' }] },
      { id: 'fps', label: 'نرخ فریم', help: 'اگر نمی‌دانید، پیش‌فرض را نگه دارید.', type: 'select', default: '25', options: [{ value: '25', label: '۲۵ فریم' }, { value: '30', label: '۳۰ فریم' }, { value: '60', label: '۶۰ فریم' }] },
      { id: 'script', label: 'سناریو و متن', type: 'select', default: 'provider', options: [{ value: 'provider', label: 'نوشتن سناریو با ارائه‌دهنده است' }, { value: 'client', label: 'سناریو را کارفرما می‌دهد' }] },
      { id: 'voice', label: 'گفتار (صداگذاری)', type: 'select', default: 'none', options: [{ value: 'none', label: 'ندارد' }, { value: 'client', label: 'فایل صدا را کارفرما می‌دهد' }, { value: 'provider_included', label: 'ارائه‌دهنده تهیه می‌کند؛ هزینه در مبلغ قرارداد' }, { value: 'provider_extra', label: 'ارائه‌دهنده هماهنگ می‌کند؛ هزینه گوینده جدا با کارفرما' }] },
      { id: 'music', label: 'موسیقی', type: 'select', default: 'licensed', options: [{ value: 'none', label: 'ندارد' }, { value: 'licensed', label: 'موسیقی دارای مجوز استفاده که ارائه‌دهنده تهیه می‌کند' }, { value: 'client', label: 'موسیقی را کارفرما با مجوز لازم می‌دهد' }] },
      { id: 'subs', label: 'زیرنویس', type: 'select', default: 'none', options: [{ value: 'none', label: 'ندارد' }, { value: 'fa', label: 'فارسی' }, { value: 'fa_en', label: 'فارسی و انگلیسی' }] },
      { id: 'cutdowns', label: 'تعداد نسخه کوتاه‌شده', type: 'number', min: 0, max: 20, default: 0, unit: 'نسخه' },
    ],
    specificTitle: 'تعهدات ویژه موشن‌گرافیک و ویدئو',
    specific: (f) => {
      const out = [
        'کار به ترتیب مراحل سناریو، استوری‌بورد و متحرک‌سازی انجام می‌شود و هر مرحله پس از تأیید کارفرما به مرحله بعد می‌رود. تغییر در سناریو یا استوری‌بورد پس از تأیید و شروع متحرک‌سازی، تغییر خارج از محدوده محسوب می‌شود.',
      ];
      if (f.music === 'licensed') out.push('ارائه‌دهنده برای موسیقی و جلوه‌های صوتی، منابع دارای مجوز استفاده متناسب با کاربرد توافق‌شده تهیه می‌کند و نام منبع و نوع مجوز را به کارفرما اعلام می‌کند. استفاده خارج از حدود آن مجوز، بر عهده کارفرماست.');
      if (f.music === 'client' || f.voice === 'client') out.push('مسئولیت داشتن مجوز قانونی برای فایل‌های صدا، موسیقی یا تصاویری که کارفرما می‌دهد بر عهده کارفرماست.');
      if (f.voice === 'provider_extra') out.push('هزینه گوینده جدا از مبلغ این قرارداد است و پیش از ضبط، با تأیید کارفرما و مستقیماً توسط او پرداخت می‌شود. ضبط مجدد گفتار به دلیل تغییر متن پس از تأیید، هزینه جداگانه دارد.');
      return out;
    },
  },
];

export const familyById = (id: string) => FAMILIES.find((f) => f.id === id);

export function subtypeOf(family: FamilyDef, id: string) {
  return family.subtypes.find((s) => s.id === id) ?? family.subtypes[0];
}

export function visibleFields(family: FamilyDef, subtype: string, values: Record<string, FieldValue>) {
  return family.fields.filter((f) => (!f.subtypes || f.subtypes.includes(subtype)) && (!f.showIf || f.showIf(values)));
}
