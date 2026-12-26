"""Paints the clouds once, so the app only has to look them up.

Marches rays through a made-up field of tropical cumulus, in the evening with a
few tall storm clouds far out, and saves what the sky shader needs as one grey image.
Everything is computed here: there is no photo or outside asset in it.

    pip install -r tools/sky/requirements.txt
    python tools/sky/clouds.py morning                 # about a minute on four cores
    python tools/sky/clouds.py evening
    python tools/sky/clouds.py morning --width 1024    # quick look

There are two skies from the same field of cloud. The morning's has fewer and smaller
ones, with blue between them, and no storm clouds. The evening's, for dusk and night, is fuller.

The image holds three panels, top to bottom: light from the sun, light from the
sky, and how solid the cloud is. Each covers the full circle left to right,
starting at north and going clockwise, and the horizon to straight up from
bottom to top. The two light panels are stored as square roots. SUN and CURVE must match src/look/sky.ts.
"""
import argparse
from pathlib import Path

import numpy as np
from numba import njit, prange
from PIL import Image
from scipy.ndimage import zoom
from scipy.spatial import cKDTree

AZIMUTH, ELEVATION = np.radians(64.3), np.radians(26.4)
SUN = np.array([np.sin(AZIMUTH) * np.cos(ELEVATION), np.sin(ELEVATION), np.cos(AZIMUTH) * np.cos(ELEVATION)])
CURVE = 1.7  # more of the image goes to the sky near the horizon
N = 96
FINER = 3  # noise is redrawn this much finer with smooth curves, or its grid shows as steps
LOOK = Path(__file__).parents[2] / "public/look"
# Where in the noise, from 0 to 1, a cumulus and a storm cloud begin: higher leaves out more
# of them, and at 1 there are none. Steep clouds are solid right up to their edges. The
# width is in pixels.
SKIES = {
    "morning": dict(cumulus=0.80, storm=1.0, steep=2.0, width=3072, out=LOOK / "clouds-morning.webp"),
    "evening": dict(cumulus=0.70, storm=0.80, steep=3.2, width=4096, out=LOOK / "clouds.webp"),
}


def worley(points: int, rng) -> np.ndarray:
    """1 at scattered points, falling to 0 between them. Tiles in all directions."""
    tree = cKDTree(rng.random((points, 3)) * N, boxsize=N)
    grid = np.stack(np.meshgrid(*[np.arange(N) + 0.5] * 3, indexing="ij"), -1)
    distance = tree.query(grid.reshape(-1, 3), workers=-1)[0].reshape(N, N, N)
    return np.clip(1 - distance / (N / points ** (1 / 3)), 0, 1)


def smooth_noise(low: float, high: float, rng, shape) -> np.ndarray:
    """Tiling noise from a band of wavelengths, 0 to 1."""
    k = np.sqrt(sum(f**2 for f in np.meshgrid(*[np.fft.fftfreq(n) * n for n in shape], indexing="ij")))
    band = np.where((k >= low) & (k <= high), 1 / np.maximum(k, 1) ** (1.1 * len(shape) / 2 + 0.6), 0)
    field = np.fft.ifftn(np.fft.fftn(rng.standard_normal(shape)) * band).real
    ranks = np.empty(field.size)
    ranks[np.argsort(field, axis=None)] = np.linspace(0, 1, field.size)
    return ranks.reshape(shape)


def finer(field: np.ndarray) -> np.ndarray:
    return zoom(field, FINER, order=3, mode="grid-wrap", grid_mode=True).astype(np.float32)


@njit(fastmath=True)
def look3(v, x, y, z):
    n = v.shape[0]
    x, y, z = x * FINER % n, y * FINER % n, z * FINER % n
    i, j, k = int(x), int(y), int(z)
    fx, fy, fz = x - i, y - j, z - k
    i, j, k = i % n, j % n, k % n
    a, b, c = (i + 1) % n, (j + 1) % n, (k + 1) % n
    return (
        ((v[i, j, k] * (1 - fx) + v[a, j, k] * fx) * (1 - fy) + (v[i, b, k] * (1 - fx) + v[a, b, k] * fx) * fy) * (1 - fz)
        + ((v[i, j, c] * (1 - fx) + v[a, j, c] * fx) * (1 - fy) + (v[i, b, c] * (1 - fx) + v[a, b, c] * fx) * fy) * fz
    )


