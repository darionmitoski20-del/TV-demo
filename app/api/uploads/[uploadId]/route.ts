import { json, withAdmin } from "../../../../lib/http";
import { abortUpload, writeChunk } from "../../../../lib/uploads";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ uploadId: string }> };

// Step 2: send the file in pieces.  PUT /api/uploads/<id>?offset=<byte position>
export async function PUT(req: Request, { params }: Ctx) {
  return withAdmin(req, async () => {
    const { uploadId } = await params;
    const offset = Number(new URL(req.url).searchParams.get("offset"));
    const received = await writeChunk(uploadId, offset, req.body);
    return json({ received });
  });
}

// Cancel an upload.
export async function DELETE(req: Request, { params }: Ctx) {
  return withAdmin(req, async () => {
    const { uploadId } = await params;
    abortUpload(uploadId);
    return json({ ok: true });
  });
}
