"""Automated data integrity tests for the State Governance Intelligence pipeline."""
from __future__ import annotations

import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = ROOT / "data" / "exports" / "sattagraph.sqlite"
JSON_PATH = ROOT / "frontend" / "public" / "data" / "governance_intelligence.json"


def test_governance_bundle_exists_and_matches_sqlite():
    assert JSON_PATH.exists(), "governance_intelligence.json missing"
    bundle = json.loads(JSON_PATH.read_text())
    con = sqlite3.connect(DB_PATH)

    gov_count = con.execute("SELECT COUNT(*) FROM gov_governments").fetchone()[0]
    min_count = con.execute("SELECT COUNT(*) FROM gov_ministers").fetchone()[0]
    appt_count = con.execute("SELECT COUNT(*) FROM gov_appointments").fetchone()[0]
    con.close()

    assert gov_count == len(bundle["governments"]) == 36
    assert bundle["meta"]["total_governments"] == 33
    assert bundle["meta"]["total_presidents_rule"] == 3
    assert min_count == len(bundle["ministers"])
    assert appt_count == bundle["meta"]["total_appointments"]


def test_regional_and_district_sums_consistent():
    bundle = json.loads(JSON_PATH.read_text())
    assert len(bundle["district_metrics"]) == 36
    assert len(bundle["regional_metrics"]) == 5

    # Every Census 2011 district population sums to Maharashtra's 2011 total (112,374,333)
    assert sum(d["population_2011"] for d in bundle["district_metrics"]) == 112_374_333
    assert sum(r["population_2011"] for r in bundle["regional_metrics"]) == 112_374_333
    assert sum(d["seat_count_2009"] for d in bundle["district_metrics"]) == 288

    # Sum of regional verified appointments == total verified appointments
    reg_appts = sum(r["total_appointments"] for r in bundle["regional_metrics"])
    dist_appts = sum(d["total_appointments"] for d in bundle["district_metrics"])
    assert reg_appts == dist_appts == bundle["meta"]["verified_geo_appointments"]


def test_no_fabricated_native_towns_or_noisy_minister_names():
    bundle = json.loads(JSON_PATH.read_text())
    for m in bundle["ministers"]:
        nm = m["canonical_name"]
        assert len(nm) >= 5, f"Too-short minister name: {nm}"
        assert not any(ch in nm for ch in "0123456789/[]()"), f"Noisy chars in name: {nm}"
        assert m["native_town"] is None, f"Unexpected unverified native_town on {nm}"


def test_gadchiroli_and_cm_archive_verified():
    bundle = json.loads(JSON_PATH.read_text())
    gad = next(d for d in bundle["district_metrics"] if d["district"] == "Gadchiroli")
    assert gad["unique_ministers"] >= 2
    assert len(bundle["cm_archive"]) >= 20
    assert bundle["audit"]["date_order_anomalies_fixed"] == 0
