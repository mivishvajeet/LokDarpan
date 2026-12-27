"""Computational political science analytics:
1. Statewide & seat-level ENP = 1 / sum(v_i^2)
2. Pedersen volatility (raw and lineage-harmonized)
3. Portfolio Power Disparity (by region & caste group, max and sum weight)
4. Global & Local Moran's I (Queen contiguity, 999 perms, BH-FDR correction) on 2014->2019 & 2019->2024
5. Logistic regression for incumbent re-election (strictly pre-election features, held-out test)
6. NetworkX political lineage graph exported as JSON
"""

from __future__ import annotations

import sqlite3
import warnings
from pathlib import Path
from typing import Any

import geopandas as gpd
import networkx as nx
import numpy as np
import pandas as pd
from esda.moran import Moran, Moran_Local
from libpysal.weights import Queen
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

from pipeline.reference_data import (
    LINEAGE_HARMONIZE,
    RETRIEVED_ON,
    party_alliance_for_year,
)

PROCESSED_DIR = Path("data/processed")


def _bh_fdr(pvals: np.ndarray) -> np.ndarray:
    """Benjamini-Hochberg FDR adjusted p-values."""
    n = len(pvals)
    if n == 0:
        return pvals
    order = np.argsort(pvals)
    ranked = pvals[order]
    adj = np.empty(n, dtype=float)
    prev = 1.0
    for i in range(n - 1, -1, -1):
        val = min(prev, ranked[i] * n / (i + 1))
        adj[i] = val
        prev = val
    out = np.empty(n, dtype=float)
    out[order] = adj
    return out


