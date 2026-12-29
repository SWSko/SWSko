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
from datetime import datetime, timedelta, timezone

import numpy as np

import dwd  # noqa: E402  (pridá scripts/aladin do sys.path)
import process as aladin  # scripts/aladin/process.py
import extra  # vrstvy len pre admin

# --model: icon-eu (predvolené), icon (globálny do +180 h), aicon, icon-art-eu (len prach)
MODEL_NAMES = {"icon-eu": "ICON-EU", "icon": "ICON (globálny)", "aicon": "AICON", "icon-art-eu": "ICON-ART-EU"}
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
PUBLIC_JOBS = set(JOBS)
JOBS.update(extra.EXTRA_JOBS)
LAYERS.update(extra.EXTRA_LAYERS)
FIELDS = sorted({f for fs in JOBS.values() for f in fs})
POINT_JOBS = {**aladin.POINT_JOBS, **extra.EXTRA_POINTS}  # t, p, s, g, c, k, n + x, m


def model_jobs(model: str, available: set[str]) -> list[str]:
    """Úlohy, ktorých všetky polia model na serveri má; ICON-ART len prach, ostatné bez prachu."""
    names = [j for j in JOBS if (j in extra.DUST_JOBS) == (model == "icon-art-eu")]
    return [j for j in names if all(f.split("/")[0] in available for f in JOBS[j])]


def available_fields() -> set[str]:
    import re

    html = dwd.get(f"{dwd.BASE}/", 30).decode("utf-8", "replace")
    return set(re.findall(r'href="([A-Za-z0-9_.]+)/"', html))


def run_job(model: str, job: str, run: str, max_hours: int | None) -> dict[str, dict[int, bytes]]:
    try:
        return _run_job(model, job, run, max_hours)
    except Exception as e:  # HTTPError a pod. sa nedajú preniesť z procesu (pickle) → čitateľná chyba
        raise RuntimeError(f"{job}: {type(e).__name__}: {e}") from None


def _run_job(model: str, job: str, run: str, max_hours: int | None) -> dict[str, dict[int, bytes]]:
    dwd.use(model)
    grid = dwd.regridder(run, BOUNDS)
    sampler = dwd.LatLonSampler(grid, BOUNDS, aladin.WIDTH)
    hours = [h for h in dwd.HOURS if max_hours is None or h <= max_hours]
    if job in ("typ", "naraz"):  # nárazy a počasie nemajú krok 0 (globálny ICON ich nevydáva)
        hours = [h for h in hours if h > 0]
    listed = dwd.list_steps(JOBS[job][0], run)
    if listed:  # niektoré modely (AICON) nemajú všetky kroky, napr. zrážky a tlak bez kroku 0
        hours = [h for h in hours if h in listed]
    seats = aladin.load_points() if job in POINT_JOBS else []
    if seats and model == "icon-eu":  # predpoveď pre obce len z verejného modelu
        seats = seats + aladin.load_obce()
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
    state: dict = {}

    def put(layer: str, fh: int, values: np.ndarray, nearest: bool = False) -> None:
        img = sampler.nearest(values) if nearest else sampler.bilinear(values)
        out.setdefault(layer, {})[fh] = aladin.to_png(img, layer)

    def point(fh: int, field: np.ndarray, nearest: bool = False) -> None:
        if seats:
            pts[fh] = sampler.points(field, s_lat, s_lon, nearest).astype(np.float32)

    with ThreadPoolExecutor(max_workers=6) as ex:
        for fh, c in zip(hours, ex.map(load, hours)):
            if job not in PUBLIC_JOBS:
                layers, vec, pt = extra.step(job, fh, c, state)
                for layer, values in layers.items():
                    out.setdefault(layer, {})[fh] = extra.to_png(sampler.bilinear(values), layer)
                if vec is not None:
                    out.setdefault(f"_vec_{job}", {})[fh] = extra.vector_png(sampler, *vec, BOUNDS)
                if pt is not None:
                    point(fh, pt)
                continue
            if job == "zrazky":
                acc = np.maximum(np.nan_to_num(c[0]), 0)
                if prev is None and fh > 0:  # bez kroku 0: súčet od začiatku behu je tam nulový
                    prev = (0, np.zeros_like(acc))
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
                put("naraz_iso", fh, g)  # admin: s izočiarami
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
    if not out and not pts:
        raise ValueError(f"{job}: žiadne dáta")
    print(f"  {job}: {', '.join(f'{k} {len(v)} krokov' for k, v in out.items()) or f'body {len(pts)} krokov'}", flush=True)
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


