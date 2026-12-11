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

    const validationMap = {
      firstname: "First Name",
      lastname: "Last Name",
      phone: "Phone Number",
      email: "Email",
      password: "Password",
    };

    for (const key of Object.keys(validationMap)) {
      if (!formData[key] || formData[key].trim().length === 0) {
        toast.error(`${validationMap[key]} is required`);
        return;
      }
    }

    if (formData.password.length < 6) {
      toast.error("Password must be at least 6 characters");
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
      toast.success("Account created! Complete your profile.");
      navigate("/dashboard");
    } else {
      toast.error(data?.message || "Sign up failed");
    }
  }

  return (
    <div className="w-full">
      <form onSubmit={handleSignUp} className="space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              First Name
            </label>
            <input
              type="text"
              name="firstname"
              value={formData.firstname}
              onChange={handleValueOnChange}
              placeholder="First name"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Last Name
            </label>
            <input
              type="text"
              name="lastname"
              value={formData.lastname}
              onChange={handleValueOnChange}
              placeholder="Last name"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Phone Number
            </label>
            <input
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleValueOnChange}
              placeholder="Phone number"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Date of Birth
            </label>
            <input
              type="date"
              name="dob"
              value={formData.dob}
              onChange={handleValueOnChange}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Email Address
          </label>
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleValueOnChange}
            placeholder="Email address"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Gender
            </label>
            <select
              name="gender"
              value={formData.gender}
              onChange={handleValueOnChange}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="others">Others</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-neutral-200 mb-1">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                value={formData.password}
                onChange={handleValueOnChange}
                placeholder="Min 6 chars"
                className="w-full rounded-xl border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3.5 pr-10 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900 dark:hover:text-white"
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
          className="w-full rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 active:scale-[0.99] transition disabled:opacity-60"
        >
          {loading ? "Creating account..." : "Create Account"}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-slate-600">
        Already have an account?{" "}
        <button
          type="button"
          onClick={() => {
            setAuthPage("login");
            navigate("/login");
          }}
          className="font-semibold text-blue-600 hover:underline"
        >
          Sign In
        </button>
      </p>
    </div>
  );
}
