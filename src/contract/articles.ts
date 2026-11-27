/**
 * Contract article templates (the modular clause system).
 *
 *  - Every article has a stable key. Article numbers are assigned automatically
 *    from the current order, so moving/removing an article never leaves broken
 *    manual numbering. Cross references are written as {{ref:key}} and resolved
 *    to «ماده N» at render time.
 *  - `locked` articles are generated from form data (payment, rights, parties…);
 *    they change through the form only, so numbers stay consistent.
 *  - `editable` articles can be rewritten by the provider; edited articles are
 *    visibly flagged to the client as «ویرایش‌شده توسط ارائه‌دهنده».
 *  - `optional` articles can be switched off; `sensitive` ones show a warning.
 *
 * Legal basis notes (Iranian law; see docs/legal-notes.md — needs lawyer review):
 *  - قانون مدنی م.۱۰ (آزادی قراردادها)، م.۲۱۹ (لزوم)، م.۲۲۷ و ۲۲۹ (قوه قاهره)، م.۲۳۰ (وجه التزام)
 *  - قانون حمایت حقوق مؤلفان و مصنفان و هنرمندان ۱۳۴۸، م.۱۳ (آثار سفارشی: حقوق مادی تا ۳۰ سال
 *    از پدیدآمدن متعلق به سفارش‌دهنده مگر برای مدت کمتر یا ترتیب محدودتر توافق شود)
 *  - قانون حمایت از حقوق پدیدآورندگان نرم‌افزارهای رایانه‌ای ۱۳۷۹ (نرم‌افزار سفارشی)
 *  - قانون تجارت الکترونیکی ۱۳۸۲، م.۱۲ (ارزش اثباتی داده‌پیام)
 *  - قانون آیین دادرسی دادگاه‌های عمومی و انقلاب در امور مدنی، م.۴۵۴ به بعد (داوری)، تبصره م.۴۸۴
 */
import type { Block } from '../doc/types';
import type { ContractData, PaymentPlan } from './model';
import { PAYMENT_TRIGGER_LABEL, PORTFOLIO_LABEL } from './model';
import { familyById, subtypeOf, visibleFields, optLabel, type FamilyDef } from '../catalog/families';
import { formatMoney, formatJalaliLong, faDigits, faNumber, faPercent, numberToWords, unitLabel, rialToUnit } from '../lib/format';
import { stageAmounts } from './payment';
import { DELIVERABLE_KIND_LABEL } from '../catalog/deliverables';

export interface RenderCtx {
  d: ContractData;
  fam: FamilyDef;
  plan: PaymentPlan | null;
  ref: (key: string) => string;
  /** Total clause/article counts (only for the closing article). */
  counts?: { articles: number; clauses: number };
}

/** A string is a numbered clause; a Block is inserted as-is (tables, notes). */
export type Piece = string | Block;

export interface ArticleTemplate {
  key: string;
  title: string;
  control: 'locked' | 'editable';
  optional: boolean;
  sensitive: boolean;
  defaultEnabled: boolean;
  fixed?: 'first' | 'last';
  /** Short explanation for the provider in the clause editor. */
  hint: string;
  /** If provided, the article is only included when this returns true (data driven). */
  when?: (d: ContractData) => boolean;
  render: (ctx: RenderCtx) => Piece[];
}

const P = 'ارائه‌دهنده';
const C = 'کارفرما';
const n = (v: number) => faDigits(v);

function partyRows(p: ContractData['parties']['provider']): [string, string][] {
  const rows: [string, string][] = [];
  if (p.personType === 'legal') {
    rows.push(['نام شخص حقوقی', p.name || '—']);
    if (p.nationalId) rows.push(['شناسه ملی', p.nationalId]);
    if (p.registrationNo) rows.push(['شماره ثبت', p.registrationNo]);
    if (p.representative) rows.push(['نماینده مجاز', `${p.representative}${p.representativeTitle ? ` (${p.representativeTitle})` : ''}`]);
  } else {
    rows.push(['نام و نام خانوادگی', p.name || '—']);
    if (p.tradeName) rows.push(['نام تجاری / استودیو', p.tradeName]);
    if (p.nationalId) rows.push(['کد ملی', p.nationalId]);
  }
  if (p.email) rows.push(['ایمیل', p.email]);
  if (p.phone) rows.push(['تلفن', p.phone]);
  if (p.address) rows.push(['نشانی', p.address]);
  return rows;
}

const lines = (s: string) =>
  s
    .split(/\n+/)
    .map((x) => x.trim())
    .filter(Boolean);

function startText(d: ContractData): string {
  switch (d.timeline.startMode) {
    case 'on_agreement':
      return 'از تاریخ ثبت توافق دو طرف';
    case 'on_prepayment':
      return 'از تاریخ دریافت نخستین پرداخت (پیش‌پرداخت)';
    case 'date':
      return d.timeline.startDate ? `از تاریخ ${formatJalaliLong(d.timeline.startDate)} یا تاریخ ثبت توافق، هر کدام دیرتر باشد` : 'از تاریخ ثبت توافق دو طرف';
  }
}

export function triggerText(d: ContractData, s: PaymentPlan['stages'][number]): string {
  let base: string = PAYMENT_TRIGGER_LABEL[s.trigger];
  if (s.trigger === 'milestone') {
    const m = d.timeline.milestones.find((x) => x.id === s.milestoneId);
    base = m ? `پس از تأیید مرحله «${m.title}»` : base;
  }
  if (s.trigger === 'date' && s.date) base = `در تاریخ ${formatJalaliLong(s.date)}`;
  if (s.trigger === 'period_start') base = 'در ابتدای هر دوره';
  return s.dueDays > 0 ? `${base}؛ حداکثر ظرف ${n(s.dueDays)} روز` : base;
}

