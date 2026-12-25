"""Smooths out the steps where two sloping roads or paths overlap.

Heights are solved along centrelines, but a road is as wide as it is. A side
street that starts falling at the middle of a sloping main road would leave the
main road's surface with a step at its edge. So wherever two surfaces overlap at
nearly the same height, the two are brought together. The smaller way gives way
most, and the shift fades out along it.
"""

import numpy as np
import shapely
from scipy.sparse import csr_matrix
from scipy.sparse.linalg import spsolve
from shapely import STRtree

import config as cfg

NEAR_HEIGHT = 1.4  # further apart than this, one passes over the other
MATCH = 200.0  # weights of the fit, next to 1 for keeping a footpath's height
KEEP_SLOPE = 12.0  # also about how many metres a shift takes to fade out
FINE = 2.0  # length of pieces around an overlap
ROUNDS = 6
TOO_STEEP = 1.5  # for steps, times the slope they are meant to have
ORDER = {name: i for i, name in enumerate(reversed(cfg.CLASSES))}


def surfaces(net, which):
    """Each piece as a flat-ended strip of its real width."""
    a, b = net["pa"][which], net["pb"][which]
    way = (b - a) / np.maximum(np.hypot(*(b - a).T), 1e-9)[:, None]
    left = np.column_stack([-way[:, 1], way[:, 0]])
    r = net["reach"][which]
    ring = np.stack([a + left * r[:, :1], b + left * r[:, 2:3], b - left * r[:, 3:4], a - left * r[:, 1:2]], axis=1)
    return shapely.convex_hull(shapely.multipoints(ring))


def split(net, which):
    """Cut the chosen pieces into FINE lengths, in place, so that ways stay in order."""
    count = np.ones(len(net["line"]), int)
    count[which] = np.maximum(1, np.ceil(shapely.length(net["line"][which]) / FINE)).astype(int)
    if count.max() == 1:
        return net
    old = np.repeat(np.arange(len(count)), count)
    step = np.arange(len(old)) - np.repeat(np.cumsum(count) - count, count)
    t0, t1 = step / count[old], (step + 1) / count[old]
    out = {k: v if k == "info" else v[old] for k, v in net.items()}
    mix = lambda p, q, t: p + (q - p) * (t[:, None] if p.ndim > 1 else t)
    for start, end in (("pa", "pb"), ("ya", "yb")):
        p, q = net[start][old], net[end][old]
        out[start], out[end] = mix(p, q, t0), mix(p, q, t1)
    s, e = net["reach"][old, :2], net["reach"][old, 2:]
    out["reach"] = np.hstack([mix(s, e, t0), mix(s, e, t1)])
    # New nodes between the parts of a piece.
    fresh = max(net["na"].max(), net["nb"].max()) + 1 + np.arange(len(old))
    inner = step < count[old] - 1
    out["nb"] = np.where(inner, fresh, out["nb"])
    out["na"] = np.where(step > 0, np.r_[0, fresh[:-1]], out["na"])
    out["line"] = shapely.linestrings(np.stack([out["pa"], out["pb"]], axis=1))
    return out


def ours(net, near):
    """Without the ways whose decks another layer draws, which must not pull up the ground beside them."""
    return near[~net["elsewhere"][near]] if "elsewhere" in net else near


def overlaps(net):
    """Nodes that lie on another way's surface: the node, the other piece, how far along it, and the height gap."""
    slope = np.flatnonzero(~net["flat"])
    near = ours(net, np.unique(STRtree(net["line"]).query(net["line"][slope], predicate="dwithin", distance=2 * cfg.KERB_REACH)[1]))
    node, first = np.unique(np.r_[net["na"][near], net["nb"][near]], return_index=True)
    xy = np.r_[net["pa"][near], net["pb"][near]][first]
    y = np.r_[net["ya"][near], net["yb"][near]][first]
    n, k = STRtree(surfaces(net, near)).query(shapely.points(xy), predicate="intersects")
    k = near[k]
    other = (net["na"][k] != node[n]) & (net["nb"][k] != node[n])
    n, k = n[other], k[other]
    a, along = net["pa"][k], net["pb"][k] - net["pa"][k]
    t = (np.einsum("ij,ij->i", xy[n] - a, along) / np.maximum(np.einsum("ij,ij->i", along, along), 1e-9)).clip(0, 1)
    gap = net["ya"][k] + (net["yb"][k] - net["ya"][k]) * t - y[n]
    close = np.abs(gap) < NEAR_HEIGHT
    return node[n][close], k[close], t[close], gap[close]


