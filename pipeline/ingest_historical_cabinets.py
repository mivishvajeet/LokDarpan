"""Parse all 29 historical Maharashtra ministries (1960–2014) from fetched Wikipedia HTML tables."""
from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

RAW_PATH = Path("data/raw/wiki_hist_ministries_parsed.json")
OUT_PATH = Path("frontend/public/data/cabinets_historical_1960_2013.json")

PARTY_NORM = {
    "SS": "SHS",
    "SHS": "SHS",
    "INC": "INC",
    "INC(I)": "INC",
    "INC(U)": "INC(U)",
    "INC(S)": "INC(S)",
    "INC(R)": "INC",
    "NCP": "NCP",
    "BJP": "BJP",
    "JP": "JNP",
    "JNP": "JNP",
    "PWP": "PWPI",
    "PWPI": "PWPI",
    "RPI": "RPI",
    "IND": "IND",
    "PDF": "PDF",
}

DATE_RE = re.compile(r"\b\d{1,2}\s+[A-Za-z]+\s+\d{4}\b")
RANK_WORDS = (
    "Chief Minister",
    "Deputy Chief Minister",
    "Cabinet Minister",
    "Minister of State",
    "Minister of ",
    "Deputy Minister",
)


def _clean_text(s: str) -> str:
    s = re.sub(r"\[[^\]]*\]", "", str(s or ""))
    return re.sub(r"\s+", " ", s).strip()


def _normalize_party(raw: str) -> str:
    p = _clean_text(raw).upper().replace(".", "")
    if p in PARTY_NORM:
        return PARTY_NORM[p]
    for k, v in PARTY_NORM.items():
        if p.startswith(k + " ") or p == k:
            return v
    if "CONGRESS" in p and "NATIONALIST" in p:
        return "NCP"
    if "CONGRESS" in p:
        return "INC"
    if "SHIV SENA" in p:
        return "SHS"
    if "BHARATIYA JANATA" in p or p == "BJP":
        return "BJP"
    if "JANATA" in p:
        return "JNP"
    if "PEASANTS" in p:
        return "PWPI"
    return p[:12] if p else "Not available"


def _portfolio_weight(rank: str, portfolio: str) -> int:
    txt = f"{rank} {portfolio}".lower()
    if "minister of state" in txt or "deputy minister" in txt:
        return 1
    if any(k in txt for k in ("chief minister", "home", "finance", "urban development", "revenue", "irrigation", "water resources")):
        return 3
    if any(k in txt for k in ("public works", "industries", "agriculture", "rural development", "health", "excise")):
        return 2
    return 1


def _is_date_cell(s: str) -> bool:
    return bool(DATE_RE.search(s)) or s.lower() in {"present", "incumbent"}


def _looks_like_portfolio_col0(s: str) -> bool:
    if any(w.lower() in s.lower() for w in RANK_WORDS):
        return True
    return len(s) > 42


def _extract_rank_and_portfolio(txt: str) -> tuple[str, str]:
    t = _clean_text(txt)
    for rw, norm in [
        ("Deputy Chief Minister", "Deputy CM"),
        ("Chief Minister", "CM"),
        ("Minister of State", "MoS"),
        ("Deputy Minister", "MoS"),
        ("Cabinet Minister", "Cabinet"),
    ]:
        if rw.lower() in t.lower():
            rest = re.sub(re.escape(rw), "", t, count=1, flags=re.I).strip(" :;-–—")
            return norm, rest or t
    if t.lower().startswith("minister of "):
        return "Cabinet", t
    return "Cabinet", t


