import { useCallback, useEffect, useState } from "react";
import type { HealthResponse } from "@krikbuzz/shared";

type Connection = "checking" | "connected" | "offline";

export default function App() {
  const [connection, setConnection] = useState<Connection>("checking");

  const checkHealth = useCallback(async () => {
    setConnection("checking");
    try {
      const response = await fetch("/api/health", { signal: AbortSignal.timeout(5000) });
      if (!response.ok) throw new Error("Health check failed");
      const result: HealthResponse = await response.json();
      setConnection(result.status === "ok" ? "connected" : "offline");
    } catch {
      setConnection("offline");
    }
  }, []);

  useEffect(() => { void checkHealth(); }, [checkHealth]);

  return (
    <div className="min-h-screen bg-[#0c120f] text-[#edf4ed]">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5 sm:px-8">
          <a href="/" className="flex items-center gap-3 font-bold tracking-tight">
            <span className="grid size-9 place-items-center rounded-full bg-[#bbf56e] text-[#14210b] text-xl" aria-hidden="true">K</span>
            <span>Krikbuzz <span className="text-[#bbf56e]">Live</span></span>
          </a>
          <div className="flex items-center gap-2 text-xs text-zinc-300" role="status" aria-live="polite">
            <span aria-hidden="true" className={`size-2 rounded-full ${connection === "connected" ? "bg-[#bbf56e]" : connection === "offline" ? "bg-red-400" : "bg-amber-400"}`} />
            {connection === "connected" ? "API connected" : connection === "offline" ? "API offline" : "Connecting…"}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-16">
        <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-[#bbf56e]">Match centre</p>
        <h1 className="max-w-2xl text-4xl font-bold leading-tight tracking-tight sm:text-6xl">Every ball. Every moment.</h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-zinc-400">Your home for live cricket, ball-by-ball updates and the fan conversation.</p>

        <section className="mt-10 rounded-2xl border border-white/10 bg-[#151e18] p-5 sm:p-8" aria-labelledby="match-heading">
          <div className="flex items-center justify-between gap-4">
            <h2 id="match-heading" className="text-lg font-semibold">Demo match</h2>
            <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-zinc-400">Not started</span>
          </div>
          <div className="my-8 flex items-center gap-4">
            <div className="grid size-12 place-items-center rounded-full bg-[#253628] font-bold text-[#bbf56e]" aria-label="India">IND</div>
            <span className="font-semibold text-zinc-400">vs</span>
            <div className="grid size-12 place-items-center rounded-full bg-[#3b3020] font-bold text-[#f8cf7c]" aria-label="Australia">AUS</div>
          </div>
          <p className="text-sm text-zinc-400">The foundation is ready. Live scoring will begin once the match simulator and WebSocket hub are implemented.</p>
          {connection === "offline" && <p role="alert" className="mt-4 rounded-lg bg-red-950/40 p-3 text-sm text-red-200">Unable to reach the backend. Start the server, then retry.</p>}
          <button type="button" disabled={connection === "checking"} onClick={() => void checkHealth()} className="mt-5 rounded-lg bg-[#bbf56e] px-4 py-2.5 text-sm font-semibold text-[#14210b] transition hover:bg-[#d2ff9b] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#bbf56e]">
            {connection === "checking" ? "Checking connection…" : "Check connection"}
          </button>
        </section>
      </main>
    </div>
  );
}
