import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LikeGramLogo } from "./common/ComplexNavbar";
import LegalPolicyModal from "./common/LegalPolicyModal";
import { ArrowRightIcon, UserPlusIcon } from "@heroicons/react/24/outline";
import { HandThumbUpIcon, HeartIcon, UsersIcon } from "@heroicons/react/24/solid";

export default function LandingPage() {
  const navigate = useNavigate();
  const [policyTab, setPolicyTab] = useState(null);

  return (
    <div className="relative min-h-[100dvh] w-full bg-[#F0F2F5] flex flex-col overflow-x-hidden">
      {/* Top Navigation */}
      <header className="w-full bg-white border-b border-[#E4E6EB]">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="text-left focus:outline-none"
            aria-label="LikeGram Home"
          >
            <LikeGramLogo onLight={true} />
          </button>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate("/login")}
              className="rounded-xl border border-[#DCE1E8] bg-[#F0F2F5] px-4 sm:px-5 py-2 text-xs sm:text-sm font-bold text-[#202124] hover:border-[#1877F2] hover:text-[#1877F2] transition"
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => navigate("/signup")}
              className="rounded-xl bg-[#1877F2] px-4 sm:px-5 py-2 text-xs sm:text-sm font-bold text-white hover:bg-[#166FE5] transition"
            >
              Sign Up
            </button>
          </div>
        </div>
      </header>

      {/* Main Centered Split Hero */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Hero Headline + Clean Auth Card */}
          <div className="lg:col-span-6 text-center lg:text-left space-y-6">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#202124] leading-[1.15]">
              Stay close with everyone on{" "}
              <span className="text-[#1877F2]">LikeGram</span>
            </h1>

            <div className="mx-auto lg:mx-0 max-w-md rounded-2xl bg-white border border-[#E4E6EB] p-5 sm:p-6 shadow-[0_6px_24px_rgba(32,33,36,0.06)] space-y-3.5">
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1877F2] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#166FE5] transition"
              >
                <span>Log In to Existing Account</span>
                <ArrowRightIcon className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-[#E4E6EB]" />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#777777]">
                  or
                </span>
                <div className="h-px flex-1 bg-[#E4E6EB]" />
              </div>

              <button
                type="button"
                onClick={() => navigate("/signup")}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#DCE1E8] bg-[#F0F2F5] px-6 py-3.5 text-sm font-bold text-[#1877F2] hover:bg-[#E7F3FF] transition"
              >
                <UserPlusIcon className="h-4 w-4" />
                <span>Create New Account</span>
              </button>

              <p className="pt-1 text-center text-xs text-[#777777]">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => navigate("/login")}
                  className="font-semibold text-[#1877F2] hover:underline"
                >
                  Sign in directly →
                </button>
              </p>
            </div>
          </div>

          {/* Right Visual Collage */}
          <div className="lg:col-span-6 flex items-center justify-center relative h-64 sm:h-80 lg:h-[400px]">
            <div className="absolute top-4 left-6 sm:left-14 h-11 w-11 sm:h-12 sm:w-12 rounded-full bg-[#1877F2] text-white shadow-lg flex items-center justify-center z-20">
              <HandThumbUpIcon className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <div className="hidden sm:flex absolute top-10 right-12 h-11 w-11 rounded-2xl bg-white text-[#1877F2] border border-[#E4E6EB] shadow-md items-center justify-center z-20">
              <UsersIcon className="h-5 w-5" />
            </div>
            <div className="absolute bottom-4 right-6 sm:right-14 h-11 w-11 sm:h-12 sm:w-12 rounded-full bg-rose-500 text-white shadow-lg flex items-center justify-center z-20">
              <HeartIcon className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>

            <div className="relative flex items-center justify-center">
              <div className="h-44 w-36 sm:h-56 sm:w-44 lg:h-64 lg:w-52 rounded-3xl bg-white p-2 -rotate-6 border border-[#E4E6EB] shadow-xl z-10">
                <img
                  src="https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=500&q=80"
                  alt="Mountain lake"
                  className="h-full w-full rounded-2xl object-cover"
                />
              </div>

              <div className="-ml-8 sm:-ml-12 mt-8 sm:mt-12 h-40 w-32 sm:h-52 sm:w-40 lg:h-56 lg:w-44 rounded-3xl bg-white p-2 rotate-6 border border-[#E4E6EB] shadow-xl z-10">
                <img
                  src="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=500&q=80"
                  alt="Ocean sunset"
                  className="h-full w-full rounded-2xl object-cover"
                />
              </div>

              <div className="absolute -bottom-4 left-8 sm:left-12 h-28 w-28 sm:h-34 sm:w-34 lg:h-36 lg:w-36 rounded-3xl bg-white p-2 -rotate-3 border border-[#E4E6EB] shadow-xl z-20">
                <img
                  src="https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=400&q=80"
                  alt="Friends together"
                  className="h-full w-full rounded-2xl object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full bg-white border-t border-[#E4E6EB]">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] sm:text-xs text-[#777777]">
          <p className="text-center sm:text-left">
            © {new Date().getFullYear()} LikeGram · Developed by{" "}
            <span className="font-bold text-[#202124]">Tojon Das</span>
          </p>

          <nav
            aria-label="Legal and Policies"
            className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1"
          >
            <button
              type="button"
              onClick={() => setPolicyTab("terms")}
              className="font-medium text-[#777777] hover:text-[#1877F2] hover:underline transition"
            >
              Terms &amp; Conditions
            </button>
            <button
              type="button"
              onClick={() => setPolicyTab("privacy")}
              className="font-medium text-[#777777] hover:text-[#1877F2] hover:underline transition"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setPolicyTab("cookies")}
              className="font-medium text-[#777777] hover:text-[#1877F2] hover:underline transition"
            >
              Cookie Policy
            </button>
            <button
              type="button"
              onClick={() => setPolicyTab("guidelines")}
              className="font-medium text-[#777777] hover:text-[#1877F2] hover:underline transition"
            >
              Community Guidelines
            </button>
          </nav>
        </div>
      </footer>

      <LegalPolicyModal
        activeTab={policyTab}
        onChangeTab={setPolicyTab}
        onClose={() => setPolicyTab(null)}
      />
    </div>
  );
}
