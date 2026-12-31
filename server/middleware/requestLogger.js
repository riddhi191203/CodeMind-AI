import crypto from "crypto";
import pinoHttp from "pino-http";

import logger from "../utils/logger.js";

// Reset tokens and share links are secrets that travel in the URL. Query strings
// can hold search text. Neither belongs in a log.
export const safeUrl = (url = "") =>
  url.split("?")[0].replace(/(\/(?:reset-password|shared)\/)[^/]+/i, "$1[redacted]");

export default pinoHttp({
  logger,
  genReqId: (req, res) => {
    const id = crypto.randomUUID();
    res.setHeader("X-Request-Id", id);
    return id;
  },
  // Only these fields are logged: no headers, so no tokens or cookies.
  serializers: {
    req: (req) => ({ id: req.id, method: req.method, url: safeUrl(req.url) }),
    res: (res) => ({ statusCode: res.statusCode }),
  },
  autoLogging: { ignore: (req) => req.url === "/health" },
});
