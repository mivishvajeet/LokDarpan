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


def compute_reserved_seats_series(conn: sqlite3.Connection) -> dict[str, Any]:
    """Official winning-party breakdown for SC and ST reserved seats (1962–2024)."""
    rows = pd.read_sql_query(
        """SELECT e.election_year AS year,
                  g.reservation_status AS res,
                  e.winner_party AS party,
                  COUNT(*) AS seats
           FROM election_results_ac e
           JOIN geo_constituencies g ON e.ac_key = g.ac_key
           WHERE e.election_type = 'General'
             AND g.reservation_status IN ('SC', 'ST')
           GROUP BY e.election_year, g.reservation_status, e.winner_party
           ORDER BY e.election_year, g.reservation_status, seats DESC""",
        conn,
    )
    houses = dict(
        conn.execute(
            "SELECT election_year, COUNT(*) FROM election_results_ac WHERE election_type='General' GROUP BY election_year"
        ).fetchall()
    )

    def _bucket(p: str) -> str:
        if p in ("INC", "BJP", "SHS", "NCP", "SS-UBT", "NCP-SP", "PWPI", "JNP"):
            return p
        return "OTH"

    series: dict[str, list[dict[str, Any]]] = {"SC": [], "ST": []}
    for res in ("SC", "ST"):
        sub = rows[rows["res"] == res]
        for yr in sorted(sub["year"].unique()):
            yr_df = sub[sub["year"] == yr]
            counts: dict[str, int] = {}
            for _, r in yr_df.iterrows():
                b = _bucket(str(r["party"]))
                counts[b] = counts.get(b, 0) + int(r["seats"])
            tot = int(yr_df["seats"].sum())
            hsize = int(houses.get(int(yr), 288))
            rec: dict[str, Any] = {
                "year": int(yr),
                "total": tot,
                "house_size": hsize,
                "seat_share_pct": round((tot / hsize) * 100.0, 2),
            }
            for k in ("INC", "BJP", "SHS", "NCP", "SS-UBT", "NCP-SP", "PWPI", "JNP", "OTH"):
                rec[k] = counts.get(k, 0)
            series[res].append(rec)

    payload = {
        "source_name": "TCPD Lok Dhaba (1962–2019) & ECI Reports (2024)",
        "source_url": "https://lokdhaba.ashoka.edu.in/",
        "census_2011_benchmarks": {"SC": 11.81, "ST": 9.35},
        "note": "Official counts of reserved-seat winners only (excludes SC/ST candidates winning General seats). Compare seat share % against Census 2011 PCA state population share.",
        "series": series,
    }
    (PROCESSED_DIR / "reserved_seats.json").write_text(
        json.dumps(payload, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf-8"
    )
    return payload


def compute_strongholds_and_flips(conn: sqlite3.Connection) -> dict[str, Any]:
    """Compute post-delimitation (2009–2024) seat stability: 0-flip strongholds,
    1/2/3-flip battlegrounds, and 4-different-party seats.
    """
    df = pd.read_sql_query(
        """SELECT e.ac_key, g.ac_no, g.ac_name, g.district, g.region,
                  e.election_year, e.winner_party
           FROM election_results_ac e
           JOIN geo_constituencies g ON e.ac_key = g.ac_key
           WHERE e.election_type = 'General'
             AND e.election_year IN (2009, 2014, 2019, 2024)
           ORDER BY e.ac_key, e.election_year""",
        conn,
    )
    piv = df.pivot(
        index=["ac_key", "ac_no", "ac_name", "district", "region"],
        columns="election_year",
        values="winner_party",
    ).reset_index()

    seats = []
    flip_counts = {0: 0, 1: 0, 2: 0, 3: 0}
    unique_counts = {1: 0, 2: 0, 3: 0, 4: 0}
    stronghold_by_party: dict[str, int] = {}

    for _, r in piv.iterrows():
        seq = [str(r[y]) for y in (2009, 2014, 2019, 2024)]
        flips = sum(1 for a, b in zip(seq, seq[1:]) if a != b)
        uniq = len(set(seq))
        flip_counts[flips] += 1
        unique_counts[uniq] += 1
        if flips == 0:
            stronghold_by_party[seq[0]] = stronghold_by_party.get(seq[0], 0) + 1
        seats.append({
            "ac_key": str(r["ac_key"]),
            "ac_no": int(r["ac_no"]),
            "ac_name": str(r["ac_name"]),
            "district": str(r["district"]) if pd.notna(r["district"]) else None,
            "region": str(r["region"]) if pd.notna(r["region"]) else None,
            "p2009": seq[0],
            "p2014": seq[1],
            "p2019": seq[2],
            "p2024": seq[3],
            "flips": flips,
            "unique_parties": uniq,
        })

    payload = {
        "period": "2009–2024 (4 comparable post-delimitation elections)",
        "note": "Exact party labels counted separately (post-split SHS/SS-UBT and NCP/NCP-SP are distinct). No comparison across the 2008 delimitation break.",
        "flip_distribution": [{"flips": k, "seats": v} for k, v in sorted(flip_counts.items())],
        "unique_party_distribution": [{"unique_parties": k, "seats": v} for k, v in sorted(unique_counts.items())],
        "stronghold_by_party": [
            {"party": k, "seats": v} for k, v in sorted(stronghold_by_party.items(), key=lambda kv: -kv[1])
        ],
        "seats": seats,
    }
    (PROCESSED_DIR / "strongholds.json").write_text(
        json.dumps(payload, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf-8"
    )
    return payload


def export_cross_dataset_profiles(conn: sqlite3.Connection) -> dict[str, Any]:
    """Export district-level cross-dataset matrix (35 districts) and multi-year
    declared winner asset distribution bins (2014, 2019, 2024).
    """
    demo_p = PROCESSED_DIR / "district_demographics.json"
    pca_p = PROCESSED_DIR / "census_2011_pca.json"
    sugar_p = PROCESSED_DIR / "sugar_economy.json"

    demo = pd.DataFrame(json.loads(demo_p.read_text(encoding="utf-8"))) if demo_p.exists() else pd.DataFrame()
    pca = pd.DataFrame(json.loads(pca_p.read_text(encoding="utf-8")).get("districts", [])) if pca_p.exists() else pd.DataFrame()
    sugar = pd.DataFrame(json.loads(sugar_p.read_text(encoding="utf-8")).get("by_district", [])) if sugar_p.exists() else pd.DataFrame()

    res24 = pd.read_sql_query(
        """SELECT g.district, g.region,
                  COUNT(*) AS seats,
                  SUM(CASE WHEN e.winner_party IN ('BJP','SHS','NCP') THEN 1 ELSE 0 END) AS mahayuti_seats,
                  AVG(e.turnout_pct) AS avg_turnout_pct,
                  AVG(e.margin_pct) AS avg_margin_pct,
                  AVG(e.enp) AS avg_enp
           FROM election_results_ac e
           JOIN geo_constituencies g ON e.ac_key = g.ac_key
           WHERE e.election_year = 2024 AND e.election_type = 'General'
           GROUP BY g.district, g.region""",
        conn,
    )
    aff24 = pd.read_sql_query(
        """SELECT g.district, h.declared_assets_inr
           FROM politician_electoral_history h
           JOIN geo_constituencies g ON h.ac_key = g.ac_key
           WHERE h.election_year = 2024 AND h.result = 'Won' AND h.declared_assets_inr IS NOT NULL""",
        conn,
    )
    aff_dist = (
        aff24.groupby("district")["declared_assets_inr"]
        .agg(n_affidavits="count", median_assets_inr="median")
        .reset_index()
    )
    aff_dist["median_assets_cr"] = (aff_dist["median_assets_inr"] / 1e7).round(2)

    df = res24.merge(aff_dist[["district", "n_affidavits", "median_assets_cr"]], on="district", how="left")
    if len(demo):
        df = df.merge(demo[["district", "literacy_pct", "urban_pct", "sex_ratio"]], on="district", how="left")
    if len(pca):
        df = df.merge(
            pca[["district", "sc_pct", "st_pct", "muslim_pct", "buddhist_pct", "farm_worker_pct_workers", "lpg_png_hh_pct"]],
            on="district",
            how="left",
        )
    if len(sugar):
        df = df.merge(sugar[["district", "factories", "total_tcd"]], on="district", how="left")
    else:
        df["factories"] = 0
        df["total_tcd"] = 0

    df["factories"] = df["factories"].fillna(0).astype(int)
    df["total_tcd"] = df["total_tcd"].fillna(0).astype(int)
    df["mahayuti_seat_share_pct"] = (df["mahayuti_seats"] / df["seats"] * 100.0).round(2)
    df["avg_turnout_pct"] = df["avg_turnout_pct"].round(2)
    df["avg_margin_pct"] = df["avg_margin_pct"].round(2)
    df["avg_enp"] = df["avg_enp"].round(2)

    records = json.loads(df.sort_values("district").to_json(orient="records"))
    matrix_payload = {
        "level": "District (n=35 Census 2011 / DataMeet districts; Palghar grouped within Thane)",
        "period": "2024 Assembly vs Census 2011 PCA & mahasugar.in",
        "disclaimer": "All relationships are district-level ecological associations — NOT individual voter behaviour or causal effects.",
        "sources": "ECI/TCPD (2024), Census 2011 PCA, ADR/MyNeta (2024), mahasugar.in",
        "districts": records,
    }
    (PROCESSED_DIR / "district_matrix.json").write_text(
        json.dumps(matrix_payload, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf-8"
    )

    # Asset distribution histogram (2014, 2019, 2024 winners)
    all_aff = pd.read_sql_query(
        """SELECT election_year, declared_assets_inr
           FROM politician_electoral_history
           WHERE result = 'Won' AND election_year IN (2014, 2019, 2024) AND declared_assets_inr IS NOT NULL""",
        conn,
    )
    bins = [
        ("<₹1 Cr", 0.0, 1.0),
        ("₹1–5 Cr", 1.0, 5.0),
        ("₹5–10 Cr", 5.0, 10.0),
        ("₹10–25 Cr", 10.0, 25.0),
        ("₹25–50 Cr", 25.0, 50.0),
        ("₹50–100 Cr", 50.0, 100.0),
        (">₹100 Cr", 100.0, 1e9),
    ]
    dist_rows = []
    totals: dict[str, int] = {}
    for yr in (2014, 2019, 2024):
        sub = all_aff[all_aff["election_year"] == yr]["declared_assets_inr"] / 1e7
        totals[str(yr)] = int(len(sub))
    for lbl, lo, hi in bins:
        row: dict[str, Any] = {"bin": lbl}
        for yr in (2014, 2019, 2024):
            sub = all_aff[all_aff["election_year"] == yr]["declared_assets_inr"] / 1e7
            cnt = int(((sub >= lo) & (sub < hi)).sum())
            row[f"n_{yr}"] = cnt
            row[f"pct_{yr}"] = round((cnt / totals[str(yr)]) * 100.0, 1) if totals[str(yr)] else 0.0
        dist_rows.append(row)

    asset_dist_payload = {
        "unit": "Share of matched winning candidates (%)",
        "period": "2014, 2019 & 2024 Assembly Elections",
        "sample_sizes": totals,
        "source": "ADR / MyNeta self-declared affidavits (nominal INR, not inflation-adjusted)",
        "limitation": f"Covers matched winners with non-null assets only (2014: {totals['2014']}, 2019: {totals['2019']}, 2024: {totals['2024']}); excludes losers & unlinked records.",
        "bins": dist_rows,
    }
    (PROCESSED_DIR / "asset_distribution.json").write_text(
        json.dumps(asset_dist_payload, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf-8"
    )
    return {"districts": len(records), "asset_totals": totals}
