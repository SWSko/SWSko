"""
ICON-EU – ďalšie vrstvy len pre admin (/admin/model-icon-eu). Ukladajú sa do toho istého
manifestu icon-eu/latest.json ako verejné vrstvy; verejná stránka ich nezobrazí, lebo
berie len svoj zoznam vrstiev (ICON_EU_LAYERS).

Kumulované polia (zrážky od začiatku behu) sa odčítajú od predošlého kroku, priemerované
od začiatku behu (žiarenie) sa prepočítajú na priemer kroku: (A_n·n − A_m·m) / (n − m).
"""

from __future__ import annotations

import numpy as np

import process as aladin  # scripts/aladin/process.py (pridá dwd.py)
import upper  # scripts/aladin/upper.py – stupnica teploty 2 m

RAIN = aladin.RAIN
CLOUD = aladin.LAYERS["oblacnost"]["legend"]


def _ir_legend() -> list[tuple]:
    """Jasová teplota IR: najstudenšie vrcholy búrok farebne, potom od bielej (studené) po tmavosivú (teplý povrch)."""
    items: list[tuple] = [(-999, "#e64980"), (-70, "#9c36b5")]
    vals = list(range(-60, 30, 5))
    for i, v in enumerate(vals):
        g = int(255 - 215 * i / (len(vals) - 1))
        items.append((v, f"#{g:02x}{g:02x}{g:02x}"))
    return items


