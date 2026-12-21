const toId = (value) => String(value?._id ?? value);

/**
 * 3-color DFS cycle detection (0 = unvisited, 1 = visiting, 2 = visited).
 *
 * Starting DFS only from `targetServiceId` is sufficient because the existing
 * stored graph is already acyclic, so any new cycle introduced by creating or
 * updating `targetServiceId.dependsOn` must pass through `targetServiceId`.
 */
export const detectCycle = (services, targetServiceId, nextDependsOnIds = []) => {
  const targetId = toId(targetServiceId);
  const nextDeps = [...new Set((nextDependsOnIds || []).map(toId))];

  // Fast path for self-dependency
  if (targetId && nextDeps.includes(targetId)) {
    return { hasCycle: true, cyclePath: [targetId, targetId] };
  }

  const adj = new Map();
  for (const service of services) {
    const id = toId(service._id ?? service.id);
    const deps = (service.dependsOn || []).map(toId);
    adj.set(id, deps);
  }
  if (targetId) {
    adj.set(targetId, nextDeps);
  }

  const color = new Map(); // 0/undefined = unvisited, 1 = visiting, 2 = visited
  const stack = [];

  const dfs = (nodeId) => {
    color.set(nodeId, 1);
    stack.push(nodeId);

    const neighbors = adj.get(nodeId) || [];
    for (const nextId of neighbors) {
      const state = color.get(nextId) || 0;
      if (state === 1) {
        const cycleStart = stack.indexOf(nextId);
        return {
          hasCycle: true,
          cyclePath: [...stack.slice(cycleStart), nextId],
        };
      }
      if (state === 0) {
        const result = dfs(nextId);
        if (result.hasCycle) {
          return result;
        }
      }
    }

    stack.pop();
    color.set(nodeId, 2);
    return { hasCycle: false, cyclePath: [] };
  };

  return targetId ? dfs(targetId) : { hasCycle: false, cyclePath: [] };
};

export const formatCyclePath = (cyclePath, services, targetInfo = null) => {
  const nameMap = new Map();
  for (const service of services) {
    nameMap.set(toId(service._id ?? service.id), service.name);
  }
  if (targetInfo?.id && targetInfo?.name) {
    nameMap.set(toId(targetInfo.id), targetInfo.name);
  }

  return (cyclePath || []).map((id) => nameMap.get(toId(id)) || toId(id));
};

/**
 * Reverse-BFS blast radius computation.
 * Reverses `service -> dependsOn` into `upstream -> downstream` edges and
 * traverses from `rootServiceId` so every reachable node receives its minimum
 * hop distance and diamond DAGs are visited once without duplicate edges.
 */
export const computeBlastRadius = (services, rootServiceId) => {
  const rootId = toId(rootServiceId);
  const serviceMap = new Map();
  const reverseAdj = new Map();

  for (const service of services) {
    const id = toId(service._id ?? service.id);
    serviceMap.set(id, {
      id,
      name: service.name,
      environment: service.environment,
      status: service.status,
    });
    if (!reverseAdj.has(id)) {
      reverseAdj.set(id, new Set());
    }
  }

  if (!serviceMap.has(rootId)) {
    return null;
  }

  for (const service of services) {
    const dependentId = toId(service._id ?? service.id);
    for (const dep of service.dependsOn || []) {
      const upstreamId = toId(dep);
      if (!reverseAdj.has(upstreamId)) {
        reverseAdj.set(upstreamId, new Set());
      }
      reverseAdj.get(upstreamId).add(dependentId);
    }
  }

  const visited = new Map([[rootId, 0]]);
  const queue = [{ id: rootId, hop: 0 }];
  const edgeKeys = new Set();
  const edges = [];

  while (queue.length > 0) {
    const { id: currentId, hop } = queue.shift();
    const downstreamIds = reverseAdj.get(currentId) || new Set();

    for (const nextId of downstreamIds) {
      if (!serviceMap.has(nextId)) continue;

      const key = `${currentId}->${nextId}`;
      if (!edgeKeys.has(key)) {
        edgeKeys.add(key);
        edges.push({ from: currentId, to: nextId });
      }

      if (!visited.has(nextId)) {
        visited.set(nextId, hop + 1);
        queue.push({ id: nextId, hop: hop + 1 });
      }
    }
  }

  const nodes = [...visited.entries()]
    .map(([id, hop]) => ({
      ...serviceMap.get(id),
      hop,
    }))
    .sort((a, b) => a.hop - b.hop || a.name.localeCompare(b.name));

  return {
    rootId,
    impactedCount: nodes.filter((n) => n.hop > 0).length,
    nodes,
    edges,
  };
};

// Exported mutable wrapper so Vitest spies can test rollback behavior cleanly.
export const topologyService = {
  detectCycle,
  formatCyclePath,
  computeBlastRadius,
};
