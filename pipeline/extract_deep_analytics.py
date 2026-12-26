"""Extract 4-ministry historical cabinet hubs (2014-2026), MyNeta asset growth %, deposits forfeited, and swing extremes."""

from __future__ import annotations

import json
import re
import sqlite3
from pathlib import Path
from typing import Any

import pandas as pd

from pipeline.extract_wiki_enrich import _norm_dist, _strip

RAW_DIR = Path("data/raw")
PROCESSED_DIR = Path("data/processed")


def _extract_district_hubs_generic(json_path: Path, table_idx: int, label: str, year_key: str) -> dict[str, Any]:
    if not json_path.exists():
        return {"id": year_key, "label": label, "by_district": [], "zero_districts": []}
    html = json.loads(json_path.read_text(encoding="utf-8"))["parse"]["text"]["*"]
    tables = re.findall(r'<table[^>]*class="[^"]*wikitable[^"]*"[^>]*>.*?</table>', html, re.S)
    if table_idx >= len(tables):
        return {"id": year_key, "label": label, "by_district": [], "zero_districts": []}
    trs = re.findall(r"<tr[^>]*>(.*?)</tr>", tables[table_idx], re.S)

    # Track rowspan on district column properly
    dist_counts: dict[str, list[str]] = {}
    current_dist = None
    for tr in trs[1:]:
        tds = re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", tr, re.S)
        cs = [_strip(c) for c in tds]
        if not cs:
            continue
        if cs[0].lower() in ("total", "district"):
            continue
        # Detect simple [District, Count, Names] table (like Shinde Table 2 & Fadnavis3 Table 5)
        if len(cs) == 3 and re.fullmatch(r"\d*", cs[1].strip()):
            d = _norm_dist(cs[0])
            names = [m.strip() for m in cs[2].split(" · ") if m.strip()] if cs[2] else []
            dist_counts[d] = names
            continue
        # Detect rowspan [District, Count, Name, Party, Designation] table (Fadnavis1 T6, MVA T4)
        if len(cs) >= 4 and re.fullmatch(r"\d*", cs[1].strip()):
            current_dist = _norm_dist(cs[0])
            name = cs[2].strip() if len(cs) > 2 else ""
            if current_dist not in dist_counts:
                dist_counts[current_dist] = []
            if name and name not in ("-", "—", ""):
                dist_counts[current_dist].append(name)
        elif current_dist and len(cs) >= 2:
            name = cs[0].strip()
            if name and name not in ("-", "—", "") and not re.fullmatch(r"\d+", name):
                dist_counts[current_dist].append(name)

    by_dist = sorted(
        [{"district": d, "count": len(ms), "ministers": ms} for d, ms in dist_counts.items() if d and d.lower() != "total"],
        key=lambda x: (-x["count"], x["district"]),
    )
    zero_d = sorted([d["district"] for d in by_dist if d["count"] == 0])
    return {
        "id": year_key,
        "label": label,
        "total_ministers": sum(d["count"] for d in by_dist),
        "by_district": by_dist,
        "zero_districts": zero_d,
    }


