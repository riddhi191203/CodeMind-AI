import { useContext, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import api from "../api/api";
import ErrorState from "../components/ui/ErrorState";
import PasswordInput from "../components/ui/PasswordInput";
import { AuthContext } from "../context/auth-context";
import AuthLayout from "../layouts/AuthLayout";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useContext(AuthContext);

  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      setLoading(true);
      setError("");
      const { data } = await api.post("/api/auth/login", { email, password });
      login(data.user, data.token);
      // Return to the page that sent the visitor here.
      navigate(location.state?.from?.pathname || "/dashboard", { replace: true });
    } catch (error) {
      setError(error.response?.data?.message || "Could not sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to your CodeMind workspace.">
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Email</span>
          <input type="email" name="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" className="field" />
        </label>

        <PasswordInput label="Password" name="password" autoComplete="current-password" value={password} onChange={setPassword} />

        <div className="text-right">
          <Link to="/forgot-password" className="text-sm font-medium text-accent hover:underline">Forgot password?</Link>
        </div>

        {error && <ErrorState>{error}</ErrorState>}

        <button type="submit" disabled={loading} className="btn btn-primary w-full">
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        No account? <Link to="/register" className="font-semibold text-accent">Create one</Link>
      </p>
    </AuthLayout>
  );
}

export default Login;
