/** Termodynamické výpočty pre aerologický profil (Skew-T). */
import type { SoundingLevel } from "@/lib/sounding.functions";

const RD = 287.05;
const CPD = 1005;
const LV = 2.5e6;
const EPS = 0.622;

export function satVaporPressure(tC: number): number {
  return 6.112 * Math.exp((17.67 * tC) / (tC + 243.5));
}

export function mixingRatio(tC: number, p: number): number {
  const e = satVaporPressure(tC);
  return (EPS * e) / Math.max(1, p - e);
}

/** Rosný bod z miešacieho pomeru [kg/kg] a tlaku [hPa]. */
export function dewpointFromMixr(w: number, p: number): number {
  const e = (w * p) / (EPS + w);
  const l = Math.log(Math.max(e, 1e-6) / 6.112);
  return (243.5 * l) / (17.67 - l);
}

/** Teplota po suchej adiabate z (t0,p0) na tlak p. */
export function dryAdiabat(t0C: number, p0: number, p: number): number {
  return (t0C + 273.15) * Math.pow(p / p0, RD / CPD) - 273.15;
}

/** Potenciálna teplota [K]. */
export function theta(tC: number, p: number): number {
  return (tC + 273.15) * Math.pow(1000 / p, RD / CPD);
}

/** Krok po nasýtenej adiabate (Bolton, numerická integrácia). */
export function moistAdiabatStep(tC: number, p: number, dp: number): number {
  const T = tC + 273.15;
  const rs = mixingRatio(tC, p);
  const num = (RD * T) / p + (LV * rs) / p;
  const den = CPD + (LV * LV * rs * EPS) / (RD * T * T);
  return tC + (num / den) * dp;
}

/** LCL podľa Boltona: vráti tlak [hPa] a teplotu [°C]. */
export function lcl(tC: number, tdC: number, p: number): { p: number; t: number } {
  const T = tC + 273.15;
  const Td = tdC + 273.15;
  const Tl = 1 / (1 / (Td - 56) + Math.log(T / Td) / 800) + 56;
  const pl = p * Math.pow(Tl / T, CPD / RD);
  return { p: pl, t: Tl - 273.15 };
}

export type ParcelPoint = { p: number; t: number };

/** Dráha vzduchovej častice od povrchu nahor (suchá adiabata po LCL, potom nasýtená). */
export function parcelProfile(
  t0: number,
  td0: number,
  p0: number,
  pTop = 100,
): { path: ParcelPoint[]; lclP: number; lclT: number } {
  const { p: lclP, t: lclT } = lcl(t0, td0, p0);
  const path: ParcelPoint[] = [];
  const step = 5;

  for (let p = p0; p > Math.max(lclP, pTop); p -= step) {
    path.push({ p, t: dryAdiabat(t0, p0, p) });
  }
  if (lclP > pTop) {
    path.push({ p: lclP, t: lclT });
    let t = lclT;
    for (let p = lclP - step; p >= pTop; p -= step) {
      t = moistAdiabatStep(t, p + step, -step);
      path.push({ p, t });
    }
  }
  return { path, lclP, lclT };
}

function interp(levels: SoundingLevel[], p: number): number | null {
  for (let i = 1; i < levels.length; i++) {
    const a = levels[i - 1]!;
    const b = levels[i]!;
    if (a.t == null || b.t == null) continue;
    if (p <= a.p && p >= b.p) {
      const f = (Math.log(a.p) - Math.log(p)) / (Math.log(a.p) - Math.log(b.p));
      return a.t + f * (b.t - a.t);
    }
  }
  return null;
}

export type ParcelStats = {
  cape: number;
  cin: number;
  lclP: number;
  lfcP: number | null;
  elP: number | null;
  path: ParcelPoint[];
};

/** CAPE/CIN, LFC a EL pre povrchovú časticu. */
export function parcelStats(levels: SoundingLevel[]): ParcelStats | null {
  const sfc = levels.find((l) => l.t != null && l.td != null);
  if (!sfc || sfc.t == null || sfc.td == null) return null;

  const { path, lclP } = parcelProfile(sfc.t, sfc.td, sfc.p);
  let cape = 0;
  let cin = 0;
  let lfcP: number | null = null;
  let elP: number | null = null;
  let pendingCin = 0;
  let inPositiveLayer = false;

  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    const envA = interp(levels, a.p);
    const envB = interp(levels, b.p);
    if (envA == null || envB == null) continue;
    const dA = a.t - envA;
    const dB = b.t - envB;
    const dlnp = Math.log(a.p) - Math.log(b.p);
    const contrib = RD * ((dA + dB) / 2) * dlnp;

    if (lfcP == null) {
      if (b.p >= lclP) {
        if (contrib < 0) pendingCin += contrib;
        continue;
      }
      if (dB > 0 && contrib > 0) {
        lfcP = b.p;
        cin = pendingCin;
        inPositiveLayer = true;
        cape += contrib;
      } else if (contrib < 0) {
        pendingCin += contrib;
      }
      continue;
    }

    if (contrib > 0) {
      inPositiveLayer = true;
      cape += contrib;
      elP = b.p;
    } else if (inPositiveLayer) {
      // Prvý návrat častice do chladnejšej oblasti je rovnovážna hladina.
      elP = a.p;
      break;
    }
  }

  // Bez hladiny voľnej konvekcie sa CAPE/CIN pre túto povrchovú časticu
  // nepovažujú za definovanú kladnú konvekčnú vrstvu.
  if (lfcP == null) {
    cape = 0;
    cin = 0;
    elP = null;
  }
  return { cape, cin, lclP, lfcP, elP, path };
}

function uv(dir: number, spd: number): [number, number] {
  const r = (dir * Math.PI) / 180;
  return [-spd * Math.sin(r), -spd * Math.cos(r)];
}

/** Strih vetra medzi zemou a danou výškou [m], výsledok v m/s. */
export function bulkShear(levels: SoundingLevel[], depthM: number): number | null {
  const withWind = levels.filter((l) => l.dir != null && l.spd != null && l.h != null);
  const base = withWind[0];
  if (!base) return null;
  const targetH = base.h! + depthM;
  let top = withWind[0];
  for (const l of withWind) {
    if (l.h! <= targetH) top = l;
  }
  if (!top || top === base) return null;
  const [u0, v0] = uv(base.dir!, base.spd!);
  const [u1, v1] = uv(top.dir!, top.spd!);
  return Math.hypot(u1 - u0, v1 - v0);
}

/** Body hodografu (u, v, výška nad stanicou) do zadanej výšky. */
export function hodographPoints(
  levels: SoundingLevel[],
  maxAglM = 10000,
): Array<{ u: number; v: number; agl: number }> {
  const withWind = levels.filter((l) => l.dir != null && l.spd != null && l.h != null);
  const base = withWind[0];
  if (!base) return [];
  const out: Array<{ u: number; v: number; agl: number }> = [];
  for (const l of withWind) {
    const agl = l.h! - base.h!;
    if (agl > maxAglM) break;
    const [u, v] = uv(l.dir!, l.spd!);
    out.push({ u, v, agl });
  }
  return out;
}
