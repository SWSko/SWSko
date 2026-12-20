"""
ECMWF IFS (open data, 0,25°) – výškové polia pre admin (/admin/model-ecmwf), rovnaké ako pri ALADIN.

Všetky vzorce sú v scripts/aladin/upper.py; tu sa stiahnu polia IFS a premenujú na mená ALADIN.
Behy 00 a 12 UTC, po 3 h do +144 h a potom po 6 h do +180 h (7,5 dňa).
Hladiny open data: 1000, 925, 850, 700, 600, 500, 400, 300, 250, 200 hPa (950/900/800 chýbajú,
konvekčné parametre sú preto hrubšie ako pri ALADIN a ICON-EU).

Zdroj: https://data.ecmwf.int/forecasts/<deň>/<hh>z/ifs/0p25/oper/<deň><hh>0000-<krok>h-oper-fc.grib2
Ku každému kroku je .index (JSON riadky s posunom a dĺžkou správ) – sťahujú sa len potrebné polia
cez HTTP Range. Dáta: ECMWF, CC BY 4.0.

Lokálny test bez nahrávania:  python scripts/ecmwf/ifs_upper.py --out tmp/ecmwf-upper --hours 3
"""

from __future__ import annotations

import argparse
import http.client
import json
import os
import sys
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
for sub in ("aladin", "icon"):
    d = os.path.join(HERE, "..", sub)
    if d not in sys.path:
        sys.path.insert(0, d)

import dwd  # noqa: E402  scripts/icon/dwd.py – LatLonSampler pre pravidelnú mriežku
import process as aladin  # noqa: E402  scripts/aladin/process.py – Storage
import upper  # noqa: E402  scripts/aladin/upper.py – výpočty

ROOT = "https://data.ecmwf.int/forecasts"
UA = {"User-Agent": "sws-ecmwf/1.0"}
PREFIX = "ecmwf-upper"
MANIFEST = f"{PREFIX}/latest.json"
CYCLES = ("00", "12")  # behy 06 a 18 UTC idú len do +90 h
HOURS = list(range(0, 145, 3)) + list(range(150, 181, 6))
LAST = HOURS[-1]

# hladiny IFS open data (hPa) zdola nahor
upper.WIND_LEVELS = (1000, 925, 850, 700, 600, 500, 400, 300)
upper.TEMP_LEVELS = (1000, 925, 850, 700, 600, 500, 400)
upper.HUMI_LEVELS = (1000, 925, 850, 700)
upper.PROF_LEVELS = (1000, 925, 850, 700, 600, 500, 400, 300, 250, 200)
upper.CONV_STRIDE = 1  # mriežka 0,25° – konvekčné parametre v každom bode

# (param IFS, hladina) → meno poľa ALADIN
LEVEL_FIELDS = (
    [("gh", p, "GEOPOTENTI") for p in upper.PROF_LEVELS]
    + [("t", p, "TEMPERATUR") for p in upper.PROF_LEVELS]
    + [("r", p, "HUMI_RELAT") for p in upper.PROF_LEVELS]
    + [("u", p, "WIND_U_COM") for p in upper.WIND_LEVELS]
    + [("v", p, "WIND_V_COM") for p in upper.WIND_LEVELS]
)
SURFACE_FIELDS = ("2t", "2d", "10u", "10v", "mucape")


def step_url(run: str, fh: int, ext: str) -> str:
    day, hh = run[:8], run[8:10]
    return f"{ROOT}/{day}/{hh}z/ifs/0p25/oper/{day}{hh}0000-{fh}h-oper-fc.{ext}"


def get(url: str, rng: tuple[int, int] | None = None, timeout: int = 90) -> bytes:
    headers = dict(UA)
    if rng:
        headers["Range"] = f"bytes={rng[0]}-{rng[0] + rng[1] - 1}"
    req = urllib.request.Request(url, headers=headers)
    for attempt in range(6):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as res:
                return res.read()
        except urllib.error.HTTPError as e:
            if e.code == 404 or attempt == 5:
                raise
        except (urllib.error.URLError, OSError, http.client.HTTPException):
            if attempt == 5:
                raise
        time.sleep(3 * (attempt + 1))
    raise RuntimeError("unreachable")


def exists(url: str) -> bool:
    try:
        get(url, timeout=30)
        return True
    except urllib.error.HTTPError:
        return False


def read_index(run: str, fh: int) -> dict[tuple[str, int | None], tuple[int, int]]:
    """(param, hladina hPa alebo None pri povrchu) → (posun, dĺžka) v súbore GRIB kroku."""
    out: dict[tuple[str, int | None], tuple[int, int]] = {}
    for line in get(step_url(run, fh, "index")).decode().splitlines():
        if not line.strip():
            continue
        d = json.loads(line)
        lt = d.get("levtype")
        if lt == "pl":
            key = (d["param"], int(d["levelist"]))
        elif lt == "sfc":
            key = (d["param"], None)
        else:
            continue
        out[key] = (int(d["_offset"]), int(d["_length"]))
    return out


