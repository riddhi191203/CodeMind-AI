import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";

import { goToGithub } from "../components/projects/goToGithub";
import MainLayout from "../layouts/MainLayout";
import { connectGithub } from "../services/github.api";

// Where GitHub sends the browser back after connecting or installing the app.
function GitHubCallback() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const code = params.get("code");
  const state = params.get("state");
  const [error, setError] = useState("");
  // A code works once, so it must not be sent twice.
  const sent = useRef(false);

  useEffect(() => {
    if (!code || !state || sent.current) return;
    sent.current = true;
    connectGithub({ code, state })
      .then(() => {
        toast.success("GitHub connected");
        navigate("/projects", { replace: true });
      })
      .catch((err) => setError(err.response?.data?.message || "GitHub could not be connected"));
  }, [code, state, navigate]);

  const problem =
    error || (!code || !state ? "To finish, connect GitHub from here. If your organization has to approve the app first, do this after it has." : "");

  return (
    <MainLayout>
      <div className="panel mx-auto max-w-lg p-8 text-center">
        {problem ? (
          <>
            <p role="alert" className="text-sm text-slate-300">{problem}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => goToGithub("authorizeUrl")} className="btn btn-primary">Connect GitHub</button>
              <Link to="/projects" className="btn btn-secondary">Back to projects</Link>
            </div>
          </>
        ) : (
          <p role="status" className="text-sm text-slate-400">Connecting GitHub...</p>
        )}
      </div>
    </MainLayout>
  );
}

export default GitHubCallback;
