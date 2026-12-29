"""
ALADIN 2,3 km (ČHMÚ open data) → PNG vrstvy nad Slovenskom → Supabase Storage.

Spúšťa GitHub Actions (.github/workflows/aladin.yml). Stiahne posledný úplný beh modelu,
rozbalí GRIB1 (vlastný dekodér, bez eccodes), prepočíta Lambertovu mriežku do Web Mercator
výrezu nad SK a pre každú vrstvu a hodinu uloží malý PNG s paletou. Nakoniec nahrá
manifest `latest.json`, ktorý číta stránka /model-aladin, a zmaže predchádzajúci beh.
Popri tom vypočíta denné hodnoty pre okresné mestá SK (`districts.json`) pre predpoveď po okresoch.

Lokálny test bez nahrávania:  python scripts/aladin/process.py --out tmp/aladin --hours 6
Premenné pre nahrávanie:     ALADIN_UPLOAD_TOKEN, voliteľne ALADIN_SITE (predvolene https://swsko.sk)
Dáta: ČHMÚ, https://opendata.chmi.cz (CC BY 4.0).
"""

from __future__ import annotations

import argparse
import bz2
import io
import json
import math
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from http.client import HTTPException

import numpy as np
from PIL import Image

BASE = "https://opendata.chmi.cz/meteorology/weather/nwp_aladin/Lambert_2.3km"
BUCKET = "aladin"
UA = {"User-Agent": "sws-aladin/1.0"}

# výrez mapy (Slovensko a okolité krajiny) a šírka obrázka v px; mapa na webe ďalej nepustí
WEST, EAST, SOUTH, NORTH = 12.0, 26.0, 45.6, 51.2
WIDTH = 1800
EARTH_R = 6367470.0  # GRIB1: guľová Zem

# ---------------------------------------------------------------------------
# palety: hranice tried a farby (RGBA); pod prvou hranicou je priehľadné
# ---------------------------------------------------------------------------

RAIN = [
    (0.1, "#a5d8ff"), (0.5, "#74c0fc"), (1, "#4dabf7"), (2, "#228be6"), (4, "#1971c2"),
    (6, "#2f9e44"), (10, "#94d82d"), (15, "#fcc419"), (20, "#fd7e14"), (30, "#e03131"),
    (50, "#c2255c"), (75, "#9c36b5"),
]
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


LAYERS: dict[str, dict] = {
    "zrazky": {"label": "Zrážky za hodinu", "unit": "mm", "legend": RAIN},
    "zrazky_sum": {
        "label": "Zrážky – súčet od začiatku behu",
        "unit": "mm",
        # stupnica 0,1–500 mm podľa máp úhrnu zrážok (kachelmannwetter)
        "legend": [
            (0.1, "#dddff2"), (1, "#b5d9fd"), (2, "#75bbff"), (3, "#339bfe"), (5, "#0583fe"), (7, "#006ad2"),
            (10, "#003781"), (15, "#138f1a"), (20, "#1bcf06"), (25, "#64ef05"), (30, "#fff42c"), (40, "#eadd02"),
            (50, "#f16000"), (60, "#ff8026"), (70, "#ffa76b"), (80, "#fa507a"), (90, "#f71e53"), (100, "#bd0100"),
            (125, "#870000"), (150, "#63007e"), (175, "#c301fe"), (200, "#de68fe"), (250, "#eba7fe"),
            (300, "#f9e7fd"), (400, "#d5d5d5"), (500, "#979797"),
        ],
    },
    "typ": {
        "label": "Typ zrážok",
        "unit": "",
        "kind": "categories",
        "legend": [
            (1, "#4dabf7", "dážď"),
            (2, "#a9e34b", "dážď so snehom"),
            (3, "#e599f7", "mokrý sneh"),
            (4, "#f8f9fa", "sneh"),
            (5, "#ff6b6b", "mrznúci dážď"),
            (6, "#ffd43b", "krúpky / ľad"),
        ],
    },
    "radar": {
        "label": "Simulovaný radar (max. intenzita)",
        "unit": "mm/h",
        "legend": [
            (0.1, "#a5d8ff"), (0.3, "#74c0fc"), (1, "#339af0"), (2, "#2f9e44"), (4, "#94d82d"),
            (8, "#fcc419"), (16, "#fd7e14"), (32, "#e03131"), (64, "#c2255c"), (100, "#be4bdb"),
        ],
    },
    "cape": {
        "label": "CAPE (energia pre búrky)",
        "unit": "J/kg",
        "legend": [
            (100, "#d3f9d8"), (250, "#8ce99a"), (500, "#ffe066"), (750, "#fcc419"), (1000, "#ff922b"),
            (1500, "#f76707"), (2000, "#e03131"), (2500, "#c2255c"), (3000, "#9c36b5"), (4000, "#5f3dc4"),
        ],
    },
    "naraz": {
        "label": "Nárazy vetra",
        "unit": "km/h",
        "legend": [
            (20, "#d0ebff"), (30, "#a5d8ff"), (40, "#74c0fc"), (50, "#63e6be"), (60, "#c0eb75"),
            (70, "#ffe066"), (80, "#ffa94d"), (90, "#ff6b6b"), (100, "#f03e3e"), (110, "#c2255c"),
            (120, "#9c36b5"), (140, "#5f3dc4"),
        ],
    },
    "t2m": {
        "label": "Teplota 2 m",
        "unit": "°C",
        "alpha": 200,
        # rovnaká stupnica ako admin vrstva t2m_iso (upper.py), len bez izoterm
        "legend": t2m_scale(-36, 48),
        "style": "bar",
        "range": [-36, 48],
        "tick": 6,
        "note": "po 1 °C",
    },
    "sneh_novy": {
        "label": "Nový sneh – súčet od začiatku behu",
        "unit": "cm",
        "legend": [
            (0.5, "#e7f5ff"), (1, "#d0ebff"), (2, "#a5d8ff"), (5, "#74c0fc"), (10, "#4dabf7"),
            (15, "#9775fa"), (20, "#845ef7"), (30, "#be4bdb"), (50, "#e64980"), (75, "#c2255c"),
        ],
    },
    "sneh": {
        "label": "Snehová pokrývka (odhad)",
        "unit": "cm",
        "legend": [
            (1, "#e7f5ff"), (5, "#d0ebff"), (10, "#a5d8ff"), (20, "#74c0fc"), (30, "#4dabf7"),
            (50, "#9775fa"), (75, "#845ef7"), (100, "#be4bdb"), (150, "#e64980"), (200, "#c2255c"),
        ],
    },
    "oblacnost": {
        "label": "Celková oblačnosť",
        "unit": "%",
        "legend": [
            (10, "#ffffff20"), (25, "#ffffff40"), (40, "#ffffff60"), (55, "#ffffff80"),
            (70, "#ffffffa0"), (85, "#ffffffc0"), (95, "#ffffffdc"),
        ],
    },
}

