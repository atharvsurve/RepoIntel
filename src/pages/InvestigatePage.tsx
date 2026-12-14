import {
  Background,
  Controls,
  Handle,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Bot,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { RepoIntelClient } from "../api/client";
import { ApiError } from "../api/client";
import { Badge, toneForStatus } from "../components/ui/Badge";
import { CodeBlock } from "../components/ui/CodeBlock";
import { MarkdownAnswer } from "../components/ui/MarkdownAnswer";
import type {
  EvidenceItem,
  ProvidersMeta,
  Repository,
  RunDetail,
  RunSummary,
  SseEvent,
  TraceSpan,
} from "../types/api";

type AgentStatus = "idle" | "running" | "completed" | "failed" | "retrying";

interface AgentNodeData extends Record<string, unknown> {
  label: string;
  role: string;
  status: AgentStatus;
  latencyMs?: number;
  tokens?: number;
  toolCalls?: number;
  currentTask?: string;
}

const WORKFLOW_DEFS: Array<{ id: string; label: string; role: string; spanKey: string }> = [
  { id: "query", label: "User Query", role: "Task Input", spanKey: "run" },
  { id: "input_guard", label: "Input Guard", role: "Prompt Screening", spanKey: "guardrail:input" },
  { id: "router", label: "Router Agent", role: "Task Classification", spanKey: "agent:router" },
  { id: "base_context", label: "Context Assembler", role: "Hybrid + RRF Seeds", spanKey: "base_context" },
  { id: "planner", label: "Planner Agent", role: "Sub-question Plan", spanKey: "agent:planner" },
  { id: "retriever", label: "Retriever Agent", role: "Bounded Tool Loop", spanKey: "agent:retriever" },
  { id: "tools", label: "Tool Runner", role: "Sandboxed Tools", spanKey: "tool:" },
  { id: "analyst", label: "Analyst Agent", role: "Grounded Synthesis", spanKey: "agent:analyst" },
  { id: "verifier", label: "Verifier Agent", role: "Grounding & Coverage", spanKey: "agent:verifier" },
  { id: "output_guard", label: "Output Sanitizer", role: "Secret Redaction", spanKey: "guardrail:grounding" },
  { id: "final", label: "Final Answer", role: "Verified Output", spanKey: "finalize" },
];

function AgentWorkflowNode({ data, selected }: NodeProps<Node<AgentNodeData>>) {
  const statusStyles: Record<AgentStatus, string> = {
    idle: "border-[#252D3A] bg-[#141A24] text-slate-300",
    running: "border-violet-400 bg-violet-950/50 text-white agent-active-glow",
    completed: "border-emerald-500/50 bg-[#111D1B] text-slate-100",
    failed: "border-rose-500/60 bg-rose-950/30 text-rose-100",
    retrying: "border-amber-400/60 bg-amber-950/30 text-amber-100",
  };

  return (
    <div
      className={`min-w-[210px] rounded-xl border px-3.5 py-2.5 shadow-lg transition ${
        statusStyles[data.status]
      } ${selected ? "ring-2 ring-cyan-400/70" : ""}`}
    >
      <Handle type="target" position={Position.Top} className="!bg-slate-500" />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bot className="h-3.5 w-3.5 text-violet-400" />
          <span className="text-xs font-semibold">{data.label}</span>
        </div>
        {data.status === "running" && <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-300" />}
        {data.status === "completed" && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
        {data.status === "failed" && <XCircle className="h-3.5 w-3.5 text-rose-400" />}
      </div>
      <div className="mt-0.5 text-[10px] text-slate-400">{data.role}</div>
      {(data.latencyMs !== undefined || data.tokens !== undefined || data.toolCalls !== undefined) && (
        <div className="mt-2 flex items-center gap-2.5 border-t border-white/5 pt-1.5 font-mono text-[10px] text-slate-400">
          {data.latencyMs !== undefined && <span>{data.latencyMs.toFixed(0)}ms</span>}
          {data.tokens !== undefined && data.tokens > 0 && <span>{data.tokens} tok</span>}
          {data.toolCalls !== undefined && data.toolCalls > 0 && <span>{data.toolCalls} tools</span>}
        </div>
      )}
      <Handle type="source" position={Position.Bottom} className="!bg-slate-500" />
    </div>
  );
}

const NODE_TYPES = { agentNode: AgentWorkflowNode };

export function InvestigatePage({
  client,
  repo,
  meta,
  onOpenEvidenceInExplorer,
  onNotify,
}: {
  client: RepoIntelClient;
  repo: Repository | null;
  meta: ProvidersMeta | null;
  onOpenEvidenceInExplorer: (filePath: string, startLine: number, endLine: number) => void;
  onNotify: (msg: string) => void;
}) {
  const [query, setQuery] = useState(
    "Trace the complete booking lifecycle from the controller to payment confirmation.",
  );
  const [taskPreset, setTaskPreset] = useState<"Ask" | "Flow Trace" | "Code Review" | "Impact Analysis">(
    "Flow Trace",
  );
  const [mode, setMode] = useState<"multiagent" | "baseline">("multiagent");
  const [provider, setProvider] = useState(meta?.default_provider ?? "ollama");
  const [allowCloud, setAllowCloud] = useState(Boolean(meta?.server_allow_cloud));
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<string>("");
  const [detail, setDetail] = useState<RunDetail | null>(null);
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [spans, setSpans] = useState<TraceSpan[]>([]);
  const [events, setEvents] = useState<SseEvent[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string>("analyst");
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (meta?.default_provider) setProvider(meta.default_provider);
  }, [meta?.default_provider]);

  const loadRuns = async () => {
    if (!repo) return;
    try {
      const res = await client.listRuns(repo.id, 20);
      setRuns(res.items);
      if (!selectedRunId && res.items.length > 0) setSelectedRunId(res.items[0].id);
    } catch (e) {
      if (e instanceof ApiError) setError(e.message);
    }
  };

  const loadRunArtifacts = async (runId: string) => {
    if (!runId) return;
    try {
      const [d, ev, tr] = await Promise.all([
        client.getRun(runId),
        client.getRunEvidence(runId).catch(() => []),
        client.getRunTrace(runId).catch(() => ({ run_id: runId, spans: [] })),
      ]);
      setDetail(d);
      setEvidence(ev);
      setSpans(tr.spans);
    } catch (e) {
      if (e instanceof ApiError) setError(e.message);
    }
  };

  useEffect(() => {
    void loadRuns();
  }, [repo?.id]);

  useEffect(() => {
    if (selectedRunId) void loadRunArtifacts(selectedRunId);
  }, [selectedRunId]);

  const handleStart = async () => {
    if (!repo || !query.trim()) return;
    setError(null);
    setEvents([]);
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const taskType = taskPreset === "Code Review" ? "review" : "ask";
    const fullQuery =
      taskPreset === "Impact Analysis"
        ? `Analyze downstream impact and callers for: ${query.trim()}`
        : query.trim();

    try {
      const created = await client.createRun(repo.id, {
        task_type: taskType,
        query: fullQuery,
        mode,
        engine: "langgraph",
        provider,
        allow_cloud: allowCloud,
      });
      setSelectedRunId(created.id);
      setStreaming(true);
      onNotify(`Started ${taskPreset} run ${created.id}`);
      await client.streamRunEvents(
        created.id,
        (ev) => setEvents((prev) => [...prev, ev]),
        ctrl.signal,
      );
      setStreaming(false);
      await loadRuns();
      await loadRunArtifacts(created.id);
    } catch (e) {
      setStreaming(false);
      if (e instanceof Error && e.name !== "AbortError") setError(e.message);
    }
  };

  const { flowNodes, flowEdges } = useMemo(() => {
    const completedNodes = new Set<string>();
    let activeNode: string | null = null;
    let failedNode: string | null = null;

    for (const ev of events) {
      const node = String(ev.data.payload?.node ?? ev.data.payload?.agent ?? "");
      if (ev.event === "agent.started" && node) activeNode = node;
      if (ev.event === "agent.completed" && node) {
        completedNodes.add(node);
        if (activeNode === node) activeNode = null;
      }
      if (ev.event === "run.failed") failedNode = node || "analyst";
      if (ev.event === "run.completed") {
        completedNodes.add("final");
        activeNode = null;
      }
    }

    const toolSpans = spans.filter((s) => s.kind === "tool" || s.name.startsWith("tool:"));
    const nodes: Node<AgentNodeData>[] = WORKFLOW_DEFS.map((def, idx) => {
      const matchingSpans = spans.filter((s) =>
        def.spanKey.endsWith(":") ? s.name.startsWith(def.spanKey) : s.name === def.spanKey,
      );
      const latencyMs = matchingSpans.reduce((acc, s) => acc + (s.duration_ms ?? 0), 0);
      const agentKey = def.id;
      const tokens = detail?.tokens_by_agent?.[agentKey] ?? 0;

      let status: AgentStatus = "idle";
      if (failedNode === def.id) status = "failed";
      else if (activeNode === def.id && streaming) status = "running";
      else if (
        completedNodes.has(def.id) ||
        matchingSpans.length > 0 ||
        (detail?.status === "completed" && def.id === "final")
      ) {
        status = "completed";
      } else if (def.id === "query" && detail) {
        status = "completed";
      }

      return {
        id: def.id,
        type: "agentNode",
        position: { x: idx % 2 === 0 ? 40 : 280, y: idx * 96 },
        data: {
          label: def.label,
          role: def.role,
          status,
          latencyMs: matchingSpans.length > 0 ? latencyMs : undefined,
          tokens: tokens > 0 ? tokens : undefined,
          toolCalls: def.id === "tools" ? toolSpans.length : undefined,
          currentTask: detail?.query,
        },
      };
    });

    const edges: Edge[] = WORKFLOW_DEFS.slice(0, -1).map((def, idx) => {
      const next = WORKFLOW_DEFS[idx + 1];
      const isLive = streaming && (activeNode === next.id || activeNode === def.id);
      return {
        id: `${def.id}-${next.id}`,
        source: def.id,
        target: next.id,
        animated: isLive,
        style: {
          stroke: isLive ? "#22D3EE" : "#334155",
          strokeWidth: isLive ? 2.2 : 1.5,
        },
      };
    });

    return { flowNodes: nodes, flowEdges: edges };
  }, [events, spans, detail, streaming]);

  const selectedDef = WORKFLOW_DEFS.find((d) => d.id === selectedNodeId) ?? WORKFLOW_DEFS[0];
  const selectedSpans = spans.filter((s) =>
    selectedDef.spanKey.endsWith(":")
      ? s.name.startsWith(selectedDef.spanKey)
      : s.name === selectedDef.spanKey,
  );

  if (!repo) {
    return (
      <div className="rounded-xl border border-[#252D3A] bg-[#10141D] p-8 text-center text-sm text-slate-400">
        Select or ingest a repository in <strong className="text-white">Repositories</strong> to start an AI Investigation.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Query Command Bar */}
      <div className="rounded-xl border border-[#252D3A] bg-[#10141D] p-4 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-violet-400" />
            <h2 className="text-sm font-semibold text-white">AI Investigation Workspace</h2>
            <Badge tone="violet">LangGraph</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {(["Ask", "Flow Trace", "Code Review", "Impact Analysis"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setTaskPreset(p)}
                className={`rounded-lg border px-2.5 py-1 transition ${
                  taskPreset === p
                    ? "border-violet-500/50 bg-violet-500/20 text-violet-200"
                    : "border-[#252D3A] bg-[#141A24] text-slate-400 hover:text-white"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row">
          <textarea
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            rows={2}
            placeholder="Ask a question, trace a flow, or request a security/PR review..."
            className="flex-1 rounded-lg border border-[#252D3A] bg-[#090B10] px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as "multiagent" | "baseline")}
              className="rounded-lg border border-[#252D3A] bg-[#141A24] px-2.5 py-2 text-xs text-slate-200"
            >
              <option value="multiagent">Multi-Agent</option>
              <option value="baseline">Baseline</option>
            </select>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="rounded-lg border border-[#252D3A] bg-[#141A24] px-2.5 py-2 text-xs text-slate-200"
            >
              {(meta?.providers ?? ["ollama", "openrouter", "gemini"]).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-1.5 rounded-lg border border-[#252D3A] bg-[#141A24] px-2.5 py-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={allowCloud}
                onChange={(e) => setAllowCloud(e.target.checked)}
                className="accent-violet-500"
              />
              Cloud
            </label>
            <button
              type="button"
              disabled={streaming}
              onClick={() => void handleStart()}
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-violet-600/20 transition hover:from-violet-500 hover:to-indigo-500 disabled:opacity-50"
            >
              {streaming ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              {streaming ? "Investigating..." : "Investigate"}
            </button>
          </div>
        </div>
        {error && (
          <div className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {error}
          </div>
        )}
      </div>

      {/* Centerpiece: React Flow Agent Graph + Right Inspector */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-8 rounded-xl border border-[#252D3A] bg-[#10141D] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#252D3A] px-4 py-2.5">
            <span className="text-xs font-semibold text-slate-200">
              Agent Execution Graph (click any node to inspect)
            </span>
            <div className="flex items-center gap-2">
              {runs.length > 0 && (
                <select
                  value={selectedRunId}
                  onChange={(e) => setSelectedRunId(e.target.value)}
                  className="rounded border border-[#252D3A] bg-[#141A24] px-2 py-1 font-mono text-[11px] text-slate-300"
                >
                  {runs.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.id} — {r.status} ({r.task_type})
                    </option>
                  ))}
                </select>
              )}
              {selectedRunId && (
                <>
                  <button
                    type="button"
                    onClick={() => void client.cancelRun(selectedRunId).then(() => loadRunArtifacts(selectedRunId))}
                    title="Cancel run"
                    className="rounded border border-[#252D3A] bg-[#141A24] p-1 text-slate-400 hover:text-rose-400"
                  >
                    <Square className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void client.resumeRun(selectedRunId).then(() => loadRunArtifacts(selectedRunId))}
                    title="Resume from checkpoint"
                    className="rounded border border-[#252D3A] bg-[#141A24] p-1 text-slate-400 hover:text-cyan-300"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>
          <div className="h-[460px] w-full bg-[#090B10]">
            <ReactFlow
              nodes={flowNodes}
              edges={flowEdges}
              nodeTypes={NODE_TYPES}
              onNodeClick={(_e, node) => setSelectedNodeId(node.id)}
              fitView
            >
              <Background color="#1E293B" gap={20} />
              <Controls />
            </ReactFlow>
          </div>
        </div>

        {/* Right Node Inspector */}
        <div className="xl:col-span-4 flex flex-col rounded-xl border border-[#252D3A] bg-[#10141D] p-4">
          <div className="flex items-center justify-between border-b border-[#252D3A] pb-2.5">
            <div>
              <div className="text-xs font-semibold text-white">{selectedDef.label}</div>
              <div className="text-[11px] text-slate-400">{selectedDef.role}</div>
            </div>
            <Badge tone="cyan">Inspector</Badge>
          </div>

          <div className="mt-3 flex-1 space-y-3 overflow-y-auto text-xs">
            <div className="rounded-lg border border-[#252D3A] bg-[#141A24] p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Task / Input</div>
              <div className="mt-1 text-slate-200">{detail?.query ?? query}</div>
            </div>

            {selectedSpans.length > 0 ? (
              selectedSpans.map((sp) => (
                <div key={sp.span_id} className="rounded-lg border border-[#252D3A] bg-[#141A24] p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] text-cyan-300">{sp.name}</span>
                    <span className="font-mono text-[10px] text-slate-400">
                      {sp.duration_ms?.toFixed(1) ?? "0"} ms
                    </span>
                  </div>
                  <pre className="mt-2 max-h-40 overflow-auto rounded bg-[#090B10] p-2 font-mono text-[10px] text-slate-300">
                    {JSON.stringify(sp.attributes, null, 2)}
                  </pre>
                </div>
              ))
            ) : (
              <div className="rounded-lg border border-dashed border-[#252D3A] p-4 text-center text-slate-500">
                No recorded span for <span className="font-mono">{selectedDef.label}</span> in the active run yet.
              </div>
            )}

            {detail?.error_detail && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-rose-300">
                {detail.error_detail}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Timeline + Answer */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Chronological Timeline */}
        <div className="lg:col-span-4 rounded-xl border border-[#252D3A] bg-[#10141D] p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-white">
            <Clock className="h-3.5 w-3.5 text-cyan-400" />
            Investigation Timeline
          </div>
          <div className="max-h-80 space-y-2 overflow-y-auto pr-1 text-xs">
            {events.length === 0 && spans.length === 0 && (
              <div className="text-slate-500">Run an investigation or select a run to view timeline.</div>
            )}
            {events.map((ev, i) => (
              <div key={i} className="flex items-start gap-2.5 rounded-lg border border-[#252D3A] bg-[#141A24] p-2.5">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-cyan-400" />
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[11px] text-white">{ev.event}</div>
                  <div className="truncate text-[10px] text-slate-400">
                    {JSON.stringify(ev.data.payload ?? {})}
                  </div>
                </div>
              </div>
            ))}
            {events.length === 0 &&
              spans.map((sp) => (
                <div key={sp.span_id} className="flex items-center justify-between rounded-lg border border-[#252D3A] bg-[#141A24] px-3 py-2">
                  <span className="font-mono text-[11px] text-slate-200">{sp.name}</span>
                  <span className="font-mono text-[10px] text-slate-400">
                    {sp.duration_ms?.toFixed(0) ?? 0}ms
                  </span>
                </div>
              ))}
          </div>
        </div>

        {/* Grounded Answer */}
        <div className="lg:col-span-8 rounded-xl border border-[#252D3A] bg-[#10141D] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#252D3A] pb-2.5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span className="text-xs font-semibold text-white">Grounded Investigation Output</span>
              {detail && (
                <>
                  <Badge tone={toneForStatus(detail.verification_status)}>
                    {detail.verification_status}
                  </Badge>
                  {detail.stop_reason && <Badge tone="slate">{detail.stop_reason}</Badge>}
                </>
              )}
            </div>
            {detail && (
              <div className="flex items-center gap-3 font-mono text-[11px] text-slate-400">
                <span>{detail.tokens_total} tokens</span>
                <span>${detail.cost_usd.toFixed(5)}</span>
                <span>{detail.latency_ms.toFixed(0)} ms</span>
              </div>
            )}
          </div>
          <div className="max-h-[600px] overflow-y-auto pr-1">
            <MarkdownAnswer content={detail?.answer ?? ""} />
          </div>
        </div>
      </div>

      {/* Evidence Explorer */}
      <div className="rounded-xl border border-[#252D3A] bg-[#10141D] p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Evidence Explorer ({evidence.length} items)
          </h3>
        </div>
        {evidence.length === 0 ? (
          <div className="text-xs text-slate-500">No evidence snippets attached to this run.</div>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {evidence.map((ev) => (
              <div key={ev.evidence_id} className="rounded-xl border border-[#252D3A] bg-[#141A24] p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Badge tone="cyan">{ev.evidence_id}</Badge>
                    <span className="truncate font-mono text-xs text-slate-200">
                      {ev.file_path}:{ev.start_line}-{ev.end_line}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenEvidenceInExplorer(ev.file_path, ev.start_line, ev.end_line)}
                    className="inline-flex shrink-0 items-center gap-1 rounded border border-[#252D3A] bg-[#090B10] px-2 py-1 text-[11px] text-cyan-300 hover:border-cyan-500/50"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Open
                  </button>
                </div>
                {ev.qualified_name && (
                  <div className="mb-2 font-mono text-[11px] text-violet-300">{ev.qualified_name}</div>
                )}
                <CodeBlock code={ev.content} startLine={ev.start_line} maxHeight="max-h-48" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
