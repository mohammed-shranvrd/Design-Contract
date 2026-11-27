import type { Article, Block, DocModel, DocVariants } from '../doc/types';
import type { ContractData, PaymentPlan } from './model';
import { RIGHTS_LABEL, PORTFOLIO_LABEL } from './model';
import { ARTICLE_TEMPLATES, templateByKey, familyTitleForSpecific, type Piece, type RenderCtx } from './articles';
import { familyById, subtypeOf } from '../catalog/families';
import { faDigits, formatMoney, formatJalaliLong, todayIso } from '../lib/format';
import { stageAmounts } from './payment';
import { triggerText } from './articles';

export interface RenderMeta {
  refCode: string;
  /** ISO date the text is issued (defaults to today, Tehran). */
  issuedOn?: string;
}

interface ResolvedArticle {
  key: string;
  title: string;
  origin: Article['origin'];
  pieces: (ctx: RenderCtx) => Piece[];
}

/** Articles that will appear, in order, after applying enable/disable and data conditions. */
export function resolveArticles(d: ContractData): ResolvedArticle[] {
  const state = new Map(d.clauses.map((c) => [c.key, c]));
  const out: ResolvedArticle[] = [];
  for (const key of d.order) {
    const tpl = templateByKey(key);
    if (tpl) {
      const st = state.get(key);
      const enabled = tpl.optional ? (st?.enabled ?? tpl.defaultEnabled) : true;
      if (!enabled) continue;
      if (tpl.when && !tpl.when(d)) continue;
      const edited = tpl.control === 'editable' && st?.customBody != null && st.customBody.trim() !== '';
      const baseTitle = key === 'specific' ? familyTitleForSpecific(d) : tpl.title;
      const titleEdited = tpl.control === 'editable' && !!st?.customTitle?.trim();
      out.push({
        key,
        title: titleEdited ? st!.customTitle!.trim() : baseTitle,
        origin: edited || titleEdited ? 'edited' : 'template',
        pieces: edited ? () => paragraphsOf(st!.customBody!) : tpl.render,
      });
      continue;
    }
    const custom = d.customClauses.find((c) => c.id === key);
    if (custom && (custom.title.trim() || custom.body.trim())) {
      out.push({ key, title: custom.title.trim() || 'بند اختصاصی', origin: 'custom', pieces: () => paragraphsOf(custom.body) });
    }
  }
  return out;
}

