"""Real road edges and footpaths, from the Land Transport Authority's survey lines.

LTA publishes bare lines: kerbs, and the outer edges of footpaths. They do not
say which road they belong to, so this measures from each road's centreline out
to the first kerb on either side. Where no kerb is near, the estimated width
stays. The lines have no heights, so roads keep the ones from network.py.
"""

import numpy as np
import pyogrio
import shapely
from shapely import STRtree

import config as cfg
from fetch import lta_path

SPACING = 4.0  # between measurements along a road
PATH_SPACING = 1.5
SAME_LEVEL = 1.5  # a kerb belongs to a road only if their heights are this close
ALIGNED = np.cos(np.radians(35))  # and if they run in about the same direction
CARRY = 6  # measurements that may be missing before the estimate is used again
PATH_REACH = 6.0  # widest footpath
NEAR = 0.01


def load(kind, bounds):
    """One LTA layer as simple lines in SVY21."""
    name = cfg.LTA_LAYERS[kind]
    path = f"/vsizip/{lta_path(kind)}/{name}/{name.split('_')[0]}.shp"
    _, _, wkb, _ = pyogrio.raw.read(path, bbox=tuple(bounds), columns=[])
    lines = shapely.get_parts(shapely.force_2d(shapely.from_wkb(wkb)))
    return lines[shapely.length(lines) > 0.05]


def unit(v):
    return v / np.maximum(np.hypot(*v.T), 1e-9)[:, None]


def left_of(way):
    return np.column_stack([-way[:, 1], way[:, 0]])


class Pieces:
    """Lines cut into short straight pieces that rays can be tested against."""

    def __init__(self, lines, longest=6.0):
        xy, owner = shapely.get_coordinates(shapely.segmentize(lines, longest), return_index=True)
        same = owner[1:] == owner[:-1]
        a, b, owner = xy[:-1][same], xy[1:][same], owner[1:][same]
        real = np.hypot(*(b - a).T) > 0.01
        self.a, self.b, self.owner = a[real], b[real], owner[real]
        self.way = unit(self.b - self.a)
        self.line = shapely.linestrings(np.stack([self.a, self.b], axis=1))
        self.tree = STRtree(self.line)


def first_hits(origin, direction, reach, pieces, allowed):
    """How far each ray goes before it meets a piece, or infinity.

    `allowed(rays, pieces)` says which pairs count.
    """
    rays = shapely.linestrings(np.stack([origin, origin + direction * np.reshape(reach, (-1, 1))], axis=1))
    r, p = pieces.tree.query(rays, predicate="intersects")
    ok = allowed(r, p)
    r, p = r[ok], p[ok]
    normal = left_of(pieces.way[p])
    speed = np.einsum("ij,ij->i", normal, direction[r])
    gap = np.einsum("ij,ij->i", normal, pieces.a[p] - origin[r])
    out = np.full(len(origin), np.inf)
    sound = np.abs(speed) > 1e-6
    np.minimum.at(out, r[sound], np.maximum(gap[sound] / speed[sound], 0))
    return out


def kerb_heights(kerbs, net):
    """The height of the road each kerb piece most likely belongs to."""
    road = np.flatnonzero(net["surface"] == "road")
    way = unit(net["pb"][road] - net["pa"][road])
    middle = shapely.points((kerbs.a + kerbs.b) / 2)
    k, r = STRtree(net["line"][road]).query(middle, predicate="dwithin", distance=cfg.KERB_REACH)
    parallel = np.abs(np.einsum("ij,ij->i", kerbs.way[k], way[r])) > ALIGNED
    k, i = k[parallel], road[r[parallel]]
    # The road whose estimated edge is nearest wins.
    gap = np.abs(shapely.distance(middle[k], net["line"][i]) - net["width"][i] / 2)
    along = shapely.line_locate_point(net["line"][i], middle[k], normalized=True)
    height = net["ya"][i] + (net["yb"][i] - net["ya"][i]) * along
    out = np.zeros(len(middle))
    order = np.argsort(-gap)
    out[k[order]] = height[order]
    return out


