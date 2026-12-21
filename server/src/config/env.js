import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const serverEnvPath = path.resolve(__dirname, "../../.env");
const rootEnvPath = path.resolve(__dirname, "../../../.env");

if (fs.existsSync(serverEnvPath)) {
  dotenv.config({ path: serverEnvPath });
} else if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
} else {
  dotenv.config();
}

export const isDemoSeedEnabled = () => {
  const flag = (process.env.ENABLE_DEMO_SEED || "").trim().toLowerCase();
  if (flag === "true") return true;
  if (flag === "false") return false;
  return (process.env.NODE_ENV || "development") !== "production";
};

export const env = {
  get port() {
    return Number(process.env.PORT) || 5000;
  },
  get nodeEnv() {
    return process.env.NODE_ENV || "development";
  },
  get mongoUri() {
    return process.env.MONGO_URI || "";
  },
  get clientUrl() {
    return process.env.CLIENT_URL || "http://localhost:5173";
  },
  get enableDemoSeed() {
    return isDemoSeedEnabled();
  },
};
