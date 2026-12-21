import Service from "../models/service.model.js";
import Incident from "../models/incident.model.js";
import { topologyService } from "../services/topology.service.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const buildCycleError = (namedPath) => {
  const pathText = namedPath.join(" -> ");
  return new ApiError(
    400,
    "CIRCULAR_DEPENDENCY",
    `Adding this dependency would create a cycle in the service graph: ${pathText}`,
    [
      {
        field: "dependsOn",
        message: `Circular dependency detected: ${pathText}`,
        path: namedPath,
      },
    ]
  );
};

const ensureDependenciesExist = async (dependsOnIds) => {
  if (!dependsOnIds || dependsOnIds.length === 0) return;

  const found = await Service.find({ _id: { $in: dependsOnIds } })
    .select("_id")
    .lean();
  const foundSet = new Set(found.map((doc) => String(doc._id)));
  const missing = dependsOnIds.filter((depId) => !foundSet.has(String(depId)));

  if (missing.length > 0) {
    throw new ApiError(
      404,
      "NOT_FOUND",
      `Referenced dependency service(s) not found: ${missing.join(", ")}`
    );
  }
};

export const listServices = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.environment) filter.environment = req.query.environment;
  if (req.query.status) filter.status = req.query.status;

  const services = await Service.find(filter)
    .populate("dependsOn", "_id name environment status")
    .sort({ name: 1 })
    .lean();

  const openCounts = await Incident.aggregate([
    { $match: { status: { $ne: "resolved" } } },
    { $group: { _id: "$service", count: { $sum: 1 } } },
  ]);
  const countMap = new Map(
    openCounts.map((entry) => [String(entry._id), entry.count])
  );

  const data = services.map((service) => ({
    ...service,
    openIncidentCount: countMap.get(String(service._id)) || 0,
  }));

  res.status(200).json({
    success: true,
    data,
  });
});

export const createService = asyncHandler(async (req, res) => {
  const payload = req.body;

  await ensureDependenciesExist(payload.dependsOn);

  const created = await Service.create(payload);
  const populated = await Service.findById(created._id)
    .populate("dependsOn", "_id name environment status")
    .lean();

  res.status(201).json({
    success: true,
    data: {
      ...populated,
      openIncidentCount: 0,
    },
  });
});

export const updateService = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const payload = req.body;

  const existing = await Service.findById(id).lean();
  if (!existing) {
    throw new ApiError(404, "NOT_FOUND", "Service not found");
  }

  const previousDependsOn = (existing.dependsOn || []).map((dep) => String(dep));

  if (payload.dependsOn !== undefined) {
    // Check self-loop / cycle before DB lookup so A -> A always reports CIRCULAR_DEPENDENCY.
    const allServices = await Service.find()
      .select("_id name environment status dependsOn")
      .lean();

    const preCheck = topologyService.detectCycle(
      allServices,
      id,
      payload.dependsOn
    );
    if (preCheck.hasCycle) {
      const namedPath = topologyService.formatCyclePath(
        preCheck.cyclePath,
        allServices,
        { id, name: payload.name || existing.name }
      );
      throw buildCycleError(namedPath);
    }

    await ensureDependenciesExist(payload.dependsOn);
  }

  const updated = await Service.findByIdAndUpdate(id, payload, {
    new: true,
    runValidators: true,
  });

  if (payload.dependsOn !== undefined) {
    // Re-check stored graph after write and roll back if a concurrent edit introduced a cycle.
    // This narrows but does not eliminate the concurrency race window.
    const storedServices = await Service.find()
      .select("_id name environment status dependsOn")
      .lean();
    const storedTarget = storedServices.find((s) => String(s._id) === String(id));
    const postCheck = topologyService.detectCycle(
      storedServices,
      id,
      storedTarget?.dependsOn || payload.dependsOn
    );

    if (postCheck.hasCycle) {
      await Service.findByIdAndUpdate(id, { dependsOn: previousDependsOn });
      const namedPath = topologyService.formatCyclePath(
        postCheck.cyclePath,
        storedServices,
        { id, name: updated.name }
      );
      throw buildCycleError(namedPath);
    }
  }

  const populated = await Service.findById(updated._id)
    .populate("dependsOn", "_id name environment status")
    .lean();

  const openIncidentCount = await Incident.countDocuments({
    service: updated._id,
    status: { $ne: "resolved" },
  });

  res.status(200).json({
    success: true,
    data: {
      ...populated,
      openIncidentCount,
    },
  });
});

export const deleteService = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const existing = await Service.findById(id).lean();
  if (!existing) {
    throw new ApiError(404, "NOT_FOUND", "Service not found");
  }

  const dependents = await Service.find({ dependsOn: id }).select("name").lean();
  if (dependents.length > 0) {
    const names = dependents.map((d) => d.name).join(", ");
    throw new ApiError(
      409,
      "CONFLICT",
      `Cannot delete service while depended on by: ${names}`
    );
  }

  const incidentCount = await Incident.countDocuments({ service: id });
  if (incidentCount > 0) {
    throw new ApiError(
      409,
      "CONFLICT",
      `Cannot delete service while ${incidentCount} incident(s) reference it`
    );
  }

  await Service.findByIdAndDelete(id);

  res.status(200).json({
    success: true,
    data: { deletedId: id },
  });
});

export const getBlastRadius = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const exists = await Service.exists({ _id: id });
  if (!exists) {
    throw new ApiError(404, "NOT_FOUND", "Service not found");
  }

  const allServices = await Service.find()
    .select("_id name environment status dependsOn")
    .lean();
  const blastRadius = topologyService.computeBlastRadius(allServices, id);

  res.status(200).json({
    success: true,
    data: blastRadius,
  });
});
