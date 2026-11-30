"""Monthly wind and tropical storm chances for the sailing map. Writes data/weather.json.

Wind: NOAA NCEP/NCAR Reanalysis, long-term monthly means 1991-2020, near the surface
(sigma 0.995, about 40 m up), 2.5 degree grid. Public domain (NOAA PSL).
Storms: NOAA IBTrACS v4 tracks, 1991-2024. For each 2 degree square and month: in how many
years at least one tropical storm (34 knots or more) passed within 200 km. Public domain.

The IBTrACS file is about 145 MB; it is downloaded once into tools/.cache.

    python tools/build_weather.py
"""
import csv
import json
import math
import os
import urllib.request

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, "tools", ".cache")
UA = {"User-Agent": "TravelPlannerBuild/0.1 (personal project)"}
PSL = "https://psl.noaa.gov/thredds/dodsC/Datasets"
IBTRACS = ("https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/"
           "v04r01/access/csv/ibtracs.since1980.list.v04r01.csv")
YEARS = range(1991, 2025)
STORM_RES, STORM_KM = 2, 200


def fetch(url, name):
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        print("downloading", name)
        os.makedirs(CACHE, exist_ok=True)
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=600) as r, open(path + ".part", "wb") as f:
            while True:
                b = r.read(1 << 20)
                if not b:
                    break
                f.write(b)
        os.replace(path + ".part", path)
    return path


def opendap(path, var, shape):
    """One variable as a numpy array, from the OPeNDAP text answer (no netCDF library needed)."""
    dims = "".join(f"[0:1:{n - 1}]" for n in shape)
    text = open(fetch(f"{PSL}/{path}.ascii?{var}{dims}", f"psl-{path.replace('/', '-')}-{var}.txt"), encoding="utf-8").read()
    lines = text.split("---------------------------------------------", 1)[1].splitlines()
    vals, lat, part = [], [], None
    for i, line in enumerate(lines):
        if line.startswith(f"{var}."):
            part = line.split("[")[0]
            if part.endswith(".lat"):
                lat = [float(x) for x in lines[i + 1].split(",")]
        elif part == f"{var}.{var}" and line.startswith("["):
            vals += [float(x) for x in line.split(",")[1:]]
    a = np.array(vals, dtype=np.float32)
    assert a.size == int(np.prod(shape)), (var, a.size, shape)
    a = a.reshape(shape)
    return a[..., ::-1, :] if lat and lat[0] < lat[-1] else a     # north first


def wind():
    s = (12, 73, 144)
    u = opendap("ncep.reanalysis.derived/surface/uwnd.sig995.mon.ltm.1991-2020.nc", "uwnd", s)
    v = opendap("ncep.reanalysis.derived/surface/vwnd.sig995.mon.ltm.1991-2020.nc", "vwnd", s)
    sp = opendap("ncep.reanalysis.derived/surface/wspd.sig995.mon.ltm.1991-2020.nc", "wspd", s)
    land = opendap("ncep.reanalysis/surface/land.nc", "land", (1, 73, 144))[0] > 0.5
    months = []
    for m in range(12):
        kn = np.clip(np.rint(sp[m] * 1.94384), 0, 45).astype(int)
        # where the wind comes from, in steps of 10 degrees, and how steady it is (1 = always the same way)
        frm = (np.degrees(np.arctan2(-u[m], -v[m])) + 360) % 360
        d = (np.rint(frm / 10).astype(int)) % 36
        steady = np.clip(np.rint(np.hypot(u[m], v[m]) / np.maximum(sp[m], 0.1) * 9), 0, 9).astype(int)
        cells = []
        for i in range(73):
            for j in range(144):
                cells.append(chr(48 + kn[i, j]) + chr(48 + d[i, j]) + chr(48 + steady[i, j]))
        months.append("".join(cells))
    return {"lat0": 90, "dlat": -2.5, "lon0": 0, "dlon": 2.5, "rows": 73, "cols": 144, "months": months,
            "land": "".join("1" if x else "0" for x in land.ravel()),
            "note": "Three characters a square: speed in knots (char - 48), direction it blows from in tens of degrees (char - 48), steadiness 0-9."}


def storms():
    rows, cols = 180 // STORM_RES, 360 // STORM_RES
    hit = {}                         # (month, cell) -> set of years
    seen_rows = 0
    with open(fetch(IBTRACS, "ibtracs.since1980.csv"), encoding="utf-8", newline="") as f:
        r = csv.reader(f)
        head = next(r)
        next(r)                      # units
        col = {k: i for i, k in enumerate(head)}
        winds = [col[k] for k in ("WMO_WIND", "USA_WIND", "TOKYO_WIND", "CMA_WIND", "HKO_WIND", "NEWDELHI_WIND", "REUNION_WIND", "BOM_WIND", "NADI_WIND", "WELLINGTON_WIND") if k in col]
        for x in r:
            if x[col["TRACK_TYPE"]] != "main":
                continue
            t = x[col["ISO_TIME"]]
            y, m = int(t[:4]), int(t[5:7])
            if y not in YEARS:
                continue
            w = max((float(x[i]) for i in winds if x[i].strip()), default=0)
            if w < 34:
                continue
            seen_rows += 1
            lat, lon = float(x[col["LAT"]]), float(x[col["LON"]]) % 360
            dlat = STORM_KM / 111
            for la in np.arange(math.floor((lat - dlat) / STORM_RES) * STORM_RES, lat + dlat, STORM_RES):
                cy = la + STORM_RES / 2
                if not -90 < cy < 90:
                    continue
                dlon = dlat / max(0.2, math.cos(math.radians(cy)))
                for lo in np.arange(math.floor((lon - dlon) / STORM_RES) * STORM_RES, lon + dlon, STORM_RES):
                    cx = lo + STORM_RES / 2
                    km = 6371 * math.acos(min(1, math.sin(math.radians(lat)) * math.sin(math.radians(cy)) +
                                                 math.cos(math.radians(lat)) * math.cos(math.radians(cy)) * math.cos(math.radians(cx - lon))))
                    if km <= STORM_KM:
                        i, j = int((90 - la - STORM_RES) // STORM_RES), int((lo % 360) // STORM_RES)
                        hit.setdefault((m, i * cols + j), set()).add(y)
    print(seen_rows, "storm positions of 34 knots or more")
    n = len(YEARS)
    months = []
    for m in range(1, 13):
        cells = [" "] * (rows * cols)
        for (mm, c), ys in hit.items():
            if mm == m:
                cells[c] = chr(48 + min(50, round(len(ys) / n * 50)))        # 0-50: 2 percent steps
        months.append("".join(cells))
    return {"lat0": 90, "dlat": -STORM_RES, "lon0": 0, "dlon": STORM_RES, "rows": rows, "cols": cols, "months": months,
            "years": f"{YEARS[0]}-{YEARS[-1]}", "km": STORM_KM,
            "note": "Share of years with a tropical storm within km of the square that month: (char - 48) * 2 percent. Space: never."}


def main():
    out = {"wind": wind(), "storms": storms()}
    with open(os.path.join(ROOT, "data", "weather.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"))
    print("written", os.path.getsize(os.path.join(ROOT, "data", "weather.json")) // 1024, "KB")


main()
