"""Extract structured datasets from downloaded MyNeta HTML, Sugar Commissionerate HTML, and TCPD IED/PPI CSVs."""

from __future__ import annotations

import json
import re
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

import pandas as pd

RAW_DIR = Path("data/raw")
PROCESSED_DIR = Path("data/processed")


def _strip_tags(s: str) -> str:
    txt = re.sub(r"<[^>]+>", " ", s)
    txt = txt.replace("&nbsp;", " ").replace("&amp;", "&").replace("&#039;", "'").replace("&quot;", '"')
    return re.sub(r"\s+", " ", txt).strip()


def _parse_inr(text: str) -> int | None:
    """Parse 'Rs 1,46,62,411 ~ 1 Crore+' -> 14662411."""
    if not text:
        return None
    m = re.search(r"Rs\s*([\d,]+)", text, re.I)
    if m:
        digits = m.group(1).replace(",", "")
        try:
            return int(digits)
        except ValueError:
            return None
    if re.search(r"\bNil\b|\b0\b", text, re.I):
        return 0
    return None


def norm_ac_key_name(s: str) -> str:
    """Normalize constituency names for matching MyNeta HTML to ECI/TCPD AC names."""
    if not s:
        return ""
    x = s.upper()
    x = re.sub(r":\s*BYE\s*ELECTION.*$", "", x)
    x = re.sub(r"\((SC|ST|GEN|BYE.*?)\)", "", x)
    x = re.sub(r"[^A-Z0-9 ]+", " ", x)
    x = re.sub(r"\s+", " ", x).strip()
    aliases = {
        "AAKOLA WEST": "AKOLA WEST",
        "AHMEDNAGAR CITY": "AHMEDNAGAR",
        "AHMADNAGAR CITY": "AHMEDNAGAR",
        "AHMEDPUR": "AHMADPUR",
        "AMBARNATH": "AMBERNATH",
        "AMRAWATI": "AMRAVATI",
        "AURANGABAD CENTRAL": "AURANGABAD CENTRAL",
        "AURANGABAD EAST": "AURANGABAD EAST",
        "AURANGABAD WEST": "AURANGABADWEST",
        "BRAMHAPURI": "BRAHMAPURI",
        "CHANDWAD": "CHANDVAD",
        "DHAISAR": "DAHISAR",
        "GANSAVANGI": "GHANSAWANGI",
        "GHANSAVANGI": "GHANSAWANGI",
        "KHANPUR": "KHANAPUR",
        "MANKHURD SHIVAJINAGAR": "MANKHURD SHIVAJI NAGAR",
        "MEERA BHAYANDAR": "MIRA BHAYANDAR",
        "MUMBA DEVI": "MUMBA DEVI",
        "MUMBADEVI": "MUMBA DEVI",
        "OMERGA": "UMARGA",
        "PHOLAMBARI": "PHULAMBRI",
        "SANGMNER": "SANGAMNER",
        "SANGOLA": "SANGOLE",
        "SINDAKHEDA": "SINDKHEDA",
        "SINDHKHEDA": "SINDKHEDA",
        "SINDHKHED RAJA": "SINDKHED RAJA",
        "GONDIA": "GONDIYA",
        "GONDIYA": "GONDIYA",
        "VARSOVA": "VERSOVA",
        "VEKRAMGRTH": "VIKRAMGAD",
    }
    return aliases.get(x, x)


