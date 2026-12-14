import { useContext, useEffect, useState } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { AuthContext } from "../Login";
import {
  loginWithSessionCall,
  requestPasswordResetCall,
  confirmPasswordResetCall,
  resetUserPassword,
  updateRecoveryPassword,
} from "../../api/loginHandler";
import { isSupabaseConfigured, supabase } from "../../lib/supabase";
import { toast } from "react-toastify";
import {
  DevicePhoneMobileIcon,
  LockClosedIcon,
  ShieldCheckIcon,
  KeyIcon,
  EyeIcon,
  EyeSlashIcon,
} from "@heroicons/react/24/outline";

export default function AuthLogin() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [authPage, setAuthPage] = useContext(AuthContext);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const resetToken = searchParams.get("token") || "";
  const [forgotMode, setForgotMode] = useState(authPage === "forgot-password");
  const [recoveryMode, setRecoveryMode] = useState(() =>
    Boolean(
      resetToken ||
        authPage === "reset-password" ||
        (typeof window !== "undefined" && window.location.hash.includes("type=recovery"))
    )
  );
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [resetForm, setResetForm] = useState({
    identifier: "",
    newPassword: "",
    confirmPassword: "",
  });

  useEffect(() => {
    if (authPage === "forgot-password") {
      setForgotMode(true);
      setRecoveryMode(false);
    } else if (authPage === "reset-password" || resetToken) {
      setRecoveryMode(true);
      setForgotMode(false);
    }
  }, [authPage, resetToken]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setRecoveryMode(true);
        setForgotMode(false);
      }
    });
    return () => {
      sub?.subscription?.unsubscribe();
    };
  }, []);

  const generateStrongPassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#!";
    let pass = "";
    for (let i = 0; i < 10; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setResetForm((p) => ({ ...p, newPassword: pass, confirmPassword: pass }));
    setShowNewPassword(true);
    if (navigator.clipboard) {
      navigator.clipboard.writeText(pass).catch(() => {});
    }
    toast.info("New password generated & copied!");
  };

  const handleCompleteRecovery = async (e) => {
    e.preventDefault();
    if (resetForm.newPassword.length < 8) {
      toast.error("Password must be at least 8 characters with uppercase, lowercase, number, and symbol.");
      return;
    }
    if (resetForm.newPassword !== resetForm.confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    setLoading(true);
    const res = resetToken
      ? await confirmPasswordResetCall({ token: resetToken, newPassword: resetForm.newPassword })
      : await updateRecoveryPassword(resetForm.newPassword);
    setLoading(false);
    if (res?.status) {
      toast.success(res.message);
      setRecoveryMode(false);
      setResetForm({ identifier: "", newPassword: "", confirmPassword: "" });
      navigate("/login", { replace: true });
    } else {
      toast.error(res?.message || "Could not update password");
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (loading) return;
    setErrorMsg("");
    if (!formData.email.trim() || !formData.password) {
      const msg = "Phone/Email and password are required";
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    setLoading(true);
    const data = await loginWithSessionCall({
      identifier: formData.email,
      password: formData.password,
      rememberMe,
    });
    setLoading(false);

    if (data && data.status === true) {
      localStorage.setItem("isLoggedIn", "true");
      localStorage.setItem("auth_token", data.token);
      localStorage.setItem("user_token", JSON.stringify(data.user));
      toast.success(`Welcome back, ${data.user.first_name}!`);
      navigate("/dashboard");
    } else {
      const msg = data?.message || "Invalid email/phone or password.";
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (loading) return;

    if (isSupabaseConfigured && supabase) {
      const targetIdentifier = (resetForm.identifier || formData.email || "").trim();
      if (!targetIdentifier) {
        toast.error("Please enter your registered email address");
        return;
      }
      setLoading(true);
      const res = await requestPasswordResetCall(targetIdentifier);
      setLoading(false);
      if (res?.status) {
        toast.success(res.message);
        setForgotMode(false);
        setResetForm({ identifier: "", newPassword: "", confirmPassword: "" });
      } else {
        toast.error(res?.message || "Could not send password recovery email");
      }
      return;
    }

    if (resetForm.newPassword.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    if (resetForm.newPassword !== resetForm.confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    setLoading(true);
    const res = await resetUserPassword(formData.email, resetForm.newPassword);
    setLoading(false);

    if (res?.status) {
      toast.success(res.message || "Password updated successfully!");
      setForgotMode(false);
      setResetForm({ identifier: "", newPassword: "", confirmPassword: "" });
    } else {
      toast.error(res?.message || "Enter your phone/email on the login screen first.");
    }
  };

  if (recoveryMode) {
    return (
      <div className="w-full">
        <div className="mb-5 text-center">
          <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-[#E7F3FF] dark:bg-blue-950/60 text-[#0866FF]">
            <KeyIcon className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-bold text-[#111827] dark:text-white">
            Create New Password
          </h2>
          <p className="text-xs text-[#65676B] dark:text-neutral-400 mt-1">
            Enter or generate a strong new password for your account
          </p>
        </div>

        <form onSubmit={handleCompleteRecovery} className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={generateStrongPassword}
              className="text-xs font-semibold text-[#0866FF] hover:underline"
            >
              Generate New Password →
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#111827] dark:text-neutral-200 mb-1.5">
              New Password
            </label>
            <div className="relative">
              <input
                type={showNewPassword ? "text" : "password"}
                value={resetForm.newPassword}
                onChange={(e) =>
                  setResetForm((p) => ({ ...p, newPassword: e.target.value }))
                }
                placeholder="Enter new password"
                className="w-full rounded-xl border border-[#E4E6EB] dark:border-neutral-700 bg-[#F8FAFC] dark:bg-neutral-800 px-4 pr-10 py-2.5 text-sm text-[#111827] dark:text-white placeholder-[#65676B] dark:placeholder-neutral-400 focus:border-[#0866FF] focus:bg-white dark:focus:bg-neutral-900 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#65676B] hover:text-[#111827] dark:hover:text-white"
                aria-label="Toggle password visibility"
              >
                {showNewPassword ? <EyeSlashIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#111827] dark:text-neutral-200 mb-1.5">
              Confirm New Password
            </label>
            <input
              type={showNewPassword ? "text" : "password"}
              value={resetForm.confirmPassword}
              onChange={(e) =>
                setResetForm((p) => ({ ...p, confirmPassword: e.target.value }))
              }
              placeholder="Confirm new password"
              className="w-full rounded-xl border border-[#E4E6EB] dark:border-neutral-700 bg-[#F8FAFC] dark:bg-neutral-800 px-4 py-2.5 text-sm text-[#111827] dark:text-white placeholder-[#65676B] dark:placeholder-neutral-400 focus:border-[#0866FF] focus:bg-white dark:focus:bg-neutral-900 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#0866FF] py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#0756DB] transition-colors disabled:opacity-60"
          >
            {loading ? "Saving..." : "Save New Password"}
          </button>
        </form>
      </div>
    );
  }

  if (forgotMode) {
    return (
      <div className="w-full">
        <div className="mb-5 text-center">
          <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-[#E7F3FF] dark:bg-blue-950/60 text-[#0866FF]">
            <KeyIcon className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-bold text-[#111827] dark:text-white">
            Set New Password
          </h2>
          <p className="text-xs text-[#65676B] dark:text-neutral-400 mt-1">
            Enter and confirm your new password below
          </p>
        </div>

        <form onSubmit={handleResetPassword} className="space-y-4">
          {isSupabaseConfigured ? (
            <div>
              <label className="block text-xs font-semibold text-[#111827] dark:text-[#F1F5F9] mb-1.5">
                Registered Email
              </label>
              <input
                type="email"
                value={resetForm.identifier}
                onChange={(e) =>
                  setResetForm((p) => ({ ...p, identifier: e.target.value }))
                }
                placeholder="Enter your account email"
                className="w-full rounded-xl border border-[#E4E6EB] dark:border-[#2B3B52] bg-[#F8FAFC] dark:bg-[#1A2940] px-4 py-2.5 text-sm text-[#111827] dark:text-[#F1F5F9] placeholder-[#65676B] dark:placeholder-[#8795A9] focus:border-[#0866FF] focus:bg-white dark:focus:bg-[#1E2B40] focus:outline-none"
              />
              <p className="mt-1.5 text-[11px] text-[#65676B] dark:text-[#8795A9]">
                We will send a secure password reset link to your email.
              </p>
            </div>
          ) : (
            <>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={generateStrongPassword}
                  className="text-xs font-semibold text-[#0866FF] hover:underline"
                >
                  Generate New Password →
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? "text" : "password"}
                    value={resetForm.newPassword}
                    onChange={(e) =>
                      setResetForm((p) => ({ ...p, newPassword: e.target.value }))
                    }
                    placeholder="Enter new password"
                    className="w-full rounded-xl border border-[#E4E6EB] bg-[#F8FAFC] px-4 pr-10 py-2.5 text-sm text-[#111827] placeholder-[#65676B] focus:border-[#0866FF] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#65676B] hover:text-[#111827]"
                    aria-label="Toggle password visibility"
                  >
                    {showNewPassword ? <EyeSlashIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1.5">
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? "text" : "password"}
                    value={resetForm.confirmPassword}
                    onChange={(e) =>
                      setResetForm((p) => ({ ...p, confirmPassword: e.target.value }))
                    }
                    placeholder="Confirm new password"
                    className="w-full rounded-xl border border-[#E4E6EB] bg-[#F8FAFC] px-4 pr-10 py-2.5 text-sm text-[#111827] placeholder-[#65676B] focus:border-[#0866FF] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#65676B] hover:text-[#111827]"
                    aria-label="Toggle confirm password visibility"
                  >
                    {showNewPassword ? <EyeSlashIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#0866FF] py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#0756DB] transition-colors disabled:opacity-60"
          >
            {loading
              ? "Please wait..."
              : isSupabaseConfigured
              ? "Send Password Reset Link"
              : "Save New Password"}
          </button>
        </form>

        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={() => setForgotMode(false)}
            className="text-xs font-semibold text-[#0866FF] hover:underline py-1"
          >
            ← Back to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="mb-4 sm:mb-5 text-center">
        <h2 className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9]">
          Sign in to your account
        </h2>
        <p className="text-xs text-[#65676B] dark:text-[#B6C2D2] mt-1">
          Enter your phone number or email and password
        </p>
      </div>

      <form onSubmit={handleLogin} className="space-y-4">
        {errorMsg && (
          <div className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 px-3.5 py-2.5 text-xs font-semibold text-red-600 dark:text-red-400">
            {errorMsg}
          </div>
        )}
        <div>
          <label className="block text-xs font-semibold text-[#111827] dark:text-neutral-200 mb-1.5">
            Phone Number or Email
          </label>
          <div className="relative">
            <DevicePhoneMobileIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#65676B]" />
            <input
              type="text"
              value={formData.email}
              onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
              placeholder="Enter phone number or email"
              className="w-full rounded-xl border border-[#E4E6EB] dark:border-neutral-700 bg-[#F8FAFC] dark:bg-neutral-800 py-2.5 pl-10 pr-4 text-sm text-[#111827] dark:text-white placeholder-[#65676B] dark:placeholder-neutral-400 focus:border-[#0866FF] focus:bg-white dark:focus:bg-neutral-900 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label className="block text-xs font-semibold text-[#111827] dark:text-neutral-200">
              Password
            </label>
            <button
              type="button"
              onClick={() => {
                setResetForm((p) => ({
                  ...p,
                  identifier: formData.email.includes("@") ? formData.email : p.identifier,
                }));
                setForgotMode(true);
              }}
              className="text-xs font-semibold text-[#0866FF] hover:underline py-0.5"
            >
              Forgot Password?
            </button>
          </div>
          <div className="relative">
            <LockClosedIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#65676B]" />
            <input
              type={showPassword ? "text" : "password"}
              value={formData.password}
              onChange={(e) => setFormData((p) => ({ ...p, password: e.target.value }))}
              placeholder="Enter password"
              className="w-full rounded-xl border border-[#E4E6EB] dark:border-neutral-700 bg-[#F8FAFC] dark:bg-neutral-800 py-2.5 pl-10 pr-10 text-sm text-[#111827] dark:text-white placeholder-[#65676B] dark:placeholder-neutral-400 focus:border-[#0866FF] focus:bg-white dark:focus:bg-neutral-900 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#65676B] hover:text-[#111827] dark:hover:text-white"
              aria-label="Toggle password visibility"
            >
              {showPassword ? <EyeSlashIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#475569] dark:text-[#B6C2D2] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1] text-[#0866FF] focus:ring-[#0866FF]"
            />
            Remember me on this browser
          </label>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-full bg-[#0866FF] dark:bg-[#3B82F6] py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#0756DB] dark:hover:bg-[#2563EB] transition-colors disabled:opacity-60"
        >
          {loading ? "Signing in..." : "Log In"}
        </button>
      </form>

      <div className="mt-6 pt-4 border-t border-[#F0F2F5] dark:border-neutral-800 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs">
        <button
          type="button"
          onClick={() => {
            setAuthPage("signup");
            navigate("/signup");
          }}
          className="font-semibold text-[#0866FF] hover:underline py-1"
        >
          Create new account
        </button>
        <Link
          to="/admin/login"
          className="inline-flex items-center gap-1 font-semibold text-[#111827] dark:text-neutral-300 hover:text-[#0866FF] hover:underline py-1"
        >
          <ShieldCheckIcon className="h-3.5 w-3.5" />
          Admin Login →
        </Link>
      </div>
    </div>
  );
}
