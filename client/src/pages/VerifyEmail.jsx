import { useContext, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { AuthContext } from "../context/auth-context";
import AuthLayout from "../layouts/AuthLayout";
import { verifyEmail } from "../services/auth.api";

// Confirming takes a click, so mail scanners that open links don't use them up.
function VerifyEmail() {
  const { token } = useParams();
  const { user, login } = useContext(AuthContext);
  const [state, setState] = useState("idle");
  const [error, setError] = useState("");

  const confirm = async () => {
    setState("sending");
    try {
      await verifyEmail(token);
      // Clear the reminder if this browser is signed in. The server is what enforces it.
      if (user) login({ ...user, emailVerified: true }, localStorage.getItem("codemind-token"));
      setState("done");
    } catch (err) {
      setError(err.response?.data?.message || "Could not confirm your email. Please try again.");
      setState("idle");
    }
  };

  const next = user ? "/dashboard" : "/login";

  return (
    <AuthLayout title="Confirm your email" subtitle={state === "done" ? "Your email is confirmed." : "One click and you're set."}>
      {state === "done" ? (
        <Link to={next} className="btn btn-primary w-full">{user ? "Go to dashboard" : "Sign in"}</Link>
      ) : (
        <>
          <button type="button" onClick={confirm} disabled={state === "sending"} className="btn btn-primary w-full">
            {state === "sending" ? "Confirming..." : "Confirm my email"}
          </button>
          {error && (
            <p role="alert" className="mt-4 text-sm text-rose-300">
              {error} <Link to={next} className="font-semibold text-violet-300">Sign in to send a new one.</Link>
            </p>
          )}
        </>
      )}
    </AuthLayout>
  );
}

export default VerifyEmail;
