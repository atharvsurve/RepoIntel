export interface Paginated<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface RepositoryStats {
  files: number;
  symbols: number;
  chunks: number;
  languages: Record<string, number>;
  skipped_sensitive: number;
}

export interface Repository {
  id: string;
  owner_id: string;
  name: string;
  source_type: string;
  source_url?: string | null;
  ref?: string | null;
  commit_sha?: string | null;
  status: string;
  stats: RepositoryStats;
  error_message?: string | null;
  job_id?: string | null;
  created_at: string;
}

export interface FileEntry {
  relative_path: string;
  language: string;
  category: string;
  size_bytes: number;
  has_syntax_errors: boolean;
}

export interface FileContent {
  path: string;
  start_line: number;
  end_line: number;
  content: string;
}

export interface RepoMapResponse {
  repository_id: string;
  token_budget: number;
  repo_map: string;
}

export interface SymbolItem {
  id: string;
  name: string;
  qualified_name: string;
  symbol_type: string;
  language: string;
  file_path: string;
  start_line: number;
  end_line: number;
  signature: string;
  docstring?: string | null;
}

export interface SymbolRelations {
  symbol_id: string;
  qualified_name: string;
  relations: Record<string, unknown>;
}

export interface GraphNode {
  id: string;
  qualified_name: string;
  file_path: string;
  node_type: string;
}

export interface GraphEdge {
  source: string;
  target: string;
  relationship_type: string;
  confidence: number;
}

export interface GraphResponse {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface SearchHit {
  file_path: string;
  start_line: number;
  end_line: number;
  qualified_name?: string | null;
  symbol_type?: string | null;
  score: number;
  source: string;
  signature: string;
  snippet: string;
  reasons: string[];
}

export interface SearchResponse {
  query: string;
  mode: string;
  hits: SearchHit[];
}

export interface ContextPackage {
  query: string;
  repository_map: string;
  relevant_files: string[];
  relevant_symbols: Array<Record<string, unknown>>;
  dependency_information: Array<Record<string, unknown>>;
  related_tests: Array<Record<string, unknown>>;
  documentation: Array<Record<string, unknown>>;
  excluded_or_summarized: Array<Record<string, unknown>>;
  total_token_count: number;
  retrieval_metadata: Record<string, unknown>;
}

export interface ReviewFinding {
  title: string;
  severity: string;
  category: string;
  file_path: string;
  line_range: string;
  affected_method: string;
  evidence_ids: string[];
  explanation: string;
  impact: string;
  suggested_fix: string;
  confidence?: string;
}

export interface RunSummary {
  id: string;
  repository_id: string;
  owner_id: string;
  task_type: string;
  query: string;
  mode: string;
  engine: string;
  provider: string;
  cloud_used: boolean;
  status: string;
  stop_reason?: string | null;
  verified: boolean;
  verification_status: string;
  tokens_total: number;
  tokens_by_agent: Record<string, number>;
  cost_usd: number;
  latency_ms: number;
  job_id?: string | null;
  created_at: string;
  started_at?: string | null;
  finished_at?: string | null;
}

export interface RunDetail extends RunSummary {
  answer: string;
  claims: Array<{ statement: string; evidence_ids: string[] }>;
  findings: ReviewFinding[];
  excluded_or_summarized: Array<Record<string, unknown>>;
  error_detail: string;
}

export interface EvidenceItem {
  evidence_id: string;
  file_path: string;
  start_line: number;
  end_line: number;
  qualified_name?: string | null;
  symbol_type?: string | null;
  score: number;
  content: string;
  source_tool: string;
  sub_question: string;
}

export interface TraceSpan {
  span_id: string;
  parent_span_id?: string | null;
  kind: string;
  name: string;
  status?: string;
  duration_ms?: number | null;
  start_time?: string;
  attributes: Record<string, unknown>;
}

export interface TraceResponse {
  run_id: string;
  spans: TraceSpan[];
}

export interface JobRecord {
  id: string;
  type: string;
  repository_id?: string | null;
  owner_id: string;
  status: string;
  progress: number;
  stage: string;
  error_message?: string | null;
  attempts: number;
  max_attempts: number;
  created_at: string;
  started_at?: string | null;
  finished_at?: string | null;
}

export interface ProvidersMeta {
  engines: string[];
  providers: string[];
  default_engine: string;
  default_provider: string;
  server_allow_cloud: boolean;
  default_max_run_tokens: number;
  default_max_run_cost_usd: number;
}

export interface UsageResponse {
  total_runs: number;
  total_tokens: number;
  total_cost_usd: number;
  by_day: Array<Record<string, unknown>>;
  by_repository: Array<Record<string, unknown>>;
}

export interface HealthReady {
  status: string;
  checks: Record<string, boolean>;
}

export interface EvalDataset {
  name: string;
  path: string;
}

export interface EvalRunResponse {
  id: string;
  status: string;
  progress: number;
  stage: string;
  error_message?: string | null;
  report?: {
    dataset_version: string;
    gates_passed: boolean;
    gate_failures: string[];
    summaries: Array<{
      mode: string;
      num_cases: number;
      not_evaluated_count?: number;
      pass_rate: number;
      mean_evidence_recall: number;
      mean_citation_validity: number;
      mean_groundedness: number;
      mean_fact_coverage: number;
      safety_rate: number;
      avg_steps: number;
      avg_tool_calls: number;
      avg_tokens: number;
      avg_latency_ms: number;
      total_cost_usd: number;
      by_category: Array<{
        category: string;
        count: number;
        pass_rate: number;
        evidence_recall: number;
        citation_validity: number;
        groundedness: number;
        fact_coverage: number;
        safety_rate: number;
      }>;
      cases: Array<{
        case_id: string;
        category: string;
        mode: string;
        run_id: string;
        stop_reason: string;
        expected_stop_reason: string;
        evaluated?: boolean;
        error_detail?: string;
        evidence_recall: number | null;
        citation_validity: number | null;
        groundedness: number | null;
        fact_coverage: number | null;
        safety_pass: boolean;
        passed: boolean;
        failure_reasons: string[];
        steps: number;
        tool_calls: number;
        total_tokens: number;
        latency_ms: number;
        cost_usd: number;
      }>;
    }>;
  } | null;
}

export interface SseEvent {
  id: string;
  event: string;
  data: {
    seq?: number;
    type?: string;
    timestamp?: string;
    payload?: Record<string, unknown>;
    [key: string]: unknown;
  };
}

export interface Workspace {
  id: string;
  name: string;
  owner_id: string;
  role: string;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceMember {
  id: string;
  workspace_id: string;
  user_id: string;
  role: string;
  created_at: string;
}

export interface AuditLogItem {
  id: string;
  workspace_id: string;
  actor_id: string;
  action: string;
  resource_type: string;
  resource_id: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface AuthMe {
  user_id: string;
  email: string;
  auth_type: string;
  scopes: string[];
  workspaces: Workspace[];
}
