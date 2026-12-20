"""
ICON-EU a globálny ICON – výškové polia pre admin (/admin/model-icon-eu, /admin/model-dwd?m=icon),
rovnaké ako pri ALADIN.

Všetky vzorce (strih, LI, SI, WMAXSHEAR, nulová izoterma, gradienty, SB/ML/MU CAPE a CIN,
DCAPE, ECAPE, vektor strihu pre barby) sú v scripts/aladin/upper.py – tu sa len pripravia
polia ICON-EU pod rovnakými menami ako v ALADIN a zvolia hladiny, ktoré DWD vydáva.
ICON-EU po 3 h do +120 h → `icon-eu-upper/…`; globálny ICON (--model icon, 13 km) po 3 h do +120 h
a potom po 6 h do +180 h (7,5 dňa) → `icon-upper/…`. Ukladá PNG do `<prefix>/runs/<beh>/…`
a manifest `<prefix>/latest.json`.

Lokálny test bez nahrávania:  python scripts/icon/icon_upper.py --out tmp/icon-upper --hours 3
                              python scripts/icon/icon_upper.py --model icon --out tmp/icon-upper --hours 3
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
import upper  # scripts/aladin/upper.py – výpočty

STEP_H = 3

# model → výstup a hladiny (hPa, zdola nahor), ktoré DWD pre daný model vydáva
CONFIGS: dict[str, dict] = {
    # 450 a 350 hPa DWD nevydáva, pribudli 900/875/825/775
    "icon-eu": {
        "label": "ICON-EU",
        "prefix": "icon-eu-upper",
        "wind": (1000, 950, 925, 900, 875, 850, 825, 800, 775, 700, 600, 500, 400, 300),
        "temp": (1000, 950, 925, 900, 875, 850, 825, 800, 775, 700, 600, 500, 400),
        "prof": (1000, 950, 925, 900, 875, 850, 825, 800, 775, 700, 600, 500, 400, 300, 250, 200),
        "step6_from": None,
    },
    # globálny ICON: bez 875/825/775 hPa; po +120 h len každých 6 h (každé pole má ~3 MB)
    "icon": {
        "label": "ICON",
        "prefix": "icon-upper",
        "wind": (1000, 950, 925, 900, 850, 800, 700, 600, 500, 400, 300),
        "temp": (1000, 950, 925, 900, 850, 800, 700, 600, 500, 400),
        "prof": (1000, 950, 925, 900, 850, 800, 700, 600, 500, 400, 300, 250, 200),
        "step6_from": 120,
    },
}

MODEL = "icon-eu"
LABEL = "ICON-EU"
PREFIX = "icon-eu-upper"
MANIFEST = f"{PREFIX}/latest.json"
LEVEL_FIELDS: list[tuple[str, int, str]] = []


def configure(model: str) -> None:
    """Prepne model (volať aj v podprocesoch – pri spawn sa modul načíta nanovo)."""
    global MODEL, LABEL, PREFIX, MANIFEST, LEVEL_FIELDS
    c = CONFIGS[model]
    MODEL, LABEL, PREFIX = model, c["label"], c["prefix"]
    MANIFEST = f"{PREFIX}/latest.json"
    dwd.use(model)
    upper.WIND_LEVELS, upper.TEMP_LEVELS, upper.PROF_LEVELS = c["wind"], c["temp"], c["prof"]
    upper.CONV_STRIDE = 1  # mriežka 0,05°/0,1° je hrubšia ako ALADIN – konvekčné parametre v každom bode
    LEVEL_FIELDS = (
        [("FI", p, "GEOPOTENTI") for p in upper.PROF_LEVELS]
        + [("T", p, "TEMPERATUR") for p in upper.PROF_LEVELS]
        + [("RELHUM", p, "HUMI_RELAT") for p in upper.PROF_LEVELS]
        + [("U", p, "WIND_U_COM") for p in upper.WIND_LEVELS]
        + [("V", p, "WIND_V_COM") for p in upper.WIND_LEVELS]
    )


def forecast_hours(max_h: int | None) -> list[int]:
    step6 = CONFIGS[MODEL]["step6_from"]
    return [
        h
        for h in dwd.HOURS
        if h % STEP_H == 0
        and (step6 is None or h <= step6 or h % 6 == 0)
        and (max_h is None or h <= max_h)
    ]


configure("icon-eu")

SURFACE_FIELDS = ("T_2M", "TD_2M", "U_10M", "V_10M", "CAPE_ML")

_grid: dwd.Regridder | None = None


def _init(run: str, model: str = "icon-eu") -> None:
    global _grid
    configure(model)
    _grid = dwd.regridder(run, upper.BOUNDS)


def load_hour(run: str, fh: int) -> dict[str, dict[int, np.ndarray]]:
    """Polia jednej hodiny pod menami ALADIN (napr. P85000TEMPERATUR, CLSTEMPERATURE)."""
    assert _grid is not None
    jobs = [(v, p, upper.lvl(p, name)) for v, p, name in LEVEL_FIELDS] + [(v, None, v) for v in SURFACE_FIELDS]
    with ThreadPoolExecutor(max_workers=12) as ex:
        arrays = list(ex.map(lambda j: _grid(dwd.fetch(j[0], run, fh, j[1])), jobs))
    raw = {key: a for (_, _, key), a in zip(jobs, arrays)}
    u, v = raw.pop("U_10M"), raw.pop("V_10M")
    raw["CLSWIND_SPEED"] = np.hypot(u, v).astype(np.float32)
    raw["CLSWIND_DIREC"] = (np.degrees(np.arctan2(-u, -v)) % 360).astype(np.float32)  # odkiaľ fúka
    raw["CLSTEMPERATURE"] = raw.pop("T_2M")
    raw["CLSDEW_P_TEMPER"] = raw.pop("TD_2M")
    raw[upper.CAPE] = np.nan_to_num(raw.pop("CAPE_ML"))
    return {k: {fh: a} for k, a in raw.items()}


def compute(run: str, fh: int, hs: np.ndarray, sampler_bounds: tuple, width: int) -> tuple[int, dict[str, bytes], bytes]:
    assert _grid is not None
    sampler = dwd.LatLonSampler(_grid, sampler_bounds, width)
    data = load_hour(run, fh)
    res = upper.compute_hour(fh, data, hs, None)  # vietor ICON je v smere východ/sever – bez rotácie
    vec = upper.vector_png(sampler, *res.pop("_vec_mucape_strih"))
    # vietor 10 m má ICON-EU v hlavnom manifeste (extra.py) – tu ho vynecháme
    res.pop("_vec_vietor10", None)
    res.pop("vietor10", None)
    # nulovú izotermu berie admin priamo z modelu (HZEROCL v hlavnom manifeste, extra.py)
    res.pop("izoterma0", None)
    return fh, {layer: upper.to_png(sampler.bilinear(field), layer) for layer, field in res.items()}, vec


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", help="len uložiť PNG do priečinka, nenahrávať")
    ap.add_argument("--run", help="vynútiť beh YYYYMMDDHH")
    ap.add_argument("--hours", type=int, help="max. hodina predpovede (test)")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--model", choices=sorted(CONFIGS), default="icon-eu")
    args = ap.parse_args()
    configure(args.model)

    storage = None
    if not args.out:
        token = os.environ.get("ALADIN_UPLOAD_TOKEN")
        if not token:
            print("Chýba ALADIN_UPLOAD_TOKEN.", file=sys.stderr)
            return 1
        storage = aladin.Storage(os.environ.get("ALADIN_SITE") or "https://swsko.sk", token)
        storage.ensure_bucket()

    checks = [("T_2M", None), ("CAPE_ML", None), ("FI", 200), ("T", 200), ("RELHUM", 200), ("U", 300), ("V", 300)]
    run = args.run or dwd.latest_complete_run(checks)
    if not run:
        print(f"Žiadny úplný beh {LABEL}.")
        return 0
    old = storage.get_manifest(MANIFEST) if storage else None
    if old and old.get("run_id") == run and not args.force:
        print(f"Beh {run} je už spracovaný.")
        return 0

    hours = forecast_hours(args.hours)
    print(f"Spracúvam {LABEL} výškové polia {run} ({len(hours)} termínov)", flush=True)
    t0 = time.time()
    _init(run, args.model)
    hs = _grid(dwd.fetch("HSURF", run, 0))  # type: ignore[misc]  # výška terénu (m)
    results: dict[str, dict[int, bytes]] = {}
    vectors: dict[int, bytes] = {}
    with ProcessPoolExecutor(max_workers=os.cpu_count() or 2, initializer=_init, initargs=(run, args.model)) as ex:
        futs = [ex.submit(compute, run, fh, hs, upper.BOUNDS, upper.OUT_WIDTH) for fh in hours]
        for fut in futs:
            fh, pngs, vec = fut.result()
            vectors[fh] = vec
            for layer, png in pngs.items():
                results.setdefault(layer, {})[fh] = png
            print(f"  +{fh} h ({time.time() - t0:.0f} s)", flush=True)
    print(f"Spočítané {len(hours)} termínov za {time.time() - t0:.0f} s", flush=True)

    rt = dwd.run_time(run)
    prefix = f"{PREFIX}/runs/{run}"
    files = {f"{prefix}/{layer}/{fh:03d}.png": png for layer, fr in results.items() for fh, png in fr.items()}
    files.update({f"{prefix}/mucape_strih/{fh:03d}_v.png": png for fh, png in vectors.items()})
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
