import AuthenticationHolder from "./authenticationComponents/AuthenticationHolder";
import { LikeGramLogo } from "./common/ComplexNavbar";
import { createContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.min.css";
import {
  HandThumbUpIcon,
  ChatBubbleOvalLeftEllipsisIcon,
  HeartIcon,
  UsersIcon,
  PaperAirplaneIcon,
} from "@heroicons/react/24/solid";

export const AuthContext = createContext();

export default function Login({ authPageProp = "login" }) {
  const [authPage, setAuthPage] = useState(authPageProp);
  const navigate = useNavigate();

  useEffect(() => {
    setAuthPage(authPageProp);
  }, [authPageProp]);

  const toggleAuthPage = (next) => {
    setAuthPage(next);
    navigate(next === "login" ? "/login" : "/signup");
  };

  return (
    <div className="relative min-h-screen w-full bg-gradient-to-br from-[#EDF4FF] via-[#F5F9FF] to-[#DCEBFF] dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex flex-col overflow-hidden transition-colors duration-150">
      <ToastContainer position="top-right" stacked limit={3} />

      {/* Subtle Bottom Blue Wave */}
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-[#0866FF]/15 to-transparent" />

      {/* Top Header */}
      <header className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-8 py-4 flex items-center justify-between">
        <LikeGramLogo />

        <div className="flex items-center gap-2 text-xs sm:text-sm">
          <span className="hidden sm:inline text-[#65676B] dark:text-slate-400">
            {authPage === "login" ? "Don't have an account?" : "Already have an account?"}
          </span>
          <button
            type="button"
            onClick={() => toggleAuthPage(authPage === "login" ? "signup" : "login")}
            className="font-bold text-[#0866FF] hover:underline"
          >
            {authPage === "login" ? "Sign Up →" : "Login →"}
          </button>
        </div>
      </header>

      {/* Main 2-Column Area: Left Photo Collage + Right Login Card */}
      <main className="relative z-10 flex-1 mx-auto w-full max-w-6xl px-4 sm:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Visual Photo & Social Icon Collage */}
        <div className="hidden lg:flex lg:col-span-6 items-center justify-center relative h-[420px]">
          {/* Floating Social Icons */}
          <div className="absolute top-6 left-14 h-12 w-12 rounded-full bg-[#0866FF] text-white flex items-center justify-center shadow-lg shadow-blue-500/30 z-20">
            <HandThumbUpIcon className="h-6 w-6" />
          </div>
          <div className="absolute top-8 right-24 h-11 w-11 rounded-2xl bg-[#0866FF] text-white flex items-center justify-center shadow-lg shadow-blue-500/30 z-20">
            <ChatBubbleOvalLeftEllipsisIcon className="h-5 w-5" />
          </div>
          <div className="absolute top-2 right-8 text-[#0866FF] -rotate-12 z-20">
            <PaperAirplaneIcon className="h-7 w-7" />
          </div>
          <div className="absolute top-24 right-10 h-11 w-11 rounded-xl bg-white dark:bg-slate-800 text-[#0866FF] flex items-center justify-center shadow-md border border-blue-100 dark:border-slate-700 z-20">
            <UsersIcon className="h-5 w-5" />
          </div>
          <div className="absolute bottom-20 left-10 h-12 w-12 rounded-full bg-[#0866FF] text-white flex items-center justify-center shadow-lg shadow-blue-500/30 z-20">
            <HeartIcon className="h-6 w-6" />
          </div>

          {/* 3 Overlapping Tilted Photo Cards */}
          <div className="relative flex items-center justify-center">
            <div className="h-56 w-52 rounded-2xl bg-white dark:bg-slate-800 p-2 shadow-xl -rotate-6 border border-blue-100 dark:border-slate-700 z-10">
              <img
                src="https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=500&q=80"
                alt="Mountain lake"
                className="h-full w-full rounded-xl object-cover"
              />
            </div>

            <div className="-ml-12 mt-14 h-48 w-44 rounded-2xl bg-white dark:bg-slate-800 p-2 shadow-xl rotate-6 border border-blue-100 dark:border-slate-700 z-10">
              <img
                src="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=500&q=80"
                alt="Ocean sunset"
                className="h-full w-full rounded-xl object-cover"
              />
            </div>

            <div className="absolute -bottom-10 left-12 h-36 w-36 rounded-2xl bg-white dark:bg-slate-800 p-2 shadow-xl -rotate-3 border border-blue-100 dark:border-slate-700 z-20">
              <img
                src="https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=400&q=80"
                alt="Friends together"
                className="h-full w-full rounded-xl object-cover"
              />
            </div>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-6 w-full max-w-md mx-auto rounded-3xl border border-blue-100 dark:border-slate-800 bg-white/95 dark:bg-slate-900 backdrop-blur-md p-6 sm:p-8 shadow-[0_12px_40px_-10px_rgba(8,102,255,0.18)]">
          <AuthContext.Provider value={[authPage, setAuthPage]}>
            <AuthenticationHolder />
          </AuthContext.Provider>
        </div>
      </main>
    </div>
  );
}
