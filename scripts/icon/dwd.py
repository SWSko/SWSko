"""
ICON-EU (DWD open data) – spoločné funkcie pre process.py a upper.py.

DWD vydáva ICON-EU len na natívnej ikosaedrickej mriežke (GRIB2, šablóna 101, CCSDS).
Súradnice buniek sú v poliach CLAT/CLON. Každé pole sa preto najprv prevedie na pravidelnú
mriežku lat/lon (barycentricky v trojuholníkoch Delaunay medzi stredmi buniek) a ďalej sa
spracúva rovnakým kódom ako ALADIN (scripts/aladin).

Cesty: https://opendata.dwd.de/weather/nwp/v1/m/icon-eu/p/<POLE>[/lvt1/100/lv1/<Pa>]/r/<beh>/s/PT<hhh>H00M.grib2
Dáta: Deutscher Wetterdienst (CC BY 4.0).
"""

from __future__ import annotations

import http.client
import math
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone

import numpy as np

ALADIN_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "aladin")
if ALADIN_DIR not in sys.path:
    sys.path.insert(0, ALADIN_DIR)

ROOT = "https://opendata.dwd.de/weather/nwp/v1/m"
UA = {"User-Agent": "sws-icon/1.0"}

# model → (behy UTC, kroky v hodinách, krok pravidelnej mriežky v °)
MODELS: dict[str, dict] = {
    # hlavné behy do +120 h (do +78 h po hodine, potom po 3 h); medzibehy len do +51 h
    "icon-eu": {"cycles": ("00", "06", "12", "18"), "hours": list(range(0, 79)) + list(range(81, 121, 3)), "step": 0.05},
    # 2,2 km, každé 3 h do +48 h po hodine (radar a niektoré búrkové polia aj po 15 min)
    "icon-d2": {"cycles": tuple(f"{h:02d}" for h in range(0, 24, 3)), "hours": list(range(0, 49)), "step": 0.02},
    # rýchla aktualizácia: každú hodinu do +27 h
    "icon-d2-ruc": {"cycles": tuple(f"{h:02d}" for h in range(24)), "hours": list(range(0, 28)), "step": 0.02},
    # globálny ICON ~13 km: behy 00 a 12 UTC do +180 h (do +78 h po hodine, potom po 3 h)
    "icon": {"cycles": ("00", "12"), "hours": list(range(0, 79)) + list(range(81, 181, 3)), "step": 0.1},
    # AICON (ICON s umelou inteligenciou, globálny): po 3 h do +120 h, len základné polia
    # súradnice buniek nezverejňuje – má rovnakú sieť ako globálny ICON (CLAT/CLON z neho)
    "aicon": {"cycles": ("00", "06", "12", "18"), "hours": list(range(0, 121, 3)), "step": 0.1, "grid": "icon"},
    # ICON-ART-EU (aerosóly – saharský prach): po 3 h do +120 h
    "icon-art-eu": {"cycles": ("00", "06", "12", "18"), "hours": list(range(0, 121, 3)), "step": 0.05},
    # súbor ICON-EU-EPS (40 členov): do +48 h po hodine, do +72 h po 3 h, do +120 h po 6 h
    "icon-eu-eps": {
        "cycles": ("00", "06", "12", "18"),
        "hours": list(range(0, 49)) + list(range(51, 73, 3)) + list(range(78, 121, 6)),
        "step": 0.05,
    },
}

MODEL = "icon-eu"
BASE = f"{ROOT}/{MODEL}/p"
MAIN_CYCLES: tuple[str, ...] = MODELS[MODEL]["cycles"]
HOURS: list[int] = MODELS[MODEL]["hours"]
GRID_STEP = 0.05  # pravidelná mriežka po prevode z natívnej (~5,5 km; ICON-EU má ~6,5 km)


def use(model: str) -> None:
    """Prepne model (volať aj v podprocesoch – na Windows sa modul načíta nanovo)."""
    global MODEL, BASE, MAIN_CYCLES, HOURS, GRID_STEP
    MODEL, BASE = model, f"{ROOT}/{model}/p"
    MAIN_CYCLES, HOURS, GRID_STEP = MODELS[model]["cycles"], MODELS[model]["hours"], MODELS[model]["step"]


def run_dir(run: str) -> str:
    """YYYYMMDDHH → názov priečinka behu (2026-12-13T06%3A00)."""
    return f"{run[:4]}-{run[4:6]}-{run[6:8]}T{run[8:10]}%3A00"


