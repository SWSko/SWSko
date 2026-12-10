"""
Výškové mapy: GFS (NOAA), ECMWF IFS (open data) a ICON (DWD) → mriežky 1° nad Európou.

Pre každý model a hladinu (850, 700, 500 hPa) uloží JSON s teplotou, geopotenciálom (dam)
a tlakom pri zemi (hPa) po 3 h na +84 h. Stránka /vyskove-mapy ich len vykreslí.
Nahráva cez /api/public/aladin/upload (token ALADIN_UPLOAD_TOKEN), ako mapy ALADIN.

Lokálny test bez nahrávania:  python scripts/upper/process.py --out tmp/upper --models gfs --steps 3
Zdroje: NOAA NOMADS (public domain), ECMWF open data (CC BY 4.0), DWD geoserver (DL-DE-BY 2.0).
"""

from __future__ import annotations

import argparse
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
LATS = np.arange(32, 73, 1.0)  # juh → sever
LONS = np.arange(-24, 45, 1.0)  # západ → východ
STEP_H = 3
MAX_H = 84
MODELS = ("gfs", "ecmwf", "icon")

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
    """Hodnoty v bodoch cieľovej mriežky 1° (najbližší bod zdroja)."""
    jj = np.abs(lats[:, None] - LATS[None, :]).argmin(0)
    ii = np.abs(((lons[:, None] - LONS[None, :] + 180) % 360) - 180).argmin(0)
    return v[np.ix_(jj, ii)]


def rounded(a: np.ndarray, scale: float = 1.0) -> list:
    flat = np.round(a.ravel() / scale, 1)
    return [None if not np.isfinite(x) else float(x) for x in flat]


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
        "&lev_mean_sea_level=on&subregion=&toplat=73&leftlon=-25&rightlon=45&bottomlat=31"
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
# ICON – WCS služba DWD (mriežka 1° priemerovaním 0,25°)
# ---------------------------------------------------------------------------

WCS = "https://maps.dwd.de/geoserver/dwd/wcs"


def icon_times() -> list[str]:
    status, xml = http(f"{WCS}?service=WCS&version=2.0.1&request=DescribeCoverage&coverageId=dwd__Icon_reg025_fd_pl_T")
    if status != 200:
        raise RuntimeError(f"DWD {status}")
    import re

    have = set(re.findall(r"<gml:timePosition>([^<]{16})", xml.decode()))
    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    start = now - timedelta(hours=now.hour % STEP_H)
    out = []
    for h in range(0, MAX_H + 1, STEP_H):
        t = (start + timedelta(hours=h)).strftime("%Y-%m-%dT%H:%M")
        if t not in have:
            break
        out.append(t)
    return out


def _wcs(cov: str, t: str, level: int | None) -> np.ndarray:
    sub = "&".join(
        ["subset=Lat(31.5,72.5)", "subset=Long(-24.5,44.5)"]
        + ([f"subset=elevation({level})"] if level else [])
        + [f'subset=time("{t}:00.000Z")']
    )
    url = f"{WCS}?service=WCS&version=2.0.1&request=GetCoverage&coverageId={cov}&{sub}&SCALEFACTOR=0.25&format=text/plain"
    for attempt in range(4):
        status, body = http(url)
        if status == 200 and b"Band 0:" in body:
            break
        time.sleep(3 * (attempt + 1))
    else:
        raise RuntimeError(f"DWD {cov} {t}: {status}")
    text = body.decode()
    rows = [r.split() for r in text[text.index("Band 0:") + 7 :].strip().splitlines() if r.strip()]
    v = np.array([[float(x) for x in r] for r in rows])[::-1]  # juh → sever
    v[np.abs(v) > 1e6] = np.nan
    # WCS vráti stredy buniek 1° (31,875 … 71,875); na našu mriežku najbližším bodom
    la = 31.5 + (np.arange(v.shape[0]) + 0.5) * (41 / v.shape[0])
    lo = -24.5 + (np.arange(v.shape[1]) + 0.5) * (69 / v.shape[1])
    return sample(v, la, lo)


