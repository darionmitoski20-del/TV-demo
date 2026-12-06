import { errorJson, json, readJson } from "../../../../lib/http";
import { isValidDeviceId, nowPlaying, playerCheckIn } from "../../../../lib/store";

export const dynamic = "force-dynamic";

// The TV player calls this every 3 seconds. It answers "show this code" or "play this video".
export async function POST(req: Request) {
  const body = await readJson(req);
  if (!isValidDeviceId(body.deviceId)) return errorJson("Invalid device id", 400);
  const device = playerCheckIn(body.deviceId);
  if (device.paired !== 1) return json({ paired: false, code: device.pair_code });

  const np = nowPlaying();
  return json({
    paired: true,
    play: np
      ? {
          videoId: np.id,
          name: np.name,
          size: np.size,
          muted: np.muted,
          publishedAt: np.publishedAt,
          url: `/api/videos/${np.id}/file?device=${encodeURIComponent(body.deviceId)}`,
        }
      : null,
  });
}
