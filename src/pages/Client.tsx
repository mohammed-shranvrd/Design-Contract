import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { callClient } from "../lib/api";
import { Card, Button, Input, Textarea, Banner, Badge, Spinner } from "../components/ui";
import { DocView } from "../lib/docHtml";
import { makePdf, downloadPdf } from "../lib/pdfClient";
import type { DocModel } from "../doc/types";
import { APP_NAME } from "../config";

interface ResolvePayload {
  contract_id: string;
  ref_code: string;
  status: string;
  version_id: string;
  version_no: number;
  data: any;
  docs: Record<string, DocModel>;
  doc_hashes: Record<string, string>;
  client_label: string;
  title: string;
  acceptances: { party: "client" | "provider"; option_key: string }[];
}

type Phase = "loading" | "ready" | "error" | "accepted" | "sending";

export function ClientPage() {
  const { token } = useParams();
  const [phase, setPhase] = useState<Phase>("loading");
  const [payload, setPayload] = useState<ResolvePayload | null>(null);
  const [errKey, setErrKey] = useState<string | null>(null);
  const [optionKey, setOptionKey] = useState<string>("");
  const [doc, setDoc] = useState<DocModel | null>(null);
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  const [commentOpen, setCommentOpen] = useState(false);
  const [commentBody, setCommentBody] = useState("");
  const [commentKind, setCommentKind] = useState<"comment" | "change_request">("comment");
  const [changesOpen, setChangesOpen] = useState(false);
  const [changesBody, setChangesBody] = useState("");
  const [msg, setMsg] = useState<{ tone: "ok" | "error" | "info"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    callClient({ action: "resolve", token }).then((res) => {
      if (res?.error) {
        setErrKey(res.error);
        setPhase("error");
        return;
      }
      setPayload(res as ResolvePayload);
      const keys = Object.keys(res.docs ?? {});
      const first = keys[0] ?? "";
      setOptionKey(first);
      setDoc(res.docs[first] ?? null);
      setPhase("ready");
    });
  }, [token]);

  const clientAccepted = payload?.acceptances.some((a) => a.party === "client") ?? false;
  const providerAccepted = payload?.acceptances.some((a) => a.party === "provider") ?? false;
  const chosenHash = payload?.doc_hashes?.[optionKey] ?? "";
  const variantKeys = useMemo(() => Object.keys(payload?.docs ?? {}), [payload]);

  function pickOption(k: string) {
    setOptionKey(k);
    setDoc(payload!.docs[k] ?? null);
  }

  async function accept() {
    if (!token || !payload) return;
    setBusy(true);
    setMsg(null);
    const res = await callClient({
      action: "accept",
      token,
      version_id: payload.version_id,
      option_key: optionKey,
      accepted_name: name.trim(),
    });
    setBusy(false);
    if (res?.error) {
      setMsg({ tone: "error", text: errFa(res.error) });
      return;
    }
    setPayload({ ...payload, acceptances: [...payload.acceptances, { party: "client", option_key: optionKey }] });
    setPhase("accepted");
  }

  async function sendComment() {
    if (!token || !payload || !commentBody.trim()) return;
    setBusy(true);
    const res = await callClient({
      action: "comment",
      token,
      version_id: payload.version_id,
      article_key: null,
      body: commentBody.trim(),
      kind: commentKind,
    });
    setBusy(false);
    if (res?.error) {
      setMsg({ tone: "error", text: errFa(res.error) });
      return;
    }
    setCommentBody("");
    setCommentOpen(false);
    setMsg({ tone: "ok", text: "پیام شما برای ارائه‌دهنده ارسال شد." });
  }

  async function sendChanges() {
    if (!token || !payload || !changesBody.trim()) return;
    setBusy(true);
    const res = await callClient({
      action: "changes",
      token,
      version_id: payload.version_id,
      message: changesBody.trim(),
    });
    setBusy(false);
    if (res?.error) {
      setMsg({ tone: "error", text: errFa(res.error) });
      return;
    }
    setChangesBody("");
    setChangesOpen(false);
    setMsg({ tone: "ok", text: "درخواست تغییر ثبت شد؛ ارائه‌دهنده نسخه اصلاح‌شده را برایتان می‌فرستد." });
  }

  async function download() {
    if (!doc || !payload) return;
    setBusy(true);
    try {
      const bytes = await makePdf(doc, {
        watermark: "نسخه غیررسمی — پیش از پذیرش",
        headerTitle: doc.title,
        headerRef: payload.ref_code,
        footerNote: `${payload.client_label} — قرارداد ${payload.ref_code}`,
      });
      downloadPdf(bytes, `قرارداد-${payload.ref_code}.pdf`);
    } finally {
      setBusy(false);
    }
  }

  if (phase === "loading") return <Spinner />;

  if (phase === "error") {
    const texts: Record<string, string> = {
      invalid_link: "این پیوند معتبر نیست.",
      expired: "این پیوند منقضی شده است؛ از ارائه‌دهنده بخواهید پیوند تازه‌ای بفرستد.",
      revoked: "ارائه‌دهنده دسترسی این پیوند را لغو کرده است.",
      no_version: "هنوز نسخه‌ای از این قرارداد ارسال نشده است.",
      rate_limited: "تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.",
    };
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="max-w-sm text-center">
          <h1 className="text-xl font-bold mb-2">{APP_NAME}</h1>
          <Banner tone="error">{texts[errKey ?? ""] ?? "خطا در بازکردن پیوند."}</Banner>
        </Card>
      </div>
    );
  }

  if (!payload || !doc) return <Spinner />;

  const multiple = variantKeys.length > 1;

  return (
    <div className="min-h-full">
      <header className="bg-brand-700 text-white">
        <div className="max-w-3xl mx-auto px-4 py-5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h1 className="text-lg font-bold">{payload.title}</h1>
              <p className="text-xs text-ink-300 num mt-1">
                {payload.ref_code} · نسخه {payload.version_no}
                {payload.client_label ? ` · ${payload.client_label}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {providerAccepted ? (
                <Badge tone="green">قرارداد نهایی شد</Badge>
              ) : clientAccepted ? (
                <Badge tone="amber">در انتظار تأیید ارائه‌دهنده</Badge>
              ) : payload.status === "changes_requested" ? (
                <Badge tone="amber">درخواست تغییر ثبت شده</Badge>
              ) : (
                <Badge tone="blue">در انتظار بررسی شما</Badge>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-5">
        {msg && <Banner tone={msg.tone} className="mb-4">{msg.text}</Banner>}

        {multiple && !clientAccepted && (
          <Card className="mb-4">
            <h2 className="font-bold mb-1">روش پرداخت را انتخاب کنید</h2>
            <p className="text-xs text-ink-400 mb-3">یکی از روش‌های پیشنهادی ارائه‌دهنده را برگزینید؛ قرارداد بر همان اساس نهایی می‌شود.</p>
            <div className="grid gap-2">
              {variantKeys.map((k) => {
                const d = payload.docs[k];
                return (
                  <button
                    key={k}
                    onClick={() => pickOption(k)}
                    className={`text-right p-3 rounded-xl border ${optionKey === k ? "bg-brand-700 text-white border-brand-700" : "bg-white border-ink-300 hover:bg-ink-50"}`}
                  >
                    <div className="font-semibold">{d.choice?.label ?? k}</div>
                    <ul className={`text-xs mt-1 space-y-0.5 ${optionKey === k ? "text-ink-300" : "text-ink-500"}`}>
                      {(d.choice?.lines ?? []).map((l, i) => (
                        <li key={i}>• {l}</li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>
          </Card>
        )}

        {phase === "accepted" ? (
          <Card className="text-center py-8">
            <div className="text-4xl mb-3">✅</div>
            <h2 className="text-xl font-bold mb-2">پذیرش شما ثبت شد</h2>
            <p className="text-sm text-ink-500 mb-4">
              {providerAccepted
                ? "قرارداد با پذیرش دو طرف نهایی شد. می‌توانید نسخه PDF را دانلود کنید."
                : "حالا ارائه‌دهنده نیز باید نسخه همین متن را تأیید کند تا قرارداد نهایی شود. نتیجه از طریق ایمیل به شما اعلام می‌شود."}
            </p>
            <div className="text-xs text-ink-400 break-all bg-ink-50 rounded-lg p-3" dir="ltr">
              {chosenHash}
            </div>
            <Button className="mt-4" onClick={download} disabled={busy}>
              دانلود PDF قرارداد
            </Button>
          </Card>
        ) : (
          <>
            <Card className="mb-4">
              <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                <h2 className="font-bold">متن قرارداد</h2>
                <Button variant="ghost" onClick={download} disabled={busy}>
                  دانلود PDF
                </Button>
              </div>
              <DocView doc={doc} />
            </Card>

            {!clientAccepted && (
              <Card className="mb-4">
                <h2 className="font-bold mb-1">پذیرش قرارداد</h2>
                <p className="text-xs text-ink-400 mb-3">
                  با پذیرش، «سوابق ثبت پذیرش نسخه» شامل شماره نسخه {payload.version_no}، اثر انگشت رمزنگاری متن (SHA-256)، زمان و نام ثبت‌شده شما ذخیره می‌شود. این ثبت، امضای الکترونیکی قانونی نیست؛ بلکه اعلام پذیرش شما نزد طرفین است.
                </p>
                <div className="mb-3">
                  <span className="block text-sm font-semibold text-ink-700 mb-1">نام و نام خانوادگی (همان‌گونه که در قرارداد آمده)</span>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً سارا محمدی" />
                </div>
                <label className="flex items-start gap-2 text-sm mb-3">
                  <input type="checkbox" className="mt-1.5" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                  <span>متن قرارداد را مطالعه کردم و تمام بندهای آن، از جمله مبلغ و روش پرداخت، را می‌پذیرم. این کنش، ثبت اعلام پذیرش نسخه است.</span>
                </label>
                <Button className="w-full" disabled={busy || !name.trim() || !agree} onClick={accept}>
                  ثبت اعلام پذیرش
                </Button>
              </Card>
            )}

            <Card>
              <h2 className="font-bold mb-2">نظر یا درخواست تغییر</h2>
              <p className="text-xs text-ink-400 mb-3">اگر بخشی از قرارداد نیاز به گفتگو یا اصلاح دارد، پیش از پذیرش اینجا بنویسید.</p>
              <div className="flex gap-2 flex-wrap mb-3">
                <Button variant="ghost" onClick={() => { setCommentOpen(!commentOpen); setChangesOpen(false); }}>
                  ثبت نظر روی متن
                </Button>
                <Button variant="subtle" onClick={() => { setChangesOpen(!changesOpen); setCommentOpen(false); }}>
                  درخواست اصلاح و نسخه جدید
                </Button>
              </div>
              {commentOpen && (
                <div>
                  <span className="block text-sm font-semibold text-ink-700 mb-1">متن پیام</span>
                  <Textarea rows={3} value={commentBody} onChange={(e) => setCommentBody(e.target.value)} placeholder="مثلاً: در ماده ۳ اصلاحات، سقف نوبت‌ها کم است." />
                  <label className="flex items-center gap-2 text-sm mt-2 mb-3">
                    <input type="checkbox" checked={commentKind === "change_request"} onChange={(e) => setCommentKind(e.target.checked ? "change_request" : "comment")} />
                    <span>این پیام درخواست تغییر است (نه فقط نظر)</span>
                  </label>
                  <Button onClick={sendComment} disabled={busy || !commentBody.trim()}>ارسال پیام</Button>
                </div>
              )}
              {changesOpen && (
                <div>
                  <span className="block text-sm font-semibold text-ink-700 mb-1">چه چیزهایی باید تغییر کند؟</span>
                  <Textarea rows={4} value={changesBody} onChange={(e) => setChangesBody(e.target.value)} placeholder="تغییرات موردنظر را دقیق بنویسید…" />
                  <Button className="mt-2" variant="danger" onClick={sendChanges} disabled={busy || !changesBody.trim()}>
                    ارسال درخواست تغییر
                  </Button>
                </div>
              )}
            </Card>
          </>
        )}

        <p className="text-xs text-ink-400 text-center mt-8 leading-6">
          این صفحه از طریق پیوند خصوصی ارائه‌دهنده باز شده است؛ نیازی به ثبت‌نام یا رمز نیست.
          هر پذیرش با زمان، نشانی شبکه و اثر انگشت رمزنگاری متن (SHA-256) در «سوابق ثبت پذیرش نسخه» ذخیره می‌شود؛ این ثبت جایگزین امضای الکترونیکی نیست.
        </p>
      </main>
    </div>
  );
}

function errFa(key: string): string {
  const map: Record<string, string> = {
    rate_limited: "تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.",
    invalid_link: "این پیوند معتبر نیست.",
    bad_option: "روش پرداخت انتخابی معتبر نیست.",
    missing_fields: "اطلاعات ناقص است؛ نام خود را وارد کنید.",
    closed: "این قرارداد بسته شده و قابل تغییر نیست.",
    network: "خطای شبکه؛ دوباره تلاش کنید.",
  };
  return map[key] ?? `خطا (${key})؛ دوباره تلاش کنید.`;
}
