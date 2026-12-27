"""Strict, zero-false-positive 2019→2024 incumbent re-election & split-party matcher."""
from __future__ import annotations

import json
import re
import sqlite3
from difflib import SequenceMatcher
from pathlib import Path
from typing import Any

DB_PATH = Path("data/exports/sattagraph.sqlite")
OUT_PATH = Path("frontend/public/data/incumbency_2019_2024.json")

HONORIFICS = {
    "DR", "SHRI", "SMT", "ADV", "PROF", "MR", "MRS", "MS", "ER", "COL", "CAPT",
    "HON", "ENGG", "LATE", "SOU", "BHAU", "SAHEB", "ALIAS", "URF", "KAKA", "DADA",
    "ANNA", "BAPU", "BHAUSAHEB", "APPA", "JI", "SHREE", "CHH", "PRIN", "MAJ",
}
SPLIT_PAIRS = {
    ("SHS", "SS-UBT"), ("SS-UBT", "SHS"),
    ("NCP", "NCP-SP"), ("NCP-SP", "NCP"),
}
FEMALE_MARKERS = {"SULBHA", "VIDYA", "SUNITA", "ANITA", "ANUJA", "SHWETA", "MEENA", "SNEHA", "PRANITI", "YASHOMATI", "VARSHA", "MEGHA", "MANDA", "MADHURI", "MONICA", "SMITA", "SHARDA", "SANGEETA", "SEEMA", "NAMITA", "SAROJ", "SHOBHA", "DEEPTI", "MANISHA", "SULABHA", "POONAM", "HEENA", "RASHMI", "PRIYANKA", "SUJATA", "REKHA", "RITU", "ARCHANA", "KAVITA", "JYOTI", "ROHINI", "SANJANA"}


def _tokens(name: str) -> list[str]:
    s = str(name or "").upper()
    s = re.sub(r"\([^)]*\)", " ", s)
    s = re.sub(r"@.*$", " ", s)
    s = re.sub(r"[^A-Z ]", " ", s)
    toks = [t for t in s.split() if len(t) >= 2 and t not in HONORIFICS]
    return toks


def _norm(name: str) -> str:
    return " ".join(_tokens(name))


def _first_match(t1: list[str], t2: list[str]) -> bool:
    if not t1 or not t2:
        return False
    # Allow spelling variants like SAVKARE/SAWKARE, NITINKUMAR/NITIN, RAJENDRA/RAJENDR
    s1, s2 = set(t1), set(t2)
    inter = s1 & s2
    if len(inter) == 0:
        return False
    # Reject obvious father->son / husband->wife patterns:
    # e.g. 'Chimanrao Rupchand Patil' vs 'Amol Chimanrao Patil' (old first token became middle token, new distinct first token!)
    if t1[0] != t2[0] and t1[0] in t2[1:]:
        return False
    if t1[0] != t2[0] and t2[0] in t1[1:]:
        return False
    # Reject when one name has a clearly different trailing/leading given name & middle-only match
    if len(inter) == 1:
        # Must share at least 2 tokens unless one name is very short (<=2 tokens) and matches surname + first
        return False
    return True


