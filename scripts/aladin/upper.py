"""
ALADIN 2,3 km – výškové polia pre admin (/admin/vyskove-mapy).

Z hladín 1000–350 hPa vypočíta po 3 h:
  z850      geopotenciál 850 hPa (dam)
  t850      teplota 850 hPa (°C)
  izoterma0 výška nulovej izotermy (m n. m.; najvyšší prechod cez 0 °C)
  strih01/03/06  strih vetra 0–1, 0–3 a 0–6 km nad terénom (m/s, vietor 10 m → vietor vo výške)
  li        Lifted index (°C), mixed layer: priemerná potenciálna teplota a zmiešavací pomer
            v najnižších 50 hPa nad povrchom, vzduch zdvihnutý od tlaku pri povrchu do 500 hPa
            tlak pri povrchu sa počíta z výšok tlakových hladín a modelového terénu (nie z MSLP)
  si        Showalterov index (°C): vzduch z 850 hPa zdvihnutý do 500 hPa
  wmaxshear WMAXSHEAR = √(2·CAPE) × strih 0–6 km (m²/s²)

Ukladá PNG do `aladin-upper/runs/<beh>/…` a manifest `aladin-upper/latest.json` (verejný
/model-aladin ich nevidí). Spúšťa .github/workflows/aladin-upper.yml.

Lokálny test bez nahrávania:  python scripts/aladin/upper.py --out tmp/aladin-upper --hours 3
"""

from __future__ import annotations

import argparse
import json
import math
import os
import re
import sys
import time
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

import numpy as np

from process import BASE, EARTH_R, NORTH, SOUTH, EAST, WEST, Sampler, Storage, grib_stream, hex_rgba, http  # noqa: F401
import process

G = 9.80665
STEP_H = 3
PREFIX = "aladin-upper"
MANIFEST = f"{PREFIX}/latest.json"
# takmer celá doména ALADIN 2,3 km (západ, východ, juh, sever); obdĺžnik v Mercatore, ktorý sa do nej zmestí
BOUNDS = (1.4, 29.4, 40.0, 56.2)
OUT_WIDTH = 2400

# hladiny (hPa) zdola nahor; vietor po 300 hPa (6 km nad Tatrami), teplota po 400 hPa
WIND_LEVELS = (1000, 950, 925, 850, 800, 700, 600, 500, 450, 400, 350, 300)
TEMP_LEVELS = (1000, 950, 925, 850, 800, 700, 600, 500, 450, 400)
SHEAR_KM = {"strih01": 1000.0, "strih03": 3000.0, "strih06": 6000.0}
HUMI_LEVELS = (1000, 950, 925, 850, 800, 700)  # vlhkosť pre LI (vrstva 50 hPa nad povrchom) a SI (850 hPa)
ML_DEPTH = 50.0  # hrúbka zmiešanej vrstvy pre LI (hPa)
CAPE = "SURFCAPE_POS_F00"


def lvl(p: int, name: str) -> str:
    return f"P{p * 100 % 100000:05d}{name}"  # 1000 hPa → P00000…


FIELDS = sorted(
    {lvl(p, "GEOPOTENTI") for p in WIND_LEVELS}
    | {lvl(p, "WIND_U_COM") for p in WIND_LEVELS}
    | {lvl(p, "WIND_V_COM") for p in WIND_LEVELS}
    | {lvl(p, "TEMPERATUR") for p in TEMP_LEVELS}
    | {lvl(p, "HUMI_RELAT") for p in HUMI_LEVELS}
    | {"CLSTEMPERATURE", "CLSWIND_SPEED", "CLSWIND_DIREC", "SURFGEOPOTENTIEL"}
    | {"CLSDEW_P_TEMPER", CAPE}
)

