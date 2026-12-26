"""SQLite and PostgreSQL-compatible database schema for SattaGraph."""

from __future__ import annotations

SCHEMA_SQL_SQLITE = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS sources (
    source_id TEXT PRIMARY KEY,
    source_name TEXT NOT NULL,
    source_url TEXT NOT NULL,
    category TEXT NOT NULL,
    citation TEXT,
    licence_note TEXT,
    retrieved_on TEXT NOT NULL,
    verification_status TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS delimitation_eras (
    era_id TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    house_size INTEGER NOT NULL,
    elections TEXT NOT NULL,
    has_ac_polygons INTEGER NOT NULL,
    notes TEXT
);

CREATE TABLE IF NOT EXISTS parties (
    party_code TEXT PRIMARY KEY,
    party_name TEXT NOT NULL,
    marathi_name TEXT,
    short_label TEXT NOT NULL,
    color_hex TEXT NOT NULL,
    symbol_glyph TEXT NOT NULL,
    founded_year INTEGER,
    parent_party TEXT,
    notes TEXT
);

CREATE TABLE IF NOT EXISTS party_lineage (
    lineage_id INTEGER PRIMARY KEY AUTOINCREMENT,
    from_party TEXT NOT NULL REFERENCES parties(party_code),
    to_party TEXT NOT NULL REFERENCES parties(party_code),
    event_year INTEGER NOT NULL,
    event_type TEXT NOT NULL,
    summary TEXT,
    source_id TEXT NOT NULL REFERENCES sources(source_id)
);

CREATE TABLE IF NOT EXISTS district_region_map (
    raw_key TEXT PRIMARY KEY,
    district TEXT NOT NULL,
    old_name TEXT,
    marathi TEXT,
    region TEXT NOT NULL,
    tier_hint TEXT
);

CREATE TABLE IF NOT EXISTS elections_meta (
    year INTEGER PRIMARY KEY,
    assembly_no INTEGER NOT NULL,
    era TEXT NOT NULL REFERENCES delimitation_eras(era_id),
    house_size INTEGER NOT NULL,
    statewide_turnout_pct REAL,
    total_electors INTEGER,
    ruling_alliance TEXT,
    pre_poll_note TEXT,
    cm_post_election TEXT,
    cm_home_region TEXT,
    coalition_seats INTEGER,
    source_name TEXT NOT NULL,
    source_url TEXT NOT NULL,
    retrieved_on TEXT NOT NULL,
    verification_status TEXT NOT NULL
);

-- Table 1: 1_Geo_Constituencies
CREATE TABLE IF NOT EXISTS geo_constituencies (
    ac_key TEXT PRIMARY KEY,
    delimitation_era TEXT NOT NULL REFERENCES delimitation_eras(era_id),
    ac_no INTEGER NOT NULL,
    ac_name TEXT NOT NULL,
    district TEXT,
    region TEXT,
    urban_rural_tier TEXT,
    reservation_status TEXT,
    centroid_lat REAL,
    centroid_lon REAL,
    geojson_join_key TEXT,
    male_electors_2024 INTEGER,
    female_electors_2024 INTEGER,
    third_gender_electors_2024 INTEGER,
    source_name TEXT NOT NULL,
    source_url TEXT NOT NULL,
    retrieved_on TEXT NOT NULL,
    verification_status TEXT NOT NULL
);

-- Full Candidate-level table (required for ENP)
CREATE TABLE IF NOT EXISTS candidates (
    cand_id INTEGER PRIMARY KEY AUTOINCREMENT,
    election_year INTEGER NOT NULL,
    election_month INTEGER,
    election_type TEXT NOT NULL,
    ac_key TEXT NOT NULL REFERENCES geo_constituencies(ac_key),
    position INTEGER,
    candidate_name TEXT NOT NULL,
    raw_party TEXT,
    party_code TEXT NOT NULL REFERENCES parties(party_code),
    sex TEXT,
    age INTEGER,
    votes INTEGER,
    valid_votes INTEGER,
    vote_share_pct REAL,
    tcpd_pid TEXT,
    education TEXT,
    turncoat_flag INTEGER,
    incumbent_flag INTEGER,
    no_terms INTEGER,
    source_name TEXT NOT NULL,
    source_url TEXT NOT NULL,
    retrieved_on TEXT NOT NULL,
    verification_status TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cand_year_ac ON candidates(election_year, election_type, ac_key);
CREATE INDEX IF NOT EXISTS idx_cand_pid ON candidates(tcpd_pid);

-- Table 2: 2_Election_Results_AC
CREATE TABLE IF NOT EXISTS election_results_ac (
    result_id INTEGER PRIMARY KEY AUTOINCREMENT,
    election_year INTEGER NOT NULL,
    election_month INTEGER,
    election_type TEXT NOT NULL,
    ac_key TEXT NOT NULL REFERENCES geo_constituencies(ac_key),
    contest_status TEXT,
    contest_status_source_url TEXT,
    winner_name TEXT,
    person_id TEXT,
    winner_party TEXT NOT NULL REFERENCES parties(party_code),
    winner_raw_party TEXT,
    winner_alliance TEXT,
    winner_votes INTEGER,
    winner_vote_pct REAL,
    runnerup_name TEXT,
    runnerup_party TEXT,
    runnerup_votes INTEGER,
    third_votes INTEGER,
    margin_votes INTEGER,
    margin_pct REAL,
    total_valid_votes INTEGER,
    electors INTEGER,
    n_candidates INTEGER,
    turnout_pct REAL,
    female_turnout_pct REAL,
    enp REAL,
    spoiler_gap_flag INTEGER,
    source_name TEXT NOT NULL,
    source_url TEXT NOT NULL,
    retrieved_on TEXT NOT NULL,
    verification_status TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_res_year_type ON election_results_ac(election_year, election_type);
CREATE UNIQUE INDEX IF NOT EXISTS idx_res_general_unique
    ON election_results_ac(election_year, ac_key) WHERE election_type = 'General';

-- Table 3: 3_Politician_Master
CREATE TABLE IF NOT EXISTS politician_master (
    person_id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    caste_group TEXT,
    sub_caste TEXT,
    gender TEXT,
    birth_year INTEGER,
    education TEXT,
    political_tree_id TEXT,
    mentor_parent_id TEXT,
    kinship_tag TEXT,
    career_party_trajectory TEXT,
    grassroots_origin TEXT,
    source_name TEXT NOT NULL,
    source_url TEXT NOT NULL,
    retrieved_on TEXT NOT NULL,
    verification_status TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS politician_edges (
    edge_id INTEGER PRIMARY KEY AUTOINCREMENT,
    from_id TEXT NOT NULL REFERENCES politician_master(person_id),
    to_id TEXT NOT NULL REFERENCES politician_master(person_id),
    edge_type TEXT NOT NULL,
    label TEXT,
    event_year INTEGER,
    source_name TEXT NOT NULL,
    source_url TEXT NOT NULL,
    retrieved_on TEXT NOT NULL,
    verification_status TEXT NOT NULL
);

-- Table 4: 4_Politician_Electoral_History
CREATE TABLE IF NOT EXISTS politician_electoral_history (
    hist_id INTEGER PRIMARY KEY AUTOINCREMENT,
    person_id TEXT NOT NULL,
    candidate_name TEXT,
    election_year INTEGER NOT NULL,
    house TEXT NOT NULL,
    ac_key TEXT,
    party TEXT,
    result TEXT,
    vote_share_pct REAL,
    last_election_won_year INTEGER,
    last_constituency_won TEXT,
    consecutive_wins INTEGER,
    career_win_rate REAL,
    turncoat_12mo_flag INTEGER,
    declared_assets_inr REAL,
    asset_growth_pct REAL,
    criminal_cases_count INTEGER,
    criminal_convictions_count INTEGER,
    source_name TEXT NOT NULL,
    source_url TEXT NOT NULL,
    retrieved_on TEXT NOT NULL,
    verification_status TEXT NOT NULL
);

-- Table 5: 5_Cabinets_and_Ministers
CREATE TABLE IF NOT EXISTS cabinets_and_ministers (
    cab_row_id INTEGER PRIMARY KEY AUTOINCREMENT,
    govt_id TEXT NOT NULL,
    election_year INTEGER NOT NULL,
    term_start TEXT NOT NULL,
    term_end TEXT,
    person_id TEXT REFERENCES politician_master(person_id),
    minister_name TEXT NOT NULL,
    party TEXT NOT NULL REFERENCES parties(party_code),
    minister_rank TEXT NOT NULL,
    portfolios_held TEXT NOT NULL,
    portfolio_weight INTEGER NOT NULL,
    sum_portfolio_weight INTEGER,
    home_ac_key TEXT,
    home_ac_name TEXT,
    home_district TEXT,
    home_region TEXT,
    is_mlc INTEGER NOT NULL DEFAULT 0,
    caste_group TEXT,
    sub_caste TEXT,
    change_note TEXT,
    source_name TEXT NOT NULL,
    source_url TEXT NOT NULL,
    retrieved_on TEXT NOT NULL,
    verification_status TEXT NOT NULL
);

-- Table 6: 6_CM_Regional_Gravity
CREATE TABLE IF NOT EXISTS cm_regional_gravity (
    cm_term_id TEXT PRIMARY KEY,
    govt_id TEXT NOT NULL,
    election_year INTEGER NOT NULL,
    cm_name TEXT NOT NULL,
    person_id TEXT,
    party TEXT NOT NULL REFERENCES parties(party_code),
    term_start TEXT NOT NULL,
    term_end TEXT,
    tenure_days INTEGER,
    term_type TEXT NOT NULL,
    home_ac_key TEXT,
    home_district TEXT,
    home_region TEXT,
    caste_group TEXT,
    coalition_seats INTEGER,
    cm_home_region_seats INTEGER,
    regional_kingmaker_contribution_pct REAL,
    pre_poll_alliance TEXT,
    governing_coalition TEXT,
    source_name TEXT NOT NULL,
    source_url TEXT NOT NULL,
    retrieved_on TEXT NOT NULL,
    verification_status TEXT NOT NULL
);

-- Table 7: 7_Caste_Demographics
CREATE TABLE IF NOT EXISTS caste_demographics (
    demo_id INTEGER PRIMARY KEY AUTOINCREMENT,
    election_year INTEGER NOT NULL,
    social_bloc TEXT NOT NULL,
    sub_group TEXT NOT NULL,
    est_population_pct REAL,
    population_count INTEGER,
    mla_count INTEGER,
    mla_share_pct REAL,
    representation_index REAL,
    sample_size INTEGER,
    csds_inc_vote_pct REAL,
    csds_ncp_vote_pct REAL,
    csds_bjp_vote_pct REAL,
    csds_shs_vote_pct REAL,
    csds_thirdfront_vote_pct REAL,
    data_type_flag TEXT NOT NULL,
    note TEXT,
    source_name TEXT NOT NULL,
    source_url TEXT NOT NULL,
    retrieved_on TEXT NOT NULL,
    verification_status TEXT NOT NULL
);

-- Table 8: 8_Political_Economy_Drivers
CREATE TABLE IF NOT EXISTS political_economy_drivers (
    driver_id INTEGER PRIMARY KEY AUTOINCREMENT,
    election_year INTEGER NOT NULL,
    region TEXT NOT NULL,
    ac_key TEXT,
    cooperative_control_index REAL,
    agrarian_shock_index REAL,
    dbt_welfare_reach_pct REAL,
    key_catalyst_note TEXT,
    source_name TEXT NOT NULL,
    source_url TEXT NOT NULL,
    retrieved_on TEXT NOT NULL,
    verification_status TEXT NOT NULL
);

-- Derived swing metrics (only between comparable delimitation eras)
CREATE TABLE IF NOT EXISTS swing_metrics (
    swing_id INTEGER PRIMARY KEY AUTOINCREMENT,
    from_year INTEGER NOT NULL,
    to_year INTEGER NOT NULL,
    delimitation_era TEXT NOT NULL,
    ac_key TEXT NOT NULL REFERENCES geo_constituencies(ac_key),
    winner_party_from TEXT,
    winner_party_to TEXT,
    winner_vote_pct_from REAL,
    winner_vote_pct_to REAL,
    winning_party_change_pp REAL,
    nda_vote_pct_change_pp REAL,
    upa_vote_pct_change_pp REAL,
    incumbent_party_retained INTEGER,
    close_margin_under_3pct INTEGER,
    lisa_cluster TEXT,
    lisa_p_fdr REAL,
    source_name TEXT NOT NULL,
    source_url TEXT NOT NULL,
    retrieved_on TEXT NOT NULL,
    verification_status TEXT NOT NULL
);
"""


def write_postgres_ddl(path: str) -> None:
    pg_sql = (
        SCHEMA_SQL_SQLITE
        .replace("PRAGMA foreign_keys = ON;\n", "")
        .replace("INTEGER PRIMARY KEY AUTOINCREMENT", "SERIAL PRIMARY KEY")
        .replace("REAL", "DOUBLE PRECISION")
    )
    header = (
        "-- SattaGraph Maharashtra Electoral & Political Economy Platform (1960-2026)\n"
        "-- PostgreSQL-compatible DDL (auto-generated from pipeline/db_schema.py)\n\n"
    )
    with open(path, "w", encoding="utf-8") as f:
        f.write(header + pg_sql)
