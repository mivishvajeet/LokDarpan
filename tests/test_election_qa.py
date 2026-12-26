"""Regression tests for read-only election vote anomaly diagnostics."""

from __future__ import annotations

import sqlite3
import sys
from pathlib import Path

# Keep pipeline imports reliable when pytest collects this module first.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from pipeline.election_qa import build_election_vote_qa

DB_PATH = Path("data/exports/sattagraph.sqlite")


def test_negative_candidate_votes_are_reported_without_coercion():
    assert DB_PATH.exists(), "Run the election pipeline before QA tests."
    conn = sqlite3.connect(DB_PATH)
    try:
        report = build_election_vote_qa(conn)
    finally:
        conn.close()

    assert report["audit_version"] == "1.0.0"
    assert report["negative_candidate_vote_count"] == 2
    assert all(row["votes"] < 0 for row in report["negative_candidate_votes"])
    assert all(row["votes"] == -1 for row in report["negative_candidate_votes"])
    # The checked-in export has no rows with both values present and winner < runner-up.
    assert report["winner_below_runner_up_count"] == 0
    assert report["winner_below_runner_up"] == []
    assert "does not assign them a missing-value meaning" in report["policy"]


def test_zero_votes_remain_distinct_from_negative_values():
    assert DB_PATH.exists(), "Run the election pipeline before QA tests."
    conn = sqlite3.connect(DB_PATH)
    try:
        report = build_election_vote_qa(conn)
    finally:
        conn.close()

    assert report["zero_vote_candidate_count"] == 7
    assert all(row["votes"] != 0 for row in report["negative_candidate_votes"])
