"""
ICON-EU-EPS (40 členov ansámblu, DWD open data) → pravdepodobnostné mapy pre admin.

Pre 24-hodinové okná končiace o +24, +48 … +120 h:
  p_r1 / p_r10 / p_r25   pravdepodobnosť zrážok ≥ 1 / 10 / 25 mm za 24 h
  p_s5                   pravdepodobnosť nového snehu ≥ 5 cm (≈ 5 mm vody v snehu)
  p_g60 / p_g90          pravdepodobnosť nárazov vetra ≥ 60 / 90 km/h
  p_cape                 pravdepodobnosť CAPE ≥ 1000 J/kg (podmienky pre silné búrky)
  r_mean / r_p90         priemer ansámblu a 90. percentil (horný scenár) zrážok za 24 h

Výstup: icon-eu-eps/latest.json a icon-eu-eps/runs/<beh>/<vrstva>/<koniec okna>.png

Lokálny test:  python scripts/icon/icon_eps.py --out tmp/eps --members 5 --windows 1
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

MODEL = "icon-eu-eps"
BOUNDS = (aladin.WEST, aladin.EAST, aladin.SOUTH, aladin.NORTH)
WIDTH = aladin.WIDTH
MEMBERS = 40
WINDOW = 24
ENDS = (24, 48, 72, 96, 120)

PROB_LEGEND = [
    (5, "#e7f5ff"), (10, "#a5d8ff"), (20, "#74c0fc"), (30, "#94d82d"), (40, "#ffe066"),
    (50, "#ffa94d"), (60, "#ff6b6b"), (70, "#e03131"), (80, "#c2255c"), (90, "#9c36b5"),
]


def _prob(label: str) -> dict:
    return {"label": f"{label} – pravdepodobnosť za 24 h do zobrazeného času", "unit": "%", "legend": PROB_LEGEND}


LAYERS: dict[str, dict] = {
    "p_r1": _prob("Zrážky ≥ 1 mm"),
    "p_r10": _prob("Zrážky ≥ 10 mm"),
    "p_r25": _prob("Zrážky ≥ 25 mm"),
    "p_s5": _prob("Nový sneh ≥ 5 cm"),
    "p_g60": _prob("Nárazy vetra ≥ 60 km/h"),
    "p_g90": _prob("Nárazy vetra ≥ 90 km/h"),
    "p_cape": _prob("CAPE ≥ 1000 J/kg"),
    "r_mean": {
        "label": "Zrážky za 24 h – priemer 40 členov ansámblu",
        "unit": "mm",
        "legend": aladin.LAYERS["zrazky_sum"]["legend"],
    },
    "r_p90": {
        "label": "Zrážky za 24 h – 90. percentil (horný scenár)",
        "unit": "mm",
        "legend": aladin.LAYERS["zrazky_sum"]["legend"],
    },
}
for _k, _v in LAYERS.items():
    aladin.LAYERS.setdefault(_k, _v)

# úloha → (pole ICON, spôsob: "acc" rozdiel akumulácie, "max" maximum krokov v okne)
JOBS: dict[str, tuple[str, str]] = {
    "zrazky": ("TOT_PREC", "acc"),
    "sneh": ("SNOW_GSP", "acc"),
    "naraz": ("VMAX_10M", "max"),
    "cape": ("CAPE_ML", "max"),
}


def window_steps(var: str, run: str, kind: str, ends: tuple[int, ...]) -> dict[int, list[int]]:
    """Koniec okna → kroky, ktoré treba stiahnuť (pri akumulácii začiatok a koniec)."""
    steps = dwd.list_steps(var, run, member=1)
    out = {}
    for end in ends:
        start = end - WINDOW
        if kind == "acc":
            if start in steps and end in steps:
                out[end] = [start, end]
        else:
            inside = sorted(s for s in steps if start < s <= end)
            if inside:
                out[end] = inside
    return out


def run_job(job: str, run: str, members: int, ends: tuple[int, ...]) -> dict[str, dict[int, bytes]]:
    dwd.use(MODEL)
    var, kind = JOBS[job]
    grid = dwd.regridder(run, BOUNDS, member=1)
    sampler = dwd.LatLonSampler(grid, BOUNDS, WIDTH)
    plan = window_steps(var, run, kind, ends)
    needed = sorted({s for steps in plan.values() for s in steps})
    tasks = [(m, s) for m in range(1, members + 1) for s in needed]

    def load(task: tuple[int, int]) -> np.ndarray | None:
        m, s = task
        try:
            return grid(dwd.fetch(var, run, s, member=m))
        except Exception as e:
            print(f"  {job} člen {m} +{s}: {e}", flush=True)
            return None

    with ThreadPoolExecutor(max_workers=16) as ex:
        fields = dict(zip(tasks, ex.map(load, tasks)))

    out: dict[str, dict[int, bytes]] = {}

    def put(layer: str, end: int, values: np.ndarray) -> None:
        out.setdefault(layer, {})[end] = aladin.to_png(sampler.bilinear(values), layer)

    for end, steps in plan.items():
        ens = []
        for m in range(1, members + 1):
            vals = [fields.get((m, s)) for s in steps]
            if any(v is None for v in vals):
                continue
            ens.append(np.maximum(vals[1] - vals[0], 0) if kind == "acc" else np.fmax.reduce(vals))
        if len(ens) < max(1, members * 3 // 4):  # príliš veľa chýbajúcich členov → okno vynecháme
            print(f"  {job} +{end}: len {len(ens)} členov, vynechané", flush=True)
            continue
        e = np.stack(ens)

        def prob(mask: np.ndarray) -> np.ndarray:
            # +0,01: podiel členov padne presne na hranicu triedy (20 %, 40 % …) – bez posunu
            # by zaokrúhlenie pri interpolácii robilo na mape šrafovanie
            return mask.mean(axis=0) * 100 + 0.01

        if job == "zrazky":
            put("p_r1", end, prob(e >= 1))
            put("p_r10", end, prob(e >= 10))
            put("p_r25", end, prob(e >= 25))
            put("r_mean", end, e.mean(axis=0))
            put("r_p90", end, np.percentile(e, 90, axis=0))
        elif job == "sneh":
            put("p_s5", end, prob(e >= 5))
        elif job == "naraz":
            put("p_g60", end, prob(e * 3.6 >= 60))
            put("p_g90", end, prob(e * 3.6 >= 90))
        elif job == "cape":
            put("p_cape", end, prob(e >= 1000))
    print(f"  {job}: {len(tasks)} súborov, okná {sorted(plan)}", flush=True)
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", help="len uložiť PNG do priečinka, nenahrávať")
    ap.add_argument("--run", help="vynútiť beh YYYYMMDDHH")
    ap.add_argument("--members", type=int, default=MEMBERS, help="počet členov (test)")
    ap.add_argument("--windows", type=int, default=len(ENDS), help="počet 24 h okien (test)")
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    dwd.use(MODEL)
    manifest_path = f"{MODEL}/latest.json"
    ends = ENDS[: args.windows]

    storage = None
    if not args.out:
        token = os.environ.get("ALADIN_UPLOAD_TOKEN")
        if not token:
            print("Chýba ALADIN_UPLOAD_TOKEN.", file=sys.stderr)
            return 1
        storage = aladin.Storage(os.environ.get("ALADIN_SITE") or "https://swsko.sk", token)
        storage.ensure_bucket()

    run = args.run or dwd.latest_complete_run([("TOT_PREC", None), ("VMAX_10M", None)], member=MEMBERS)
    if not run:
        print("Žiadny úplný beh ICON-EU-EPS.")
        return 0
    old = storage.get_manifest(manifest_path) if storage else None
    if old and old.get("run_id") == run and not args.force:
        print(f"Beh {run} je už spracovaný.")
        return 0

    print(f"Spracúvam ICON-EU-EPS {run}", flush=True)
    t0 = time.time()
    results: dict[str, dict[int, bytes]] = {}
    with ProcessPoolExecutor(max_workers=len(JOBS)) as ex:
        futs = [ex.submit(run_job, job, run, args.members, ends) for job in JOBS]
        for fut in futs:
            for layer, frames in fut.result().items():
                results.setdefault(layer, {}).update(frames)
    print(f"Hotovo za {time.time() - t0:.0f} s", flush=True)

    rt = dwd.run_time(run)
    prefix = f"{MODEL}/runs/{run}"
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
                "legend": [{"v": it[0], "c": it[1]} for it in spec["legend"]],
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
