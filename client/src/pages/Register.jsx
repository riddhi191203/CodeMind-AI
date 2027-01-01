import { useContext, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import api from "../api/api";
import ErrorState from "../components/ui/ErrorState";
import PasswordInput from "../components/ui/PasswordInput";
import { AuthContext } from "../context/auth-context";
import AuthLayout from "../layouts/AuthLayout";
import { isStrongPassword } from "../utils/password";

function Register() {
  const navigate = useNavigate();
  const { login } = useContext(AuthContext);

  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const mismatch = confirm !== "" && confirm !== password;

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (confirm !== password) return setError("The passwords do not match.");

    try {
      setLoading(true);
      setError("");
      const { data } = await api.post("/api/auth/register", { name, email, password });
      login(data.user, data.token);
      toast.success(data.user.emailVerified === false ? "Check your email to confirm your account" : "Your workspace is ready");
      navigate("/dashboard");
    } catch (error) {
      setError(error.response?.data?.message || "Could not create the account. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Create your account" subtitle="Start your CodeMind workspace.">
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Full name</span>
          <input name="name" required maxLength={80} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" className="field" />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Email</span>
          <input type="email" name="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" className="field" />
        </label>

        <PasswordInput label="Password" name="password" autoComplete="new-password" value={password} onChange={setPassword} showRules />

        <div>
          <PasswordInput label="Confirm password" name="confirm" autoComplete="new-password" value={confirm} onChange={setConfirm} aria-invalid={mismatch} />
          {mismatch && <p className="mt-1.5 text-xs text-danger">The passwords do not match yet.</p>}
        </div>

        {error && <ErrorState>{error}</ErrorState>}

        <button type="submit" disabled={loading || !isStrongPassword(password)} className="btn btn-primary w-full">
          {loading ? "Creating account..." : "Create account"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Already have an account? <Link to="/login" className="font-semibold text-accent">Sign in</Link>
      </p>
    </AuthLayout>
  );
}

export default Register;
