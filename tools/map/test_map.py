"""Run with: python -m pytest tools/map"""

import numpy as np
import pytest
import shapely
from shapely.geometry import Polygon, box

import config as cfg
import beaches
import estates
import junctions
import kerbs
import places
import tiles
import verges
from network import in_towns, lowest, spread, storey
from tiles import Mesh, clip_line, clip_triangle, outline, triangulate


def facing(tri):
    p, q, r = (np.array(v, float) for v in tri)
    return np.cross(q - p, r - p)


def test_heights_fall_along_the_network():
    # A chain of five nodes 10 m apart, with a 5 m bridge at one end and a 10% slope.
    a, b = np.array([0, 1, 2, 3]), np.array([1, 2, 3, 4])
    y = spread(5, a, b, np.full(4, 1.0), np.array([0]), np.array([3.0]), 60.0)
    assert y == pytest.approx([3, 2, 1, 0, 0], abs=1e-4)


@pytest.mark.parametrize(
    "cls,level,flags,expected",
    [
        ("primary", 0, set(), 0),
        ("primary", 0, {"is_bridge"}, 1),
        ("motorway", -2, {"is_tunnel"}, -2),
        ("motorway", 0, {"is_tunnel"}, -1),
        ("primary", 0, {"is_tunnel"}, 0),  # Raffles Boulevard, under Marina Square
        ("primary", -1, {"is_tunnel"}, -1),
        ("footway", -1, {"is_tunnel"}, None),  # underground mall
        ("footway", 0, {"is_tunnel"}, 0),  # passage through a building
        ("service", 3, set(), None),  # car park deck
        ("footway", 1, {"is_bridge"}, 1),
        ("primary", 0, {"is_under_construction"}, None),
    ],
)
def test_storeys(cls, level, flags, expected):
    assert storey(cls, level, flags) == expected


def test_ground_faces_up_and_keeps_its_holes():
    shape = Polygon(box(0, 0, 10, 10).exterior.coords, [box(4, 4, 6, 6).exterior.coords])
    tris = triangulate(shape)
    normals = [facing([(x, 0, z) for x, z in t]) for t in tris]
    assert all(n[1] > 0 for n in normals)
    assert sum(np.linalg.norm(n) / 2 for n in normals) == pytest.approx(96)


def test_building_walls_face_outwards():
    for a, b in outline(box(10, 10, 20, 20), 1):
        mesh = Mesh(sharp=True)
        mesh.fence(a, b, (0, 0), (5, 5))
        p = np.array(mesh.xyz).reshape(-1, 3)
        out = p.mean(axis=0) - [15, 2.5, 15]
        assert facing(p[mesh.index[:3]]) @ out > 0


def test_kerbs_are_not_drawn_along_the_tile_edge():
    assert len(list(outline(box(0, 0, cfg.TILE, 50), 1))) == 1


def test_deck_heights_match_across_a_tile_edge():
    tri = ((250, 3, 10), (250, 3, 20), (262, 4.2, 10))
    here = clip_triangle(tri)
    there = clip_triangle([(x - cfg.TILE, y, z) for x, y, z in tri])
    at_edge = lambda tris, x: {(round(p[1], 6), round(p[2], 6)) for t in tris for p in t if p[0] == pytest.approx(x)}
    assert at_edge(here, cfg.TILE) == at_edge(there, 0) != set()


def test_lines_are_cut_at_the_tile_edge():
    p, q = clip_line((-10, 100, 0), (10, 100, 2), 0, 200)
    assert p == pytest.approx([0, 100, 1])
    assert q == pytest.approx([10, 100, 2])
    assert clip_line((-10, 100, 0), (-5, 100, 0), 0, 200) is None


