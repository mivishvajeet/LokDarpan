"""Ingest all 14 Maharashtra Assembly elections (1962-2024) + 74 by-elections + ADR/MyNeta affidavits."""

from __future__ import annotations

import json
import math
import sqlite3
from pathlib import Path
from typing import Any

import pandas as pd

from pipeline.extract_external import norm_ac_key_name
from pipeline.reference_data import (
    CABINET_2024_2026,
    CASTE_DEMOGRAPHICS,
    CM_TERMS,
    DELIMITATION_ERAS,
    DISTRICT_REGION_MAP,
    ELECTIONS_META,
    PARTIES,
    PARTY_LINEAGE_EDGES,
    PARTY_NORMALIZE,
    POLITICAL_ECONOMY_DRIVERS,
    POLITICIAN_EDGES,
    POLITICIANS,
    RETRIEVED_ON,
    SOURCES,
    party_alliance_for_year,
)

RAW_DIR = Path("data/raw")
PROCESSED_DIR = Path("data/processed")


def _norm_party(raw: Any) -> str:
    if raw is None or (isinstance(raw, float) and math.isnan(raw)):
        return "OTH"
    s = str(raw).strip()
    if s in PARTY_NORMALIZE:
        return PARTY_NORMALIZE[s]
    su = s.upper()
    if su in PARTY_NORMALIZE:
        return PARTY_NORMALIZE[su]
    if "UDDHAV" in su or "SHSUBT" in su or "SS(UBT)" in su:
        return "SS-UBT"
    if "SHARAD" in su or "NCPSP" in su:
        return "NCP-SP"
    if su in ("INC(I)", "INCI", "CONGRESS"):
        return "INC"
    if su in ("INDEPENDENT", "IND"):
        return "IND"
    return "OTH"


def _era_for_year(year: int) -> str:
    if year <= 1966:
        return "pre-1967"
    if year <= 1972:
        return "1967-1972"
    if year <= 2004:
        return "1978-2004"
    return "2009+"


def _safe_int(v: Any) -> int | None:
    if v is None or pd.isna(v):
        return None
    try:
        return int(round(float(v)))
    except (ValueError, TypeError):
        return None


UNOPPOSED_CONTESTS: dict[tuple[int, str, str], str] = {
    (1964, "pre-1967_055", "By-election"): "https://www.politicianrecord.com/election/bye-la-maharashtra-ambegaon-1964/",
    (1967, "1967-1972_249", "General"): "https://www.eci.gov.in/statistical-reports/",
    (1968, "1967-1972_110", "By-election"): "https://www.politicianrecord.com/election/bye-la-maharashtra-melghat-1968/",
    (1980, "1978-2004_153", "General"): "https://www.elections.in/maharashtra/assembly-constituencies/1980-election-results.html",
    (2018, "2009+_285", "By-election"): "https://ceoelection.maharashtra.gov.in/Downloads/PDF/21_B_285-Palus_Kadegaon_AC.pdf",
}


def _safe_float(v: Any) -> float | None:
    if v is None or pd.isna(v):
        return None
    try:
        val = float(v)
        return None if math.isnan(val) or math.isinf(val) else val
    except (ValueError, TypeError):
        return None


def _clean_str(v: Any) -> str | None:
    if v is None or pd.isna(v):
        return None
    s = str(v).strip()
    return s if s and s.lower() not in ("nan", "none", "null") else None


def _compute_enp(vote_list: list[int], total_valid: int) -> float | None:
    if not total_valid or total_valid <= 0:
        return None
    s2 = sum((v / total_valid) ** 2 for v in vote_list if v and v > 0)
    if s2 <= 0:
        return None
    return round(1.0 / s2, 3)


