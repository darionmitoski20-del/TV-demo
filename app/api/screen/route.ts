import { errorJson, json, readJson, withAdmin } from "../../../lib/http";
import { getScreenSettings, saveScreenSettings } from "../../../lib/screen";
import { geocodeCity } from "../../../lib/weather";

export const dynamic = "force-dynamic";

// TV screen design settings (layout, gym name, weather city, scrolling text).
export async function GET(req: Request) {
  return withAdmin(req, () => json({ screen: getScreenSettings() }));
}

export async function PUT(req: Request) {
  return withAdmin(req, async () => {
    const b = await readJson(req);
    const update: Parameters<typeof saveScreenSettings>[0] = {};
    if (b.layout === "full" || b.layout === "split") update.layout = b.layout;
    if (typeof b.gymName === "string") update.gymName = b.gymName.trim();
    if (b.tempUnit === "F" || b.tempUnit === "C") update.tempUnit = b.tempUnit;
    if (typeof b.ticker === "string") update.ticker = b.ticker;

    if (typeof b.city === "string") {
      const city = b.city.trim();
      const current = getScreenSettings();
      if (!city) {
        Object.assign(update, { city: "", lat: null, lon: null });
      } else if (city !== current.city || current.lat == null) {
        let found;
        try {
          found = await geocodeCity(city);
        } catch {
          return errorJson("Weather service not reachable. Check the internet and try again.", 502);
        }
        if (!found) return errorJson(`City "${city}" not found. Try e.g. "Wallington, New Jersey".`, 400);
        Object.assign(update, { city: found.name, lat: found.lat, lon: found.lon });
      }
    }
    saveScreenSettings(update);
    return json({ screen: getScreenSettings() });
  });
}
