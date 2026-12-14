import { Plus, Shield, Trash2, Users } from "lucide-react";
import { useEffect, useState } from "react";
import type { RepoIntelClient } from "../api/client";
import { ApiError } from "../api/client";
import { Badge, toneForStatus } from "../components/ui/Badge";
import type { AuditLogItem, Workspace, WorkspaceMember } from "../types/api";

export function WorkspacesPage({ client }: { client: RepoIntelClient }) {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [newName, setNewName] = useState("");
  const [inviteUserId, setInviteUserId] = useState("");
  const [inviteRole, setInviteRole] = useState<"ADMIN" | "DEVELOPER" | "VIEWER">("DEVELOPER");
  const [error, setError] = useState<string | null>(null);

  const loadWorkspaces = async () => {
    try {
      const list = await client.listWorkspaces();
      setWorkspaces(list);
      if (!selectedId && list.length > 0) setSelectedId(list[0].id);
    } catch (e) {
      if (e instanceof ApiError) setError(e.message);
    }
  };

  const loadDetail = async (wsId: string) => {
    if (!wsId) return;
    try {
      const [m, a] = await Promise.all([
        client.listWorkspaceMembers(wsId),
        client.listWorkspaceAuditLogs(wsId).catch(() => []),
      ]);
      setMembers(m);
      setAuditLogs(a);
    } catch (e) {
      if (e instanceof ApiError) setError(e.message);
    }
  };

  useEffect(() => {
    void loadWorkspaces();
  }, []);

  useEffect(() => {
    if (selectedId) void loadDetail(selectedId);
  }, [selectedId]);

  const activeWs = workspaces.find((w) => w.id === selectedId);
  const canManageMembers = activeWs?.role === "OWNER" || activeWs?.role === "ADMIN";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#252D3A] bg-[#10141D] p-4">
        <div className="flex items-center gap-2.5">
          <Users className="h-4 w-4 text-violet-400" />
          <h2 className="text-sm font-semibold text-white">Workspaces &amp; RBAC</h2>
        </div>
        <div className="flex items-center gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New workspace name..."
            className="rounded-lg border border-[#252D3A] bg-[#090B10] px-3 py-1.5 text-xs text-slate-200"
          />
          <button
            type="button"
            onClick={() =>
              newName.trim() &&
              void client
                .createWorkspace(newName.trim())
                .then((ws) => {
                  setNewName("");
                  setSelectedId(ws.id);
                  return loadWorkspaces();
                })
                .catch((e) => e instanceof ApiError && setError(e.message))
            }
            className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500"
          >
            <Plus className="h-3.5 w-3.5" />
            Create
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Workspace List */}
        <div className="lg:col-span-4 space-y-2">
          {workspaces.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => setSelectedId(w.id)}
              className={`w-full rounded-xl border p-3.5 text-left transition ${
                selectedId === w.id
                  ? "border-violet-500/60 bg-violet-500/10"
                  : "border-[#252D3A] bg-[#141A24] hover:border-slate-600"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">{w.name}</span>
                <Badge tone="violet">{w.role}</Badge>
              </div>
              <div className="mt-1 font-mono text-[10px] text-slate-500">{w.id}</div>
            </button>
          ))}
        </div>

        {/* Members + Audit Logs */}
        <div className="lg:col-span-8 space-y-4">
          {activeWs && (
            <>
              <div className="rounded-xl border border-[#252D3A] bg-[#10141D] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">
                    Members ({members.length})
                  </span>
                  <Badge tone="cyan">Your role: {activeWs.role}</Badge>
                </div>

                {canManageMembers && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={inviteUserId}
                      onChange={(e) => setInviteUserId(e.target.value)}
                      placeholder="User UUID / ID..."
                      className="flex-1 rounded-lg border border-[#252D3A] bg-[#090B10] px-3 py-1.5 font-mono text-xs text-slate-200"
                    />
                    <select
                      value={inviteRole}
                      onChange={(e) =>
                        setInviteRole(e.target.value as "ADMIN" | "DEVELOPER" | "VIEWER")
                      }
                      className="rounded-lg border border-[#252D3A] bg-[#141A24] px-2.5 py-1.5 text-xs text-slate-200"
                    >
                      <option value="ADMIN">ADMIN</option>
                      <option value="DEVELOPER">DEVELOPER</option>
                      <option value="VIEWER">VIEWER</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        inviteUserId.trim() &&
                        void client
                          .upsertWorkspaceMember(activeWs.id, inviteUserId.trim(), inviteRole)
                          .then(() => {
                            setInviteUserId("");
                            return loadDetail(activeWs.id);
                          })
                          .catch((e) => e instanceof ApiError && setError(e.message))
                      }
                      className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500"
                    >
                      Add / Update
                    </button>
                  </div>
                )}

                <div className="space-y-1.5">
                  {members.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between rounded-lg border border-[#252D3A] bg-[#141A24] px-3 py-2 text-xs"
                    >
                      <span className="font-mono text-slate-200">{m.user_id}</span>
                      <div className="flex items-center gap-2">
                        <Badge tone={toneForStatus(m.role)}>{m.role}</Badge>
                        {canManageMembers && m.role !== "OWNER" && (
                          <button
                            type="button"
                            onClick={() =>
                              void client
                                .removeWorkspaceMember(activeWs.id, m.user_id)
                                .then(() => loadDetail(activeWs.id))
                            }
                            className="text-rose-400 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[#252D3A] bg-[#10141D] p-4">
                <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-white">
                  <Shield className="h-3.5 w-3.5 text-emerald-400" />
                  Audit Logs ({auditLogs.length})
                </div>
                <div className="max-h-60 space-y-1.5 overflow-y-auto text-xs">
                  {auditLogs.length === 0 ? (
                    <div className="text-slate-500">No audit events recorded yet.</div>
                  ) : (
                    auditLogs.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between rounded border border-[#252D3A] bg-[#141A24] px-3 py-1.5"
                      >
                        <span className="font-mono text-slate-200">
                          {a.action} · {a.resource_type} ({a.resource_id})
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">
                          {a.actor_id}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
