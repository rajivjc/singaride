"""Step 2b. Lays out the station entrances: which exit each building is, which end is open, and where the stairs go.

    python3 tools/transit/entrances.py

The outlines come from OpenStreetMap (data/map/buildings), the exits from LTA (data/street).
Writes data/transit/entrances.json, in SVY21 metres.
"""

import json
import sys

import numpy as np
import shapely

import area
from plan import Strip, pieces

OUT = area.ROOT / "data" / "transit"
#: Station buildings that LTA's exits say are there, though the map does not call them stations.
UNNAMED = ("d9528b9e", "ee81120b", "8bb7061d", "20cbd93f")
SKIP = {
    "c7a1ed97": "Raffles Place, modelled with the buildings",
    "542df3c3": "Raffles Place, modelled with the buildings",
    "9f07c1d2": "Stadium station, one long building over the platforms",
    "8f5bee29": "The way up to the garden bridge in Chinatown",
    "cfa8e273": "3 m wide, a shelter",
    "44383bfd": "4 m wide, a shelter",
    "13c52c50": "The map has a road running through it",
    "1594468f": "Botanic Gardens station, from photos in the building surveys",
    "498a213a": "Botanic Gardens station, from photos in the building surveys",
    "9c1ce307": "Farrer Road station, from photos in the building surveys",
    "fc111cf9": "Farrer Road station, from photos in the building surveys",
    "96dbabaa": "Stevens station, from photos in the building surveys",
    "f052bb7b": "Stevens station, from photos in the building surveys",
    "addd5dea": "Stevens station: the open side found here faces away from the road",
    "39c515a2": "HarbourFront station, modelled with the buildings",
    "3a81e7e5": "HarbourFront station, modelled with the buildings",
    "a92acccd": "Telok Blangah station: the open side found here faces away from the road",
    "41a028da": "Marine Parade station, from photos in the building surveys",
    "32ff5194": "Marine Parade station, from photos in the building surveys",
    "dead8e3e": "Marine Parade station, from photos in the building surveys",
    "e6f3135f": "Marine Parade station, from photos in the building surveys",
    "d922e4ce": "Marine Parade station, from photos in the building surveys",
    "28e27b1f": "Marine Terrace station, from photos in the building surveys",
    "485e8c4c": "Marine Terrace station, from photos in the building surveys",
    "7f9f23aa": "Marine Terrace station, from photos in the building surveys",
    "0184abe7": "Marine Terrace station, from photos in the building surveys",
    "6affaec8": "Marine Terrace station, from photos in the building surveys",
    "7d6f975d": "Marine Terrace station, from photos in the building surveys",
    "3dd3dcc4": "Siglap station, from photos in the building surveys",
    "90700e30": "Siglap station, from photos in the building surveys",
    "a0d05dee": "Siglap station, from photos in the building surveys",
    "f18d6755": "Siglap station, from photos in the building surveys",
    "50a4e59f": "Aljunied station, up on a viaduct, so no stairs go down into the ground",
    "5521183f": "Tanjong Katong exit 3: 77 m long and under 6 m wide, with a mapped driveway through it",
    "e3b15aa1": "Tanjong Katong station: LTA has no exit here, so it is a plant building",
    "a8363961": "Siglap station: LTA has no exit here, so it is a plant building",
    "d5a0048e": "Bayshore station: LTA has no exit here, so it is a plant building",
    "ce3930a9": "A Skytrain station upstairs at Changi Airport, not a way down to the MRT",
    "b180ffd8": "A Skytrain station upstairs at Changi Airport, not a way down to the MRT",
    "fdff010b": "A Skytrain station upstairs at Changi Airport, not a way down to the MRT",
    "d467c8ff": "Tan Kah Kee, one long building across two roads and the canal",
}
#: Metres. The stairs go down this steeply, and to this depth when there is room.
SLOPE = 0.56
DEEP = 6.0
#: Lines whose stations look alike, newest first: a station on several takes the first.
STYLES = (("granite", ("TE",)), ("tall", ("DT", "CC")), ("box", ("NS", "EW", "NE")))


def exits():
    for path in sorted((area.ROOT / "data" / "street").glob("*_*.json")):
        tx, ty = map(int, path.stem.split("_"))
        for x, z, station, letter in json.loads(path.read_text()).get("exits", []):
            name = station.removesuffix(" MRT STATION").removesuffix(" LRT STATION").title().replace(" By The ", " by the ")
            yield {"at": np.array([x + tx * area.TILE, (ty + 1) * area.TILE - z]), "name": name, "exit": letter.removeprefix("Exit ")}


