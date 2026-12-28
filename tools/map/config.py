"""Settings shared by every step of the map pipeline. Lengths are metres."""

from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / ".cache" / "map"

OVERTURE_RELEASE = "2026-12-16.0"
OVERTURE_BUCKET = "overturemaps-us-west-2"
# Land Transport Authority layers. The month is part of the name, and old months disappear.
LTA_FOLDER = "https://datamall.lta.gov.sg/content/dam/datamall/datasets/Geospatial"
LTA_LAYERS = {"kerb": "KerbLine_Sep2026", "footpath": "Footpath_Sep2026", "marking": "LaneMarking_Sep2026",
              "linkway": "CoveredLinkWay_Sep2026", "cycling": "CyclingPath_Oct2026"}
LTA_ACCESSED = "23 December 2026"
# Longitude and latitude: west, south, east, north. The grid ends within this.
ISLAND = (103.59, 1.15, 104.10, 1.48)

# Must match src/world/grid.ts.
TILE = 256
GRID = (0, 0, 223, 199)

# Areas that can be built by name, as inclusive tile ranges: west, south, east, north.
AREAS = {
    "marina-bay-civic": (113, 111, 127, 123),
    # Thomson Road, the Pan Island Expressway, Braddell Road and the Kallang River, and a little beyond.
    "toa-payoh": (110, 133, 127, 143),
    # From the first area up to Toa Payoh, with Farrer Park, Boon Keng and Balestier.
    "little-india": (113, 124, 122, 132),
    # From River Valley to Newton, and out to Tanglin.
    "orchard": (102, 120, 112, 127),
    # The corner between Orchard, Little India and Toa Payoh.
    "novena": (110, 128, 112, 132),
    # From the Singapore River to Bukit Merah and the edge of Queenstown.
    "tiong-bahru": (105, 112, 112, 119),
    # The Botanic Gardens and the roads round them, over to Orchard and Novena.
    "botanic-gardens": (98, 124, 109, 133),
    # All of Sentosa but the golf course and the Cove, with VivoCity, Keppel Bay, Mount Faber and Telok Blangah.
    "sentosa-harbourfront": (97, 97, 108, 113),
    # Labrador Nature Reserve and its waterfront, up to Labrador Park station. It joins HarbourFront.
    "labrador": (94, 104, 96, 111),
    # Kallang, Tanjong Rhu, Katong, Joo Chiat, Geylang Serai and East Coast Park to the skate park.
    "katong": (128, 119, 156, 129),
    # Changi Airport with Jewel, the roads north of it, and Changi Village with its beach. It touches no other area.
    "changi": (170, 137, 182, 162),
    # The former naval base's houses, Sembawang Park and the shore to Sungei Simpang Kiri. It touches no other area.
    "sembawang": (106, 188, 113, 193),
}
# The ones with HDB estates, where estates.py lays the ground between blocks.
TOWNS = {"toa-payoh", "little-india", "orchard", "novena", "tiong-bahru", "botanic-gardens", "sentosa-harbourfront", "labrador", "katong", "changi", "sembawang"}
# Of those, the ones where flats stand among shophouses, malls and houses. Only the ground round flats is lawn.
MIXED = TOWNS - {"toa-payoh"}

# Streets of private houses, where every gate has its own apron in the kerb line.
# Evened out, the road edges look calmer and need far fewer shapes.
EVEN_KERBS = {"katong"}

# What a tile may hold before it is drawn with calmer outlines. The limit is in tools/speed/budget.json.
MOST_TRIANGLES = 17_800

# Heights above sea level. There is no open terrain model good enough to ride
# on, so land is flat for now.
LAND_Y = 3.0
FLAT = 0.05  # pieces closer to the ground than this are part of the ground
WATER_Y = 0.8

# Surface ids and rises. Must match src/world/surfaces.ts.
SURFACES = {
    "land": (0, 0.0),
    "grass": (1, 0.0),
    "road": (2, 0.0),
    "footpath": (3, 0.12),
    "cyclepath": (4, 0.12),
    "plaza": (5, 0.12),
    "water": (6, 0.0),
    "sand": (7, 0.0),
    "boardwalk": (8, 0.12),
    "none": (9, 0.0),
}

# Road class: (surface, width if one-way, width if two-way, steepest slope).
# Widths are estimates, for where LTA has no kerb. Overture has almost no measured widths.
CLASSES = {
    "motorway": ("road", 13.0, 20.0, 0.06),
    "trunk": ("road", 12.0, 18.0, 0.06),
    "primary": ("road", 11.0, 15.0, 0.07),
    "secondary": ("road", 9.0, 12.0, 0.07),
    "tertiary": ("road", 7.0, 9.0, 0.07),
    "residential": ("road", 6.0, 7.0, 0.08),
    "unclassified": ("road", 6.0, 7.0, 0.08),
    "living_street": ("road", 5.0, 6.0, 0.08),
    "service": ("road", 4.5, 5.5, 0.08),
    "unknown": ("road", 4.0, 4.0, 0.08),
    "track": ("road", 3.0, 3.0, 0.10),
    "pedestrian": ("plaza", 5.0, 5.0, 0.10),
    "cycleway": ("cyclepath", 3.0, 3.0, 0.08),
    "footway": ("footpath", 2.4, 2.4, 0.10),
    "path": ("footpath", 2.0, 2.0, 0.10),
    "bridleway": ("footpath", 2.0, 2.0, 0.10),
    "steps": ("footpath", 2.4, 2.4, 0.50),
}
SUBCLASS_WIDTH = {
    "link": 5.5,
    "driveway": 4.0,
    "alley": 4.0,
    "crosswalk": 3.5,
    "cycle_crossing": 3.5,
}
# Furthest a kerb can be from the centreline of its road.
KERB_REACH = 14.0
MAIN_ROADS = {"motorway", "trunk", "primary", "secondary", "tertiary", "residential", "unclassified"}

# Space needed over a road and over a path, deck thickness included.
CLEAR_ROAD = 5.3
CLEAR_PATH = 3.4
# How high a bridge rises when it only crosses water.
WATER_BRIDGE_RISE = 2.2
TUNNEL_DEPTH = 5.3
PATH_TUNNEL_DEPTH = 3.0
UNDERWATER_DEPTH = 9.0
