import { lazy, Suspense, useEffect, useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { supabase, isSupabaseConfigured } from "./lib/supabase";
import { restorePersistentSessionCall } from "./api/loginHandler";

const Dashboard = lazy(() => import("./components/Dashboard"));
const AdminDashboard = lazy(() => import("./components/AdminDashboard"));
const AdminLogin = lazy(() => import("./components/AdminLogin"));
const Login = lazy(() => import("./components/Login"));
const LandingPage = lazy(() => import("./components/LandingPage"));

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F0F2F5] dark:bg-black">
      <div className="flex flex-col items-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-[#0866FF] border-t-transparent" />
        <span className="text-xs font-semibold text-[#65676B] dark:text-neutral-400">
          Loading Like Gram...
        </span>
      </div>
    </div>
  );
}

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(
    () => localStorage.getItem("isLoggedIn") === "true"
  );
  const [checkingSession, setCheckingSession] = useState(Boolean(isSupabaseConfigured));

  useEffect(() => {
    const saved = localStorage.getItem("likegram_theme");
    if (saved === "light") {
      document.documentElement.classList.remove("dark");
    } else {
      document.documentElement.classList.add("dark");
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setCheckingSession(false);
      return;
    }

    let mounted = true;
    restorePersistentSessionCall().then((res) => {
      if (!mounted) return;
      if (res?.status) {
        setIsLoggedIn(true);
      } else {
        setIsLoggedIn(false);
      }
      setCheckingSession(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        localStorage.removeItem("isLoggedIn");
        localStorage.removeItem("auth_token");
        localStorage.removeItem("user_token");
        setIsLoggedIn(false);
      } else if (session) {
        localStorage.setItem("isLoggedIn", "true");
        setIsLoggedIn(true);
      }
    });
    return () => {
      mounted = false;
      sub?.subscription?.unsubscribe();
    };
  }, []);

  if (checkingSession) {
    return <PageLoader />;
  }

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route
          path="/"
          element={
            isLoggedIn ? (
              <Navigate replace to="/dashboard" />
            ) : (
              <LandingPage />
            )
          }
        />
        <Route
          path="/dashboard"
          element={isLoggedIn ? <Dashboard /> : <Navigate replace to="/login" />}
        />
        <Route path="/login" element={<Login authPageProp="login" />} />
        <Route path="/signup" element={<Login authPageProp="signup" />} />
        <Route path="/verify-email" element={<Login authPageProp="verify-email" />} />
        <Route path="/forgot-password" element={<Login authPageProp="forgot-password" />} />
        <Route path="/reset-password" element={<Login authPageProp="reset-password" />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminDashboard />} />
        <Route
          path="*"
          element={
            <Navigate replace to={isLoggedIn ? "/dashboard" : "/"} />
          }
        />
      </Routes>
    </Suspense>
  );
}

export default App;
