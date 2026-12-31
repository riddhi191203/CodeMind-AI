import "dotenv/config";

import app from "./app.js";
import connectDB from "./config/db.js";
import logger from "./utils/logger.js";
import { startWorker } from "./modules/jobs/queue.js";

// Don't accept requests until the database can serve them.
await connectDB();
// Picks up jobs left over from before a restart.
startWorker();

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  logger.info({ port: PORT }, "Server running");
});