EXTRA_LAYERS: dict[str, dict] = {
    "vietor10": {
        "label": "Priemerný vietor 10 m (šípky = smer a rýchlosť v uzloch)",
        "unit": "km/h",
        "legend": [
            (5, "#e7f5ff"), (10, "#d0ebff"), (15, "#a5d8ff"), (20, "#74c0fc"), (30, "#63e6be"),
            (40, "#c0eb75"), (50, "#ffe066"), (60, "#ffa94d"), (75, "#ff6b6b"), (90, "#c2255c"),
            (110, "#9c36b5"),
        ],
        "vectors": True,
    },
    "pmsl": {
        "label": "Tlak prepočítaný na hladinu mora",
        "unit": "hPa",
        "alpha": 170,
        "legend": [(-999, "#4c6ef5")] + [(v, c) for v, c in zip(
            range(980, 1046, 5),
            ["#5c7cfa", "#748ffc", "#91a7ff", "#a5d8ff", "#99e9f2", "#96f2d7", "#b2f2bb", "#d8f5a2",
             "#ffec99", "#ffd8a8", "#ffc078", "#ffa8a8", "#fa5252", "#e03131"],
        )],
        "style": "bar",
        "range": [975, 1050],
        "tick": 10,
        "note": "izobary po 4 hPa, 1012 hPa zvýraznená",
        "isolines": 4,
        "bold": 1012,
    },
    "snowlmt": {
        "label": "Hranica sneženia",
        "unit": "m n. m.",
        "legend": [
            (0, "#e5dbff"), (200, "#d0bfff"), (400, "#b197fc"), (600, "#9775fa"), (800, "#845ef7"),
            (1000, "#7048e8"), (1200, "#5f3dc4"), (1500, "#4263eb"), (1800, "#1c7ed6"), (2100, "#1098ad"),
            (2500, "#0ca678"), (3000, "#37b24d"),
        ],
    },
    "hzerocl": {
        "label": "Nulová izoterma",
        "unit": "m n. m.",
        "legend": [
            (0, "#5f3dc4"), (250, "#7048e8"), (500, "#4263eb"), (750, "#1c7ed6"), (1000, "#339af0"),
            (1250, "#74c0fc"), (1500, "#96f2d7"), (2000, "#c0eb75"), (2500, "#ffe066"), (3000, "#ffa94d"),
            (3500, "#ff6b6b"), (4000, "#e03131"), (4500, "#a61e4d"),
        ],
        "isotherms": 250,
    },
    "t_g": {
        "label": "Teplota povrchu (cesty, poľadovica pri ≤ 0 °C)",
        "unit": "°C",
        "alpha": 200,
        "legend": upper.t2m_scale(-36, 48),  # rovnaká stupnica ako Teplota 2 m (izotermy)
        "style": "bar",
        "range": [-36, 48],
        "tick": 6,
        "note": "po 1 °C, izotermy po 2 °C, 0 °C zvýraznená",
        "isotherms": 2,
        "bold": 0,
    },
    "clcl": {"label": "Nízka oblačnosť (do ~2 km)", "unit": "%", "legend": CLOUD},
    "clcm": {"label": "Stredná oblačnosť (~2–7 km)", "unit": "%", "legend": CLOUD},
    "clch": {"label": "Vysoká oblačnosť (nad ~7 km)", "unit": "%", "legend": CLOUD},
    "ceiling": {
        "label": "Základňa oblačnosti (nad terénom, hmla a nízka oblačnosť)",
        "unit": "m",
        "legend": [
            (0, "#c2255c"), (100, "#e03131"), (200, "#fd7e14"), (300, "#fcc419"), (500, "#94d82d"),
            (1000, "#40c057"), (1500, "#15aabf"), (2000, "#339af0"), (3000, "#5c7cfa"), (5000, "#00000000"),
        ],
    },
    "lpi": {
        "label": "Potenciál bleskov LPI (max. za krok)",
        "unit": "J/kg",
        "legend": [
            (0.5, "#fff3bf"), (1, "#ffe066"), (2, "#fcc419"), (5, "#ff922b"), (10, "#f76707"),
            (20, "#e03131"), (40, "#c2255c"), (70, "#9c36b5"),
        ],
    },
    "htop_con": {
        "label": "Vrchol konvekčnej oblačnosti",
        "unit": "m n. m.",
        "legend": [
            (1000, "#e7f5ff"), (2000, "#a5d8ff"), (3000, "#74c0fc"), (4000, "#4dabf7"), (5000, "#94d82d"),
            (6000, "#ffe066"), (7000, "#ffa94d"), (8000, "#ff6b6b"), (9000, "#e03131"), (10000, "#c2255c"),
            (12000, "#9c36b5"),
        ],
    },
    "hbas_con": {
        "label": "Základňa konvekčnej oblačnosti",
        "unit": "m n. m.",
        "legend": [
            (0, "#c2255c"), (500, "#e03131"), (1000, "#fd7e14"), (1500, "#fcc419"), (2000, "#94d82d"),
            (2500, "#40c057"), (3000, "#15aabf"), (4000, "#339af0"), (5000, "#5c7cfa"),
        ],
    },
    "zrazky_con": {"label": "Konvekčné zrážky (prehánky, búrky) za hodinu", "unit": "mm", "legend": RAIN},
    "konv_podiel": {
        "label": "Podiel konvekčných zrážok (kde prší ≥ 0,1 mm/h)",
        "unit": "%",
        "legend": [
            (0, "#a5d8ff"), (20, "#74c0fc"), (40, "#94d82d"), (60, "#fcc419"), (80, "#fd7e14"),
            (95, "#e03131"),
        ],
    },
    "sat_ir": {
        "label": "Simulovaný satelit – infračervený kanál 10,8 µm",
        "unit": "°C",
        "alpha": 255,
        "legend": _ir_legend(),
        "style": "bar",
        "range": [-75, 30],
        "tick": 15,
        "note": "jasová teplota: biele = vysoké studené oblaky",
    },
    "sat_wv": {
        "label": "Simulovaný satelit – vodná para 6,2 µm",
        "unit": "°C",
        "alpha": 255,
        "legend": [
            (-999, "#ffffff"), (-60, "#e9ecef"), (-55, "#ced4da"), (-50, "#91a7ff"), (-45, "#5c7cfa"),
            (-40, "#364fc7"), (-35, "#1c2a6b"), (-30, "#3d2b1f"), (-25, "#7f5539"), (-20, "#b08968"),
        ],
        "style": "bar",
        "range": [-65, -15],
        "tick": 10,
        "note": "svetlé = vlhko vo výške, hnedé = suchý zostupujúci vzduch",
    },
    "ziarenie": {
        "label": "Globálne slnečné žiarenie (priemer za krok)",
        "unit": "W/m²",
        "legend": [
            (10, "#fff9db"), (50, "#fff3bf"), (100, "#ffec99"), (200, "#ffe066"), (300, "#ffd43b"),
            (400, "#fcc419"), (500, "#fab005"), (600, "#fd7e14"), (700, "#f76707"), (800, "#e8590c"),
            (900, "#d9480f"),
        ],
    },
    "tqv": {
        "label": "Zrážateľná voda (vodná para v stĺpci)",
        "unit": "mm",
        "legend": [
            (5, "#fff3bf"), (10, "#d8f5a2"), (15, "#96f2d7"), (20, "#66d9e8"), (25, "#4dabf7"),
            (30, "#4c6ef5"), (35, "#7950f2"), (40, "#be4bdb"), (45, "#e64980"), (50, "#c2255c"),
        ],
    },
    "prach_aod": {
        "label": "Saharský prach – optická hrúbka (ICON-ART)",
        "unit": "",
        "legend": [
            (0.05, "#fff4e6"), (0.1, "#ffe8cc"), (0.2, "#ffd8a8"), (0.3, "#ffc078"), (0.5, "#ffa94d"),
            (0.75, "#fd7e14"), (1, "#e8590c"), (1.5, "#c2255c"), (2, "#862e9c"),
        ],
    },
    "prach_stlpec": {
        "label": "Saharský prach – množstvo v stĺpci (ICON-ART)",
        "unit": "g/m²",
        "legend": [
            (0.05, "#fff4e6"), (0.1, "#ffe8cc"), (0.25, "#ffd8a8"), (0.5, "#ffc078"), (1, "#ffa94d"),
            (2, "#fd7e14"), (3, "#e8590c"), (5, "#c2255c"), (10, "#862e9c"),
        ],
    },
    "mh": {
        "label": "Výška zmiešanej vrstvy (rozptyl znečistenia)",
        "unit": "m",
        "legend": [
            (0, "#c2255c"), (200, "#e03131"), (400, "#fd7e14"), (600, "#fcc419"), (800, "#94d82d"),
            (1000, "#40c057"), (1500, "#15aabf"), (2000, "#339af0"), (3000, "#5c7cfa"),
        ],
    },
}

