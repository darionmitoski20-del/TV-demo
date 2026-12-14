var __async = (__this, __arguments, generator) => {
  return new Promise((resolve, reject) => {
    var fulfilled = (value) => {
      try {
        step(generator.next(value));
      } catch (e) {
        reject(e);
      }
    };
    var rejected = (value) => {
      try {
        step(generator.throw(value));
      } catch (e) {
        reject(e);
      }
    };
    var step = (x) => x.done ? resolve(x.value) : Promise.resolve(x.value).then(fulfilled, rejected);
    step((generator = generator.apply(__this, __arguments)).next());
  });
};
(() => {
  "use strict";
  const POLL_MS = 3e3;
  const RETRY_MS = 5e3;
  const CACHE_NAME = "fitscreen-videos-v1";
  const KEY_DEVICE = "fitscreen.deviceId";
  const KEY_PLAYLIST = "fitscreen.playlist";
  const $ = (id) => document.getElementById(id);
  const video = $("video");
  const info = $("info");
  const store = {
    get(k) {
      try {
        return localStorage.getItem(k);
      } catch (e) {
        return null;
      }
    },
    set(k, v) {
      try {
        v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
      } catch (e) {
      }
    }
  };
  function randomId() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(b, (x) => ("0" + x.toString(16)).slice(-2)).join("");
  }
  let deviceId = store.get(KEY_DEVICE);
  if (!deviceId || !/^[A-Za-z0-9-]{16,64}$/.test(deviceId)) {
    deviceId = randomId();
    store.set(KEY_DEVICE, deviceId);
  }
  const hasCache = typeof caches !== "undefined";
  let directVideo = !hasCache; // no Cache API = old TV browser: play videos straight from the server
  const cacheKey = (id) => new URL("/__fitscreen_cache__/".concat(id), location.origin).toString();
  const memoryBlobs = /* @__PURE__ */ new Map();
  function showScreen(name) {
    for (const id of ["loading", "pair", "idle"]) $(id).classList.toggle("show", id === name);
    video.classList.toggle("show", name === "video");
  }
  const isShown = (id) => $(id).classList.contains("show");
  let infoTimer = null;
  function setInfo(text, ms) {
    clearTimeout(infoTimer);
    info.textContent = text || "";
    info.classList.toggle("show", !!text);
    if (text && ms) infoTimer = setTimeout(() => setInfo(""), ms);
  }
  let playlist = [];
  const ready = /* @__PURE__ */ new Map();
  let currentId = null;
  let downloadingId = null;
  let soundBlocked = false;
  const itemOf = (id) => playlist.find((p) => p.videoId === id) || null;
  function getCachedBlob(id) {
    return __async(this, null, function* () {
      if (hasCache) {
        try {
          const res = yield (yield caches.open(CACHE_NAME)).match(cacheKey(id));
          if (res) return yield res.blob();
        } catch (e) {
        }
      }
      return memoryBlobs.get(id) || null;
    });
  }
  function saveBlob(id, blob) {
    return __async(this, null, function* () {
      if (hasCache) {
        try {
          yield (yield caches.open(CACHE_NAME)).put(cacheKey(id), new Response(blob, { headers: { "content-type": "video/mp4" } }));
          return;
        } catch (e) {
        }
      }
      memoryBlobs.set(id, blob);
    });
  }
  function removeLocal(id) {
    return __async(this, null, function* () {
      memoryBlobs.delete(id);
      if (hasCache) {
        try {
          yield (yield caches.open(CACHE_NAME)).delete(cacheKey(id));
        } catch (e) {
        }
      }
    });
  }
  function download(item) {
    return __async(this, null, function* () {
      const res = yield fetch(item.url, { cache: "no-store" });
      if (!res.ok) throw new Error("Download failed: " + res.status);
      if (!res.body || !res.body.getReader) return yield res.blob(); // old TV browsers: no progress, same result
      const total = Number(res.headers.get("content-length")) || item.size || 0;
      const reader = res.body.getReader();
      const parts = [];
      let got = 0, lastShown = 0;
      for (; ; ) {
        const { done, value } = yield reader.read();
        if (done) break;
        parts.push(value);
        got += value.length;
        if (total && !currentId && Date.now() - lastShown > 300) {
          lastShown = Date.now();
          setInfo("Downloading ad\u2026 ".concat(Math.floor(got / total * 100), "%"));
        }
      }
      if (total && got !== total) throw new Error("Download incomplete");
      return new Blob(parts, { type: "video/mp4" });
    });
  }
  function downloadMissing() {
    return __async(this, null, function* () {
      if (downloadingId) return;
      const item = playlist.find((p) => !ready.has(p.videoId));
      if (!item) return;
      if (directVideo) {
        // Old TV browsers (no Cache API, e.g. LG webOS): play straight from the server address.
        ready.set(item.videoId, new URL(item.url, location.href).href);
        if (!currentId) { setInfo(""); playFrom(null); }
        downloadMissing();
        return;
      }
      downloadingId = item.videoId;
      try {
        let blob = yield getCachedBlob(item.videoId);
        if (!blob) {
          blob = yield download(item);
          yield saveBlob(item.videoId, blob);
        }
        if (itemOf(item.videoId)) {
          ready.set(item.videoId, URL.createObjectURL(blob));
          if (!currentId) {
            setInfo("");
            playFrom(null);
          }
        }
        downloadingId = null;
        downloadMissing();
      } catch (e) {
        console.warn("[FITSCREEN]", e);
        downloadingId = null;
        if (!currentId) setInfo("Download interrupted, retrying\u2026", 4e3);
      }
    });
  }
  function playWithSound(muted) {
    return __async(this, null, function* () {
      video.muted = !!muted;
      soundBlocked = false;
      try {
        yield video.play();
      } catch (e) {
        if (!muted) {
          video.muted = true;
          soundBlocked = true;
          try {
            yield video.play();
          } catch (e2) {
          }
          setInfo("Click once on this screen to turn the sound on");
        }
      }
    });
  }
  function startItem(item) {
    currentId = item.videoId;
    video.controls = false;
    video.loop = playlist.length === 1;
    const url = ready.get(item.videoId);
    if (video.src !== url) video.src = url;
    else video.currentTime = 0;
    showScreen("video");
    playWithSound(item.muted);
  }
  function playFrom(afterId) {
    if (!playlist.length) return;
    const start = afterId ? playlist.findIndex((p) => p.videoId === afterId) : -1;
    for (let i = 1; i <= playlist.length; i++) {
      const item = playlist[(start + i + playlist.length) % playlist.length];
      if (ready.has(item.videoId)) {
        startItem(item);
        return;
      }
    }
    currentId = null;
    video.removeAttribute("src");
    video.load();
    showScreen("idle");
  }
  video.addEventListener("ended", () => playFrom(currentId));
  function stopAll(screen) {
    playlist = [];
    store.set(KEY_PLAYLIST, null);
    currentId = null;
    video.pause();
    video.removeAttribute("src");
    video.load();
    for (const url of ready.values()) URL.revokeObjectURL(url);
    ready.clear();
    soundBlocked = false;
    setInfo("");
    showScreen(screen);
  }
  function applyPlaylist(list) {
    const before = currentId ? playlist.findIndex((p) => p.videoId === currentId) : -1;
    const oldList = playlist;
    playlist = list;
    store.set(KEY_PLAYLIST, JSON.stringify(list));
    for (const [id, url] of ready) {
      if (!itemOf(id)) {
        URL.revokeObjectURL(url);
        ready.delete(id);
        removeLocal(id);
      }
    }
    if (currentId && itemOf(currentId)) {
      video.loop = playlist.length === 1;
      const item = itemOf(currentId);
      if (!item.muted && video.muted && !soundBlocked) playWithSound(false);
      if (item.muted && !video.muted) {
        video.muted = true;
        soundBlocked = false;
        setInfo("");
      }
      if (video.paused && !video.ended) video.play().catch(() => {
      });
    } else if (currentId) {
      const prev = before > 0 ? oldList[before - 1] : null;
      currentId = null;
      playFrom(prev && itemOf(prev.videoId) ? prev.videoId : null);
    } else if (!currentId) {
      playFrom(null);
    }
    downloadMissing();
  }
  video.addEventListener("error", () => __async(null, null, function* () {
    if (!currentId) return;
    const id = currentId;
    const failed = ready.get(id) || "";
    if (failed.indexOf("blob:") === 0 && !directVideo) {
      // This browser cannot play local copies: switch to playing from the server address.
      console.warn("[FITSCREEN] cannot play local copy, playing from the server instead");
      directVideo = true;
      for (const [vid, u] of ready) URL.revokeObjectURL(u);
      ready.clear();
      playFrom(null);
      downloadMissing();
      return;
    }
    if (directVideo && window.__fitscreenReport) {
      window.__fitscreenReport("video cannot play (error code " + (video.error ? video.error.code : "?") + ")");
    }
    console.warn("[FITSCREEN] video error, re-downloading", id);
    const url = ready.get(id);
    if (url) URL.revokeObjectURL(url);
    ready.delete(id);
    yield removeLocal(id);
    playFrom(id);
    downloadMissing();
  }));
  video.addEventListener("pause", () => {
    if (currentId && !video.ended) setTimeout(() => currentId && video.paused && !video.ended && video.play().catch(() => {
    }), 1e3);
  });
  const KEY_SCREEN = "fitscreen.screen";
  // Weather icons as small drawings (old TV browsers have no colour emoji).
  const SUN = '<circle cx="12" cy="12" r="4.5" fill="#FFC83D"/><g stroke="#FFC83D" stroke-width="2" stroke-linecap="round"><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></g>';
  const CLOUD = (y) => '<path d="M7 ' + (18 + y) + 'h10a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.6 1.6A3.3 3.3 0 0 0 7 ' + (18 + y) + 'z" fill="#E6ECF5"/>';
  const DROPS = '<g stroke="#5AB0FF" stroke-width="2" stroke-linecap="round"><path d="M8 19.5l-1 2.5M12 19.5l-1 2.5M16 19.5l-1 2.5"/></g>';
  const FLAKES = '<g fill="#FFFFFF"><circle cx="8" cy="20.5" r="1.2"/><circle cx="12" cy="21.5" r="1.2"/><circle cx="16" cy="20.5" r="1.2"/></g>';
  const BOLT = '<path d="M12.5 17l-2.5 4h2.5l-1.5 3 4-5h-2.5l1.5-2z" fill="#FFC83D"/>';
  const svg = (inner) => '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">' + inner + "</svg>";
  const wxIcon = (code) => {
    if (code <= 0) return svg(SUN);
    if (code <= 2) return svg('<g transform="translate(-3 -4) scale(.8)">' + SUN + "</g>" + CLOUD(0));
    if (code <= 3) return svg(CLOUD(-2));
    if (code <= 48) return svg('<g stroke="#C9D2E0" stroke-width="2" stroke-linecap="round"><path d="M4 9h16M3 13h18M5 17h14"/></g>');
    if (code <= 67 || (code >= 80 && code <= 82)) return svg(CLOUD(-4) + DROPS);
    if (code <= 77 || code <= 86) return svg(CLOUD(-4) + FLAKES);
    return svg(CLOUD(-5) + BOLT);
  };
  let screenJson = "";
  let logoUrl = null, logoObjectUrl = null;
  let tickerText = "";
  function showLogo(url) {
    return __async(this, null, function* () {
      if (url === logoUrl) return;
      logoUrl = url;
      const img = $("logo");
      if (!url) {
        img.classList.remove("show");
        img.removeAttribute("src");
        return;
      }
      let src = url;
      try {
        if (hasCache) {
          const cache = yield caches.open(CACHE_NAME);
          let res = yield cache.match(new URL(url, location.origin).toString());
          if (!res) {
            const fresh = yield fetch(url);
            if (fresh.ok) {
              yield cache.put(new URL(url, location.origin).toString(), fresh.clone());
              res = fresh;
            }
          }
          if (res) {
            if (logoObjectUrl) URL.revokeObjectURL(logoObjectUrl);
            logoObjectUrl = URL.createObjectURL(yield res.blob());
            src = logoObjectUrl;
          }
        }
      } catch (e) {
      }
      if (logoUrl !== url) return;
      img.src = src;
      img.classList.add("show");
    });
  }
  function applyScreen(sc) {
    if (!sc) return;
    const j = JSON.stringify(sc);
    if (j === screenJson) return;
    screenJson = j;
    store.set(KEY_SCREEN, j);
    const split = sc.layout === "split";
    document.body.classList.toggle("split", split);
    document.body.classList.toggle("has-ticker", split && sc.ticker.length > 0);
    $("gym").textContent = sc.gymName || (sc.logoUrl ? "" : "Welcome");
    $("gym").style.display = $("gym").textContent ? "" : "none";
    showLogo(sc.logoUrl);
    const w = sc.weather;
    $("wx").classList.toggle("show", !!w);
    if (w) {
      $("wx-city").textContent = w.city;
      $("wx-ico").innerHTML = wxIcon(w.current.code);
      $("wx-tmp").innerHTML = "".concat(w.current.temp, "<sup>\xB0").concat(w.unit, "</sup>");
      $("wx-days").innerHTML = w.days.slice(1, 4).map((d) => {
        const day = (/* @__PURE__ */ new Date(d.date + "T12:00:00")).toLocaleDateString("en-US", { weekday: "short" }).toUpperCase();
        return '<div class="wx-day"><span>'.concat(day, "</span><span>").concat(wxIcon(d.code), '</span><span class="hl">').concat(d.max, "\xB0 <span>/ ").concat(d.min, "\xB0</span></span></div>");
      }).join("");
    }
    const text = split ? sc.ticker.join("\0") : "";
    if (text !== tickerText) {
      tickerText = text;
      const inner = $("ticker-inner");
      inner.innerHTML = "";
      sc.ticker.forEach((line, i) => {
        if (i) {
          const sep = document.createElement("span");
          sep.className = "sep";
          sep.textContent = "\u25CF";
          inner.appendChild(sep);
        }
        inner.appendChild(document.createTextNode(line));
      });
      if (sc.ticker.length === 1) { inner.appendChild(Object.assign(document.createElement("span"), { className: "sep", textContent: "\u25CF" })); inner.appendChild(document.createTextNode(sc.ticker[0])); }
      tickerX = null; // start again from the right edge
    }
    if (split && sc.ticker.length) startTicker();
  }

  // Scrolling text, moved by script (CSS animations do not run on some old TV browsers).
  let tickerX = null, tickerLast = 0, tickerRunning = false;
  const raf = window.requestAnimationFrame || window.webkitRequestAnimationFrame || ((fn) => setTimeout(() => fn(Date.now()), 16));
  function startTicker() {
    if (tickerRunning) return;
    tickerRunning = true;
    tickerLast = 0;
    raf(tickerFrame);
  }
  function tickerFrame(now) {
    const box = $("ticker");
    const inner = $("ticker-inner");
    if (!document.body.classList.contains("has-ticker") || !inner.firstChild) { tickerRunning = false; return; }
    const t = now || Date.now();
    const dt = tickerLast ? Math.min(100, t - tickerLast) : 0;
    tickerLast = t;
    const speed = Math.max(80, window.innerWidth * 0.075); // pixels per second, same for short and long text
    if (tickerX === null) tickerX = box.offsetWidth;
    tickerX -= (speed * dt) / 1000;
    if (tickerX < -inner.offsetWidth) tickerX = box.offsetWidth;
    const tr = "translateX(" + Math.round(tickerX) + "px)";
    inner.style.webkitTransform = tr;
    inner.style.transform = tr;
    raf(tickerFrame);
  }
  function tickClock() {
    const now = /* @__PURE__ */ new Date();
    const parts = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit" }).split(" ");
    $("time").innerHTML = "".concat(parts[0], "<small>").concat(parts[1] || "", "</small>");
    $("date").textContent = now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  }
  tickClock();
  setInterval(tickClock, 1e3);
  try {
    applyScreen(JSON.parse(store.get(KEY_SCREEN) || "null"));
  } catch (e) {
  }
  let pollTimer = null;
  let online = true;
  function poll() {
    return __async(this, null, function* () {
      clearTimeout(pollTimer);
      let next = POLL_MS;
      try {
        const res = yield fetch("/api/player/poll", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ deviceId, onScreen: currentId }),
          cache: "no-store"
        });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = yield res.json();
        if (!online) {
          online = true;
          if (!currentId && !soundBlocked && !downloadingId) setInfo("Back online", 3e3);
        }
        if (!data.paired) {
          if (currentId || playlist.length || !isShown("pair")) stopAll("pair");
          $("code").textContent = data.code;
        } else if (applyScreen(data.screen), !data.playlist.length) {
          if (currentId || playlist.length || !isShown("idle")) stopAll("idle");
        } else {
          if (!currentId && (isShown("loading") || isShown("pair"))) showScreen("idle");
          applyPlaylist(data.playlist);
        }
      } catch (e) {
        online = false;
        if (!currentId && !soundBlocked && !downloadingId) setInfo("Offline \u2014 reconnecting\u2026");
        if (isShown("loading")) showScreen("idle");
        next = RETRY_MS;
      }
      pollTimer = setTimeout(poll, next);
    });
  }
  window.addEventListener("online", () => poll());
  function boot() {
    return __async(this, null, function* () {
      try {
        const saved = JSON.parse(store.get(KEY_PLAYLIST) || "null");
        if (Array.isArray(saved) && saved.length) {
          playlist = saved;
          for (const item of saved) {
            if (directVideo) { ready.set(item.videoId, new URL(item.url, location.href).href); continue; }
            const blob = yield getCachedBlob(item.videoId);
            if (blob) ready.set(item.videoId, URL.createObjectURL(blob));
          }
          playFrom(null);
        }
      } catch (e) {
      }
      poll();
    });
  }
  document.addEventListener("click", () => {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      Promise.resolve(document.documentElement.requestFullscreen()).catch(() => {
      });
    }
    if (currentId && video.paused) video.play().catch(() => {
    });
    const item = itemOf(currentId);
    if (soundBlocked && item && !item.muted) {
      video.muted = false;
      soundBlocked = false;
      setInfo("");
      video.play().catch(() => {
      });
    }
  });
  let cursorTimer = null;
  function wakeCursor() {
    document.body.classList.remove("hide-cursor");
    clearTimeout(cursorTimer);
    cursorTimer = setTimeout(() => document.body.classList.add("hide-cursor"), 2e3);
  }
  document.addEventListener("mousemove", wakeCursor);
  wakeCursor();
  let wakeLock = null;
  function keepAwake() {
    return __async(this, null, function* () {
      try {
        if ("wakeLock" in navigator && !wakeLock) {
          wakeLock = yield navigator.wakeLock.request("screen");
          wakeLock.addEventListener("release", () => wakeLock = null);
        }
      } catch (e) {
      }
    });
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") keepAwake();
  });
  keepAwake();
  // Auto refresh: when a new version of the player is published, reload by itself (checked every minute).
  const BUILD = window.__fitscreenBuild;
  if (BUILD) $("ver").textContent = "v" + BUILD.slice(4, 8) + "." + BUILD.slice(8, 12);
  function checkVersion() {
    if (!BUILD) return;
    fetch("version.txt?t=" + Date.now(), { cache: "no-store" })
      .then((r) => (r.ok ? r.text() : null))
      .then((t) => {
        t = t && t.trim();
        if (t && t !== BUILD && /^[0-9]{8,20}$/.test(t)) location.replace(location.pathname + "?v=" + t + location.hash);
      })
      .catch(() => {});
  }
  setTimeout(checkVersion, 15e3);
  setInterval(checkVersion, 60e3);
  window.__fitscreen = { get currentId() {
    return currentId;
  }, get readyIds() {
    return [...ready.keys()];
  }, deviceId };
  boot();
})();
