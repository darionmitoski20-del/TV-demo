import { errorJson, json, readJson, withAdmin } from "../../../lib/http";
import { playlist, publishVideo } from "../../../lib/store";

export const dynamic = "force-dynamic";

// PUBLISH: adds the video to the TV rotation. The TV picks it up within ~3 seconds.
export async function POST(req: Request) {
  return withAdmin(req, async () => {
    const body = await readJson(req);
    if (typeof body.videoId !== "string" || !publishVideo(body.videoId)) return errorJson("Video not found", 404);
    return json({ playlist: playlist() });
  });
}
