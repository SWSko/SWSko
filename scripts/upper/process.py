"""
Výškové mapy: GFS (NOAA), ECMWF IFS (open data) a ICON (DWD) → mriežka 0,5° nad Európou.

Pre každý model, hladinu (850, 700, 500 hPa) a čas uloží teplotu (°C), geopotenciál (dam)
a tlak prepočítaný na hladinu mora (hPa) po 3 h do +144 h a po 6 h do +180 h. Stránka /vyskove-mapy ich len vykreslí
(plochy aj izolínie počíta prehliadač zo spojitých polí).

Hodnoty sa neprepočítavajú ani nevyhladzujú: GFS a ECMWF (0,25°) dávajú body mriežky 0,5° priamo
(každý druhý bod zdroja), ICON (natívna sieť ~13 km) sa do nich interpoluje barycentricky.

Výstup (bucket „aladin“):
  upper/{model}.json                         – meta: beh, kroky, časy platnosti, mriežka
  upper/runs/{model}/{beh}/{hladina}_{iii}.json – {t, gh, msl}: Int16 LE ×10 v base64 (NaN = −32768)
  upper/{model}-{hladina}.json               – staré 1° JSON (prechodne, kým nie je nasadený nový web)

Lokálny test bez nahrávania:  python scripts/upper/process.py --out tmp/upper --models gfs --steps 3
Zdroje: NOAA NOMADS (public domain), ECMWF open data (CC BY 4.0), DWD open data (CC BY 4.0).
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import struct
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "aladin"))
from process import Storage, http  # noqa: E402  (zdieľané nahrávanie s ALADIN)

LEVELS = (850, 700, 500)
# mriežka 0,5°: 25–75° s. š., 45° z. d.–60° v. d. (juh → sever, západ → východ)
LAT0, LON0, D = 25.0, -45.0, 0.5
LATS = LAT0 + np.arange(101) * D
LONS = LON0 + np.arange(211) * D
# staré súbory 1° (32–72° s. š., 24° z. d.–44° v. d.) – body sú podmnožinou novej mriežky
OLD_J = np.rint((np.arange(32, 73, 1.0) - LAT0) / D).astype(int)
OLD_I = np.rint((np.arange(-24, 45, 1.0) - LON0) / D).astype(int)
STEP_H = 3
MAX_H = 180
# ECMWF má po +144 h len 6-hodinové kroky – rovnaké časy pre všetky modely.
HOURS = list(range(0, 145, STEP_H)) + list(range(150, MAX_H + 1, 6))
MODELS = ("gfs", "ecmwf", "icon")
SCALE = 10  # Int16 = hodnota × 10 (presnosť 0,1 ako doteraz)

# ---------------------------------------------------------------------------
# GRIB2 – pravidelná mriežka (šablóna 3.0), balenie 5.0 (jednoduché) a 5.42 (CCSDS)
# ---------------------------------------------------------------------------


def _u(b: bytes) -> int:
    return int.from_bytes(b, "big")


def _sm(v: int, bits: int) -> int:
    """Znamienko + veľkosť (GRIB2)."""
    m = 1 << (bits - 1)
    return -(v & (m - 1)) if v & m else v


def _unpack(buf: bytes, nb: int, n: int) -> np.ndarray:
    a = np.frombuffer(buf, dtype=np.uint8)
    if nb == 0:
        return np.zeros(n, np.uint32)
    if nb == 8:
        return a[:n].astype(np.uint32)
    if nb == 16:
        return a[: 2 * n].view(">u2").astype(np.uint32)
    bits = np.unpackbits(a)[: n * nb].reshape(n, nb).astype(np.uint32)
    return (bits << np.arange(nb - 1, -1, -1, dtype=np.uint32)).sum(1, dtype=np.uint32)


def grib2_fields(data: bytes):
    """Vráti zoznam (kategória, parameter, typ hladiny, hladina, pole [lat, lon], lats, lons)."""
    out = []
    p = 0
    while p + 16 <= len(data):
        if data[p : p + 4] != b"GRIB":
            raise ValueError("poškodený GRIB2")
        total = _u(data[p + 8 : p + 16])
        msg = data[p : p + total]
        q = 16
        sec: dict[int, bytes] = {}
        while q < total - 4:
            sl = _u(msg[q : q + 4])
            n = msg[q + 4]
            sec[n] = msg[q : q + sl]
            if n == 7:
                out.append(_decode(sec))
            q += sl
        p += total
    return out


def _decode(sec: dict[int, bytes]):
    s3, s4, s5, s6, s7 = sec[3], sec[4], sec[5], sec[6], sec[7]
    if _u(s3[12:14]) != 0:
        raise ValueError("nepodporovaná mriežka")
    if s6[5] != 255:
        raise ValueError("bitmapa nie je podporovaná")
    ni, nj = _u(s3[30:34]), _u(s3[34:38])
    la1, lo1 = _sm(_u(s3[46:50]), 32) / 1e6, _sm(_u(s3[50:54]), 32) / 1e6
    di, dj = _u(s3[63:67]) / 1e6, _u(s3[67:71]) / 1e6
    scan = s3[71]
    n = ni * nj
    tpl = _u(s5[9:11])
    r = struct.unpack(">f", s5[11:15])[0]
    e = _sm(_u(s5[15:17]), 16)
    d = _sm(_u(s5[17:19]), 16)
    nb = s5[19]
    if tpl == 0:
        raw = _unpack(s7[5:], nb, n)
    elif tpl == 42:
        import imagecodecs

        flags, block, rsi = s5[21], s5[22], _u(s5[23:25])
        bpe = (nb + 7) // 8
        dec = imagecodecs.aec_decode(s7[5:], bitspersample=nb, flags=flags, blocksize=block, rsi=rsi)
        dt = {1: np.uint8, 2: ">u2", 4: ">u4"}.get(bpe)
        if dt is None:
            raise ValueError(f"CCSDS {nb} bitov nie je podporovaných")
        raw = np.frombuffer(dec, dtype=dt)[:n].astype(np.uint32)
    else:
        raise ValueError(f"nepodporované balenie 5.{tpl}")
    v = ((r + raw.astype(np.float64) * 2.0**e) / 10.0**d).reshape(nj, ni)
    # osi mriežky
    lons = (lo1 + np.arange(ni) * (di if not scan & 0x80 else -di) + 180) % 360 - 180
    lats = la1 + np.arange(nj) * (dj if scan & 0x40 else -dj)
    key = (s4[9], s4[10], s4[22], _u(s4[24:28]) * 10.0 ** (-_sm(s4[23], 8)) if s4[22] != 255 else 0)
    return (*key, v, lats, lons)


def sample(v: np.ndarray, lats: np.ndarray, lons: np.ndarray) -> np.ndarray:
    """Hodnoty v bodoch mriežky 0,5° – pri zdroji 0,25° sú to presne jeho body (bez prepočtu)."""
    jj = np.abs(lats[:, None] - LATS[None, :]).argmin(0)
    ii = np.abs(((lons[:, None] - LONS[None, :] + 180) % 360) - 180).argmin(0)
    return v[np.ix_(jj, ii)]


def rounded(a: np.ndarray) -> list:
    flat = np.round(a.ravel().astype(np.float64), 1)
    return [None if not np.isfinite(x) else float(x) for x in flat]


def packed(a: np.ndarray) -> str:
    """Pole → Int16 LE (× SCALE, NaN = −32768) v base64."""
    v = np.round(np.asarray(a, np.float64) * SCALE)
    v = np.where(np.isfinite(v), np.clip(v, -32767, 32767), -32768).astype("<i2")
    return base64.b64encode(v.tobytes()).decode()


# ---------------------------------------------------------------------------
# GFS – NOMADS GRIB filter (len výrez Európy a potrebné hladiny)
# ---------------------------------------------------------------------------

NOMADS = "https://nomads.ncep.noaa.gov"


def gfs_run() -> datetime | None:
    now = datetime.now(timezone.utc)
    base = now.replace(minute=0, second=0, microsecond=0, hour=now.hour // 6 * 6)
    for k in range(5):
        run = base - timedelta(hours=6 * k)
        d, hh = run.strftime("%Y%m%d"), run.strftime("%H")
        url = f"{NOMADS}/pub/data/nccf/com/gfs/prod/gfs.{d}/{hh}/atmos/gfs.t{hh}z.pgrb2.0p25.f{MAX_H:03d}.idx"
        status, _ = http(url, "HEAD")
        if status == 200:
            return run
    return None


def gfs_step(run: datetime, step: int) -> dict:
    d, hh = run.strftime("%Y%m%d"), run.strftime("%H")
    q = (
        f"dir=%2Fgfs.{d}%2F{hh}%2Fatmos&file=gfs.t{hh}z.pgrb2.0p25.f{step:03d}"
        "&var_HGT=on&var_TMP=on&var_PRMSL=on&lev_850_mb=on&lev_700_mb=on&lev_500_mb=on"
        "&lev_mean_sea_level=on&subregion=&toplat=75&leftlon=-45&rightlon=60&bottomlat=25"
    )
    for attempt in range(4):
        status, body = http(f"{NOMADS}/cgi-bin/filter_gfs_0p25.pl?{q}")
        if status == 200 and body[:4] == b"GRIB":
            break
        time.sleep(5 * (attempt + 1))
    else:
        raise RuntimeError(f"GFS f{step:03d}: {status}")
    out: dict = {}
    for cat, num, lt, lev, v, la, lo in grib2_fields(body):
        g = sample(v, la, lo)
        if lt == 100 and cat == 0 and num == 0:
            out[("t", int(lev / 100))] = g - 273.15
        elif lt == 100 and cat == 3 and num == 5:
            out[("gh", int(lev / 100))] = g / 10  # gpm → dam
        elif lt == 101 and cat == 3 and num == 1:
            out["msl"] = g / 100  # Pa → hPa
    return out


# ---------------------------------------------------------------------------
# ECMWF IFS 0,25° – open data, len potrebné správy cez index (Range)
# ---------------------------------------------------------------------------

ECMWF = "https://data.ecmwf.int/forecasts"


def _ec_base(run: datetime) -> str:
    d, hh = run.strftime("%Y%m%d"), run.strftime("%H")
    stream = "oper" if hh in ("00", "12") else "scda"
    return f"{ECMWF}/{d}/{hh}z/ifs/0p25/{stream}/{d}{hh}0000-{{step}}h-{stream}-fc"


def ecmwf_run() -> datetime | None:
    now = datetime.now(timezone.utc)
    base = now.replace(minute=0, second=0, microsecond=0, hour=now.hour // 6 * 6)
    for k in range(5):
        run = base - timedelta(hours=6 * k)
        status, _ = http(_ec_base(run).format(step=MAX_H) + ".index", "HEAD")
        if status == 200:
            return run
    return None


def ecmwf_step(run: datetime, step: int) -> dict:
    base = _ec_base(run).format(step=step)
    status, idx = http(base + ".index")
    if status != 200:
        raise RuntimeError(f"ECMWF index {step}: {status}")
    want = {("t", str(lv)) for lv in LEVELS} | {("gh", str(lv)) for lv in LEVELS} | {("msl", "")}
    out: dict = {}
    for line in idx.decode().splitlines():
        e = json.loads(line)
        k = (e["param"], e.get("levelist", ""))
        if k not in want:
            continue
        a, n = e["_offset"], e["_length"]
        status, body = http(base + ".grib2", headers={"Range": f"bytes={a}-{a + n - 1}"})
        if status not in (200, 206):
            raise RuntimeError(f"ECMWF {k} {step}: {status}")
        _, _, _, _, v, la, lo = grib2_fields(body)[0]
        g = sample(v, la, lo)
        if k[0] == "t":
            out[("t", int(k[1]))] = g - 273.15
        elif k[0] == "gh":
            out[("gh", int(k[1]))] = g / 10
        else:
            out["msl"] = g / 100
    return out


# ---------------------------------------------------------------------------
# ICON globálny – DWD open data (natívna sieť ~13 km → body mriežky 0,5°)
# ---------------------------------------------------------------------------

_ICON_GRID = None


def _dwd():
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "icon"))
    import dwd

    dwd.use("icon")
    dwd.MAIN_CYCLES = ("00", "06", "12", "18")
    dwd.GRID_STEP = D  # +180 h majú len behy 00/12 (medzibehy končia na +120 h)
    return dwd


def icon_run() -> datetime | None:
    dwd = _dwd()
    for run in dwd.list_runs()[:6]:
        if all(MAX_H in dwd.list_steps(v, run, lv) for v, lv in (("FI", 500), ("T", 850), ("PMSL", None))):
            return dwd.run_time(run)
    return None


def icon_step(run: datetime, step: int) -> dict:
    global _ICON_GRID
    dwd = _dwd()
    rid = run.strftime("%Y%m%d%H")
    if _ICON_GRID is None:
        _ICON_GRID = dwd.regridder(rid, (LONS[0], LONS[-1], LATS[0], LATS[-1]))
    g = _ICON_GRID
    j0 = int(round((LATS[0] - g.lat0) / D))
    i0 = int(round((LONS[0] - g.lon0) / D))

    def grid(var: str, lv: int | None) -> np.ndarray:
        return g(dwd.fetch(var, rid, step, lv))[j0 : j0 + len(LATS), i0 : i0 + len(LONS)]

    out: dict = {}
    for lv in LEVELS:
        out[("t", lv)] = grid("T", lv) - 273.15
        out[("gh", lv)] = grid("FI", lv) / 9.80665 / 10  # m²/s² → gpm → dam
    out["msl"] = grid("PMSL", None) / 100
    return out


# ---------------------------------------------------------------------------


def iso(t: datetime) -> str:
    return t.strftime("%Y-%m-%dT%H:%M:00Z")


def find_run(model: str) -> datetime | None:
    return {"gfs": gfs_run, "ecmwf": ecmwf_run, "icon": icon_run}[model]()


def build(model: str, run: datetime, steps: int | None) -> tuple[list[int], list[dict]]:
    """Stiahne všetky kroky behu (polia na mriežke 0,5°)."""
    hours = HOURS[: steps or None]
    if model == "icon":
        icon_step(run, hours[0])  # sieť a triangulácia raz, potom súbežne
    fn = {"gfs": gfs_step, "ecmwf": ecmwf_step, "icon": icon_step}[model]
    workers = {"gfs": 4, "ecmwf": 6, "icon": 6}[model]
    frames = list(ThreadPoolExecutor(workers).map(lambda h: fn(run, h), hours))
    for h, f in zip(hours, frames):
        for k, v in f.items():
            if v.shape != (len(LATS), len(LONS)):
                raise RuntimeError(f"{model} +{h} h {k}: mriežka {v.shape}")
    return hours, frames


def legacy(model: str, run: datetime, hours: list[int], frames: list[dict], now: str) -> dict[int, dict]:
    """Staré JSON 1° (body novej mriežky) – pre web pred nasadením nového vykresľovania."""
    sub = np.ix_(OLD_J, OLD_I)
    return {
        lv: {
            "model": model,
            "level": lv,
            "run": run.strftime("%Y%m%d%H"),
            "lats": (LAT0 + OLD_J * D).tolist(),
            "lons": (LON0 + OLD_I * D).tolist(),
            "times": [iso(run + timedelta(hours=h)) for h in hours],
            "values": [rounded(f[("t", lv)][sub]) for f in frames],
            "gph": [rounded(f[("gh", lv)][sub]) for f in frames],
            "mslp": [rounded(f["msl"][sub]) for f in frames],
            "generatedAt": now,
            "fetchedAt": now,
        }
        for lv in LEVELS
    }


def frame_paths(model: str, run_id: str, n: int) -> list[str]:
    return [f"upper/runs/{model}/{run_id}/{lv}_{i:03d}.json" for lv in LEVELS for i in range(n)]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", help="len uložiť do priečinka, nenahrávať")
    ap.add_argument("--models", default=",".join(MODELS))
    ap.add_argument("--steps", type=int, help="počet časov (test)")
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()

    storage = None
    manifest: dict = {}
    if not args.out:
        token = os.environ.get("ALADIN_UPLOAD_TOKEN")
        if not token:
            print("Chýba ALADIN_UPLOAD_TOKEN.", file=sys.stderr)
            return 1
        storage = Storage(os.environ.get("ALADIN_SITE") or "https://swsko.sk", token)
        storage.ensure_bucket()
        manifest = storage.get_manifest("upper/latest.json") or {}

    def put(path: str, body: bytes) -> None:
        if args.out:
            os.makedirs(os.path.dirname(os.path.join(args.out, path)), exist_ok=True)
            with open(os.path.join(args.out, path), "wb") as fh:
                fh.write(body)
        else:
            assert storage
            storage.put(path, body)

    failed = False
    for model in args.models.split(","):
        prev = manifest.get(model, {})
        t0 = time.time()
        try:
            run = find_run(model)
            if not run:
                print(f"{model}: žiadny dostupný beh")
                continue
            run_id = run.strftime("%Y%m%d%H")
            if not args.force and prev.get("run") == run_id and prev.get("frames"):
                print(f"{model}: beh {run_id} už je nahratý")
                continue
            hours, frames = build(model, run, args.steps)
        except Exception as e:  # jeden model nesmie zhodiť ostatné
            print(f"{model}: chyba {e}", file=sys.stderr)
            failed = True
            continue
        now = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
        print(f"{model}: beh {run_id}, {len(hours)} časov, {time.time() - t0:.0f} s", flush=True)

        # staré 1° JSON (kým web nečíta nový formát) – len do +84 h, inak presiahne limit uploadu 2 MB
        n84 = sum(h <= 84 for h in hours)
        for lv, data in legacy(model, run, hours[:n84], frames[:n84], now).items():
            put(f"upper/{model}-{lv}.json", json.dumps(data, separators=(",", ":")).encode())

        # nový formát: snímky behu, potom meta (prepne web na nový beh naraz)
        jobs = [
            (
                f"upper/runs/{model}/{run_id}/{lv}_{i:03d}.json",
                json.dumps({"t": packed(f[("t", lv)]), "gh": packed(f[("gh", lv)]), "msl": packed(f["msl"])}).encode(),
            )
            for lv in LEVELS
            for i, f in enumerate(frames)
        ]
        try:
            list(ThreadPoolExecutor(6).map(lambda j: put(*j), jobs))
        except Exception as e:
            # web bez nového endpointu (pred publikovaním) – staré súbory sú nahraté, nový formát počká
            print(f"{model}: nový formát sa nenahral ({e})", file=sys.stderr)
            failed = True
            continue
        meta = {
            "model": model,
            "run": run_id,
            "init": iso(run),
            "steps": hours,
            "times": [iso(run + timedelta(hours=h)) for h in hours],
            "levels": list(LEVELS),
            "grid": {"lat0": LAT0, "lon0": LON0, "d": D, "nx": len(LONS), "ny": len(LATS)},
            "scale": SCALE,
            "base": f"upper/runs/{model}/{run_id}",
            "generatedAt": now,
        }
        put(f"upper/{model}.json", json.dumps(meta, separators=(",", ":")).encode())
        manifest[model] = {"run": run_id, "uploaded": now, "frames": len(hours)}
        if storage:
            storage.put("upper/latest.json", json.dumps(manifest).encode())
            if prev.get("run") and prev["run"] != run_id and prev.get("frames"):
                try:
                    storage.delete(frame_paths(model, prev["run"], prev["frames"]))
                except Exception as e:
                    print(f"{model}: starý beh sa nezmazal ({e})", file=sys.stderr)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
