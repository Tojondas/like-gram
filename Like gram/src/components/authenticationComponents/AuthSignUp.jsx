import { useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../Login";
import { toast } from "react-toastify";
import { fetchSignUpData } from "../../api/loginHandler";
import { EyeIcon, EyeSlashIcon } from "@heroicons/react/24/outline";

export default function AuthSignUp() {
  const navigate = useNavigate();
  const [, setAuthPage] = useContext(AuthContext);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    firstname: "",
    lastname: "",
    phone: "",
    dob: "",
    email: "",
    gender: "male",
    password: "",
  });

  const handleValueOnChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  async function handleSignUp(e) {
    if (e) e.preventDefault();
    setErrorMsg("");

    const validationMap = {
      firstname: "First Name",
      lastname: "Last Name",
      email: "Email",
      password: "Password",
    };

    for (const key of Object.keys(validationMap)) {
      if (!formData[key] || formData[key].trim().length === 0) {
        const msg = `${validationMap[key]} is required`;
        setErrorMsg(msg);
        toast.error(msg);
        return;
      }
    }

    if (formData.password.length < 6) {
      const msg = "Password must be at least 6 characters";
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    setLoading(true);
    const data = await fetchSignUpData({
      first_name: formData.firstname.trim(),
      last_name: formData.lastname.trim(),
      phone: formData.phone.trim(),
      dob: formData.dob,
      email: formData.email.trim(),
      gender: formData.gender,
      password: formData.password,
    });
    setLoading(false);

    if (data && data.status === true) {
      localStorage.setItem("isLoggedIn", "true");
      localStorage.setItem("auth_token", data.token);
      localStorage.setItem("user_token", JSON.stringify(data.user));
      toast.success("Account created! Welcome to Like Gram.");
      navigate("/dashboard");
    } else {
      const msg = data?.message || "Sign up failed. Please check your details.";
      setErrorMsg(msg);
      toast.error(msg);
    }
  }

  return (
    <div className="w-full">
      <div className="mb-4 text-center">
        <h2 className="text-base sm:text-lg font-bold text-[#0F172A]">
          Create your account
        </h2>
        <p className="text-xs text-[#65676B] mt-1">
          Join Like Gram in seconds
        </p>
      </div>

      <form onSubmit={handleSignUp} className="space-y-3">
        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-600">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#111827] mb-1">
              First Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="firstname"
              value={formData.firstname}
              onChange={handleValueOnChange}
              placeholder="First name"
              className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#0F172A] placeholder-[#64748B] focus:border-[#0866FF] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#111827] mb-1">
              Last Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="lastname"
              value={formData.lastname}
              onChange={handleValueOnChange}
              placeholder="Last name"
              className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#0F172A] placeholder-[#64748B] focus:border-[#0866FF] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#111827] mb-1">
              Phone Number
            </label>
            <input
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleValueOnChange}
              placeholder="Phone number"
              className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#0F172A] placeholder-[#64748B] focus:border-[#0866FF] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#111827] mb-1">
              Date of Birth
            </label>
            <input
              type="date"
              name="dob"
              value={formData.dob}
              onChange={handleValueOnChange}
              className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#0866FF] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#111827] mb-1">
            Email Address <span className="text-red-500">*</span>
          </label>
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleValueOnChange}
            placeholder="Email address"
            className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#0F172A] placeholder-[#64748B] focus:border-[#0866FF] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#111827] mb-1">
              Gender
            </label>
            <select
              name="gender"
              value={formData.gender}
              onChange={handleValueOnChange}
              className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#0866FF] focus:bg-white focus:outline-none"
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="others">Others</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#111827] mb-1">
              Password <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                value={formData.password}
                onChange={handleValueOnChange}
                placeholder="Min 6 chars"
                className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 pr-10 py-2 text-sm text-[#0F172A] placeholder-[#64748B] focus:border-[#0866FF] focus:bg-white focus:outline-none"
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
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-full bg-[#0866FF] py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#0756DB] active:scale-[0.99] transition disabled:opacity-60"
        >
          {loading ? "Creating account..." : "Create Account"}
        </button>
      </form>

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
