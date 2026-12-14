import { FileCode2, GitFork, Search } from "lucide-react";
import { useEffect, useState } from "react";
import type { RepoIntelClient } from "../api/client";
import { ApiError } from "../api/client";
import { Badge } from "../components/ui/Badge";
import { CodeBlock } from "../components/ui/CodeBlock";
import type { FileEntry, Repository, SymbolItem, SymbolRelations } from "../types/api";

export function ExplorerPage({
  client,
  repo,
  initialFile,
  highlightRange,
}: {
  client: RepoIntelClient;
  repo: Repository | null;
  initialFile?: string | null;
  highlightRange?: { start: number; end: number } | null;
}) {
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [fileQuery, setFileQuery] = useState("");
  const [selectedFile, setSelectedFile] = useState<string>(initialFile ?? "");
  const [content, setContent] = useState<string>("");
  const [symbols, setSymbols] = useState<SymbolItem[]>([]);
  const [symQuery, setSymQuery] = useState("");
  const [relations, setRelations] = useState<SymbolRelations | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialFile) setSelectedFile(initialFile);
  }, [initialFile]);

  useEffect(() => {
    if (!repo || repo.status !== "ready") return;
    void client
      .listFiles(repo.id, 200)
      .then((res) => {
        setFiles(res.items);
        if (!selectedFile && res.items.length > 0) {
          setSelectedFile(res.items[0].relative_path);
        }
      })
      .catch((e) => e instanceof ApiError && setError(e.message));
    void client
      .listSymbols(repo.id, symQuery || undefined, 100)
      .then((res) => setSymbols(res.items))
      .catch(() => {});
  }, [repo?.id, repo?.status, symQuery]);

  useEffect(() => {
    if (!repo || !selectedFile || repo.status !== "ready") return;
    void client
      .getFileContent(repo.id, selectedFile, 1, 500)
      .then((res) => setContent(res.content))
      .catch((e) => e instanceof ApiError && setError(e.message));
  }, [repo?.id, selectedFile]);

  if (!repo) {
    return (
      <div className="rounded-xl border border-[#252D3A] bg-[#10141D] p-8 text-center text-sm text-slate-400">
        Select a ready repository to browse files and symbols.
      </div>
    );
  }

  const filteredFiles = files.filter((f) =>
    f.relative_path.toLowerCase().includes(fileQuery.toLowerCase()),
  );
  const fileSymbols = symbols.filter((s) => s.file_path === selectedFile);

  return (
    <div className="grid h-[calc(100vh-8rem)] grid-cols-1 gap-3 lg:grid-cols-12">
      {/* File Tree */}
      <div className="lg:col-span-3 flex flex-col overflow-hidden rounded-xl border border-[#252D3A] bg-[#10141D]">
        <div className="border-b border-[#252D3A] p-3">
          <div className="flex items-center gap-2 rounded-lg border border-[#252D3A] bg-[#090B10] px-2.5 py-1.5">
            <Search className="h-3.5 w-3.5 text-slate-500" />
            <input
              value={fileQuery}
              onChange={(e) => setFileQuery(e.target.value)}
              placeholder="Filter files..."
              className="w-full bg-transparent text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
            />
          </div>
        </div>
        <div className="flex-1 space-y-0.5 overflow-y-auto p-2">
          {filteredFiles.map((f) => (
            <button
              key={f.relative_path}
              type="button"
              onClick={() => setSelectedFile(f.relative_path)}
              className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition ${
                selectedFile === f.relative_path
                  ? "bg-violet-500/15 text-white"
                  : "text-slate-400 hover:bg-[#141A24] hover:text-slate-200"
              }`}
            >
              <span className="flex min-w-0 items-center gap-1.5 truncate font-mono text-[11px]">
                <FileCode2 className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                <span className="truncate">{f.relative_path}</span>
              </span>
              <span className="ml-2 text-[10px] text-slate-600">{f.language}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Code Viewer */}
      <div className="lg:col-span-6 flex flex-col overflow-hidden rounded-xl border border-[#252D3A] bg-[#10141D] p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-mono text-xs text-slate-200">{selectedFile || "No file selected"}</span>
          {highlightRange && (
            <Badge tone="cyan">
              Evidence L{highlightRange.start}-{highlightRange.end}
            </Badge>
          )}
        </div>
        {error && <div className="mb-2 text-xs text-rose-400">{error}</div>}
        <div className="min-h-0 flex-1 overflow-auto">
          <CodeBlock
            code={content || "// Select a file to view source"}
            highlightStart={highlightRange?.start}
            highlightEnd={highlightRange?.end}
            maxHeight="max-h-full"
          />
        </div>
      </div>

      {/* Symbol & Dependency Inspector */}
      <div className="lg:col-span-3 flex flex-col overflow-hidden rounded-xl border border-[#252D3A] bg-[#10141D] p-3">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-white">
          <GitFork className="h-3.5 w-3.5 text-violet-400" />
          Symbols &amp; Dependencies
        </div>
        <input
          value={symQuery}
          onChange={(e) => setSymQuery(e.target.value)}
          placeholder="Search symbols..."
          className="mb-2 rounded-lg border border-[#252D3A] bg-[#090B10] px-2.5 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
        />
        <div className="flex-1 space-y-1.5 overflow-y-auto">
          {(symQuery ? symbols : fileSymbols).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() =>
                void client.getSymbolRelations(repo.id, s.id, 1).then(setRelations).catch(() => {})
              }
              className="w-full rounded-lg border border-[#252D3A] bg-[#141A24] p-2 text-left transition hover:border-violet-500/40"
            >
              <div className="flex items-center justify-between">
                <span className="truncate font-mono text-[11px] text-white">{s.name}</span>
                <Badge tone="violet">{s.symbol_type}</Badge>
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                L{s.start_line}-{s.end_line}
              </div>
            </button>
          ))}
        </div>
        {relations && (
          <div className="mt-2 max-h-48 overflow-auto rounded-lg border border-[#252D3A] bg-[#090B10] p-2.5 text-[11px]">
            <div className="font-mono font-semibold text-cyan-300">{relations.qualified_name}</div>
            <pre className="mt-1 whitespace-pre-wrap font-mono text-[10px] text-slate-300">
              {JSON.stringify(relations.relations, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
