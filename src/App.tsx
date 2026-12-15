import { AnimatePresence, motion } from "framer-motion";
import { Component, type ErrorInfo, type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { RepoIntelClient } from "./api/client";
import { CommandPalette } from "./components/CommandPalette";
import { Layout, NAV_ITEMS, type PageId } from "./components/Layout";
import { DashboardPage } from "./pages/DashboardPage";
import { EvalsPage } from "./pages/EvalsPage";
import { ExplorerPage } from "./pages/ExplorerPage";
import { GraphPage } from "./pages/GraphPage";
import { InvestigatePage } from "./pages/InvestigatePage";
import { ObservabilityPage } from "./pages/ObservabilityPage";
import { RepositoriesPage, SettingsPage } from "./pages/RepositoriesSettingsPages";
import { ReviewPage } from "./pages/ReviewPage";
import { WorkspacesPage } from "./pages/WorkspacesPage";
import { AuthPage } from "./pages/AuthPage";
import { supabase, supabaseEnabled } from "./lib/supabase";
import type { JobRecord, ProvidersMeta, Repository, RunSummary, UsageResponse } from "./types/api";

class PageErrorBoundary extends Component<{ children: ReactNode }, { err: Error | null }> {
  state: { err: Error | null } = { err: null };
  static getDerivedStateFromError(err: Error) {
    return { err };
  }
  componentDidCatch(err: Error, info: ErrorInfo) {
    console.error("UI ErrorBoundary:", err, info);
  }
  render() {
    if (this.state.err) {
      return (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-xs text-rose-200">
          <div className="font-semibold">View crashed: {this.state.err.message}</div>
          <button
            type="button"
            onClick={() => this.setState({ err: null })}
            className="mt-3 rounded bg-rose-600 px-3 py-1 text-white"
          >
            Recover
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const defaultApiBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "";
  const [page, setPage] = useState<PageId>("investigate");
  const [baseUrl, setBaseUrl] = useState(
    () => localStorage.getItem("repointel_base_url") || defaultApiBaseUrl,
  );
  const [apiKey, setApiKey] = useState(() => localStorage.getItem("repointel_api_key") ?? "");
  const [paletteOpen, setPaletteOpen] = useState(false);

  const [apiHealthy, setApiHealthy] = useState<boolean | null>(null);
  const [meta, setMeta] = useState<ProvidersMeta | null>(null);
  const [repos, setRepos] = useState<Repository[]>([]);
  const [activeRepoId, setActiveRepoId] = useState<string>("");
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [usage, setUsage] = useState<UsageResponse | null>(null);
  const [notifications, setNotifications] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const [explorerFile, setExplorerFile] = useState<string | null>(null);
  const [explorerHighlight, setExplorerHighlight] = useState<{ start: number; end: number } | null>(null);

  useEffect(() => {
    if (!supabaseEnabled || !supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session?.access_token) setApiKey(data.session.access_token);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_ev, session) => {
      setApiKey(session?.access_token ?? "");
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const client = useMemo(() => new RepoIntelClient(baseUrl, apiKey), [baseUrl, apiKey]);

  const notify = useCallback((msg: string) => {
    setNotifications((n) => [msg, ...n].slice(0, 10));
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const h = await client.healthReady();
      setApiHealthy(h.status === "ready" || h.status === "ok");
    } catch {
      setApiHealthy(false);
    }
    if (!apiKey.trim()) return;
    try {
      const [m, r, j, u] = await Promise.all([
        client.metaProviders().catch(() => null),
        client.listRepos(50).catch(() => ({ items: [] })),
        client.listJobs(30).catch(() => ({ items: [] })),
        client.usage().catch(() => null),
      ]);
      if (m) setMeta(m);
      setRepos(r.items);
      setJobs(j.items);
      if (u) setUsage(u);
      if (!activeRepoId && r.items.length > 0) {
        const ready = r.items.find((x) => x.status === "ready") ?? r.items[0];
        setActiveRepoId(ready.id);
      }
    } catch {
      // handled per-page
    }
  }, [client, apiKey, activeRepoId]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    if (!apiKey.trim() || !activeRepoId) return;
    void client
      .listRuns(activeRepoId, 20)
      .then((res) => setRuns(res.items))
      .catch(() => {});
  }, [client, apiKey, activeRepoId]);

  const activeRepo = repos.find((r) => r.id === activeRepoId) ?? null;

  const handleOpenEvidence = (filePath: string, start: number, end: number) => {
    setExplorerFile(filePath);
    setExplorerHighlight({ start, end });
    setPage("explorer");
  };

  if (supabaseEnabled && !apiKey.trim()) {
    return (
      <AuthPage
        onApiKeyLogin={(k) => {
          localStorage.setItem("repointel_api_key", k);
          setApiKey(k);
        }}
      />
    );
  }

  return (
    <>
      <Layout
        activePage={page}
        onNavigate={setPage}
        repos={repos}
        activeRepo={activeRepo}
        onSelectRepo={setActiveRepoId}
        meta={meta}
        apiHealthy={apiHealthy}
        notifications={notifications}
        onOpenPalette={() => setPaletteOpen(true)}
      >
        {!apiKey.trim() && page !== "settings" && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            <span>
              Enter your Bearer API Key in <strong>Settings</strong> to connect to the FastAPI backend.
            </span>
            <button
              type="button"
              onClick={() => setPage("settings")}
              className="rounded-lg bg-amber-500 px-3 py-1 font-semibold text-black hover:bg-amber-400"
            >
              Configure API Key
            </button>
          </div>
        )}

        <PageErrorBoundary>
          <AnimatePresence mode="wait">
            <motion.div
              key={page}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.14 }}
            >
              {page === "dashboard" && (
                <DashboardPage
                  repo={activeRepo}
                  runs={runs}
                  jobs={jobs}
                  usage={usage}
                  onGoInvestigate={() => setPage("investigate")}
                />
              )}
              {page === "investigate" && (
                <InvestigatePage
                  client={client}
                  repo={activeRepo}
                  meta={meta}
                  onOpenEvidenceInExplorer={handleOpenEvidence}
                  onNotify={notify}
                />
              )}
              {page === "explorer" && (
                <ExplorerPage
                  client={client}
                  repo={activeRepo}
                  initialFile={explorerFile}
                  highlightRange={explorerHighlight}
                />
              )}
              {page === "graph" && <GraphPage client={client} repo={activeRepo} />}
              {page === "review" && <ReviewPage client={client} repo={activeRepo} />}
              {page === "repositories" && (
                <RepositoriesPage
                  client={client}
                  repos={repos}
                  onRefresh={() => void refreshAll()}
                  onSelectRepo={setActiveRepoId}
                  onNotify={notify}
                />
              )}
              {page === "workspaces" && <WorkspacesPage client={client} />}
              {page === "evals" && <EvalsPage client={client} />}
              {page === "observability" && (
                <ObservabilityPage client={client} repo={activeRepo} usage={usage} />
              )}
              {page === "settings" && (
                <SettingsPage
                  baseUrl={baseUrl}
                  apiKey={apiKey}
                  meta={meta}
                  onSave={(url, key) => {
                    localStorage.setItem("repointel_base_url", url);
                    localStorage.setItem("repointel_api_key", key);
                    setBaseUrl(url);
                    setApiKey(key);
                    notify("Saved connection settings");
                  }}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </PageErrorBoundary>
      </Layout>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        navItems={NAV_ITEMS.map(({ id, label, hint }) => ({ id, label, hint }))}
        repos={repos}
        onNavigate={(id) => {
          if (id === "__open_palette__") setPaletteOpen(true);
          else setPage(id as PageId);
        }}
        onSelectRepo={setActiveRepoId}
      />

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 rounded-lg border border-violet-500/40 bg-[#10141D] px-4 py-2.5 text-xs font-medium text-white shadow-xl">
          {toast}
        </div>
      )}
    </>
  );
}