def field_url(
    var: str, run: str, fh: int, level_hpa: int | None = None, minute: int = 0, member: int | None = None
) -> str:
    """`var` môže obsahovať aj typ a hodnotu hladiny (napr. ECHOTOP/lvt1/25/lv1/18); member = člen súboru EPS."""
    lev = f"/lvt1/100/lv1/{level_hpa * 100}" if level_hpa else ""
    mem = f"/e/{member:02d}" if member is not None else ""
    return f"{BASE}/{var}{lev}/r/{run_dir(run)}{mem}/s/PT{fh:03d}H{minute:02d}M.grib2"


def get(url: str, timeout: int = 90) -> bytes:
    req = urllib.request.Request(url, headers=UA)
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as res:
                return res.read()
        except urllib.error.HTTPError as e:
            if e.code == 404 or attempt == 4:
                raise
        except (urllib.error.URLError, OSError, http.client.HTTPException):  # aj prerušené sťahovanie
            if attempt == 4:
                raise
        time.sleep(3 * (attempt + 1))
    raise RuntimeError("unreachable")


_ECCODES = threading.Lock()  # eccodes nie je bezpečné pri súbežnom volaní z vlákien


def decode(blob: bytes) -> np.ndarray:
    """GRIB2 (natívna mriežka) → hodnoty v bunkách (float32, chýbajúce = NaN)."""
    with _ECCODES:
        return _decode(blob)


def _decode(blob: bytes) -> np.ndarray:
    import eccodes

    h = eccodes.codes_new_from_message(blob)
    try:
        eccodes.codes_set(h, "missingValue", 9.999e20)
        v = eccodes.codes_get_values(h).astype(np.float32)
    finally:
        eccodes.codes_release(h)
    v[v > 9e20] = np.nan
    return v


def fetch(
    var: str, run: str, fh: int, level_hpa: int | None = None, minute: int = 0, member: int | None = None
) -> np.ndarray:
    return decode(get(field_url(var, run, fh, level_hpa, minute, member)))


def list_steps(var: str, run: str, level_hpa: int | None = None, member: int | None = None) -> set[int]:
    lev = f"/lvt1/100/lv1/{level_hpa * 100}" if level_hpa else ""
    mem = f"/e/{member:02d}" if member is not None else ""
    try:
        html = get(f"{BASE}/{var}{lev}/r/{run_dir(run)}{mem}/s/", 30).decode("utf-8", "replace")
    except urllib.error.HTTPError:
        return set()
    return {int(m) for m in re.findall(r'href="PT(\d{3})H00M\.grib2"', html)}


def list_runs() -> list[str]:
    """Behy modelu (pri ICON-EU len hlavné 00/06/12/18 UTC) dostupné na serveri, od najnovšieho."""
    html = get(f"{BASE}/T_2M/r/", 30).decode("utf-8", "replace")
    runs = [
        f"{y}{mo}{d}{h}"
        for y, mo, d, h in re.findall(r'href="(\d{4})-(\d{2})-(\d{2})T(\d{2})%3A00/"', html)
        if h in MAIN_CYCLES
    ]
    return sorted(set(runs), reverse=True)


def latest_complete_run(checks: list[tuple[str, int | None]], member: int | None = None) -> str | None:
    """Najnovší beh, ktorý má posledný krok (HOURS[-1]) pri všetkých kontrolovaných poliach."""
    for run in list_runs()[:6]:
        if all(HOURS[-1] in list_steps(var, run, lev, member) for var, lev in checks):
            return run
    return None


def run_time(run: str) -> datetime:
    return datetime.strptime(run, "%Y%m%d%H").replace(tzinfo=timezone.utc)


# ---------------------------------------------------------------------------
# natívna mriežka → pravidelná lat/lon
# ---------------------------------------------------------------------------


