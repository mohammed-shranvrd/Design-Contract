import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";
import { Button, Card, Field, Input, Banner } from "../components/ui";
import { faError } from "../lib/errors";
import { usePageTitle } from "../hooks/usePageTitle";
import { BrandMark } from "../App";

/** Signed-out auth screens: simple, direct, no email confirmation (product decision).
 * Password reset still goes through email — that is a different flow. */
export function AuthPage() {
  const { signIn, session } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [mode, setMode] = useState<"signin" | "signup">(params.get("mode") === "signup" ? "signup" : "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error" | "info"; text: string } | null>(null);
  usePageTitle(mode === "signup" ? "ایجاد حساب" : "ورود");

  // Already signed in? go straight to the dashboard.
  useEffect(() => {
    if (session) nav("/app", { replace: true });
  }, [session]);

  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    if (busy) return;
    setMsg(null);
    if (password.length < 6) {
      setMsg({ tone: "error", text: "رمز عبور دست‌کم ۶ کاراکتر باشد." });
      return;
    }
    setBusy(true);
    if (mode === "signin") {
      const { error } = await signIn(email.trim(), password);
      setBusy(false);
      if (error) setMsg({ tone: "error", text: faError(error) });
      else nav("/app");
    } else {
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
      setBusy(false);
      if (error) {
        setMsg({ tone: "error", text: faError(error.message) });
        return;
      }
      // Product decision: email confirmation is off, so a session should come back.
      if (data.session) nav("/app");
      else
        setMsg({
          tone: "info",
          text: "حساب ایجاد شد اما نشست فعال برگردانده نشد؛ وارد شوید. اگر ایمیل تأیید خواسته شد، آن را از صندوق تأیید کنید.",
        });
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: "linear-gradient(180deg,#142239,#213D65)" }}>
      <Card className="w-full max-w-sm shadow-pop">
        <div className="text-center mb-5">
          <Link to="/" className="inline-flex items-center justify-center mb-3" aria-label="صفحه معرفی">
            <BrandMark size={44} />
          </Link>
          <h1 className="text-xl font-bold">{mode === "signup" ? "ایجاد حساب ارائه‌دهنده" : "ورود ارائه‌دهندگان"}</h1>
          <p className="text-sm text-ink-500 mt-1.5">
            {mode === "signup" ? "فقط ایمیل و رمز عبور؛ مستقیم وارد می‌شوید." : "با ایمیل و رمز عبور وارد شوید."}
          </p>
        </div>
        {msg && <Banner tone={msg.tone} className="mb-3">{msg.text}</Banner>}
        <form onSubmit={submit}>
          <Field label="ایمیل" required>
            <Input
              type="email"
              dir="ltr"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </Field>
          <Field label="رمز عبور" required>
            <div className="relative">
              <Input
                type={show ? "text" : "password"}
                dir="ltr"
                required
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="pl-11"
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                aria-label={show ? "مخفی‌کردن رمز" : "نمایش رمز"}
                aria-pressed={show}
                className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-ink-100 transition"
              >
                {show ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />}
              </button>
            </div>
          </Field>
          <Button type="submit" className="w-full mt-2" disabled={busy} loading={busy} size="lg">
            {mode === "signin" ? "ورود به حساب" : "ایجاد حساب"}
          </Button>
        </form>
        <div className="mt-4 text-sm text-center text-ink-500 flex flex-col gap-2">
          <button className="hover:text-brand-700 transition" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setMsg(null); }}>
            {mode === "signin" ? "حساب کاربری ندارید؟ ایجاد حساب" : "حساب کاربری دارید؟ ورود"}
          </button>
          {mode === "signin" && (
            <Link to="/reset" className="hover:text-brand-700 transition">
              فراموشی رمز عبور
            </Link>
          )}
        </div>
        <p className="mt-5 text-xs text-ink-400 text-center leading-6">
          سفارش‌دهنده به حساب نیاز ندارد؛ از <span className="font-semibold">پیوند خصوصی</span> قرارداد استفاده می‌کند.
        </p>
      </Card>
    </div>
  );
}

export function ResetPage() {
  const { resetPassword } = useAuth();
  const nav = useNavigate();
  const [recovery, setRecovery] = useState<boolean | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error" | "info"; text: string } | null>(null);
  usePageTitle("بازنشانی رمز عبور");

  // The recovery email link lands here with a token; supabase-js signs the
  // user in and we offer the new-password form instead of the request form.
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setRecovery(!!data.session));
  }, []);

  async function sendLink(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    const { error } = await resetPassword(email);
    setBusy(false);
    setMsg(error ? { tone: "error", text: faError(error) } : { tone: "ok", text: "اگر این ایمیل ثبت‌شده باشد، پیوند بازنشانی برایش ارسال شد. صندوق ایمیل را بررسی کنید." });
  }

  async function setNewPassword(e?: React.FormEvent) {
    e?.preventDefault();
    if (password.length < 6) {
      setMsg({ tone: "error", text: "رمز عبور دست‌کم ۶ کاراکتر باشد." });
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setMsg({ tone: "error", text: faError(error.message) });
    else nav("/app");
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: "linear-gradient(180deg,#142239,#213D65)" }}>
      <Card className="w-full max-w-sm shadow-pop">
        <div className="text-center mb-5">
          <Link to="/" className="inline-flex items-center justify-center mb-3" aria-label="صفحه معرفی">
            <BrandMark size={44} />
          </Link>
          <h1 className="text-xl font-bold">
            {recovery === null ? "بازنشانی رمز عبور" : recovery ? "تعیین رمز عبور جدید" : "بازنشانی رمز عبور"}
          </h1>
        </div>
        {msg && <Banner tone={msg.tone} className="mb-3">{msg.text}</Banner>}
        {recovery === null ? (
          <p className="text-sm text-ink-400 text-center py-6">بارگذاری…</p>
        ) : recovery ? (
          <form onSubmit={setNewPassword}>
            <p className="text-sm text-ink-500 mb-4">پیوند بازنشانی معتبر است. رمز تازه خود را انتخاب کنید.</p>
            <Field label="رمز عبور جدید" required>
              <div className="relative">
                <Input
                  type={show ? "text" : "password"}
                  dir="ltr"
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pl-11"
                />
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  aria-label={show ? "مخفی‌کردن رمز" : "نمایش رمز"}
                  aria-pressed={show}
                  className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-ink-100 transition"
                >
                  {show ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />}
                </button>
              </div>
            </Field>
            <Button type="submit" className="w-full" disabled={busy} loading={busy} size="lg">
              ذخیره رمز جدید
            </Button>
          </form>
        ) : (
          <form onSubmit={sendLink}>
            <p className="text-sm text-ink-500 mb-4">ایمیل خود را وارد کنید تا پیوند بازنشانی برایتان بفرستیم.</p>
            <Field label="ایمیل" required>
              <Input type="email" dir="ltr" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Button type="submit" className="w-full" disabled={busy} loading={busy} size="lg">
              ارسال پیوند بازنشانی
            </Button>
          </form>
        )}
        <div className="mt-4 text-sm text-center">
          <Link to="/auth" className="text-ink-500 hover:text-brand-700 transition">
            بازگشت به ورود
          </Link>
        </div>
      </Card>
    </div>
  );
}
