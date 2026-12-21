import { describe, it, expect, beforeAll, afterEach, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import Incident from "../src/models/incident.model.js";
import { connectTestDB, clearTestDB, disconnectTestDB } from "./setup.js";

const app = createApp();
const FAKE_ID = "6766a1f9c2e4a12345678901";

const createService = async (payload) => {
  const res = await request(app).post("/api/services").send(payload);
  expect(res.status).toBe(201);
  return res.body.data;
};

describe("Incidents, Runbooks, MTTR Stats, Postmortem & Demo Seeder", () => {
  const originalEnableDemo = process.env.ENABLE_DEMO_SEED;
  const originalNodeEnv = process.env.NODE_ENV;

  beforeAll(async () => {
    await connectTestDB();
  });

  afterEach(async () => {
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
    await clearTestDB();
  });

  afterAll(async () => {
    await disconnectTestDB();
  });

  describe("Runbook Snapshotting & Checklist Lifecycle", () => {
    it("clones service runbook steps immutably and audits checklist toggles", async () => {
      const auth = await createService({
        name: "Auth Service",
        environment: "prod",
        runbookSteps: [
          { title: "Check pod CPU", commandHint: "kubectl top pods" },
          { title: "Check error logs", commandHint: "kubectl logs auth" },
        ],
      });

      const incRes = await request(app).post("/api/incidents").send({
        service: auth._id,
        title: "Auth latency spike",
        description: "Response times jumped above 1s",
        severity: "P1",
        assignee: "Samiksha",
      });
      expect(incRes.status).toBe(201);
      const incident = incRes.body.data;
      expect(incident.checklist).toHaveLength(2);
      expect(incident.checklist[0].done).toBe(false);
      expect(incident.timeline).toHaveLength(1);

      // Modify the service runbook afterward — existing incident checklist must NOT mutate.
      await request(app)
        .patch(`/api/services/${auth._id}`)
        .send({
          runbookSteps: [{ title: "Brand new step", commandHint: "echo new" }],
        });

      const refreshed = await request(app).get(`/api/incidents/${incident._id}`);
      expect(refreshed.body.data.checklist).toHaveLength(2);
      expect(refreshed.body.data.checklist[0].title).toBe("Check pod CPU");

      // A new incident gets the updated runbook step.
      const secondInc = await request(app).post("/api/incidents").send({
        service: auth._id,
        title: "Follow-up auth warning",
        description: "Second incident to verify snapshot",
        severity: "P3",
      });
      expect(secondInc.body.data.checklist).toHaveLength(1);
      expect(secondInc.body.data.checklist[0].title).toBe("Brand new step");

      // Toggle first step on original incident
      const stepId = incident.checklist[0]._id;
      const toggleRes = await request(app)
        .patch(`/api/incidents/${incident._id}/checklist/${stepId}`)
        .send({ authorName: "Samiksha" });
      expect(toggleRes.status).toBe(200);
      expect(toggleRes.body.data.checklist[0].done).toBe(true);
      expect(toggleRes.body.data.checklist[0].completedAt).toBeTruthy();
      expect(toggleRes.body.data.timeline.at(-1).message).toContain(
        "Completed runbook step: Check pod CPU"
      );
    });
  });

  describe("Status Lifecycle, Timeline Updates & Delete Protection", () => {
    it("sets resolvedAt on resolve, clears it on reopen, and handles atomic timeline updates", async () => {
      const svc = await createService({
        name: "Orders API",
        environment: "prod",
      });
      const inc = (
        await request(app).post("/api/incidents").send({
          service: svc._id,
          title: "Orders queue backlog",
          description: "Workers falling behind",
          severity: "P2",
        })
      ).body.data;

      expect(inc.resolvedAt).toBeNull();

      const resolveRes = await request(app)
        .post(`/api/incidents/${inc._id}/updates`)
        .send({
          message: "Scaled workers to recover queue",
          status: "resolved",
          authorName: "On-Call",
        });
      expect(resolveRes.status).toBe(201);
      expect(resolveRes.body.data.status).toBe("resolved");
      expect(resolveRes.body.data.resolvedAt).toBeTruthy();
      expect(resolveRes.body.data.timeline.at(-1).statusChangedTo).toBe(
        "resolved"
      );

      const reopenRes = await request(app)
        .patch(`/api/incidents/${inc._id}`)
        .send({ status: "investigating" });
      expect(reopenRes.status).toBe(200);
      expect(reopenRes.body.data.status).toBe("investigating");
      expect(reopenRes.body.data.resolvedAt).toBeNull();

      // Verify service list shows real openIncidentCount and blocks deletion (409).
      const svcList = await request(app).get("/api/services");
      expect(svcList.body.data[0].openIncidentCount).toBe(1);

      const blockedDelete = await request(app).delete(`/api/services/${svc._id}`);
      expect(blockedDelete.status).toBe(409);
      expect(blockedDelete.body.error.code).toBe("CONFLICT");

      const deleteInc = await request(app).delete(`/api/incidents/${inc._id}`);
      expect(deleteInc.status).toBe(200);

      const allowedDelete = await request(app).delete(`/api/services/${svc._id}`);
      expect(allowedDelete.status).toBe(200);
    });
  });

  describe("MTTR Stats & Postmortem Markdown", () => {
    it("returns null mttrMinutes with zero resolved incidents and does not shadow /stats", async () => {
      const emptyStats = await request(app).get("/api/incidents/stats");
      expect(emptyStats.status).toBe(200);
      expect(emptyStats.body.data).toEqual({
        openCount: 0,
        activeP1Count: 0,
        resolvedCount: 0,
        bySeverity: { P1: 0, P2: 0, P3: 0, P4: 0 },
        byStatus: { open: 0, investigating: 0, mitigated: 0, resolved: 0 },
        mttrMinutes: null,
      });
    });

    it("computes accurate MTTR from resolved incidents and generates complete Markdown postmortem", async () => {
      const auth = await createService({
        name: "Auth Service",
        environment: "prod",
        runbookSteps: [{ title: "Restart pods", commandHint: "kubectl rollout" }],
      });
      await createService({
        name: "Checkout Web",
        environment: "prod",
        dependsOn: [auth._id],
      });

      const now = Date.now();
      const inc1 = await Incident.create({
        service: auth._id,
        title: "Resolved outage one",
        description: "First outage",
        severity: "P1",
        status: "resolved",
        rootCause: "Bad config flag",
        followUpActions: ["Add canary config validation"],
        checklist: [
          {
            title: "Restart pods",
            commandHint: "kubectl rollout",
            done: true,
            completedAt: new Date(now - 30 * 60000),
          },
        ],
        timeline: [
          {
            message: "Incident opened",
            statusChangedTo: "open",
            authorName: "Monitor",
            createdAt: new Date(now - 60 * 60000),
          },
          {
            message: "Resolved",
            statusChangedTo: "resolved",
            authorName: "Samiksha",
            createdAt: new Date(now - 30 * 60000),
          },
        ],
        createdAt: new Date(now - 60 * 60000),
        resolvedAt: new Date(now - 30 * 60000), // 30m
      });
      await Incident.create({
        service: auth._id,
        title: "Resolved outage two",
        description: "Second outage",
        severity: "P2",
        status: "resolved",
        createdAt: new Date(now - 120 * 60000),
        resolvedAt: new Date(now - 30 * 60000), // 90m
      });
      await Incident.create({
        service: auth._id,
        title: "Active critical incident",
        description: "Ongoing",
        severity: "P1",
        status: "investigating",
      });

      const stats = await request(app).get("/api/incidents/stats");
      expect(stats.status).toBe(200);
      expect(stats.body.data).toMatchObject({
        openCount: 1,
        activeP1Count: 1,
        resolvedCount: 2,
        mttrMinutes: 60, // avg(30, 90)
      });

      const pm = await request(app).get(`/api/incidents/${inc1._id}/postmortem`);
      expect(pm.status).toBe(200);
      expect(pm.body.data.filename).toBe("postmortem-resolved-outage-one.md");
      const md = pm.body.data.markdown;
      expect(md).toContain("# Postmortem: Resolved outage one");
      expect(md).toContain("## Impact & Blast Radius");
      expect(md).toContain("Checkout Web");
      expect(md).toContain("## Runbook Checklist (1/1 completed)");
      expect(md).toContain("Bad config flag");
      expect(md).toContain("Add canary config validation");
    });
  });

  describe("Pagination, Query Validation & Escaped Search", () => {
    it("enforces limit cap 1..100, page >= 1, and valid query enums", async () => {
      const ok1 = await request(app).get("/api/incidents?limit=1&page=1");
      expect(ok1.status).toBe(200);

      const ok100 = await request(app).get("/api/incidents?limit=100");
      expect(ok100.status).toBe(200);

      const tooHigh = await request(app).get("/api/incidents?limit=101");
      expect(tooHigh.status).toBe(400);
      expect(tooHigh.body.error.code).toBe("VALIDATION_ERROR");

      const zero = await request(app).get("/api/incidents?limit=0");
      expect(zero.status).toBe(400);
      expect(zero.body.error.code).toBe("VALIDATION_ERROR");

      const negPage = await request(app).get("/api/incidents?page=-1");
      expect(negPage.status).toBe(400);
      expect(negPage.body.error.code).toBe("VALIDATION_ERROR");

      const badStatus = await request(app).get("/api/incidents?status=bogus");
      expect(badStatus.status).toBe(400);
      expect(badStatus.body.error.code).toBe("VALIDATION_ERROR");

      const missing = await request(app).get(`/api/incidents/${FAKE_ID}`);
      expect(missing.status).toBe(404);
    });

    it("handles regex special characters safely without throwing 500", async () => {
      const svc = await createService({
        name: "Gateway",
        environment: "prod",
      });
      await request(app).post("/api/incidents").send({
        service: svc._id,
        title: "Timeout in [prod] (edge) handler",
        description: "Regex probe path C:\\temp\\log",
        severity: "P2",
      });

      for (const term of ["(", "[", ".*", "\\", "", "no-such-match-xyz"]) {
        const res = await request(app)
          .get("/api/incidents")
          .query({ q: term });
        expect(res.status).toBe(200);
      }

      const literalMatch = await request(app)
        .get("/api/incidents")
        .query({ q: "[prod]" });
      expect(literalMatch.status).toBe(200);
      expect(literalMatch.body.data).toHaveLength(1);
    });
  });

  describe("Demo Seeder Gating & Idempotency", () => {
    it("seeds 5 services and 4 incidents when enabled and is idempotent on repeat calls", async () => {
      process.env.ENABLE_DEMO_SEED = "true";

      const first = await request(app).post("/api/demo/seed");
      expect(first.status).toBe(201);
      expect(first.body.data).toMatchObject({
        seeded: true,
        summary: { services: 5, incidents: 4 },
      });

      const second = await request(app).post("/api/demo/seed");
      expect(second.status).toBe(200);
      expect(second.body.data).toMatchObject({
        seeded: false,
        summary: { services: 5, incidents: 4 },
      });
    });

    it("returns 403 DEMO_DISABLED when demo seeding is disabled", async () => {
      process.env.ENABLE_DEMO_SEED = "false";

      const res = await request(app).post("/api/demo/seed");
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe("DEMO_DISABLED");
    });
  });
});
