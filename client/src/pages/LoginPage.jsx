import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import api from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";
import { motion } from "framer-motion";

const LoginPage = () => {
  const navigate = useNavigate();
  const { login, isAuthenticated } = useAuth();
  const [form, setForm] = useState({ email: "", password: "" });
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email || !form.password) {
      toast.error("All fields are required");
      return;
    }

    try {
      setLoading(true);
      const { data } = await api.post("/auth/login", form);

      if (!data?.token || !data?.user) {
        throw new Error("Invalid response from server");
      }

      login(data.token, data.user);
      toast.success("Login successful");
      navigate("/", { replace: true });
    } catch (error) {
      toast.error(
        error.response?.data?.message || error.message || "Login failed",
      );
    } finally {
      setLoading(false);
    }
  };

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 gradient-bg relative overflow-hidden">
      <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-blue-400 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob"></div>
      <div className="absolute top-[-10%] right-[-10%] w-96 h-96 bg-indigo-400 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000"></div>
      <div className="absolute bottom-[-20%] left-[20%] w-96 h-96 bg-emerald-400 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-4000"></div>

      <motion.form
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        onSubmit={handleSubmit}
        className="w-full max-w-md glass-panel p-8 z-10"
      >
        <h1 className="text-3xl font-bold text-slate-800 mb-2 font-display">
          Welcome Back
        </h1>
        <p className="text-sm text-slate-500 mb-8">
          Sign in to access your dashboard.
        </p>

        <label className="block text-sm mb-1.5 font-medium text-slate-700">
          Email Address
        </label>
        <input
          name="email"
          type="email"
          required
          className="w-full bg-white/50 border border-slate-200 rounded-lg px-4 py-2.5 mb-5 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
          onChange={handleChange}
          value={form.email}
        />

        <label className="block text-sm mb-1.5 font-medium text-slate-700">
          Password
        </label>
        <input
          name="password"
          type="password"
          required
          className="w-full bg-white/50 border border-slate-200 rounded-lg px-4 py-2.5 mb-8 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
          onChange={handleChange}
          value={form.password}
        />

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-medium rounded-lg py-3 shadow-lg shadow-blue-500/30 hover:shadow-blue-500/50 transform hover:-translate-y-0.5 transition-all disabled:opacity-60 disabled:transform-none"
        >
          {loading ? "Signing in..." : "Sign In"}
        </button>

        <p className="text-sm text-center text-slate-600 mt-6">
          Do not have an account?{" "}
          <Link
            to="/register"
            className="text-blue-600 font-medium hover:text-blue-700 hover:underline transition-colors"
          >
            Create one
          </Link>
        </p>
      </motion.form>
    </div>
  );
};

export default LoginPage;
