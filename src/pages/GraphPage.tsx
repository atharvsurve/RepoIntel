import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { GitFork, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { RepoIntelClient } from "../api/client";
import { ApiError } from "../api/client";
import { Badge } from "../components/ui/Badge";
import type { GraphEdge, GraphNode, Repository } from "../types/api";

interface ArchNodeData extends Record<string, unknown> {
  label: string;
  filePath: string;
  nodeType: string;
  dimmed: boolean;
}

function ArchNode({ data, selected }: NodeProps<Node<ArchNodeData>>) {
  const accent =
    data.nodeType === "class" || data.nodeType === "interface"
      ? "border-violet-500/60 bg-[#17152B]"
      : data.nodeType === "test"
        ? "border-emerald-500/50 bg-[#111D1B]"
        : "border-cyan-500/40 bg-[#141A24]";

  return (
    <div
      className={`min-w-[180px] rounded-xl border px-3 py-2 shadow-md transition ${accent} ${
        data.dimmed ? "opacity-25" : "opacity-100"
      } ${selected ? "ring-2 ring-cyan-400" : ""}`}
    >
      <Handle type="target" position={Position.Left} className="!bg-slate-500" />
      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-mono text-xs font-semibold text-white">{data.label}</span>
        <span className="rounded bg-black/30 px-1.5 py-0.5 text-[9px] uppercase text-slate-400">
          {data.nodeType}
        </span>
      </div>
      <div className="mt-1 truncate font-mono text-[10px] text-slate-400">{data.filePath}</div>
      <Handle type="source" position={Position.Right} className="!bg-slate-500" />
    </div>
  );
}

const NODE_TYPES = { archNode: ArchNode };

export function GraphPage({
  client,
  repo,
}: {
  client: RepoIntelClient;
  repo: Repository | null;
}) {
  const [filePrefix, setFilePrefix] = useState("src/");
  const [relType, setRelType] = useState("");
  const [limit, setLimit] = useState(50);
  const [search, setSearch] = useState("");
  const [rawNodes, setRawNodes] = useState<GraphNode[]>([]);
  const [rawEdges, setRawEdges] = useState<GraphEdge[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadGraph = async () => {
    if (!repo || repo.status !== "ready") return;
    setError(null);
    try {
      const res = await client.getGraph(repo.id, {
        file_prefix: filePrefix || undefined,
        relationship_type: relType || undefined,
        limit,
      });
      setRawNodes(res.nodes);
      setRawEdges(res.edges);
      setSelectedId(res.nodes[0]?.id ?? null);
    } catch (e) {
      if (e instanceof ApiError) setError(e.message);
    }
  };

  useEffect(() => {
    void loadGraph();
  }, [repo?.id, repo?.status]);

  const { nodes, edges } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const neighborIds = new Set<string>();
    if (selectedId) {
      neighborIds.add(selectedId);
      for (const e of rawEdges) {
        if (e.source === selectedId) neighborIds.add(e.target);
        if (e.target === selectedId) neighborIds.add(e.source);
      }
    }

    const cols = Math.max(2, Math.ceil(Math.sqrt(Math.max(1, rawNodes.length))));
    const flowNodes: Node<ArchNodeData>[] = rawNodes.map((n, i) => {
      const matchSearch =
        !q || n.qualified_name.toLowerCase().includes(q) || n.file_path.toLowerCase().includes(q);
      const matchFocus = !selectedId || neighborIds.has(n.id);
      return {
        id: n.id,
        type: "archNode",
        position: { x: (i % cols) * 250, y: Math.floor(i / cols) * 110 },
        data: {
          label: n.qualified_name.split(".").slice(-2).join("."),
          filePath: n.file_path,
          nodeType: n.node_type,
          dimmed: !(matchSearch && matchFocus),
        },
      };
    });

    const flowEdges: Edge[] = rawEdges.map((e, i) => {
      const highlighted = selectedId && (e.source === selectedId || e.target === selectedId);
      return {
        id: `${e.source}-${e.target}-${i}`,
        source: e.source,
        target: e.target,
        label: e.relationship_type,
        animated: Boolean(highlighted),
        style: {
          stroke: highlighted ? "#22D3EE" : "#475569",
          strokeWidth: highlighted ? 2 : 1.2,
          opacity: selectedId && !highlighted ? 0.25 : 0.9,
        },
        labelStyle: { fill: "#94a3b8", fontSize: 10 },
      };
    });

    return { nodes: flowNodes, edges: flowEdges };
  }, [rawNodes, rawEdges, search, selectedId]);

  const selectedNode = rawNodes.find((n) => n.id === selectedId) ?? null;
  const incoming = rawEdges.filter((e) => e.target === selectedId);
  const outgoing = rawEdges.filter((e) => e.source === selectedId);

  if (!repo) {
    return (
      <div className="rounded-xl border border-[#252D3A] bg-[#10141D] p-8 text-center text-sm text-slate-400">
        Select a ready repository to explore its architecture graph.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[#252D3A] bg-[#10141D] p-3.5">
        <GitFork className="h-4 w-4 text-violet-400" />
        <input
          value={filePrefix}
          onChange={(e) => setFilePrefix(e.target.value)}
          placeholder="File prefix (e.g. src/)"
          className="rounded-lg border border-[#252D3A] bg-[#090B10] px-2.5 py-1.5 text-xs text-slate-200"
        />
        <select
          value={relType}
          onChange={(e) => setRelType(e.target.value)}
          className="rounded-lg border border-[#252D3A] bg-[#141A24] px-2.5 py-1.5 text-xs text-slate-200"
        >
          <option value="">All Relationships</option>
          <option value="calls">calls</option>
          <option value="implements">implements</option>
          <option value="inherits">inherits</option>
          <option value="tests">tests</option>
          <option value="imports">imports</option>
        </select>
        <input
          type="number"
          min={5}
          max={200}
          value={limit}
          onChange={(e) => setLimit(Number(e.target.value))}
          className="w-20 rounded-lg border border-[#252D3A] bg-[#090B10] px-2.5 py-1.5 text-xs text-slate-200"
        />
        <button
          type="button"
          onClick={() => void loadGraph()}
          className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500"
        >
          Apply Filter
        </button>
        <div className="ml-auto flex items-center gap-2 rounded-lg border border-[#252D3A] bg-[#090B10] px-2.5 py-1.5">
          <Search className="h-3.5 w-3.5 text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Highlight node..."
            className="bg-transparent text-xs text-slate-200 focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-9 h-[560px] overflow-hidden rounded-xl border border-[#252D3A] bg-[#090B10]">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={NODE_TYPES}
            onNodeClick={(_e, n) => setSelectedId((prev) => (prev === n.id ? null : n.id))}
            fitView
          >
            <Background color="#1E293B" gap={20} />
            <MiniMap />
            <Controls />
          </ReactFlow>
        </div>

        <div className="xl:col-span-3 rounded-xl border border-[#252D3A] bg-[#10141D] p-4 text-xs">
          <div className="mb-3 flex items-center justify-between border-b border-[#252D3A] pb-2">
            <span className="font-semibold text-white">Node Inspector</span>
            {selectedId && (
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="text-[11px] text-cyan-400 hover:underline"
              >
                Reset Focus
              </button>
            )}
          </div>
          {selectedNode ? (
            <div className="space-y-3">
              <div>
                <div className="font-mono text-sm font-semibold text-white">
                  {selectedNode.qualified_name}
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-400">
                  {selectedNode.file_path}
                </div>
                <div className="mt-1.5">
                  <Badge tone="violet">{selectedNode.node_type}</Badge>
                </div>
              </div>
              <div>
                <div className="mb-1 text-[10px] uppercase text-slate-500">
                  Incoming ({incoming.length})
                </div>
                <div className="max-h-36 space-y-1 overflow-y-auto">
                  {incoming.map((e, i) => (
                    <div key={i} className="rounded bg-[#141A24] px-2 py-1 font-mono text-[10px] text-slate-300">
                      {e.relationship_type} ← {e.source}
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1 text-[10px] uppercase text-slate-500">
                  Outgoing ({outgoing.length})
                </div>
                <div className="max-h-36 space-y-1 overflow-y-auto">
                  {outgoing.map((e, i) => (
                    <div key={i} className="rounded bg-[#141A24] px-2 py-1 font-mono text-[10px] text-slate-300">
                      {e.relationship_type} → {e.target}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-slate-500">Click any node in the graph to inspect dependencies.</div>
          )}
        </div>
      </div>
    </div>
  );
}
