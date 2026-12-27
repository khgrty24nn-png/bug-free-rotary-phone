"""Turn the raw layers into the files the app loads.

    pip install numpy scipy shapely pyproj rasterio pillow
    python tools/fetch_overture.py RAW_DIR && python tools/build_data.py RAW_DIR [pistes] [base] [terrain]

Writes data/pistes.json, data/base.json, data/dem.bin and data/dem/{z}/{x}/{y}.webp. Name one or more
parts to rebuild only those.
"""
import json, math, os, shutil, sys
import numpy as np, rasterio, shapely
from PIL import Image
from rasterio.merge import merge
from rasterio.transform import from_bounds
from rasterio.warp import Resampling, reproject
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates
from shapely.geometry import LineString, MultiPolygon, Point, box, shape
from shapely.ops import substring, unary_union
from pyproj import Transformer

from piste_table import HUTS, PEAKS, PISTES, SIGHTS, SKIP, VILLAGES, ZONES

RAW, PARTS = sys.argv[1], set(sys.argv[2:]) or {"pistes", "base", "terrain"}
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
to_m = Transformer.from_crs(4326, 32632, always_xy=True).transform      # UTM 32N, metres
to_ll = Transformer.from_crs(32632, 4326, always_xy=True).transform
transform = lambda fn, g: shapely.transform(g, lambda a: np.column_stack(fn(a[:, 0], a[:, 1])))
load = lambda n: json.load(open(f"{RAW}/{n}.geojson"))["features"]
name = lambda f: (f["properties"].get("names") or {}).get("primary")
rnd = lambda cs, d=5: [[round(x, d), round(y, d)] for x, y in cs]

# ---------------------------------------------------------------- elevation
src = [rasterio.open(f"{RAW}/{c}.tif") for c in
       ("N45_00_E010", "N45_00_E011", "N45_00_E012", "N46_00_E010", "N46_00_E011", "N46_00_E012")]
MOS, MT = merge(src, bounds=(10.2, 45.2, 12.4, 46.6))
MOS = MOS[0].astype("f4")
SM = gaussian_filter(MOS, 0.6)


def elev(lon, lat):
    c, r = (np.asarray(lon) - MT.c) / MT.a - .5, (np.asarray(lat) - MT.f) / MT.e - .5
    return map_coordinates(SM, [r, c], order=1, mode="nearest")


def line_z(ls_m, step=10):
    n = max(2, int(round(ls_m.length / step)) + 1)
    pts = [ls_m.interpolate(i / (n - 1), normalized=True) for i in range(n)]
    lon, lat = to_ll([p.x for p in pts], [p.y for p in pts])
    z = elev(lon, lat)
    return np.array(lon), np.array(lat), gaussian_filter1d(z, 2.5, mode="nearest") if n > 8 else z


# ---------------------------------------------------------------- pistes
WAYS, PROPS = {}, {}
for f in load("land_use"):
    p = f["properties"]
    if p.get("subtype") == "winter_sports" and p["class"] in ("downhill", "connection", "snow_park"):
        w = int(p["sources"][0]["record_id"][1:].split("@")[0])
        WAYS[w] = transform(to_m, LineString([c[:2] for c in f["geometry"]["coordinates"]]))
        PROPS[w] = p


def chain(ids):
    """Walk the ways in order, leaving each one where the next begins (or joining the next part-way)."""
    segs, cur, a = [], ids[0], 0.0
    for nxt in ids[1:]:
        A, B = WAYS[cur], WAYS[nxt]
        off = A.project(Point(B.coords[0]))
        d_off = A.interpolate(off).distance(Point(B.coords[0])) if off > a + 5 else 1e9
        on = B.project(Point(A.coords[-1]))
        d_on = B.interpolate(on).distance(Point(A.coords[-1]))
        if d_off <= d_on:
            segs.append((cur, a, off)); cur, a = nxt, 0.0
        else:
            segs.append((cur, a, A.length)); cur, a = nxt, on
        if min(d_off, d_on) > 45:
            print("   ! gap of %.0f m between %s and %s" % (min(d_off, d_on), segs[-1][0], nxt))
    segs.append((cur, a, WAYS[cur].length))
    pts = []
    for w, s0, s1 in segs:
        if s1 - s0 > .5:
            pts += [c for c in substring(WAYS[w], s0, s1).coords if not pts or math.dist(c, pts[-1]) > .5]
    return segs, LineString(pts)