# pásy po 2 °C od −30 do 30 °C (prvý zahŕňa aj chladnejšie, posledný aj teplejšie)
T850_COLORS = [
    "#6b2a8f", "#7b33a6", "#8e44b8", "#a163c9",  # −30 … −22
    "#1f3a93", "#2547b5", "#2f5fd0", "#4a90e2", "#63aee8", "#85c4ef", "#a8dcf7",  # −22 … −8
    "#1e7d3a", "#2e9a45", "#52b852", "#86cf6f",  # −8 … 0
    "#fff59d", "#ffe76a", "#f9d83f", "#f2c230",  # 0 … 8
    "#f7a94a", "#f59234", "#ef7a28",  # 8 … 14
    "#e8452f", "#d93025", "#c0262a", "#a01f2a",  # 14 … 22
    "#b0277a", "#c43c95", "#d65db0", "#e889cc",  # 22 … 30
]
T850 = [(-99 if i == 0 else -30 + 2 * i, c) for i, c in enumerate(T850_COLORS)]
SHEAR = [
    (5, "#d0ebff"), (10, "#74c0fc"), (15, "#63e6be"), (20, "#c0eb75"), (25, "#ffe066"),
    (30, "#ffa94d"), (35, "#ff6b6b"), (40, "#e03131"), (50, "#c2255c"), (60, "#9c36b5"),
]
# labilita: záporné = labilné; stabilné hodnoty (≥ 4) sa nefarbia
INSTAB = [
    (-99, "#5f3dc4"), (-8, "#9c36b5"), (-6, "#c2255c"), (-4, "#e03131"), (-2, "#ff922b"),
    (0, "#ffd43b"), (2, "#c0eb75", "2 až 4 (stabilné)"), (4, "#00000000", "≥ 4 (stabilné)"),
]
LAYERS: dict[str, dict] = {
    "t850": {
        "label": "Teplota v hladine 850 hPa",
        "unit": "°C",
        "alpha": 200,
        "legend": T850,
        "style": "bar",
        "range": [-30, 30],
        "note": "v pásoch po 2 °C, izotermy po 2 °C, 0 °C zvýraznená",
        "isotherms": 2,
    },
    "z850": {
        "label": "Geopotenciál 850 hPa",
        "unit": "dam",
        "alpha": 200,
        "legend": [
            (-99, "#5f3dc4"), (128, "#4263eb"), (132, "#339af0"), (136, "#74c0fc"), (140, "#96f2d7"),
            (144, "#c0eb75"), (148, "#ffe066"), (152, "#ffa94d"), (156, "#fa5252"), (160, "#c2255c"),
        ],
    },
    "izoterma0": {
        "label": "Výška nulovej izotermy",
        "unit": "m n. m.",
        "alpha": 200,
        "legend": [
            (0, "#e7f5ff", "pri zemi / < 250"), (250, "#a5d8ff"), (500, "#74c0fc"), (750, "#4dabf7"),
            (1000, "#3bc9db"), (1250, "#63e6be"), (1500, "#8ce99a"), (1750, "#c0eb75"), (2000, "#ffe066"),
            (2500, "#ffc078"), (3000, "#ffa94d"), (3500, "#ff8787"), (4000, "#f03e3e"), (4500, "#c2255c"),
        ],
    },
    "strih01": {"label": "Strih vetra 0–1 km", "unit": "m/s", "legend": SHEAR},
    "strih03": {"label": "Strih vetra 0–3 km", "unit": "m/s", "legend": SHEAR},
    "strih06": {"label": "Strih vetra 0–6 km", "unit": "m/s", "legend": SHEAR},
    "li": {"label": "Lifted index (mixed layer 50 hPa)", "unit": "°C", "alpha": 200, "legend": INSTAB},
    "si": {"label": "Showalterov index (850 hPa)", "unit": "°C", "alpha": 200, "legend": INSTAB},
    "wmaxshear": {
        "label": "WMAXSHEAR (√(2·CAPE) × strih 0–6 km)",
        "unit": "m²/s²",
        "legend": [
            (200, "#d0ebff"), (300, "#74c0fc"), (400, "#63e6be"), (500, "#ffe066", "500 (silné búrky)"),
            (750, "#ffa94d"), (1000, "#e03131", "1000 (nebezpečné búrky)"), (1500, "#c2255c"), (2000, "#9c36b5"),
        ],
    },
}


def to_png(values: np.ndarray, layer: str) -> bytes:
    """Rovnaké ako process.to_png, ale s paletami tohto skriptu (NaN = priehľadné)."""
    spec = LAYERS[layer]
    if spec.get("isotherms"):
        return isotherm_png(values, spec)
    process.LAYERS[layer] = {**spec, "legend": [it[:2] for it in spec["legend"]]}
    v = np.where(np.isfinite(values), values, -1e9)
    return process.to_png(v, layer)