def latest_complete_run() -> str | None:
    """Najnovší beh 00/12 UTC, ktorý má už posledný krok (+LAST h)."""
    now = datetime.now(timezone.utc)
    for back in range(0, 4 * 12, 12):
        t = now - timedelta(hours=back)
        hh = "12" if t.hour >= 12 else "00"
        run = f"{t:%Y%m%d}{hh}"
        if exists(step_url(run, LAST, "index")):
            return run
    return None


_ECCODES = threading.Lock()  # eccodes nie je bezpečné pri súbežnom volaní z vlákien


class Grid:
    """Výrez globálnej mriežky 0,25° (riadky od juhu na sever) – rozhranie ako dwd.Regridder."""

    def __init__(self, bounds: tuple[float, float, float, float]):
        self.bounds = bounds
        self.d = 0.25
        self.sel: tuple[np.ndarray, np.ndarray] | None = None
        self.lon0 = self.lat0 = 0.0
        self.shape = (0, 0)

    def setup(self, meta: dict) -> None:
        """Indexy výrezu podľa hlavičky GRIB (prvý bod, krok, smer skenovania)."""
        west, east, south, north = self.bounds
        ni, nj, d = meta["Ni"], meta["Nj"], meta["dx"]
        lat_first, lon_first = meta["lat0"], meta["lon0"]
        lats = lat_first + np.arange(nj) * (d if meta["jpos"] else -d)
        lons = (lon_first + np.arange(ni) * d + 180) % 360 - 180  # −180…180
        m = d  # o krok širšie, aby bilineárne vzorkovanie na okraji malo susedov
        rows = np.nonzero((lats >= south - m) & (lats <= north + m))[0]
        cols = np.nonzero((lons >= west - m) & (lons <= east + m))[0]
        rows = rows[np.argsort(lats[rows])]  # juh → sever
        cols = cols[np.argsort(lons[cols])]
        self.sel = (rows, cols)
        self.d = d
        self.lat0, self.lon0 = float(lats[rows[0]]), float(lons[cols[0]])
        self.shape = (len(rows), len(cols))

    def __call__(self, full: np.ndarray) -> np.ndarray:
        assert self.sel is not None
        rows, cols = self.sel
        return full[np.ix_(rows, cols)].astype(np.float32)


def decode(blob: bytes) -> tuple[np.ndarray, dict]:
    """Jedna správa GRIB2 → 2D pole (Nj × Ni) a hlavička mriežky."""
    import eccodes

    with _ECCODES:
        h = eccodes.codes_new_from_message(blob)
        try:
            eccodes.codes_set(h, "missingValue", 9.999e20)
            meta = {
                "Ni": eccodes.codes_get(h, "Ni"),
                "Nj": eccodes.codes_get(h, "Nj"),
                "dx": eccodes.codes_get(h, "iDirectionIncrementInDegrees"),
                "lat0": eccodes.codes_get(h, "latitudeOfFirstGridPointInDegrees"),
                "lon0": eccodes.codes_get(h, "longitudeOfFirstGridPointInDegrees"),
                "jpos": eccodes.codes_get(h, "jScansPositively") == 1,
            }
            v = eccodes.codes_get_values(h).astype(np.float32)
        finally:
            eccodes.codes_release(h)
    v[v > 9e20] = np.nan
    return v.reshape(meta["Nj"], meta["Ni"]), meta


_grid = Grid(upper.BOUNDS)


def fetch(run: str, fh: int, items: list[tuple[str, int | None]]) -> list[np.ndarray]:
    """Stiahne vybrané polia jedného kroku (HTTP Range podľa .index) a oreže ich na výrez."""
    idx = read_index(run, fh)
    missing = [k for k in items if k not in idx]
    if missing:
        raise KeyError(f"+{fh} h: chýba {missing}")
    url = step_url(run, fh, "grib2")
    with ThreadPoolExecutor(max_workers=8) as ex:
        decoded = list(ex.map(lambda k: decode(get(url, idx[k])), items))
    if _grid.sel is None:
        _grid.setup(decoded[0][1])
    return [_grid(a) for a, _ in decoded]


