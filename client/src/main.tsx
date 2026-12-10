import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter } from "react-router";
import { AccountRoutes } from "./auth";
import "./styles.css";

type ConnectionStatus = "checking" | "ready" | "unavailable";

function App() {
  const [status, setStatus] = useState<ConnectionStatus>("checking");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeout = window.setTimeout(() => controller.abort(), 5_000);

    async function checkReadiness() {
      try {
        const response = await fetch("/api/v1/health/ready", { signal: controller.signal });
        const payload = response.ok ? await response.json() : null;
        if (active) {
          setStatus(payload?.data?.status === "ready" ? "ready" : "unavailable");
        }
      } catch {
        if (active) setStatus("unavailable");
      } finally {
        window.clearTimeout(timeout);
      }
    }

    void checkReadiness();
    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt]);

  return (
    <main className="mx-auto max-w-xl px-6 py-16 sm:py-24">
      <h1 className="font-serif text-5xl font-semibold sm:text-6xl">Kurasa</h1>
      <section className="mt-8 border-t border-stone-300 pt-5" aria-label="Connection">
        <p className="text-stone-700" role="status">
          {status === "checking" && "Checking the service…"}
          {status === "ready" && "Connected to the Kurasa service."}
          {status === "unavailable" && "The Kurasa service is unavailable."}
        </p>
        {status === "unavailable" && (
          <button
            type="button"
            className="mt-3 rounded border border-stone-500 px-4 py-2 focus-visible:outline-2"
            onClick={() => { setStatus("checking"); setAttempt((count) => count + 1); }}
          >
            Try again
          </button>
        )}
      </section>
      <AccountRoutes />
    </main>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("Missing application root");
createRoot(root).render(
  <QueryClientProvider client={new QueryClient()}>
    <HashRouter><App /></HashRouter>
  </QueryClientProvider>,
);
