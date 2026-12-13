// How the TV screen looks: full-screen video, or "split" (gym logo + clock + weather on the left,
// ad video on the right, scrolling text at the bottom).
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR, db, getSetting, setSetting } from "./db";
import { getWeather, type Weather } from "./weather";

export type ScreenSettings = {
  layout: "full" | "split";
  gymName: string;
  city: string; // "" = no weather
  lat: number | null;
  lon: number | null;
  tempUnit: "F" | "C";
  ticker: string; // one message per line
  logoFile: string | null;
};

const LOGO_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
export const MAX_LOGO_BYTES = 5 * 1024 * 1024;

export function getScreenSettings(): ScreenSettings {
  db();
  const lat = getSetting("screen_lat");
  const lon = getSetting("screen_lon");
  return {
    layout: getSetting("screen_layout") === "split" ? "split" : "full",
    gymName: getSetting("screen_gym_name") ?? "",
    city: getSetting("screen_city") ?? "",
    lat: lat ? Number(lat) : null,
    lon: lon ? Number(lon) : null,
    tempUnit: getSetting("screen_temp_unit") === "C" ? "C" : "F",
    ticker: getSetting("screen_ticker") ?? "",
    logoFile: getSetting("screen_logo_file"),
  };
}

export function saveScreenSettings(s: Partial<Omit<ScreenSettings, "logoFile">>): void {
  if (s.layout) setSetting("screen_layout", s.layout);
  if (s.gymName !== undefined) setSetting("screen_gym_name", s.gymName.slice(0, 80));
  if (s.tempUnit) setSetting("screen_temp_unit", s.tempUnit);
  if (s.ticker !== undefined) setSetting("screen_ticker", s.ticker.slice(0, 2000));
  if (s.city !== undefined) {
    setSetting("screen_city", s.city.slice(0, 120));
    setSetting("screen_lat", s.lat == null ? null : String(s.lat));
    setSetting("screen_lon", s.lon == null ? null : String(s.lon));
  }
}

// ---------- Logo ----------

export function logoPath(file: string): string {
  if (!/^logo-[a-f0-9]{16}\.(png|jpg|webp)$/.test(file)) throw new Error("bad logo name");
  return path.join(DATA_DIR, file);
}

function looksLikeImage(buf: Buffer, ext: string): boolean {
  if (ext === "png") return buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (ext === "jpg") return buf[0] === 0xff && buf[1] === 0xd8;
  if (ext === "webp") return buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP";
  return false;
}

export function saveLogo(contentType: string, data: Buffer): string {
  const ext = LOGO_TYPES[contentType.split(";")[0].trim().toLowerCase()];
  if (!ext) throw new Error("Logo must be PNG, JPG or WebP");
  if (data.length === 0 || data.length > MAX_LOGO_BYTES) throw new Error("Logo must be smaller than 5 MB");
  if (!looksLikeImage(data, ext)) throw new Error("This file is not a valid image");
  const file = `logo-${crypto.randomBytes(8).toString("hex")}.${ext}`;
  db();
  fs.writeFileSync(logoPath(file), data);
  removeLogo();
  setSetting("screen_logo_file", file);
  return file;
}

export function removeLogo(): void {
  const old = getSetting("screen_logo_file");
  if (old) {
    try {
      fs.rmSync(logoPath(old), { force: true });
    } catch {
      /* ignore */
    }
  }
  setSetting("screen_logo_file", null);
}

// ---------- What the TV player gets ----------

export type ScreenForPlayer = {
  layout: "full" | "split";
  gymName: string;
  logoUrl: string | null;
  ticker: string[];
  weather: Weather | null;
};

export async function screenForPlayer(): Promise<ScreenForPlayer> {
  const s = getScreenSettings();
  const weather = s.layout === "split" && s.city && s.lat != null && s.lon != null ? await getWeather(s.city, s.lat, s.lon, s.tempUnit) : null;
  return {
    layout: s.layout,
    gymName: s.gymName,
    logoUrl: s.logoFile ? `/api/logo/${s.logoFile}` : null,
    ticker: s.ticker
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean),
    weather,
  };
}
