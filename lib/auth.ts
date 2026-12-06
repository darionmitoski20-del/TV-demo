// One admin account, configured in .env.local. The login is kept in a signed cookie.
import crypto from "node:crypto";

export const SESSION_COOKIE = "fitscreen_session";
const SESSION_DAYS = 14;

function secret(): string | null {
  const s = process.env.SESSION_SECRET;
  return s && s.length >= 16 ? s : null;
}

export function authConfigured(): boolean {
  return Boolean(process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD && secret());
}

function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function checkCredentials(username: string, password: string): boolean {
  if (!authConfigured()) return false;
  // Evaluate both so timing does not reveal which one was wrong.
  const u = safeEqual(username, process.env.ADMIN_USERNAME!);
  const p = safeEqual(password, process.env.ADMIN_PASSWORD!);
  return u && p;
}

function sign(payload: string): string {
  return crypto.createHmac("sha256", secret()!).update(payload).digest("base64url");
}

export function createSessionToken(): string {
  const payload = Buffer.from(
    JSON.stringify({ u: process.env.ADMIN_USERNAME, exp: Date.now() + SESSION_DAYS * 86400_000 })
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string | undefined | null): boolean {
  if (!token || !secret()) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  if (!safeEqual(sig, sign(payload))) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return data.u === process.env.ADMIN_USERNAME && typeof data.exp === "number" && data.exp > Date.now();
  } catch {
    return false;
  }
}

export function getCookie(req: Request, name: string): string | null {
  const header = req.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

export function isAdmin(req: Request): boolean {
  return verifySessionToken(getCookie(req, SESSION_COOKIE));
}

function isHttps(req: Request): boolean {
  return req.headers.get("x-forwarded-proto") === "https" || new URL(req.url).protocol === "https:";
}

export function sessionCookieHeader(req: Request, token: string): string {
  return [
    `${SESSION_COOKIE}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${SESSION_DAYS * 86400}`,
    isHttps(req) ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
}

export function clearCookieHeader(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

// Simple brute-force protection: max 10 failed logins per IP per 15 minutes.
const failures = new Map<string, { count: number; until: number }>();

export function clientIp(req: Request): string {
  return (
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    "local"
  );
}

export function isLockedOut(ip: string): boolean {
  const f = failures.get(ip);
  if (!f) return false;
  if (f.until < Date.now()) {
    failures.delete(ip);
    return false;
  }
  return f.count >= 10;
}

export function recordFailure(ip: string): void {
  const f = failures.get(ip);
  if (!f || f.until < Date.now()) failures.set(ip, { count: 1, until: Date.now() + 15 * 60_000 });
  else f.count++;
}

export function clearFailures(ip: string): void {
  failures.delete(ip);
}
