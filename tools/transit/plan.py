"""Step 2. Splits each surveyed bridge into its deck and its stairs.

    python3 tools/transit/plan.py
    python3 tools/transit/plan.py --tiles 110,133,127,143  # only a new area; the other plans stay

LTA surveys a bridge as one outline. This finds the long pieces in it: those over a road are
the deck, and pieces beside the road are stairs. What it gets wrong is put right by hand in
data/transit/fixes.json. Writes data/transit/plan.json, in SVY21 metres.
"""

import argparse
import json
import math

import numpy as np
import shapely
from shapely import Polygon, affinity

import area

OUT = area.ROOT / "data" / "transit"
STEP = 0.2
#: Narrower than this is a survey line that wobbles, not a place to walk.
NARROW = 1.3


def directions(shape):
    """Headings of the edges, longest first, that differ by more than 6 degrees."""
    ring = np.array(shape.exterior.coords)
    d = np.diff(ring, axis=0)
    found = []
    for angle, length in sorted(zip(np.degrees(np.arctan2(d[:, 1], d[:, 0])) % 90, np.hypot(*d.T)), key=lambda e: -e[1]):
        if length > 1.5 and all(min(abs(angle - a), 90 - abs(angle - a)) > 6 for a in found):
            found.append(angle)
    return found[:5]


def largest(cells):
    """The largest rectangle of true cells: (area, row0, row1, col0, col1)."""
    best = (0, 0, 0, 0, 0)
    tall = np.zeros(cells.shape[1] + 1, int)
    for r, row in enumerate(cells):
        tall[:-1] = np.where(row, tall[:-1] + 1, 0)
        stack = []
        for c, h in enumerate(tall.tolist()):
            start = c
            while stack and stack[-1][1] >= h:
                start, high = stack.pop()
                size = high * (c - start)
                if min(high, c - start) * STEP >= NARROW and size > best[0]:
                    best = (size, r - high + 1, r + 1, start, c)
            stack.append((start, h))
    return best


def pieces(shape, most=12):
    """Rectangles that fill a shape, largest first."""
    out = []
    left = shape.buffer(0.12, join_style="mitre")
    turns = directions(shape)
    centre = shape.centroid
    for _ in range(most):
        if left.is_empty:
            break
        best = None
        for angle in turns:
            turned = affinity.rotate(left, -angle, origin=centre)
            x0, y0, x1, y1 = turned.bounds
            xs, ys = np.meshgrid(np.arange(x0 + STEP / 2, x1, STEP), np.arange(y0 + STEP / 2, y1, STEP))
            size, r0, r1, c0, c1 = largest(shapely.contains_xy(turned, xs, ys))
            if size and (best is None or size > best[0]):
                best = (size, affinity.rotate(shapely.box(x0 + c0 * STEP, y0 + r0 * STEP, x0 + c1 * STEP, y0 + r1 * STEP), angle, origin=centre))
        if best is None or best[0] * STEP * STEP < 3:
            break
        out.append(best[1])
        left = left.difference(best[1].buffer(0.1, join_style="mitre"))
    return out


class Strip:
    """A rectangle with a long axis."""

    def __init__(self, box):
        self.box = box
        c = np.array(box.exterior.coords)[:4]
        a, b = c[1] - c[0], c[2] - c[1]
        if np.hypot(*a) < np.hypot(*b):
            a, b = b, a
        self.length, self.width = np.hypot(*a), np.hypot(*b)
        self.u, self.v = a / self.length, b / self.width
        self.middle = c.mean(axis=0)

    def at(self, along, across=0.0):
        return self.middle + self.u * (along - self.length / 2) + self.v * across

    def part(self, a, b):
        half = self.width / 2
        return Polygon([self.at(a, -half), self.at(b, -half), self.at(b, half), self.at(a, half)])

    def reach(self, shape):
        """The stretch of the axis that lies beside a shape."""
        p = (shapely.get_coordinates(shape) - self.middle) @ self.u + self.length / 2
        return max(0.0, p.min()), min(self.length, p.max())


def arms(strip, deck):
    """The stairs along a strip that touches the deck: (path from the top, width) each, and the landing."""
    touch = strip.box.buffer(0.35, join_style="mitre").intersection(deck)
    if touch.area < 0.2:
        return None
    a, b = strip.reach(touch)
    if b - a < strip.width * 0.6:
        a, b = max(0, (a + b - strip.width) / 2), min(strip.length, (a + b + strip.width) / 2)
    stairs, landing = [], [a, b]
    for start, end in ((a, 0.0), (b, strip.length)):
        run = abs(end - start)
        if run >= 6:
            stairs.append({"path": [strip.at(start), strip.at(end)], "width": strip.width})
        elif start == a:
            landing[0] = end
        else:
            landing[1] = end
    return stairs, strip.part(*landing)