def outlines():
    for path in sorted((area.ROOT / "data" / "map" / "buildings").glob("*_*.json")):
        yield from area.outlines(*map(int, path.stem.split("_")))


def style(codes):
    return next((name for name, lines in STYLES if any(c[:2] in lines for c in codes)), "box")


def fronts(shape):
    """Ways to open a building: a strip that starts at the open side, and how good that side is."""
    hall = Strip(pieces(shape, 1)[0])
    others = shapely.union_all([o for b, o in area.buildings(shape, 14) if not o.equals(shape) and not b["base"]])
    middle = hall.middle
    sides = [(hall.u, hall.length, hall.width), (-hall.u, hall.length, hall.width)]
    if hall.width >= 9.5:
        sides += [(hall.v, hall.width, hall.length), (-hall.v, hall.width, hall.length)]
    for way, deep, wide in sides:
        door = middle + way * deep / 2
        across = np.array([-way[1], way[0]])
        half = min(wide, 8) / 2
        yard = shapely.polygons([door + way * 0.4 + across * half, door + way * 4 + across * half, door + way * 4 - across * half, door + way * 0.4 - across * half])
        # The open side has to be an outside wall.
        if yard.intersection(shape).area > yard.area * 0.15:
            continue
        cost = 60 * yard.intersection(others).area / yard.area + 25 * area.share(yard, area.ROAD, area.WATER, area.NONE, 255)
        paths = [line.distance(shapely.Point(door + way * 2)) for data, line in area.lines(yard, 25) if data["level"] == 0 and data["kind"] != "road"]
        cost += min(paths, default=25) * 0.6 + (6 if deep < 9 else 0)
        yield cost, way, door, deep, wide


def lay_out(building, shape, exit_, codes):
    best = None
    for cost, way, door, deep, wide in fronts(shape):
        if exit_ is not None:
            cost += 0.8 * np.hypot(*(exit_["at"] - door))
        if best is None or cost < best[0]:
            best = (cost, way, door, deep, wide)
    if best is None:
        return None
    _, way, door, deep, wide = best
    lobby = min(3.4, max(1.9, deep * 0.24))
    run = min(DEEP / SLOPE, deep - lobby - 0.9)
    inside = min(wide - 0.9, 5.6)
    if run < 4 or inside < 1.9:
        return None
    ring = shapely.get_coordinates(shapely.geometry.polygon.orient(shapely.simplify(shape, 0.05)))[:-1]
    return {
        "id": building["id"][:8], "ring": np.round(ring, 2).ravel().tolist(),
        "door": np.round(door, 2).tolist(), "way": np.round(way, 4).tolist(), "wide": round(float(wide), 2), "deep": round(float(deep), 2),
        # The hole for the stairs: metres back from the door, length, and width.
        "stairs": [round(float(v), 2) for v in (lobby, run, inside)], "drop": round(float(run * SLOPE), 2),
        "style": style(codes),
    }


def main():
    codes = json.loads((OUT / "stations.json").read_text())
    all_exits = list(exits())
    stations = [(b, s) for b, s in outlines() if (b.get("class") == "train_station" or b["id"][:8] in UNNAMED) and b["id"][:8] not in SKIP]
    # Each exit goes to the nearest building, and buildings left over look a little further.
    pairs = sorted((s.distance(shapely.Point(e["at"])), i, j) for i, (_, s) in enumerate(stations) for j, e in enumerate(all_exits))
    label, used = {}, set()
    for reach in (12, 45):
        for d, i, j in pairs:
            if d < reach and i not in label and j not in used:
                label[i] = j
                used.add(j)
    out = []
    for i, (b, s) in enumerate(stations):
        near = min(all_exits, key=lambda e: s.distance(shapely.Point(e["at"])))
        exit_ = all_exits[label[i]] if i in label else None
        name = (exit_ or near)["name"]
        known = codes.get(name) or next((c for n, c in codes.items() if n.lower() == name.lower()), [])
        if not known:
            print(f"  no line codes for {name}")
        made = lay_out(b, s, exit_, known)
        if made is None:
            print(f"  {b['id'][:8]} {name}: no room for stairs, {s.area:.0f} m2")
            continue
        out.append({**made, "name": name, "exit": exit_["exit"] if exit_ else "", "codes": known, "at": np.round(exit_["at"], 1).tolist() if exit_ else None})
    rows = ",\n".join(json.dumps(e, separators=(",", ":")) for e in out)
    (OUT / "entrances.json").write_text(f"[\n{rows}\n]\n")
    print(f"{len(out)} entrances for {len({e['name'] for e in out})} stations")


if __name__ == "__main__":
    sys.exit(main())
