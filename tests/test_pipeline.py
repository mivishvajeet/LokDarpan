"""Automated integrity tests for the SattaGraph Maharashtra database and analytics."""

from __future__ import annotations

import csv
import json
import sqlite3
from datetime import date
from pathlib import Path
from urllib.parse import urlparse

import pytest

from pipeline.ingest_elections import UNOPPOSED_CONTESTS, _safe_int

DB_PATH = Path("data/exports/sattagraph.sqlite")
FE_DATA = Path("frontend/public/data")

EXPECTED_HOUSE = {
    1962: 264,
    1967: 270,
    1972: 270,
    1978: 288,
    1980: 288,
    1985: 288,
    1990: 288,
    1995: 288,
    1999: 288,
    2004: 288,
    2009: 288,
    2014: 288,
    2019: 288,
    2024: 288,
}


@pytest.fixture(scope="module")
def conn():
    assert DB_PATH.exists(), "Run `python -m pipeline.build_all` first."
    c = sqlite3.connect(DB_PATH)
    yield c
    c.close()


def test_all_14_elections_match_house_size(conn):
    rows = conn.execute(
        """SELECT election_year, COUNT(*)
           FROM election_results_ac
           WHERE election_type = 'General'
           GROUP BY election_year
           ORDER BY election_year"""
    ).fetchall()
    got = dict(rows)
    assert got == EXPECTED_HOUSE


def test_no_duplicate_general_winners(conn):
    dups = conn.execute(
        """SELECT election_year, ac_key, COUNT(*) AS cnt
           FROM election_results_ac
           WHERE election_type = 'General'
           GROUP BY election_year, ac_key
           HAVING cnt > 1"""
    ).fetchall()
    assert dups == []


def test_no_orphan_foreign_keys(conn):
    issues = conn.execute("PRAGMA foreign_key_check").fetchall()
    assert issues == [], f"Orphan FK rows: {issues[:5]}"


def test_vote_shares_sum_close_to_100(conn):
    rows = conn.execute(
        """SELECT election_year, ac_key, SUM(vote_share_pct) AS total_pct
           FROM candidates
           WHERE election_type = 'General' AND vote_share_pct IS NOT NULL
           GROUP BY election_year, ac_key"""
    ).fetchall()
    assert len(rows) > 3800
    # ECI Valid_Votes in some seats may include NOTA (2014+), which sits outside candidate rows (~0.5-3%)
    bad = [r for r in rows if not (85.0 <= r[2] <= 102.5)]
    assert len(bad) == 0, f"Unexpected vote share sums: {bad[:5]}"


def test_no_2004_to_2009_seat_swing(conn):
    cnt = conn.execute(
        "SELECT COUNT(*) FROM swing_metrics WHERE from_year = 2004 AND to_year = 2009"
    ).fetchone()[0]
    assert cnt == 0


def test_swing_only_within_comparable_eras(conn):
    eras = conn.execute("SELECT DISTINCT from_year, to_year, delimitation_era FROM swing_metrics").fetchall()
    assert set(eras) == {
        (1990, 1995, "1978-2004"),
        (1995, 1999, "1978-2004"),
        (1999, 2004, "1978-2004"),
        (2009, 2014, "2009+"),
        (2014, 2019, "2009+"),
        (2019, 2024, "2009+"),
    }


