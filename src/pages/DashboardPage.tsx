import {
  Activity,
  Bot,
  CheckCircle2,
  Cpu,
  Database,
  FileCode2,
  GitBranch,
  Layers,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { JobRecord, Repository, RunSummary, UsageResponse } from "../types/api";
import { Badge, toneForStatus } from "../components/ui/Badge";

const INDEX_STAGES = [
  { id: "repo", label: "Repository", desc: "Source workspace & Git commit snapshot" },
  { id: "scanner", label: "Scanner", desc: "Walks tracked files & detects languages" },
  { id: "safeguards", label: "Safeguards", desc: "Blocks .env, keys & secret patterns" },
  { id: "parser", label: "Parser", desc: "Tree-sitter AST extraction for symbols" },
  { id: "chunker", label: "Chunker", desc: "AST-aligned code chunks with spans" },
  { id: "embeddings", label: "Embeddings", desc: "FastEmbed / hash vector encoding" },
  { id: "sqlite", label: "SQLite / FTS5", desc: "Source-of-truth metadata & keyword index" },
  { id: "vector", label: "Vector Store", desc: "FAISS / Pinecone semantic index" },
  { id: "graph", label: "Dep Graph", desc: "NetworkX call, inheritance & test edges" },
];

const AGENTS = [
  { id: "router", name: "Router Agent", role: "Task & safety classification" },
  { id: "planner", name: "Planner Agent", role: "Sub-question decomposition" },
  { id: "retriever", name: "Retriever Agent", role: "Bounded hybrid tool loop" },
  { id: "analyst", name: "Analyst Agent", role: "Evidence-cited synthesis" },
  { id: "verifier", name: "Verifier Agent", role: "Deterministic & LLM grounding" },
];

export function DashboardPage({
  repo,
  runs,
  jobs,
  usage,
  onGoInvestigate,
}: {
  repo: Repository | null;
  runs: RunSummary[];
  jobs: JobRecord[];
  usage: UsageResponse | null;
  onGoInvestigate: () => void;
}) {
  const [selectedStage, setSelectedStage] = useState(INDEX_STAGES[0]);

  const langData = Object.entries(repo?.stats?.languages ?? {}).map(([name, count]) => ({
    name,
    count,
  }));

  const verifiedRuns = runs.filter((r) => r.verified).length;
  const groundedRate = runs.length > 0 ? Math.round((verifiedRuns / runs.length) * 100) : null;
  const avgLatency =
    runs.length > 0
      ? Math.round(runs.reduce((a, r) => a + r.latency_ms, 0) / runs.length)
      : null;

  const isIndexing = repo?.status === "indexing" || repo?.status === "cloning";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#252D3A] bg-gradient-to-r from-[#10141D] via-[#131926] to-[#17162B] p-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-semibold text-white">
              {repo ? repo.name : "Repository Intelligence"}
            </h1>
            {repo && (
              <Badge tone={toneForStatus(repo.status)} pulse={isIndexing}>
                {repo.status}
              </Badge>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-400">
            {repo
              ? `ID: ${repo.id} · Source: ${repo.source_type} · Created: ${new Date(repo.created_at).toLocaleString()}`
              : "Upload a ZIP or clone an HTTPS Git repository to inspect architecture health."}
          </p>
        </div>
        <button
          type="button"
          onClick={onGoInvestigate}
          className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-violet-600/20 hover:bg-violet-500"
        >
          Open AI Investigation →
        </button>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        {[
          { label: "Total Files", value: repo?.stats.files ?? 0, icon: FileCode2 },
          { label: "Extracted Symbols", value: repo?.stats.symbols ?? 0, icon: Layers },
          { label: "Code Chunks", value: repo?.stats.chunks ?? 0, icon: Database },
          {
            label: "Grounded Rate",
            value: groundedRate !== null ? `${groundedRate}%` : "No runs",
            icon: ShieldCheck,
          },
          {
            label: "Avg Latency",
            value: avgLatency !== null ? `${avgLatency} ms` : "—",
            icon: Activity,
          },
          {
            label: "Total Tokens",
            value: usage ? `${usage.total_tokens.toLocaleString()} ($${usage.total_cost_usd.toFixed(4)})` : "0",
            icon: Cpu,
          },
        ].map((m) => {
          const Icon = m.icon;
          return (
            <div key={m.label} className="rounded-xl border border-[#252D3A] bg-[#141A24] p-3.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>{m.label}</span>
                <Icon className="h-3.5 w-3.5 text-violet-400" />
              </div>
              <div className="mt-2 font-mono text-base font-semibold text-white">{m.value}</div>
            </div>
          );
        })}
      </div>

      {/* Interactive Indexing Pipeline */}
      <div className="rounded-xl border border-[#252D3A] bg-[#10141D] p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <GitBranch className="h-4 w-4 text-cyan-400" />
            Indexing Pipeline (click any stage for metrics)
          </div>
          <Badge tone={repo?.status === "ready" ? "emerald" : "cyan"} pulse={isIndexing}>
            {repo ? `Pipeline: ${repo.status}` : "Idle"}
          </Badge>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          {INDEX_STAGES.map((st, idx) => {
            const active = selectedStage.id === st.id;
            return (
              <div key={st.id} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedStage(st)}
                  className={`min-w-[125px] rounded-lg border px-3 py-2.5 text-left transition ${
                    active
                      ? "border-cyan-400/60 bg-cyan-500/10 text-white"
                      : "border-[#252D3A] bg-[#141A24] text-slate-300 hover:border-slate-600"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium">{st.label}</span>
                    {repo?.status === "ready" && (
                      <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                    )}
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-slate-400">
                    {st.id === "scanner" && `${repo?.stats.files ?? 0} files`}
                    {st.id === "safeguards" && `${repo?.stats.skipped_sensitive ?? 0} blocked`}
                    {st.id === "parser" && `${repo?.stats.symbols ?? 0} symbols`}
                    {st.id === "chunker" && `${repo?.stats.chunks ?? 0} chunks`}
                    {!["scanner", "safeguards", "parser", "chunker"].includes(st.id) &&
                      (repo?.status ?? "idle")}
                  </div>
                </button>
                {idx < INDEX_STAGES.length - 1 && (
                  <span className="text-slate-600">→</span>
                )}
              </div>
            );
          })}
        </div>
        <div className="mt-2 rounded-lg border border-[#252D3A] bg-[#090B10] px-3.5 py-2.5 text-xs text-slate-300">
          <strong className="text-cyan-300">{selectedStage.label}:</strong> {selectedStage.desc}
        </div>
      </div>

      {/* Agent Status Cards & Language Chart */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-[#252D3A] bg-[#10141D] p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-white">AI Agent Fleet (Real Run Telemetry)</span>
            <span className="text-[11px] text-slate-500">{runs.length} recorded runs</span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {AGENTS.map((ag) => {
              const agentRuns = runs.filter((r) => (r.tokens_by_agent?.[ag.id] ?? 0) > 0);
              const totalTok = agentRuns.reduce(
                (a, r) => a + (r.tokens_by_agent?.[ag.id] ?? 0),
                0,
              );
              const isRunning = runs.some((r) => r.status === "running");
              return (
                <div key={ag.id} className="rounded-lg border border-[#252D3A] bg-[#141A24] p-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-xs font-semibold text-white">
                      <Bot className="h-3.5 w-3.5 text-violet-400" />
                      {ag.name}
                    </span>
                    <Badge tone={isRunning ? "cyan" : agentRuns.length > 0 ? "emerald" : "slate"} pulse={isRunning}>
                      {isRunning ? "active" : agentRuns.length > 0 ? "ready" : "idle"}
                    </Badge>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">{ag.role}</div>
                  <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-slate-400">
                    <span>Executions: {agentRuns.length}</span>
                    <span>Tokens: {totalTok.toLocaleString()}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-[#252D3A] bg-[#10141D] p-4">
          <div className="mb-3 text-xs font-semibold text-white">Language Distribution</div>
          {langData.length > 0 ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={langData} layout="vertical" margin={{ left: 12, right: 16 }}>
                  <XAxis type="number" stroke="#64748b" fontSize={11} />
                  <YAxis type="category" dataKey="name" stroke="#94a3b8" fontSize={11} width={80} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#10141D",
                      borderColor: "#252D3A",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="count" fill="#7C5CFF" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-48 items-center justify-center text-xs text-slate-500">
              No language stats available for the active repository.
            </div>
          )}
          <div className="mt-2 text-[11px] text-slate-500">
            Recent background jobs: {jobs.slice(0, 3).map((j) => `${j.type}(${j.status})`).join(", ") || "none"}
          </div>
        </div>
      </div>
    </div>
  );
}