def compute_party_series_and_volatility(conn: sqlite3.Connection) -> dict[str, Any]:
    """Compute seat share, vote share, strike rate, statewide ENP, and Pedersen volatility."""
    cand_df = pd.read_sql_query(
        "SELECT election_year, ac_key, party_code, position, votes FROM candidates WHERE election_type='General'",
        conn,
    )
    meta_df = pd.read_sql_query("SELECT year, house_size, era FROM elections_meta ORDER BY year", conn)
    house_map = dict(zip(meta_df["year"], meta_df["house_size"]))
    era_map = dict(zip(meta_df["year"], meta_df["era"]))

    # Regional breakdown per year for 2009+
    geo_df = pd.read_sql_query("SELECT ac_key, region FROM geo_constituencies WHERE delimitation_era='2009+'", conn)
    cand_geo = cand_df.merge(geo_df, on="ac_key", how="left")

    years = sorted(cand_df["election_year"].unique().tolist())
    series_rows = []
    state_enp = {}
    regional_rows = []

    raw_shares_by_year: dict[int, dict[str, float]] = {}
    lin_shares_by_year: dict[int, dict[str, float]] = {}

    for yr in years:
        g = cand_df[cand_df["election_year"] == yr]
        tot_votes = g["votes"].fillna(0).sum()
        house = house_map[yr]
        p_grp = g.groupby("party_code").agg(
            votes=("votes", "sum"),
            contested=("ac_key", "count"),
            won=("position", lambda s: int((s == 1).sum())),
        ).reset_index()
        p_grp["vote_share_pct"] = (p_grp["votes"] / tot_votes * 100.0).round(2) if tot_votes > 0 else 0.0
        p_grp["seat_share_pct"] = (p_grp["won"] / house * 100.0).round(2)
        p_grp["strike_rate_pct"] = (p_grp["won"] / p_grp["contested"] * 100.0).round(1)

        # Statewide ENP (votes) and ENP (seats)
        vs = (p_grp["votes"] / tot_votes).values if tot_votes > 0 else np.array([])
        ss = (p_grp["won"] / house).values
        enp_v = round(float(1.0 / np.sum(vs ** 2)), 2) if len(vs) and np.sum(vs ** 2) > 0 else None
        enp_s = round(float(1.0 / np.sum(ss ** 2)), 2) if np.sum(ss ** 2) > 0 else None
        state_enp[yr] = {"enp_votes": enp_v, "enp_seats": enp_s, "total_valid_votes": int(tot_votes)}

        raw_shares_by_year[yr] = dict(zip(p_grp["party_code"], p_grp["votes"] / tot_votes * 100.0))
        lin_agg: dict[str, float] = {}
        for _, r in p_grp.iterrows():
            lp = LINEAGE_HARMONIZE.get(r["party_code"], r["party_code"])
            lin_agg[lp] = lin_agg.get(lp, 0.0) + (r["votes"] / tot_votes * 100.0)
        lin_shares_by_year[yr] = lin_agg

        for _, r in p_grp.iterrows():
            if r["won"] > 0 or r["vote_share_pct"] >= 1.0:
                series_rows.append({
                    "year": int(yr),
                    "party": r["party_code"],
                    "votes": int(r["votes"]),
                    "vote_share_pct": float(r["vote_share_pct"]),
                    "contested": int(r["contested"]),
                    "won": int(r["won"]),
                    "seat_share_pct": float(r["seat_share_pct"]),
                    "strike_rate_pct": float(r["strike_rate_pct"]),
                    "alliance": party_alliance_for_year(r["party_code"], int(yr)),
                })

        if era_map[yr] == "2009+":
            cg = cand_geo[(cand_geo["election_year"] == yr) & (cand_geo["position"] == 1)]
            for (reg, party), cnt in cg.groupby(["region", "party_code"]).size().items():
                if pd.notna(reg):
                    regional_rows.append({"year": int(yr), "region": reg, "party": party, "seats": int(cnt)})

    # Pedersen volatility: 0.5 * sum(|p_t - p_{t-1}|)
    volatility = []
    for i in range(1, len(years)):
        y0, y1 = years[i - 1], years[i]
        all_p = set(raw_shares_by_year[y0]) | set(raw_shares_by_year[y1])
        v_raw = 0.5 * sum(abs(raw_shares_by_year[y1].get(p, 0.0) - raw_shares_by_year[y0].get(p, 0.0)) for p in all_p)
        all_lp = set(lin_shares_by_year[y0]) | set(lin_shares_by_year[y1])
        v_lin = 0.5 * sum(abs(lin_shares_by_year[y1].get(p, 0.0) - lin_shares_by_year[y0].get(p, 0.0)) for p in all_lp)
        volatility.append({
            "from_year": int(y0),
            "to_year": int(y1),
            "pedersen_raw_pct": round(float(v_raw), 2),
            "pedersen_lineage_pct": round(float(v_lin), 2),
            "boundary_break": bool(era_map[y0] != era_map[y1]),
        })

    return {
        "party_series": series_rows,
        "statewide_enp": state_enp,
        "regional_seats_2009_plus": regional_rows,
        "pedersen_volatility": volatility,
    }


