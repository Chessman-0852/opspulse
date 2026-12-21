import { describe, it, expect, afterEach } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";

const app = createApp();

describe("Health & Error Envelope", () => {
  const originalEnableDemo = process.env.ENABLE_DEMO_SEED;
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    if (originalEnableDemo === undefined) {
      delete process.env.ENABLE_DEMO_SEED;
    } else {
      process.env.ENABLE_DEMO_SEED = originalEnableDemo;
    }
    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }
  });

  it("GET /api/health returns 200 with standard success envelope and demoSeedEnabled", async () => {
    delete process.env.ENABLE_DEMO_SEED;
    process.env.NODE_ENV = "test";

    const res = await request(app).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      status: "ok",
      service: "opspulse-api",
      demoSeedEnabled: true,
    });
    expect(typeof res.body.data.dbState).toBe("number");
  });

  it("GET /api/health reports demoSeedEnabled: false in production or when disabled", async () => {
    process.env.ENABLE_DEMO_SEED = "false";
    const disabledRes = await request(app).get("/api/health");
    expect(disabledRes.status).toBe(200);
    expect(disabledRes.body.data.demoSeedEnabled).toBe(false);

    delete process.env.ENABLE_DEMO_SEED;
    process.env.NODE_ENV = "production";
    const prodRes = await request(app).get("/api/health");
    expect(prodRes.status).toBe(200);
    expect(prodRes.body.data.demoSeedEnabled).toBe(false);
  });

  it("GET /api/does-not-exist returns 404 with ROUTE_NOT_FOUND JSON error", async () => {
    const res = await request(app).get("/api/does-not-exist");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: "ROUTE_NOT_FOUND",
        message: "Route GET /api/does-not-exist not found",
        details: [],
      },
    });
  });

  it("Malformed JSON payload returns 400 with INVALID_JSON JSON error", async () => {
    const res = await request(app)
      .post("/api/health")
      .set("Content-Type", "application/json")
      .send('{"invalidJson": ');

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("INVALID_JSON");
    expect(res.headers["content-type"]).toMatch(/application\/json/);
  });
});