# úloha → polia ICON; vrstvy úlohy sú v EXTRA_LAYERS (tmax len body pre okresy)
EXTRA_JOBS: dict[str, list[str]] = {
    "vietor10": ["U_10M", "V_10M"],
    "pmsl": ["PMSL"],
    "snowlmt": ["SNOWLMT"],
    "hzerocl": ["HZEROCL"],
    "t_g": ["T_G"],
    "oblacnost3": ["CLCL", "CLCM", "CLCH"],
    "ceiling": ["CEILING"],
    "lpi": ["LPI_CON_MAX"],
    "konvekcia": ["HTOP_CON", "HBAS_CON"],
    "zrazky_con": ["RAIN_CON", "SNOW_CON", "TOT_PREC"],
    "sat": ["SYNMSG_BT_CL_IR10.8", "SYNMSG_BT_CL_WV6.2"],
    "ziarenie": ["ASWDIR_S", "ASWDIFD_S"],
    "tqv": ["TQV"],
    "mh": ["MH"],
    "tmax": ["TMAX_2M"],
    "prach": ["TAOD_DUST", "DUST_TOTAL_MC_VI"],
}
# body pre okresy: úloha → kľúč (maximum teploty za krok). TMIN_2M nepoužívame – v ICON-EU
# vychádza o ~1,5 °C nižšie ako najnižšia hodinová teplota aj v hodinových krokoch.
EXTRA_POINTS = {"tmax": "x", "snowlmt": "l"}  # l = hranica sneženia (m n. m., NaN = nie je)
DUST_JOBS = {"prach"}

for _k, _v in EXTRA_LAYERS.items():  # to_png z ALADIN číta legendu z process.LAYERS
    aladin.LAYERS.setdefault(_k, {**_v, "legend": [it[:2] for it in _v["legend"]]})


def step(job: str, fh: int, c: list[np.ndarray], state: dict) -> tuple[dict[str, np.ndarray], tuple | None, np.ndarray | None]:
    """Jeden krok úlohy → (vrstva → pole, (u, v) pre barby alebo None, hodnota pre body alebo None)."""
    out: dict[str, np.ndarray] = {}
    vec = None
    pt = None
    prev_fh = state.get("fh")
    if job == "vietor10":
        u, v = c
        out["vietor10"] = np.hypot(u, v) * 3.6
        vec = (u, v)
    elif job == "pmsl":
        out["pmsl"] = c[0] / 100
    elif job == "snowlmt":
        out["snowlmt"] = c[0]  # NaN = hranica nie je (všade sneh alebo všade dážď)
        pt = c[0]  # okresné mestá: druh zrážok na verejnej mape Zrážky
    elif job == "hzerocl":
        out["hzerocl"] = c[0]
    elif job == "t_g":
        out["t_g"] = c[0] - 273.15
    elif job == "oblacnost3":
        out["clcl"], out["clcm"], out["clch"] = c
    elif job == "ceiling":
        out["ceiling"] = c[0]
    elif job == "lpi":
        if fh > 0:
            out["lpi"] = np.nan_to_num(c[0])
    elif job == "konvekcia":
        top, base = c
        none = (top <= 0) | ~np.isfinite(top)  # −500 = žiadna konvekcia
        out["htop_con"] = np.where(none, np.nan, top)
        out["hbas_con"] = np.where(none | (base <= 0), np.nan, base)
    elif job == "zrazky_con":
        con = np.maximum(np.nan_to_num(c[0]) + np.nan_to_num(c[1]), 0)
        tot = np.maximum(np.nan_to_num(c[2]), 0)
        if prev_fh is not None:
            dt = fh - prev_fh
            dcon = np.maximum(con - state["con"], 0)
            dtot = np.maximum(tot - state["tot"], 0)
            out["zrazky_con"] = dcon / dt
            out["konv_podiel"] = np.where(dtot / dt >= 0.1, 100 * np.minimum(dcon / np.maximum(dtot, 1e-6), 1), np.nan)
        state["con"], state["tot"] = con, tot
    elif job == "sat":
        out["sat_ir"] = c[0] - 273.15
        out["sat_wv"] = c[1] - 273.15
    elif job == "ziarenie":
        acc = np.nan_to_num(c[0]) + np.nan_to_num(c[1])  # priemer od začiatku behu
        if prev_fh is not None and fh > 0:
            out["ziarenie"] = np.maximum((acc * fh - state["acc"] * prev_fh) / (fh - prev_fh), 0)
        state["acc"] = acc
    elif job == "tqv":
        out["tqv"] = c[0]
    elif job == "mh":
        out["mh"] = c[0]
    elif job == "prach":
        out["prach_aod"] = c[0]
        out["prach_stlpec"] = c[1] * 1000  # kg/m² → g/m²
    elif job == "tmax":
        if fh > 0:
            pt = c[0] - 273.15
    state["fh"] = fh
    return out, vec, pt


