"""District-level structural correlations (Census 2011 + mahasugar.in vs 2024 outcomes)
plus documented ecological inference (pyei) interface awaiting SHRUG v2.2 + Form 20.

All correlations are ecological (district-level associations, NOT individual voter behavior).
"""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path
from typing import Any

import pandas as pd
from scipy import stats

PROCESSED_DIR = Path("data/processed")


def compute_district_correlations(conn: sqlite3.Connection) -> dict[str, Any]:
    demo_p = PROCESSED_DIR / "district_demographics.json"
    sugar_p = PROCESSED_DIR / "sugar_economy.json"
    if not demo_p.exists():
        return {"status": "missing_demographics", "rows": []}

    demo = pd.DataFrame(json.loads(demo_p.read_text(encoding="utf-8")))
    sugar = json.loads(sugar_p.read_text(encoding="utf-8")) if sugar_p.exists() else {"by_district": []}
    sg_df = pd.DataFrame(sugar.get("by_district", []))

    res24 = pd.read_sql_query(
        """SELECT g.district,
                  COUNT(*) AS seats,
                  SUM(CASE WHEN e.winner_party IN ('BJP','SHS','NCP') THEN 1 ELSE 0 END) AS mahayuti_seats,
                  AVG(e.turnout_pct) AS avg_turnout_pct,
                  AVG(e.margin_pct) AS avg_margin_pct,
                  AVG(e.enp) AS avg_enp
           FROM election_results_ac e
           JOIN geo_constituencies g ON e.ac_key = g.ac_key
           WHERE e.election_year = 2024 AND e.election_type = 'General'
           GROUP BY g.district""",
        conn,
    )
    pca_p = PROCESSED_DIR / "census_2011_pca.json"
    pca_df = (
        pd.DataFrame(json.loads(pca_p.read_text(encoding="utf-8")).get("districts", []))
        if pca_p.exists()
        else pd.DataFrame()
    )

    df = res24.merge(demo[["district", "literacy_pct", "urban_pct", "sex_ratio", "density_per_km2"]], on="district", how="left")
    if len(pca_df):
        df = df.merge(
            pca_df[["district", "sc_pct", "st_pct", "muslim_pct", "buddhist_pct", "farm_worker_pct_workers", "lpg_png_hh_pct"]],
            on="district",
            how="left",
        )
    if len(sg_df):
        df = df.merge(sg_df[["district", "factories"]], on="district", how="left")
    else:
        df["factories"] = 0
    df["factories"] = df["factories"].fillna(0)
    df["mahayuti_seat_share_pct"] = (df["mahayuti_seats"] / df["seats"]) * 100.0

    predictors = [
        ("urban_pct", "Census 2011 Urban Share (%)"),
        ("literacy_pct", "Census 2011 Literacy (%)"),
        ("sex_ratio", "Census 2011 Sex Ratio"),
        ("lpg_png_hh_pct", "Census 2011 LPG/PNG Households (%)"),
        ("farm_worker_pct_workers", "Census 2011 Farm Workers (%)"),
        ("sc_pct", "Census 2011 SC Share (%)"),
        ("st_pct", "Census 2011 ST Share (%)"),
        ("muslim_pct", "Census 2011 Muslim Share (%)"),
        ("buddhist_pct", "Census 2011 Buddhist Share (%)"),
        ("factories", "Registered Sugar Mills (mahasugar.in)"),
    ]
    corrs = []
    for xcol, xlabel in predictors:
        if xcol not in df.columns:
            continue
        for ycol, ylabel in [
            ("avg_turnout_pct", "2024 Turnout (%)"),
            ("mahayuti_seat_share_pct", "2024 Mahayuti Seat Share (%)"),
        ]:
            sub = df[[xcol, ycol]].dropna()
            if len(sub) < 10:
                continue
            r, p = stats.pearsonr(sub[xcol], sub[ycol])
            corrs.append({
                "x_label": xlabel,
                "y_label": ylabel,
                "n_districts": int(len(sub)),
                "pearson_r": round(float(r), 3),
                "p_value": round(float(p), 4),
            })

    payload = {
        "level": "District (ecological, n=35 Census 2011 / DataMeet districts; Palghar grouped within Thane)",
        "disclaimer": "Ecological district-level Pearson correlations describe aggregate associations, NOT individual voter behavior or causal effects.",
        "pyei_status": "Ready for integration once AC-level SC/ST Census shares (SHRUG v2.2) and booth-level Form 20 CSVs are placed in data/raw/.",
        "correlations": corrs,
    }
    (PROCESSED_DIR / "district_correlations.json").write_text(
        json.dumps(payload, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf-8"
    )
    return payload
