import type {
  AuditLogItem,
  AuthMe,
  ContextPackage,
  EvalDataset,
  EvalRunResponse,
  EvidenceItem,
  FileContent,
  FileEntry,
  GraphResponse,
  HealthReady,
  JobRecord,
  Paginated,
  ProvidersMeta,
  RepoMapResponse,
  Repository,
  RunDetail,
  RunSummary,
  SearchResponse,
  SseEvent,
  SymbolItem,
  SymbolRelations,
  TraceResponse,
  UsageResponse,
  Workspace,
  WorkspaceMember,
} from "../types/api";

export class ApiError extends Error {
  status: number;
  code: string;
  requestId: string;

  constructor(status: number, code: string, detail: string, requestId = "") {
    super(detail);
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

export class RepoIntelClient {
  baseUrl: string;
  apiKey: string;

  constructor(
    baseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "",
    apiKey = "",
  ) {
    const resolved =
      baseUrl.trim() || ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "");
    this.baseUrl = resolved.replace(/\/+$/, "");
    this.apiKey = apiKey.trim();
  }

  private headers(extra?: Record<string, string>): Record<string, string> {
    const h: Record<string, string> = { ...(extra ?? {}) };
    if (this.apiKey) h["Authorization"] = `Bearer ${this.apiKey}`;
    return h;
  }

  private async req<T>(
    method: string,
    path: string,
    opts?: {
      json?: unknown;
      formData?: FormData;
      params?: Record<string, string | number | boolean | undefined | null>;
      headers?: Record<string, string>;
      text?: boolean;
    },
  ): Promise<T> {
    let url = `${this.baseUrl}${path}`;
    if (opts?.params) {
      const qs = new URLSearchParams();
      for (const [k, v] of Object.entries(opts.params)) {
        if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
      }
      const s = qs.toString();
      if (s) url += `?${s}`;
    }

    const hdr = this.headers(opts?.headers);
    let body: BodyInit | undefined;
    if (opts?.formData) {
      body = opts.formData;
    } else if (opts?.json !== undefined) {
      hdr["Content-Type"] = "application/json";
      body = JSON.stringify(opts.json);
    }

    let resp: Response;
    try {
      resp = await fetch(url, { method, headers: hdr, body });
    } catch (err) {
      throw new ApiError(0, "network_error", `Cannot reach API: ${String(err)}`);
    }

    if (!resp.ok) {
      try {
        const err = (await resp.json()) as Record<string, unknown>;
        throw new ApiError(
          resp.status,
          String(err.code ?? "http_error"),
          String(err.detail ?? resp.statusText),
          String(err.request_id ?? ""),
        );
      } catch (e) {
        if (e instanceof ApiError) throw e;
        throw new ApiError(resp.status, "http_error", resp.statusText);
      }
    }

    if (opts?.text) return (await resp.text()) as unknown as T;
    return (await resp.json()) as T;
  }

  healthReady(): Promise<HealthReady> {
    return this.req("GET", "/api/v1/health/ready");
  }
  metaProviders(): Promise<ProvidersMeta> {
    return this.req("GET", "/api/v1/meta/providers");
  }
  usage(): Promise<UsageResponse> {
    return this.req("GET", "/api/v1/usage");
  }
  metrics(): Promise<string> {
    return this.req("GET", "/metrics", { text: true });
  }

  listRepos(limit = 50): Promise<Paginated<Repository>> {
    return this.req("GET", "/api/v1/repositories", { params: { limit } });
  }
  getRepo(id: string): Promise<Repository> {
    return this.req("GET", `/api/v1/repositories/${id}`);
  }
  createRepoGit(payload: {
    url: string;
    ref?: string;
    token?: string;
    name?: string;
  }): Promise<Repository> {
    return this.req("POST", "/api/v1/repositories", { json: payload });
  }
  uploadRepoZip(file: File, name?: string): Promise<Repository> {
    const fd = new FormData();
    fd.append("file", file);
    if (name) fd.append("name", name);
    return this.req("POST", "/api/v1/repositories/upload", { formData: fd });
  }
  reindexRepo(id: string, full = false): Promise<JobRecord> {
    return this.req("POST", `/api/v1/repositories/${id}/reindex`, { json: { full } });
  }
  deleteRepo(id: string): Promise<JobRecord> {
    return this.req("DELETE", `/api/v1/repositories/${id}`);
  }

  listFiles(repoId: string, limit = 200): Promise<Paginated<FileEntry>> {
    return this.req("GET", `/api/v1/repositories/${repoId}/files`, { params: { limit } });
  }
  getFileContent(
    repoId: string,
    path: string,
    startLine = 1,
    endLine = 400,
  ): Promise<FileContent> {
    return this.req("GET", `/api/v1/repositories/${repoId}/files/content`, {
      params: { path, start_line: startLine, end_line: endLine },
    });
  }
  getRepoMap(repoId: string, tokenBudget = 1600): Promise<RepoMapResponse> {
    return this.req("GET", `/api/v1/repositories/${repoId}/map`, {
      params: { token_budget: tokenBudget },
    });
  }
  listSymbols(repoId: string, q?: string, limit = 100): Promise<Paginated<SymbolItem>> {
    return this.req("GET", `/api/v1/repositories/${repoId}/symbols`, { params: { q, limit } });
  }
  getSymbolRelations(repoId: string, symbolId: string, hops = 1): Promise<SymbolRelations> {
    return this.req("GET", `/api/v1/repositories/${repoId}/symbols/${symbolId}/relations`, {
      params: { hops },
    });
  }
  getGraph(
    repoId: string,
    params: { file_prefix?: string; relationship_type?: string; limit?: number },
  ): Promise<GraphResponse> {
    return this.req("GET", `/api/v1/repositories/${repoId}/graph`, { params });
  }

  search(
    repoId: string,
    payload: { query: string; k?: number; mode?: string },
  ): Promise<SearchResponse> {
    return this.req("POST", `/api/v1/repositories/${repoId}/search`, { json: payload });
  }
  buildContext(
    repoId: string,
    payload: { query: string; token_budget?: number },
  ): Promise<ContextPackage> {
    return this.req("POST", `/api/v1/repositories/${repoId}/context`, { json: payload });
  }

  createRun(
    repoId: string,
    payload: {
      task_type: "ask" | "review";
      query: string;
      mode: "multiagent" | "baseline";
      engine: "langgraph";
      provider?: string;
      budget_tokens?: number;
      allow_cloud?: boolean;
    },
  ): Promise<RunSummary> {
    return this.req("POST", `/api/v1/repositories/${repoId}/runs`, { json: payload });
  }
  listRuns(repositoryId?: string, limit = 30): Promise<Paginated<RunSummary>> {
    return this.req("GET", "/api/v1/runs", { params: { repository_id: repositoryId, limit } });
  }
  getRun(runId: string): Promise<RunDetail> {
    return this.req("GET", `/api/v1/runs/${runId}`);
  }
  getRunEvidence(runId: string): Promise<EvidenceItem[]> {
    return this.req("GET", `/api/v1/runs/${runId}/evidence`);
  }
  getRunTrace(runId: string): Promise<TraceResponse> {
    return this.req("GET", `/api/v1/runs/${runId}/trace`);
  }
  cancelRun(runId: string): Promise<RunSummary> {
    return this.req("POST", `/api/v1/runs/${runId}/cancel`);
  }
  resumeRun(runId: string): Promise<RunSummary> {
    return this.req("POST", `/api/v1/runs/${runId}/resume`);
  }

  async streamRunEvents(
    runId: string,
    onEvent: (ev: SseEvent) => void,
    signal?: AbortSignal,
  ): Promise<void> {
    const resp = await fetch(`${this.baseUrl}/api/v1/runs/${runId}/events`, {
      method: "GET",
      headers: this.headers(),
      signal,
    });
    if (!resp.ok || !resp.body) {
      throw new ApiError(resp.status, "sse_error", `Stream failed (${resp.status})`);
    }
    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let evId = "";
    let evName = "message";
    let evData = "";

    const flush = () => {
      if (!evData) return;
      try {
        const parsed = JSON.parse(evData) as SseEvent["data"];
        onEvent({ id: evId, event: evName, data: parsed });
      } catch {
        onEvent({ id: evId, event: evName, data: { raw: evData } });
      }
      evId = "";
      evName = "message";
      evData = "";
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (line.startsWith(":")) continue;
        if (line === "") {
          flush();
        } else if (line.startsWith("id:")) {
          evId = line.slice(3).trim();
        } else if (line.startsWith("event:")) {
          evName = line.slice(6).trim();
        } else if (line.startsWith("data:")) {
          evData += line.slice(5).trim();
        }
      }
    }
    flush();
  }

