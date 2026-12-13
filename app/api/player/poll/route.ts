import { errorJson, json, readJson } from "../../../../lib/http";
import { screenForPlayer } from "../../../../lib/screen";
import { isValidDeviceId, playerCheckIn, playlist } from "../../../../lib/store";

export const dynamic = "force-dynamic";

// The TV player calls this every 3 seconds. It answers "show this code" or "play these videos in a loop".
export async function POST(req: Request) {
  const body = await readJson(req);
  if (!isValidDeviceId(body.deviceId)) return errorJson("Invalid device id", 400);
  const onScreen = typeof body.onScreen === "string" && /^[a-f0-9]{32}$/.test(body.onScreen) ? body.onScreen : null;
  const device = playerCheckIn(body.deviceId, onScreen);
  if (device.paired !== 1) return json({ paired: false, code: device.pair_code });

  return json({
    paired: true,
    screen: await screenForPlayer(),
    playlist: playlist().map((v) => ({
      videoId: v.id,
      name: v.name,
      size: v.size,
      muted: v.muted,
      url: `/api/videos/${v.id}/file?device=${encodeURIComponent(body.deviceId as string)}`,
    })),
  });
}