def isotherm_png(values: np.ndarray, spec: dict) -> bytes:
    """Farebné pásy + izotermy (tenká tmavá čiara po kroku, 0 °C biela) v jednej paletovej PNG."""
    ok = np.isfinite(values)
    v = np.where(ok, values, 0)
    bounds = np.array([b for b, *_ in spec["legend"]], dtype=np.float32)
    idx = np.digitize(v, bounds).astype(np.uint8)
    step = spec["isotherms"]
    band = np.floor(v / step)
    edge = np.zeros(v.shape, bool)
    edge[:, 1:] |= band[:, 1:] != band[:, :-1]
    edge[1:, :] |= band[1:, :] != band[:-1, :]
    neg = v < 0
    zero = np.zeros(v.shape, bool)
    zero[:, 1:] |= neg[:, 1:] != neg[:, :-1]
    zero[1:, :] |= neg[1:, :] != neg[:-1, :]
    zero[:, :-1] |= zero[:, 1:].copy()  # 0 °C hrubšia (2 px)
    zero[:-1, :] |= zero[1:, :].copy()
    line_i, zero_i = len(bounds) + 1, len(bounds) + 2
    idx[edge] = line_i
    idx[zero] = zero_i
    idx[~ok] = 0
    alpha = spec.get("alpha", 230)
    pal = [(0, 0, 0, 0)] + [hex_rgba(c, alpha) for _, c, *_ in spec["legend"]] + [(20, 20, 30, 140), (255, 255, 255, 235)]
    img = process.Image.fromarray(idx, mode="P")
    img.putpalette(b"".join(bytes(p) for p in pal), rawmode="RGBA")
    out = process.io.BytesIO()
    img.save(out, format="PNG", optimize=True)
    return out.getvalue()


# ---------------------------------------------------------------------------
# sťahovanie: jeden súbor = jeden proces, ponechá len hodiny po STEP_H
# ---------------------------------------------------------------------------


def fetch(field: str, run: str, max_hours: int | None) -> tuple[str, dict, dict[int, np.ndarray]]:
    url = f"{BASE}/{run[8:10]}/ALADLAMB4opendata_{run}_{field}.grb.bz2"
    sampler = None
    geo: dict = {}
    out: dict[int, np.ndarray] = {}
    stream = grib_stream(url)
    for fh, g, v in stream:
        if max_hours is not None and fh > max_hours:
            break
        # všetky polia musia byť z toho istého behu
        if g.get("ref") != run:
            raise ValueError(f"{field}: beh {g.get('ref')} namiesto {run}")
        if sampler is None:
            sampler, geo = Sampler(g, BOUNDS, OUT_WIDTH), g
        if field == "SURFGEOPOTENTIEL" or fh % STEP_H == 0:
            out[fh] = sampler.crop(v)
            if field == "SURFGEOPOTENTIEL":
                break  # terén je v každej hodine rovnaký
    stream.close()
    if not out:
        raise ValueError(f"{field}: žiadne dáta")
    return field, geo, out


def grid_rotation(geo: dict, sampler: Sampler, shape: tuple[int, int]) -> np.ndarray:
    """Uhol medzi osami mriežky Lambert a severom pre každý bod orezanej mriežky (rad)."""
    p1, p2 = math.radians(geo["latin1"]), math.radians(geo["latin2"])
    if abs(p1 - p2) < 1e-9:
        n = math.sin(p1)
    else:
        n = math.log(math.cos(p1) / math.cos(p2)) / math.log(
            math.tan(math.pi / 4 + p2 / 2) / math.tan(math.pi / 4 + p1 / 2)
        )
    f = math.cos(p1) * math.tan(math.pi / 4 + p1 / 2) ** n / n
    lam0 = math.radians(geo["lov"])
    lo1 = geo["lo1"] - 360 if geo["lo1"] > 180 else geo["lo1"]
    r1 = EARTH_R * f / math.tan(math.pi / 4 + math.radians(geo["la1"]) / 2) ** n
    x0, y0 = r1 * math.sin(n * (math.radians(lo1) - lam0)), -r1 * math.cos(n * (math.radians(lo1) - lam0))
    j, i = np.mgrid[0 : shape[0], 0 : shape[1]]
    x = x0 + (i + sampler.i0) * geo["dx"]
    y = y0 + (j + sampler.j0) * geo["dy"]
    lon = lam0 + np.arctan2(x, -y) / n  # inverzná Lambertova projekcia (len dĺžka)
    return (n * (lon - lam0)).astype(np.float32)