def isoline_png(values: np.ndarray, spec: dict) -> bytes:
    """Farebné pásy + izočiary po kroku `isolines` (hodnota `bold` hrubšia a biela)."""
    ok = np.isfinite(values)
    v = np.where(ok, values, 0)
    bounds = np.array([b for b, *_ in spec["legend"]], dtype=np.float32)
    idx = np.digitize(v, bounds).astype(np.uint8)
    band = np.floor(v / spec["isolines"])
    edge = np.zeros(v.shape, bool)
    edge[:, 1:] |= band[:, 1:] != band[:, :-1]
    edge[1:, :] |= band[1:, :] != band[:-1, :]
    bold = np.zeros(v.shape, bool)
    if "bold" in spec:
        hi = v >= spec["bold"]
        bold[:, 1:] |= hi[:, 1:] != hi[:, :-1]
        bold[1:, :] |= hi[1:, :] != hi[:-1, :]
        bold[:, :-1] |= bold[:, 1:].copy()
        bold[:-1, :] |= bold[1:, :].copy()
    line_i, bold_i = len(bounds) + 1, len(bounds) + 2
    idx[edge] = line_i
    idx[bold] = bold_i
    idx[~ok] = 0
    alpha = spec.get("alpha", 230)
    pal = [(0, 0, 0, 0)] + [aladin.hex_rgba(c, alpha) for _, c, *_ in spec["legend"]]
    pal += [(20, 20, 30, 170), (255, 255, 255, 235)]
    img = aladin.Image.fromarray(idx, mode="P")
    img.putpalette(b"".join(bytes(p) for p in pal), rawmode="RGBA")
    out = aladin.io.BytesIO()
    img.save(out, format="PNG", optimize=True)
    return out.getvalue()


def to_png(values: np.ndarray, layer: str) -> bytes:
    spec = EXTRA_LAYERS[layer]
    if spec.get("isotherms"):
        return aladin.isoline_png(values, spec)
    if spec.get("isolines"):
        return isoline_png(values, spec)
    return aladin.to_png(np.where(np.isfinite(values), values, -1e9), layer)


def vector_png(sampler, grid_u: np.ndarray, grid_v: np.ndarray, bounds: tuple, width: int = 150) -> bytes:
    """Zložky vetra (m/s, východ/sever) na riedkej mriežke v Mercatore: R,G = 128 + 2·hodnota (ako strih ALADIN)."""
    import upper  # scripts/aladin/upper.py – box()

    w, h = aladin.output_size(bounds, width)
    west, east, south, north = bounds
    lon = west + (np.arange(w) + 0.5) / w * (east - west)
    yN, yS = aladin.merc_y(north), aladin.merc_y(south)
    y = yN - (np.arange(h) + 0.5) / h * (yN - yS)
    lat = np.degrees(2 * np.arctan(np.exp(y)) - np.pi / 2)
    lon, lat = np.meshgrid(lon, lat)
    uu = sampler.points(upper.box(grid_u, 1), lat, lon)
    vv = sampler.points(upper.box(grid_v, 1), lat, lon)
    rgba = np.zeros((h, w, 4), np.uint8)
    rgba[..., 0] = np.clip(np.rint(np.nan_to_num(uu) * 2) + 128, 0, 255)
    rgba[..., 1] = np.clip(np.rint(np.nan_to_num(vv) * 2) + 128, 0, 255)
    rgba[..., 3] = np.where(np.isfinite(uu) & np.isfinite(vv), 255, 0)
    out = aladin.io.BytesIO()
    aladin.Image.fromarray(rgba, mode="RGBA").save(out, format="PNG", optimize=True)
    return out.getvalue()