def dogleg(strip, deck):
    """Two flights side by side, for a piece too short for one."""
    a, b = strip.reach(strip.box.buffer(0.35, join_style="mitre").intersection(deck))
    away = 1 if (a + b) / 2 < strip.length / 2 else -1
    top, far = (max(b if b < strip.length * 0.6 else 0.0, 0.0), strip.length) if away > 0 else (min(a if a > strip.length * 0.4 else strip.length, strip.length), 0.0)
    wide = strip.width / 2
    turn = far - away * wide / 2
    side = wide / 2
    return {"path": [strip.at(top, side), strip.at(turn, side), strip.at(turn, -side), strip.at(top, -side)], "width": wide - 0.05}


def free(shape, own):
    """Can stairs stand here? Not on a road, in water, or in a building."""
    if area.share(shape, area.ROAD, area.WATER, area.NONE, 255) > 0.04 or shape.intersection(own).area > 0.6:
        return False
    return all(outline.intersection(shape).area < 0.1 for _, outline in area.buildings(shape))


def stair_shape(stair, spare=0.0):
    return shapely.linestrings(np.array(stair["path"])).buffer(stair["width"] / 2 + spare, cap_style="flat", join_style="mitre")


def end_stairs(deck, stairs, along):
    """Stairs for each end of the deck that LTA leaves hanging: no stairs drawn, and no building to walk into.

    A lift where there is no room for stairs.
    """
    axis = Strip(shapely.minimum_rotated_rectangle(deck)) if along is None else along
    added, lifts = [], []
    for side in (0, 1):
        tip = axis.at(0 if side == 0 else axis.length)
        out = axis.u * (-1 if side == 0 else 1)
        near = shapely.Point(tip).buffer(axis.width / 2 + 9)
        if any(near.intersects(shapely.Point(s["path"][0])) for s in stairs):
            continue
        beyond = shapely.linestrings([tip + out * 0.2, tip + out * 2.0]).buffer(axis.width / 2 - 0.2, cap_style="flat")
        if any(outline.intersects(beyond) for _, outline in area.buildings(beyond)):
            continue
        width = min(2.2, axis.width)
        ways = [(tip, out)]
        for turn in (1, -1):
            across = axis.v * turn
            ways.append((tip - out * (width / 2 + 0.05) + across * axis.width / 2, across))
        for start, way in ways:
            stair = {"path": [start, start + way * 12.4], "width": round(float(width), 2)}
            if free(stair_shape(stair, 0.4), deck):
                added.append(stair)
                break
        else:
            middle = tip + out * 1.15
            if free(shapely.Point(middle).buffer(1.2), deck):
                lifts.append({"at": middle, "toward": tip})
            else:
                print(f"  no room for stairs or a lift at {np.round(tip, 1).tolist()}")
    return added, lifts


#: Metres from a road or path up to a bridge deck, and the steepest stairs allowed.
RISE = 5.42
STEEPEST = 0.62


def lengthen(stair, deck, others):
    """Real stairs climb about 1 in 2. An outline too short for that is drawn longer where there is room."""
    path = [np.array(p) for p in stair["path"]]
    legs = [np.hypot(*(b - a)) for a, b in zip(path, path[1:])]
    run = sum(legs) - stair["width"] * (len(legs) - 1)
    lack = RISE / STEEPEST - run
    if lack <= 0:
        return stair
    away = path[1] - path[0]
    away = away / np.hypot(*away)
    push = away * (lack if len(path) == 2 else lack / 2)
    longer = {**stair, "path": [path[0], *[p + push for p in path[1:-1]], path[-1] + (push if len(path) == 2 else 0)]}
    grown = stair_shape(longer).difference(stair_shape(stair).buffer(0.1))
    if grown.is_empty:
        return longer
    if free(grown, deck) and not any(grown.intersects(stair_shape(o)) for o in others):
        return longer
    print(f"  steep stairs, {RISE / run:.2f}, at {np.round(path[0], 1).tolist()}")
    return stair


def meet(stair, deck):
    """Starts the stairs exactly at the edge of the deck, and widens the deck where it falls short of them."""
    for path in (stair["path"], stair["path"][::-1])[: 2 if len(stair["path"]) == 4 else 1]:
        path = [np.array(p) for p in path]
        way = (path[1] - path[0]) / np.hypot(*(path[1] - path[0]))
        hits = shapely.get_coordinates(shapely.linestrings([path[0] - way * 1.5, path[0] + way * 1.5]).intersection(deck.boundary))
        if len(hits):
            return {**stair, "path": [min(hits, key=lambda h: np.hypot(*(h - path[0]))), *path[1:]]}, deck
    path = [np.array(p) for p in stair["path"]]
    way = (path[1] - path[0]) / np.hypot(*(path[1] - path[0]))
    for back in np.arange(0.5, 6, 0.25):
        bay = shapely.linestrings([path[0] - way * back, path[0]]).buffer(stair["width"] / 2 + 0.15, cap_style="flat")
        joined = deck.union(bay)
        if joined.geom_type == "Polygon" and bay.intersection(deck).area > 1:
            return stair, shapely.simplify(shapely.set_precision(joined, 0.01), 0.05)
    print(f"  stairs at {np.round(path[0], 1).tolist()} do not meet the deck")
    return stair, deck


