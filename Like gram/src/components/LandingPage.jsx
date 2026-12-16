import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LikeGramLogo } from "./common/ComplexNavbar";
import LegalPolicyModal from "./common/LegalPolicyModal";
import {
  ArrowRightIcon,
  UserPlusIcon,
  ChatBubbleOvalLeftEllipsisIcon,
  VideoCameraIcon,
  FilmIcon,
  ShieldCheckIcon,
} from "@heroicons/react/24/outline";
import {
  HandThumbUpIcon,
  HeartIcon,
  UsersIcon,
} from "@heroicons/react/24/solid";

const FEATURES = [
  {
    icon: FilmIcon,
    title: "Posts, Stories & Reels",
    desc: "Share photos, daily stories, and short vertical reels with your friends and followers.",
  },
  {
    icon: ChatBubbleOvalLeftEllipsisIcon,
    title: "Live Chat & Voice Notes",
    desc: "Send instant messages, voice recordings, photos, videos, stickers, and GIFs.",
  },
  {
    icon: VideoCameraIcon,
    title: "Global Voice & Video Calls",
    desc: "Connect face-to-face across Wi-Fi and mobile data with real-time HD calling.",
  },
  {
    icon: ShieldCheckIcon,
    title: "Verified & Private",
    desc: "OTP-verified accounts, persistent secure sessions, and granular story privacy.",
  },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const [policyTab, setPolicyTab] = useState(null);

  return (
    <div className="relative min-h-[100dvh] w-full bg-gradient-to-br from-[#EDF4FF] via-[#F5F9FF] to-[#DCEBFF] flex flex-col overflow-x-hidden">
      {/* Top Navigation */}
      <header className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-3.5 sm:py-5 flex items-center justify-between gap-3">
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
            className="rounded-full border border-[#CBD5E1] bg-white px-4 sm:px-5 py-2 text-xs sm:text-sm font-bold text-[#0F172A] hover:border-[#0866FF] hover:text-[#0866FF] transition"
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => navigate("/signup")}
            className="rounded-full bg-[#0866FF] px-4 sm:px-5 py-2 text-xs sm:text-sm font-bold text-white hover:bg-[#0756DB] transition"
          >
            Sign Up
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10 flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10 flex flex-col justify-center gap-10 lg:gap-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Hero Copy + Separate Login & Sign Up Actions */}
          <div className="lg:col-span-6 text-center lg:text-left space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#BFDBFE] bg-white px-3.5 py-1 text-xs font-bold text-[#0866FF]">
              <span className="h-2 w-2 rounded-full bg-[#0866FF]" />
              Social · Messaging · Global Calling
            </span>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#0F172A] leading-[1.12]">
              Stay close with everyone on{" "}
              <span className="text-[#0866FF]">LikeGram</span>.
            </h1>

            <p className="mx-auto lg:mx-0 max-w-xl text-sm sm:text-base text-[#475569] leading-relaxed">
              Share photos, stories, and reels, send instant voice messages, and make crystal-clear voice and video calls anywhere in the world.
            </p>

            {/* Primary Separate Login & Sign Up Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0866FF] px-7 py-3.5 text-sm font-bold text-white hover:bg-[#0756DB] transition"
              >
                <span>Log In to Existing Account</span>
                <ArrowRightIcon className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => navigate("/signup")}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-[#BFDBFE] bg-white px-7 py-3.5 text-sm font-bold text-[#0866FF] hover:bg-[#EFF6FF] transition"
              >
                <UserPlusIcon className="h-4 w-4" />
                <span>Create New Account</span>
              </button>
            </div>

            <p className="text-xs text-[#64748B]">
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="font-semibold text-[#0866FF] hover:underline"
              >
                Sign in directly →
              </button>
            </p>
          </div>

          {/* Right Visual Collage */}
          <div className="lg:col-span-6 flex items-center justify-center relative h-56 sm:h-72 lg:h-[380px]">
            <div className="absolute top-3 left-6 sm:left-14 h-10 w-10 sm:h-12 sm:w-12 rounded-full bg-[#0866FF] text-white flex items-center justify-center z-20">
              <HandThumbUpIcon className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <div className="hidden sm:flex absolute top-8 right-12 h-11 w-11 rounded-2xl bg-white text-[#0866FF] border border-blue-100 items-center justify-center z-20">
              <UsersIcon className="h-5 w-5" />
            </div>
            <div className="absolute bottom-3 right-6 sm:right-14 h-10 w-10 sm:h-12 sm:w-12 rounded-full bg-[#0866FF] text-white flex items-center justify-center z-20">
              <HeartIcon className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>

            <div className="relative flex items-center justify-center">
              <div className="h-40 w-32 sm:h-52 sm:w-44 lg:h-60 lg:w-52 rounded-2xl bg-white p-1.5 sm:p-2 -rotate-6 border border-blue-100 z-10">
                <img
                  src="https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=500&q=80"
                  alt="Mountain lake"
                  className="h-full w-full rounded-xl object-cover"
                />
              </div>

              <div className="-ml-8 sm:-ml-12 mt-8 sm:mt-12 h-36 w-28 sm:h-48 sm:w-40 lg:h-52 lg:w-44 rounded-2xl bg-white p-1.5 sm:p-2 rotate-6 border border-blue-100 z-10">
                <img
                  src="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=500&q=80"
                  alt="Ocean sunset"
                  className="h-full w-full rounded-xl object-cover"
                />
              </div>

              <div className="absolute -bottom-4 left-8 sm:left-12 h-24 w-24 sm:h-32 sm:w-32 lg:h-36 lg:w-36 rounded-2xl bg-white p-1.5 sm:p-2 -rotate-3 border border-blue-100 z-20">
                <img
                  src="https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=400&q=80"
                  alt="Friends together"
                  className="h-full w-full rounded-xl object-cover"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Clean Feature Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {FEATURES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-[#DCE6F7] bg-white/90 p-4 sm:p-5"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#E7F3FF] text-[#0866FF]">
                  <Icon className="h-5 w-5" />
                </span>
                <h2 className="mt-3 text-sm font-bold text-[#0F172A]">{item.title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{item.desc}</p>
              </div>
            );
          })}
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-4 border-t border-blue-200/70 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] sm:text-xs text-[#475569]">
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
