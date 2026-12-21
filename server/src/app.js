import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import mongoose from "mongoose";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { env } from "./config/env.js";
import serviceRoutes from "./routes/service.routes.js";
import incidentRoutes from "./routes/incident.routes.js";
import demoRoutes from "./routes/demo.routes.js";
import { notFound } from "./middleware/notFound.middleware.js";
import { errorHandler } from "./middleware/error.middleware.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const createApp = () => {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.clientUrl,
      credentials: true,
    })
  );

  if (env.nodeEnv !== "test") {
    app.use(morgan("dev"));
  }

  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", (req, res) => {
    const dbStateMap = {
      0: "disconnected",
      1: "connected",
      2: "connecting",
      3: "disconnecting",
    };
    const dbState = mongoose.connection.readyState;

    res.status(200).json({
      success: true,
      data: {
        status: "ok",
        service: "opspulse-api",
        dbState,
        dbStatus: dbStateMap[dbState] || "unknown",
        demoSeedEnabled: env.enableDemoSeed,
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use("/api/services", serviceRoutes);
  app.use("/api/incidents", incidentRoutes);
  app.use("/api/demo", demoRoutes);

  const clientDistPath = path.resolve(__dirname, "../../../client/dist");
  if (env.nodeEnv === "production" && fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get("*", (req, res, next) => {
      if (req.originalUrl.startsWith("/api/")) {
        return next();
      }
      return res.sendFile(path.join(clientDistPath, "index.html"));
    });
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
};

const app = createApp();
export default app;