def parse_ministry_rows(title: str, raw_rows: list[list[str]]) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    last_rank = "Cabinet"
    last_portfolio = ""
    seen: set[tuple[str, str, str, str]] = set()

    for raw in raw_rows:
        cols = [_clean_text(c) for c in raw]
        if len(cols) < 3:
            continue
        joined = " ".join(cols).lower()
        if any(bad in joined for bad in ("portrait", "total", "party", "cabinet minister(s)", "minister of state(s)")) and len(cols[0]) < 20 and not _is_date_cell(" ".join(cols)):
            continue
        if cols[0].lower() in {"no.", "sr. no.", "s.no", "office", "portfolio", "name", "minister", "#"}:
            continue

        # Format C: [Name, Rank, Start, End] (e.g. P. K. Sawant caretaker)
        if len(cols) == 4 and "chief minister" in cols[1].lower() and _is_date_cell(cols[2]):
            name = cols[0]
            rank, portfolio = _extract_rank_and_portfolio(cols[1])
            term_start, term_end, party_raw = cols[2], cols[3], "INC"
        # Format D: [SrNo, Name, Constituency, Portfolio, Party, ...] (First Pawar 1978) or [SrNo, Name, Portfolio, Party?, ...] (Fourth Pawar 1993)
        elif cols[0].isdigit() and len(cols) >= 3 and not _is_date_cell(cols[1]):
            # Skip Guardian Minister district rows (e.g. ['01', 'Ahmednagar', 'Shivajirao Moghe', ...])
            if len(cols) >= 3 and (cols[1].lower() in {"ahmednagar", "akola", "amravati", "aurangabad", "beed", "bhandara", "buldhana", "chandrapur", "dhule", "gadchiroli", "gondia", "hingoli", "jalgaon", "jalna", "kolhapur", "latur", "mumbai city", "mumbai suburban", "nagpur", "nanded", "nandurbar", "nashik", "osmanabad", "parbhani", "pune", "raigad", "ratnagiri", "sangli", "satara", "sindhudurg", "solapur", "thane", "wardha", "washim", "yavatmal"}):
                continue
            name = cols[1]
            rank = "CM" if int(cols[0]) == 1 else "Cabinet"
            if len(cols) >= 5 and len(cols[2]) < 32 and len(cols[3]) > 20:
                portfolio = cols[3]
                party_raw = cols[4]
            else:
                portfolio = cols[2]
                party_raw = cols[3] if len(cols) >= 4 else "INC"
            term_start, term_end = "Not available", "Not available"
        # Detect Format B: [Name, Rank, Portfolio, Start, End, Party]
        elif len(cols) >= 6 and any(rk in cols[1].lower() for rk in ("chief minister", "cabinet", "minister of state", "deputy minister")) and _is_date_cell(cols[3]):
            name = cols[0]
            rank, _ = _extract_rank_and_portfolio(cols[1])
            portfolio = cols[2]
            term_start, term_end, party_raw = cols[3], cols[4], cols[5]
        # Detect Format A main row: [Portfolio/Rank, Name, Start, End, (blank), Party, ...]
        elif len(cols) >= 5 and _looks_like_portfolio_col0(cols[0]) and _is_date_cell(cols[2]):
            rank, portfolio = _extract_rank_and_portfolio(cols[0])
            name = cols[1]
            term_start, term_end = cols[2], cols[3]
            # Handle trailing rank column (e.g. Second Yashwantrao Chavan has [..., 'INC', 'Chief Minister'])
            party_raw = ""
            for cand_p in cols[4:]:
                if cand_p and not _is_date_cell(cand_p) and "minister" not in cand_p.lower():
                    party_raw = cand_p
                    break
            last_rank, last_portfolio = rank, portfolio
        # Detect Format A continuation row (rowspan): [Name, Start, End, (blank), Party]
        elif len(cols) >= 4 and not _is_date_cell(cols[0]) and _is_date_cell(cols[1]) and last_portfolio:
            rank, portfolio = last_rank, last_portfolio
            name = cols[0]
            term_start, term_end = cols[1], cols[2]
            party_raw = ""
            for cand_p in cols[3:]:
                if cand_p and not _is_date_cell(cand_p) and "minister" not in cand_p.lower():
                    party_raw = cand_p
                    break
        else:
            continue

        if not name or len(name) < 3 or name.isdigit() or _is_date_cell(name):
            continue
        if any(x in name.lower() for x in ("vacant", "president", "none", "acting", "additional charge", "portfolio")):
            if "acting" not in name.lower():
                continue

        # Guard against parsing party column containing dates or blank
        if _is_date_cell(party_raw):
            party_raw = ""
        party = _normalize_party(party_raw)
        key = (name.upper(), rank, term_start, portfolio[:60].upper())
        if key in seen:
            continue
        seen.add(key)

        records.append({
            "minister_name": name,
            "minister_rank": rank,
            "portfolios_held": portfolio[:220] if portfolio else "Not available",
            "portfolio_weight": _portfolio_weight(rank, portfolio),
            "term_start": term_start,
            "term_end": term_end if term_end else "Not available",
            "party": party,
        })
    return records


def main() -> None:
    raw = json.loads(RAW_PATH.read_text(encoding="utf-8"))
    ministries = []
    total_rows = 0
    unique_ministers: set[str] = set()
    party_counts: dict[str, int] = {}

    for title, info in sorted(raw.items(), key=lambda kv: kv[1]["term_start"]):
        parsed = parse_ministry_rows(title, info.get("table_rows", []))
        total_rows += len(parsed)
        for r in parsed:
            unique_ministers.add(r["minister_name"].upper())
            party_counts[r["party"]] = party_counts.get(r["party"], 0) + 1
        cm_row = next((r for r in parsed if r["minister_rank"] == "CM"), None)
        ministries.append({
            "ministry_title": title.replace(" (Maharashtra)", ""),
            "term_start": info["term_start"],
            "cm_name": cm_row["minister_name"] if cm_row else "Not available",
            "cm_party": cm_row["party"] if cm_row else "Not available",
            "entries_count": len(parsed),
            "source_name": "Wikipedia (Maharashtra Council of Ministers archive)",
            "source_url": info["url"],
            "verification_status": "Single source",
            "entries": parsed,
        })

    bundle = {
        "period": "1960–2014",
        "total_ministries": len(ministries),
        "total_portfolio_entries": total_rows,
        "unique_minister_names": len(unique_ministers),
        "party_entry_counts": dict(sorted(party_counts.items(), key=lambda kv: -kv[1])[:12]),
        "note": "Parsed from rendered Wikipedia Council of Ministers tables covering all 29 Maharashtra ministries prior to Fadnavis I (1960–2014). Each ministry links directly to its source page; caste and constituency assignments are omitted where unsourced.",
        "ministries": ministries,
    }
    OUT_PATH.write_text(json.dumps(bundle, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {OUT_PATH}: {len(ministries)} ministries, {total_rows} portfolio entries, {len(unique_ministers)} unique names")
    for m in ministries:
        print(f"  {m['term_start']} | {m['ministry_title']:42s} | {m['entries_count']:3d} rows | CM: {m['cm_name']} ({m['cm_party']})")


if __name__ == "__main__":
    main()
