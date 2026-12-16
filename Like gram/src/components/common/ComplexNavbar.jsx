import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { signOutUser } from "../../api/loginHandler";
import {
  MagnifyingGlassIcon,
  ArrowRightOnRectangleIcon,
  UserCircleIcon,
  ChevronDownIcon,
  HomeIcon,
  UsersIcon,
  ChatBubbleOvalLeftEllipsisIcon,
  BellIcon,
  BookmarkIcon,
  MoonIcon,
  SunIcon,
  Bars3Icon,
  PlusCircleIcon,
  XMarkIcon,
  DocumentTextIcon,
  ShieldCheckIcon,
} from "@heroicons/react/24/outline";

export function LikeGramLogo({ size = "md", onLight = false }) {
  const iconSize = size === "lg" ? "h-10 w-10 sm:h-11 sm:w-11" : "h-7 w-7 sm:h-9 sm:w-9";
  const titleSize = size === "lg" ? "text-xl sm:text-2xl" : "text-base sm:text-lg";
  const likeColor = onLight ? "text-[#0F172A]" : "text-[#1C1E21] dark:text-white";
  return (
    <div className="flex items-center gap-1.5 sm:gap-2 text-left shrink-0">
      <img
        src="/logo.png"
        alt="Like Gram Logo"
        className={`${iconSize} object-contain`}
      />
      <span className={`${titleSize} font-extrabold tracking-tight ${likeColor} leading-none whitespace-nowrap`}>
        Like <span className="text-[#0866FF]">Gram</span>
      </span>
    </div>
  );
}