export function paragraphsOf(body: string): Piece[] {
  return body
    .split(/\n\s*\n|\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Default text of an editable template, used to prefill the clause editor. */
export function defaultBodyOf(d: ContractData, key: string): string {
  const tpl = templateByKey(key);
  if (!tpl) return '';
  const fam = familyById(d.family)!;
  const ctx: RenderCtx = { d, fam, plan: d.payment.plans[0] ?? null, ref: refResolver(d) };
  return tpl
    .render(ctx)
    .filter((p): p is string => typeof p === 'string')
    .join('\n\n');
}

function refResolver(d: ContractData) {
  const order = resolveArticles(d).map((a) => a.key);
  return (key: string) => {
    const i = order.indexOf(key);
    return i >= 0 ? `ماده ${faDigits(i + 1)}` : 'این قرارداد';
  };
}

/** Replaces {{ref:key}} tokens written by providers in custom/edited text. */
function resolveTokens(s: string, ref: (k: string) => string) {
  return s.replace(/\{\{ref:([a-z_0-9]+)\}\}/g, (_, k) => ref(k));
}

function piecesToBlocks(num: number, pieces: Piece[], ref: (k: string) => string): { blocks: Block[]; clauses: number } {
  let k = 0;
  const blocks: Block[] = pieces.map((p) => {
    if (typeof p === 'string') {
      k++;
      return { t: 'p', label: `${faDigits(num)}-${faDigits(k)}`, content: [{ text: resolveTokens(p, ref) }] };
    }
    return p;
  });
  return { blocks, clauses: k };
}

export function renderVariant(d: ContractData, plan: PaymentPlan | null, meta: RenderMeta): DocModel {
  const fam = familyById(d.family)!;
  const st = subtypeOf(fam, d.subtype);
  const arts = resolveArticles(d);
  const ref = refResolver(d);
  const issued = meta.issuedOn ?? todayIso();

  // two passes: the closing article prints total article/clause counts
  const build = (counts?: { articles: number; clauses: number }) => {
    let clauses = 0;
    const articles: Article[] = arts.map((a, i) => {
      const ctx: RenderCtx = { d, fam, plan, ref, counts };
      const { blocks, clauses: c } = piecesToBlocks(i + 1, a.pieces(ctx), ref);
      clauses += c;
      return { key: a.key, num: i + 1, title: a.title, blocks, origin: a.origin };
    });
    return { articles, clauses };
  };
  const first = build();
  const { articles } = build({ articles: first.articles.length, clauses: first.clauses });

  const p = d.payment;
  const summaryRows: [string, string][] = [
    ['خدمت', `${st.title} (${fam.title})`],
    ['ارائه‌دهنده', d.parties.provider.tradeName || d.parties.provider.name || '—'],
    ['کارفرما', d.parties.client.name || '—'],
    ['مبلغ کل', formatMoney(p.total, p.unit)],
  ];
  if (plan) {
    const amounts = stageAmounts(p.total, plan);
    summaryRows.push(['روش پرداخت', amounts.map((a) => `${a.stage.title}: ${formatMoney(a.amount, p.unit, false)} — ${triggerText(d, a.stage)}`).join('؛ ')]);
  }
  summaryRows.push(
    ['مدت اجرا', d.family === 'content' && d.subtype === 'package' ? `${faDigits(Number(d.scope.fields.periods) || 1)} دوره` : `${faDigits(d.timeline.durationDays)} روز`],
    ['نوبت‌های اصلاح رایگان', d.revisions.rounds > 0 ? faDigits(d.revisions.rounds) : 'ندارد'],
    ['خروجی‌ها', d.deliverables.map((x) => (x.qty > 1 ? `${x.title} (${faDigits(x.qty)})` : x.title)).join('، ')],
    ['حقوق اثر', RIGHTS_LABEL[d.rights.model]],
    ['فایل‌های قابل ویرایش', d.rights.sourceFiles === 'included' ? 'تحویل می‌شود' : d.rights.sourceFiles === 'extra_fee' ? 'با پرداخت جداگانه' : 'تحویل نمی‌شود'],
    ['نمایش در نمونه‌کار', PORTFOLIO_LABEL[d.rights.portfolio]],
  );

  const editedCount = articles.filter((a) => a.origin !== 'template').length;
  const summary: Block[] = [{ t: 'kv', rows: summaryRows }];
  if (editedCount > 0) {
    summary.push({ t: 'p', tone: 'note', content: [{ text: `${faDigits(editedCount)} ماده از این قرارداد توسط ارائه‌دهنده نوشته یا ویرایش شده است و با نشان مشخص شده است. این مواد را با دقت بیشتری مطالعه کنید.` }] });
  }

  const doc: DocModel = {
    docVersion: 1,
    title: `قرارداد ${d.title.trim() || st.title}`,
    subtitle: `${fam.title} — ${st.title}`,
    meta: [
      ['شماره قرارداد', meta.refCode],
      ['تاریخ تنظیم متن', formatJalaliLong(issued)],
      ['ارائه‌دهنده', d.parties.provider.tradeName || d.parties.provider.name || '—'],
      ['کارفرما', d.parties.client.name || '—'],
    ],
    summary,
    preamble: [{ t: 'p', content: [{ text: 'این قرارداد بر اساس ماده ۱۰ قانون مدنی و سایر قوانین و مقررات مربوط، میان طرفین مذکور در ماده ۱ منعقد می‌شود و مفاد آن برای طرفین لازم‌الاجراست.' }] }],
    articles,
    closing: [],
  };
  if (plan && p.mode === 'choice') {
    const amounts = stageAmounts(p.total, plan);
    doc.choice = { key: plan.id, label: plan.label, lines: amounts.map((a) => `${a.stage.title}: ${formatMoney(a.amount, p.unit, false)} — ${triggerText(d, a.stage)}`) };
  }
  return doc;
}

/** All variants that will be frozen in a version: one per offered payment plan. */
export function renderVariants(d: ContractData, meta: RenderMeta): DocVariants {
  if (d.payment.mode === 'choice' && d.payment.plans.length > 1) {
    const out: DocVariants = {};
    for (const plan of d.payment.plans) out[plan.id] = renderVariant(d, plan, meta);
    return out;
  }
  const plan = d.payment.plans[0] ?? null;
  return { [plan?.id ?? 'default']: renderVariant(d, plan, meta) };
}

export { ARTICLE_TEMPLATES };
