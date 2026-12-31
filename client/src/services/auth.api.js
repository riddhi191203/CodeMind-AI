import api from "../api/api";

export const getProfile = () => api.get("/api/auth/profile");
export const verifyEmail = (token) => api.post("/api/auth/verify-email", { token });
export const resendVerification = () => api.post("/api/auth/resend-verification");
export const getUsage = () => api.get("/api/auth/usage");
