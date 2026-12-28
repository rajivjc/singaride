"""Works out the shape of a hill, and writes it to src/world/hills/. Without --hill it is Fort Canning.

    .venv/bin/python tools/hills/fort_canning.py [--hill fort-canning] [--picture hill.png]

Run it again after the paths of the ground tiles in and round the hill have changed. See README.md.
"""

import argparse
import base64
import json
import subprocess
from pathlib import Path

import numpy as np
import shapely
from scipy import ndimage, sparse
from scipy.sparse.linalg import spsolve
from shapely.geometry import LineString, Point, Polygon
from shapely.strtree import STRtree

ROOT = Path(__file__).resolve().parents[2]

parser = argparse.ArgumentParser()
parser.add_argument("--hill", default="fort-canning")
parser.add_argument("--picture")
args = parser.parse_args()

CONTOURS = ROOT / f"data/hills/{args.hill}-contours.json"
OUT = ROOT / f"src/world/hills/{args.hill}.ts"

STEP = 2.0
SCALE = 64
# How far a flat facet may lie from the hill, in metres, on paved ground and elsewhere.
CLOSE = 0.03, 0.12
# The steepest each kind of way may be, and how closely it keeps to the lie of the land.
STEEPEST = {"road": 0.10, "path": 0.13, "steps": 0.55}
SPACING = 3.0


def ways():
    """Every way at ground level in SVY21, and which cells of the grid are paved, from the ground tiles."""
    text = subprocess.run(["node", str(ROOT / "tools/hills/ways.ts"), *map(str, SRC["box"])], capture_output=True, text=True, check=True).stdout
    found = json.loads(text)
    return found["ways"], np.array([[c == "1" for c in row] for row in found["paved"]])


def grid(box):
    w, s, e, n = box
    xs, ys = np.arange(w, e + 0.1, STEP), np.arange(n, s - 0.1, -STEP)
    return np.meshgrid(xs, ys)


def foot_of():
    """Where the hill ends. It can have several parts, such as a knoll beside it."""
    foot = SRC["foot"]
    return shapely.MultiPolygon([Polygon(f) for f in foot]) if isinstance(foot[0][0], list) else Polygon(foot)


def inside(shape, E, N):
    return shapely.contains_xy(shape, E, N)


