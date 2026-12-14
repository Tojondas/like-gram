import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  changeUserPasswordCall,
  logoutAllDevicesCall,
  fetchSecurityOverviewCall,
} from "../../api/loginHandler";
import {
  ShieldCheckIcon,
  KeyIcon,
  XMarkIcon,
  CheckBadgeIcon,
  ArrowRightOnRectangleIcon,
  DevicePhoneMobileIcon,
  EyeIcon,
  EyeSlashIcon,
} from "@heroicons/react/24/outline";

export default function AccountSecurityModal({ isOpen, user, onClose }) {
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [loggingOutAll, setLoggingOutAll] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    if (!isOpen) return;
    fetchSecurityOverviewCall().then((res) => {
      setSessions(res.sessions || []);
      setLogs(res.logs || []);
    });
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
  }, [isOpen]);

  if (!isOpen || !user) return null;

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (savingPw) return;
    if (!currentPassword) {
      toast.error("Enter your current password");
      return;
    }
    if (
      newPassword.length < 8 ||
      !/[A-Z]/.test(newPassword) ||
      !/[a-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword) ||
      !/[^A-Za-z0-9]/.test(newPassword)
    ) {
      toast.error("New password must be 8+ chars with upper, lower, digit & symbol.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    setSavingPw(true);
    const res = await changeUserPasswordCall({ currentPassword, newPassword });
    setSavingPw(false);
    if (res?.status) {
      toast.success(res.message);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } else {
      toast.error(res?.message || "Could not change password");
    }
  };

  const handleLogoutAll = async () => {
    if (loggingOutAll) return;
    if (!window.confirm("Log out from all browsers and devices?")) return;
    setLoggingOutAll(true);
    const res = await logoutAllDevicesCall();
    setLoggingOutAll(false);
    if (res?.status) {
      toast.info(res.message);
      onClose();
      navigate("/login");
    } else {
      toast.error(res?.message || "Could not revoke all sessions");
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Account Security"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[9998] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-xs p-0 sm:p-4"
    >
      <div className="animate-modal-in w-full sm:max-w-lg max-h-[92dvh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-[#DCE6F7] dark:border-[#2B3B52] bg-white dark:bg-[#172235] shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#2B3B52] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#E7F3FF] dark:bg-[#1E2B40] text-[#0866FF] dark:text-[#3B82F6]">
              <ShieldCheckIcon className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-base font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
                Account &amp; Security
              </h3>
              <p className="text-[11px] text-[#64748B] dark:text-[#8795A9]">
                Verification, password &amp; active sessions
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#64748B] dark:text-[#B6C2D2] hover:bg-[#F0F2F5] dark:hover:bg-[#1E2B40]"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Email & Phone Verification Status */}
          <div className="rounded-2xl border border-[#DCE6F7] dark:border-[#2B3B52] bg-[#F8FAFC] dark:bg-[#1E2B40] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                {user.email}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] dark:bg-emerald-950/50 px-2.5 py-0.5 text-[11px] font-bold text-[#059669] dark:text-emerald-400 shrink-0">
                <CheckBadgeIcon className="h-3.5 w-3.5" />
                {user.email_verified !== false ? "Email Verified" : "Pending"}
              </span>
            </div>
            {user.phone && (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#475569] dark:text-[#B6C2D2] inline-flex items-center gap-1">
                  <DevicePhoneMobileIcon className="h-3.5 w-3.5" />
                  {user.phone}
                </span>
                <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#8795A9]">
                  {user.phone_verified ? "Phone Verified" : "Saved"}
                </span>
              </div>
            )}
          </div>

          {/* Change Password Form */}
          <form onSubmit={handleChangePassword} className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#475569] dark:text-[#B6C2D2] flex items-center gap-1.5">
                <KeyIcon className="h-4 w-4 text-[#0866FF] dark:text-[#3B82F6]" />
                Change Password
              </h4>
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="text-[11px] font-semibold text-[#0866FF] dark:text-[#3B82F6] inline-flex items-center gap-1"
              >
                {showPw ? <EyeSlashIcon className="h-3.5 w-3.5" /> : <EyeIcon className="h-3.5 w-3.5" />}
                {showPw ? "Hide" : "Show"}
              </button>
            </div>
            <input
              type={showPw ? "text" : "password"}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
              className="w-full rounded-xl border border-[#DCE6F7] dark:border-[#2B3B52] bg-[#F4F8FF] dark:bg-[#1A2940] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0866FF] focus:outline-none"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type={showPw ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New strong password"
                className="w-full rounded-xl border border-[#DCE6F7] dark:border-[#2B3B52] bg-[#F4F8FF] dark:bg-[#1A2940] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0866FF] focus:outline-none"
              />
              <input
                type={showPw ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                className="w-full rounded-xl border border-[#DCE6F7] dark:border-[#2B3B52] bg-[#F4F8FF] dark:bg-[#1A2940] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0866FF] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={savingPw}
              className="rounded-full bg-[#0866FF] dark:bg-[#3B82F6] px-5 py-2 text-xs font-bold text-white hover:bg-[#0756DB] dark:hover:bg-[#2563EB] disabled:opacity-60 transition"
            >
              {savingPw ? "Updating..." : "Update Password"}
            </button>
          </form>

          {/* Active Sessions & Security Logs */}
          <div className="space-y-2.5 border-t border-[#E2E8F0] dark:border-[#2B3B52] pt-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#475569] dark:text-[#B6C2D2]">
                Active Sessions ({sessions.length})
              </h4>
              <button
                type="button"
                disabled={loggingOutAll}
                onClick={handleLogoutAll}
                className="inline-flex items-center gap-1 rounded-full bg-[#FEF2F2] dark:bg-red-950/40 px-3 py-1.5 text-[11px] font-bold text-[#DC2626] dark:text-red-400 hover:bg-[#FEE2E2] disabled:opacity-50 transition"
              >
                <ArrowRightOnRectangleIcon className="h-3.5 w-3.5" />
                {loggingOutAll ? "Revoking..." : "Log Out All Devices"}
              </button>
            </div>
            {sessions.length > 0 && (
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {sessions.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-xl border border-[#DCE6F7] dark:border-[#2B3B52] bg-[#F8FAFC] dark:bg-[#1A2940] px-3 py-2 text-[11px]"
                  >
                    <div className="font-semibold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                      {s.user_agent || "Browser Session"}
                    </div>
                    <div className="text-[#64748B] dark:text-[#8795A9]">
                      IP: {s.ip_address || "unknown"} · Active{" "}
                      {new Date(s.last_seen_at).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {logs.length > 0 && (
              <div className="pt-2">
                <p className="text-[11px] font-bold text-[#64748B] dark:text-[#8795A9] mb-1">
                  Recent Security Activity
                </p>
                <div className="space-y-1 max-h-24 overflow-y-auto text-[11px] text-[#475569] dark:text-[#B6C2D2]">
                  {logs.slice(0, 5).map((l) => (
                    <div key={l.id} className="flex justify-between gap-2">
                      <span className="font-medium capitalize">
                        {String(l.event_type || "").replace(/_/g, " ")}
                      </span>
                      <span className="text-[#8795A9]">
                        {new Date(l.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
