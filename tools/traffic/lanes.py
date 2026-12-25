"""Step 1. Work out every traffic lane from LTA's paint and the map's road lines.

The map says which roads meet and which way they run. LTA's kerb lines and lane
markings say where each lane really is, and its arrows say where a lane may go.
Roads are cut across every few metres, and the gaps between the painted lines
are the lanes. Junctions get a curve from each lane to each lane it can reach.

Writes .cache/traffic/lanes.json for pack.ts. Positions are world x and z.
"""

import gzip
import json
import math
import sys
import warnings
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import shapefile
import shapely
from scipy.spatial import cKDTree
from shapely import STRtree

ROOT = Path(__file__).resolve().parents[2]
sys.path.append(str(ROOT / "tools" / "street"))
from fetch import download  # noqa: E402

warnings.filterwarnings("ignore", module="shapefile")
OUT = ROOT / ".cache" / "traffic"
WORLD = (29952.0, 29952.0)

# Free speed in metres a second. Service roads and car parks carry no traffic.
SPEED = {
    "motorway": 21.0, "trunk": 15.5, "primary": 13.5, "secondary": 12.5,
    "tertiary": 11.0, "residential": 9.0, "unclassified": 9.0, "living_street": 5.5,
}
RANK = {c: len(SPEED) - i for i, c in enumerate(SPEED)}
STEP = 3.0
REACH = 17.0
LANE = 3.3

# People fill these lanes from wall to wall, so nothing drives or parks there.
ON_FOOT = {"Haji Lane"}

# LTA's marking codes, read off the map: what each looks like and where it is.
KERB_PAINT = {"I", "K", "P"}  # yellow lines along the kerb: no parking
STOP = {"J", "M"}  # stop and give-way lines
BUS = {"L", "A1", "Q1", "Q2"}  # bus lane edges
CENTRE = {"E", "H"}  # between the two directions
ACROSS = {"N", "A4", "A5", "A6", "A7", "S", "D", "D1", "T", "G", "Z", "U", "W", "Y"}  # boxes, crossings, bays
# LTA's arrow codes, as the turns a lane may take: left, straight, right.
ARROWS = {"A": "R", "B": "SL", "C": "SR", "D": "S", "E": "L", "F": "LR", "G": "LSR"}


def read_tiles():
    lines = []
    for f in sorted((ROOT / "public/tiles/ground").glob("*.tile")):
        raw = gzip.decompress(f.read_bytes())
        size = int.from_bytes(raw[8:12], "little")
        tile = json.loads(raw[16 : 16 + size])
        ox, oz = tile["tx"] * 256 - WORLD[0], WORLD[1] - (tile["ty"] + 1) * 256
        for line in tile["data"].get("lines", []):
            if line["kind"] != "road" or line["class"] not in SPEED or line.get("name") in ON_FOOT:
                continue
            p = np.array(line["points"], float).reshape(-1, 3) + [ox, 0, oz]
            keep = np.r_[True, np.hypot(*np.diff(p[:, [0, 2]], axis=0).T) > 0.05]
            if keep.sum() > 1:
                lines.append({"p": p[keep], "cls": line["class"], "one": line["oneway"], "width": line["width"], "level": line["level"], "name": line.get("name", "")})
    return lines


def read_lta(box):
    """LTA's shapes in world axes, as single straight pieces."""
    def pieces(name, field=None):
        a, b, kind, level = [], [], [], []
        r = shapefile.Reader(str(download(name)), encoding="utf-8", encodingErrors="replace")
        fields = [f[0] for f in r.fields[1:]]
        for sr in r.iterShapeRecords(bbox=box):
            pts = sr.shape.points
            ends = list(sr.shape.parts) + [len(pts)]
            k = sr.record[field] if field else ""
            lv = sr.record["LVL_NUM"] if "LVL_NUM" in fields else 2
            for s, e in zip(ends, ends[1:]):
                for u, v in zip(pts[s : e - 1], pts[s + 1 : e]):
                    a.append(u), b.append(v), kind.append(k), level.append(lv)
        a, b = (np.array(q, float)[:, :2] for q in (a, b))
        flip = lambda q: np.c_[q[:, 0] - WORLD[0], WORLD[1] - q[:, 1]]
        return flip(a), flip(b), np.array(kind), np.array(level)

    r = shapefile.Reader(str(download("ArrowMarking_Sep2026")), encoding="utf-8", encodingErrors="replace")
    arrows = [
        (s.shape.points[0][0] - WORLD[0], WORLD[1] - s.shape.points[0][1], math.radians(s.record["BEARG_NUM"]), s.record["TYP_CD"], s.record["LVL_NUM"])
        for s in r.iterShapeRecords(bbox=box) if s.shape.points
    ]
    return pieces("KerbLine_Sep2026"), pieces("LaneMarking_Sep2026", "TYP_CD"), arrows


# --- roads ---------------------------------------------------------------


