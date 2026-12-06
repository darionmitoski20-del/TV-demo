import { errorJson, json, readJson, withAdmin } from "../../../lib/http";
import { playlist, unpublishVideo } from "../../../lib/store";

export const dynamic = "force-dynamic";

// Remove one video from the TV rotation (the others keep playing).
export async function POST(req: Request) {
  return withAdmin(req, async () => {
    const body = await readJson(req);
    if (typeof body.videoId !== "string") return errorJson("videoId missing", 400);
    unpublishVideo(body.videoId);
    return json({ playlist: playlist() });
  });
}
