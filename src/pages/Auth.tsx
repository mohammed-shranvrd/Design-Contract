import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";
import { APP_NAME } from "../config";
import { Button, Card, Field, Input, Banner } from "../components/ui";

export function AuthPage() {
  const { signIn, signUp } = useAuth();
  const nav = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error" | "info"; text: string } | null>(null);

  async function submit() {
    setBusy(true);
    setMsg(null);
    if (mode === "signin") {
      const { error } = await signIn(email, password);
      setBusy(false);
      if (error) setMsg({ tone: "error", text: faErr(error) });
      else nav("/");
    } else {
      if (password.length < 8) {
        setBusy(false);
        setMsg({ tone: "error", text: "رمز عبور حداقل ۸ کاراکتر باشد." });
        return;
      }
      const { error } = await signUp(email, password, name);
      setBusy(false);
      if (error) setMsg({ tone: "error", text: faErr(error) });
      else setMsg({ tone: "info", text: "ایمیل تأیید برای شما ارسال شد. پس از تأیید ایمیل وارد شوید." });
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: "linear-gradient(180deg,#0f172a,#1e293b)" }}>
      <Card className="w-full max-w-sm">
        <div className="text-center mb-5">
          <h1 className="text-2xl font-bold">{APP_NAME}</h1>
          <p className="text-sm text-slate-500 mt-1">ورود طراحان و ارائه‌دهندگان خدمات</p>
        </div>
        {msg && <Banner tone={msg.tone} className="mb-3">{msg.text}</Banner>}
        <Field label="ایمیل">
          <Input type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </Field>
        {mode === "signup" && (
          <Field label="نام و نام خانوادگی یا نام استودیو">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً استودیو نقش" />
          </Field>
        )}
        <Field label="رمز عبور">
          <Input type="password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
        </Field>
        <Button className="w-full mt-2" disabled={busy} onClick={submit}>
          {mode === "signin" ? "ورود" : "ثبت‌نام"}
        </Button>
        <div className="mt-4 text-sm text-center text-slate-500 flex flex-col gap-2">
          <button className="hover:text-slate-800" onClick={() => setMode(mode === "signin" ? "signup" : "signin")}>
            {mode === "signin" ? "حساب کاربری ندارید؟ ثبت‌نام" : "قبلاً ثبت‌نام کرده‌اید؟ ورود"}
          </button>
          {mode === "signin" && (
            <Link to="/reset" className="hover:text-slate-800">
              فراموشی رمز عبور
            </Link>
          )}
        </div>
        <p className="mt-4 text-xs text-slate-400 text-center">
          کارفرما برای مشاهده قرارداد به پیوند خصوصی نیاز دارد؛ حساب کاربری ندارد.
        </p>
      </Card>
    </div>
  );
}

export function ResetPage() {
  const { resetPassword } = useAuth();
  const nav = useNavigate();
  // When the user arrives from the recovery email link, supabase-js picks the
  // token up from the URL and signs them in; then we offer the new-password form.
  const [recovery, setRecovery] = useState<boolean | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error" | "info"; text: string } | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setRecovery(!!data.session);
    });
  }, []);

  async function sendLink() {
    setBusy(true);
    const { error } = await resetPassword(email);
    setBusy(false);
    setMsg(error ? { tone: "error", text: faErr(error) } : { tone: "ok", text: "اگر این ایمیل ثبت‌شده باشد، پیوند بازنشانی ارسال شد. صندوق ایمیل خود را بررسی کنید." });
  }

  async function setNewPassword() {
    if (password.length < 8) {
      setMsg({ tone: "error", text: "رمز عبور حداقل ۸ کاراکتر باشد." });
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setMsg({ tone: "error", text: faErr(error.message) });
    else nav("/");
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: "linear-gradient(180deg,#0f172a,#1e293b)" }}>
      <Card className="w-full max-w-sm">
        {recovery === null ? (
          <p className="text-sm text-slate-400 text-center py-6">بارگذاری…</p>
        ) : recovery ? (
          <>
            <h1 className="text-xl font-bold mb-3">تعیین رمز عبور جدید</h1>
            <p className="text-sm text-slate-500 mb-4">پیوند بازنشانی معتبر است. رمز تازه خود را انتخاب کنید.</p>
            {msg && <Banner tone={msg.tone} className="mb-3">{msg.text}</Banner>}
            <Field label="رمز عبور جدید">
              <Input type="password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
            </Field>
            <Button className="w-full" disabled={busy} onClick={setNewPassword}>
              ذخیره رمز جدید
            </Button>
          </>
        ) : (
          <>
            <h1 className="text-xl font-bold mb-3">بازنشانی رمز عبور</h1>
            <p className="text-sm text-slate-500 mb-4">ایمیل خود را وارد کنید تا پیوند بازنشانی برایتان بفرستیم.</p>
            {msg && <Banner tone={msg.tone} className="mb-3">{msg.text}</Banner>}
            <Field label="ایمیل">
              <Input type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Button className="w-full" disabled={busy} onClick={sendLink}>
              ارسال پیوند بازنشانی
            </Button>
          </>
        )}
        <div className="mt-4 text-sm text-center">
          <Link to="/auth" className="text-slate-500 hover:text-slate-800">
            بازگشت به ورود
          </Link>
        </div>
      </Card>
    </div>
  );
}

function faErr(err: string): string {
  if (err.includes("Invalid login credentials")) return "ایمیل یا رمز عبور درست نیست.";
  if (err.includes("User already registered")) return "این ایمیل قبلاً ثبت شده است؛ وارد شوید.";
  if (err.includes("Email not confirmed")) return "ایمیل شما تأیید نشده است؛ صندوق ایمیل را بررسی کنید.";
  if (err.includes("rate limit") || err.includes("Rate limit")) return "درخواست‌های زیاد؛ کمی بعد دوباره تلاش کنید.";
  return err;
}