def split_at_joins(lines):
    """Cut lines wherever another one touches them."""
    geo = [shapely.LineString(l["p"][:, [0, 2]]) for l in lines]
    tree = STRtree(geo)
    out = []
    ends = np.array([q for l in lines for q in (l["p"][0], l["p"][-1])])
    points = shapely.points(ends[:, [0, 2]])
    cuts = defaultdict(set)
    i, j = tree.query(points, predicate="dwithin", distance=0.5)
    for e, k in zip(i, j):
        at = geo[k].project(points[e])
        if 1.0 < at < geo[k].length - 1.0:
            q = lines[k]["p"]
            along = np.r_[0, np.cumsum(np.hypot(*np.diff(q[:, [0, 2]], axis=0).T))]
            if abs(np.interp(at, along, q[:, 1]) - ends[e, 1]) < 1.2:
                cuts[k].add(round(at, 1))
    # Two lines can also share a point that is the end of neither.
    seen = defaultdict(set)
    for k, l in enumerate(lines):
        for x, y, z in l["p"][1:-1]:
            seen[round(x * 5), round(z * 5)].add((k, round(y)))
    for k, l in enumerate(lines):
        for x, y, z in l["p"][1:-1]:
            if any(o != k and abs(h - y) < 1.6 for o, h in seen[round(x * 5), round(z * 5)]):
                cuts[k].add(round(geo[k].project(shapely.Point(x, z)), 1))
    for k, l in enumerate(lines):
        q = l["p"]
        along = np.r_[0, np.cumsum(np.hypot(*np.diff(q[:, [0, 2]], axis=0).T))]
        at = [0.0]
        for c in sorted(cuts[k]):
            if c - at[-1] > 1.0 and along[-1] - c > 1.0:
                at.append(c)
        at.append(along[-1])
        for s, e in zip(at, at[1:]):
            inner = (along > s + 0.05) & (along < e - 0.05)
            mid = [[np.interp(t, along, q[:, c]) for c in range(3)] for t in (s, e)]
            out.append({**l, "p": np.vstack([mid[0], q[inner], mid[1]])})
    return out


def number_nodes(lines):
    ends = np.array([q for l in lines for q in (l["p"][0], l["p"][-1])])
    parent = list(range(len(ends)))

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for i, j in cKDTree(ends * [1, 0.4, 1]).query_pairs(0.6):
        parent[root(i)] = root(j)
    for k, l in enumerate(lines):
        l["a"], l["b"] = root(2 * k), root(2 * k + 1)


def turn_between(p, q):
    """Signed turn from the end of p to the start of q, right is positive."""
    d = lambda a, b: math.atan2(b[0] - a[0], -(b[2] - a[2]))
    t = d(q[0], q[1]) - d(p[-2], p[-1])
    return (t + math.pi) % (2 * math.pi) - math.pi


def join_chains(lines):
    """Make one road of pieces that simply follow each other."""
    while True:
        at = defaultdict(list)
        for l in lines:
            at[l["a"]].append(l), at[l["b"]].append(l)
        gone, made = set(), []
        for node, pair in at.items():
            if len(pair) != 2 or pair[0] is pair[1] or any(id(l) in gone for l in pair):
                continue
            u, v = pair
            if u["one"] != v["one"] or RANK[u["cls"]] - RANK[v["cls"]] not in (-1, 0, 1):
                continue
            if u["b"] != node:
                u, v = v, u
            pu, pv, a, b = u["p"], v["p"], u["a"], v["b"]
            if u["one"]:
                if u["b"] != node or v["a"] != node:
                    continue
            else:
                if u["b"] != node:
                    pu, a = pu[::-1], u["b"]
                if v["a"] != node:
                    pv, b = pv[::-1], v["a"]
            if a == b or abs(turn_between(pu, pv)) > 0.9:
                continue
            big = u if len(pu) > len(pv) else v
            made.append({**big, "p": np.vstack([pu, pv[1:]]), "a": a, "b": b, "level": u["level"] if abs(u["level"]) > abs(v["level"]) else v["level"]})
            gone |= {id(u), id(v)}
        if not made:
            return lines
        lines = [l for l in lines if id(l) not in gone] + made


# --- lanes ---------------------------------------------------------------


def stations(p):
    """Evenly spaced points on a road, with the direction to the right of travel."""
    along = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, [0, 2]], axis=0).T))]
    n = max(2, round(along[-1] / STEP) + 1)
    s = np.linspace(0, along[-1], n)
    q = np.c_[[np.interp(s, along, p[:, c]) for c in range(3)]].T
    wide = np.linspace(0, along[-1], n)
    ahead = np.c_[np.interp(wide + 2, along, p[:, 0]), np.interp(wide + 2, along, p[:, 2])]
    back = np.c_[np.interp(wide - 2, along, p[:, 0]), np.interp(wide - 2, along, p[:, 2])]
    d = ahead - back
    d /= np.maximum(np.hypot(*d.T), 1e-6)[:, None]
    return s, q, d, np.c_[-d[:, 1], d[:, 0]]


class Cutter:
    """Finds what paint and kerbs a line across the road meets."""

    def __init__(self, a, b, kind, level):
        self.a, self.b, self.kind, self.level = a, b, kind, level
        self.dir = b - a
        self.len = np.hypot(*self.dir.T)
        self.tree = STRtree(shapely.linestrings(np.stack([a, b], axis=1)))

    def across(self, q, d, right, reach, slant):
        """For each station: sorted (offset, index of the piece) of near-parallel pieces."""
        p = q[:, [0, 2]]
        probes = shapely.linestrings(np.stack([p - right * reach, p + right * reach], axis=1))
        i, j = self.tree.query(probes, predicate="intersects")
        cos = np.abs(np.sum(self.dir[j] * d[i], axis=1)) / np.maximum(self.len[j], 1e-9)
        ok = cos > math.cos(slant)
        i, j = i[ok], j[ok]
        # Offset where the piece's line meets the probe.
        rel = self.a[j] - p[i]
        u = self.dir[j]
        den = u[:, 0] * d[i][:, 0] + u[:, 1] * d[i][:, 1]
        t = -np.sum(rel * d[i], axis=1) / np.where(np.abs(den) < 1e-9, 1e-9, den)
        off = np.sum((rel + u * t[:, None]) * right[i], axis=1)
        hits = [[] for _ in q]
        for k, o, piece in zip(i, off, j):
            hits[k].append((o, piece))
        return [sorted(h) for h in hits]


