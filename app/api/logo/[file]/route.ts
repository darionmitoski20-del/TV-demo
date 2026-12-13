import fs from "node:fs";
import { logoPath } from "../../../../lib/screen";

export const dynamic = "force-dynamic";

const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

// The gym logo shown on the TV (public; every upload gets a new file name).
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  let full: string;
  try {
    full = logoPath(file);
  } catch {
    return new Response("Not found", { status: 404 });
  }
  if (!fs.existsSync(full)) return new Response("Not found", { status: 404 });
  return new Response(fs.readFileSync(full), {
    headers: {
      "content-type": TYPES[file.split(".").pop()!],
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}
