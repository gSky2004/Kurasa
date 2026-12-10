import express, { type Request, type RequestHandler, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import { loginInput, registerInput, sessionLifetimeMs } from "./identity.js";
import type { createAuthService, Identity } from "./service.js";

type Service = ReturnType<typeof createAuthService>;
type Policy = { origins: string[]; secure: boolean };
const failure = (response: Response, status: number, code: string, message: string) =>
  response.status(status).json({ error: { code, message } });

function readToken(request: Request, name: string) {
  const matching = (request.headers.cookie ?? "").split(";").map((value) => value.trim())
    .filter((part) => part.startsWith(name + "="));
  const token = matching.length === 1 ? matching[0].slice(name.length + 1) : "";
  return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : undefined;
}

export function createAuthRouter(service: Service, policy: Policy) {
  const router = express.Router();
  const cookieName = policy.secure ? "__Host-kurasa_session" : "kurasa_session";
  const cookie = { httpOnly: true, secure: policy.secure, sameSite: "lax", path: "/" } as const;
  const protectMutation: RequestHandler = (request, response, next) => {
    const origin = request.get("origin");
    if (!origin || !policy.origins.includes(origin)) {
      failure(response, 403, "ORIGIN_DENIED", "Request origin is not allowed");
      return;
    }
    if (!request.is("application/json")) {
      failure(response, 415, "JSON_REQUIRED", "Send an application/json body");
      return;
    }
    next();
  };
  const limit = rateLimit({
    windowMs: 15 * 60 * 1_000, limit: 20, standardHeaders: "draft-8", legacyHeaders: false,
    handler: (_request, response) => failure(response, 429, "RATE_LIMITED", "Too many attempts. Try again later."),
  });
  const parseJson = express.json({ limit: "8kb" });

  router.post("/register", protectMutation, limit, parseJson, async (request, response) => {
    const input = registerInput.safeParse(request.body);
    if (!input.success) {
      failure(response, 400, "INVALID_INPUT", "Check your name, Tanzania phone number, email and password");
      return;
    }
    const user = await service.register(input.data);
    if (!user) {
      failure(response, 409, "REGISTRATION_UNAVAILABLE", "Unable to register this account");
      return;
    }
    response.status(201).json({ data: user });
  });

  router.post("/login", protectMutation, limit, parseJson, async (request, response) => {
    const input = loginInput.safeParse(request.body);
    const result = input.success ? await service.login(input.data.phone, input.data.password) : undefined;
    if (!result) {
      failure(response, 401, "INVALID_CREDENTIALS", "Phone number or password is incorrect");
      return;
    }
    const previous = readToken(request, cookieName);
    if (previous) await service.logout(previous);
    response.cookie(cookieName, result.token, { ...cookie, maxAge: sessionLifetimeMs });
    response.json({ data: result.user });
  });

  router.post("/logout", protectMutation, async (request, response) => {
    const token = readToken(request, cookieName);
    if (token) await service.logout(token);
    response.clearCookie(cookieName, cookie);
    response.status(204).end();
  });

  router.get("/me", requireRole(service, policy), (_request, response) => response.json({ data: response.locals.user }));
  router.get("/server", requireRole(service, policy, "SERVER"), (_request, response) => response.json({ data: response.locals.user }));
  return router;
}

export function requireRole(service: Service, policy: Policy, role?: Identity["role"]): RequestHandler {
  const cookieName = policy.secure ? "__Host-kurasa_session" : "kurasa_session";
  return async (request, response, next) => {
      const token = readToken(request, cookieName);
      const user = token ? await service.authenticate(token) : undefined;
      if (!user) {
        failure(response, 401, "AUTH_REQUIRED", "Sign in to continue");
        return;
      }
      if (role && user.role !== role) {
        failure(response, 403, "FORBIDDEN", "Access denied");
        return;
      }
      response.locals.user = user;
      next();
    };
  }
