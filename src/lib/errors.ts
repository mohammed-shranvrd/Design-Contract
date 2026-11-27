/** Map raw backend/auth errors to short, respectful Persian messages.
 * Raw SQL, stack traces, tokens and technical responses never reach the user. */
const MAP: [RegExp, string][] = [
  [/Invalid login credentials/i, "ایمیل یا رمز عبور درست نیست."],
  [/User already registered/i, "این ایمیل قبلاً ثبت شده است؛ وارد شوید."],
  [/Email not confirmed/i, "ایمیل شما تأیید نشده است؛ صندوق ایمیل را بررسی کنید."],
  [/rate limit|too many/i, "درخواست‌های زیاد؛ کمی بعد دوباره تلاش کنید."],
  [/Password.*login/i, "رمز عبور باید دست‌کم ۶ کاراکتر باشد."],
  [/unable to validate email|invalid email/i, "ایمیل معتبر نیست."],
  [/failed to fetch|networkerror|load failed/i, "ارتباط با سرور برقرار نشد؛ اتصال اینترنت را بررسی کنید."],
  [/session missing|Refresh Token/i, "نشست شما منقضی شده است؛ دوباره وارد شوید."],
];

export function faError(msg: string | undefined | null): string {
  if (!msg) return "خطای نامشخص؛ دوباره تلاش کنید.";
  for (const [re, text] of MAP) if (re.test(msg)) return text;
  return msg.length > 140 ? "خطایی رخ داد؛ دوباره تلاش کنید." : msg;
}

/** Workflow exception keys thrown by SECURITY DEFINER functions. */
export function faWorkflowError(key: string | undefined | null): string {
  const table: Record<string, string> = {
    forbidden: "اجازه انجام این کار را ندارید.",
    closed: "این قرارداد بسته شده و قابل تغییر نیست.",
    invalid_link: "این پیوند معتبر نیست.",
    expired: "این پیوند منقضی شده است؛ از ارائه‌دهنده بخواهید پیوند تازه‌ای بفرستد.",
    revoked: "ارائه‌دهنده دسترسی این پیوند را لغو کرده است.",
    no_version: "هنوز نسخه‌ای از این قرارداد ارسال نشده است.",
    bad_option: "روش پرداخت انتخابی معتبر نیست.",
    not_found: "موردی که می‌خواستید پیدا نشد.",
    bad_json: "اطلاعات ارسالی ناقص است.",
    missing_fields: "اطلاعات ناقص است؛ موارد لازم را تکمیل کنید.",
    missing_token: "پیوند خصوصی معتبر نیست.",
    missing_action: "درخواست نامعتبر است.",
    unknown_action: "درخواست نامعتبر است.",
    method_not_allowed: "درخواست نامعتبر است.",
    unauthenticated: "برای این کار باید وارد حساب خود شوید.",
    rate_limited: "تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.",
  };
  return (key && table[key]) || faError(key);
}
