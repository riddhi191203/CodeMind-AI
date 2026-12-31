// Tells the user whether waiting will help, without leaking provider details.
export const sendAiError = (req, res, error, fallback) => {
  req.log.error({ err: error }, "AI request failed");

  const [status, message] =
    error.status === 429
      ? [429, "The AI service is busy right now. Please try again in a minute."]
      : error.name === "APIConnectionTimeoutError"
        ? [504, "The AI service took too long to reply. Please try again."]
        : [502, fallback];

  res.status(status).json({ success: false, message });
};
