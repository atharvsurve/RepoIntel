import type { ReactNode } from "react";
import { CodeBlock } from "./CodeBlock";

function renderInline(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const tokenRe = /(\*\*[^*]+\*\*|`[^`]+`|\[E\d+\])/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > last) {
      parts.push(text.slice(last, match.index));
    }
    const tok = match[0];
    if (tok.startsWith("**") && tok.endsWith("**")) {
      parts.push(
        <strong key={idx++} className="font-semibold text-white">
          {tok.slice(2, -2)}
        </strong>,
      );
    } else if (tok.startsWith("`") && tok.endsWith("`")) {
      parts.push(
        <code
          key={idx++}
          className="rounded border border-[#252D3A] bg-[#0B0E14] px-1.5 py-0.5 font-mono text-[12px] text-violet-300"
        >
          {tok.slice(1, -1)}
        </code>,
      );
    } else if (/^\[E\d+\]$/.test(tok)) {
      parts.push(
        <span
          key={idx++}
          className="mx-0.5 inline-flex items-center rounded-full border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.2 font-mono text-[11px] font-medium text-cyan-300"
        >
          {tok.slice(1, -1)}
        </span>,
      );
    }
    last = tokenRe.lastIndex;
  }
  if (last < text.length) {
    parts.push(text.slice(last));
  }
  return parts;
}

export function MarkdownAnswer({ content }: { content: string }) {
  if (!content.trim()) {
    return <div className="text-sm text-slate-500">No answer generated yet.</div>;
  }

  const blocks: ReactNode[] = [];
  const lines = content.split("\n");
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing fence
      blocks.push(
        <div key={key++} className="my-3">
          {lang && (
            <div className="mb-1 flex items-center justify-between px-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
              <span>{lang}</span>
            </div>
          )}
          <CodeBlock code={codeLines.join("\n")} maxHeight="max-h-80" />
        </div>,
      );
      continue;
    }

    if (trimmed.startsWith("### ")) {
      blocks.push(
        <h3
          key={key++}
          className="mt-5 mb-2 flex items-center gap-2 border-b border-[#252D3A] pb-1.5 text-sm font-semibold text-white first:mt-0"
        >
          <span className="h-3.5 w-1 rounded-full bg-violet-500" />
          {renderInline(trimmed.slice(4))}
        </h3>,
      );
      i++;
      continue;
    }

    if (trimmed.startsWith("## ") || trimmed.startsWith("# ")) {
      const text = trimmed.replace(/^#+\s+/, "");
      blocks.push(
        <h2 key={key++} className="mt-5 mb-2 text-base font-semibold text-white first:mt-0">
          {renderInline(text)}
        </h2>,
      );
      i++;
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={key++} className="my-2 space-y-1.5 pl-4 text-sm leading-relaxed text-slate-300">
          {items.map((it, idx) => (
            <li key={idx} className="list-disc marker:text-violet-400">
              {renderInline(it)}
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push(
        <ol key={key++} className="my-2 space-y-2 pl-5 text-sm leading-relaxed text-slate-300">
          {items.map((it, idx) => (
            <li key={idx} className="list-decimal marker:font-semibold marker:text-cyan-400">
              {renderInline(it)}
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    if (trimmed === "") {
      i++;
      continue;
    }

    blocks.push(
      <p key={key++} className="my-2 text-sm leading-relaxed text-slate-300">
        {renderInline(trimmed)}
      </p>,
    );
    i++;
  }

  return <div className="space-y-0.5">{blocks}</div>;
}
