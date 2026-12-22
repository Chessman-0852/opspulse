import { useMemo, useState } from "react";

const NODE_W = 166;
const NODE_H = 58;
const COL_GAP = 72;
const ROW_GAP = 22;
const PAD_X = 24;
const PAD_Y = 24;

const toId = (val) => String(val?._id ?? val);

const buildTopologyGraph = (services) => {
  const map = new Map();
  const upstreamMap = new Map();
  const downstreamMap = new Map();

  for (const svc of services) {
    const id = toId(svc._id ?? svc.id);
    map.set(id, {
      id,
      name: svc.name,
      environment: svc.environment,
      status: svc.status,
    });
    upstreamMap.set(id, []);
    downstreamMap.set(id, []);
  }

  const edges = [];
  const edgeKeys = new Set();

  for (const svc of services) {
    const dependentId = toId(svc._id ?? svc.id);
    for (const dep of svc.dependsOn || []) {
      const upstreamId = toId(dep);
      if (!map.has(upstreamId)) continue;
      upstreamMap.get(dependentId).push(upstreamId);
      downstreamMap.get(upstreamId).push(dependentId);
      const key = `${upstreamId}->${dependentId}`;
      if (!edgeKeys.has(key)) {
        edgeKeys.add(key);
        edges.push({ from: upstreamId, to: dependentId });
      }
    }
  }

  // Compute longest upstream path depth (with cycle-safe visiting guard).
  const memo = new Map();
  const visiting = new Set();

  const getDepth = (id) => {
    if (memo.has(id)) return memo.get(id);
    if (visiting.has(id)) return 0;
    visiting.add(id);
    const deps = upstreamMap.get(id) || [];
    let maxParent = -1;
    for (const d of deps) {
      maxParent = Math.max(maxParent, getDepth(d));
    }
    visiting.delete(id);
    const depth = maxParent + 1;
    memo.set(id, depth);
    return depth;
  };

  const nodes = [...map.values()].map((node) => ({
    ...node,
    layer: getDepth(node.id),
  }));

  return { nodes, edges, upstreamMap, downstreamMap };
};

const layoutColumns = (nodes, layerKey) => {
  const columns = new Map();
  let maxLayer = 0;

  for (const node of nodes) {
    const col = node[layerKey] ?? 0;
    maxLayer = Math.max(maxLayer, col);
    if (!columns.has(col)) columns.set(col, []);
    columns.get(col).push(node);
  }

  let maxRows = 1;
  for (const colNodes of columns.values()) {
    colNodes.sort((a, b) => a.name.localeCompare(b.name));
    maxRows = Math.max(maxRows, colNodes.length);
  }

  const totalHeight =
    PAD_Y * 2 + maxRows * NODE_H + Math.max(0, maxRows - 1) * ROW_GAP;
  const totalWidth =
    PAD_X * 2 + (maxLayer + 1) * NODE_W + maxLayer * COL_GAP;

  const positioned = new Map();
  for (const [col, colNodes] of columns.entries()) {
    const colHeight =
      colNodes.length * NODE_H + Math.max(0, colNodes.length - 1) * ROW_GAP;
    const startY = (totalHeight - colHeight) / 2;
    const x = PAD_X + col * (NODE_W + COL_GAP);

    colNodes.forEach((node, idx) => {
      positioned.set(node.id, {
        ...node,
        x,
        y: startY + idx * (NODE_H + ROW_GAP),
      });
    });
  }

  return { positioned, width: totalWidth, height: totalHeight };
};

const getHopStyle = (hop) => {
  if (hop === 0) {
    return {
      rect: "fill-rose-500/20 stroke-rose-500",
      badge: "fill-rose-500 text-white",
      label: "FAULT · HOP 0",
    };
  }
  if (hop === 1) {
    return {
      rect: "fill-amber-500/15 stroke-amber-500",
      badge: "fill-amber-500 text-slate-950",
      label: "DIRECT · HOP 1",
    };
  }
  return {
    rect: "fill-yellow-400/15 stroke-yellow-400",
    badge: "fill-yellow-400 text-slate-950",
    label: `IMPACT · HOP ${hop}`,
  };
};

const getStatusStroke = (status) => {
  if (status === "outage") return "stroke-rose-500";
  if (status === "degraded") return "stroke-amber-500";
  return "stroke-slate-400 dark:stroke-slate-600";
};

const truncateLabel = (text, max = 18) =>
  text && text.length > max ? `${text.slice(0, max - 1)}…` : text || "";

