import type { PrecipType } from "@/lib/district-forecast.types";

/** Rizikové počasie na karte dňa – štítky z mediánu modelov (klientsky bezpečné). */
export type RiskLevel = "warn" | "danger";
export type Risk = { id: string; label: string; level: RiskLevel };

export type RiskInput = {
  /** deň v tvare RRRR-MM-DD */
  date: string;
  tempMin: number | null;
  tempMax: number | null;
  /** nárazy vetra (km/h) */
  gust: number | null;
  /** úhrn zrážok (mm) */
  precip: number | null;
  /** nový sneh (cm) */
  snow: number | null;
  /** šanca na búrky (%) */
  storm: number | null;
  type: PrecipType | null;
};

export const RISK_LIMITS = {
  /** mráz sa hlási len vo vegetačnom období – v zime by bol na každej karte */
  frostMonths: [4, 10],
  groundFrost: 3,
  frost: 0,
  hardFrost: -10,
  /** nárazy od 55 km/h; „silný vietor“ od 70 km/h ako v textovej predpovedi */
  gust: 55,
  gustStrong: 70,
  gustDanger: 90,
  precip: 15,
  precipDanger: 40,
  snow: 5,
  snowDanger: 15,
  storm: 50,
  heat: 33,
} as const;

const round = (v: number) => String(Math.round(v));

export function dayRisks(d: RiskInput): Risk[] {
  const L = RISK_LIMITS;
  const out: Risk[] = [];
  const month = Number(d.date.slice(5, 7));
  const season = month >= L.frostMonths[0] && month <= L.frostMonths[1];

  if (d.type === "mrznúci dážď" && (d.precip ?? 0) >= 0.5)
    out.push({ id: "ice", label: "Poľadovica", level: "danger" });

  if (d.tempMin != null) {
    if (d.tempMin <= L.hardFrost) out.push({ id: "frost", label: "Silný mráz", level: "danger" });
    else if (season && d.tempMin <= L.frost)
      out.push({ id: "frost", label: "Mráz", level: "warn" });
    else if (season && d.tempMin <= L.groundFrost)
      out.push({ id: "frost", label: "Možný prízemný mráz", level: "warn" });
  }

  if (d.gust != null && d.gust >= L.gust)
    out.push({
      id: "wind",
      label: `${
        d.gust >= L.gustDanger
          ? "Veľmi silný vietor"
          : d.gust >= L.gustStrong
            ? "Silný vietor"
            : "Nárazy vetra"
      } ${round(d.gust)} km/h`,
      level: d.gust >= L.gustDanger ? "danger" : "warn",
    });

  const snowy = d.snow != null && d.snow >= L.snow;
  if (snowy)
    out.push({
      id: "snow",
      label: `Nový sneh ${round(d.snow!)} cm`,
      level: d.snow! >= L.snowDanger ? "danger" : "warn",
    });
  else if (d.precip != null && d.precip >= L.precip)
    out.push({
      id: "rain",
      label: `Výdatné zrážky ${round(d.precip)} mm`,
      level: d.precip >= L.precipDanger ? "danger" : "warn",
    });

  if (d.storm != null && d.storm >= L.storm)
    out.push({ id: "storm", label: "Búrky", level: "warn" });
  if (d.tempMax != null && d.tempMax >= L.heat)
    out.push({ id: "heat", label: "Horúčava", level: "warn" });

  return out.sort((a, b) => Number(b.level === "danger") - Number(a.level === "danger"));
}
