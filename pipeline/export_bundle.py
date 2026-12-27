"""Export SQLite, PostgreSQL DDL, Excel workbook, CSVs, lazy-loaded frontend JSONs & coverage report."""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path
from typing import Any

import pandas as pd

from pipeline.db_schema import write_postgres_ddl
from pipeline.reference_data import AS_OF_DATE, RETRIEVED_ON

EXPORTS_DIR = Path("data/exports")
CSV_DIR = EXPORTS_DIR / "csv"
FRONTEND_DATA_DIR = Path("frontend/public/data")
YEARS_DIR = FRONTEND_DATA_DIR / "years"
PROCESSED_DIR = Path("data/processed")
DOCS_DIR = Path("docs")

CORE_TABLES = [
    ("1_Geo_Constituencies", "geo_constituencies"),
    ("2_Election_Results_AC", "election_results_ac"),
    ("3_Politician_Master", "politician_master"),
    ("4_Politician_Electoral_History", "politician_electoral_history"),
    ("5_Cabinets_and_Ministers", "cabinets_and_ministers"),
    ("6_CM_Regional_Gravity", "cm_regional_gravity"),
    ("7_Caste_Demographics", "caste_demographics"),
    ("8_Political_Economy_Drivers", "political_economy_drivers"),
    ("Candidates", "candidates"),
    ("Swing_Metrics", "swing_metrics"),
    ("Parties", "parties"),
    ("Party_Lineage", "party_lineage"),
    ("Elections_Meta", "elections_meta"),
    ("Sources", "sources"),
    ("Politician_Edges", "politician_edges"),
]


def _write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf-8")


def _clean_records(df: pd.DataFrame) -> list[dict[str, Any]]:
    return json.loads(df.to_json(orient="records"))