def merge_near(values, gap):
    out = []
    for v in values:
        if out and v - out[-1][-1] < gap:
            out[-1].append(v)
        else:
            out.append([v])
    return [sum(g) / len(g) for g in out]


def lanes_between(left, right, lines):
    """Middles and widths of the lanes between two edges, given the painted lines."""
    cuts = [left] + [v for v in merge_near(lines, 1.15) if left + 1.9 < v < right - 1.9] + [right]
    out = []
    for a, b in zip(cuts, cuts[1:]):
        gap = b - a
        if gap < 2.3:
            continue
        n = 1 if gap < 5.2 else round(gap / LANE)
        for k in range(n):
            w = gap / n
            mid = a + w * (k + 0.5)
            # A wide kerb lane is ridden at normal distance from the painted line.
            out.append((mid, min(w, 4.2)))
    return out


def steady(counts, half=4):
    """The most common value around each place, then no run shorter than 21 m."""
    n = len(counts)
    out = []
    for i in range(n):
        near = [c for c in counts[max(0, i - half) : i + half + 1] if c > 0]
        out.append(Counter(near).most_common(1)[0][0] if near else 0)
    for i in range(1, n):
        if out[i] == 0:
            out[i] = out[i - 1]
    for i in range(n - 2, -1, -1):
        if out[i] == 0:
            out[i] = out[i + 1]
    while True:
        runs = [[0, 0]]
        for i in range(1, n):
            if out[i] == out[i - 1]:
                runs[-1][1] = i
            else:
                runs.append([i, i])
        if len(runs) == 1:
            return out, runs
        s = min(range(len(runs)), key=lambda r: runs[r][1] - runs[r][0])
        if runs[s][1] - runs[s][0] >= 6:
            return out, runs
        a, b = runs[s]
        options = [out[runs[r][0]] for r in (s - 1, s + 1) if 0 <= r < len(runs)]
        out[a : b + 1] = [min(options, key=lambda c: abs(c - out[a]))] * (b - a + 1)


def smooth(v, half):
    if len(v) < 3:
        return v
    pad = np.pad(v, half, mode="edge")
    med = np.array([np.median(pad[i : i + 2 * half + 1]) for i in range(len(v))])
    pad = np.pad(med, half, mode="edge")
    kernel = np.hanning(2 * half + 3)[1:-1]
    return np.convolve(pad, kernel / kernel.sum(), mode="valid")


def measure(roads, kerbs, paint):
    """Gives each road its two edges, its painted lines and what is on the kerb."""
    kerb_cut = {g: Cutter(*[c[m] for c in kerbs]) for g, m in {"all": np.ones(len(kerbs[2]), bool)}.items()}["all"]
    lengths = np.hypot(*(paint[1] - paint[0]).T)
    useful = ~np.isin(paint[2], list(ACROSS | STOP)) & ~((paint[2] == "F") & (lengths < 2.5))
    paint_cut = Cutter(*[c[useful] for c in paint])
    # Road lines themselves, to find the middle between two directions with no kerb between.
    seg = [(r["p"][k][[0, 2]], r["p"][k + 1][[0, 2]], str(i), r["p"][k][1]) for i, r in enumerate(roads) for k in range(len(r["p"]) - 1)]
    road_cut = Cutter(np.array([s[0] for s in seg]), np.array([s[1] for s in seg]), np.array([s[2] for s in seg]), np.array([s[3] for s in seg]))
    for i, r in enumerate(roads):
        s, q, d, right = stations(r["p"])
        flat = abs(r["level"]) == 0
        kh = kerb_cut.across(q, d, right, REACH, 0.6)
        ph = paint_cut.across(q, d, right, REACH, 0.35)
        rh = road_cut.across(q, d, right, REACH, 0.5)
        half = r["width"] / 2
        cuts = []
        for k in range(len(s)):
            ks = [o for o, _ in kh[k]]
            left = max([o for o in ks if o < -0.9], default=None)
            rgt = min([o for o in ks if o > 0.9], default=None)
            # Another road beside this one, at the same height, shares the space.
            for o, j in rh[k]:
                if road_cut.kind[j] == str(i) or abs(road_cut.level[j] - q[k, 1]) > 2 or abs(o) < 2.5:
                    continue
                if o < 0 and (left is None or left < o):
                    left = o / 2
                if o > 0 and (rgt is None or rgt > o):
                    rgt = o / 2
            level_ok = lambda j: (paint_cut.level[j] == 2) == flat or not flat
            lines = [(o, paint_cut.kind[j]) for o, j in ph[k] if level_ok(j)]
            cuts.append((left, rgt, lines, left is not None and rgt is not None))
        r.update(s=s, q=q, d=d, right=right, cuts=cuts, half=half)


