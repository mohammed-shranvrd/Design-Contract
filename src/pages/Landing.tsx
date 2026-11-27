import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft, BadgeCheck, Check, ChevronDown, CircleAlert, Clapperboard, Cpu, Eye,
  FileSignature, FileText, Globe, Images, Layers, Link2, ListChecks, Lock, PenTool,
  Send, ShieldCheck, Wallet,
} from "lucide-react";
import { FAMILIES } from "../catalog/families";
import { usePageTitle } from "../hooks/usePageTitle";
import { APP_NAME } from "../config";
import { BrandMark } from "../App";

/** Reveal-on-scroll wrapper. Uses transform/opacity only; collapses under reduced motion. */
function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            el.classList.add("is-in");
            io.disconnect();
          }
        }
      },
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`fade-up ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

const FAMILY_ICONS: Record<string, ReactNode> = {
  PenTool: <PenTool size={22} aria-hidden />,
  Images: <Images size={22} aria-hidden />,
  Layers: <Layers size={22} aria-hidden />,
  Globe: <Globe size={22} aria-hidden />,
  Cpu: <Cpu size={22} aria-hidden />,
  Clapperboard: <Clapperboard size={22} aria-hidden />,
};

const FEATURES = [
  {
    icon: <ListChecks size={20} aria-hidden />,
    title: "قرارداد متناسب با خدمت",
    desc: "برای پوستر، لوگو، ریلز، طراحی اپ یا توسعه نرم‌افزار، فیلدها و بندهای همان خدمت را می‌بینید — نه یک فرم عمومی.",
  },
  {
    icon: <FileText size={20} aria-hidden />,
    title: "محدوده و خروجی دقیق",
    desc: "چه چیزی تحویل می‌شود، چه چیزی تحویل نمی‌شود و فایل قابل ویرایش جزو خروجی است یا هزینه جدا دارد.",
  },
  {
    icon: <Wallet size={20} aria-hidden />,
    title: "مبلغ و مراحل پرداخت",
    desc: "مبلغ، درصد هر مرحله و شرط سررسید ثبت می‌شود؛ الگوهای آماده فقط پیشنهادند و قابل تغییرند.",
  },
  {
    icon: <BadgeCheck size={20} aria-hidden />,
    title: "اصلاحات با تعریف روشن",
    desc: "تعداد نوبت اصلاح، تعریف یک «نوبت» و هزینه کار خارج از محدوده از همان ابتدا شفاف است.",
  },
  {
    icon: <FileSignature size={20} aria-hidden />,
    title: "ثبت پذیرش دوطرفه",
    desc: "هر نسخه با اثر انگشت دیجیتال متن قفل می‌شود و پذیرش هر طرف به همان نسخه گره می‌خورد.",
  },
  {
    icon: <Link2 size={20} aria-hidden />,
    title: "پیوند خصوصی سفارش‌دهنده",
    desc: "سفارش‌دهنده بدون ساخت حساب، فقط همان قرارداد را می‌بیند؛ نظر می‌دهد، درخواست اصلاح ثبت می‌کند و می‌پذیرد.",
  },
  {
    icon: <ShieldCheck size={20} aria-hidden />,
    title: "حقوق استفاده و مالکیت",
    desc: "انتقال حقوق یا مجوز استفاده، وضعیت فایل منبع، دارایی‌های شخص ثالث و اجازه نمونه‌کار روشن می‌شود.",
  },
  {
    icon: <FileText size={20} aria-hidden />,
    title: "PDF فارسی آماده بایگانی",
    desc: "خروجی PDF با فونت فارسی و صفحه‌بندی اصولی؛ نسخه پیش‌نویس و نسخه نهایی از هم قابل تشخیص‌اند.",
  },
];

const STEPS = [
  { n: "۱", title: "قرارداد را بسازید", desc: "خدمت را انتخاب کنید و در چند گام کوتاه، محدوده، خروجی‌ها، مبلغ و اصلاحات را مشخص کنید." },
  { n: "۲", title: "برای سفارش‌دهنده بفرستید", desc: "پیوند خصوصی برای او می‌سازید؛ او بدون ثبت‌نام متن را می‌خواند." },
  { n: "۳", title: "گفتگو و اصلاح", desc: "نظرات و درخواست‌های اصلاح ثبت می‌شود؛ هر تغییر محتوایی نسخه جدید می‌سازد." },
  { n: "۴", title: "پذیرش دوطرفه و PDF", desc: "هر دو طرف نسخه نهایی را جداگانه می‌پذیرند و PDF همان نسخه قابل دانلود است." },
];

const FAQ = [
  {
    q: "سفارش‌دهنده باید ثبت‌نام کند؟",
    a: "نه. سفارش‌دهنده با پیوند خصوصی همان قرارداد وارد می‌شود؛ بدون حساب کاربری و رمز عبور. پیوند قابل لغو و انقضا دارد و فقط به همان قرارداد دسترسی می‌دهد.",
  },
  {
    q: "«ثبت پذیرش» دقیقاً یعنی چه؟",
    a: "یعنی طرف با دیدن نسخه مشخص و نوشتن نام خود، پذیرش آن نسخه را در سامانه اعلام می‌کند؛ زمان، نام و اثر انگشت دیجیتال متن (SHA-256) ذخیره می‌شود. این یک ابزار مستندسازی است، نه امضای دیجیتال مبتنی بر گواهی و نه تضمین انکارناپذیری.",
  },
  {
    q: "اگر قرارداد نیاز به تغییر داشته باشد چه می‌شود؟",
    a: "تا پیش از پذیرش نهایی، نسخه اصلاح می‌شود. پس از ارسال، هر تغییر مهم محتوا نسخه جدیدی می‌سازد و پذیرش نسخه قبلی برای توافق نهایی معتبر نمی‌ماند.",
  },
  {
    q: "مبلغ و پرداخت از طریق سامانه انجام می‌شود؟",
    a: "نه. سامانه فقط توافق درباره مبلغ و مراحل پرداخت را ثبت می‌کند؛ پرداخت‌ها بیرون از سامانه و بین خود طرفین انجام می‌شود.",
  },
  {
    q: "فایل قابل ویرایش (لایه‌باز) هم تحویل داده می‌شود؟",
    a: "فقط اگر صریحاً در خروجی‌ها آمده باشد یا در بخش حقوق، «تحویل فایل‌های قابل ویرایش» انتخاب شده باشد. تحویل خروجی نهایی به‌معنی تحویل فایل منبع نیست — و همین تمایز در قرارداد روشن می‌شود.",
  },
  {
    q: "نقش پلتفرم در قرارداد چیست؟",
    a: "پلتفرم ابزار تنظیم و مدیریت توافق است و خود طرف قرارداد نیست؛ مسئولیت مفاد قرارداد با طرفینی است که آن را می‌پذیرند. متن‌های استاندارد پلتفرم هم مشاوره حقوقی نیستند.",
  },
];

export function Landing() {
  usePageTitle("معرفی محصول");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const scrollTo = (id: string) => () =>
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="min-h-full bg-ink-50">
      {/* header */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-ink-200">
        <div className="max-w-6xl mx-auto px-4 h-15 py-2 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 font-bold text-lg">
            <BrandMark size={34} />
            {APP_NAME}
          </Link>
          <nav className="hidden md:flex items-center gap-1 text-sm text-ink-600" aria-label="بخش‌های صفحه">
            <button onClick={scrollTo("features")} className="px-3 py-1.5 rounded-lg hover:bg-ink-100">امکانات</button>
            <button onClick={scrollTo("how")} className="px-3 py-1.5 rounded-lg hover:bg-ink-100">نحوه کار</button>
            <button onClick={scrollTo("services")} className="px-3 py-1.5 rounded-lg hover:bg-ink-100">خدمات</button>
            <button onClick={scrollTo("faq")} className="px-3 py-1.5 rounded-lg hover:bg-ink-100">پرسش‌های متداول</button>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              to="/auth"
              className="text-sm px-3.5 py-2 rounded-xl text-ink-700 hover:bg-ink-100 font-semibold transition"
            >
              ورود
            </Link>
            <Link
              to="/auth?mode=signup"
              className="text-sm px-4 py-2 rounded-xl bg-brand-700 text-white hover:bg-brand-800 font-semibold shadow-sm transition"
            >
              ایجاد حساب
            </Link>
          </div>
        </div>
      </header>

      {/* hero */}
      <section className="hero-bg grid-texture overflow-hidden">
        <div className="max-w-6xl mx-auto px-4 pt-14 pb-20 grid lg:grid-cols-2 gap-10 items-center">
          <Reveal>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 bg-brand-50 border border-brand-200 rounded-full px-3 py-1 mb-5">
              <Lock size={13} aria-hidden />
              پیوند خصوصی سفارش‌دهنده، بدون ثبت‌نام
            </p>
            <h1 className="text-3xl sm:text-[2.6rem] leading-[1.5] font-extrabold text-ink-900 mb-4">
              قبل از شروع کار،
              <span className="text-brand-700"> توافق را شفاف </span>
              کنید
            </h1>
            <p className="text-ink-600 leading-8 mb-7 max-w-xl">
              «قرارداد طراحی» محدوده کار، خروجی‌ها، مبلغ و مراحل پرداخت، اصلاحات و حقوق استفاده را
              در یک قرارداد روشن ثبت می‌کند؛ نسخه‌ها قفل و پذیرش دوطرفه ثبت می‌شود و PDF فارسی
              قابل بایگانی تحویل می‌گیرید.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/auth?mode=signup"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-brand-700 text-white font-semibold hover:bg-brand-800 shadow-sm transition"
              >
                شروع کنید — ایجاد حساب
                <ArrowLeft size={17} aria-hidden />
              </Link>
              <button
                onClick={scrollTo("how")}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white border border-ink-200 text-ink-700 font-semibold hover:bg-ink-50 transition"
              >
                نحوه کار را ببینید
              </button>
            </div>
            <p className="text-xs text-ink-400 mt-5 leading-6">
              رایگان شروع کنید · سفارش‌دهنده بدون حساب کاربری · حذف پیش‌نویس‌ها در اختیار شماست
            </p>
          </Reveal>

          {/* product mockup — recreation of the real editor, not a stock image */}
          <Reveal delay={120} className="hidden lg:block">
            <div className="relative" aria-hidden>
              <div className="absolute -inset-6 bg-gradient-to-tr from-brand-200/50 via-transparent to-accent-200/40 blur-2xl rounded-[3rem]" />
              <div className="relative bg-white rounded-3xl border border-ink-200 shadow-pop overflow-hidden">
                <div className="flex items-center gap-1.5 px-4 py-3 border-b border-ink-100 bg-ink-50/60">
                  <span className="w-2.5 h-2.5 rounded-full bg-ink-300" />
                  <span className="w-2.5 h-2.5 rounded-full bg-ink-300" />
                  <span className="w-2.5 h-2.5 rounded-full bg-ink-300" />
                  <span className="num text-[10px] text-ink-400 bg-white border border-ink-200 rounded-md px-2 py-0.5 mr-2" dir="ltr">
                    design-contract.app
                  </span>
                </div>
                <div className="p-5">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <p className="text-[13px] font-bold text-ink-800">طراحی لوگوی کافه نارنج</p>
                      <p className="num text-[10px] text-ink-400 mt-0.5" dir="ltr">DC-KJ4B-2M8X · نسخه ۱</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-brand-700 bg-brand-50 border border-brand-200 rounded-full px-2 py-0.5">
                      <Eye size={11} /> دیده شد
                    </span>
                  </div>
                  <div className="flex gap-1.5 mb-4">
                    {["خدمت", "طرفین", "محدوده", "خروجی‌ها", "زمان", "اصلاحات", "پرداخت", "حقوق", "شرایط", "بندها"].map((s, i) => (
                      <span
                        key={s}
                        className={`text-[9px] px-2 py-1 rounded-md font-semibold ${
                          i === 6 ? "bg-brand-700 text-white" : i < 6 ? "bg-ok-50 text-ok-700" : "bg-ink-100 text-ink-400"
                        }`}
                      >
                        {i < 6 ? "✓" : ""} {s}
                      </span>
                    ))}
                  </div>
                  <div className="rounded-xl border border-ink-200 p-4 mb-3">
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-[11px] font-bold text-ink-700">برنامه پرداخت — ۵۰٪ + ۵۰٪</p>
                      <span className="text-[9px] text-ok-700 bg-ok-50 border border-ok-500/30 rounded-full px-2 py-0.5 font-semibold">مجموع: ۱۰۰٪</span>
                    </div>
                    <div className="h-2 rounded-full bg-ink-100 overflow-hidden flex" role="presentation">
                      <div className="h-full bg-brand-600" style={{ width: "50%" }} />
                      <div className="h-full bg-accent-400" style={{ width: "50%" }} />
                    </div>
                    <div className="flex justify-between mt-2 text-[9px] text-ink-400">
                      <span>پیش‌پرداخت ۵۰٪</span>
                      <span>تحویل نهایی ۵۰٪</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-ink-50 border border-ink-100 px-4 py-3">
                    <p className="text-[10px] text-ink-500">وضعیت: در انتظار پذیرش سفارش‌دهنده</p>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-white bg-brand-700 rounded-lg px-3 py-1.5">
                      <Send size={11} /> ارسال
                    </span>
                  </div>
                </div>
              </div>
              {/* floating acceptance card */}
              <div className="absolute -bottom-7 right-6 bg-white rounded-2xl border border-ink-200 shadow-pop px-4 py-3 flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-ok-50 text-ok-700 flex items-center justify-center">
                  <BadgeCheck size={18} />
                </span>
                <div>
                  <p className="text-[11px] font-bold text-ink-800">پذیرش ثبت شد</p>
                  <p className="num text-[9px] text-ink-400" dir="ltr">SHA-256 · 1405-09-06</p>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* problem */}
      <section className="max-w-6xl mx-auto px-4 py-16">
        <Reveal>
          <h2 className="text-2xl font-extrabold mb-3">پروژه‌ها با ابهام شروع نمی‌شوند؛ با ابهام به مشکل می‌رسند</h2>
          <p className="text-ink-500 leading-8 max-w-2xl mb-10">
            بیشتر اختلاف‌ها از جاهایی می‌آید که از ابتدا روشن نوشته نشده بود:
          </p>
        </Reveal>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { title: "«چند بار اصلاح؟»", desc: "«اصلاحات» بدون تعریف، یعنی هر بازخورد یک چانه‌زنی تازه است." },
            { title: "«فایل لایه‌باز می‌دی؟»", desc: "تحویل خروجی نهایی با فایل قابل ویرایش فرق دارد؛ اگر نوشته نشود، بعداً بحث می‌شود." },
            { title: "«کِی تحویل می‌دی؟»", desc: "بدون تاریخ شروع و مهلت‌های مشخص، هیچ طرف نمی‌تواند برنامه بچیند." },
            { title: "«چقدر و کِی پرداخت؟»", desc: "مبلغ و مراحل پرداخت که شفاف نباشد، اعتماد دیر شکل می‌گیرد." },
          ].map((c, i) => (
            <Reveal key={c.title} delay={i * 80}>
              <div className="bg-white rounded-2xl border border-ink-200 shadow-card p-5 h-full">
                <div className="w-9 h-9 rounded-xl bg-accent-50 text-accent-700 flex items-center justify-center mb-3">
                  <CircleAlert size={18} aria-hidden />
                </div>
                <h3 className="font-bold text-[15px] mb-1.5">{c.title}</h3>
                <p className="text-sm text-ink-500 leading-7">{c.desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* features */}
      <section id="features" className="bg-white border-y border-ink-100">
        <div className="max-w-6xl mx-auto px-4 py-16">
          <Reveal>
            <h2 className="text-2xl font-extrabold mb-3">همه‌چیز پیش از امضا، روشن و ثبت‌شده</h2>
            <p className="text-ink-500 leading-8 max-w-2xl mb-10">
              هر بخش قرارداد در سامانه یک هدف مشخص دارد؛ چیزی برای پرکردن صفحه نیست.
            </p>
          </Reveal>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={i * 60}>
                <div className="rounded-2xl border border-ink-200 bg-ink-50/40 p-5 h-full hover:border-brand-300 transition-colors">
                  <div className="w-10 h-10 rounded-xl bg-brand-700 text-white flex items-center justify-center mb-3.5">{f.icon}</div>
                  <h3 className="font-bold text-[15px] mb-1.5">{f.title}</h3>
                  <p className="text-sm text-ink-500 leading-7">{f.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* how it works */}
      <section id="how" className="max-w-6xl mx-auto px-4 py-16">
        <Reveal>
          <h2 className="text-2xl font-extrabold mb-10">مسیر کار در چهار گام</h2>
        </Reveal>
        <ol className="grid md:grid-cols-4 gap-4">
          {STEPS.map((s, i) => (
            <Reveal key={s.n} delay={i * 90}>
              <li className="relative bg-white rounded-2xl border border-ink-200 shadow-card p-5 h-full list-none">
                <span className="w-9 h-9 rounded-full bg-brand-700 text-white font-bold flex items-center justify-center mb-3.5 num" aria-hidden>
                  {s.n}
                </span>
                <h3 className="font-bold text-[15px] mb-1.5">{s.title}</h3>
                <p className="text-sm text-ink-500 leading-7">{s.desc}</p>
                {i < 3 && (
                  <ArrowLeft size={16} className="hidden md:block absolute -left-2.5 top-1/2 text-ink-300" aria-hidden />
                )}
              </li>
            </Reveal>
          ))}
        </ol>
      </section>

      {/* services */}
      <section id="services" className="bg-white border-y border-ink-100">
        <div className="max-w-6xl mx-auto px-4 py-16">
          <Reveal>
            <h2 className="text-2xl font-extrabold mb-3">برای هر خدمت، فرم همان خدمت</h2>
            <p className="text-ink-500 leading-8 max-w-2xl mb-10">
              {FAMILIES.reduce((a, f) => a + f.subtypes.length, 0)} خدمت مستقل در {FAMILIES.length} گروه؛ هر خدمت
              فیلدهای تخصصی، خروجی‌ها و بندهای خودش را دارد. لوگو با هویت بصری یکی نیست و ست اداری با بنر فرق دارد.
            </p>
          </Reveal>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FAMILIES.map((f, i) => (
              <Reveal key={f.id} delay={i * 70}>
                <div className="rounded-2xl border border-ink-200 p-5 h-full hover:shadow-card transition-shadow bg-ink-50/30">
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center">
                      {FAMILY_ICONS[f.icon]}
                    </div>
                    <span className="num text-xs text-ink-400 bg-white border border-ink-200 rounded-full px-2.5 py-1">
                      {f.subtypes.length} خدمت
                    </span>
                  </div>
                  <h3 className="font-bold text-[15px] mb-1">{f.title}</h3>
                  <p className="text-xs text-ink-400 mb-3 leading-6">{f.description}</p>
                  <p className="text-xs text-ink-500 leading-6">{f.examples}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* trust & transparency */}
      <section className="max-w-6xl mx-auto px-4 py-16">
        <Reveal>
          <div className="rounded-3xl bg-brand-950 text-white p-8 sm:p-10 relative overflow-hidden">
            <div className="absolute inset-0 opacity-[0.07]" aria-hidden>
              <div className="w-full h-full grid-texture" style={{ backgroundSize: "36px 36px" }} />
            </div>
            <div className="relative max-w-3xl">
              <h2 className="text-xl sm:text-2xl font-extrabold mb-4">شفافیت، نه وعده</h2>
              <ul className="space-y-3.5 text-sm leading-8 text-brand-100">
                <li className="flex gap-2.5">
                  <Check size={18} className="shrink-0 mt-1.5 text-accent-300" aria-hidden />
                  پلتفرم ابزار ثبت و مدیریت توافق است و خود طرف قرارداد شما نیست؛ مسئولیت مفاد قرارداد با طرفینی است که آن را می‌پذیرند.
                </li>
                <li className="flex gap-2.5">
                  <Check size={18} className="shrink-0 mt-1.5 text-accent-300" aria-hidden />
                  پذیرش‌ها به‌صورت رویداد ثبت می‌شوند: نام وارد‌شده، زمان و اثر انگشت دیجیتال متن نسخه. این ثبت «سوابق سامانه» است؛ امضای دیجیتال مبتنی بر گواهی یا احراز هویت قطعی نیست.
                </li>
                <li className="flex gap-2.5">
                  <Check size={18} className="shrink-0 mt-1.5 text-accent-300" aria-hidden />
                  پرداخت‌ها بیرون از سامانه انجام می‌شود؛ سامانه فقط توافق درباره مبلغ و مراحل را نگه می‌دارد.
                </li>
                <li className="flex gap-2.5">
                  <Check size={18} className="shrink-0 mt-1.5 text-accent-300" aria-hidden />
                  متن‌های استاندارد پلتفرم مشاوره حقوقی نیستند؛ برای قراردادهای مهم با مشاور حقوقی خود بررسی کنید.
                </li>
              </ul>
            </div>
          </div>
        </Reveal>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-3xl mx-auto px-4 pb-16">
        <Reveal>
          <h2 className="text-2xl font-extrabold mb-8 text-center">پرسش‌های متداول</h2>
        </Reveal>
        <div className="space-y-3">
          {FAQ.map((f, i) => (
            <Reveal key={f.q} delay={i * 50}>
              <div className="bg-white rounded-2xl border border-ink-200 overflow-hidden">
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  aria-expanded={openFaq === i}
                  className="w-full flex items-center justify-between gap-3 px-5 py-4 text-right font-semibold text-[15px] hover:bg-ink-50 transition"
                >
                  {f.q}
                  <ChevronDown size={18} className={`shrink-0 text-ink-400 transition-transform duration-200 ${openFaq === i ? "rotate-180" : ""}`} aria-hidden />
                </button>
                {openFaq === i && <p className="px-5 pb-5 text-sm text-ink-600 leading-8">{f.a}</p>}
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* final CTA */}
      <section className="max-w-6xl mx-auto px-4 pb-20">
        <Reveal>
          <div className="rounded-3xl bg-gradient-to-l from-brand-800 to-brand-700 text-white p-10 text-center">
            <h2 className="text-2xl font-extrabold mb-3">اولین قراردادتان را همین حالا بسازید</h2>
            <p className="text-brand-100 leading-8 mb-7 max-w-xl mx-auto">
              ثبت‌نام فقط با ایمیل و رمز عبور است؛ بدون تأیید ایمیل و بدون فرم‌های اضافه. مستقیم وارد داشبورد می‌شوید.
            </p>
            <Link
              to="/auth?mode=signup"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-accent-500 text-ink-950 font-bold hover:bg-accent-400 shadow-sm transition"
            >
              ایجاد حساب و شروع
              <ArrowLeft size={18} aria-hidden />
            </Link>
          </div>
        </Reveal>
      </section>

      {/* footer */}
      <footer className="border-t border-ink-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 py-8">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-sm">
              <div className="flex items-center gap-2.5 font-bold mb-2">
                <BrandMark size={26} />
                {APP_NAME}
              </div>
              <p className="text-xs text-ink-500 leading-6">
                ابزار تنظیم، تبادل و ثبت پذیرش توافق‌های کاری میان ارائه‌دهندگان خدمات خلاقانه و سفارش‌دهندگان.
              </p>
            </div>
            <nav className="flex flex-col gap-2 text-sm" aria-label="پیوندهای صفحه">
              <Link to="/terms" className="text-ink-600 hover:text-ink-900">شرایط استفاده</Link>
              <Link to="/privacy" className="text-ink-600 hover:text-ink-900">سیاست حریم خصوصی</Link>
              <Link to="/auth" className="text-ink-600 hover:text-ink-900">ورود ارائه‌دهندگان</Link>
            </nav>
          </div>
          <p className="text-[11px] text-ink-400 mt-6 pt-5 border-t border-ink-100">
            © {new Date().getFullYear()} {APP_NAME} — این پلتفرم مشاوره حقوقی ارائه نمی‌دهد.
          </p>
        </div>
      </footer>
    </div>
  );
}
