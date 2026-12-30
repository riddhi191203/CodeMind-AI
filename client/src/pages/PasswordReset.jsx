import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";

import api from "../api/api";
import PasswordInput from "../components/ui/PasswordInput";
import AuthLayout from "../layouts/AuthLayout";
import { isStrongPassword } from "../utils/password";

const backToLogin = (
  <p className="mt-6 text-center text-sm">
    <Link to="/login" className="font-semibold text-violet-300">Back to sign in</Link>
  </p>
);

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event) => {
    event.preventDefault();

    try {
      setLoading(true);
      const { data } = await api.post("/api/auth/forgot-password", { email });
      toast.success(data.message, { duration: 6000 });
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not send the reset link");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Forgot your password?" subtitle="We'll email you a link that works for 15 minutes.">
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-slate-300">Email</span>
          <input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" className="field" />
        </label>
        <button type="submit" disabled={loading} className="btn btn-primary w-full">
          {loading ? "Sending..." : "Send reset link"}
        </button>
      </form>
      {backToLogin}
    </AuthLayout>
  );
}

function ResetPassword() {
  const navigate = useNavigate();
  const { token } = useParams();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (password !== confirm) return toast.error("Passwords do not match");

    try {
      setLoading(true);
      await api.put(`/api/auth/reset-password/${token}`, { password });
      toast.success("Password reset. Sign in with your new password.");
      navigate("/login");
    } catch (error) {
      toast.error(error.response?.data?.message || "Reset failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Set a new password" subtitle="This signs you out on all devices.">
      <form onSubmit={submit} className="space-y-4">
        <PasswordInput label="New password" autoComplete="new-password" value={password} onChange={setPassword} showRules />
        <PasswordInput label="Confirm password" autoComplete="new-password" value={confirm} onChange={setConfirm} />
        <button type="submit" disabled={loading || !isStrongPassword(password)} className="btn btn-primary w-full">
          {loading ? "Updating..." : "Reset password"}
        </button>
      </form>
      {backToLogin}
    </AuthLayout>
  );
}

export { ForgotPassword, ResetPassword };
