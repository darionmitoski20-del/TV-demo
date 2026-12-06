import { json, withAdmin } from "../../../../../lib/http";
import { completeUpload } from "../../../../../lib/uploads";

export const dynamic = "force-dynamic";

// Step 3: all pieces are sent, check the file and add it to the video list.
export async function POST(req: Request, { params }: { params: Promise<{ uploadId: string }> }) {
  return withAdmin(req, async () => {
    const { uploadId } = await params;
    return json({ video: completeUpload(uploadId) }, 201);
  });
}
