import { apiRequest } from "./client.js";

export const seedDemoTopology = () =>
  apiRequest("/api/demo/seed", {
    method: "POST",
  });
