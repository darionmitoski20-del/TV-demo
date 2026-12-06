import {
  authConfigured,
  checkCredentials,
  clearFailures,
  clientIp,
  createSessionToken,
  isLockedOut,
  recordFailure,
  sessionCookieHeader,
} from "../../../../lib/auth";
import { errorJson, json, readJson } from "../../../../lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!authConfigured()) {
    return errorJson("Server is not set up yet. Run `npm run setup` and restart.", 500);
  }
  const ip = clientIp(req);
  if (isLockedOut(ip)) return errorJson("Too many failed attempts. Try again in 15 minutes.", 429);

  const body = await readJson(req);
  const username = typeof body.username === "string" ? body.username : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!checkCredentials(username, password)) {
    recordFailure(ip);
    return errorJson("Wrong username or password", 401);
  }
  clearFailures(ip);
  return json({ ok: true }, 200, { "set-cookie": sessionCookieHeader(req, createSessionToken()) });
}
