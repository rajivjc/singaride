"""Step 2. Give every road and path on the island a height.

The source only says which parts are bridges or tunnels and how they stack, not
how high they are. So heights are solved over the whole network at once:

- A bridge is as high as it needs to be to clear what it crosses.
- No slope is steeper than its road class allows. When a bridge or a tunnel
  mouth needs more height than its own length can give, the slope carries on
  into the roads that lead to it.

Solving island-wide, rather than tile by tile, is what makes tiles meet.
"""

import numpy as np
import shapely
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from shapely import STRtree

import config as cfg
from geo import load, name_of

STEP = 8.0  # longest piece of a bridge or tunnel, so that it can curve up and down
TOWN_MARGIN = 600
STEEPER = 1.5  # how much steeper paths and stairs may be in towns, to end on the road
PATHS = {"footway", "path", "steps", "pedestrian", "bridleway", "cycleway", "track"}
NETWORK = "network.npz"


def value_at(rules, t, default):
    for rule in rules or []:
        between = rule["between"]
        if between is None or between[0] <= t <= between[1]:
            return rule["value"]
    return default


def flags_at(rules, t):
    found = set()
    for rule in rules or []:
        between = rule["between"]
        if between is None or between[0] <= t <= between[1]:
            found.update(rule["values"])
    return found


def is_oneway(row):
    return any(
        a["access_type"] == "denied"
        and a["when"]
        and a["when"]["heading"] == "backward"
        and not a["when"]["mode"]
        and not a["when"]["using"]
        for a in row["access_restrictions"] or []
    )


def storey(cls, level, flags):
    """How many levels off the ground a piece is, or None to leave it out."""
    if "is_under_construction" in flags or "is_indoor" in flags:
        return None
    bridge, tunnel = "is_bridge" in flags, "is_tunnel" in flags
    minor = cls in {"service", "unknown"}
    if tunnel and level == 0:
        # Untagged tunnels are passages through buildings, unless the road is an expressway.
        # Raffles Boulevard, a primary road, runs level under Marina Square.
        return -1 if cls in {"motorway", "trunk"} else 0
    if level < 0:
        if bridge:
            return 0
        if cls in PATHS and cls != "cycleway" or minor:
            # Malls, stations and basement car parks. Open riverside paths stay.
            return None if tunnel or minor or cls == "steps" else 0
        return level if tunnel else 0
    if bridge:
        return max(level, 1)
    if level > 0 and (minor or cls in PATHS - {"cycleway", "steps"}):
        return None  # car park decks and walkways inside buildings
    return level if cls != "steps" else 0


def build_pieces():
    """Cut segments into straight pieces that each have one level."""
    rows, lines = load(
        "segment",
        ["id", "names", "subtype", "class", "subclass", "connectors", "road_flags", "level_rules", "access_restrictions"],
    )
    node_of, node_xy = {}, []
    a, b, seg, lev, covered = [], [], [], [], []
    segments = []

    def node(key, xy):
        if key is None:
            node_xy.append(xy)
            return len(node_xy) - 1
        if key not in node_of:
            node_of[key] = len(node_xy)
            node_xy.append(xy)
        return node_of[key]

    for row, line in zip(rows, lines):
        cls = row["class"]
        if row["subtype"] != "road" or cls not in cfg.CLASSES:
            continue
        xy = shapely.get_coordinates(line)
        along = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(xy, axis=0).T))])
        length = along[-1]
        if length < 0.01:
            continue
        cuts = {0.0: None, 1.0: None}
        cuts.update((t, None) for t in (along / length).tolist())
        for rule in [*(row["road_flags"] or []), *(row["level_rules"] or [])]:
            cuts.update((t, None) for t in rule["between"] or [])
        for c in row["connectors"] or []:
            cuts[c["at"]] = c["connector_id"]
        ts = sorted(cuts)
        # Cuts within a centimetre are the same place. Keep the one with a connector.
        kept = [ts[0]]
        for t in ts[1:]:
            if (t - kept[-1]) * length > 0.01:
                kept.append(t)
            elif cuts[t] is not None and cuts[kept[-1]] is None:
                kept[-1] = t
        if len(kept) < 2:
            continue
        surface, one, two, _ = cfg.CLASSES[cls]
        oneway = is_oneway(row)
        width = cfg.SUBCLASS_WIDTH.get(row["subclass"], one if oneway else two)
        index = len(segments)
        used = False
        at = lambda t: (float(np.interp(t * length, along, xy[:, 0])), float(np.interp(t * length, along, xy[:, 1])))
        previous = node(cuts[kept[0]], at(kept[0]))
        for t0, t1 in zip(kept, kept[1:]):
            mid = (t0 + t1) / 2
            flags = flags_at(row["road_flags"], mid)
            level = storey(cls, value_at(row["level_rules"], mid, 0), flags)
            end = node(cuts[t1], at(t1))
            if level is not None:
                n = max(1, int(np.ceil((t1 - t0) * length / STEP))) if level else 1
                start = previous
                for i in range(1, n + 1):
                    stop = end if i == n else node(None, at(t0 + (t1 - t0) * i / n))
                    a.append(start), b.append(stop), seg.append(index), lev.append(level)
                    covered.append(bool(flags & {"is_covered", "is_tunnel"}))
                    start = stop
                used = True
            previous = end
        # Appended even if unused, because `index` was taken from the list length.
        segments.append((row["id"], cls, row["subclass"] or "", name_of(row) or "", surface, width, oneway) if used else None)

    return {
        "xy": np.array(node_xy),
        "a": np.array(a),
        "b": np.array(b),
        "seg": np.array(seg),
        "level": np.array(lev),
        "covered": np.array(covered),
        "segments": segments,
    }