def buildings():
    """The mapped outlines of the small buildings that stand on the hill, each on a level of its own."""
    west, south, east, north = (int(v // 256) for v in SRC["box"])
    out = []
    for tx in range(west, east + 1):
        for ty in range(south, north + 1):
            file = ROOT / f"data/map/buildings/{tx}_{ty}.json"
            for b in json.loads(file.read_text()) if file.exists() else []:
                if b["id"][:8] not in SRC["buildings"]:
                    continue
                for (ring, *_) in b["polygons"]:
                    out.append({"name": b.get("name") or b["id"][:8], "lift": None, "round": 1.0,
                                "ring": [[round(tx * 256 + x, 1), round((ty + 1) * 256 - z, 1)] for x, z in zip(ring[::2], ring[1::2])]})
    return out


def laplace(shape):
    """The Laplacian of a grid, with free edges."""
    rows, cols = shape
    one = lambda n: sparse.diags([np.r_[-1, -2 * np.ones(n - 2), -1], np.ones(n - 1), np.ones(n - 1)], [0, 1, -1])
    return (sparse.kron(sparse.eye(rows), one(cols)) + sparse.kron(one(rows), sparse.eye(cols))).tocsr()


def solve(matrix, right, fixed, values):
    """Solves for the cells that are not fixed."""
    free = ~fixed
    out = values.copy()
    out[free] = spsolve(matrix[free][:, free].tocsc(), right[free] - matrix[free][:, fixed] @ values[fixed])
    return out


def land(E, N):
    """The bare hill, before paths and buildings are cut into it."""
    known = np.full(E.shape, np.nan)
    foot = foot_of()
    for c in json.loads(CONTOURS.read_text()):
        line = LineString(c["line"])
        for d in np.arange(0, line.length, 0.8):
            p = line.interpolate(d)
            if not foot.buffer(-SRC.get("rim", 6)).contains(p):
                continue
            i, j = round((N[0, 0] - p.y) / STEP), round((p.x - E[0, 0]) / STEP)
            low = c["height"] - SRC["below"]
            for t in SRC["lower"]:
                if c["height"] == t["contour"] and inside(Polygon(t["area"]), p.x, p.y):
                    low = t["to"]
            known[i, j] = low
    for top in SRC["level"]:
        known[inside(Polygon(top["area"]), E, N)] = top["lift"]
    known[~inside(foot, E, N)] = 0
    L = laplace(E.shape)
    fixed = ~np.isnan(known).ravel()
    values = np.nan_to_num(known).ravel()
    out = solve(L, np.zeros(L.shape[0]), fixed, values).reshape(E.shape)
    # So that a contour is not a crease.
    smooth = ndimage.gaussian_filter(out, 5 / STEP)
    smooth[~inside(foot, E, N)] = 0
    keep = np.zeros(E.shape, bool)
    for top in SRC["level"]:
        keep |= inside(Polygon(top["area"]), E, N)
    smooth[keep] = out[keep]
    return smooth


def sample(field, e, n, E, N):
    return ndimage.map_coordinates(field, [(N[0, 0] - np.asarray(n)) / STEP, (np.asarray(e) - E[0, 0]) / STEP], order=1, mode="nearest")


def profile(lines, bare, E, N):
    """A height for points along every way: close to the land, never too steep, and the same where ways meet."""
    foot = foot_of()
    at, edges, half, kinds, runs = [], [], [], [], []
    ends = {}
    for line in lines:
        g = LineString(line["points"])
        if g.length < 0.3:
            continue
        steps = max(1, round(g.length / SPACING))
        ids = []
        for k in range(steps + 1):
            p = g.interpolate(k / steps, normalized=True)
            key = (round(p.x, 0), round(p.y, 0))
            if k in (0, steps) and key in ends:
                ids.append(ends[key])
                continue
            ids.append(len(at))
            at.append((p.x, p.y))
            half.append(line["width"] / 2)
            kinds.append(line["kind"])
            if k in (0, steps):
                ends[key] = ids[-1]
        runs.append((ids, line["kind"]))
        edges += [(a, b, line["kind"], 1.0) for a, b in zip(ids, ids[1:]) if a != b]
    at, half = np.array(at), np.array(half)
    # Ways that overlap or run side by side share their height.
    tree = shapely.STRtree(shapely.points(at))
    a, b = tree.query(shapely.points(at), predicate="dwithin", distance=14)
    pairs = [(i, j) for i, j in zip(a, b) if i < j and np.hypot(*(at[i] - at[j])) < half[i] + half[j] + 0.8]

    target = sample(bare, at[:, 0], at[:, 1], E, N)
    for s in SRC["ways"]:
        d = np.hypot(at[:, 0] - s["at"][0], at[:, 1] - s["at"][1])
        near = d < s.get("within", 3)
        target[near] = s["lift"]
    set_ = np.zeros(len(at))
    for s in SRC["ways"]:
        d = np.hypot(at[:, 0] - s["at"][0], at[:, 1] - s["at"][1])
        set_[d < s.get("within", 3)] = 4.0
    out = ~inside(foot, at[:, 0], at[:, 1])
    target[out] = 0
    weight = np.where(np.array(kinds) == "road", 0.02, np.where(np.array(kinds) == "steps", 0.004, 0.03)) + set_
    weight[out] = 1000
    n = len(at)
    ia, ib = np.array([e[0] for e in edges]), np.array([e[1] for e in edges])
    length = np.maximum(0.3, np.hypot(*(at[ia] - at[ib]).T))
    most = np.array([STEEPEST[e[2]] for e in edges])
    base = sparse.diags(weight)
    right = weight * target
    # Even slopes along each way.
    bends, values = [], []
    for ids, kind in runs:
        for p, q, r in zip(ids, ids[1:], ids[2:]):
            if len({p, q, r}) == 3:
                bends.append((p, q, r))
    D = sparse.coo_matrix((np.tile([1.0, -2.0, 1.0], len(bends)), (np.repeat(np.arange(len(bends)), 3), np.array(bends).ravel())), shape=(len(bends), n)).tocsr()
    if pairs:
        pa, pb = np.array(pairs).T
        P = sparse.coo_matrix((np.r_[np.ones(len(pa)), -np.ones(len(pa))], (np.tile(np.arange(len(pa)), 2), np.r_[pa, pb])), shape=(len(pa), n)).tocsr()
        base = base + 2.0 * P.T @ P
    base = base + 1.0 * D.T @ D
    G = sparse.coo_matrix((np.r_[1 / length, -1 / length], (np.r_[np.arange(len(ia)), np.arange(len(ia))], np.r_[ib, ia])), shape=(len(ia), n)).tocsr()
    push, aim = np.zeros(len(ia)), np.zeros(len(ia))
    for _ in range(80):
        h = spsolve((base + G.T @ sparse.diags(push) @ G).tocsc(), right + G.T @ (push * aim))
        grade = G @ h
        over = np.abs(grade) > most
        push = np.where(over | (push > 0), np.minimum(push * 1.5 + 5, 4000), 0)
        aim = np.where(push > 0, np.sign(grade) * most * 0.97, 0)
        if not (np.abs(grade) > most * 1.04).any():
            break
    steep = np.abs(grade) > most * 1.1
    for k in np.flatnonzero(steep)[:40]:
        print("steep", edges[k][2], np.round(at[ia[k]]), round(float(abs(grade[k])), 2))
    print(f"{n} points, {len(edges)} pieces, steepest road {np.abs(grade[[e[2] == 'road' for e in edges]]).max():.2f}, path {np.abs(grade[[e[2] == 'path' for e in edges]]).max():.2f}, steps {np.abs(grade[[e[2] == 'steps' for e in edges]]).max():.2f}")
    return at, h, edges, half


def bench(bare, lines, paved, E, N):
    """Cuts level benches for ways and buildings into the hill."""
    at, h, edges, half = profile(lines, bare, E, N)
    fixed = np.zeros(E.shape, bool)
    values = np.zeros(E.shape)
    pieces = [LineString([at[a], at[b]]) for a, b, *_ in edges]
    tree = STRtree(pieces)
    cells = shapely.points(np.c_[E.ravel(), N.ravel()])
    ci, pi = tree.query(cells, predicate="dwithin", distance=16)
    shapes = np.array(pieces, dtype=object)
    d = shapely.distance(cells[ci], shapes[pi])
    wide = np.array([(half[a] + half[b]) / 2 for a, b, *_ in edges])
    # Weighted by nearness, so that ways side by side blend.
    # Paving that is wider than its way, such as a square, is level with it too.
    ok = (d < wide[pi] + 1.3) | paved.ravel()[ci]
    ci, pi, d = ci[ok], pi[ok], d[ok]
    t = shapely.line_locate_point(shapes[pi], cells[ci], normalized=True)
    a, b = np.array([(e[0], e[1]) for e in edges])[pi].T
    y = h[a] * (1 - t) + h[b] * t
    w = 1 / (np.maximum(d - wide[pi] * 0.6, 0) + 0.15) ** 3
    total = np.bincount(ci, w, E.size)
    mean = np.bincount(ci, w * y, E.size)
    hit = total > 0
    values.ravel()[hit] = mean[hit] / total[hit]
    fixed.ravel()[hit] = True
    for yard in SRC["yards"]:
        here = inside(Polygon(yard["area"]), E, N) & ~fixed
        values[here] = yard["lift"]
        fixed |= here
    for p in SRC["platforms"]:
        if p.get("bank"):
            continue
        shape = Polygon(p["ring"]).buffer(p.get("round", 1.6), join_style="mitre")
        here = inside(shape, E, N) & ~fixed
        if p["lift"] is None:
            # As high as the ways beside it, or else as the land.
            beside = inside(shape.buffer(5), E, N) & fixed
            p["lift"] = round(float(np.median(values[beside] if beside.sum() > 12 else bare[inside(shape, E, N)])), 1)
            print(p["name"], p["lift"], end=", ")
        values[here] = p["lift"]
        fixed |= here
    for top in SRC["level"]:
        here = inside(Polygon(top["area"]), E, N) & ~fixed
        values[here] = top["lift"]
        fixed |= here
    outside = ~inside(foot_of(), E, N)
    values[outside] = 0
    fixed |= outside
    L = laplace(E.shape)
    k = (STEP / SRC["blend"]) ** 2
    A = L - k * sparse.eye(L.shape[0])
    change = solve(A, np.zeros(E.size), fixed.ravel(), np.where(fixed, values - bare, 0).ravel()).reshape(E.shape)
    out = bare + change
    out[fixed] = values[fixed]
    # A building against a bank stands level. The ground at its lower walls is as low as its floor, so that no soil
    # comes up in front of the doors. Further back the hill rises inside it.
    for p in SRC["platforms"]:
        if p.get("bank"):
            out[inside(Polygon(p["ring"]).buffer(1), E, N) & ~fixed & (out < p["lift"] + 3)] = p["lift"]
    return np.maximum(out, 0), fixed


def facets(lift, fixed, west, north):
    """Makes large flat facets wherever that changes the hill by next to nothing, so that there are fewer triangles to draw.

    Squares of 4 to 32 m that fit in the tiles become two flat triangles each. The large ones go first, so the edges of
    the small ones beside them bend with them and no gaps open. src/world/hills.ts finds the facets again by itself.
    """
    out = lift.copy()
    r0, c0 = round((-north) % 256 / STEP), round(west % 256 / STEP)
    for size in (16, 8, 4, 2):
        u, v = np.meshgrid(np.arange(size + 1) / size, np.arange(size + 1) / size)
        done = 0
        for r in range(-r0 % size, lift.shape[0] - size, size):
            for c in range(-c0 % size, lift.shape[1] - size, size):
                here = (slice(r, r + size + 1), slice(c, c + size + 1))
                nw, ne, sw, se = out[r, c], out[r, c + size], out[r + size, c], out[r + size, c + size]
                flat = np.where(u + v <= 1, nw + (ne - nw) * u + (sw - nw) * v, se + (sw - se) * (1 - u) + (ne - se) * (1 - v))
                if (np.abs(flat - lift[here]) <= np.where(fixed[here], CLOSE[0], CLOSE[1])).all():
                    out[here] = flat
                    done += 1
        print(f"{done} facets of {size * STEP} m", end=", ")
    return out


def main():
    E, N = grid(SRC["box"])
    bare = land(E, N)
    lines, paved = ways()
    # Every square of the grid that has some paving in it.
    paved = ndimage.binary_dilation(paved, np.ones((3, 3)))
    SRC["platforms"] += buildings()
    lift, fixed = bench(bare, lines, paved, E, N)
    lift = facets(lift, fixed, SRC["box"][0], SRC["box"][3])
    # The outermost cells are 0, so the hill meets flat land without a step.
    assert np.abs(np.r_[lift[0], lift[-1], lift[:, 0], lift[:, -1]]).max() < 1 / SCALE
    whole = np.round(lift * SCALE).astype(np.int32)
    # Differences from the cell before, in both directions, squeeze well.
    small = np.diff(np.diff(whole, axis=0, prepend=0), axis=1, prepend=0)
    assert np.abs(small).max() < 32768
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(f"// Written by tools/hills/fort_canning.py. Change data/hills/{args.hill}.json instead.\n"
                   "import type { HillFile } from '../hills.ts';\n\nexport default " + json.dumps({
        "name": SRC["name"], "west": SRC["box"][0], "north": SRC["box"][3], "columns": E.shape[1], "rows": E.shape[0], "step": STEP, "scale": 1 / SCALE,
        "platforms": [{"name": p["name"], "lift": p["lift"], "ring": p["ring"]} for p in SRC["platforms"]],
        **({"openings": SRC["openings"]} if "openings" in SRC else {}),
        "heights": base64.b64encode(small.astype("<i2").tobytes()).decode(),
    }, separators=(",", ":")) + " satisfies HillFile;\n")
    print(f"top {lift.max():.1f} m, {OUT.stat().st_size / 1000:.0f} kB")
    if args.picture:
        from PIL import Image
        gy, gx = np.gradient(lift, STEP)
        shade = np.clip(0.75 + (gx - (-gy)) * -0.5, 0.2, 1.2)
        hue = np.stack([lift / 46 * 200 + 40, 190 - lift * 1.5, 90 + 0 * lift], -1)
        bands = (np.floor(lift / 2) != np.floor(np.roll(lift, 1, 0) / 2)) | (np.floor(lift / 2) != np.floor(np.roll(lift, 1, 1) / 2))
        rgb = np.clip(hue * shade[..., None], 0, 255)
        rgb[bands] *= 0.6
        Image.fromarray(rgb.astype(np.uint8)).resize((E.shape[1] * 5, E.shape[0] * 5), 0).save(args.picture)


SRC = json.loads((ROOT / f"data/hills/{args.hill}.json").read_text())

if __name__ == "__main__":
    main()
