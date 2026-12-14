import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AuthContext } from "../Login";
import { toast } from "react-toastify";
import {
  registerEmailCall,
  verifyEmailOtpCall,
  verifyEmailTokenCall,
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
  ShieldCheckIcon,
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

  // step: 1 (email & phone) | 2 (6-digit OTP) | 3 (password & profile) | 4 (success) | 9 (legacy link verifying)
  const [step, setStep] = useState(urlToken ? 9 : 1);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [deliveryLabel, setDeliveryLabel] = useState("email");
  const [resendTimer, setResendTimer] = useState(0);
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const otpRefs = useRef([]);

  const [formData, setFormData] = useState({
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    firstname: "",
    lastname: "",
    dob: "",
    gender: "male",
  });

  const pwEval = useMemo(() => evaluatePassword(formData.password), [formData.password]);
  const otpCode = otpDigits.join("");

  // Countdown timer for Resend OTP
  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setTimeout(() => setResendTimer((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendTimer]);

  // Backwards-compatibility if a user opens an older /verify-email?token=... link
  useEffect(() => {
    if (!urlToken) return;
    let active = true;
    setStep(9);
    verifyEmailTokenCall(urlToken).then((res) => {
      if (!active) return;
      if (res?.status && res.email) {
        setFormData((p) => ({ ...p, email: res.email }));
        setStep(3);
        toast.success("Verified! Now create your password and profile.");
      } else {
        if (res?.email) setFormData((p) => ({ ...p, email: res.email }));
        setErrorMsg(res?.message || "Invalid or expired verification link. Request a 6-digit OTP below.");
        setStep(1);
      }
    });
    return () => {
      active = false;
    };
  }, [urlToken]);

  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    if (loading) return;
    setErrorMsg("");

    const email = formData.email.trim().toLowerCase();
    const phone = formData.phone.trim();
    const phoneDigits = phone.replace(/\D/g, "");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      const msg = "Please enter a valid email address.";
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }
    if (phoneDigits.length < 6 || phoneDigits.length > 15) {
      const msg = "Please enter a valid phone number.";
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    if (!isSupabaseConfigured) {
      setStep(3);
      return;
    }

    setLoading(true);
    const res = await registerEmailCall(email, phone);
    setLoading(false);

    if (res?.status) {
      setDeliveryLabel(res.delivery || "email");
      setOtpDigits(["", "", "", "", "", ""]);
      setResendTimer(60);
      setStep(2);
      toast.success(res.message || "6-digit OTP sent!");
      setTimeout(() => otpRefs.current[0]?.focus(), 80);
    } else {
      setErrorMsg(res?.message || "Could not send verification OTP.");
      toast.error(res?.message || "Could not send verification OTP.");
    }
  };

  const verifyOtpCode = async (codeToVerify) => {
    if (loading) return;
    setErrorMsg("");
    const cleaned = String(codeToVerify || "").replace(/\D/g, "");
    if (cleaned.length !== 6) {
      const msg = "Please enter the full 6-digit OTP.";
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    setLoading(true);
    const res = await verifyEmailOtpCall({
      email: formData.email.trim().toLowerCase(),
      otp: cleaned,
    });
    setLoading(false);

    if (res?.status) {
      setStep(3);
      toast.success("OTP verified! Set your password and profile.");
    } else {
      setErrorMsg(res?.message || "Invalid or expired 6-digit OTP.");
      toast.error(res?.message || "Invalid or expired 6-digit OTP.");
    }
  };

  const handleOtpFormSubmit = (e) => {
    e.preventDefault();
    verifyOtpCode(otpCode);
  };

  const handleOtpDigitChange = (index, rawValue) => {
    const digitsOnly = rawValue.replace(/\D/g, "");
    if (!digitsOnly) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
      return;
    }

    // Handle multi-digit paste or SMS/Email autofill into any box
    if (digitsOnly.length > 1) {
      const slice = digitsOnly.slice(0, 6).split("");
      setOtpDigits((prev) => {
        const next = [...prev];
        for (let i = 0; i < 6; i += 1) {
          next[i] = slice[i] || "";
        }
        return next;
      });
      const focusIdx = Math.min(5, slice.length - 1);
      otpRefs.current[focusIdx]?.focus();
      return;
    }

    const char = digitsOnly.slice(-1);
    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = char;
      return next;
    });
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      otpRefs.current[index + 1]?.focus();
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
    if (!pwEval.valid) {
      setErrorMsg("Password must be 8+ chars with uppercase, lowercase, number, and symbol.");
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setLoading(true);
    const res = isSupabaseConfigured
      ? await completeRegistrationCall({
          first_name: formData.firstname.trim(),
          last_name: formData.lastname.trim(),
          phone: formData.phone.trim(),
          otp: otpCode,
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
      setStep(4);
      toast.success("Account created! Redirecting to LikeGram...");
      setTimeout(() => navigate("/dashboard"), 1400);
    } else {
      setErrorMsg(res?.message || "Could not create account.");
      toast.error(res?.message || "Could not create account.");
    }
  };

  const inputCls =
    "w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder-[#64748B] focus:border-[#0866FF] focus:bg-white focus:outline-none";

  // Step 9: Legacy link check
  if (step === 9) {
    return (
      <div className="w-full py-8 text-center space-y-3">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-[3px] border-[#0866FF] border-t-transparent" />
        <h2 className="text-base font-bold text-[#0F172A]">Verifying your account...</h2>
        <p className="text-xs text-[#64748B]">Please wait a moment.</p>
      </div>
    );
  }

  // Step 4: Account Created
  if (step === 4) {
    return (
      <div className="w-full py-4 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#ECFDF5] text-[#059669]">
          <CheckCircleIcon className="h-8 w-8" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold text-[#0F172A]">
            Account Created Successfully!
          </h2>
          <p className="mt-1 text-xs text-[#64748B]">
            Welcome to LikeGram, {formData.firstname}. Taking you to your Home Feed...
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate("/dashboard")}
          className="w-full rounded-full bg-[#0866FF] py-3 text-sm font-bold text-white hover:bg-[#0756DB] transition"
        >
          Go to Home Feed →
        </button>
      </div>
    );
  }

  const activeStepNumber = step;

  return (
    <div className="w-full">
      {/* Header & Progress Bar */}
      <div className="mb-4 text-center">
        <div className="mb-2.5 flex items-center justify-center gap-1.5">
          {[1, 2, 3].map((n) => (
            <span
              key={n}
              className={`h-1.5 rounded-full transition-all ${
                n <= activeStepNumber ? "w-8 bg-[#0866FF]" : "w-3 bg-[#DCE6F7]"
              }`}
            />
          ))}
        </div>
        <h2 className="text-base sm:text-lg font-bold text-[#0F172A]">
          {step === 1
            ? "Create Account"
            : step === 2
            ? "Enter 6-Digit OTP"
            : "Set Password & Profile"}
        </h2>
        <p className="text-xs text-[#65676B] mt-1">
          {step === 1
            ? "Step 1 of 3 — Enter your email & phone to get a 6-digit OTP"
            : step === 2
            ? `Step 2 of 3 — Sent to ${
                deliveryLabel === "email+sms"
                  ? `${formData.email} & ${formData.phone}`
                  : formData.email
              }`
            : `Step 3 of 3 — Verified: ${formData.email}`}
        </p>
      </div>

      {errorMsg && (
        <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-600">
          {errorMsg}
        </div>
      )}

      {/* STEP 1: Email & Phone Input -> Send 6-Digit OTP */}
      {step === 1 && (
        <form onSubmit={handleSendOtp} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-[#111827] mb-1">
              Email Address <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <EnvelopeIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#65676B]" />
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
                placeholder="you@example.com"
                className={`${inputCls} pl-10`}
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#111827] mb-1">
              Phone Number <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <DevicePhoneMobileIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#65676B]" />
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))}
                placeholder="+91 9876543210"
                className={`${inputCls} pl-10`}
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#0866FF] py-3 text-sm font-semibold text-white hover:bg-[#0756DB] transition disabled:opacity-60"
          >
            {loading ? "Sending OTP..." : "Send 6-Digit OTP →"}
          </button>
        </form>
      )}

      {/* STEP 2: Customized 6-Box OTP Verification */}
      {step === 2 && (
        <form onSubmit={handleOtpFormSubmit} className="space-y-4">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#E7F3FF] text-[#0866FF]">
            <ShieldCheckIcon className="h-6 w-6" />
          </div>

          <div className="flex items-center justify-center gap-1.5 sm:gap-2.5">
            {otpDigits.map((digit, idx) => (
              <input
                key={idx}
                ref={(el) => {
                  otpRefs.current[idx] = el;
                }}
                type="text"
                inputMode="numeric"
                autoComplete={idx === 0 ? "one-time-code" : "off"}
                maxLength={6}
                value={digit}
                onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                aria-label={`OTP digit ${idx + 1}`}
                className={`h-12 w-10 sm:h-12 sm:w-11 rounded-xl border text-center text-lg font-extrabold transition focus:outline-none ${
                  digit
                    ? "border-[#0866FF] bg-[#EFF6FF] text-[#0866FF]"
                    : "border-[#CBD5E1] bg-[#F8FAFC] text-[#0F172A] focus:border-[#0866FF] focus:bg-white"
                }`}
              />
            ))}
          </div>

          <button
            type="submit"
            disabled={loading || otpCode.length !== 6}
            className="w-full rounded-full bg-[#0866FF] py-3 text-sm font-semibold text-white hover:bg-[#0756DB] transition disabled:opacity-50"
          >
            {loading ? "Verifying OTP..." : "Verify OTP & Continue →"}
          </button>

          <div className="flex items-center justify-between text-xs pt-1">
            <button
              type="button"
              onClick={() => {
                setErrorMsg("");
                setStep(1);
              }}
              className="font-semibold text-[#64748B] hover:text-[#0F172A] hover:underline"
            >
              ← Edit Email / Phone
            </button>

            <button
              type="button"
              disabled={loading || resendTimer > 0}
              onClick={() => handleSendOtp()}
              className="inline-flex items-center gap-1 font-bold text-[#0866FF] hover:underline disabled:text-[#94A3B8] disabled:no-underline"
            >
              <ArrowPathIcon className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              {resendTimer > 0 ? `Resend in ${resendTimer}s` : "Resend OTP"}
            </button>
          </div>
        </form>
      )}

      {/* STEP 3: Password & Profile Details */}
      {step === 3 && (
        <form onSubmit={handleCompleteAccount} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#111827] mb-1">
                First Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.firstname}
                onChange={(e) => setFormData((p) => ({ ...p, firstname: e.target.value }))}
                placeholder="First name"
                className={inputCls}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111827] mb-1">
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
            <label className="block text-xs font-semibold text-[#111827] mb-1">
              Create Password <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <LockClosedIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#65676B]" />
              <input
                type={showPassword ? "text" : "password"}
                value={formData.password}
                onChange={(e) => setFormData((p) => ({ ...p, password: e.target.value }))}
                placeholder="Create a strong password"
                className={`${inputCls} pl-10 pr-10`}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B]"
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
                      : "bg-[#E2E8F0]"
                  }`}
                />
              ))}
            </div>
            <p className="mt-1 text-[11px] text-[#64748B]">
              Min 8 chars with A-Z, a-z, 0-9, and a symbol (!@#$)
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#111827] mb-1">
              Confirm Password <span className="text-red-500">*</span>
            </label>
            <input
              type={showPassword ? "text" : "password"}
              value={formData.confirmPassword}
              onChange={(e) => setFormData((p) => ({ ...p, confirmPassword: e.target.value }))}
              placeholder="Confirm your password"
              className={inputCls}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#111827] mb-1">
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
              <label className="block text-xs font-semibold text-[#111827] mb-1">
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
            className="w-full rounded-full bg-[#0866FF] py-3 text-sm font-semibold text-white hover:bg-[#0756DB] transition disabled:opacity-60"
          >
            {loading ? "Creating account..." : "Create Account & Sign In"}
          </button>
        </form>
      )}

      <p className="mt-4 pt-3 border-t border-[#F0F2F5] text-center text-xs text-[#475569]">
        Already have an account?{" "}
        <button
          type="button"
          onClick={() => {
            setAuthPage("login");
            navigate("/login");
          }}
          className="font-semibold text-[#0866FF] hover:underline"
        >
          Sign In
        </button>
      </p>
    </div>
  );
}
