"""
ICON-D2 2,2 km a ICON-D2-RUC (DWD open data) → PNG vrstvy pre admin (/admin/model-icon-d2).

Rovnaké základné vrstvy ako ALADIN (zrážky, typ, CAPE, nárazy, teplota, sneh, oblačnosť) a navyše
búrkové polia, ktoré ICON-EU nemá: simulovaný radar (max. zo 4 snímok po 15 min za hodinu),
helicita výstupného prúdu UH_MAX (rotujúce búrky), potenciál bleskov LPI_MAX, index superciel
SDI_2, najsilnejší výstupný prúd W_CTMAX a vrchol odrazivosti 18 dBZ (ECHOTOP).

ICON-D2 pokrýva len územie po ~20,5° v. d. – výrez je stredná Európa (východ SK chýba).
  ICON-D2      každé 3 h do +48 h   → icon-d2/latest.json
  ICON-D2-RUC  každú hodinu do +27 h → icon-d2-ruc/latest.json

Lokálny test:  python scripts/icon/icon_d2.py --model icon-d2 --out tmp/d2 --hours 3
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
from icon_maps import WW_TYPE

BOUNDS = (6.0, 20.5, 45.0, 52.0)  # stredná Európa; ICON-D2 siaha po ~20,5° v. d.
WIDTH = 2000

LAYERS: dict[str, dict] = {k: dict(aladin.LAYERS[k]) for k in (
    "radar", "zrazky", "zrazky_sum", "typ", "cape", "naraz", "t2m", "sneh_novy", "sneh", "oblacnost",
)}
LAYERS["radar"]["label"] = "Simulovaný radar (max. zo 4 snímok po 15 min, prepočet na mm/h)"
LAYERS["cape"]["label"] = "CAPE ML (energia pre búrky)"
LAYERS.update({
    "uh_max": {
        "label": "Helicita výstupného prúdu 2–5 km (max. za hodinu – rotujúce búrky)",
        "unit": "m²/s²",
        "legend": [
            (25, "#ffe066"), (50, "#fcc419"), (75, "#ff922b"), (100, "#f76707"), (150, "#e03131"),
            (200, "#c2255c"), (300, "#9c36b5"), (400, "#5f3dc4"),
        ],
    },
    "lpi_max": {
        "label": "Potenciál bleskov LPI (max. za hodinu)",
        "unit": "J/kg",
        "legend": [
            (0.5, "#fff3bf"), (1, "#ffe066"), (2, "#fcc419"), (5, "#ff922b"), (10, "#f76707"),
            (20, "#e03131"), (40, "#c2255c"), (70, "#9c36b5"),
        ],
    },
    "sdi_2": {
        "label": "Index superciel SDI-2 (rotácia v hlbokej vrstve)",
        "unit": "10⁻³ s⁻¹",
        "legend": [
            (0.5, "#fff3bf"), (1, "#ffe066"), (2, "#fcc419"), (3, "#ff922b"), (4, "#f76707"),
            (5, "#e03131"), (7, "#c2255c"), (10, "#9c36b5"),
        ],
    },
    "w_ctmax": {
        "label": "Najsilnejší výstupný prúd v stĺpci (max. za hodinu)",
        "unit": "m/s",
        "legend": [
            (2, "#e7f5ff"), (5, "#a5d8ff"), (10, "#74c0fc"), (15, "#94d82d"), (20, "#ffe066"),
            (25, "#ffa94d"), (30, "#ff6b6b"), (40, "#c2255c"), (50, "#9c36b5"),
        ],
    },
    "echotop": {
        "label": "Vrchol odrazivosti 18 dBZ (výška oblakov s dažďom)",
        "unit": "km",
        "legend": [
            (2, "#e7f5ff"), (4, "#a5d8ff"), (6, "#74c0fc"), (8, "#94d82d"), (10, "#ffe066"),
            (12, "#ffa94d"), (14, "#ff6b6b"), (16, "#c2255c"),
        ],
    },
})
for _k, _v in LAYERS.items():
    aladin.LAYERS.setdefault(_k, _v)

# úloha → polia ICON-D2
JOBS: dict[str, list[str]] = {
    "radar": ["DBZ_CMAX"],
    "zrazky": ["TOT_PREC"],
    "typ": ["WW"],
    "cape": ["CAPE_ML"],
    "naraz": ["VMAX_10M"],
    "t2m": ["T_2M"],
    "sneh_novy": ["SNOW_GSP", "SNOW_CON"],
    "sneh": ["H_SNOW"],
    "oblacnost": ["CLCT"],
    "uh_max": ["UH_MAX"],
    "lpi_max": ["LPI_MAX"],
    "sdi_2": ["SDI_2"],
    "w_ctmax": ["W_CTMAX"],
    "echotop": ["ECHOTOP/lvt1/25/lv1/18"],
}


def dbz_to_mmh(dbz: np.ndarray) -> np.ndarray:
    """Marshall–Palmer Z = 200·R^1,6; pod 5 dBZ nič."""
    z = np.power(10.0, np.nan_to_num(dbz, nan=-99) / 10)
    return np.where(dbz >= 5, np.power(z / 200, 1 / 1.6), 0).astype(np.float32)


def png(values: np.ndarray, layer: str, sampler: dwd.LatLonSampler, nearest: bool = False) -> bytes:
    img = sampler.nearest(values) if nearest else sampler.bilinear(values)
    return aladin.to_png(np.where(np.isfinite(img), img, -1e9), layer)  # NaN = mimo oblasti modelu


def run_job(model: str, job: str, run: str, max_hours: int | None) -> dict[str, dict[int, bytes]]:
    dwd.use(model)
    grid = dwd.regridder(run, BOUNDS)
    sampler = dwd.LatLonSampler(grid, BOUNDS, WIDTH)
    hours = [h for h in dwd.HOURS if (max_hours is None or h <= max_hours)]
    if job not in ("t2m", "sneh", "oblacnost", "zrazky", "sneh_novy"):
        hours = [h for h in hours if h > 0]
    lut = np.zeros(256, np.uint8)
    for code, cat in WW_TYPE.items():
        lut[code] = cat

    def load(fh: int) -> list[np.ndarray] | None:
        try:
            if job == "radar":  # najvyššia odrazivosť zo snímok h-1:15, :30, :45 a h:00
                frames = [(fh - 1, 15), (fh - 1, 30), (fh - 1, 45), (fh, 0)]
                return [np.fmax.reduce([grid(dwd.fetch("DBZ_CMAX", run, h, minute=m)) for h, m in frames])]
            if job == "sneh_novy" and dwd.MODEL == "icon-d2-ruc":  # RUC nemá SNOW_CON (bez konvekčnej schémy)
                return [grid(dwd.fetch("SNOW_GSP", run, fh))]
            return [grid(dwd.fetch(f, run, fh), nearest=job == "typ") for f in JOBS[job]]
        except Exception as e:  # pole v tomto behu chýba (napr. RUC nemá všetko) → krok sa vynechá
            print(f"  {job} +{fh}: {e}", flush=True)
            return None

    out: dict[str, dict[int, bytes]] = {}
    prev: tuple[int, np.ndarray] | None = None

    def put(layer: str, fh: int, values: np.ndarray, nearest: bool = False) -> None:
        out.setdefault(layer, {})[fh] = png(values, layer, sampler, nearest)

    with ThreadPoolExecutor(max_workers=6) as ex:
        for fh, c in zip(hours, ex.map(load, hours)):
            if c is None:
                continue
            if job == "radar":
                put(job, fh, dbz_to_mmh(c[0]))
            elif job == "zrazky":
                acc = np.maximum(c[0], 0)
                if prev is not None:
                    put("zrazky", fh, np.maximum(acc - prev[1], 0) / (fh - prev[0]))
                    put("zrazky_sum", fh, acc)
                prev = (fh, acc)
            elif job == "typ":
                put(job, fh, lut[np.clip(np.rint(np.nan_to_num(c[0])), 0, 255).astype(np.int32)], nearest=True)
            elif job == "cape":
                put(job, fh, c[0])
            elif job == "naraz":
                put(job, fh, c[0] * 3.6)
            elif job == "t2m":
                put(job, fh, c[0] - 273.15)
            elif job == "sneh_novy":
                if fh > 0:
                    put(job, fh, np.maximum(sum(c), 0))
            elif job == "sneh":
                put(job, fh, c[0] * 100)
            elif job == "oblacnost":
                put(job, fh, c[0])
            elif job == "uh_max":
                put(job, fh, np.maximum(c[0], 0))
            elif job in ("lpi_max", "w_ctmax"):
                put(job, fh, c[0])
            elif job == "sdi_2":
                put(job, fh, c[0] * 1000)
            elif job == "echotop":
                p = c[0]  # tlak vrcholu odrazivosti (Pa) → výška v štandardnej atmosfére (km)
                h = 44.33 * (1 - np.power(np.clip(p, 1, None) / 101325, 0.1903))
                put(job, fh, np.where(p > 0, h, np.nan))
    print(f"  {job}: {', '.join(f'{k} {len(v)} h' for k, v in out.items()) or 'nič'}", flush=True)
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default="icon-d2", choices=("icon-d2", "icon-d2-ruc"))
    ap.add_argument("--out", help="len uložiť PNG do priečinka, nenahrávať")
    ap.add_argument("--run", help="vynútiť beh YYYYMMDDHH")
    ap.add_argument("--hours", type=int, help="max. hodina predpovede (test)")
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    dwd.use(args.model)
    prefix_root = args.model
    manifest_path = f"{prefix_root}/latest.json"

    storage = None
    if not args.out:
        token = os.environ.get("ALADIN_UPLOAD_TOKEN")
        if not token:
            print("Chýba ALADIN_UPLOAD_TOKEN.", file=sys.stderr)
            return 1
        storage = aladin.Storage(os.environ.get("ALADIN_SITE") or "https://swsko.sk", token)
        storage.ensure_bucket()

    run = args.run or dwd.latest_complete_run([("T_2M", None), ("TOT_PREC", None), ("DBZ_CMAX", None)])
    if not run:
        print(f"Žiadny úplný beh {args.model}.")
        return 0
    old = storage.get_manifest(manifest_path) if storage else None
    if old and old.get("run_id") == run and not args.force:
        print(f"Beh {run} je už spracovaný.")
        return 0

    print(f"Spracúvam {args.model} {run}", flush=True)
    t0 = time.time()
    results: dict[str, dict[int, bytes]] = {}
    with ProcessPoolExecutor(max_workers=min(len(JOBS), os.cpu_count() or 2)) as ex:
        futs = [ex.submit(run_job, args.model, job, run, args.hours) for job in JOBS]
        for fut in futs:
            results.update(fut.result())
    print(f"Hotovo za {time.time() - t0:.0f} s", flush=True)

    rt = dwd.run_time(run)
    prefix = f"{prefix_root}/runs/{run}"
    files = {f"{prefix}/{layer}/{fh:03d}.png": data for layer, frames in results.items() for fh, data in frames.items()}
    manifest = {
        "run_id": run,
        "run": rt.isoformat().replace("+00:00", "Z"),
        "generated": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
        "bounds": [[BOUNDS[2], BOUNDS[0]], [BOUNDS[3], BOUNDS[1]]],
        "path": prefix,
        "layers": {
            layer: {
                "label": spec["label"],
                "unit": spec["unit"],
                "kind": spec.get("kind", "classes"),
                "hours": sorted(results.get(layer, {})),
                "legend": [
                    {"v": it[0], "c": it[1], **({"t": it[2]} if len(it) > 2 else {})} for it in spec["legend"]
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
            with open(dst, "wb") as f:
                f.write(data)
        with open(os.path.join(args.out, manifest_path), "w", encoding="utf-8") as f:
            json.dump(manifest, f, ensure_ascii=False, indent=1)
        return 0

    assert storage
    with ThreadPoolExecutor(max_workers=8) as ex:
        list(ex.map(lambda kv: storage.put(kv[0], kv[1]), files.items()))
    storage.put(manifest_path, json.dumps(manifest, ensure_ascii=False).encode())
    print("Nahraté.", flush=True)
    if old and old.get("path") and old.get("path") != prefix:
        stale = [f"{old['path']}/{layer}/{fh:03d}.png" for layer, l in old.get("layers", {}).items() for fh in l["hours"]]
        storage.delete(stale)
        print(f"Zmazaný starý beh {old.get('run_id')} ({len(stale)} súborov).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