# ---------------------------------------------------------------------------
# výpočty na natívnej mriežke
# ---------------------------------------------------------------------------


def to_gpm(z: np.ndarray) -> np.ndarray:
    """Geopotenciál (m²/s², ALADIN) → geopotenciálne metre."""
    return z / G


def freezing_level(hs: np.ndarray, t2: np.ndarray, zs: list[np.ndarray], ts: list[np.ndarray]) -> np.ndarray:
    """Najvyšší prechod teploty cez 0 °C; ak je mráz v celom stĺpci, 0 (pri zemi)."""
    prof_z = [hs + 2]
    prof_t = [t2]
    for z, t in zip(zs, ts):
        under = z <= hs + 2  # hladina pod terénom → nahradiť hodnotou pri zemi
        prof_z.append(np.where(under, hs + 2, z))
        prof_t.append(np.where(under, t2, t))
    out = np.where(t2 <= 0, 0.0, np.nan).astype(np.float32)
    for k in range(len(prof_z) - 1):
        za, zb, ta, tb = prof_z[k], prof_z[k + 1], prof_t[k], prof_t[k + 1]
        cross = (ta > 0) & (tb <= 0) & (zb > za)
        h = za + (zb - za) * ta / np.where(ta - tb == 0, 1, ta - tb)
        out = np.where(cross, h, out)
    # kladná teplota aj na najvyššej hladine → nad rozsahom
    return np.where(np.isnan(out) & (prof_t[-1] > 0), 9999.0, out)


def wind_at(h: np.ndarray, zs: list[np.ndarray], us: list[np.ndarray], vs: list[np.ndarray]):
    """U, V vo výške h (m n. m.) lineárnou interpoláciou medzi hladinami."""
    u = np.full(h.shape, np.nan, np.float32)
    v = np.full(h.shape, np.nan, np.float32)
    for k in range(len(zs) - 1):
        za, zb = zs[k], zs[k + 1]
        m = (za <= h) & (h < zb) & (zb > za)
        w = (h - za) / np.where(zb - za == 0, 1, zb - za)
        u = np.where(m, us[k] + (us[k + 1] - us[k]) * w, u)
        v = np.where(m, vs[k] + (vs[k + 1] - vs[k]) * w, v)
    return u, v


# --- termodynamika (T v K, p v hPa) ---
RD, CP, LV, EPS = 287.04, 1005.7, 2.501e6, 0.622
KAPPA = RD / CP


def e_sat(t: np.ndarray) -> np.ndarray:
    tc = t - 273.15
    return 6.112 * np.exp(17.67 * tc / (tc + 243.5))


def rh_percent(rh: np.ndarray) -> np.ndarray:
    """Relatívna vlhkosť v %. ALADIN ČHMÚ ju v GRIB ukladá ako podiel 0–1."""
    return rh * 100 if float(np.nanmax(rh)) <= 1.5 else rh


def dew_from_rh(t: np.ndarray, rh: np.ndarray) -> np.ndarray:
    """Rosný bod (K) z teploty (K) a relatívnej vlhkosti v % (0–100)."""
    e = e_sat(t) * np.clip(rh, 1, 100) / 100
    x = np.log(e / 6.112)
    return 243.5 * x / (17.67 - x) + 273.15


def mixing(td: np.ndarray, p: np.ndarray) -> np.ndarray:
    """Zmiešavací pomer (kg/kg) z rosného bodu (K) a tlaku (hPa)."""
    e = e_sat(td)
    return EPS * e / (p - e)