# admin: nárazy s izočiarami po 10 km/h (verejná vrstva „naraz“ ostáva bez čiar)
LAYERS["naraz_iso"] = {**LAYERS["naraz"], "isotherms": 10}

# kódy typu zrážok ALADIN → kategória legendy (200+ = konvektívne prehánky)
PTYPE = {1: 1, 11: 1, 201: 1, 7: 2, 207: 2, 6: 3, 206: 3, 5: 4, 205: 4, 3: 5, 12: 5, 193: 5, 8: 6, 213: 6}

# vrstva → (GRIB súbory, spôsob výpočtu)
JOBS = {
    "zrazky": ["SURFPREC_TOTAL"],  # aj zrazky_sum
    "typ": ["PRECIP_TYPE"],
    "radar": ["MAXSIM_REFLECTI"],
    "cape": ["SURFCAPE_POS_F00"],
    "naraz": ["CLSU_RAF_MOD_XFU", "CLSV_RAF_MOD_XFU"],
    "t2m": ["CLSTEMPERATURE"],
    "sneh_novy": ["SURFSNOWFALL"],
    "sneh": ["SURFRESERV_NEIGE"],
    "oblacnost": ["SURFNEBUL_TOTALE"],
}
FIELDS = sorted({f for fs in JOBS.values() for f in fs})


def hex_rgba(c: str, alpha: int = 230) -> tuple[int, int, int, int]:
    c = c.lstrip("#")
    return int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), int(c[6:8], 16) if len(c) == 8 else alpha


# ---------------------------------------------------------------------------
# GRIB1 – jednoduché balenie na mriežke (ALADIN ČHMÚ)
# ---------------------------------------------------------------------------


def _u(b: bytes) -> int:
    return int.from_bytes(b, "big")


def _s(v: int, bits: int) -> int:
    m = 1 << (bits - 1)
    return -(v & (m - 1)) if v & m else v


def _ibm(b: bytes) -> float:
    sign = -1.0 if b[0] & 0x80 else 1.0
    return sign * _u(b[1:4]) / 16777216.0 * 16.0 ** ((b[0] & 0x7F) - 64)


def _unpack(buf: bytes, nb: int, n: int) -> np.ndarray:
    a = np.frombuffer(buf, dtype=np.uint8)
    if nb == 8:
        return a[:n].astype(np.uint32)
    if nb == 16:
        return a[: 2 * n].view(">u2").astype(np.uint32)
    if nb == 24:
        t = a[: 3 * n].reshape(-1, 3).astype(np.uint32)
        return (t[:, 0] << 16) | (t[:, 1] << 8) | t[:, 2]
    if nb == 12:
        m = (n + 1) // 2
        t = a[: 3 * m].reshape(-1, 3).astype(np.uint32)
        o = np.empty(2 * m, np.uint32)
        o[0::2] = (t[:, 0] << 4) | (t[:, 1] >> 4)
        o[1::2] = ((t[:, 1] & 15) << 8) | t[:, 2]
        return o[:n]
    bits = np.unpackbits(a)[: n * nb].reshape(n, nb).astype(np.uint64)
    return (bits << np.arange(nb - 1, -1, -1, dtype=np.uint64)).sum(1).astype(np.uint32)


def decode(msg: bytes) -> tuple[int, dict, np.ndarray]:
    """Vráti (hodina predpovede, geometria, pole [ny, nx], riadok 0 = juh)."""
    pds = msg[8:]
    pl = _u(pds[0:3])
    if not pds[7] & 0x80:
        raise ValueError("GRIB bez GDS")
    if pds[7] & 0x40:
        raise ValueError("bitmapa nie je podporovaná")
    gds = pds[pl:]
    gl = _u(gds[0:3])
    if gds[5] != 3:
        raise ValueError(f"nečakaná mriežka {gds[5]}")
    nx, ny = _u(gds[6:8]), _u(gds[8:10])
    geo = {
        "nx": nx,
        "ny": ny,
        "la1": _s(_u(gds[10:13]), 24) / 1000,
        "lo1": _s(_u(gds[13:16]), 24) / 1000,
        "lov": _s(_u(gds[17:20]), 24) / 1000,
        "dx": _u(gds[20:23]),
        "dy": _u(gds[23:26]),
        "scan": gds[27],
        "latin1": _s(_u(gds[28:31]), 24) / 1000,
        "latin2": _s(_u(gds[31:34]), 24) / 1000,
        "uv_grid": bool(gds[16] & 0x08),  # vietor U/V vzhľadom na mriežku (nie sever)
        # referenčný čas (beh modelu) YYYYMMDDHH
        "ref": f"{(pds[24] - 1) * 100 + pds[12]:04d}{pds[13]:02d}{pds[14]:02d}{pds[15]:02d}",
    }
    bds = gds[gl:]
    if bds[3] & 0xF0:
        raise ValueError("nepodporované balenie BDS")
    e = _s(_u(bds[4:6]), 16)
    r = _ibm(bds[6:10])
    nb = bds[10]
    d = _s(_u(pds[26:28]), 16)
    fh = _u(pds[18:20]) if pds[20] == 10 else pds[18]
    if pds[17] != 1:
        raise ValueError("časová jednotka nie je hodina")
    if nb:
        v = (r + _unpack(bds[11:], nb, nx * ny).astype(np.float64) * 2.0**e) / 10.0**d
    else:
        v = np.full(nx * ny, r / 10.0**d)
    v = v.astype(np.float32).reshape(ny, nx)
    if not geo["scan"] & 0x40:  # riadky zo severu → otočiť na juh-prvý
        v = v[::-1]
    if geo["scan"] & 0x80:
        v = v[:, ::-1]
    return fh, geo, v


