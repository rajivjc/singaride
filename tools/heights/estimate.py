"""Step 3. Work out a height for every building the map knows none for, and write data/heights.

    python tools/heights/estimate.py                    # the tiles in data/map/buildings
    python tools/heights/estimate.py --out folder       # the whole island, into another folder
    python tools/heights/estimate.py --check            # how far off it is, on buildings it hasn't seen
"""

import argparse
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import pyarrow.parquet as pq
import shapely
from pyproj import Transformer
from scipy.spatial import cKDTree
from shapely import STRtree
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.model_selection import GroupKFold

from download import CACHE, YEARS, cfg, raw_path
from satellite import COLUMNS

HERE = Path(__file__).resolve().parent
OUT = cfg.ROOT / "data" / "heights"
OPEN_SIDED = {"roof", "carport", "shelter", "pavilion", "bridge_structure", "storage_tank", "canopy"}
# Metres from one floor to the next. Factories and warehouses are the middle of what the map gives for
# Singapore. The others are ordinary building practice.
STOREY = {
    "industrial": 5.5, "warehouse": 8.0, "office": 4.1, "commercial": 4.1, "retail": 4.3, "hospital": 4.3,
    "university": 4.4, "college": 4.0, "school": 3.9, "hotel": 3.5, "parking": 3.0,
    "apartments": 3.2, "residential": 3.2, "dormitory": 3.2,
    "house": 3.3, "terrace": 3.3, "semidetached_house": 3.3, "detached": 3.3, "bungalow": 3.3,
}
USUAL_STOREY, HDB_STOREY, PARAPET = 3.7, 2.8, 1.0
LANDED = {"BUNGALOWS": 1, "SEMI-DETACHED": 2, "MIXED LANDED": 3}
SMALLEST = 25  # square metres; below that the satellite sees nothing
SURE = 2.2  # how far apart the high and the low estimate may be, for medium confidence
LOWEST_STOREY = 2.6
SATURATED = 12  # floors from which both estimates run low, so the two are averaged


def shares(shapes, others, tree=None):
    """Pairs that overlap, with the part of the first shape that is covered."""
    a, b = (tree or STRtree(others)).query(shapes, predicate="intersects")
    return a, b, shapely.area(shapely.intersection(shapes[a], others[b])) / shapely.area(shapes[a])


def number(text):
    found = re.search(r"\d+\.?\d*", str(text))
    return float(found[0]) if found else np.nan


