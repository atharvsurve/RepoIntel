import {
  Activity,
  Bell,
  Bot,
  ChevronLeft,
  ChevronRight,
  Code2,
  Cpu,
  FlaskConical,
  FolderGit2,
  GitFork,
  LayoutDashboard,
  Search,
  Settings,
  ShieldAlert,
  Sparkles,
  User,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import type { ProvidersMeta, Repository } from "../types/api";
import { Badge, toneForStatus } from "./ui/Badge";

export type PageId =
  | "dashboard"
  | "repositories"
  | "explorer"
  | "investigate"
  | "review"
  | "graph"
  | "workspaces"
  | "evals"
  | "observability"
  | "settings";

export const NAV_ITEMS: Array<{ id: PageId; label: string; hint: string; icon: typeof LayoutDashboard }> = [
  { id: "dashboard", label: "Dashboard", hint: "Overview & health", icon: LayoutDashboard },
  { id: "investigate", label: "AI Investigation", hint: "LangGraph & SSE", icon: Sparkles },
  { id: "explorer", label: "Code Explorer", hint: "Files & symbols", icon: Code2 },
  { id: "graph", label: "Dependency Graph", hint: "Architecture", icon: GitFork },
  { id: "review", label: "Code Review", hint: "PR findings", icon: ShieldAlert },
  { id: "repositories", label: "Repositories", hint: "Clone & upload", icon: FolderGit2 },
  { id: "workspaces", label: "Workspaces", hint: "RBAC & audit", icon: Users },
  { id: "evals", label: "Evaluation Center", hint: "YAML datasets", icon: FlaskConical },
  { id: "observability", label: "Observability", hint: "Traces & metrics", icon: Activity },
  { id: "settings", label: "Settings", hint: "API key & host", icon: Settings },
];

export function Layout({
  activePage,
  onNavigate,
  repos,
  activeRepo,
  onSelectRepo,
  meta,
  apiHealthy,
  notifications,
  onOpenPalette,
  children,
}: {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  repos: Repository[];
  activeRepo: Repository | null;
  onSelectRepo: (id: string) => void;
  meta: ProvidersMeta | null;
  apiHealthy: boolean | null;
  notifications: string[];
  onOpenPalette: () => void;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#090B10] text-slate-100">
      {/* Left Sidebar */}
      <aside
        className={`flex shrink-0 flex-col border-r border-[#252D3A] bg-[#0D1017] transition-all duration-200 ${
          collapsed ? "w-16" : "w-60"
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-[#252D3A] px-3.5">
          {!collapsed && (
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-cyan-500 shadow-lg shadow-violet-500/20">
                <Bot className="h-4 w-4 text-white" />
              </div>
              <div>
                <div className="text-sm font-semibold tracking-tight text-white">RepoIntel</div>
                <div className="text-[10px] text-slate-400">Code Intelligence</div>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label="Toggle sidebar"
            className="rounded-md p-1.5 text-slate-400 hover:bg-[#141A24] hover:text-white"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-2.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                title={collapsed ? item.label : undefined}
                className={`group flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition ${
                  active
                    ? "border border-violet-500/30 bg-violet-500/15 text-white shadow-sm"
                    : "border border-transparent text-slate-400 hover:bg-[#141A24] hover:text-slate-100"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-violet-400" : "text-slate-500 group-hover:text-slate-300"
                  }`}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div className="border-t border-[#252D3A] p-3 text-xs">
          {!collapsed ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-slate-400">
                <span className="truncate">Workspace</span>
                <span className="font-mono text-[11px] text-slate-200">
                  {activeRepo ? activeRepo.name : "None"}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>Provider</span>
                <span className="font-mono text-[11px] text-cyan-300">
                  {meta?.default_provider ?? "offline"}
                </span>
              </div>
              <div className="flex items-center gap-2 pt-1 text-slate-300">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#141A24] border border-[#252D3A]">
                  <User className="h-3.5 w-3.5 text-violet-400" />
                </div>
                <span className="truncate text-[12px]">Local Developer</span>
              </div>
            </div>
          ) : (
            <div className="flex justify-center">
              <User className="h-4 w-4 text-slate-400" />
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navigation */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#252D3A] bg-[#0D1017]/80 px-5 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <select
              value={activeRepo?.id ?? ""}
              onChange={(e) => onSelectRepo(e.target.value)}
              aria-label="Active repository"
              className="rounded-lg border border-[#252D3A] bg-[#141A24] px-3 py-1.5 text-xs font-medium text-slate-100 focus:border-violet-500 focus:outline-none"
            >
              {repos.length === 0 && <option value="">No repositories indexed</option>}
              {repos.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.id})
                </option>
              ))}
            </select>
            {activeRepo && (
              <Badge
                tone={toneForStatus(activeRepo.status)}
                pulse={activeRepo.status === "indexing" || activeRepo.status === "cloning"}
              >
                {activeRepo.status}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onOpenPalette}
              className="hidden items-center gap-2 rounded-lg border border-[#252D3A] bg-[#141A24] px-3 py-1.5 text-xs text-slate-400 transition hover:border-slate-600 hover:text-slate-200 sm:flex"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Quick jump...</span>
              <kbd className="ml-2 rounded border border-[#252D3A] bg-[#090B10] px-1.5 py-0.5 font-mono text-[10px]">
                Ctrl K
              </kbd>
            </button>

            <div className="hidden items-center gap-1.5 rounded-lg border border-[#252D3A] bg-[#141A24] px-2.5 py-1 text-xs md:flex">
              <Cpu className="h-3.5 w-3.5 text-violet-400" />
              <span className="text-slate-300">{meta?.default_provider ?? "api"}</span>
              <span
                className={`ml-1 h-2 w-2 rounded-full ${
                  apiHealthy ? "bg-emerald-400" : "bg-rose-400"
                }`}
                title={apiHealthy ? "Backend Ready" : "Backend Unreachable"}
              />
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifs((v) => !v)}
                aria-label="Notifications"
                className="relative rounded-lg border border-[#252D3A] bg-[#141A24] p-1.5 text-slate-300 hover:text-white"
              >
                <Bell className="h-4 w-4" />
                {notifications.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-violet-500 text-[9px] font-bold text-white">
                    {notifications.length}
                  </span>
                )}
              </button>
              {showNotifs && (
                <div className="absolute right-0 top-10 z-40 w-72 rounded-xl border border-[#252D3A] bg-[#10141D] p-3 shadow-xl">
                  <div className="mb-2 text-xs font-semibold text-slate-300">Activity Feed</div>
                  {notifications.length === 0 ? (
                    <div className="text-xs text-slate-500">No recent events.</div>
                  ) : (
                    <ul className="space-y-1.5 text-xs text-slate-300">
                      {notifications.slice(0, 6).map((n, i) => (
                        <li key={i} className="rounded bg-[#141A24] px-2 py-1.5">
                          {n}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Viewport */}
        <main className="min-h-0 flex-1 overflow-y-auto p-5">{children}</main>
      </div>
    </div>
  );
}
