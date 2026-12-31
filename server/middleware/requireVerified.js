// Guards what spends shared quota or storage. Must run after `protect`.
const requireVerified = (req, res, next) => {
  if (req.user.verified) return next();

  res.status(403).json({
    success: false,
    code: "EMAIL_UNVERIFIED",
    message: "Confirm your email address to use this. Check your inbox for the link.",
  });
};

export default requireVerified;
