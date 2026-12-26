"""Extract longitudinal MLA career, incumbency survival, turncoat win rate,
winner age/profession, and longest-serving MLA tables from official TCPD Lok Dhaba
Maharashtra AE (1962–2019).
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pandas as pd

TCPD_PATH = Path("data/raw/TCPD_Maharashtra_AE.csv.gz")
PROCESSED_DIR = Path("data/processed")


def extract_mla_careers() -> dict[str, Any]:
    if not TCPD_PATH.exists():
        return {"incumbency_by_year": [], "turncoat_summary": {}, "top_mlas": [], "professions": [], "age_by_year": []}

    df = pd.read_csv(TCPD_PATH, low_memory=False)
    gen = df[df["Poll_No"] == 0].copy()

    # 1. Incumbent re-election rate per election year (1967-2019)
    inc_rows = []
    inc_df = gen[gen["Incumbent"] == True]
    for yr in sorted(inc_df["Year"].unique()):
        sub = inc_df[inc_df["Year"] == yr]
        n = int(len(sub))
        won = int((sub["Position"] == 1).sum())
        if n < 20:
            continue
        inc_rows.append({
            "year": int(yr),
            "recontesting": n,
            "won": won,
            "win_rate_pct": round((won / n) * 100.0, 1),
        })

    # 2. Turncoat vs loyalist win rate among all recontesting candidates (overall + by year)
    rec = gen[gen["Recontest"] == True].copy()
    turncoat_overall: dict[str, Any] = {}
    for flag, lbl in ((False, "same_party"), (True, "turncoat")):
        sub = rec[rec["Turncoat"] == flag]
        n = int(len(sub))
        won = int((sub["Position"] == 1).sum())
        turncoat_overall[lbl] = {
            "contested": n,
            "won": won,
            "win_rate_pct": round((won / n) * 100.0, 1) if n else None,
        }

    turncoat_by_year = []
    for yr in sorted(rec["Year"].unique()):
        sub = rec[rec["Year"] == yr]
        s_same = sub[sub["Turncoat"] == False]
        s_turn = sub[sub["Turncoat"] == True]
        if len(s_same) < 20 or len(s_turn) < 10:
            continue
        turncoat_by_year.append({
            "year": int(yr),
            "same_party_pct": round((s_same["Position"] == 1).mean() * 100.0, 1),
            "same_party_n": int(len(s_same)),
            "turncoat_pct": round((s_turn["Position"] == 1).mean() * 100.0, 1),
            "turncoat_n": int(len(s_turn)),
        })

    # 3. Longest-serving MLAs (deduplicated by TCPD pid, highest No_Terms win)
    winners = gen[gen["Position"] == 1].copy()
    winners_pid = winners[winners["pid"].notna() & winners["No_Terms"].notna()].copy()
    winners_pid = winners_pid.sort_values(["No_Terms", "Year"], ascending=[False, False]).drop_duplicates("pid")
    top_mlas = []
    for _, r in winners_pid.head(15).iterrows():
        top_mlas.append({
            "pid": str(r["pid"]),
            "name": str(r["Candidate"]).strip().title(),
            "terms": int(r["No_Terms"]),
            "latest_year": int(r["Year"]),
            "latest_party": str(r["Party"]).strip(),
            "latest_constituency": str(r["Constituency_Name"]).strip().title(),
            "turncoat_latest": bool(r["Turncoat"]) if pd.notna(r["Turncoat"]) else False,
        })

    # 4. Winner profession breakdown (TCPD MyNeta-linked coding)
    prof_sub = winners[winners["TCPD_Prof_Main"].notna()]
    prof_vc = prof_sub["TCPD_Prof_Main"].value_counts()
    prof_rows = [
        {"profession": str(k), "count": int(v), "share_pct": round((int(v) / len(prof_sub)) * 100.0, 1)}
        for k, v in prof_vc.head(8).items()
    ]

    # 5. Average winner age by election year (when reported)
    age_rows = []
    age_sub = winners[winners["Age"].notna() & (winners["Age"] >= 25) & (winners["Age"] <= 100)]
    for yr in sorted(age_sub["Year"].unique()):
        s = age_sub[age_sub["Year"] == yr]["Age"]
        if len(s) < 50:
            continue
        age_rows.append({
            "year": int(yr),
            "n_winners": int(len(s)),
            "mean_age": round(float(s.mean()), 1),
            "median_age": round(float(s.median()), 1),
        })

    # 6. Seat-switchers among 2019 winners (won prior election from a different AC)
    sw19 = winners[
        (winners["Year"] == 2019)
        & (winners["Same_Constituency"] == False)
        & winners["Last_Constituency_Name"].notna()
    ]
    seat_switchers = [
        {
            "name": str(r["Candidate"]).strip().title(),
            "party": str(r["Party"]).strip(),
            "from_ac": str(r["Last_Constituency_Name"]).strip().title(),
            "to_ac": str(r["Constituency_Name"]).strip().title(),
            "terms": int(r["No_Terms"]) if pd.notna(r["No_Terms"]) else None,
        }
        for _, r in sw19.head(15).iterrows()
    ]

    payload = {
        "source_name": "TCPD Lok Dhaba — Maharashtra AE (1962–2019)",
        "source_url": "https://lokdhaba.ashoka.edu.in/",
        "note": "Computed strictly from official TCPD pid-linked records (1962–2019). 2024 pid linkage awaits TCPD 2024 release.",
        "incumbency_by_year": inc_rows,
        "turncoat_summary": turncoat_overall,
        "turncoat_by_year": turncoat_by_year,
        "top_mlas": top_mlas,
        "professions": {"n_coded": int(len(prof_sub)), "items": prof_rows},
        "age_by_year": age_rows,
        "seat_switchers_2019": seat_switchers,
    }
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    (PROCESSED_DIR / "mla_careers.json").write_text(
        json.dumps(payload, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf-8"
    )
    return payload