def test_2025_2026_cabinet_and_byelection_integrity(conn):
    # Verify Ajit Pawar term ended 2026-01-28
    ajit = conn.execute(
        "SELECT term_end FROM cabinets_and_ministers WHERE minister_name='Ajit Pawar'"
    ).fetchone()
    assert ajit is not None and ajit[0] == "2026-01-28"

    # Verify Sunetra Pawar sworn in 2026-01-31 as Deputy CM
    sunetra = conn.execute(
        "SELECT term_start, minister_rank FROM cabinets_and_ministers WHERE minister_name='Sunetra Pawar'"
    ).fetchone()
    assert sunetra is not None and sunetra[0] == "2026-01-31" and sunetra[1] == "Deputy CM"

    # Verify Munde resigned March 2025, Bhujbal inducted May 2025, Kokate resigned Dec 2025
    munde = conn.execute("SELECT term_end FROM cabinets_and_ministers WHERE minister_name='Dhananjay Munde'").fetchone()
    assert munde[0] == "2025-03-04"
    bhujbal = conn.execute("SELECT term_start FROM cabinets_and_ministers WHERE minister_name='Chhagan Bhujbal'").fetchone()
    assert bhujbal[0] == "2025-05-20"
    kokate_ends = [r[0] for r in conn.execute("SELECT term_end FROM cabinets_and_ministers WHERE minister_name='Manikrao Kokate' ORDER BY term_start").fetchall()]
    assert kokate_ends == ["2025-07-31", "2025-12-18"]

    # Verify 2026 Baramati by-election present
    baramati = conn.execute(
        """SELECT winner_name, winner_party, winner_votes
           FROM election_results_ac
           WHERE election_year=2026 AND election_type='By-election' AND ac_key='2009+_201'"""
    ).fetchone()
    assert baramati is not None and "SUNETRA" in baramati[0].upper() and baramati[1] == "NCP"


def test_every_result_has_source_provenance(conn):
    missing = conn.execute(
        """SELECT COUNT(*) FROM election_results_ac
           WHERE source_name IS NULL OR source_url IS NULL OR retrieved_on IS NULL OR verification_status IS NULL"""
    ).fetchone()[0]
    assert missing == 0


def test_analytics_json_outputs():
    an = json.loads((FE_DATA / "analytics.json").read_text())
    assert len(an["spatial"]["morans_i"]) == 6
    for m in an["spatial"]["morans_i"]:
        assert -1.0 <= m["global_morans_i"] <= 1.0
        assert 0.0 <= m["p_perm"] <= 1.0
    for v in an["pedersen_volatility"]:
        assert 0.0 <= v["pedersen_raw_pct"] <= 100.0
        assert 0.0 <= v["pedersen_lineage_pct"] <= 100.0
    assert an["reelection_model"]["status"] == "computed"
    assert 0.5 <= an["reelection_model"]["test_roc_auc"] <= 1.0


def test_pre2008_geo_and_sugar_and_affidavits():
    pre = json.loads((FE_DATA / "geo_ac_pre2008.geojson").read_text())
    assert len(pre["features"]) == 288
    sg = json.loads((FE_DATA / "sugar_economy.json").read_text())
    assert sg["total_factories_parsed"] >= 240
    aff = json.loads((FE_DATA / "affidavits.json").read_text())
    assert aff["by_year"]["2024"]["count"] >= 200


def test_geo_json_has_288_acs():
    gj = json.loads((FE_DATA / "geo_ac_2009.geojson").read_text())
    assert len(gj["features"]) == 288


def test_all_exported_json_strictly_valid_no_nan():
    def reject_const(c):
        raise ValueError(f"Invalid JSON constant: {c}")

    files = list(FE_DATA.rglob("*.json")) + list(FE_DATA.rglob("*.geojson"))
    assert len(files) >= 39
    for f in files:
        json.loads(f.read_text(encoding="utf-8"), parse_constant=reject_const)


