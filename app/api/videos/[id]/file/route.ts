import { isAdmin } from "../../../../../lib/auth";
import { serveVideoFile } from "../../../../../lib/serveFile";
import { getVideo, isPairedDevice, videoPath } from "../../../../../lib/store";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

// The video file itself. Allowed for the logged-in admin (preview) and the paired TV player.
async function handle(req: Request, { params }: Ctx): Promise<Response> {
  const { id } = await params;
  const device = new URL(req.url).searchParams.get("device");
  if (!isAdmin(req) && !isPairedDevice(device)) return new Response("Forbidden", { status: 403 });
  if (!/^[a-f0-9]{32}$/.test(id) || !getVideo(id)) return new Response("Not found", { status: 404 });
  return serveVideoFile(req, videoPath(id));
}

export const GET = handle;
export const HEAD = handle;