@njit(fastmath=True)
def look2(v, x, z):
    n = v.shape[0]
    x, z = x * FINER % n, z * FINER % n
    i, k = int(x), int(z)
    fx, fz = x - i, z - k
    i, k = i % n, k % n
    a, c = (i + 1) % n, (k + 1) % n
    return (v[i, k] * (1 - fx) + v[a, k] * fx) * (1 - fz) + (v[i, c] * (1 - fx) + v[a, c] * fx) * fz


BASE, TOP, TOWER_TOP = 1100.0, 3400.0, 9500.0


@njit(fastmath=True)
def density(x, y, z, billow, cover, towers, fine, cumulus, storm, steep):
    """How thick the cloud is here, per metre times 1000."""
    if y < BASE or y > TOWER_TOP:
        return 0.0
    away = np.sqrt(x * x + z * z)
    # Bends the outlines, more so higher up, so clouds don't rise as straight columns.
    lean = (look3(billow, x / 34.0 + 50, y / 34.0, z / 34.0 + 7) - 0.45) * (700 + 0.6 * (y - BASE))
    push = (look3(billow, x / 29.0 + 11, y / 29.0 + 60, z / 29.0) - 0.45) * (700 + 0.6 * (y - BASE))
    puff = look2(cover, (x + lean) / 95.0, (z + push) / 95.0)
    # Fair-weather cumulus: flat base, height follows how strong the updraught is.
    strength = (puff - cumulus) / (1 - cumulus)
    # Kept small overhead, where a big one would be a grey ceiling.
    strength *= min(1.0, 0.25 + away / 9000.0)
    shape = 0.0
    if strength > 0:
        # Nothing at the rim and steep just inside it, so each cloud is a dome and not a box.
        h = (y - BASE) / ((TOP - BASE) * np.sqrt(strength))
        if h < 1:
            shape = min(1.0, strength * steep) * min(1.0, h * 14) * (1 - h * h)
    # Storm clouds, only far out, where they stand above the skyline.
    if away > 15000 and storm < 1:
        t = (look2(towers, (x + lean) / 300.0, (z + push) / 300.0) - storm) / (1 - storm)
        if t > 0:
            h = (y - BASE) / ((TOWER_TOP - BASE) * np.sqrt(t))
            if h < 1:
                shape = max(shape, min(1.0, t * 3.0) * min(1.0, h * 20) * (1 - h**4) * min(1.0, (away - 15000) / 4000))
    if shape <= 0:
        return 0.0
    big = look3(billow, x / 21.0, y / 21.0, z / 21.0)
    small = look3(billow, x / 6.1 + 13, y / 6.1, z / 6.1 + 31)
    if away > 15000:
        big = 0.35 * big + 0.65 * look3(billow, x / 62.0, y / 62.0, z / 62.0)
        small = 0.4 * small + 0.6 * big
    wisp = look3(fine, x / 7.0, y / 7.0, z / 7.0)
    # Detail finer than a pixel would only be speckle, so it fades to its average.
    detail = min(1.0, max(0.0, (22000 - away) / 14000))
    small = 0.45 + (small - 0.45) * (0.25 + 0.75 * detail)
    wisp = 0.5 + (wisp - 0.5) * detail
    d = shape * 1.12 - (1 - big) * 0.74 - (1 - small) * 0.34 - wisp * 0.14
    return max(0.0, d) * 60.0


