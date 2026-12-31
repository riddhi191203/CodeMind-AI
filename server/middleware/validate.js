export const reject = (res, message) => res.status(400).json({ success: false, message });

// Checks the request body against a schema before the controller sees it.
const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) return reject(res, result.error.issues[0].message);
  next();
};

export default validate;
