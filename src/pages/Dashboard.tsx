import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import { Button, Card, Badge, Spinner } from "../components/ui";
import { FAMILIES } from "../catalog/families";
import { formatJalaliLong } from "../lib/format";

const STATUS: Record<string, { label: string; tone: "neutral" | "green" | "amber" | "blue" | "red" }> = {
  draft: { label: "پیش‌نویس", tone: "neutral" },
  sent: { label: "ارسال‌شده", tone: "blue" },
  changes_requested: { label: "درخواست تغییر", tone: "amber" },
  client_accepted: { label: "تأیید کارفرما", tone: "amber" },
  agreed: { label: "منعقد‌شده", tone: "green" },
  completed: { label: "تکمیل‌شده", tone: "green" },
  cancelled: { label: "لغو‌شده", tone: "red" },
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
  const [family, setFamily] = useState("graphic");

  useEffect(() => {
    supabase
      .from("contracts")
      .select("id,ref_code,title,family,subtype,status,updated_at")
      .order("updated_at", { ascending: false })
      .then(({ data }) => setRows((data as Row[]) ?? []));
  }, []);

  async function createNew() {
    const st = FAMILIES.find((f) => f.id === family)!.subtypes[0].id;
    const { data, error } = await supabase.from("contracts").insert({ family, subtype: st, title: "" }).select("id").single();
    if (!error && data) nav(`/c/${data.id}`);
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold">قراردادهای من</h1>
          <p className="text-sm text-slate-500">{user?.email}</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={family}
            onChange={(e) => setFamily(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
          >
            {FAMILIES.map((f) => (
              <option key={f.id} value={f.id}>
                {f.title}
              </option>
            ))}
          </select>
          <Button onClick={createNew}>+ قرارداد جدید</Button>
        </div>
      </div>

      {rows === null ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <Card className="text-center text-slate-500 py-12">
          هنوز قراردادی ندارید. روی «قرارداد جدید» بزنید و خدمت را انتخاب کنید.
        </Card>
      ) : (
        <div className="grid gap-3">
          {rows.map((r) => {
            const s = STATUS[r.status] ?? STATUS.draft;
            const fam = FAMILIES.find((f) => f.id === r.family);
            const sub = fam?.subtypes.find((x) => x.id === r.subtype);
            return (
              <Card key={r.id} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold truncate">{r.title || "قرارداد بدون عنوان"}</div>
                  <div className="text-xs text-slate-400 num">
                    {r.ref_code} · {fam?.title} — {sub?.title} · {formatJalaliLong(r.updated_at.slice(0, 10))}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge tone={s.tone}>{s.label}</Badge>
                  <Link to={`/c/${r.id}`} className="text-sm text-slate-600 hover:text-slate-900">
                    بازکردن
                  </Link>
                  <Link to={`/c/${r.id}/preview`} className="text-sm text-slate-400 hover:text-slate-700">
                    پیش‌نمایش
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
