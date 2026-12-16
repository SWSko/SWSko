import type { CountryCode } from "@/lib/countries";
import { COUNTRIES } from "@/lib/countries";
import { edgeCached } from "@/lib/server-cache";
import { canonicalOkres, okresAtPoint } from "@/lib/place-okres";

const GEO_LANG: Record<Exclude<CountryCode, "SK">, string> = {
  CZ: "cs",
  AT: "de",
  PL: "pl",
  HU: "hu",
};
const DAY = 24 * 60 * 60_000;

/**
 * Okres uloženého miesta (domov / obľúbené miesto) v tvare, aký používajú upozornenia.
 * Staršie obľúbené miesta v zahraničí majú uložený názov z vyhľadávania
 * (napr. „Město Brno“) – takéto miesto znovu vyhľadáme a okres určíme podľa polohy.
 */
export async function resolvePlaceOkres(
  rawCountry: string | null | undefined,
  name: string | null | undefined,
  okres: string | null | undefined,
): Promise<string | null> {
  const country = (rawCountry && rawCountry in COUNTRIES ? rawCountry : "SK") as CountryCode;
  const known = canonicalOkres(country, okres);
  if (known) return known;
  if (country === "SK" || !name) return okres ?? null;
  const c = country as Exclude<CountryCode, "SK">;
  try {
    return await edgeCached(`place-okres:${c}:${name}:${okres ?? ""}`, 7 * DAY, async () => {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=10&language=${GEO_LANG[c]}&countryCode=${c}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`geocoding ${res.status}`);
      const json = (await res.json()) as {
        results?: {
          name: string;
          admin2?: string;
          admin1?: string;
          latitude: number;
          longitude: number;
        }[];
      };
      const list = json.results ?? [];
      // rovnaké miesto, aké si používateľ vybral (zhoda okresu z vyhľadávania)
      const hit = list.find((r) => (r.admin2 ?? r.admin1 ?? "") === (okres ?? "")) ?? list[0];
      if (!hit) return okres ?? null;
      const { loadDistricts } = await import("@/lib/lightning.server");
      const shapes = await loadDistricts(
        "https://swsko.sk",
        `${c.toLowerCase()}-districts` as "cz-districts",
      );
      return okresAtPoint(c, hit.latitude, hit.longitude, shapes) ?? okres ?? null;
    });
  } catch {
    // výpadok vyhľadávania sa necachuje – skúsi sa pri ďalšom behu
    return okres ?? null;
  }
}

type Place = { name?: string; okres?: string; country?: string };

/** Obľúbené miesta s opravenými okresmi (pre cielenie upozornení). */
export async function resolvePlaces<T extends Place>(places: T[]): Promise<T[]> {
  return Promise.all(
    places.map(async (pl) => {
      const okres = await resolvePlaceOkres(pl?.country, pl?.name, pl?.okres);
      return okres && okres !== pl.okres ? { ...pl, okres } : pl;
    }),
  );
}