def road_net(pieces, reach=5.0):
    """A small network: (start, end, start height, end height, node, node, class) for each piece."""
    pa, pb = np.array([p[0] for p in pieces], float), np.array([p[1] for p in pieces], float)
    ya, yb = np.array([p[2] for p in pieces], float), np.array([p[3] for p in pieces], float)
    n = len(pieces)
    return {
        "pa": pa, "pb": pb, "ya": ya, "yb": yb, "na": np.array([p[4] for p in pieces]), "nb": np.array([p[5] for p in pieces]),
        "width": np.full(n, 2 * reach), "reach": np.full((n, 4), reach), "level": np.zeros(n, int), "seg": np.arange(n),
        "surface": np.full(n, "road", dtype=object), "flat": (ya == 0) & (yb == 0),
        "info": np.array([("", p[6], "", "", "road", 0.0, False) for p in pieces], dtype=object),
        "line": shapely.linestrings(np.stack([pa, pb], axis=1)),
    }


def test_road_is_measured_to_its_kerbs():
    net = road_net([((0, 0), (40, 0), 0, 0, 0, 1, "primary")])
    pieces = kerbs.Pieces(shapely.linestrings([[(-5, 7), (45, 7)], [(-5, -4), (45, -4)]]))
    area, share = kerbs.measure(net, pieces, np.zeros(len(pieces.line)))
    assert net["reach"][0] == pytest.approx([7, 4, 7, 4])
    assert area.bounds[1::2] == pytest.approx((-4, 7))
    assert share == 1


def test_kerbs_at_another_height_are_ignored():
    net = road_net([((0, 0), (40, 0), 0, 0, 0, 1, "primary")])
    pieces = kerbs.Pieces(shapely.linestrings([[(-5, 7), (45, 7)]]))
    kerbs.measure(net, pieces, np.full(len(pieces.line), 6.0))
    assert net["reach"][0] == pytest.approx([5, 5, 5, 5])


def test_side_street_leaves_a_sloping_road_without_a_step():
    # A main road level at 1 m, and a side street that falls away from its centreline.
    net = road_net([((-40, 0), (0, 0), 1, 1, 0, 1, "primary"), ((0, 0), (40, 0), 1, 1, 1, 2, "primary"),
                    ((0, 0), (0, -16), 1, 0, 1, 3, "service")])
    out = junctions.smooth(net)
    side = (out["info"][:, 1] == "service")[out["seg"]]
    at_edge = np.interp(5, -out["pb"][side][:, 1], out["yb"][side])
    assert at_edge > 1 - 0.15  # it was 0.31 lower


def test_place_files_can_be_read():
    assert places.requests()


def test_flattened_ways_stop_at_things_that_stand_on_them(monkeypatch):
    # The first was a ramp up to a bridge, and the second runs under a roof. A flight of stairs now stands across both.
    net = road_net([((0, 0), (0, 30), 0, 4, 0, 1, "footway"), ((2, 0), (2, 30), 0, 0, 2, 3, "footway")])
    net["covered"], net["info"][0, 0] = np.array([False, True]), "aabbccdd"
    asked = [{"ways": ["aabbccdd"], "do": "flatten"}, {"solid": "stairs"}]
    monkeypatch.setattr(places, "requests", lambda: asked)
    monkeypatch.setattr(places, "spot", lambda _: [(-5, 10), (5, 10), (5, 14), (-5, 14)])
    monkeypatch.setitem(tiles.S, "buildings", [])
    out = tiles.leave_buildings(places.remove_ways(net))
    assert out["flat"].all()
    assert sorted(shapely.length(out["line"])) == pytest.approx([10, 10, 16, 16])


def test_calmer_outlines_leave_no_gaps_and_keep_the_tile_edge():
    edge = box(0, 0, 256, 256)
    ripple = [(x, 100 + 0.05 * (x % 2)) for x in range(-20, 277)]
    road = Polygon([*ripple, (276, 80), (-20, 80)])
    around = box(-20, -20, 276, 276)
    ground = {"road": road, "grass": around.difference(road)}
    out = tiles.calmer(ground, edge, 0.3)
    assert shapely.get_num_coordinates(out["road"].intersection(edge)) < 20
    assert out["road"].intersection(out["grass"]).area == pytest.approx(0, abs=1e-6)
    assert shapely.union_all(list(out.values())).area == pytest.approx(around.area)
    assert out["road"].intersection(box(0, 0, 0.01, 256)).area == pytest.approx(0.2, abs=0.01)