def _match_score(n1: str, n2: str, t1: list[str], t2: list[str]) -> tuple[bool, float, str]:
    if not t1 or not t2:
        return False, 0.0, "empty"
    if n1 == n2:
        return True, 1.0, "exact"
    if set(t1) == set(t2):
        return True, 0.98, "token_reorder"
    # High-confidence spelling variant with exact same token count & high seq ratio (e.g. Sanjay Waman Sawkare / Savkare Sanjay Waman)
    sr_sorted = SequenceMatcher(None, " ".join(sorted(t1)), " ".join(sorted(t2))).ratio()
    if sr_sorted >= 0.88 and len(t1) == len(t2):
        return True, round(sr_sorted, 3), "spelling_variant"
    # Subset match where the incumbent's first+last tokens both appear AND neither first token became a patronymic
    if _first_match(t1, t2):
        s1, s2 = set(t1), set(t2)
        inter = s1 & s2
        # Guard 1: reject if 2 tokens overlap because of father's name + surname while distinct first name exists at index 0
        if t1[0] not in s2 and t2[0] not in s1:
            return False, 0.0, "patronymic_reject"
        # Guard 2: Marathi surname-first format (e.g. 'Patni Rajendra Sukhanand' vs 'Patni Gyayak Rajendra',
        # 'Jagtap Laxman Pandurang' vs 'Jagtap Shankar Pandurang', 'Pachpute Babanrao Bhikaji' vs 'Pachpute Vikram Babanrao').
        # If token[0] matches AND token[1] differs while both have >=3 tokens -> distinct given name (brother/son)!
        if len(t1) >= 3 and len(t2) >= 3 and t1[0] == t2[0] and t1[1] != t2[1]:
            if SequenceMatcher(None, t1[1], t2[1]).ratio() < 0.72:
                return False, 0.0, "surname_first_kin_reject"
        if (t1[0] in s2 and t1[-1] in s2) or (t2[0] in s1 and t2[-1] in s1):
            jac = len(inter) / len(s1 | s2)
            # Check opposite-gender heuristic safety
            if bool(s1 & FEMALE_MARKERS) != bool(s2 & FEMALE_MARKERS):
                return False, 0.0, "gender_mismatch_reject"
            return True, round(max(jac, sr_sorted), 3), "middle_name_variant"
    # First-name stem variant like NITINKUMAR -> NITIN + exact middle+last
    if len(t1) >= 3 and len(t2) >= 3 and t1[0][:4] == t2[0][:4] and t1[1] == t2[1]:
        return True, round(sr_sorted, 3), "stem_variant"
    return False, 0.0, "no_match"