def direction_lanes(r, side, inside):
    """
    Lanes for one direction of a road: sections of steady lane count. Only
    stations `inside` the junctions at its ends are measured, because kerbs bend away there.
    """
    found, cars_only, free = [], [], []
    for at, (left, right, lines, whole) in enumerate(r["cuts"]):
        lines = [(o, k) for o, k in lines if k not in KERB_PAINT]
        l = left if left is not None else -r["half"]
        g = right if right is not None else r["half"]
        if not r["one"]:
            painted = [o for o, k in lines if k in CENTRE and l + 2 < o < g - 2]
            other = [o for o, k in lines if l + 2 < o < g - 2]
            mid = (l + g) / 2
            near = min(painted or [o for o in other if abs(o - mid) < 1.5], key=lambda o: abs(o - mid), default=mid)
            l, g = (l, near) if side > 0 else (near, g)
        lanes = lanes_between(l, g, [o for o, _ in lines]) if g - l > 2.2 else [((l + g) / 2, g - l)]
        # Between two rows of parked cars, drivers keep to the middle.
        if r["one"] and at in r.get("rows", ()) and g - l < 6.6 and len(lanes) > 1:
            lanes = [((l + g) / 2, min(g - l, 4.2))]
        if side < 0:
            lanes = [(-m, w) for m, w in reversed(lanes)]
            l, g = -g, -l
        first = lanes[0][0] + lanes[0][1] / 2 if lanes else 0
        sign = 1 if side > 0 else -1
        bus = any(k in BUS and abs(o * sign - first) < 0.9 for o, k in lines) and len(lanes) > 1
        found.append(lanes if whole or left is not None or right is not None or r["level"] != 0 else [])
        cars_only.append(bus)
        free.append((l, g))
    if side < 0:
        found, cars_only, free = found[::-1], cars_only[::-1], free[::-1]
        q, d, right = r["q"][::-1], -r["d"][::-1], -r["right"][::-1]
    else:
        q, d, right = r["q"], r["d"], r["right"]
    if any(found[inside[0] : inside[1] + 1]):
        found = [f if inside[0] <= i <= inside[1] else [] for i, f in enumerate(found)]
    if not any(found):
        n = 1 if not r["one"] or r["width"] < 6.5 else max(1, round((r["width"] - 1) / LANE))
        w = (r["width"] if r["one"] else r["width"] / 2) / n
        start = -r["width"] / 2
        found = [[(start + w * (k + 0.5), min(w, 4.2)) for k in range(n)]] * len(q)
    counts, runs = steady([len(f) for f in found])
    sections = []
    for a, b in runs:
        n = counts[a]
        good = [i for i in range(a, b + 1) if len(found[i]) == n]
        if not good:
            good = [min((i for i in range(len(found)) if len(found[i]) == n), key=lambda i: abs(i - a))]
        idx = np.arange(a, b + 1)
        mids = np.array([smooth(np.interp(idx, good, [found[i][k][0] for i in good]), 4) for k in range(n)])
        widths = [float(np.median([found[i][k][1] for i in good])) for k in range(n)]
        bus = np.mean([cars_only[i] for i in range(a, b + 1)]) > 0.5
        sections.append({"a": a, "b": b, "mids": mids, "widths": widths, "bus": bool(bus)})
    return {"q": q, "d": d, "right": right, "sections": sections, "free": free}


# --- junctions -----------------------------------------------------------


def curve(p, dp, q, dq):
    """From p heading dp to q heading dq."""
    gap = np.hypot(*(q - p))
    h = gap * 0.39
    t = np.linspace(0, 1, max(3, int(gap / 1.6) + 2))[:, None]
    a, b = p + dp * h, q - dq * h
    return (1 - t) ** 3 * p + 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t**2 * b + t**3 * q


def heading(d):
    return math.atan2(d[0], -d[1])


def wrap(a):
    return (a + math.pi) % (2 * math.pi) - math.pi


class Net:
    def __init__(self):
        self.paths = []

    def add(self, pts, **more):
        self.paths.append({"p": np.asarray(pts, float), "next": [], **more})
        return len(self.paths) - 1


