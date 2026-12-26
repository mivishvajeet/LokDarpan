"""Extract official Census 2011 Primary Census Abstract (PCA) district indicators
for all 35 Maharashtra districts (Palghar grouped within Thane, matching Census 2011
and DataMeet 2011_Dist / India_AC).

Source: Office of the Registrar General & Census Commissioner, India (Census 2011 PCA),
mirrored via GitHub nishusharma1608/India-Census-2011-Analysis.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pandas as pd

RAW_PCA = Path("data/raw/india_districts_census_2011_pca.csv")
PROCESSED_DIR = Path("data/processed")

DISTRICT_ALIAS = {
    "Ahmadnagar": "Ahilyanagar",
    "Aurangabad": "Chhatrapati Sambhajinagar",
    "Bid": "Beed",
    "Buldana": "Buldhana",
    "Gondiya": "Gondia",
    "Mumbai": "Mumbai City",
    "Osmanabad": "Dharashiv",
    "Raigarh": "Raigad",
}


def _pct(num: float, den: float) -> float | None:
    if not den or den <= 0:
        return None
    return round((float(num) / float(den)) * 100.0, 2)


def extract_census_pca() -> dict[str, Any]:
    if not RAW_PCA.exists():
        return {"districts": [], "state_totals": {}}

    df = pd.read_csv(RAW_PCA)
    mh = df[df["State name"].str.upper() == "MAHARASHTRA"].copy()

    rows: list[dict[str, Any]] = []
    for _, r in mh.iterrows():
        raw_dist = str(r["District name"]).strip()
        dist = DISTRICT_ALIAS.get(raw_dist, raw_dist)
        pop = float(r["Population"])
        hh = float(r["Households"])
        workers = float(r["Workers"])
        cultivators = float(r["Cultivator_Workers"])
        ag_workers = float(r["Agricultural_Workers"])

        rows.append({
            "district": dist,
            "census_2011_name": raw_dist,
            "population": int(r["Population"]),
            "households": int(r["Households"]),
            "sc_count": int(r["SC"]),
            "sc_pct": _pct(r["SC"], pop),
            "st_count": int(r["ST"]),
            "st_pct": _pct(r["ST"], pop),
            "hindu_pct": _pct(r["Hindus"], pop),
            "muslim_pct": _pct(r["Muslims"], pop),
            "buddhist_pct": _pct(r["Buddhists"], pop),
            "christian_pct": _pct(r["Christians"], pop),
            "jain_pct": _pct(r["Jains"], pop),
            "sikh_pct": _pct(r["Sikhs"], pop),
            "literacy_total_pop_pct": _pct(r["Literate"], pop),
            "cultivator_pct_workers": _pct(cultivators, workers),
            "agri_labour_pct_workers": _pct(ag_workers, workers),
            "farm_worker_pct_workers": _pct(cultivators + ag_workers, workers),
            "other_worker_pct_workers": _pct(r["Other_Workers"], workers),
            "lpg_png_hh_pct": _pct(r["LPG_or_PNG_Households"], hh),
            "electricity_hh_pct": _pct(r["Housholds_with_Electric_Lighting"], hh),
            "internet_hh_pct": _pct(r["Households_with_Internet"], hh),
            "latrine_hh_pct": _pct(r["Having_latrine_facility_within_the_premises_Total_Households"], hh),
            "graduate_pct_pop": _pct(r["Graduate_Education"], pop),
            "rural_hh_pct": _pct(r["Rural_Households"], hh),
        })

    rows.sort(key=lambda x: x["district"])
    tot_pop = float(mh["Population"].sum())
    tot_hh = float(mh["Households"].sum())
    tot_w = float(mh["Workers"].sum())

    payload = {
        "source_name": "Census of India 2011 — Primary Census Abstract (District Tables)",
        "source_url": "https://censusindia.gov.in/",
        "mirror_url": "https://github.com/nishusharma1608/India-Census-2011-Analysis",
        "note": "Official Census 2011 counts across 35 districts (Palghar was carved out of Thane in 2014). District-level only — never copied down as constituency-exact estimates.",
        "state_totals": {
            "population": int(tot_pop),
            "sc_pct": _pct(mh["SC"].sum(), tot_pop),
            "st_pct": _pct(mh["ST"].sum(), tot_pop),
            "hindu_pct": _pct(mh["Hindus"].sum(), tot_pop),
            "muslim_pct": _pct(mh["Muslims"].sum(), tot_pop),
            "buddhist_pct": _pct(mh["Buddhists"].sum(), tot_pop),
            "christian_pct": _pct(mh["Christians"].sum(), tot_pop),
            "jain_pct": _pct(mh["Jains"].sum(), tot_pop),
            "sikh_pct": _pct(mh["Sikhs"].sum(), tot_pop),
            "cultivator_pct_workers": _pct(mh["Cultivator_Workers"].sum(), tot_w),
            "agri_labour_pct_workers": _pct(mh["Agricultural_Workers"].sum(), tot_w),
            "lpg_png_hh_pct": _pct(mh["LPG_or_PNG_Households"].sum(), tot_hh),
            "electricity_hh_pct": _pct(mh["Housholds_with_Electric_Lighting"].sum(), tot_hh),
            "internet_hh_pct": _pct(mh["Households_with_Internet"].sum(), tot_hh),
            "latrine_hh_pct": _pct(mh["Having_latrine_facility_within_the_premises_Total_Households"].sum(), tot_hh),
        },
        "districts": rows,
    }
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    (PROCESSED_DIR / "census_2011_pca.json").write_text(
        json.dumps(payload, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf-8"
    )
    return payload