export default function ComplexNavbar({
  user,
  activeTab,
  onTabChange,
  pendingRequestsCount = 0,
  unreadMessagesCount = 0,
  unreadNotificationsCount = 0,
  searchQuery = "",
  onSearchChange,
  matchedPeople = [],
  onSelectPersonChat,
  onViewPersonProfile,
  onAddFriend,
  onOpenProfileModal,
  onOpenSecurityModal,
  onCreatePostClick,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerRendered, setDrawerRendered] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains("dark")
  );
  const navigate = useNavigate();

  useEffect(() => {
    if (drawerOpen) {
      setDrawerRendered(true);
      const frame = requestAnimationFrame(() => setDrawerVisible(true));
      return () => cancelAnimationFrame(frame);
    }
    setDrawerVisible(false);
    const timer = setTimeout(() => setDrawerRendered(false), 220);
    return () => clearTimeout(timer);
  }, [drawerOpen]);

  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [drawerOpen]);

  const toggleDarkMode = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("likegram_theme", next ? "dark" : "light");
  };

  const handleSignOut = async () => {
    await signOutUser();
    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("auth_token");
    localStorage.removeItem("user_token");
    navigate("/login");
  };

  if (!user) return null;

  const navTabs = [
    { id: "all", label: "Home", icon: HomeIcon },
    {
      id: "friends",
      label: "Friends",
      icon: UsersIcon,
      badge: pendingRequestsCount,
    },
    {
      id: "messages",
      label: "Messages",
      icon: ChatBubbleOvalLeftEllipsisIcon,
      badge: unreadMessagesCount,
    },
    {
      id: "notifications",
      label: "Notifications",
      icon: BellIcon,
      badge: unreadNotificationsCount,
    },
    { id: "saved", label: "Saved", icon: BookmarkIcon },
  ];

  const mobileNavTabs = [
    { id: "all", label: "Home", icon: HomeIcon },
    {
      id: "friends",
      label: "Friends",
      icon: UsersIcon,
      badge: pendingRequestsCount,
    },
    {
      id: "messages",
      label: "Messages",
      icon: ChatBubbleOvalLeftEllipsisIcon,
      badge: unreadMessagesCount,
    },
    {
      id: "notifications",
      label: "Alerts",
      icon: BellIcon,
      badge: unreadNotificationsCount,
    },
    { id: "profile", label: "Profile", icon: UserCircleIcon },
  ];

  return (
    <header className="sticky top-0 z-40 glass-panel border-x-0 border-t-0 transition-colors duration-150">
      {/* Row 1: Compact Mobile App Bar + Desktop Header */}
      <div className="mx-auto flex h-13 sm:h-14 max-w-[1380px] items-center justify-between gap-2 px-3 sm:px-5">
        {/* Left: Hamburger (Mobile) + Logo + Search (Desktop) */}
        <div className="flex items-center gap-2 sm:gap-3">
          {onTabChange && (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="md:hidden rounded-full p-1.5 text-[#111827] dark:text-white hover:bg-[#F0F2F5] dark:hover:bg-[#1A1A1A]"
            >
              <Bars3Icon className="h-6 w-6" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onTabChange && onTabChange("all")}
            className="focus:outline-none"
          >
            <LikeGramLogo />
          </button>

          {onSearchChange && (
            <div className="relative hidden md:block w-56 lg:w-64">
              <MagnifyingGlassIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777] dark:text-neutral-400" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search Like Gram..."
                className="w-full rounded-full bg-[#F0F2F5] dark:bg-[#17223B] border border-transparent focus:border-[#1877F2]/40 py-2 pl-10 pr-4 text-sm text-[#202124] dark:text-[#F8FAFC] placeholder-[#777777] dark:placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#1877F2]/25 transition-all"
              />

              {/* Live Account Search Dropdown */}
              {searchFocused && searchQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 z-50 mt-2 w-80 rounded-xl border border-[#E4E6EB] dark:border-neutral-800 bg-white dark:bg-[#111111] p-2 shadow-xl">
                  <div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-[#65676B] dark:text-neutral-400">
                    People ({matchedPeople.length})
                  </div>
                  {matchedPeople.length === 0 ? (
                    <p className="px-2 py-3 text-xs text-[#65676B] dark:text-neutral-400">
                      No matching user accounts found.
                    </p>
                  ) : (
                    <div className="max-h-64 overflow-y-auto space-y-1 mt-1">
                      {matchedPeople.slice(0, 6).map((p) => (
                        <div
                          key={p.user_id}
                          className="flex items-center justify-between gap-2 rounded-lg p-2 hover:bg-[#F0F2F5] dark:hover:bg-neutral-900"
                        >
                          <button
                            type="button"
                            onMouseDown={() => onViewPersonProfile && onViewPersonProfile(p)}
                            className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                          >
                            <img
                              src={p.profile_pic}
                              alt={p.first_name}
                              className="h-8 w-8 rounded-full object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#111827] dark:text-white truncate hover:text-[#0866FF]">
                                {p.first_name} {p.last_name}
                              </div>
                              <div className="text-[10px] text-[#65676B] dark:text-neutral-400 truncate">
                                {p.bio || p.email}
                              </div>
                            </div>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            {onSelectPersonChat && (
                              <button
                                type="button"
                                onMouseDown={() => onSelectPersonChat(p)}
                                className="rounded-md bg-[#E7F3FF] dark:bg-blue-950/60 px-2 py-1 text-[10px] font-semibold text-[#0866FF] dark:text-blue-400 hover:bg-[#DBEAFE]"
                              >
                                Message
                              </button>
                            )}
                            {onAddFriend && p.relation === "none" && (
                              <button
                                type="button"
                                onMouseDown={() => onAddFriend(p)}
                                className="rounded-md bg-[#0866FF] px-2 py-1 text-[10px] font-semibold text-white hover:bg-[#0756DB]"
                              >
                                Add
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Center: Facebook-Inspired Navigation Tabs (Tablet & Desktop only) */}
        {onTabChange && (
          <nav className="hidden md:flex items-center gap-1.5">
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`relative flex items-center gap-1.5 rounded-xl px-4 lg:px-5 py-2 text-sm font-bold transition-all duration-150 ${
                    isActive
                      ? "bg-[#E7F3FF] dark:bg-[#1E3A5F] text-[#1877F2] dark:text-[#60A5FA]"
                      : "text-[#777777] dark:text-[#B6C2D2] hover:text-[#202124] dark:hover:text-[#F1F5F9] hover:bg-[#F0F2F5] dark:hover:bg-[#1E2B40]"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span className="hidden xl:inline">{tab.label}</span>
                  {tab.badge > 0 && (
                    <span className="rounded-full bg-[#E41E3F] px-1.5 py-0.5 text-[10px] font-bold text-white leading-none">
                      {tab.badge}
                    </span>
                  )}
                  {isActive && (
                    <span className="absolute inset-x-3 -bottom-[7px] h-[3px] rounded-full bg-[#1877F2] dark:bg-[#3B82F6]" />
                  )}
                </button>
              );
            })}
          </nav>
        )}

        {/* Right: Mobile Quick Actions (Create, Search, Messenger) + Desktop Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {onTabChange && (
            <button
              type="button"
              onClick={() => {
                onTabChange("all");
                if (onCreatePostClick) onCreatePostClick();
              }}
              aria-label="Create post"
              className="md:hidden rounded-full bg-[#F0F2F5] dark:bg-[#1A1A1A] p-2 text-[#111827] dark:text-white"
            >
              <PlusCircleIcon className="h-5 w-5" />
            </button>
          )}
          {onSearchChange && (
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              aria-label="Toggle search"
              className={`md:hidden rounded-full p-2 transition-colors ${
                mobileSearchOpen
                  ? "bg-[#E7F3FF] text-[#0866FF] dark:bg-blue-950/60"
                  : "bg-[#F0F2F5] dark:bg-[#1A1A1A] text-[#111827] dark:text-white"
              }`}
            >
              <MagnifyingGlassIcon className="h-5 w-5" />
            </button>
          )}
          {onTabChange && (
            <button
              type="button"
              onClick={() => onTabChange("messages")}
              aria-label="Messages"
              className="relative md:hidden rounded-full bg-[#F0F2F5] dark:bg-[#1A1A1A] p-2 text-[#111827] dark:text-white"
            >
              <ChatBubbleOvalLeftEllipsisIcon className="h-5 w-5" />
              {unreadMessagesCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 rounded-full bg-[#E41E3F] px-1 text-[9px] font-bold text-white leading-tight">
                  {unreadMessagesCount}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={toggleDarkMode}
            title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            className="hidden md:inline-flex rounded-full bg-[#F0F2F5] dark:bg-[#1A1A1A] border border-transparent dark:border-[#2A2A2A] p-2 text-[#111827] dark:text-white hover:bg-[#E4E6EB] dark:hover:bg-[#262626] transition-colors"
          >
            {isDark ? <SunIcon className="h-4 w-4 text-amber-400" /> : <MoonIcon className="h-4 w-4" />}
          </button>

          <div className="relative hidden md:block">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="flex items-center gap-2 rounded-full bg-[#F0F2F5] dark:bg-[#1A1A1A] border border-transparent dark:border-[#2A2A2A] py-1 pl-1 pr-2.5 hover:bg-[#E4E6EB] dark:hover:bg-[#262626] transition-colors"
            >
              <img
                src={user.profile_pic}
                alt={user.first_name}
                className="h-7 w-7 rounded-full object-cover"
              />
              <span className="hidden sm:inline text-xs font-semibold text-[#111827] dark:text-white">
                {user.first_name} {user.last_name}
              </span>
              <ChevronDownIcon className="h-3.5 w-3.5 text-[#65676B] dark:text-[#9CA3AF]" />
            </button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setMenuOpen(false)}
              />
              <div className="absolute right-0 z-50 mt-2 w-56 rounded-xl border border-[#E4E6EB] dark:border-[#2B3B52] bg-white dark:bg-[#1E2B40] p-1.5 shadow-xl">
                <div className="px-3 py-2.5 border-b border-[#F0F2F5] dark:border-[#2B3B52] mb-1">
                  <div className="text-sm font-bold text-[#1C1E21] dark:text-[#F1F5F9] truncate">
                    {user.first_name} {user.last_name}
                  </div>
                  <div className="text-xs text-[#65676B] dark:text-[#8795A9] truncate">
                    {user.phone || user.email}
                  </div>
                </div>

                {onOpenProfileModal && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onTabChange && onTabChange("profile");
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#1C1E21] dark:text-[#F1F5F9] hover:bg-[#F0F2F5] dark:hover:bg-[#1A2940]"
                    >
                      <UserCircleIcon className="h-4 w-4 text-[#0866FF] dark:text-[#3B82F6]" />
                      View Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenProfileModal();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#1C1E21] dark:text-[#F1F5F9] hover:bg-[#F0F2F5] dark:hover:bg-[#1A2940]"
                    >
                      <UserCircleIcon className="h-4 w-4 text-[#65676B] dark:text-[#8795A9]" />
                      Edit Profile
                    </button>
                    {onOpenSecurityModal && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenSecurityModal();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#1C1E21] dark:text-[#F1F5F9] hover:bg-[#F0F2F5] dark:hover:bg-[#1A2940]"
                      >
                        <ShieldCheckIcon className="h-4 w-4 text-[#0866FF] dark:text-[#3B82F6]" />
                        Account &amp; Security
                      </button>
                    )}
                  </>
                )}

                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#E41E3F] hover:bg-red-50 dark:hover:bg-red-950/40"
                >
                  <ArrowRightOnRectangleIcon className="h-4 w-4" />
                  Log Out
                </button>
              </div>
            </>
          )}
          </div>
        </div>
      </div>

      {/* Expandable Mobile Search Bar */}
      {mobileSearchOpen && onSearchChange && (
        <div className="md:hidden border-t border-[#E4E6EB] dark:border-neutral-800 bg-white dark:bg-[#0B0B0B] px-3 py-2.5">
          <div className="relative">
            <MagnifyingGlassIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#65676B] dark:text-neutral-400" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search people or posts..."
              className="w-full rounded-full bg-[#F0F2F5] dark:bg-[#1A1A1A] border border-transparent dark:border-[#2A2A2A] py-2 pl-10 pr-4 text-xs text-[#111827] dark:text-white placeholder-[#65676B] dark:placeholder-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#0866FF]/40"
            />
          </div>
          {searchQuery.trim().length > 0 && (
            <div className="mt-2 max-h-56 overflow-y-auto rounded-xl border border-[#E4E6EB] dark:border-neutral-800 bg-white dark:bg-[#111111] p-2 shadow-lg space-y-1">
              {matchedPeople.length === 0 ? (
                <p className="px-2 py-2 text-xs text-[#65676B] dark:text-neutral-400">
                  No matching user accounts found.
                </p>
              ) : (
                matchedPeople.slice(0, 6).map((p) => (
                  <div
                    key={p.user_id}
                    className="flex items-center justify-between gap-2 rounded-lg p-1.5 hover:bg-[#F0F2F5] dark:hover:bg-neutral-900"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setMobileSearchOpen(false);
                        onViewPersonProfile && onViewPersonProfile(p);
                      }}
                      className="flex items-center gap-2 min-w-0 text-left flex-1"
                    >
                      <img
                        src={p.profile_pic}
                        alt={p.first_name}
                        className="h-8 w-8 rounded-full object-cover shrink-0"
                      />
                      <span className="text-xs font-bold text-[#111827] dark:text-white truncate">
                        {p.first_name} {p.last_name}
                      </span>
                    </button>
                    {onAddFriend && p.relation === "none" && (
                      <button
                        type="button"
                        onClick={() => onAddFriend(p)}
                        className="rounded-md bg-[#0866FF] px-2.5 py-1 text-[10px] font-semibold text-white"
                      >
                        Add
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Row 2: Mobile App Horizontal Navigation Bar */}
      {onTabChange && (
        <nav className="grid grid-cols-5 md:hidden border-t border-[#E5E7F0] dark:border-[#2B3B52] bg-white/95 dark:bg-[#111827]/95 backdrop-blur-xl">
          {mobileNavTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                aria-label={tab.label}
                className={`relative flex items-center justify-center py-2.5 border-b-[2.5px] transition-colors ${
                  isActive
                    ? "border-[#1877F2] text-[#1877F2] dark:border-[#3B82F6] dark:text-[#3B82F6]"
                    : "border-transparent text-[#777777] dark:text-[#B6C2D2]"
                }`}
              >
                <div className="relative">
                  <Icon className="h-5 w-5" />
                  {tab.badge > 0 && (
                    <span className="absolute -right-2 -top-1 rounded-full bg-[#E41E3F] px-1 text-[9px] font-bold text-white leading-tight">
                      {tab.badge}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </nav>
      )}

      {/* Mobile Hamburger Slide-Out Menu Drawer (Portaled outside sticky/blur header) */}
      {drawerRendered &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation menu"
            className="fixed inset-0 z-[9998] flex md:hidden"
          >
            <div
              onClick={() => setDrawerOpen(false)}
              className={`fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity duration-200 ${
                drawerVisible ? "opacity-100" : "opacity-0"
              }`}
            />
            <aside
              className={`relative z-10 flex h-[100dvh] w-72 max-w-[85vw] flex-col justify-between border-r border-[#DCE6F7] dark:border-[#2B3B52] bg-white dark:bg-[#172235] p-4 shadow-2xl overflow-y-auto overscroll-contain transition-transform duration-200 ease-out ${
                drawerVisible ? "translate-x-0" : "-translate-x-full"
              }`}
            >
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-[#E4E6EB] dark:border-[#2B3B52]">
                  <LikeGramLogo />
                  <button
                    type="button"
                    aria-label="Close menu"
                    onClick={() => setDrawerOpen(false)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#65676B] dark:text-[#B6C2D2] hover:bg-[#F0F2F5] dark:hover:bg-[#1E2B40] transition-colors"
                  >
                    <XMarkIcon className="h-5 w-5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    onTabChange && onTabChange("profile");
                  }}
                  className="mt-3 flex w-full items-center gap-3 rounded-xl bg-[#F0F2F5] dark:bg-[#1E2B40] border border-transparent dark:border-[#2B3B52] p-3 text-left"
                >
                  <img
                    src={user.profile_pic}
                    alt={user.first_name}
                    className="h-10 w-10 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#111827] dark:text-[#F1F5F9] truncate">
                      {user.first_name} {user.last_name}
                    </div>
                    <div className="text-[11px] text-[#0866FF] dark:text-[#3B82F6] font-semibold">
                      View your profile
                    </div>
                  </div>
                </button>

                <div className="mt-4 space-y-1">
                  {[
                    { id: "all", label: "Home Feed", icon: HomeIcon },
                    { id: "friends", label: "Friends", icon: UsersIcon, badge: pendingRequestsCount },
                    { id: "messages", label: "Message Box", icon: ChatBubbleOvalLeftEllipsisIcon, badge: unreadMessagesCount },
                    { id: "notifications", label: "Notifications", icon: BellIcon, badge: unreadNotificationsCount },
                    { id: "saved", label: "Saved Posts", icon: BookmarkIcon },
                    { id: "mine", label: "My Posts", icon: DocumentTextIcon },
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setDrawerOpen(false);
                          onTabChange && onTabChange(item.id);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors ${
                          active
                            ? "bg-[#0866FF] dark:bg-[#3B82F6] text-white"
                            : "text-[#111827] dark:text-[#B6C2D2] hover:bg-[#F0F2F5] dark:hover:bg-[#1E2B40] dark:hover:text-[#F1F5F9]"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="h-4 w-4 shrink-0" />
                          {item.label}
                        </span>
                        {item.badge > 0 && (
                          <span className="rounded-full bg-[#E41E3F] px-2 py-0.5 text-[10px] font-bold text-white">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6 space-y-1.5 border-t border-[#E4E6EB] dark:border-[#2B3B52] pt-3 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-[#111827] dark:text-[#B6C2D2] hover:bg-[#F0F2F5] dark:hover:bg-[#1E2B40]"
                >
                  {isDark ? <SunIcon className="h-4 w-4 text-amber-400" /> : <MoonIcon className="h-4 w-4" />}
                  {isDark ? "Light Mode" : "Dark Mode"}
                </button>
                {onOpenProfileModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      onOpenProfileModal();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-[#111827] dark:text-[#B6C2D2] hover:bg-[#F0F2F5] dark:hover:bg-[#1E2B40]"
                  >
                    <UserCircleIcon className="h-4 w-4 text-[#0866FF] dark:text-[#3B82F6]" />
                    Edit Profile
                  </button>
                )}
                {onOpenSecurityModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      onOpenSecurityModal();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-[#111827] dark:text-[#B6C2D2] hover:bg-[#F0F2F5] dark:hover:bg-[#1E2B40]"
                  >
                    <ShieldCheckIcon className="h-4 w-4 text-[#0866FF] dark:text-[#3B82F6]" />
                    Account &amp; Security
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-[#E41E3F] hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  <ArrowRightOnRectangleIcon className="h-4 w-4" />
                  Log Out
                </button>
              </div>
            </aside>
          </div>,
          document.body
        )}
    </header>
  );
}
