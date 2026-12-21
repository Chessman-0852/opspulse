import Incident from "../models/incident.model.js";
import Service from "../models/service.model.js";
import { topologyService } from "../services/topology.service.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const applyStatusTransition = (incident, nextStatus, authorName) => {
  const prevStatus = incident.status;
  if (!nextStatus || nextStatus === prevStatus) return false;

  incident.status = nextStatus;
  if (nextStatus === "resolved") {
    incident.resolvedAt = new Date();
  } else if (prevStatus === "resolved") {
    incident.resolvedAt = null;
  }

  return authorName || "Responder";
};

const enrichIncident = async (incidentId) => {
  const incident = await Incident.findById(incidentId)
    .populate("service", "_id name environment status repoUrl")
    .lean();

  if (!incident) return null;

  const allServices = await Service.find()
    .select("_id name environment status dependsOn")
    .lean();
  const serviceId = incident.service?._id ?? incident.service;
  const blastRadius = serviceId
    ? topologyService.computeBlastRadius(allServices, serviceId)
    : null;

  return {
    ...incident,
    blastRadius,
  };
};

const formatDuration = (startDate, endDate) => {
  if (!startDate) return "Unknown";
  const end = endDate ? new Date(endDate).getTime() : Date.now();
  const minutes = Math.max(0, Math.round((end - new Date(startDate).getTime()) / 60000));
  if (minutes < 60) return `${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
};

const toSlug = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50) || "incident";

export const listIncidents = asyncHandler(async (req, res) => {
  const { status, severity, serviceId, q, sort, page, limit } = req.query;

  const filter = {};
  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (serviceId) filter.service = serviceId;

  if (q) {
    // Escape regex metacharacters so inputs like "(", "[", ".*", "\" never throw a 500.
    const pattern = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ title: pattern }, { description: pattern }];
  }

  let sortSpec = { createdAt: -1 };
  if (sort === "oldest") {
    sortSpec = { createdAt: 1 };
  } else if (sort === "severity") {
    sortSpec = { severity: 1, createdAt: -1 };
  }

  const skip = (page - 1) * limit;
  const [total, items] = await Promise.all([
    Incident.countDocuments(filter),
    Incident.find(filter)
      .populate("service", "_id name environment status")
      .sort(sortSpec)
      .skip(skip)
      .limit(limit)
      .lean(),
  ]);

  res.status(200).json({
    success: true,
    data: items,
    meta: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  });
});

export const getStats = asyncHandler(async (req, res) => {
  const [severityAgg, statusAgg, mttrAgg] = await Promise.all([
    Incident.aggregate([{ $group: { _id: "$severity", count: { $sum: 1 } } }]),
    Incident.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    Incident.aggregate([
      { $match: { status: "resolved", resolvedAt: { $ne: null } } },
      { $project: { durationMs: { $subtract: ["$resolvedAt", "$createdAt"] } } },
      { $group: { _id: null, avgDurationMs: { $avg: "$durationMs" } } },
    ]),
  ]);

  const bySeverity = { P1: 0, P2: 0, P3: 0, P4: 0 };
  for (const row of severityAgg) {
    if (row._id in bySeverity) bySeverity[row._id] = row.count;
  }

  const byStatus = { open: 0, investigating: 0, mitigated: 0, resolved: 0 };
  for (const row of statusAgg) {
    if (row._id in byStatus) byStatus[row._id] = row.count;
  }

  const activeP1Count = await Incident.countDocuments({
    severity: "P1",
    status: { $ne: "resolved" },
  });

  const openCount = byStatus.open + byStatus.investigating + byStatus.mitigated;
  const resolvedCount = byStatus.resolved;

  const mttrMinutes =
    mttrAgg.length > 0 && mttrAgg[0].avgDurationMs !== null
      ? Math.round(mttrAgg[0].avgDurationMs / 60000)
      : null;

  res.status(200).json({
    success: true,
    data: {
      openCount,
      activeP1Count,
      resolvedCount,
      bySeverity,
      byStatus,
      mttrMinutes,
    },
  });
});

export const createIncident = asyncHandler(async (req, res) => {
  const { service: serviceId, title, description, severity, assignee, tags, authorName } =
    req.body;

  const serviceDoc = await Service.findById(serviceId).lean();
  if (!serviceDoc) {
    throw new ApiError(404, "NOT_FOUND", "Referenced service not found");
  }

  // Snapshot runbook steps so later edits to the service never mutate past incidents.
  const checklist = (serviceDoc.runbookSteps || []).map((step) => ({
    title: step.title,
    commandHint: step.commandHint || "",
    done: false,
    completedAt: null,
  }));

  const created = await Incident.create({
    service: serviceDoc._id,
    title,
    description,
    severity,
    status: "open",
    assignee,
    tags,
    checklist,
    timeline: [
      {
        message: "Incident opened",
        statusChangedTo: "open",
        authorName,
      },
    ],
  });

  const data = await enrichIncident(created._id);

  res.status(201).json({
    success: true,
    data,
  });
});

export const getIncidentById = asyncHandler(async (req, res) => {
  const data = await enrichIncident(req.params.id);
  if (!data) {
    throw new ApiError(404, "NOT_FOUND", "Incident not found");
  }

  res.status(200).json({
    success: true,
    data,
  });
});

export const updateIncident = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const {
    title,
    description,
    severity,
    status,
    assignee,
    tags,
    rootCause,
    followUpActions,
    authorName,
  } = req.body;

  const incident = await Incident.findById(id);
  if (!incident) {
    throw new ApiError(404, "NOT_FOUND", "Incident not found");
  }

  if (title !== undefined) incident.title = title;
  if (description !== undefined) incident.description = description;
  if (severity !== undefined) incident.severity = severity;
  if (assignee !== undefined) incident.assignee = assignee;
  if (tags !== undefined) incident.tags = tags;
  if (rootCause !== undefined) incident.rootCause = rootCause;
  if (followUpActions !== undefined) incident.followUpActions = followUpActions;

  if (status !== undefined && status !== incident.status) {
    const prevStatus = incident.status;
    applyStatusTransition(incident, status, authorName);
    incident.timeline.push({
      message: `Status changed from ${prevStatus} to ${status}`,
      statusChangedTo: status,
      authorName,
    });
  }

  await incident.save();
  const data = await enrichIncident(incident._id);

  res.status(200).json({
    success: true,
    data,
  });
});

export const addTimelineUpdate = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { message, status, authorName } = req.body;

  const incident = await Incident.findById(id);
  if (!incident) {
    throw new ApiError(404, "NOT_FOUND", "Incident not found");
  }

  let statusChangedTo = null;
  if (status !== undefined && status !== incident.status) {
    applyStatusTransition(incident, status, authorName);
    statusChangedTo = status;
  }

  incident.timeline.push({
    message,
    statusChangedTo,
    authorName,
  });

  await incident.save();
  const data = await enrichIncident(incident._id);

  res.status(201).json({
    success: true,
    data,
  });
});

export const toggleChecklistStep = asyncHandler(async (req, res) => {
  const { id, stepId } = req.params;
  const { done, authorName } = req.body;

  const incident = await Incident.findById(id);
  if (!incident) {
    throw new ApiError(404, "NOT_FOUND", "Incident not found");
  }

  const step = incident.checklist.id(stepId);
  if (!step) {
    throw new ApiError(404, "NOT_FOUND", "Checklist step not found");
  }

  const nextDone = done !== undefined ? done : !step.done;
  step.done = nextDone;
  step.completedAt = nextDone ? new Date() : null;

  incident.timeline.push({
    message: `${nextDone ? "Completed" : "Reopened"} runbook step: ${step.title}`,
    statusChangedTo: null,
    authorName,
  });

  await incident.save();
  const data = await enrichIncident(incident._id);

  res.status(200).json({
    success: true,
    data,
  });
});

export const getPostmortem = asyncHandler(async (req, res) => {
  const incident = await enrichIncident(req.params.id);
  if (!incident) {
    throw new ApiError(404, "NOT_FOUND", "Incident not found");
  }

  const serviceName = incident.service?.name || "Unknown Service";
  const environment = incident.service?.environment?.toUpperCase() || "UNKNOWN";
  const openedAt = new Date(incident.createdAt).toISOString();
  const resolvedAt = incident.resolvedAt
    ? new Date(incident.resolvedAt).toISOString()
    : "Ongoing";
  const durationText = formatDuration(incident.createdAt, incident.resolvedAt);

  const downstreamNodes = (incident.blastRadius?.nodes || []).filter(
    (n) => n.hop > 0
  );
  const blastLines =
    downstreamNodes.length > 0
      ? downstreamNodes.map(
          (n) =>
            `- **${n.name}** (\`${n.environment}\`) — Hop ${n.hop} (status: ${n.status})`
        )
      : ["- No downstream dependent services impacted."];

  const totalSteps = incident.checklist.length;
  const doneSteps = incident.checklist.filter((s) => s.done).length;
  const checklistLines =
    totalSteps > 0
      ? incident.checklist.map(
          (s) =>
            `- [${s.done ? "x" : " "}] ${s.title}${
              s.commandHint ? ` (\`${s.commandHint}\`)` : ""
            }`
        )
      : ["- No runbook steps attached to this incident."];

  const timelineLines =
    incident.timeline.length > 0
      ? incident.timeline.map((entry) => {
          const ts = new Date(entry.createdAt).toISOString();
          const statusTag = entry.statusChangedTo
            ? ` [status -> ${entry.statusChangedTo}]`
            : "";
          return `- **${ts}** (${entry.authorName || "Responder"})${statusTag}: ${
            entry.message
          }`;
        })
      : ["- No timeline updates recorded."];

  const followUpLines =
    incident.followUpActions.length > 0
      ? incident.followUpActions.map((item) => `- [ ] ${item}`)
      : ["- None recorded yet."];

  const markdown = [
    `# Postmortem: ${incident.title}`,
    "",
    "## Summary",
    `- **Incident ID:** \`${incident._id}\``,
    `- **Service:** ${serviceName} (\`${environment}\`)`,
    `- **Severity:** ${incident.severity}`,
    `- **Status:** ${incident.status}`,
    `- **Assignee:** ${incident.assignee || "Unassigned"}`,
    `- **Opened:** ${openedAt}`,
    `- **Resolved:** ${resolvedAt}`,
    `- **Duration (TTR):** ${durationText}`,
    "",
    "## Description",
    incident.description,
    "",
    "## Impact & Blast Radius",
    ...blastLines,
    "",
    `## Runbook Checklist (${doneSteps}/${totalSteps} completed)`,
    ...checklistLines,
    "",
    "## Timeline",
    ...timelineLines,
    "",
    "## Root Cause",
    incident.rootCause || "_Not documented yet._",
    "",
    "## Follow-Up Actions",
    ...followUpLines,
    "",
  ].join("\n");

  res.status(200).json({
    success: true,
    data: {
      filename: `postmortem-${toSlug(incident.title)}.md`,
      markdown,
      generatedAt: new Date().toISOString(),
    },
  });
});

export const deleteIncident = asyncHandler(async (req, res) => {
  const deleted = await Incident.findByIdAndDelete(req.params.id).lean();
  if (!deleted) {
    throw new ApiError(404, "NOT_FOUND", "Incident not found");
  }

  res.status(200).json({
    success: true,
    data: { deletedId: req.params.id },
  });
});
