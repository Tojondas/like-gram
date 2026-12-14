import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  XMarkIcon,
  CameraIcon,
  PencilIcon,
  UserIcon,
  PhoneIcon,
  CalendarDaysIcon,
  BriefcaseIcon,
  MapPinIcon,
  HomeIcon,
  HeartIcon,
  DocumentTextIcon,
  ArrowPathIcon,
  CheckIcon,
  TrashIcon,
  Squares2X2Icon,
  ExclamationTriangleIcon,
} from "@heroicons/react/24/outline";

const SECTION_TABS = [
  { id: "all", label: "All Info", icon: Squares2X2Icon },
  { id: "personal", label: "Personal Info", icon: UserIcon },
  { id: "education", label: "Education", icon: BriefcaseIcon },
  { id: "interests", label: "Interests", icon: HeartIcon },
  { id: "about", label: "About Me", icon: DocumentTextIcon },
];

export default function EditProfileModal({
  isOpen,
  user,
  form,
  setForm,
  saving,
  avatarInputRef,
  onAvatarFileChange,
  onSave,
  onClose,
}) {
  const [activeSection, setActiveSection] = useState("all");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [errors, setErrors] = useState({});
  const initialSnapshotRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      initialSnapshotRef.current = JSON.stringify({
        first_name: form.first_name || "",
        last_name: form.last_name || "",
        phone: form.phone || "",
        dob: form.dob || "",
        work: form.work || "",
        location: form.location || "",
        hometown: form.hometown || "",
        interests: form.interests || "",
        bio: form.bio || "",
        profile_pic: form.profile_pic || "",
      });
      setActiveSection("all");
      setConfirmDiscard(false);
      setErrors({});
    }
  }, [isOpen]);

  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        first_name: form.first_name || "",
        last_name: form.last_name || "",
        phone: form.phone || "",
        dob: form.dob || "",
        work: form.work || "",
        location: form.location || "",
        hometown: form.hometown || "",
        interests: form.interests || "",
        bio: form.bio || "",
        profile_pic: form.profile_pic || "",
      }),
    [form]
  );

  const isDirty = Boolean(
    initialSnapshotRef.current && currentSnapshot !== initialSnapshotRef.current
  );

  const requestClose = () => {
    if (saving) return;
    if (isDirty) {
      setConfirmDiscard(true);
    } else {
      onClose();
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        if (confirmDiscard) setConfirmDiscard(false);
        else requestClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, isDirty, saving, confirmDiscard]);

  if (!isOpen || !user) return null;

  const fallbackAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(
    `${form.first_name || user.first_name || "U"} ${form.last_name || user.last_name || ""}`
  )}&background=f59e0b&color=0b0f17&bold=true&size=256`;

  const displayAvatar = form.profile_pic || user.profile_pic || fallbackAvatar;
  const fullName =
    `${form.first_name || ""} ${form.last_name || ""}`.trim() ||
    `${user.first_name || "User"} ${user.last_name || ""}`.trim();

  const interestTags = (form.interests || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleReset = () => {
    if (!initialSnapshotRef.current || saving) return;
    try {
      const parsed = JSON.parse(initialSnapshotRef.current);
      setForm(parsed);
      setErrors({});
      setConfirmDiscard(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    } catch {
      // Ignore parse errors
    }
  };

  const handleRemovePhoto = () => {
    if (saving) return;
    setForm((prev) => ({ ...prev, profile_pic: fallbackAvatar }));
    if (avatarInputRef.current) avatarInputRef.current.value = "";
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!String(form.first_name || "").trim()) {
      nextErrors.first_name = "First name is required.";
    }
    const rawPhone = String(form.phone || "").trim();
    if (rawPhone && rawPhone.replace(/\D/g, "").length < 6) {
      nextErrors.phone = "Enter at least 6 digits for phone number.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setActiveSection("personal");
      return;
    }
    onSave(e);
  };

  const showPersonal = activeSection === "all" || activeSection === "personal";
  const showEducation = activeSection === "all" || activeSection === "education";
  const showInterests = activeSection === "all" || activeSection === "interests";
  const showAbout = activeSection === "all" || activeSection === "about";

  const inputClass = (field) =>
    `w-full min-w-0 rounded-xl border px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F1F5F9] placeholder-[#64748B] dark:placeholder-[#8795A9] transition-all focus:outline-none focus:ring-2 ${
      errors[field]
        ? "border-[#E41E3F] bg-[#FEF2F2] dark:bg-red-950/25 focus:ring-[#E41E3F]/30"
        : "border-[#DCE6F7] dark:border-[#2B3B52] bg-[#F4F8FF] dark:bg-[#1A2940] focus:border-[#0866FF] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-[#1E2B40] focus:ring-[#0866FF]/20 dark:focus:ring-[#3B82F6]/30"
    }`;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Edit Profile"
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
      className="fixed inset-0 z-[9998] flex items-end sm:items-center justify-center bg-[#06112A]/65 backdrop-blur-xs p-0 sm:p-4 lg:p-6 overflow-y-auto"
    >
      <div className="animate-modal-in relative w-full sm:max-w-3xl lg:max-w-4xl max-h-[96dvh] sm:max-h-[90dvh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-[#DCE6F7] dark:border-[#2B3B52] bg-white dark:bg-[#172235] shadow-2xl">
        {/* Decorative Flowing Blue Header Accent */}
        <div className="pointer-events-none absolute right-0 top-0 h-32 w-72 sm:w-96 overflow-hidden opacity-85 dark:opacity-25">
          <svg viewBox="0 0 400 140" fill="none" className="h-full w-full">
            <path
              d="M90 -20C160 40 240 -10 310 35C355 64 385 95 420 75V-20H90Z"
              fill="url(#editWave1)"
            />
            <path
              d="M150 -10C215 35 280 5 340 50C375 76 395 105 420 120V-10H150Z"
              fill="url(#editWave2)"
            />
            <defs>
              <linearGradient id="editWave1" x1="90" y1="0" x2="420" y2="100" gradientUnits="userSpaceOnUse">
                <stop stopColor="#DBEAFE" />
                <stop offset="1" stopColor="#60A5FA" stopOpacity="0.6" />
              </linearGradient>
              <linearGradient id="editWave2" x1="150" y1="0" x2="420" y2="120" gradientUnits="userSpaceOnUse">
                <stop stopColor="#93C5FD" stopOpacity="0.55" />
                <stop offset="1" stopColor="#0866FF" stopOpacity="0.35" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        {/* Top Modal Bar */}
        <div className="relative z-10 flex items-center justify-between gap-3 border-b border-[#E2E8F0] dark:border-white/10 px-4 py-3.5 sm:px-7 sm:py-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#E7F3FF] dark:bg-[#0866FF]/20 text-[#0866FF] dark:text-blue-400">
              <PencilIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-base sm:text-xl font-extrabold text-[#0F172A] dark:text-white leading-tight">
                Edit Profile
              </h2>
              <p className="truncate text-xs font-medium text-[#64748B] dark:text-slate-400">
                Update your personal information &amp; showcase
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={requestClose}
            aria-label="Close Edit Profile"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#DCE6F7] dark:border-white/15 bg-white/90 dark:bg-[#141D38] text-[#475569] dark:text-slate-300 hover:bg-[#F0F7FF] hover:text-[#0F172A] dark:hover:text-white transition disabled:opacity-50"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        {/* Unsaved Changes Confirmation Banner */}
        {confirmDiscard && (
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[#FDE68A] bg-[#FFFBEB] dark:bg-amber-950/40 dark:border-amber-700/40 px-4 py-2.5 sm:px-7 text-xs">
            <div className="flex items-center gap-2 font-semibold text-[#92400E] dark:text-amber-300">
              <ExclamationTriangleIcon className="h-4 w-4 shrink-0" />
              <span>You have unsaved changes. Discard them?</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDiscard(false)}
                className="rounded-lg bg-white dark:bg-[#141D38] border border-[#E2E8F0] dark:border-white/10 px-3 py-1 font-semibold text-[#0F172A] dark:text-white hover:bg-[#F8FAFC]"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-[#DC2626] px-3 py-1 font-semibold text-white hover:bg-[#B91C1C]"
              >
                Discard
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Body: Two-Panel on Desktop/Tablet, Clean Single Column on Mobile */}
        <form onSubmit={handleFormSubmit} className="flex flex-1 min-h-0 flex-col">
          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-7 sm:py-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
              {/* LEFT PANEL: Live Profile Showcase Card */}
              <div className="lg:col-span-4 rounded-2xl border border-[#DCE6F7] dark:border-[#2B3B52] bg-gradient-to-b from-[#F4F8FF] via-white to-[#EAF2FF] dark:from-[#1E2B40] dark:via-[#172235] dark:to-[#172235] p-4 sm:p-5 flex flex-col items-center text-center">
                <div className="relative">
                  <div className="rounded-full p-1.5 bg-gradient-to-tr from-[#0866FF]/25 via-[#60A5FA]/30 to-[#DBEAFE]">
                    <img
                      src={displayAvatar}
                      alt={fullName}
                      className="h-24 w-24 sm:h-28 sm:w-28 rounded-full object-cover border-4 border-white dark:border-[#0D1326]"
                    />
                  </div>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={onAvatarFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      if (avatarInputRef.current) avatarInputRef.current.value = "";
                      avatarInputRef.current?.click();
                    }}
                    title="Upload or change profile photo"
                    aria-label="Upload or change profile photo"
                    className="absolute bottom-1 right-1 inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#0866FF] text-white border-2 border-white dark:border-[#0D1326] hover:bg-[#0756DB] active:scale-95 transition disabled:opacity-50"
                  >
                    <CameraIcon className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      if (avatarInputRef.current) avatarInputRef.current.value = "";
                      avatarInputRef.current?.click();
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-[#E7F3FF] dark:bg-[#0866FF]/20 px-3 py-1 text-[11px] font-bold text-[#0866FF] dark:text-blue-400 hover:bg-[#DBEAFE] transition disabled:opacity-50"
                  >
                    <CameraIcon className="h-3.5 w-3.5" />
                    Change Photo
                  </button>
                  {form.profile_pic && form.profile_pic !== fallbackAvatar && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleRemovePhoto}
                      className="inline-flex items-center gap-1 rounded-full bg-[#FEE2E2] dark:bg-red-950/40 px-3 py-1 text-[11px] font-bold text-[#DC2626] dark:text-red-400 hover:bg-[#FECACA] transition disabled:opacity-50"
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  )}
                </div>

                <h3 className="mt-3.5 text-base sm:text-lg font-extrabold text-[#0F172A] dark:text-white uppercase tracking-tight break-words max-w-full">
                  {fullName}
                </h3>

                <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#E7F3FF] dark:bg-[#141D38] border border-[#BFDBFE] dark:border-white/10 px-3 py-1 text-xs font-bold text-[#0866FF] dark:text-blue-400 max-w-full truncate">
                  <BriefcaseIcon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{form.work?.trim() || "Like Gram Member"}</span>
                </span>

                <div className="mt-4 w-full border-t border-[#DCE6F7] dark:border-white/10 pt-3">
                  <p className="text-xs italic text-[#475569] dark:text-slate-300 leading-relaxed line-clamp-3 break-words">
                    “{form.bio?.trim() || "Tell people a little about yourself..."}”
                  </p>
                </div>

                {(form.location?.trim() || form.hometown?.trim()) && (
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                    {form.location?.trim() && (
                      <span className="inline-flex items-center gap-1">
                        <MapPinIcon className="h-3.5 w-3.5 text-[#0866FF]" />
                        {form.location}
                      </span>
                    )}
                    {form.hometown?.trim() && (
                      <span className="inline-flex items-center gap-1">
                        <HomeIcon className="h-3.5 w-3.5 text-[#0866FF]" />
                        {form.hometown}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* RIGHT PANEL: Segmented Tabs + Fluid Form Grid */}
              <div className="lg:col-span-8 min-w-0 space-y-4">
                {/* Segmented Pill Tab Strip */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar rounded-2xl bg-[#F0F7FF] dark:bg-[#141D38] p-1.5 border border-[#DCE6F7] dark:border-white/10">
                  {SECTION_TABS.map((tab) => {
                    const Icon = tab.icon;
                    const active = activeSection === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveSection(tab.id)}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all ${
                          active
                            ? "bg-[#0866FF] text-white"
                            : "text-[#475569] dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Form Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {showPersonal && (
                    <>
                      <div className="min-w-0">
                        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#0F172A] dark:text-slate-200">
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#E7F3FF] dark:bg-[#0866FF]/20 text-[#0866FF]">
                            <UserIcon className="h-3 w-3" />
                          </span>
                          First Name <span className="text-[#E41E3F]">*</span>
                        </label>
                        <input
                          type="text"
                          value={form.first_name}
                          onChange={(e) => handleFieldChange("first_name", e.target.value)}
                          placeholder="Enter first name"
                          className={inputClass("first_name")}
                        />
                        {errors.first_name && (
                          <p className="mt-1 text-[11px] font-semibold text-[#E41E3F]">
                            {errors.first_name}
                          </p>
                        )}
                      </div>

                      <div className="min-w-0">
                        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#0F172A] dark:text-slate-200">
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#E7F3FF] dark:bg-[#0866FF]/20 text-[#0866FF]">
                            <UserIcon className="h-3 w-3" />
                          </span>
                          Last Name
                        </label>
                        <input
                          type="text"
                          value={form.last_name}
                          onChange={(e) => handleFieldChange("last_name", e.target.value)}
                          placeholder="Enter last name"
                          className={inputClass("last_name")}
                        />
                      </div>

                      <div className="min-w-0">
                        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#0F172A] dark:text-slate-200">
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#E7F3FF] dark:bg-[#0866FF]/20 text-[#0866FF]">
                            <PhoneIcon className="h-3 w-3" />
                          </span>
                          Phone Number
                        </label>
                        <input
                          type="tel"
                          value={form.phone}
                          onChange={(e) => handleFieldChange("phone", e.target.value)}
                          placeholder="Enter phone number"
                          className={inputClass("phone")}
                        />
                        {errors.phone && (
                          <p className="mt-1 text-[11px] font-semibold text-[#E41E3F]">
                            {errors.phone}
                          </p>
                        )}
                      </div>

                      <div className="min-w-0">
                        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#0F172A] dark:text-slate-200">
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#E7F3FF] dark:bg-[#0866FF]/20 text-[#0866FF]">
                            <CalendarDaysIcon className="h-3 w-3" />
                          </span>
                          Date of Birth
                        </label>
                        <input
                          type="date"
                          value={form.dob}
                          onChange={(e) => handleFieldChange("dob", e.target.value)}
                          className={inputClass("dob")}
                        />
                      </div>
                    </>
                  )}

                  {showEducation && (
                    <>
                      <div className="min-w-0">
                        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#0F172A] dark:text-slate-200">
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#E7F3FF] dark:bg-[#0866FF]/20 text-[#0866FF]">
                            <BriefcaseIcon className="h-3 w-3" />
                          </span>
                          Work / College
                        </label>
                        <input
                          type="text"
                          value={form.work}
                          onChange={(e) => handleFieldChange("work", e.target.value)}
                          placeholder="e.g. Student or Developer"
                          className={inputClass("work")}
                        />
                      </div>

                      <div className="min-w-0">
                        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#0F172A] dark:text-slate-200">
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#E7F3FF] dark:bg-[#0866FF]/20 text-[#0866FF]">
                            <MapPinIcon className="h-3 w-3" />
                          </span>
                          Lives In
                        </label>
                        <input
                          type="text"
                          value={form.location}
                          onChange={(e) => handleFieldChange("location", e.target.value)}
                          placeholder="Current city"
                          className={inputClass("location")}
                        />
                      </div>

                      <div className={`min-w-0 ${activeSection === "education" ? "sm:col-span-2" : ""}`}>
                        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#0F172A] dark:text-slate-200">
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#E7F3FF] dark:bg-[#0866FF]/20 text-[#0866FF]">
                            <HomeIcon className="h-3 w-3" />
                          </span>
                          Hometown
                        </label>
                        <input
                          type="text"
                          value={form.hometown}
                          onChange={(e) => handleFieldChange("hometown", e.target.value)}
                          placeholder="Hometown"
                          className={inputClass("hometown")}
                        />
                      </div>
                    </>
                  )}

                  {showInterests && (
                    <div className={`min-w-0 ${activeSection === "interests" ? "sm:col-span-2" : ""}`}>
                      <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#0F172A] dark:text-slate-200">
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#E7F3FF] dark:bg-[#0866FF]/20 text-[#0866FF]">
                          <HeartIcon className="h-3 w-3" />
                        </span>
                        Interests (comma separated)
                      </label>
                      <input
                        type="text"
                        value={form.interests}
                        onChange={(e) => handleFieldChange("interests", e.target.value)}
                        placeholder="Technology, Music, Travel"
                        className={inputClass("interests")}
                      />
                      {interestTags.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {interestTags.map((tag, i) => (
                            <span
                              key={`${tag}-${i}`}
                              className="rounded-full bg-[#E7F3FF] dark:bg-[#0866FF]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#0866FF] dark:text-blue-400"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {showAbout && (
                    <div className="sm:col-span-2 min-w-0">
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A] dark:text-slate-200">
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#E7F3FF] dark:bg-[#0866FF]/20 text-[#0866FF]">
                            <DocumentTextIcon className="h-3 w-3" />
                          </span>
                          Bio
                        </label>
                        <span className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                          {(form.bio || "").length}/300
                        </span>
                      </div>
                      <textarea
                        rows={3}
                        maxLength={300}
                        value={form.bio}
                        onChange={(e) => handleFieldChange("bio", e.target.value)}
                        placeholder="Tell people a little about yourself..."
                        className={`${inputClass("bio")} resize-none`}
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Sticky Bottom Action Bar */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#E2E8F0] dark:border-[#2B3B52] bg-[#F8FAFC] dark:bg-[#111827] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-7 shrink-0">
            <button
              type="button"
              disabled={!isDirty || saving}
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE6F7] dark:border-[#2B3B52] bg-white dark:bg-[#1E2B40] px-3.5 py-2 text-xs font-bold text-[#475569] dark:text-[#B6C2D2] hover:bg-[#F0F7FF] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] disabled:opacity-45 transition"
            >
              <ArrowPathIcon className="h-3.5 w-3.5" />
              Reset
            </button>

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                disabled={saving}
                onClick={requestClose}
                className="rounded-full bg-[#E2E8F0] dark:bg-[#1E2B40] dark:border dark:border-[#2B3B52] px-4 py-2 text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#CBD5E1] dark:hover:bg-[#263650] disabled:opacity-50 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0866FF] dark:bg-[#3B82F6] px-5 py-2 text-xs font-bold text-white hover:bg-[#0756DB] dark:hover:bg-[#2563EB] active:scale-[0.98] disabled:opacity-60 transition"
              >
                {saving ? (
                  <>
                    <ArrowPathIcon className="h-3.5 w-3.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <CheckIcon className="h-3.5 w-3.5" />
                    Save Changes
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
