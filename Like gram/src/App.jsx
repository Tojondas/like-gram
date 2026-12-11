import { useEffect } from "react";
import Dashboard from "./components/Dashboard";
import AdminDashboard from "./components/AdminDashboard";
import AdminLogin from "./components/AdminLogin";
import Login from "./components/Login";
import { Routes, Route, Navigate } from "react-router-dom";

function App() {
  const isLoggedIn = localStorage.getItem("isLoggedIn") === "true";

  useEffect(() => {
    const saved = localStorage.getItem("likegram_theme");
    if (saved === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, []);

  return (
    <Routes>
      <Route
        path="/"
        element={
          isLoggedIn ? (
            <Navigate replace to="/dashboard" />
          ) : (
            <Navigate replace to="/login" />
          )
        }
      />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/login" element={<Login authPageProp="login" />} />
      <Route path="/signup" element={<Login authPageProp="signup" />} />
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<AdminDashboard />} />
    </Routes>
  );
}

export default App;