def build():
    lines = split_at_joins(read_tiles())
    number_nodes(lines)
    roads = [r for r in join_chains(lines) if len(r["p"]) > 1]
    allp = np.vstack([r["p"] for r in roads])
    x0, z0, x1, z1 = allp[:, 0].min(), allp[:, 2].min(), allp[:, 0].max(), allp[:, 2].max()
    kerbs, paint, arrows = read_lta([x0 + WORLD[0] - 30, WORLD[1] - z1 - 30, x1 + WORLD[0] + 30, WORLD[1] - z0 + 30])
    print(f"{len(roads)} roads, {len(paint[0]):,} pieces of paint, {len(arrows):,} arrows", flush=True)
    measure(roads, kerbs, paint)
    kerbside = parking(roads, arrows)

    # Nodes joined by a very short road are one junction.
    degree = Counter(n for r in roads for n in (r["a"], r["b"]))
    group = {n: n for n in degree}

    def root(n):
        while group[n] != n:
            n = group[n]
        return n

    inner = []
    for i, r in enumerate(roads):
        length = r["s"][-1]
        if degree[r["a"]] > 2 and degree[r["b"]] > 2 and length < 24:
            group[root(r["a"])] = root(r["b"])
            inner.append(i)
        elif length < 7 and degree[r["a"]] > 1 and degree[r["b"]] > 1:
            group[root(r["a"])] = root(r["b"])
            inner.append(i)
    inner = set(inner)
    reach = defaultdict(set)
    for i in inner:
        r = roads[i]
        reach[r["a"]].add(r["b"])
        if not r["one"]:
            reach[r["b"]].add(r["a"])

    def reachable(n):
        seen, todo = {n}, [n]
        while todo:
            for m in reach[todo.pop()] - seen:
                seen.add(m), todo.append(m)
        return seen

    # Room each junction needs, from the widest road through it.
    room = defaultdict(float)
    for i, r in enumerate(roads):
        w = np.median([(c[1] - c[0]) if c[3] else r["width"] for c in r["cuts"]])
        r["span"] = float(min(w, 22))
    stops = Cutter(*[c[np.isin(paint[2], list(STOP))] for c in paint])

    net = Net()
    ins, outs = defaultdict(list), defaultdict(list)
    for i, r in enumerate(roads):
        if i in inner:
            continue
        for side in ([1] if r["one"] else [1, -1]):
            turn = slice(None, None, side)
            way = {"q": r["q"][turn], "d": r["d"][turn] * side, "right": r["right"][turn] * side}
            a, b = (r["a"], r["b"]) if side > 0 else (r["b"], r["a"])
            n = len(way["q"])
            step = r["s"][-1] / (n - 1)

            def clear(node):
                """How far from the node the crossing roads reach."""
                if degree[node] <= 2 and root(node) == node:
                    return 0.0
                me = way["d"][0 if node == a else -1]
                far = 0.0
                for k, o in enumerate(roads):
                    if k == i or root(node) not in (root(o["a"]), root(o["b"])):
                        continue
                    if min(np.hypot(*(o["p"][e][[0, 2]] - way["q"][0 if node == a else -1][[0, 2]])) for e in (0, -1)) > 14:
                        continue
                    e = o["d"][0 if root(o["a"]) == root(node) else -1]
                    cross = abs(me[0] * e[1] - me[1] * e[0])
                    if cross > 0.5:
                        far = max(far, o["span"] / 2 / cross + 3)
                return far

            head = min(clear(a), r["s"][-1] * 0.4)
            tail = min(clear(b), r["s"][-1] * 0.4)
            marked = False
            if tail > 0 or degree[b] > 1:
                # A painted stop line wins over the estimate.
                last = way["q"][-1][[0, 2]]
                k0 = max(0, n - 1 - int(36 / step))
                probe = shapely.linestrings(way["q"][k0:][:, [0, 2]] - way["right"][k0:] * 1.2) if n - k0 > 1 else None
                hits = stops.tree.query(probe, predicate="intersects") if probe is not None else []
                best = []
                for j in hits:
                    cos = abs(np.dot(stops.dir[j], way["d"][-1])) / max(stops.len[j], 1e-9)
                    if cos < 0.5 and stops.len[j] > 1.5:
                        m = shapely.intersection(probe, shapely.LineString([stops.a[j], stops.b[j]]))
                        if not m.is_empty:
                            c = np.array(m.centroid.coords[0])
                            best.append(float(np.min(np.hypot(*(way["q"][k0:][:, [0, 2]] - c).T).argmin() + k0) * step))
                if best:
                    at = max(best) if tail == 0 else min(best, key=lambda v: abs(r["s"][-1] - v - tail))
                    if r["s"][-1] - at < r["s"][-1] * 0.6:
                        tail, marked = r["s"][-1] - at + 1.0, True
            first = int(math.ceil(head / step))
            final = n - 1 - int(math.ceil(tail / step))
            if final - first < 1:
                mid = n // 2
                first, final = max(0, min(first, mid - 1)), min(n - 1, max(final, mid))
            way = direction_lanes(r, side, (first, final))
            before = None
            for sec in way["sections"]:
                s0, s1 = max(sec["a"], first), min(sec["b"], final)
                if s1 - s0 < 1:
                    continue
                idx = np.arange(s0, s1 + 1)
                ids = []
                for k, m in enumerate(sec["mids"]):
                    off = m[idx - sec["a"]]
                    pts = way["q"][idx][:, [0, 2]] + way["right"][idx] * off[:, None]
                    ids.append(net.add(np.c_[pts[:, 0], way["q"][idx][:, 1], pts[:, 1]], road=i, side=side, k=k, n=len(sec["mids"]), v=SPEED[r["cls"]],
                                       w=sec["widths"][k], bus=int(sec["bus"] and k == 0), cls=r["cls"], turn="", name=r["name"], level=r["level"]))
                if before:
                    link_sections(net, before, ids, way)
                else:
                    outs[root(a)].append({"ids": ids, "node": a, "road": i, "side": side})
                before = ids
            if before:
                ins[root(b)].append({"ids": before, "node": b, "road": i, "side": side, "marked": marked})
    keep_clear(net)
    link_junctions(net, roads, ins, outs, reachable, arrows, degree)
    find_stop_lines(net, stops)
    return net, arrows, kerbside


CLEAR = 2.3  # between the middles of a waiting car's bumper and a passing lane