def test_v25_extended_analytics_bundles():
    gal = json.loads((FE_DATA / "gallagher.json").read_text())
    assert len(gal) == 14
    assert all(0.0 <= r["gallagher"] <= 50.0 for r in gal)

    ct = json.loads((FE_DATA / "cabinets_timeline_2014_2026.json").read_text())
    assert [m["id"] for m in ct["ministries"]] == ["2014", "2019", "2022", "2024"]

    ag = json.loads((FE_DATA / "asset_growth.json").read_text())
    assert ag["pairs"]["2014-2019"]["count"] >= 70
    assert ag["pairs"]["2019-2024"]["count"] >= 120

    dep = json.loads((FE_DATA / "deposits_forfeited.json").read_text())
    assert len(dep) == 13

    dd = json.loads((FE_DATA / "district_demographics.json").read_text())
    assert len(dd) == 36

    f3 = json.loads((FE_DATA / "fadnavis3_full.json").read_text())
    assert f3["total_ministers_tracked"] >= 40
    assert len(f3["guardian_ministers"]) >= 30

    dcorr = json.loads((FE_DATA / "district_correlations.json").read_text())
    assert len(dcorr["correlations"]) == 20
    for c in dcorr["correlations"]:
        assert c["n_districts"] == 35
        assert -1.0 <= c["pearson_r"] <= 1.0
        assert 0.0 <= c["p_value"] <= 1.0

    pca = json.loads((FE_DATA / "census_2011_pca.json").read_text())
    assert len(pca["districts"]) == 35
    assert pca["state_totals"]["population"] == 112374333

    byel = json.loads((FE_DATA / "byelections.json").read_text())
    assert len(byel) >= 80

    resv = json.loads((FE_DATA / "reserved_seats.json").read_text())
    assert len(resv["series"]["SC"]) == 14
    assert len(resv["series"]["ST"]) == 14
    assert resv["series"]["SC"][-1]["total"] == 29
    assert resv["series"]["ST"][-1]["total"] == 25

    mc = json.loads((FE_DATA / "mla_careers.json").read_text())
    assert len(mc["incumbency_by_year"]) >= 10
    assert len(mc["top_mlas"]) >= 10
    assert mc["turncoat_summary"]["same_party"]["contested"] > 2000
    assert mc["turncoat_summary"]["turncoat"]["contested"] > 400

    sth = json.loads((FE_DATA / "strongholds.json").read_text())
    assert len(sth["seats"]) == 288
    assert sum(x["seats"] for x in sth["flip_distribution"]) == 288
    assert sth["flip_distribution"][0]["seats"] == 47
    assert sth["flip_distribution"][3]["seats"] == 36

    dmtx = json.loads((FE_DATA / "district_matrix.json").read_text())
    assert len(dmtx["districts"]) == 35
    adist = json.loads((FE_DATA / "asset_distribution.json").read_text())
    assert len(adist["bins"]) == 7
    assert adist["sample_sizes"] == {"2014": 248, "2019": 242, "2024": 255}

    an = json.loads((FE_DATA / "analytics.json").read_text())
    assert all("random_seed" in m for m in an["spatial"]["morans_i"])
    assert len(an["spatial"]["morans_i"]) == 6


def test_source_registry_and_coverage_metadata_are_consistent(conn):
    sources_path = Path("data/exports/csv/Sources.csv")
    coverage_path = FE_DATA / "coverage.json"
    meta_path = FE_DATA / "meta.json"

    with sources_path.open(encoding="utf-8", newline="") as handle:
        exported_sources = list(csv.DictReader(handle))

    registry_rows = conn.execute(
        "SELECT source_id, source_name, source_url, retrieved_on, verification_status FROM sources"
    ).fetchall()
    assert len(registry_rows) >= 10
    assert len({row[0] for row in registry_rows}) == len(registry_rows)

    registry_by_pair = {(row[1], row[2]) for row in registry_rows}
    for source_id, source_name, source_url, retrieved_on, status in registry_rows:
        assert source_name.strip()
        assert urlparse(source_url).scheme == "https"
        assert urlparse(source_url).netloc
        date.fromisoformat(retrieved_on)
        assert status.strip().lower() in {"verified", "partially verified", "pending verification"}

    assert len(exported_sources) == len(registry_rows)
    assert {(row["source_name"], row["source_url"]) for row in exported_sources} == registry_by_pair

    coverage = json.loads(coverage_path.read_text(encoding="utf-8"))
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    assert date.fromisoformat(coverage["as_of_date"])
    assert date.fromisoformat(meta["as_of_date"])
    assert coverage["as_of_date"] == meta["as_of_date"]
    meta_retrieved_on = date.fromisoformat(meta["retrieved_on"])
    as_of_date = date.fromisoformat(coverage["as_of_date"])
    source_retrieval_dates = [date.fromisoformat(row[3]) for row in registry_rows]
    assert meta_retrieved_on <= as_of_date
    assert max(source_retrieval_dates) <= as_of_date
    assert meta_retrieved_on == max(source_retrieval_dates)

    existing_tables = {
        row[0]
        for row in conn.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
    }
    for table_name, expected_count in coverage["table_counts"].items():
        assert table_name in existing_tables, f"Coverage references unknown table: {table_name}"
        actual_count = conn.execute(f'SELECT COUNT(*) FROM "{table_name}"').fetchone()[0]
        assert actual_count == expected_count, (
            f"Stale coverage count for {table_name}: report={expected_count}, database={actual_count}"
        )


