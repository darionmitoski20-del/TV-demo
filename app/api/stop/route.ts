import { json, withAdmin } from "../../../lib/http";
import { stopPlayback } from "../../../lib/store";

export const dynamic = "force-dynamic";

// STOP: removes all videos from the TV; it shows the FITSCREEN logo.
export async function POST(req: Request) {
  return withAdmin(req, () => {
    stopPlayback();
    return json({ playlist: [] });
  });
}
