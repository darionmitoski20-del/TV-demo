import { json, withAdmin } from "../../../lib/http";
import { listVideos, nowPlaying, playerStatus } from "../../../lib/store";

export const dynamic = "force-dynamic";

// Everything the dashboard needs in one request (refreshed every few seconds).
export async function GET(req: Request) {
  return withAdmin(req, () =>
    json({ videos: listVideos(), nowPlaying: nowPlaying(), player: playerStatus(), serverTime: Date.now() })
  );
}