def download(url: str, tries: int = 6):
    """Číta súbor po častiach; prerušené spojenie nadviaže od posledného bajtu."""
    pos, total, etag, fails = 0, None, None, 0
    while True:
        start = pos
        headers = {**UA, "Range": f"bytes={pos}-"} if pos else UA
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=120) as res:
                tag = res.headers.get("ETag")
                if pos and tag != etag:
                    raise ValueError(f"súbor sa počas sťahovania zmenil: {url}")
                etag = tag
                skip = 0
                if res.status == 206:
                    if not res.headers.get("Content-Range", "").startswith(f"bytes {pos}-"):
                        raise ValueError(f"nečakaný Content-Range: {url}")
                else:  # celý súbor od začiatku – už prečítané bajty preskočiť
                    skip = pos
                    size = res.headers.get("Content-Length")
                    total = int(size) if size else None
                while chunk := res.read(1 << 20):
                    if skip:
                        cut = min(skip, len(chunk))
                        skip -= cut
                        chunk = chunk[cut:]
                    if chunk:
                        pos += len(chunk)
                        yield chunk
            # read() pri predčasnom konci spojenia nehlási chybu, preto kontrola dĺžky
            if total is None or pos >= total:
                return
            err: Exception = OSError(f"spojenie prerušené na {pos} z {total} B: {url}")
        except urllib.error.HTTPError as e:
            if e.code < 500:
                raise
            err = e
        except (OSError, HTTPException) as e:
            err = e
        fails = 1 if pos > start else fails + 1
        if fails >= tries:
            raise err
        print(f"  opakujem sťahovanie od {pos} B: {err}", file=sys.stderr, flush=True)
        time.sleep(3 * fails)


def grib_stream(url: str):
    """Číta .grb.bz2 priamo zo siete a vracia správy (fh, geo, pole)."""
    dec = bz2.BZ2Decompressor()
    buf = bytearray()
    for chunk in download(url):
        buf += dec.decompress(chunk)
        p = 0
        while p + 8 <= len(buf):
            if buf[p : p + 4] != b"GRIB":
                raise ValueError("poškodený GRIB")
            n = _u(buf[p + 4 : p + 7])
            if p + n > len(buf):
                break
            yield decode(bytes(buf[p : p + n]))
            p += n
        del buf[:p]
    if buf or not dec.eof:
        raise ValueError(f"neúplný GRIB: {url}")


# ---------------------------------------------------------------------------
# projekcia: Lambert (model) ↔ Web Mercator (výstupný obrázok)
# ---------------------------------------------------------------------------


def merc_y(lat: float | np.ndarray) -> float | np.ndarray:
    return np.log(np.tan(np.pi / 4 + np.radians(lat) / 2))


def output_size(bounds: tuple[float, float, float, float] | None = None, width: int | None = None) -> tuple[int, int]:
    """Rozmer výstupu v pixeloch; bounds = (west, east, south, north)."""
    west, east, south, north = bounds or (WEST, EAST, SOUTH, NORTH)
    w = width or WIDTH
    h = w * (merc_y(north) - merc_y(south)) / math.radians(east - west)
    return w, int(round(h))


class Sampler:
    """Pre každý pixel výstupu predpočíta polohu v mriežke modelu (bilineárne)."""

    def __init__(self, geo: dict, bounds: tuple[float, float, float, float] | None = None, width: int | None = None):
        west, east, south, north = bounds or (WEST, EAST, SOUTH, NORTH)
        w, h = output_size(bounds, width)
        lon = west + (np.arange(w) + 0.5) / w * (east - west)
        yN, yS = merc_y(north), merc_y(south)
        y = yN - (np.arange(h) + 0.5) / h * (yN - yS)
        lat = np.degrees(2 * np.arctan(np.exp(y)) - np.pi / 2)
        lon, lat = np.meshgrid(lon, lat)

        p1, p2 = math.radians(geo["latin1"]), math.radians(geo["latin2"])
        if abs(p1 - p2) < 1e-9:
            n = math.sin(p1)
        else:
            n = math.log(math.cos(p1) / math.cos(p2)) / math.log(
                math.tan(math.pi / 4 + p2 / 2) / math.tan(math.pi / 4 + p1 / 2)
            )
        f = math.cos(p1) * math.tan(math.pi / 4 + p1 / 2) ** n / n
        lam0 = math.radians(geo["lov"])

        def fwd(la, lo):
            lo = np.where(np.asarray(lo) > 180, np.asarray(lo) - 360, lo)
            r = EARTH_R * f / np.tan(np.pi / 4 + np.radians(la) / 2) ** n
            t = n * (np.radians(lo) - lam0)
            return r * np.sin(t), -r * np.cos(t)

        x0, y0 = fwd(geo["la1"], geo["lo1"])
        self._grid = lambda la, lo: ((fwd(la, lo)[0] - x0) / geo["dx"], (fwd(la, lo)[1] - y0) / geo["dy"])
        x, yy = fwd(lat, lon)
        fi = (x - x0) / geo["dx"]
        fj = (yy - y0) / geo["dy"]
        if fi.min() < 0 or fj.min() < 0 or fi.max() > geo["nx"] - 2 or fj.max() > geo["ny"] - 2:
            raise ValueError("výrez je mimo oblasti modelu")
        self.i0, self.j0 = int(fi.min()), int(fj.min())
        self.i1, self.j1 = int(fi.max()) + 2, int(fj.max()) + 2
        fi -= self.i0
        fj -= self.j0
        self.ii, self.jj = np.floor(fi).astype(np.int32), np.floor(fj).astype(np.int32)
        self.wx, self.wy = (fi - self.ii).astype(np.float32), (fj - self.jj).astype(np.float32)
        self.ni, self.nj = np.rint(fi).astype(np.int32), np.rint(fj).astype(np.int32)

    def crop(self, v: np.ndarray) -> np.ndarray:
        return np.ascontiguousarray(v[self.j0 : self.j1, self.i0 : self.i1])

    def bilinear(self, c: np.ndarray) -> np.ndarray:
        i, j, wx, wy = self.ii, self.jj, self.wx, self.wy
        a = c[j, i] * (1 - wx) + c[j, i + 1] * wx
        b = c[j + 1, i] * (1 - wx) + c[j + 1, i + 1] * wx
        return a * (1 - wy) + b * wy

    def nearest(self, c: np.ndarray) -> np.ndarray:
        return c[self.nj, self.ni]

    def points(self, c: np.ndarray, lat: np.ndarray, lon: np.ndarray, nearest: bool = False) -> np.ndarray:
        """Hodnoty orezaného poľa v bodoch (lat/lon) – okresné mestá."""
        fi, fj = self._grid(lat, lon)
        fi, fj = fi - self.i0, fj - self.j0
        if nearest:
            return c[np.rint(fj).astype(int), np.rint(fi).astype(int)]
        i, j = np.floor(fi).astype(int), np.floor(fj).astype(int)
        wx, wy = fi - i, fj - j
        a = c[j, i] * (1 - wx) + c[j, i + 1] * wx
        b = c[j + 1, i] * (1 - wx) + c[j + 1, i + 1] * wx
        return a * (1 - wy) + b * wy


