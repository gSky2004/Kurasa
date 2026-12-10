import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Route, Routes } from "react-router";
import { AccountRoutes } from "./auth";
import "./i18n";
import { StorefrontBrand, StorefrontRoutes } from "./storefront";
import "./styles.css";

type ConnectionStatus = "checking" | "ready" | "unavailable";

function ServiceStatus() {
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
    <section className="py-8">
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
    </section>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("Missing application root");
createRoot(root).render(
  <QueryClientProvider client={new QueryClient()}>
    <HashRouter>
      <main className="mx-auto max-w-5xl px-5 py-6 sm:px-8">
        <StorefrontBrand />
        <AccountRoutes />
        <StorefrontRoutes />
        <Routes><Route path="/status" element={<ServiceStatus />} /><Route path="*" element={null} /></Routes>
      </main>
    </HashRouter>
  </QueryClientProvider>,
);
