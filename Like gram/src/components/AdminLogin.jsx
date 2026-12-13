import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ToastContainer, toast } from "react-toastify";
import { fetchLoginData, signOutUser } from "../api/loginHandler";
import { isSupabaseConfigured } from "../lib/supabase";
import {
  ShieldCheckIcon,
  LockClosedIcon,
  KeyIcon,
  EyeIcon,
  EyeSlashIcon,
  EnvelopeIcon,
} from "@heroicons/react/24/outline";

export default function AdminLogin() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showPasscode, setShowPasscode] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    passcode: "",
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.email.trim() || !formData.password) {
      toast.error("Admin email and password are required");
      return;
    }

    setLoading(true);
    const data = await fetchLoginData("POST", {
      email: formData.email,
      password: formData.password,
    });

    if (!data || !data.status) {
      setLoading(false);
      toast.error(data?.message || "Invalid credentials");
      return;
    }

    if (data.user.role !== "admin") {
      setLoading(false);
      await signOutUser();
      toast.error("Access Denied: This account is not an Administrator.");
      return;
    }

    if (isSupabaseConfigured) {
      try {
        const resp = await fetch("/api/verify-admin", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${data.token}`,
          },
          body: JSON.stringify({ passcode: formData.passcode }),
        });
        const verifyData = await resp.json().catch(() => ({}));
        if (!resp.ok || !verifyData?.ok) {
          setLoading(false);
          await signOutUser();
          toast.error(
            verifyData?.message ||
              `Server admin verification failed (HTTP ${resp.status})`
          );
          return;
        }
      } catch {
        setLoading(false);
        await signOutUser();
        toast.error("Could not reach server admin verification endpoint");
        return;
      }
    }

    setLoading(false);
    localStorage.setItem("isLoggedIn", "true");
    localStorage.setItem("auth_token", data.token);
    localStorage.setItem("user_token", JSON.stringify(data.user));
    toast.success("Signed in to Admin Console");
    navigate("/admin");
  };

  return (
    <div className="relative min-h-[100dvh] w-full bg-gradient-to-br from-[#EDF4FF] via-[#F5F9FF] to-[#DCEBFF] flex items-center justify-center p-4 overflow-x-hidden">
      <ToastContainer position="top-right" stacked limit={3} />

      <div className="w-full max-w-md rounded-2xl border border-[#DCE6F7] bg-white p-6 sm:p-8">
        <div className="flex items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="Like Gram Logo"
              className="h-11 w-11 object-contain shrink-0"
            />
            <div>
              <h1 className="text-lg font-extrabold text-[#0F172A] leading-none">
                Like <span className="text-[#0866FF]">Gram</span> Admin
              </h1>
              <p className="text-xs font-medium text-[#64748B] mt-1">
                Restricted Administrator Portal
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#E7F3FF] px-2.5 py-1 text-[11px] font-bold text-[#0866FF]">
            <ShieldCheckIcon className="h-3.5 w-3.5" />
            Secure
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
              Admin Email
            </label>
            <div className="relative">
              <EnvelopeIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                type="email"
                value={formData.email}
                onChange={(e) =>
                  setFormData((p) => ({ ...p, email: e.target.value }))
                }
                placeholder="Enter admin email"
                className="w-full rounded-xl border border-[#DCE6F7] bg-[#F8FAFC] py-2.5 pl-10 pr-4 text-sm text-[#0F172A] placeholder-[#64748B] focus:border-[#0866FF] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
              Password
            </label>
            <div className="relative">
              <LockClosedIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                type={showPassword ? "text" : "password"}
                value={formData.password}
                onChange={(e) =>
                  setFormData((p) => ({ ...p, password: e.target.value }))
                }
                placeholder="Enter admin password"
                className="w-full rounded-xl border border-[#DCE6F7] bg-[#F8FAFC] py-2.5 pl-10 pr-10 text-sm text-[#0F172A] placeholder-[#64748B] focus:border-[#0866FF] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeSlashIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {isSupabaseConfigured && (
            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
                Admin Security Key
              </label>
              <div className="relative">
                <KeyIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  type={showPasscode ? "text" : "password"}
                  value={formData.passcode}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, passcode: e.target.value }))
                  }
                  placeholder="Enter admin security key"
                  className="w-full rounded-xl border border-[#DCE6F7] bg-[#F8FAFC] py-2.5 pl-10 pr-10 text-sm text-[#0F172A] placeholder-[#64748B] focus:border-[#0866FF] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
                  aria-label="Toggle security key visibility"
                >
                  {showPasscode ? <EyeSlashIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#0866FF] py-3 text-sm font-bold text-white hover:bg-[#0756DB] transition disabled:opacity-60"
          >
            {loading ? "Verifying..." : "Sign In to Admin Panel"}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-[#E2E8F0] text-center">
          <Link
            to="/login"
            className="text-xs font-semibold text-[#0866FF] hover:underline"
          >
            ← Back to User Login
          </Link>
        </div>
      </div>
    </div>
  );
}
