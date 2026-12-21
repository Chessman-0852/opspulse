import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import Service from "../src/models/service.model.js";
import Incident from "../src/models/incident.model.js";

const findStage = (plan, targetStage) => {
  if (!plan || typeof plan !== "object") return null;
  if (plan.stage === targetStage) return plan;
  if (plan.inputStage) {
    const found = findStage(plan.inputStage, targetStage);
    if (found) return found;
  }
  if (Array.isArray(plan.inputStages)) {
    for (const child of plan.inputStages) {
      const found = findStage(child, targetStage);
      if (found) return found;
    }
  }
  if (plan.queryPlan) {
    return findStage(plan.queryPlan, targetStage);
  }
  return null;
};

const run = async () => {
  let mongoServer;
  try {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
    await Promise.all([Service.init(), Incident.init()]);

    const auth = await Service.create({
      name: "Auth Service",
      environment: "prod",
      status: "operational",
    });
    const orders = await Service.create({
      name: "Orders API",
      environment: "prod",
      status: "operational",
      dependsOn: [auth._id],
    });
    await Incident.create([
      {
        service: auth._id,
        title: "Auth latency alert",
        description: "Sample incident for explain script",
        severity: "P1",
        status: "open",
      },
      {
        service: orders._id,
        title: "Orders retry spike",
        description: "Sample resolved incident",
        severity: "P2",
        status: "resolved",
        resolvedAt: new Date(),
      },
    ]);

    const q1 = await Incident.find({
      service: auth._id,
      status: "open",
    }).explain("executionStats");
    const q1Ix = findStage(q1.queryPlanner.winningPlan, "IXSCAN");

    const q2 = await Service.find({ dependsOn: auth._id }).explain(
      "executionStats"
    );
    const q2Ix = findStage(q2.queryPlanner.winningPlan, "IXSCAN");

    console.log("Query 1 — Incident.find({ service, status }):");
    console.log(
      `  Result: ${q1Ix ? "IXSCAN" : "NO IXSCAN (COLLSCAN)"} | index: ${
        q1Ix?.indexName || "none"
      } | docsExamined: ${q1.executionStats.totalDocsExamined} | keysExamined: ${
        q1.executionStats.totalKeysExamined
      }`
    );

    console.log("Query 2 — Service.find({ dependsOn }):");
    console.log(
      `  Result: ${q2Ix ? "IXSCAN" : "NO IXSCAN (COLLSCAN)"} | index: ${
        q2Ix?.indexName || "none"
      } | docsExamined: ${q2.executionStats.totalDocsExamined} | keysExamined: ${
        q2.executionStats.totalKeysExamined
      }`
    );

    if (!q1Ix || !q2Ix) {
      process.exitCode = 1;
    }
  } finally {
    await mongoose.disconnect();
    if (mongoServer) await mongoServer.stop();
  }
};

run().catch((err) => {
  console.error("explain.js failed:", err);
  process.exit(1);
});
