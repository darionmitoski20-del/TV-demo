{
  let layout = "split";
  const today = /* @__PURE__ */ new Date();
  const iso = (i) => {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    return "".concat(d.getFullYear(), "-").concat(("0" + (d.getMonth() + 1)).slice(-2), "-").concat(("0" + d.getDate()).slice(-2));
  };
  const weather = {
    city: "Wallington, New Jersey",
    unit: "F",
    current: { temp: 42, code: 2 },
    days: [[44, 31, 2], [47, 33, 3], [50, 37, 61], [49, 36, 0]].map(([max, min, code], i) => ({ date: iso(i), max, min, code })),
    fetchedAt: Date.now()
  };
  const answer = () => ({
    paired: true,
    screen: {
      layout,
      gymName: "Iron Peak Gym",
      logoUrl: "logo.png",
      weather,
      ticker: ["New members: first month 50% off!", "Open 24/7, every day of the year", "Ask the front desk about personal training"]
    },
    playlist: [
      { videoId: "11111111111111111111111111111111", name: "Peak Fuel (supplements)", size: 106696, muted: true, url: "ad1.mp4" },
      { videoId: "22222222222222222222222222222222", name: "Green Lane (smoothies)", size: 110442, muted: true, url: "ad2.mp4" },
      { videoId: "33333333333333333333333333333333", name: "Motion PT (physical therapy)", size: 119938, muted: true, url: "ad3.mp4" },
      { videoId: "44444444444444444444444444444444", name: "Sharp Line (barber)", size: 115396, muted: true, url: "ad4.mp4" },
      { videoId: "55555555555555555555555555555555", name: "Gloss Garage (detailing)", size: 109271, muted: true, url: "ad5.mp4" }
    ]
  });
  const realFetch = window.fetch.bind(window);
  window.fetch = (u, init) => String(u).indexOf("/api/player/poll") !== -1 ? Promise.resolve(new Response(JSON.stringify(answer()), { headers: { "content-type": "application/json" } })) : realFetch(u, init);
  document.getElementById("demobar").addEventListener("click", (e) => {
    var _a, _b;
    e.stopPropagation();
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.fs !== void 0) {
      (_b = (_a = document.documentElement).requestFullscreen) == null ? void 0 : Promise.resolve(_b.call(_a)).catch(() => {
      });
      return;
    }
    layout = b.dataset.l;
    document.querySelectorAll("#demobar [data-l]").forEach((x) => x.classList.toggle("on", x === b));
    window.dispatchEvent(new Event("online"));
  });
}
