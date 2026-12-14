import { useContext, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AuthContext } from "../Login";
import { toast } from "react-toastify";
import {
  registerEmailCall,
  verifyEmailTokenCall,
  sendPhoneOtpCall,
  completeRegistrationCall,
  fetchSignUpData,
} from "../../api/loginHandler";
import { isSupabaseConfigured } from "../../lib/supabase";
import {
  EnvelopeIcon,
  CheckCircleIcon,
  LockClosedIcon,
  DevicePhoneMobileIcon,
  EyeIcon,
  EyeSlashIcon,
  ArrowPathIcon,
  ExclamationTriangleIcon,
} from "@heroicons/react/24/outline";

function evaluatePassword(pw) {
  const checks = {
    length: pw.length >= 8,
    upper: /[A-Z]/.test(pw),
    lower: /[a-z]/.test(pw),
    number: /[0-9]/.test(pw),
    symbol: /[^A-Za-z0-9]/.test(pw),
  };
  const score = Object.values(checks).filter(Boolean).length;
  return { checks, score, valid: score === 5 };
}

export default function AuthSignUp() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [, setAuthPage] = useContext(AuthContext);

  const urlToken = searchParams.get("token") || "";

  // step: 1 (email) | 1.5 (check inbox) | 2 (verifying) | 2.5 (expired) | 3 (password) | 4 (phone & profile) | 5 (success)
  const [step, setStep] = useState(urlToken ? 2 : 1);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [smsRequired, setSmsRequired] = useState(false);
  const [otpSent, setOtpSent] = useState(false);

  const [formData, setFormData] = useState({
    email: "",
    password: "",
    confirmPassword: "",
    firstname: "",
    lastname: "",
    phone: "",
    otp: "",
    dob: "",
    gender: "male",
  });

  const pwEval = useMemo(() => evaluatePassword(formData.password), [formData.password]);

  useEffect(() => {
    if (!urlToken) return;
    let active = true;
    setStep(2);
    setErrorMsg("");
    verifyEmailTokenCall(urlToken).then((res) => {
      if (!active) return;
      if (res?.status && res.email) {
        setFormData((p) => ({ ...p, email: res.email }));
        setStep(3);
        toast.success("Email verified! Now create a strong password.");
      } else {
        if (res?.email) setFormData((p) => ({ ...p, email: res.email }));
        setErrorMsg(res?.message || "Invalid or expired verification link.");
        setStep(2.5);
      }
    });
    return () => {
      active = false;
    };
  }, [urlToken]);

  const handleRequestVerification = async (e) => {
    if (e) e.preventDefault();
    if (loading) return;
    setErrorMsg("");

    const email = formData.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      const msg = "Please enter a valid email address.";
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    if (!isSupabaseConfigured) {
      setStep(3);
      return;
    }

    setLoading(true);
    const res = await registerEmailCall(email);
    setLoading(false);

    if (res?.status) {
      setStep(1.5);
      toast.success("Verification link sent! Check your inbox.");
    } else {
      setErrorMsg(res?.message || "Could not send verification email.");
      toast.error(res?.message || "Could not send verification email.");
    }
  };

  const handlePasswordNext = (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!pwEval.valid) {
      const msg = "Use 8+ chars with uppercase, lowercase, number, and symbol.";
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      const msg = "Passwords do not match.";
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }
    setStep(4);
  };

  const handleSendPhoneOtp = async () => {
    if (loading) return;
    const digits = formData.phone.replace(/\D/g, "");
    if (digits.length < 6) {
      toast.error("Enter a valid phone number first.");
      return;
    }
    setLoading(true);
    const res = await sendPhoneOtpCall(formData.phone.trim());
    setLoading(false);
    if (res?.status) {
      if (res.smsConfigured) {
        setSmsRequired(true);
        setOtpSent(true);
        toast.success("Verification OTP sent via SMS!");
      } else {
        setSmsRequired(false);
        toast.info("Phone number validated (SMS OTP optional).");
      }
    } else {
      toast.error(res?.message || "Could not send SMS OTP.");
    }
  };

  const handleCompleteAccount = async (e) => {
    e.preventDefault();
    if (loading) return;
    setErrorMsg("");

    if (!formData.firstname.trim()) {
      setErrorMsg("First name is required.");
      return;
    }
    const digits = formData.phone.replace(/\D/g, "");
    if (digits.length < 6) {
      setErrorMsg("Please enter a valid phone number.");
      return;
    }
    if (smsRequired && !formData.otp.trim()) {
      setErrorMsg("Please enter the SMS OTP sent to your phone.");
      return;
    }

    setLoading(true);
    const res = isSupabaseConfigured
      ? await completeRegistrationCall({
          first_name: formData.firstname.trim(),
          last_name: formData.lastname.trim(),
          phone: formData.phone.trim(),
          otp: formData.otp.trim(),
          dob: formData.dob,
          gender: formData.gender,
          password: formData.password,
        })
      : await fetchSignUpData({
          first_name: formData.firstname.trim(),
          last_name: formData.lastname.trim(),
          phone: formData.phone.trim(),
          dob: formData.dob,
          gender: formData.gender,
          email: formData.email.trim(),
          password: formData.password,
        });
    setLoading(false);

    if (res?.status) {
      if (!isSupabaseConfigured) {
        localStorage.setItem("isLoggedIn", "true");
        localStorage.setItem("auth_token", res.token);
        localStorage.setItem("user_token", JSON.stringify(res.user));
      }
      setStep(5);
      toast.success("Account created! Redirecting to LikeGram...");
      setTimeout(() => navigate("/dashboard"), 1400);
    } else {
      setErrorMsg(res?.message || "Could not create account.");
      toast.error(res?.message || "Could not create account.");
    }
  };

  const inputCls =
    "w-full rounded-xl border border-[#CBD5E1] dark:border-[#2B3B52] bg-[#F8FAFC] dark:bg-[#1A2940] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F1F5F9] placeholder-[#64748B] dark:placeholder-[#8795A9] focus:border-[#0866FF] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-[#1E2B40] focus:outline-none";

  // Step 5: Account Successfully Created
  if (step === 5) {
    return (
      <div className="w-full py-4 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#059669] dark:text-emerald-400">
          <CheckCircleIcon className="h-8 w-8" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
            Account Successfully Created!
          </h2>
          <p className="mt-1 text-xs text-[#64748B] dark:text-[#B6C2D2]">
            Welcome to LikeGram, {formData.firstname}. Taking you to your Home Feed...
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate("/dashboard")}
          className="w-full rounded-full bg-[#0866FF] dark:bg-[#3B82F6] py-3 text-sm font-bold text-white hover:bg-[#0756DB] dark:hover:bg-[#2563EB] transition"
        >
          Go to Home Feed →
        </button>
      </div>
    );
  }

  // Step 2: Verifying Email Token
  if (step === 2) {
    return (
      <div className="w-full py-8 text-center space-y-3">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-[3px] border-[#0866FF] border-t-transparent" />
        <h2 className="text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
          Verifying your email link...
        </h2>
        <p className="text-xs text-[#64748B] dark:text-[#8795A9]">
          Please wait a moment while we validate your token.
        </p>
      </div>
    );
  }

  // Step 2.5: Expired / Invalid Token with Resend
  if (step === 2.5) {
    return (
      <div className="w-full space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF2F2] dark:bg-red-950/40 text-[#DC2626] dark:text-red-400">
          <ExclamationTriangleIcon className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Verification Link Expired or Invalid
          </h2>
          <p className="mt-1 text-xs text-[#64748B] dark:text-[#B6C2D2]">{errorMsg}</p>
        </div>
        <form onSubmit={handleRequestVerification} className="space-y-3 text-left">
          <input
            type="email"
            value={formData.email}
            onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
            placeholder="Enter your email address"
            className={inputCls}
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#0866FF] dark:bg-[#3B82F6] py-2.5 text-sm font-semibold text-white hover:bg-[#0756DB] disabled:opacity-60 transition"
          >
            {loading ? "Sending..." : "Request New Verification Email"}
          </button>
        </form>
      </div>
    );
  }

  // Step 1.5: Check Your Inbox
  if (step === 1.5) {
    return (
      <div className="w-full space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#E7F3FF] dark:bg-[#1E2B40] text-[#0866FF] dark:text-[#3B82F6]">
          <EnvelopeIcon className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
            Check your email
          </h2>
          <p className="mt-1 text-xs text-[#64748B] dark:text-[#B6C2D2] leading-relaxed">
            We sent a verification link to <strong>{formData.email}</strong>. Click the link in your
            inbox to create your password and finish registration.
          </p>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => handleRequestVerification()}
          className="inline-flex items-center justify-center gap-1.5 w-full rounded-full border border-[#DCE6F7] dark:border-[#2B3B52] bg-[#F8FAFC] dark:bg-[#1E2B40] py-2.5 text-xs font-bold text-[#0866FF] dark:text-[#3B82F6] hover:bg-[#E7F3FF] transition disabled:opacity-50"
        >
          <ArrowPathIcon className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          {loading ? "Resending..." : "Resend Verification Email"}
        </button>
        <button
          type="button"
          onClick={() => setStep(1)}
          className="text-xs font-semibold text-[#64748B] dark:text-[#8795A9] hover:underline"
        >
          ← Use a different email
        </button>
      </div>
    );
  }

  // Step Progress Indicator (Steps 1 -> 3 -> 4)
  const activeStepNumber = step === 1 ? 1 : step === 3 ? 2 : 3;

  return (
    <div className="w-full">
      <div className="mb-4 text-center">
        <div className="mb-2 flex items-center justify-center gap-1.5">
          {[1, 2, 3].map((n) => (
            <span
              key={n}
              className={`h-1.5 rounded-full transition-all ${
                n <= activeStepNumber
                  ? "w-7 bg-[#0866FF] dark:bg-[#3B82F6]"
                  : "w-3 bg-[#DCE6F7] dark:bg-[#2B3B52]"
              }`}
            />
          ))}
        </div>
        <h2 className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9]">
          {step === 1
            ? "Register with Email"
            : step === 3
            ? "Create a Strong Password"
            : "Phone Number & Profile"}
        </h2>
        <p className="text-xs text-[#65676B] dark:text-[#B6C2D2] mt-1">
          {step === 1
            ? "Step 1 of 3 — Verify your email address first"
            : step === 3
            ? `Verified: ${formData.email}`
            : "Step 3 of 3 — Add your phone number and name"}
        </p>
      </div>

      {errorMsg && (
        <div className="mb-3 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 px-3.5 py-2.5 text-xs font-semibold text-red-600 dark:text-red-400">
          {errorMsg}
        </div>
      )}

      {step === 1 && (
        <form onSubmit={handleRequestVerification} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-[#111827] dark:text-[#F1F5F9] mb-1">
              Email Address <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <EnvelopeIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#65676B] dark:text-[#8795A9]" />
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
                placeholder="you@example.com"
                className={`${inputCls} pl-10`}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#0866FF] dark:bg-[#3B82F6] py-3 text-sm font-semibold text-white hover:bg-[#0756DB] dark:hover:bg-[#2563EB] transition disabled:opacity-60"
          >
            {loading ? "Sending verification link..." : "Continue with Email →"}
          </button>
        </form>
      )}

      {step === 3 && (
        <form onSubmit={handlePasswordNext} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-[#111827] dark:text-[#F1F5F9] mb-1">
              Password <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <LockClosedIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#65676B] dark:text-[#8795A9]" />
              <input
                type={showPassword ? "text" : "password"}
                value={formData.password}
                onChange={(e) => setFormData((p) => ({ ...p, password: e.target.value }))}
                placeholder="Create a strong password"
                className={`${inputCls} pl-10 pr-10`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] dark:text-[#8795A9]"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeSlashIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
              </button>
            </div>
            <div className="mt-2 grid grid-cols-5 gap-1">
              {[1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className={`h-1.5 rounded-full ${
                    i <= pwEval.score
                      ? pwEval.score >= 5
                        ? "bg-[#10B981]"
                        : pwEval.score >= 3
                        ? "bg-[#F59E0B]"
                        : "bg-[#EF4444]"
                      : "bg-[#E2E8F0] dark:bg-[#2B3B52]"
                  }`}
                />
              ))}
            </div>
            <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#8795A9]">
              Min 8 chars with A-Z, a-z, 0-9, and a symbol (!@#$)
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#111827] dark:text-[#F1F5F9] mb-1">
              Confirm Password <span className="text-red-500">*</span>
            </label>
            <input
              type={showPassword ? "text" : "password"}
              value={formData.confirmPassword}
              onChange={(e) => setFormData((p) => ({ ...p, confirmPassword: e.target.value }))}
              placeholder="Confirm your password"
              className={inputCls}
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-full bg-[#0866FF] dark:bg-[#3B82F6] py-3 text-sm font-semibold text-white hover:bg-[#0756DB] dark:hover:bg-[#2563EB] transition"
          >
            Continue to Phone &amp; Profile →
          </button>
        </form>
      )}

      {step === 4 && (
        <form onSubmit={handleCompleteAccount} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#111827] dark:text-[#F1F5F9] mb-1">
                First Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.firstname}
                onChange={(e) => setFormData((p) => ({ ...p, firstname: e.target.value }))}
                placeholder="First name"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111827] dark:text-[#F1F5F9] mb-1">
                Last Name
              </label>
              <input
                type="text"
                value={formData.lastname}
                onChange={(e) => setFormData((p) => ({ ...p, lastname: e.target.value }))}
                placeholder="Last name"
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#111827] dark:text-[#F1F5F9] mb-1">
              Phone Number <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <DevicePhoneMobileIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-[#8795A9]" />
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="+91 9876543210"
                  className={`${inputCls} pl-9`}
                />
              </div>
              {isSupabaseConfigured && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleSendPhoneOtp}
                  className="shrink-0 rounded-xl border border-[#DCE6F7] dark:border-[#2B3B52] bg-[#E7F3FF] dark:bg-[#1E2B40] px-3 text-xs font-bold text-[#0866FF] dark:text-[#3B82F6] hover:bg-[#DBEAFE] transition disabled:opacity-50"
                >
                  {otpSent ? "Resend OTP" : "Verify OTP"}
                </button>
              )}
            </div>
          </div>

          {smsRequired && (
            <div>
              <label className="block text-xs font-semibold text-[#111827] dark:text-[#F1F5F9] mb-1">
                SMS Verification Code <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.otp}
                onChange={(e) => setFormData((p) => ({ ...p, otp: e.target.value }))}
                placeholder="6-digit OTP"
                className={inputCls}
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#111827] dark:text-[#F1F5F9] mb-1">
                Date of Birth
              </label>
              <input
                type="date"
                value={formData.dob}
                onChange={(e) => setFormData((p) => ({ ...p, dob: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111827] dark:text-[#F1F5F9] mb-1">
                Gender
              </label>
              <select
                value={formData.gender}
                onChange={(e) => setFormData((p) => ({ ...p, gender: e.target.value }))}
                className={inputCls}
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="others">Others</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#0866FF] dark:bg-[#3B82F6] py-3 text-sm font-semibold text-white hover:bg-[#0756DB] dark:hover:bg-[#2563EB] transition disabled:opacity-60"
          >
            {loading ? "Creating account..." : "Create Account & Sign In"}
          </button>
        </form>
      )}

      <p className="mt-4 pt-3 border-t border-[#F0F2F5] dark:border-[#2B3B52] text-center text-xs text-[#475569] dark:text-[#B6C2D2]">
        Already have an account?{" "}
        <button
          type="button"
          onClick={() => {
            setAuthPage("login");
            navigate("/login");
          }}
          className="font-semibold text-[#0866FF] dark:text-[#3B82F6] hover:underline"
        >
          Sign In
        </button>
      </p>
    </div>
  );
}