  listJobs(limit = 50): Promise<Paginated<JobRecord>> {
    return this.req("GET", "/api/v1/jobs", { params: { limit } });
  }
  cancelJob(jobId: string): Promise<JobRecord> {
    return this.req("POST", `/api/v1/jobs/${jobId}/cancel`);
  }

  listEvalDatasets(): Promise<EvalDataset[]> {
    return this.req("GET", "/api/v1/evals/datasets");
  }
  startEvalRun(dataset: string, mode: string): Promise<EvalRunResponse> {
    return this.req("POST", "/api/v1/evals/runs", { json: { dataset, mode } });
  }
  getEvalRun(evalRunId: string): Promise<EvalRunResponse> {
    return this.req("GET", `/api/v1/evals/runs/${evalRunId}`);
  }

  authMe(): Promise<AuthMe> {
    return this.req("GET", "/api/v1/auth/me");
  }
  listWorkspaces(): Promise<Workspace[]> {
    return this.req("GET", "/api/v1/workspaces");
  }
  createWorkspace(name: string): Promise<Workspace> {
    return this.req("POST", "/api/v1/workspaces", { json: { name } });
  }
  listWorkspaceMembers(workspaceId: string): Promise<WorkspaceMember[]> {
    return this.req("GET", `/api/v1/workspaces/${workspaceId}/members`);
  }
  upsertWorkspaceMember(
    workspaceId: string,
    user_id: string,
    role: string,
  ): Promise<WorkspaceMember> {
    return this.req("POST", `/api/v1/workspaces/${workspaceId}/members`, {
      json: { user_id, role },
    });
  }
  removeWorkspaceMember(workspaceId: string, userId: string): Promise<void> {
    return this.req("DELETE", `/api/v1/workspaces/${workspaceId}/members/${userId}`);
  }
  listWorkspaceAuditLogs(workspaceId: string): Promise<AuditLogItem[]> {
    return this.req("GET", `/api/v1/workspaces/${workspaceId}/audit-logs`);
  }
}