# ---------------------------------------------------------------------------
# denné hodnoty pre okresné mestá
# ---------------------------------------------------------------------------

SEATS_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src", "lib", "sk-district-seats.json")
# veličiny v bodoch: job → kľúč
POINT_JOBS = {"t2m": "t", "zrazky": "p", "sneh_novy": "s", "naraz": "g", "cape": "c", "typ": "k", "oblacnost": "n"}
MIN_DAY_HOURS = 18  # deň bez dostatočného pokrytia (začiatok/koniec behu) sa vynechá


def load_seats() -> list[dict]:
    with open(SEATS_FILE, encoding="utf-8") as f:
        return json.load(f)


EVAL_STATIONS_FILE = os.path.join(os.path.dirname(SEATS_FILE), "forecast-eval-stations.json")


def load_eval_stations() -> list[dict]:
    """Stanice SHMÚ na vyhodnotenie predpovedí (admin) – ALADIN sa pre ne číta priamo v bode stanice."""
    try:
        with open(EVAL_STATIONS_FILE, encoding="utf-8") as f:
            return json.load(f)
    except OSError:
        return []


def load_points() -> list[dict]:
    """Všetky body: najprv okresné mestá (poradie sa nesmie meniť), za nimi stanice."""
    return load_seats() + load_eval_stations()


OBCE_FILE = os.path.join(os.path.dirname(SEATS_FILE), "..", "..", "public", "data", "sk-obce.json")


# poloha a výška samotnej dediny: „obec|okres“ → [lat, lon, m n. m.]; body v sk-obce.json sú stredy katastrov,
# ktoré v horách ležia aj stovky metrov nad dedinou (Wikidata, overené výškovým modelom Copernicus)
OBCE_SPOTS_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "obce-poloha.json")


def load_obce() -> list[dict]:
    """Obce SR (n = názov, o = okres, lat, lon, alt); bez súboru sa predpoveď pre obce vynechá."""
    try:
        with open(OBCE_FILE, encoding="utf-8") as f:
            obce = json.load(f)
    except OSError:
        return []
    try:
        with open(OBCE_SPOTS_FILE, encoding="utf-8") as f:
            spots = json.load(f)
    except (OSError, ValueError):
        spots = {}
    out = []
    for o in obce:
        lat, lon, alt = spots.get(f"{o['n']}|{o['o']}", (o["lat"], o["lon"], np.nan))
        out.append({**o, "lat": lat, "lon": lon, "alt": alt})
    return out


# Prepočet teploty na skutočnú výšku obce (overené na staniciach SHMÚ, júl – december 2026):
# miesta vyššie než terén modelu chladnejšie o 0,5 °C/100 m; nižšie (doliny) teplejšie o 0,65 °C/100 m len
# cez deň – v noci sa v nich drží studený vzduch a prepočet by minimá zhoršil.
LAPSE_UP, LAPSE_DOWN = 0.5 / 100, 0.65 / 100
MAX_DZ = 500.0


def adjust_to_altitude(pts: dict[str, dict[int, np.ndarray]], dz: np.ndarray) -> dict[str, dict[int, np.ndarray]]:
    """Upraví „t“ (hodinová teplota) a „x“ (maximum za krok) podľa dz = výška obce − terén modelu [m]."""
    fhs = sorted(pts.get("t", {}))
    if not fhs:
        return pts
    dz = np.clip(np.nan_to_num(dz), -MAX_DZ, MAX_DZ)
    up, down = -LAPSE_UP * np.maximum(dz, 0), LAPSE_DOWN * np.maximum(-dz, 0)
    t = np.stack([pts["t"][fh] for fh in fhs])
    out = dict(pts)
    out["t"] = {}
    for i, fh in enumerate(fhs):
        # podiel dennej amplitúdy v okolitých 24 h: 0 = nočné minimum, 1 = denné maximum
        a = max(0, min(i - 12, len(fhs) - 25))
        win = t[a : a + 25]
        lo, span = win.min(0), np.ptp(win, axis=0)
        w = np.where(span < 0.5, 0.5, (t[i] - lo) / np.maximum(span, 0.5))
        out["t"][fh] = (t[i] + up + down * w).astype(np.float32)
    if "x" in pts:
        out["x"] = {fh: (v + up + down).astype(np.float32) for fh, v in pts["x"].items()}
    return out


def altitude_diff(model_heights) -> np.ndarray | None:
    """Výška obcí − terén modelu; keď sa terén nedá zistiť, teplota ostane bez prepočtu."""
    try:
        dz = np.array([o["alt"] for o in load_obce()], dtype=np.float32) - model_heights()
        ok = np.isfinite(dz)
        # nezmyselný terén (iné pole, iné jednotky) radšej nepoužiť
        if ok.mean() < 0.9 or abs(float(np.median(dz[ok]))) > 200:
            raise ValueError(f"podozrivý terén modelu, medián rozdielu {np.median(dz[ok]) if ok.any() else None} m")
        print(
            f"Výšky obcí: rozdiel oproti modelu medián {np.median(dz[ok]):.0f} m, "
            f"10 % pod {np.percentile(dz[ok], 10):.0f} m, 10 % nad {np.percentile(dz[ok], 90):.0f} m",
            flush=True,
        )
        return dz
    except Exception as e:
        print(f"Teploty obcí bez prepočtu na výšku ({type(e).__name__}: {e}).", flush=True)
        return None


def aladin_heights(run: str) -> np.ndarray:
    """Terén modelu ALADIN v obciach [m] (povrchový geopotenciál)."""
    obce = load_obce()
    _, geo, v = next(grib_stream(f"{BASE}/{run[8:10]}/ALADLAMB4opendata_{run}_SURFGEOPOTENTIEL.grb.bz2"))
    sampler = Sampler(geo)
    lat, lon = (np.array([o[k] for o in obce]) for k in ("lat", "lon"))
    return sampler.points(sampler.crop(v), lat, lon) / 9.80665


def slugify(name: str) -> str:
    """Rovnaké pravidlo ako okresToSlug na webe (src/lib/okres-slug.ts)."""
    plain = unicodedata.normalize("NFD", name).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", plain).strip("-")


