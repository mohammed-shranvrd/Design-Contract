import { Routes, Route, Navigate, Link, useLocation } from "react-router-dom";
import { useAuth } from "./lib/auth";
import { APP_NAME } from "./config";
import { Spinner } from "./components/ui";
import { AuthPage, ResetPage } from "./pages/Auth";
import { Dashboard } from "./pages/Dashboard";
import { EditorPage } from "./pages/Editor";
import { PreviewPage } from "./pages/Preview";
import { ClientPage } from "./pages/Client";
import { ProfilePage } from "./pages/Profile";
import { LegalPage } from "./pages/Legal";

function RequireAuth({ children }: { children: JSX.Element }) {
  const { session, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner />;
  if (!session) return <Navigate to="/auth" replace state={{ from: loc.pathname }} />;
  return children;
}

function NavBar() {
  const { user, signOut } = useAuth();
  return (
    <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-slate-200">
      <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link to="/" className="font-bold text-lg">
          {APP_NAME}
        </Link>
        <nav className="flex items-center gap-3 text-sm">
          <Link to="/" className="text-slate-600 hover:text-slate-900">
            قراردادها
          </Link>
          <Link to="/profile" className="text-slate-600 hover:text-slate-900">
            پروفایل
          </Link>
          <span className="text-slate-400 hidden sm:inline">{user?.email}</span>
          <button onClick={signOut} className="text-slate-500 hover:text-red-600 text-sm">
            خروج
          </button>
        </nav>
      </div>
    </header>
  );
}

export function App() {
  return (
    <div className="min-h-full flex flex-col">
      <Routes>
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/reset" element={<ResetPage />} />
        <Route path="/client/:token" element={<ClientPage />} />
        <Route path="/terms" element={<LegalPage kind="terms" />} />
        <Route path="/privacy" element={<LegalPage kind="privacy" />} />
        <Route
          path="/*"
          element={
            <RequireAuth>
              <div className="flex-1 flex flex-col">
                <NavBar />
                <main className="flex-1">
                  <Routes>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/new" element={<EditorPage />} />
                    <Route path="/c/:id" element={<EditorPage />} />
                    <Route path="/c/:id/preview" element={<PreviewPage />} />
                    <Route path="/profile" element={<ProfilePage />} />
                    <Route path="*" element={<Dashboard />} />
                  </Routes>
                </main>
                <Footer />
              </div>
            </RequireAuth>
          }
        />
      </Routes>
    </div>
  );
}

function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="max-w-5xl mx-auto px-4 py-6 text-xs text-slate-500 flex flex-wrap gap-4 justify-between">
        <span>«{APP_NAME}» یک بستر تنظیم قرارداد است و خود طرف قرارداد نیست.</span>
        <span className="flex gap-4">
          <Link to="/terms" className="hover:text-slate-800">
            شرایط استفاده
          </Link>
          <Link to="/privacy" className="hover:text-slate-800">
            سیاست حریم خصوصی
          </Link>
        </span>
      </div>
    </footer>
  );
}
