import Service from "../models/service.model.js";
import Incident from "../models/incident.model.js";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const minutesAgo = (mins) => new Date(Date.now() - mins * 60000);

export const seedDemoTopology = asyncHandler(async (req, res) => {
  if (!env.enableDemoSeed) {
    throw new ApiError(
      403,
      "DEMO_DISABLED",
      "Demo data seeding is disabled in this environment"
    );
  }

  const existingServices = await Service.countDocuments();
  if (existingServices > 0) {
    const existingIncidents = await Incident.countDocuments();
    return res.status(200).json({
      success: true,
      data: {
        seeded: false,
        message: "Workspace already contains services",
        summary: {
          services: existingServices,
          incidents: existingIncidents,
        },
      },
    });
  }

  const usersDb = await Service.create({
    name: "Users DB",
    environment: "prod",
    status: "operational",
    repoUrl: "https://github.com/Chessman-0852/opspulse",
    dependsOn: [],
    runbookSteps: [
      {
        title: "Check replica set health",
        commandHint: "mongosh --eval 'rs.status().members.map(m => m.stateStr)'",
      },
      {
        title: "Inspect active connection count",
        commandHint: "mongosh --eval 'db.serverStatus().connections'",
      },
    ],
  });

  const authService = await Service.create({
    name: "Auth Service",
    environment: "prod",
    status: "degraded",
    repoUrl: "https://github.com/Chessman-0852/opspulse",
    dependsOn: [usersDb._id],
    runbookSteps: [
      {
        title: "Check pod CPU and memory usage",
        commandHint: "kubectl top pods -l app=auth-service -n prod",
      },
      {
        title: "Inspect recent token signing errors",
        commandHint: "kubectl logs -l app=auth-service -n prod --tail=100",
      },
      {
        title: "Verify Users DB pool saturation",
        commandHint: "curl -s https://internal.local/auth/health/db",
      },
      {
        title: "Scale auth replicas if latency stays elevated",
        commandHint: "kubectl scale deploy/auth-service --replicas=4 -n prod",
      },
    ],
  });

  const paymentsApi = await Service.create({
    name: "Payments API",
    environment: "prod",
    status: "operational",
    repoUrl: "https://github.com/Chessman-0852/opspulse",
    dependsOn: [authService._id],
    runbookSteps: [
      {
        title: "Check payment gateway status",
        commandHint: "curl -s https://status.example-pay.test/api/v2/status.json",
      },
      {
        title: "Drain dead-letter webhook queue",
        commandHint: "node scripts/inspect-dlq.js --queue=payments",
      },
    ],
  });

  const ordersApi = await Service.create({
    name: "Orders API",
    environment: "prod",
    status: "operational",
    repoUrl: "https://github.com/Chessman-0852/opspulse",
    dependsOn: [authService._id, paymentsApi._id],
    runbookSteps: [
      {
        title: "Check order creation error rate",
        commandHint: "kubectl logs -l app=orders-api --tail=100 | grep 500",
      },
      {
        title: "Confirm idempotency key cache is reachable",
        commandHint: "redis-cli -h cache.prod ping",
      },
    ],
  });

  const checkoutWeb = await Service.create({
    name: "Checkout Web",
    environment: "prod",
    status: "operational",
    repoUrl: "https://github.com/Chessman-0852/opspulse",
    dependsOn: [ordersApi._id],
    runbookSteps: [
      {
        title: "Check CDN edge cache hit ratio",
        commandHint: "curl -I https://checkout.example.com | grep -i cache",
      },
      {
        title: "Roll back last frontend deploy if bundle error spikes",
        commandHint: "vercel rollback --prod",
      },
    ],
  });

  const cloneChecklist = (svc, doneCount = 0) =>
    svc.runbookSteps.map((step, index) => ({
      title: step.title,
      commandHint: step.commandHint,
      done: index < doneCount,
      completedAt: index < doneCount ? minutesAgo(25 - index * 5) : null,
    }));

  await Incident.create({
    service: authService._id,
    title: "Auth token verification latency spike",
    description:
      "P95 latency on /verify increased from 35ms to 920ms after peak traffic surge, causing downstream slowdowns in Orders, Payments, and Checkout.",
    severity: "P1",
    status: "investigating",
    assignee: "Samiksha",
    tags: ["latency", "prod", "auth"],
    checklist: cloneChecklist(authService, 2),
    timeline: [
      {
        message: "Incident opened after P95 latency alert fired.",
        statusChangedTo: "open",
        authorName: "Monitor",
        createdAt: minutesAgo(48),
      },
      {
        message: "Completed runbook step: Check pod CPU and memory usage",
        statusChangedTo: null,
        authorName: "Samiksha",
        createdAt: minutesAgo(40),
      },
      {
        message: "CPU throttling confirmed on 2 pods; moving to investigating.",
        statusChangedTo: "investigating",
        authorName: "Samiksha",
        createdAt: minutesAgo(34),
      },
    ],
    createdAt: minutesAgo(48),
    updatedAt: minutesAgo(34),
  });

  await Incident.create({
    service: checkoutWeb._id,
    title: "Checkout banner fails to retry on flaky network",
    description:
      "Users on slow 3G connections briefly see an outdated cart total without an automatic retry action.",
    severity: "P2",
    status: "open",
    assignee: "On-Call Frontend",
    tags: ["ui", "retry"],
    checklist: cloneChecklist(checkoutWeb, 0),
    timeline: [
      {
        message: "Incident opened from customer support escalation.",
        statusChangedTo: "open",
        authorName: "Support",
        createdAt: minutesAgo(120),
      },
    ],
    createdAt: minutesAgo(120),
    updatedAt: minutesAgo(120),
  });

  await Incident.create({
    service: ordersApi._id,
    title: "Duplicate order retry webhooks during deploy",
    description:
      "Rolling deployment temporarily dropped keep-alive connections and triggered duplicate retry events before idempotency checks kicked in.",
    severity: "P2",
    status: "resolved",
    assignee: "Samiksha",
    tags: ["deploy", "webhooks"],
    rootCause:
      "Graceful shutdown timeout (5s) was shorter than in-flight webhook handler duration.",
    followUpActions: [
      "Increase pod terminationGracePeriodSeconds to 30s",
      "Add synthetic duplicate-webhook regression test in CI",
    ],
    checklist: cloneChecklist(ordersApi, 2),
    timeline: [
      {
        message: "Incident opened after webhook retry alert.",
        statusChangedTo: "open",
        authorName: "Monitor",
        createdAt: minutesAgo(300),
      },
      {
        message: "Rolled back deploy and verified queue drained cleanly.",
        statusChangedTo: "resolved",
        authorName: "Samiksha",
        createdAt: minutesAgo(255),
      },
    ],
    resolvedAt: minutesAgo(255),
    createdAt: minutesAgo(300),
    updatedAt: minutesAgo(255),
  });

  await Incident.create({
    service: paymentsApi._id,
    title: "Sandbox gateway timeout alerts in staging mirror",
    description:
      "Intermittent 504 timeouts from upstream payment webhook retries triggered high alert noise for 60 minutes.",
    severity: "P3",
    status: "resolved",
    assignee: "Platform Bot",
    tags: ["gateway", "timeout"],
    rootCause: "Upstream gateway maintenance window caused transient 504s.",
    followUpActions: ["Configure exponential backoff with jitter on retries"],
    checklist: cloneChecklist(paymentsApi, 2),
    timeline: [
      {
        message: "Incident opened due to elevated timeout rate.",
        statusChangedTo: "open",
        authorName: "Monitor",
        createdAt: minutesAgo(480),
      },
      {
        message: "Upstream gateway recovered; alert rate returned to baseline.",
        statusChangedTo: "resolved",
        authorName: "Platform Bot",
        createdAt: minutesAgo(420),
      },
    ],
    resolvedAt: minutesAgo(420),
    createdAt: minutesAgo(480),
    updatedAt: minutesAgo(420),
  });

  return res.status(201).json({
    success: true,
    data: {
      seeded: true,
      message: "Demo cloud topology loaded",
      summary: {
        services: 5,
        incidents: 4,
      },
    },
  });
});
