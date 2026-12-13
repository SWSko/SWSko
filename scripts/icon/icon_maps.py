"""
ICON-EU 6,5 km (DWD open data) → PNG vrstvy nad Slovenskom → Supabase Storage (priečinok icon-eu/).

Rovnaké vrstvy, palety, okresné mestá a stanice ako ALADIN (scripts/aladin/process.py),
len zdroj je ICON-EU: beh 00/06/12/18 UTC do +120 h (do +78 h po hodine, potom po 3 h).
Simulovaný radar ICON-EU nemá. Typ zrážok sa určuje z kódu počasia WW.

Lokálny test bez nahrávania:  python scripts/icon/icon_maps.py --out tmp/icon --hours 6
Premenné pre nahrávanie:     ALADIN_UPLOAD_TOKEN, voliteľne ALADIN_SITE (predvolene https://swsko.sk)
Dáta: Deutscher Wetterdienst, https://opendata.dwd.de (CC BY 4.0).
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from datetime import datetime, timezone

import numpy as np

import dwd  # noqa: E402  (pridá scripts/aladin do sys.path)
import process as aladin  # scripts/aladin/process.py

PREFIX = "icon-eu"
MANIFEST = f"{PREFIX}/latest.json"
DISTRICTS = f"{PREFIX}/districts.json"
BOUNDS = (aladin.WEST, aladin.EAST, aladin.SOUTH, aladin.NORTH)

LAYERS = {k: dict(v) for k, v in aladin.LAYERS.items() if k != "radar"}
LAYERS["zrazky"]["label"] = "Zrážky za hodinu (po +78 h priemer z 3 h)"
LAYERS["cape"]["label"] = "CAPE ML (energia pre búrky)"

# kód počasia WW (WMO 4677, ICON) → kategória legendy typu zrážok ako pri ALADIN
WW_TYPE = {
    **{c: 1 for c in (51, 53, 55, 61, 63, 65, 80, 81, 82, 95)},  # mrholenie, dážď, prehánky, búrka
    **{c: 2 for c in (68, 69, 83, 84)},  # dážď so snehom
    **{c: 4 for c in (71, 73, 75, 77, 85, 86)},  # sneh, snehové zrná, snehové prehánky
    **{c: 5 for c in (56, 57, 66, 67)},  # mrznúce mrholenie a dážď
    **{c: 6 for c in (96, 99)},  # búrka s krupobitím
}

# vrstva → polia ICON
JOBS = {
    "zrazky": ["TOT_PREC"],  # aj zrazky_sum
    "typ": ["WW"],
    "cape": ["CAPE_ML"],
    "naraz": ["VMAX_10M"],
    "t2m": ["T_2M"],
    "sneh_novy": ["SNOW_GSP", "SNOW_CON"],
    "sneh": ["H_SNOW"],
    "oblacnost": ["CLCT"],
}
FIELDS = sorted({f for fs in JOBS.values() for f in fs})
POINT_JOBS = aladin.POINT_JOBS  # t, p, s, g, c, k, n


def run_job(job: str, run: str, max_hours: int | None) -> dict[str, dict[int, bytes]]:
    grid = dwd.regridder(run, BOUNDS)
    sampler = dwd.LatLonSampler(grid, BOUNDS, aladin.WIDTH)
    hours = [h for h in dwd.HOURS if max_hours is None or h <= max_hours]
    if job in ("typ",):
        hours = [h for h in hours if h > 0]
    seats = aladin.load_points() if job in POINT_JOBS else []
    s_lat = np.array([s["lat"] for s in seats])
    s_lon = np.array([s["lon"] for s in seats])
    lut = np.zeros(256, np.uint8)
    for code, cat in WW_TYPE.items():
        lut[code] = cat

    def load(fh: int) -> list[np.ndarray]:
        return [grid(dwd.fetch(f, run, fh), nearest=job == "typ") for f in JOBS[job]]

    out: dict[str, dict[int, bytes]] = {}
    pts: dict[int, np.ndarray] = {}
    prev: tuple[int, np.ndarray] | None = None

    def put(layer: str, fh: int, values: np.ndarray, nearest: bool = False) -> None:
        img = sampler.nearest(values) if nearest else sampler.bilinear(values)
        out.setdefault(layer, {})[fh] = aladin.to_png(img, layer)

    def point(fh: int, field: np.ndarray, nearest: bool = False) -> None:
        if seats:
            pts[fh] = sampler.points(field, s_lat, s_lon, nearest).astype(np.float32)

    with ThreadPoolExecutor(max_workers=6) as ex:
        for fh, c in zip(hours, ex.map(load, hours)):
            if job == "zrazky":
                acc = np.maximum(np.nan_to_num(c[0]), 0)
                if prev is not None:
                    dt = fh - prev[0]
                    amount = np.maximum(acc - prev[1], 0)
                    put("zrazky", fh, amount / dt)
                    put("zrazky_sum", fh, acc)
                    point(fh, amount)  # množstvo za krok; na hodiny sa rozdelí v hourly_points
                prev = (fh, acc)
            elif job == "sneh_novy":
                acc = np.maximum(np.nan_to_num(c[0]) + np.nan_to_num(c[1]), 0)
                if fh > 0:
                    put(job, fh, acc)  # 1 mm vody ≈ 1 cm snehu (ako ALADIN)
                    point(fh, acc)
            elif job == "typ":
                cat = lut[np.clip(np.rint(np.nan_to_num(c[0])), 0, 255).astype(np.int32)]
                put(job, fh, cat, nearest=True)
                point(fh, cat, nearest=True)
            elif job == "naraz":
                g = c[0] * 3.6
                put(job, fh, g)
                if fh > 0:
                    point(fh, g)
            elif job == "t2m":
                put(job, fh, c[0] - 273.15)
                point(fh, c[0] - 273.15)
            elif job == "sneh":
                put(job, fh, np.nan_to_num(c[0]) * 100)  # m → cm
            elif job == "oblacnost":
                put(job, fh, c[0])
                if fh > 0:
                    point(fh, c[0])
            elif job == "cape":
                put(job, fh, np.nan_to_num(c[0]))
                if fh > 0:
                    point(fh, np.nan_to_num(c[0]))
    if not out:
        raise ValueError(f"{job}: žiadne dáta")
    print(f"  {job}: {', '.join(f'{k} {len(v)} krokov' for k, v in out.items())}", flush=True)
    if pts:
        out[f"_pts_{POINT_JOBS[job]}"] = pts  # type: ignore[assignment]
    return out


def hourly_points(pts: dict[str, dict[int, np.ndarray]]) -> dict[str, dict[int, np.ndarray]]:
    """Kroky po 3 h (od +78 h) → hodinové hodnoty, aby denné súhrny ALADIN fungovali bez zmeny.

    p = množstvo za krok → rovnomerne na hodiny; t, s (okamžité/kumulované) → lineárne;
    g, c, k, n → hodnota konca kroku platí pre celý krok.
    """
    out: dict[str, dict[int, np.ndarray]] = {}
    for key, series in pts.items():
        fhs = sorted(series)
        res: dict[int, np.ndarray] = {}
        for a, b in zip([None, *fhs], fhs):
            gap = b - a if a is not None else 1
            if gap <= 1 or a is None:
                res[b] = series[b]
                continue
            for h in range(a + 1, b + 1):
                if key == "p":
                    res[h] = series[b] / gap
                elif key in ("t", "s"):
                    w = (h - a) / gap
                    res[h] = (series[a] * (1 - w) + series[b] * w).astype(np.float32)
                else:
                    res[h] = series[b]
        out[key] = res
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", help="len uložiť PNG do priečinka, nenahrávať")
    ap.add_argument("--run", help="vynútiť beh YYYYMMDDHH")
    ap.add_argument("--hours", type=int, help="max. hodina predpovede (test)")
    ap.add_argument("--force", action="store_true", help="spracovať aj keď je beh už nahratý")
    args = ap.parse_args()

    storage = None
    if not args.out:
        token = os.environ.get("ALADIN_UPLOAD_TOKEN")
        if not token:
            print("Chýba ALADIN_UPLOAD_TOKEN.", file=sys.stderr)
            return 1
        storage = aladin.Storage(os.environ.get("ALADIN_SITE") or "https://swsko.sk", token)
        storage.ensure_bucket()

    run = args.run or dwd.latest_complete_run([(f, None) for f in FIELDS])
    if not run:
        print("Žiadny úplný beh ICON-EU.")
        return 0
    old = storage.get_manifest(MANIFEST) if storage else None
    if old and old.get("run_id") == run and not args.force:
        print(f"Beh {run} je už spracovaný.")
        return 0

    print(f"Spracúvam ICON-EU {run}", flush=True)
    t0 = time.time()
    results: dict[str, dict[int, bytes]] = {}
    with ProcessPoolExecutor(max_workers=min(len(JOBS), os.cpu_count() or 2)) as ex:
        futs = [ex.submit(run_job, job, run, args.hours) for job in JOBS]
        for fut in futs:
            results.update(fut.result())
    print(f"Hotovo za {time.time() - t0:.0f} s", flush=True)

    rt = dwd.run_time(run)
    pts = hourly_points({k[5:]: results.pop(k) for k in [k for k in results if k.startswith("_pts_")]})  # type: ignore[arg-type]
    n_seats = len(aladin.load_seats())
    point_days = aladin.district_days(rt, pts, aladin.load_points())
    now = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    districts = {
        "run": rt.isoformat().replace("+00:00", "Z"),
        "generated": now,
        "districts": point_days[:n_seats],
        "stations": [{"id": st["id"], **row} for st, row in zip(aladin.load_eval_stations(), point_days[n_seats:])],
        "hourly": aladin.district_hours(rt, pts, aladin.load_seats()),
    }
    prefix = f"{PREFIX}/runs/{run}"
    files = {f"{prefix}/{layer}/{fh:03d}.png": png for layer, frames in results.items() for fh, png in frames.items()}
    manifest = {
        "run_id": run,
        "run": rt.isoformat().replace("+00:00", "Z"),
        "generated": now,
        "bounds": [[aladin.SOUTH, aladin.WEST], [aladin.NORTH, aladin.EAST]],
        "path": prefix,
        "layers": {
            layer: {
                "label": spec["label"],
                "unit": spec["unit"],
                "kind": spec.get("kind", "classes"),
                "hours": sorted(results.get(layer, {})),
                "legend": [
                    {"v": item[0], "c": item[1], **({"t": item[2]} if len(item) > 2 else {})} for item in spec["legend"]
                ],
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
            with open(dst, "wb") as f:
                f.write(data)
        with open(os.path.join(args.out, MANIFEST), "w", encoding="utf-8") as f:
            json.dump(manifest, f, ensure_ascii=False, indent=1)
        with open(os.path.join(args.out, DISTRICTS), "w", encoding="utf-8") as f:
            json.dump(districts, f, ensure_ascii=False)
        return 0

    assert storage
    with ThreadPoolExecutor(max_workers=8) as ex:
        list(ex.map(lambda kv: storage.put(kv[0], kv[1]), files.items()))
    storage.put(DISTRICTS, json.dumps(districts, ensure_ascii=False).encode())
    storage.put(MANIFEST, json.dumps(manifest, ensure_ascii=False).encode())
    print("Nahraté.", flush=True)

    if old and old.get("path") and old.get("path") != prefix:
        stale = [f"{old['path']}/{layer}/{fh:03d}.png" for layer, l in old.get("layers", {}).items() for fh in l["hours"]]
        storage.delete(stale)
        print(f"Zmazaný starý beh {old.get('run_id')} ({len(stale)} súborov).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
