"""Regression tests for consistent Maharashtra-wide metric centroid calculations."""

import sys
from pathlib import Path

# Make the repository root importable when pytest is launched from a nested context.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import geopandas as gpd
from shapely.geometry import box, shape

from pipeline.geo_builder import (
    DISPLAY_AC_TOL_M,
    MH_ALBERS_PROJ,
    _centroids_wgs84,
    _simplify_metric_to_geojson,
)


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


def test_display_geometry_preserves_shared_edges_without_overlap():
    """Per-feature display processing must not create overlaps along shared borders."""
    left = box(76.0, 18.0, 76.5, 18.5)
    right = box(76.5, 18.0, 77.0, 18.5)

    left_display = shape(_simplify_metric_to_geojson(left, DISPLAY_AC_TOL_M))
    right_display = shape(_simplify_metric_to_geojson(right, DISPLAY_AC_TOL_M))

    assert left_display.is_valid
    assert right_display.is_valid
    assert left_display.intersection(right_display).area == 0
    assert left_display.union(right_display).area > 0