def test_a_point_on_a_way_can_be_lowered_and_moved(monkeypatch):
    # A bridge and its stairs, which meet at the second point.
    net = road_net([((0, 0), (20, 0), 5, 5, 0, 1, "footway"), ((20, 0), (30, 0), 5, 0, 1, 2, "steps")])
    net["info"][0, 0] = "aabbccdd"
    monkeypatch.setattr(places, "requests", lambda: [{"ways": ["aabbccdd"], "points": [[20.5, 0, 4, 20, 3]]}])
    monkeypatch.setattr(places, "spot", lambda points: np.array(points, float))
    out = places.remove_ways(net)
    assert out["yb"][0] == out["ya"][1] == 4
    assert out["pb"][0].tolist() == out["pa"][1].tolist() == [20, 3]
    assert shapely.length(out["line"]) == pytest.approx([np.hypot(20, 3), np.hypot(10, 3)])
    monkeypatch.setattr(places, "requests", lambda: [{"ways": ["aabbccdd"], "points": [[10, 0, 4]]}])
    with pytest.raises(ValueError):
        places.remove_ways(net)


def test_only_narrow_gaps_beside_buildings_are_paved():
    street, building = box(0, 0, 100, 10), box(0, 13, 100, 30)
    ground = {"road": street, "land": box(0, 10, 100, 60).difference(building)}
    tiles.pave_gaps(ground, building)
    assert ground["footpath"].area == pytest.approx(300, rel=0.05)
    ground = {"road": street, "land": box(0, 10, 100, 40)}
    tiles.pave_gaps(ground, box(0, 40, 100, 50))
    assert "footpath" not in ground and "plaza" not in ground


def test_courts_between_buildings_are_paved():
    left, right = box(0, 0, 100, 20), box(0, 45, 100, 65)
    buildings = left.union(right)
    ground = {"road": box(-20, -20, -10, 90), "land": box(-10, -20, 120, 90).difference(buildings)}
    tiles.pave_gaps(ground, buildings)
    assert ground["plaza"].contains(shapely.Point(50, 32))


def test_passages_that_lead_nowhere_are_found():
    # One passage runs through the building. The other stops inside it.
    net = road_net([((0, -20), (0, -5), 0, 0, 0, 1, "footway"), ((0, -5), (0, 25), 0, 0, 1, 2, "footway"), ((0, 25), (0, 40), 0, 0, 2, 3, "footway"),
                    ((30, -20), (30, -5), 0, 0, 4, 5, "footway"), ((30, -5), (30, 10), 0, 0, 5, 6, "footway")])
    assert tiles.dead_ends(net, np.array([1, 4]), [box(-50, -5, 50, 25)]).tolist() == [4]


def test_steps_beside_a_level_path_keep_their_slope():
    net = road_net([((0, 0), (4, 0), 0, 1.8, 0, 1, "steps"), ((4, 0), (10, 0), 1.8, 1.8, 1, 2, "footway"), ((0, 1.5), (10, 1.5), 0, 0, 3, 4, "footway")])
    out = junctions.smooth(net)
    slope = np.abs(out["yb"] - out["ya"]) / shapely.length(out["line"])
    assert slope.max() < 0.8


def test_bus_stops_stand_on_paving():
    ground = {"road": box(0, 0, 100, 10), "grass": box(0, 10, 100, 40)}
    tiles.pave_stops(ground, [(50, 11)])
    assert ground["footpath"].contains(box(42, 10.5, 58, 14))
    assert ground["grass"].contains(shapely.Point(50, 20))


def test_no_kerb_across_a_road_that_starts_to_slope():
    ground, slope = {"road": box(0, 0, 50, 10), "land": box(50, 0, 100, 10)}, box(50, 0, 100, 10)
    bare, sloping = Mesh(sharp=True), Mesh(sharp=True)
    tiles.add_kerbs(bare, ground, [], [], box(0, 0, 100, 10))
    tiles.add_kerbs(sloping, ground, [], [slope], box(0, 0, 100, 10))
    assert bare.index and not sloping.index