def spread(n, a, b, cost, nodes, values, top):
    """Highest value reaching each node when values fall by `cost` along the network."""
    if len(nodes) == 0:
        return np.zeros(n)
    best = np.zeros(n)
    np.maximum.at(best, nodes, values)
    nodes = np.unique(nodes)
    # An extra node, linked to every source, turns this into one shortest-path search.
    # scipy drops zero-length links, so costs keep a tiny floor.
    rows = np.concatenate([a, np.full(len(nodes), n)])
    cols = np.concatenate([b, nodes])
    weights = np.maximum(np.concatenate([cost, top - best[nodes]]), 1e-6)
    order = np.lexsort((weights, cols, rows))
    rows, cols, weights = rows[order], cols[order], weights[order]
    first = np.ones(len(rows), bool)
    first[1:] = (rows[1:] != rows[:-1]) | (cols[1:] != cols[:-1])
    graph = coo_matrix((weights[first], (rows[first], cols[first])), shape=(n + 1, n + 1)).tocsr()
    distance = dijkstra(graph, directed=False, indices=n, limit=top)
    return np.maximum(0, top - distance[:n])


def lowest(n, a, b, cost, nodes, values, top):
    """Lowest value at each node when values rise by `cost` away from `nodes`."""
    rows, cols = np.concatenate([a, np.full(len(nodes), n)]), np.concatenate([b, nodes])
    weights = np.maximum(np.concatenate([cost, values]), 1e-6)
    order = np.lexsort((weights, cols, rows))
    rows, cols, weights = rows[order], cols[order], weights[order]
    first = np.ones(len(rows), bool)
    first[1:] = (rows[1:] != rows[:-1]) | (cols[1:] != cols[:-1])
    graph = coo_matrix((weights[first], (rows[first], cols[first])), shape=(n + 1, n + 1)).tocsr()
    return dijkstra(graph, directed=False, indices=n, limit=top)[:n]


def in_towns(xy):
    """Which points lie in or near an area where paths may not lift roads.

    An area without the town rules keeps its own heights up to its edge, so that its tiles still
    fit when a town is added beside it.
    """
    def within(area, margin=0):
        west, south, east, north = cfg.AREAS[area]
        low, high = np.array([west, south]) * cfg.TILE - margin, np.array([east + 1, north + 1]) * cfg.TILE + margin
        return np.all((xy >= low) & (xy <= high), axis=1)

    town = np.any([within(a, TOWN_MARGIN) for a in cfg.TOWNS], axis=0)
    return town & ~np.any([within(a) for a in cfg.AREAS if a not in cfg.TOWNS], axis=0)


