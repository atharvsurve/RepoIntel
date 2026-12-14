import { FolderGit2, RefreshCw, Settings, Trash2, Upload } from "lucide-react";
import { useState } from "react";
import type { RepoIntelClient } from "../api/client";
import { ApiError } from "../api/client";
import { Badge, toneForStatus } from "../components/ui/Badge";
import type { ProvidersMeta, Repository } from "../types/api";

export function RepositoriesPage({
  client,
  repos,
  onRefresh,
  onSelectRepo,
  onNotify,
}: {
  client: RepoIntelClient;
  repos: Repository[];
  onRefresh: () => void;
  onSelectRepo: (id: string) => void;
  onNotify: (msg: string) => void;
}) {
  const [gitUrl, setGitUrl] = useState("");
  const [gitRef, setGitRef] = useState("");
  const [gitToken, setGitToken] = useState("");
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleGit = async () => {
    if (!gitUrl.trim()) return;
    setError(null);
    try {
      const r = await client.createRepoGit({
        url: gitUrl.trim(),
        ref: gitRef.trim() || undefined,
        token: gitToken.trim() || undefined,
      });
      onSelectRepo(r.id);
      onNotify(`Queued git clone for ${r.name}`);
      onRefresh();
    } catch (e) {
      if (e instanceof ApiError) setError(e.message);
    }
  };

  const handleZip = async () => {
    if (!zipFile) return;
    setError(null);
    try {
      const r = await client.uploadRepoZip(zipFile);
      onSelectRepo(r.id);
      onNotify(`Uploaded ${r.name}`);
      onRefresh();
    } catch (e) {
      if (e instanceof ApiError) setError(e.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[#252D3A] bg-[#10141D] p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <FolderGit2 className="h-4 w-4 text-violet-400" />
            Clone HTTPS Git Repository
          </div>
          <input
            value={gitUrl}
            onChange={(e) => setGitUrl(e.target.value)}
            placeholder="https://github.com/org/repo.git"
            className="w-full rounded-lg border border-[#252D3A] bg-[#090B10] px-3 py-2 text-xs text-slate-200"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              value={gitRef}
              onChange={(e) => setGitRef(e.target.value)}
              placeholder="Branch / Ref (optional)"
              className="rounded-lg border border-[#252D3A] bg-[#090B10] px-3 py-2 text-xs text-slate-200"
            />
            <input
              type="password"
              value={gitToken}
              onChange={(e) => setGitToken(e.target.value)}
              placeholder="Private Token (optional)"
              className="rounded-lg border border-[#252D3A] bg-[#090B10] px-3 py-2 text-xs text-slate-200"
            />
          </div>
          <button
            type="button"
            onClick={() => void handleGit()}
            className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
          >
            Clone &amp; Index
          </button>
        </div>

        <div className="rounded-xl border border-[#252D3A] bg-[#10141D] p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Upload className="h-4 w-4 text-cyan-400" />
            Upload ZIP Archive
          </div>
          <input
            type="file"
            accept=".zip"
            onChange={(e) => setZipFile(e.target.files?.[0] ?? null)}
            className="w-full rounded-lg border border-dashed border-[#252D3A] bg-[#090B10] p-3 text-xs text-slate-300"
          />
          <button
            type="button"
            disabled={!zipFile}
            onClick={() => void handleZip()}
            className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
          >
            Upload &amp; Index
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-[#252D3A] bg-[#10141D] p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xs font-semibold text-white">Indexed Repositories ({repos.length})</h3>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#252D3A] bg-[#141A24] px-2.5 py-1 text-xs text-slate-300 hover:text-white"
          >
            <RefreshCw className="h-3 w-3" />
            Refresh
          </button>
        </div>
        <div className="space-y-2">
          {repos.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#252D3A] bg-[#141A24] px-3.5 py-2.5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectRepo(r.id)}
                    className="text-xs font-semibold text-white hover:text-cyan-300"
                  >
                    {r.name}
                  </button>
                  <Badge tone={toneForStatus(r.status)}>{r.status}</Badge>
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                  {r.id} · {r.stats.files} files · {r.stats.symbols} symbols · {r.stats.chunks} chunks
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void client.reindexRepo(r.id, true).then(onRefresh)}
                  className="rounded border border-[#252D3A] bg-[#090B10] px-2.5 py-1 text-[11px] text-slate-300 hover:text-white"
                >
                  Full Reindex
                </button>
                <button
                  type="button"
                  onClick={() => void client.deleteRepo(r.id).then(onRefresh)}
                  className="rounded border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-400 hover:bg-rose-500/20"
                  title="Delete Repository"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SettingsPage({
  baseUrl,
  apiKey,
  meta,
  onSave,
}: {
  baseUrl: string;
  apiKey: string;
  meta: ProvidersMeta | null;
  onSave: (url: string, key: string) => void;
}) {
  const [url, setUrl] = useState(baseUrl);
  const [key, setKey] = useState(apiKey);

  return (
    <div className="max-w-2xl space-y-4 rounded-xl border border-[#252D3A] bg-[#10141D] p-5">
      <div className="flex items-center gap-2 text-sm font-semibold text-white">
        <Settings className="h-4 w-4 text-violet-400" />
        Workspace Connection &amp; Auth
      </div>
      <div className="space-y-3 text-xs">
        <div>
          <label className="mb-1 block text-slate-400">FastAPI Base URL (leave blank for Vite proxy)</label>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="http://127.0.0.1:8000 or blank"
            className="w-full rounded-lg border border-[#252D3A] bg-[#090B10] px-3 py-2 font-mono text-slate-100"
          />
        </div>
        <div>
          <label className="mb-1 block text-slate-400">Bearer API Key</label>
          <input
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="ri_..."
            className="w-full rounded-lg border border-[#252D3A] bg-[#090B10] px-3 py-2 font-mono text-slate-100"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            Generate via CLI: <code>.venv\Scripts\python.exe -m app.main api-key create --name ui --scopes read,write,admin</code>
          </p>
        </div>
        <button
          type="button"
          onClick={() => onSave(url, key)}
          className="rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white hover:bg-violet-500"
        >
          Save &amp; Reconnect
        </button>
      </div>
      {meta && (
        <pre className="rounded-lg border border-[#252D3A] bg-[#090B10] p-3 font-mono text-[11px] text-slate-300">
          {JSON.stringify(meta, null, 2)}
        </pre>
      )}
    </div>
  );
}
