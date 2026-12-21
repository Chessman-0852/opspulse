import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";
import { createApp } from "./app.js";

const startServer = async () => {
  await connectDB();

  const app = createApp();
  app.listen(env.port, () => {
    console.log(
      `OpsPulse API listening on http://localhost:${env.port} (${env.nodeEnv})`
    );
  });
};

startServer();