def test_a_deck_drawn_by_another_layer_does_not_lift_the_path_beside_it():
    net = road_net([((0, 0), (20, 0), 0, 1.5, 0, 1, "footway"), ((0, 1), (20, 1), 0, 0, 2, 3, "footway")])
    net["elsewhere"] = np.array([True, False])
    out = junctions.smooth(net)
    assert np.abs(out["yb"][~out["elsewhere"]]).max() == 0


def test_only_the_low_stretch_of_a_ramp_is_open_at_the_side():
    side = shapely.LineString([(0, 0), (10, 0)])
    assert tiles.low_part(side, 0, 3.5).length == pytest.approx(1)
    assert tiles.low_part(side, 0, 0.1).length == pytest.approx(10)
    assert tiles.low_part(side, 1, 2) is None


def test_the_low_space_under_a_ramp_is_closed_once():
    corners = np.array([[0, 2], [0, -2], [20, -2], [20, 2]], float)
    line = tiles.low_end(corners, 0.0, 5.2)
    assert line.length == 4 and line.centroid.x == pytest.approx(10)
    # Lower down it is closed already, and higher up a bike fits.
    assert tiles.low_end(corners, 0.0, 2.0) is None and tiles.low_end(corners, 3.0, 5.0) is None


def test_teeth_in_a_road_edge_go_but_dividers_stay():
    road = box(0, 0, 40, 10).difference(box(10, 4, 30, 4.4))
    rough = road.union(box(5, 9.9, 5.5, 11)).difference(box(20, 9.2, 20.6, 10.1))
    assert tiles.trim_teeth(rough).symmetric_difference(road).area < 0.2


def test_a_paved_lane_stops_at_the_road_it_meets(monkeypatch):
    net = road_net([((0, 0), (0, 40), 0, 0, 0, 0, "service"), ((-50, 0), (50, 0), 0, 0, 0, 1, "primary")])
    net["info"][0, 3] = "Lane"
    monkeypatch.setattr(places, "requests", lambda: [{"along": ["Lane"], "within": 4, "from": ["road"], "to": "plaza"}])
    area = places.repaint(net)[0][0]
    assert area.bounds == pytest.approx((-4, 5, 4, 44), abs=0.01)


def test_bare_strips_along_a_lawn_become_lawn():
    ground = {"grass": box(0, 0, 50, 50), "plaza": box(52.5, 0, 60, 50), "land": box(50, 0, 52.5, 50).union(box(0, 50, 60, 90))}
    tiles.grass_edges(ground)
    assert ground["grass"].contains(box(51, 5, 52, 40))
    assert ground["land"].area == pytest.approx(60 * 40, rel=0.03)


def test_a_tight_bend_has_one_pivot():
    net = {"surface": np.array(["road"] * 2), "pa": np.array([[0, 0], [4, 0]], float), "pb": np.array([[4, 0], [4, 1]], float)}
    corners = {0: np.array([[0, 5], [0, -5], [9, -5], [-1, 5]], float), 1: np.array([[-1, 5], [9, -5], [9, 1], [-1, 1]], float)}
    heights = tiles.unfold(corners, {0: np.array([1, 1, 1.1, 1.1]), 1: np.array([1.1, 1.1, 1.2, 1.2])}, net)
    # The left side of each piece ran backwards. Now both meet in one point.
    assert corners[0][0] == pytest.approx(corners[0][3]) and corners[1][0] == pytest.approx(corners[1][3])
    assert corners[0][3] == pytest.approx(corners[1][0]) and heights[0][3] == heights[1][0]
    assert corners[0][1].tolist() == [0, -5]


def test_a_side_is_closed_only_where_nobody_fits_underneath():
    top = tiles.cfg.LAND_Y + tiles.HEADROOM + tiles.SLAB
    low, high = tiles.split_low((0, 0), (10, 0), top - 1, top + 1)
    assert low == (((0, 0), (5, 0)), (top - 1, top), True) and high == (((5, 0), (10, 0)), (top, top + 1), False)
    assert [s[2] for s in tiles.split_low((0, 0), (10, 0), top + 1, top + 2)] == [False]