def solve():
    p = build_pieces()
    xy, a, b, level = p["xy"], p["a"], p["b"], p["level"]
    n = len(xy)
    info = p["segments"]
    slope = np.array([cfg.CLASSES[s[1]][3] if s else 0 for s in info])[p["seg"]]
    width = np.array([s[5] if s else 0 for s in info], float)[p["seg"]]
    is_path = np.array([bool(s) and s[4] != "road" for s in info])[p["seg"]]
    length = np.hypot(*(xy[a] - xy[b]).T)
    cost = slope * length
    lines = shapely.linestrings(np.stack([xy[a], xy[b]], axis=1))
    print(f"  {len(a):,} pieces, {np.sum(level > 0):,} on bridges, {np.sum(level < 0):,} in tunnels", flush=True)

    # Riverside paths under bridges are often tagged as tunnels. Digging them
    # down would put them under water, so they stay level and cross at grade.
    rows, water = load("water", ["subtype"])
    wet = np.array([g.geom_type in ("Polygon", "MultiPolygon") and g.area > 5000 for g in water])
    down = np.flatnonzero(level < 0)
    near = STRtree(lines[down]).query(water[wet], predicate="dwithin", distance=15)[1]
    near = down[np.unique(near)]
    level[near[is_path[near]]] = 0

    # Where bridges cross over something lower.
    up = np.flatnonzero(level > 0)
    tree = STRtree(lines)
    i, j = tree.query(lines[up], predicate="intersects")
    i = up[i]
    apart = (level[j] < level[i]) & (level[j] >= 0)
    apart &= (a[i] != a[j]) & (a[i] != b[j]) & (b[i] != a[j]) & (b[i] != b[j])
    over, under = i[apart], j[apart]
    at = shapely.get_coordinates(shapely.centroid(shapely.intersection(lines[over], lines[under])))
    along = np.hypot(*(at - xy[a[under]]).T) / np.maximum(length[under], 1e-6)
    clear = np.where(is_path[under], cfg.CLEAR_PATH, cfg.CLEAR_ROAD)

    # Bridges that touch or run side by side rise together.
    i, j = STRtree(lines[up]).query(lines[up], predicate="dwithin", distance=14)
    i, j = up[i], up[j]
    beside = (i < j) & (level[i] == level[j])
    i, j = i[beside], j[beside]
    gap = shapely.distance(lines[i], lines[j])
    close = gap < (width[i] + width[j]) / 2 + 1.5
    m = len(a)
    links = coo_matrix((np.ones(close.sum()), (i[close], j[close])), shape=(m, m))
    group = connected_components(links, directed=False)[1]
    rise = np.full(group.max() + 1, cfg.WATER_BRIDGE_RISE)
    np.maximum.at(rise, group[over], clear)

    # Start with each bridge rising from its ends as its own length allows.
    top = 60.0
    grounded = np.zeros(n, bool)
    grounded[a[level == 0]] = grounded[b[level == 0]] = True
    ends = np.flatnonzero(grounded)
    room = top - spread(n, a[up], b[up], cost[up], ends, np.full(len(ends), top), top)
    wish = np.full(n, np.inf)
    for end in (a, b):
        np.minimum.at(wish, end[up], rise[group[up]] * level[up])
    y = np.where(np.isfinite(wish), np.minimum(wish, room), 0)

    # Then lift whatever is still too low where it crosses something. Lower
    # levels go first, because upper ones are measured from them.
    open_air = level >= 0

    def ease(y):
        """Lift the approaches to anything high, such as where a second level starts."""
        high = np.flatnonzero(y > 0)
        return np.maximum(y, spread(n, a[open_air], b[open_air], cost[open_air], high, y[high], top))

    y = ease(y)
    for _ in range(2):
        for lv in range(1, level.max() + 1):
            c = level[over] == lv
            if not c.any():
                continue
            below = y[a[under[c]]] * (1 - along[c]) + y[b[under[c]]] * along[c]
            need = below + clear[c]
            y = np.maximum(
                y,
                spread(
                    n, a[open_air], b[open_air], cost[open_air],
                    np.concatenate([a[over[c]], b[over[c]]]), np.concatenate([need, need]), top,
                ),
            )

    # That lets the stairs of a footbridge lift the road they start from, when the
    # map draws them too short. In towns, roads come first and stairs get steeper.
    start = np.where(np.isfinite(wish), np.minimum(wish, room), 0)

    def lift(y, who, cost, held=None):
        """Lift what `who` picks, and leave the nodes in `held` where they are."""
        who = who & open_air
        settle = lambda new: new if held is None else np.where(held, y, new)
        nodes = np.zeros(n, bool)
        nodes[a[who]] = nodes[b[who]] = True
        high = np.flatnonzero((y > 0) & nodes)
        out = settle(np.maximum(y, spread(n, a[who], b[who], cost[who], high, y[high], top)))
        for _ in range(2):
            for lv in range(1, level.max() + 1):
                c = (level[over] == lv) & who[over]
                if not c.any():
                    continue
                need = out[a[under[c]]] * (1 - along[c]) + out[b[under[c]]] * along[c] + clear[c]
                ends = np.concatenate([a[over[c]], b[over[c]]])
                out = settle(np.maximum(out, spread(n, a[who], b[who], cost[who], ends, np.concatenate([need, need]), top)))
        return out

    on_road = np.zeros(n, bool)
    on_road[a[~is_path & open_air]] = on_road[b[~is_path & open_air]] = True
    who = is_path & open_air
    steeper = STEEPER * cost

    def capped(y, held):
        """No path climbs from the nodes in `held` faster than the steepest allowed."""
        fixed = np.flatnonzero(held)
        return np.minimum(y, lowest(n, a[who], b[who], steeper[who], fixed, y[fixed], top))

    roads = lift(np.where(on_road, start, 0), ~is_path, cost)
    paths = capped(lift(np.where(on_road, roads, start), is_path, cost, on_road), on_road)
    # Nor do stairs lift the footpath at their foot, if they can be steeper instead.
    steps = np.array([bool(s) and s[1] == "steps" for s in info])[p["seg"]]
    walks = np.zeros(n, bool)
    walks[a[who & ~steps & (level == 0)]] = walks[b[who & ~steps & (level == 0)]] = True
    walks |= on_road
    low = capped(lift(np.where(on_road, roads, start), is_path, np.where(steps, steeper, cost), on_road), on_road)
    paths = capped(np.where(walks, np.minimum(paths, low), paths), walks)
    y = np.where(in_towns(xy), paths, y)

    # Tunnels are at full depth at the mouth, and the ramp down is outside it.
    down = np.flatnonzero(level < 0)
    if len(down):
        hit = np.unique(STRtree(lines[down]).query(water[wet], predicate="intersects")[1])
        deep = np.where(is_path, cfg.PATH_TUNNEL_DEPTH, cfg.TUNNEL_DEPTH)
        deep[down[hit]] = cfg.UNDERWATER_DEPTH
        depth = spread(n, a, b, cost, np.concatenate([a[down], b[down]]), np.concatenate([deep[down], deep[down]]), top)
        y = np.where(depth > 0, -depth, y)

    # Keep roads out of buildings where the estimated width would reach into one.
    rows, buildings = load("building", ["class", "is_underground"])
    solid = np.array([r["class"] not in OPEN_SIDED and not r["is_underground"] for r in rows])
    trees = STRtree(buildings[solid])
    ground = np.flatnonzero((level == 0) & ~p["covered"])
    (gi, _), distance = trees.query_nearest(lines[ground], max_distance=10, return_distance=True, all_matches=False)
    room = np.full(m, np.inf)
    room[ground[gi]] = distance
    squeeze = (room > 0) & (2 * (room - 0.3) < width)
    width = np.where(squeeze, np.maximum(2 * (room - 0.3), np.minimum(width, 2.4)), width)

    missing = np.sum((y[a[over]] + y[b[over]]) / 2 - (y[a[under]] * (1 - along) + y[b[under]] * along) < clear - 0.3)
    print(f"  {len(over):,} crossings, {missing:,} without full clearance", flush=True)
    cfg.CACHE.mkdir(parents=True, exist_ok=True)
    blank = ("", "", "", "", "", 0.0, False)
    np.savez(
        cfg.CACHE / NETWORK,
        xy=xy, y=y, a=a, b=b, seg=p["seg"], level=level, covered=p["covered"], width=width,
        segments=np.array([s or blank for s in info], dtype=object),
    )


# Building classes a bike can pass beneath.
OPEN_SIDED = {"roof", "carport", "bridge_structure"}


if __name__ == "__main__":
    solve()
