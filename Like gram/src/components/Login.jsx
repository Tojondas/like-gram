import AuthenticationHolder from "./authenticationComponents/AuthenticationHolder";
import { LikeGramLogo } from "./common/ComplexNavbar";
import LegalPolicyModal from "./common/LegalPolicyModal";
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
  const [policyTab, setPolicyTab] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    setAuthPage(authPageProp);
  }, [authPageProp]);

  // Preload Dashboard bundle in the background so post-login redirect is instant
  useEffect(() => {
    import("./Dashboard").catch(() => {});
  }, []);

  const toggleAuthPage = (next) => {
    setAuthPage(next);
    if (next === "signup") navigate("/signup");
    else if (next === "forgot-password") navigate("/forgot-password");
    else navigate("/login");
  };

  return (
    <div className="relative min-h-[100dvh] w-full bg-gradient-to-br from-[#EDF4FF] via-[#F5F9FF] to-[#DCEBFF] flex flex-col overflow-x-hidden transition-colors duration-150">
      <ToastContainer position="top-right" stacked limit={3} />
      
      {/* Subtle Bottom Blue Wave */}
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-[#0866FF]/15 to-transparent" />

      {/* Top Header */}
      <header className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-2.5 sm:py-4 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="text-left focus:outline-none"
          aria-label="Back to LikeGram home"
        >
          <LikeGramLogo onLight={true} />
        </button>

        <div className="flex items-center gap-2 text-xs sm:text-sm shrink-0">
          <span className="hidden sm:inline text-[#65676B]">
            {authPage === "login" ? "Don't have an account?" : "Already have an account?"}
          </span>
          <button
            type="button"
            onClick={() => toggleAuthPage(authPage === "login" ? "signup" : "login")}
            className="font-bold text-[#0866FF] hover:underline whitespace-nowrap py-1 px-1.5"
          >
            {authPage === "login" ? "Sign Up →" : "Login →"}
          </button>
        </div>
      </header>

      {/* Main Responsive Area: Single-column Mobile/Tablet -> 2-Column Desktop */}
      <main className="relative z-10 flex-1 mx-auto w-full max-w-6xl px-3.5 sm:px-6 lg:px-8 py-2 sm:py-6 flex flex-col lg:grid lg:grid-cols-12 gap-3 sm:gap-6 lg:gap-8 items-center justify-center">
        {/* Visual Photo & Social Icon Collage (Compact on Mobile/Tablet, Full on Desktop) */}
        <div className="w-full lg:col-span-6 flex items-center justify-center relative h-32 sm:h-48 md:h-56 lg:h-[420px] shrink-0">
          {/* Floating Social Icons (reduced on small mobile to prevent clutter) */}
          <div className="absolute top-2 left-4 sm:left-10 lg:top-6 lg:left-14 h-9 w-9 sm:h-10 sm:w-10 lg:h-12 lg:w-12 rounded-full bg-[#0866FF] text-white flex items-center justify-center shadow-lg shadow-blue-500/30 z-20">
            <HandThumbUpIcon className="h-4 w-4 sm:h-5 sm:w-5 lg:h-6 lg:w-6" />
          </div>
          <div className="hidden sm:flex absolute top-4 right-12 lg:top-8 lg:right-24 h-9 w-9 lg:h-11 lg:w-11 rounded-2xl bg-[#0866FF] text-white items-center justify-center shadow-lg shadow-blue-500/30 z-20">
            <ChatBubbleOvalLeftEllipsisIcon className="h-4 w-4 lg:h-5 lg:w-5" />
          </div>
          <div className="hidden lg:block absolute top-2 right-8 text-[#0866FF] -rotate-12 z-20">
            <PaperAirplaneIcon className="h-7 w-7" />
          </div>
          <div className="hidden md:flex absolute top-20 right-6 lg:top-24 lg:right-10 h-10 w-10 lg:h-11 lg:w-11 rounded-xl bg-white text-[#0866FF] items-center justify-center shadow-md border border-blue-100 z-20">
            <UsersIcon className="h-5 w-5" />
          </div>
          <div className="absolute bottom-2 right-4 sm:right-12 lg:right-auto lg:bottom-20 lg:left-10 h-9 w-9 sm:h-10 sm:w-10 lg:h-12 lg:w-12 rounded-full bg-[#0866FF] text-white flex items-center justify-center shadow-lg shadow-blue-500/30 z-20">
            <HeartIcon className="h-4 w-4 sm:h-5 sm:w-5 lg:h-6 lg:w-6" />
          </div>

          {/* 3 Overlapping Tilted Photo Cards */}
          <div className="relative flex items-center justify-center">
            <div className="h-28 w-24 sm:h-36 sm:w-32 md:h-40 md:w-36 lg:h-56 lg:w-52 rounded-xl sm:rounded-2xl bg-white p-1 sm:p-1.5 lg:p-2 shadow-xl -rotate-6 border border-blue-100 z-10">
              <img
                src="https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=500&q=80"
                alt="Mountain lake"
                className="h-full w-full rounded-lg sm:rounded-xl object-cover"
              />
            </div>

            <div className="-ml-6 sm:-ml-8 lg:-ml-12 mt-6 sm:mt-8 lg:mt-14 h-24 w-20 sm:h-32 sm:w-28 md:h-36 md:w-32 lg:h-48 lg:w-44 rounded-xl sm:rounded-2xl bg-white p-1 sm:p-1.5 lg:p-2 shadow-xl rotate-6 border border-blue-100 z-10">
              <img
                src="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=500&q=80"
                alt="Ocean sunset"
                className="h-full w-full rounded-lg sm:rounded-xl object-cover"
              />
            </div>

            <div className="absolute -bottom-3 sm:-bottom-5 lg:-bottom-10 left-6 sm:left-8 lg:left-12 h-20 w-20 sm:h-24 sm:w-24 md:h-28 md:w-28 lg:h-36 lg:w-36 rounded-xl sm:rounded-2xl bg-white p-1 sm:p-1.5 lg:p-2 shadow-xl -rotate-3 border border-blue-100 z-20">
              <img
                src="https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=400&q=80"
                alt="Friends together"
                className="h-full w-full rounded-lg sm:rounded-xl object-cover"
              />
            </div>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="w-full lg:col-span-6 max-w-md mx-auto rounded-2xl sm:rounded-3xl border border-blue-100 bg-white/95 backdrop-blur-md p-4 sm:p-7 md:p-8 shadow-[0_12px_40px_-10px_rgba(8,102,255,0.18)] mb-6 lg:mb-0">
          <AuthContext.Provider value={[authPage, setAuthPage]}>
            <AuthenticationHolder />
          </AuthContext.Provider>
        </div>
      </main>

      {/* Footer: Developer Credit & Legal Policies */}
      <footer className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-3.5 border-t border-blue-200/70 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] sm:text-xs text-[#475569]">
        <p className="text-center sm:text-left">
          © {new Date().getFullYear()} LikeGram · Developed by{" "}
          <span className="font-bold text-[#0F172A]">Tojon Das</span>
        </p>

        <nav
          aria-label="Legal and Policies"
          className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1"
        >
          <button
            type="button"
            onClick={() => setPolicyTab("terms")}
            className="font-medium text-[#475569] hover:text-[#0866FF] hover:underline transition"
          >
            Terms &amp; Conditions
          </button>
          <button
            type="button"
            onClick={() => setPolicyTab("privacy")}
            className="font-medium text-[#475569] hover:text-[#0866FF] hover:underline transition"
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={() => setPolicyTab("cookies")}
            className="font-medium text-[#475569] hover:text-[#0866FF] hover:underline transition"
          >
            Cookie Policy
          </button>
          <button
            type="button"
            onClick={() => setPolicyTab("guidelines")}
            className="font-medium text-[#475569] hover:text-[#0866FF] hover:underline transition"
          >
            Community Guidelines
          </button>
        </nav>
      </footer>

      <LegalPolicyModal
        activeTab={policyTab}
        onChangeTab={setPolicyTab}
        onClose={() => setPolicyTab(null)}
      />
    </div>
  );
}
