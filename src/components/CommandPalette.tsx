import { AnimatePresence, motion } from "framer-motion";
import { Command, FolderGit2, Search } from "lucide-react";
import { useEffect, useState } from "react";
import type { Repository } from "../types/api";

export interface NavItem {
  id: string;
  label: string;
  hint: string;
}

export function CommandPalette({
  open,
  onClose,
  navItems,
  repos,
  onNavigate,
  onSelectRepo,
}: {
  open: boolean;
  onClose: () => void;
  navItems: NavItem[];
  repos: Repository[];
  onNavigate: (id: string) => void;
  onSelectRepo: (id: string) => void;
}) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) onClose();
        else onNavigate("__open_palette__");
      } else if (e.key === "Escape" && open) {
        onClose();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose, onNavigate]);

  const q = query.trim().toLowerCase();
  const filteredNav = navItems.filter(
    (n) => !q || n.label.toLowerCase().includes(q) || n.hint.toLowerCase().includes(q),
  );
  const filteredRepos = repos.filter(
    (r) => !q || r.name.toLowerCase().includes(q) || r.id.toLowerCase().includes(q),
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 pt-24 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.15 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-xl border border-[#252D3A] bg-[#10141D] shadow-2xl"
          >
            <div className="flex items-center gap-2.5 border-b border-[#252D3A] px-4 py-3">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to workspace, repository, or tool..."
                className="w-full bg-transparent text-sm text-slate-100 placeholder-slate-500 focus:outline-none"
              />
              <kbd className="rounded border border-[#252D3A] bg-[#141A24] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                ESC
              </kbd>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Navigation
              </div>
              {filteredNav.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onNavigate(item.id);
                    onClose();
                    setQuery("");
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-slate-200 transition hover:bg-violet-500/15 hover:text-white"
                >
                  <span className="flex items-center gap-2">
                    <Command className="h-3.5 w-3.5 text-violet-400" />
                    {item.label}
                  </span>
                  <span className="text-xs text-slate-500">{item.hint}</span>
                </button>
              ))}
              {filteredRepos.length > 0 && (
                <>
                  <div className="mt-2 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Repositories
                  </div>
                  {filteredRepos.map((repo) => (
                    <button
                      key={repo.id}
                      type="button"
                      onClick={() => {
                        onSelectRepo(repo.id);
                        onClose();
                        setQuery("");
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-slate-200 transition hover:bg-cyan-500/10 hover:text-white"
                    >
                      <span className="flex items-center gap-2">
                        <FolderGit2 className="h-3.5 w-3.5 text-cyan-400" />
                        {repo.name}
                      </span>
                      <span className="font-mono text-xs text-slate-500">{repo.id}</span>
                    </button>
                  ))}
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