def _last_sunday(year: int, month: int) -> datetime:
    d = datetime(year, month + 1, 1, tzinfo=timezone.utc) - timedelta(days=1)
    return d - timedelta(days=(d.weekday() + 1) % 7)


def local_time(t: datetime) -> datetime:
    """UTC → čas v Bratislave (SEČ/SELČ podľa pravidiel EÚ, bez závislosti na tzdata)."""
    start = _last_sunday(t.year, 3).replace(hour=1)
    end = _last_sunday(t.year, 10).replace(hour=1)
    return t + timedelta(hours=2 if start <= t < end else 1)


def district_days(run_time: datetime, pts: dict[str, dict[int, np.ndarray]], seats: list[dict]) -> list[dict]:
    """Hodinové hodnoty v bodoch → denné súhrny podľa miestneho dátumu."""
    days: dict[str, dict] = {}
    acc_prev = None
    for fh in sorted(pts.get("t", {})):
        valid = run_time + timedelta(hours=fh)
        # hodinové sumy/maximá patria k hodine, ktorá sa končí v čase platnosti
        period_day = local_time(valid - timedelta(minutes=30)).date().isoformat()
        instant_day = local_time(valid).date().isoformat()
        d = days.setdefault(instant_day, {"n": 0, "t": []})
        d["n"] += 1
        d["t"].append(pts["t"][fh])
        if fh == 0:
            continue
        e = days.setdefault(period_day, {"n": 0, "t": []})
        for k in ("p", "g", "c", "k"):
            if fh in pts.get(k, {}):
                e.setdefault(k, []).append(pts[k][fh])
        if fh in pts.get("s", {}):
            cur = pts["s"][fh]
            e.setdefault("s", []).append(np.maximum(cur - (acc_prev if acc_prev is not None else 0), 0))
            acc_prev = cur

    out = []
    for i, seat in enumerate(seats):
        rows = []
        for date, d in sorted(days.items()):
            if d["n"] < MIN_DAY_HOURS or len(d.get("p", [])) < MIN_DAY_HOURS:
                continue
            t = np.array([v[i] for v in d["t"]])
            precip = float(sum(v[i] for v in d["p"]))
            snow_w = float(sum(v[i] for v in d.get("s", [])))
            kinds = [int(v[i]) for v in d.get("k", [])]
            rows.append({
                "date": date,
                "tmax": round(float(t.max()), 1),
                "tmin": round(float(t.min()), 1),
                "precip": round(precip, 1),
                # kg/m² vody → cm nového snehu (≈ 1 mm vody na 1 cm; mokrý sneh menej)
                "snow": round(snow_w, 1),
                "snowShare": round(min(snow_w / precip, 1), 2) if precip >= 0.2 else 0,
                "frz": sum(1 for k in kinds if k == 5),
                "gust": round(float(max(v[i] for v in d["g"])), 0) if d.get("g") else None,
                "cape": round(float(max(v[i] for v in d["c"])), 0) if d.get("c") else None,
            })
        out.append({"name": seat["name"], "days": rows})
    return out


def district_hours(run_time: datetime, pts: dict[str, dict[int, np.ndarray]], seats: list[dict]) -> dict:
    """Hodinové hodnoty v okresných mestách pre textovú predpoveď (čas = miestny začiatok hodiny)."""
    fhs = sorted(fh for fh in pts.get("p", {}) if fh in pts.get("t", {}))
    times = [local_time(run_time + timedelta(hours=fh - 1)).strftime("%Y-%m-%dT%H:00") for fh in fhs]
    snow: dict[int, np.ndarray] = {}
    prev = None
    for fh in sorted(pts.get("s", {})):
        cur = pts["s"][fh]
        snow[fh] = np.maximum(cur - (prev if prev is not None else 0), 0)
        prev = cur

    def col(src: dict[int, np.ndarray], i: int, nd: int = 1) -> list:
        return [
            round(float(src[fh][i]), nd) if fh in src and np.isfinite(src[fh][i]) else None for fh in fhs
        ]

    out = {}
    for i, seat in enumerate(seats):
        # teplota k polovici hodiny: priemer začiatku a konca
        t = [
            round(float((pts["t"][fh - 1][i] + pts["t"][fh][i]) / 2), 1) if fh - 1 in pts["t"] else round(float(pts["t"][fh][i]), 1)
            for fh in fhs
        ]
        out[seat["name"]] = {
            "t": t,
            "p": col(pts["p"], i),
            "s": col(snow, i),
            "n": col(pts.get("n", {}), i, 0),
            "g": col(pts.get("g", {}), i, 0),
            "c": col(pts.get("c", {}), i, 0),
            "k": col(pts.get("k", {}), i, 0),
            # hranica sneženia (ICON-EU); null = model ju nemá (všade sneh alebo všade dážď)
            **({"l": col(pts["l"], i, 0)} if "l" in pts else {}),
        }
    return {"times": times, "districts": out}


def obec_files(
    run_time: datetime, pts: dict[str, dict[int, np.ndarray]], refine=None, dz: np.ndarray | None = None
) -> dict[str, bytes]:
    """Súbory obcí; chyba v nich nesmie zastaviť mapy a okresy."""
    try:
        return _obec_files(run_time, pts, refine, dz)
    except Exception as e:
        print(f"Obce sa nevypočítali ({type(e).__name__}: {e}).", flush=True)
        return {}


def _obec_files(
    run_time: datetime, pts: dict[str, dict[int, np.ndarray]], refine=None, dz: np.ndarray | None = None
) -> dict[str, bytes]:
    """Denné a hodinové hodnoty pre obce – jeden JSON na okres: „obce/<okres>.json“.

    Obce sú v bodoch až za load_points(). `refine` spresní denné hodnoty (ICON-EU, refine_extremes),
    `dz` (altitude_diff) prepočíta teplotu na skutočnú výšku obce.
    """
    offset = len(load_points())
    groups: dict[str, list[tuple[int, dict]]] = {}
    for i, o in enumerate(load_obce()):
        groups.setdefault(o["o"], []).append((offset + i, {"name": o["n"], "lat": o["lat"], "lon": o["lon"]}))
    generated = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    out: dict[str, bytes] = {}
    for okres, members in groups.items():
        idx = np.array([i for i, _ in members])
        places = [p for _, p in members]
        sub = {k: {fh: v[idx] for fh, v in series.items()} for k, series in pts.items()}
        if dz is not None:
            sub = adjust_to_altitude(sub, dz[idx - offset])
        days = district_days(run_time, sub, places)
        if refine:
            refine(run_time, sub, days)
        hours = district_hours(run_time, sub, places)
        data = {
            "run": run_time.isoformat().replace("+00:00", "Z"),
            "generated": generated,
            "times": hours["times"],
            "obce": {
                p["name"]: {
                    "lat": p["lat"],
                    "lon": p["lon"],
                    "days": d["days"],
                    **{k: hours["districts"][p["name"]][k] for k in ("t", "p", "s", "n", "g", "c", "k")},
                }
                for p, d in zip(places, days)
            },
        }
        out[f"obce/{slugify(okres)}.json"] = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
    return out


