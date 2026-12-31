// Sends over Brevo's HTTPS API (Render's free tier blocks SMTP ports).
export const isEmailConfigured = () =>
  Boolean(process.env.BREVO_API_KEY && process.env.EMAIL_FROM && process.env.CLIENT_URL);

const clientLink = (path) => `${process.env.CLIENT_URL.replace(/\/+$/, "")}${path}`;

const send = async ({ to, subject, textContent }) => {
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": process.env.BREVO_API_KEY,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: { name: "CodeMind AI", email: process.env.EMAIL_FROM },
      to: [{ email: to }],
      subject,
      textContent,
    }),
  });

  if (!response.ok) {
    throw new Error(`Brevo ${response.status}: ${await response.text()}`);
  }
};

export const sendPasswordResetEmail = ({ to, name, token }) =>
  send({
    to,
    subject: "Reset your CodeMind AI password",
    textContent: `Hi ${name},\n\nReset your password using this link (valid for 15 minutes):\n${clientLink(`/reset-password/${token}`)}\n\nIf you didn't ask for this, you can ignore this email.`,
  });

export const sendVerificationEmail = ({ to, name, token }) =>
  send({
    to,
    subject: "Confirm your email for CodeMind AI",
    textContent: `Hi ${name},\n\nConfirm your email address using this link (valid for 24 hours):\n${clientLink(`/verify-email/${token}`)}\n\nIf you didn't create this account, you can ignore this email.`,
  });
