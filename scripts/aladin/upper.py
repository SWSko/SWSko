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
  t2m_iso, td2m  teplota a rosný bod 2 m po 1 °C s izočiarami po 2 °C
  gradient01/03/26  teplotný gradient 0–1, 0–3, 2–6 km nad terénom (°C/km)
  sbcape/mlcape/mucape + *cin  CAPE a CIN pre vzduch od povrchu, zmiešanú vrstvu 50 hPa
            a najnestabilnejšiu hladinu v spodných 300 hPa (virtuálna teplota, pseudoadiabata)
  dcape     downdraft CAPE: najnižšia θe v spodných 400 hPa, vlhkoadiabatický zostup k zemi
  ecape     entraining CAPE (MU) podľa Peters et al. 2023 (rovnaké konštanty ako balík ecape)
  mucape_strih  MUCAPE + vektor strihu 0–6 km (*_v.png: R,G = zložky po 0,5 m/s, mriežka ~7 km)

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
# celý profil pre CAPE/CIN, DCAPE, ECAPE a gradienty (po 200 hPa ≈ 12 km)
PROF_LEVELS = (1000, 950, 925, 850, 800, 700, 600, 500, 450, 400, 350, 300, 250, 200)
VEC_WIDTH = 300  # mriežka vektorov strihu (~0,09° ≈ 7 km)
# konvekčné parametre na každom CONV_STRIDE-tom bode (ALADIN 2 = 4,6 km; ICON-EU 1 – mriežka je hrubšia)
CONV_STRIDE = 2


def lvl(p: int, name: str) -> str:
    return f"P{p * 100 % 100000:05d}{name}"  # 1000 hPa → P00000…


