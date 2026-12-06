// Streams a video file, with support for "Range" requests (needed for seeking in <video>).
import fs from "node:fs";
import { Readable } from "node:stream";

export function serveVideoFile(req: Request, filePath: string): Response {
  let size: number;
  try {
    size = fs.statSync(filePath).size;
  } catch {
    return new Response("Not found", { status: 404 });
  }
  const baseHeaders: Record<string, string> = {
    "content-type": "video/mp4",
    "accept-ranges": "bytes",
    "cache-control": "private, no-store",
  };
  const stream = (start: number, end: number) =>
    req.method === "HEAD"
      ? null
      : (Readable.toWeb(fs.createReadStream(filePath, { start, end })) as unknown as ReadableStream<Uint8Array>);

  const range = req.headers.get("range");
  const m = range ? /^bytes=(\d*)-(\d*)$/.exec(range.trim()) : null;
  if (m && (m[1] || m[2])) {
    let start: number;
    let end: number;
    if (m[1] === "") {
      // "bytes=-500" = last 500 bytes
      start = Math.max(0, size - Number(m[2]));
      end = size - 1;
    } else {
      start = Number(m[1]);
      end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    }
    if (start >= size || start > end) {
      return new Response(null, { status: 416, headers: { ...baseHeaders, "content-range": `bytes */${size}` } });
    }
    return new Response(stream(start, end), {
      status: 206,
      headers: { ...baseHeaders, "content-range": `bytes ${start}-${end}/${size}`, "content-length": String(end - start + 1) },
    });
  }
  return new Response(stream(0, Math.max(0, size - 1)), {
    status: 200,
    headers: { ...baseHeaders, "content-length": String(size) },
  });
}
