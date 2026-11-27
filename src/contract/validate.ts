import type { ContractData, Party } from './model';
import { familyById, visibleFields } from '../catalog/families';
import { validatePlan } from './payment';
import { faDigits } from '../lib/format';

export type SectionId = 'parties' | 'scope' | 'deliverables' | 'timeline' | 'money' | 'rights' | 'clauses';

export interface Issue {
  section: SectionId;
  field?: string;
  message: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function isValidIranNationalCode(code: string): boolean {
  if (!/^\d{10}$/.test(code) || /^(\d)\1{9}$/.test(code)) return false;
  const digits = code.split('').map(Number);
  const check = digits[9];
  const sum = digits.slice(0, 9).reduce((a, d, i) => a + d * (10 - i), 0) % 11;
  return sum < 2 ? check === sum : check === 11 - sum;
}

function partyIssues(p: Party, who: 'provider' | 'client', label: string): Issue[] {
  const out: Issue[] = [];
  const f = (field: string, message: string) => out.push({ section: 'parties', field: `${who}.${field}`, message: `${label}: ${message}` });
  if (!p.name.trim()) f('name', p.personType === 'legal' ? 'نام شخص حقوقی را وارد کنید.' : 'نام و نام خانوادگی را وارد کنید.');
  if (p.name.length > 150) f('name', 'نام بیش از حد طولانی است.');
  if (!p.email.trim()) f('email', 'ایمیل لازم است؛ ابلاغ‌های قرارداد از این طریق انجام می‌شود.');
  else if (!EMAIL.test(p.email.trim())) f('email', 'ایمیل معتبر نیست.');
  if (p.phone && !/^[+\d\s\-()]{7,20}$/.test(p.phone.trim())) f('phone', 'شماره تلفن معتبر نیست.');
  if (p.personType === 'natural' && p.nationalId && !isValidIranNationalCode(p.nationalId.trim())) f('nationalId', 'کد ملی معتبر نیست (۱۰ رقم).');
  if (p.personType === 'legal') {
    if (p.nationalId && !/^\d{11}$/.test(p.nationalId.trim())) f('nationalId', 'شناسه ملی شخص حقوقی ۱۱ رقم است.');
    if (!p.representative.trim()) f('representative', 'نام نماینده مجاز شخص حقوقی را وارد کنید.');
  }
  return out;
}

export function validateContract(d: ContractData): Issue[] {
  const out: Issue[] = [];
  const fam = familyById(d.family);
  if (!fam) return [{ section: 'scope', message: 'نوع خدمت نامعتبر است.' }];

  out.push(...partyIssues(d.parties.provider, 'provider', 'ارائه‌دهنده'));
  out.push(...partyIssues(d.parties.client, 'client', 'کارفرما'));

  if (!d.title.trim()) out.push({ section: 'scope', field: 'title', message: 'عنوان پروژه را وارد کنید.' });
  for (const f of visibleFields(fam, d.subtype, d.scope.fields)) {
    const v = d.scope.fields[f.id];
    const empty = v === undefined || v === '' || (Array.isArray(v) && v.length === 0);
    if (f.required && empty) out.push({ section: 'scope', field: `fields.${f.id}`, message: `«${f.label}» را تکمیل کنید.` });
    if (f.type === 'number' && !empty) {
      const num = Number(v);
      if (!Number.isFinite(num) || (f.min !== undefined && num < f.min) || (f.max !== undefined && num > f.max))
        out.push({ section: 'scope', field: `fields.${f.id}`, message: `«${f.label}» باید بین ${faDigits(f.min ?? 0)} و ${faDigits(f.max ?? 0)} باشد.` });
    }
  }

  if (d.deliverables.length === 0) out.push({ section: 'deliverables', message: 'دست‌کم یک خروجی تعریف کنید.' });

  for (const it of d.serviceItems ?? []) {
    if (!it.title.trim()) out.push({ section: 'scope', field: `items.${it.id}`, message: 'عنوان هر آیتم خدمت را بنویسید.' });
    if (!Number.isFinite(it.qty) || it.qty < 1) out.push({ section: 'scope', field: `items.${it.id}`, message: `تعداد آیتم «${it.title.trim() || 'بدون عنوان'}» دست‌کم ۱ است.` });
    const [famId, subId] = String(it.subtypeId).split(':');
    const famItem = familyById(famId ?? '');
    if (!famItem || !famItem.subtypes.some((x) => x.id === subId)) {
      out.push({ section: 'scope', field: `items.${it.id}`, message: 'آیتم خدمت نامعتبر است؛ آن را دوباره انتخاب کنید.' });
    }
  }
  d.deliverables.forEach((x, i) => {
    if (!x.title.trim()) out.push({ section: 'deliverables', field: `${x.id}.title`, message: `عنوان خروجی ردیف ${faDigits(i + 1)} خالی است.` });
    if (!x.description.trim()) out.push({ section: 'deliverables', field: `${x.id}.description`, message: `برای «${x.title || 'خروجی'}» توضیح ساده بنویسید تا کارفرما بداند چه دریافت می‌کند.` });
    if (!Number.isInteger(x.qty) || x.qty < 1 || x.qty > 10000) out.push({ section: 'deliverables', field: `${x.id}.qty`, message: `تعداد «${x.title || 'خروجی'}» باید عدد صحیح مثبت باشد.` });
  });

  const t = d.timeline;
  const isPkg = d.family === 'content' && d.subtype === 'package';
  if (!isPkg && (!Number.isInteger(t.durationDays) || t.durationDays < 1 || t.durationDays > 1095)) out.push({ section: 'timeline', field: 'durationDays', message: 'مدت اجرا باید بین ۱ تا ۱۰۹۵ روز باشد.' });
  if (t.startMode === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(t.startDate)) out.push({ section: 'timeline', field: 'startDate', message: 'تاریخ شروع را انتخاب کنید.' });
  t.milestones.forEach((m) => {
    if (!m.title.trim()) out.push({ section: 'timeline', message: 'عنوان یکی از مراحل کاری خالی است.' });
    if (!Number.isInteger(m.dayOffset) || m.dayOffset < 0 || (!isPkg && m.dayOffset > t.durationDays)) out.push({ section: 'timeline', message: `موعد مرحله «${m.title || 'بدون عنوان'}» باید بین روز ۰ و پایان مدت اجرا باشد.` });
  });
  if (!Number.isInteger(t.clientResponseDays) || t.clientResponseDays < 1 || t.clientResponseDays > 60) out.push({ section: 'timeline', field: 'clientResponseDays', message: 'مهلت پاسخ کارفرما باید بین ۱ تا ۶۰ روز باشد.' });

  const r = d.revisions;
  if (!Number.isInteger(r.rounds) || r.rounds < 0 || r.rounds > 20) out.push({ section: 'timeline', field: 'rounds', message: 'تعداد نوبت اصلاح باید بین ۰ تا ۲۰ باشد.' });
  if ((r.extraMode === 'per_round' || r.extraMode === 'hourly') && !(r.extraFee > 0)) out.push({ section: 'timeline', field: 'extraFee', message: 'مبلغ اصلاحات اضافه را وارد کنید.' });
  if (!Number.isInteger(r.approvalDays) || r.approvalDays < 1 || r.approvalDays > 60) out.push({ section: 'timeline', field: 'approvalDays', message: 'مهلت تأیید باید بین ۱ تا ۶۰ روز باشد.' });

  const p = d.payment;
  if (!Number.isInteger(p.total) || p.total <= 0) out.push({ section: 'money', field: 'total', message: 'مبلغ کل قرارداد را وارد کنید.' });
  if (p.total > 1e15) out.push({ section: 'money', field: 'total', message: 'مبلغ وارد‌شده بیش از حد بزرگ است.' });
  if (p.plans.length === 0) out.push({ section: 'money', message: 'دست‌کم یک روش پرداخت تعریف کنید.' });
  if (p.mode === 'choice' && (p.plans.length < 2 || p.plans.length > 3)) out.push({ section: 'money', message: 'برای پیشنهاد چند روش به کارفرما، ۲ یا ۳ روش پرداخت تعریف کنید.' });
  const msIds = t.milestones.map((m) => m.id);
  const plans = p.mode === 'choice' ? p.plans : p.plans.slice(0, 1);
  plans.forEach((plan, i) => {
    for (const e of validatePlan(plan, p.total, msIds)) out.push({ section: 'money', field: `plan.${plan.id}`, message: plans.length > 1 ? `روش ${faDigits(i + 1)}: ${e}` : e });
  });
  if (p.lateDeliveryPenalty.enabled) {
    const pen = p.lateDeliveryPenalty;
    if (!(pen.percentPerDay > 0 && pen.percentPerDay <= 5)) out.push({ section: 'money', message: 'درصد روزانه وجه التزام تأخیر باید بین ۰ و ۵ باشد.' });
    if (!(pen.capPercent > 0 && pen.capPercent <= 50)) out.push({ section: 'money', message: 'سقف وجه التزام تأخیر باید بین ۰ و ۵۰ درصد باشد.' });
  }

  const rt = d.rights;
  if (rt.model !== 'transfer') {
    if (!rt.usageScope.trim()) out.push({ section: 'rights', field: 'usageScope', message: 'کاربرد مجاز اثر را مشخص کنید (مثلاً «استفاده در شبکه‌های اجتماعی و وب‌سایت کارفرما»).' });
    if (!Number.isInteger(rt.durationYears) || rt.durationYears < 1 || rt.durationYears > 30) out.push({ section: 'rights', field: 'durationYears', message: 'مدت مجوز باید بین ۱ تا ۳۰ سال باشد.' });
  }
  if (rt.sourceFiles === 'extra_fee' && !(rt.sourceFee > 0)) out.push({ section: 'rights', field: 'sourceFee', message: 'مبلغ تحویل فایل‌های قابل ویرایش را وارد کنید.' });
  if (rt.portfolio === 'after_date' && !/^\d{4}-\d{2}-\d{2}$/.test(rt.portfolioDate)) out.push({ section: 'rights', field: 'portfolioDate', message: 'تاریخ مجاز نمایش در نمونه‌کار را انتخاب کنید.' });
  const hasSourceDeliverable = d.deliverables.some((x) => x.kind === 'source');
  if (hasSourceDeliverable && rt.sourceFiles !== 'included') out.push({ section: 'rights', field: 'sourceFiles', message: 'در خروجی‌ها فایل قابل ویرایش آمده است؛ در بخش حقوق، «تحویل فایل‌های قابل ویرایش» را روی «تحویل می‌شود» بگذارید یا آن خروجی را حذف کنید.' });
  if (!hasSourceDeliverable && rt.sourceFiles === 'included') out.push({ section: 'rights', field: 'sourceFiles', message: 'تحویل فایل‌های قابل ویرایش انتخاب شده اما در فهرست خروجی‌ها نیامده است؛ آن را به خروجی‌ها اضافه کنید.' });

  const tm = d.terms;
  if (tm.dispute === 'arbitration' && !tm.arbitratorName.trim()) out.push({ section: 'rights', field: 'arbitratorName', message: 'برای داوری، نام داور مورد توافق دو طرف را وارد کنید یا «مراجع قضایی» را انتخاب کنید.' });
  if (!(tm.cancellationFeePercent >= 0 && tm.cancellationFeePercent <= 50)) out.push({ section: 'rights', field: 'cancellationFeePercent', message: 'درصد جبران انصراف باید بین ۰ تا ۵۰ باشد.' });

  d.customClauses.forEach((c) => {
    if (!c.title.trim() || !c.body.trim()) out.push({ section: 'clauses', message: 'عنوان و متن هر بند اختصاصی را کامل کنید یا آن را حذف کنید.' });
    if (c.body.length > 5000) out.push({ section: 'clauses', message: 'متن بند اختصاصی بیش از حد طولانی است.' });
  });
  return out;
}

export { isValidIranNationalCode };