def put_obce(storage: "Storage", files: dict[str, bytes], prefix: str = "") -> None:
    """Obce sú doplnok: keď sa nenahrajú, mapy a okresy musia vyjsť aj tak."""
    try:
        with ThreadPoolExecutor(max_workers=8) as ex:
            list(ex.map(lambda kv: storage.put(prefix + kv[0], kv[1]), files.items()))
        print(f"Obce: {len(files)} súborov, {sum(map(len, files.values())) / 1e6:.1f} MB", flush=True)
    except (RuntimeError, OSError) as e:
        print(f"Obce sa nenahrali ({e}).", flush=True)


def to_png(values: np.ndarray, layer: str) -> bytes:
    spec = LAYERS[layer]
    if spec.get("isotherms") or spec.get("isolevels"):
        return isoline_png(values, spec)
    alpha = spec.get("alpha", 230)
    if spec.get("kind") == "categories":
        idx = values.astype(np.uint8)  # 0 = nič, 1.. = kategória
        colors = [c for _, c, _ in spec["legend"]]
    else:
        bounds = np.array([b for b, _ in spec["legend"]], dtype=np.float32)
        idx = np.digitize(values, bounds).astype(np.uint8)  # 0 = pod prvou hranicou
        colors = [c for _, c in spec["legend"]]
    pal = [(0, 0, 0, 0)] + [hex_rgba(c, alpha) for c in colors]
    img = Image.fromarray(idx, mode="P")
    img.putpalette(b"".join(bytes(p) for p in pal), rawmode="RGBA")
    out = io.BytesIO()
    img.save(out, format="PNG", optimize=True)
    return out.getvalue()


# ---------------------------------------------------------------------------
# izočiary (admin): farebné pásy + tenké čiary s popisom hodnôt
# ---------------------------------------------------------------------------

ISO_SCALE = 2  # izočiary v dvojnásobnom rozlíšení → na mape polovičná hrúbka čiar
ISO_LABEL_GAP = 240  # px (v ISO_SCALE) medzi popismi izočiar


def _upscale(values: np.ndarray, k: int) -> tuple[np.ndarray, np.ndarray]:
    ok = np.isfinite(values)
    h, w = values.shape
    img = Image.fromarray(np.where(ok, values, 0).astype(np.float32), mode="F")
    v = np.asarray(img.resize((w * k, h * k), Image.BILINEAR), dtype=np.float32)
    m = Image.fromarray(ok.astype(np.uint8) * 255).resize((w * k, h * k), Image.NEAREST)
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


def _iso_text(val: float) -> str:
    text = f"{val:.0f}" if abs(val - round(val)) < 1e-6 else f"{val:.1f}".replace(".", ",")
    return text.replace("-", "−")


def label_isolines(img, v: np.ndarray, lines: np.ndarray, levels: np.ndarray) -> None:
    """Hodnoty izočiar (napr. −4, 0, 6) na čiarach, najviac jeden popis v štvorci ISO_LABEL_GAP."""
    from PIL import ImageDraw

    ys, xs = np.nonzero(lines)
    h, w = lines.shape
    margin = 24
    keep = (ys > margin) & (ys < h - margin) & (xs > 2 * margin) & (xs < w - 2 * margin)
    ys, xs = ys[keep], xs[keep]
    if not len(ys) or not len(levels):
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
        val = float(levels[np.argmin(np.abs(levels - float(v[y, x])))])
        draw.text((int(x), int(y)), _iso_text(val), font=font, anchor="mm", fill=(15, 20, 35, 255),
                  stroke_width=2, stroke_fill=(255, 255, 255, 220))


def iso_levels(spec: dict, lo: float, hi: float) -> np.ndarray:
    """Hodnoty izočiar: po kroku `isotherms`, alebo hranice farieb stupnice (`isolevels`)."""
    if spec.get("isotherms"):
        step = float(spec["isotherms"])
        if not (np.isfinite(lo) and np.isfinite(hi)):
            return np.zeros(0, np.float32)
        return np.arange(math.floor(lo / step), math.floor(hi / step) + 1, dtype=np.float32) * step
    bounds = [float(b) for b, *_ in spec["legend"]]
    return np.array([b for b in bounds if b > -99], dtype=np.float32)  # −99/−9999 = „pod stupnicou“


def isoline_png(values: np.ndarray, spec: dict) -> bytes:
    """Farebné pásy + tenké izočiary s popisom hodnôt v dvojnásobnom rozlíšení.

    `isotherms` = krok čiar, `isolevels` = čiary na hraniciach farieb stupnice;
    `bold` = hodnota zvýraznená bielou hrubšou čiarou (napr. 0 °C).
    """
    v, ok = _upscale(values, ISO_SCALE)
    bounds = np.array([b for b, *_ in spec["legend"]], dtype=np.float32)
    idx = np.digitize(v, bounds).astype(np.uint8)
    fin = v[ok]
    levels = iso_levels(spec, float(fin.min()) if fin.size else math.nan, float(fin.max()) if fin.size else math.nan)
    band = np.digitize(v, levels) if spec.get("isolevels") else np.floor(v / float(spec["isotherms"]))
    edge = np.zeros(v.shape, bool)
    edge[:, 1:] |= band[:, 1:] != band[:, :-1]
    edge[1:, :] |= band[1:, :] != band[:-1, :]
    bold = np.zeros(v.shape, bool)
    if spec.get("bold") is not None:
        hi = v >= spec["bold"]
        bold[:, 1:] |= hi[:, 1:] != hi[:, :-1]
        bold[1:, :] |= hi[1:, :] != hi[:-1, :]
        bold[:, :-1] |= bold[:, 1:].copy()  # zvýraznená čiara hrubšia (2 px)
        bold[:-1, :] |= bold[1:, :].copy()
    edge &= ok
    bold &= ok
    line_i, bold_i = len(bounds) + 1, len(bounds) + 2
    idx[edge] = line_i
    idx[bold] = bold_i
    idx[~ok] = 0
    alpha = spec.get("alpha", 230)
    pal = [(0, 0, 0, 0)] + [hex_rgba(c, alpha) for _, c, *_ in spec["legend"]] + [(20, 20, 30, 120), (255, 255, 255, 235)]
    img = Image.fromarray(idx, mode="P")
    img.putpalette(b"".join(bytes(p) for p in pal), rawmode="RGBA")
    img = img.convert("RGBA")
    label_isolines(img, v, edge | bold, levels)
    img = img.quantize(colors=256, method=Image.Quantize.FASTOCTREE)
    out = io.BytesIO()
    img.save(out, format="PNG", optimize=True)
    return out.getvalue()