def keep_clear(net):
    """Pull lane ends back out of the way of lanes of other roads."""
    P = net.paths
    lines = [shapely.LineString(p["p"][:, [0, 2]]) for p in P]
    tree = STRtree(lines)
    cuts = []
    for i, p in enumerate(P):
        line, long = lines[i], lines[i].length
        along = np.r_[0, np.cumsum(np.hypot(*np.diff(p["p"][:, [0, 2]], axis=0).T))]
        most = min(20.0, (long - 7) / 2)
        cut = [0.0, 0.0]
        for end in (0, 1):
            for back in np.arange(0, most, 0.5):
                s = long - back if end else back
                at = line.interpolate(s)
                y = np.interp(s, along, p["p"][:, 1])
                busy = [j for j in tree.query(at, predicate="dwithin", distance=CLEAR) if P[j]["road"] != p["road"]]
                if not any(abs(np.interp(lines[j].project(at) / lines[j].length, np.linspace(0, 1, len(P[j]["p"])), P[j]["p"][:, 1]) - y) < 2 for j in busy):
                    cut[end] = back
                    break
        cuts.append((along, cut))
    moved = 0
    for p, (along, (a, b)) in zip(P, cuts):
        if a or b:
            s0, s1 = a, along[-1] - b
            s = np.r_[s0, along[(along > s0 + 0.3) & (along < s1 - 0.3)], s1]
            p["p"] = np.c_[[np.interp(s, along, p["p"][:, c]) for c in range(3)]].T
            moved += 1
    print(f"{moved} lanes made shorter to keep crossings clear")


def find_stop_lines(net, stops):
    """Where a painted line stops each lane, for lights part-way along a road."""
    for p in net.paths:
        p["stops"] = []
        if p["turn"]:
            continue
        q = p["p"][:, [0, 2]]
        line = shapely.LineString(q)
        d = np.diff(q, axis=0)
        along = np.r_[0, np.cumsum(np.hypot(*d.T))]
        at = []
        for j in stops.tree.query(line, predicate="intersects"):
            m = line.intersection(shapely.LineString([stops.a[j], stops.b[j]]))
            if m.is_empty or stops.len[j] < 1.5 or (stops.level[j] == 2) != (p["level"] == 0):
                continue
            s = line.project(m.centroid)
            k = min(len(d) - 1, int(np.searchsorted(along, s, side="right")) - 1)
            if abs(np.dot(d[k], stops.dir[j])) / (np.hypot(*d[k]) * stops.len[j]) < 0.4 and 8 < s < along[-1] - 6:
                at.append(s)
        p["stops"] = [round(float(v) - 0.8, 1) for v in merge_near(sorted(at), 3)]