def mixed_layer(ps, t2k, td2k, levels):
    """
    Priemer potenciálnej teploty a zmiešavacieho pomeru vo vrstve [ps − 50 hPa, ps], vážený tlakom
    (lichobežníky medzi povrchom a hladinami nad ním, horná hranica lineárne dopočítaná).
    levels: [(p, T v K, RH v %)] zoradené podľa tlaku zostupne. Vráti (T, Td) vzduchu pri ps v K.
    """
    top = ps - ML_DEPTH
    pl, thl, wl = ps, t2k * (1000 / ps) ** KAPPA, mixing(td2k, ps)
    th_int = np.zeros_like(ps)
    w_int = np.zeros_like(ps)
    depth = np.zeros_like(ps)
    for p, tk, rh in levels:
        above = p < pl  # hladina nad povrchom (resp. nad predchádzajúcim bodom)
        thu, wu = tk * (1000 / p) ** KAPPA, mixing(dew_from_rh(tk, rh), p)
        ub = np.maximum(p, top)
        f = np.where(above, (pl - ub) / np.maximum(pl - p, 1e-6), 0)
        seg = np.where(above & (pl > top), pl - ub, 0)
        th_ub, w_ub = thl + (thu - thl) * f, wl + (wu - wl) * f
        th_int += seg * (thl + th_ub) / 2
        w_int += seg * (wl + w_ub) / 2
        depth += seg
        pl, thl, wl = np.where(above, p, pl), np.where(above, thu, thl), np.where(above, wu, wl)
    ok = depth > 0
    th = np.where(ok, th_int / np.where(ok, depth, 1), t2k * (1000 / ps) ** KAPPA)
    w = np.where(ok, w_int / np.where(ok, depth, 1), mixing(td2k, ps))
    t = th * (ps / 1000) ** KAPPA
    e = np.maximum(w * ps / (EPS + w), 1e-3)
    x = np.log(e / 6.112)
    return t, 243.5 * x / (17.67 - x) + 273.15


def lift_to_500(p0: np.ndarray, t0: np.ndarray, td0: np.ndarray) -> np.ndarray:
    """Teplota vzduchu (K) zdvihnutého z (p0, t0, td0) do 500 hPa: suchoadiabaticky po LCL, potom vlhkoadiabaticky."""
    td0 = np.minimum(td0, t0)
    t_lcl = 1 / (1 / (td0 - 56) + np.log(t0 / td0) / 800) + 56  # Bolton
    p_lcl = p0 * (t_lcl / t0) ** (1 / KAPPA)
    dry = p_lcl <= 500
    p = np.where(dry, 500.0, p_lcl)
    t = np.where(dry, t0 * (500 / p0) ** KAPPA, t_lcl)
    n = 40
    dp = (500 - p) / n

    def slope(t, p):
        ws = EPS * e_sat(t) / (p - e_sat(t))
        return (RD * t + LV * ws) / (p * (CP + LV * LV * ws * EPS / (RD * t * t)))

    for _ in range(n):  # RK2
        k1 = slope(t, p)
        k2 = slope(t + k1 * dp, p + dp)
        t = t + (k1 + k2) / 2 * dp
        p = p + dp
    return t


def surface_pressure(hs: np.ndarray, zs: list[np.ndarray]) -> np.ndarray:
    """Tlak pri povrchu (hPa) z výšok tlakových hladín (gpm) a modelovej výšky terénu.

    Medzi susednými hladinami je ln p lineárne vo výške (hypsometrická rovnica pre vrstvu);
    pod hladinou 1000 hPa sa extrapoluje so sklonom vrstvy 1000–950 hPa.
    """
    lnp = [math.log(p) for p in WIND_LEVELS]
    out = np.full(hs.shape, np.nan, np.float32)
    for k in range(len(zs) - 1):
        za, zb = zs[k], zs[k + 1]
        m = (hs >= za) & (hs < zb) if k else (hs < zb)
        w = (hs - za) / np.where(zb - za == 0, 1, zb - za)
        out = np.where(m & np.isnan(out), lnp[k] + (lnp[k + 1] - lnp[k]) * w, out)
    return np.exp(out)