def test_the_foot_of_a_ramp_has_room_for_a_lane():
    net = {
        "flat": np.array([False, False, True]), "surface": np.array(["road"] * 3), "level": np.zeros(3), "width": np.full(3, 7.2),
        "reach": np.array([[1.6, 5.6, 1.6, 5.6]] * 3), "ya": np.array([0.5, 4, 0.0]), "yb": np.array([0.8, 5, 0.0]),
    }
    tiles.room_to_keep_left(net)
    left, right = net["reach"][0, :2]
    assert left == pytest.approx((left + right) / 4 + tiles.LANE_ROOM) and right == 5.6
    assert net["width"][0] == pytest.approx(left + right)
    # High up, and on the ground, the measured width stays.
    assert net["reach"][1:].tolist() == [[1.6, 5.6, 1.6, 5.6]] * 2


def test_ground_between_flats_is_lawn_with_concrete_round_each_block():
    block = box(20, 20, 60, 32)
    path = box(0, 40, 100, 42)
    ground = {"footpath": path, "land": box(0, 0, 100, 100).difference(path)}
    estates.lay_lawns(ground, block, tiles.repaint, Polygon())
    assert ground["land"].is_empty
    assert ground["plaza"].area == pytest.approx(block.area, rel=0.01)
    assert ground["footpath"].contains(shapely.Point(40, 33)), "concrete beside the block"
    assert ground["grass"].contains(shapely.Point(40, 37)), "lawn beyond it"
    assert sum(g.area for g in ground.values()) == pytest.approx(100 * 100, rel=0.001)


def test_ground_round_other_buildings_in_mixed_areas_stays_paved():
    ground = {"land": box(0, 0, 100, 100)}
    estates.lay_lawns(ground, Polygon(), tiles.repaint, box(0, 0, 40, 100))
    assert ground["land"].area == pytest.approx(4000, rel=0.02)
    assert ground["grass"].area == pytest.approx(6000, rel=0.02)


def test_houses_on_their_own_have_gardens_and_rows_do_not(monkeypatch):
    monkeypatch.setattr(estates, "load", lambda *_: ([{"class": "residential"}], np.array([box(0, 0, 200, 100)], dtype=object)))
    at = {"alone": box(10, 10, 20, 20), "left": box(40, 10, 50, 20), "right": box(50, 10, 60, 20), "shop": box(300, 10, 310, 20)}
    at |= {f"row{i}": box(100 + 5 * i, 10, 105 + 5 * i, 20) for i in range(4)}
    found = estates.garden_homes([{"id": k, "shape": v} for k, v in at.items()], box(0, 0, 400, 100))
    assert found == {"alone", "left", "right"}


def test_heights_in_the_first_area_do_not_follow_the_towns_beside_it():
    west, south, east, north = cfg.AREAS["marina-bay-civic"]
    corner = np.array([west, north + 1]) * cfg.TILE
    assert in_towns(np.array([corner + [50, -50], corner + [50, 50]])).tolist() == [False, True]


def test_only_towns_get_lawns():
    west, south, east, north = cfg.AREAS["marina-bay-civic"]
    assert not any(estates.in_town((x, y)) for x in range(west, east + 1) for y in range(south, north + 1))


def test_stairs_end_on_the_road_they_start_from():
    # From a road at height 0: 4 m of stairs at a slope of 0.75, then a bridge.
    y = lowest(3, np.array([0, 1]), np.array([1, 2]), np.array([3.0, 0.5]), np.array([0]), np.array([0.0]), 60.0)
    assert y == pytest.approx([0, 3, 3.5], abs=1e-4)


