import { useEffect, useRef, useState } from "react";
import { Routes, Route, Navigate, Link, NavLink, useLocation } from "react-router-dom";
import { Boxes, ChevronDown, FilePlus2, LayoutDashboard, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "./lib/auth";
import { APP_NAME } from "./config";
import { Spinner } from "./components/ui";
import { usePageTitle } from "./hooks/usePageTitle";
import { AuthPage, ResetPage } from "./pages/Auth";
import { Landing } from "./pages/Landing";
import { Dashboard } from "./pages/Dashboard";
import { EditorPage } from "./pages/Editor";
import { PreviewPage } from "./pages/Preview";
import { ClientPage } from "./pages/Client";
import { ProfilePage } from "./pages/Profile";
import { TermsPage, PrivacyPage } from "./pages/Legal";

export function BrandMark({ size = 30 }: { size?: number }) {
  return (
    <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" aria-hidden width={size} height={size} className="rounded-[8px] shadow-sm" />
  );
}

function RequireAuth({ children }: { children: JSX.Element }) {
  const { session, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner />;
  if (!session) return <Navigate to="/auth" replace state={{ from: loc.pathname }} />;
  return children;
}

/** Signed-in app shell: header with account menu + routed pages. */
function AppShell() {
  const { user, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const loc = useLocation();

  useEffect(() => setMenuOpen(false), [loc.pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  const displayName = (user?.user_metadata?.display_name as string) || "";
  const initial = (displayName || user?.email || "ک").trim().charAt(0);

  return (
    <div className="min-h-full flex flex-col bg-ink-50">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-ink-200">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <Link to="/app" className="flex items-center gap-2.5 font-bold text-[17px] text-ink-900">
            <BrandMark />
            {APP_NAME}
          </Link>
          <nav className="flex items-center gap-1 text-sm" aria-label="ناوبری اصلی">
            <NavLink
              to="/app"
              end
              className={({ isActive }) =>
                `flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${isActive ? "bg-brand-50 text-brand-700 font-semibold" : "text-ink-600 hover:bg-ink-100"}`
              }
            >
              <LayoutDashboard size={16} aria-hidden />
              <span className="hidden sm:inline">قراردادهای من</span>
              <span className="sm:hidden">قراردادها</span>
            </NavLink>
            <NavLink
              to="/app/new"
              className={({ isActive }) =>
                `flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${isActive ? "bg-brand-50 text-brand-700 font-semibold" : "text-ink-600 hover:bg-ink-100"}`
              }
            >
              <FilePlus2 size={16} aria-hidden />
              قرارداد جدید
            </NavLink>
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="منوی حساب کاربری"
                className="flex items-center gap-1.5 pr-1.5 rounded-full hover:bg-ink-100 transition py-1 pl-2"
              >
                <span className="w-8 h-8 rounded-full bg-brand-700 text-white text-sm font-bold flex items-center justify-center" aria-hidden>
                  {initial}
                </span>
                <ChevronDown size={14} className="text-ink-400" aria-hidden />
              </button>
              {menuOpen && (
                <div role="menu" className="absolute left-0 mt-2 w-56 bg-white rounded-2xl border border-ink-200 shadow-pop p-1.5 z-40">
                  <div className="px-3 py-2 border-b border-ink-100 mb-1.5">
                    {displayName && <p className="text-sm font-semibold truncate">{displayName}</p>}
                    <p className="text-xs text-ink-400 truncate num" dir="ltr">{user?.email}</p>
                  </div>
                  <Link
                    to="/app/profile"
                    role="menuitem"
                    className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-ink-700 hover:bg-ink-50"
                  >
                    <UserRound size={15} aria-hidden /> پروفایل و تنظیمات
                  </Link>
                  <Link
                    to="/terms"
                    role="menuitem"
                    className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-ink-700 hover:bg-ink-50"
                  >
                    <ShieldCheck size={15} aria-hidden /> شرایط استفاده
                  </Link>
                  <button
                    role="menuitem"
                    onClick={signOut}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-danger-700 hover:bg-danger-50 text-right"
                  >
                    <LogOut size={15} aria-hidden /> خروج از حساب
                  </button>
                </div>
              )}
            </div>
          </nav>
        </div>
      </header>
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/new" element={<EditorPage />} />
          <Route path="/c/:id" element={<EditorPage />} />
          <Route path="/c/:id/preview" element={<PreviewPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Routes>
      </main>
      <AppFooter />
    </div>
  );
}

function AppFooter() {
  return (
    <footer className="border-t border-ink-200 bg-white">
      <div className="max-w-5xl mx-auto px-4 py-5 text-xs text-ink-500 flex flex-wrap gap-x-6 gap-y-2 justify-between items-center">
        <span className="flex items-center gap-2">
          <Boxes size={14} aria-hidden />
          «{APP_NAME}» ابزار ثبت و مدیریت توافق است و خود طرف قرارداد شما نیست.
        </span>
        <span className="flex gap-4">
          <Link to="/terms" className="hover:text-ink-800">
            شرایط استفاده
          </Link>
          <Link to="/privacy" className="hover:text-ink-800">
            حریم خصوصی
          </Link>
        </span>
      </div>
    </footer>
  );
}

export function App() {
  usePageTitle();
  return (
    <Routes>
      {/* public */}
      <Route path="/" element={<Landing />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/reset" element={<ResetPage />} />
      <Route path="/client/:token" element={<ClientPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      {/* signed-in */}
      <Route
        path="/app/*"
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
