import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FilePlus2, FileText, Search, Trash2, UserRound, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import { Button, Card, Badge, Skeleton, EmptyState, Input, Select } from "../components/ui";
import { FAMILIES, familyById } from "../catalog/families";
import { faDigits, formatJalaliLong } from "../lib/format";
import { usePageTitle } from "../hooks/usePageTitle";
import { faError } from "../lib/errors";

/** Status naming follows the real contract_status enum in the database. */
const STATUS: Record<string, { label: string; tone: "neutral" | "green" | "amber" | "blue" | "red" }> = {
  draft: { label: "پیش‌نویس", tone: "neutral" },
  sent: { label: "ارسال‌شده — در انتظار سفارش‌دهنده", tone: "blue" },
  changes_requested: { label: "نیازمند اصلاح", tone: "amber" },
  client_accepted: { label: "در انتظار پذیرش ارائه‌دهنده", tone: "amber" },
  agreed: { label: "پذیرفته‌شده (توافق دوطرفه)", tone: "green" },
  completed: { label: "تکمیل‌شده", tone: "green" },
  cancelled: { label: "لغوشده", tone: "red" },
};

interface Row {
  id: string;
  ref_code: string;
  title: string;
  family: string;
  subtype: string;
  status: string;
  updated_at: string;
}

