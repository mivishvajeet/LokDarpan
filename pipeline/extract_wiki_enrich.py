"""Extract Census 2011 district demographics + full 42-minister Third Fadnavis Ministry & Guardian Ministers."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

RAW_DIR = Path("data/raw")
PROCESSED_DIR = Path("data/processed")

DISTRICT_NORM = {
    "ahmednagar": "Ahilyanagar",
    "ahilya nagar": "Ahilyanagar",
    "ahilyanagar": "Ahilyanagar",
    "aurangabad": "Chhatrapati Sambhajinagar",
    "chhatrapati sambhaji nagar": "Chhatrapati Sambhajinagar",
    "chhatrapati sambhajinagar": "Chhatrapati Sambhajinagar",
    "osmanabad": "Dharashiv",
    "dharashiv": "Dharashiv",
    "mumbai city": "Mumbai City",
    "mumbai": "Mumbai City",
    "mumbai suburban": "Mumbai Suburban",
    "bid": "Beed",
    "beed": "Beed",
    "buldana": "Buldhana",
    "buldhana": "Buldhana",
    "gondiya": "Gondia",
    "gondia": "Gondia",
    "raigarh": "Raigad",
    "raigad": "Raigad",
    "garhchiroli": "Gadchiroli",
    "gadchiroli": "Gadchiroli",
}


def _strip(s: str) -> str:
    txt = re.sub(r"<sup[^>]*>.*?</sup>", "", s, flags=re.S)
    txt = re.sub(r"<br\s*/?>", " · ", txt, flags=re.I)
    txt = re.sub(r"<[^>]+>", " ", txt)
    txt = txt.replace("&nbsp;", " ").replace("&amp;", "&").replace("&#8194;", " ").replace("&#91;", "[").replace("&#93;", "]")
    txt = re.sub(r"\[\d+\]", "", txt)
    return re.sub(r"\s+", " ", txt).strip(" ·")


def _norm_dist(raw: str) -> str:
    s = _strip(raw).lower().strip()
    return DISTRICT_NORM.get(s, _strip(raw))


def _to_float(s: str) -> float | None:
    m = re.search(r"[\d,]+(?:\.\d+)?", s)
    if not m:
        return None
    try:
        return float(m.group(0).replace(",", ""))
    except ValueError:
        return None


def _to_int(s: str) -> int | None:
    v = _to_float(s)
    return int(round(v)) if v is not None else None


def extract_census_districts() -> list[dict[str, Any]]:
    p = RAW_DIR / "wiki_mh_districts.json"
    if not p.exists():
        return []
    html = json.loads(p.read_text(encoding="utf-8"))["parse"]["text"]["*"]
    tables = re.findall(r'<table[^>]*class="[^"]*wikitable[^"]*"[^>]*>.*?</table>', html, re.S)
    if len(tables) < 2:
        return []
    trs = re.findall(r"<tr[^>]*>(.*?)</tr>", tables[1], re.S)
    rows: list[dict[str, Any]] = []
    for tr in trs[1:]:
        cs = [_strip(c) for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", tr, re.S)]
        if len(cs) < 13 or not cs[0].isdigit():
            continue
        rows.append({
            "district": _norm_dist(cs[1]),
            "code": cs[2],
            "formed": cs[3],
            "division": cs[5],
            "area_km2": _to_float(cs[6]),
            "population_2011": _to_int(cs[7]),
            "state_pop_share_pct": _to_float(cs[8]),
            "density_per_km2": _to_float(cs[9]),
            "urban_pct": _to_float(cs[10]),
            "literacy_pct": _to_float(cs[11]),
            "sex_ratio": _to_int(cs[12]),
            "tehsils": _to_int(cs[13]) if len(cs) > 13 else None,
            "source_name": "Census 2011 (via Wikipedia List of districts of Maharashtra)",
            "source_url": "https://en.wikipedia.org/wiki/List_of_districts_of_Maharashtra",
        })
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    (PROCESSED_DIR / "district_demographics.json").write_text(
        json.dumps(rows, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf-8"
    )
    return rows


def extract_fadnavis3_full() -> dict[str, Any]:
    p = RAW_DIR / "wiki_fadnavis3.json"
    if not p.exists():
        return {"ministers_by_district": [], "zero_minister_districts": [], "guardian_ministers": [], "roster": []}
    html = json.loads(p.read_text(encoding="utf-8"))["parse"]["text"]["*"]
    tables = re.findall(r'<table[^>]*class="[^"]*wikitable[^"]*"[^>]*>.*?</table>', html, re.S)

    roster: list[dict[str, Any]] = []
    if len(tables) >= 1:
        trs = re.findall(r"<tr[^>]*>(.*?)</tr>", tables[0], re.S)
        for tr in trs[1:]:
            cs = [_strip(c) for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", tr, re.S)]
            if len(cs) >= 5:
                party = cs[-1].strip()
                left = cs[-3].strip() if len(cs) >= 6 else cs[3].strip()
                took = cs[-4].strip() if len(cs) >= 6 else cs[2].strip()
                minister = cs[1].strip()
                portfolio = cs[0].strip()
                if not minister or minister.lower() in ("vacant", "portfolio"):
                    continue
                if party not in ("BJP", "SHS", "NCP", "IND"):
                    # Fallback for colspan tables
                    m_p = re.search(r"\b(BJP|SHS|NCP)\b", " ".join(cs))
                    party = m_p.group(1) if m_p else party
                roster.append({
                    "minister": minister,
                    "portfolio": portfolio,
                    "took_office": took,
                    "left_office": left if left.lower() != "incumbent" else None,
                    "party": party,
                })

    guardian: list[dict[str, Any]] = []
    if len(tables) >= 3:
        trs = re.findall(r"<tr[^>]*>(.*?)</tr>", tables[2], re.S)
        for tr in trs[1:]:
            cs = [_strip(c) for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", tr, re.S)]
            if len(cs) >= 4:
                guardian.append({
                    "district": _norm_dist(cs[0]),
                    "minister": cs[1],
                    "took_office": cs[2],
                    "left_office": cs[3] if cs[3].lower() != "incumbent" else None,
                    "party": cs[-1] if cs[-1] in ("BJP", "SHS", "NCP") else None,
                })

    by_dist: list[dict[str, Any]] = []
    zero_dists: list[str] = []
    if len(tables) >= 6:
        trs = re.findall(r"<tr[^>]*>(.*?)</tr>", tables[5], re.S)
        for tr in trs[1:]:
            cs = [_strip(c) for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", tr, re.S)]
            if len(cs) < 3 or cs[0].lower() == "total":
                continue
            dname = _norm_dist(cs[0])
            cnt = _to_int(cs[1]) or 0
            mins = [m.strip() for m in cs[2].split(" · ") if m.strip()] if cs[2] else []
            by_dist.append({"district": dname, "count": cnt, "ministers": mins})
            if cnt == 0:
                zero_dists.append(dname)

    payload = {
        "source_name": "Third Fadnavis Ministry (Wikipedia / Maharashtra Gazette)",
        "source_url": "https://en.wikipedia.org/wiki/Third_Fadnavis_ministry",
        "retrieved_on": "2026-12-26",
        "total_ministers_tracked": sum(d["count"] for d in by_dist),
        "ministers_by_district": by_dist,
        "zero_minister_districts": sorted(zero_dists),
        "guardian_ministers": [g for g in guardian if not g["left_office"]],
        "roster": roster,
    }
    (PROCESSED_DIR / "fadnavis3_full.json").write_text(
        json.dumps(payload, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf-8"
    )
    return payload
