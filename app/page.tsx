"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Video = { id: string; name: string; size: number; muted: boolean; createdAt: number };
type PlayerStatus = { paired: boolean; online: boolean; lastSeen: number | null; onScreenVideoId: string | null };
type State = { videos: Video[]; playlist: Video[]; player: PlayerStatus; serverTime: number };
type UploadProgress = { name: string; sent: number; total: number; startedAt: number };

const CHUNK_SIZE = 8 * 1024 * 1024; // 8 MB pieces (Cloudflare Tunnel limit is 100 MB per request)
const REFRESH_MS = 3000;

function formatSize(bytes: number): string {
  if (bytes >= 1024 ** 3) return (bytes / 1024 ** 3).toFixed(2) + " GB";
  if (bytes >= 1024 ** 2) return (bytes / 1024 ** 2).toFixed(1) + " MB";
  return Math.max(1, Math.round(bytes / 1024)) + " KB";
}

function formatTime(ms: number): string {
  return new Date(ms).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function ago(ms: number, now: number): string {
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  return formatTime(ms);
}

async function api<T = unknown>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init });
  if (res.status === 401) {
    window.location.href = "/login";
    throw new Error("Not logged in");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { data, status: res.status });
  return data as T;
}

const jsonInit = (method: string, body?: unknown): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body: body === undefined ? undefined : JSON.stringify(body),
});

type ScreenSettings = { layout: "full" | "split"; gymName: string; city: string; tempUnit: "F" | "C"; ticker: string; logoFile: string | null };

