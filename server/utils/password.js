// Keep in step with client/src/utils/password.js.
const rules = [
  ["at least 8 characters", (value) => value.length >= 8],
  ["an uppercase letter", (value) => /[A-Z]/.test(value)],
  ["a lowercase letter", (value) => /[a-z]/.test(value)],
  ["a number", (value) => /\d/.test(value)],
  ["a symbol", (value) => /[^A-Za-z0-9]/.test(value)],
];

// Returns why a password is unacceptable, or null if it is fine.
export const passwordProblem = (value) => {
  if (typeof value !== "string") return "Password is required";
  // bcrypt silently ignores everything past 72 bytes.
  if (Buffer.byteLength(value) > 72) return "Password must be at most 72 characters";

  const missing = rules.filter(([, test]) => !test(value)).map(([label]) => label);
  return missing.length ? `Password needs ${missing.join(", ")}` : null;
};