def fill(found, run, estimate):
    """Smooth one side's measurements and bridge short gaps, one road at a time."""
    out = estimate.copy()
    for start, stop in zip(run[:-1], run[1:]):
        part = found[start:stop]
        have = np.flatnonzero(np.isfinite(part))
        if len(have) == 0:
            continue
        # A median of three drops single stray hits, such as the end of an island.
        values = part[have]
        if len(values) > 2:
            values = np.median(np.stack([np.r_[values[:1], values[:-1]], values, np.r_[values[1:], values[-1:]]]), axis=0)
        index = np.arange(stop - start)
        after = np.searchsorted(have, index).clip(0, len(have) - 1)
        before = (np.searchsorted(have, index, side="right") - 1).clip(0)
        nearest = np.minimum(np.abs(have[after] - index), np.abs(have[before] - index))
        near = nearest <= CARRY / 2
        out[start:stop][near] = np.interp(index, have, values)[near]
    return out


def measure(net, kerbs, height):
    """Distance from road centrelines to their edges.

    Adds to `net`: `reach`, as start left, start right, end left, end right for
    every piece, and the matching `width`. Returns the area of the roads as far
    as the measurements go, and the share of road length that met a kerb.
    """
    half = net["width"] / 2
    net["reach"] = np.repeat(half[:, None], 4, axis=1)
    road = np.flatnonzero(net["surface"] == "road")
    count = np.maximum(1, np.ceil(shapely.length(net["line"][road]) / SPACING)).astype(int)
    piece = np.repeat(road, count)
    first = np.cumsum(count) - count
    t = (np.arange(len(piece)) - np.repeat(first, count) + 0.5) / np.repeat(count, count)
    a, b = net["pa"][piece], net["pb"][piece]
    origin, way = a + (b - a) * t[:, None], unit(b - a)
    y = net["ya"][piece] + (net["yb"][piece] - net["ya"][piece]) * t

    def allowed(r, p):
        aligned = np.abs(np.einsum("ij,ij->i", way[r], kerbs.way[p])) > ALIGNED
        return aligned & (np.abs(height[p] - y[r]) < SAME_LEVEL)

    # Pieces that follow each other along one road are smoothed together.
    joined = (net["seg"][road[1:]] == net["seg"][road[:-1]]) & np.all(np.abs(net["pb"][road[:-1]] - net["pa"][road[1:]]) < 1e-6, axis=1)
    run = np.r_[first[np.r_[True, ~joined]], len(piece)]
    sides = []
    hits = np.zeros(len(piece), bool)
    for turn in (1, -1):
        found = first_hits(origin, left_of(way) * turn, np.minimum(cfg.KERB_REACH, half[piece] * 1.9 + 2), kerbs, allowed)
        found[found < 1.2] = np.inf  # an island's tip, or the centreline is off
        hits |= np.isfinite(found)
        sides.append(fill(found, run, half[piece]))

    # Values at the ends of pieces, halfway between the measurements around them.
    last = first + count - 1
    for k, values in enumerate(sides):
        start, end = values[first].copy(), values[last].copy()
        shared = (values[last[:-1]] + values[first[1:]]) / 2
        end[:-1] = np.where(joined, shared, end[:-1])
        start[1:] = np.where(joined, shared, start[1:])
        net["reach"][road, k], net["reach"][road, 2 + k] = start, end
    mean = np.add.reduceat(sides[0] + sides[1], first) / count
    net["width"] = net["width"].copy()
    net["width"][road] = mean

    # Strips of ground-level road between the measured edges.
    flat = net["flat"][piece]
    normal = left_of(way)
    n = np.repeat(count, count)
    lo, hi = a + (b - a) * (t - 0.5 / n)[:, None], a + (b - a) * (t + 0.5 / n)[:, None]
    ends = []
    for values, k, turn in ((sides[0], 0, 1), (sides[1], 1, -1)):
        isfirst, islast = np.zeros(len(piece), bool), np.zeros(len(piece), bool)
        isfirst[first], islast[last] = True, True
        s = (values + np.r_[values[:1], values[:-1]]) / 2
        e = (values + np.r_[values[1:], values[-1:]]) / 2
        s[isfirst], e[islast] = net["reach"][road, k], net["reach"][road, 2 + k]
        ends.append((lo + normal * (turn * s)[:, None], hi + normal * (turn * e)[:, None]))
    (sl, el), (sr, er) = ends
    quads = shapely.convex_hull(shapely.multipoints(np.stack([sl, el, er, sr], axis=1)))[flat]
    # Rounded along the middle, so that bends have no notches.
    level = road[net["flat"][road]]
    middle = shapely.buffer(net["line"][level], net["reach"][level].min(axis=1), quad_segs=3)
    area = shapely.union_all(np.r_[quads, middle])
    steps = shapely.length(net["line"][piece]) / n
    return area, float(steps[hits].sum() / steps.sum())


