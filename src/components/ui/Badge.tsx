import type { ReactNode } from "react";

type Tone = "emerald" | "violet" | "cyan" | "amber" | "rose" | "slate";

const TONE_MAP: Record<Tone, string> = {
  emerald: "bg-emerald-500/10 text-emerald-400 border-emerald-500/25",
  violet: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  cyan: "bg-cyan-500/10 text-cyan-300 border-cyan-500/25",
  amber: "bg-amber-500/10 text-amber-300 border-amber-500/25",
  rose: "bg-rose-500/10 text-rose-400 border-rose-500/25",
  slate: "bg-slate-500/10 text-slate-300 border-slate-500/25",
};

export function toneForStatus(status?: string | null): Tone {
  const s = (status ?? "").toLowerCase();
  if (["ready", "completed", "succeeded", "verified", "ok", "pass", "low"].includes(s)) {
    return "emerald";
  }
  if (["running", "indexing", "cloning", "queued", "partially_verified"].includes(s)) {
    return "cyan";
  }
  if (["cancelled", "medium", "potential_risk", "warning", "retrying"].includes(s)) {
    return "amber";
  }
  if (["failed", "unverified", "high", "critical", "confirmed_defect", "error"].includes(s)) {
    return "rose";
  }
  if (["langgraph", "multiagent", "improvement"].includes(s)) {
    return "violet";
  }
  return "slate";
}

export function Badge({
  children,
  tone = "slate",
  pulse = false,
}: {
  children: ReactNode;
  tone?: Tone;
  pulse?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide ${TONE_MAP[tone]}`}
    >
      {pulse && (
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-75" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-current" />
        </span>
      )}
      {children}
    </span>
  );
}