# ---------------------------------------------------------------------------
# spracovanie jednej vrstvy (beží v samostatnom procese)
# ---------------------------------------------------------------------------


def run_job(job: str, run: str, max_hours: int | None) -> dict[str, dict[int, bytes]]:
    urls = [f"{BASE}/{run[8:10]}/ALADLAMB4opendata_{run}_{f}.grb.bz2" for f in JOBS[job]]
    streams = [grib_stream(u) for u in urls]
    out: dict[str, dict[int, bytes]] = {}
    pts: dict[int, np.ndarray] = {}
    sampler: Sampler | None = None
    prev: np.ndarray | None = None
    seats = load_points() + [{"lat": o["lat"], "lon": o["lon"]} for o in load_obce()] if job in POINT_JOBS else []
    s_lat = np.array([s["lat"] for s in seats])
    s_lon = np.array([s["lon"] for s in seats])

    def put(layer: str, fh: int, png: bytes) -> None:
        out.setdefault(layer, {})[fh] = png

    def point(fh: int, field: np.ndarray, nearest: bool = False) -> None:
        if seats:
            pts[fh] = sampler.points(field, s_lat, s_lon, nearest).astype(np.float32)

    for msgs in zip(*streams):
        fh, geo, _ = msgs[0]
        if any(m[0] != fh for m in msgs):
            raise ValueError(f"{job}: nesúhlasia hodiny {[m[0] for m in msgs]}")
        if max_hours is not None and fh > max_hours:
            break
        if sampler is None:
            sampler = Sampler(geo)
        c = [sampler.crop(m[2]) for m in msgs]

        if job == "zrazky":
            acc = np.maximum(c[0], 0)
            if fh > 0:
                hour = np.maximum(acc - (prev if prev is not None else 0), 0)
                put("zrazky", fh, to_png(sampler.bilinear(hour), "zrazky"))
                put("zrazky_sum", fh, to_png(sampler.bilinear(acc), "zrazky_sum"))
                point(fh, hour)
            prev = acc
        elif job == "sneh_novy":
            if fh > 0:
                put(job, fh, to_png(sampler.bilinear(np.maximum(c[0], 0)), job))  # 1 mm vody ≈ 1 cm snehu
                point(fh, np.maximum(c[0], 0))
        elif job == "typ":
            if fh > 0:
                lut = np.zeros(256, np.uint8)
                for code, cat in PTYPE.items():
                    lut[code] = cat
                cat = lut[np.clip(np.rint(c[0]), 0, 255).astype(np.int32)]
                put(job, fh, to_png(sampler.nearest(cat), job))
                point(fh, cat, nearest=True)
        elif job == "radar":
            if fh > 0:
                put(job, fh, to_png(sampler.bilinear(c[0]), job))
        elif job == "naraz":
            g = np.hypot(c[0], c[1]) * 3.6
            img = sampler.bilinear(g)
            put(job, fh, to_png(img, job))
            put("naraz_iso", fh, to_png(img, "naraz_iso"))  # admin: s izočiarami
            if fh > 0:
                point(fh, g)
        elif job == "t2m":
            put(job, fh, to_png(sampler.bilinear(c[0] - 273.15), job))
            point(fh, c[0] - 273.15)
        elif job == "sneh":
            put(job, fh, to_png(sampler.bilinear(c[0] / 3.0), job))  # ~300 kg/m³ → cm
        elif job == "oblacnost":
            put(job, fh, to_png(sampler.bilinear(c[0] * 100), job))
            if fh > 0:
                point(fh, c[0] * 100)
        elif job == "cape":
            put(job, fh, to_png(sampler.bilinear(c[0]), job))
            if fh > 0:
                point(fh, c[0])
    for s in streams:
        s.close()
    if not out:
        raise ValueError(f"{job}: žiadne dáta")
    print(f"  {job}: {', '.join(f'{k} {len(v)} h' for k, v in out.items())}", flush=True)
    if pts:
        out[f"_pts_{POINT_JOBS[job]}"] = pts  # type: ignore[assignment]
    return out


# ---------------------------------------------------------------------------
# výber behu, Supabase
# ---------------------------------------------------------------------------


def http(url: str, method: str = "GET", data: bytes | None = None, headers: dict | None = None):
    req = urllib.request.Request(url, data=data, method=method, headers={**UA, **(headers or {})})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as res:
                return res.status, res.read()
        except urllib.error.HTTPError as e:
            if e.code < 500 or attempt == 3:
                return e.code, e.read()
        except (urllib.error.URLError, OSError):  # aj SSL a timeouty
            if attempt == 3:
                raise
        time.sleep(2 * (attempt + 1))
    raise RuntimeError("unreachable")


def latest_complete_run(min_age_min: int = 10) -> str | None:
    """Najnovší beh, ktorý má všetky potrebné súbory a posledný z nich je starší ako min_age_min."""
    runs: dict[str, dict[str, datetime]] = {}
    for cyc in ("00", "06", "12", "18"):
        status, body = http(f"{BASE}/{cyc}/")
        if status != 200:
            continue
        html = body.decode("utf-8", "replace")
        for m in re.finditer(
            r'href="ALADLAMB4opendata_(\d{10})_([A-Z0-9_]+)\.grb\.bz2">[^<]*</a>\s+(\d{2}-\w{3}-\d{4} \d{2}:\d{2})',
            html,
        ):
            run, field, stamp = m.groups()
            if field in FIELDS:
                # server ukazuje miestny čas (Praha); pre kontrolu veku stačí odhad cez UTC+1/2
                runs.setdefault(run, {})[field] = datetime.strptime(stamp, "%d-%b-%Y %H:%M")
    now_local = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(hours=1)
    for run in sorted(runs, reverse=True):
        files = runs[run]
        if len(files) == len(FIELDS) and now_local - max(files.values()) > timedelta(minutes=min_age_min):
            return run
    return None