def link_sections(net, before, after, way):
    """Where the number of lanes changes: slide each lane to its nearest one."""
    end = lambda i: net.paths[i]["p"][-1][[0, 2]]
    start = lambda i: net.paths[i]["p"][0][[0, 2]]
    pairs = {(u, min(after, key=lambda v: np.hypot(*(end(u) - start(v))))) for u in before}
    pairs |= {(min(before, key=lambda u: np.hypot(*(end(u) - start(v)))), v) for v in after}
    for ids, forward in ((before, False), (after, True)):
        for i in ids:
            p = net.paths[i]["p"]
            # Leave room for the slide, about 8 m for each metre sideways.
            cut = max(0, min(6, (len(p) - 2) // 3))
            net.paths[i]["p"] = p[cut:] if forward else p[: len(p) - cut]
    for u, v in pairs:
        net.paths[u]["next"].append(v)  # replaced by a curve in finish()


def link_junctions(net, roads, ins, outs, reachable, arrows, degree):
    tree = cKDTree([(a[0], a[1]) for a in arrows])
    P = net.paths

    def end_dir(i, last):
        p = P[i]["p"][:, [0, 2]]
        d = p[-1] - p[max(0, len(p) - 3)] if last else p[min(2, len(p) - 1)] - p[0]
        return d / max(np.hypot(*d), 1e-6)

    def painted(i):
        """Turns the arrows on a lane allow."""
        may = set()
        p = P[i]["p"][-20:]
        d = heading(end_dir(i, True))
        for x, _, z in p[::1]:
            for j in tree.query_ball_point((x, z), 1.7):
                a = arrows[j]
                if abs(wrap(a[2] - d)) < 0.6 and (a[4] == 2) == (P[i]["level"] == 0):
                    may |= set(ARROWS.get(a[3], ""))
        return may

    for cluster, arrivals in ins.items():
        leaving = outs.get(cluster, [])
        for u in arrivals:
            ways = []
            around = reachable(u["node"])
            du = np.mean([end_dir(i, True) for i in u["ids"]], axis=0)
            for v in leaving:
                if v["node"] not in around or (v["road"] == u["road"] and v["side"] != u["side"]):
                    continue
                dv = np.mean([end_dir(i, False) for i in v["ids"]], axis=0)
                t = wrap(heading(dv) - heading(du))
                if abs(t) > 2.6:
                    continue
                kind = "S" if abs(t) < 0.6 else "R" if t > 0 else "L"
                ways.append((kind, t, v))
            if not ways:
                continue
            # With nothing straight on, the gentlest bend of a two-way choice may still be straight.
            kinds = {k for k, _, _ in ways}
            n = len(u["ids"])
            has = [painted(i) for i in u["ids"]]
            links = set()
            for kind, t, v in ways:
                m = len(v["ids"])
                if kind == "S":
                    for i in u["ids"]:
                        p, d = P[i]["p"][-1][[0, 2]], end_dir(i, True)
                        k = u["ids"].index(i)
                        if has[k] and "S" not in has[k] and has[k] & kinds:
                            continue
                        side = [np.dot(P[j]["p"][0][[0, 2]] - p, np.array([-d[1], d[0]])) for j in v["ids"]]
                        ahead = [np.dot(P[j]["p"][0][[0, 2]] - p, d) for j in v["ids"]]
                        j = min(range(m), key=lambda j: abs(side[j]))
                        if ahead[j] > 0.5 and abs(side[j]) < max(3.0, ahead[j] * 0.45):
                            links.add((i, v["ids"][j], "S"))
                    # Lanes beyond the junction that nobody reaches yet open up from their nearest one.
                    onto = [l for l in sorted(links) if l[2] == "S" and l[1] in v["ids"]]
                    for j in v["ids"]:
                        if not onto or any(l[1] == j for l in onto):
                            continue
                        q = P[j]["p"][0][[0, 2]]
                        i = min((l[0] for l in onto), key=lambda i: abs(np.dot(q - P[i]["p"][-1][[0, 2]], np.array([-du[1], du[0]]))))
                        if np.hypot(*(q - P[i]["p"][-1][[0, 2]])) > 9:
                            links.add((i, j, "S"))
                else:
                    may = [k for k in range(n) if kind in has[k]]
                    if not may:
                        may = [0 if kind == "L" else n - 1]
                    may = may if kind == "L" else may[::-1]
                    for c, k in enumerate(may):
                        c = min(c, m - 1)
                        links.add((u["ids"][k], v["ids"][c if kind == "L" else m - 1 - c], kind))
            # No lane may lead nowhere while its road goes on.
            for i in u["ids"]:
                if any(l[0] == i for l in links):
                    continue
                p, d = P[i]["p"][-1][[0, 2]], end_dir(i, True)
                kind, t, v = min(ways, key=lambda w: abs(w[1]))
                near = min(v["ids"], key=lambda j: np.hypot(*(P[j]["p"][0][[0, 2]] - p)))
                links.add((i, near, kind))
            for i, j, kind in sorted(links):
                add_turn(net, i, j, kind, cluster, u["marked"], end_dir)
    # Slides between sections of a road.
    for i in range(len(P)):
        for j in [j for j in P[i]["next"] if not P[j].get("turn") and P[i].get("turn") == ""]:
            P[i]["next"].remove(j)
            add_turn(net, i, j, "M", None, False, end_dir)


def add_turn(net, i, j, kind, cluster, marked, end_dir):
    u, v = net.paths[i], net.paths[j]
    a, b = u["p"][-1], v["p"][0]
    xz = curve(a[[0, 2]], end_dir(i, True), b[[0, 2]], end_dir(j, False))
    y = np.linspace(a[1], b[1], len(xz))
    d = np.diff(xz, axis=0)
    h = np.unwrap(np.arctan2(d[:, 0], -d[:, 1]))
    bend = np.max(np.abs(np.diff(h)) / np.maximum(np.hypot(*d[1:].T), 0.1), initial=1e-4)
    speed = min(max(u["v"], v["v"]), max(3.2, math.sqrt(2.4 / max(bend, 1e-4))))
    t = net.add(np.c_[xz[:, 0], y, xz[:, 1]], road=-1, side=0, k=0, n=1, v=speed, w=3.0, bus=0, cls=v["cls"], turn=kind, name="", level=u["level"],
                junction=cluster, marked=marked)
    u["next"].append(t)
    net.paths[t]["next"].append(j)


def conflicts(net):
    """Turns that cross or join each other, for giving way."""
    by = defaultdict(list)
    comes = {}
    for i, p in enumerate(net.paths):
        for t in p["next"]:
            if net.paths[t]["turn"]:
                comes[t] = i
    for i, p in enumerate(net.paths):
        p["cross"] = []
        if p["turn"]:
            by[p["junction"] if p["junction"] is not None else ("m", p["next"][0])].append(i)
    dense = {}
    for ids in by.values():
        for i in ids:
            p = net.paths[i]["p"]
            along = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, [0, 2]], axis=0).T))]
            s = np.arange(0, along[-1] + 0.7, 0.7)
            dense[i] = np.c_[[np.interp(s, along, p[:, c]) for c in range(3)]].T
        for a, i in enumerate(ids):
            for j in ids[a + 1 :]:
                if comes[i] == comes[j]:
                    continue
                gap = np.linalg.norm(dense[i][:, None] - dense[j][None], axis=2)
                if gap.min() < 2.1:
                    net.paths[i]["cross"].append(j)
                    net.paths[j]["cross"].append(i)


# --- parking -------------------------------------------------------------

BAY = 2.1  # width kept free for parked cars
# One-way streets narrower than this have no parked cars in photos of 2022 and 2023, even without a yellow line (Duxton Road, Handy Road).
ROOMY = 7.4