pistes, cuts, uses, owner = [], {}, {}, {}
for row in PISTES:
    pid, num, nm, col, zone, route, core = row[:7]
    ex = row[7] if len(row) > 7 else {}
    segs, ls = chain(route)
    lon, lat, z = line_z(ls)
    L, step = ls.length, ls.length / (len(z) - 1)
    k = max(1, int(round(100 / step)))
    drop = float(z[0] - z[-1])
    steep = max((z[i] - z[i + k]) / (k * step) for i in range(len(z) - k)) if len(z) > k + 1 else drop / L
    n = int(np.clip(L / 45, 12, 48))
    prof = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(z)), z)
    pistes.append({"id": pid, "n": num, "name": nm, "c": col, "z": zone, "kind": ex.get("kind", "piste"),
                   **({"aka": ex["aka"]} if "aka" in ex else {}),
                   "len": round(L), "drop": round(drop), "top": round(float(z[0])), "bot": round(float(z[-1])),
                   "avg": round(100 * drop / L), "max": round(100 * max(steep, drop / L)),
                   "line": rnd(zip(*to_ll(*ls.simplify(1.5).xy))), "prof": [round(float(v)) for v in prof],
                   "core": [[round(s0 / L, 3), round(s1 / L, 3)] for s0, s1 in
                            [(ls.project(Point(WAYS[w].interpolate(a).coords[0])), ls.project(Point(WAYS[w].interpolate(b).coords[0])))
                             for w, a, b in segs if w in core] if s1 > s0]})
    for w, a, b in segs:
        cuts.setdefault(w, set()).update((round(a, 1), round(b, 1)))
        uses.setdefault(w, []).append((a, b, pid))
    for w in core:
        owner.setdefault(w, pid)

colour = {p["id"]: p["c"] for p in pistes}
edges, links = [], []
for w, ls in WAYS.items():
    if w in SKIP:
        continue
    if w not in uses:
        links.append({"line": rnd(zip(*to_ll(*ls.simplify(2).xy))),
                      "c": {"intermediate": "red", "advanced": "black"}.get(dict(PROPS[w].get("source_tags") or []).get("piste:difficulty"), "blue")})
        continue
    marks = sorted({0.0, round(ls.length, 1)} | {c for c in cuts[w] if 3 < c < ls.length - 3})
    for a, b in zip(marks, marks[1:]):
        mid = (a + b) / 2
        inn = sorted({p for s0, s1, p in uses[w] if s0 - 1 <= mid <= s1 + 1})
        own = owner.get(w) or (inn[0] if inn else None)
        if own is None or b - a < 4:
            continue
        edges.append({"own": own, "in": inn or [own], "c": colour[own], "line": rnd(zip(*to_ll(*substring(ls, a, b).simplify(1.2).xy)))})

# ---------------------------------------------------------------- lifts
LIFT = {"chair_lift": "chair", "gondola": "gondola", "magic_carpet": "carpet", "platter": "drag", "drag_lift": "drag"}
lifts, i = [], 0
for f in load("infrastructure"):
    p = f["properties"]
    if p.get("subtype") != "aerialway" or f["geometry"]["type"] != "LineString" or p["class"] not in LIFT:
        continue
    t = dict(p.get("source_tags") or [])
    ls = transform(to_m, LineString([c[:2] for c in f["geometry"]["coordinates"]]))
    if ls.length < 55:
        continue
    lon, lat, z = line_z(ls)
    if z[-1] < z[0]:
        ls, z = LineString(ls.coords[::-1]), z[::-1]
    i += 1
    lifts.append({"id": f"l{i}", "n": t.get("ref", ""), "name": name(f) or "", "t": LIFT[p["class"]], "len": round(ls.length),
                  "rise": round(float(z[-1] - z[0])), "bot": round(float(z[0])), "top": round(float(z[-1])),
                  **({"seats": int(t["aerialway:occupancy"])} if t.get("aerialway:occupancy", "").isdigit() else {}),
                  "line": rnd(zip(*to_ll(*ls.simplify(1).xy)))})

