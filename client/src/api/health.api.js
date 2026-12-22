import { apiRequest } from "./client.js";

export const getHealth = (signal) =>
  apiRequest("/api/health", { signal });
