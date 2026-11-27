import { useEffect, useState } from "react";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";
import { Card, Field, Input, Button, Banner } from "../components/ui";

export function ProfilePage() {
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) setName((user.user_metadata?.display_name as string) ?? "");
  }, [user]);

  async function save() {
    setBusy(true);
    await supabase.auth.updateUser({ data: { display_name: name } });
    if (user) await supabase.from("profiles").update({ display_name: name }).eq("id", user.id);
    setBusy(false);
    setSaved(true);
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-6">
      <h1 className="text-xl font-bold mb-4">پروفایل</h1>
      <Card>
        <Field label="ایمیل">
          <Input value={user?.email ?? ""} disabled dir="ltr" />
        </Field>
        <Field label="نام نمایشی" hint="این نام در پیش‌نویس قرارداد به‌عنوان ارائه‌دهنده پیش‌فرض استفاده می‌شود.">
          <Input value={name} onChange={(e) => { setName(e.target.value); setSaved(false); }} />
        </Field>
        {saved && <Banner tone="ok" className="mb-3">ذخیره شد.</Banner>}
        <Button onClick={save} disabled={busy || !name.trim()}>ذخیره</Button>
      </Card>
    </div>
  );
}