def test_stairs_get_a_level_landing_at_a_corner():
    # Five pieces of stairs up to 4 m, then a bridge at a right angle.
    at = np.array([[0, 0], [2, 0], [4, 0], [6, 0], [8, 0], [10, 0], [10, 8]], float)
    y = np.array([0, 0.8, 1.6, 2.4, 3.2, 4, 4])
    a, b = np.arange(6), np.arange(1, 7)
    net = {
        "surface": np.array(["footpath"] * 6), "flat": np.zeros(6, bool), "line": shapely.linestrings(np.stack([at[a], at[b]], axis=1)),
        "pa": at[a], "pb": at[b], "ya": y[a], "yb": y[b], "na": a, "nb": b, "seg": np.array([0, 0, 0, 0, 0, 1]),
    }
    estates.landings(net)
    assert net["yb"].tolist() == pytest.approx([1, 2, 3, 4, 4, 4])
    assert net["ya"].tolist() == pytest.approx([0, 1, 2, 3, 4, 4])


def test_a_path_drawn_along_stairs_is_cut_there_but_one_crossing_them_is_not():
    a, b = np.array([[0, 0], [0, 0.2], [5, -10]], float), np.array([[10, 0], [30, 0.2], [5, 10]], float)
    net = {
        "surface": np.array(["footpath"] * 3), "flat": np.array([False, True, True]), "level": np.zeros(3, int),
        "pa": a, "pb": b, "ya": np.zeros(3), "yb": np.array([5.0, 0, 0]), "line": shapely.linestrings(np.stack([a, b], axis=1)),
    }
    assert [i for i, _ in estates.under_stairs(net)] == [1]


def test_a_pond_keeps_the_height_it_asks_for(monkeypatch):
    corners = [[1.33, 103.848], [1.33, 103.849], [1.331, 103.849], [1.331, 103.848]]
    monkeypatch.setattr(places, "requests", lambda: [{"area": corners, "from": ["grass"], "to": "water", "level": 2.5}, {"area": corners, "from": ["water"], "to": "grass"}])
    (area, level), = places.ponds()
    assert level == 2.5 and area.area == pytest.approx(111 * 111, rel=0.02)


def test_homes_that_stand_back_have_turf_by_the_kerb_and_a_garden():
    def street(front):
        ground = {"road": box(0, 0, 60, 8), "footpath": box(0, 8, 60, 11), "land": box(0, 11, 60, 60)}
        verges.lay(ground, box(0, 11, 60, 60), box(10, front, 50, 40), [box(28, 0, 32, 8)], 256, tiles.repaint)
        return ground

    ground = street(20)
    turf = ground["grass"].intersection(box(0, 8, 60, 11))
    assert turf.contains(box(5, 8.1, 20, 9.3)) and turf.intersection(box(0, 9.6, 60, 11)).area < 0.1
    assert turf.intersection(box(28, 8, 32, 11)).area < 0.1  # the crossing
    assert ground["grass"].contains(box(5, 12, 55, 18)) and ground["grass"].intersection(box(9, 19, 51, 41)).area < 0.1
    # A front on the pavement has no turf before it.
    assert street(11.2)["grass"].intersection(box(11, 8, 49, 11)).area < 0.1


def test_only_grass_laid_on_pavement_waits_for_the_paving():
    area = box(0, 0, 1, 1)
    assert tiles.is_turf((area, {"footpath", "plaza"}, "grass", "road", 2))
    assert not tiles.is_turf((area, {"water"}, "grass", None, 0))
    assert not tiles.is_turf((area, {"footpath"}, "plaza", None, 0))


def test_a_beach_slopes_down_to_the_sea_but_not_beside_a_path():
    ground = {"grass": box(-50, -50, 300, 100), "sand": box(-50, 100, 300, 150), "water": box(-50, 150, 300, 300)}
    height = np.full((65, 65), cfg.LAND_Y)
    assert beaches.slope(ground, shapely.Polygon(), height)
    assert beaches.at(height, 100, 102) == cfg.LAND_Y
    down = [beaches.at(height, 100, z) for z in range(120, 160, 4)]
    assert down == sorted(down, reverse=True)
    assert beaches.at(height, 100, 150) == pytest.approx(cfg.WATER_Y, abs=0.2)
    # A pier's path runs down to the water: the sand beside it stays level.
    ground["footpath"] = box(98, 90, 102, 150)
    ground["sand"] = ground["sand"].difference(ground["footpath"])
    height = np.full((65, 65), cfg.LAND_Y)
    beaches.slope(ground, shapely.Polygon(), height)
    assert beaches.at(height, 100, 148) == cfg.LAND_Y and beaches.at(height, 160, 148) < 1.2


