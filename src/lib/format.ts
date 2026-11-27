import { toJalaali, toGregorian, jalaaliMonthLength, isValidJalaaliDate } from 'jalaali-js';

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

export function faDigits(v: string | number): string {
  return String(v).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

/** Converts Persian/Arabic-Indic digits to ASCII digits (for parsing user input). */
export function enDigits(v: string): string {
  return v
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

/** Normalises Arabic ي/ك to Persian ی/ک and trims. */
export function normalizeText(s: string): string {
  return s.replace(/[\u064a\u0649]/g, 'ی').replace(/\u0643/g, 'ک');
}

/** 1234567 → ۱٬۲۳۴٬۵۶۷ (Persian thousands separator U+066C). */
export function faNumber(n: number): string {
  if (!Number.isFinite(n)) return '';
  const neg = n < 0;
  const s = Math.abs(Math.trunc(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  return (neg ? '−' : '') + faDigits(s);
}

export function faPercent(p: number): string {
  const s = Number.isInteger(p) ? String(p) : p.toFixed(2).replace(/\.?0+$/, '');
  return faDigits(s.replace('.', '٫')) + '٪';
}

// ---------------------------------------------------------------------------
// Money. Amounts are stored as integer RIAL everywhere (DB + snapshots) to avoid
// rial/toman conversion mistakes. The UI and contract text show the unit the
// provider chose, always with the other unit as an explicit equivalent.
// ---------------------------------------------------------------------------
export type MoneyUnit = 'toman' | 'rial';

export function rialToUnit(rial: number, unit: MoneyUnit): number {
  return unit === 'toman' ? rial / 10 : rial;
}

export function unitToRial(value: number, unit: MoneyUnit): number {
  return Math.round(unit === 'toman' ? value * 10 : value);
}

export const unitLabel = (u: MoneyUnit) => (u === 'toman' ? 'تومان' : 'ریال');

/** e.g. «۱۲٬۵۰۰٬۰۰۰ تومان (معادل ۱۲۵٬۰۰۰٬۰۰۰ ریال)». */
export function formatMoney(rial: number, unit: MoneyUnit, withEquivalent = true): string {
  const main = `${faNumber(rialToUnit(rial, unit))} ${unitLabel(unit)}`;
  if (!withEquivalent) return main;
  if (unit === 'toman') return `${main} (معادل ${faNumber(rial)} ریال)`;
  return `${main} (معادل ${faNumber(rial / 10)} تومان)`;
}

// ---------------------------------------------------------------------------
// Number to Persian words (for the amount «به حروف»).
// ---------------------------------------------------------------------------
const ONES = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه'];
const TEENS = ['ده', 'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانزده', 'شانزده', 'هفده', 'هجده', 'نوزده'];
const TENS = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
const HUNDREDS = ['', 'یکصد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد'];
const SCALES = ['', 'هزار', 'میلیون', 'میلیارد', 'هزار میلیارد'];

function threeDigits(n: number): string {
  const parts: string[] = [];
  const h = Math.floor(n / 100);
  const rest = n % 100;
  if (h) parts.push(HUNDREDS[h]);
  if (rest >= 10 && rest < 20) parts.push(TEENS[rest - 10]);
  else {
    const t = Math.floor(rest / 10);
    const o = rest % 10;
    if (t) parts.push(TENS[t]);
    if (o) parts.push(ONES[o]);
  }
  return parts.join(' و ');
}

export function numberToWords(n: number): string {
  n = Math.trunc(n);
  if (n === 0) return 'صفر';
  if (n < 0) return 'منفی ' + numberToWords(-n);
  const groups: number[] = [];
  while (n > 0) {
    groups.push(n % 1000);
    n = Math.floor(n / 1000);
  }
  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    if (!groups[i]) continue;
    const words = threeDigits(groups[i]);
    parts.push(SCALES[i] ? `${words} ${SCALES[i]}` : words);
  }
  return parts.join(' و ');
}

// ---------------------------------------------------------------------------
// Dates. Stored as ISO calendar dates (YYYY-MM-DD, Gregorian) or timestamptz in
// UTC; displayed in the Solar Hijri (Jalali) calendar, Asia/Tehran time zone.
// ---------------------------------------------------------------------------
export const JALALI_MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
export const WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

export interface JDate {
  jy: number;
  jm: number;
  jd: number;
}

export function isoToJalali(iso: string): JDate | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  return toJalaali(Number(m[1]), Number(m[2]), Number(m[3]));
}

export function jalaliToIso(j: JDate): string {
  const g = toGregorian(j.jy, j.jm, j.jd);
  return `${g.gy}-${String(g.gm).padStart(2, '0')}-${String(g.gd).padStart(2, '0')}`;
}

export { jalaaliMonthLength, isValidJalaaliDate };

/** «۶ آذر ۱۴۰۵» */
export function formatJalaliLong(iso: string): string {
  const j = isoToJalali(iso);
  if (!j) return '';
  return `${faDigits(j.jd)} ${JALALI_MONTHS[j.jm - 1]} ${faDigits(j.jy)}`;
}

/** «۱۴۰۵/۰۹/۰۶» */
export function formatJalaliShort(iso: string): string {
  const j = isoToJalali(iso);
  if (!j) return '';
  return faDigits(`${j.jy}/${String(j.jm).padStart(2, '0')}/${String(j.jd).padStart(2, '0')}`);
}

/** Calendar date (YYYY-MM-DD) of an instant in Tehran. */
export function isoDateInTehran(d: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  return parts; // en-CA → YYYY-MM-DD
}

export function todayIso(): string {
  return isoDateInTehran(new Date());
}

/** Timestamp (UTC ISO string) → «۶ آذر ۱۴۰۵، ساعت ۱۴:۳۲ (به وقت تهران)». */
export function formatDateTime(ts: string | Date, withZone = true): string {
  const d = typeof ts === 'string' ? new Date(ts) : ts;
  if (Number.isNaN(d.getTime())) return '';
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tehran', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
  return `${formatJalaliLong(isoDateInTehran(d))}، ساعت ${faDigits(time)}${withZone ? ' (به وقت تهران)' : ''}`;
}

export function addDaysIso(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function plural(n: number, word: string) {
  return `${faDigits(n)} ${word}`;
}
