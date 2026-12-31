import { useContext, useEffect, useState } from "react";
import { MailCheck } from "lucide-react";
import toast from "react-hot-toast";

import { AuthContext } from "../context/auth-context";
import { getProfile, resendVerification } from "../services/auth.api";

// Shown until the signed-in user has confirmed their email address.
function VerifyBanner() {
  const { user, login } = useContext(AuthContext);
  const [sending, setSending] = useState(false);
  const pending = user?.emailVerified === false;

  const refresh = () =>
    getProfile()
      .then(({ data }) => {
        login(data.user, localStorage.getItem("codemind-token"));
        return data.user.emailVerified !== false;
      })
      .catch(() => false);

  // The link may have been opened in another tab or on a phone.
  useEffect(() => {
    if (pending) refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!pending) return null;

  const resend = async () => {
    try {
      setSending(true);
      const { data } = await resendVerification();
      toast.success(data.message);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not send the link");
    } finally {
      setSending(false);
    }
  };

  const check = async () => {
    if (!(await refresh())) toast.error("Your email isn't confirmed yet");
  };

  return (
    <div role="status" className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
      <MailCheck size={18} className="shrink-0" />
      <p className="min-w-0 flex-1 basis-60">
        Confirm your email to use the AI tools, code runner and uploads. We sent a link to <b className="break-all">{user.email}</b>.
      </p>
      <button type="button" onClick={resend} disabled={sending} className="btn btn-secondary">
        {sending ? "Sending..." : "Send again"}
      </button>
      <button type="button" onClick={check} className="btn btn-secondary">I've confirmed</button>
    </div>
  );
}

export default VerifyBanner;