def compute_swings_and_morans(conn: sqlite3.Connection, src_map: dict[str, dict[str, Any]]) -> dict[str, Any]:
    """Compute seat-level swings & Global/Local Moran's I on BOTH comparable eras:
    - 1978-2004 (TCPD pre-2008 polygons, 288 seats): 1990->1995, 1995->1999, 1999->2004
    - 2009+ (DataMeet post-2008 polygons, 288 seats): 2009->2014, 2014->2019, 2019->2024
    Hard boundary break: ZERO swing computed between 2004 and 2009.
    """
    conn.execute("DELETE FROM swing_metrics")
    res_df = pd.read_sql_query(
        """SELECT election_year, ac_key, winner_party, winner_vote_pct, margin_pct
           FROM election_results_ac
           WHERE election_type='General' AND (ac_key LIKE '2009+_%' OR ac_key LIKE '1978-2004_%')""",
        conn,
    )
    cand_df = pd.read_sql_query(
        """SELECT election_year, ac_key, party_code, vote_share_pct
           FROM candidates
           WHERE election_type='General' AND (ac_key LIKE '2009+_%' OR ac_key LIKE '1978-2004_%')""",
        conn,
    )

    s_der = src_map["DERIVED_ANALYTICS"]
    morans_summary = []
    swing_inserts = []

    def run_era(era_id: str, geo_file: str, pairs: list[tuple[int, int]], var_label: str, mode: str) -> None:
        gdf = gpd.read_file(PROCESSED_DIR / geo_file)
        gdf["ac_key"] = gdf["AC_NO"].apply(lambda x: f"{era_id}_{int(x):03d}")
        gdf = gdf.sort_values("ac_key").reset_index(drop=True)
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            w = Queen.from_dataframe(gdf, ids=gdf["ac_key"].tolist())
        islands = list(w.islands)
        w.transform = "r"

        def alliance_vote_map(year: int) -> dict[str, dict[str, float]]:
            g = cand_df[cand_df["election_year"] == year]
            out: dict[str, dict[str, float]] = {}
            for ac, sub in g.groupby("ac_key"):
                nda = 0.0
                upa = 0.0
                for _, r in sub.iterrows():
                    al = party_alliance_for_year(r["party_code"], year)
                    vs = float(r["vote_share_pct"] or 0.0)
                    if al in ("Mahayuti", "NDA (Pre-poll)", "NDA/Yuti", "Yuti (SHS-BJP)"):
                        nda += vs
                    elif al in ("MVA", "UPA (Pre-poll)", "UPA/DF", "INC/NCP"):
                        upa += vs
                out[ac] = {"nda": nda, "upa": upa}
            return out

        for y0, y1 in pairs:
            r0 = res_df[res_df["election_year"] == y0].set_index("ac_key")
            r1 = res_df[res_df["election_year"] == y1].set_index("ac_key")
            av0 = alliance_vote_map(y0)
            av1 = alliance_vote_map(y1)
            keys_order = gdf["ac_key"].tolist()
            vals = []
            for k in keys_order:
                if mode == "winner":
                    wp0 = float(r0.loc[k, "winner_vote_pct"]) if (k in r0.index and pd.notna(r0.loc[k, "winner_vote_pct"])) else 0.0
                    wp1 = float(r1.loc[k, "winner_vote_pct"]) if (k in r1.index and pd.notna(r1.loc[k, "winner_vote_pct"])) else 0.0
                    vals.append(wp1 - wp0)
                else:
                    vals.append(av1.get(k, {}).get("nda", 0.0) - av0.get(k, {}).get("nda", 0.0))
            y_vec = np.array(vals, dtype=float)
            pair_seed = 42 + int(y0)
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                np.random.seed(pair_seed)
                gm = Moran(y_vec, w, permutations=999)
                lm = Moran_Local(y_vec, w, permutations=999, seed=pair_seed)
            p_fdr = _bh_fdr(lm.p_sim)
            quad_labels = {1: "HH (Hotspot)", 2: "LH (Outlier)", 3: "LL (Coldspot)", 4: "HL (Outlier)"}
            morans_summary.append({
                "era": era_id,
                "from_year": y0,
                "to_year": y1,
                "variable": var_label,
                "global_morans_i": round(float(gm.I), 4),
                "expected_i": round(float(gm.EI), 4),
                "z_score": round(float(gm.z_sim), 3),
                "p_perm": round(float(gm.p_sim), 4),
                "significant_fdr_05": int((p_fdr < 0.05).sum()),
                "n_polygons": len(keys_order),
                "n_islands": len(islands),
                "island_keys": islands,
                "island_rule": "Isolated polygons assigned zero spatial lag under Queen contiguity; excluded from cluster calls.",
                "permutations": 999,
                "random_seed": pair_seed,
                "multiple_testing": "Benjamini-Hochberg FDR (alpha=0.05)",
            })
            for idx, k in enumerate(keys_order):
                row0 = r0.loc[k] if k in r0.index else None
                row1 = r1.loc[k] if k in r1.index else None
                w0 = row0["winner_party"] if row0 is not None else None
                w1 = row1["winner_party"] if row1 is not None else None
                wp0 = float(row0["winner_vote_pct"]) if (row0 is not None and pd.notna(row0["winner_vote_pct"])) else None
                wp1 = float(row1["winner_vote_pct"]) if (row1 is not None and pd.notna(row1["winner_vote_pct"])) else None
                chg = round(wp1 - wp0, 2) if (wp0 is not None and wp1 is not None) else None
                s_nda = round(av1.get(k, {}).get("nda", 0.0) - av0.get(k, {}).get("nda", 0.0), 2)
                s_upa = round(av1.get(k, {}).get("upa", 0.0) - av0.get(k, {}).get("upa", 0.0), 2)
                m1 = float(row1["margin_pct"]) if (row1 is not None and pd.notna(row1["margin_pct"])) else None
                close3 = 1 if (m1 is not None and m1 < 3.0) else 0
                retained = 1 if (w0 and w1 and (w0 == w1 or LINEAGE_HARMONIZE.get(w1) == w0)) else 0
                cluster = quad_labels.get(int(lm.q[idx]), "Not sig") if (p_fdr[idx] < 0.05 and k not in islands) else "Not significant"
                swing_inserts.append((
                    y0, y1, era_id, k, w0, w1, wp0, wp1, chg, s_nda, s_upa,
                    retained, close3, cluster, round(float(p_fdr[idx]), 4),
                    s_der["source_name"], s_der["source_url"], RETRIEVED_ON, s_der["verification_status"],
                ))

    if (PROCESSED_DIR / "mh_ac_pre2008_clean.geojson").exists():
        run_era("1978-2004", "mh_ac_pre2008_clean.geojson", [(1990, 1995), (1995, 1999), (1999, 2004)], "Yuti (SHS+BJP) vote-share swing (pp)", "nda")
    run_era("2009+", "mh_ac_2009_clean.geojson", [(2009, 2014), (2014, 2019), (2019, 2024)], "NDA/Mahayuti alliance vote-share swing (pp)", "nda")

    conn.executemany(
        """INSERT INTO swing_metrics
           (from_year, to_year, delimitation_era, ac_key, winner_party_from, winner_party_to,
            winner_vote_pct_from, winner_vote_pct_to, winning_party_change_pp,
            nda_vote_pct_change_pp, upa_vote_pct_change_pp, incumbent_party_retained,
            close_margin_under_3pct, lisa_cluster, lisa_p_fdr,
            source_name, source_url, retrieved_on, verification_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        swing_inserts,
    )
    conn.commit()
    return {
        "morans_i": morans_summary,
        "swing_note": "Seat-level swing & Moran's I are computed ONLY within comparable delimitation eras (1990→2004 on pre-2008 polygons; 2009→2024 on post-2008 polygons). Zero swing is computed for 2004→2009.",
    }


def compute_portfolio_power_disparity(conn: sqlite3.Connection) -> dict[str, Any]:
    """Compute weighted cabinet portfolio share vs seat share (as of Dec 2026)."""
    cab = pd.read_sql_query(
        """SELECT minister_name, party, minister_rank, portfolio_weight, sum_portfolio_weight,
                  home_region, caste_group, sub_caste, term_start, term_end
           FROM cabinets_and_ministers
           WHERE term_end IS NULL""",
        conn,
    )
    res24 = pd.read_sql_query(
        """SELECT g.region, COUNT(*) AS seats
           FROM election_results_ac e
           JOIN geo_constituencies g ON e.ac_key = g.ac_key
           WHERE e.election_year = 2024 AND e.election_type = 'General'
             AND e.winner_party IN ('BJP', 'SHS', 'NCP')
           GROUP BY g.region""",
        conn,
    )
    total_max = cab["portfolio_weight"].sum()
    total_sum = cab["sum_portfolio_weight"].fillna(cab["portfolio_weight"]).sum()
    total_ruling_seats = res24["seats"].sum()

    by_region = []
    for reg, g in cab.groupby("home_region"):
        m_pts = int(g["portfolio_weight"].sum())
        s_pts = int(g["sum_portfolio_weight"].fillna(g["portfolio_weight"]).sum())
        r_seats = int(res24.loc[res24["region"] == reg, "seats"].sum())
        share_max = (m_pts / total_max * 100.0) if total_max else 0.0
        share_sum = (s_pts / total_sum * 100.0) if total_sum else 0.0
        share_seats = (r_seats / total_ruling_seats * 100.0) if total_ruling_seats else 0.0
        by_region.append({
            "region": reg,
            "ministers": int(len(g)),
            "max_weight_points": m_pts,
            "sum_weight_points": s_pts,
            "share_max_pct": round(share_max, 1),
            "share_sum_pct": round(share_sum, 1),
            "ruling_mla_seats": r_seats,
            "ruling_mla_share_pct": round(share_seats, 1),
            "disparity_index_max": round(share_max / share_seats, 2) if share_seats > 0 else None,
            "disparity_index_sum": round(share_sum / share_seats, 2) if share_seats > 0 else None,
        })

    by_caste = []
    for cg, g in cab.groupby("caste_group"):
        m_pts = int(g["portfolio_weight"].sum())
        s_pts = int(g["sum_portfolio_weight"].fillna(g["portfolio_weight"]).sum())
        by_caste.append({
            "caste_group": cg,
            "ministers": int(len(g)),
            "minister_share_pct": round(len(g) / len(cab) * 100.0, 1),
            "max_weight_points": m_pts,
            "sum_weight_points": s_pts,
            "share_max_pct": round(m_pts / total_max * 100.0, 1),
            "share_sum_pct": round(s_pts / total_sum * 100.0, 1),
        })

    by_party = []
    for pt, g in cab.groupby("party"):
        m_pts = int(g["portfolio_weight"].sum())
        s_pts = int(g["sum_portfolio_weight"].fillna(g["portfolio_weight"]).sum())
        by_party.append({
            "party": pt,
            "ministers": int(len(g)),
            "max_weight_points": m_pts,
            "sum_weight_points": s_pts,
            "share_max_pct": round(m_pts / total_max * 100.0, 1),
            "share_sum_pct": round(s_pts / total_sum * 100.0, 1),
        })

    return {
        "as_of_date": "2026-12-26",
        "active_tracked_ministers": int(len(cab)),
        "note": "Tracks CM, Deputy CMs and senior cabinet ministers with verified official portfolios (18 active rows as of Dec 2026; MoS and unverified reshuffles flagged as partial in coverage report).",
        "total_max_points": int(total_max),
        "total_sum_points": int(total_sum),
        "by_region": sorted(by_region, key=lambda x: -x["max_weight_points"]),
        "by_caste_group": sorted(by_caste, key=lambda x: -x["max_weight_points"]),
        "by_party": sorted(by_party, key=lambda x: -x["max_weight_points"]),
    }


def compute_reelection_logit(conn: sqlite3.Connection) -> dict[str, Any]:
    """Logistic regression on REAL TCPD 2014->2019 incumbent re-election panel.
    Uses ONLY strictly pre-election features (2014 margin, turncoat flag, prior terms, regional wave).
    Describes statistical associations, NOT causal effects.
    """
    r14 = pd.read_sql_query(
        """SELECT ac_key, winner_party, margin_pct AS prev_margin_pct
           FROM election_results_ac WHERE election_year=2014 AND election_type='General'""",
        conn,
    )
    geo = pd.read_sql_query("SELECT ac_key, region FROM geo_constituencies WHERE delimitation_era='2009+'", conn)
    c19 = pd.read_sql_query(
        """SELECT ac_key, position, party_code, turncoat_flag, incumbent_flag, no_terms
           FROM candidates
           WHERE election_year=2019 AND election_type='General' AND incumbent_flag=1""",
        conn,
    )
    if len(c19) < 30:
        return {"status": "insufficient_data", "n": int(len(c19))}

    df = c19.merge(r14, on="ac_key", how="left").merge(geo, on="ac_key", how="left")
    df["reelected"] = (df["position"] == 1).astype(int)
    df["turncoat_flag"] = df["turncoat_flag"].fillna(0).astype(int)
    df["no_terms"] = df["no_terms"].fillna(1).astype(float)
    df["prev_margin_pct"] = df["prev_margin_pct"].fillna(df["prev_margin_pct"].median())
    # Pre-election regional alignment: NDA pre-poll (BJP/SHS) vs others
    df["in_prepoll_nda"] = df["party_code"].isin(["BJP", "SHS"]).astype(int)
    df = df.dropna(subset=["prev_margin_pct", "reelected"]).copy()

    features = ["prev_margin_pct", "turncoat_flag", "no_terms", "in_prepoll_nda"]
    feature_labels = {
        "prev_margin_pct": "2014 Victory Margin (%)",
        "turncoat_flag": "Turncoat Flag (switched party)",
        "no_terms": "Prior Terms Served",
        "in_prepoll_nda": "Pre-poll Alliance (BJP/SHS 2019)",
    }

    X = df[features].values
    y = df["reelected"].values
    X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.3, random_state=42, stratify=y)

    scaler = StandardScaler()
    X_tr_s = scaler.fit_transform(X_tr)
    X_te_s = scaler.transform(X_te)

    clf = LogisticRegression(random_state=42, max_iter=1000)
    clf.fit(X_tr_s, y_tr)
    prob_te = clf.predict_proba(X_te_s)[:, 1]
    auc = float(roc_auc_score(y_te, prob_te))
    brier = float(brier_score_loss(y_te, prob_te))

    # Bootstrap 95% CIs on standardized coefficients (train set)
    rng = np.random.default_rng(42)
    boot_coefs = []
    for _ in range(300):
        idx = rng.integers(0, len(X_tr_s), len(X_tr_s))
        if len(np.unique(y_tr[idx])) < 2:
            continue
        m = LogisticRegression(random_state=42, max_iter=1000).fit(X_tr_s[idx], y_tr[idx])
        boot_coefs.append(m.coef_[0])
    boot_arr = np.array(boot_coefs)

    coef_table = []
    for i, f in enumerate(features):
        lo, hi = np.percentile(boot_arr[:, i], [2.5, 97.5])
        est = float(clf.coef_[0][i])
        coef_table.append({
            "feature": f,
            "label": feature_labels[f],
            "std_coef": round(est, 3),
            "odds_ratio_1sd": round(float(np.exp(est)), 2),
            "ci95_low": round(float(lo), 3),
            "ci95_high": round(float(hi), 3),
        })

    # Multi-cycle verified TCPD incumbency panel (strictly comparable within-era pairs; skips 2004->2009!)
    comparable_pairs = [
        (1980, 1985),
        (1985, 1990),
        (1990, 1995),
        (1995, 1999),
        (1999, 2004),
        (2009, 2014),
        (2014, 2019),
    ]
    panel_frames = []
    cycles_summary = []
    for y_prev, y_curr in comparable_pairs:
        rp = pd.read_sql_query(
            """SELECT ac_key, margin_pct AS prev_margin_pct
               FROM election_results_ac WHERE election_year=? AND election_type='General'""",
            conn,
            params=(y_prev,),
        )
        cc = pd.read_sql_query(
            """SELECT ac_key, position, party_code, turncoat_flag, incumbent_flag, no_terms
               FROM candidates
               WHERE election_year=? AND election_type='General' AND incumbent_flag=1""",
            conn,
            params=(y_curr,),
        )
        if len(cc) < 20:
            continue
        m_df = cc.merge(rp, on="ac_key", how="left")
        m_df["reelected"] = (m_df["position"] == 1).astype(int)
        m_df["turncoat_flag"] = m_df["turncoat_flag"].fillna(0).astype(int)
        m_df["no_terms"] = m_df["no_terms"].fillna(1).astype(float)
        m_df["prev_margin_pct"] = m_df["prev_margin_pct"].fillna(m_df["prev_margin_pct"].median())
        m_df["cycle_year"] = y_curr
        panel_frames.append(m_df[["cycle_year", "prev_margin_pct", "turncoat_flag", "no_terms", "reelected"]])

        tc_df = m_df[m_df["turncoat_flag"] == 1]
        loy_df = m_df[m_df["turncoat_flag"] == 0]
        cycles_summary.append({
            "from_year": y_prev,
            "to_year": y_curr,
            "n_incumbents": int(len(m_df)),
            "reelected": int(m_df["reelected"].sum()),
            "reelection_rate_pct": round(float(m_df["reelected"].mean() * 100.0), 1),
            "turncoat_count": int(len(tc_df)),
            "turncoat_rate_pct": round(float(len(tc_df) / len(m_df) * 100.0), 1),
            "turncoat_reelection_pct": round(float(tc_df["reelected"].mean() * 100.0), 1) if len(tc_df) >= 3 else None,
            "loyal_reelection_pct": round(float(loy_df["reelected"].mean() * 100.0), 1) if len(loy_df) >= 3 else None,
        })

    pooled_temporal = None
    if panel_frames:
        all_df = pd.concat(panel_frames, ignore_index=True).dropna(subset=["prev_margin_pct", "no_terms", "reelected"])
        tr_df = all_df[all_df["cycle_year"] <= 2014]
        te_df = all_df[all_df["cycle_year"] == 2019]
        p_feats = ["prev_margin_pct", "turncoat_flag", "no_terms"]
        p_labels = {
            "prev_margin_pct": "Prior Victory Margin (%)",
            "turncoat_flag": "Turncoat Flag (switched party)",
            "no_terms": "Prior Terms Served",
        }
        if len(tr_df) >= 100 and len(te_df) >= 30:
            p_scaler = StandardScaler()
            Xp_tr = p_scaler.fit_transform(tr_df[p_feats].values)
            Xp_te = p_scaler.transform(te_df[p_feats].values)
            yp_tr = tr_df["reelected"].values
            yp_te = te_df["reelected"].values
            p_clf = LogisticRegression(random_state=42, max_iter=1000).fit(Xp_tr, yp_tr)
            p_prob = p_clf.predict_proba(Xp_te)[:, 1]
            p_rng = np.random.default_rng(42)
            p_boots = []
            for _ in range(300):
                idx = p_rng.integers(0, len(Xp_tr), len(Xp_tr))
                if len(np.unique(yp_tr[idx])) < 2:
                    continue
                p_boots.append(LogisticRegression(random_state=42, max_iter=1000).fit(Xp_tr[idx], yp_tr[idx]).coef_[0])
            pb_arr = np.array(p_boots)
            p_coefs = []
            for i, f in enumerate(p_feats):
                lo, hi = np.percentile(pb_arr[:, i], [2.5, 97.5])
                est = float(p_clf.coef_[0][i])
                p_coefs.append({
                    "feature": f,
                    "label": p_labels[f],
                    "std_coef": round(est, 3),
                    "odds_ratio_1sd": round(float(np.exp(est)), 2),
                    "ci95_low": round(float(lo), 3),
                    "ci95_high": round(float(hi), 3),
                })
            pooled_temporal = {
                "train_cycles": "1985–2014 (6 comparable transitions, excludes 2004→2009)",
                "test_cycle": "2019 (strictly out-of-time held-out election)",
                "n_total": int(len(all_df)),
                "n_train": int(len(tr_df)),
                "n_test": int(len(te_df)),
                "base_reelection_rate_pct": round(float(all_df["reelected"].mean() * 100.0), 1),
                "test_roc_auc": round(float(roc_auc_score(yp_te, p_prob)), 3),
                "test_brier_score": round(float(brier_score_loss(yp_te, p_prob)), 3),
                "coefficients": p_coefs,
            }

    return {
        "status": "computed",
        "model": "L2 Logistic Regression (standardised features, 70/30 held-out split)",
        "panel": "2014 → 2019 incumbent MLAs (TCPD Lok Dhaba)",
        "n_total": int(len(df)),
        "n_train": int(len(X_tr)),
        "n_test": int(len(X_te)),
        "base_reelection_rate_pct": round(float(y.mean() * 100.0), 1),
        "test_roc_auc": round(auc, 3),
        "test_brier_score": round(brier, 3),
        "omitted_features_note": "Asset_Growth_Pct and Cooperative_Control_Index are omitted because verified seat-level raw series for all 288 ACs are not loaded; no placeholder values were imputed.",
        "interpretation_disclaimer": "Coefficients describe observational associations in the 2014→2019 panel, not causal effects.",
        "coefficients": coef_table,
        "multi_cycle": {
            "cycles": cycles_summary,
            "excluded_pair_note": "2004→2009 is strictly excluded due to the 2008 Delimitation Order.",
            "pooled_temporal": pooled_temporal,
        },
    }


def compute_lineage_graph(conn: sqlite3.Connection) -> dict[str, Any]:
    """Build NetworkX political tree graph exported as JSON for D3 visualization."""
    pols = pd.read_sql_query("SELECT * FROM politician_master", conn)
    edges = pd.read_sql_query("SELECT * FROM politician_edges", conn)
    cabs = pd.read_sql_query(
        "SELECT person_id, minister_rank, portfolios_held, portfolio_weight, term_start, term_end FROM cabinets_and_ministers",
        conn,
    )

    import json as _json

    G = nx.DiGraph()
    for _, p in pols.iterrows():
        pid = p["person_id"]
        sub_cabs = cabs[cabs["person_id"] == pid]
        p_cabs = _json.loads(sub_cabs.to_json(orient="records")) if len(sub_cabs) else []
        G.add_node(
            pid,
            id=pid,
            name=p["full_name"],
            caste_group=p["caste_group"],
            sub_caste=p["sub_caste"],
            gender=p["gender"],
            birth_year=int(p["birth_year"]) if pd.notna(p["birth_year"]) else None,
            education=p["education"],
            tree_id=p["political_tree_id"],
            kinship_tag=p["kinship_tag"],
            trajectory=p["career_party_trajectory"],
            origin=p["grassroots_origin"],
            source_name=p["source_name"],
            source_url=p["source_url"],
            verification_status=p["verification_status"],
            portfolios=p_cabs,
        )

    edge_list = []
    for _, e in edges.iterrows():
        G.add_edge(e["from_id"], e["to_id"], edge_type=e["edge_type"])
        edge_list.append({
            "source": e["from_id"],
            "target": e["to_id"],
            "edge_type": e["edge_type"],
            "label": e["label"],
            "year": int(e["event_year"]) if pd.notna(e["event_year"]) else None,
            "source_name": e["source_name"],
            "source_url": e["source_url"],
            "verification_status": e["verification_status"],
        })

    # NetworkX centrality metrics (degree & betweenness)
    deg = dict(G.degree())
    out_deg = dict(G.out_degree())
    bet = nx.betweenness_centrality(G.to_undirected())
    nodes = []
    for n, attrs in G.nodes(data=True):
        nodes.append({
            **attrs,
            "degree": int(deg.get(n, 0)),
            "out_degree": int(out_deg.get(n, 0)),
            "betweenness": round(float(bet.get(n, 0.0)), 3),
        })

    return {
        "nodes": nodes,
        "edges": edge_list,
        "stats": {
            "total_nodes": G.number_of_nodes(),
            "total_edges": G.number_of_edges(),
            "edge_type_counts": edges["edge_type"].value_counts().to_dict(),
        },
    }
