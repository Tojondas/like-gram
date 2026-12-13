import { lazy, Suspense, useEffect, useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { supabase, isSupabaseConfigured } from "./lib/supabase";

const Dashboard = lazy(() => import("./components/Dashboard"));
const AdminDashboard = lazy(() => import("./components/AdminDashboard"));
const AdminLogin = lazy(() => import("./components/AdminLogin"));
const Login = lazy(() => import("./components/Login"));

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

  useEffect(() => {
    const saved = localStorage.getItem("likegram_theme");
    if (saved === "light") {
      document.documentElement.classList.remove("dark");
    } else {
      document.documentElement.classList.add("dark");
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session) {
        localStorage.removeItem("isLoggedIn");
        localStorage.removeItem("auth_token");
        localStorage.removeItem("user_token");
        setIsLoggedIn(false);
      } else if (session) {
        setIsLoggedIn(true);
      }
    });
    return () => {
      sub?.subscription?.unsubscribe();
    };
  }, []);

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route
          path="/"
          element={
            isLoggedIn ? (
              <Navigate replace to="/dashboard" />
            ) : (
              <Navigate replace to="/login" />
            )
          }
        />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/login" element={<Login authPageProp="login" />} />
        <Route path="/signup" element={<Login authPageProp="signup" />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminDashboard />} />
        <Route
          path="*"
          element={
            <Navigate replace to={isLoggedIn ? "/dashboard" : "/login"} />
          }
        />
      </Routes>
    </Suspense>
  );
}

export default App;