def parking(roads, arrows):
    """
    Finds kerbs on quiet streets with room to spare, no yellow line and no
    arrow in the lane beside them, and moves the road's edge out past the
    parked cars, so that lanes keep clear.
    """
    rows = []
    painted = cKDTree([(a[0], a[1]) for a in arrows])
    quiet = {"residential", "unclassified", "living_street"}
    for i, r in enumerate(roads):
        if r["cls"] not in quiet or r["level"] != 0:
            continue
        cuts = r["cuts"]
        whole = [c[1] - c[0] if c[3] else 0 for c in cuts]
        for side in (0, 1):
            run = []
            for k in range(len(cuts) + 1):
                good = False
                # Drivers keep clear of corners.
                if 3 <= k < len(cuts) - 3 and cuts[k][3]:
                    left, right, lines, _ = cuts[k]
                    edge = cuts[k][side]
                    paint = any(c in KERB_PAINT and abs(o - edge) < 1.6 for o, c in lines)
                    x, z = r["q"][k][0] + r["right"][k][0] * edge, r["q"][k][2] + r["right"][k][1] * edge
                    for j in painted.query_ball_point((x, z), 8):
                        across = (arrows[j][0] - x) * r["right"][k][0] + (arrows[j][1] - z) * r["right"][k][1]
                        paint = paint or 0 < (across if side == 0 else -across) < 2.9
                    good = not paint and whole[k] >= (ROOMY if r["one"] else 0) and right - left - BAY >= (3.1 if r["one"] else 5.9)
                if good:
                    run.append(k)
                    continue
                if len(run) * STEP > 14:
                    pts = []
                    for j in run:
                        e = cuts[j][side]
                        x, y, z = r["q"][j]
                        pts.append([round(float(x + r["right"][j][0] * e), 2), round(float(z + r["right"][j][1] * e), 2), round(float(y), 2)])
                    rows.append({"road": i, "side": side, "one": bool(r["one"]), "edge": pts})
                    r.setdefault("rows", set()).update(run)
                    for j in run:
                        c = list(cuts[j])
                        c[side] += BAY if side == 0 else -BAY
                        cuts[j] = tuple(c)
                run = []
    return rows


def drop_dead_ends(paths):
    """Takes out lanes that lead nowhere, except where the built map ends."""
    ids = {f.stem for f in (ROOT / "public/tiles/ground").glob("*.tile")}
    built = lambda x, z: f"{math.floor((x + WORLD[0]) / 256)}_{math.floor((WORLD[1] - z) / 256)}" in ids

    def leaves(p):
        (x, _, z), (u, _, w) = p["p"][-1], p["p"][-2]
        n = math.hypot(x - u, z - w)
        return not built(x + (x - u) / n * 30, z + (z - w) / n * 30)

    comes = defaultdict(list)
    for i, p in enumerate(paths):
        for j in p["next"]:
            comes[j].append(i)
    gone = set()
    todo = [i for i, p in enumerate(paths) if not p["next"] and not leaves(p)]
    while todo:
        j = todo.pop()
        if j in gone:
            continue
        gone.add(j)
        for i in comes[j]:
            paths[i]["next"].remove(j)
            if not paths[i]["next"]:
                todo.append(i)
    keep = [i for i in range(len(paths)) if i not in gone]
    new = {i: k for k, i in enumerate(keep)}
    out = [paths[i] for i in keep]
    for p in out:
        p["next"] = [new[j] for j in p["next"]]
        p["cross"] = [new[j] for j in p["cross"] if j in new]
    return out


def main():
    net, arrows, park = build()
    conflicts(net)
    count = len(net.paths)
    net.paths = drop_dead_ends(net.paths)
    print(f"{count - len(net.paths)} lanes and turns lead nowhere and are left out")
    P = net.paths
    lanes = [p for p in P if not p["turn"]]
    total = sum(np.sum(np.hypot(*np.diff(p["p"][:, [0, 2]], axis=0).T)) for p in lanes)
    print(f"{len(lanes)} lanes, {total / 1000:.1f} km, {len(P) - len(lanes)} turns, dead ends {sum(not p['next'] for p in lanes)}")
    print("lanes per section", Counter(p["n"] for p in lanes if p["k"] == 0))
    # How well do the lanes fit LTA's own arrows?
    segs = [shapely.LineString(p["p"][:, [0, 2]]) for p in P]
    tree = STRtree(segs)
    ds = []
    for x, z, b, k, lv in arrows:
        q = shapely.Point(x, z)
        best = 99
        for j in tree.query(q, predicate="dwithin", distance=4):
            s = segs[j].project(q)
            u, v = segs[j].interpolate(max(0, s - 1)), segs[j].interpolate(s + 1)
            if abs(wrap(math.atan2(v.x - u.x, -(v.y - u.y)) - b)) < 0.7:
                best = min(best, segs[j].distance(q))
        ds.append(best)
    ds = np.array(ds)
    near = ds[ds < 90]
    print(f"arrows on a lane going the same way: {len(near)} of {len(ds)}; within 0.5 m {np.mean(near < 0.5):.0%}, within 1 m {np.mean(near < 1):.0%}, median {np.median(near):.2f} m")
    OUT.mkdir(parents=True, exist_ok=True)
    paths = [
        {"p": np.round(p["p"], 2).tolist(), "next": p["next"], "k": p["k"], "n": p["n"], "road": p["road"] * 2 + (p["side"] < 0) if p["road"] >= 0 else -1,
         "v": round(p["v"], 1), "w": round(p["w"], 2), "bus": p["bus"], "cls": p["cls"], "turn": p["turn"], "cross": p["cross"], "stops": p.get("stops", []),
         "junction": int(p["junction"]) if p.get("junction") is not None else -1, "marked": bool(p.get("marked"))}
        for p in P
    ]
    (OUT / "lanes.json").write_text(json.dumps({"paths": paths, "parking": park}))
    print(f"{len(park)} kerbs to park at, {sum(len(p['edge']) for p in park) * STEP / 1000:.1f} km")


if __name__ == "__main__":
    main()
