import { isAdmin } from "./auth";
import { UploadError } from "./uploads";

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
  });
}

export function errorJson(message: string, status: number, extra: Record<string, unknown> = {}): Response {
  return json({ error: message, ...extra }, status);
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const data = await req.json();
    return data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Runs an admin-only action: returns 401 when not logged in, and turns errors into JSON. */
export async function withAdmin(req: Request, action: () => Promise<Response> | Response): Promise<Response> {
  if (!isAdmin(req)) return errorJson("Not logged in", 401);
  try {
    return await action();
  } catch (err) {
    if (err instanceof UploadError) return errorJson(err.message, err.status, err.extra);
    console.error(err);
    return errorJson("Server error", 500);
  }
}