def crowded(net):
    """Pieces whose surface overlaps that of another way at nearly the same height, where either slopes."""
    slope = np.flatnonzero(~net["flat"])
    tree = STRtree(net["line"])
    near = ours(net, np.unique(tree.query(net["line"][slope], predicate="dwithin", distance=2 * cfg.KERB_REACH)[1]))
    shape = surfaces(net, near)
    i, j = STRtree(shape).query(shape, predicate="intersects")
    i, j = near[i], near[j]
    low, high = np.minimum(net["ya"], net["yb"]), np.maximum(net["ya"], net["yb"])
    close = (net["seg"][i] != net["seg"][j]) & (low[i] - high[j] < NEAR_HEIGHT) & (low[j] - high[i] < NEAR_HEIGHT)
    close &= ~(net["flat"][i] & net["flat"][j])
    return np.unique(i[close])


def smooth(net):
    """Shift heights as little as possible so that overlapping surfaces agree.

    A least-squares fit: overlaps should match, slopes should stay as they were,
    and so should heights. Larger roads hold on to theirs more firmly.
    """
    net = split(net, crowded(net))
    size = max(net["na"].max(), net["nb"].max()) + 1
    length = np.maximum(shapely.length(net["line"]), 0.5)
    kind = net["info"][:, 1]
    firm = np.array([1 + ORDER[c] for c in kind], float)[net["seg"]]
    bend = np.where((kind == "steps")[net["seg"]], 0.3, firm) * KEEP_SLOPE / length
    hold = np.ones(size)
    for end in ("na", "nb"):
        np.maximum.at(hold, net[end], firm)
    # Steps beside a level path are not pulled down to it if that makes a cliff.
    steepest = np.where(kind == "steps", TOO_STEEP * cfg.CLASSES["steps"][3], np.inf)[net["seg"]]
    free = np.zeros(size, bool)
    total = np.zeros(size)
    for _ in range(ROUNDS):
        steep = np.abs(net["yb"] - net["ya"]) > steepest * length
        free[net["na"][steep]] = free[net["nb"][steep]] = True
        n, k, t, gap = overlaps(net)
        bound = ~(free[n] | free[net["na"][k]] | free[net["nb"][k]])
        n, k, t, gap = n[bound], k[bound], t[bound], gap[bound]
        if len(n) == 0:
            break
        # Rows: overlaps, then slopes, then heights. The unknowns are the shifts still to make.
        m, e = len(n), len(length)
        i = np.arange(m)
        rows = [i, i, i, m + np.arange(e), m + np.arange(e), m + e + np.arange(size)]
        cols = [net["na"][k], net["nb"][k], n, net["nb"], net["na"], np.arange(size)]
        vals = [MATCH * (1 - t), MATCH * t, np.full(m, -MATCH), bend, -bend, hold]
        system = csr_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), shape=(m + e + size, size))
        shift = total[net["nb"]] - total[net["na"]]
        goal = np.concatenate([-MATCH * gap, -bend * shift, -hold * total])
        step = spsolve((system.T @ system).tocsc(), system.T @ goal)
        total += step
        net["ya"], net["yb"] = net["ya"] + step[net["na"]], net["yb"] + step[net["nb"]]
    # What is left at ground level goes back to exactly that.
    for end in ("ya", "yb"):
        net[end] = np.where((net["level"] == 0) & (np.abs(net[end]) <= cfg.FLAT), 0, net[end])
    net["flat"] = (np.maximum(np.abs(net["ya"]), np.abs(net["yb"])) <= cfg.FLAT) & (net["level"] == 0)
    left = np.abs(overlaps(net)[3])
    print(f"  overlapping slopes: largest shift {np.abs(total).max():.2f} m, {np.sum(left > 0.28)} of {len(left)} still differ", flush=True)
    return net
