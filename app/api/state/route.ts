import { json, withAdmin } from "../../../lib/http";
import { listVideos, playerStatus, playlist } from "../../../lib/store";

export const dynamic = "force-dynamic";

// Everything the dashboard needs in one request (refreshed every few seconds).
export async function GET(req: Request) {
  return withAdmin(req, () =>
    json({ videos: listVideos(), playlist: playlist(), player: playerStatus(), serverTime: Date.now() })
  );
}
