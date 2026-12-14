import { Bot, KeyRound, Lock, Mail } from "lucide-react";
import { useState } from "react";
import { supabase, supabaseEnabled } from "../lib/supabase";

export function AuthPage({
  onApiKeyLogin,
}: {
  onApiKeyLogin: (apiKey: string) => void;
}) {
  const [tab, setTab] = useState<"login" | "register" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSupabaseSubmit = async () => {
    if (!supabase) return;
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      if (tab === "login") {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
      } else if (tab === "register") {
        const { error: err } = await supabase.auth.signUp({ email, password });
        if (err) throw err;
        setMessage("Account created. Check your inbox to verify your email before signing in.");
      } else {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email);
        if (err) throw err;
        setMessage("Password reset instructions sent to your email.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    if (!supabase) return;
    await supabase.auth.signInWithOAuth({ provider: "google" });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#090B10] p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#252D3A] bg-[#10141D] p-6 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500">
            <Bot className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-white">RepoIntel</h1>
            <p className="text-xs text-slate-400">Multi-Tenant Repository Intelligence</p>
          </div>
        </div>

        {supabaseEnabled ? (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#090B10] p-1 text-xs">
              {(["login", "register", "reset"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`rounded-md py-1.5 font-medium capitalize ${
                    tab === t ? "bg-violet-600 text-white" : "text-slate-400 hover:text-white"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center gap-2 rounded-lg border border-[#252D3A] bg-[#090B10] px-3 py-2">
                <Mail className="h-3.5 w-3.5 text-slate-500" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full bg-transparent text-slate-100 focus:outline-none"
                />
              </div>
              {tab !== "reset" && (
                <div className="flex items-center gap-2 rounded-lg border border-[#252D3A] bg-[#090B10] px-3 py-2">
                  <Lock className="h-3.5 w-3.5 text-slate-500" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full bg-transparent text-slate-100 focus:outline-none"
                  />
                </div>
              )}
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleSupabaseSubmit()}
                className="w-full rounded-lg bg-violet-600 py-2 font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
              >
                {tab === "login" ? "Sign In" : tab === "register" ? "Create Account" : "Send Reset Link"}
              </button>
              <button
                type="button"
                onClick={() => void handleGoogle()}
                className="w-full rounded-lg border border-[#252D3A] bg-[#141A24] py-2 font-medium text-slate-200 hover:border-slate-600"
              >
                Continue with Google
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <div className="rounded-lg border border-cyan-500/25 bg-cyan-500/10 p-3 text-cyan-200">
              Supabase env vars not set — running in Local API-Key mode.
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-[#252D3A] bg-[#090B10] px-3 py-2">
              <KeyRound className="h-3.5 w-3.5 text-slate-500" />
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="ri_..."
                className="w-full bg-transparent font-mono text-slate-100 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => apiKey.trim() && onApiKeyLogin(apiKey.trim())}
              className="w-full rounded-lg bg-violet-600 py-2 font-semibold text-white hover:bg-violet-500"
            >
              Connect with API Key
            </button>
          </div>
        )}

        {message && (
          <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
            {message}
          </div>
        )}
        {error && (
          <div className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
