import jwt from "jsonwebtoken";

import User from "../models/User.js";
import { isVerified } from "../utils/verification.js";

const unauthorized = (res) => res.status(401).json({ message: "Unauthorized" });

const protect = async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || "").split(" ");
  if (scheme !== "Bearer" || !token) return unauthorized(res);

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    return unauthorized(res);
  }

  // A password change or account deletion ends every session issued before it.
  const user = await User.findById(decoded.id).select("tokenVersion emailVerified").lean();
  if (!user || (user.tokenVersion || 0) !== (decoded.tv || 0)) return unauthorized(res);

  req.user = { id: decoded.id, verified: isVerified(user) };
  next();
};

export default protect;