# ---------------------------------------------------------------- places
z1 = lambda x, y: round(float(elev([x], [y])[0]))
pois = [{"t": "hut", "name": n, "z": zn, "at": [x, y]} for n, zn, x, y in HUTS]
pois += [{"t": "sight", "name": n, "at": [x, y]} for n, x, y in SIGHTS]
for f in load("land"):
    if f["properties"]["class"] == "peak" and name(f) in PEAKS:
        x, y = f["geometry"]["coordinates"][:2]
        pois.append({"t": "peak", "name": name(f).replace("D'Agra", "d'Agra"), "at": [round(x, 5), round(y, 5)],
                     "ele": f["properties"].get("elevation") or z1(x, y)})
for f in load("division"):
    x, y = f["geometry"]["coordinates"][:2]
    if name(f) in VILLAGES and 11.12 < x < 11.34 and 45.85 < y < 45.965:
        pois.append({"t": "town", "name": VILLAGES[name(f)], "at": [round(x, 5), round(y, 5)],
                     "big": int(f["properties"].get("class") == "village")})

os.makedirs(OUT, exist_ok=True)
dump = lambda o, n: json.dump(o, open(f"{OUT}/{n}", "w"), ensure_ascii=False, separators=(",", ":"))
if "pistes" in PARTS:
    dump({"zones": [{"id": a, "name": b} for a, b in ZONES], "pistes": pistes, "edges": edges, "links": links,
          "lifts": lifts, "pois": pois}, "pistes.json")
print(f"{len(pistes)} pistes, {len(edges)} edges, {len(links)} links, {len(lifts)} lifts, {len(pois)} places")

# ---------------------------------------------------------------- base map polygons and lines
if "base" in PARTS:
    AREA = transform(to_m, box(11.105, 45.825, 11.355, 45.968))
    ski = unary_union(list(WAYS.values()) + [transform(to_m, LineString(l["line"])) for l in lifts])


    def rings(g, tol, amin):
        out = []
        for p in (g.geoms if hasattr(g, "geoms") else [g]):
            if p.geom_type != "Polygon" or p.area < amin:
                continue
            p = p.simplify(tol)
            if p.is_empty or p.geom_type != "Polygon":
                continue
            out.append([rnd(zip(*to_ll(*r.xy))) for r in [p.exterior] + [h for h in p.interiors if LineString(h).convex_hull.area > amin]])
        return out


    def polys(fs):
        return [g if g.is_valid else g.buffer(0) for g in (transform(to_m, shape(f["geometry"])) for f in fs if "Polygon" in f["geometry"]["type"])]


    land = load("land")
    near = ski.buffer(1500)
    wood = unary_union(polys(f for f in land if f["properties"]["subtype"] == "forest")).intersection(AREA)
    wood = wood.buffer(4).buffer(-4)
    forest = rings(wood.intersection(near), 5, 500) + rings(wood.difference(near), 14, 4000)
    water = rings(unary_union(polys(f for f in load("water") if "Polygon" in f["geometry"]["type"])).intersection(AREA), 4, 400)
    streams = [rnd(zip(*to_ll(*g.simplify(6).xy))) for g in (transform(to_m, LineString([c[:2] for c in f["geometry"]["coordinates"]]))
               for f in load("water") if f["geometry"]["type"] == "LineString" and f["properties"]["class"] in ("river", "stream") and name(f)) if g.length > 400]
    roads = {"major": [], "minor": []}
    for f in load("segment"):
        c = f["properties"].get("class")
        k = "major" if c in ("motorway", "primary", "secondary") else "minor" if c in ("tertiary", "unclassified", "residential") else None
        if k:
            g = transform(to_m, LineString([p[:2] for p in f["geometry"]["coordinates"]])).simplify(3)
            if g.length > 25:
                roads[k].append(rnd(zip(*to_ll(*g.xy))))
    houses, close = [], ski.buffer(650)
    for f in load("building"):
        g = transform(to_m, shape(f["geometry"]))
        if g.area > 55 and close.contains(g.centroid):
            g = g.simplify(1.5)
            if g.geom_type == "Polygon":
                h = f["properties"].get("height") or (f["properties"].get("num_floors") or 0) * 3 or min(11, 4 + g.area ** .5 / 4)
                houses.append([round(h), rnd(zip(*to_ll(*g.exterior.xy)))])
    dump({"forest": forest, "water": water, "streams": streams, "roads": roads, "houses": houses}, "base.json")
    print(f"forest {len(forest)}, water {len(water)}, streams {len(streams)}, roads {len(roads['major'])}+{len(roads['minor'])}, houses {len(houses)}")

