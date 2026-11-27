import { useEffect, useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import { Card, Button, Banner, Badge, Textarea, Spinner } from "../components/ui";
import { DocView } from "../lib/docHtml";
import { callProvider } from "../lib/api";
import { makePdf, downloadPdf } from "../lib/pdfClient";
import { renderVariants, type RenderMeta } from "../lib/contract";
import type { DocModel } from "../doc/types";
import { faDigits, formatJalaliLong, formatDateTime } from "../lib/format";

interface Row {
  id: string;
  ref_code: string;
  title: string;
  status: string;
  draft: any;
  client_label: string;
  current_version_id: string | null;
}

interface Version {
  id: string;
  version_no: number;
  kind: string;
  state: string;
  docs: Record<string, DocModel>;
  doc_hashes: Record<string, string>;
  created_at: string;
}

interface Acceptance {
  id: string;
  party: "client" | "provider";
  option_key: string;
  accepted_name: string;
  accepted_at: string;
}

interface CommentRow {
  id: string;
  author: "provider" | "client";
  article_key: string | null;
  body: string;
  kind: string;
  created_at: string;
}

interface EventRow {
  id: string;
  actor: string;
  kind: string;
  created_at: string;
}

const EVENT_LABEL: Record<string, string> = {
  created: "ایجاد قرارداد",
  sent: "ارسال نسخه به سفارش‌دهنده",
  viewed: "مشاهده توسط سفارش‌دهنده",
  client_accepted: "پذیرش سفارش‌دهنده",
  provider_accepted: "پذیرش ارائه‌دهنده",
  agreed: "نهایی‌شدن قرارداد",
  comment: "ثبت نظر",
  changes_requested: "درخواست تغییر",
  amendment_sent: "ارسال پیوست",
  completed: "تکمیل",
  cancelled: "لغو",
  link_created: "ساخت پیوند خصوصی",
  link_revoked: "لغو پیوند",
};

export function PreviewPage() {
  const { id } = useParams();
  const { session } = useAuth();
  const [row, setRow] = useState<Row | null>(null);
  const [version, setVersion] = useState<Version | null>(null);
  const [acceptances, setAcceptances] = useState<Acceptance[]>([]);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [variantKey, setVariantKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error" | "info"; text: string } | null>(null);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!id) return;
    (async () => {
      const { data: r } = await supabase.from("contracts").select("id,ref_code,title,status,draft,client_label,current_version_id").eq("id", id).single();
      if (!r) {
        setLoading(false);
        return;
      }
      setRow(r as Row);
      if ((r as Row).current_version_id) {
        const vid = (r as Row).current_version_id!;
        const [v, acc, cm, ev] = await Promise.all([
          supabase.from("contract_versions").select("id,version_no,kind,state,docs,doc_hashes,created_at").eq("id", vid).single(),
          supabase.from("version_acceptances").select("id,party,option_key,accepted_name,accepted_at").eq("version_id", vid),
          supabase.from("contract_comments").select("id,author,article_key,body,kind,created_at").eq("contract_id", id).order("created_at", { ascending: true }),
          supabase.from("contract_events").select("id,actor,kind,created_at").eq("contract_id", id).order("created_at", { ascending: false }).limit(30),
        ]);
        if (v.data) setVersion(v.data as Version);
        setAcceptances((acc.data as Acceptance[]) ?? []);
        setComments((cm.data as CommentRow[]) ?? []);
        setEvents((ev.data as EventRow[]) ?? []);
      } else {
        const ev = await supabase.from("contract_events").select("id,actor,kind,created_at").eq("contract_id", id).order("created_at", { ascending: false }).limit(30);
        setEvents((ev.data as EventRow[]) ?? []);
      }
      setLoading(false);
    })();
  }, [id]);

  const docs = useMemo(() => {
    if (!row?.draft) return null;
    try {
      const meta: RenderMeta = { refCode: row.ref_code };
      return renderVariants(row.draft, meta);
    } catch {
      return null;
    }
  }, [row]);

  const keys = useMemo(() => Object.keys(docs ?? version?.docs ?? {}), [docs, version]);
  const activeKey = variantKey || keys[0] || "";
  const activeDoc = (docs ?? version?.docs)?.[activeKey] ?? null;

  if (loading || !row) return <Spinner />;

  const statusFa: Record<string, string> = {
    draft: "پیش‌نویس",
    sent: "ارسال‌شده",
    changes_requested: "درخواست تغییر",
    client_accepted: "تأیید سفارش‌دهنده",
    agreed: "منعقد‌شده",
    completed: "تکمیل‌شده",
    cancelled: "لغو‌شده",
  };

  const clientAcc = acceptances.find((a) => a.party === "client");
  const providerAcc = acceptances.find((a) => a.party === "provider");
  const sent = !!version;

  async function doSend() {
    if (!docs || !session || !id) return;
    setBusy(true);
    setMsg(null);
    const res = await callProvider({ action: "send", id, data: row!.draft, docs }, session.access_token);
    setBusy(false);
    if (res?.error) {
      setMsg({ tone: "error", text: `خطا در ارسال: ${res.error}` });
      return;
    }
    setMsg({ tone: "info", text: "نسخه برای سفارش‌دهنده ارسال شد. حالا پیوند خصوصی را بسازید و برایش بفرستید." });
    // Reload version data
    const { data: v } = await supabase.from("contract_versions").select("id,version_no,kind,state,docs,doc_hashes,created_at").eq("id", res.version_id).single();
    if (v) setVersion(v as Version);
    setRow({ ...row!, status: "sent", current_version_id: res.version_id });
  }

  async function createLink() {
    if (!session || !id) return;
    setBusy(true);
    const res = await callProvider({ action: "create_link", id, expires_hours: 720 }, session.access_token);
    setBusy(false);
    if (res?.error) {
      setMsg({ tone: "error", text: `خطا در ساخت پیوند: ${res.error}` });
      return;
    }
    setShareToken(res.token);
  }

  async function revokeLink() {
    if (!session || !shareToken) return;
    setBusy(true);
    await callProvider({ action: "revoke_link", token: shareToken }, session.access_token);
    setBusy(false);
    setShareToken(null);
    setMsg({ tone: "info", text: "پیوند قبلی لغو شد." });
  }

  async function acceptProvider() {
    if (!session || !version || !clientAcc) return;
    setBusy(true);
    const res = await callProvider(
      {
        action: "accept_provider",
        version_id: version.id,
        option_key: clientAcc.option_key,
        accepted_name: (session.user?.user_metadata?.display_name as string) || "",
      },
      session.access_token,
    );
    setBusy(false);
    if (res?.error) {
      setMsg({ tone: "error", text: `خطا در پذیرش: ${res.error}` });
      return;
    }
    setMsg({ tone: "ok", text: "پذیرش شما ثبت شد و قرارداد نهایی شد." });
    setRow({ ...row!, status: "agreed" });
    const { data: acc } = await supabase.from("version_acceptances").select("id,party,option_key,accepted_name,accepted_at").eq("version_id", version.id);
    setAcceptances((acc as Acceptance[]) ?? []);
  }

  async function addComment() {
    if (!session || !note.trim()) return;
    setBusy(true);
    const res = await callProvider(
      { action: "comment", contract_id: id, version_id: version?.id ?? null, body: note.trim(), kind: "comment" },
      session.access_token,
    );
    setBusy(false);
    if (res?.error) {
      setMsg({ tone: "error", text: `خطا: ${res.error}` });
      return;
    }
    setNote("");
    const { data: cm } = await supabase.from("contract_comments").select("id,author,article_key,body,kind,created_at").eq("contract_id", id).order("created_at", { ascending: true });
    setComments((cm as CommentRow[]) ?? []);
  }

  async function exportPdf(withAcceptance: boolean) {
    if (!row || !activeDoc) return;
    setBusy(true);
    try {
      const chosen = clientAcc?.option_key ?? activeKey;
      const hash = version?.doc_hashes?.[chosen];
      const bytes = await makePdf(activeDoc, {
        watermark: sent ? undefined : "پیش‌نویس — هنوز ارسال نشده",
        headerTitle: activeDoc.title,
        headerRef: row.ref_code,
        footerNote: `${row.client_label} — قرارداد ${row.ref_code}`,
        acceptance:
          withAcceptance && version && hash
            ? {
                versionNo: version.version_no,
                contentHash: hash,
                rows: acceptances.map((a) => ({
                  role: a.party === "client" ? "سفارش‌دهنده" : "ارائه‌دهنده",
                  name: a.accepted_name,
                  at: formatDateTime(a.accepted_at),
                })),
                note: "این نسخه PDF پس از ثبت پذیرش‌ها تولید شده است.",
              }
            : undefined,
      });
      downloadPdf(bytes, `قرارداد-${row.ref_code}${sent ? `-v${version?.version_no}` : "-draft"}.pdf`);
    } finally {
      setBusy(false);
    }
  }

  const shareUrl = shareToken ? `${location.origin}${import.meta.env.BASE_URL}#/client/${shareToken}` : null;

  return (
    <div className="max-w-4xl mx-auto px-4 py-5">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div>
          <h1 className="text-xl font-bold">{row.title || "قرارداد"}</h1>
          <p className="text-xs text-ink-400 num mt-1">
            {row.ref_code} · {statusFa[row.status] ?? row.status}
          </p>
        </div>
        <div className="flex gap-2">
          <Link to={`/app/c/${id}`}>
            <Button variant="ghost">بازگشت به ویرایش</Button>
          </Link>
          {!sent && docs && (
            <Button onClick={doSend} disabled={busy}>ارسال برای سفارش‌دهنده</Button>
          )}
        </div>
      </div>

      {msg && <Banner tone={msg.tone} className="mb-4">{msg.text}</Banner>}

      {/* Share link */}
      {(sent || row.status === "sent") && (
        <Card className="mb-4">
          <h2 className="font-bold mb-2">پیوند خصوصی سفارش‌دهنده</h2>
          {shareUrl ? (
            <div>
              <p className="text-xs text-ink-400 mb-2">این پیوند را برای سفارش‌دهنده بفرستید. او بدون ثبت‌نام می‌تواند متن را بخواند، نظر بدهد و بپذیرد. پیوند ۳۰ روز اعتبار دارد.</p>
              <div className="flex gap-2 items-center flex-wrap">
                <code dir="ltr" className="text-xs bg-ink-100 rounded-lg px-3 py-2 break-all flex-1 min-w-0">{shareUrl}</code>
                <Button variant="ghost" onClick={() => navigator.clipboard.writeText(shareUrl)}>کپی</Button>
                <Button variant="danger" onClick={revokeLink} disabled={busy}>لغو پیوند</Button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-xs text-ink-400 flex-1">پیوندی فعال نیست. با ساخت پیوند، سفارش‌دهنده بدون حساب کاربری به متن دسترسی پیدا می‌کند.</p>
              <Button onClick={createLink} disabled={busy}>ساخت پیوند سفارش‌دهنده</Button>
            </div>
          )}
        </Card>
      )}

      {/* Acceptance status */}
      {sent && (
        <Card className="mb-4">
          <h2 className="font-bold mb-2">وضعیت پذیرش (نسخه {faDigits(version!.version_no)})</h2>
          <div className="grid sm:grid-cols-2 gap-3 mb-3">
            <div className="rounded-xl border border-ink-200 p-3">
              <div className="text-sm font-semibold mb-1">سفارش‌دهنده {row.client_label && `— ${row.client_label}`}</div>
              {clientAcc ? (
                <p className="text-xs text-emerald-700">
                  ✓ پذیرفت — {clientAcc.accepted_name} · {formatDateTime(clientAcc.accepted_at)}
                </p>
              ) : (
                <p className="text-xs text-ink-400">هنوز پذیرش ثبت نشده.</p>
              )}
            </div>
            <div className="rounded-xl border border-ink-200 p-3">
              <div className="text-sm font-semibold mb-1">شما (ارائه‌دهنده)</div>
              {providerAcc ? (
                <p className="text-xs text-emerald-700">✓ پذیرفتید — {formatDateTime(providerAcc.accepted_at)}</p>
              ) : clientAcc ? (
                <Button onClick={acceptProvider} disabled={busy}>من نیز این نسخه را می‌پذیرم</Button>
              ) : (
                <p className="text-xs text-ink-400">پس از پذیرش سفارش‌دهنده، نسخه انتخابی او را تأیید کنید.</p>
              )}
            </div>
          </div>
          {clientAcc && (
            <div className="text-xs text-ink-400 break-all bg-ink-50 rounded-lg p-3" dir="ltr">
              {version?.doc_hashes?.[clientAcc.option_key]}
            </div>
          )}
        </Card>
      )}

      {/* Comments */}
      {(sent || comments.length > 0) && (
        <Card className="mb-4">
          <h2 className="font-bold mb-2">گفتگو و نظرات</h2>
          {comments.length === 0 && <p className="text-xs text-ink-400 mb-2">هنوز نظری ثبت نشده است.</p>}
          <div className="space-y-2 mb-3">
            {comments.map((c) => (
              <div key={c.id} className={`rounded-xl border p-3 text-sm ${c.author === "client" ? "bg-ink-50 border-ink-200" : "bg-sky-50 border-sky-200"}`}>
                <div className="flex items-center gap-2 mb-1">
                  <Badge tone={c.author === "client" ? "neutral" : "blue"}>{c.author === "client" ? "سفارش‌دهنده" : "شما"}</Badge>
                  {c.kind === "change_request" && <Badge tone="amber">درخواست تغییر</Badge>}
                  <span className="text-xs text-ink-400">{formatDateTime(c.created_at)}</span>
                </div>
                <p className="whitespace-pre-wrap">{c.body}</p>
              </div>
            ))}
          </div>
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="پاسخ یا یادداشت خود را بنویسید…" />
          <Button className="mt-2" variant="ghost" onClick={addComment} disabled={busy || !note.trim()}>ارسال یادداشت</Button>
        </Card>
      )}

      {/* Document preview */}
      {activeDoc && (
        <Card className="mb-4">
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
            <h2 className="font-bold">پیش‌نمایش متن{sent && " نسخه ارسال‌شده"}</h2>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => exportPdf(false)} disabled={busy}>دانلود PDF ساده</Button>
              {sent && (
                <Button variant="ghost" onClick={() => exportPdf(true)} disabled={busy}>PDF با ثبت پذیرش</Button>
              )}
            </div>
          </div>
          {keys.length > 1 && (
            <div className="flex gap-2 mb-3 flex-wrap">
              {keys.map((k) => (
                <button
                  key={k}
                  onClick={() => setVariantKey(k)}
                  className={`px-3 py-1.5 rounded-lg text-sm border ${activeKey === k ? "bg-brand-700 text-white border-brand-700" : "border-ink-300 hover:bg-ink-50"}`}
                >
                  {docs?.[k]?.choice?.label ?? version?.docs?.[k]?.choice?.label ?? k}
                </button>
              ))}
            </div>
          )}
          <DocView doc={activeDoc} />
          {version && <p className="text-xs text-ink-400 mt-3">این نسخه در {formatJalaliLong(version.created_at.slice(0, 10))} ارسال شده و متن آن تغییرناپذیر است. برای اصلاح، سفارش‌دهنده درخواست تغییر می‌دهد و نسخه جدید (پیوست) ارسال می‌کنید.</p>}
        </Card>
      )}

      {/* Events */}
      <Card>
        <h2 className="font-bold mb-2">تاریخچه رویدادها</h2>
        <ul className="text-sm space-y-1">
          {events.map((e) => (
            <li key={e.id} className="flex items-center gap-2 text-ink-600">
              <span className="text-xs text-ink-400 num shrink-0">{formatDateTime(e.created_at)}</span>
              <span>{EVENT_LABEL[e.kind] ?? e.kind}</span>
            </li>
          ))}
          {events.length === 0 && <li className="text-xs text-ink-400">رویدادی ثبت نشده است.</li>}
        </ul>
      </Card>
    </div>
  );
}