export default function BlastRadiusMap({
  mode = "blast-radius",
  blastRadius = null,
  services = [],
  onSelectNode = null,
}) {
  const [activeId, setActiveId] = useState(null);

  const graph = useMemo(() => {
    if (mode === "topology") {
      const built = buildTopologyGraph(services);
      const layout = layoutColumns(built.nodes, "layer");
      return {
        ...built,
        ...layout,
        impactedCount: null,
      };
    }

    const rawNodes = blastRadius?.nodes || [];
    const rawEdges = blastRadius?.edges || [];
    const layout = layoutColumns(rawNodes, "hop");
    return {
      nodes: rawNodes,
      edges: rawEdges,
      upstreamMap: new Map(),
      downstreamMap: new Map(),
      impactedCount: blastRadius?.impactedCount ?? 0,
      ...layout,
    };
  }, [mode, blastRadius, services]);

  const highlightedIds = useMemo(() => {
    if (mode !== "topology" || !activeId) return null;
    const set = new Set([activeId]);
    for (const u of graph.upstreamMap.get(activeId) || []) set.add(u);
    for (const d of graph.downstreamMap.get(activeId) || []) set.add(d);
    return set;
  }, [mode, activeId, graph]);

  if (mode === "blast-radius" && (!blastRadius || graph.impactedCount === 0)) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400">
        No downstream services depend on this service.
      </div>
    );
  }

  if (mode === "topology" && graph.nodes.length === 0) {
    return null;
  }

  const markerId =
    mode === "blast-radius" ? "arrow-blast" : "arrow-topology";
  const selectedNode = activeId ? graph.positioned.get(activeId) : null;

  return (
    <div className="space-y-2.5">
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-950/70">
        <svg
          viewBox={`0 0 ${graph.width} ${graph.height}`}
          className="h-auto max-h-80 w-full min-w-[260px]"
          role="img"
          aria-labelledby={`${markerId}-title ${markerId}-desc`}
        >
          <title id={`${markerId}-title`}>
            {mode === "blast-radius"
              ? "Incident blast radius dependency map"
              : "Service dependency topology graph"}
          </title>
          <desc id={`${markerId}-desc`}>
            {mode === "blast-radius"
              ? `${graph.impactedCount} downstream service(s) impacted from root outage.`
              : `${graph.nodes.length} services with ${graph.edges.length} directed dependency links.`}
          </desc>

          <defs>
            <marker
              id={markerId}
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path
                d="M 0 0 L 10 5 L 0 10 z"
                className={
                  mode === "blast-radius"
                    ? "fill-amber-500"
                    : "fill-cyan-500 dark:fill-cyan-400"
                }
              />
            </marker>
          </defs>

          {/* Directed edges (upstream -> downstream) */}
          {graph.edges.map((edge) => {
            const from = graph.positioned.get(edge.from);
            const to = graph.positioned.get(edge.to);
            if (!from || !to) return null;

            const x1 = from.x + NODE_W;
            const y1 = from.y + NODE_H / 2;
            const x2 = to.x;
            const y2 = to.y + NODE_H / 2;
            const dx = Math.max(28, (x2 - x1) * 0.5);
            const pathD = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2 - 2} ${y2}`;

            const dimmed =
              highlightedIds &&
              !(highlightedIds.has(edge.from) && highlightedIds.has(edge.to));
            const activeEdge =
              highlightedIds &&
              (edge.from === activeId || edge.to === activeId);

            return (
              <path
                key={`${edge.from}->${edge.to}`}
                d={pathD}
                fill="none"
                markerEnd={`url(#${markerId})`}
                strokeWidth={activeEdge ? 2.5 : 1.75}
                className={
                  mode === "blast-radius"
                    ? "stroke-amber-500/80"
                    : activeEdge
                    ? "stroke-cyan-500 dark:stroke-cyan-400"
                    : dimmed
                    ? "stroke-slate-300/40 dark:stroke-slate-700/40"
                    : "stroke-slate-400 dark:stroke-slate-600"
                }
              />
            );
          })}

          {/* Nodes */}
          {[...graph.positioned.values()].map((node) => {
            const isBlast = mode === "blast-radius";
            const hopStyle = isBlast ? getHopStyle(node.hop) : null;
            const isSelected = activeId === node.id;
            const dimmed = highlightedIds && !highlightedIds.has(node.id);

            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                tabIndex={0}
                role="button"
                aria-label={`${node.name} (${node.environment}, ${node.status})`}
                onMouseEnter={() => setActiveId(node.id)}
                onMouseLeave={() => setActiveId(null)}
                onFocus={() => setActiveId(node.id)}
                onBlur={() => setActiveId(null)}
                onClick={() => {
                  setActiveId(node.id);
                  if (onSelectNode) onSelectNode(node);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setActiveId(node.id);
                    if (onSelectNode) onSelectNode(node);
                  }
                }}
                className="cursor-pointer outline-none transition-opacity"
                style={{ opacity: dimmed ? 0.35 : 1 }}
              >
                <rect
                  width={NODE_W}
                  height={NODE_H}
                  rx="10"
                  strokeWidth={isSelected ? 2.5 : 1.75}
                  className={
                    isBlast
                      ? hopStyle.rect
                      : `fill-white dark:fill-slate-900 ${
                          isSelected
                            ? "stroke-cyan-500 dark:stroke-cyan-400"
                            : getStatusStroke(node.status)
                        }`
                  }
                />
                <text
                  x="12"
                  y="24"
                  className="fill-slate-900 text-[12px] font-semibold dark:fill-slate-100"
                >
                  {truncateLabel(node.name, 20)}
                </text>
                <text
                  x="12"
                  y="42"
                  className="fill-slate-500 font-mono text-[10px] uppercase dark:fill-slate-400"
                >
                  {isBlast
                    ? `${hopStyle.label}`
                    : `${node.environment} · ${node.status}`}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {mode === "blast-radius" ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            <strong className="font-mono text-amber-600 dark:text-amber-300">
              {graph.impactedCount}
            </strong>{" "}
            downstream service{graph.impactedCount === 1 ? "" : "s"} in blast
            radius
          </span>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              Fault
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              Hop 1
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-yellow-400" />
              Hop 2+
            </span>
          </div>
        </div>
      ) : (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {selectedNode
            ? `Highlighting neighbors of ${selectedNode.name} (${selectedNode.environment.toUpperCase()} · ${selectedNode.status}).`
            : "Arrows point from upstream dependency to downstream dependent service. Hover or click a node to highlight connected edges."}
        </p>
      )}
    </div>
  );
}