const isPackage = (d: ContractData) => d.family === 'content' && d.subtype === 'package';

export const ARTICLE_TEMPLATES: ArticleTemplate[] = [
  {
    key: 'parties',
    title: 'طرفین قرارداد',
    control: 'locked',
    optional: false,
    sensitive: true,
    defaultEnabled: true,
    fixed: 'first',
    hint: 'از بخش «طرفین» در فرم تکمیل می‌شود.',
    render: ({ d }) => [
      { t: 'p', content: [{ text: `طرف اول («${P}»):`, strong: true }] },
      { t: 'kv', rows: partyRows(d.parties.provider) },
      { t: 'p', content: [{ text: `طرف دوم («${C}»):`, strong: true }] },
      { t: 'kv', rows: partyRows(d.parties.client) },
      `هر یک از طرفین اعلام می‌کند که اهلیت قانونی برای انعقاد این قرارداد را دارد و اطلاعات درج‌شده درباره او صحیح است. در مورد اشخاص حقوقی، پذیرنده قرارداد اعلام می‌کند که اختیار قانونی تعهد آن شخص حقوقی را دارد.`,
    ],
  },
  {
    key: 'subject',
    title: 'موضوع و محدوده کار',
    control: 'locked',
    optional: false,
    sensitive: true,
    defaultEnabled: true,
    hint: 'از بخش «شرح کار» تکمیل می‌شود.',
    render: ({ d, fam, ref }) => {
      const st = subtypeOf(fam, d.subtype);
      const fields = visibleFields(fam, d.subtype, d.scope.fields);
      const rows: [string, string][] = [['نوع خدمت', `${fam.title} — ${st.title}`]];
      for (const f of fields) {
        const v = d.scope.fields[f.id];
        if (v === undefined || v === '' || (Array.isArray(v) && v.length === 0)) continue;
        if (f.type === 'number' && !Number(v)) continue;
        if (f.type === 'textarea') continue;
        const label = optLabel(f, v);
        rows.push([f.label, f.type === 'number' ? `${faNumber(Number(v))}${f.unit ? ' ' + f.unit : ''}` : label]);
      }
      const out: Piece[] = [
        `موضوع این قرارداد عبارت است از انجام «${d.title.trim() || st.title}» توسط ${P} برای ${C}، مطابق مشخصات این ماده و خروجی‌های مذکور در ${ref('deliverables')}.`,
      ];
      if (d.scope.summary.trim()) out.push(`شرح سفارش: ${d.scope.summary.trim()}`);
      out.push({ t: 'kv', rows });
      const items = d.serviceItems ?? [];
      if (items.length > 0) {
        out.push(`${C} علاوه بر خدمت اصلی، آیتم‌های خدمت جدول زیر را نیز سفارش می‌دهد. هر آیتم مستقل است و شرح و تعداد آن به‌صورت جداگانه در همین ماده مشخص شده است.`);
        const itemRows = items.map((it, i) => {
          const [famId, subId] = String(it.subtypeId).split(':');
          const famIt = familyById(famId ?? '');
          const subIt = famIt ? subtypeOf(famIt, subId ?? '') : null;
          return [n(i + 1), subIt ? subIt.title : it.title, it.note || '—', n(it.qty)];
        });
        out.push({ t: 'table', head: ['ردیف', 'خدمت', 'شرح و محدوده', 'تعداد'], rows: itemRows, widths: [0.6, 1.7, 3.5, 0.7], numericCols: [0, 3] });
      }
      for (const f of fields.filter((x) => x.type === 'textarea')) {
        const v = String(d.scope.fields[f.id] ?? '').trim();
        if (!v) continue;
        const ls = lines(v);
        out.push(`${f.label}:`);
        for (const l of ls) out.push({ t: 'p', label: '•', content: [{ text: l }] });
      }
      if (d.scope.clientProvides.trim()) out.push(`موارد و اطلاعاتی که ${C} در اختیار ${P} قرار می‌دهد: ${d.scope.clientProvides.trim()}`);
      if (d.scope.outOfScope.trim()) out.push(`موارد زیر به‌صراحت خارج از محدوده این قرارداد است: ${d.scope.outOfScope.trim()}`);
      out.push(`هر کار یا خروجی که در این قرارداد ذکر نشده باشد، خارج از محدوده است و انجام آن مستلزم توافق جداگانه طرفین (به شرح ${ref('amendments')}) است.`);
      return out;
    },
  },
  {
    key: 'deliverables',
    title: 'خروجی‌ها و اقلام تحویلی',
    control: 'locked',
    optional: false,
    sensitive: true,
    defaultEnabled: true,
    hint: 'از بخش «خروجی‌ها» تکمیل می‌شود.',
    render: ({ d }) => {
      const rows = d.deliverables.map((x, i) => [n(i + 1), x.title, `${x.description}${x.formats ? ` (قالب: ${x.formats})` : ''}`, n(x.qty), DELIVERABLE_KIND_LABEL[x.kind]]);
      const hasSource = d.deliverables.some((x) => x.kind === 'source');
      const hasCode = d.deliverables.some((x) => x.kind === 'code');
      const out: Piece[] = [
        `${P} متعهد به تحویل اقلام جدول زیر است. هر قلمی که در این جدول نیامده باشد، جزو تعهدات ${P} نیست.`,
        { t: 'table', head: ['ردیف', 'عنوان', 'توضیح', 'تعداد', 'نوع'], rows, widths: [0.6, 1.6, 3.4, 0.75, 1.05], numericCols: [0, 3] },
        hasSource
          ? `منظور از «فایل‌های اصلی و قابل ویرایش» فایل‌هایی است که در نرم‌افزار طراحی ساخته شده‌اند و امکان تغییر طرح را می‌دهند. این فایل‌ها فقط به میزانی که در جدول بالا آمده است تحویل می‌شوند.`
          : `فایل‌های اصلی و قابل ویرایش پروژه (فایل‌های لایه‌باز یا سورس) جزو خروجی‌های این قرارداد نیستند، مگر آنکه به شرح ماده مالکیت فکری، تحویل آن‌ها جداگانه توافق شده باشد.`,
      ];
      if (hasCode) out.push(`کد منبع به‌همراه فهرست کتابخانه‌ها و اجزای شخص ثالث مورد استفاده تحویل می‌شود. اجزای شخص ثالث تابع مجوز سازنده آن‌ها هستند.`);
      out.push(`تحویل به‌صورت الکترونیکی و از طریق نشانی‌های مذکور در ماده ارتباطات یا بستر توافق‌شده انجام می‌شود. ${P} تا ۹۰ روز پس از تحویل نهایی نسخه‌ای از خروجی‌ها را نگه می‌دارد و پس از آن تعهدی به نگهداری ندارد.`);
      return out;
    },
  },
  {
    key: 'timeline',
    title: 'مدت و زمان‌بندی اجرا',
    control: 'locked',
    optional: false,
    sensitive: true,
    defaultEnabled: true,
    hint: 'از بخش «زمان‌بندی» تکمیل می‌شود.',
    render: ({ d }) => {
      const t = d.timeline;
      const out: Piece[] = [];
      if (isPackage(d)) {
        const unit = d.scope.fields.periodUnit === 'week' ? 'هفته' : 'ماه';
        out.push(`این قرارداد برای ${n(Number(d.scope.fields.periods) || 1)} دوره ${unit}ه متوالی است که ${startText(d)} آغاز می‌شود. خروجی‌های هر دوره طبق تقویم تحویل مذکور در ماده موضوع قرارداد تحویل می‌شود.`);
      } else {
        out.push(`مدت اجرای کار ${n(t.durationDays)} روز است که ${startText(d)} آغاز می‌شود. روزهای تعطیل رسمی جزو این مدت محسوب می‌شود، مگر خلاف آن در زمان‌بندی مراحل قید شده باشد.`);
      }
      if (t.milestones.length) {
        out.push('مراحل کاری و موعد هر مرحله به شرح زیر است:');
        out.push({ t: 'table', head: ['ردیف', 'مرحله', 'موعد (روز از شروع)'], rows: t.milestones.map((m, i) => [n(i + 1), m.title, `روز ${n(m.dayOffset)}`]), widths: [0.6, 3, 1.5], numericCols: [0, 2] });
      }
      out.push(`${C} بازخورد، اطلاعات یا تأیید درخواستی هر مرحله را حداکثر ظرف ${n(t.clientResponseDays)} روز ارائه می‌کند. مدت تأخیر ${C} در ارسال مواد، پاسخ یا پرداخت‌های سررسیدشده، به مدت اجرا و موعد مراحل بعدی افزوده می‌شود.`);
      out.push(`${P} در صورت پیش‌بینی تأخیر در هر مرحله، در اولین فرصت و پیش از سررسید، علت و زمان پیشنهادی جدید را به‌صورت مکتوب به ${C} اطلاع می‌دهد.`);
      const pen = d.payment.lateDeliveryPenalty;
      if (pen.enabled) {
        out.push(`در صورت تأخیر ${P} در تحویل نهایی به دلیلی غیر از تأخیر ${C} یا قوه قاهره، به ازای هر روز تأخیر معادل ${faPercent(pen.percentPerDay)} مبلغ کل قرارداد و حداکثر تا ${faPercent(pen.capPercent)} مبلغ کل، به‌عنوان وجه التزام تأخیر (موضوع ماده ۲۳۰ قانون مدنی) از مبالغ قابل پرداخت کسر می‌شود.`);
      }
      return out;
    },
  },
  {
    key: 'revisions',
    title: 'اصلاحات و تغییرات خارج از محدوده',
    control: 'locked',
    optional: false,
    sensitive: true,
    defaultEnabled: true,
    hint: 'از بخش «اصلاحات» تکمیل می‌شود.',
    render: ({ d }) => {
      const r = d.revisions;
      const unitScope = isPackage(d) ? 'برای هر قلم خروجی' : d.timeline.milestones.length ? 'در هر مرحله قابل تأیید' : 'برای کل کار';
      const out: Piece[] = [
        `«نوبت اصلاح» یعنی یک مجموعه یکپارچه از درخواست‌های اصلاحی ${C} درباره همان طرح یا خروجی، که یک‌جا و به‌صورت مکتوب ارسال می‌شود و ${P} آن را در یک نوبت اعمال می‌کند. درخواست‌هایی که به‌صورت پراکنده و در چند پیام جداگانه ارسال شوند، ممکن است چند نوبت محسوب شوند؛ بنابراین ${C} بازخوردهای هر نوبت را یک‌جا ارسال می‌کند.`,
        r.rounds > 0 ? `${n(r.rounds)} نوبت اصلاح ${unitScope} در مبلغ قرارداد منظور شده است.` : `اصلاحات رایگان در مبلغ قرارداد منظور نشده است.`,
        `تغییر اساسی درخواست (مانند تغییر ایده یا مسیر طراحی پس از تأیید آن، تغییر هدف، مخاطب یا محتوای اصلی) و افزودن خروجی جدید، «نوبت اصلاح» نیست و درخواست خارج از محدوده محسوب می‌شود.`,
      ];
      const fee = r.extraFee > 0 ? formatMoney(r.extraFee, d.payment.unit) : '';
      switch (r.extraMode) {
        case 'per_round':
          out.push(`هزینه هر نوبت اصلاح اضافه ${fee} است.`);
          break;
        case 'hourly':
          out.push(`اصلاحات اضافه و کارهای خارج از محدوده بر اساس زمان صرف‌شده و به ازای هر ساعت ${fee} محاسبه می‌شود؛ ${P} پیش از شروع، برآورد ساعت کار را اعلام می‌کند.`);
          break;
        case 'quote':
          out.push(`هزینه اصلاحات اضافه و کارهای خارج از محدوده بر اساس برآورد مکتوب ${P} تعیین می‌شود.`);
          break;
        case 'none':
          out.push(`نوبت اصلاح اضافه و کار خارج از محدوده، فقط با توافق جداگانه طرفین انجام می‌شود.`);
          break;
      }
      out.push(`هیچ هزینه اضافه‌ای بدون اعلام قبلی مبلغ یا روش محاسبه آن و تأیید مکتوب ${C} پیش از انجام کار، قابل مطالبه نیست. انجام کار خارج از محدوده ممکن است زمان تحویل را نیز به میزانی که پیش از شروع اعلام می‌شود، افزایش دهد.`);
      return out;
    },
  },
  {
    key: 'approval',
    title: 'تحویل و تأیید',
    control: 'locked',
    optional: false,
    sensitive: true,
    defaultEnabled: true,
    hint: 'مهلت تأیید از بخش «اصلاحات» تنظیم می‌شود.',
    render: ({ d, ref }) => {
      const r = d.revisions;
      const out: Piece[] = [
        `پس از هر تحویل (مرحله‌ای یا نهایی)، ${C} حداکثر ظرف ${n(r.approvalDays)} روز آن را تأیید می‌کند یا بازخورد یکپارچه خود را در قالب یک نوبت اصلاح ارسال می‌کند.`,
      ];
      if (r.deemedApproval) {
        out.push(`اگر ${C} در مهلت مذکور پاسخی ارسال نکند، ${P} یک بار دیگر از طریق نشانی‌های مذکور در ${ref('communication')} یادآوری می‌کند؛ در صورتی که ${C} ظرف ۳ روز پس از یادآوری نیز پاسخ ندهد، آن تحویل تأییدشده تلقی می‌شود.`);
      }
      out.push(`«تأیید نهایی» یعنی تأیید ${C} بر خروجی‌های نهایی. پس از تأیید نهایی، درخواست تغییر در خروجی‌های تأییدشده، کار جدید محسوب می‌شود.`);
      out.push(`تأیید یک مرحله به معنای پذیرش همان مرحله است و ${P} مرحله بعد را بر پایه آن ادامه می‌دهد.`);
      return out;
    },
  },
  {
    key: 'payment',
    title: 'مبلغ قرارداد و شرایط پرداخت',
    control: 'locked',
    optional: false,
    sensitive: true,
    defaultEnabled: true,
    hint: 'از بخش «مالی» تکمیل می‌شود. اگر چند روش پرداخت پیشنهاد کنید، این ماده بر اساس انتخاب کارفرما نهایی می‌شود.',
    render: ({ d, plan, ref }) => {
      const p = d.payment;
      const out: Piece[] = [
        `مبلغ کل قرارداد ${formatMoney(p.total, p.unit)} معادل ${numberToWords(p.total)} ریال است.`,
      ];
      if (p.vat === 'included') out.push('مبلغ مذکور شامل مالیات بر ارزش افزوده است.');
      if (p.vat === 'excluded') out.push(`مالیات بر ارزش افزوده به نرخ قانونی، جداگانه و مطابق صورتحساب رسمی ${P} به مبلغ مذکور افزوده می‌شود.`);
      if (plan) {
        const amounts = stageAmounts(p.total, plan);
        if (p.mode === 'choice') out.push(`از میان روش‌های پرداختی که ${P} پیشنهاد کرده بود، روش «${plan.label}» برای این قرارداد انتخاب شده است.`);
        out.push(`مبلغ قرارداد به شرح جدول زیر پرداخت می‌شود. مجموع مبالغ جدول دقیقاً برابر مبلغ کل قرارداد است.`);
        out.push({
          t: 'table',
          head: ['ردیف', 'عنوان', 'درصد', `مبلغ (${unitLabel(p.unit)})`, 'زمان پرداخت'],
          rows: amounts.map((a, i) => [n(i + 1), a.stage.title, faPercent(a.stage.percent), faNumber(rialToUnit(a.amount, p.unit)), triggerText(d, a.stage)]),
          widths: [0.6, 1.4, 0.7, 1.3, 2.5],
          numericCols: [0, 2, 3],
        });
      }
      out.push(`پرداخت‌ها به حسابی که ${P} به‌صورت مکتوب معرفی می‌کند انجام می‌شود و ${P} دریافت هر مبلغ را به‌صورت مکتوب تأیید می‌کند. پرداخت‌ها خارج از سامانه «قرارداد طراحی» انجام می‌شود و این سامانه در دریافت یا نگهداری وجه نقشی ندارد.`);
      out.push(`در صورت تأخیر در پرداخت مبلغ سررسیدشده، ${P} می‌تواند پس از اطلاع مکتوب، شروع یا ادامه مرحله بعد را تا زمان پرداخت متوقف کند و مدت توقف به زمان‌بندی افزوده می‌شود.`);
      out.push(`تحویل فایل‌های نهایی و انتقال حقوق یا اعطای مجوز موضوع ${ref('rights')}، منوط به تسویه کامل مبالغ سررسیدشده است.`);
      if (d.rights.sourceFiles === 'extra_fee' && d.rights.sourceFee > 0) out.push(`مبلغ تحویل فایل‌های اصلی و قابل ویرایش (در صورت درخواست ${C}) جدا از مبلغ کل و به میزان ${formatMoney(d.rights.sourceFee, p.unit)} است.`);
      return out;
    },
  },
  {
    key: 'rights',
    title: 'مالکیت فکری، مجوز استفاده و نمونه‌کار',
    control: 'locked',
    optional: false,
    sensitive: true,
    defaultEnabled: true,
    hint: 'از بخش «حقوق اثر» تکمیل می‌شود.',
    render: ({ d, fam }) => {
      const r = d.rights;
      const territory = r.territory === 'iran' ? 'ایران' : 'همه کشورها';
      const out: Piece[] = [
        `در این ماده، «حقوق مادی» یعنی حق بهره‌برداری از اثر از جمله تکثیر، انتشار، عرضه، اجرا، اقتباس و تغییر؛ و «حقوق معنوی» یعنی حقوق شخصی پدیدآورنده مانند انتساب اثر به او و حفظ تمامیت اثر، که طبق قانون قابل انتقال نیست.`,
      ];
      const lawRef =
        fam.law === 'software'
          ? 'قانون حمایت از حقوق پدیدآورندگان نرم‌افزارهای رایانه‌ای'
          : 'ماده ۱۳ قانون حمایت حقوق مؤلفان و مصنفان و هنرمندان';
      if (r.model === 'transfer') {
        out.push(`با تسویه کامل مبلغ قرارداد، حقوق مادی خروجی‌های نهایی تأییدشده برای همه کاربردها و رسانه‌ها، در قلمرو ${territory} و برای حداکثر مدتی که قانون اجازه می‌دهد (در آثار سفارشی، مطابق ${lawRef}) به ${C} تعلق می‌گیرد و ${P} حق واگذاری یا استفاده تجاری از همان اثر را برای دیگران ندارد.`);
        out.push(`تا پیش از تسویه کامل، ${C} فقط حق بررسی و ارائه داخلی خروجی‌ها را دارد و حق انتشار یا بهره‌برداری تجاری از آن‌ها را ندارد. در صورت خاتمه قرارداد پیش از تسویه کامل، حقوق فقط نسبت به خروجی‌هایی که مبلغ آن‌ها پرداخت شده است، به ${C} تعلق می‌گیرد.`);
        out.push(`طرح‌های اولیه و پیشنهادهایی که ${C} برای ادامه انتخاب نکرده است، و نیز ابزارها، الگوها، دانش فنی و اجزای عمومی که ${P} پیش از این قرارداد پدید آورده یا در کارهای دیگر نیز به کار می‌برد، مشمول این انتقال نیست؛ ${C} حق استفاده دائمی از آن اجزا را در همان خروجی‌های تحویلی دارد. طرفین توافق دارند که این بند، ترتیب محدودتری نسبت به حکم عمومی ${lawRef} است.`);
      } else {
        const excl = r.model === 'exclusive_license';
        out.push(`حقوق مادی اثر نزد ${P} باقی می‌ماند و با تسویه کامل مبلغ قرارداد، به ${C} مجوز استفاده ${excl ? 'انحصاری' : 'غیرانحصاری'} از خروجی‌های نهایی در محدوده زیر اعطا می‌شود. طرفین توافق دارند که این ترتیب، «ترتیب محدودتر» موضوع ${lawRef} است.`);
        out.push({ t: 'kv', rows: [['کاربرد مجاز', r.usageScope.trim() || '—'], ['قلمرو', territory], ['مدت', `${n(r.durationYears)} سال از تاریخ تحویل نهایی`]] });
        out.push(excl ? `در مدت مجوز، ${P} همان اثر را به شخص دیگری واگذار نمی‌کند و برای آن مجوز استفاده صادر نمی‌کند.` : `${P} می‌تواند همان اثر را به دیگران نیز مجوز دهد یا خود از آن استفاده کند.`);
        out.push(`هرگونه استفاده خارج از محدوده، مدت یا قلمرو بالا، مستلزم توافق جداگانه و مکتوب است.`);
      }
      if (r.sourceFiles === 'included') out.push(`فایل‌های اصلی و قابل ویرایش در فهرست خروجی‌ها آمده است و ${C} می‌تواند در حدود حقوق یا مجوز این ماده آن‌ها را ویرایش کند.`);
      else if (r.sourceFiles === 'extra_fee') out.push(`فایل‌های اصلی و قابل ویرایش جزو خروجی‌ها نیست و فقط در صورت درخواست ${C} و پرداخت مبلغ مذکور در ماده پرداخت تحویل می‌شود. انتقال حقوق یا اعطای مجوز، به‌خودی‌خود به معنای تعهد به تحویل این فایل‌ها نیست.`);
      else out.push(`فایل‌های اصلی و قابل ویرایش تحویل نمی‌شوند و انتقال حقوق یا اعطای مجوز، به‌خودی‌خود به معنای تعهد به تحویل این فایل‌ها نیست.`);
      out.push(`فونت‌ها، تصاویر، آیکون‌ها، موسیقی، قالب‌ها، افزونه‌ها، کتابخانه‌های کد و سایر منابع متعلق به اشخاص ثالث، تابع مجوز صاحبان آن‌هاست و ${P} حقی بیش از آنچه خود دارد منتقل نمی‌کند. ${P} منابع شخص ثالث به‌کاررفته را پیش از تحویل نهایی به ${C} اعلام می‌کند.`);
      out.push(r.thirdParty.trim() ? `توافق درباره تهیه و هزینه مجوز منابع شخص ثالث: ${r.thirdParty.trim()}` : `تهیه مجوزهای لازم برای استفاده ${C} از منابع شخص ثالث، در صورت نیاز، بر عهده ${C} است؛ ${P} پیش از به‌کارگیری منبعی که مجوز پولی دارد، موضوع و هزینه تقریبی آن را به اطلاع ${C} می‌رساند.`);
      out.push(r.credit === 'required' ? `${C} نام ${P} را به‌عنوان پدیدآورنده به شیوه متعارف (مانند پانویس وب‌سایت، تیتراژ یا شناسنامه اثر) درج می‌کند.` : `${C} ملزم به درج نام ${P} روی اثر یا محصول نیست؛ با این حال اثر را به نام شخص دیگری به‌عنوان پدیدآورنده معرفی نمی‌کند.`);
      const pf: Record<typeof r.portfolio, string> = {
        after_publication: `${P} می‌تواند پس از انتشار عمومی اثر توسط ${C}، نمونه‌ای از اثر را در نمونه‌کار خود (مانند وب‌سایت، صفحات حرفه‌ای و رزومه) نمایش دهد.`,
        after_date: `${P} می‌تواند از تاریخ ${r.portfolioDate ? formatJalaliLong(r.portfolioDate) : '—'} نمونه‌ای از اثر را در نمونه‌کار خود نمایش دهد.`,
        with_permission: `نمایش اثر در نمونه‌کار ${P} فقط با اجازه مکتوب ${C} برای هر مورد مجاز است.`,
        not_allowed: `${P} حق نمایش اثر در نمونه‌کار خود را ندارد. این محدودیت حق ${P} برای انتساب اثر به خود را از بین نمی‌برد.`,
      };
      out.push(`نمایش در نمونه‌کار (${PORTFOLIO_LABEL[r.portfolio]}): ${pf[r.portfolio]}${r.portfolio !== 'not_allowed' ? ` در این نمایش، اطلاعات محرمانه ${C} افشا نمی‌شود.` : ''}`);
      out.push(`${C} اعلام می‌کند که نسبت به متن‌ها، تصاویر، نشان‌ها و سایر موادی که برای انجام کار در اختیار ${P} می‌گذارد، حق استفاده دارد و مسئولیت ادعای اشخاص ثالث درباره آن مواد بر عهده ${C} است.`);
      return out;
    },
  },
  {
    key: 'specific',
    title: '', // filled from family
    control: 'editable',
    optional: true,
    sensitive: true,
    defaultEnabled: true,
    hint: 'تعهدات ویژه همین نوع خدمت. می‌توانید متن را ویرایش کنید؛ کارفرما نشان «ویرایش‌شده» را می‌بیند.',
    render: ({ d, fam }) => fam.specific(d.scope.fields, d.subtype),
  },
  {
    key: 'obligations',
    title: 'تعهدات عمومی طرفین',
    control: 'editable',
    optional: false,
    sensitive: true,
    defaultEnabled: true,
    hint: 'تعهدات عمومی و رابطه طرفین. ویرایش با نمایش نشان «ویرایش‌شده» به کارفرما همراه است.',
    render: () => [
      `${P} کار را با مهارت و دقت حرفه‌ای متعارف، در زمان‌بندی توافق‌شده و مطابق مشخصات این قرارداد انجام می‌دهد و مواد و اطلاعات دریافتی از ${C} را فقط برای انجام همین کار به کار می‌برد.`,
      `${P} می‌تواند بخش‌هایی از کار را با همکاری افراد تحت مسئولیت خود انجام دهد؛ در هر حال مسئولیت کیفیت و انجام تعهدات در برابر ${C} با ${P} است.`,
      `${C} اطلاعات، مواد و دسترسی‌های لازم را به‌موقع و کامل در اختیار ${P} قرار می‌دهد، یک نفر را به‌عنوان رابط تصمیم‌گیر معرفی می‌کند و پرداخت‌ها را در موعد مقرر انجام می‌دهد.`,
      `${P} در اجرای این قرارداد مستقل است و این قرارداد رابطه کارگر و کارفرما (موضوع قانون کار) یا نمایندگی میان طرفین ایجاد نمی‌کند.`,
    ],
  },
  {
    key: 'confidentiality',
    title: 'محرمانگی',
    control: 'editable',
    optional: true,
    sensitive: false,
    defaultEnabled: true,
    when: (d) => d.terms.confidentiality,
    hint: 'از بخش «شرایط» فعال یا غیرفعال می‌شود.',
    render: ({ d }) => [
      `هر یک از طرفین اطلاعات غیرعمومی طرف دیگر را که در جریان این قرارداد به دست می‌آورد (مانند اطلاعات تجاری، برنامه‌های منتشرنشده، اطلاعات مشتریان و دسترسی‌ها) محرمانه نگه می‌دارد و جز برای اجرای این قرارداد استفاده نمی‌کند.`,
      `اطلاعاتی که پیش‌تر به‌طور عمومی منتشر شده، بدون نقض این تعهد عمومی شود، پیش از این قرارداد به‌طور مشروع در اختیار طرف دیگر بوده یا افشای آن به حکم قانون یا مرجع صالح الزامی باشد، مشمول این ماده نیست.`,
      `تعهد محرمانگی تا ${n(d.terms.confidentialityYears)} سال پس از پایان یا خاتمه قرارداد ادامه دارد.`,
    ],
  },
  {
    key: 'termination',
    title: 'خاتمه، انصراف و تسویه',
    control: 'editable',
    optional: false,
    sensitive: true,
    defaultEnabled: true,
    hint: 'شرایط خاتمه حساس است؛ ویرایش آن با هشدار و نمایش نشان «ویرایش‌شده» همراه است.',
    render: ({ d, ref }) => {
      const t = d.terms;
      return [
        `در صورت تخلف هر یک از طرفین از تعهدات این قرارداد، طرف دیگر تخلف را به‌صورت مکتوب اعلام می‌کند. اگر تخلف ظرف ${n(t.noticeCureDays)} روز از اعلام برطرف نشود، طرف دیگر حق فسخ قرارداد را دارد.`,
        `${C} می‌تواند در مدت اجرای قرارداد مذکور در ${ref('timeline')}، با اعلام مکتوب از ادامه کار انصراف دهد. در این صورت، مبالغ مراحل انجام‌شده یا سررسیدشده به‌اضافه ${faPercent(t.cancellationFeePercent)} از باقی‌مانده مبلغ قرارداد، بابت کار در جریان و زمان رزروشده، به ${P} پرداخت می‌شود و ${P} خروجی‌های مراحل پرداخت‌شده را تحویل می‌دهد.`,
        `اگر ${P} بدون عذر موجه از ادامه کار خودداری کند، مبالغ دریافتی بابت بخش‌های تحویل‌نشده را ظرف ۱۰ روز به ${C} بازمی‌گرداند و خروجی‌های بخش‌های پرداخت‌شده را تحویل می‌دهد.`,
        `اگر ${C} به مدت ${n(t.inactivityDays)} روز به درخواست‌های ${P} برای ارسال مواد، بازخورد یا پرداخت سررسیدشده پاسخ ندهد و پس از یادآوری مکتوب نیز ظرف ۷ روز پاسخ ندهد، ${P} می‌تواند کار را متوقف و قرارداد را فسخ کند و تسویه مطابق بند انصراف ${C} انجام می‌شود.`,
        `در هر نوع خاتمه، حقوق و مجوزهای ${C} فقط نسبت به خروجی‌هایی است که مبلغ آن‌ها پرداخت شده است و تعهدات محرمانگی و تسویه مالی پس از خاتمه نیز باقی است.`,
      ];
    },
  },
  {
    key: 'force_majeure',
    title: 'قوه قاهره',
    control: 'editable',
    optional: true,
    sensitive: true,
    defaultEnabled: true,
    hint: 'حوادث خارج از اختیار طرفین (مستند به مواد ۲۲۷ و ۲۲۹ قانون مدنی).',
    render: () => [
      `هرگاه انجام تعهدات به سبب حادثه‌ای که خارج از اراده و اختیار طرف متعهد است و دفع آن ممکن نیست (مانند بلایای طبیعی، جنگ، بیماری فراگیر، تصمیمات حاکمیتی، یا قطع گسترده و طولانی اینترنت یا برق در سطح عمومی) ممکن نباشد، طرف متعهد در مدت وجود آن حادثه مسئول تأخیر یا عدم انجام تعهد نیست (مواد ۲۲۷ و ۲۲۹ قانون مدنی).`,
      `طرفی که با چنین حادثه‌ای روبه‌رو است، حداکثر ظرف ۳ روز از امکان اطلاع‌رسانی، موضوع را به‌صورت مکتوب به طرف دیگر اعلام می‌کند. اگر وضعیت بیش از ۳۰ روز ادامه یابد، هر یک از طرفین می‌تواند قرارداد را فسخ کند و تسویه بر اساس کار انجام‌شده صورت می‌گیرد.`,
    ],
  },
  {
    key: 'communication',
    title: 'ارتباطات و ابلاغ‌ها',
    control: 'locked',
    optional: false,
    sensitive: true,
    defaultEnabled: true,
    hint: 'نشانی‌ها از اطلاعات طرفین برداشته می‌شود.',
    render: ({ d }) => {
      const pp = d.parties.provider;
      const cc = d.parties.client;
      const ch = (p: typeof pp) => [p.email && `ایمیل ${p.email}`, p.phone && `تلفن ${p.phone}`].filter(Boolean).join(' و ') || 'نشانی مذکور در ماده طرفین';
      return [
        `ابلاغ‌ها، تحویل‌ها، تأییدها و درخواست‌های مربوط به این قرارداد از طریق نشانی‌های زیر انجام می‌شود و ارسال به این نشانی‌ها، ابلاغ معتبر محسوب می‌گردد: ${P}: ${ch(pp)}؛ ${C}: ${ch(cc)}.`,
        `پیام‌ها و درخواست‌های ثبت‌شده در صفحه همین قرارداد در سامانه «قرارداد طراحی» نیز ابلاغ مکتوب محسوب می‌شود.`,
        `هر یک از طرفین که نشانی خود را تغییر دهد، موضوع را به‌صورت مکتوب به طرف دیگر اطلاع می‌دهد؛ در غیر این صورت، ارسال به نشانی قبلی معتبر است.`,
      ];
    },
  },
  {
    key: 'dispute',
    title: 'حل اختلاف',
    control: 'locked',
    optional: false,
    sensitive: true,
    defaultEnabled: true,
    hint: 'روش حل اختلاف از بخش «شرایط» انتخاب می‌شود.',
    render: ({ d }) => {
      const t = d.terms;
      const out: Piece[] = [`در صورت بروز اختلاف درباره تفسیر یا اجرای این قرارداد، طرفین ابتدا ظرف ۱۵ روز از اعلام مکتوب اختلاف، از طریق مذاکره برای حل آن تلاش می‌کنند.`];
      if (t.dispute === 'arbitration' && t.arbitratorName.trim()) {
        out.push(`در صورت حل‌نشدن اختلاف از طریق مذاکره، موضوع به داوری ${t.arbitratorName.trim()} به‌عنوان داور مرضی‌الطرفین ارجاع می‌شود. داوری مطابق مقررات باب هفتم قانون آیین دادرسی دادگاه‌های عمومی و انقلاب در امور مدنی (ماده ۴۵۴ به بعد) انجام می‌شود و مدت آن سه ماه از تاریخ ابلاغ موضوع به داور است (تبصره ماده ۴۸۴ همان قانون). رأی داور برای طرفین لازم‌الاجراست.`);
        out.push(`اگر داور تعیین‌شده داوری را نپذیرد، فوت کند یا به هر دلیل انجام داوری ممکن نباشد، اختلاف در مراجع صالح قضایی رسیدگی می‌شود.`);
      } else {
        out.push(`در صورت حل‌نشدن اختلاف از طریق مذاکره، هر یک از طرفین می‌تواند به مراجع صالح قضایی جمهوری اسلامی ایران${t.city.trim() ? ` و در صورت صلاحیت طبق قانون، مراجع شهر ${t.city.trim()}` : ''} مراجعه کند.`);
      }
      return out;
    },
  },
  {
    key: 'amendments',
    title: 'تغییرات، الحاقیه و اعتبار بخش‌ها',
    control: 'locked',
    optional: false,
    sensitive: true,
    defaultEnabled: true,
    hint: 'قاعده تغییر قرارداد پس از توافق؛ قابل ویرایش نیست.',
    render: () => [
      `هرگونه تغییر در موضوع، خروجی‌ها، مبلغ، زمان‌بندی یا حقوق موضوع این قرارداد، فقط با ثبت نسخه جدید یا الحاقیه‌ای که هر دو طرف آن را بپذیرند معتبر است. تا پذیرش نسخه جدید توسط هر دو طرف، آخرین نسخه پذیرفته‌شده معتبر می‌ماند.`,
      `اگر بخشی از این قرارداد باطل یا غیرقابل اجرا شناخته شود، سایر بخش‌ها معتبر و لازم‌الاجرا باقی می‌ماند.`,
    ],
  },
  {
    key: 'final',
    title: 'نسخه‌ها و ثبت توافق',
    control: 'locked',
    optional: false,
    sensitive: true,
    defaultEnabled: true,
    fixed: 'last',
    hint: 'ماده پایانی؛ همیشه آخر قرار می‌گیرد.',
    render: ({ counts }) => [
      `این قرارداد${counts ? ` در ${n(counts.articles)} ماده و ${n(counts.clauses)} بند` : ''} تنظیم شده و هر نسخه آن دارای شناسه و چکیده (هش) یکتا است. توافق فقط نسبت به نسخه‌ای برقرار می‌شود که هر دو طرف همان نسخه را پذیرفته باشند.`,
      `پذیرش این قرارداد در سامانه، ثبت اعلام موافقت هر طرف با متن همین نسخه، همراه با نام واردشده و زمان ثبت است. این ثبت، امضای الکترونیکی مطمئن یا امضای مبتنی بر گواهی دیجیتال نیست و به‌تنهایی هویت اشخاص را احراز نمی‌کند. طرفین توافق دارند که سوابق پذیرش و متن نسخه پذیرفته‌شده، به‌عنوان «داده‌پیام» (قانون تجارت الکترونیکی) قابل استناد است و در صورت تمایل، می‌توانند نسخه چاپی همین متن را نیز امضا کنند.`,
    ],
  },
];

export const templateByKey = (k: string) => ARTICLE_TEMPLATES.find((a) => a.key === k);

export function defaultOrder(): string[] {
  return ARTICLE_TEMPLATES.map((a) => a.key);
}

export function familyTitleForSpecific(d: ContractData) {
  return familyById(d.family)?.specificTitle ?? 'تعهدات ویژه';
}