def close_gaps(lines, widest=1.0):
    """Lines that join up line ends which stop just short of another line."""
    xy, owner = shapely.get_coordinates(lines, return_index=True)
    outer = np.r_[True, owner[1:] != owner[:-1]] | np.r_[owner[1:] != owner[:-1], True]
    ends, owner = xy[outer], owner[outer]
    points = shapely.points(ends)
    e, k = STRtree(lines).query(points, predicate="dwithin", distance=widest)
    other = owner[e] != k
    e, k = e[other], k[other]
    gap = shapely.distance(points[e], lines[k])
    order = np.lexsort((gap, e))
    order = order[np.r_[True, e[order][1:] != e[order][:-1]]] if len(order) else order  # nearest line for each end
    order = order[gap[order] > 1e-6]
    link = shapely.get_coordinates(shapely.shortest_line(points[e[order]], lines[k[order]])).reshape(-1, 2, 2)
    # Reach slightly past both, because lines that only just touch may not count as crossing.
    past = unit(link[:, 1] - link[:, 0]) * NEAR
    return shapely.linestrings(np.stack([link[:, 0] - past, link[:, 1] + past], axis=1))


def settle(area, net, kerb_lines, marking_lines, decks):
    """Move the edge of `area` onto the kerbs.

    Kerbs and the area's own outline cut the plane into faces. A face inside the
    area that no road runs through is behind a kerb, so it goes. A face outside
    that is open to the road, but otherwise ringed by kerbs, is a rounded corner
    or a bay, so it is added, unless it is under a bridge.
    """
    near = shapely.union_all(shapely.buffer(net["line"][net["flat"] & (net["surface"] == "road")], cfg.KERB_REACH + 2, quad_segs=2))
    kerb = shapely.union_all(np.r_[kerb_lines, close_gaps(kerb_lines)])
    lines = shapely.union_all([kerb, area.boundary])
    faces = shapely.get_parts(shapely.polygonize(shapely.get_parts(lines)))
    spots = shapely.point_on_surface(faces)
    shapely.prepare([area, near])
    inside = shapely.intersects(area, spots)
    centre = STRtree(net["line"][net["flat"] & (net["surface"] == "road")])
    ridden = np.zeros(len(faces), bool)
    ridden[np.unique(centre.query(faces, predicate="intersects")[0])] = True

    # Sides of each face that lie on a kerb. Faces are compared side by side,
    # because whole outlines are too large to intersect with each other.
    rings, ring_face = shapely.get_rings(faces, return_index=True)
    xy, ring = shapely.get_coordinates(rings, return_index=True)
    same = ring[1:] == ring[:-1]
    p, q, owner = xy[:-1][same], xy[1:][same], ring_face[ring[1:][same]]
    middle = shapely.points((p + q) / 2)
    kerbed = np.zeros(len(middle), bool)
    kerbed[STRtree(shapely.get_parts(kerb)).query(middle, predicate="dwithin", distance=NEAR)[0]] = True
    on_kerb = np.bincount(owner[kerbed], np.hypot(*(q - p)[kerbed].T), len(faces))
    share = on_kerb / shapely.length(faces)
    size = shapely.area(faces)
    open_edge = shapely.length(faces) - on_kerb > 0.3
    corner = open_edge & ((share > 0.35) & (size < 600) & shapely.covers(near, faces) | (size < 30))

    # Lane paint means road, even where the map has no centreline.
    paint = np.zeros(len(faces))
    if len(marking_lines):
        strokes = Pieces(marking_lines, 2.0)
        spot, length = shapely.points((strokes.a + strokes.b) / 2), shapely.length(strokes.line)
        length[STRtree(shapely.get_parts(decks)).query(spot, predicate="intersects")[0]] = 0  # paint on a bridge
        f, m = STRtree(spot).query(faces, predicate="contains")
        paint = np.bincount(f, length[m], len(faces))
    painted = (paint / size > 0.05) & (paint > 8) & (open_edge | (share > 0.6))

    added = shapely.union_all(faces[~inside & (corner | painted)])
    added = shapely.difference(added, shapely.buffer(decks, 1.0, join_style="mitre"))
    roads = shapely.union_all([added, *faces[inside & (ridden | painted)]])

    # Traffic islands and roundabouts: kerb all round, no paint, road on every
    # side. The measurements can miss these when a centreline strays across one.
    rings = shapely.get_parts(shapely.polygonize(shapely.get_parts(kerb)))
    rings = rings[(shapely.area(rings) < 3000) & (shapely.area(rings) > 0.5)]
    if len(marking_lines):
        # Lane paint that only runs along the kerb says nothing about the ground behind it.
        inner = shapely.buffer(rings, -0.2, join_style="mitre")
        painted = np.bincount(STRtree(strokes.line).query(inner, predicate="intersects")[0], minlength=len(rings)) > 1
        rings = rings[~painted]
    shapely.prepare(roads)
    around = shapely.line_interpolate_point(shapely.boundary(shapely.buffer(rings, 0.4))[:, None], np.linspace(0, 1, 24, endpoint=False), normalized=True)
    rings = rings[shapely.intersects(roads, around).mean(axis=1) > 0.85]
    return shapely.difference(roads, shapely.union_all(rings))