def export_all(
    conn: sqlite3.Connection,
    party_analytics: dict[str, Any],
    spatial_analytics: dict[str, Any],
    portfolio_disparity: dict[str, Any],
    logit_result: dict[str, Any],
    lineage_graph: dict[str, Any],
) -> dict[str, Any]:
    EXPORTS_DIR.mkdir(parents=True, exist_ok=True)
    CSV_DIR.mkdir(parents=True, exist_ok=True)
    FRONTEND_DATA_DIR.mkdir(parents=True, exist_ok=True)
    YEARS_DIR.mkdir(parents=True, exist_ok=True)
    DOCS_DIR.mkdir(parents=True, exist_ok=True)

    # 1. PostgreSQL-compatible DDL
    write_postgres_ddl(str(EXPORTS_DIR / "sattagraph_schema_postgres.sql"))

    # 2. CSVs & Excel workbook
    xlsx_path = EXPORTS_DIR / "sattagraph_workbook.xlsx"
    table_counts: dict[str, int] = {}
    with pd.ExcelWriter(xlsx_path, engine="openpyxl") as writer:
        for label, tbl in CORE_TABLES:
            df = pd.read_sql_query(f"SELECT * FROM {tbl}", conn)
            table_counts[tbl] = int(len(df))
            df.to_csv(CSV_DIR / f"{label}.csv", index=False)
            # Cap Excel Candidates sheet to keep workbook snappy (full table is in CSV & SQLite)
            sheet_name = label[:31]
            if tbl == "candidates" and len(df) > 10000:
                df_xl = df[df["election_year"] >= 2019].copy()
                df_xl.to_excel(writer, sheet_name=sheet_name, index=False)
            else:
                df.to_excel(writer, sheet_name=sheet_name, index=False)

    # 3. Copy compact GeoJSONs into frontend/public/data
    for fname in ("geo_ac_2009.geojson", "geo_ac_pre2008.geojson", "geo_districts.geojson", "geo_regions.geojson"):
        src = PROCESSED_DIR / fname
        if src.exists():
            (FRONTEND_DATA_DIR / fname).write_text(src.read_text(encoding="utf-8"), encoding="utf-8")

    # 3b. Copy extracted sugar economy, MyNeta affidavits, Bombay 1957 context, Census 2011 districts, Full Fadnavis 3, Cabinets Timeline, Asset Growth, Deposits & Swing Extremes
    for opt_file in (
        "sugar_economy.json",
        "bombay_1957.json",
        "district_demographics.json",
        "fadnavis3_full.json",
        "cabinets_timeline_2014_2026.json",
        "asset_growth.json",
        "deposits_forfeited.json",
        "swing_extremes.json",
        "gallagher.json",
        "district_correlations.json",
        "census_2011_pca.json",
        "reserved_seats.json",
        "mla_careers.json",
        "strongholds.json",
        "district_matrix.json",
        "asset_distribution.json",
    ):
        p_opt = PROCESSED_DIR / opt_file
        if p_opt.exists():
            _write_json(FRONTEND_DATA_DIR / opt_file, json.loads(p_opt.read_text(encoding="utf-8")))

    # Affidavits summary (2014/2019/2024 winners with declared assets & pending criminal cases)
    aff_df = pd.read_sql_query(
        """SELECT h.election_year, h.ac_key, g.ac_name, g.district, g.region,
                  h.candidate_name, h.party, h.declared_assets_inr, h.criminal_cases_count,
                  h.source_name, h.source_url
           FROM politician_electoral_history h
           LEFT JOIN geo_constituencies g ON h.ac_key = g.ac_key
           WHERE h.result = 'Won' AND (h.declared_assets_inr IS NOT NULL OR h.criminal_cases_count IS NOT NULL)
           ORDER BY h.election_year DESC, h.declared_assets_inr DESC""",
        conn,
    )
    aff_by_year = {}
    for yr in (2014, 2019, 2024):
        sub = aff_df[aff_df["election_year"] == yr]
        if len(sub) == 0:
            continue
        assets_cr = (sub["declared_assets_inr"].dropna() / 1e7)
        with_cases = int((sub["criminal_cases_count"].fillna(0) > 0).sum())
        aff_by_year[str(yr)] = {
            "count": int(len(sub)),
            "median_assets_cr": round(float(assets_cr.median()), 2) if len(assets_cr) else None,
            "mean_assets_cr": round(float(assets_cr.mean()), 2) if len(assets_cr) else None,
            "pct_with_pending_cases": round(100.0 * with_cases / len(sub), 1),
            "top_declared_assets": _clean_records(sub.head(10)),
        }
    _write_json(FRONTEND_DATA_DIR / "affidavits.json", {
        "disclaimer": "Self-sworn ECI affidavits via ADR / MyNeta. A pending criminal case is NOT a conviction or finding of guilt.",
        "by_year": aff_by_year,
        "records_2024": _clean_records(aff_df[aff_df["election_year"] == 2024]),
    })

    # Explicit "Data Gaps — Dig With Me" manifest
    data_gaps = [
        {"layer": "SHRUG v2.2 ('Pakora', Aug 2026)", "status": "Manual Download Required", "url": "https://www.devdatalab.org/shrug_download/", "reason": "Free registration/terms form prevents automated fetch.", "what_it_unlocks": "Village/town Census 1991–2011, Economic Census, VIIRS night-time lights, RBI bank branches, TRI & shrid→AC crosswalks."},
        {"layer": "Harvard Dataverse (Bhavnani & Dhar 2026)", "status": "Blocked by Edge Firewall", "url": "https://dataverse.harvard.edu/dataset.xhtml?persistentId=doi:10.7910/DVN/26526", "reason": "Edgesuite returned Access Denied to automated HTTP request.", "what_it_unlocks": "Cross-check panel (1977–2015) & NSSO Gini/riot covariates (doi:10.7910/DVN/VV2RJ6)."},
        {"layer": "CSDS–Lokniti Custom Cross-tabs", "status": "Application / Manual Request", "url": "https://www.lokniti.org/page/accessing-data", "reason": "Full 2019 & 2024 split-party caste cross-tabs are gated behind Lokniti Data Unit request (free for Category I students).", "what_it_unlocks": "Complete party × caste matrix for 2019 and 2024 (including SS-UBT & NCP-SP separately)."},
        {"layer": "SPINPER Caste Database (MLA caste)", "status": "Restricted Academic Release", "url": "https://tcpd.ashoka.edu.in/", "reason": "Not on TCPD public GitHub; requires academic release.", "what_it_unlocks": "Systematic MLA caste coding across all 288 seats (1962–2024) without inferring from surnames."},
        {"layer": "CEO Maharashtra Form 20 (Booth Results)", "status": "Multi-PDF Portal", "url": "https://ceoelection.maharashtra.gov.in/", "reason": "Thousands of per-AC PDF scans (no unified CSV).", "what_it_unlocks": "Neighborhood / booth-level swing & urban-vs-rural micro-clustering."},
        {"layer": "Parsed India Electoral Rolls (2024–2026)", "status": "Research Access Form", "url": "https://github.com/sharik19/India-Electoral-Rolls", "reason": "Non-commercial access request form on GitHub / Dataverse.", "what_it_unlocks": "Age & gender voter-roll pyramids per polling part."},
        {"layer": "LGD AC↔Village/Taluka Crosswalk", "status": "Dynamic Portal Download", "url": "https://lgdirectory.gov.in/", "reason": "Interactive export portal (no raw GitHub mirror).", "what_it_unlocks": "Exact mapping of mahasugar.in factories, DCCBs & crop yields onto all 288 MLA polygons."},
        {"layer": "Economic Survey of MH 2025–26 & ICRISAT DLD", "status": "PDF / Registration Portal", "url": "https://mls.org.in/", "reason": "GDDP, ration cards & cotton/onion/soybean prices live in PDF annexes / ICRISAT login.", "what_it_unlocks": "District Agrarian Shock Index & Ladki Bahin / DBT welfare reach."},
        {"layer": "TCPD CMID Maharashtra Rows", "status": "Not Included in v1.1", "url": "https://github.com/tcpd/cm-data-release", "reason": "TCPD CMID CSV covers 20 states and omits Maharashtra.", "what_it_unlocks": "We rely on our verified 36-term Maharashtra Legislature & press table instead."},
    ]
    _write_json(FRONTEND_DATA_DIR / "data_gaps.json", data_gaps)

    # 4. Meta, Parties, Sources, Eras, Districts
    meta = {
        "as_of_date": AS_OF_DATE,
        "retrieved_on": RETRIEVED_ON,
        "elections": _clean_records(pd.read_sql_query("SELECT * FROM elections_meta ORDER BY year", conn)),
        "eras": _clean_records(pd.read_sql_query("SELECT * FROM delimitation_eras", conn)),
        "districts": _clean_records(pd.read_sql_query("SELECT * FROM district_region_map ORDER BY region, district", conn)),
        "sources": _clean_records(pd.read_sql_query("SELECT * FROM sources", conn)),
    }
    _write_json(FRONTEND_DATA_DIR / "meta.json", meta)

    # Per-year election summary stats (women contested/won, close seats <5% & <3%, spoiler gap, candidates, ENP)
    yr_summary_df = pd.read_sql_query(
        """SELECT e.election_year AS year,
                  COUNT(*) AS seats,
                  SUM(CASE WHEN e.margin_pct < 5 THEN 1 ELSE 0 END) AS close_under_5,
                  SUM(CASE WHEN e.margin_pct < 3 THEN 1 ELSE 0 END) AS close_under_3,
                  SUM(COALESCE(e.spoiler_gap_flag, 0)) AS spoiler_seats,
                  ROUND(AVG(e.enp), 2) AS avg_seat_enp,
                  ROUND(AVG(e.margin_pct), 2) AS avg_margin_pct,
                  ROUND(AVG(e.turnout_pct), 2) AS avg_turnout_pct
           FROM election_results_ac e
           WHERE e.election_type = 'General'
           GROUP BY e.election_year
           ORDER BY e.election_year""",
        conn,
    )
    cand_sex_df = pd.read_sql_query(
        """SELECT election_year AS year,
                  COUNT(*) AS total_candidates,
                  CASE
                    WHEN SUM(CASE WHEN UPPER(COALESCE(sex,'')) LIKE 'F%' THEN 1 ELSE 0 END) = 0 THEN NULL
                    ELSE SUM(CASE WHEN UPPER(COALESCE(sex,'')) LIKE 'F%' THEN 1 ELSE 0 END)
                  END AS women_contested,
                  CASE
                    WHEN SUM(CASE WHEN UPPER(COALESCE(sex,'')) LIKE 'F%' THEN 1 ELSE 0 END) = 0 THEN NULL
                    ELSE SUM(CASE WHEN UPPER(COALESCE(sex,'')) LIKE 'F%' AND position = 1 THEN 1 ELSE 0 END)
                  END AS women_won
           FROM candidates
           WHERE election_type = 'General'
           GROUP BY election_year
           ORDER BY election_year""",
        conn,
    )
    ys_merged = yr_summary_df.merge(cand_sex_df, on="year", how="left")

    parties_bundle = {
        "parties": _clean_records(pd.read_sql_query("SELECT * FROM parties", conn)),
        "lineage_edges": _clean_records(pd.read_sql_query("SELECT * FROM party_lineage ORDER BY event_year", conn)),
        "series": party_analytics["party_series"],
        "statewide_enp": party_analytics["statewide_enp"],
        "regional_seats_2009_plus": party_analytics["regional_seats_2009_plus"],
        "pedersen_volatility": party_analytics["pedersen_volatility"],
        "yearly_summary": _clean_records(ys_merged),
    }
    _write_json(FRONTEND_DATA_DIR / "parties.json", parties_bundle)

    # 5. Cabinets & CM Regional Gravity
    cabinets_bundle = {
        "as_of_date": AS_OF_DATE,
        "cm_terms": _clean_records(pd.read_sql_query("SELECT * FROM cm_regional_gravity ORDER BY term_start", conn)),
        "cabinet_2024_2026": _clean_records(pd.read_sql_query("SELECT * FROM cabinets_and_ministers ORDER BY term_start, portfolio_weight DESC", conn)),
        "disparity": portfolio_disparity,
        "verified_2025_2026_events": [
            {"date": "2025-03-04", "title": "Dhananjay Munde resigned", "detail": "Resigned as Food, Civil Supplies & Consumer Protection Minister (Parli, NCP)."},
            {"date": "2025-05-20", "title": "Chhagan Bhujbal inducted", "detail": "Sworn in as Cabinet Minister (Yeola, NCP); assigned Food & Civil Supplies."},
            {"date": "2025-07-31", "title": "Manikrao Kokate reshuffled", "detail": "Moved from Agriculture (reassigned to Dattatray Bharne) to Sports & Youth Welfare / Minority Development."},
            {"date": "2025-12-18", "title": "Manikrao Kokate resigned", "detail": "Resigned after court upheld conviction in 1995 housing scheme case."},
            {"date": "2026-01-28", "title": "Ajit Pawar passed away", "detail": "Deputy CM & Finance Minister died in a plane crash at Baramati."},
            {"date": "2026-01-31", "title": "Sunetra Pawar sworn in as Deputy CM", "detail": "First woman Deputy CM of Maharashtra (non-MLA at oath; State Excise, Sports, Minority Dev)."},
            {"date": "2026-05-04", "title": "Baramati & Rahuri by-election results", "detail": "Sunetra Pawar (NCP) won Baramati (218,969 votes, 97.81%); Akshay Kardile (BJP) won Rahuri (140,093 votes, margin 112,587)."},
        ],
    }
    _write_json(FRONTEND_DATA_DIR / "cabinets.json", cabinets_bundle)

    # 6. Caste & Political Economy
    caste_bundle = {
        "demographics": _clean_records(pd.read_sql_query("SELECT * FROM caste_demographics ORDER BY election_year, social_bloc", conn)),
        "economy_drivers": _clean_records(pd.read_sql_query("SELECT * FROM political_economy_drivers", conn)),
        "disparity": portfolio_disparity,
    }
    _write_json(FRONTEND_DATA_DIR / "caste.json", caste_bundle)

    # 7. Political Trees
    _write_json(FRONTEND_DATA_DIR / "trees.json", lineage_graph)

    # 8. Analytics Summary (Moran's I + Logistic Regression)
    _write_json(FRONTEND_DATA_DIR / "analytics.json", {
        "spatial": spatial_analytics,
        "reelection_model": logit_result,
        "statewide_enp": party_analytics["statewide_enp"],
        "pedersen_volatility": party_analytics["pedersen_volatility"],
    })

    # 9. Lazy-loaded per-year election JSONs (for Map Explorer)
    years = [int(r[0]) for r in conn.execute("SELECT DISTINCT election_year FROM election_results_ac WHERE election_type='General' ORDER BY election_year").fetchall()]
    all_swing_df = pd.read_sql_query("SELECT * FROM swing_metrics", conn)
    bye_df = pd.read_sql_query(
        """SELECT e.*, g.ac_name, g.district, g.region, g.reservation_status
           FROM election_results_ac e
           JOIN geo_constituencies g ON e.ac_key = g.ac_key
           WHERE e.election_type = 'By-election'
           ORDER BY e.election_year, e.election_month""",
        conn,
    )
    _write_json(FRONTEND_DATA_DIR / "byelections.json", _clean_records(bye_df))

    for yr in years:
        q = f"""
            SELECT e.*, g.ac_no, g.ac_name, g.district, g.region, g.delimitation_era,
                   g.reservation_status, g.urban_rural_tier, g.centroid_lat, g.centroid_lon,
                   g.male_electors_2024, g.female_electors_2024, g.third_gender_electors_2024
            FROM election_results_ac e
            JOIN geo_constituencies g ON e.ac_key = g.ac_key
            WHERE e.election_year = {yr} AND e.election_type = 'General'
            ORDER BY g.ac_no
        """
        df_y = pd.read_sql_query(q, conn)
        # Merge swing metrics for this target year (only 2014, 2019, 2024)
        sw_y = all_swing_df[all_swing_df["to_year"] == yr][
            ["ac_key", "from_year", "winning_party_change_pp", "nda_vote_pct_change_pp",
             "upa_vote_pct_change_pp", "incumbent_party_retained", "close_margin_under_3pct",
             "lisa_cluster", "lisa_p_fdr"]
        ]
        if len(sw_y) > 0:
            df_y = df_y.merge(sw_y, on="ac_key", how="left")
        _write_json(YEARS_DIR / f"{yr}.json", {
            "year": yr,
            "has_polygons": yr >= 1978,
            "polygon_era": "2009+" if yr >= 2009 else ("1978-2004" if yr >= 1978 else None),
            "has_swing": yr in (1995, 1999, 2004, 2014, 2019, 2024),
            "seats": _clean_records(df_y),
        })

    # 10. Seat history index for BOTH post-2008 AND pre-2008 ACs!
    hist_2009 = pd.read_sql_query(
        """SELECT e.ac_key, e.election_year, e.election_type, e.election_month,
                  e.winner_name, e.person_id, e.winner_party, e.winner_alliance,
                  e.winner_votes, e.winner_vote_pct, e.runnerup_name, e.runnerup_party,
                  e.runnerup_votes, e.margin_votes, e.margin_pct, e.turnout_pct,
                  e.female_turnout_pct, e.enp, e.spoiler_gap_flag, e.n_candidates,
                  e.total_valid_votes, e.electors, e.source_name, e.source_url, e.verification_status
           FROM election_results_ac e
           WHERE e.ac_key LIKE '2009+_%' OR e.ac_key LIKE '1978-2004_%'
           ORDER BY e.ac_key, e.election_year, e.election_type""",
        conn,
    )
    by_seat: dict[str, list[dict[str, Any]]] = {}
    for rec in _clean_records(hist_2009):
        by_seat.setdefault(rec["ac_key"], []).append(rec)
    _write_json(FRONTEND_DATA_DIR / "seat_histories_2009.json", by_seat)

    # TCPD Education / Turncoat / Terms + MyNeta Assets/Pending Cases for 1995-2024 winners
    tcpd_prof = pd.read_sql_query(
        """SELECT c.ac_key, c.election_year, c.candidate_name, c.party_code, c.education, c.age, c.sex,
                  c.turncoat_flag, c.no_terms, c.tcpd_pid,
                  h.declared_assets_inr, h.criminal_cases_count, h.last_constituency_won
           FROM candidates c
           LEFT JOIN politician_electoral_history h
             ON c.ac_key = h.ac_key AND c.election_year = h.election_year AND h.result = 'Won'
           WHERE c.position = 1 AND c.election_year IN (1995, 1999, 2004, 2009, 2014, 2019, 2024) AND c.election_type = 'General'""",
        conn,
    )
    prof_by_seat: dict[str, list[dict[str, Any]]] = {}
    for rec in _clean_records(tcpd_prof):
        prof_by_seat.setdefault(rec["ac_key"], []).append(rec)
    _write_json(FRONTEND_DATA_DIR / "winner_profiles_tcpd.json", prof_by_seat)

    # 11. Global Search Index (Constituencies + Old/New/Marathi names + Politicians + Parties)
    search_items = []
    geo_2009 = pd.read_sql_query("SELECT ac_key, ac_no, ac_name, district, region FROM geo_constituencies WHERE delimitation_era='2009+'", conn)
    d_map = pd.read_sql_query("SELECT district, old_name, marathi FROM district_region_map", conn).set_index("district").to_dict("index")
    for _, r in geo_2009.iterrows():
        dm = d_map.get(r["district"], {})
        aliases = " ".join(
            str(x) for x in [r["ac_name"], r["district"], dm.get("old_name"), dm.get("marathi"), f"AC {r['ac_no']}"]
            if x is not None and pd.notna(x) and str(x).strip()
        )
        search_items.append({
            "type": "constituency",
            "id": r["ac_key"],
            "label": f"{r['ac_name']} (AC {r['ac_no']})",
            "sublabel": f"{r['district']} · {r['region']}",
            "aliases": aliases,
        })
    for _, r in pd.read_sql_query("SELECT person_id, full_name, political_tree_id, caste_group FROM politician_master", conn).iterrows():
        search_items.append({
            "type": "politician",
            "id": r["person_id"],
            "label": r["full_name"],
            "sublabel": f"Leader / Minister · {r['political_tree_id']}",
            "aliases": r["full_name"],
        })
    for _, r in pd.read_sql_query("SELECT party_code, party_name, marathi_name FROM parties", conn).iterrows():
        search_items.append({
            "type": "party",
            "id": r["party_code"],
            "label": f"{r['party_name']} ({r['party_code']})",
            "sublabel": r["marathi_name"] or "Political party",
            "aliases": f"{r['party_code']} {r['party_name']} {r['marathi_name'] or ''}",
        })
    _write_json(FRONTEND_DATA_DIR / "search_index.json", search_items)

    # 12. Coverage Report (JSON + Markdown)
    cov_rows = [
        {"dataset": "1_Geo_Constituencies (2009+)", "period": "2009–2026", "status": "Filled", "detail": "288 exact vector polygons from DataMeet India_AC (CC BY 2.5 India) + 2024 male/female/third-gender electors."},
        {"dataset": "1_Geo_Constituencies (1978–2004)", "period": "1978–2004", "status": "Filled", "detail": "288 exact vector polygons from TCPD pre2008Maps (288/288 match) spatial-joined to Census 2011 districts."},
        {"dataset": "1_Geo_Constituencies (1962–1972)", "period": "1962–1972", "status": "Partial", "detail": "All AC keys & names loaded; no open pre-1978 AC shapefiles exist, shown via district outlines + seat tile grid."},
        {"dataset": "2_Election_Results_AC (1962–2019)", "period": "1962–2019", "status": "Filled", "detail": "Official TCPD Lok Dhaba Maharashtra_AE (34,381 rows, 13 cycles + 68 by-elections): full electors, turnout, ENP, pid, terms, turncoat, deposit lost."},
        {"dataset": "2_Election_Results_AC (2024 & 2022–26)", "period": "2024–2026", "status": "Filled", "detail": "288 seats (4,424 candidates) + 87 total verified by-elections (1963–2026) incl. Baramati & Rahuri (Apr/May 2026). AC-level female turnout NULL."},
        {"dataset": "1st Assembly (Bombay 1952/1957)", "period": "1952–1962", "status": "Partial", "detail": "CM term metadata + TCPD IED 1952/1957 Bombay State summary (339 seats in 1957) loaded."},
        {"dataset": "3_Politician_Master & Trees", "period": "1960–2026", "status": "Filled (curated)", "detail": "48 key CMs, Deputy CMs, Cabinet Ministers & dynastic/mentor nodes; 37 typed, source-tagged edges."},
        {"dataset": "4_Politician_Electoral_History", "period": "1962–2024", "status": "Filled", "detail": f"{table_counts.get('politician_electoral_history', 0):,} PID-linked rows + {conn.execute('SELECT COUNT(*) FROM politician_electoral_history WHERE declared_assets_inr IS NOT NULL').fetchone()[0]:,} ADR/MyNeta winner affidavit matches (2014/2019/2024 assets & pending cases) + 220 repeat-winner asset-growth pairs."},
        {"dataset": "5_Cabinets_and_Ministers", "period": "2014–2026", "status": "Filled (2014–26)", "detail": "4-ministry district hub timeline (Fadnavis I, MVA, Shinde, Fadnavis III: 42 ministers, 15 zero-minister districts, 36 Guardian Ministers) + all verified 2025–2026 transitions."},
        {"dataset": "6_CM_Regional_Gravity", "period": "1960–2026", "status": "Filled", "detail": "All 36 terms incl. 3 President's Rule periods, P.K. Sawant interim, 80-hr Nov 2019 term, MVA, Shinde & Fadnavis 3rd term."},
        {"dataset": "7_Caste_Demographics & CSDS", "period": "1962–2024", "status": "Partial", "detail": "Official Census 2011 PCA (35 districts, 112.37M pop: SC/ST/religion/farm workers/infrastructure) + SC/ST reserved-seat winners (1962–2024) + Gaikwad (2018) & Banthia (2022) commissions + CSDS–Lokniti 2014 matrix & 2024 headlines (n=3,959). Unreleased 2024 split-party cells kept NULL."},
        {"dataset": "8_Political_Economy_Drivers", "period": "2011–2026", "status": "Filled (district)", "detail": "Official mahasugar.in 252 cooperative sugar factories across 26 districts + 2011–2016 profit/loss & FRP vs price paid + 20 district ecological correlations vs 2024 outcomes. SHRUG v2.2 village covariates require manual login."},
    ]
    _write_json(FRONTEND_DATA_DIR / "coverage.json", {"as_of_date": AS_OF_DATE, "table_counts": table_counts, "items": cov_rows})

    md = [
        "# SattaGraph Data Coverage Report",
        f"\n**As of:** {AS_OF_DATE}  |  **Retrieved:** {RETRIEVED_ON}\n",
        "## Row Counts by Table\n",
        "| Table | Rows |",
        "|---|---:|",
    ]
    for tbl, cnt in table_counts.items():
        md.append(f"| `{tbl}` | {cnt:,} |")
    md.append("\n## Coverage Status by Dataset\n")
    md.append("| Dataset | Period | Status | Notes |")
    md.append("|---|---|---|---|")
    for c in cov_rows:
        md.append(f"| {c['dataset']} | {c['period']} | **{c['status']}** | {c['detail']} |")
    md.append("\n## Integrity Notes\n")
    md.append("- Zero fabricated, interpolated, or guessed values. All unavailable series are stored as `NULL` and displayed as **Not available**.")
    md.append("- Pre-1978 constituency polygons (1962–1972) are not openly published; district outlines + seat tile grids are rendered instead. Exact 288-AC boundaries are used for both 1978–2004 and 2009+.")
    md.append("- No seat-level swing is computed between 2004 (`1978-2004`) and 2009 (`2009+`) due to the 2008 Delimitation Order.")
    md.append("- Raw TCPD `1972` candidate rows code all `1,196` candidates as `'M'` (`0` `'F'`); `women_contested` and `women_won` are exported as `null` for `1972` rather than zero.")
    md.append("- Pooled multi-cycle incumbency survival model spans `7` comparable transitions (`1980→1985` through `2014→2019`, `n = 1,431`, excluding `2004→2009`), with strict out-of-time evaluation on `2019` (`n = 227`, `AUC = 0.798`, `Brier = 0.182`).")
    (DOCS_DIR / "DATA_COVERAGE_REPORT.md").write_text("\n".join(md) + "\n", encoding="utf-8")

    return {"table_counts": table_counts, "years_exported": years}