def compute_hour(fh: int, data: dict[str, dict[int, np.ndarray]], hs: np.ndarray, rot: np.ndarray | None) -> dict[str, np.ndarray]:
    get = lambda f: data[f][fh].astype(np.float32)  # noqa: E731
    t2 = get("CLSTEMPERATURE") - 273.15
    zw = [to_gpm(get(lvl(p, "GEOPOTENTI"))) for p in WIND_LEVELS]
    out = {
        "z850": zw[WIND_LEVELS.index(850)] / 10,
        "t850": get(lvl(850, "TEMPERATUR")) - 273.15,
    }
    zt = [zw[WIND_LEVELS.index(p)] for p in TEMP_LEVELS]
    out["izoterma0"] = freezing_level(hs, t2, zt, [get(lvl(p, "TEMPERATUR")) - 273.15 for p in TEMP_LEVELS])

    # vietor 10 m (rýchlosť + smer odkiaľ fúka) → zložky v osiach mriežky ako vietor na hladinách
    spd, dr = get("CLSWIND_SPEED"), np.radians(get("CLSWIND_DIREC"))
    ue, ve = -spd * np.sin(dr), -spd * np.cos(dr)
    if rot is not None:
        u10 = ue * np.cos(rot) - ve * np.sin(rot)
        v10 = ue * np.sin(rot) + ve * np.cos(rot)
    else:
        u10, v10 = ue, ve
    # profil od 10 m nad terénom; hladiny pod ním nahradí vietor 10 m
    z0 = hs + 10
    prof_z, prof_u, prof_v = [z0], [u10], [v10]
    for p, z in zip(WIND_LEVELS, zw):
        under = z <= z0
        prof_z.append(np.where(under, z0, z))
        prof_u.append(np.where(under, u10, get(lvl(p, "WIND_U_COM"))))
        prof_v.append(np.where(under, v10, get(lvl(p, "WIND_V_COM"))))
    for name, km in SHEAR_KM.items():
        u, v = wind_at(hs + km, prof_z, prof_u, prof_v)
        out[name] = np.hypot(u - u10, v - v10)

    # labilita
    t2k, td2k = t2 + 273.15, get("CLSDEW_P_TEMPER")
    if float(np.nanmean(td2k)) < 150:
        td2k = td2k + 273.15
    ps = surface_pressure(hs, zw)
    t500 = get(lvl(500, "TEMPERATUR"))
    # LI (mixed layer): priemer najnižších 50 hPa nad povrchom, zdvihnutý od tlaku pri povrchu
    ml_t, ml_td = mixed_layer(
        ps,
        t2k,
        td2k,
        [(p, get(lvl(p, "TEMPERATUR")), rh_percent(get(lvl(p, "HUMI_RELAT")))) for p in HUMI_LEVELS],
    )
    out["li"] = t500 - lift_to_500(ps, ml_t, ml_td)
    # SI: vzduch z 850 hPa; kde je terén pri/nad 850 hPa, nemá zmysel
    t850 = get(lvl(850, "TEMPERATUR"))
    si = t500 - lift_to_500(np.full_like(ps, 850.0), t850, dew_from_rh(t850, rh_percent(get(lvl(850, "HUMI_RELAT")))))
    out["si"] = np.where(ps < 875, np.nan, si)
    if fh in data[CAPE]:
        out["wmaxshear"] = np.sqrt(2 * np.maximum(get(CAPE), 0)) * out["strih06"]
    return out


# ---------------------------------------------------------------------------