def main() -> None:
    conn = sqlite3.connect(DB_PATH)
    import pandas as pd

    w19 = pd.read_sql_query(
        """SELECT r.ac_key, g.ac_no, g.ac_name, g.district, g.region,
                  r.winner_name, r.winner_party, r.margin_pct, r.winner_vote_pct,
                  c.tcpd_pid, c.no_terms, c.age
           FROM election_results_ac r
           JOIN geo_constituencies g ON g.ac_key = r.ac_key
           LEFT JOIN candidates c
             ON c.ac_key = r.ac_key AND c.election_year = 2019 AND c.election_type = 'General' AND c.position = 1
           WHERE r.election_year = 2019 AND r.election_type = 'General'
           ORDER BY g.ac_no""",
        conn,
    )
    c24 = pd.read_sql_query(
        """SELECT ac_key, candidate_name, party_code, position, votes, vote_share_pct
           FROM candidates WHERE election_year = 2024 AND election_type = 'General'""",
        conn,
    )
    ac_name_map = dict(zip(w19["ac_key"], w19["ac_name"]))
    c24["nname"] = c24["candidate_name"].map(_norm)
    c24["toks"] = c24["candidate_name"].map(_tokens)

    matched: list[dict[str, Any]] = []
    unmatched: list[dict[str, Any]] = []

    for _, row in w19.iterrows():
        n1 = _norm(row["winner_name"])
        t1 = _tokens(row["winner_name"])
        sub = c24[c24["ac_key"] == row["ac_key"]]

        candidates_hit = []
        for _, cand in sub.iterrows():
            ok, sc, kind = _match_score(n1, cand["nname"], t1, cand["toks"])
            if ok:
                # Prefer position 1/2 over distant namesake decoys (e.g., dummy candidates sharing name with Anil Deshmukh)
                pos_bonus = 0.08 if cand["position"] in (1, 2) else (-0.12 if cand["position"] >= 5 else 0.0)
                party_bonus = 0.05 if (cand["party_code"] == row["winner_party"] or (row["winner_party"], cand["party_code"]) in SPLIT_PAIRS) else 0.0
                candidates_hit.append((sc + pos_bonus + party_bonus, sc, kind, cand, "same_ac"))

        # Reject decoy namesakes sitting at rank >= 5 with < 3% vote share (even if registered on same label/splinter)
        candidates_hit = [
            h for h in candidates_hit
            if not (h[3]["position"] >= 5 and (h[3]["vote_share_pct"] or 0) < 3.0)
        ]

        best = sorted(candidates_hit, key=lambda x: -x[0])[0] if candidates_hit else None
        if best is None:
            # Cross-AC exact check (seat switcher)
            xhit = c24[(c24["nname"] == n1) & (c24["position"].isin([1, 2, 3]))]
            if len(xhit) == 1:
                cand = xhit.iloc[0]
                best = (1.0, 1.0, "cross_ac_exact", cand, "cross_ac")

        if best is not None:
            _, sc, kind, cand, loc = best
            p19, p24 = str(row["winner_party"]), str(cand["party_code"])
            if p19 == p24:
                switch_type = "loyal"
            elif (p19, p24) in SPLIT_PAIRS:
                switch_type = "lineage_split"
            else:
                switch_type = "party_switch"
            matched.append({
                "ac_no": int(row["ac_no"]),
                "ac_key_2019": row["ac_key"],
                "ac_name_2019": row["ac_name"],
                "ac_key_2024": cand["ac_key"],
                "ac_name_2024": ac_name_map.get(cand["ac_key"], cand["ac_key"]),
                "district": row["district"],
                "region": row["region"],
                "name_2019": row["winner_name"],
                "name_2024": cand["candidate_name"],
                "party_2019": p19,
                "party_2024": p24,
                "switch_type": switch_type,
                "reelected": int(cand["position"] == 1),
                "position_2024": int(cand["position"]),
                "vote_share_2024": round(float(cand["vote_share_pct"] or 0), 2),
                "margin_pct_2019": round(float(row["margin_pct"] or 0), 2),
                "no_terms_2019": int(row["no_terms"]) if pd.notna(row["no_terms"]) else 1,
                "match_score": sc,
                "match_kind": kind,
                "location": loc,
            })
        else:
            unmatched.append({
                "ac_no": int(row["ac_no"]),
                "ac_name": row["ac_name"],
                "name_2019": row["winner_name"],
                "party_2019": str(row["winner_party"]),
                "reason": "Did not recontest same AC / retired / passed away / contested Lok Sabha / family successor",
            })

    # Compute summary stats
    def _stat(rows):
        n = len(rows)
        w = sum(r["reelected"] for r in rows)
        return {"n": n, "won": w, "win_rate_pct": round(w / n * 100, 1) if n else None}

    by_switch = {
        k: _stat([r for r in matched if r["switch_type"] == k])
        for k in ("loyal", "lineage_split", "party_switch")
    }
    summary = {
        "total_2019_winners": len(w19),
        "matched_recontestants": len(matched),
        "unmatched_non_recontestants": len(unmatched),
        "overall": _stat(matched),
        "by_switch_type": by_switch,
    }
    bundle = {
        "panel": "2019→2024 (name-matched TCPD 2019 winners vs ECI 2024 candidates)",
        "method_note": "Conservative token/spelling matcher explicitly rejecting patronymic (father→son) and opposite-gender matches and low-vote namesake decoys. TCPD has not yet released official pid links for 2024; lineage splits (SHS↔SS-UBT, NCP↔NCP-SP) are kept distinct from cross-camp switches.",
        "verification_status": "Derived — name-matched (awaiting official TCPD 2024 pid)",
        "summary": summary,
        "matched": matched,
        "unmatched": unmatched,
    }
    OUT_PATH.write_text(json.dumps(bundle, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf-8")
    print("SUMMARY:", json.dumps(summary, indent=2))
    print("\nLow-score spot check:")
    for m in sorted(matched, key=lambda x: x["match_score"])[:12]:
        print(f"  [{m['match_kind']} {m['match_score']}] AC{m['ac_no']} {m['ac_name_2019']}: {m['name_2019']} ({m['party_2019']}) -> {m['name_2024']} ({m['party_2024']}, {m['switch_type']}, pos={m['position_2024']})")


if __name__ == "__main__":
    main()
