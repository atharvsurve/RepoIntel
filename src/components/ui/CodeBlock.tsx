import { Check, Copy } from "lucide-react";
import { useState } from "react";

export function CodeBlock({
  code,
  startLine = 1,
  highlightStart,
  highlightEnd,
  maxHeight = "max-h-96",
}: {
  code: string;
  startLine?: number;
  highlightStart?: number;
  highlightEnd?: number;
  maxHeight?: string;
}) {
  const [copied, setCopied] = useState(false);
  const lines = code.split("\n");

  const handleCopy = () => {
    void navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="relative overflow-hidden rounded-lg border border-[#252D3A] bg-[#0B0E14]">
      <button
        type="button"
        onClick={handleCopy}
        className="absolute right-2.5 top-2 z-10 inline-flex items-center gap-1 rounded-md border border-[#252D3A] bg-[#141A24]/90 px-2 py-1 text-[11px] text-slate-300 transition hover:border-violet-500/50 hover:text-white"
      >
        {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
        {copied ? "Copied" : "Copy"}
      </button>
      <div className={`overflow-auto ${maxHeight} py-2.5 font-mono text-[12px] leading-5`}>
        {lines.map((line, idx) => {
          const ln = startLine + idx;
          const highlighted =
            highlightStart !== undefined &&
            highlightEnd !== undefined &&
            ln >= highlightStart &&
            ln <= highlightEnd;
          return (
            <div
              key={ln}
              className={`flex px-3 ${
                highlighted
                  ? "border-l-2 border-cyan-400 bg-cyan-500/10 text-slate-100"
                  : "text-slate-300 hover:bg-white/[0.02]"
              }`}
            >
              <span className="mr-4 w-9 shrink-0 select-none text-right text-slate-600">{ln}</span>
              <span className="whitespace-pre">{line || " "}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