FIELDS = sorted(
    {lvl(p, "GEOPOTENTI") for p in WIND_LEVELS}
    | {lvl(p, "WIND_U_COM") for p in WIND_LEVELS}
    | {lvl(p, "WIND_V_COM") for p in WIND_LEVELS}
    | {lvl(p, "TEMPERATUR") for p in TEMP_LEVELS}
    | {lvl(p, "HUMI_RELAT") for p in HUMI_LEVELS}
    | {lvl(p, n) for p in PROF_LEVELS for n in ("GEOPOTENTI", "TEMPERATUR", "HUMI_RELAT")}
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

# teplota a rosný bod 2 m: plynulá stupnica po 1 °C (kotviace farby, medzi nimi lineárne)
T2M_ANCHORS = [
    (-36, "#f4a6f4"), (-33, "#e060e0"), (-30, "#b434d0"), (-27, "#8a24c8"), (-24, "#6a2cc8"),
    (-21, "#4a3ad8"), (-18, "#2f4fe8"), (-15, "#1f6ff5"), (-12, "#2a8ff8"), (-9, "#4aaefa"),
    (-6, "#78cafc"), (-3, "#b2e2fd"), (0, "#eef8ff"),
    (0.01, "#147a32"), (3, "#2a9a3c"), (6, "#5cbc48"), (9, "#a4da5c"),
    (11, "#fff7b0"), (14, "#ffe33c"), (17, "#ffc61e"), (20, "#ff9e1a"), (23, "#ff6a14"),
    (26, "#ee3a1a"), (29, "#c81c1c"), (32, "#931226"), (35, "#b62a7c"), (38, "#dc5cb4"),
    (41, "#f2a2d8"), (44, "#e6e6ea"), (48, "#a8a8b2"),
]


def anchor_color(t: float) -> str:
    a = T2M_ANCHORS
    if t <= a[0][0]:
        return a[0][1]
    for (t0, c0), (t1, c1) in zip(a, a[1:]):
        if t <= t1:
            w = (t - t0) / (t1 - t0)
            x0 = [int(c0[i : i + 2], 16) for i in (1, 3, 5)]
            x1 = [int(c1[i : i + 2], 16) for i in (1, 3, 5)]
            return "#%02x%02x%02x" % tuple(round(p + (q - p) * w) for p, q in zip(x0, x1))
    return a[-1][1]


def t2m_scale(lo: int, hi: int) -> list[tuple]:
    """Pásy po 1 °C s farbou stredu pásu – bez striedania tmavší/svetlejší."""
    return [(-99 if t == lo else t, anchor_color(t + 0.5)) for t in range(lo, hi)]


CAPE_LEGEND = [
    (100, "#a5d8ff"), (250, "#74c0fc"), (500, "#63e6be"), (750, "#c0eb75"), (1000, "#ffe066"),
    (1500, "#ffa94d"), (2000, "#ff6b6b"), (2500, "#e03131"), (3000, "#c2255c"), (4000, "#9c36b5"),
]
CIN_LEGEND = [
    (-9999, "#5f3dc4"), (-250, "#9c36b5"), (-150, "#e64980"), (-100, "#ff922b"), (-50, "#ffd43b"),
    (-25, "#fff3bf"), (-10, "#00000000", "> −10"),
]
LAPSE_LEGEND = [
    (-99, "#1864ab", "< 0 (inverzia)"), (0, "#4dabf7"), (4, "#96f2d7"), (5.5, "#c0eb75", "≥ 5,5"),
    (6.5, "#ffe066", "≥ 6,5"), (7, "#ffa94d"), (7.5, "#ff6b6b", "≥ 7,5"), (8, "#e03131"),
    (8.5, "#c2255c", "≥ 8,5"), (9.5, "#862e9c", "≥ 9,5 (suchoadiabatický)"),
]
SHEAR = [
    (5, "#d0ebff"), (10, "#74c0fc"), (15, "#63e6be"), (20, "#c0eb75"), (25, "#ffe066"),
    (30, "#ffa94d"), (35, "#ff6b6b"), (40, "#e03131"), (50, "#c2255c"), (60, "#9c36b5"),
]
# labilita: záporné = labilné; ≥ 4 tmavomodrá (stabilné)
INSTAB = [
    (-99, "#5f3dc4"), (-8, "#9c36b5"), (-6, "#c2255c"), (-4, "#e03131"), (-2, "#ff922b"),
    (0, "#ffd43b"), (2, "#c0eb75", "2 až 4 (stabilné)"), (4, "#1c3d8f", "≥ 4 (stabilné)"),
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
    "t2m_iso": {
        "label": "Teplota 2 m",
        "unit": "°C",
        "alpha": 200,
        "legend": t2m_scale(-36, 48),
        "style": "bar",
        "range": [-36, 48],
        "tick": 6,
        "note": "po 1 °C, izotermy po 2 °C, 0 °C zvýraznená",
        "isotherms": 2,
    },
    "td2m": {
        "label": "Rosný bod 2 m",
        "unit": "°C",
        "alpha": 200,
        "legend": t2m_scale(-36, 36),
        "style": "bar",
        "range": [-36, 36],
        "tick": 6,
        "note": "po 1 °C, izočiary po 2 °C, 0 °C zvýraznená",
        "isotherms": 2,
    },
    "gradient01": {"label": "Teplotný gradient 0–1 km", "unit": "°C/km", "alpha": 190, "legend": LAPSE_LEGEND},
    "gradient03": {"label": "Teplotný gradient 0–3 km", "unit": "°C/km", "alpha": 190, "legend": LAPSE_LEGEND},
    "gradient26": {"label": "Teplotný gradient 2–6 km", "unit": "°C/km", "alpha": 190, "legend": LAPSE_LEGEND},
    "sbcape": {"label": "SBCAPE (vzduch od povrchu)", "unit": "J/kg", "legend": CAPE_LEGEND},
    "sbcin": {"label": "SBCIN (kde SBCAPE ≥ 50)", "unit": "J/kg", "alpha": 200, "legend": CIN_LEGEND},
    "mlcape": {"label": "MLCAPE (zmiešaná vrstva 50 hPa)", "unit": "J/kg", "legend": CAPE_LEGEND},
    "mlcin": {"label": "MLCIN (kde MLCAPE ≥ 50)", "unit": "J/kg", "alpha": 200, "legend": CIN_LEGEND},
    "mucape": {"label": "MUCAPE (najnestabilnejšia hladina)", "unit": "J/kg", "legend": CAPE_LEGEND},
    "mucin": {"label": "MUCIN (kde MUCAPE ≥ 50)", "unit": "J/kg", "alpha": 200, "legend": CIN_LEGEND},
    "ecape": {"label": "ECAPE (entraining, MU)", "unit": "J/kg", "legend": CAPE_LEGEND},
    "dcape": {
        "label": "DCAPE (downdraft CAPE)",
        "unit": "J/kg",
        "legend": [
            (200, "#d0ebff"), (400, "#74c0fc"), (600, "#ffe066"), (800, "#ffa94d"),
            (1000, "#e03131", "1000 (silné prepady)"), (1200, "#c2255c"), (1500, "#9c36b5"),
        ],
    },
    "mucape_strih": {
        "label": "MUCAPE + strih 0–6 km (barby v uzloch)",
        "unit": "J/kg",
        "legend": CAPE_LEGEND,
        "vectors": True,
    },
    "vietor10": {
        "label": "Prízemný vietor 10 m (barby = smer a rýchlosť v uzloch)",
        "unit": "km/h",
        "legend": [
            (5, "#e7f5ff"), (10, "#d0ebff"), (15, "#a5d8ff"), (20, "#74c0fc"), (30, "#63e6be"),
            (40, "#c0eb75"), (50, "#ffe066"), (60, "#ffa94d"), (75, "#ff6b6b"), (90, "#c2255c"),
            (110, "#9c36b5"),
        ],
        "vectors": True,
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


ISO_SCALE = 2  # izotermy v dvojnásobnom rozlíšení → na mape polovičná hrúbka čiar
ISO_LABEL_GAP = 240  # px (v ISO_SCALE) medzi popismi izoterm


def _upscale(values: np.ndarray, k: int) -> tuple[np.ndarray, np.ndarray]:
    ok = np.isfinite(values)
    h, w = values.shape
    img = process.Image.fromarray(np.where(ok, values, 0).astype(np.float32), mode="F")
    v = np.asarray(img.resize((w * k, h * k), process.Image.BILINEAR), dtype=np.float32)
    m = process.Image.fromarray(ok.astype(np.uint8) * 255).resize((w * k, h * k), process.Image.NEAREST)
    return v, np.asarray(m) > 0


def _font(size: int):
    from PIL import ImageFont

    for path in ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "C:/Windows/Fonts/arialbd.ttf"):
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            pass
    try:
        return ImageFont.load_default(size)
    except TypeError:  # Pillow < 10.1
        return ImageFont.load_default()


def label_isolines(img, v: np.ndarray, lines: np.ndarray, step: float) -> None:
    """Hodnoty izoterm (napr. −4, 0, 6) na čiarach, najviac jeden popis v štvorci ISO_LABEL_GAP."""
    from PIL import ImageDraw

    ys, xs = np.nonzero(lines)
    h, w = lines.shape
    margin = 24
    keep = (ys > margin) & (ys < h - margin) & (xs > 2 * margin) & (xs < w - 2 * margin)
    ys, xs = ys[keep], xs[keep]
    if not len(ys):
        return
    g = ISO_LABEL_GAP
    # štvorce posunuté v každom druhom riadku – popisy nie sú v pravidelnej mriežke
    row = ys // g
    cell = row * (w // g + 2) + (xs + (row % 2) * g // 2) // g
    cy, cx = row * g + g / 2, ((xs + (row % 2) * g // 2) // g) * g + g / 2 - (row % 2) * g // 2
    dist = (ys - cy) ** 2 + (xs - cx) ** 2
    order = np.lexsort((dist, cell))
    first = order[np.r_[True, cell[order][1:] != cell[order][:-1]]]
    draw = ImageDraw.Draw(img)
    font = _font(11 * ISO_SCALE)
    for y, x in zip(ys[first], xs[first]):
        val = int(round(float(v[y, x]) / step) * step)
        text = str(val).replace("-", "−")
        draw.text((int(x), int(y)), text, font=font, anchor="mm", fill=(15, 20, 35, 255),
                  stroke_width=2, stroke_fill=(255, 255, 255, 220))


def isotherm_png(values: np.ndarray, spec: dict) -> bytes:
    """Farebné pásy + tenké izotermy s popisom hodnôt (0 °C biela) v dvojnásobnom rozlíšení."""
    v, ok = _upscale(values, ISO_SCALE)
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
    edge &= ok
    zero &= ok
    line_i, zero_i = len(bounds) + 1, len(bounds) + 2
    idx[edge] = line_i
    idx[zero] = zero_i
    idx[~ok] = 0
    alpha = spec.get("alpha", 230)
    pal = [(0, 0, 0, 0)] + [hex_rgba(c, alpha) for _, c, *_ in spec["legend"]] + [(20, 20, 30, 120), (255, 255, 255, 235)]
    img = process.Image.fromarray(idx, mode="P")
    img.putpalette(b"".join(bytes(p) for p in pal), rawmode="RGBA")
    img = img.convert("RGBA")
    label_isolines(img, v, edge | zero, step)
    img = img.quantize(colors=256, method=process.Image.Quantize.FASTOCTREE)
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
            out[fh] = sampler.crop(v).astype(np.float32)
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


# --- profil, CAPE/CIN, DCAPE, ECAPE (vektorovo na celej mriežke) ---
G_CP = G / CP


def ws_of(t: np.ndarray, p: np.ndarray) -> np.ndarray:
    """Nasýtený zmiešavací pomer (kg/kg)."""
    e = np.minimum(e_sat(t), p * 0.5)
    return EPS * e / (p - e)


def tv_of(t: np.ndarray, w: np.ndarray) -> np.ndarray:
    return t * (1 + 0.608 * w)


def moist(t: np.ndarray, p_from: np.ndarray, p_to: np.ndarray, n: int) -> np.ndarray:
    """Teplota po pseudoadiabate z p_from do p_to (oba smery; kde sa rovnajú, nemení sa)."""
    dp = (p_to - p_from) / n
    p = p_from

    def slope(t, p):
        ws = ws_of(t, p)
        return (RD * t + LV * ws) / (p * (CP + LV * LV * ws * EPS / (RD * t * t)))

    for _ in range(n):
        k1 = slope(t, p)
        k2 = slope(t + k1 * dp, p + dp)
        t = t + (k1 + k2) / 2 * dp
        p = p + dp
    return t


def lcl(p0, t0, td0):
    td0 = np.minimum(td0, t0 - 0.01)
    t_l = 1 / (1 / (td0 - 56) + np.log(t0 / td0) / 800) + 56  # Bolton
    return t_l, p0 * (t_l / t0) ** (1 / KAPPA)


def theta_e(p, t, td):
    """Ekvivalentná potenciálna teplota (Bolton 1980), K."""
    r = mixing(np.minimum(td, t), p) * 1000
    t_l, _ = lcl(p, t, td)
    return t * (1000 / p) ** (0.2854 * (1 - 0.28e-3 * r)) * np.exp((3.376 / t_l - 0.00254) * r * (1 + 0.81e-3 * r))


def build_profile(ps, hs, t2k, td2k, levels):
    """
    Profil od povrchu nahor: index 0 = povrch (ps, T2, Td2, výška terénu + 2 m), potom hladiny.
    Hladiny pod terénom nahradí povrch (vrstva nulovej hrúbky). levels: [(p, z, T K, Td K)].
    """
    P, Z, T, D = [ps], [hs + 2], [t2k], [np.minimum(td2k, t2k)]
    for p, z, t, td in levels:
        under = p >= ps
        P.append(np.where(under, ps, np.float32(p)))
        Z.append(np.where(under, hs + 2, z))
        T.append(np.where(under, t2k, t))
        D.append(np.where(under, D[0], np.minimum(td, t)))
    return np.stack(P), np.stack(Z), np.stack(T), np.stack(D)


def parcel(p0, t0, td0, P, Z, T, D) -> dict[str, np.ndarray]:
    """
    CAPE, CIN (záporná plocha pod LFC), výšky LFC a EL (m n. m.) pre vzduch z (p0, t0, td0).
    Vztlak z virtuálnej teploty; hladiny pod štartom majú nulový vztlak a nulovú hrúbku.
    """
    t_l, p_l = lcl(p0, t0, td0)
    w0 = mixing(np.minimum(td0, t0), p0)
    tm, pc = t_l, p_l
    lnp, b = [], []
    for k in range(P.shape[0]):
        p = np.minimum(P[k], p0)
        dry = tv_of(t0 * (p / p0) ** KAPPA, w0)
        tgt = np.minimum(p, pc)
        tm = moist(tm, pc, tgt, 4)
        pc = tgt
        tvp = np.where(p >= p_l, dry, tv_of(tm, ws_of(tm, p)))
        tve = tv_of(T[k], mixing(D[k], P[k]))
        b.append(np.where(P[k] >= p0, 0.0, tvp - tve).astype(np.float32))
        lnp.append(np.log(p))
    # CAPE = všetka kladná plocha; LFC, EL a CIN (záporná plocha pod LFC) z najväčšieho
    # súvislého kladného úseku – tenká kladná vrstva pri zemi tak neschová inverziu nad ňou
    shape = p0.shape
    nan = np.full(shape, np.nan, np.float32)
    zero = np.zeros(shape, np.float32)
    cape, neg_sum = zero.copy(), zero.copy()
    seg, seg_lfc, seg_cin = zero.copy(), nan.copy(), zero.copy()
    best, lfc, el, cin = zero.copy(), nan.copy(), nan.copy(), zero.copy()
    for k in range(len(b) - 1):
        b1, b2, d = b[k], b[k + 1], lnp[k] - lnp[k + 1]
        z1, z2 = Z[k], Z[k + 1]
        tot = (b1 + b2) / 2 * d
        cross = (b1 > 0) != (b2 > 0)
        f = np.where(cross, b1 / np.where(b1 == b2, 1, b1 - b2), 0)  # podiel vrstvy po prechod nulou
        pos = np.where(
            (b1 > 0) & (b2 > 0), tot,
            np.where(cross, np.where(b1 > 0, b1 * f, b2 * (1 - f)) / 2 * d, 0),
        )
        neg = tot - pos
        zc = z1 + (z2 - z1) * f
        # začiatok úseku: prechod záporný → kladný, alebo kladný hneď od štartu
        start = (pos > 0) & ((b1 <= 0) | (seg == 0))
        seg_lfc = np.where(start, np.where(b1 > 0, z1, zc), seg_lfc)
        seg_cin = np.where(start, neg_sum + np.where(b1 > 0, 0, neg), seg_cin)
        seg = np.where(start, pos, seg + pos)
        neg_sum += neg
        cape += pos
        # koniec úseku (kladný → záporný alebo posledná vrstva): porovnať s najväčším
        end = (seg > 0) & ((b2 <= 0) | (k == len(b) - 2))
        better = end & (seg > best)
        best = np.where(better, seg, best)
        lfc = np.where(better, seg_lfc, lfc)
        el = np.where(better, np.where(b2 > 0, z2, zc), el)
        cin = np.where(better, seg_cin, cin)
        seg = np.where(end, 0, seg)
    return {"cape": cape * RD, "cin": cin * RD, "lfc": lfc, "el": el}


def most_unstable(ps, P, T, D):
    """Štart s najvyššou θe medzi povrchom a hladinami do 300 hPa nad povrchom."""
    te = theta_e(P, T, D)
    te = np.where((P > ps - 300) & ((P < ps) | (np.arange(P.shape[0])[:, None, None] == 0)), te, -1)
    k = np.argmax(te, axis=0)[None]
    pick = lambda a: np.take_along_axis(a, k, 0)[0]  # noqa: E731
    return pick(P), pick(T), pick(D)


def dcape(ps, P, T, D):
    """Najnižšia θe v spodných 400 hPa → mokrý teplomer → vlhkoadiabaticky k zemi; súčet zápor. vztlaku."""
    te = theta_e(P, T, D)
    idx = np.arange(P.shape[0])[:, None, None]
    te = np.where((P >= ps - 400) & (P < ps - 25) & (idx > 0), te, 1e9)
    k = np.argmin(te, axis=0)[None]
    pick = lambda a: np.take_along_axis(a, k, 0)[0]  # noqa: E731
    p0, t0, td0 = pick(P), pick(T), pick(D)
    t_l, p_l = lcl(p0, t0, td0)
    tw = moist(t_l, p_l, p0, 8)  # teplota mokrého teplomera na štarte
    out = np.zeros(ps.shape, np.float32)
    tm, pc = tw, p0
    prev_d, prev_l = None, None
    for kk in range(P.shape[0] - 1, -1, -1):
        p = np.maximum(P[kk], p0)
        tm = moist(tm, pc, p, 4)
        pc = p
        dlt = tv_of(T[kk], mixing(D[kk], P[kk])) - tv_of(tm, ws_of(tm, p))
        dlt = np.where(P[kk] >= p0, dlt, 0)
        lp = np.log(p)
        if prev_d is not None:
            out += (dlt + prev_d) / 2 * (lp - prev_l)
        prev_d, prev_l = dlt, lp
    return np.maximum(out * RD, 0)


def interp_z(h, Z, V):
    """Hodnota profilu V vo výške h (m n. m.), lineárne medzi hladinami."""
    out = np.full(h.shape, np.nan, np.float32)
    for k in range(Z.shape[0] - 1):
        za, zb = Z[k], Z[k + 1]
        m = (za <= h) & (h <= zb) & (zb > za)
        w = (h - za) / np.where(zb - za == 0, 1, zb - za)
        out = np.where(m & np.isnan(out), V[k] + (V[k + 1] - V[k]) * w, out)
    return out


def ecape(cape, lfc, el, hs, P, Z, T, D, prof_wind):
    """
    Entraining CAPE (Peters et al. 2023, rovnica 55; konštanty ako balík `ecape`):
    NCAPE z MSE profilu medzi LFC a EL, V_SR = priemerný vietor 0–1 km voči pohybu
    pravej supercely (Bunkers), ψ podľa výšky EL nad terénom.
    """
    w = mixing(D, P)
    mse = CP * T + G * Z + LV * w
    mse_s = CP * T + G * Z + LV * ws_of(T, P)
    # priemer MSE od povrchu po danú výšku (vážený výškou)
    cum = np.zeros_like(hs)
    bar = [mse[0]]
    for k in range(1, P.shape[0]):
        cum = cum + (mse[k] + mse[k - 1]) / 2 * (Z[k] - Z[k - 1])
        dz = Z[k] - Z[0]
        bar.append(np.where(dz > 1, cum / np.maximum(dz, 1), mse[0]))
    arg = [-(G / (CP * T[k])) * (bar[k] - mse_s[k]) for k in range(P.shape[0])]
    ncape = np.zeros_like(hs)
    lo, hi = np.nan_to_num(lfc, nan=0), np.nan_to_num(el, nan=0)
    for k in range(P.shape[0] - 1):
        a, b_ = np.maximum(Z[k], lo), np.minimum(Z[k + 1], hi)
        ncape += np.where(b_ > a, (arg[k] + arg[k + 1]) / 2 * (b_ - a), 0)

    zs, us, vs = prof_wind

    def mean_wind(km_list):
        su_, sv_, n = 0, 0, 0
        for km in km_list:
            u, v = wind_at(hs + km, zs, us, vs)
            ok = np.isfinite(u)
            su_, sv_, n = su_ + np.where(ok, u, 0), sv_ + np.where(ok, v, 0), n + ok
        n = np.maximum(n, 1)
        return su_ / n, sv_ / n

    um, vm = mean_wind([500.0 * i for i in range(13)])
    ub, vb = mean_wind([0.0, 250.0, 500.0])
    ut, vt = mean_wind([5500.0, 5750.0, 6000.0])
    su, sv = ut - ub, vt - vb
    sm = np.maximum(np.hypot(su, sv), 0.1)
    ur, vr = um + 7.5 * sv / sm, vm - 7.5 * su / sm
    sr, n = 0, 0
    for km in (0.0, 250.0, 500.0, 750.0, 1000.0):
        u, v = wind_at(hs + km, zs, us, vs)
        d = np.hypot(u - ur, v - vr)
        ok = np.isfinite(d)
        sr, n = sr + np.where(ok, d, 0), n + ok
    vsr = np.maximum(sr / np.maximum(n, 1), 1.0)

    h_el = np.maximum(np.nan_to_num(el, nan=0) - hs, 500.0)
    psi = (0.18 * 0.8**2 * np.pi**2 * 120.0) / (4 * (1 / 3) * 1.6**2 * h_el)
    v2 = vsr**2
    a = 4 * psi / v2
    term_b = (-1 - psi - (2 * psi / v2) * ncape) / a
    term_c = np.sqrt(np.maximum((1 + psi + (2 * psi / v2) * ncape) ** 2 + 8 * (psi / v2) * (cape - psi * ncape), 0)) / a
    e = v2 / 2 + term_b + term_c
    return np.where(cape > 0, np.clip(e, 0, cape * 1.0 + v2 / 2), 0).astype(np.float32)


def up2(a: np.ndarray, shape: tuple[int, int]) -> np.ndarray:
    """Pole spočítané na každom druhom bode (a[::2, ::2]) → späť na plnú mriežku (bilineárne)."""
    def axis(n_full, n_half):
        x = np.arange(n_full) / 2
        i0 = np.minimum(np.floor(x).astype(int), n_half - 1)
        i1 = np.minimum(i0 + 1, n_half - 1)
        return i0, i1, (x - i0).astype(np.float32)

    j0, j1, wj = axis(shape[0], a.shape[0])
    i0, i1, wi = axis(shape[1], a.shape[1])
    top = a[j0][:, i0] * (1 - wi) + a[j0][:, i1] * wi
    bot = a[j1][:, i0] * (1 - wi) + a[j1][:, i1] * wi
    return (top * (1 - wj)[:, None] + bot * wj[:, None]).astype(np.float32)


def box(a: np.ndarray, r: int) -> np.ndarray:
    """Priemer v štvorci (2r+1)² – vyhladenie pred riedkou mriežkou vektorov."""
    a = np.nan_to_num(a)
    c = np.pad(a, r, mode="edge").cumsum(0).cumsum(1)
    c = np.pad(c, ((1, 0), (1, 0)))
    n = 2 * r + 1
    return (c[n:, n:] - c[:-n, n:] - c[n:, :-n] + c[:-n, :-n]) / (n * n)


def vector_png(sampler: Sampler, u: np.ndarray, v: np.ndarray) -> bytes:
    """Zložky vektora (m/s, východ/sever) na mriežke VEC_WIDTH v Mercatore: R,G = 128 + 2·hodnota."""
    w, h = process.output_size(BOUNDS, VEC_WIDTH)
    west, east, south, north = BOUNDS
    lon = west + (np.arange(w) + 0.5) / w * (east - west)
    yN, yS = process.merc_y(north), process.merc_y(south)
    y = yN - (np.arange(h) + 0.5) / h * (yN - yS)
    lat = np.degrees(2 * np.arctan(np.exp(y)) - np.pi / 2)
    lon, lat = np.meshgrid(lon, lat)
    uu = sampler.points(box(u, 2), lat, lon)
    vv = sampler.points(box(v, 2), lat, lon)
    ok = np.isfinite(uu) & np.isfinite(vv)
    rgba = np.zeros((h, w, 4), np.uint8)
    rgba[..., 0] = np.clip(np.rint(np.nan_to_num(uu) * 2) + 128, 0, 255)
    rgba[..., 1] = np.clip(np.rint(np.nan_to_num(vv) * 2) + 128, 0, 255)
    rgba[..., 3] = np.where(ok, 255, 0)
    out = process.io.BytesIO()
    process.Image.fromarray(rgba, mode="RGBA").save(out, format="PNG", optimize=True)
    return out.getvalue()


def compute_hour(fh: int, data: dict[str, dict[int, np.ndarray]], hs: np.ndarray, rot: np.ndarray | None) -> dict[str, np.ndarray]:
    get = lambda f: data[f][fh].astype(np.float32)  # noqa: E731
    t2 = get("CLSTEMPERATURE") - 273.15
    zw = [to_gpm(get(lvl(p, "GEOPOTENTI"))) for p in WIND_LEVELS]
    out: dict = {}  # T850 a geopotenciál 850 hPa už nekreslíme (admin ich nepoužíva)
    zt = [zw[WIND_LEVELS.index(p)] for p in TEMP_LEVELS]
    out["izoterma0"] = freezing_level(hs, t2, zt, [get(lvl(p, "TEMPERATUR")) - 273.15 for p in TEMP_LEVELS])

    # vietor 10 m (rýchlosť + smer odkiaľ fúka) → zložky v osiach mriežky ako vietor na hladinách
    spd, dr = get("CLSWIND_SPEED"), np.radians(get("CLSWIND_DIREC"))
    ue, ve = -spd * np.sin(dr), -spd * np.cos(dr)
    out["vietor10"] = spd * 3.6
    out["_vec_vietor10"] = (ue, ve)  # východ/sever – pre šípky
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

    # teplota a rosný bod 2 m
    out["t2m_iso"] = t2
    out["td2m"] = td2k - 273.15

    # profil od povrchu po 200 hPa
    P, Z, T, D = build_profile(
        ps, hs, t2k, td2k,
        [
            (p, to_gpm(get(lvl(p, "GEOPOTENTI"))), get(lvl(p, "TEMPERATUR")),
             dew_from_rh(get(lvl(p, "TEMPERATUR")), rh_percent(get(lvl(p, "HUMI_RELAT")))))
            for p in PROF_LEVELS
        ],
    )
    # teplotné gradienty (°C/km, kladné = teplota s výškou klesá)
    tz = {km: interp_z(hs + 2 + km * 1000, Z, T) for km in (1, 2, 3, 6)}
    out["gradient01"] = t2k - tz[1]
    out["gradient03"] = (t2k - tz[3]) / 3
    out["gradient26"] = (tz[2] - tz[6]) / 4

    # konvekčné parametre na každom druhom bode (4,6 km) – 4× rýchlejšie, potom späť na mriežku
    h2 = lambda a: a[..., ::CONV_STRIDE, ::CONV_STRIDE]  # noqa: E731
    P2, Z2, T2, D2, ps2, hs2 = h2(P), h2(Z), h2(T), h2(D), h2(ps), h2(hs)
    sb = parcel(ps2, h2(t2k), h2(np.minimum(td2k, t2k)), P2, Z2, T2, D2)
    ml = parcel(ps2, h2(ml_t), h2(ml_td), P2, Z2, T2, D2)
    mu_p, mu_t, mu_td = most_unstable(ps2, P2, T2, D2)
    mu = parcel(mu_p, mu_t, mu_td, P2, Z2, T2, D2)
    full = (lambda a: up2(a, hs.shape)) if CONV_STRIDE == 2 else (lambda a: np.asarray(a, np.float32))  # noqa: E731
    for name, r in (("sb", sb), ("ml", ml), ("mu", mu)):
        out[f"{name}cape"] = full(r["cape"])
        out[f"{name}cin"] = full(np.where(r["cape"] >= 50, r["cin"], np.nan))
    out["mucape_strih"] = out["mucape"]
    out["dcape"] = full(dcape(ps2, P2, T2, D2))
    wind2 = ([h2(a) for a in prof_z], [h2(a) for a in prof_u], [h2(a) for a in prof_v])
    out["ecape"] = full(ecape(mu["cape"], mu["lfc"], mu["el"], hs2, P2, Z2, T2, D2, wind2))

    # vektor strihu 0–6 km v smere východ/sever (pre barby)
    u6, v6 = wind_at(hs + 6000.0, prof_z, prof_u, prof_v)
    du, dv = u6 - u10, v6 - v10
    if rot is not None:
        du, dv = du * np.cos(rot) + dv * np.sin(rot), -du * np.sin(rot) + dv * np.cos(rot)
    out["_vec_mucape_strih"] = (du, dv)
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
    vectors: dict[str, dict[int, bytes]] = {}
    for fh in hours:
        th = time.time()
        res = compute_hour(fh, data, hs, rot)
        for key in [k for k in res if k.startswith("_vec_")]:
            vectors.setdefault(key[5:], {})[fh] = vector_png(sampler, *res.pop(key))
        for layer, field in res.items():
            results.setdefault(layer, {})[fh] = to_png(sampler.bilinear(field), layer)
        print(f"  +{fh} h za {time.time() - th:.0f} s", flush=True)
    print(f"Spočítané {len(hours)} hodín za {time.time() - t0:.0f} s", flush=True)

    run_time = datetime.strptime(run, "%Y%m%d%H").replace(tzinfo=timezone.utc)
    prefix = f"{PREFIX}/runs/{run}"
    files = {f"{prefix}/{layer}/{fh:03d}.png": png for layer, fr in results.items() for fh, png in fr.items()}
    files.update({f"{prefix}/{layer}/{fh:03d}_v.png": png for layer, fr in vectors.items() for fh, png in fr.items()})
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
                **{k: spec[k] for k in ("style", "range", "note", "tick", "vectors") if k in spec},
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
    vec = {p: b for p, b in files.items() if p.endswith("_v.png")}
    with ThreadPoolExecutor(max_workers=8) as ex:
        list(ex.map(lambda kv: storage.put(kv[0], kv[1]), [kv for kv in files.items() if kv[0] not in vec]))
        # barby sú doplnok: keď server vektory neprijme, mapa MUCAPE ostane bez nich
        try:
            list(ex.map(lambda kv: storage.put(kv[0], kv[1]), vec.items()))
        except RuntimeError as e:
            print(f"Vektory sa nenahrali ({e}); mapy bez barbov.", flush=True)
            for layer in vectors:
                if layer in manifest["layers"]:
                    manifest["layers"][layer]["vectors"] = False
    storage.put(MANIFEST, json.dumps(manifest, ensure_ascii=False).encode())
    print("Nahraté.", flush=True)
    if old and old.get("path") and old.get("path") != prefix:
        stale = [
            f"{old['path']}/{layer}/{fh:03d}{suffix}.png"
            for layer, l in old.get("layers", {}).items()
            for fh in l["hours"]
            for suffix in (("", "_v") if l.get("vectors") else ("",))
        ]
        storage.delete(stale)
        print(f"Zmazaný starý beh {old.get('run_id')} ({len(stale)} súborov).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