class Regridder:
    """Hodnoty v bunkách ICON → pravidelná mriežka lat/lon (riadky od juhu na sever)."""

    def __init__(self, clat: np.ndarray, clon: np.ndarray, bounds: tuple[float, float, float, float], step: float = GRID_STEP):
        from scipy.spatial import Delaunay

        west, east, south, north = bounds
        # mriežka o krok širšia, aby bilineárne vzorkovanie na okraji výrezu malo susedov
        self.lon0, self.lat0, self.d = west - step, south - step, step
        self.nx = int(math.ceil((east - west) / step)) + 3
        self.ny = int(math.ceil((north - south) / step)) + 3
        lons = self.lon0 + np.arange(self.nx) * step
        lats = self.lat0 + np.arange(self.ny) * step
        m = 0.5
        sel = np.nonzero(
            (clon >= lons[0] - m) & (clon <= lons[-1] + m) & (clat >= lats[0] - m) & (clat <= lats[-1] + m)
        )[0]
        k = math.cos(math.radians((south + north) / 2))  # dĺžka sa skráti, aby trojuholníky neboli pretiahnuté
        tri = Delaunay(np.column_stack([clon[sel] * k, clat[sel]]))
        LON, LAT = np.meshgrid(lons, lats)
        q = np.column_stack([LON.ravel() * k, LAT.ravel()])
        s = tri.find_simplex(q)
        outside = s < 0  # mimo oblasti modelu (ICON-D2 nepokrýva východ SK) → NaN
        if outside.all():
            raise ValueError("výrez je mimo oblasti modelu")
        s = np.where(outside, 0, s)
        tr = tri.transform[s]
        b = np.einsum("nij,nj->ni", tr[:, :2], q - tr[:, 2])
        w = np.column_stack([b, 1 - b.sum(1)]).astype(np.float32)
        w[outside] = np.nan
        self.verts = sel[tri.simplices[s]]
        self.w = w
        self.near = self.verts[np.arange(len(s)), np.nan_to_num(w, nan=0).argmax(1)]
        self.outside = outside.reshape(self.ny, self.nx)
        self.shape = (self.ny, self.nx)

    def __call__(self, values: np.ndarray, nearest: bool = False) -> np.ndarray:
        if nearest:
            out = values[self.near].reshape(self.shape)
            return np.where(self.outside, 0, out) if self.outside.any() else out
        return (values[self.verts] * self.w).sum(1).reshape(self.shape).astype(np.float32)


class LatLonSampler:
    """Ako Sampler z ALADIN (Lambert), len pre pravidelnú mriežku lat/lon z Regridder."""

    def __init__(self, grid: Regridder, bounds: tuple[float, float, float, float], width: int):
        import process as aladin

        west, east, south, north = bounds
        w, h = aladin.output_size(bounds, width)
        lon = west + (np.arange(w) + 0.5) / w * (east - west)
        yN, yS = aladin.merc_y(north), aladin.merc_y(south)
        y = yN - (np.arange(h) + 0.5) / h * (yN - yS)
        lat = np.degrees(2 * np.arctan(np.exp(y)) - np.pi / 2)
        lon, lat = np.meshgrid(lon, lat)
        self.g = grid
        self.i0 = self.j0 = 0
        fi, fj = self._grid(lat, lon)
        self.ii, self.jj = np.floor(fi).astype(np.int32), np.floor(fj).astype(np.int32)
        self.wx, self.wy = (fi - self.ii).astype(np.float32), (fj - self.jj).astype(np.float32)
        self.ni, self.nj = np.rint(fi).astype(np.int32), np.rint(fj).astype(np.int32)

    def _grid(self, lat, lon):
        return (np.asarray(lon) - self.g.lon0) / self.g.d, (np.asarray(lat) - self.g.lat0) / self.g.d

    def crop(self, v: np.ndarray) -> np.ndarray:
        return v

    def bilinear(self, c: np.ndarray) -> np.ndarray:
        i, j, wx, wy = self.ii, self.jj, self.wx, self.wy
        a = c[j, i] * (1 - wx) + c[j, i + 1] * wx
        b = c[j + 1, i] * (1 - wx) + c[j + 1, i + 1] * wx
        return a * (1 - wy) + b * wy

    def nearest(self, c: np.ndarray) -> np.ndarray:
        return c[self.nj, self.ni]

    def points(self, c: np.ndarray, lat: np.ndarray, lon: np.ndarray, nearest: bool = False) -> np.ndarray:
        fi, fj = self._grid(lat, lon)
        if nearest:
            return c[np.rint(fj).astype(int), np.rint(fi).astype(int)]
        i, j = np.floor(fi).astype(int), np.floor(fj).astype(int)
        wx, wy = fi - i, fj - j
        a = c[j, i] * (1 - wx) + c[j, i + 1] * wx
        b = c[j + 1, i] * (1 - wx) + c[j + 1, i + 1] * wx
        return a * (1 - wy) + b * wy


def regridder(run: str, bounds: tuple[float, float, float, float], member: int | None = None) -> Regridder:
    """Súradnice buniek z behu `run` (CLAT/CLON sú pri každom behu v kroku 0; pri EPS v členoch)."""
    grid_model = MODELS[MODEL].get("grid")
    if grid_model:  # súradnice z iného modelu s rovnakou sieťou (sieť sa nemení, stačí jeho beh)
        base = f"{ROOT}/{grid_model}/p"
        lat, lon = (decode(get(f"{base}/{v}/r/{run_dir(run)}/s/PT000H00M.grib2")) for v in ("CLAT", "CLON"))
        return Regridder(lat, lon, bounds, GRID_STEP)
    return Regridder(fetch("CLAT", run, 0, member=member), fetch("CLON", run, 0, member=member), bounds, GRID_STEP)
