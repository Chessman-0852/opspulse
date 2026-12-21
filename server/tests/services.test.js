import {
  describe,
  it,
  expect,
  beforeAll,
  afterEach,
  afterAll,
  vi,
} from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import Service from "../src/models/service.model.js";
import { topologyService } from "../src/services/topology.service.js";
import { connectTestDB, clearTestDB, disconnectTestDB } from "./setup.js";

const app = createApp();
const FAKE_ID = "6766a1f9c2e4a12345678901";

const createSvc = async (payload) => {
  const res = await request(app).post("/api/services").send(payload);
  return res;
};

describe("Services API, DAG Cycle Detection & Blast Radius", () => {
  beforeAll(async () => {
    await connectTestDB();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await clearTestDB();
  });

  afterAll(async () => {
    await disconnectTestDB();
  });

  describe("CRUD & Validation", () => {
    it("creates, lists, updates, and deletes a service", async () => {
      const createRes = await createSvc({
        name: "Auth Service",
        environment: "prod",
        status: "operational",
        repoUrl: "https://github.com/example/auth-service",
        runbookSteps: [
          { title: "Check pod health", commandHint: "kubectl get pods" },
        ],
      });

      expect(createRes.status).toBe(201);
      expect(createRes.body.success).toBe(true);
      expect(createRes.body.data.name).toBe("Auth Service");
      expect(createRes.body.data.openIncidentCount).toBe(0);
      const id = createRes.body.data._id;

      const listRes = await request(app).get("/api/services?environment=prod");
      expect(listRes.status).toBe(200);
      expect(listRes.body.data).toHaveLength(1);

      const updateRes = await request(app)
        .patch(`/api/services/${id}`)
        .send({ status: "degraded" });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.status).toBe("degraded");

      const deleteRes = await request(app).delete(`/api/services/${id}`);
      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body.data.deletedId).toBe(id);

      const afterRes = await request(app).get("/api/services");
      expect(afterRes.body.data).toHaveLength(0);
    });

    it("enforces unique (name, environment) while allowing same name in another environment", async () => {
      const first = await createSvc({ name: "Orders API", environment: "prod" });
      expect(first.status).toBe(201);

      const dup = await createSvc({ name: "Orders API", environment: "prod" });
      expect(dup.status).toBe(409);
      expect(dup.body.error.code).toBe("CONFLICT");

      const staging = await createSvc({
        name: "Orders API",
        environment: "staging",
      });
      expect(staging.status).toBe(201);
    });

    it("rejects invalid repoUrl, invalid query enums, invalid ObjectId, and unknown ObjectId", async () => {
      const badUrl = await createSvc({
        name: "Web App",
        environment: "prod",
        repoUrl: "ftp://not-http.example.com",
      });
      expect(badUrl.status).toBe(400);
      expect(badUrl.body.error.code).toBe("VALIDATION_ERROR");

      const badQuery = await request(app).get("/api/services?environment=qa");
      expect(badQuery.status).toBe(400);
      expect(badQuery.body.error.code).toBe("VALIDATION_ERROR");

      const badId = await request(app).patch("/api/services/not-an-id").send({
        status: "outage",
      });
      expect(badId.status).toBe(400);
      expect(badId.body.error.code).toBe("VALIDATION_ERROR");

      const missing = await request(app).patch(`/api/services/${FAKE_ID}`).send({
        status: "outage",
      });
      expect(missing.status).toBe(404);
      expect(missing.body.error.code).toBe("NOT_FOUND");
    });

    it("blocks deleting a service that another service depends on (409 CONFLICT)", async () => {
      const auth = (
        await createSvc({ name: "Auth Service", environment: "prod" })
      ).body.data;
      const orders = (
        await createSvc({
          name: "Orders API",
          environment: "prod",
          dependsOn: [auth._id],
        })
      ).body.data;

      const blocked = await request(app).delete(`/api/services/${auth._id}`);
      expect(blocked.status).toBe(409);
      expect(blocked.body.error.code).toBe("CONFLICT");
      expect(blocked.body.error.message).toContain("Orders API");

      // Remove dependency, then deletion succeeds
      const detach = await request(app)
        .patch(`/api/services/${orders._id}`)
        .send({ dependsOn: [] });
      expect(detach.status).toBe(200);

      const deleted = await request(app).delete(`/api/services/${auth._id}`);
      expect(deleted.status).toBe(200);
    });
  });

  describe("Cycle Detection (3-color DFS from target)", () => {
    it("rejects self-loop (A -> A) with CIRCULAR_DEPENDENCY and cyclePath", async () => {
      const a = (await createSvc({ name: "Auth", environment: "prod" })).body
        .data;

      const res = await request(app)
        .patch(`/api/services/${a._id}`)
        .send({ dependsOn: [a._id] });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("CIRCULAR_DEPENDENCY");
      expect(res.body.error.details[0].path).toEqual(["Auth", "Auth"]);
    });

    it("rejects 2-node loop (A -> B -> A)", async () => {
      const a = (await createSvc({ name: "Auth", environment: "prod" })).body
        .data;
      const b = (
        await createSvc({
          name: "Orders",
          environment: "prod",
          dependsOn: [a._id],
        })
      ).body.data;

      const res = await request(app)
        .patch(`/api/services/${a._id}`)
        .send({ dependsOn: [b._id] });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("CIRCULAR_DEPENDENCY");
      expect(res.body.error.details[0].path).toEqual(["Auth", "Orders", "Auth"]);
    });

    it("rejects 3-node loop (Auth -> Checkout -> Orders -> Auth)", async () => {
      const auth = (await createSvc({ name: "Auth", environment: "prod" })).body
        .data;
      const orders = (
        await createSvc({
          name: "Orders",
          environment: "prod",
          dependsOn: [auth._id],
        })
      ).body.data;
      const checkout = (
        await createSvc({
          name: "Checkout",
          environment: "prod",
          dependsOn: [orders._id],
        })
      ).body.data;

      const res = await request(app)
        .patch(`/api/services/${auth._id}`)
        .send({ dependsOn: [checkout._id] });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("CIRCULAR_DEPENDENCY");
      expect(res.body.error.details[0].path).toEqual([
        "Auth",
        "Checkout",
        "Orders",
        "Auth",
      ]);
    });

    it("allows a diamond DAG and a valid deep chain", async () => {
      const a = (await createSvc({ name: "Svc-A", environment: "prod" })).body
        .data;
      const b = (
        await createSvc({
          name: "Svc-B",
          environment: "prod",
          dependsOn: [a._id],
        })
      ).body.data;
      const c = (
        await createSvc({
          name: "Svc-C",
          environment: "prod",
          dependsOn: [a._id],
        })
      ).body.data;
      const d = await createSvc({
        name: "Svc-D",
        environment: "prod",
        dependsOn: [b._id, c._id],
      });
      expect(d.status).toBe(201);

      const e = await createSvc({
        name: "Svc-E",
        environment: "prod",
        dependsOn: [d.body.data._id],
      });
      expect(e.status).toBe(201);
    });

    it("rolls back dependsOn when post-write cycle re-check detects a concurrent cycle", async () => {
      const a = (await createSvc({ name: "Auth", environment: "prod" })).body
        .data;
      const b = (await createSvc({ name: "Billing", environment: "prod" })).body
        .data;
      const c = (
        await createSvc({
          name: "Checkout",
          environment: "prod",
          dependsOn: [a._id],
        })
      ).body.data;

      const spy = vi
        .spyOn(topologyService, "detectCycle")
        .mockReturnValueOnce({ hasCycle: false, cyclePath: [] })
        .mockReturnValueOnce({
          hasCycle: true,
          cyclePath: [c._id, b._id, c._id],
        });

      const res = await request(app)
        .patch(`/api/services/${c._id}`)
        .send({ dependsOn: [b._id] });

      expect(spy).toHaveBeenCalledTimes(2);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("CIRCULAR_DEPENDENCY");

      const persisted = await Service.findById(c._id).lean();
      expect(persisted.dependsOn.map(String)).toEqual([String(a._id)]);
    });
  });

  describe("Blast Radius (Reverse BFS)", () => {
    it("returns impactedCount 0 for a single service with no dependents", async () => {
      const solo = (await createSvc({ name: "Solo", environment: "dev" })).body
        .data;

      const res = await request(app).get(
        `/api/services/${solo._id}/blast-radius`
      );
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({
        rootId: solo._id,
        impactedCount: 0,
        edges: [],
      });
      expect(res.body.data.nodes).toHaveLength(1);
      expect(res.body.data.nodes[0].hop).toBe(0);
    });

    it("computes minimum hop distances on a diamond DAG and excludes disconnected nodes", async () => {
      const a = (await createSvc({ name: "Auth", environment: "prod" })).body
        .data;
      const b = (
        await createSvc({ name: "Orders", environment: "prod", dependsOn: [a._id] })
      ).body.data;
      const c = (
        await createSvc({
          name: "Payments",
          environment: "prod",
          dependsOn: [a._id],
        })
      ).body.data;
      const d = (
        await createSvc({
          name: "Checkout",
          environment: "prod",
          dependsOn: [b._id, c._id],
        })
      ).body.data;
      await createSvc({ name: "Disconnected", environment: "dev" });

      const res = await request(app).get(`/api/services/${a._id}/blast-radius`);
      expect(res.status).toBe(200);
      expect(res.body.data.impactedCount).toBe(3);

      const hopByName = Object.fromEntries(
        res.body.data.nodes.map((n) => [n.name, n.hop])
      );
      expect(hopByName).toEqual({
        Auth: 0,
        Orders: 1,
        Payments: 1,
        Checkout: 2,
      });
      expect(hopByName.Disconnected).toBeUndefined();
      expect(res.body.data.edges).toHaveLength(4);
      expect(res.body.data.nodes.find((n) => n.id === d._id).hop).toBe(2);
    });
  });
});
