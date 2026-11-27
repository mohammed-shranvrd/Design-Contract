import type { PaymentPlan, PaymentStage } from './model';

export interface StageAmount {
  stage: PaymentStage;
  amount: number; // rial
}

/**
 * Splits the total (integer rial) across stages by percent. Each stage is rounded
 * down to a whole rial and any remainder is added to the last stage, so the sum
 * of stage amounts is always exactly equal to the total.
 */
export function stageAmounts(total: number, plan: PaymentPlan): StageAmount[] {
  const res = plan.stages.map((stage) => ({ stage, amount: Math.floor((total * stage.percent) / 100) }));
  const sum = res.reduce((a, r) => a + r.amount, 0);
  if (res.length) res[res.length - 1].amount += total - sum;
  return res;
}

export function percentSum(plan: PaymentPlan): number {
  return plan.stages.reduce((a, s) => a + (Number(s.percent) || 0), 0);
}

export interface PlanIssue {
  planId: string;
  message: string;
}

export function validatePlan(plan: PaymentPlan, total: number, milestoneIds: string[]): string[] {
  const errs: string[] = [];
  if (!plan.label.trim()) errs.push('عنوان روش پرداخت خالی است.');
  if (plan.stages.length === 0) errs.push('دست‌کم یک مرحله پرداخت لازم است.');
  if (plan.stages.length > 12) errs.push('حداکثر ۱۲ مرحله پرداخت مجاز است.');
  for (const s of plan.stages) {
    if (!Number.isInteger(s.percent) || s.percent < 1 || s.percent > 100) errs.push(`درصد مرحله «${s.title || 'بدون عنوان'}» باید عدد صحیح بین ۱ تا ۱۰۰ باشد.`);
    if (!s.title.trim()) errs.push('عنوان یکی از مراحل پرداخت خالی است.');
    if (s.trigger === 'milestone' && (!s.milestoneId || !milestoneIds.includes(s.milestoneId))) errs.push(`برای مرحله «${s.title || 'بدون عنوان'}» یک مرحله کاری معتبر انتخاب کنید.`);
    if (s.trigger === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(s.date ?? '')) errs.push(`تاریخ پرداخت مرحله «${s.title || 'بدون عنوان'}» را مشخص کنید.`);
    if (!Number.isInteger(s.dueDays) || s.dueDays < 0 || s.dueDays > 90) errs.push(`مهلت پرداخت مرحله «${s.title || 'بدون عنوان'}» باید بین ۰ تا ۹۰ روز باشد.`);
  }
  const sum = percentSum(plan);
  if (sum !== 100) errs.push(`مجموع درصدها ${sum} است؛ باید دقیقاً ۱۰۰ باشد.`);
  if (total > 0 && plan.stages.some((s) => Math.floor((total * s.percent) / 100) <= 0)) errs.push('مبلغ یکی از مراحل صفر می‌شود؛ درصد یا مبلغ کل را اصلاح کنید.');
  return errs;
}

let counter = 0;
export function uid(prefix = 'id'): string {
  counter = (counter + 1) % 1e6;
  const rnd = typeof crypto !== 'undefined' && 'getRandomValues' in crypto ? Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('') : Math.random().toString(16).slice(2, 10);
  return `${prefix}_${rnd}${counter.toString(36)}`;
}

export const PLAN_PRESETS: { id: string; label: string; stages: Omit<PaymentStage, 'id'>[] }[] = [
  { id: 'p50', label: '۵۰٪ پیش‌پرداخت، ۵۰٪ هنگام تحویل', stages: [
    { title: 'پیش‌پرداخت', percent: 50, trigger: 'signing', dueDays: 2 },
    { title: 'تسویه', percent: 50, trigger: 'delivery', dueDays: 3 },
  ] },
  { id: 'p304030', label: 'سه مرحله‌ای ۳۰ / ۴۰ / ۳۰', stages: [
    { title: 'پیش‌پرداخت', percent: 30, trigger: 'signing', dueDays: 2 },
    { title: 'مرحله میانی', percent: 40, trigger: 'milestone', dueDays: 3 },
    { title: 'تسویه', percent: 30, trigger: 'delivery', dueDays: 3 },
  ] },
  { id: 'p100start', label: 'یکجا هنگام شروع', stages: [{ title: 'پرداخت کامل', percent: 100, trigger: 'signing', dueDays: 2 }] },
  { id: 'p100end', label: 'یکجا هنگام تحویل', stages: [{ title: 'پرداخت کامل', percent: 100, trigger: 'delivery', dueDays: 3 }] },
];

export function planFromPreset(presetId: string, firstMilestoneId?: string): PaymentPlan {
  const p = PLAN_PRESETS.find((x) => x.id === presetId) ?? PLAN_PRESETS[0];
  return {
    id: uid('plan'),
    label: p.label,
    stages: p.stages.map((s) => ({ ...s, id: uid('st'), milestoneId: s.trigger === 'milestone' ? firstMilestoneId : undefined, trigger: s.trigger === 'milestone' && !firstMilestoneId ? 'start' : s.trigger })),
  };
}
