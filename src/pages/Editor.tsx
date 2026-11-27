import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, Eye, ListChecks, Plus, Trash2 } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import { Button, Card, Field, Input, Textarea, Select, Banner, Badge } from "../components/ui";
import {
  type ContractData,
  type Party,
  type PaymentPlan,
  FAMILIES,
  familyById,
  visibleFields,
  newContractData,
  hydrate,
  validateContract,
  DELIVERABLES,
  DELIVERABLE_KIND_LABEL,
  PAYMENT_TRIGGER_LABEL,
  RIGHTS_LABEL,
  PORTFOLIO_LABEL,
  stageAmounts,
  percentSum,
  planFromPreset,
  PLAN_PRESETS,
  validatePlan,
  emptyParty,
  uid,
  type Issue,
  type SectionId,
} from "../lib/contract";
import { faDigits, faPercent, formatMoney, rialToUnit, unitToRial, unitLabel } from "../lib/format";
import { usePageTitle } from "../hooks/usePageTitle";

type DraftRow = {
  id: string;
  family: string;
  subtype: string;
  title: string;
  status: string;
  draft: ContractData | null;
  draft_rev: number;
  ref_code: string;
};

const TABS: { id: string; label: string }[] = [
  { id: "service", label: "خدمت" },
  { id: "parties", label: "طرفین" },
  { id: "scope", label: "موضوع و محدوده" },
  { id: "deliverables", label: "خروجی‌ها" },
  { id: "timeline", label: "زمان‌بندی" },
  { id: "revisions", label: "اصلاحات" },
  { id: "payment", label: "مبلغ و پرداخت" },
  { id: "rights", label: "حقوق و مالکیت" },
  { id: "terms", label: "شرایط عمومی" },
  { id: "clauses", label: "بندها" },
  { id: "review", label: "بازبینی و ارسال" },
];

const SECTION_TAB: Record<SectionId, string> = {
  parties: "parties",
  scope: "scope",
  deliverables: "deliverables",
  timeline: "timeline",
  money: "payment",
  rights: "rights",
  clauses: "clauses",
};

