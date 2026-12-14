import { useEffect } from "react";
import { createPortal } from "react-dom";
import {
  XMarkIcon,
  DocumentTextIcon,
  ShieldCheckIcon,
  InformationCircleIcon,
  UsersIcon,
} from "@heroicons/react/24/outline";

const POLICY_TABS = [
  { id: "terms", label: "Terms & Conditions", icon: DocumentTextIcon },
  { id: "privacy", label: "Privacy Policy", icon: ShieldCheckIcon },
  { id: "cookies", label: "Cookie Policy", icon: InformationCircleIcon },
  { id: "guidelines", label: "Community Guidelines", icon: UsersIcon },
];

const POLICY_CONTENT = {
  terms: {
    title: "Terms & Conditions",
    updated: "Last Updated: December 2026",
    sections: [
      {
        heading: "1. Acceptance of Terms",
        body: "By creating an account, signing in, or using LikeGram (https://like-gram.vercel.app), you agree to follow these Terms & Conditions. If you do not agree, please do not use the platform.",
      },
      {
        heading: "2. Account Registration & Security",
        body: "You must provide a valid email address verified via 6-digit OTP during registration and keep your password confidential. You are responsible for all activity occurring under your account. Sharing accounts, bypassing authentication, or attempting unauthorized access to other accounts or admin tools is strictly prohibited.",
      },
      {
        heading: "3. User Content & Ownership",
        body: "You retain ownership of the posts, photos, reels, stories, comments, and messages you share on LikeGram. By publishing public or friend-visible content, you grant LikeGram permission to store, display, and deliver that content to the audience you choose within the platform.",
      },
      {
        heading: "4. Prohibited Activities",
        body: "You may not upload illegal, harmful, abusive, hateful, explicit, or copyrighted material without permission. Automated scraping, spam, impersonation, phishing, or interfering with messaging, storage, or WebRTC voice/video calling infrastructure may result in immediate account suspension.",
      },
      {
        heading: "5. Service Availability & Moderation",
        body: "LikeGram is actively developed and maintained by Tojon Das. Features may be updated, modified, or temporarily paused for maintenance. Administrators reserve the right to remove violating content or suspend accounts that breach these rules.",
      },
      {
        heading: "6. Contact",
        body: "For questions regarding these Terms & Conditions, contact developer Tojon Das at tojondas22@gmail.com.",
      },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    updated: "Last Updated: December 2026",
    sections: [
      {
        heading: "1. Information We Collect",
        body: "We collect the information you provide during registration and profile updates, including your verified email address, name, date of birth, gender, bio, work/education details, location, and uploaded profile or cover photos. We also store posts, reels, stories, comments, friend connections, and messages you send.",
      },
      {
        heading: "2. How We Use & Protect Data",
        body: "Your data is used strictly to operate LikeGram features such as authentication, feed rendering, social connections, notifications, messaging, and real-time voice/video calls. Passwords are stored exclusively as salted cryptographic hashes via Supabase Auth. Database tables enforce Row Level Security (RLS) so users can only access authorized records.",
      },
      {
        heading: "3. Media, Calls & Third-Party Services",
        body: "Uploaded photos and videos are stored securely in Supabase Storage. Verification OTP emails are delivered via Brevo/Resend. Real-time audio and video calls use encrypted WebRTC peer connections with Metered STUN/TURN relays authenticated only for signed-in users; call media streams are never recorded by LikeGram.",
      },
      {
        heading: "4. Your Privacy Controls",
        body: "You can control story visibility (Public, Friends Only, or Custom viewers), block unwanted users, update or remove profile details at any time, change your password, and sign out from all active devices from Account Security.",
      },
      {
        heading: "5. Data Requests",
        body: "To request account removal or privacy assistance, email Tojon Das at tojondas22@gmail.com from your registered email address.",
      },
    ],
  },
  cookies: {
    title: "Cookie Policy",
    updated: "Last Updated: December 2026",
    sections: [
      {
        heading: "1. Essential Authentication Cookies",
        body: "LikeGram uses secure HttpOnly cookies (such as lg_sid, lg_refresh, and temporary registration cookies) solely to keep you safely signed in, rotate refresh tokens, and protect against session hijacking and CSRF attacks.",
      },
      {
        heading: "2. Local Browser Storage",
        body: "Local storage is used for lightweight interface preferences such as your selected dashboard theme (light or dark) and cached feed state for faster loading.",
      },
      {
        heading: "3. No Advertising Trackers",
        body: "LikeGram does not sell personal data or place third-party advertising cookies in your browser.",
      },
    ],
  },
  guidelines: {
    title: "Community Guidelines",
    updated: "Last Updated: December 2026",
    sections: [
      {
        heading: "1. Respect Every Member",
        body: "Treat other users with respect in posts, comments, reels, messages, and voice/video calls. Harassment, bullying, hate speech, or threats are not tolerated.",
      },
      {
        heading: "2. Authentic Identity & Original Media",
        body: "Do not impersonate other people or upload spam, deceptive links, or malicious files. Only share photos and videos you have the right to post.",
      },
      {
        heading: "3. Keep LikeGram Safe",
        body: "Use the Block and privacy controls whenever needed. Any abuse or security issue can be reported to tojondas22@gmail.com.",
      },
    ],
  },
};

export default function LegalPolicyModal({ activeTab, onChangeTab, onClose }) {
  useEffect(() => {
    if (!activeTab) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeTab, onClose]);

  if (!activeTab) return null;

  const doc = POLICY_CONTENT[activeTab] || POLICY_CONTENT.terms;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={doc.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center bg-[#06112A]/60 backdrop-blur-xs p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-[#DCE6F7] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4 bg-[#F8FBFF]">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A] truncate">
              {doc.title}
            </h2>
            <p className="text-[11px] font-medium text-[#64748B]">
              LikeGram · {doc.updated}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close policy dialog"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#DCE6F7] bg-white text-[#475569] hover:bg-[#EFF6FF] hover:text-[#0866FF] transition"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        {/* Policy Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[#E2E8F0] px-4 py-2.5 bg-white shrink-0">
          {POLICY_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? "bg-[#0866FF] text-white"
                    : "bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0] hover:text-[#0F172A]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 text-left">
          {doc.sections.map((sec) => (
            <section
              key={sec.heading}
              className="rounded-2xl border border-[#EDF2F7] bg-[#FAFCFF] p-3.5 sm:p-4"
            >
              <h3 className="text-xs sm:text-sm font-bold text-[#0F172A]">
                {sec.heading}
              </h3>
              <p className="mt-1.5 text-xs sm:text-[13px] leading-relaxed text-[#475569]">
                {sec.body}
              </p>
            </section>
          ))}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FBFF] px-5 py-3">
          <span className="text-[11px] font-medium text-[#64748B]">
            Developed by <strong className="text-[#0F172A]">Tojon Das</strong>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-[#0866FF] px-5 py-1.5 text-xs font-bold text-white hover:bg-[#0756DB] transition"
          >
            I Understand
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
