import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";

import api from "../api/api";
import ErrorState from "../components/ui/ErrorState";
import PasswordInput from "../components/ui/PasswordInput";
import AuthLayout from "../layouts/AuthLayout";
import { isStrongPassword } from "../utils/password";

const backToLogin = (
  <p className="mt-6 text-center text-sm">
    <Link to="/login" className="font-semibold text-accent">Back to sign in</Link>
  </p>
);

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setSent("");
    setError("");

    try {
      setLoading(true);
      const { data } = await api.post("/api/auth/forgot-password", { email });
      setSent(data.message);
    } catch (error) {
      setError(error.response?.data?.message || "Could not send the reset link. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Forgot your password?" subtitle="We'll email you a link that works for 15 minutes.">
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Email</span>
          <input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" className="field" />
        </label>
        {error && <ErrorState>{error}</ErrorState>}
        {sent && <p role="status" className="rounded-lg border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">{sent}</p>}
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
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    if (password !== confirm) return setError("The passwords do not match.");
    setError("");

    try {
      setLoading(true);
      await api.put(`/api/auth/reset-password/${token}`, { password });
      toast.success("Password reset. Sign in with your new password.");
      navigate("/login");
    } catch (error) {
      setError(error.response?.data?.message || "Could not reset the password. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Set a new password" subtitle="This signs you out on all devices.">
      <form onSubmit={submit} className="space-y-4">
        <PasswordInput label="New password" autoComplete="new-password" value={password} onChange={setPassword} showRules />
        <PasswordInput label="Confirm password" autoComplete="new-password" value={confirm} onChange={setConfirm} />
        {error && <ErrorState>{error}</ErrorState>}
        <button type="submit" disabled={loading || !isStrongPassword(password)} className="btn btn-primary w-full">
          {loading ? "Updating..." : "Reset password"}
        </button>
      </form>
      {backToLogin}
    </AuthLayout>
  );
}

export { ForgotPassword, ResetPassword };