def test_election_result_sources_resolve_to_registry(conn):
    registry = {
        (row[0], row[1])
        for row in conn.execute("SELECT source_name, source_url FROM sources").fetchall()
    }
    observed = conn.execute(
        "SELECT DISTINCT source_name, source_url FROM election_results_ac"
    ).fetchall()
    unresolved = [pair for pair in observed if pair not in registry]
    assert not unresolved, f"Election results cite unregistered sources: {unresolved[:10]}"



def test_candidate_rows_reconcile_with_election_result_counts(conn):
    """Every result row must have exactly the candidate rows reported for its contest."""
    mismatches = conn.execute(
        """WITH candidate_counts AS (
               SELECT election_year, election_month, election_type, ac_key, COUNT(*) AS candidate_count
               FROM candidates
               GROUP BY election_year, election_month, election_type, ac_key
           )
           SELECT r.election_year, r.election_month, r.election_type, r.ac_key,
                  r.n_candidates, COALESCE(c.candidate_count, 0) AS candidate_count
           FROM election_results_ac AS r
           LEFT JOIN candidate_counts AS c
             ON c.election_year = r.election_year
            AND c.election_month IS r.election_month
            AND c.election_type = r.election_type
            AND c.ac_key = r.ac_key
           WHERE r.n_candidates IS NULL
              OR r.n_candidates != COALESCE(c.candidate_count, 0)"""
    ).fetchall()
    assert not mismatches, f"Result/candidate count mismatches: {mismatches[:10]}"

    orphan_groups = conn.execute(
        """WITH candidate_groups AS (
               SELECT election_year, election_month, election_type, ac_key, COUNT(*) AS candidate_count
               FROM candidates
               GROUP BY election_year, election_month, election_type, ac_key
           )
           SELECT c.election_year, c.election_month, c.election_type, c.ac_key, c.candidate_count
           FROM candidate_groups AS c
           LEFT JOIN election_results_ac AS r
             ON r.election_year = c.election_year
            AND r.election_month IS c.election_month
            AND r.election_type = c.election_type
            AND r.ac_key = c.ac_key
           WHERE r.result_id IS NULL"""
    ).fetchall()
    assert not orphan_groups, f"Candidate contests without result summaries: {orphan_groups[:10]}"


def test_result_winners_reconcile_with_candidate_rows(conn):
    """The summarized winner must exist in the candidate-level contest with matching votes and party."""
    result_columns = {row[1] for row in conn.execute("PRAGMA table_info(election_results_ac)")}
    vote_match = (
        "AND (r.contest_status = 'Unopposed' OR c.votes = r.winner_votes)"
        if "contest_status" in result_columns
        else "AND c.votes = r.winner_votes"
    )
    missing_winners = conn.execute(
        f"""SELECT r.election_year, r.election_month, r.election_type, r.ac_key,
                   r.winner_name, r.winner_party, r.winner_votes
            FROM election_results_ac AS r
            WHERE NOT EXISTS (
                SELECT 1
                FROM candidates AS c
                WHERE c.election_year = r.election_year
                  AND c.election_month IS r.election_month
                  AND c.election_type = r.election_type
                  AND c.ac_key = r.ac_key
                  AND UPPER(TRIM(c.candidate_name)) = UPPER(TRIM(r.winner_name))
                  AND c.party_code = r.winner_party
                  {vote_match}
            )"""
    ).fetchall()
    assert not missing_winners, f"Result winners not found in candidate rows: {missing_winners[:10]}"


def test_candidate_rows_have_no_exact_duplicate_contest_entries(conn):
    duplicates = conn.execute(
        """SELECT election_year, election_month, election_type, ac_key,
                  UPPER(TRIM(candidate_name)) AS normalized_name, party_code, votes, COUNT(*) AS cnt
           FROM candidates
           GROUP BY election_year, election_month, election_type, ac_key,
                    UPPER(TRIM(candidate_name)), party_code, votes
           HAVING COUNT(*) > 1"""
    ).fetchall()
    assert not duplicates, f"Duplicate candidate entries: {duplicates[:10]}"


