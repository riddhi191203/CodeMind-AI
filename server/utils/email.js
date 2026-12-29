// Sends over Brevo's HTTPS API (Render's free tier blocks SMTP ports).
export const isEmailConfigured = () =>
  Boolean(process.env.BREVO_API_KEY && process.env.EMAIL_FROM && process.env.CLIENT_URL);

export const sendPasswordResetEmail = async ({ to, name, token }) => {
  const clientUrl = process.env.CLIENT_URL.replace(/\/+$/, "");
  const link = `${clientUrl}/reset-password/${token}`;

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": process.env.BREVO_API_KEY,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: { name: "CodeMind AI", email: process.env.EMAIL_FROM },
      to: [{ email: to }],
      subject: "Reset your CodeMind AI password",
      textContent: `Hi ${name},\n\nReset your password using this link (valid for 15 minutes):\n${link}\n\nIf you didn't ask for this, you can ignore this email.`,
    }),
  });

  if (!response.ok) {
    throw new Error(`Brevo ${response.status}: ${await response.text()}`);
  }
};
