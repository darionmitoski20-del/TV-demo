// Chunked uploads. Big videos are sent in 10 MB pieces, because Cloudflare Tunnel
// refuses single requests over 100 MB. Pieces are appended to a temporary file.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { UPLOAD_TMP_DIR, db } from "./db";
import { addVideo, videoPath, type Video } from "./store";

export const MAX_VIDEO_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB
export const MAX_CHUNK_BYTES = 20 * 1024 * 1024; // server accepts up to 20 MB per piece

type UploadMeta = { name: string; size: number; createdAt: number };

export class UploadError extends Error {
  constructor(public status: number, message: string, public extra: Record<string, unknown> = {}) {
    super(message);
  }
}

function paths(uploadId: string) {
  if (!/^[a-f0-9]{32}$/.test(uploadId)) throw new UploadError(400, "Invalid upload id");
  return {
    meta: path.join(UPLOAD_TMP_DIR, `${uploadId}.json`),
    part: path.join(UPLOAD_TMP_DIR, `${uploadId}.part`),
  };
}

function readMeta(uploadId: string): UploadMeta {
  const p = paths(uploadId);
  try {
    return JSON.parse(fs.readFileSync(p.meta, "utf8"));
  } catch {
    throw new UploadError(404, "Upload not found. Please start again.");
  }
}

function cleanupStale(): void {
  const cutoff = Date.now() - 24 * 3600_000;
  for (const f of fs.readdirSync(UPLOAD_TMP_DIR)) {
    const full = path.join(UPLOAD_TMP_DIR, f);
    try {
      if (fs.statSync(full).mtimeMs < cutoff) fs.rmSync(full, { force: true });
    } catch {
      /* ignore */
    }
  }
}

export function startUpload(name: unknown, size: unknown): { uploadId: string } {
  db(); // makes sure folders exist
  if (typeof name !== "string" || !/\.mp4$/i.test(name.trim())) throw new UploadError(400, "Only .mp4 files are allowed");
  if (typeof size !== "number" || !Number.isInteger(size) || size <= 0) throw new UploadError(400, "Invalid file size");
  if (size > MAX_VIDEO_BYTES) throw new UploadError(413, "File is too big (max 2 GB)");
  cleanupStale();
  const uploadId = crypto.randomBytes(16).toString("hex");
  const p = paths(uploadId);
  const meta: UploadMeta = { name: name.trim().slice(0, 200), size, createdAt: Date.now() };
  fs.writeFileSync(p.meta, JSON.stringify(meta));
  fs.writeFileSync(p.part, "");
  return { uploadId };
}

export async function writeChunk(uploadId: string, offset: number, body: ReadableStream<Uint8Array> | null): Promise<number> {
  const meta = readMeta(uploadId);
  const p = paths(uploadId);
  if (!body) throw new UploadError(400, "Empty chunk");
  const received = fs.statSync(p.part).size;
  if (!Number.isInteger(offset) || offset < 0) throw new UploadError(400, "Invalid offset");
  if (offset > received) throw new UploadError(409, "Missing data before this piece", { received });
  if (offset < received) fs.truncateSync(p.part, offset); // a retried piece: overwrite it

  let count = 0;
  const limiter = new Transform({
    transform(chunk: Buffer, _enc, cb) {
      count += chunk.length;
      if (count > MAX_CHUNK_BYTES) return cb(new UploadError(413, "Piece too big"));
      if (offset + count > meta.size) return cb(new UploadError(400, "More data than the file size"));
      cb(null, chunk);
    },
  });
  try {
    await pipeline(
      Readable.fromWeb(body as import("node:stream/web").ReadableStream<Uint8Array>),
      limiter,
      fs.createWriteStream(p.part, { flags: "a" })
    );
  } catch (err) {
    fs.truncateSync(p.part, offset);
    if (err instanceof UploadError) throw err;
    throw new UploadError(400, "Upload of this piece was interrupted");
  }
  return offset + count;
}

export function completeUpload(uploadId: string): Video {
  const meta = readMeta(uploadId);
  const p = paths(uploadId);
  const size = fs.statSync(p.part).size;
  if (size !== meta.size) throw new UploadError(400, `Upload incomplete (${size} of ${meta.size} bytes)`, { received: size });

  // Every MP4 file has "ftyp" at byte 4.
  const fd = fs.openSync(p.part, "r");
  const head = Buffer.alloc(12);
  fs.readSync(fd, head, 0, 12, 0);
  fs.closeSync(fd);
  if (head.toString("latin1", 4, 8) !== "ftyp") {
    fs.rmSync(p.part, { force: true });
    fs.rmSync(p.meta, { force: true });
    throw new UploadError(400, "This file is not a valid MP4 video");
  }

  const videoId = crypto.randomBytes(16).toString("hex");
  fs.renameSync(p.part, videoPath(videoId));
  fs.rmSync(p.meta, { force: true });
  return addVideo(videoId, meta.name, size);
}

export function abortUpload(uploadId: string): void {
  const p = paths(uploadId);
  fs.rmSync(p.part, { force: true });
  fs.rmSync(p.meta, { force: true });
}
