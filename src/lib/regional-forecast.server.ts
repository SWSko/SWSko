import { OROGRAPHY_RULES, REGION_ORDER } from "@/lib/sk-forecast-regions";
import { fetchSounding } from "@/lib/sounding.functions";
import { summarizeSounding } from "@/lib/sounding-analysis";
import { fetchShmuReadings } from "@/lib/shmu-current.server";
import { modelData, type ModelData } from "@/lib/regional-forecast.models";
async function soundings() {
  const now = new Date();
  const results = await Promise.all(
    ["11035", "11747", "12843"].map(async (id) => {
      let slot = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), now.getUTCHours() >= 13 ? 12 : 0));
      for (let i = 0; i < 3; i++) {
        const res = await fetchSounding(id, slot.toISOString().slice(0, 10), slot.getUTCHours()).catch(() => null);
        if (res?.available) {
          const s = summarizeSounding(res);
          return { ...s, termin: `${res.day} ${res.hour}Z` };
        }
        slot = new Date(slot.getTime() - 12 * 3600_000);
      }
      return null;
    }),
  );
  return results.filter(Boolean);
}

async function currentObs() {
  try {
    const rows = await fetchShmuReadings();
    const sel = rows
      .filter((s) => /Bratislava|Hurbanovo|Nitra|Trenčín|Žilina|Martin|Liesek|Lipt|Poprad|Lomnick|Chopok|Banská Bystrica|Sliač|Lučenec|Rožňava|Košice|Prešov|Kamenica|Milhostov|Senica|Čadca|Telgárt/i.test(s.name))
      .slice(0, 30);
    return sel.map((s) => ({
      stanica: s.name,
      t: s.temp,
      rh: s.humidity ?? null,
      vietor_ms: s.wind ?? null,
      naraz_ms: s.gust ?? null,
      cas: s.obsTime,
    }));
  } catch {
    return [];
  }
}

export async function buildRegionalForecastInput(pre?: ModelData | null) {
  const [models, snd, obs] = await Promise.all([pre ?? modelData(), soundings(), currentObs()]);
  return { models, snd, obs };
}

export function buildPrompt(input: Awaited<ReturnType<typeof buildRegionalForecastInput>>) {
  const system = `Si skúsený synoptický meteorológ Slovenského hydrometeorologického prostredia a píšeš predpoveď pre web Severe Weather Slovakia. Píš spisovnou slovenčinou, vecne a odborne, ale zrozumiteľne pre verejnosť. Nevymýšľaj si čísla – vychádzaj z dát modelov, sondáží a meraní. Pri rozchode modelov uprednostni vysokorozlišovacie (ICON-D2 – len západ SR, HARMONIE-AROME) pre dnešok a zajtra, globálne (ECMWF, ICON-EU) ber ako kontrolu synoptiky.

Odborné poznatky o Slovensku:
${OROGRAPHY_RULES}

Formát výstupu (prostý text, bez markdown znakov # a *):
1. Nadpis v prvom riadku: "Predpoveď počasia po oblastiach – <deň a dátum dnes> a <zajtra>".
2. Krátky odsek "Situácia:" – čo rozhoduje o počasí (synoptika odvodená z dát).
3. Sekcia "DNES (zvyšok dňa a noc)" a sekcia "ZAJTRA". V každej po oblastiach v poradí: ${REGION_ORDER.join(", ")}. Každá oblasť: "Názov: " + 1–3 vety (obloha, zrážky, teploty min/max v °C, vietor v km/h, riziká: búrky, hmla, mráz, silný vietor). Susedné oblasti s rovnakým počasím môžeš zlúčiť (napr. "Orava, Liptov:").
4. Sekcia "HORY" – hrebene Tatier a Fatry: teploty, vietor, nulová izoterma, viditeľnosť/oblačnosť.
5. Na konci jedna veta "Neistota:" ak sa modely výrazne rozchádzajú.
Teploty zaokrúhľuj na celé stupne a uvádzaj rozpätia (napr. 14 až 17 °C). Rýchlosti vetra v dátach sú v km/h. CAPE nad 500 J/kg s zrážkami = riziko búrok; nad 1500 J/kg a strih 0–6 km nad 15 m/s = riziko silných búrok. Vlhkosť ≥ 97 % a slabý vietor v noci = hmla.`;

  const user = `Dnešný dátum: ${input.models.today}, zajtra: ${input.models.tomorrow}, aktuálna hodina: ${input.models.nowHour}:00 (SELČ/SEČ).

Aktuálne merania SHMÚ (m/s):
${JSON.stringify(input.obs)}

Posledné aerologické sondáže (Viedeň 11035, Prostějov 11747, Budapešť 12843; CAPE J/kg, strih m/s, vlhkosť %, smery °):
${JSON.stringify(input.snd)}

Súhrny modelov po bodoch a obdobiach (tMin/tMax °C, precip mm, precipHours, cloud %, vietor/nárazy km/h, windDir °, capeMax J/kg, frzLvl m, rhMax %, visMin m):
${JSON.stringify(input.models.points)}`;

  return { system, user };
}