class Storage:
    """Nahrávanie cez web (/api/public/aladin/upload) – kľúč k Supabase ostáva na serveri."""

    def __init__(self, site: str, token: str):
        self.url = f"{site.rstrip('/')}/api/public/aladin/upload"
        self.h = {"Authorization": f"Bearer {token}"}

    def _check(self, what: str, status: int, res: bytes) -> bytes:
        if status != 200:
            raise RuntimeError(f"{what}: {status} {res[:200]!r}")
        return res

    def ensure_bucket(self) -> None:
        body = json.dumps({"action": "init"}).encode()
        self._check("init", *http(self.url, "POST", body, {**self.h, "Content-Type": "application/json"}))

    def get_manifest(self, path: str = "latest.json"):
        q = urllib.parse.quote(path, safe="/")
        return json.loads(self._check("manifest", *http(f"{self.url}?path={q}", headers=self.h)))

    def put(self, path: str, data: bytes) -> None:
        q = urllib.parse.quote(path, safe="/")
        self._check(f"upload {path}", *http(f"{self.url}?path={q}", "PUT", data, {**self.h, "Content-Type": "application/octet-stream"}))

    def delete(self, paths: list[str]) -> None:
        for k in range(0, len(paths), 500):
            body = json.dumps({"action": "delete", "paths": paths[k : k + 500]}).encode()
            self._check("delete", *http(self.url, "POST", body, {**self.h, "Content-Type": "application/json"}))


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", help="len uložiť PNG do priečinka, nenahrávať")
    ap.add_argument("--run", help="vynútiť beh YYYYMMDDHH")
    ap.add_argument("--hours", type=int, help="max. hodina predpovede (test)")
    ap.add_argument("--force", action="store_true", help="spracovať aj keď je beh už nahratý")
    args = ap.parse_args()

    storage = None
    if not args.out:
        site = os.environ.get("ALADIN_SITE") or "https://swsko.sk"
        token = os.environ.get("ALADIN_UPLOAD_TOKEN")
        if not token:
            print("Chýba ALADIN_UPLOAD_TOKEN.", file=sys.stderr)
            return 1
        storage = Storage(site, token)
        storage.ensure_bucket()

    run = args.run or latest_complete_run()
    if not run:
        print("Žiadny úplný beh ALADIN.")
        return 0
    old = storage.get_manifest() if storage else None
    if old and old.get("run_id") == run and not args.force:
        print(f"Beh {run} je už spracovaný.")
        return 0

    print(f"Spracúvam ALADIN {run}", flush=True)
    t0 = time.time()
    results: dict[str, dict[int, bytes]] = {}
    with ProcessPoolExecutor(max_workers=min(len(JOBS), os.cpu_count() or 2)) as ex:
        futs = {ex.submit(run_job, job, run, args.hours): job for job in JOBS}
        for fut in futs:
            results.update(fut.result())
    print(f"Hotovo za {time.time() - t0:.0f} s", flush=True)

    run_time = datetime.strptime(run, "%Y%m%d%H").replace(tzinfo=timezone.utc)
    pts = {k[5:]: results.pop(k) for k in [k for k in results if k.startswith("_pts_")]}
    n_seats = len(load_seats())
    point_days = district_days(run_time, pts, load_points())  # type: ignore[arg-type]
    districts = {
        "run": run_time.isoformat().replace("+00:00", "Z"),
        "generated": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
        "districts": point_days[:n_seats],
        # denné hodnoty v bodoch staníc SHMÚ – vyhodnotenie predpovedí v administrácii
        "stations": [{"id": st["id"], **row} for st, row in zip(load_eval_stations(), point_days[n_seats:])],
        "hourly": district_hours(run_time, pts, load_seats()),  # type: ignore[arg-type]
    }
    dz = altitude_diff(lambda: aladin_heights(run))
    obce = obec_files(run_time, pts, dz=dz)  # type: ignore[arg-type]
    prefix = f"runs/{run}"
    files = {
        f"{prefix}/{layer}/{fh:03d}.png": png for layer, frames in results.items() for fh, png in frames.items()
    }
    manifest = {
        "run_id": run,
        "run": run_time.isoformat().replace("+00:00", "Z"),
        "generated": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
        "bounds": [[SOUTH, WEST], [NORTH, EAST]],
        "path": prefix,
        "layers": {
            layer: {
                "label": spec["label"],
                "unit": spec["unit"],
                "kind": spec.get("kind", "classes"),
                "hours": sorted(results.get(layer, {})),
                "legend": [
                    {"v": item[0], "c": item[1], **({"t": item[2]} if len(item) > 2 else {})}
                    for item in spec["legend"]
                ],
                **{k: spec[k] for k in ("style", "range", "note", "tick") if k in spec},
            }
            for layer, spec in LAYERS.items()
            if results.get(layer)
        },
    }
    print(f"{len(files)} obrázkov, {sum(map(len, files.values())) / 1e6:.1f} MB", flush=True)

    if args.out:
        for path, data in files.items():
            dst = os.path.join(args.out, path)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            with open(dst, "wb") as fh_:
                fh_.write(data)
        with open(os.path.join(args.out, "latest.json"), "w", encoding="utf-8") as fh_:
            json.dump(manifest, fh_, ensure_ascii=False, indent=1)
        with open(os.path.join(args.out, "districts.json"), "w", encoding="utf-8") as fh_:
            json.dump(districts, fh_, ensure_ascii=False)
        for path, data in obce.items():
            dst = os.path.join(args.out, path)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            with open(dst, "wb") as fh_:
                fh_.write(data)
        return 0

    assert storage
    with ThreadPoolExecutor(max_workers=8) as ex:
        list(ex.map(lambda kv: storage.put(kv[0], kv[1]), files.items()))
    blob = json.dumps(districts, ensure_ascii=False).encode()
    storage.put("districts.json", blob)
    # archív behu pre spätné vyhodnotenie predpovedí (server maže kópie staršie ako 3 dni)
    storage.put(f"districts/{run}.json", blob)
    put_obce(storage, obce)
    storage.put("latest.json", json.dumps(manifest, ensure_ascii=False).encode())
    print("Nahraté.", flush=True)

    if old and old.get("path") and old.get("path") != prefix:
        stale = [f"{old['path']}/{layer}/{fh:03d}.png" for layer, l in old.get("layers", {}).items() for fh in l["hours"]]
        storage.delete(stale)
        print(f"Zmazaný starý beh {old.get('run_id')} ({len(stale)} súborov).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
