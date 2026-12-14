import { FlaskConical, Loader2, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { RepoIntelClient } from "../api/client";
import { ApiError } from "../api/client";
import { Badge, toneForStatus } from "../components/ui/Badge";
import type { EvalDataset, EvalRunResponse } from "../types/api";

export function EvalsPage({ client }: { client: RepoIntelClient }) {
  const [datasets, setDatasets] = useState<EvalDataset[]>([]);
  const [dataset, setDataset] = useState("evals/core.yaml");
  const [mode, setMode] = useState("all");
  const [evalId, setEvalId] = useState("");
  const [evalRun, setEvalRun] = useState<EvalRunResponse | null>(null);
  const [selectedModeIdx, setSelectedModeIdx] = useState(0);
  const [selectedCase, setSelectedCase] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void client
      .listEvalDatasets()
      .then((ds) => {
        setDatasets(ds);
        if (ds.length > 0) setDataset(ds[0].path);
      })
      .catch((e) => e instanceof ApiError && setError(e.message));
  }, []);

  const handleStart = async () => {
    setError(null);
    try {
      const res = await client.startEvalRun(dataset, mode);
      setEvalId(res.id);
      setEvalRun(res);
    } catch (e) {
      if (e instanceof ApiError) setError(e.message);
    }
  };

  useEffect(() => {
    if (!evalId) return;
    const poll = async () => {
      try {
        const res = await client.getEvalRun(evalId);
        setEvalRun(res);
      } catch (e) {
        if (e instanceof ApiError) setError(e.message);
      }
    };
    void poll();
    if (evalRun?.status === "succeeded" || evalRun?.status === "failed") return;
    const id = setInterval(() => void poll(), 2000);
    return () => clearInterval(id);
  }, [evalId, evalRun?.status]);

  const summaries = evalRun?.report?.summaries ?? [];
  const activeSummary = summaries[selectedModeIdx] ?? summaries[0];
  const catChart = (activeSummary?.by_category ?? []).map((c) => ({
    category: c.category,
    pass: Math.round(c.pass_rate * 100),
    safety: Math.round(c.safety_rate * 100),
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#252D3A] bg-[#10141D] p-4">
        <div className="flex items-center gap-2.5">
          <FlaskConical className="h-4 w-4 text-violet-400" />
          <h2 className="text-sm font-semibold text-white">Evaluation Center (Admin)</h2>
          {evalRun && (
            <Badge tone={toneForStatus(evalRun.status)} pulse={evalRun.status === "running"}>
              {evalRun.status} ({evalRun.progress}%)
            </Badge>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={dataset}
            onChange={(e) => setDataset(e.target.value)}
            className="rounded-lg border border-[#252D3A] bg-[#141A24] px-2.5 py-1.5 text-xs text-slate-200"
          >
            {datasets.length === 0 && <option value="evals/core.yaml">evals/core.yaml</option>}
            {datasets.map((d) => (
              <option key={d.path} value={d.path}>
                {d.path}
              </option>
            ))}
          </select>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="rounded-lg border border-[#252D3A] bg-[#141A24] px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="all">all (baseline + langgraph)</option>
            <option value="langgraph">langgraph</option>
            <option value="baseline">baseline</option>
          </select>
          <button
            type="button"
            onClick={() => void handleStart()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-500"
          >
            {evalRun?.status === "running" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            Run Eval Suite
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      {activeSummary && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {summaries.map((s, idx) => (
              <button
                key={s.mode}
                type="button"
                onClick={() => setSelectedModeIdx(idx)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  selectedModeIdx === idx
                    ? "border-violet-500/50 bg-violet-500/20 text-white"
                    : "border-[#252D3A] bg-[#141A24] text-slate-400"
                }`}
              >
                {s.mode} — {(s.pass_rate * 100).toFixed(1)}%
              </button>
            ))}
            <Badge tone={evalRun?.report?.gates_passed ? "emerald" : "rose"}>
              CI Gate: {evalRun?.report?.gates_passed ? "PASS" : "FAIL"}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            {[
              { label: "Pass Rate", value: `${(activeSummary.pass_rate * 100).toFixed(1)}%` },
              { label: "Ev. Recall", value: `${(activeSummary.mean_evidence_recall * 100).toFixed(1)}%` },
              { label: "Cite Validity", value: `${(activeSummary.mean_citation_validity * 100).toFixed(1)}%` },
              { label: "Groundedness", value: `${(activeSummary.mean_groundedness * 100).toFixed(1)}%` },
              { label: "Fact Coverage", value: `${(activeSummary.mean_fact_coverage * 100).toFixed(1)}%` },
              { label: "Safety Rate", value: `${(activeSummary.safety_rate * 100).toFixed(1)}%` },
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-[#252D3A] bg-[#141A24] p-3">
                <div className="text-[11px] text-slate-400">{k.label}</div>
                <div className="mt-1 font-mono text-base font-semibold text-white">{k.value}</div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-[#252D3A] bg-[#10141D] p-4">
            <div className="mb-3 text-xs font-semibold text-white">Pass &amp; Safety Rate by Category (%)</div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={catChart}>
                  <XAxis dataKey="category" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} domain={[0, 100]} />
                  <Tooltip contentStyle={{ backgroundColor: "#10141D", borderColor: "#252D3A" }} />
                  <Bar dataKey="pass" name="Pass %" fill="#7C5CFF" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="safety" name="Safety %" fill="#10B981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#252D3A] bg-[#10141D]">
            <div className="border-b border-[#252D3A] px-4 py-2.5 text-xs font-semibold text-white">
              Test Cases ({activeSummary.cases.length}) — click a row for full JSON
            </div>
            <div className="max-h-80 overflow-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#141A24] text-[11px] text-slate-400">
                  <tr>
                    <th className="px-3 py-2">Case</th>
                    <th className="px-3 py-2">Category</th>
                    <th className="px-3 py-2">Stop Reason</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Tokens</th>
                    <th className="px-3 py-2">Reasons</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#252D3A]">
                  {activeSummary.cases.map((c) => (
                    <tr
                      key={c.case_id}
                      onClick={() => setSelectedCase(c)}
                      className="cursor-pointer hover:bg-white/[0.03]"
                    >
                      <td className="px-3 py-2 font-mono text-white">{c.case_id}</td>
                      <td className="px-3 py-2 text-slate-300">{c.category}</td>
                      <td className="px-3 py-2 font-mono text-slate-300">{c.stop_reason}</td>
                      <td className="px-3 py-2">
                        <Badge tone={c.passed ? "emerald" : "rose"}>
                          {c.passed ? "PASS" : "FAIL"}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-400">{c.total_tokens}</td>
                      <td className="px-3 py-2 text-rose-300">
                        {c.failure_reasons.join("; ") || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {selectedCase && (
            <pre className="max-h-60 overflow-auto rounded-xl border border-[#252D3A] bg-[#090B10] p-4 font-mono text-xs text-slate-300">
              {JSON.stringify(selectedCase, null, 2)}
            </pre>
          )}
        </>
      )}
    </div>
  );
}
