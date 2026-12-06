// All FITSCREEN data operations: videos, the TV player, and what is playing.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { db, getSetting, setSetting, VIDEO_DIR } from "./db";

export const ONLINE_WINDOW_MS = 15_000; // player polls every 3 s; offline after 15 s of silence
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I to avoid confusion
const CODE_VALID_MS = 30 * 60_000;

export type Video = { id: string; name: string; size: number; muted: boolean; createdAt: number };

type VideoRow = { id: string; name: string; size: number; muted: number; created_at: number };
type DeviceRow = { id: string; pair_code: string; paired: number; created_at: number; last_seen: number };

const toVideo = (r: VideoRow): Video => ({ id: r.id, name: r.name, size: r.size, muted: r.muted === 1, createdAt: r.created_at });

// ---------- Videos ----------

export function videoPath(id: string): string {
  if (!/^[a-f0-9]{32}$/.test(id)) throw new Error("bad id");
  return path.join(VIDEO_DIR, `${id}.mp4`);
}

export function listVideos(): Video[] {
  return (db().prepare("SELECT * FROM videos ORDER BY created_at DESC").all() as VideoRow[]).map(toVideo);
}

export function getVideo(id: string): Video | null {
  const r = db().prepare("SELECT * FROM videos WHERE id = ?").get(id) as VideoRow | undefined;
  return r ? toVideo(r) : null;
}

export function addVideo(id: string, name: string, size: number): Video {
  const now = Date.now();
  db().prepare("INSERT INTO videos (id, name, size, muted, created_at) VALUES (?, ?, ?, 0, ?)").run(id, name, size, now);
  return getVideo(id)!;
}

export function setVideoMuted(id: string, muted: boolean): Video | null {
  db().prepare("UPDATE videos SET muted = ? WHERE id = ?").run(muted ? 1 : 0, id);
  return getVideo(id);
}

export function deleteVideo(id: string): boolean {
  const v = getVideo(id);
  if (!v) return false;
  if (getSetting("current_video_id") === id) stopPlayback();
  db().prepare("DELETE FROM videos WHERE id = ?").run(id);
  fs.rmSync(videoPath(id), { force: true });
  return true;
}

// ---------- Playback ----------

export function publishVideo(id: string): boolean {
  if (!getVideo(id)) return false;
  setSetting("current_video_id", id);
  setSetting("published_at", String(Date.now()));
  return true;
}

export function stopPlayback(): void {
  setSetting("current_video_id", null);
  setSetting("published_at", String(Date.now()));
}

export function nowPlaying(): (Video & { publishedAt: number }) | null {
  const id = getSetting("current_video_id");
  if (!id) return null;
  const v = getVideo(id);
  return v ? { ...v, publishedAt: Number(getSetting("published_at") || 0) } : null;
}

// ---------- TV player ----------

export function isValidDeviceId(id: unknown): id is string {
  return typeof id === "string" && /^[A-Za-z0-9-]{16,64}$/.test(id);
}

function newCode(): string {
  for (;;) {
    let code = "";
    const bytes = crypto.randomBytes(6);
    for (const b of bytes) code += CODE_ALPHABET[b % CODE_ALPHABET.length];
    const taken = db().prepare("SELECT 1 FROM devices WHERE pair_code = ?").get(code);
    if (!taken) return code;
  }
}

function getDevice(id: string): DeviceRow | undefined {
  return db().prepare("SELECT * FROM devices WHERE id = ?").get(id) as DeviceRow | undefined;
}

/** Called by the TV player every few seconds. Registers it the first time and marks it online. */
export function playerCheckIn(deviceId: string): DeviceRow {
  const now = Date.now();
  let d = getDevice(deviceId);
  if (!d) {
    db()
      .prepare("INSERT INTO devices (id, pair_code, paired, created_at, last_seen) VALUES (?, ?, 0, ?, ?)")
      .run(deviceId, newCode(), now, now);
    // Forget old unpaired players that never got paired.
    db().prepare("DELETE FROM devices WHERE paired = 0 AND last_seen < ?").run(now - CODE_VALID_MS);
  } else {
    db().prepare("UPDATE devices SET last_seen = ? WHERE id = ?").run(now, deviceId);
  }
  d = getDevice(deviceId)!;
  return d;
}

export function isPairedDevice(deviceId: string | null): boolean {
  if (!deviceId || !isValidDeviceId(deviceId)) return false;
  return getDevice(deviceId)?.paired === 1;
}

/** Admin enters the code shown on the TV. Only one TV is kept in this MVP. */
export function pairWithCode(rawCode: string): boolean {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length !== 6) return false;
  const d = db()
    .prepare("SELECT * FROM devices WHERE pair_code = ? AND paired = 0 AND last_seen > ?")
    .get(code, Date.now() - CODE_VALID_MS) as DeviceRow | undefined;
  if (!d) return false;
  db().prepare("DELETE FROM devices WHERE id != ? AND paired = 1").run(d.id);
  db().prepare("UPDATE devices SET paired = 1 WHERE id = ?").run(d.id);
  return true;
}

export function unpairAll(): void {
  db().prepare("DELETE FROM devices WHERE paired = 1").run();
}

export function playerStatus(): { paired: boolean; online: boolean; lastSeen: number | null } {
  const d = db().prepare("SELECT * FROM devices WHERE paired = 1 LIMIT 1").get() as DeviceRow | undefined;
  if (!d) return { paired: false, online: false, lastSeen: null };
  return { paired: true, online: Date.now() - d.last_seen < ONLINE_WINDOW_MS, lastSeen: d.last_seen };
}
