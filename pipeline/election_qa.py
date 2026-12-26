"""Read-only QA checks for anomalous election vote values.

The audit preserves source values. It does not infer that a negative value is a
missing-value sentinel, nor does it rewrite candidate or result records.
"""

from __future__ import annotations

import sqlite3
from typing import Any


def build_election_vote_qa(conn: sqlite3.Connection) -> dict[str, Any]:
    """Return candidate vote and result-order anomalies with source provenance."""
    conn.row_factory = sqlite3.Row

    negative_candidates = [
        dict(row)
        for row in conn.execute(
            """SELECT election_year, election_type, ac_key, candidate_name,
                      party_code, position, votes, source_name, source_url,
                      retrieved_on, verification_status
               FROM candidates
               WHERE votes < 0
               ORDER BY election_year, election_type, ac_key, position"""
        ).fetchall()
    ]

    # The checked-in export may predate the contest_status migration. Treat
    # legacy databases as having no explicit unopposed classifications rather
    # than failing the entire read-only audit.
    result_columns = {
        row["name"] for row in conn.execute("PRAGMA table_info(election_results_ac)")
    }
    contest_filter = "AND contest_status IS NULL" if "contest_status" in result_columns else ""

    winner_below_runner_up = [
        dict(row)
        for row in conn.execute(
            f"""SELECT election_year, election_type, ac_key, winner_name,
                       winner_party, winner_votes, runnerup_name, runnerup_party,
                       runnerup_votes, source_name, source_url, retrieved_on,
                       verification_status
                FROM election_results_ac
                WHERE winner_votes IS NOT NULL
                  AND runnerup_votes IS NOT NULL
                  AND winner_votes < runnerup_votes
                  {contest_filter}
                ORDER BY election_year, election_type, ac_key"""
        ).fetchall()
    ]

    zero_vote_candidates = conn.execute(
        "SELECT COUNT(*) FROM candidates WHERE votes = 0"
    ).fetchone()[0]

    return {
        "audit_version": "1.0.0",
        "policy": (
            "Source values are preserved. Negative vote counts are flagged as "
            "out-of-domain values for review; this audit does not assign them "
            "a missing-value meaning or coerce them. Zero remains a valid "
            "numeric value and is reported separately. Legacy databases without "
            "contest_status cannot exclude explicitly classified unopposed "
            "contests from the winner-order check."
        ),
        "negative_candidate_vote_count": len(negative_candidates),
        "negative_candidate_votes": negative_candidates,
        "winner_below_runner_up_count": len(winner_below_runner_up),
        "winner_below_runner_up": winner_below_runner_up,
        "zero_vote_candidate_count": int(zero_vote_candidates),
    }
