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

BASE = "https://opendata.dwd.de/weather/nwp/v1/m/icon-eu/p"
UA = {"User-Agent": "sws-icon/1.0"}
# hlavné behy idú do +120 h (do +78 h po hodine, potom po 3 h); medzibehy len do +51 h
MAIN_CYCLES = ("00", "06", "12", "18")
HOURS = list(range(0, 79)) + list(range(81, 121, 3))
GRID_STEP = 0.05  # pravidelná mriežka po prevode z natívnej (~5,5 km; model má ~6,5 km)


def run_dir(run: str) -> str:
    """YYYYMMDDHH → názov priečinka behu (2026-12-13T06%3A00)."""
    return f"{run[:4]}-{run[4:6]}-{run[6:8]}T{run[8:10]}%3A00"


def field_url(var: str, run: str, fh: int, level_hpa: int | None = None) -> str:
    lev = f"/lvt1/100/lv1/{level_hpa * 100}" if level_hpa else ""
    return f"{BASE}/{var}{lev}/r/{run_dir(run)}/s/PT{fh:03d}H00M.grib2"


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


def fetch(var: str, run: str, fh: int, level_hpa: int | None = None) -> np.ndarray:
    return decode(get(field_url(var, run, fh, level_hpa)))


def list_steps(var: str, run: str, level_hpa: int | None = None) -> set[int]:
    lev = f"/lvt1/100/lv1/{level_hpa * 100}" if level_hpa else ""
    try:
        html = get(f"{BASE}/{var}{lev}/r/{run_dir(run)}/s/", 30).decode("utf-8", "replace")
    except urllib.error.HTTPError:
        return set()
    return {int(m) for m in re.findall(r'href="PT(\d{3})H00M\.grib2"', html)}


def list_runs() -> list[str]:
    """Hlavné behy (00/06/12/18 UTC) dostupné na serveri, od najnovšieho."""
    html = get(f"{BASE}/T_2M/r/", 30).decode("utf-8", "replace")
    runs = [
        f"{y}{mo}{d}{h}"
        for y, mo, d, h in re.findall(r'href="(\d{4})-(\d{2})-(\d{2})T(\d{2})%3A00/"', html)
        if h in MAIN_CYCLES
    ]
    return sorted(set(runs), reverse=True)


def latest_complete_run(checks: list[tuple[str, int | None]]) -> str | None:
    """Najnovší hlavný beh, ktorý má posledný krok (+120 h) pri všetkých kontrolovaných poliach."""
    for run in list_runs():
        if all(HOURS[-1] in list_steps(var, run, lev) for var, lev in checks):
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
        if (s < 0).any():
            raise ValueError("výrez je mimo oblasti ICON-EU")
        tr = tri.transform[s]
        b = np.einsum("nij,nj->ni", tr[:, :2], q - tr[:, 2])
        w = np.column_stack([b, 1 - b.sum(1)]).astype(np.float32)
        self.verts = sel[tri.simplices[s]]
        self.w = w
        self.near = self.verts[np.arange(len(s)), w.argmax(1)]
        self.shape = (self.ny, self.nx)

    def __call__(self, values: np.ndarray, nearest: bool = False) -> np.ndarray:
        if nearest:
            return values[self.near].reshape(self.shape)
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


def regridder(run: str, bounds: tuple[float, float, float, float]) -> Regridder:
    """Súradnice buniek z behu `run` (CLAT/CLON sú pri každom behu v kroku 0)."""
    return Regridder(fetch("CLAT", run, 0), fetch("CLON", run, 0), bounds)
