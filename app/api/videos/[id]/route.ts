import { errorJson, json, readJson, withAdmin } from "../../../../lib/http";
import { deleteVideo, getVideo, setVideoMuted } from "../../../../lib/store";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

// Change sound on/off for a video.
export async function PATCH(req: Request, { params }: Ctx) {
  return withAdmin(req, async () => {
    const { id } = await params;
    if (!getVideo(id)) return errorJson("Video not found", 404);
    const body = await readJson(req);
    if (typeof body.muted !== "boolean") return errorJson("muted must be true or false", 400);
    return json({ video: setVideoMuted(id, body.muted) });
  });
}

export async function DELETE(req: Request, { params }: Ctx) {
  return withAdmin(req, async () => {
    const { id } = await params;
    if (!/^[a-f0-9]{32}$/.test(id) || !deleteVideo(id)) return errorJson("Video not found", 404);
    return json({ ok: true });
  });
}
