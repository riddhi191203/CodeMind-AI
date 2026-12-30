// Keep in step with server/utils/password.js, which is what actually enforces it.
export const passwordRules = [
  ["At least 8 characters", (value) => value.length >= 8],
  ["One uppercase letter", (value) => /[A-Z]/.test(value)],
  ["One lowercase letter", (value) => /[a-z]/.test(value)],
  ["One number", (value) => /\d/.test(value)],
  ["One symbol", (value) => /[^A-Za-z0-9]/.test(value)],
];

export const isStrongPassword = (value) => passwordRules.every(([, test]) => test(value));