def extract_cabinets_timeline() -> dict[str, Any]:
    ministries = [
        _extract_district_hubs_generic(RAW_DIR / "wiki_fadnavis1.json", 6, "2014–2019 First Fadnavis", "2014"),
        _extract_district_hubs_generic(RAW_DIR / "wiki_mva.json", 4, "2019–2022 Thackeray (MVA)", "2019"),
        _extract_district_hubs_generic(RAW_DIR / "wiki_shinde.json", 2, "2022–2024 Eknath Shinde", "2022"),
        _extract_district_hubs_generic(RAW_DIR / "wiki_fadnavis3.json", 5, "2024–2026 Third Fadnavis", "2024"),
    ]
    payload = {
        "source_name": "Maharashtra Ministry District Allocations (Wikipedia / Govt Gazette)",
        "source_url": "https://en.wikipedia.org/wiki/Third_Fadnavis_ministry",
        "ministries": ministries,
    }
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    (PROCESSED_DIR / "cabinets_timeline_2014_2026.json").write_text(
        json.dumps(payload, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf-8"
    )
    return payload


def extract_asset_growth() -> dict[str, Any]:
    mn_path = PROCESSED_DIR / "myneta_winners.json"
    if not mn_path.exists():
        return {"pairs": {}}
    mn = json.loads(mn_path.read_text(encoding="utf-8"))
    pairs: dict[str, Any] = {}
    for y0, y1 in ((2014, 2019), (2019, 2024)):
        m0 = {r["constituency_norm"]: r for r in mn.get(str(y0), [])}
        rows = []
        for r1 in mn.get(str(y1), []):
            r0 = m0.get(r1["constituency_norm"])
            if not r0 or not r0.get("declared_assets_inr") or not r1.get("declared_assets_inr"):
                continue
            a0, a1 = float(r0["declared_assets_inr"]), float(r1["declared_assets_inr"])
            if a0 <= 0:
                continue
            t0 = {w for w in re.sub(r"[^a-z ]", "", r0["candidate_name"].lower()).split() if len(w) >= 4}
            t1 = {w for w in re.sub(r"[^a-z ]", "", r1["candidate_name"].lower()).split() if len(w) >= 4}
            if len(t0 & t1) >= 2:
                growth = round((a1 - a0) / a0 * 100.0, 1)
                rows.append({
                    "constituency": r1["constituency_raw"],
                    "candidate": r1["candidate_name"],
                    "party": r1["party_raw"],
                    "assets_from_cr": round(a0 / 1e7, 2),
                    "assets_to_cr": round(a1 / 1e7, 2),
                    "growth_pct": growth,
                    "pending_cases": r1.get("pending_criminal_cases"),
                })
        rows.sort(key=lambda x: -x["growth_pct"])
        df = pd.DataFrame(rows)
        med = round(float(df["growth_pct"].median()), 1) if len(df) else None
        by_party = []
        if len(df):
            for p, g in df.groupby("party"):
                if len(g) >= 5:
                    by_party.append({
                        "party": str(p),
                        "count": int(len(g)),
                        "median_growth_pct": round(float(g["growth_pct"].median()), 1),
                    })
            by_party.sort(key=lambda x: -x["median_growth_pct"])
        pairs[f"{y0}-{y1}"] = {
            "count": len(rows),
            "median_growth_pct": med,
            "by_party": by_party,
            "top_growers": rows[:10],
            "sample_scatter": rows,
        }
    payload = {
        "disclaimer": "Self-declared ECI affidavits via ADR/MyNeta matched across repeat winners. Growth is nominal INR (not inflation-adjusted).",
        "source_name": "ADR / MyNeta (2014, 2019, 2024 winners)",
        "source_url": "https://www.myneta.info/Maharashtra2024/",
        "pairs": pairs,
    }
    (PROCESSED_DIR / "asset_growth.json").write_text(
        json.dumps(payload, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf-8"
    )
    return payload


def extract_deposits_forfeited() -> list[dict[str, Any]]:
    ae_p = RAW_DIR / "TCPD_Maharashtra_AE.csv.gz"
    if not ae_p.exists():
        return []
    df = pd.read_csv(ae_p, usecols=["Year", "Poll_No", "Deposit_Lost", "Party"], low_memory=False)
    g0 = df[(df["Poll_No"] == 0) & (df["Deposit_Lost"].notna())].copy()
    g0["lost"] = g0["Deposit_Lost"].astype(str).str.lower().str.strip() == "yes"
    out = []
    for yr, sub in g0.groupby("Year", sort=True):
        out.append({
            "year": int(yr),
            "total_candidates": int(len(sub)),
            "forfeited": int(sub["lost"].sum()),
            "forfeited_pct": round(float(sub["lost"].mean() * 100.0), 1),
        })
    (PROCESSED_DIR / "deposits_forfeited.json").write_text(
        json.dumps(out, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf-8"
    )
    return out


def extract_swing_extremes(conn: sqlite3.Connection) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for yr in (1995, 1999, 2004, 2009, 2014, 2019, 2024):
        closest = pd.read_sql_query(
            f"""SELECT e.ac_key, g.ac_name, g.district, g.region, e.winner_name, e.winner_party,
                       e.runnerup_party, e.margin_votes, e.margin_pct, e.winner_vote_pct
                FROM election_results_ac e
                JOIN geo_constituencies g ON e.ac_key = g.ac_key
                WHERE e.election_year = {yr} AND e.election_type = 'General' AND e.margin_pct IS NOT NULL
                ORDER BY e.margin_pct ASC LIMIT 12""",
            conn,
        )
        swings = pd.read_sql_query(
            f"""SELECT s.ac_key, g.ac_name, g.district, g.region, s.winner_party_from, s.winner_party_to,
                       s.nda_vote_pct_change_pp, s.upa_vote_pct_change_pp, e.margin_pct
                FROM swing_metrics s
                JOIN geo_constituencies g ON s.ac_key = g.ac_key
                JOIN election_results_ac e ON s.ac_key = e.ac_key AND e.election_year = s.to_year AND e.election_type = 'General'
                WHERE s.to_year = {yr} AND s.nda_vote_pct_change_pp IS NOT NULL
                ORDER BY ABS(s.nda_vote_pct_change_pp) DESC LIMIT 12""",
            conn,
        )
        out[str(yr)] = {
            "closest": json.loads(closest.to_json(orient="records")),
            "biggest_swings": json.loads(swings.to_json(orient="records")),
        }
    (PROCESSED_DIR / "swing_extremes.json").write_text(
        json.dumps(out, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf-8"
    )
    return out


def extract_gallagher_index(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    import math

    years = [r[0] for r in conn.execute("SELECT year FROM elections_meta ORDER BY year").fetchall()]
    out = []
    for y in years:
        house = conn.execute("SELECT house_size FROM elections_meta WHERE year=?", (y,)).fetchone()[0]
        rows = conn.execute(
            """SELECT party_code, SUM(votes) AS v, SUM(CASE WHEN position=1 THEN 1 ELSE 0 END) AS s
               FROM candidates WHERE election_year=? AND election_type='General' GROUP BY party_code""",
            (y,),
        ).fetchall()
        tot_v = sum(r[1] or 0 for r in rows)
        if tot_v <= 0:
            continue
        gal = math.sqrt(0.5 * sum(((r[1] or 0) / tot_v * 100.0 - (r[2] or 0) / house * 100.0) ** 2 for r in rows))
        out.append({"year": int(y), "gallagher": round(gal, 2), "house_size": int(house)})
    (PROCESSED_DIR / "gallagher.json").write_text(
        json.dumps(out, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf-8"
    )
    return out