# ---------------------------------------------------------------- elevation grid for the tracker (uint16, decimetres)
if "terrain" in PARTS:
    gw, gs, ge, gn, dx, dy = 11.130, 45.850, 11.345, 45.970, .0004, .0003
    gx, gy = np.arange(gw, ge + 1e-9, dx), np.arange(gn, gs - 1e-9, -dy)
    grid = np.round(elev(*np.meshgrid(gx, gy)) * 10).astype("<u2")
    grid.tofile(f"{OUT}/dem.bin")
    print("dem.bin", grid.shape, os.path.getsize(f"{OUT}/dem.bin") // 1024, "KB", dict(w=gw, n=gn, dx=dx, dy=dy, nx=len(gx), ny=len(gy)))

    # ------------------------------------------------------------ terrain tiles (terrarium encoding, lossless WebP)
    R = 20037508.342789244
    shutil.rmtree(f"{OUT}/dem", ignore_errors=True)
    tile = lambda lon, lat, z: (int((lon + 180) / 360 * 2 ** z), int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * 2 ** z))
    LEVELS = {8: (10.3, 45.3, 12.3, 46.5), 9: (10.3, 45.3, 12.3, 46.5), 10: (10.75, 45.6, 11.75, 46.2),
              11: (10.95, 45.72, 11.52, 46.08), 12: (11.10, 45.82, 11.37, 45.99), 13: (11.135, 45.855, 11.335, 45.966)}
    total = 0
    for z, (w, s, e, n) in LEVELS.items():
        (x0, y1), (x1, y0) = tile(w, s, z), tile(e, n, z)
        size = 2 * R / 2 ** z
        for x in range(x0, x1 + 1):
            for y in range(y0, y1 + 1):
                b = (-R + x * size, R - (y + 1) * size, -R + (x + 1) * size, R - y * size)
                a = np.full((256, 256), 0, "f4")
                reproject(SM, a, src_transform=MT, src_crs="EPSG:4326", dst_transform=from_bounds(*b, 256, 256), dst_crs="EPSG:3857",
                          resampling=Resampling.cubic_spline if z >= 12 else Resampling.average)
                q = np.round((a + 32768) * (4 if z >= 12 else 1)) / (4 if z >= 12 else 1)
                rgb = np.stack([q // 256, q % 256, (q % 1) * 256], -1).astype("u1")
                os.makedirs(f"{OUT}/dem/{z}/{x}", exist_ok=True)
                Image.fromarray(rgb).save(f"{OUT}/dem/{z}/{x}/{y}.webp", lossless=True, quality=100, method=6)
                total += os.path.getsize(f"{OUT}/dem/{z}/{x}/{y}.webp")
        print("z", z, (x1 - x0 + 1) * (y1 - y0 + 1), "tiles")
    print("terrain", total // 1024, "KB")
