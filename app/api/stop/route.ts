import { json, withAdmin } from "../../../lib/http";
import { stopPlayback } from "../../../lib/store";

export const dynamic = "force-dynamic";

// STOP: the TV stops the ad and shows the FITSCREEN logo.
export async function POST(req: Request) {
  return withAdmin(req, () => {
    stopPlayback();
    return json({ nowPlaying: null });
  });
}