function ScreenCard({ showToast }: { showToast: (t: string, err?: boolean) => void }) {
  const [s, setS] = useState<ScreenSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const logoInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api<{ screen: ScreenSettings }>("/api/screen").then((r) => setS(r.screen)).catch(() => {});
  }, []);
  if (!s) return null;

  async function save(patch: Partial<ScreenSettings> = {}) {
    if (!s) return;
    setSaving(true);
    try {
      const next = { ...s, ...patch };
      const r = await api<{ screen: ScreenSettings }>(
        "/api/screen",
        jsonInit("PUT", { layout: next.layout, gymName: next.gymName, city: next.city, tempUnit: next.tempUnit, ticker: next.ticker })
      );
      setS(r.screen);
      showToast("Saved — the TV updates in a few seconds");
    } catch (e) {
      showToast((e as Error).message, true);
    }
    setSaving(false);
  }

  async function uploadLogo(file: File) {
    try {
      const r = await api<{ screen: ScreenSettings }>("/api/screen/logo", { method: "POST", headers: { "content-type": file.type }, body: file });
      setS(r.screen);
      showToast("Logo uploaded");
    } catch (e) {
      showToast((e as Error).message, true);
    }
    if (logoInput.current) logoInput.current.value = "";
  }

  const split = s.layout === "split";
  return (
    <section className="card" aria-labelledby="screen-title" data-testid="screen-card">
      <h2 id="screen-title">TV screen design</h2>
      <div className="layout-pick">
        <button type="button" className={`layout-opt ${!split ? "active" : ""}`} onClick={() => save({ layout: "full" })} disabled={saving}>
          <span className="mini mini-full"><i /></span>
          Full-screen video
        </button>
        <button type="button" className={`layout-opt ${split ? "active" : ""}`} onClick={() => save({ layout: "split" })} disabled={saving}>
          <span className="mini mini-split"><b /><i /><u /></span>
          Logo + video
        </button>
      </div>

      {split && (
        <form
          className="screen-form"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div>
            <label>Gym logo (left side)</label>
            <div className="row">
              {s.logoFile ? <img className="logo-preview" src={`/api/logo/${s.logoFile}`} alt="Logo" /> : <span className="sub">No logo yet</span>}
              <button type="button" className="btn" onClick={() => logoInput.current?.click()}>
                {s.logoFile ? "Change logo" : "Upload logo"}
              </button>
              {s.logoFile && (
                <button
                  type="button"
                  className="btn btn-ghost btn-danger"
                  onClick={async () => {
                    try {
                      setS((await api<{ screen: ScreenSettings }>("/api/screen/logo", jsonInit("DELETE"))).screen);
                    } catch (e) {
                      showToast((e as Error).message, true);
                    }
                  }}
                >
                  Remove
                </button>
              )}
              <input
                ref={logoInput}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                data-testid="logo-input"
                onChange={(e) => e.target.files?.[0] && uploadLogo(e.target.files[0])}
              />
            </div>
          </div>
          <div>
            <label htmlFor="gymName">Gym name (shown under the logo)</label>
            <input id="gymName" className="input" value={s.gymName} maxLength={80} onChange={(e) => setS({ ...s, gymName: e.target.value })} />
          </div>
          <div className="row" style={{ alignItems: "flex-end" }}>
            <div style={{ flex: "1 1 220px" }}>
              <label htmlFor="city">City for weather (empty = no weather)</label>
              <input id="city" className="input" placeholder="Wallington, New Jersey" value={s.city} onChange={(e) => setS({ ...s, city: e.target.value })} />
            </div>
            <div className="seg">
              {(["F", "C"] as const).map((u) => (
                <button type="button" key={u} className={s.tempUnit === u ? "active" : ""} onClick={() => setS({ ...s, tempUnit: u })}>
                  °{u}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="ticker">Scrolling text at the bottom (one message per line, empty = none)</label>
            <textarea
              id="ticker"
              className="input"
              rows={3}
              placeholder={"New members: first month 50% off!\nOpen 24/7"}
              value={s.ticker}
              onChange={(e) => setS({ ...s, ticker: e.target.value })}
            />
          </div>
          <div className="row">
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

export default function Dashboard() {
  const [state, setState] = useState<State | null>(null);
  const [connError, setConnError] = useState(false);
  const [toast, setToast] = useState<{ text: string; err?: boolean } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [upload, setUpload] = useState<UploadProgress | null>(null);
  const [drag, setDrag] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const uploadAbort = useRef<AbortController | null>(null);

  const showToast = useCallback((text: string, err = false) => {
    setToast({ text, err });
    window.setTimeout(() => setToast((t) => (t && t.text === text ? null : t)), 4000);
  }, []);

  const refresh = useCallback(async () => {
    try {
      setState(await api<State>("/api/state"));
      setConnError(false);
    } catch {
      setConnError(true);
    }
  }, []);

  useEffect(() => {
    refresh();
    const t = window.setInterval(refresh, REFRESH_MS);
    return () => window.clearInterval(t);
  }, [refresh]);

  async function run(key: string, fn: () => Promise<unknown>, okText?: string) {
    setBusy(key);
    try {
      await fn();
      if (okText) showToast(okText);
      await refresh();
    } catch (e) {
      showToast((e as Error).message, true);
    }
    setBusy(null);
  }

  // ---------- Upload in pieces ----------
  async function uploadFile(file: File) {
    if (!/\.mp4$/i.test(file.name)) {
      showToast("Please choose an .mp4 video file", true);
      return;
    }
    const controller = new AbortController();
    uploadAbort.current = controller;
    setUpload({ name: file.name, sent: 0, total: file.size, startedAt: Date.now() });
    let uploadId = "";
    try {
      ({ uploadId } = await api<{ uploadId: string }>("/api/uploads", jsonInit("POST", { name: file.name, size: file.size })));
      let offset = 0;
      while (offset < file.size) {
        const piece = file.slice(offset, Math.min(offset + CHUNK_SIZE, file.size));
        let attempt = 0;
        for (;;) {
          try {
            const r = await api<{ received: number }>(`/api/uploads/${uploadId}?offset=${offset}`, {
              method: "PUT",
              headers: { "content-type": "application/octet-stream" },
              body: piece,
              signal: controller.signal,
            });
            offset = r.received;
            break;
          } catch (e) {
            const err = e as Error & { status?: number; data?: { received?: number } };
            if (controller.signal.aborted) throw new Error("Upload cancelled");
            if (err.status === 409 && typeof err.data?.received === "number") {
              offset = err.data.received; // server already has some data, continue from there
              break;
            }
            if (++attempt > 5 || (err.status && err.status < 500 && err.status !== 429)) throw err;
            await new Promise((r) => setTimeout(r, 1000 * attempt)); // retry after network hiccup
          }
        }
        setUpload((u) => (u ? { ...u, sent: offset } : u));
      }
      await api(`/api/uploads/${uploadId}/complete`, { method: "POST", signal: controller.signal });
      showToast(`Uploaded: ${file.name}`);
      await refresh();
    } catch (e) {
      showToast((e as Error).message, true);
      if (uploadId) fetch(`/api/uploads/${uploadId}`, { method: "DELETE" }).catch(() => {});
    } finally {
      setUpload(null);
      uploadAbort.current = null;
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function onFiles(files: FileList | null) {
    if (files && files[0] && !upload) uploadFile(files[0]);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  const onTv = state?.playlist ?? [];
  const onScreenId = state?.player.onScreenVideoId ?? null;
  const player = state?.player;
  const now = state?.serverTime ?? Date.now();
  const pct = upload ? Math.floor((upload.sent / upload.total) * 100) : 0;
  const speed = upload && upload.sent > 0 ? upload.sent / ((Date.now() - upload.startedAt) / 1000) : 0;

  return (
    <>
      <header className="topbar">
        <div className="logo">
          FIT<span>SCREEN</span>
        </div>
        <div className="row">
          {connError && <span className="sub" style={{ color: "#ff8080" }}>Server not reachable…</span>}
          <button className="btn btn-ghost" onClick={logout}>
            Log out
          </button>
        </div>
      </header>

      <main className="container">
        <div className="grid-2">
          {/* ---------- Now playing ---------- */}
          <section className="card" aria-labelledby="np-title">
            <h2 id="np-title">Now playing on TV</h2>
            {onTv.length ? (
              <>
                <ol className="playlist" data-testid="now-playing">
                  {onTv.map((v, i) => (
                    <li key={v.id} className={v.id === onScreenId ? "on-screen" : ""}>
                      <span className="pl-num">{i + 1}</span>
                      <span className="pl-name">
                        {v.name}
                        <span className="sub">
                          {v.id === onScreenId ? " · ▶ on screen now" : ""}
                          {v.muted ? " · sound off" : ""}
                        </span>
                      </span>
                      <button
                        className="btn btn-ghost btn-danger"
                        disabled={busy === `unpub-${v.id}`}
                        onClick={() => run(`unpub-${v.id}`, () => api("/api/unpublish", jsonInit("POST", { videoId: v.id })), "Removed from TV")}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ol>
                <p className="sub" style={{ margin: "10px 0 14px" }}>
                  {onTv.length === 1
                    ? "This video repeats until you stop it. PUBLISH more videos to play them one after another."
                    : `These ${onTv.length} videos play one after another, in a loop.`}
                </p>
              </>
            ) : (
              <>
                <p className="big-line" data-testid="now-playing">
                  Nothing playing
                </p>
                <p className="sub" style={{ margin: "0 0 14px" }}>
                  The TV shows the FITSCREEN logo. Press PUBLISH on a video below.
                </p>
              </>
            )}
            <button
              className="btn btn-stop btn-big"
              disabled={!onTv.length || busy === "stop"}
              onClick={() => run("stop", () => api("/api/stop", jsonInit("POST")), "Stopped")}
            >
              ■ STOP ALL
            </button>
          </section>

          {/* ---------- TV player status ---------- */}
          <section className="card" aria-labelledby="tv-title">
            <h2 id="tv-title">TV player</h2>
            {!player ? (
              <p className="sub">Loading…</p>
            ) : player.paired ? (
              <>
                <div className="status" data-testid="player-status">
                  <span className={`dot ${player.online ? "on" : ""}`} />
                  {player.online ? "Online" : "Offline"}
                </div>
                <p className="sub" style={{ margin: "6px 0 14px" }}>
                  {player.lastSeen ? `Last contact ${ago(player.lastSeen, now)}` : ""}
                  {!player.online && " · If the TV keeps playing, it uses the last downloaded video."}
                </p>
                <button
                  className="btn btn-ghost btn-danger"
                  disabled={busy === "unpair"}
                  onClick={() => {
                    if (confirm("Disconnect this TV? It will show a new pairing code.")) {
                      run("unpair", () => api("/api/pair", jsonInit("DELETE")), "TV disconnected");
                    }
                  }}
                >
                  Disconnect TV
                </button>
              </>
            ) : (
              <>
                <div className="status" data-testid="player-status">
                  <span className="dot" />
                  Not connected
                </div>
                <p className="sub" style={{ margin: "6px 0 12px" }}>
                  Open <b>/player</b> on the TV computer, then type the code shown on the TV.
                </p>
                <form
                  className="row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    run("pair", () => api("/api/pair", jsonInit("POST", { code })), "TV connected").then(() => setCode(""));
                  }}
                >
                  <input
                    className="input code-input"
                    placeholder="CODE"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    aria-label="Pairing code"
                  />
                  <button className="btn btn-primary" type="submit" disabled={code.trim().length !== 6 || busy === "pair"}>
                    Connect
                  </button>
                </form>
              </>
            )}
          </section>
        </div>

        <ScreenCard showToast={showToast} />

        {/* ---------- Upload ---------- */}
        <section className="card" aria-labelledby="up-title">
          <h2 id="up-title">Upload video</h2>
          <div
            className={`dropzone ${drag ? "drag" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              onFiles(e.dataTransfer.files);
            }}
          >
            {upload ? (
              <div>
                <div className="video-name">{upload.name}</div>
                <div className="progress">
                  <div style={{ width: `${pct}%` }} />
                </div>
                <div className="row" style={{ justifyContent: "center" }}>
                  <span className="sub">
                    {pct}% · {formatSize(upload.sent)} of {formatSize(upload.total)}
                    {speed > 0 ? ` · ${formatSize(speed)}/s` : ""}
                  </span>
                  <button className="btn btn-ghost" onClick={() => uploadAbort.current?.abort()}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button className="btn btn-primary btn-big" onClick={() => fileInput.current?.click()}>
                  ⬆ Upload MP4
                </button>
                <p className="sub" style={{ margin: "10px 0 0" }}>
                  or drag a video here · MP4 only
                </p>
              </>
            )}
            <input
              ref={fileInput}
              type="file"
              accept="video/mp4,.mp4"
              hidden
              data-testid="file-input"
              onChange={(e) => onFiles(e.target.files)}
            />
          </div>
        </section>

        {/* ---------- Video list ---------- */}
        <section className="card" aria-labelledby="list-title">
          <h2 id="list-title">Videos ({state?.videos.length ?? 0})</h2>
          <div className="videos">
            {state && state.videos.length === 0 && <div className="empty">No videos yet. Upload your first ad above.</div>}
            {state?.videos.map((v) => {
              const pos = onTv.findIndex((p) => p.id === v.id);
              const isCurrent = pos >= 0;
              return (
                <div key={v.id} className={`video-item ${isCurrent ? "current" : ""}`} data-testid="video-item">
                  <div className="row">
                    <div style={{ minWidth: 0, flex: "1 1 220px" }}>
                      <div className="row" style={{ gap: 8 }}>
                        <span className="video-name">{v.name}</span>
                        {isCurrent && <span className="badge">On TV #{pos + 1}</span>}
                      </div>
                      <div className="sub">
                        {formatSize(v.size)} · {formatTime(v.createdAt)}
                      </div>
                    </div>
                    <button className="btn btn-ghost" onClick={() => setPreviewId(previewId === v.id ? null : v.id)}>
                      {previewId === v.id ? "Close preview" : "▶ Preview"}
                    </button>
                    <button
                      className="btn btn-ghost"
                      title="Play this ad with or without sound on the TV"
                      disabled={busy === `mute-${v.id}`}
                      onClick={() => run(`mute-${v.id}`, () => api(`/api/videos/${v.id}`, jsonInit("PATCH", { muted: !v.muted })))}
                    >
                      {v.muted ? "🔇 Sound off" : "🔊 Sound on"}
                    </button>
                    <button
                      className="btn btn-ghost btn-danger"
                      disabled={busy === `del-${v.id}`}
                      onClick={() => {
                        if (confirm(`Delete "${v.name}"?${isCurrent ? " It will be removed from the TV." : ""}`)) {
                          run(`del-${v.id}`, () => api(`/api/videos/${v.id}`, jsonInit("DELETE")), "Deleted");
                        }
                      }}
                    >
                      Delete
                    </button>
                    {isCurrent ? (
                      <button
                        className="btn"
                        disabled={busy === `unpub-${v.id}`}
                        onClick={() => run(`unpub-${v.id}`, () => api("/api/unpublish", jsonInit("POST", { videoId: v.id })), "Removed from TV")}
                      >
                        Remove from TV
                      </button>
                    ) : (
                      <button
                        className="btn btn-primary"
                        disabled={busy === `pub-${v.id}`}
                        onClick={() =>
                          run(
                            `pub-${v.id}`,
                            () => api("/api/publish", jsonInit("POST", { videoId: v.id })),
                            onTv.length ? "Added — it plays after the other videos" : "Published — the TV starts in a few seconds"
                          )
                        }
                      >
                        PUBLISH
                      </button>
                    )}
                  </div>
                  {previewId === v.id && (
                    <div className="preview">
                      <video src={`/api/videos/${v.id}/file`} controls autoPlay playsInline preload="metadata" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {toast && (
        <div className={`toast ${toast.err ? "err" : ""}`} role="status">
          {toast.text}
        </div>
      )}
    </>
  );
}