@njit(parallel=True, fastmath=True)
def paint(width, height, sun, billow, cover, towers, fine, cumulus, storm, steep):
    out = np.zeros((3, height, width), np.float32)
    for row in prange(height):
        elevation = ((height - row - 0.5) / height) ** CURVE * np.pi / 2
        up, flat = np.sin(elevation), np.cos(elevation)
        near, far = BASE / up, min(TOWER_TOP / up, 60000.0)
        if near >= 60000.0:
            continue
        for column in range(width):
            azimuth = (column + 0.5) / width * 2 * np.pi
            dx, dz = np.sin(azimuth) * flat, np.cos(azimuth) * flat
            toward = dx * sun[0] + up * sun[1] + dz * sun[2]
            phase = 0.72 + 0.9 * max(0.0, toward) ** 6 + 0.25 * toward
            seed = np.sin(row * 12.9898 + column * 78.233) * 43758.5453
            t = near + (seed - np.floor(seed)) * 40
            through, lit, sky = 1.0, 0.0, 0.0
            while t < far and through > 0.01:
                x, y, z = dx * t, up * t, dz * t
                d = density(x, y, z, billow, cover, towers, fine, cumulus, storm, steep)
                step = max(38.0, t * 0.0065)
                if d <= 0:
                    t += step * 1.6
                    continue
                shade, s = 0.0, 45.0
                for _ in range(7):
                    shade += density(x + sun[0] * s, y + sun[1] * s, z + sun[2] * s, billow, cover, towers, fine, cumulus, storm, steep) * s * 0.62
                    s *= 1.62
                # Light bounces about inside a cloud, so thick parts never go black.
                beam = 0.62 * np.exp(-shade * 0.00045) + 0.38 * np.exp(-shade * 0.00009)
                inside = 1 - 0.55 * np.exp(-d * 0.16)
                body = min(1.0, (y - BASE) / 1500.0)
                absorbed = 1 - np.exp(-d * step * 0.00075)
                lit += through * absorbed * beam * inside * phase
                # Hollows in the cloud see less of the sky, which gives grey undersides some shape.
                fold = look3(billow, x / 16.0, y / 16.0, z / 16.0)
                sky += through * absorbed * (0.42 + 0.58 * body) * (0.62 + 0.75 * fold)
                through *= 1 - absorbed
                t += step
            solid = 1 - through
            if solid > 0.002:
                out[0, row, column] = lit / solid
                out[1, row, column] = sky / solid
                out[2, row, column] = solid
    return out


def spread(panels: np.ndarray) -> np.ndarray:
    """Carries light values out into the clear sky, so blurred edges stay bright."""
    solid = np.maximum(panels[2], 1e-4)
    for i in (0, 1):
        value, weight = panels[i] * solid, solid.copy()
        for reach in (1, 2, 4, 8, 16):
            for axis in (0, 1):
                value = value + np.roll(value, reach, axis) + np.roll(value, -reach, axis)
                weight = weight + np.roll(weight, reach, axis) + np.roll(weight, -reach, axis)
        soft = value / weight
        blend = np.clip(panels[2] * 12, 0, 1)
        panels[i] = panels[i] * blend + soft * (1 - blend)
    return panels


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("sky", choices=SKIES)
    parser.add_argument("--width", type=int)
    parser.add_argument("--seed", type=int, default=7)
    parser.add_argument("--out", type=Path)
    args = parser.parse_args()
    sky = SKIES[args.sky]
    width, out = args.width or sky["width"], args.out or sky["out"]
    rng = np.random.default_rng(args.seed)
    billow = sum(w * worley(p, rng) for p, w in ((40, 0.5), (320, 0.32), (2400, 0.18)))
    billow = (billow - billow.min()) / np.ptp(billow)
    fine = smooth_noise(6, 40, rng, (N, N, N))
    cover = smooth_noise(5, 26, rng, (512, 512))
    towers = smooth_noise(4, 14, rng, (512, 512))
    billow, fine, cover, towers = (finer(f) for f in (billow, fine, cover, towers))
    panels = paint(width, width * 3 // 16, SUN, billow, cover, towers, fine, sky["cumulus"], sky["storm"], sky["steep"])
    panels = spread(panels)
    print("brightest sun and sky light:", panels[0].max(), panels[1].max(), "covered:", panels[2].mean())
    panels[0] = np.clip(panels[0] / 1.6, 0, 1)
    panels[1] = np.clip(panels[1] / 1.35, 0, 1)
    # Square roots give dark clouds more of the 256 greys, or they break up into blocks.
    panels[:2] = np.sqrt(np.clip(panels[:2], 0, 1))
    grey = (np.clip(panels, 0, 1).reshape(-1, width) * 255 + 0.5).astype(np.uint8)
    out.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(grey).save(out, quality=85, method=6)
    print(out, out.stat().st_size // 1024, "KB", grey.shape[::-1])


if __name__ == "__main__":
    main()