def test_safe_int_distinguishes_missing_votes_from_zero():
    """Missing source values must remain NULL; a reported zero must remain zero."""
    assert _safe_int(None) is None
    assert _safe_int(float("nan")) is None
    assert _safe_int(0) == 0
    assert _safe_int("0") == 0


def test_unopposed_contests_are_explicitly_source_backed():
    """Only individually verified contests are classified as unopposed."""
    expected = {
        (1964, "pre-1967_055", "By-election"): "politicianrecord.com/election/bye-la-maharashtra-ambegaon-1964/",
        (1967, "1967-1972_249", "General"): "eci.gov.in/statistical-reports/",
        (1968, "1967-1972_110", "By-election"): "politicianrecord.com/election/bye-la-maharashtra-melghat-1968/",
        (1980, "1978-2004_153", "General"): "elections.in/maharashtra/assembly-constituencies/1980-election-results.html",
        (2018, "2009+_285", "By-election"): "ceoelection.maharashtra.gov.in/Downloads/PDF/21_B_285-Palus_Kadegaon_AC.pdf",
    }
    assert set(UNOPPOSED_CONTESTS) == set(expected)
    for key, source_marker in expected.items():
        assert source_marker in UNOPPOSED_CONTESTS[key]


def test_1972_sex_gap_is_null_not_zero():
    """TCPD 1972 codes all 1,196 rows as 'M'; exported women counts must be NULL, not 0."""
    parties = json.loads((Path("frontend/public/data/parties.json")).read_text(encoding="utf-8"))
    row_1972 = next(r for r in parties["yearly_summary"] if r["year"] == 1972)
    assert row_1972["women_contested"] is None
    assert row_1972["women_won"] is None


def test_reelection_multi_cycle_model_excludes_2004_2009():
    """Pooled incumbency survival model must cover 7 comparable transitions and exclude 2004->2009."""
    analytics = json.loads((Path("frontend/public/data/analytics.json")).read_text(encoding="utf-8"))
    multi = analytics["reelection_model"]["multi_cycle"]
    pairs = [(c["from_year"], c["to_year"]) for c in multi["cycles"]]
    assert (2004, 2009) not in pairs
    assert len(pairs) == 7
    assert multi["pooled_temporal"]["n_total"] == sum(c["n_incumbents"] for c in multi["cycles"])
    assert 0.5 < multi["pooled_temporal"]["test_roc_auc"] < 1.0


def test_five_closed_gap_bundles_valid_and_provenanced():
    """Verify the 4 newly ingested bundles solving 1972 women, 1960–2013 cabinets, 2019→2024 incumbents & pre-2008 shift."""
    w72 = json.loads(Path("frontend/public/data/election_1972_women.json").read_text(encoding="utf-8"))
    assert w72["official_summary_page14"]["women_contesting_candidates"] == 56
    assert w72["identified_women_winners_count"] == len(w72["identified_women_winners"]) >= 23

    hc = json.loads(Path("frontend/public/data/cabinets_historical_1960_2013.json").read_text(encoding="utf-8"))
    assert hc["total_ministries"] == 29
    assert hc["total_portfolio_entries"] >= 900
    assert all(m["cm_name"] != "Not available" for m in hc["ministries"])
    assert all(m["source_url"].startswith("https://") for m in hc["ministries"])

    inc = json.loads(Path("frontend/public/data/incumbency_2019_2024.json").read_text(encoding="utf-8"))
    s = inc["summary"]
    assert s["total_2019_winners"] == 288
    assert s["matched_recontestants"] + s["unmatched_non_recontestants"] == 288
    assert sum(v["n"] for v in s["by_switch_type"].values()) == s["matched_recontestants"]

    sa = json.loads(Path("frontend/public/data/pre2008_shift_audit.json").read_text(encoding="utf-8"))
    assert sa["raw_source_preserved"] is True
    assert sa["comparison"][2]["iou_vs_2011_districts"] > sa["comparison"][0]["iou_vs_2011_districts"]
