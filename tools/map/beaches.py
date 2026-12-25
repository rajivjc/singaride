"""Sand that slopes down into the sea, instead of ending in a wall.

The slope is in the tile's height grid, so the bike rides down it. Paths, lawns and
buildings beside the beach stay level, with a few metres of level sand round them.
"""

import numpy as np
import shapely
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

import config as cfg

STEP = 4.0  # metres between samples of the height grid
REACH = 24.0  # how wide a slope is where the beach has room for it
LEVEL = 6.0  # one sample of the height grid, and its diagonal, beside anything that stays level
WADE = 6.0  # how far the sand is drawn on under the water
EDGE = cfg.WATER_Y + 0.04  # height of the sand where the sea begins
FLOOR = cfg.WATER_Y - 0.5


def slope(ground, buildings, height):
    """Lower the samples of `height` that lie on a beach by the sea. Says whether there are any."""
    sand, water = ground.get("sand", Polygon()), ground.get("water", Polygon())
    if sand.is_empty or water.is_empty or sand.distance(water) > 0.1:
        return False
    firm = unary_union([buildings, *(g for k, g in ground.items() if k not in ("sand", "water"))])
    x, z = np.meshgrid(np.arange(65) * STEP, np.arange(65) * STEP)
    points = shapely.points(x, z)
    shore = shapely.intersection(shapely.buffer(sand, WADE + STEP), water)
    room = np.clip(shapely.distance(points, firm) - LEVEL, 0, REACH) if not firm.is_empty else np.full(x.shape, REACH)
    wet = shapely.intersects_xy(shore, x, z) & (room > 0)
    dry = shapely.intersects_xy(sand, x, z) & (room > 0)
    away = shapely.distance(points, water)
    part = np.clip(away / np.minimum(REACH, away + room + 1e-9), 0, 1)
    dry &= part < 1
    height[dry] = EDGE + (cfg.LAND_Y - EDGE) * part[dry]
    out = shapely.distance(points, sand)
    height[wet] = np.maximum(FLOOR, EDGE - 0.09 * out[wet])
    return bool(dry.any() or wet.any())


def at(height, x, z):
    """Height between the samples, as the app works it out."""
    i, j = min(63, int(x // STEP)), min(63, int(z // STEP))
    u, v = x / STEP - i, z / STEP - j
    north = height[j, i] + (height[j, i + 1] - height[j, i]) * u
    south = height[j + 1, i] + (height[j + 1, i + 1] - height[j + 1, i]) * u
    return float(north + (south - north) * v)


def cells(height, below=cfg.LAND_Y - 1e-6, all_below=False):
    """The squares of the height grid that have a corner, or all four, lower than `below`."""
    low = height < below
    corners = np.stack([low[:-1, :-1], low[:-1, 1:], low[1:, :-1], low[1:, 1:]])
    j, i = np.nonzero(corners.all(axis=0) if all_below else corners.any(axis=0))
    return [box(a * STEP, b * STEP, (a + 1) * STEP, (b + 1) * STEP) for a, b in zip(i, j)]


def under_water(ground, height):
    """Sand to draw below the surface, so that the water's edge is where the two meet."""
    squares = cells(height, all_below=True)
    if not squares:
        return Polygon()
    return ground["sand"].buffer(WADE).intersection(ground["water"]).intersection(unary_union(squares))
