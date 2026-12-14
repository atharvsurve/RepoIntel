import { Activity, ChevronDown, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { RepoIntelClient } from "../api/client";
import { Badge, toneForStatus } from "../components/ui/Badge";
import type { Repository, RunSummary, TraceSpan, UsageResponse } from "../types/api";

export function ObservabilityPage({
  client,
  repo,
  usage,
}: {
  client: RepoIntelClient;
  repo: Repository | null;
  usage: UsageResponse | null;
}) {
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [selectedRunId, setSelectedRunId] = useState("");
  const [spans, setSpans] = useState<TraceSpan[]>([]);
  const [selectedSpan, setSelectedSpan] = useState<TraceSpan | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    void client.listRuns(repo?.id, 30).then((res) => {
      setRuns(res.items);
      if (res.items.length > 0) setSelectedRunId(res.items[0].id);
    });
  }, [repo?.id]);

  useEffect(() => {
    if (!selectedRunId) return;
    void client.getRunTrace(selectedRunId).then((tr) => {
      setSpans(tr.spans);
      setSelectedSpan(tr.spans[0] ?? null);
    });
  }, [selectedRunId]);

  const latencyData = spans
    .filter((s) => typeof s.duration_ms === "number" && s.duration_ms > 0)
    .map((s) => ({ name: s.name, ms: Math.round(s.duration_ms ?? 0) }));

  const activeRun = runs.find((r) => r.id === selectedRunId);
  const tokenData = Object.entries(activeRun?.tokens_by_agent ?? {}).map(([agent, tokens]) => ({
    agent,
    tokens,
  }));

  const roots = spans.filter((s) => !s.parent_span_id);
  const childrenOf = (pid: string) => spans.filter((s) => s.parent_span_id === pid);

  const renderSpanNode = (sp: TraceSpan, depth = 0) => {
    const kids = childrenOf(sp.span_id);
    const isOpen = expanded[sp.span_id] ?? true;
    return (
      <div key={sp.span_id} style={{ marginLeft: depth * 16 }}>
        <button
          type="button"
          onClick={() => {
            setSelectedSpan(sp);
            setExpanded((e) => ({ ...e, [sp.span_id]: !isOpen }));
          }}
          className={`mb-1 flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
            selectedSpan?.span_id === sp.span_id
              ? "border-cyan-400/60 bg-cyan-500/10 text-white"
              : "border-[#252D3A] bg-[#141A24] text-slate-300 hover:border-slate-600"
          }`}
        >
          <span className="flex items-center gap-1.5 font-mono text-[11px]">
            {kids.length > 0 ? (
              isOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />
            ) : (
              <span className="w-3" />
            )}
            {sp.name}
          </span>
          <span className="font-mono text-[10px] text-slate-400">
            {sp.duration_ms?.toFixed(1) ?? "0"} ms
          </span>
        </button>
        {isOpen && kids.map((k) => renderSpanNode(k, depth + 1))}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#252D3A] bg-[#10141D] p-4">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-cyan-400" />
          <h2 className="text-sm font-semibold text-white">Observability &amp; Trace Explorer</h2>
          {activeRun && <Badge tone={toneForStatus(activeRun.status)}>{activeRun.status}</Badge>}
        </div>
        <select
          value={selectedRunId}
          onChange={(e) => setSelectedRunId(e.target.value)}
          className="rounded-lg border border-[#252D3A] bg-[#141A24] px-3 py-1.5 font-mono text-xs text-slate-200"
        >
          {runs.map((r) => (
            <option key={r.id} value={r.id}>
              {r.id} — {r.tokens_total} tok ({r.latency_ms.toFixed(0)}ms)
            </option>
          ))}
        </select>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[#252D3A] bg-[#10141D] p-4">
          <div className="mb-2 text-xs font-semibold text-white">Span Latency Breakdown (ms)</div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={latencyData}>
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: "#10141D", borderColor: "#252D3A" }} />
                <Bar dataKey="ms" fill="#22D3EE" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[#252D3A] bg-[#10141D] p-4">
          <div className="mb-2 text-xs font-semibold text-white">
            Tokens by Agent (Total Workspace Cost: ${usage?.total_cost_usd.toFixed(5) ?? "0.00000"})
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tokenData}>
                <XAxis dataKey="agent" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: "#10141D", borderColor: "#252D3A" }} />
                <Bar dataKey="tokens" fill="#7C5CFF" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Expandable Trace Tree + Span Metadata */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-xl border border-[#252D3A] bg-[#10141D] p-4">
          <div className="mb-3 text-xs font-semibold text-white">
            Span Tree ({spans.length} spans)
          </div>
          <div className="max-h-96 overflow-y-auto">
            {(roots.length > 0 ? roots : spans).map((s) => renderSpanNode(s, 0))}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl border border-[#252D3A] bg-[#10141D] p-4">
          <div className="mb-3 text-xs font-semibold text-white">Span Metadata Inspector</div>
          {selectedSpan ? (
            <pre className="max-h-96 overflow-auto rounded-lg border border-[#252D3A] bg-[#090B10] p-3 font-mono text-[11px] text-slate-300">
              {JSON.stringify(selectedSpan, null, 2)}
            </pre>
          ) : (
            <div className="text-xs text-slate-500">Select a span to inspect attributes.</div>
          )}
        </div>
      </div>
    </div>
  );
}
