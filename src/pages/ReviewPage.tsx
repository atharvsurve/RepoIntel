import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import type { RepoIntelClient } from "../api/client";
import { Badge, toneForStatus } from "../components/ui/Badge";
import { MarkdownAnswer } from "../components/ui/MarkdownAnswer";
import type { Repository, ReviewFinding, RunDetail, RunSummary } from "../types/api";

export function ReviewPage({
  client,
  repo,
}: {
  client: RepoIntelClient;
  repo: Repository | null;
}) {
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [selectedRunId, setSelectedRunId] = useState("");
  const [detail, setDetail] = useState<RunDetail | null>(null);
  const [selectedFinding, setSelectedFinding] = useState<ReviewFinding | null>(null);

  useEffect(() => {
    if (!repo) return;
    void client.listRuns(repo.id, 30).then((res) => {
      const reviewRuns = res.items.filter((r) => r.task_type === "review");
      const list = reviewRuns.length > 0 ? reviewRuns : res.items;
      setRuns(list);
      if (list.length > 0) setSelectedRunId(list[0].id);
    });
  }, [repo?.id]);

  useEffect(() => {
    if (!selectedRunId) return;
    void client.getRun(selectedRunId).then((d) => {
      setDetail(d);
      setSelectedFinding(d.findings[0] ?? null);
    });
  }, [selectedRunId]);

  if (!repo) {
    return (
      <div className="rounded-xl border border-[#252D3A] bg-[#10141D] p-8 text-center text-sm text-slate-400">
        Select a repository to inspect PR &amp; Code Review findings.
      </div>
    );
  }

  const findings = detail?.findings ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#252D3A] bg-[#10141D] p-4">
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold text-white">Code Review Workspace</h2>
          {detail && (
            <Badge tone={detail.verified ? "emerald" : "rose"}>
              {detail.verified ? "VERIFIED REVIEW" : "UNVERIFIED — CHECK CITATIONS"}
            </Badge>
          )}
        </div>
        <select
          value={selectedRunId}
          onChange={(e) => setSelectedRunId(e.target.value)}
          className="rounded-lg border border-[#252D3A] bg-[#141A24] px-3 py-1.5 font-mono text-xs text-slate-200"
        >
          {runs.length === 0 && <option value="">No review runs yet</option>}
          {runs.map((r) => (
            <option key={r.id} value={r.id}>
              {r.id} — {r.query.slice(0, 50)}
            </option>
          ))}
        </select>
      </div>

      {!detail?.verified && detail && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          Verification status is <strong>{detail.verification_status}</strong>. Unverified findings must be reviewed manually against source files.
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Findings List */}
        <div className="lg:col-span-5 space-y-2.5">
          {findings.length === 0 ? (
            <div className="rounded-xl border border-[#252D3A] bg-[#10141D] p-6 text-center text-xs text-slate-500">
              No structured findings in this run. Start a <strong>Code Review</strong> in AI Investigation.
            </div>
          ) : (
            findings.map((f, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSelectedFinding(f)}
                className={`w-full rounded-xl border p-3.5 text-left transition ${
                  selectedFinding === f
                    ? "border-violet-500/60 bg-violet-500/10"
                    : "border-[#252D3A] bg-[#141A24] hover:border-slate-600"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Badge tone={toneForStatus(f.severity)}>{f.severity}</Badge>
                    <Badge tone="slate">{f.category}</Badge>
                  </div>
                  {detail?.verified ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                  )}
                </div>
                <div className="mt-2 text-xs font-semibold text-white">{f.title}</div>
                <div className="mt-1 font-mono text-[11px] text-slate-400">
                  {f.file_path}:{f.line_range}
                </div>
              </button>
            ))
          )}
        </div>

        {/* Finding Detail */}
        <div className="lg:col-span-7 rounded-xl border border-[#252D3A] bg-[#10141D] p-5">
          {selectedFinding ? (
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#252D3A] pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">{selectedFinding.title}</h3>
                  <div className="mt-1 font-mono text-slate-400">
                    {selectedFinding.file_path}:{selectedFinding.line_range} ·{" "}
                    {selectedFinding.affected_method}
                  </div>
                </div>
                <Badge tone={detail?.verified ? "emerald" : "amber"}>
                  {detail?.verified ? "Verified" : "Unverified"}
                </Badge>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-500">Explanation</div>
                <p className="mt-1 text-sm leading-relaxed text-slate-200">
                  {selectedFinding.explanation}
                </p>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-500">Why It Matters</div>
                <p className="mt-1 text-sm text-slate-300">{selectedFinding.impact}</p>
              </div>
              <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3">
                <div className="text-[10px] uppercase tracking-wider text-emerald-400">
                  Suggested Fix
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm text-emerald-100">
                  {selectedFinding.suggested_fix}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-slate-500">Citations:</span>
                {selectedFinding.evidence_ids.map((eid) => (
                  <Badge key={eid} tone="cyan">
                    {eid}
                  </Badge>
                ))}
              </div>
            </div>
          ) : (
            <MarkdownAnswer content={detail?.answer ?? "Select a finding or run a Code Review."} />
          )}
        </div>
      </div>
    </div>
  );
}
