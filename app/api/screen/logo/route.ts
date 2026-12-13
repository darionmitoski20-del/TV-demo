import { errorJson, json, withAdmin } from "../../../../lib/http";
import { getScreenSettings, MAX_LOGO_BYTES, removeLogo, saveLogo } from "../../../../lib/screen";

export const dynamic = "force-dynamic";

// Upload the gym logo: the image file is the request body.
export async function POST(req: Request) {
  return withAdmin(req, async () => {
    if (Number(req.headers.get("content-length") || 0) > MAX_LOGO_BYTES) return errorJson("Logo must be smaller than 5 MB", 413);
    const data = Buffer.from(await req.arrayBuffer());
    try {
      saveLogo(req.headers.get("content-type") || "", data);
    } catch (e) {
      return errorJson((e as Error).message, 400);
    }
    return json({ screen: getScreenSettings() });
  });
}

export async function DELETE(req: Request) {
  return withAdmin(req, () => {
    removeLogo();
    return json({ screen: getScreenSettings() });
  });
}