def refine_extremes(rt: datetime, pts: dict[str, dict[int, np.ndarray]], point_days: list[dict]) -> None:
    """Denné maximum z TMAX_2M (extrém za každý krok) namiesto hodinových hodnôt.

    Krok patrí k dňu, v ktorom sa končí (ako zrážky v district_days); deň musí mať aspoň MIN_DAY_HOURS krokov.
    """
    for key, field, pick in (("x", "tmax", max),):
        series = pts.get(key, {})
        by_day: dict[str, list[np.ndarray]] = {}
        for fh in sorted(series):
            if fh == 0:
                continue
            day = aladin.local_time(rt + timedelta(hours=fh) - timedelta(minutes=30)).date().isoformat()
            by_day.setdefault(day, []).append(series[fh])
        for i, point in enumerate(point_days):
            for row in point["days"]:
                vals = by_day.get(row["date"], [])
                if len(vals) >= aladin.MIN_DAY_HOURS:
                    row[field] = round(float(pick(v[i] for v in vals)), 1)


def model_heights(run: str) -> np.ndarray:
    """Terén modelu v obciach [m]."""
    obce = aladin.load_obce()
    grid = dwd.regridder(run, BOUNDS)
    sampler = dwd.LatLonSampler(grid, BOUNDS, aladin.WIDTH)
    lat, lon = (np.array([o[k] for o in obce]) for k in ("lat", "lon"))
    return sampler.points(grid(dwd.fetch("HSURF", run, 0)), lat, lon)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", help="len uložiť PNG do priečinka, nenahrávať")
    ap.add_argument("--run", help="vynútiť beh YYYYMMDDHH")
    ap.add_argument("--hours", type=int, help="max. hodina predpovede (test)")
    ap.add_argument("--force", action="store_true", help="spracovať aj keď je beh už nahratý")
    ap.add_argument("--model", default="icon-eu", choices=tuple(MODEL_NAMES))
    args = ap.parse_args()
    dwd.use(args.model)
    name = MODEL_NAMES[args.model]
    MANIFEST = f"{args.model}/latest.json"
    DISTRICTS = f"{args.model}/districts.json"
    jobs = model_jobs(args.model, available_fields())
    with_districts = "t2m" in jobs and "zrazky" in jobs and "naraz" in jobs
    print(f"{name}: úlohy {', '.join(jobs)}", flush=True)

    storage = None
    if not args.out:
        token = os.environ.get("ALADIN_UPLOAD_TOKEN")
        if not token:
            print("Chýba ALADIN_UPLOAD_TOKEN.", file=sys.stderr)
            return 1
        storage = aladin.Storage(os.environ.get("ALADIN_SITE") or "https://swsko.sk", token)
        storage.ensure_bucket()

    run = args.run or dwd.latest_complete_run([(f, None) for f in JOBS[jobs[0]]] + [(f, None) for f in JOBS[jobs[-1]]])
    if not run:
        print(f"Žiadny úplný beh {name}.")
        return 0
    old = storage.get_manifest(MANIFEST) if storage else None
    if old and old.get("run_id") == run and not args.force:
        print(f"Beh {run} je už spracovaný.")
        return 0

    print(f"Spracúvam {name} {run}", flush=True)
    t0 = time.time()
    results: dict[str, dict[int, bytes]] = {}
    with ProcessPoolExecutor(max_workers=min(len(jobs), os.cpu_count() or 2)) as ex:
        futs = [ex.submit(run_job, args.model, job, run, args.hours) for job in jobs]
        for job, fut in zip(jobs, futs):
            try:
                results.update(fut.result())
            except Exception as e:
                if args.model == "icon-eu":  # verejný model: radšej nič ako neúplný beh
                    raise
                print(f"  {job} zlyhal, vynechaný: {e}", flush=True)
                with_districts = with_districts and job not in ("t2m", "zrazky", "naraz")
    print(f"Hotovo za {time.time() - t0:.0f} s", flush=True)
    if not any(k for k in results if not k.startswith("_")):
        print("Žiadna vrstva sa nespracovala.", file=sys.stderr)
        return 1

    rt = dwd.run_time(run)
    vectors = {k[5:]: results.pop(k) for k in [k for k in results if k.startswith("_vec_")]}
    pts = hourly_points({k[5:]: results.pop(k) for k in [k for k in results if k.startswith("_pts_")]})  # type: ignore[arg-type]
    n_seats = len(aladin.load_seats())
    now = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    districts = None
    obce: dict[str, bytes] = {}
    if with_districts:
        if args.model == "icon-eu":
            dz = aladin.altitude_diff(lambda: model_heights(run))
            obce = aladin.obec_files(rt, pts, refine_extremes, dz)
        point_days = aladin.district_days(rt, pts, aladin.load_points())
        refine_extremes(rt, pts, point_days)
        districts = {
            "run": rt.isoformat().replace("+00:00", "Z"),
            "generated": now,
            "districts": point_days[:n_seats],
            "stations": [{"id": st["id"], **row} for st, row in zip(aladin.load_eval_stations(), point_days[n_seats:])],
            "hourly": aladin.district_hours(rt, pts, aladin.load_seats()),
        }
    prefix = f"{args.model}/runs/{run}"
    files = {f"{prefix}/{layer}/{fh:03d}.png": png for layer, frames in results.items() for fh, png in frames.items()}
    vec_files = {f"{prefix}/{layer}/{fh:03d}_v.png": png for layer, frames in vectors.items() for fh, png in frames.items()}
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
                **{k: spec[k] for k in ("style", "range", "note", "tick") if k in spec},
                **({"vectors": True} if layer in vectors else {}),
            }
            for layer, spec in LAYERS.items()
            if results.get(layer)
        },
    }
    print(f"{len(files)} obrázkov, {sum(map(len, files.values())) / 1e6:.1f} MB", flush=True)

    if args.out:
        obce_out = {f"{args.model}/{path}": data for path, data in obce.items()}
        for path, data in {**files, **vec_files, **obce_out}.items():
            dst = os.path.join(args.out, path)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            with open(dst, "wb") as f:
                f.write(data)
        os.makedirs(os.path.join(args.out, args.model), exist_ok=True)
        with open(os.path.join(args.out, MANIFEST), "w", encoding="utf-8") as f:
            json.dump(manifest, f, ensure_ascii=False, indent=1)
        if districts:
            with open(os.path.join(args.out, DISTRICTS), "w", encoding="utf-8") as f:
                json.dump(districts, f, ensure_ascii=False)
        return 0

    assert storage
    with ThreadPoolExecutor(max_workers=8) as ex:
        list(ex.map(lambda kv: storage.put(kv[0], kv[1]), files.items()))
        # šípky vetra sú doplnok: keď ich server neprijme, vrstva ostane bez nich
        try:
            list(ex.map(lambda kv: storage.put(kv[0], kv[1]), vec_files.items()))
        except RuntimeError as e:
            print(f"Šípky vetra sa nenahrali ({e}).", flush=True)
            for layer in vectors:
                manifest["layers"].get(layer, {}).pop("vectors", None)
    if districts:
        blob = json.dumps(districts, ensure_ascii=False).encode()
        storage.put(DISTRICTS, blob)
        # archív behu pre spätné vyhodnotenie predpovedí (server maže kópie staršie ako 3 dni)
        storage.put(f"{args.model}/districts/{run}.json", blob)
        aladin.put_obce(storage, obce, f"{args.model}/")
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