export function EditorPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const [data, setData] = useState<ContractData | null>(null);
  const [row, setRow] = useState<DraftRow | null>(null);
  const [rev, setRev] = useState(0);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [conflict, setConflict] = useState(false);
  const saveTimer = useRef<number | null>(null);
  const loadedRef = useRef(false);
  usePageTitle(row?.ref_code ? `ویرایش قرارداد ${row.ref_code}` : "قرارداد جدید");

  useEffect(() => {
    if (!id || loadedRef.current) return;
    loadedRef.current = true;
    supabase
      .from("contracts")
      .select("id,family,subtype,title,status,draft,draft_rev,ref_code")
      .eq("id", id)
      .single()
      .then(({ data: r, error }) => {
        if (error || !r) {
          nav("/app");
          return;
        }
        const rr = r as DraftRow;
        setRow(rr);
        setRev(rr.draft_rev);
        if (rr.draft && rr.draft.family) {
          setData(hydrate(rr.draft));
        } else {
          const provider = { ...emptyParty(), name: (user?.user_metadata?.display_name as string) || "", email: user?.email || "" };
          setData(newContractData(rr.family as ContractData["family"], rr.subtype, provider));
        }
      });
  }, [id]);

  const patch = useCallback((p: Partial<ContractData>) => setData((d) => (d ? { ...d, ...p } : d)), []);

  // Debounced autosave — draft column only; draft_rev increments for optimistic concurrency.
  const dataRef = useRef(data);
  dataRef.current = data;
  useEffect(() => {
    if (!data || !id) return;
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    setSaving(true);
    saveTimer.current = window.setTimeout(async () => {
      const cur = dataRef.current!;
      const { error } = await supabase
        .from("contracts")
        .update({ draft: cur, title: cur.title, family: cur.family, subtype: cur.subtype, draft_rev: rev + 1 })
        .eq("id", id);
      if (error) {
        if (error.code === "40001" || error.message.includes("conflict") || error.message.includes("draft_rev")) setConflict(true);
      } else {
        setRev((x) => x + 1);
        setConflict(false);
      }
      setSaving(false);
      setSavedAt(Date.now());
    }, 900);
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [data, id, rev]);

  const issues = useMemo(() => (data ? validateContract(data) : []), [data]);

  /** field key → first message, for inline errors next to inputs. */
  const fieldErrors = useMemo(() => {
    const m = new Map<string, string>();
    for (const i of issues) if (i.field) m.set(i.field, i.message);
    return m;
  }, [issues]);
  const errOf = (key: string) => fieldErrors.get(key);

  if (!data || !row) return <div className="max-w-3xl mx-auto py-16 text-center text-ink-400 text-sm">بارگذاری قرارداد…</div>;

  const go = (d: 1 | -1) => {
    setStep((s) => Math.min(TABS.length - 1, Math.max(0, s + d)));
    window.scrollTo({ top: 0 });
  };

  const progress = ((step + 1) / TABS.length) * 100;
  const isReview = TABS[step].id === "review";

  return (
    <div className="max-w-5xl mx-auto px-4 py-5">
      {/* header: title + save state */}
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <div className="min-w-0 flex-1">
          <input
            value={data.title}
            onChange={(e) => patch({ title: e.target.value })}
            placeholder="عنوان پروژه (مثلاً طراحی لوگوی کافه نارنج)"
            aria-label="عنوان پروژه"
            className="text-lg font-bold bg-transparent outline-none border-b border-dashed border-ink-300 focus:border-brand-500 w-full max-w-md"
          />
          <div className="text-xs text-ink-400 num mt-1">{row.ref_code}</div>
        </div>
        <div className="flex items-center gap-2">
          {conflict && <Badge tone="red">تداخل ذخیره — صفحه را دوباره باز کنید</Badge>}
          <span className="text-xs text-ink-400" role="status">
            {saving ? "در حال ذخیره…" : savedAt ? "ذخیره شد ✓" : "ذخیره خودکار فعال است"}
          </span>
        </div>
      </div>

      {/* progress */}
      <div className="mb-4" aria-label={`گام ${faDigits(step + 1)} از ${faDigits(TABS.length)}: ${TABS[step].label}`}>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-brand-700">
            گام {faDigits(step + 1)} از {faDigits(TABS.length)} — {TABS[step].label}
          </span>
          {issues.length > 0 && step < TABS.length - 1 && (
            <span className="text-xs text-danger-700">{faDigits(issues.length)} مورد تکمیل‌نشده</span>
          )}
        </div>
        <div className="h-1.5 rounded-full bg-ink-200 overflow-hidden">
          <div className="h-full bg-brand-600 rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
        </div>
        <div className="flex gap-1 mt-2 overflow-x-auto pb-1" role="tablist" aria-label="مراحل قرارداد">
          {TABS.map((t, i) => {
            const n = issues.filter((x) => SECTION_TAB[x.section] === t.id).length;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={step === i}
                onClick={() => setStep(i)}
                className={`whitespace-nowrap px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                  step === i
                    ? "bg-brand-700 text-white"
                    : i < step
                      ? "bg-ok-50 text-ok-700 border border-ok-500/30"
                      : "bg-white text-ink-500 border border-ink-200 hover:border-ink-300"
                }`}
              >
                {i < step && <Check size={11} className="inline -mt-0.5 ml-1" aria-hidden />}
                {t.label}
                {n > 0 && <span className="num mr-1.5 text-[10px] text-danger-700">{faDigits(n)}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* step body */}
      <div className="min-w-0">
        {step === 0 && <ServiceSection data={data} patch={patch} />}
        {step === 1 && <PartiesSection data={data} patch={patch} errOf={errOf} />}
        {step === 2 && <ScopeSection data={data} patch={patch} errOf={errOf} />}
        {step === 3 && <DeliverablesSection data={data} patch={patch} />}
        {step === 4 && <TimelineSection data={data} patch={patch} />}
        {step === 5 && <RevisionsSection data={data} patch={patch} />}
        {step === 6 && <PaymentSection data={data} patch={patch} />}
        {step === 7 && <RightsSection data={data} patch={patch} />}
        {step === 8 && <TermsSection data={data} patch={patch} />}
        {step === 9 && <ClausesSection data={data} patch={patch} issues={issues} />}
        {isReview && <ReviewStep data={data} issues={issues} contractId={id!} />}

        {/* wizard nav */}
        <div className="flex items-center justify-between gap-2 mt-6">
          <Button variant="ghost" onClick={() => go(-1)} disabled={step === 0}>
            <ArrowRight size={16} aria-hidden />
            مرحله قبل
          </Button>
          {step < TABS.length - 1 ? (
            <Button onClick={() => go(1)}>
              مرحله بعد
              <ArrowLeft size={16} aria-hidden />
            </Button>
          ) : (
            <Link to={`/app/c/${id}/preview`}>
              <Button>
                <Eye size={16} aria-hidden />
                پیش‌نمایش و ارسال برای سفارش‌دهنده
              </Button>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

// ---- step 1: service --------------------------------------------------------

function ServiceSection({ data, patch }: { data: ContractData; patch: (p: Partial<ContractData>) => void }) {
  return (
    <Card>
      <Field label="گروه خدمت" required>
        <Select
          value={data.family}
          onChange={(e) => {
            const f = familyById(e.target.value)!;
            patch({ family: f.id as ContractData["family"], subtype: f.subtypes[0].id });
          }}
        >
          {FAMILIES.map((f) => (
            <option key={f.id} value={f.id}>{f.title}</option>
          ))}
        </Select>
      </Field>
      <Field label="زیرخدمت دقیق" required hint="هر زیرخدمت فرم و بندهای مخصوص خودش را دارد؛ خدمات مشابه عمداً جدا هستند تا محدوده کار ابهام نگیرد.">
        <Select value={data.subtype} onChange={(e) => patch({ subtype: e.target.value })}>
          {familyById(data.family)!.subtypes.map((s) => (
            <option key={s.id} value={s.id}>{s.title}</option>
          ))}
        </Select>
      </Field>
      <p className="text-xs text-ink-500 mb-3 bg-ink-50 border border-ink-100 rounded-xl px-3 py-2.5 leading-6">
        {familyById(data.family)!.subtypes.find((s) => s.id === data.subtype)?.description}
      </p>
      <Field label="خلاصه موضوع پروژه" hint="در یکی دو جمله بنویسید سفارش‌دهنده در نهایت چه چیزی دریافت می‌کند.">
        <Textarea rows={3} value={data.scope.summary} onChange={(e) => patch({ scope: { ...data.scope, summary: e.target.value } })} />
      </Field>
    </Card>
  );
}

// ---- step 2: parties --------------------------------------------------------

function PartyForm({
  party,
  onChange,
  kind,
  errOf,
}: {
  party: Party;
  onChange: (p: Party) => void;
  kind: "provider" | "client";
  errOf: (key: string) => string | undefined;
}) {
  const set = (p: Partial<Party>) => onChange({ ...party, ...p });
  const legal = party.personType === "legal";
  const label = kind === "provider" ? "ارائه‌دهنده (شما)" : "سفارش‌دهنده";
  return (
    <Card className="mb-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold">{label}</h3>
        <Select value={party.personType} onChange={(e) => set({ personType: e.target.value as Party["personType"] })} className="w-44" aria-label="نوع شخص">
          <option value="natural">شخص حقیقی</option>
          <option value="legal">شخص حقوقی</option>
        </Select>
      </div>
      <div className="grid sm:grid-cols-2 gap-x-4">
        <Field label={legal ? "نام ثبت‌شده شخص حقوقی" : "نام و نام خانوادگی"} required error={errOf(`${kind}.name`)}>
          <Input value={party.name} invalid={!!errOf(`${kind}.name`)} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        {kind === "provider" && (
          <Field label="نام تجاری / استودیو (اختیاری)">
            <Input value={party.tradeName} onChange={(e) => set({ tradeName: e.target.value })} />
          </Field>
        )}
        <Field label="ایمیل" required hint="ابلاغ نسخه‌ها و اطلاع‌ها از این ایمیل انجام می‌شود." error={errOf(`${kind}.email`)}>
          <Input type="email" dir="ltr" value={party.email} invalid={!!errOf(`${kind}.email`)} onChange={(e) => set({ email: e.target.value })} />
        </Field>
        <Field label="تلفن (اختیاری)" error={errOf(`${kind}.phone`)}>
          <Input dir="ltr" value={party.phone} invalid={!!errOf(`${kind}.phone`)} onChange={(e) => set({ phone: e.target.value })} />
        </Field>
        {legal ? (
          <>
            <Field label="شناسه ملی (۱۱ رقم)" error={errOf(`${kind}.nationalId`)}>
              <Input dir="ltr" value={party.nationalId} invalid={!!errOf(`${kind}.nationalId`)} onChange={(e) => set({ nationalId: e.target.value })} />
            </Field>
            <Field label="شماره ثبت (اختیاری)">
              <Input dir="ltr" value={party.registrationNo} onChange={(e) => set({ registrationNo: e.target.value })} />
            </Field>
            <Field label="نام نماینده مجاز" required error={errOf(`${kind}.representative`)}>
              <Input value={party.representative} invalid={!!errOf(`${kind}.representative`)} onChange={(e) => set({ representative: e.target.value })} />
            </Field>
            <Field label="سمت نماینده">
              <Input value={party.representativeTitle} onChange={(e) => set({ representativeTitle: e.target.value })} />
            </Field>
          </>
        ) : (
          <Field label="کد ملی (اختیاری)" hint="برای شناسایی دقیق طرفین؛ در متن قرارداد همین به‌عنوان مشخصه درج می‌شود." error={errOf(`${kind}.nationalId`)}>
            <Input dir="ltr" value={party.nationalId} invalid={!!errOf(`${kind}.nationalId`)} onChange={(e) => set({ nationalId: e.target.value })} />
          </Field>
        )}
        <Field label="نشانی (اختیاری)">
          <Input value={party.address} onChange={(e) => set({ address: e.target.value })} />
        </Field>
      </div>
    </Card>
  );
}

function PartiesSection({
  data,
  patch,
  errOf,
}: {
  data: ContractData;
  patch: (p: Partial<ContractData>) => void;
  errOf: (key: string) => string | undefined;
}) {
  return (
    <div>
      <PartyForm party={data.parties.provider} kind="provider" onChange={(p) => patch({ parties: { ...data.parties, provider: p } })} errOf={errOf} />
      <PartyForm party={data.parties.client} kind="client" onChange={(p) => patch({ parties: { ...data.parties, client: p } })} errOf={errOf} />
    </div>
  );
}

// ---- step 3: scope + service items -----------------------------------------

function ScopeSection({
  data,
  patch,
  errOf,
}: {
  data: ContractData;
  patch: (p: Partial<ContractData>) => void;
  errOf: (key: string) => string | undefined;
}) {
  const fam = familyById(data.family)!;
  const fields = visibleFields(fam, data.subtype, data.scope.fields);
  const setField = (fid: string, v: ContractData["scope"]["fields"][string]) =>
    patch({ scope: { ...data.scope, fields: { ...data.scope.fields, [fid]: v } } });
  const items = data.serviceItems ?? [];

  const addItem = () =>
    patch({
      serviceItems: [...items, { id: uid("it"), subtypeId: `${data.family}:${data.subtype}`, title: "", note: "", qty: 1 }],
    });
  const updItem = (id: string, p: Partial<NonNullable<ContractData["serviceItems"]>[number]>) =>
    patch({ serviceItems: items.map((x) => (x.id === id ? { ...x, ...p } : x)) });
  const delItem = (id: string) => patch({ serviceItems: items.filter((x) => x.id !== id) });

  return (
    <Card>
      {fields.length === 0 ? (
        <p className="text-sm text-ink-400 mb-3">برای این زیرخدمت فیلد اختصاصی تعریف نشده است.</p>
      ) : (
        fields.map((f) => (
          <Field key={f.id} label={f.label + (f.required ? "" : " (اختیاری)")} hint={f.help} required={f.required} error={errOf(`fields.${f.id}`)}>
            {f.type === "textarea" ? (
              <Textarea rows={3} value={String(data.scope.fields[f.id] ?? "")} invalid={!!errOf(`fields.${f.id}`)} onChange={(e) => setField(f.id, e.target.value)} />
            ) : f.type === "number" ? (
              <Input
                type="number"
                dir="ltr"
                value={String(data.scope.fields[f.id] ?? "")}
                invalid={!!errOf(`fields.${f.id}`)}
                onChange={(e) => setField(f.id, e.target.value === "" ? "" : Number(e.target.value))}
              />
            ) : f.type === "boolean" ? (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={!!data.scope.fields[f.id]} onChange={(e) => setField(f.id, e.target.checked)} />
                <span>{f.help || "بله"}</span>
              </label>
            ) : f.type === "select" ? (
              <Select value={String(data.scope.fields[f.id] ?? "")} onChange={(e) => setField(f.id, e.target.value)}>
                <option value="">— انتخاب کنید —</option>
                {f.options?.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </Select>
            ) : f.type === "multiselect" ? (
              <div className="flex flex-wrap gap-2">
                {(f.options ?? []).map((o) => {
                  const arr = (data.scope.fields[f.id] as string[]) ?? [];
                  const on = arr.includes(o.value);
                  return (
                    <button
                      key={o.value}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setField(f.id, on ? arr.filter((x) => x !== o.value) : [...arr, o.value])}
                      className={`px-3 py-1.5 rounded-full text-sm border transition ${on ? "bg-brand-700 text-white border-brand-700" : "bg-white text-ink-600 border-ink-300 hover:border-ink-400"}`}
                    >
                      {o.label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <Input value={String(data.scope.fields[f.id] ?? "")} invalid={!!errOf(`fields.${f.id}`)} onChange={(e) => setField(f.id, e.target.value)} />
            )}
          </Field>
        ))
      )}
      <Field label="آنچه سفارش‌دهنده فراهم می‌کند" hint="مواد اولیه، دسترسی‌ها، محتوا یا اطلاعات لازم از سمت او.">
        <Textarea rows={2} value={data.scope.clientProvides} onChange={(e) => patch({ scope: { ...data.scope, clientProvides: e.target.value } })} />
      </Field>
      <Field label="خارج از محدوده قرارداد" hint="کارهایی که انجام داده نمی‌شود تا انتظار طرفین روشن باشد.">
        <Textarea rows={2} value={data.scope.outOfScope} onChange={(e) => patch({ scope: { ...data.scope, outOfScope: e.target.value } })} />
      </Field>

      {/* multi-service items */}
      <div className="border-t border-ink-100 pt-4 mt-2">
        <div className="flex items-center justify-between mb-1.5">
          <h3 className="font-bold text-sm">آیتم‌های خدمت اضافه</h3>
          <Button variant="subtle" size="sm" onClick={addItem}>
            <Plus size={14} aria-hidden />
            افزودن آیتم
          </Button>
        </div>
        <p className="text-xs text-ink-500 mb-3 leading-6">
          اگر این قرارداد چند خدمت مستقل را پوشش می‌دهد، هر آیتم را جدا اضافه کنید؛ شرح و تعداد هر آیتم به‌صورت جدول در ماده موضوع قرارداد می‌آید.
        </p>
        {items.length === 0 && <p className="text-xs text-ink-400">آیتمی اضافه نشده است.</p>}
        {items.map((it) => {
          const [famId, subId] = it.subtypeId.split(":");
          const itFam = familyById(famId ?? "") ?? fam;
          return (
            <Card key={it.id} className="mb-3 !shadow-none !border-ink-200">
              <div className="grid sm:grid-cols-2 gap-x-4">
                <Field label="گروه خدمت">
                  <Select
                    value={famId}
                    onChange={(e) => {
                      const nf = familyById(e.target.value)!;
                      updItem(it.id, { subtypeId: `${nf.id}:${nf.subtypes[0].id}` });
                    }}
                  >
                    {FAMILIES.map((f) => (
                      <option key={f.id} value={f.id}>{f.title}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="زیرخدمت">
                  <Select value={subId} onChange={(e) => updItem(it.id, { subtypeId: `${itFam.id}:${e.target.value}` })}>
                    {itFam.subtypes.map((s) => (
                      <option key={s.id} value={s.id}>{s.title}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="عنوان آیتم" required error={errOf(`items.${it.id}`)}>
                  <Input value={it.title} invalid={!!errOf(`items.${it.id}`)} onChange={(e) => updItem(it.id, { title: e.target.value })} />
                </Field>
                <Field label="تعداد">
                  <Input type="number" dir="ltr" min={1} value={it.qty} onChange={(e) => updItem(it.id, { qty: Math.max(1, Number(e.target.value) || 1) })} />
                </Field>
              </div>
              <Field label="شرح و محدوده این آیتم">
                <Textarea rows={2} value={it.note} onChange={(e) => updItem(it.id, { note: e.target.value })} />
              </Field>
              <button className="flex items-center gap-1 text-danger-700 text-xs hover:underline" onClick={() => delItem(it.id)}>
                <Trash2 size={13} aria-hidden />
                حذف آیتم
              </button>
            </Card>
          );
        })}
      </div>
    </Card>
  );
}

// ---- step 4: deliverables ---------------------------------------------------

function DeliverablesSection({ data, patch }: { data: ContractData; patch: (p: Partial<ContractData>) => void }) {
  const included = new Set(data.deliverables.map((d) => d.catalogKey).filter(Boolean));
  const defs = Object.entries(DELIVERABLES);
  const toggle = (key: string) => {
    if (included.has(key)) {
      patch({ deliverables: data.deliverables.filter((d) => d.catalogKey !== key) });
    } else {
      const def = DELIVERABLES[key];
      patch({
        deliverables: [
          ...data.deliverables,
          { id: uid("dl"), catalogKey: key, title: def.title, description: def.description, qty: def.defaultQty ?? 1, formats: def.formats, kind: def.kind },
        ],
      });
    }
  };
  const update = (id: string, p: Partial<ContractData["deliverables"][number]>) =>
    patch({ deliverables: data.deliverables.map((d) => (d.id === id ? { ...d, ...p } : d)) });
  return (
    <Card>
      <p className="text-sm text-ink-500 mb-3">
        خروجی‌هایی که سفارش‌دهنده دریافت می‌کند را انتخاب و ساده توضیح دهید؛ همین متن در قرارداد چاپ می‌شود.
        تحویل خروجی نهایی به‌معنی تحویل فایل قابل ویرایش نیست — مگر آنکه صریحاً انتخاب شود.
      </p>
      <div className="grid sm:grid-cols-2 gap-2 mb-4 max-h-96 overflow-y-auto p-1">
        {defs.map(([key, d]) => {
          const on = included.has(key);
          return (
            <button
              key={key}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(key)}
              className={`text-right p-3 rounded-xl border text-sm transition ${on ? "bg-brand-700 text-white border-brand-700" : "bg-white border-ink-200 hover:border-ink-400"}`}
            >
              <div className="font-semibold">{d.title}</div>
              <div className={`text-xs mt-0.5 ${on ? "text-brand-100" : "text-ink-400"}`}>{DELIVERABLE_KIND_LABEL[d.kind]}</div>
            </button>
          );
        })}
      </div>
      <h3 className="font-bold mb-2 text-sm">جزئیات خروجی‌های انتخاب‌شده</h3>
      {data.deliverables.length === 0 && <p className="text-sm text-ink-400">هنوز خروجی‌ای انتخاب نشده است.</p>}
      {data.deliverables.map((d) => (
        <Card key={d.id} className="mb-3 !shadow-none">
          <div className="flex items-center justify-between mb-2 gap-2 flex-wrap">
            <span className="font-semibold text-sm">{d.title}</span>
            <div className="flex items-center gap-2">
              <span className="text-xs text-ink-400">تعداد</span>
              <Input type="number" dir="ltr" className="w-20" min={1} value={d.qty} onChange={(e) => update(d.id, { qty: Math.max(1, Number(e.target.value) || 1) })} />
            </div>
          </div>
          <Field label="توضیح ساده برای سفارش‌دهنده">
            <Textarea rows={2} value={d.description} onChange={(e) => update(d.id, { description: e.target.value })} />
          </Field>
          <Field label="فرمت تحویل" hint="مثلاً «AI, PDF، PNG با پس‌زمینه شفاف»">
            <Input value={d.formats} onChange={(e) => update(d.id, { formats: e.target.value })} />
          </Field>
        </Card>
      ))}
    </Card>
  );
}

// ---- step 5: timeline -------------------------------------------------------

function TimelineSection({ data, patch }: { data: ContractData; patch: (p: Partial<ContractData>) => void }) {
  const t = data.timeline;
  const set = (p: Partial<typeof t>) => patch({ timeline: { ...t, ...p } });
  return (
    <Card>
      <div className="grid sm:grid-cols-2">
        <Field label="مدت اجرا (روز کاری)" hint="از شروع کار تا تحویل نهایی.">
          <Input type="number" dir="ltr" min={0} value={t.durationDays} onChange={(e) => set({ durationDays: Number(e.target.value) || 0 })} />
        </Field>
        <Field label="مهلت پاسخ سفارش‌دهنده به هر نسخه (روز)" hint="پس از این مهلت بدون پاسخ، طبق قرارداد نسخه تأییدشده تلقی می‌شود.">
          <Input type="number" dir="ltr" min={0} value={t.clientResponseDays} onChange={(e) => set({ clientResponseDays: Number(e.target.value) || 0 })} />
        </Field>
      </div>
      <Field label="شروع کار">
        <Select value={t.startMode} onChange={(e) => set({ startMode: e.target.value as typeof t.startMode })}>
          <option value="on_agreement">بلافاصله پس از توافق</option>
          <option value="on_prepayment">پس از دریافت پیش‌پرداخت</option>
          <option value="date">در تاریخ مشخص</option>
        </Select>
      </Field>
      {t.startMode === "date" && (
        <Field label="تاریخ شروع">
          <Input type="date" dir="ltr" value={t.startDate} onChange={(e) => set({ startDate: e.target.value })} />
        </Field>
      )}
      <h3 className="font-bold mt-3 mb-1.5 text-sm">مراحل کاری</h3>
      <p className="text-xs text-ink-500 mb-2.5 leading-6">
        برای پرداخت مرحله‌ای و تعهد زمانی. مثلاً «تحویل سه پیش‌نویس اول». مهلت هر مرحله از دریافت اطلاعات لازم از سفارش‌دهنده هم تأثیر می‌پذیرد.
      </p>
      {t.milestones.map((m, i) => (
        <div key={m.id} className="flex items-center gap-2 mb-2">
          <Input
            className="flex-1"
            value={m.title}
            placeholder={`عنوان مرحله ${faDigits(i + 1)}`}
            aria-label={`عنوان مرحله ${faDigits(i + 1)}`}
            onChange={(e) => set({ milestones: t.milestones.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })}
          />
          <Input
            type="number"
            dir="ltr"
            className="w-24"
            title="روز نسبت به شروع"
            aria-label="روز نسبت به شروع"
            value={m.dayOffset}
            onChange={(e) => set({ milestones: t.milestones.map((x, j) => (j === i ? { ...x, dayOffset: Number(e.target.value) || 0 } : x)) })}
          />
          {t.milestones.length > 1 && (
            <button className="text-danger-700 text-xs px-2 hover:underline" onClick={() => set({ milestones: t.milestones.filter((_, j) => j !== i) })}>
              حذف
            </button>
          )}
        </div>
      ))}
      <Button variant="subtle" onClick={() => set({ milestones: [...t.milestones, { id: uid("ms"), title: "", dayOffset: 0 }] })}>
        <Plus size={14} aria-hidden />
        مرحله کاری
      </Button>
    </Card>
  );
}

// ---- step 6: revisions ------------------------------------------------------

function RevisionsSection({ data, patch }: { data: ContractData; patch: (p: Partial<ContractData>) => void }) {
  const r = data.revisions;
  const set = (p: Partial<typeof r>) => patch({ revisions: { ...r, ...p } });
  const unit = data.payment.unit;
  return (
    <Card>
      <div className="grid sm:grid-cols-2">
        <Field label="تعداد نوبت اصلاح رایگان" hint="هر نوبت = یک دور دریافت بازخورد جمع‌شده و اعمال تغییرات.">
          <Input type="number" dir="ltr" min={0} value={r.rounds} onChange={(e) => set({ rounds: Number(e.target.value) || 0 })} />
        </Field>
        <Field label="مهلت تأیید نهایی سفارش‌دهنده (روز)">
          <Input type="number" dir="ltr" min={0} value={r.approvalDays} onChange={(e) => set({ approvalDays: Number(e.target.value) || 0 })} />
        </Field>
      </div>
      <Field label="تعریف یک «نوبت اصلاح»" hint="مثلاً: در هر نوبت، سفارش‌دهنده همه بازخوردها را جمع‌شده در یک فهرست اعلام می‌کند.">
        <Textarea rows={2} value={r.roundDefinition} onChange={(e) => set({ roundDefinition: e.target.value })} />
      </Field>
      <label className="flex items-center gap-2 text-sm mb-3">
        <input type="checkbox" checked={r.deemedApproval} onChange={(e) => set({ deemedApproval: e.target.checked })} />
        <span>پس از پایان مهلت تأیید بدون پاسخ، خروجی «تأییدشده» تلقی شود.</span>
      </label>
      <Field label="اصلاحات خارج از محدوده" hint="اصلاح یعنی پایبندی به طرح تأییدشده؛ تغییر مسیر یا افزایش محدوده، کار جدید است.">
        <Select value={r.extraMode} onChange={(e) => set({ extraMode: e.target.value as typeof r.extraMode })}>
          <option value="quote">با استعلام قیمت جداگانه</option>
          <option value="per_round">مبلغ ثابت به ازای هر نوبت اضافه</option>
          <option value="hourly">محاسبه ساعتی</option>
          <option value="none">بدون تعرفه (توافق بعدی)</option>
        </Select>
      </Field>
      {(r.extraMode === "per_round" || r.extraMode === "hourly") && (
        <Field label={`مبلغ (${unitLabel(unit)})`} hint={r.extraMode === "per_round" ? "به ازای هر نوبت اضافه" : "به ازای هر ساعت"}>
          <Input type="number" dir="ltr" min={0} value={rialToUnit(r.extraFee, unit)} onChange={(e) => set({ extraFee: unitToRial(Number(e.target.value) || 0, unit) })} />
        </Field>
      )}
    </Card>
  );
}

// ---- step 7: payment --------------------------------------------------------

function PaymentSection({ data, patch }: { data: ContractData; patch: (p: Partial<ContractData>) => void }) {
  const p = data.payment;
  const setP = (np: Partial<typeof p>) => patch({ payment: { ...p, ...np } });
  const plans = p.mode === "choice" ? p.plans : p.plans.slice(0, 1);

  const setPlan = (idx: number, np: Partial<PaymentPlan>) =>
    setP({ plans: p.plans.map((pl, i) => (i === idx ? { ...pl, ...np } : pl)) });
  const setStage = (pi: number, si: number, np: Partial<PaymentPlan["stages"][number]>) =>
    setP({ plans: p.plans.map((pl, i) => (i === pi ? { ...pl, stages: pl.stages.map((s, j) => (j === si ? { ...s, ...np } : s)) } : pl)) });

  return (
    <Card>
      <p className="text-xs text-ink-500 mb-3 bg-ink-50 border border-ink-100 rounded-xl px-3 py-2.5 leading-6">
        پرداخت بیرون از سامانه و بین خود طرفین انجام می‌شود؛ این بخش فقط توافق درباره مبلغ و مراحل را ثبت می‌کند.
        الگوهای زیر فقط پیشنهادند — درصدها را متناسب با پروژه خودتان تغییر دهید.
      </p>
      <div className="grid sm:grid-cols-2">
        <Field label="واحد پول">
          <Select value={p.unit} onChange={(e) => setP({ unit: e.target.value as typeof p.unit })}>
            <option value="toman">تومان</option>
            <option value="rial">ریال</option>
          </Select>
        </Field>
        <Field label={`مبلغ کل قرارداد (${unitLabel(p.unit)})`}>
          <Input type="number" dir="ltr" min={0} value={rialToUnit(p.total, p.unit)} onChange={(e) => setP({ total: unitToRial(Number(e.target.value) || 0, p.unit) })} />
        </Field>
      </div>
      <p className="text-sm text-ink-500 mb-1">معادل عددی: <span className="num">{formatMoney(p.total, p.unit)}</span></p>
      <Field label="مالیات بر ارزش افزوده">
        <Select value={p.vat} onChange={(e) => setP({ vat: e.target.value as typeof p.vat })}>
          <option value="not_applicable">مشمول نیست</option>
          <option value="included">در مبلغ گنجانده شده</option>
          <option value="excluded">جدا از مبلغ محاسبه می‌شود</option>
        </Select>
      </Field>
      <Field label="روش ارائه پرداخت به سفارش‌دهنده">
        <Select value={p.mode} onChange={(e) => setP({ mode: e.target.value as typeof p.mode })}>
          <option value="fixed">یک روش ثابت</option>
          <option value="choice">سفارش‌دهنده از میان چند روش انتخاب می‌کند</option>
        </Select>
      </Field>
      {p.mode === "choice" && (
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <span className="text-sm text-ink-500">افزودن الگو:</span>
          {PLAN_PRESETS.map((preset) => (
            <button
              key={preset.id}
              className="text-xs px-2 py-1 rounded-lg border border-ink-300 hover:bg-ink-50 transition"
              onClick={() =>
                setP({ plans: p.plans.some((pl) => pl.id.endsWith(preset.id)) ? p.plans : [...p.plans, planFromPreset(preset.id, data.timeline.milestones[0]?.id)] })
              }
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      {plans.map((pl, pi) => {
        const amounts = stageAmounts(p.total, pl);
        const sum = percentSum(pl);
        const errs = validatePlan(pl, p.total, data.timeline.milestones.map((m) => m.id));
        const realIdx = p.plans.findIndex((x) => x.id === pl.id);
        return (
          <Card key={pl.id} className="mb-3 !shadow-none">
            <div className="flex items-center justify-between mb-2 gap-2">
              <Input className="font-semibold" aria-label="عنوان روش پرداخت" value={pl.label} onChange={(e) => setPlan(realIdx, { label: e.target.value })} />
              {p.mode === "choice" && p.plans.length > 1 && (
                <button className="text-danger-700 text-xs px-2 hover:underline" onClick={() => setP({ plans: p.plans.filter((_, i) => i !== realIdx) })}>
                  حذف روش
                </button>
              )}
            </div>
            {pl.stages.map((s, si) => (
              <div key={s.id} className="flex items-center gap-2 mb-2 flex-wrap">
                <Input className="w-40" placeholder="عنوان مرحله" aria-label="عنوان مرحله پرداخت" value={s.title} onChange={(e) => setStage(realIdx, si, { title: e.target.value })} />
                <Select className="w-56" value={s.trigger} aria-label="شرط سررسید" onChange={(e) => setStage(realIdx, si, { trigger: e.target.value as PaymentPlan["stages"][number]["trigger"] })}>
                  {Object.entries(PAYMENT_TRIGGER_LABEL).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </Select>
                {s.trigger === "milestone" && (
                  <Select className="w-44" value={s.milestoneId ?? ""} aria-label="مرحله کاری مرتبط" onChange={(e) => setStage(realIdx, si, { milestoneId: e.target.value })}>
                    <option value="">— مرحله کاری —</option>
                    {data.timeline.milestones.map((m) => (
                      <option key={m.id} value={m.id}>{m.title || "بی‌عنوان"}</option>
                    ))}
                  </Select>
                )}
                {s.trigger === "date" && (
                  <Input type="date" dir="ltr" aria-label="تاریخ سررسید" value={s.date ?? ""} onChange={(e) => setStage(realIdx, si, { date: e.target.value })} />
                )}
                <Input type="number" dir="ltr" className="w-20" title="سررسید (روز پس از رخداد)" aria-label="سررسید به روز" value={s.dueDays} onChange={(e) => setStage(realIdx, si, { dueDays: Number(e.target.value) || 0 })} />
                <div className="flex items-center gap-1 w-24">
                  <Input type="number" dir="ltr" aria-label="درصد" value={s.percent} onChange={(e) => setStage(realIdx, si, { percent: Number(e.target.value) || 0 })} />
                  <span>٪</span>
                </div>
                <span className="num text-xs text-ink-500 w-32">{formatMoney(amounts[si]?.amount ?? 0, p.unit, false)}</span>
                {pl.stages.length > 1 && (
                  <button className="text-danger-700 text-xs hover:underline" onClick={() => setPlan(realIdx, { stages: pl.stages.filter((_, j) => j !== si) })}>
                    حذف
                  </button>
                )}
              </div>
            ))}
            <Button variant="subtle" onClick={() => setPlan(realIdx, { stages: [...pl.stages, { id: uid("st"), title: "", percent: 0, trigger: "delivery", dueDays: 0 }] })}>
              <Plus size={14} aria-hidden />
              مرحله پرداخت
            </Button>
            <div className={`mt-2 text-sm num ${Math.round(sum) === 100 ? "text-ok-700" : "text-danger-700"}`}>
              مجموع: {faPercent(sum)} {Math.round(sum) !== 100 && "— باید دقیقاً ۱۰۰٪ باشد"}
            </div>
            {errs.length > 0 && (
              <ul className="text-xs text-danger-700 mt-1 space-y-0.5">
                {errs.map((e, i) => (
                  <li key={i}>• {e}</li>
                ))}
              </ul>
            )}
          </Card>
        );
      })}

      <h3 className="font-bold mt-2 mb-1.5 text-sm">وجه التزام تأخیر در پرداخت</h3>
      <label className="flex items-center gap-2 text-sm mb-2">
        <input
          type="checkbox"
          checked={p.lateDeliveryPenalty.enabled}
          onChange={(e) => setP({ lateDeliveryPenalty: { ...p.lateDeliveryPenalty, enabled: e.target.checked } })}
        />
        <span>در صورت تأخیر سفارش‌دهنده در پرداخت، وجه التزام روزانه محاسبه شود.</span>
      </label>
      {p.lateDeliveryPenalty.enabled && (
        <div className="grid sm:grid-cols-2">
          <Field label="درصد روزانه (نسبت به مبلغ مرحله)">
            <Input type="number" dir="ltr" step="0.1" value={p.lateDeliveryPenalty.percentPerDay} onChange={(e) => setP({ lateDeliveryPenalty: { ...p.lateDeliveryPenalty, percentPerDay: Number(e.target.value) || 0 } })} />
          </Field>
          <Field label="سقف کل (درصد)">
            <Input type="number" dir="ltr" value={p.lateDeliveryPenalty.capPercent} onChange={(e) => setP({ lateDeliveryPenalty: { ...p.lateDeliveryPenalty, capPercent: Number(e.target.value) || 0 } })} />
          </Field>
        </div>
      )}
    </Card>
  );
}

// ---- step 8: rights ---------------------------------------------------------

function RightsSection({ data, patch }: { data: ContractData; patch: (p: Partial<ContractData>) => void }) {
  const rt = data.rights;
  const set = (p: Partial<typeof rt>) => patch({ rights: { ...rt, ...p } });
  const unit = data.payment.unit;
  return (
    <Card>
      <Field label="واگذاری حقوق اثر" hint="حقوق مادی اثر پدیدآور در قانون حمایت از آثار، با تسویه کامل قابل انتقال است؛ متن نهایی برای بازبینی وکیل آماده شده است.">
        <Select value={rt.model} onChange={(e) => set({ model: e.target.value as typeof rt.model })}>
          {Object.entries(RIGHTS_LABEL).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </Select>
      </Field>
      {rt.model !== "transfer" && (
        <p className="text-xs text-ink-500 mb-3 bg-brand-50 border border-brand-100 rounded-xl px-3 py-2.5 leading-6">
          در حالت مجوز، مالکیت اثر نزد ارائه‌دهنده می‌ماند و سفارش‌دهنده فقط مجازِ استفاده در محدوده توافق می‌گیرد.
        </p>
      )}
      <Field label="کاربرد مجاز اثر" hint="مثلاً «استفاده در شبکه‌های اجتماعی و چاپ بروشور». موارد خارج از این توضیح مشمول مجوز نیست.">
        <Textarea rows={2} value={rt.usageScope} onChange={(e) => set({ usageScope: e.target.value })} />
      </Field>
      {rt.model !== "transfer" && (
        <div className="grid sm:grid-cols-2">
          <Field label="مدت مجوز (سال)">
            <Input type="number" dir="ltr" min={1} value={rt.durationYears} onChange={(e) => set({ durationYears: Number(e.target.value) || 1 })} />
          </Field>
          <Field label="قلمرو جغرافیایی">
            <Select value={rt.territory} onChange={(e) => set({ territory: e.target.value as typeof rt.territory })}>
              <option value="iran">ایران</option>
              <option value="worldwide">سراسر جهان</option>
            </Select>
          </Field>
        </div>
      )}
      <Field label="فایل‌های قابل ویرایش (منبع)" hint="تحویل خروجی نهایی به‌معنی تحویل فایل منبع نیست؛ این گزینه مرز را مشخص می‌کند.">
        <Select value={rt.sourceFiles} onChange={(e) => set({ sourceFiles: e.target.value as typeof rt.sourceFiles })}>
          <option value="included">در خروجی‌ها تحویل می‌شود</option>
          <option value="extra_fee">با پرداخت جداگانه</option>
          <option value="not_included">تحویل نمی‌شود</option>
        </Select>
      </Field>
      {rt.sourceFiles === "extra_fee" && (
        <Field label={`مبلغ فایل‌های منبع (${unitLabel(unit)})`}>
          <Input type="number" dir="ltr" min={0} value={rialToUnit(rt.sourceFee, unit)} onChange={(e) => set({ sourceFee: unitToRial(Number(e.target.value) || 0, unit) })} />
        </Field>
      )}
      <Field label="نمایش اثر در نمونه‌کار ارائه‌دهنده" hint="پیش‌فرض، رضایت سفارش‌دهنده نیست؛ این اجازه مستقل و اختیاری است.">
        <Select value={rt.portfolio} onChange={(e) => set({ portfolio: e.target.value as typeof rt.portfolio })}>
          {Object.entries(PORTFOLIO_LABEL).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </Select>
      </Field>
      {rt.portfolio === "after_date" && (
        <Field label="تاریخ مجاز نمایش">
          <Input type="date" dir="ltr" value={rt.portfolioDate} onChange={(e) => set({ portfolioDate: e.target.value })} />
        </Field>
      )}
      <Field label="درج نام / اعتبار ارائه‌دهنده روی اثر">
        <Select value={rt.credit} onChange={(e) => set({ credit: e.target.value as typeof rt.credit })}>
          <option value="not_required">لازم نیست</option>
          <option value="required">الزامی است</option>
        </Select>
      </Field>
      <Field label="دارایی‌های شخص ثالث (فونت، تصویر، موسیقی، کد)" hint="اگر از دارایی متعلق به دیگری استفاده می‌شود، مجوز آن را توضیح دهید؛ قرارداد نمی‌تواند حقی را تضمین کند که ارائه‌دهنده ندارد.">
        <Textarea rows={2} value={rt.thirdParty} onChange={(e) => set({ thirdParty: e.target.value })} />
      </Field>
    </Card>
  );
}

// ---- step 9: terms ----------------------------------------------------------

function TermsSection({ data, patch }: { data: ContractData; patch: (p: Partial<ContractData>) => void }) {
  const tm = data.terms;
  const set = (p: Partial<typeof tm>) => patch({ terms: { ...tm, ...p } });
  return (
    <Card>
      <label className="flex items-center gap-2 text-sm mb-3">
        <input type="checkbox" checked={tm.confidentiality} onChange={(e) => set({ confidentiality: e.target.checked })} />
        <span>ماده محرمانگی در قرارداد گنجانده شود.</span>
      </label>
      {tm.confidentiality && (
        <Field label="مدت محرمانگی (سال)">
          <Input type="number" dir="ltr" min={1} value={tm.confidentialityYears} onChange={(e) => set({ confidentialityYears: Number(e.target.value) || 1 })} />
        </Field>
      )}
      <div className="grid sm:grid-cols-2">
        <Field label="درصد بازگشت در انصراف سفارش‌دهنده" hint="از مبالغ پرداخت‌شده، بابت کار انجام‌شده تا زمان انصراف.">
          <Input type="number" dir="ltr" min={0} max={100} value={tm.cancellationFeePercent} onChange={(e) => set({ cancellationFeePercent: Number(e.target.value) || 0 })} />
        </Field>
        <Field label="مهلت اصلاح تخلف پس از اخطار (روز)">
          <Input type="number" dir="ltr" min={0} value={tm.noticeCureDays} onChange={(e) => set({ noticeCureDays: Number(e.target.value) || 0 })} />
        </Field>
      </div>
      <Field label="فسخ خودکار به‌علت توقف پروژه (روز بی‌تحرکی)">
        <Input type="number" dir="ltr" min={0} value={tm.inactivityDays} onChange={(e) => set({ inactivityDays: Number(e.target.value) || 0 })} />
      </Field>
      <Field label="حل اختلاف">
        <Select value={tm.dispute} onChange={(e) => set({ dispute: e.target.value as typeof tm.dispute })}>
          <option value="court">مراجع قضایی صالح</option>
          <option value="arbitration">داوری</option>
        </Select>
      </Field>
      {tm.dispute === "arbitration" && (
        <Field label="نام داور یا شیوه انتخاب داور" hint="داور با تراضی طرفین انتخاب می‌شود؛ نهاد داوری خاصی پیشنهاد نمی‌شود.">
          <Input value={tm.arbitratorName} onChange={(e) => set({ arbitratorName: e.target.value })} />
        </Field>
      )}
      <Field label="محل انعقاد قرارداد (شهر)" hint="برای تعیین مرجع صالح.">
        <Input value={tm.city} onChange={(e) => set({ city: e.target.value })} />
      </Field>
    </Card>
  );
}

// ---- step 10: clauses -------------------------------------------------------

function ClausesSection({ data, patch, issues }: { data: ContractData; patch: (p: Partial<ContractData>) => void; issues: Issue[] }) {
  const upd = (key: string, p: Partial<ContractData["clauses"][number]>) =>
    patch({ clauses: data.clauses.map((c) => (c.key === key ? { ...c, ...p } : c)) });
  return (
    <Card>
      <p className="text-sm text-ink-500 mb-3">
        بندهای اختیاری را روشن/خاموش کنید و در صورت نیاز متن را ویرایش کنید. بندهای ویرایش‌شده در متن نهایی با برچسب
        «ویرایش‌شده توسط ارائه‌دهنده» مشخص می‌شوند تا سفارش‌دهنده با دید باز تصمیم بگیرد. بند «توافق نهایی» و
        «طرفین» بندهای کلیدی هستند و خاموش‌کردن‌شان توصیه نمی‌شود.
      </p>
      <div className="grid sm:grid-cols-2 gap-x-4">
        {data.clauses.map((c) => (
          <label key={c.key} className="flex items-center gap-2 py-1.5 text-sm border-b border-ink-100">
            <input type="checkbox" checked={c.enabled} onChange={(e) => upd(c.key, { enabled: e.target.checked })} />
            <span className="flex-1">{c.customTitle || c.key}</span>
            {c.customBody && <Badge tone="amber">ویرایش‌شده</Badge>}
          </label>
        ))}
      </div>
      <details className="mt-3 border-t border-ink-200 pt-3">
        <summary className="text-sm font-bold text-ink-500 mb-2 cursor-pointer">ویرایش متن بندها</summary>
        {data.clauses.map((c) => (
          <Card key={c.key} className="mb-3 !shadow-none">
            <Field label={`عنوان بند «${c.key}»`}>
              <Input value={c.customTitle ?? ""} placeholder="خالی = عنوان پیش‌فرض" onChange={(e) => upd(c.key, { customTitle: e.target.value || null })} />
            </Field>
            <Field label="متن بند" hint="خالی = متن استاندارد پلتفرم. هر پاراگراف یک بند فرعی می‌شود.">
              <Textarea rows={4} value={c.customBody ?? ""} onChange={(e) => upd(c.key, { customBody: e.target.value || null })} />
            </Field>
            <button className="text-xs text-ink-500 hover:text-brand-700" onClick={() => upd(c.key, { customBody: null, customTitle: null })}>
              بازگردانی متن پیش‌فرض
            </button>
          </Card>
        ))}
      </details>

      <h3 className="font-bold mt-2 mb-2 text-sm">بندهای اختصاصی</h3>
      {data.customClauses.map((c) => (
        <Card key={c.id} className="mb-3 !shadow-none">
          <Field label="عنوان">
            <Input value={c.title} onChange={(e) => patch({ customClauses: data.customClauses.map((x) => (x.id === c.id ? { ...x, title: e.target.value } : x)) })} />
          </Field>
          <Field label="متن">
            <Textarea rows={3} value={c.body} onChange={(e) => patch({ customClauses: data.customClauses.map((x) => (x.id === c.id ? { ...x, body: e.target.value } : x)) })} />
          </Field>
          <button
            className="flex items-center gap-1 text-danger-700 text-xs hover:underline"
            onClick={() =>
              patch({ customClauses: data.customClauses.filter((x) => x.id !== c.id), order: data.order.filter((k) => k !== c.id) })
            }
          >
            <Trash2 size={13} aria-hidden />
            حذف بند
          </button>
        </Card>
      ))}
      <Button
        variant="subtle"
        onClick={() => {
          const nid = uid("cc");
          patch({ customClauses: [...data.customClauses, { id: nid, title: "", body: "" }], order: [...data.order, nid] });
        }}
      >
        <Plus size={14} aria-hidden />
        بند اختصاصی
      </Button>
      {issues.some((i) => i.section === "clauses") && (
        <ul className="text-xs text-danger-700 mt-2 space-y-0.5">
          {issues.filter((i) => i.section === "clauses").map((i, k) => (
            <li key={k}>• {i.message}</li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// ---- review step ------------------------------------------------------------

function ReviewStep({ data, issues, contractId }: { data: ContractData; issues: Issue[]; contractId: string }) {
  const fam = familyById(data.family)!;
  const sub = fam.subtypes.find((s) => s.id === data.subtype);
  const plan = data.payment.plans[0];
  const amounts = plan ? stageAmounts(data.payment.total, plan) : [];
  const rows: [string, string][] = [
    ["خدمت", `${fam.title} — ${sub?.title}`],
    ["عنوان پروژه", data.title || "—"],
    ["ارائه‌دهنده", data.parties.provider.name || "—"],
    ["سفارش‌دهنده", data.parties.client.name || "—"],
    ["مبلغ", formatMoney(data.payment.total, data.payment.unit)],
    ["پرداخت", plan ? `${plan.label} — ${plan.stages.map((s, i) => `${s.percent}٪ (${formatMoney(amounts[i]?.amount ?? 0, data.payment.unit, false)})`).join(" + ")}` : "—"],
    ["خروجی‌ها", `${faDigits(data.deliverables.length)} قلم`],
    ["اصلاحات", `${faDigits(data.revisions.rounds)} نوبت`],
    ["حقوق اثر", RIGHTS_LABEL[data.rights.model]],
  ];
  return (
    <div className="space-y-4">
      <Card>
        <h3 className="font-bold mb-3 flex items-center gap-2">
          <ListChecks size={17} className="text-brand-700" aria-hidden />
          خلاصه قرارداد پیش از ارسال
        </h3>
        <dl className="grid sm:grid-cols-[9rem_1fr] gap-x-4 gap-y-1.5 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-ink-500 font-semibold">{k}</dt>
              <dd className="text-ink-900">{v}</dd>
            </div>
          ))}
        </dl>
        {(data.serviceItems?.length ?? 0) > 0 && (
          <p className="text-xs text-ink-500 mt-3">
            به‌علاوه {faDigits(data.serviceItems!.length)} آیتم خدمت اضافه که در ماده موضوع قرارداد جدول می‌شود.
          </p>
        )}
      </Card>
      <Card>
        <h3 className="font-bold mb-3 text-sm">بررسی نهایی</h3>
        {issues.length === 0 ? (
          <Banner tone="ok">همه موارد لازم تکمیل است. در گام بعد پیش‌نمایش را می‌بینید و برای سفارش‌دهنده ارسال می‌کنید.</Banner>
        ) : (
          <div>
            <Banner tone="warn" className="mb-2.5">
              {faDigits(issues.length)} مورد باید پیش از ارسال اصلاح شود؛ با «مرحله قبل» به گام‌ها برگردید یا روی هر مورد کلیک کنید.
            </Banner>
            <ul className="text-sm text-danger-700 space-y-1">
              {issues.map((i, idx) => (
                <li key={idx}>• {i.message}</li>
              ))}
            </ul>
          </div>
        )}
      </Card>
    </div>
  );
}
