(function () {
  "use strict";
  let layout = "split";
  // Real location (from the internet address) and real weather from Open-Meteo.
  // Until they arrive, or if they cannot be loaded, no weather is shown (never a wrong city).
  let weather = null;
  const answer = () => ({
    paired: true,
    screen: {
      layout,
      gymName: "DULE TRANS",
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
  const getJSON = (url) => realFetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status))));
  const findLocation = () =>
    getJSON("https://get.geojs.io/v1/ip/geo.json")
      .then((g) => ({ city: g.city, region: g.region, lat: Number(g.latitude), lon: Number(g.longitude), cc: g.country_code }))
      .catch(() => getJSON("https://ipwho.is/").then((g) => ({ city: g.city, region: g.region, lat: Number(g.latitude), lon: Number(g.longitude), cc: g.country_code })));
  function loadWeather() {
    findLocation()
      .then((loc) => {
        if (!loc.city || isNaN(loc.lat) || isNaN(loc.lon)) throw new Error("no location");
        const unit = loc.cc === "US" ? "F" : "C";
        const url = "https://api.open-meteo.com/v1/forecast?latitude=" + loc.lat + "&longitude=" + loc.lon +
          "&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&forecast_days=7&timezone=auto" +
          "&temperature_unit=" + (unit === "F" ? "fahrenheit" : "celsius");
        return getJSON(url).then((d) => {
          weather = {
            city: loc.city + (loc.region && loc.region !== loc.city ? ", " + loc.region : ""),
            unit,
            current: { temp: Math.round(d.current.temperature_2m), code: d.current.weather_code },
            days: d.daily.time.map((date, i) => ({ date, max: Math.round(d.daily.temperature_2m_max[i]), min: Math.round(d.daily.temperature_2m_min[i]), code: d.daily.weather_code[i] })),
            fetchedAt: Date.now(),
          };
          window.dispatchEvent(new Event("online")); // show it right away
        });
      })
      .catch((e) => console.warn("[FITSCREEN demo] weather not available:", e && e.message));
  }
  loadWeather();
  setInterval(loadWeather, 30 * 60e3);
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
})();
