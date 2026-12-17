import jwt from "jsonwebtoken";
import type { NextFunction, Request, Response } from "express";
import { HttpError } from "./http.js";

if (process.env.NODE_ENV === "production" && !process.env.JWT_SECRET) throw new Error("Set JWT_SECRET on the live server");
const SECRET = process.env.JWT_SECRET ?? "change-me-local-dev-only";
const ACCESS_TTL = "1h";
const REFRESH_TTL = "30d";

type TokenPayload = { sub: string; kind: "access" | "refresh" };

export function issueTokens(userId: string) {
  return {
    accessToken: jwt.sign({ sub: userId, kind: "access" }, SECRET, { expiresIn: ACCESS_TTL }),
    refreshToken: jwt.sign({ sub: userId, kind: "refresh" }, SECRET, { expiresIn: REFRESH_TTL }),
  };
}

export function verify(token: string, kind: TokenPayload["kind"]): string {
  try {
    const payload = jwt.verify(token, SECRET) as TokenPayload;
    if (payload.kind !== kind) throw new Error("wrong token kind");
    return payload.sub;
  } catch {
    throw new HttpError(401, "invalid_token", "Please sign in again");
  }
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

function readBearer(req: Request): string | null {
  const header = req.headers.authorization ?? "";
  const [scheme, token] = header.split(" ");
  return scheme === "Bearer" && token ? token : null;
}

/** Sets req.userId when a valid token is sent, but lets guests through. */
export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const token = readBearer(req);
  if (token) {
    try {
      req.userId = verify(token, "access");
    } catch {
      // a stale token on a public page is treated as a guest
    }
  }
  next();
}

/** Rejects the request unless a valid access token is sent. */
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = readBearer(req);
  if (!token) return next(new HttpError(401, "unauthorized", "Please sign in"));
  try {
    req.userId = verify(token, "access");
    next();
  } catch (e) {
    next(e);
  }
}

export function me(req: Request): string {
  if (!req.userId) throw new HttpError(401, "unauthorized", "Please sign in");
  return req.userId;
}
