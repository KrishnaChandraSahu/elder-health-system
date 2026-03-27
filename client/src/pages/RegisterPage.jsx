import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import api from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";
import { motion } from "framer-motion";

const roles = [
  { label: "Care Manager", value: "care_manager" },
  { label: "Parent", value: "parent" },
  { label: "Child", value: "child" },
];

const RegisterPage = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "parent",
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.name || !form.email || !form.password) {
      toast.error("All fields are required");
      return;
    }

    try {
      setLoading(true);
      await api.post("/auth/register", form);
      toast.success("Registration successful. Please log in.");
      navigate("/login", { replace: true });
    } catch (error) {
      toast.error(
        error.response?.data?.message || error.message || "Registration failed",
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
      <div className="absolute top-[-10%] right-[-10%] w-96 h-96 bg-blue-400 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob"></div>
      <div className="absolute bottom-[-10%] left-[-10%] w-96 h-96 bg-emerald-400 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000"></div>

      <motion.form
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        onSubmit={handleSubmit}
        className="w-full max-w-md glass-panel p-8 z-10"
      >
        <h1 className="text-3xl font-bold text-slate-800 mb-2 font-display">
          Create Account
        </h1>
        <p className="text-sm text-slate-500 mb-8">
          Join the platform to monitor and manage health.
        </p>

        <label className="block text-sm mb-1.5 font-medium text-slate-700">
          Full Name
        </label>
        <input
          name="name"
          required
          className="w-full bg-white/50 border border-slate-200 rounded-lg px-4 py-2.5 mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
          onChange={handleChange}
          value={form.name}
        />

        <label className="block text-sm mb-1.5 font-medium text-slate-700">
          Email Address
        </label>
        <input
          name="email"
          type="email"
          required
          className="w-full bg-white/50 border border-slate-200 rounded-lg px-4 py-2.5 mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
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
          className="w-full bg-white/50 border border-slate-200 rounded-lg px-4 py-2.5 mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
          onChange={handleChange}
          value={form.password}
        />

        <label className="block text-sm mb-1.5 font-medium text-slate-700">
          Role
        </label>
        <select
          name="role"
          className="w-full bg-white/50 border border-slate-200 rounded-lg px-4 py-2.5 mb-8 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
          onChange={handleChange}
          value={form.role}
        >
          {roles.map((role) => (
            <option key={role.value} value={role.value}>
              {role.label}
            </option>
          ))}
        </select>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-medium rounded-lg py-3 shadow-lg shadow-blue-500/30 hover:shadow-blue-500/50 transform hover:-translate-y-0.5 transition-all disabled:opacity-60 disabled:transform-none"
        >
          {loading ? "Creating account..." : "Create Account"}
        </button>

        <p className="text-sm text-center text-slate-600 mt-6">
          Already have an account?{" "}
          <Link
            to="/login"
            className="text-blue-600 font-medium hover:text-blue-700 hover:underline transition-colors"
          >
            Sign In
          </Link>
        </p>
      </motion.form>
    </div>
  );
};

export default RegisterPage;