class Buildings:
    """All of Singapore's outlines and what is known about each."""

    def __init__(self):
        columns = ["id", "names", "class", "subtype", "height", "num_floors", "has_parts"]
        table = pq.read_table(raw_path("building"), columns=[*columns, "geometry"])
        to_svy21 = Transformer.from_crs(4326, 3414, always_xy=True)
        self.project = lambda shapes: shapely.make_valid(shapely.transform(shapes, lambda at: np.column_stack(to_svy21.transform(at[:, 0], at[:, 1]))))
        rows = table.select(columns).to_pylist()
        self.ids = [r["id"] for r in rows]
        self.named = [bool(r["names"]) for r in rows]
        self.shapes = self.project(shapely.from_wkb(table["geometry"].to_numpy(zero_copy_only=False)))
        self.spots = shapely.point_on_surface(self.shapes)
        self.at = shapely.get_coordinates(shapely.centroid(self.shapes))
        self.area = shapely.area(self.shapes)
        self.kind = np.array([r["class"] or r["subtype"] or "none" for r in rows])
        self.height = np.array([r["height"] or 0 for r in rows], float)
        self.floors = np.array([r["num_floors"] or 0 for r in rows], float)
        areas = shapely.union_all(self.government("planning-areas")[0]).buffer(300)
        shapely.prepare(areas)
        self.here = shapely.intersects(areas, self.spots)
        self.whole = self.here & ~np.array([bool(r["has_parts"]) for r in rows]) & ~np.isin(self.kind, list(OPEN_SIDED)) & (self.area > SMALLEST)
        self.hdb = self.hdb_storeys()
        self.storey = np.array([STOREY.get(k, USUAL_STOREY) for k in self.kind])
        self.storey[self.hdb > 0] = HDB_STOREY
        self.table, self.top = self.features()

    def government(self, name):
        features = [f for f in json.loads((CACHE / f"{name}.data").read_text())["features"] if f["geometry"]]
        return self.project(shapely.from_geojson([json.dumps(f["geometry"]) for f in features])), [f["properties"] for f in features]

    def hdb_storeys(self):
        blocks = [b for b in json.loads((CACHE / "hdb.json").read_text()) if b["geometry"]]
        outlines = self.project(shapely.from_geojson([json.dumps(b["geometry"]) for b in blocks]))
        i, k, share = shares(self.shapes, outlines)
        inside = share > 0.7
        out = np.zeros(len(self.ids))
        # A tower also lies inside the outline of its podium, and is the taller of the two.
        np.maximum.at(out, i[inside], np.array([b["storeys"] for b in blocks], float)[k[inside]])
        # Where the map counts far more floors, HDB's count is the podium's.
        return np.where(self.floors > out + np.maximum(1, out / 4), 0, out)

    def zone(self, name, value):
        """What a plan says about the spot each building stands on."""
        zones, facts = self.government(name)
        out = np.full(len(self.ids), np.nan)
        for i, k in zip(*STRtree(zones).query(self.spots, predicate="within")):
            out[i] = value(facts[k])
        return out

    def features(self):
        columns, first = [], None
        for year in YEARS:
            seen = np.load(CACHE / f"satellite-{year}.npy")
            columns += [seen[:, k] for k in range(1, len(COLUMNS))]
            first = seen if first is None else first
        middle, top = first[:, COLUMNS.index("p50")], first[:, COLUMNS.index("p90")]
        around = shapely.length(self.shapes)
        columns += [self.area, around**2 / self.area, 2 * self.area / around]
        uses = {}
        code = lambda text: uses.setdefault(text, len(uses))
        columns += [
            self.zone("landed-housing", lambda f: 1 if "GOOD" in f["CLASSIFCTN"] else LANDED.get(f["TYPE"], 0)),
            self.zone("landed-housing", lambda f: number(f["PERM_ENV"])),
            self.zone("height-control", lambda f: number(f["HT_CTL_TXT"]) if "STOREY" in str(f["HT_CTL_TYP"]) else np.nan),
            self.zone("height-control", lambda f: number(f["HT_CTL_TXT"]) if "METRE" in str(f["HT_CTL_TYP"]) else np.nan),
            self.zone("land-use", lambda f: code(f["LU_DESC"])),
            self.zone("land-use", lambda f: number(f["GPR"])),
            self.zone("land-use", lambda f: f["GPR"] == "LND"),
        ]
        kinds = {k: i for i, (k, _) in enumerate(Counter(self.kind).most_common(30))}
        columns.append(np.array([kinds.get(k, 30) for k in self.kind], float))
        conserved = np.zeros(len(self.ids))
        i, _, share = shares(self.shapes, self.government("conserved")[0])
        np.add.at(conserved, i, share)
        columns.append(conserved)
        # The neighbours, to tell a low house beside a tower from a tower.
        here = np.flatnonzero(self.here)
        far, near = cKDTree(self.at[here]).query(self.at, k=9)
        near = here[near]
        others = np.where(near == np.arange(len(near))[:, None], np.nan, 1)
        with np.errstate(all="ignore"):
            heights = np.nan_to_num(middle[near]) * others
            columns += [np.nanmedian(heights, 1), np.nanmax(heights, 1), far[:, 4], np.nanmedian(np.log(self.area[near]) * others, 1)]
        return np.column_stack(columns), np.nan_to_num(top)


