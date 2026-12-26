"""Automated tests for Milestone 1 — Boundary Accuracy & Geometry QA."""

from __future__ import annotations

import shutil
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from pipeline.geo_builder import PROCESSED_DIR, build_geometries
from pipeline.geometry_qa import PUBLIC_DIR, QA_JSON_OUT, QA_MD_OUT, _sha256, run_geometry_qa


@pytest.fixture(scope="module")
def qa_report():
    # Rebuild display layers from raw source, then stage those exact outputs
    # where geometry_qa audits the frontend display bundle.
    build_geometries()
    for filename in (
        "geo_ac_2009.geojson",
        "geo_ac_pre2008.geojson",
        "geo_districts.geojson",
        "geo_regions.geojson",
    ):
        source = PROCESSED_DIR / filename
        assert source.exists(), f"Geometry builder did not create {source}"
        PUBLIC_DIR.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, PUBLIC_DIR / filename)
    return run_geometry_qa()


def test_qa_artifacts_exist(qa_report):
    assert QA_JSON_OUT.exists()
    assert QA_MD_OUT.exists()
    assert qa_report["version"] == "1.0.0"
    assert "aea" in qa_report["metric_crs"]


def test_raw_source_files_unchanged(qa_report):
    for s in qa_report["source_files"]:
        p = Path(s["path"])
        assert p.exists(), f"Missing source file: {p}"
        assert _sha256(p) == s["sha256"], f"Source file modified: {p}"


def test_authoritative_sources_valid_and_complete(qa_report):
    by_name = {l["layer_name"]: l for l in qa_report["layers"]}
    for name, exp in [
        ("raw_post2008_ac", 288),
        ("raw_pre2008_ac", 288),
        ("raw_2011_districts", 35),
    ]:
        lyr = by_name[name]
        assert lyr["total_features"] == exp
        assert lyr["missing_ids"] == 0
        assert lyr["duplicate_ids"] == []
        assert lyr["null_geometries"] == 0
        assert lyr["empty_geometries"] == 0
        assert lyr["invalid_geometry_count"] == 0
        assert lyr["overlap_pair_count"] == 0
    assert by_name["raw_post2008_ac"]["missing_sequence_numbers"] == []
    assert by_name["raw_pre2008_ac"]["missing_sequence_numbers"] == []


def test_generated_display_layers_preserve_shared_boundaries(qa_report):
    by_name = {l["layer_name"]: l for l in qa_report["layers"]}
    for name in ("display_post2008_ac", "display_pre2008_ac", "display_districts"):
        assert by_name[name]["overlap_pair_count"] == 0, (
            f"{name} contains {by_name[name]['overlap_pair_count']} overlap pairs "
            f"({by_name[name]['overlap_total_km2']} km²)"
        )


def test_analytical_geometries_match_unsimplified_source(qa_report):
    chk = qa_report["analytical_geometry_check"]
    assert chk["post2008_analytical_vertices"] == chk["post2008_raw_vertices"]
    assert chk["pre2008_analytical_vertices"] == chk["pre2008_raw_vertices"]


def test_simplification_benchmarks_present_and_metric(qa_report):
    for ds in ("post2008_ac", "pre2008_ac"):
        keys = {r["scenario_key"] for r in qa_report["simplification_benchmarks"] if r["dataset"] == ds}
        for req in ("authoritative_raw", "legacy_0.0025deg_round4", "metric_5m", "metric_10m", "metric_25m", "metric_50m", "metric_100m"):
            assert req in keys
    # Verify metric 25m preserves area strictly better than legacy 0.0025 deg + round(4)
    p25 = next(r for r in qa_report["simplification_benchmarks"] if r["dataset"] == "post2008_ac" and r["scenario_key"] == "metric_25m")
    pleg = next(r for r in qa_report["simplification_benchmarks"] if r["dataset"] == "post2008_ac" and r["scenario_key"] == "legacy_0.0025deg_round4")
    assert p25["max_hausdorff_m"] < pleg["max_hausdorff_m"]
    assert p25["total_abs_area_diff_km2"] < pleg["total_abs_area_diff_km2"]


def test_pre2008_registration_and_overlap_audit_present(qa_report):
    reg = qa_report["registration_check"]
    assert 0.99 <= reg["post_vs_dist_iou"] <= 1.0
    # Documents real upstream southward offset in TCPD pre-2008 GeoJSON
    assert reg["pre_vs_dist_iou"] < reg["post_vs_dist_iou"]
    ov = qa_report["pre2008_district_overlap"]
    assert ov["total_pre2008_acs"] == 288
    assert ov["exact_single_district_gte99pct"] + ov["minor_sliver_95_to_99pct"] + ov["major_cross_boundary_lt95pct"] == 288


def test_reservation_tags_match_official_tcpd(qa_report):
    for chk in qa_report["reservation_crosscheck"]:
        assert chk["mismatch_count"] == 0, f"Reservation mismatch in {chk['check']}: {chk['mismatches']}"


def test_frontend_geojson_contracts_preserved(qa_report):
    for c in qa_report["frontend_contracts"]:
        assert c["exists"] is True
        assert c["missing_keys"] == []
        assert c["has_top_level_id"] is True

def test_known_unmatched_historical_district_cases_remain_auditable(qa_report):
    """Keep low-confidence district overlays visible instead of guessing labels."""
    ov = qa_report["pre2008_district_overlap"]
    unmatched = {int(row["ac_no"]): row for row in ov["unmatched_centroids"]}

    assert set(unmatched) == {148, 278}

    amgaon = unmatched[148]
    assert amgaon["ac_name"] == "Amgaon"
    assert amgaon["reason"] == "centroid_outside_all_2011_districts"
    assert amgaon["largest_overlap_district"] == "Gondia"
    assert abs(amgaon["largest_overlap_pct"] - 59.27) < 0.02
    assert abs(amgaon["total_covered_pct"] - 76.91) < 0.02

    ichalkaranji = unmatched[278]
    assert ichalkaranji["ac_name"] == "Ichalkaranji"
    assert ichalkaranji["reason"] == "centroid_outside_all_2011_districts"
    assert ichalkaranji["largest_overlap_district"] == "Kolhapur"
    assert abs(ichalkaranji["largest_overlap_pct"] - 3.24) < 0.02
    assert abs(ichalkaranji["total_covered_pct"] - 3.24) < 0.02
