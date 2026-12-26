"""Regression tests for consistent Maharashtra-wide metric centroid calculations."""

import sys
from pathlib import Path

# Make the repository root importable when pytest is launched from a nested context.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import geopandas as gpd
from shapely.geometry import box

from pipeline.geo_builder import MH_ALBERS_PROJ, _centroids_wgs84


def test_centroids_use_maharashtra_albers_across_state_extent():
    # West and east test polygons exercise the full Maharashtra longitude span.
    source = gpd.GeoDataFrame(
        {"ac_no": [1, 288]},
        geometry=[
            box(72.7, 15.7, 72.9, 15.9),
            box(80.5, 21.8, 80.7, 22.0),
        ],
        crs="EPSG:4326",
    )

    actual = _centroids_wgs84(source)
    expected = source.to_crs(MH_ALBERS_PROJ).geometry.centroid.to_crs("EPSG:4326")

    assert actual.crs.to_epsg() == 4326
    assert len(actual) == 2
    for got, want in zip(actual, expected):
        assert got.distance(want) < 1e-9