class Model:
    """Learns floors and metres from the buildings where they are known."""

    def __init__(self, b):
        self.b = b
        self.floors = np.where(b.hdb > 0, b.hdb, b.floors)
        ratio = b.height / np.maximum(b.floors, 1)
        # Many heights in the map are round numbers somebody guessed. Those teach nothing.
        self.measured = b.whole & (b.height > 2.5) & (b.height % 5 != 0) & ((b.floors == 0) | ((ratio > 2.4) & (ratio < 9)))
        self.metres = np.where(self.measured, b.height, np.where(self.floors > 0, self.floors * b.storey + PARAPET, 0))
        # Built since the pictures were taken.
        newer = ((self.floors >= 6) | (self.metres > 18)) & (b.top < 3)
        self.known = b.whole & (self.floors > 0)
        self.for_floors, self.for_metres = self.known & ~newer, (self.known | self.measured) & ~newer
        self.weight = np.where(b.hdb > 0, 0.25, 1.0)

    def fit(self, use, target, weight, ask, **options):
        model = HistGradientBoostingRegressor(max_iter=350, learning_rate=0.06, min_samples_leaf=25, l2_regularization=1, random_state=0, **options)
        model.fit(self.b.table[use], np.log(target[use]), sample_weight=weight[use])
        return np.exp(model.predict(self.b.table[ask]))

    def estimate(self, learn, ask):
        """Floors, metres and the spread between a high and a low estimate, for the buildings in `ask`."""
        learn_floors, learn_metres = learn & self.for_floors, learn & self.for_metres
        floors = self.fit(learn_floors, self.floors, self.weight, ask, loss="absolute_error")
        low = self.fit(learn_floors, self.floors, self.weight, ask, loss="quantile", quantile=0.1)
        high = self.fit(learn_floors, self.floors, self.weight, ask, loss="quantile", quantile=0.9)
        metres = self.fit(learn_metres, self.metres, np.where(self.measured, 3, self.weight), ask, loss="absolute_error")
        storey = self.b.storey[ask]
        tall = floors > SATURATED
        floors = np.where(tall, (floors + (metres - PARAPET) / storey) / 2, floors)
        metres = np.where(tall, floors * storey + PARAPET, metres)
        whole = np.where(floors < 1.75, 1, np.maximum(2, np.round(floors)))
        # The two are learned apart. Too many floors for the height usually means one storey fewer.
        whole = np.clip(whole, 1, np.maximum(1, np.floor(metres / LOWEST_STOREY)))
        return whole, metres, high / low