def footpaths(edges, kerbs, road):
    """The strips between footpath edge lines, or between one and its kerb."""
    way = unit(edges.b - edges.a)
    n = np.maximum(1, np.ceil(np.hypot(*(edges.b - edges.a).T) / PATH_SPACING)).astype(int)
    piece = np.repeat(np.arange(len(n)), n)
    t0 = (np.arange(len(piece)) - np.repeat(np.cumsum(n) - n, n)) / np.repeat(n, n)
    t1 = t0 + 1 / np.repeat(n, n)
    a, b = edges.a[piece], edges.b[piece]
    origin, way = a + (b - a) * ((t0 + t1) / 2)[:, None], way[piece]

    def aligned(pieces):
        return lambda r, p: np.abs(np.einsum("ij,ij->i", way[r], pieces.way[p])) > ALIGNED

    def other(r, p):
        return aligned(edges)(r, p) & (edges.owner[p] != edges.owner[piece[r]])

    quads = []
    to_edge, to_kerb = [], []
    for turn in (1, -1):
        side = left_of(way) * turn
        edge = first_hits(origin + side * 0.3, side, PATH_REACH, edges, other) + 0.3
        kerb = first_hits(origin + side * 0.3, side, PATH_REACH, kerbs, aligned(kerbs)) + 0.3
        to_edge.append(np.where(edge < kerb, edge, np.inf)), to_kerb.append(kerb)
    # Two edge lines make a path. A line on its own makes one with the nearest kerb.
    paired = np.isfinite(to_edge[0]) | np.isfinite(to_edge[1])
    for k, turn in ((0, 1), (1, -1)):
        alone = ~paired & (to_kerb[k] <= to_kerb[1 - k])
        across = np.where(paired, to_edge[k], np.where(alone, to_kerb[k], np.inf))
        ok = np.isfinite(across) & (across > 0.8)
        out = left_of(way)[ok] * (turn * across[ok])[:, None]
        p, q = (a + (b - a) * t0[:, None])[ok], (a + (b - a) * t1[:, None])[ok]
        quads.append(shapely.convex_hull(shapely.multipoints(np.stack([p, q, q + out, p + out], axis=1))))
    strips = shapely.union_all(np.concatenate(quads))
    # At corners the strips fan apart. Close the small wedges left between them.
    lines = shapely.union_all([strips.boundary, shapely.union_all(edges.line), shapely.union_all(kerbs.line)])
    wedges = shapely.get_parts(shapely.polygonize(shapely.get_parts(lines)))
    wedges = wedges[shapely.area(wedges) < 40]
    shapely.prepare([strips, road])
    spots = shapely.point_on_surface(wedges)
    wedges = wedges[~shapely.intersects(strips, spots) & ~shapely.intersects(road, spots)]
    wedges = wedges[np.unique(STRtree(edges.line).query(wedges, predicate="dwithin", distance=NEAR)[0])]
    strips = shapely.union_all([strips, *wedges])
    strips = shapely.get_parts(shapely.difference(strips, road))
    return strips[shapely.area(strips) > 3]
