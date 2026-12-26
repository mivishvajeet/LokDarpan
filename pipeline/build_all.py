"""One-command pipeline builder for SattaGraph Maharashtra (1960-2026) v2.0.

Usage:
    .venv/bin/python -m pipeline.build_all
"""

from __future__ import annotations

import sqlite3
from pathlib import Path

from pipeline.analytics import (
    compute_lineage_graph,
    compute_party_series_and_volatility,
    compute_portfolio_power_disparity,
    compute_reelection_logit,
    compute_swings_and_morans,
)
from pipeline.db_schema import SCHEMA_SQL_SQLITE
from pipeline.export_bundle import export_all
from pipeline.ecological_inference import compute_district_correlations, compute_reserved_seats_series, compute_strongholds_and_flips, export_cross_dataset_profiles
from pipeline.extract_census_pca import extract_census_pca
from pipeline.extract_mla_careers import extract_mla_careers
from pipeline.extract_deep_analytics import (
    extract_asset_growth,
    extract_cabinets_timeline,
    extract_deposits_forfeited,
    extract_gallagher_index,
    extract_swing_extremes,
)
from pipeline.extract_external import parse_bombay_1957_and_ppi, parse_mahasugar, parse_myneta_winners
from pipeline.extract_wiki_enrich import extract_census_districts, extract_fadnavis3_full
from pipeline.geo_builder import build_geometries
from pipeline.ingest_elections import ingest_all_elections, seed_reference_tables

DB_PATH = Path("data/exports/sattagraph.sqlite")


def main() -> None:
    print("1/7 Extracting MyNeta affidavits (2014/2019/2024), mahasugar.in factories & TCPD Bombay 1957/PPI...")
    mn = parse_myneta_winners()
    sg = parse_mahasugar()
    bm = parse_bombay_1957_and_ppi()
    pca = extract_census_pca()
    mc = extract_mla_careers()
    cd = extract_census_districts()
    f3 = extract_fadnavis3_full()
    ct = extract_cabinets_timeline()
    ag = extract_asset_growth()
    df_dep = extract_deposits_forfeited()
    print(f"    -> Census 2011 PCA: {len(pca['districts'])} | MLA careers: {len(mc['incumbency_by_year'])} inc yrs, {len(mc['top_mlas'])} veterans | Wiki districts: {len(cd)} | Fadnavis 3 roster: {len(f3['roster'])} | Ministries: {len(ct['ministries'])}")
    print(f"    -> Asset growth repeat winners: 2014-19={ag['pairs'].get('2014-2019',{}).get('count',0)}, 2019-24={ag['pairs'].get('2019-2024',{}).get('count',0)} | Deposit years: {len(df_dep)}")
    print(f"    -> MyNeta winners: 2014={len(mn[2014])}, 2019={len(mn[2019])}, 2024={len(mn[2024])}")
    print(f"    -> Sugar factories parsed: {sg['total_factories_parsed']} across {len(sg['by_district'])} districts")
    print(f"    -> Bombay 1952/1957 elections summarized | MH PPI entries: {bm['tcpd_ppi_maharashtra_parties']}")

    print("2/7 Building Maharashtra geometries (post-2008 DataMeet + pre-2008 TCPD + districts)...")
    geo_info = build_geometries()
    print(f"    -> {geo_info['ac_count']} post-2008 ACs, {geo_info['pre_ac_count']} pre-2008 ACs, {geo_info['district_count']} districts, {geo_info['region_count']} regions")

    print("3/7 Creating SQLite database & seeding reference tables...")
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    if DB_PATH.exists():
        DB_PATH.unlink()
    conn = sqlite3.connect(DB_PATH)
    conn.executescript(SCHEMA_SQL_SQLITE)
    src_map = seed_reference_tables(conn)

    print("4/7 Ingesting TCPD 1962-2019 + ECI 2024 + 74 by-elections + MyNeta affidavits...")
    ingest_all_elections(conn, geo_info["ac_meta_by_no"], geo_info["pre_meta_by_no"], src_map)

    print("5/7 Computing ENP, Pedersen volatility, dual-era Moran's I, Disparity & Logit...")
    party_analytics = compute_party_series_and_volatility(conn)
    spatial_analytics = compute_swings_and_morans(conn, src_map)
    portfolio_disparity = compute_portfolio_power_disparity(conn)
    logit_result = compute_reelection_logit(conn)
    lineage_graph = compute_lineage_graph(conn)
    extract_swing_extremes(conn)
    gal = extract_gallagher_index(conn)
    dc = compute_district_correlations(conn)
    rs = compute_reserved_seats_series(conn)
    sh = compute_strongholds_and_flips(conn)
    cdx = export_cross_dataset_profiles(conn)
    print(f"    -> District matrix: {cdx['districts']} | Asset bins totals: {cdx['asset_totals']}")
    print(f"    -> District ecological correlations: {len(dc['correlations'])} | Reserved: SC={len(rs['series']['SC'])}, ST={len(rs['series']['ST'])} | Strongholds (0-flip): {sh['flip_distribution'][0]['seats']}, 3-flip: {sh['flip_distribution'][3]['seats']}")
    print(f"    -> Gallagher Index computed for {len(gal)} elections (1962={gal[0]['gallagher']}, 1978={next(x['gallagher'] for x in gal if x['year']==1978)}, 2024={gal[-1]['gallagher']})")

    for m in spatial_analytics["morans_i"]:
        print(f"    -> Moran's I [{m['era']}] {m['from_year']}->{m['to_year']}: I={m['global_morans_i']} (z={m['z_score']}, p={m['p_perm']}, FDR={m['significant_fdr_05']})")
    print(f"    -> Re-election Logit (2014->2019): n={logit_result.get('n_total')}, test AUC={logit_result.get('test_roc_auc')}, Brier={logit_result.get('test_brier_score')}")

    print("6/7 Exporting SQLite, PostgreSQL DDL, Excel workbook, CSVs, JSON bundles & coverage report...")
    exp = export_all(conn, party_analytics, spatial_analytics, portfolio_disparity, logit_result, lineage_graph)
    conn.close()

    print("7/7 Done! Exported years:", exp["years_exported"])


if __name__ == "__main__":
    main()