def outside(deck):
    """The deck up to the walls of the buildings it runs into."""
    walls = [outline for b, outline in area.buildings(deck) if not b["base"]]
    cut = deck.difference(shapely.union_all(walls)) if walls else deck
    parts = [p for p in shapely.get_parts(cut) if p.geom_type == "Polygon"]
    best = max(parts, key=lambda p: p.area, default=deck)
    return best if best.area > deck.area * 0.6 else deck


def plan(bridge, fix):
    ring = np.array(bridge["ring"]).reshape(-1, 2)
    shape = shapely.make_valid(Polygon(ring))
    if shape.geom_type != "Polygon":
        shape = max(shapely.get_parts(shape), key=lambda p: p.area)
    found = pieces(shape)
    over = [area.share(p, area.ROAD, area.WATER, area.NONE) for p in found]
    main = max(range(len(found)), key=lambda i: over[i] * found[i].area)
    deck = [p for i, p in enumerate(found) if i == main or (over[i] > 0.45 and p.area > 25)]
    rest = [Strip(p) for p in found if not any(p is d for d in deck)]
    stairs = []
    if not fix.get("plain") and "stairs" not in fix:
        whole = shapely.union_all(deck)
        for strip in sorted(rest, key=lambda s: -s.length):
            if strip.box.distance(whole) > 0.4 or strip.length < 4.5:
                continue
            if strip.length < 10.5 and strip.width >= 3.4:
                stairs.append(dogleg(strip, whole))
            elif strip.length >= 6:
                made = arms(strip, whole)
                if made:
                    stairs += made[0]
    for extra in fix.get("stairs", []):
        stairs.append({**extra, "path": [np.array(p) for p in extra["path"]]})
    taken = shapely.union_all([shapely.linestrings(s["path"]).buffer(s["width"] / 2 + 0.03, cap_style="flat", join_style="mitre") for s in stairs])
    # What is left of the survey once the stairs are out, without slivers.
    left = outside(shape.difference(taken)).buffer(-0.45, join_style="mitre").buffer(0.45, join_style="mitre")
    parts = shapely.get_parts(left)
    left = parts[np.argmax(shapely.area(parts))]
    left = shapely.simplify(shapely.set_precision(left, 0.01), 0.08)
    lifts = [{k: np.array(p) for k, p in lift.items()} for lift in fix.get("lifts", [])]
    if not fix.get("plain"):
        if "stairs" not in fix:
            added, found_lifts = end_stairs(left, stairs, Strip(shapely.minimum_rotated_rectangle(deck[0] if len(deck) == 1 else left)))
            stairs += added
            lifts += found_lifts
        stairs = [lengthen(s, left, [o for o in stairs if o is not s]) for s in stairs]
    for i, stair in enumerate(stairs):
        stairs[i], left = meet(stair, left)
    return {
        "id": bridge["id"], "roof": bridge["roof"], "lift": bridge["lift"], "clearance": bridge["clearance"],
        "deck": np.round(shapely.get_coordinates(shapely.geometry.polygon.orient(left))[:-1], 2).ravel().tolist(),
        "stairs": [{"path": np.round(s["path"], 2).ravel().tolist(), "width": round(float(s["width"]), 2), **({"ramp": True} if s.get("ramp") else {})} for s in stairs],
        "lifts": [np.round([*lift["at"], *lift["toward"]], 2).tolist() for lift in lifts],
        **{k: fix[k] for k in ("height", "hidden") if k in fix},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--tiles", help="west,south,east,north in tile numbers")
    args = parser.parse_args()
    bridges = json.loads((OUT / "bridges.json").read_text())
    path = OUT / "fixes.json"
    fixes = json.loads(path.read_text()) if path.exists() else {}
    plans, made = [], 0
    kept = {p["id"]: p for p in json.loads((OUT / "plan.json").read_text())} if args.tiles else {}
    for b in bridges:
        fix = fixes.get(b["id"], {})
        if args.tiles:
            w, s, e, n = map(int, args.tiles.split(","))
            x, y = (int(v) // area.TILE for v in b["id"].split("_"))
            if not (w <= x <= e and s <= y <= n):
                plans += [kept[b["id"]]] if b["id"] in kept else []
                continue
        outline = Polygon(np.array(b["ring"]).reshape(-1, 2)).buffer(0)
        if not fix.get("skip") and area.share(outline, 255) < 0.05:  # not half off the map
            plans.append(plan(b, fix))
            made += 1
    rows = ",\n".join(json.dumps(p, separators=(",", ":")) for p in plans)
    (OUT / "plan.json").write_text(f"[\n{rows}\n]\n")
    print(f"{len(plans)} bridges, {made} of them new, {sum(len(p['stairs']) for p in plans)} stairs")


if __name__ == "__main__":
    main()
