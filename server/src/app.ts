import { resolve } from "node:path";
import express, { type ErrorRequestHandler, type Router } from "express";

type CheckDatabase = () => Promise<void>;

export function createApp(checkDatabase?: CheckDatabase, clientDistDir?: string, auth?: Router, seller?: Router, storefront?: Router) {
  const app = express();

  app.disable("x-powered-by");
  app.use((_request, response, next) => {
    response.set("Cache-Control", "no-store");
    response.set("X-Content-Type-Options", "nosniff");
    next();
  });

  app.get("/api/v1/health", (_request, response) => {
    response.json({ data: { status: "ok" } });
  });

  app.get("/api/v1/health/ready", async (_request, response) => {
    try {
      if (!checkDatabase) {
        response.status(503).json({ error: { code: "NOT_READY", message: "Service unavailable" } });
        return;
      }
      await checkDatabase();
      response.json({ data: { status: "ready" } });
    } catch {
      console.error(JSON.stringify({ event: "database_readiness_failed" }));
      response.status(503).json({ error: { code: "NOT_READY", message: "Service unavailable" } });
    }
  });

  if (auth) app.use("/api/v1/auth", auth);
  if (seller) app.use("/api/v1/seller", seller);
  if (storefront) app.use("/api/v1/storefront", storefront);

  if (clientDistDir) {
    const serveClient = express.static(resolve(clientDistDir), { redirect: false });
    app.use((request, response, next) => {
      if (request.path === "/api" || request.path.startsWith("/api/")) {
        next();
        return;
      }
      serveClient(request, response, next);
    });
  }

  app.use((_request, response) => {
    response.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } });
  });

  const handleError: ErrorRequestHandler = (_error, _request, response, next) => {
    console.error(JSON.stringify({ event: "request_failed" }));
    if (response.headersSent) {
      next(_error);
      return;
    }
    const status = (_error as { status?: number }).status;
    if (status === 400 || status === 413 || status === 415) {
      response.status(status).json({ error: { code: "INVALID_BODY", message: "Invalid request body" } });
      return;
    }
    response.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Unexpected error" } });
  };
  app.use(handleError);

  return app;
}