def parse_myneta_winners() -> dict[int, list[dict[str, Any]]]:
    """Parse ADR/MyNeta winners tables for 2014, 2019, and 2024."""
    out: dict[int, list[dict[str, Any]]] = {}
    for yr in (2014, 2019, 2024):
        p = RAW_DIR / f"myneta_{yr}_winners.html"
        if not p.exists():
            out[yr] = []
            continue
        html = p.read_text(encoding="utf-8", errors="replace")
        tables = re.findall(r"<table[^>]*>.*?</table>", html, re.S)
        if not tables:
            out[yr] = []
            continue
        big = max(tables, key=len)
        trs = re.findall(r"<tr[^>]*>(.*?)</tr>", big, re.S)
        rows = []
        for tr in trs[1:]:
            tds = re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)
            if len(tds) < 8:
                continue
            cand = _strip_tags(tds[1])
            const = _strip_tags(tds[2])
            party = _strip_tags(tds[3])
            crim_raw = _strip_tags(tds[4])
            edu = _strip_tags(tds[5])
            assets_raw = _strip_tags(tds[6])
            liab_raw = _strip_tags(tds[7])
            try:
                crim = int(re.sub(r"[^\d]", "", crim_raw)) if re.search(r"\d", crim_raw) else 0
            except ValueError:
                crim = None
            rows.append({
                "year": yr,
                "candidate_name": cand,
                "constituency_raw": const,
                "constituency_norm": norm_ac_key_name(const),
                "party_raw": party,
                "pending_criminal_cases": crim,
                "education": edu if edu else None,
                "declared_assets_inr": _parse_inr(assets_raw),
                "liabilities_inr": _parse_inr(liab_raw),
                "assets_label": assets_raw.split("~")[-1].strip() if "~" in assets_raw else assets_raw,
            })
        out[yr] = rows
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    (PROCESSED_DIR / "myneta_winners.json").write_text(
        json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    return out


def parse_mahasugar() -> dict[str, Any]:
    """Parse official Maharashtra Sugar Commissionerate factories & 2011-2025/26 stats."""
    dist_mr = {
        "कोल्हापूर": "Kolhapur", "कोल्हापुर": "Kolhapur",
        "सांगली": "Sangli", "सातारा": "Satara", "फलटण": "Satara", "खटाव": "Satara",
        "पुणे": "Pune", "सोलापूर": "Solapur", "बार्शी": "Solapur",
        "अहमदनगर": "Ahilyanagar", "अहिल्यानगर": "Ahilyanagar",
        "नाशिक": "Nashik", "धुळे": "Dhule", "नंदुरबार": "Nandurbar", "नंदूर": "Nandurbar",
        "जळगाव": "Jalgaon",
        "औरंगाबाद": "Chhatrapati Sambhajinagar", "संभाजीनगर": "Chhatrapati Sambhajinagar",
        "जालना": "Jalna", "बीड": "Beed", "लातूर": "Latur",
        "उस्मानाबाद": "Dharashiv", "धाराशिव": "Dharashiv", "तुळजाभवानी": "Dharashiv",
        "नांदेड": "Nanded", "परभणी": "Parbhani", "हिंगोली": "Hingoli",
        "बुलढाणा": "Buldhana", "अकोला": "Akola", "वाशिम": "Washim",
        "अमरावती": "Amravati", "यवतमाळ": "Yavatmal", "वर्धा": "Wardha",
        "नागपूर": "Nagpur", "भंडारा": "Bhandara", "गोंदिया": "Gondia",
        "चंद्रपूर": "Chandrapur", "गडचिरोली": "Gadchiroli",
        "ठाणे": "Thane", "रायगड": "Raigad", "रत्नागिरी": "Ratnagiri", "सिंधुदुर्ग": "Sindhudurg",
    }

    factories_path = RAW_DIR / "mahasugar_factories.html"
    factories: list[dict[str, Any]] = []
    by_district: dict[str, dict[str, Any]] = defaultdict(lambda: {"factories": 0, "total_tcd": 0})
    unmatched = 0

    if factories_path.exists():
        html = factories_path.read_text(encoding="utf-8", errors="replace")
        trs = re.findall(r"<tr[^>]*>(.*?)</tr>", html, re.S)
        for tr in trs:
            cs = [_strip_tags(x) for x in re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)]
            if len(cs) >= 5 and cs[0].isdigit():
                name_addr = cs[1]
                reg_date = cs[2] if len(cs) > 2 else None
                tcd_raw = re.sub(r"[^\d]", "", cs[3]) if len(cs) > 3 else ""
                tcd = int(tcd_raw) if tcd_raw else None
                plant_code = cs[4] if len(cs) > 4 else None
                dist = None
                for k, v in dist_mr.items():
                    if k in name_addr:
                        dist = v
                        break
                if not dist:
                    unmatched += 1
                    continue
                by_district[dist]["factories"] += 1
                if tcd:
                    by_district[dist]["total_tcd"] += tcd
                factories.append({
                    "name": name_addr,
                    "district": dist,
                    "reg_date": reg_date,
                    "tcd": tcd,
                    "plant_code": plant_code,
                })

    # Parse sugar stats summary table
    stat_rows: list[dict[str, Any]] = []
    stat_years: list[str] = []
    stat_path = RAW_DIR / "mahasugar_stat.html"
    if stat_path.exists():
        html = stat_path.read_text(encoding="utf-8", errors="replace")
        trs = re.findall(r"<tr[^>]*>(.*?)</tr>", html, re.S)
        for tr in trs:
            cs = [_strip_tags(x) for x in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", tr, re.S)]
            if not cs:
                continue
            if cs[0].lower().startswith("sr") and len(cs) > 3:
                stat_years = cs[2:]
            elif cs[0].isdigit() and stat_years and len(cs) >= len(stat_years) + 2:
                vals = {}
                for i, yr in enumerate(stat_years):
                    raw_v = cs[2 + i].replace(",", "").strip()
                    try:
                        vals[yr] = float(raw_v) if "." in raw_v else int(raw_v)
                    except ValueError:
                        vals[yr] = raw_v or None
                stat_rows.append({"metric": cs[1], "values": vals})

    district_list = sorted(
        [{"district": d, "factories": v["factories"], "total_tcd": v["total_tcd"]} for d, v in by_district.items()],
        key=lambda x: -x["factories"],
    )
    payload = {
        "source_name": "Sugar Commissionerate, Government of Maharashtra (mahasugar.in)",
        "source_url": "https://mahasugar.in/sugar-factories.php",
        "retrieved_on": "2026-12-26",
        "total_factories_parsed": len(factories),
        "unmatched_rows": unmatched,
        "by_district": district_list,
        "time_series_years": stat_years,
        "time_series_metrics": stat_rows,
        "note": "Official registered cooperative sugar factory list kept strictly at DISTRICT level (never fabricated onto individual AC seats without taluka-level polygon crosswalk).",
    }
    (PROCESSED_DIR / "sugar_economy.json").write_text(
        json.dumps(payload, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf-8"
    )
    return payload


def parse_bombay_1957_and_ppi() -> dict[str, Any]:
    """Summarize 1952 & 1957 Bombay State elections (pre-bifurcation) + Maharashtra PPI count."""
    ied_p = RAW_DIR / "TCPD_IED_1951-62.csv"
    bombay_summary: list[dict[str, Any]] = []
    if ied_p.exists():
        ied = pd.read_csv(ied_p, low_memory=False)
        bm = ied[(ied["State_Name"] == "Bombay") & (ied["Election_Type"] == "AE")].copy()
        for yr, g in bm.groupby("Year"):
            winners = g[g["Winner"] == 1] if "Winner" in g.columns else g
            top_parties = Counter(winners["Party"].fillna("IND").astype(str)).most_common(6)
            bombay_summary.append({
                "year": int(yr),
                "total_candidates": int(len(g)),
                "constituencies": int(g["Constituency_No"].nunique()),
                "top_parties": [{"party": p, "seats": int(n)} for p, n in top_parties],
                "note": "Pre-bifurcation Bombay State Assembly (Maharashtra + Gujarat). The 1st Maharashtra Assembly (formed 1 May 1960) was constituted from the Marathi-speaking constituencies of the 1957 Bombay State election.",
            })

    ppi_p = RAW_DIR / "TCPD_PPI_1962_2021.csv"
    mh_ppi_count = 0
    if ppi_p.exists():
        ppi = pd.read_csv(ppi_p, low_memory=False)
        mh_ppi_count = int(ppi["State_Name"].astype(str).str.upper().str.contains("MAHARASHTRA", na=False).sum())

    payload = {
        "bombay_elections": bombay_summary,
        "tcpd_ppi_maharashtra_parties": mh_ppi_count,
        "source_name": "TCPD Indian Elections Dataset 1951-62 & PPI 1962-2021",
        "source_url": "https://github.com/tcpd/IndianElectionsDataset_1951-to-1962",
    }
    (PROCESSED_DIR / "bombay_1957.json").write_text(
        json.dumps(payload, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf-8"
    )
    return payload