def latest_complete_run(min_age_min: int = 10) -> str | None:
    runs: dict[str, dict[str, datetime]] = {}
    for cyc in ("00", "06", "12", "18"):
        status, body = http(f"{BASE}/{cyc}/")
        if status != 200:
            continue
        for m in re.finditer(
            r'href="ALADLAMB4opendata_(\d{10})_([A-Z0-9_]+)\.grb\.bz2">[^<]*</a>\s+(\d{2}-\w{3}-\d{4} \d{2}:\d{2})',
            body.decode("utf-8", "replace"),
        ):
            run, field, stamp = m.groups()
            if field in FIELDS:
                runs.setdefault(run, {})[field] = datetime.strptime(stamp, "%d-%b-%Y %H:%M")
    now_local = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(hours=1)
    for run in sorted(runs, reverse=True):
        files = runs[run]
        if len(files) == len(FIELDS) and now_local - max(files.values()) > timedelta(minutes=min_age_min):
            return run
    return None


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", help="len uložiť PNG do priečinka, nenahrávať")
    ap.add_argument("--run", help="vynútiť beh YYYYMMDDHH")
    ap.add_argument("--hours", type=int, help="max. hodina predpovede (test)")
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()

    storage = None
    if not args.out:
        token = os.environ.get("ALADIN_UPLOAD_TOKEN")
        if not token:
            print("Chýba ALADIN_UPLOAD_TOKEN.", file=sys.stderr)
            return 1
        storage = Storage(os.environ.get("ALADIN_SITE") or "https://swsko.sk", token)
        storage.ensure_bucket()

    run = args.run or latest_complete_run()
    if not run:
        print("Žiadny úplný beh ALADIN.")
        return 0
    old = storage.get_manifest(MANIFEST) if storage else None
    if old and old.get("run_id") == run and not args.force:
        print(f"Beh {run} je už spracovaný.")
        return 0

    print(f"Spracúvam ALADIN výškové polia {run} ({len(FIELDS)} súborov)", flush=True)
    t0 = time.time()
    data: dict[str, dict[int, np.ndarray]] = {}
    geo: dict = {}
    with ProcessPoolExecutor(max_workers=os.cpu_count() or 2) as ex:
        for field, g, frames in ex.map(fetch, FIELDS, [run] * len(FIELDS), [args.hours] * len(FIELDS)):
            data[field] = frames
            geo = geo or g
    print(f"Stiahnuté za {time.time() - t0:.0f} s", flush=True)

    sampler = Sampler(geo, BOUNDS, OUT_WIDTH)
    hs = to_gpm(next(iter(data["SURFGEOPOTENTIEL"].values())).astype(np.float32))
    rot = grid_rotation(geo, sampler, hs.shape) if geo.get("uv_grid") else None
    hours = sorted(set.intersection(*(set(v) for k, v in data.items() if k not in ("SURFGEOPOTENTIEL", CAPE))))
    results: dict[str, dict[int, bytes]] = {}
    for fh in hours:
        for layer, field in compute_hour(fh, data, hs, rot).items():
            results.setdefault(layer, {})[fh] = to_png(sampler.bilinear(field), layer)
    print(f"Spočítané {len(hours)} hodín za {time.time() - t0:.0f} s", flush=True)

    run_time = datetime.strptime(run, "%Y%m%d%H").replace(tzinfo=timezone.utc)
    prefix = f"{PREFIX}/runs/{run}"
    files = {f"{prefix}/{layer}/{fh:03d}.png": png for layer, fr in results.items() for fh, png in fr.items()}
    manifest = {
        "run_id": run,
        "run": run_time.isoformat().replace("+00:00", "Z"),
        "generated": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
        "bounds": [[BOUNDS[2], BOUNDS[0]], [BOUNDS[3], BOUNDS[1]]],
        "path": prefix,
        "layers": {
            layer: {
                "label": spec["label"],
                "unit": spec["unit"],
                "kind": "classes",
                "hours": sorted(results.get(layer, {})),
                "legend": [{"v": it[0], "c": it[1], **({"t": it[2]} if len(it) > 2 else {})} for it in spec["legend"]],
                **{k: spec[k] for k in ("style", "range", "note") if k in spec},
            }
            for layer, spec in LAYERS.items()
            if results.get(layer)
        },
    }
    print(f"{len(files)} obrázkov, {sum(map(len, files.values())) / 1e6:.1f} MB", flush=True)

    if args.out:
        for path, blob in files.items():
            dst = os.path.join(args.out, path)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            with open(dst, "wb") as f:
                f.write(blob)
        os.makedirs(os.path.join(args.out, PREFIX), exist_ok=True)
        with open(os.path.join(args.out, MANIFEST), "w", encoding="utf-8") as f:
            json.dump(manifest, f, ensure_ascii=False, indent=1)
        return 0

    assert storage
    with ThreadPoolExecutor(max_workers=8) as ex:
        list(ex.map(lambda kv: storage.put(kv[0], kv[1]), files.items()))
    storage.put(MANIFEST, json.dumps(manifest, ensure_ascii=False).encode())
    print("Nahraté.", flush=True)
    if old and old.get("path") and old.get("path") != prefix:
        stale = [f"{old['path']}/{layer}/{fh:03d}.png" for layer, l in old.get("layers", {}).items() for fh in l["hours"]]
        storage.delete(stale)
        print(f"Zmazaný starý beh {old.get('run_id')} ({len(stale)} súborov).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