def load_hour(run: str, fh: int) -> dict[str, dict[int, np.ndarray]]:
    """Polia jednej hodiny pod menami ALADIN (napr. P85000TEMPERATUR, CLSTEMPERATURE)."""
    items = [(v, p) for v, p, _ in LEVEL_FIELDS] + [(v, None) for v in SURFACE_FIELDS]
    arrays = fetch(run, fh, items)
    raw: dict[str, np.ndarray] = {}
    for (v, p, name), a in zip(LEVEL_FIELDS, arrays):
        # gh je v geopotenciálnych metroch, ALADIN/ICON majú geopotenciál (m²/s²)
        raw[upper.lvl(p, name)] = a * upper.G if v == "gh" else a
    sfc = dict(zip(SURFACE_FIELDS, arrays[len(LEVEL_FIELDS):]))
    u, v = sfc["10u"], sfc["10v"]
    raw["CLSWIND_SPEED"] = np.hypot(u, v).astype(np.float32)
    raw["CLSWIND_DIREC"] = (np.degrees(np.arctan2(-u, -v)) % 360).astype(np.float32)  # odkiaľ fúka
    raw["CLSTEMPERATURE"] = sfc["2t"]
    raw["CLSDEW_P_TEMPER"] = sfc["2d"]
    raw[upper.CAPE] = np.nan_to_num(sfc["mucape"])
    return {k: {fh: a} for k, a in raw.items()}


def orography(run: str) -> np.ndarray:
    """Výška terénu (m) z geopotenciálu povrchu v kroku 0."""
    (z,) = fetch(run, 0, [("z", None)])
    return z / upper.G


def compute(
    run: str, fh: int, hs: np.ndarray, meta: dict, width: int
) -> tuple[int, dict[str, bytes], dict[str, bytes]]:
    if _grid.sel is None:
        _grid.setup(meta)
    sampler = dwd.LatLonSampler(_grid, upper.BOUNDS, width)  # type: ignore[arg-type]
    data = load_hour(run, fh)
    res = upper.compute_hour(fh, data, hs, None)  # vietor IFS je v smere východ/sever – bez rotácie
    # vektory pre barby (strih 0–6 km, vietor 10 m) – IFS nemá hlavný manifest, kreslíme oboje
    vecs = {key[5:]: upper.vector_png(sampler, *res.pop(key)) for key in [k for k in res if k.startswith("_vec_")]}
    return fh, {layer: upper.to_png(sampler.bilinear(field), layer) for layer, field in res.items()}, vecs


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
        storage = aladin.Storage(os.environ.get("ALADIN_SITE") or "https://swsko.sk", token)
        storage.ensure_bucket()

    run = args.run or latest_complete_run()
    if not run:
        print("Žiadny úplný beh ECMWF IFS.")
        return 0
    old = storage.get_manifest(MANIFEST) if storage else None
    if old and old.get("run_id") == run and not args.force:
        print(f"Beh {run} je už spracovaný.")
        return 0

    hours = [h for h in HOURS if args.hours is None or h <= args.hours]
    print(f"Spracúvam ECMWF IFS výškové polia {run} ({len(hours)} termínov)", flush=True)
    t0 = time.time()
    hs = orography(run)
    meta_blob = get(step_url(run, 0, "grib2"), read_index(run, 0)[("z", None)])
    _, meta = decode(meta_blob)
    results: dict[str, dict[int, bytes]] = {}
    vectors: dict[str, dict[int, bytes]] = {}
    # menej procesov ako jadier – každý termín sťahuje 8 polí naraz (ohľaduplnosť k serveru ECMWF)
    with ProcessPoolExecutor(max_workers=min(4, os.cpu_count() or 2)) as ex:
        futs = [ex.submit(compute, run, fh, hs, meta, upper.OUT_WIDTH) for fh in hours]
        for fut in futs:
            fh, pngs, vecs = fut.result()
            for layer, png in vecs.items():
                vectors.setdefault(layer, {})[fh] = png
            for layer, png in pngs.items():
                results.setdefault(layer, {})[fh] = png
            print(f"  +{fh} h ({time.time() - t0:.0f} s)", flush=True)
    print(f"Spočítané {len(hours)} termínov za {time.time() - t0:.0f} s", flush=True)

    rt = datetime.strptime(run, "%Y%m%d%H").replace(tzinfo=timezone.utc)
    prefix = f"{PREFIX}/runs/{run}"
    files = {f"{prefix}/{layer}/{fh:03d}.png": png for layer, fr in results.items() for fh, png in fr.items()}
    files.update({f"{prefix}/{layer}/{fh:03d}_v.png": png for layer, fr in vectors.items() for fh, png in fr.items()})
    b = upper.BOUNDS
    manifest = {
        "run_id": run,
        "run": rt.isoformat().replace("+00:00", "Z"),
        "generated": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
        "bounds": [[b[2], b[0]], [b[3], b[1]]],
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
            for layer, spec in upper.LAYERS.items()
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