def check(b):
    model = Model(b)
    test = np.flatnonzero(model.known | model.measured)
    blocks = (b.at // 300).astype(int) @ [100000, 1]
    floors, metres, spread, today = (np.full(len(b.ids), np.nan) for _ in range(4))
    # The way it was done before: the middle of five neighbours of the same size.
    place = np.column_stack([b.at, 60 * np.log2(b.area)])
    most = np.select([b.area < 34, b.area < 160, b.area < 350, b.area < 800], [4, 12, 16, 40], np.inf)
    for _, part in GroupKFold(5, shuffle=True, random_state=0).split(test, groups=blocks[test]):
        ask = np.zeros(len(b.ids), bool)
        ask[test[part]] = True
        floors[ask], metres[ask], spread[ask] = model.estimate(~ask, ask)
        learn = np.flatnonzero((model.known | model.measured) & ~ask)
        near = learn[cKDTree(place[learn]).query(place[ask], k=5)[1]]
        today[ask] = np.minimum(np.median(model.metres[near], 1), most[ask])

    def report(title, use, truth, guess, unit):
        off = np.abs(guess[use] - truth[use])
        near = (off <= 1) | (off <= 0.25 * truth[use]) if unit == "floors" else off <= 0.25 * truth[use]
        print(f"{title}: {use.sum()} buildings, middle error {np.median(off):.1f} {unit}, average {off.mean():.1f}, close {near.mean():.0%}")

    mapped = model.known & (b.hdb == 0)
    print("Floors, against floor counts in the map. Close: within one floor or a quarter.")
    report("  all", mapped, model.floors, floors, "floors")
    report("  medium confidence", mapped & (spread < SURE), model.floors, floors, "floors")
    report("  low confidence", mapped & (spread >= SURE), model.floors, floors, "floors")
    for low, high in ((1, 1), (2, 3), (4, 10), (11, 20), (21, 99)):
        report(f"  {low} to {high} floors", mapped & (model.floors >= low) & (model.floors <= high), model.floors, floors, "floors")
    print("Metres, against heights in the map that aren't round numbers. Close: within a quarter.")
    real = model.measured & (b.hdb == 0)
    for title, use in (("all", real), ("up to 15 m", real & (b.height <= 15)), ("15 to 40 m", real & (b.height > 15) & (b.height <= 40)), ("over 40 m", real & (b.height > 40))):
        report(f"  {title}, before", use, b.height, today, "m")
        report(f"  {title}, now", use, b.height, metres, "m")


def entries(b):
    """One entry for every outline whose height the map leaves out or clearly has wrong."""
    model = Model(b)
    floors, metres, spread = (np.full(len(b.ids), np.nan) for _ in range(3))
    floors[b.whole], metres[b.whole], spread[b.whole] = model.estimate(b.whole, b.whole)
    looked_up = json.loads((HERE / "looked-up.json").read_text())
    ratio = b.height / np.maximum(b.floors, 1)
    named = np.array(b.named) & (b.area > 400)  # halls, churches and theatres are tall for their floors
    out = {}
    for i in np.flatnonzero(b.whole):
        entry = lambda source, confidence, count, height: {"height": round(float(height), 1), "floors": int(count), "source": source, "confidence": confidence}
        by_floors = lambda count: count * b.storey[i] + PARAPET
        sure = "medium" if spread[i] < SURE else "low"
        if found := looked_up.get(b.ids[i][:8]):
            out[i] = entry("looked-up", found["confidence"], found["floors"], by_floors(found["floors"]))
        elif b.hdb[i] > 0 and not b.height[i]:
            out[i] = entry("hdb", "high", b.hdb[i], by_floors(b.hdb[i]))
        elif b.floors[i] and not b.height[i]:
            # The map pipeline takes 3.5 m a floor for everything.
            if abs(b.storey[i] / 3.5 - 1) > 0.15:
                out[i] = entry("map-floors", "medium", b.floors[i], by_floors(b.floors[i]))
        elif b.floors[i]:
            wrong = not named[i] and (ratio[i] < 2.3 or ratio[i] > 1.9 * b.storey[i])
            if wrong and sure == "medium" and abs(floors[i] - b.floors[i]) <= max(1, 0.25 * b.floors[i]):
                out[i] = entry("map-floors", "medium", b.floors[i], by_floors(b.floors[i]))
        elif b.height[i]:
            doubtful = not named[i] and (b.height[i] % 5 == 0 or b.height[i] < 9)
            if doubtful and sure == "medium" and b.top[i] > 2.5 and not 0.5 < b.height[i] / metres[i] < 2:
                out[i] = entry("satellite", "medium", floors[i], metres[i])
        else:
            out[i] = entry("satellite" if b.top[i] > 2.5 else "plans", sure, floors[i], metres[i])
    return out


def write(b, found, folder, only=None):
    tiles = defaultdict(dict)
    for i, entry in found.items():
        x, y = (shapely.get_coordinates(shapely.point_on_surface(b.shapes[i]))[0] // cfg.TILE).astype(int)
        key = b.ids[i][:8]
        if key in tiles[x, y]:
            raise ValueError(f"Two buildings in {x}_{y} start with {key}")
        tiles[x, y][key] = entry
    folder.mkdir(parents=True, exist_ok=True)
    count = Counter()
    for (x, y), rows in sorted(tiles.items()):
        if only is not None and f"{x}_{y}" not in only:
            continue
        lines = ",\n".join(f"{json.dumps(k)}:{json.dumps(rows[k], separators=(',', ':'))}" for k in sorted(rows))
        (folder / f"{x}_{y}.json").write_text(f"{{\n{lines}\n}}\n")
        count.update((e["source"], e["confidence"]) for e in rows.values())
    for (source, confidence), n in count.most_common():
        print(f"  {source}, {confidence}: {n:,}")


if __name__ == "__main__":
    ask = argparse.ArgumentParser()
    ask.add_argument("--out", type=Path)
    ask.add_argument("--check", action="store_true")
    options = ask.parse_args()
    city = Buildings()
    if options.check:
        check(city)
        sys.exit()
    built = {p.stem for p in (cfg.ROOT / "data" / "map" / "buildings").glob("*_*.json")}
    write(city, entries(city), options.out or OUT, None if options.out else built)