def seed_reference_tables(conn: sqlite3.Connection) -> dict[str, dict[str, Any]]:
    src_map = {s["source_id"]: s for s in SOURCES}
    conn.executemany(
        """INSERT OR REPLACE INTO sources
           (source_id, source_name, source_url, category, citation, licence_note, retrieved_on, verification_status)
           VALUES (:source_id, :source_name, :source_url, :category, :citation, :licence_note, :retrieved_on, :verification_status)""",
        SOURCES,
    )
    conn.executemany(
        """INSERT OR REPLACE INTO delimitation_eras
           (era_id, label, house_size, elections, has_ac_polygons, notes)
           VALUES (:era_id, :label, :house_size, :elections, :has_ac_polygons, :notes)""",
        DELIMITATION_ERAS,
    )
    conn.executemany(
        """INSERT OR REPLACE INTO parties
           (party_code, party_name, marathi_name, short_label, color_hex, symbol_glyph, founded_year, parent_party, notes)
           VALUES (:party_code, :party_name, :marathi_name, :short_label, :color_hex, :symbol_glyph, :founded_year, :parent_party, :notes)""",
        PARTIES,
    )
    conn.execute("DELETE FROM party_lineage")
    conn.executemany(
        """INSERT INTO party_lineage (from_party, to_party, event_year, event_type, summary, source_id)
           VALUES (:from_party, :to_party, :event_year, :event_type, :summary, :source_id)""",
        PARTY_LINEAGE_EDGES,
    )
    conn.executemany(
        """INSERT OR REPLACE INTO district_region_map (raw_key, district, old_name, marathi, region, tier_hint)
           VALUES (:raw_key, :district, :old_name, :marathi, :region, :tier_hint)""",
        DISTRICT_REGION_MAP,
    )
    for em in ELECTIONS_META:
        s = src_map[em["source_id"]]
        conn.execute(
            """INSERT OR REPLACE INTO elections_meta
               (year, assembly_no, era, house_size, statewide_turnout_pct, total_electors,
                ruling_alliance, pre_poll_note, cm_post_election, cm_home_region, coalition_seats,
                source_name, source_url, retrieved_on, verification_status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                em["year"], em["assembly_no"], em["era"], em["house_size"],
                em["statewide_turnout_pct"], em["total_electors"], em["ruling_alliance"],
                em["pre_poll_note"], em["cm_post_election"], em["cm_home_region"], em["coalition_seats"],
                s["source_name"], s["source_url"], RETRIEVED_ON, s["verification_status"],
            ),
        )
    for p in POLITICIANS:
        s = src_map[p["source_id"]]
        conn.execute(
            """INSERT OR REPLACE INTO politician_master
               (person_id, full_name, caste_group, sub_caste, gender, birth_year, education,
                political_tree_id, mentor_parent_id, kinship_tag, career_party_trajectory, grassroots_origin,
                source_name, source_url, retrieved_on, verification_status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                p["person_id"], p["full_name"], p["caste_group"], p["sub_caste"], p["gender"],
                p["birth_year"], p["education"], p["political_tree_id"], p["mentor_parent_id"],
                p["kinship_tag"], p["career_party_trajectory"], p["grassroots_origin"],
                s["source_name"], s["source_url"], RETRIEVED_ON, s["verification_status"],
            ),
        )
    conn.execute("DELETE FROM politician_edges")
    for e in POLITICIAN_EDGES:
        s = src_map[e["source_id"]]
        conn.execute(
            """INSERT INTO politician_edges
               (from_id, to_id, edge_type, label, event_year, source_name, source_url, retrieved_on, verification_status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (e["from_id"], e["to_id"], e["edge_type"], e["label"], e["year"], s["source_name"], s["source_url"], RETRIEVED_ON, s["verification_status"]),
        )
    conn.execute("DELETE FROM cabinets_and_ministers")
    for c in CABINET_2024_2026:
        s = src_map[c["source_id"]]
        conn.execute(
            """INSERT INTO cabinets_and_ministers
               (govt_id, election_year, term_start, term_end, person_id, minister_name, party,
                minister_rank, portfolios_held, portfolio_weight, sum_portfolio_weight,
                home_ac_key, home_ac_name, home_district, home_region, is_mlc,
                caste_group, sub_caste, change_note, source_name, source_url, retrieved_on, verification_status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                c["govt_id"], c["election_year"], c["term_start"], c["term_end"], c["person_id"],
                c["name"], c["party"], c["rank"], c["portfolios"], c["portfolio_weight"],
                c["sum_weight"], c["home_ac_key"], c["home_ac_name"], c["home_district"],
                c["home_region"], c["is_mlc"], c["caste_group"], c["sub_caste"], c["change_note"],
                s["source_name"], s["source_url"], RETRIEVED_ON, s["verification_status"],
            ),
        )
    conn.execute("DELETE FROM cm_regional_gravity")
    for cm in CM_TERMS:
        s = src_map[cm["source_id"]]
        conn.execute(
            """INSERT INTO cm_regional_gravity
               (cm_term_id, govt_id, election_year, cm_name, person_id, party, term_start, term_end,
                tenure_days, term_type, home_ac_key, home_district, home_region, caste_group,
                coalition_seats, cm_home_region_seats, regional_kingmaker_contribution_pct,
                pre_poll_alliance, governing_coalition, source_name, source_url, retrieved_on, verification_status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                cm["cm_term_id"], cm["govt_id"], cm["election_year"], cm["cm_name"], cm["person_id"],
                cm["party"], cm["term_start"], cm["term_end"], cm["tenure_days"], cm["term_type"],
                cm["home_ac_key"], cm["home_district"], cm["home_region"], cm["caste_group"],
                cm["coalition_seats"], cm["cm_home_region_seats"], None,
                cm["pre_poll_alliance"], cm["governing_coalition"],
                s["source_name"], s["source_url"], RETRIEVED_ON, s["verification_status"],
            ),
        )
    conn.execute("DELETE FROM caste_demographics")
    for d in CASTE_DEMOGRAPHICS:
        s = src_map[d["source_id"]]
        conn.execute(
            """INSERT INTO caste_demographics
               (election_year, social_bloc, sub_group, est_population_pct, population_count,
                mla_count, mla_share_pct, representation_index, sample_size,
                csds_inc_vote_pct, csds_ncp_vote_pct, csds_bjp_vote_pct, csds_shs_vote_pct,
                csds_thirdfront_vote_pct, data_type_flag, note,
                source_name, source_url, retrieved_on, verification_status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                d["election_year"], d["social_bloc"], d["sub_group"], d["est_population_pct"],
                d["population_count"], None, None, None, d["sample_size"],
                d["csds_inc_pct"], d["csds_ncp_pct"], d["csds_bjp_pct"], d["csds_shs_pct"],
                d["csds_other_pct"], d["data_type_flag"], d["note"],
                s["source_name"], s["source_url"], RETRIEVED_ON, s["verification_status"],
            ),
        )
    conn.execute("DELETE FROM political_economy_drivers")
    for dr in POLITICAL_ECONOMY_DRIVERS:
        s = src_map[dr["source_id"]]
        conn.execute(
            """INSERT INTO political_economy_drivers
               (election_year, region, ac_key, cooperative_control_index, agrarian_shock_index,
                dbt_welfare_reach_pct, key_catalyst_note, source_name, source_url, retrieved_on, verification_status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                dr["election_year"], dr["region"], dr["ac_key"], dr["cooperative_control_index"],
                dr["agrarian_shock_index"], dr["dbt_welfare_reach_pct"], dr["key_catalyst_note"],
                s["source_name"], s["source_url"], RETRIEVED_ON, s["verification_status"],
            ),
        )
    conn.commit()
    return src_map


def ingest_all_elections(
    conn: sqlite3.Connection,
    ac_meta_by_no: dict[int, dict[str, Any]],
    pre_meta_by_no: dict[int, dict[str, Any]],
    src_map: dict[str, dict[str, Any]],
) -> None:
    """Ingest TCPD 1962-2019 (full electors/turnout/pid/byelections), ECI 2024, 2022-2026 byelections & MyNeta affidavits."""
    for tbl in ("politician_electoral_history", "election_results_ac", "candidates", "geo_constituencies"):
        conn.execute(f"DELETE FROM {tbl}")

    # Load MyNeta winners lookup: (year, normalized_ac_name) -> affidavit row
    myneta_lookup: dict[tuple[int, str], dict[str, Any]] = {}
    mn_path = PROCESSED_DIR / "myneta_winners.json"
    if mn_path.exists():
        mn_raw = json.loads(mn_path.read_text(encoding="utf-8"))
        for yr_s, rows in mn_raw.items():
            for row in rows:
                myneta_lookup[(int(yr_s), row["constituency_norm"])] = row

    # Load 2024 gender electors lookup
    electors_2024: dict[int, dict[str, int]] = {}
    el_path = RAW_DIR / "avkad_mh_2024_electors.csv"
    if el_path.exists():
        el_df = pd.read_csv(el_path)
        for _, r in el_df.iterrows():
            ac_no = _safe_int(r.get("Ac No"))
            if ac_no and 1 <= ac_no <= 288:
                electors_2024[ac_no] = {
                    "male": _safe_int(r.get("Male Electors")) or 0,
                    "female": _safe_int(r.get("Female Electors")) or 0,
                    "third": _safe_int(r.get("Third Gender Electors")) or 0,
                }

    # Insert 2009+ Geo constituencies
    s_map = src_map["DATAMEET_MAPS"]
    s_pre_map = src_map["TCPD_PRE2008_MAPS"]
    seen_ac_keys: set[str] = set()
    ac_norm_to_key_2009: dict[str, str] = {}
    for ac_no in sorted(ac_meta_by_no.keys()):
        m = ac_meta_by_no[ac_no]
        el = electors_2024.get(ac_no, {})
        ac_norm_to_key_2009[norm_ac_key_name(m["ac_name"])] = m["ac_key"]
        conn.execute(
            """INSERT INTO geo_constituencies
               (ac_key, delimitation_era, ac_no, ac_name, district, region, urban_rural_tier,
                reservation_status, centroid_lat, centroid_lon, geojson_join_key,
                male_electors_2024, female_electors_2024, third_gender_electors_2024,
                source_name, source_url, retrieved_on, verification_status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                m["ac_key"], "2009+", ac_no, m["ac_name"], m["district"], m["region"], m["tier"],
                m["reservation"], m["lat"], m["lon"], m["ac_key"],
                el.get("male"), el.get("female"), el.get("third"),
                s_map["source_name"], s_map["source_url"], RETRIEVED_ON, s_map["verification_status"],
            ),
        )
        seen_ac_keys.add(m["ac_key"])

    # Insert pre-2008 Geo constituencies (1978-2004 exact polygons from TCPD pre2008Maps!)
    for ac_no in sorted(pre_meta_by_no.keys()):
        m = pre_meta_by_no[ac_no]
        conn.execute(
            """INSERT INTO geo_constituencies
               (ac_key, delimitation_era, ac_no, ac_name, district, region, urban_rural_tier,
                reservation_status, centroid_lat, centroid_lon, geojson_join_key,
                male_electors_2024, female_electors_2024, third_gender_electors_2024,
                source_name, source_url, retrieved_on, verification_status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                m["ac_key"], "1978-2004", ac_no, m["ac_name"], m["district"], m["region"], None,
                m["reservation"], m["lat"], m["lon"], m["ac_key"],
                None, None, None,
                s_pre_map["source_name"], s_pre_map["source_url"], RETRIEVED_ON, s_pre_map["verification_status"],
            ),
        )
        seen_ac_keys.add(m["ac_key"])

    def ensure_ac(ac_key: str, era: str, ac_no: int, ac_name: str, res_status: str | None, src: dict[str, Any]) -> None:
        if ac_key in seen_ac_keys:
            return
        conn.execute(
            """INSERT INTO geo_constituencies
               (ac_key, delimitation_era, ac_no, ac_name, district, region, urban_rural_tier,
                reservation_status, centroid_lat, centroid_lon, geojson_join_key,
                male_electors_2024, female_electors_2024, third_gender_electors_2024,
                source_name, source_url, retrieved_on, verification_status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                ac_key, era, ac_no, ac_name, None, None, None,
                res_status or "GEN", None, None, None,
                None, None, None,
                src["source_name"], src["source_url"], RETRIEVED_ON, src["verification_status"],
            ),
        )
        seen_ac_keys.add(ac_key)

    cand_rows: list[tuple] = []
    res_rows: list[tuple] = []
    hist_rows: list[tuple] = []
    myneta_matched = 0

    def process_group(
        year: int,
        month: int | None,
        etype: str,
        ac_key: str,
        ac_name_for_match: str,
        group: list[dict[str, Any]],
        src: dict[str, Any],
        valid_votes_override: int | None = None,
        electors_override: int | None = None,
        turnout_override: float | None = None,
    ) -> None:
        nonlocal myneta_matched
        contest_source_url = UNOPPOSED_CONTESTS.get((year, ac_key, etype))
        is_unopposed = contest_source_url is not None
        group.sort(key=lambda r: (-(r["votes"] or 0), r["position"] or 999))
        total_valid = valid_votes_override if (valid_votes_override and valid_votes_override > 0) else sum(r["votes"] or 0 for r in group)
        if total_valid <= 0:
            total_valid = None

        enp = _compute_enp([r["votes"] or 0 for r in group], total_valid or 0)
        winner = group[0] if group else None
        runner = group[1] if len(group) > 1 and not is_unopposed else None
        third = group[2] if len(group) > 2 and not is_unopposed else None
        if is_unopposed:
            total_valid = None
            enp = None

        mn_row = None
        if etype == "General" and year in (2014, 2019, 2024):
            mn_row = myneta_lookup.get((year, norm_ac_key_name(ac_name_for_match)))
            if mn_row:
                myneta_matched += 1

        for idx, r in enumerate(group, start=1):
            vs = None if is_unopposed else (round(100.0 * r["votes"] / total_valid, 2) if (r["votes"] is not None and total_valid) else r.get("vote_share_pct"))
            pos = r["position"] if r["position"] is not None else idx
            edu = r["education"] or (mn_row["education"] if (idx == 1 and mn_row) else None)
            cand_rows.append((
                year, month, etype, ac_key, pos, r["name"], r["raw_party"], r["party_code"],
                r["sex"], r["age"], r["votes"], total_valid, vs,
                r["tcpd_pid"], edu, r["turncoat"], r["incumbent"], r["no_terms"],
                src["source_name"], src["source_url"], RETRIEVED_ON, src["verification_status"],
            ))
            # Save history for TCPD-linked top-2 OR 2024 winners with MyNeta affidavit
            if (r["tcpd_pid"] and idx <= 2) or (idx == 1 and mn_row):
                assets_inr = mn_row["declared_assets_inr"] if (idx == 1 and mn_row) else None
                crim = mn_row["pending_criminal_cases"] if (idx == 1 and mn_row) else None
                pid_val = r["tcpd_pid"] or f"AC_{ac_key}_{year}"
                src_hist = src_map["ADR_MYNETA"] if (idx == 1 and mn_row) else src
                hist_rows.append((
                    pid_val, r["name"], year, "MLA", ac_key, r["party_code"],
                    "Won" if pos == 1 else "Lost", vs,
                    year if pos == 1 else r.get("last_poll"),
                    r.get("last_const"),
                    r["no_terms"], None, r["turncoat"],
                    assets_inr, None, crim, None,
                    src_hist["source_name"], src_hist["source_url"], RETRIEVED_ON, src_hist["verification_status"],
                ))

        if winner:
            w_votes = None if is_unopposed else winner["votes"]
            r_votes = runner["votes"] if runner else None
            t_votes = third["votes"] if third else None
            margin_v = (w_votes - r_votes) if (w_votes is not None and r_votes is not None) else None
            margin_p = round(100.0 * margin_v / total_valid, 2) if (margin_v is not None and total_valid) else None
            w_pct = None if is_unopposed else (round(100.0 * w_votes / total_valid, 2) if (w_votes is not None and total_valid) else winner.get("vote_share_pct"))
            spoiler = None if is_unopposed else (1 if (t_votes is not None and margin_v is not None and t_votes > margin_v) else 0)
            turnout = None if is_unopposed else turnout_override
            if not is_unopposed and turnout is None and total_valid and electors_override and electors_override > 0:
                turnout = round(100.0 * total_valid / electors_override, 2)

            res_rows.append((
                year, month, etype, ac_key, "Unopposed" if is_unopposed else None, contest_source_url,
                winner["name"], winner["tcpd_pid"],
                winner["party_code"], winner["raw_party"],
                party_alliance_for_year(winner["party_code"], year),
                w_votes, w_pct,
                runner["name"] if runner else None,
                runner["party_code"] if runner else None,
                r_votes, t_votes, margin_v, margin_p, total_valid, electors_override,
                len(group), turnout, None, enp, spoiler,
                src["source_name"], src["source_url"], RETRIEVED_ON, src["verification_status"],
            ))

    # --- A. OFFICIAL TCPD Lok Dhaba Maharashtra_AE (1962-2019 + 68 historical by-elections!) ---
    s_tcpd = src_map["TCPD_LOKDHABA"]
    ae_tcpd = pd.read_csv(RAW_DIR / "TCPD_Maharashtra_AE.csv.gz", low_memory=False)
    for (yr, poll_no, ac_no), g in ae_tcpd.groupby(["Year", "Poll_No", "Constituency_No"], sort=True):
        yr, poll_no, ac_no = int(yr), int(poll_no), int(ac_no)
        etype = "General" if poll_no == 0 else "By-election"
        era = _era_for_year(yr)
        ac_key = f"{era}_{ac_no:03d}"
        first = g.iloc[0]
        raw_ac_name = _clean_str(first.get("Constituency_Name")) or f"AC {ac_no}"
        res_status = _clean_str(first.get("Constituency_Type")) or "GEN"
        if era in ("pre-1967", "1967-1972"):
            ensure_ac(ac_key, era, ac_no, raw_ac_name.title(), res_status, s_tcpd)
        elif ac_key not in seen_ac_keys:
            ensure_ac(ac_key, era, ac_no, raw_ac_name.title(), res_status, s_tcpd)

        valid_v = _safe_int(first.get("Valid_Votes"))
        electors = _safe_int(first.get("Electors"))
        turnout = _safe_float(first.get("Turnout_Percentage"))
        month = _safe_int(first.get("month"))
        match_name = ac_meta_by_no[ac_no]["ac_name"] if (era == "2009+" and ac_no in ac_meta_by_no) else raw_ac_name

        group = []
        for _, r in g.iterrows():
            rp = _clean_str(r.get("Party")) or "IND"
            group.append({
                "position": _safe_int(r.get("Position")),
                "name": (_clean_str(r.get("Candidate")) or "Unknown").title(),
                "raw_party": rp,
                "party_code": _norm_party(rp),
                "sex": _clean_str(r.get("Sex")),
                "age": _safe_int(r.get("Age")),
                "votes": _safe_int(r.get("Votes")),
                "vote_share_pct": _safe_float(r.get("Vote_Share_Percentage")),
                "tcpd_pid": _clean_str(r.get("pid")),
                "education": _clean_str(r.get("MyNeta_education")),
                "turncoat": _safe_int(r.get("Turncoat")) if pd.notna(r.get("Turncoat")) else None,
                "incumbent": _safe_int(r.get("Incumbent")) if pd.notna(r.get("Incumbent")) else None,
                "no_terms": _safe_int(r.get("No_Terms")),
                "last_poll": _safe_int(r.get("last_poll")),
                "last_const": _clean_str(r.get("Last_Constituency_Name")),
            })
        process_group(yr, month, etype, ac_key, match_name, group, s_tcpd, valid_v, electors, turnout)

    # --- B. ECI 2024 General Election ---
    s_24 = src_map["INROLLS_ECI_2024"]
    ae24 = pd.read_csv(RAW_DIR / "AE_2023_2026.csv.gz", low_memory=False)
    mh24 = ae24[ae24["State_Name"].astype(str).str.upper().str.contains("MAHARASHTRA", na=False)].copy()
    for ac_no, g in mh24.groupby("Constituency_No", sort=True):
        ac_no = int(ac_no)
        ac_key = f"2009+_{ac_no:03d}"
        first = g.iloc[0]
        match_name = ac_meta_by_no[ac_no]["ac_name"] if ac_no in ac_meta_by_no else str(first.get("Constituency_Name"))
        group = []
        for _, r in g.iterrows():
            rp = _clean_str(r.get("Party")) or "IND"
            group.append({
                "position": _safe_int(r.get("Position")),
                "name": (_clean_str(r.get("Candidate")) or "Unknown").title(),
                "raw_party": rp,
                "party_code": _norm_party(rp),
                "sex": _clean_str(r.get("Sex")),
                "age": _safe_int(r.get("Age")),
                "votes": _safe_int(r.get("Votes")),
                "vote_share_pct": _safe_float(r.get("Vote_Share_Percentage")),
                "tcpd_pid": None,
                "education": None,
                "turncoat": None,
                "incumbent": None,
                "no_terms": None,
                "last_poll": None,
                "last_const": None,
            })
        process_group(
            2024, _safe_int(first.get("month")), "General", ac_key, match_name, group, s_24,
            _safe_int(first.get("Valid_Votes")), _safe_int(first.get("Electors")), _safe_float(first.get("Turnout_Percentage")),
        )

    # --- C. 2022-2026 By-elections (incl. Baramati & Rahuri 2026) ---
    by_df = pd.read_csv(RAW_DIR / "AE_byelections_2022_2026.csv.gz", low_memory=False)
    mh_by = by_df[by_df["State_Name"].astype(str).str.upper().str.contains("MAHARASHTRA", na=False)].copy()
    for (yr, month, ac_no), g in mh_by.groupby(["Year", "month", "Constituency_No"], sort=True):
        yr, month, ac_no = int(yr), int(month), int(ac_no)
        ac_key = f"2009+_{ac_no:03d}"
        first = g.iloc[0]
        match_name = ac_meta_by_no[ac_no]["ac_name"] if ac_no in ac_meta_by_no else str(first.get("Constituency_Name"))
        group = []
        for _, r in g.iterrows():
            rp = _clean_str(r.get("Party")) or "IND"
            group.append({
                "position": _safe_int(r.get("Position")),
                "name": (_clean_str(r.get("Candidate")) or "Unknown").title(),
                "raw_party": rp,
                "party_code": _norm_party(rp),
                "sex": _clean_str(r.get("Sex")),
                "age": _safe_int(r.get("Age")),
                "votes": _safe_int(r.get("Votes")),
                "vote_share_pct": _safe_float(r.get("Vote_Share_Percentage")),
                "tcpd_pid": None,
                "education": None,
                "turncoat": None,
                "incumbent": None,
                "no_terms": None,
                "last_poll": None,
                "last_const": None,
            })
        process_group(
            yr, month, "By-election", ac_key, match_name, group, s_24,
            _safe_int(first.get("Valid_Votes")), _safe_int(first.get("Electors")), _safe_float(first.get("Turnout_Percentage")),
        )

    conn.executemany(
        """INSERT INTO candidates
           (election_year, election_month, election_type, ac_key, position, candidate_name,
            raw_party, party_code, sex, age, votes, valid_votes, vote_share_pct,
            tcpd_pid, education, turncoat_flag, incumbent_flag, no_terms,
            source_name, source_url, retrieved_on, verification_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        cand_rows,
    )
    conn.executemany(
        """INSERT INTO election_results_ac
           (election_year, election_month, election_type, ac_key, contest_status, contest_status_source_url, winner_name, person_id,
            winner_party, winner_raw_party, winner_alliance, winner_votes, winner_vote_pct,
            runnerup_name, runnerup_party, runnerup_votes, third_votes, margin_votes, margin_pct,
            total_valid_votes, electors, n_candidates, turnout_pct, female_turnout_pct,
            enp, spoiler_gap_flag, source_name, source_url, retrieved_on, verification_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        res_rows,
    )
    conn.executemany(
        """INSERT INTO politician_electoral_history
           (person_id, candidate_name, election_year, house, ac_key, party, result, vote_share_pct,
            last_election_won_year, last_constituency_won, consecutive_wins, career_win_rate,
            turncoat_12mo_flag, declared_assets_inr, asset_growth_pct, criminal_cases_count,
            criminal_convictions_count, source_name, source_url, retrieved_on, verification_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        hist_rows,
    )
    conn.commit()
    print(f"Ingested: {len(cand_rows):,} candidates | {len(res_rows):,} AC results | {len(hist_rows):,} history rows | {myneta_matched} MyNeta winner matches")