def icon_step(t: str) -> dict:
    out: dict = {}
    for lv in LEVELS:
        out[("t", lv)] = _wcs("dwd__Icon_reg025_fd_pl_T", t, lv)
        out[("gh", lv)] = _wcs("dwd__Icon_reg025_fd_pl_GH", t, lv)
    out["msl"] = _wcs("dwd__Icon_reg025_fd_sl_PMSL", t, None)
    return out


# ---------------------------------------------------------------------------


def build(model: str, steps: int | None) -> tuple[str, dict[int, dict]] | None:
    """Stiahne model a vráti (id behu, {hladina: JSON})."""
    if model == "icon":
        times = icon_times()[: steps or None]
        if not times:
            return None
        frames = list(ThreadPoolExecutor(4).map(icon_step, times))
        run_id = times[0]
        valid = [f"{t}:00Z" for t in times]
    else:
        run = gfs_run() if model == "gfs" else ecmwf_run()
        if not run:
            return None
        hours = list(range(0, MAX_H + 1, STEP_H))[: steps or None]
        fn = gfs_step if model == "gfs" else ecmwf_step
        frames = list(ThreadPoolExecutor(4 if model == "gfs" else 6).map(lambda h: fn(run, h), hours))
        run_id = run.strftime("%Y%m%d%H")
        valid = [(run + timedelta(hours=h)).strftime("%Y-%m-%dT%H:%M:00Z") for h in hours]

    now = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    out = {}
    for lv in LEVELS:
        out[lv] = {
            "model": model,
            "level": lv,
            "run": run_id,
            "lats": LATS.tolist(),
            "lons": LONS.tolist(),
            "times": valid,
            "values": [rounded(f[("t", lv)]) for f in frames],
            "gph": [rounded(f[("gh", lv)]) for f in frames],
            "mslp": [rounded(f["msl"]) for f in frames],
            "generatedAt": now,
            "fetchedAt": now,
        }
    return run_id, out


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

    failed = False
    for model in args.models.split(","):
        prev = manifest.get(model, {})
        if model == "icon" and not args.force and prev.get("uploaded"):
            # ICON z WCS nemá číslo behu – obnovíme najviac raz za 5 h
            if datetime.now(timezone.utc) - datetime.fromisoformat(prev["uploaded"].replace("Z", "+00:00")) < timedelta(hours=5):
                print(f"{model}: ešte čerstvý")
                continue
        t0 = time.time()
        try:
            if model != "icon" and not args.force:
                run = gfs_run() if model == "gfs" else ecmwf_run()
                if run and prev.get("run") == run.strftime("%Y%m%d%H"):
                    print(f"{model}: beh {prev['run']} už je nahratý")
                    continue
            res = build(model, args.steps)
        except Exception as e:  # jeden model nesmie zhodiť ostatné
            print(f"{model}: chyba {e}", file=sys.stderr)
            failed = True
            continue
        if not res:
            print(f"{model}: žiadny dostupný beh")
            continue
        run_id, files = res
        print(f"{model}: beh {run_id}, {len(files[LEVELS[0]]['times'])} časov, {time.time() - t0:.0f} s", flush=True)
        for lv, data in files.items():
            body = json.dumps(data, separators=(",", ":")).encode()
            path = f"upper/{model}-{lv}.json"
            if args.out:
                os.makedirs(os.path.join(args.out, "upper"), exist_ok=True)
                with open(os.path.join(args.out, path), "wb") as fh:
                    fh.write(body)
            else:
                assert storage
                storage.put(path, body)
        manifest[model] = {
            "run": run_id,
            "uploaded": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
        }
        if storage:
            storage.put("upper/latest.json", json.dumps(manifest).encode())
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