def test_a_quay_without_sand_is_untouched():
    height = np.full((65, 65), cfg.LAND_Y)
    assert not beaches.slope({"grass": box(0, 0, 256, 100), "water": box(0, 100, 256, 256)}, shapely.Polygon(), height)
    assert (height == cfg.LAND_Y).all()


def footways(monkeypatch, *ends, sub=None, asked=()):
    """Flat footways 40 m long beside a road that lies between y = 0 and 8, with a pavement up to 11."""
    monkeypatch.setattr(places, "requests", lambda: list(asked))
    monkeypatch.setitem(tiles.S, "building_tree", shapely.STRtree([box(-10, 11, 60, 30)]))
    a, b = (np.array(v, float) for v in zip(*ends))
    n = len(a)
    net = {
        "pa": a, "pb": b, "ya": np.zeros(n), "yb": np.zeros(n), "na": np.arange(n), "nb": np.arange(n) + n,
        "width": np.full(n, 2.0), "seg": np.arange(n), "surface": np.array(["footpath"] * n, dtype=object), "flat": np.ones(n, bool), "covered": np.zeros(n, bool),
        "info": np.array([["aabbccdd", "footway", sub, None, "footpath", None, False]] * n, dtype=object),
        "line": shapely.linestrings(np.stack([a, b], axis=1)),
    }
    tiles.onto_pavement(net, box(-10, 0, 60, 8), box(-10, 8, 60, 11))
    return net


def test_a_footway_inside_the_road_moves_onto_the_pavement(monkeypatch):
    net = footways(monkeypatch, ((0, 7), (40, 7)), ((0, 4), (40, 4)), ((0, 9.5), (40, 9.5)))
    assert net["pa"][0] == pytest.approx([0, 9]) and net["pb"][0] == pytest.approx([40, 9])
    assert net["pa"][1:, 1] == pytest.approx([4, 9.5])  # the middle of the road, and one that is right already
    assert shapely.get_coordinates(net["line"][0])[:, 1] == pytest.approx([9, 9])


def test_a_crossing_stays_on_the_road(monkeypatch):
    assert footways(monkeypatch, ((0, 7), (40, 7)), sub="crosswalk")["pa"][0] == pytest.approx([0, 7])


def test_a_look_has_to_be_a_known_material(monkeypatch, tmp_path):
    monkeypatch.setattr(places, "FOLDER", tmp_path)
    (tmp_path / "a.json").write_text('[{"look": "brick", "circle": [1.28, 103.85, 9]}]')
    [(material, where)] = places.looks({})
    assert material == "brick" and where.area == pytest.approx(np.pi * 81, rel=0.01)
    (tmp_path / "a.json").write_text('[{"look": "greybrick", "circle": [1.28, 103.85, 9]}]')
    assert places.looks({})[0][0] == "greybrick"
    (tmp_path / "a.json").write_text('[{"look": "marble", "circle": [1.28, 103.85, 9]}]')
    with pytest.raises(ValueError):
        places.looks({})


def test_a_footway_that_is_asked_to_stay_does(monkeypatch):
    assert footways(monkeypatch, ((0, 7), (40, 7)), asked=[{"ways": ["aabbccdd"], "do": "stay"}])["pa"][0] == pytest.approx([0, 7])


def test_a_path_asked_for_after_turf_is_laid_on_it():
    square, strip, away = shapely.box(0, 0, 9, 9), shapely.box(2, 0, 4, 9), shapely.box(20, 0, 30, 9)
    turf = (square, {"footpath", "plaza"}, "grass", None, 0)
    path, other = (strip, {"grass", "land"}, "footpath", None, 0), (away, {"grass"}, "footpath", None, 0)
    assert tiles.after_paving([turf, path, other]) == [turf, path]
    assert tiles.after_paving([path, turf]) == [turf]
