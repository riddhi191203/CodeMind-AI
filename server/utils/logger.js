import pino from "pino";

// Structured JSON logs. Set LOG_LEVEL=silent to switch them off (tests do).
const logger = pino({ level: process.env.LOG_LEVEL || "info" });

export default logger;