export function Dashboard() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [familyFilter, setFamilyFilter] = useState("all");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  usePageTitle("قراردادهای من");

  useEffect(() => {
    supabase
      .from("contracts")
      .select("id,ref_code,title,family,subtype,status,updated_at")
      .order("updated_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) setErr(faError(error.message));
        setRows((data as Row[]) ?? []);
      });
  }, []);

  const displayName = (user?.user_metadata?.display_name as string) || "";
  const needsProfile = rows !== null && rows.length >= 0 && !displayName && !localStorage.getItem("profile_dismissed");

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const r of rows ?? []) c[r.status] = (c[r.status] ?? 0) + 1;
    return c;
  }, [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (rows ?? []).filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (familyFilter !== "all" && r.family !== familyFilter) return false;
      if (!q) return true;
      const fam = familyById(r.family);
      const sub = fam?.subtypes.find((s) => s.id === r.subtype);
      return [r.title, r.ref_code, fam?.title, sub?.title].some((x) => (x ?? "").toLowerCase().includes(q));
    });
  }, [rows, query, statusFilter, familyFilter]);

  async function createNew() {
    setErr(null);
    const fam = familyById(familyFilter !== "all" ? familyFilter : "graphic")!;
    const { data, error } = await supabase
      .from("contracts")
      .insert({ family: fam.id, subtype: fam.subtypes[0].id, title: "" })
      .select("id")
      .single();
    if (error) setErr(faError(error.message));
    else if (data) nav(`/c/${data.id}`);
  }

  async function deleteDraft(id: string) {
    if (!confirm("این پیش‌نویس حذف شود؟ این کار برگشت‌پذیر نیست.")) return;
    setDeleting(id);
    const { error } = await supabase.from("contracts").delete().eq("id", id);
    setDeleting(null);
    if (error) setErr(faError(error.message));
    else setRows((rs) => (rs ?? []).filter((r) => r.id !== id));
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <div className="flex items-start justify-between gap-3 mb-5 flex-wrap">
        <div>
          <h1 className="text-xl font-bold">قراردادهای من</h1>
          <p className="text-sm text-ink-500 mt-0.5">
            {displayName ? `${displayName} عزیز، خوش آمدید.` : user?.email}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={familyFilter} onChange={(e) => setFamilyFilter(e.target.value)} aria-label="فیلتر گروه خدمت" className="w-40">
            <option value="all">همه خدمات</option>
            {FAMILIES.map((f) => (
              <option key={f.id} value={f.id}>{f.title}</option>
            ))}
          </Select>
          <Button onClick={createNew}>
            <FilePlus2 size={16} aria-hidden />
            قرارداد جدید
          </Button>
        </div>
      </div>

      {needsProfile && (
        <Card className="mb-5 border-brand-200 bg-brand-50/50">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-brand-100 text-brand-700 flex items-center justify-center shrink-0">
              <UserRound size={18} aria-hidden />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold mb-0.5">تکمیل اختیاری پروفایل</p>
              <p className="text-xs text-ink-500 leading-6 mb-2.5">
                نام نمایشی شما در قراردادها و پیام‌ها استفاده می‌شود. اگر می‌خواهید، بعداً از صفحه پروفایل هم می‌توانید آن را تکمیل کنید.
              </p>
              <div className="flex gap-2">
                <Link to="/app/profile">
                  <Button variant="subtle" size="sm">تکمیل پروفایل</Button>
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    localStorage.setItem("profile_dismissed", "1");
                    setRows((r) => r); // re-render
                  }}
                >
                  بعداً
                </Button>
              </div>
            </div>
            <button
              onClick={() => localStorage.setItem("profile_dismissed", "1")}
              aria-label="بستن"
              className="text-ink-400 hover:text-ink-700 p-1"
            >
              <X size={16} aria-hidden />
            </button>
          </div>
        </Card>
      )}

      {err && <Card className="mb-4 text-sm text-danger-700">{err}</Card>}

      {rows === null ? (
        <div className="space-y-3">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : (
        <>
          {/* filters — only when there is data */}
          {rows.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <div className="relative flex-1 min-w-56">
                <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400" aria-hidden />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="جست‌وجو در عنوان، کد قرارداد یا خدمت…"
                  className="pr-9"
                  aria-label="جست‌وجوی قرارداد"
                />
              </div>
              <div className="flex gap-1.5 flex-wrap" role="group" aria-label="فیلتر وضعیت">
                <button
                  onClick={() => setStatusFilter("all")}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${statusFilter === "all" ? "bg-brand-700 text-white border-brand-700" : "bg-white text-ink-600 border-ink-200 hover:border-ink-300"}`}
                >
                  همه ({faDigits(rows.length)})
                </button>
                {Object.entries(STATUS)
                  .filter(([k]) => counts[k])
                  .map(([k, v]) => (
                    <button
                      key={k}
                      onClick={() => setStatusFilter(statusFilter === k ? "all" : k)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${statusFilter === k ? "bg-brand-700 text-white border-brand-700" : "bg-white text-ink-600 border-ink-200 hover:border-ink-300"}`}
                    >
                      {v.label} ({faDigits(counts[k])})
                    </button>
                  ))}
              </div>
            </div>
          )}

          {rows.length === 0 ? (
            <Card>
              <EmptyState
                icon={<FileText size={24} aria-hidden />}
                title="هنوز قراردادی ندارید"
                desc="اولین قرارداد را در چند گام بسازید: خدمت را انتخاب می‌کنید، محدوده و خروجی‌ها را مشخص می‌کنید، مبلغ و اصلاحات را تعیین می‌کنید و برای سفارش‌دهنده می‌فرستید."
                action={<Button onClick={createNew} size="lg"><FilePlus2 size={16} aria-hidden />ایجاد اولین قرارداد</Button>}
              />
            </Card>
          ) : filtered.length === 0 ? (
            <Card className="text-center text-ink-500 py-10 text-sm">موردی مطابق جست‌وجو و فیلترها پیدا نشد.</Card>
          ) : (
            <div className="grid gap-3">
              {filtered.map((r) => {
                const s = STATUS[r.status] ?? STATUS.draft;
                const fam = familyById(r.family);
                const sub = fam?.subtypes.find((x) => x.id === r.subtype);
                const deletable = r.status === "draft";
                return (
                  <Card key={r.id} className="flex items-center justify-between gap-3 !p-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link to={`/app/c/${r.id}`} className="font-semibold text-[15px] truncate hover:text-brand-700 transition">
                          {r.title || "قرارداد بدون عنوان"}
                        </Link>
                        <Badge tone={s.tone}>{s.label}</Badge>
                      </div>
                      <div className="text-xs text-ink-400 mt-1.5 flex items-center gap-2 flex-wrap">
                        <span className="num">{r.ref_code}</span>
                        <span aria-hidden>·</span>
                        <span>{fam?.title}{sub ? ` — ${sub.title}` : ""}</span>
                        <span aria-hidden>·</span>
                        <span>{formatJalaliLong(r.updated_at.slice(0, 10))}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Link to={`/app/c/${r.id}/preview`} className="text-sm text-ink-500 hover:text-brand-700 px-2 py-1.5 rounded-lg hover:bg-ink-50 transition">
                        پیش‌نمایش
                      </Link>
                      <Link to={`/app/c/${r.id}`} className="text-sm font-semibold text-brand-700 hover:bg-brand-50 px-2 py-1.5 rounded-lg transition">
                        {deletable ? "ادامه" : "مشاهده"}
                      </Link>
                      {deletable && (
                        <button
                          onClick={() => deleteDraft(r.id)}
                          disabled={deleting === r.id}
                          title="حذف پیش‌نویس"
                          aria-label={`حذف پیش‌نویس ${r.title || r.ref_code}`}
                          className="p-2 rounded-lg text-ink-400 hover:text-danger-700 hover:bg-danger-50 transition disabled:opacity-40"
                        >
                          <Trash2 size={15} aria-hidden />
                        </button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
