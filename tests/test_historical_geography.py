"""Historical constituency identity and geography-coverage regression tests."""

from __future__ import annotations

import csv
import json
from pathlib import Path

GEO_CSV = Path("data/exports/csv/1_Geo_Constituencies.csv")
RESULTS_CSV = Path("data/exports/csv/2_Election_Results_AC.csv")
PUBLIC_DATA = Path("frontend/public/data")

EXPECTED_ROWS_BY_ERA = {
    "pre-1967": 264,
    "1967-1972": 270,
    "1978-2004": 288,
    "2009+": 288,
}

# These are known unresolved modern-district overlays in the 1978–2004
# constituency export. They must not be silently filled with guesses.
KNOWN_UNRESOLVED_1978_DISTRICTS = {
    "1978-2004_148",  # Amgaon
    "1978-2004_278",  # Ichalkaranji
}

GEOMETRY_FILE_BY_ERA = {
    "1978-2004": "geo_ac_pre2008.geojson",
    "2009+": "geo_ac_2009.geojson",
}


def _read_csv(path: Path) -> list[dict[str, str]]:
    assert path.exists(), f"Missing generated export: {path}. Run pipeline.build_all."
    with path.open(encoding="utf-8-sig", newline="") as handle:
        return list(csv.DictReader(handle))


def _read_geometry_keys(filename: str) -> set[str]:
    path = PUBLIC_DATA / filename
    assert path.exists(), f"Missing generated geometry bundle: {path}"
    bundle = json.loads(path.read_text(encoding="utf-8"))
    features = bundle.get("features", [])
    keys = {
        str(feature.get("properties", {}).get("ac_key") or feature.get("id"))
        for feature in features
    }
    assert len(keys) == len(features), f"Duplicate or missing constituency IDs in {filename}"
    return keys


def test_constituency_registry_has_expected_era_counts_and_unique_keys():
    rows = _read_csv(GEO_CSV)
    keys = [row["ac_key"].strip() for row in rows]

    assert len(keys) == len(set(keys)), "Duplicate ac_key values in constituency registry"
    assert all(keys), "Blank ac_key in constituency registry"

    counts: dict[str, int] = {}
    for row in rows:
        era = row["delimitation_era"].strip()
        counts[era] = counts.get(era, 0) + 1

    assert counts == EXPECTED_ROWS_BY_ERA


def test_election_results_reference_registered_constituencies():
    geography = _read_csv(GEO_CSV)
    results = _read_csv(RESULTS_CSV)
    registered = {row["ac_key"].strip() for row in geography}
    missing = sorted(
        {
            row["ac_key"].strip()
            for row in results
            if row.get("ac_key", "").strip() not in registered
        }
    )

    assert not missing, f"Election results reference unknown constituency keys: {missing[:20]}"


def test_polygon_coverage_matches_eras_that_have_open_ac_boundaries():
    geography = _read_csv(GEO_CSV)

    for era, filename in GEOMETRY_FILE_BY_ERA.items():
        expected = {
            row["ac_key"].strip()
            for row in geography
            if row["delimitation_era"].strip() == era
        }
        actual = _read_geometry_keys(filename)
        assert actual == expected, (
            f"{era} geometry/registry mismatch; "
            f"missing={sorted(expected - actual)[:20]}, "
            f"unexpected={sorted(actual - expected)[:20]}"
        )


def test_1978_2004_unresolved_district_overlays_are_explicit_and_bounded():
    geography = _read_csv(GEO_CSV)
    historical_rows = [
        row for row in geography
        if row["delimitation_era"].strip() == "1978-2004"
    ]
    unresolved = {
        row["ac_key"].strip()
        for row in historical_rows
        if not row.get("district", "").strip()
    }

    assert unresolved == KNOWN_UNRESOLVED_1978_DISTRICTS, (
        "Unexpected 1978–2004 district assignment gaps or an unresolved case was "
        f"silently changed. Expected {sorted(KNOWN_UNRESOLVED_1978_DISTRICTS)}, "
        f"got {sorted(unresolved)}"
    )


def test_post_2008_constituencies_have_district_assignments():
    geography = _read_csv(GEO_CSV)
    missing = sorted(
        row["ac_key"].strip()
        for row in geography
        if row["delimitation_era"].strip() == "2009+"
        and not row.get("district", "").strip()
    )
    assert not missing, f"Post-2008 constituencies missing district assignments: {missing}"
