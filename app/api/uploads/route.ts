import { json, readJson, withAdmin } from "../../../lib/http";
import { startUpload } from "../../../lib/uploads";

export const dynamic = "force-dynamic";

// Step 1 of an upload: tell the server the file name and size.
export async function POST(req: Request) {
  return withAdmin(req, async () => {
    const body = await readJson(req);
    return json(startUpload(body.name, body.size), 201);
  });
}
