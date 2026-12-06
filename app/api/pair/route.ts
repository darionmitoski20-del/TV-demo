import { errorJson, json, readJson, withAdmin } from "../../../lib/http";
import { pairWithCode, playerStatus, unpairAll } from "../../../lib/store";

export const dynamic = "force-dynamic";

// Connect the TV using the code shown on its screen.
export async function POST(req: Request) {
  return withAdmin(req, async () => {
    const body = await readJson(req);
    if (typeof body.code !== "string" || !pairWithCode(body.code)) {
      return errorJson("Code not found. Check the code on the TV screen and try again.", 404);
    }
    return json({ player: playerStatus() });
  });
}

// Disconnect the TV (it will show a new code).
export async function DELETE(req: Request) {
  return withAdmin(req, () => {
    unpairAll();
    return json({ player: playerStatus() });
  });
}
