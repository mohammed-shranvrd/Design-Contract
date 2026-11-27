import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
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
  { id: "service", label: "خدمت و عنوان" },
  { id: "parties", label: "طرفین قرارداد" },
  { id: "scope", label: "موضوع و محدوده کار" },
  { id: "deliverables", label: "خروجی‌ها" },
  { id: "timeline", label: "زمان‌بندی" },
  { id: "revisions", label: "اصلاحات" },
  { id: "payment", label: "مبلغ و پرداخت" },
  { id: "rights", label: "حقوق و مالکیت" },
  { id: "terms", label: "شرایط عمومی" },
  { id: "clauses", label: "بندهای قرارداد" },
];

/** Map validator sections to editor tabs. */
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
  const [tab, setTab] = useState<string>("service");
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [conflict, setConflict] = useState(false);
  const saveTimer = useRef<number | null>(null);
  const loadedRef = useRef(false);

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
          nav("/");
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

  // Debounced autosave — draft column only, draft_rev incremented for optimistic concurrency.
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
  const issueCount = issues.length;

  if (!data || !row) return <div className="max-w-3xl mx-auto py-16 text-center text-slate-400">بارگذاری…</div>;

  return (
    <div className="max-w-5xl mx-auto px-4 py-5">
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <div className="min-w-0 flex-1">
          <input
            value={data.title}
            onChange={(e) => patch({ title: e.target.value })}
            placeholder="عنوان پروژه (مثلاً طراحی لوگوی کافه نارنج)"
            className="text-lg font-bold bg-transparent outline-none border-b border-dashed border-slate-300 focus:border-slate-500 w-full max-w-md"
          />
          <div className="text-xs text-slate-400 num mt-1">{row.ref_code}</div>
        </div>
        <div className="flex items-center gap-2">
          {conflict && <Badge tone="red">تداخل ذخیره — صفحه را دوباره باز کنید</Badge>}
          {saving ? (
            <span className="text-xs text-slate-400">در حال ذخیره…</span>
          ) : savedAt ? (
            <span className="text-xs text-slate-400">ذخیره شد ✓</span>
          ) : null}
          <Link to={`/c/${id}/preview`}>
            <Button>پیش‌نمایش و ارسال</Button>
          </Link>
        </div>
      </div>

      {issueCount > 0 && (
        <Banner tone="error" className="mb-3">
          {faDigits(issueCount)} مورد باید پیش از ارسال اصلاح شود؛ بخش‌های علامت‌دار را باز کنید.
        </Banner>
      )}

      <div className="grid md:grid-cols-[210px_1fr] gap-4">
        <nav className="flex md:flex-col gap-1 overflow-x-auto md:overflow-visible">
          {TABS.map((t) => {
            const n = issues.filter((i) => SECTION_TAB[i.section] === t.id).length;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`text-right whitespace-nowrap px-3 py-2 rounded-lg text-sm ${
                  tab === t.id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {t.label}
                {n > 0 && <span className={`num mr-2 text-xs ${tab === t.id ? "text-red-300" : "text-red-500"}`}>{faDigits(n)}</span>}
              </button>
            );
          })}
        </nav>

        <div className="min-w-0">
          {tab === "service" && <ServiceSection data={data} patch={patch} />}
          {tab === "parties" && <PartiesSection data={data} patch={patch} />}
          {tab === "scope" && <ScopeSection data={data} patch={patch} />}
          {tab === "deliverables" && <DeliverablesSection data={data} patch={patch} />}
          {tab === "timeline" && <TimelineSection data={data} patch={patch} />}
          {tab === "revisions" && <RevisionsSection data={data} patch={patch} />}
          {tab === "payment" && <PaymentSection data={data} patch={patch} />}
          {tab === "rights" && <RightsSection data={data} patch={patch} />}
          {tab === "terms" && <TermsSection data={data} patch={patch} />}
          {tab === "clauses" && <ClausesSection data={data} patch={patch} issues={issues} />}

          <Card className="mt-6">
            <h3 className="text-sm font-bold text-slate-500 mb-2">بررسی نهایی</h3>
            {issueCount === 0 ? (
              <Banner tone="ok">همه موارد لازم تکمیل است. می‌توانید از «پیش‌نمایش و ارسال» قرارداد را برای کارفرما بفرستید.</Banner>
            ) : (
              <ul className="text-sm text-red-700 space-y-1">
                {issues.map((i, idx) => (
                  <li key={idx}>
                    <button className="underline decoration-dotted" onClick={() => setTab(SECTION_TAB[i.section])}>
                      {i.message}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

// ---- sections ---------------------------------------------------------------

function ServiceSection({ data, patch }: { data: ContractData; patch: (p: Partial<ContractData>) => void }) {
  return (
    <Card>
      <Field label="خانواده خدمت">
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
      <Field label="زیرنوع خدمت">
        <Select value={data.subtype} onChange={(e) => patch({ subtype: e.target.value })}>
          {familyById(data.family)!.subtypes.map((s) => (
            <option key={s.id} value={s.id}>{s.title}</option>
          ))}
        </Select>
      </Field>
      <p className="text-xs text-slate-400 mb-3">تغییر خدمت، فیلدها و خروجی‌های پیش‌فرض را بازنشانی می‌کند؛ پیشنهاد می‌شود پیش از پرکردن جزئیات، خدمت را نهایی کنید.</p>
      <Field label="خلاصه موضوع پروژه" hint="در یکی دو جمله بنویسید کارفرما در نهایت چه چیزی دریافت می‌کند.">
        <Textarea rows={3} value={data.scope.summary} onChange={(e) => patch({ scope: { ...data.scope, summary: e.target.value } })} />
      </Field>
    </Card>
  );
}

function PartyForm({ party, onChange, kind }: { party: Party; onChange: (p: Party) => void; kind: "provider" | "client" }) {
  const set = (p: Partial<Party>) => onChange({ ...party, ...p });
  const legal = party.personType === "legal";
  return (
    <Card className="mb-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold">{kind === "provider" ? "ارائه‌دهنده (شما)" : "کارفرما"}</h3>
        <Select value={party.personType} onChange={(e) => set({ personType: e.target.value as Party["personType"] })} className="w-44">
          <option value="natural">شخص حقیقی</option>
          <option value="legal">شخص حقوقی</option>
        </Select>
      </div>
      <div className="grid sm:grid-cols-2 gap-x-4">
        <Field label={legal ? "نام ثبت‌شده شخص حقوقی" : "نام و نام خانوادگی"}>
          <Input value={party.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        {kind === "provider" && (
          <Field label="نام تجاری / استودیو (اختیاری)">
            <Input value={party.tradeName} onChange={(e) => set({ tradeName: e.target.value })} />
          </Field>
        )}
        <Field label="ایمیل" hint="ابلاغ نسخه‌ها و اطلاع‌ها از این ایمیل انجام می‌شود.">
          <Input type="email" dir="ltr" value={party.email} onChange={(e) => set({ email: e.target.value })} />
        </Field>
        <Field label="تلفن (اختیاری)">
          <Input dir="ltr" value={party.phone} onChange={(e) => set({ phone: e.target.value })} />
        </Field>
        {legal ? (
          <>
            <Field label="شناسه ملی (۱۱ رقم)">
              <Input dir="ltr" value={party.nationalId} onChange={(e) => set({ nationalId: e.target.value })} />
            </Field>
            <Field label="شماره ثبت (اختیاری)">
              <Input dir="ltr" value={party.registrationNo} onChange={(e) => set({ registrationNo: e.target.value })} />
            </Field>
            <Field label="نام نماینده مجاز">
              <Input value={party.representative} onChange={(e) => set({ representative: e.target.value })} />
            </Field>
            <Field label="سمت نماینده">
              <Input value={party.representativeTitle} onChange={(e) => set({ representativeTitle: e.target.value })} />
            </Field>
          </>
        ) : (
          <Field label="کد ملی (اختیاری)" hint="برای شناسایی دقیق طرفین؛ متنی که کارفرما می‌بیند همین را نشان می‌دهد.">
            <Input dir="ltr" value={party.nationalId} onChange={(e) => set({ nationalId: e.target.value })} />
          </Field>
        )}
        <Field label="نشانی (اختیاری)">
          <Input value={party.address} onChange={(e) => set({ address: e.target.value })} />
        </Field>
      </div>
    </Card>
  );
}

function PartiesSection({ data, patch }: { data: ContractData; patch: (p: Partial<ContractData>) => void }) {
  return (
    <div>
      <PartyForm party={data.parties.provider} kind="provider" onChange={(p) => patch({ parties: { ...data.parties, provider: p } })} />
      <PartyForm party={data.parties.client} kind="client" onChange={(p) => patch({ parties: { ...data.parties, client: p } })} />
    </div>
  );
}

function ScopeSection({ data, patch }: { data: ContractData; patch: (p: Partial<ContractData>) => void }) {
  const fam = familyById(data.family)!;
  const fields = visibleFields(fam, data.subtype, data.scope.fields);
  const setField = (fid: string, v: ContractData["scope"]["fields"][string]) =>
    patch({ scope: { ...data.scope, fields: { ...data.scope.fields, [fid]: v } } });
  return (
    <Card>
      {fields.length === 0 ? (
        <p className="text-sm text-slate-400 mb-3">برای این زیرنوع فیلد اختصاصی تعریف نشده است.</p>
      ) : (
        fields.map((f) => (
          <Field key={f.id} label={f.label + (f.required ? " *" : "")} hint={f.help}>
            {f.type === "textarea" ? (
              <Textarea rows={3} value={String(data.scope.fields[f.id] ?? "")} onChange={(e) => setField(f.id, e.target.value)} />
            ) : f.type === "number" ? (
              <Input
                type="number"
                dir="ltr"
                value={String(data.scope.fields[f.id] ?? "")}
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
                      onClick={() => setField(f.id, on ? arr.filter((x) => x !== o.value) : [...arr, o.value])}
                      className={`px-3 py-1.5 rounded-full text-sm border ${on ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-300"}`}
                    >
                      {o.label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <Input value={String(data.scope.fields[f.id] ?? "")} onChange={(e) => setField(f.id, e.target.value)} />
            )}
          </Field>
        ))
      )}
      <Field label="آنچه کارفرما فراهم می‌کند" hint="مواد اولیه، دسترسی‌ها، محتوا یا اطلاعات لازم از سمت کارفرما.">
        <Textarea rows={2} value={data.scope.clientProvides} onChange={(e) => patch({ scope: { ...data.scope, clientProvides: e.target.value } })} />
      </Field>
      <Field label="خارج از محدوده قرارداد" hint="کارهایی که انجام داده نمی‌شود تا انتظار طرفین روشن باشد.">
        <Textarea rows={2} value={data.scope.outOfScope} onChange={(e) => patch({ scope: { ...data.scope, outOfScope: e.target.value } })} />
      </Field>
    </Card>
  );
}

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
      <p className="text-sm text-slate-500 mb-3">خروجی‌هایی که کارفرما دریافت می‌کند را انتخاب و ساده توضیح دهید؛ همین متن در قرارداد چاپ می‌شود.</p>
      <div className="grid sm:grid-cols-2 gap-2 mb-4">
        {defs.map(([key, d]) => {
          const on = included.has(key);
          return (
            <button
              key={key}
              type="button"
              onClick={() => toggle(key)}
              className={`text-right p-3 rounded-xl border text-sm ${on ? "bg-slate-900 text-white border-slate-900" : "bg-white border-slate-300 hover:bg-slate-50"}`}
            >
              <div className="font-semibold">{d.title}</div>
              <div className={`text-xs ${on ? "text-slate-300" : "text-slate-400"}`}>{DELIVERABLE_KIND_LABEL[d.kind]}</div>
            </button>
          );
        })}
      </div>
      <h3 className="font-bold mb-2">جزئیات خروجی‌ها</h3>
      {data.deliverables.length === 0 && <p className="text-sm text-slate-400">هنوز خروجی‌ای انتخاب نشده است.</p>}
      {data.deliverables.map((d) => (
        <Card key={d.id} className="mb-3 !shadow-none">
          <div className="flex items-center justify-between mb-2 gap-2 flex-wrap">
            <span className="font-semibold">{d.title}</span>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">تعداد</span>
              <Input type="number" dir="ltr" className="w-20" value={d.qty} onChange={(e) => update(d.id, { qty: Math.max(1, Number(e.target.value) || 1) })} />
            </div>
          </div>
          <Field label="توضیح ساده برای کارفرما">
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

function TimelineSection({ data, patch }: { data: ContractData; patch: (p: Partial<ContractData>) => void }) {
  const t = data.timeline;
  const set = (p: Partial<typeof t>) => patch({ timeline: { ...t, ...p } });
  return (
    <Card>
      <div className="grid sm:grid-cols-2">
        <Field label="مدت اجرا (روز کاری)" hint="از شروع کار تا تحویل نهایی.">
          <Input type="number" dir="ltr" value={t.durationDays} onChange={(e) => set({ durationDays: Number(e.target.value) || 0 })} />
        </Field>
        <Field label="مهلت پاسخ کارفرما به هر نسخه (روز)" hint="پس از این مهلت بدون پاسخ، نسخه طبق قرارداد تأییدشده تلقی می‌شود.">
          <Input type="number" dir="ltr" value={t.clientResponseDays} onChange={(e) => set({ clientResponseDays: Number(e.target.value) || 0 })} />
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
        <Field label="تاریخ شروع (میلادی)">
          <Input type="date" dir="ltr" value={t.startDate} onChange={(e) => set({ startDate: e.target.value })} />
        </Field>
      )}
      <h3 className="font-bold mt-3 mb-2">مراحل کاری</h3>
      <p className="text-xs text-slate-400 mb-2">برای پرداخت مرحله‌ای و تعهد زمانی. مثلاً «تحویل سه پیش‌نویس اول».</p>
      {t.milestones.map((m, i) => (
        <div key={m.id} className="flex items-center gap-2 mb-2">
          <Input
            className="flex-1"
            value={m.title}
            placeholder={`عنوان مرحله ${faDigits(i + 1)}`}
            onChange={(e) => set({ milestones: t.milestones.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })}
          />
          <Input
            type="number"
            dir="ltr"
            className="w-24"
            title="روز نسبت به شروع"
            value={m.dayOffset}
            onChange={(e) => set({ milestones: t.milestones.map((x, j) => (j === i ? { ...x, dayOffset: Number(e.target.value) || 0 } : x)) })}
          />
          {t.milestones.length > 1 && (
            <button className="text-red-500 text-sm px-2" onClick={() => set({ milestones: t.milestones.filter((_, j) => j !== i) })}>حذف</button>
          )}
        </div>
      ))}
      <Button variant="subtle" onClick={() => set({ milestones: [...t.milestones, { id: uid("ms"), title: "", dayOffset: 0 }] })}>
        + مرحله کاری
      </Button>
    </Card>
  );
}

function RevisionsSection({ data, patch }: { data: ContractData; patch: (p: Partial<ContractData>) => void }) {
  const r = data.revisions;
  const set = (p: Partial<typeof r>) => patch({ revisions: { ...r, ...p } });
  const unit = data.payment.unit;
  return (
    <Card>
      <div className="grid sm:grid-cols-2">
        <Field label="تعداد نوبت اصلاح رایگان" hint="هر نوبت = یک دور دریافت بازخورد و اعمال تغییرات.">
          <Input type="number" dir="ltr" value={r.rounds} onChange={(e) => set({ rounds: Number(e.target.value) || 0 })} />
        </Field>
        <Field label="مهلت تأیید نهایی کارفرما (روز)">
          <Input type="number" dir="ltr" value={r.approvalDays} onChange={(e) => set({ approvalDays: Number(e.target.value) || 0 })} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm mb-3">
        <input type="checkbox" checked={r.deemedApproval} onChange={(e) => set({ deemedApproval: e.target.checked })} />
        <span>پس از پایان مهلت تأیید بدون پاسخ کارفرما، خروجی «تأییدشده» تلقی شود.</span>
      </label>
      <Field label="اصلاحات خارج از محدوده">
        <Select value={r.extraMode} onChange={(e) => set({ extraMode: e.target.value as typeof r.extraMode })}>
          <option value="quote">با استعلام قیمت جداگانه</option>
          <option value="per_round">مبلغ ثابت به ازای هر نوبت اضافه</option>
          <option value="hourly">محاسبه ساعتی</option>
          <option value="none">بدون تعرفه (توافق بعدی)</option>
        </Select>
      </Field>
      {(r.extraMode === "per_round" || r.extraMode === "hourly") && (
        <Field label={`مبلغ (${unitLabel(unit)})`} hint={r.extraMode === "per_round" ? "به ازای هر نوبت اضافه" : "به ازای هر ساعت"}>
          <Input type="number" dir="ltr" value={rialToUnit(r.extraFee, unit)} onChange={(e) => set({ extraFee: unitToRial(Number(e.target.value) || 0, unit) })} />
        </Field>
      )}
    </Card>
  );
}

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
      <div className="grid sm:grid-cols-2">
        <Field label="واحد پول">
          <Select value={p.unit} onChange={(e) => setP({ unit: e.target.value as typeof p.unit })}>
            <option value="toman">تومان</option>
            <option value="rial">ریال</option>
          </Select>
        </Field>
        <Field label={`مبلغ کل قرارداد (${unitLabel(p.unit)})`}>
          <Input type="number" dir="ltr" value={rialToUnit(p.total, p.unit)} onChange={(e) => setP({ total: unitToRial(Number(e.target.value) || 0, p.unit) })} />
        </Field>
      </div>
      <p className="text-sm text-slate-500 mb-1">معادل عددی: <span className="num">{formatMoney(p.total, p.unit)}</span></p>
      <Field label="ارزش افزوده">
        <Select value={p.vat} onChange={(e) => setP({ vat: e.target.value as typeof p.vat })}>
          <option value="not_applicable">مشمول نیست</option>
          <option value="included">در مبلغ گنجانده شده</option>
          <option value="excluded">جدا از مبلغ محاسبه می‌شود</option>
        </Select>
      </Field>
      <Field label="روش پرداخت">
        <Select value={p.mode} onChange={(e) => setP({ mode: e.target.value as typeof p.mode })}>
          <option value="fixed">یک روش ثابت</option>
          <option value="choice">کارفرما از میان چند روش انتخاب می‌کند</option>
        </Select>
      </Field>
      {p.mode === "choice" && (
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <span className="text-sm text-slate-500">افزودن الگو:</span>
          {PLAN_PRESETS.map((preset) => (
            <button
              key={preset.id}
              className="text-xs px-2 py-1 rounded-lg border border-slate-300 hover:bg-slate-50"
              onClick={() => setP({ plans: planKeyExists(p.plans, preset.id) ? p.plans : [...p.plans, planFromPreset(preset.id, data.timeline.milestones[0]?.id)] })}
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
              <Input className="font-semibold" value={pl.label} onChange={(e) => setPlan(realIdx, { label: e.target.value })} />
              {p.mode === "choice" && p.plans.length > 1 && (
                <button className="text-red-500 text-sm px-2" onClick={() => setP({ plans: p.plans.filter((_, i) => i !== realIdx) })}>حذف روش</button>
              )}
            </div>
            {pl.stages.map((s, si) => (
              <div key={s.id} className="flex items-center gap-2 mb-2 flex-wrap">
                <Input className="w-44" placeholder="عنوان" value={s.title} onChange={(e) => setStage(realIdx, si, { title: e.target.value })} />
                <Select className="w-52" value={s.trigger} onChange={(e) => setStage(realIdx, si, { trigger: e.target.value as PaymentPlan["stages"][number]["trigger"] })}>
                  {Object.entries(PAYMENT_TRIGGER_LABEL).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </Select>
                {s.trigger === "milestone" && (
                  <Select className="w-44" value={s.milestoneId ?? ""} onChange={(e) => setStage(realIdx, si, { milestoneId: e.target.value })}>
                    <option value="">— مرحله کاری —</option>
                    {data.timeline.milestones.map((m) => (
                      <option key={m.id} value={m.id}>{m.title || "بی‌عنوان"}</option>
                    ))}
                  </Select>
                )}
                {s.trigger === "date" && (
                  <Input type="date" dir="ltr" value={s.date ?? ""} onChange={(e) => setStage(realIdx, si, { date: e.target.value })} />
                )}
                <Input type="number" dir="ltr" className="w-20" title="سررسید (روز پس از رخداد)" value={s.dueDays} onChange={(e) => setStage(realIdx, si, { dueDays: Number(e.target.value) || 0 })} />
                <div className="flex items-center gap-1 w-24">
                  <Input type="number" dir="ltr" value={s.percent} onChange={(e) => setStage(realIdx, si, { percent: Number(e.target.value) || 0 })} />
                  <span>٪</span>
                </div>
                <span className="num text-xs text-slate-500 w-32">{formatMoney(amounts[si]?.amount ?? 0, p.unit, false)}</span>
                {pl.stages.length > 1 && (
                  <button className="text-red-500 text-sm" onClick={() => setPlan(realIdx, { stages: pl.stages.filter((_, j) => j !== si) })}>حذف</button>
                )}
              </div>
            ))}
            <Button variant="subtle" onClick={() => setPlan(realIdx, { stages: [...pl.stages, { id: uid("st"), title: "", percent: 0, trigger: "delivery", dueDays: 0 }] })}>
              + مرحله پرداخت
            </Button>
            <div className={`mt-2 text-sm num ${Math.round(sum) === 100 ? "text-emerald-600" : "text-red-600"}`}>
              مجموع: {faPercent(sum)} {Math.round(sum) !== 100 && "— باید دقیقاً ۱۰۰٪ باشد"}
            </div>
            {errs.length > 0 && (
              <ul className="text-xs text-red-600 mt-1 space-y-0.5">
                {errs.map((e, i) => <li key={i}>• {e}</li>)}
              </ul>
            )}
          </Card>
        );
      })}

      <h3 className="font-bold mt-2 mb-2">وجه التزام تأخیر در پرداخت توسط کارفرما</h3>
      <label className="flex items-center gap-2 text-sm mb-2">
        <input
          type="checkbox"
          checked={p.lateDeliveryPenalty.enabled}
          onChange={(e) => setP({ lateDeliveryPenalty: { ...p.lateDeliveryPenalty, enabled: e.target.checked } })}
        />
        <span>در صورت تأخیر کارفرما در پرداخت، وجه التزام روزانه محاسبه شود.</span>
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

function planKeyExists(plans: PaymentPlan[], presetId: string): boolean {
  return plans.some((pl) => pl.id.endsWith(presetId));
}

function RightsSection({ data, patch }: { data: ContractData; patch: (p: Partial<ContractData>) => void }) {
  const rt = data.rights;
  const set = (p: Partial<typeof rt>) => patch({ rights: { ...rt, ...p } });
  const unit = data.payment.unit;
  return (
    <Card>
      <Field label="واگذاری حقوق اثر">
        <Select value={rt.model} onChange={(e) => set({ model: e.target.value as typeof rt.model })}>
          {Object.entries(RIGHTS_LABEL).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </Select>
      </Field>
      {rt.model !== "transfer" && (
        <p className="text-xs text-slate-400 mb-3">در حالت لیسانس، مالکیت اثر نزد ارائه‌دهنده می‌ماند و کارفرما مجازِ استفاده می‌گیرد.</p>
      )}
      <Field label="قلمرو و کاربرد مجاز" hint="مثلاً «استفاده در شبکه‌های اجتماعی و چاپ بروشور». برای واگذاری قطعی می‌تواند خالی باشد.">
        <Textarea rows={2} value={rt.usageScope} onChange={(e) => set({ usageScope: e.target.value })} />
      </Field>
      {rt.model !== "transfer" && (
        <div className="grid sm:grid-cols-2">
          <Field label="مدت مجوز (سال)">
            <Input type="number" dir="ltr" value={rt.durationYears} onChange={(e) => set({ durationYears: Number(e.target.value) || 1 })} />
          </Field>
          <Field label="قلمرو جغرافیایی">
            <Select value={rt.territory} onChange={(e) => set({ territory: e.target.value as typeof rt.territory })}>
              <option value="iran">ایران</option>
              <option value="worldwide">سراسر جهان</option>
            </Select>
          </Field>
        </div>
      )}
      <Field label="فایل‌های قابل ویرایش (منبع)">
        <Select value={rt.sourceFiles} onChange={(e) => set({ sourceFiles: e.target.value as typeof rt.sourceFiles })}>
          <option value="included">در خروجی‌ها تحویل می‌شود</option>
          <option value="extra_fee">با پرداخت جداگانه</option>
          <option value="not_included">تحویل نمی‌شود</option>
        </Select>
      </Field>
      {rt.sourceFiles === "extra_fee" && (
        <Field label={`مبلغ فایل‌های منبع (${unitLabel(unit)})`}>
          <Input type="number" dir="ltr" value={rialToUnit(rt.sourceFee, unit)} onChange={(e) => set({ sourceFee: unitToRial(Number(e.target.value) || 0, unit) })} />
        </Field>
      )}
      <Field label="نمایش اثر در نمونه‌کار">
        <Select value={rt.portfolio} onChange={(e) => set({ portfolio: e.target.value as typeof rt.portfolio })}>
          {Object.entries(PORTFOLIO_LABEL).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </Select>
      </Field>
      {rt.portfolio === "after_date" && (
        <Field label="تاریخ مجاز نمایش (میلادی)">
          <Input type="date" dir="ltr" value={rt.portfolioDate} onChange={(e) => set({ portfolioDate: e.target.value })} />
        </Field>
      )}
      <Field label="درج نام / اعتبار ارائه‌دهنده روی اثر">
        <Select value={rt.credit} onChange={(e) => set({ credit: e.target.value as typeof rt.credit })}>
          <option value="not_required">لازم نیست</option>
          <option value="required">الزامی است</option>
        </Select>
      </Field>
      <Field label="دارایی‌های شخص ثالث (فونت، تصویر، موسیقی، کد)" hint="اگر از دارایی متعلق به دیگری استفاده می‌شود، مجوز آن را توضیح دهید.">
        <Textarea rows={2} value={rt.thirdParty} onChange={(e) => set({ thirdParty: e.target.value })} />
      </Field>
    </Card>
  );
}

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
          <Input type="number" dir="ltr" value={tm.confidentialityYears} onChange={(e) => set({ confidentialityYears: Number(e.target.value) || 1 })} />
        </Field>
      )}
      <div className="grid sm:grid-cols-2">
        <Field label="درصد بازگشت در انصراف کارفرما" hint="از مبالغ پرداخت‌شده، بابت کار انجام‌شده تا زمان انصراف.">
          <Input type="number" dir="ltr" value={tm.cancellationFeePercent} onChange={(e) => set({ cancellationFeePercent: Number(e.target.value) || 0 })} />
        </Field>
        <Field label="مهلت اصلاح تخلف پس از اخطار (روز)">
          <Input type="number" dir="ltr" value={tm.noticeCureDays} onChange={(e) => set({ noticeCureDays: Number(e.target.value) || 0 })} />
        </Field>
      </div>
      <Field label="فسخ خودکار به‌علت توقف پروژه (روز بی‌تحرکی)">
        <Input type="number" dir="ltr" value={tm.inactivityDays} onChange={(e) => set({ inactivityDays: Number(e.target.value) || 0 })} />
      </Field>
      <Field label="حل اختلاف">
        <Select value={tm.dispute} onChange={(e) => set({ dispute: e.target.value as typeof tm.dispute })}>
          <option value="court">مراجع قضایی صالح</option>
          <option value="arbitration">داوری</option>
        </Select>
      </Field>
      {tm.dispute === "arbitration" && (
        <Field label="نام داور یا شیوه انتخاب داور" hint="داور باید با تراضی طرفین انتخاب شود.">
          <Input value={tm.arbitratorName} onChange={(e) => set({ arbitratorName: e.target.value })} />
        </Field>
      )}
      <Field label="محل انعقاد قرارداد (شهر)" hint="برای تعیین مرجع صالح.">
        <Input value={tm.city} onChange={(e) => set({ city: e.target.value })} />
      </Field>
    </Card>
  );
}

function ClausesSection({ data, patch, issues }: { data: ContractData; patch: (p: Partial<ContractData>) => void; issues: Issue[] }) {
  const upd = (key: string, p: Partial<ContractData["clauses"][number]>) =>
    patch({ clauses: data.clauses.map((c) => (c.key === key ? { ...c, ...p } : c)) });
  return (
    <Card>
      <p className="text-sm text-slate-500 mb-3">
        بندهای اختیاری را روشن/خاموش کنید و در صورت نیاز متن را ویرایش کنید. بندهای ویرایش‌شده در متن نهایی با برچسب «ویرایش‌شده توسط ارائه‌دهنده» مشخص می‌شوند تا کارفرما با دید باز تصمیم بگیرد.
      </p>
      {data.clauses.map((c) => (
        <label key={c.key} className="flex items-center gap-2 py-1.5 text-sm">
          <input type="checkbox" checked={c.enabled} onChange={(e) => upd(c.key, { enabled: e.target.checked })} />
          <span>{c.customTitle || c.key}</span>
          {c.customBody && <Badge tone="amber">ویرایش‌شده</Badge>}
        </label>
      ))}
      <details className="mt-3 border-t border-slate-200 pt-3">
        <summary className="text-sm font-bold text-slate-500 mb-2 cursor-pointer">ویرایش متن بندها</summary>
        {data.clauses.map((c) => (
          <Card key={c.key} className="mb-3 !shadow-none">
            <Field label={`عنوان بند «${c.key}»`}>
              <Input value={c.customTitle ?? ""} placeholder="خالی = عنوان پیش‌فرض" onChange={(e) => upd(c.key, { customTitle: e.target.value || null })} />
            </Field>
            <Field label="متن بند" hint="خالی = متن استاندارد پلتفرم. هر پاراگراف یک بند فرعی می‌شود.">
              <Textarea rows={4} value={c.customBody ?? ""} onChange={(e) => upd(c.key, { customBody: e.target.value || null })} />
            </Field>
          </Card>
        ))}
      </details>

      <h3 className="font-bold mt-2 mb-2">بندهای اختصاصی</h3>
      {data.customClauses.map((c) => (
        <Card key={c.id} className="mb-3 !shadow-none">
          <Field label="عنوان">
            <Input value={c.title} onChange={(e) => patch({ customClauses: data.customClauses.map((x) => (x.id === c.id ? { ...x, title: e.target.value } : x)) })} />
          </Field>
          <Field label="متن">
            <Textarea rows={3} value={c.body} onChange={(e) => patch({ customClauses: data.customClauses.map((x) => (x.id === c.id ? { ...x, body: e.target.value } : x)) })} />
          </Field>
          <button className="text-red-500 text-sm" onClick={() => patch({ customClauses: data.customClauses.filter((x) => x.id !== c.id) })}>حذف بند</button>
        </Card>
      ))}
      <Button
        variant="subtle"
        onClick={() => {
          const nid = uid("cc");
          patch({ customClauses: [...data.customClauses, { id: nid, title: "", body: "" }], order: [...data.order, nid] });
        }}
      >
        + بند اختصاصی
      </Button>
      {issues.length > 0 && issues.some((i) => i.section === "clauses") && (
        <ul className="text-xs text-red-600 mt-2 space-y-0.5">
          {issues.filter((i) => i.section === "clauses").map((i, k) => <li key={k}>• {i.message}</li>)}
        </ul>
      )}
    </Card>
  );
}
