"""Build normalized State Governance Intelligence database tables and static JSON bundle.

Covers all 33 Maharashtra ministries (1960–2026) + 3 President's Rule periods (36 total).
Preserves all existing tables and raw sources; never invents missing dates, native towns,
castes, or ambiguous historical district assignments.
"""
from __future__ import annotations

import json
import re
import sqlite3
from collections import Counter, defaultdict
from datetime import date, datetime
from pathlib import Path
from typing import Any

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = ROOT / "data" / "exports" / "sattagraph.sqlite"
RAW_DIR = ROOT / "data" / "raw"
DATA_DIR = ROOT / "frontend" / "public" / "data"
OUT_JSON = DATA_DIR / "governance_intelligence.json"

AS_OF_DATE = date(2026, 12, 27)
AS_OF_STR = AS_OF_DATE.isoformat()
STATE_CODE = "MH"

# Canonical 36 Maharashtra districts -> (region, division)
DISTRICT_META: dict[str, tuple[str, str]] = {
    "Ahilyanagar": ("Western Maharashtra", "Nashik"),
    "Pune": ("Western Maharashtra", "Pune"),
    "Satara": ("Western Maharashtra", "Pune"),
    "Sangli": ("Western Maharashtra", "Pune"),
    "Kolhapur": ("Western Maharashtra", "Pune"),
    "Solapur": ("Western Maharashtra", "Pune"),
    "Mumbai City": ("Konkan and Mumbai MMR", "Konkan"),
    "Mumbai Suburban": ("Konkan and Mumbai MMR", "Konkan"),
    "Thane": ("Konkan and Mumbai MMR", "Konkan"),
    "Palghar": ("Konkan and Mumbai MMR", "Konkan"),
    "Raigad": ("Konkan and Mumbai MMR", "Konkan"),
    "Ratnagiri": ("Konkan and Mumbai MMR", "Konkan"),
    "Sindhudurg": ("Konkan and Mumbai MMR", "Konkan"),
    "Nashik": ("North Maharashtra", "Nashik"),
    "Dhule": ("North Maharashtra", "Nashik"),
    "Nandurbar": ("North Maharashtra", "Nashik"),
    "Jalgaon": ("North Maharashtra", "Nashik"),
    "Chhatrapati Sambhajinagar": ("Marathwada", "Aurangabad"),
    "Jalna": ("Marathwada", "Aurangabad"),
    "Beed": ("Marathwada", "Aurangabad"),
    "Latur": ("Marathwada", "Aurangabad"),
    "Dharashiv": ("Marathwada", "Aurangabad"),
    "Nanded": ("Marathwada", "Aurangabad"),
    "Parbhani": ("Marathwada", "Aurangabad"),
    "Hingoli": ("Marathwada", "Aurangabad"),
    "Nagpur": ("Vidarbha", "Nagpur"),
    "Wardha": ("Vidarbha", "Nagpur"),
    "Bhandara": ("Vidarbha", "Nagpur"),
    "Gondia": ("Vidarbha", "Nagpur"),
    "Chandrapur": ("Vidarbha", "Nagpur"),
    "Gadchiroli": ("Vidarbha", "Nagpur"),
    "Amravati": ("Vidarbha", "Amravati"),
    "Akola": ("Vidarbha", "Amravati"),
    "Washim": ("Vidarbha", "Amravati"),
    "Buldhana": ("Vidarbha", "Amravati"),
    "Yavatmal": ("Vidarbha", "Amravati"),
}

DIST_ALIAS = {
    "ahmednagar": "Ahilyanagar",
    "ahilya nagar": "Ahilyanagar",
    "ahilyanagar": "Ahilyanagar",
    "amaravati": "Amravati",
    "amravati": "Amravati",
    "aurangabad": "Chhatrapati Sambhajinagar",
    "chhatrapati sambhajinagar": "Chhatrapati Sambhajinagar",
    "sambhajinagar": "Chhatrapati Sambhajinagar",
    "osmanabad": "Dharashiv",
    "dharashiv": "Dharashiv",
    "gondiya": "Gondia",
    "gondia": "Gondia",
    "garhchiroli": "Gadchiroli",
    "gadchiroli": "Gadchiroli",
    "sholapur": "Solapur",
    "kolaba": "Raigad",
    "kulaba": "Raigad",
    "dhulia": "Dhule",
    "bir": "Beed",
    "bid": "Beed",
    "mumbai": "Mumbai City",
    "greater bombay": "Mumbai City",
    "bombay": "Mumbai City",
    "bombay city": "Mumbai City",
    "bombay suburban": "Mumbai Suburban",
    "thana": "Thane",
    "poona": "Pune",
    "nasik": "Nashik",
    "yeotmal": "Yavatmal",
    "buldana": "Buldhana",
    "chanda": "Chandrapur",
    "ratnagiri": "Ratnagiri",
}

ALL_REGIONS = [
    "Western Maharashtra",
    "Vidarbha",
    "Marathwada",
    "Konkan and Mumbai MMR",
    "North Maharashtra",
]

# Historical end dates for all 29 pre-2014 ministries (cross-checked with cm_regional_gravity)
HIST_TERM_DATES: dict[str, tuple[str, str, int, str]] = {
    "First Yashwantrao Chavan ministry": ("1960-05-01", "1962-03-07", 1957, "INC"),
    "Second Yashwantrao Chavan ministry": ("1962-03-08", "1962-11-19", 1962, "INC"),
    "Kannamwar ministry": ("1962-11-20", "1963-11-24", 1962, "INC"),
    "P. K. Sawant ministry": ("1963-11-25", "1963-12-04", 1962, "INC"),
    "First Vasantrao Naik ministry": ("1963-12-05", "1967-03-01", 1962, "INC"),
    "Second Vasantrao Naik ministry": ("1967-03-01", "1972-03-13", 1967, "INC"),
    "Third Vasantrao Naik ministry": ("1972-03-13", "1975-02-20", 1972, "INC"),
    "First Shankarrao Chavan ministry": ("1975-02-21", "1977-04-16", 1972, "INC"),
    "First Vasantdada Patil ministry": ("1977-04-17", "1978-03-05", 1972, "INC"),
    "Second Vasantdada Patil ministry": ("1978-03-07", "1978-07-18", 1978, "INC(I) + INC(U)"),
    "First Pawar ministry": ("1978-07-18", "1980-02-17", 1978, "PDF (INC-S + JNP + PWPI)"),
    "Antulay ministry": ("1980-06-09", "1982-01-12", 1980, "INC(I)"),
    "Bhosale ministry": ("1982-01-21", "1983-02-01", 1980, "INC(I)"),
    "Third Vasantdada Patil ministry": ("1983-02-02", "1985-03-09", 1980, "INC"),
    "Fourth Vasantdada Patil ministry": ("1985-03-10", "1985-06-01", 1985, "INC"),
    "Nilangekar ministry": ("1985-06-03", "1986-03-06", 1985, "INC"),
    "Second Shankarrao Chavan ministry": ("1986-03-12", "1988-06-25", 1985, "INC"),
    "Second Pawar ministry": ("1988-06-26", "1990-03-04", 1985, "INC"),
    "Third Pawar ministry": ("1990-03-04", "1991-06-25", 1990, "INC"),
    "Sudhakarrao Naik ministry": ("1991-06-25", "1993-02-22", 1990, "INC"),
    "Fourth Pawar ministry": ("1993-03-06", "1995-03-14", 1990, "INC"),
    "Manohar Joshi ministry": ("1995-03-14", "1999-01-31", 1995, "SHS + BJP + Ind"),
    "Narayan Rane ministry": ("1999-02-01", "1999-10-17", 1995, "SHS + BJP + Ind"),
    "First Deshmukh ministry": ("1999-10-18", "2003-01-17", 1999, "Democratic Front (INC+NCP)"),
    "Sushilkumar Shinde ministry": ("2003-01-18", "2004-10-30", 1999, "Democratic Front (INC+NCP)"),
    "Second Deshmukh ministry": ("2004-11-01", "2008-12-05", 2004, "Democratic Front (INC+NCP)"),
    "First Ashok Chavan ministry": ("2008-12-08", "2009-11-06", 2004, "Democratic Front (INC+NCP)"),
    "Second Ashok Chavan ministry": ("2009-11-07", "2010-11-09", 2009, "Democratic Front (INC+NCP)"),
    "Prithviraj Chavan ministry": ("2010-11-11", "2014-09-26", 2009, "Democratic Front (INC+NCP)"),
}

DEPT_RULES: list[tuple[str, tuple[str, ...], int, str]] = [
    ("Home Affairs", ("home affairs", "home ", "home(", "ministry of home", "home"), 3, "Core sovereign portfolio"),
    ("Finance", ("finance",), 3, "State budget and fiscal policy"),
    ("Planning", ("planning",), 2, "Frequently paired with Finance or CM"),
    ("Revenue", ("revenue",), 3, "Land administration & district machinery"),
    ("Urban Development", ("urban development",), 3, "Municipal corporations & metro planning"),
    ("Water Resources & Irrigation", ("irrigation", "water resources", "command area"), 3, "Renamed from Irrigation to Water Resources in the 2000s"),
    ("Public Works", ("public works", "buildings", "communications", "pwd"), 2, "Earlier titled Buildings & Communications"),
    ("Agriculture", ("agriculture", "horticulture"), 2, "Crop policy; Horticulture sometimes separate"),
    ("Rural Development", ("rural development", "panchayat raj", "panchayati"), 2, "Zilla Parishads & rural infrastructure"),
    ("Industries", ("industries", "industry", "mining"), 2, "Industrial policy & MIDC"),
    ("Public Health", ("public health", "health"), 2, "Public health services & hospitals"),
    ("Medical Education", ("medical education", "food and drug", "fda"), 1, "Split from Education/Health into dedicated dept"),
    ("School & General Education", ("school education", "primary education", "education"), 1, "Split into School, Higher & Technical, and Medical Education"),
    ("Higher & Technical Education", ("higher & technical", "higher and technical", "technical education"), 1, "Dedicated portfolio created in modern cabinets"),
    ("Energy & Power", ("power", "energy", "non-conventional", "renewable"), 2, "Power generation & distribution"),
    ("Cooperation & Marketing", ("cooperation", "co-operation", "marketing"), 1, "Cooperatives, sugar mills, APMCs"),
    ("Forests", ("forest",), 1, "Forestry & wildlife conservation"),
    ("Environment & Climate Change", ("environment", "climate change"), 1, "Expanded to Climate Change in 2020"),
    ("Food, Civil Supplies & Consumer", ("civil supplies", "food and civil", "food, civil", "consumer"), 1, "PDS & ration distribution"),
    ("Law & Judiciary", ("law and judiciary", "law & judiciary", "law"), 1, "Often held by CM or senior Cabinet minister"),
    ("Housing", ("housing",), 1, "MHADA, SRA, urban housing"),
    ("State Excise & Prohibition", ("excise", "prohibition"), 2, "Earlier titled Prohibition & Excise"),
    ("Transport & Ports", ("transport", "ports"), 1, "MSRTC, motor vehicles & coastal ports"),
    ("Water Supply & Sanitation", ("water supply", "sanitation"), 1, "Rural/urban drinking water programs"),
    ("Tribal Development", ("tribal",), 1, "Dedicated tribal welfare department"),
    ("Social Justice & Welfare", ("social welfare", "social justice", "special assistance", "backward", "obc", "nomadic", "vimukta", "disability"), 1, "Renamed from Social Welfare to Social Justice & Special Assistance"),
    ("Women & Child Development", ("woman and child", "women & child", "women and child"), 1, "Expanded as a standalone department since the 1990s"),
    ("Minority Development", ("minority", "wakf", "waqf", "aukaf"), 1, "Created as a standalone department in 2008"),
    ("Labour & Skill Development", ("labour", "skill development", "employment"), 1, "Includes Employment Guarantee & Entrepreneurship"),
    ("Relief, Rehabilitation & Disaster", ("relief", "rehabilitation", "disaster", "earthquake"), 1, "Drought, flood & disaster response"),
    ("Animal Husbandry, Dairy & Fisheries", ("animal husbandry", "dairy", "fisheries"), 1, "Livestock, milk cooperatives & fisheries"),
    ("Soil & Water Conservation", ("soil and water", "soil & water", "khar land"), 1, "Watershed & drought-proofing works"),
    ("Textiles", ("textile",), 1, "Spinning mills & powerloom policy"),
    ("General Administration & IPR", ("general administration", "gad", "information and public", "information & public", "protocol", "parliamentary", "legislative affairs"), 2, "Historically held by the Chief Minister"),
    ("IT, Culture, Tourism & Marathi", ("information technology", "cultural", "culture", "tourism", "marathi language", "sports", "youth"), 1, "IT added in modern cabinets; Sports often standalone"),
]
DEPT_WEIGHT = {d[0]: d[2] for d in DEPT_RULES}
DEPT_NOTE = {d[0]: d[3] for d in DEPT_RULES}

# Canonicalize well-known historical name variants & abbreviations
MINISTER_ALIASES: dict[str, str] = {
    "yashwantrao chavan": "Yashwantrao Chavan",
    "y b chavan": "Yashwantrao Chavan",
    "v s page": "V. S. Page",
    "p k sawant": "P. K. Sawant",
    "vasantrao naik": "Vasantrao Naik",
    "v p naik": "Vasantrao Naik",
    "vasantrao naik cm": "Vasantrao Naik",
    "vasantdada patil": "Vasantdada Patil",
    "vasantrao patil": "Vasantdada Patil",
    "vasantrao banduji patil": "Vasantdada Patil",
    "shankarrao chavan": "Shankarrao Chavan",
    "s b chavan": "Shankarrao Chavan",
    "sharad pawar": "Sharad Pawar",
    "sharadchandra pawar": "Sharad Pawar",
    "a r antulay": "A. R. Antulay",
    "abdul rahman antulay": "A. R. Antulay",
    "babasaheb bhosale": "Babasaheb Bhosale",
    "shivajirao patil nilangekar": "Shivajirao Patil Nilangekar",
    "shivajirao nilangekar": "Shivajirao Patil Nilangekar",
    "sudhakarrao naik": "Sudhakarrao Naik",
    "manohar joshi": "Manohar Joshi",
    "narayan rane": "Narayan Rane",
    "vilasrao deshmukh": "Vilasrao Deshmukh",
    "sushilkumar shinde": "Sushilkumar Shinde",
    "ashok chavan": "Ashok Chavan",
    "prithviraj chavan": "Prithviraj Chavan",
    "devendra fadnavis": "Devendra Fadnavis",
    "uddhav thackeray": "Uddhav Thackeray",
    "eknath shinde": "Eknath Shinde",
    "ajit pawar": "Ajit Pawar",
    "ajit anantrao pawar": "Ajit Pawar",
    "sunetra pawar": "Sunetra Pawar",
    "sunetra ajit pawar": "Sunetra Pawar",
    "m d choudhary": "Madhukar Dhanaji Chaudhari",
    "m d chaudhari": "Madhukar Dhanaji Chaudhari",
    "madhukar dhanaji chaudhari": "Madhukar Dhanaji Chaudhari",
    "g b khedkar": "Gopalrao Bajirao Khedkar",
    "gopalrao bajirao khedkar": "Gopalrao Bajirao Khedkar",
    "d s palaspagar": "D. S. Palaspagar",
    "d z palaspagar": "D. S. Palaspagar",
    "n m tidke": "Narendra Mahipati Tidke",
    "narendra mahipati tidke": "Narendra Mahipati Tidke",
    "narendra tidke": "Narendra Mahipati Tidke",
    "y j mohite": "Yashwantrao Mohite",
    "yashwantrao mohite": "Yashwantrao Mohite",
    "rafiq zakaria": "Rafiq Zakaria",
    "rafique zakaria": "Rafiq Zakaria",
    "m g mane": "M. G. Mane",
    "m g maney": "M. G. Mane",
    "s k wankhede": "S. K. Wankhede",
    "pratibha patil": "Pratibha Patil",
    "pratibhatai patil": "Pratibha Patil",
    "chhagan bhujbal": "Chhagan Bhujbal",
    "gulab raghunath patil": "Gulabrao Patil",
    "gulabrao raghunath patil": "Gulabrao Patil",
    "gulabrao patil": "Gulabrao Patil",
    "aditi sunil tatkare": "Aditi Tatkare",
    "aditi tatkare": "Aditi Tatkare",
    "yashomati chandrakant thakur": "Yashomati Thakur",
    "vijay namdevrao wadettiwar": "Vijay Wadettiwar",
    "anil sukhdevrao bonde": "Anil Bonde",
    "sanjay shriram kute": "Sanjay Kute",
    "atul moreshwar save": "Atul Save",
    "atul save": "Atul Save",
    "jayakumar jitendrasinh rawal": "Jayakumar Rawal",
    "jayakumar rawal": "Jayakumar Rawal",
    "dattatray vithoba bharne": "Dattatray Bharne",
    "dattatray bharne": "Dattatray Bharne",
    "chandrakant dada patil": "Chandrakant Patil",
    "chandrakant patil": "Chandrakant Patil",
    "pankaja munde": "Pankaja Munde",
    "dhananjay munde": "Dhananjay Munde",
    "hasan mushrif": "Hasan Mushrif",
    "uday samant": "Uday Samant",
    "girish mahajan": "Girish Mahajan",
    "radhakrishna vikhe patil": "Radhakrishna Vikhe Patil",
    "chandrashekhar bawankule": "Chandrashekhar Bawankule",
    "dadaji bhuse": "Dadaji Bhuse",
    "dada bhuse": "Dadaji Bhuse",
    "ganesh naik": "Ganesh Naik",
    "ashok uike": "Ashok Uike",
    "sanjay rathod": "Sanjay Rathod",
    "mangal prabhat lodha": "Mangal Prabhat Lodha",
    "mangal lodha": "Mangal Prabhat Lodha",
    "ashish shelar": "Ashish Shelar",
    "sudhir mungantiwar": "Sudhir Mungantiwar",
    "dilip walse patil": "Dilip Walse-Patil",
    "dilip walse-patil": "Dilip Walse-Patil",
    "balasaheb thorat": "Balasaheb Thorat",
    "jayant patil": "Jayant Patil",
    "eknath khadse": "Eknath Khadse",
    "ravindra chavan": "Ravindra Chavan",
    "shambhuraj desai": "Shambhuraj Desai",
    "deepak kesarkar": "Deepak Kesarkar",
    "suresh khade": "Suresh Khade",
    "subhash desai": "Subhash Desai",
    "nitin raut": "Nitin Raut",
    "rajesh tope": "Rajesh Tope",
    "jitendra awhad": "Jitendra Awhad",
    "nawab malik": "Nawab Malik",
    "amit deshmukh": "Amit Deshmukh",
    "aaditya thackeray": "Aaditya Thackeray",
    "varsha gaikwad": "Varsha Gaikwad",
    "sunil kedar": "Sunil Chhatrapal Kedar",
    "sunil chhatrapal kedar": "Sunil Chhatrapal Kedar",
    "satej patil": "Satej Patil",
    "vishwajeet kadam": "Vishwajeet Kadam",
    "abdul sattar": "Abdul Sattar",
    "abdul sattar abdul nabi": "Abdul Sattar",
    "sandipanrao bhumre": "Sandipanrao Bhumre",
    "tanaji sawant": "Tanaji Sawant",
    "dharmarao baba aatram": "Dharmarao Baba Aatram",
    "dhramrao aatram": "Dharmarao Baba Aatram",
    "anil bhaidas patil": "Anil Patil",
    "anil patil": "Anil Patil",
    "sanjay bansode": "Sanjay Bansode",
    "vijaykumar gavit": "Vijaykumar Gavit",
    "vijaykumar krishnarao gavit": "Vijaykumar Gavit",
    "prakashrao abitkar": "Prakashrao Abitkar",
    "narhari zirwal": "Narhari Zirwal",
    "manikrao kokate": "Manikrao Kokate",
    "bharatshet gogawale": "Bharatshet Gogawale",
    "makrand jadhav": "Makrand Jadhav - Patil",
    "makrand jadhav - patil": "Makrand Jadhav - Patil",
    "nitesh rane": "Nitesh Rane",
    "akash fundkar": "Akash Fundkar",
    "babasaheb patil": "Babasaheb Patil",
    "pankaj bhoyar": "Pankaj Bhoyar",
    "meghana bordikar": "Meghana Bordikar",
    "ashish jaiswal": "Ashish Jaiswal",
    "yogesh kadam": "Yogesh Kadam",
    "madhuri misal": "Madhuri Misal",
    "indranil naik": "Indranil Naik",
    "sanjay savkare": "Sanjay Savkare",
    "sanjay shirsat": "Sanjay Shirsat",
    "pratap sarnaik": "Pratap Sarnaik",
    "shivendra raje bhosale": "Shivendra Raje Bhosale",
    "jaykumar gore": "Jaykumar Gore",
    "gopinath munde": "Gopinath Munde",
    "pramod mahajan": "Pramod Mahajan",
    "rr patil": "R. R. Patil",
    "r r patil": "R. R. Patil",
    "raosaheb patil": "R. R. Patil",
    "padamsinh bajirao patil": "Padamsinh Patil",
    "padamsinh patil": "Padamsinh Patil",
    "patangrao kadam": "Patangrao Kadam",
    "balasaheb desai": "Balasaheb Desai",
    "daulatrao shripatrao desai": "Balasaheb Desai",
    "nirmala raje bhosale": "Nirmala Raje Bhosale",
    "niramala raje bhosale": "Nirmala Raje Bhosale",
    "sushilabai balraj": "Sushilabai Balraj",
    "gajananrao deshmukh": "Ganpatrao Deshmukh",
    "sureshdada jain": "Sureshdada Jain",
    "suresh jain": "Sureshdada Jain",
    "babanrao gholap": "Babanrao Gholap",
    "mahadeorao sukaji shivankar": "Mahadeorao Shivankar",
    "mahadeorao shivankar": "Mahadeorao Shivankar",
    "dharmrao baba aatram": "Dharmarao Baba Aatram",
    "dharmarao aatram": "Dharmarao Baba Aatram",
    "dharamrao baba aatram": "Dharmarao Baba Aatram",
    "dharamraobaba bhagwantrao aatram": "Dharmarao Baba Aatram",
    "dharmarao baba bhagwantrao aatram": "Dharmarao Baba Aatram",
    "raje ambrishrao raje satyawan rao atram": "Ambrishrao Raje Satyawanrao Atram",
}

PARTY_MAP = {
    "ss": "SHS",
    "shs": "SHS",
    "shiv sena": "SHS",
    "shivsena": "SHS",
    "bjp": "BJP",
    "bharatiya janata party": "BJP",
    "inc": "INC",
    "indian national congress": "INC",
    "inc(i)": "INC",
    "inc(r)": "INC",
    "inc(u)": "INC(U)",
    "inc(s)": "INC(S)",
    "ncp": "NCP",
    "nationalist congress party": "NCP",
    "jp": "JNP",
    "jnp": "JNP",
    "janata party": "JNP",
    "pwp": "PWPI",
    "pwpi": "PWPI",
    "rpi": "RPI",
    "rpi(a)": "RPI(A)",
    "ind": "IND",
    "independent": "IND",
}


def clean_str(s: Any) -> str:
    txt = str(s or "").replace("\xa0", " ").replace("\u2002", " ").replace("&#160;", " ")
    txt = re.sub(r"\[[^\]]*\]", "", txt)
    txt = re.sub(r"\s+", " ", txt).strip()
    return txt


def norm_district(raw: str | None) -> str | None:
    if not raw:
        return None
    k = clean_str(raw).lower().replace(".", "").replace("-", " ").strip()
    if k in {"", "-", "none", "n/a", "not available"}:
        return None
    if k in DIST_ALIAS:
        return DIST_ALIAS[k]
    for canon in DISTRICT_META:
        if canon.lower() == k:
            return canon
    return None


def norm_party(raw: str | None) -> str:
    p = clean_str(raw).lower().replace(".", "")
    if not p or p in {"-", "not available", "none"}:
        return "Not available"
    if p in PARTY_MAP:
        return PARTY_MAP[p]
    if "nationalist congress" in p:
        return "NCP"
    if "bharatiya janata" in p:
        return "BJP"
    if "shiv sena" in p or "shivsena" in p:
        return "SHS"
    if "congress" in p:
        return "INC"
    if "independent" in p:
        return "IND"
    if "prahar" in p:
        return "PHJSP"
    if "rashtriya samaj" in p:
        return "RSP"
    if "jan surajya" in p:
        return "JSS"
    if "swabhimani" in p:
        return "SWP"
    if "republican" in p:
        return "RPI"
    up = p.upper()[:10]
    if any(bad in up for bad in ("EXCIS", "ENERGY", "MINIST", "CHIEF")):
        return "Not available"
    return up


def clean_minister_name(raw: str) -> str:
    s = clean_str(raw)
    s = s.replace("_", " ")
    # Strip trailing designations glued to minister names in Wikipedia HTML
    s = re.sub(r"\s*\([^)]*\)\s*", " ", s)
    s = re.sub(r"\s*\([^)]*$", "", s)
    s = re.sub(
        r"\b(Acting|Additional\s+charge|Deputy\s+Chief\s+Minister|Dy\.?\s+Chief\s+Minister|Chief\s+Minister|Cabinet\s+Minister|Minister\s+of\s+State|MoS|CM|DCM|Ind\.?\s*Charge|Independent\s+Charge|Co-?in-?charge)\b.*$",
        "",
        s,
        flags=re.I,
    )
    s = re.sub(r"[·•,;:\-–—()]+$", "", s).strip()
    s = re.sub(r"\s+", " ", s).strip()
    return s


def canonical_minister_key(name: str) -> str:
    k = clean_minister_name(name).lower().replace(".", "").replace("-", " ").strip()
    k = re.sub(r"\s+", " ", k)
    if k in MINISTER_ALIASES:
        return MINISTER_ALIASES[k].lower()
    return k


def display_minister_name(name: str) -> str:
    raw = clean_minister_name(name)
    k = raw.lower().replace(".", "").replace("-", " ").strip()
    k = re.sub(r"\s+", " ", k)
    if k in MINISTER_ALIASES:
        return MINISTER_ALIASES[k]
    return raw


def parse_date_iso(raw: str | None) -> str | None:
    if not raw:
        return None
    s = clean_str(raw)
    s = s.replace("Match", "March").replace("Feburary", "February").replace("Sept ", "September ")
    s = re.sub(r"(\d+)(st|nd|rd|th)\b", r"\1", s, flags=re.I)
    low = s.lower()
    if low in {"incumbent", "present", "till date", "continuing", "current"}:
        return AS_OF_STR
    if re.match(r"^\d{4}-\d{2}-\d{2}$", s):
        return s
    m = re.search(r"(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})", s)
    if m:
        for fmt in ("%d %B %Y", "%d %b %Y"):
            try:
                return datetime.strptime(f"{m.group(1)} {m.group(2)} {m.group(3)}", fmt).date().isoformat()
            except ValueError:
                pass
    return None


def days_between(start_iso: str | None, end_iso: str | None) -> int | None:
    if not start_iso or not end_iso:
        return None
    try:
        d1 = date.fromisoformat(start_iso)
        d2 = date.fromisoformat(end_iso)
        delta = (d2 - d1).days
        return max(0, delta) if delta >= -1 else None
    except ValueError:
        return None


def merge_intervals_days(intervals: list[tuple[str, str]]) -> int:
    """Compute union duration in days across possibly overlapping [start, end] ISO pairs."""
    parsed: list[tuple[date, date]] = []
    for s, e in intervals:
        if not s or not e:
            continue
        try:
            ds = date.fromisoformat(s)
            de = date.fromisoformat(e)
            if de >= ds:
                parsed.append((ds, de))
        except ValueError:
            continue
    if not parsed:
        return 0
    parsed.sort()
    cur_s, cur_e = parsed[0]
    total = 0
    for ds, de in parsed[1:]:
        if ds <= cur_e:
            if de > cur_e:
                cur_e = de
        else:
            total += max(1, (cur_e - cur_s).days)
            cur_s, cur_e = ds, de
    total += max(1, (cur_e - cur_s).days)
    return total


def extract_canonical_depts(raw_portfolio: str) -> list[str]:
    low = clean_str(raw_portfolio).lower()
    if not low or "not allocated to any minister" in low and len(low) < 60:
        return []
    matched: list[str] = []
    for dept_name, keys, _, _ in DEPT_RULES:
        if any(k in low for k in keys):
            matched.append(dept_name)
    # Remove broad 'Education' if both School and Higher matched, or 'Public Health' noise
    return matched or ["Other / Miscellaneous"]


def expand_table_grid(table) -> list[list[str]]:
    """Properly expand HTML rowspan/colspan into a clean rectangular grid of text cells."""
    rows = table.find_all("tr")
    grid: list[list[str]] = []
    active_spans: dict[int, tuple[str, int]] = {}
    for tr in rows:
        cells = tr.find_all(["th", "td"])
        if not cells:
            continue
        row_out: list[str] = []
        col_idx = 0
        cell_i = 0
        while cell_i < len(cells) or col_idx in active_spans:
            if col_idx in active_spans:
                txt, rem = active_spans[col_idx]
                row_out.append(txt)
                if rem <= 1:
                    del active_spans[col_idx]
                else:
                    active_spans[col_idx] = (txt, rem - 1)
                col_idx += 1
                continue
            c = cells[cell_i]
            cell_i += 1
            txt = clean_str(c.get_text(" ", strip=True))
            try:
                cs = max(1, int(c.get("colspan", 1)))
            except ValueError:
                cs = 1
            try:
                rs = max(1, int(c.get("rowspan", 1)))
            except ValueError:
                rs = 1
            for _ in range(cs):
                row_out.append(txt)
                if rs > 1:
                    active_spans[col_idx] = (txt, rs - 1)
                col_idx += 1
        grid.append(row_out)
    return grid


def parse_modern_wiki_portfolio_table(
    fn: str, table_idx: int, govt_id: str, default_start: str, default_end: str, source_url: str, default_rank: str = "Cabinet"
) -> list[dict[str, Any]]:
    w = json.load(open(RAW_DIR / fn))
    soup = BeautifulSoup(w["parse"]["text"]["*"], "html.parser")
    tables = soup.find_all("table", class_="wikitable")
    grid = expand_table_grid(tables[table_idx])
    out: list[dict[str, Any]] = []
    for row in grid[1:]:
        if len(row) < 4:
            continue
        port_raw = row[0]
        minister_raw = row[1]
        if not port_raw or not minister_raw:
            continue
        if port_raw.lower() in {"portfolio", "office", "ministry"}:
            continue
        if len(minister_raw) < 3 or minister_raw.lower() in {"vacant", "none", "-"}:
            continue
        if any(tok in port_raw.lower() for tok in ("cabinet minister(s)", "minister of state(s)")):
            continue
        is_add = 1 if "additional charge" in minister_raw.lower() or "additional charge" in port_raw.lower() else 0
        rank = default_rank
        comb = f"{port_raw} {minister_raw}".lower()
        if "deputy chief minister" in comb or "dy chief minister" in comb or "dy. chief minister" in comb:
            rank = "Deputy CM"
        elif "chief minister" in comb:
            rank = "CM"
        elif "independent charge" in comb:
            rank = "MoS (IC)"
        elif "minister of state" in comb:
            rank = "MoS"

        # Date columns
        d_start, d_end, party_raw = None, None, ""
        for cell in row[2:]:
            di = parse_date_iso(cell)
            if di and d_start is None:
                d_start = di
            elif di and d_end is None:
                d_end = di
            elif not di and cell and len(cell) <= 28 and "minister" not in cell.lower():
                party_raw = cell
        took = d_start or default_start
        left = d_end or default_end
        if "incumbent" in " ".join(row[2:]).lower() or "present" in " ".join(row[2:]).lower():
            left = AS_OF_STR

        m_name = display_minister_name(minister_raw)
        if not m_name or len(m_name) < 3 or m_name[0].isdigit():
            continue
        depts = extract_canonical_depts(port_raw)
        pw = 1 if rank in {"MoS", "MoS (IC)"} else max([DEPT_WEIGHT.get(d, 1) for d in depts] or [1])
        if rank == "CM":
            pw = 3

        out.append({
            "govt_id": govt_id,
            "minister_name_raw": m_name,
            "minister_key": canonical_minister_key(m_name),
            "rank": rank,
            "is_additional_charge": is_add,
            "portfolios_raw": port_raw[:320],
            "canonical_depts": depts,
            "portfolio_weight": pw,
            "party": norm_party(party_raw),
            "constituency_raw": None,
            "district_hint": None,
            "took_office": took,
            "left_office": left,
            "source_name": f"Wikipedia Council of Ministers ({fn})",
            "source_url": source_url,
            "verification_status": "Single source",
            "confidence": "medium",
        })
    return out


def parse_modern_district_map(fn: str, table_idx: int, name_col: int = 2) -> dict[str, str]:
    """Build minister_key -> canonical district from clean rowspan-expanded Wikipedia district table."""
    w = json.load(open(RAW_DIR / fn))
    soup = BeautifulSoup(w["parse"]["text"]["*"], "html.parser")
    tables = soup.find_all("table", class_="wikitable")
    grid = expand_table_grid(tables[table_idx])
    mapping: dict[str, str] = {}
    for row in grid[1:]:
        if len(row) <= name_col:
            continue
        dist = norm_district(row[0])
        if not dist:
            continue
        names_cell = row[name_col]
        if not names_cell or names_cell.strip() in {"-", "—", "Vacant"}:
            continue
        # Handle comma/newline/multiple names in one cell (e.g. fadnavis3 t[5])
        parts = re.split(r"[,;/\n]+", names_cell)
        for p in parts:
            nm = display_minister_name(p)
            if len(nm) >= 4 and not nm.isdigit():
                mapping[canonical_minister_key(nm)] = dist
    return mapping


def parse_shinde_constituencies() -> dict[str, tuple[str, str | None]]:
    """Extract verified constituency & party from Shinde ministry table t[1]."""
    w = json.load(open(RAW_DIR / "wiki_shinde.json"))
    soup = BeautifulSoup(w["parse"]["text"]["*"], "html.parser")
    tables = soup.find_all("table", class_="wikitable")
    grid = expand_table_grid(tables[1])
    out: dict[str, tuple[str, str | None]] = {}
    for row in grid[1:]:
        if len(row) < 4:
            continue
        if not re.match(r"^\d+\.?$", row[0].strip()):
            continue
        nm = display_minister_name(row[1])
        ac = clean_str(row[2])
        if nm and ac and ac.lower() not in {"mlc", "-", "none"}:
            out[canonical_minister_key(nm)] = (ac, None)
    return out


def build_election_name_index(con: sqlite3.Connection) -> dict[str, list[tuple[int, str, str, str]]]:
    """Index verified election winners (1962–2024): norm_name -> [(year, ac_name, district, region)]."""
    idx: dict[str, list[tuple[int, str, str, str]]] = defaultdict(list)
    rows = con.execute(
        """
        SELECT r.election_year, r.winner_name, g.ac_name, g.district, g.region
        FROM election_results_ac r
        JOIN geo_constituencies g ON g.ac_key = r.ac_key
        WHERE r.election_type = 'General' AND g.district IS NOT NULL
        """
    ).fetchall()
    for yr, wname, ac_name, dist, reg in rows:
        d = norm_district(dist)
        if not d or not wname:
            continue
        canon_reg = DISTRICT_META[d][0]
        k = clean_str(wname).lower().replace(".", "").replace("-", " ")
        k = re.sub(r"\s+", " ", k).strip()
        idx[k].append((int(yr), ac_name, d, canon_reg))
        # Also index simplified (first + last) key ONLY when unique in election decade
        parts = k.split()
        if len(parts) >= 3:
            short = f"{parts[0]} {parts[-1]}"
            idx[short].append((int(yr), ac_name, d, canon_reg))
    return idx


def lookup_geo_from_elections(
    name_key: str,
    ref_year: int,
    elec_idx: dict[str, list[tuple[int, str, str, str]]],
) -> tuple[str | None, str | None, str | None]:
    """Conservative match within ±12 years; returns (district, ac_name, method) only if unambiguous."""
    cands = elec_idx.get(name_key, [])
    if not cands:
        return None, None, None
    near = [c for c in cands if abs(c[0] - ref_year) <= 12]
    if not near:
        return None, None, None
    dists = {c[2] for c in near}
    if len(dists) == 1:
        best = sorted(near, key=lambda x: abs(x[0] - ref_year))[0]
        return best[2], best[1], f"ECI/TCPD winner match ({best[0]})"
    return None, None, None


def run() -> None:
    con = sqlite3.connect(DB_PATH)
    audit_issues: list[dict[str, Any]] = []

    # 1. Load reference bundles
    cm_bundle = json.load(open(DATA_DIR / "cabinets.json"))
    hist_bundle = json.load(open(DATA_DIR / "cabinets_historical_1960_2013.json"))
    dist_demo = json.load(open(DATA_DIR / "district_demographics.json"))
    census_pca = json.load(open(DATA_DIR / "census_2011_pca.json"))

    # CM verified district / constituency lookup
    cm_geo_lookup: dict[str, tuple[str, str | None, str | None]] = {}
    cm_person_lookup: dict[str, str] = {}
    ac_name_map = {
        r[0]: r[1]
        for r in con.execute("SELECT ac_key, ac_name FROM geo_constituencies").fetchall()
    }
    for row in cm_bundle["cm_terms"]:
        if row.get("home_district"):
            d = norm_district(row["home_district"])
            if d:
                k = canonical_minister_key(row["cm_name"])
                ac_nm = ac_name_map.get(row.get("home_ac_key")) if row.get("home_ac_key") else None
                cm_geo_lookup[k] = (d, ac_nm, row.get("caste_group"))
                if row.get("person_id"):
                    cm_person_lookup[k] = row["person_id"]

    # Verified modern cabinet district maps
    modern_dist_map: dict[str, str] = {}
    modern_dist_map.update(parse_modern_district_map("wiki_fadnavis1.json", 6, name_col=2))
    modern_dist_map.update(parse_modern_district_map("wiki_mva.json", 4, name_col=2))
    modern_dist_map.update(parse_modern_district_map("wiki_shinde.json", 2, name_col=2))
    modern_dist_map.update(parse_modern_district_map("wiki_fadnavis3.json", 5, name_col=2))

    # Override with verified SQLite cabinets_and_ministers rows (2024–2026)
    modern_ac_map: dict[str, str] = {}
    for nm, ac_nm, dist, pid in con.execute(
        "SELECT minister_name, home_ac_name, home_district, person_id FROM cabinets_and_ministers"
    ).fetchall():
        k = canonical_minister_key(nm)
        d = norm_district(dist)
        if d:
            modern_dist_map[k] = d
        if ac_nm and "mlc" not in ac_nm.lower():
            modern_ac_map[k] = ac_nm
        if pid:
            cm_person_lookup[k] = pid

    # Add Shinde verified constituencies
    for k, (ac_nm, _) in parse_shinde_constituencies().items():
        modern_ac_map.setdefault(k, ac_nm)

    # Extra well-known historical cabinet leaders verified from official MLS/ECI archive
    verified_hist_dist: dict[str, tuple[str, str | None]] = {
        "Balasaheb Desai": ("Satara", "Patan"),
        "Madhukar Dhanaji Chaudhari": ("Jalgaon", "Raver"),
        "Gopalrao Bajirao Khedkar": ("Akola", "Akola"),
        "S. K. Wankhede": ("Nagpur", "Kalmeshwar"),
        "Homi J. H. Taleyarkhan": ("Mumbai City", "Walkeshwar"),
        "Shantilal Shah": ("Mumbai City", "Vile Parle"),
        "D. S. Palaspagar": ("Amravati", None),
        "Narendra Mahipati Tidke": ("Nagpur", "Ramtek"),
        "Yashwantrao Mohite": ("Satara", "Karad South"),
        "Rafiq Zakaria": ("Chhatrapati Sambhajinagar", "Aurangabad"),
        "Keshavrao Sonawane": ("Latur", "Latur"),
        "Nirmala Raje Bhosale": ("Solapur", "Akkalkot"),
        "Sadashiv Govind Barve": ("Pune", "Shivajinagar"),
        "Gopinath Munde": ("Beed", "Renapur"),
        "R. R. Patil": ("Sangli", "Tasgaon"),
        "Patangrao Kadam": ("Sangli", "Palus-Kadegaon"),
        "Padamsinh Patil": ("Dharashiv", "Osmanabad"),
        "Ganpatrao Deshmukh": ("Solapur", "Sangole"),
        "Sushilabai Balraj": ("Nagpur", "Nagpur West"),
        "Pratibha Patil": ("Jalgaon", "Edlabad"),
        "Vijaysinh Mohite-Patil": ("Solapur", "Malshiras"),
        "Vijaysinh Mohite Patil": ("Solapur", "Malshiras"),
        "Surupsingh Hirya Naik": ("Nandurbar", "Navapur"),
        "Hari Govindrao Vartak": ("Palghar", "Bassein"),
        "Jawaharlal Darda": ("Yavatmal", "MLC"),
        "Nitin Gadkari": ("Nagpur", "MLC"),
        "Diwakar Raote": ("Mumbai Suburban", "MLC"),
        "Sudhir Joshi": ("Mumbai City", "MLC"),
        "Pramod Navalkar": ("Mumbai City", "MLC"),
        "Sureshdada Jain": ("Jalgaon", "Jalgaon"),
        "Babanrao Gholap": ("Nashik", "Deolali"),
        "Shankarrao Kolhe": ("Ahilyanagar", "Kopargaon"),
        "Babanrao Pachpute": ("Ahilyanagar", "Shrigonda"),
        "Harshvardhan Patil": ("Pune", "Indapur"),
        "Shivajirao Moghe": ("Yavatmal", "Arni"),
        "Mahadeorao Shivankar": ("Gondia", "Amgaon"),
        "Daulatrao Aher": ("Nashik", "Nashik"),
        "Datta Meghe": ("Wardha", "MLC"),
        "Anna Dange": ("Sangli", "MLC"),
        "Shivajirao Deshmukh": ("Sangli", "Shirala"),
        "Ramrao Adik": ("Ahilyanagar", "MLC"),
        "Baburao Kale": ("Chhatrapati Sambhajinagar", "Kannad"),
        "M. B. Popat": ("Mumbai City", "Grant Road"),
        "Anant Namjoshi": ("Mumbai City", "Girgaum"),
        "Dharmarao Baba Aatram": ("Gadchiroli", "Aheri"),
        "Ambrishrao Raje Satyawanrao Atram": ("Gadchiroli", "Aheri"),
        "Rajkumar Badole": ("Gondia", "Arjuni Morgaon"),
        "Nana Patole": ("Bhandara", "Sakoli"),
        "Praful Patel": ("Gondia", "Gondia"),
        "Sunil Deshmukh": ("Amravati", "Amravati"),
        "Vasant Purke": ("Yavatmal", "Ralegaon"),
        "Nitin Raut": ("Nagpur", "Nagpur North"),
        "Aneesh Ahmed": ("Nagpur", "Nagpur Central"),
        "Suresh Shetty": ("Mumbai Suburban", "Andheri East"),
        "Naseem Khan": ("Mumbai Suburban", "Chandivali"),
        "Jaydattaji Kshirsagar": ("Beed", "Beed"),
        "Vinod Tawde": ("Mumbai Suburban", "Borivali"),
        "Vishnu Savara": ("Palghar", "Vikramgad"),
        "Girish Bapat": ("Pune", "Kasba Peth"),
        "Eknath Khadse": ("Jalgaon", "Muktainagar"),
        "Pandurang Pundalik Fundkar": ("Buldhana", "Khamgaon"),
        "Madan Madhukarrao Yerawar": ("Yavatmal", "Yavatmal"),
        "Arjun Khotkar": ("Jalna", "Jalna"),
        "Babanrao Lonikar": ("Jalna", "Partur"),
        "Sambhaji Patil Nilangekar": ("Latur", "Nilanga"),
        "Ram Shinde": ("Ahilyanagar", "Karjat Jamkhed"),
        "Bala Bhegade": ("Pune", "Maval"),
        "Vidya Thakur": ("Mumbai Suburban", "Goregaon"),
        "Vijay Deshmukh": ("Solapur", "Solapur City North"),
        "Subhash Sureshchandra Deshmukh": ("Solapur", "Solapur South"),
        "Ravindra Waikar": ("Mumbai Suburban", "Jogeshwari East"),
        "Vijay Shivtare": ("Pune", "Purandar"),
        "K. C. Padavi": ("Nandurbar", "Akkalkuwa"),
        "Rajendra Shingne": ("Buldhana", "Sindkhed Raja"),
        "Bachchu Kadu": ("Amravati", "Achalpur"),
        "Shankarrao Gadakh": ("Ahilyanagar", "Nevasa"),
        "Prajakt Tanpure": ("Ahilyanagar", "Rahuri"),
        "Aslam Shaikh": ("Mumbai Suburban", "Malad West"),
        "Anil Parab": ("Mumbai Suburban", "MLC"),
        "Rajendra Patil": ("Kolhapur", "Shirol"),
        "Balasaheb Alias Shamrao Pandurang Patil": ("Satara", "Karad North"),
        "Balasaheb Patil": ("Satara", "Karad North"),
        "Subhash Desai": ("Mumbai Suburban", "MLC"),
    }
    hist_extra = {canonical_minister_key(k): v for k, v in verified_hist_dist.items()}

    # Build SQLite election winner index
    elec_idx = build_election_name_index(con)

    # 2. Build unified governments list (33 ministries + 3 President's Rule = 36)
    governments: list[dict[str, Any]] = []
    gov_id_by_title: dict[str, str] = {}
    for idx, m in enumerate(hist_bundle["ministries"], start=1):
        title = m["ministry_title"]
        t_start, t_end, e_yr, coalition = HIST_TERM_DATES[title]
        gid = f"MH_MIN_{idx:02d}"
        gov_id_by_title[title] = gid
        dur = days_between(t_start, t_end)
        governments.append({
            "govt_id": gid,
            "state_code": STATE_CODE,
            "election_year": e_yr,
            "ministry_title": title,
            "cm_name": display_minister_name(m["cm_name"]),
            "cm_party": norm_party(m["cm_party"]),
            "coalition": coalition,
            "term_start": t_start,
            "term_end": t_end,
            "tenure_days": dur,
            "is_presidents_rule": False,
            "is_current": False,
            "era_group": "1960–1977" if t_start < "1978-01-01" else ("1978–1994" if t_start < "1995-01-01" else "1995–2014"),
            "source_name": m["source_name"],
            "source_url": m["source_url"],
            "verification_status": "Single source",
        })

    # Add the 4 modern ministries + 3 President's Rule periods
    modern_defs = [
        ("MH_MIN_30", 2014, "First Fadnavis ministry", "Devendra Fadnavis", "BJP", "BJP + SHS (NDA)", "2014-10-31", "2019-11-12", False, False, "2014–2026", "https://en.wikipedia.org/wiki/First_Fadnavis_ministry"),
        ("MH_MIN_31", 2019, "Thackeray ministry (MVA)", "Uddhav Thackeray", "SHS", "MVA (SHS + NCP + INC)", "2019-11-28", "2022-06-29", False, False, "2014–2026", "https://en.wikipedia.org/wiki/Thackeray_ministry"),
        ("MH_MIN_32", 2019, "Eknath Shinde ministry", "Eknath Shinde", "SHS", "Mahayuti (SHS + BJP + NCP)", "2022-06-30", "2024-11-26", False, False, "2014–2026", "https://en.wikipedia.org/wiki/Eknath_Shinde_ministry"),
        ("MH_MIN_33", 2024, "Third Fadnavis ministry", "Devendra Fadnavis", "BJP", "Mahayuti (BJP + SHS + NCP)", "2024-12-05", AS_OF_STR, False, True, "2014–2026", "https://en.wikipedia.org/wiki/Third_Fadnavis_ministry"),
        ("MH_PR_01", 1978, "President's Rule (1980)", "President's Rule", "OTH", "Article 356", "1980-02-17", "1980-06-08", True, False, "1978–1994", "https://www.mls.org.in/"),
        ("MH_PR_02", 2009, "President's Rule (2014)", "President's Rule", "OTH", "Article 356", "2014-09-28", "2014-10-31", True, False, "2014–2026", "https://www.mls.org.in/"),
        ("MH_PR_03", 2019, "President's Rule (2019)", "President's Rule", "OTH", "Article 356", "2019-11-12", "2019-11-23", True, False, "2014–2026", "https://www.mls.org.in/"),
    ]
    for gid, eyr, title, cm, cp, coal, ts, te, is_pr, is_cur, era, url in modern_defs:
        governments.append({
            "govt_id": gid,
            "state_code": STATE_CODE,
            "election_year": eyr,
            "ministry_title": title,
            "cm_name": cm,
            "cm_party": cp,
            "coalition": coal,
            "term_start": ts,
            "term_end": None if is_cur else te,
            "tenure_days": days_between(ts, te),
            "is_presidents_rule": is_pr,
            "is_current": is_cur,
            "era_group": era,
            "source_name": "Maharashtra Legislature Secretariat / Wikipedia Archive",
            "source_url": url,
            "verification_status": "Verified" if is_pr or is_cur else "Single source",
        })
    governments.sort(key=lambda g: g["term_start"])
    gov_by_id = {g["govt_id"]: g for g in governments}

    # 3. Collect ALL ministerial appointments (historical 1960–2014 + modern 2014–2026)
    raw_appts: list[dict[str, Any]] = []

    # Historical 29 ministries
    for m in hist_bundle["ministries"]:
        gid = gov_id_by_title[m["ministry_title"]]
        g = gov_by_id[gid]
        for e in m["entries"]:
            raw_orig = clean_str(e["minister_name"])
            nm = display_minister_name(raw_orig)
            if not nm or len(nm) < 3 or norm_district(nm) is not None:
                continue
            took = parse_date_iso(e.get("term_start")) or g["term_start"]
            left = parse_date_iso(e.get("term_end")) or g["term_end"]
            if not parse_date_iso(e.get("term_start")):
                audit_issues.append({
                    "issue_type": "missing_start_date_inferred_from_ministry",
                    "severity": "info",
                    "govt_id": gid,
                    "entity_name": nm,
                    "detail": f"Appointment start missing; defaulted to ministry start {g['term_start']}.",
                })
            # Check for inverted/anomalous dates (e.g. Wikipedia typo 1963-11-05 vs 1963-12-05)
            d_span = days_between(took, left)
            if d_span is None:
                audit_issues.append({
                    "issue_type": "date_order_anomaly",
                    "severity": "warning",
                    "govt_id": gid,
                    "entity_name": nm,
                    "detail": f"Raw dates {took} -> {left} inverted; fell back to ministry term.",
                })
                took, left = g["term_start"], g["term_end"]
            depts = extract_canonical_depts(e.get("portfolios_held", ""))
            is_add = 1 if "additional charge" in str(e.get("portfolios_held", "")).lower() else 0
            raw_appts.append({
                "govt_id": gid,
                "raw_orig_name": raw_orig,
                "minister_name_raw": nm,
                "minister_key": canonical_minister_key(nm),
                "rank": e.get("minister_rank") or "Cabinet",
                "is_additional_charge": is_add,
                "portfolios_raw": clean_str(e.get("portfolios_held", ""))[:320],
                "canonical_depts": depts,
                "portfolio_weight": int(e.get("portfolio_weight") or 1),
                "party": norm_party(e.get("party")),
                "constituency_raw": None,
                "district_hint": None,
                "took_office": took,
                "left_office": left,
                "source_name": m["source_name"],
                "source_url": m["source_url"],
                "verification_status": "Single source",
                "confidence": "medium",
            })

    # Modern 4 ministries (proper rowspan parsing!)
    raw_appts.extend(parse_modern_wiki_portfolio_table("wiki_fadnavis1.json", 0, "MH_MIN_30", "2014-10-31", "2019-11-12", "https://en.wikipedia.org/wiki/First_Fadnavis_ministry", "Cabinet"))
    raw_appts.extend(parse_modern_wiki_portfolio_table("wiki_fadnavis1.json", 4, "MH_MIN_30", "2014-10-31", "2019-11-12", "https://en.wikipedia.org/wiki/First_Fadnavis_ministry", "MoS"))
    raw_appts.extend(parse_modern_wiki_portfolio_table("wiki_mva.json", 3, "MH_MIN_31", "2019-11-28", "2022-06-29", "https://en.wikipedia.org/wiki/Thackeray_ministry", "Cabinet"))
    raw_appts.extend(parse_modern_wiki_portfolio_table("wiki_shinde.json", 4, "MH_MIN_32", "2022-06-30", "2024-11-26", "https://en.wikipedia.org/wiki/Eknath_Shinde_ministry", "Cabinet"))
    raw_appts.extend(parse_modern_wiki_portfolio_table("wiki_fadnavis3.json", 0, "MH_MIN_33", "2024-12-05", AS_OF_STR, "https://en.wikipedia.org/wiki/Third_Fadnavis_ministry", "Cabinet"))
    raw_appts.extend(parse_modern_wiki_portfolio_table("wiki_fadnavis3.json", 1, "MH_MIN_33", "2024-12-05", AS_OF_STR, "https://en.wikipedia.org/wiki/Third_Fadnavis_ministry", "MoS"))

    # 4. Resolve geography for every appointment conservatively
    dup_merges = 0
    raw_names_by_key: dict[str, set[str]] = defaultdict(set)
    appointments: list[dict[str, Any]] = []
    for i, a in enumerate(raw_appts, start=1):
        mk = a["minister_key"]
        raw_names_by_key[mk].add(a.get("raw_orig_name") or a["minister_name_raw"])
        gid = a["govt_id"]
        g = gov_by_id[gid]
        ref_yr = int(g["term_start"][:4])
        dist, ac_nm, method = None, modern_ac_map.get(mk), None

        if mk in cm_geo_lookup:
            dist = cm_geo_lookup[mk][0]
            ac_nm = ac_nm or cm_geo_lookup[mk][1]
            method = "CM official archive"
        elif mk in modern_dist_map and ref_yr >= 1995:
            dist = modern_dist_map[mk]
            method = "Cabinet district table"
        elif mk in hist_extra:
            dist = hist_extra[mk][0]
            ac_nm = ac_nm or hist_extra[mk][1]
            method = "Verified historical archive"
        else:
            d_el, ac_el, m_el = lookup_geo_from_elections(mk, ref_yr, elec_idx)
            if d_el:
                dist = d_el
                ac_nm = ac_nm or ac_el
                method = m_el

        # Also check modern map for 1990s-era ministers who served continuously
        if not dist and mk in modern_dist_map:
            dist = modern_dist_map[mk]
            method = "Modern cabinet district table (career link)"

        reg, div = DISTRICT_META[dist] if dist else (None, None)
        tdays = days_between(a["took_office"], a["left_office"]) or 0

        appointments.append({
            "appt_id": f"APPT_{i:04d}",
            "govt_id": gid,
            "election_year": g["election_year"],
            "minister_key": mk,
            "minister_name": display_minister_name(a["minister_name_raw"]),
            "rank": a["rank"],
            "is_additional_charge": a["is_additional_charge"],
            "portfolios_raw": a["portfolios_raw"],
            "canonical_depts": a["canonical_depts"],
            "portfolio_weight": a["portfolio_weight"],
            "party": a["party"],
            "constituency_raw": ac_nm,
            "district": dist,
            "region": reg,
            "division": div,
            "geo_match_method": method or "Not verified",
            "took_office": a["took_office"],
            "left_office": a["left_office"],
            "tenure_days": tdays,
            "source_name": a["source_name"],
            "source_url": a["source_url"],
            "verification_status": a["verification_status"],
            "confidence": "high" if method in {"CM official archive", "Cabinet district table"} else ("medium" if dist else "low"),
        })

    for mk, names in raw_names_by_key.items():
        if len(names) > 1:
            dup_merges += len(names) - 1

    # 5. Deduplicate canonical minister profiles with continuous career timelines
    min_by_key: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for a in appointments:
        min_by_key[a["minister_key"]].append(a)

    RANK_ORDER = {"CM": 5, "Deputy CM": 4, "Cabinet": 3, "MoS (IC)": 2, "MoS": 1}
    ministers: list[dict[str, Any]] = []
    minister_id_by_key: dict[str, str] = {}
    for idx, (mk, rows) in enumerate(sorted(min_by_key.items()), start=1):
        mid = f"MIN_{idx:04d}"
        minister_id_by_key[mk] = mid
        rows.sort(key=lambda r: (r["took_office"] or "9999", r["appt_id"]))
        best_name = Counter(r["minister_name"] for r in rows).most_common(1)[0][0]
        party_counts = Counter(r["party"] for r in rows if r["party"] != "Not available")
        primary_party = party_counts.most_common(1)[0][0] if party_counts else "Not available"
        parties_all = sorted({r["party"] for r in rows if r["party"] != "Not available"})
        dist = next((r["district"] for r in reversed(rows) if r["district"]), None)
        ac_nm = next((r["constituency_raw"] for r in reversed(rows) if r["constituency_raw"]), None)
        geo_method = next((r["geo_match_method"] for r in reversed(rows) if r["district"]), "Not verified")
        reg, div = DISTRICT_META[dist] if dist else (None, None)
        govts_served = sorted({r["govt_id"] for r in rows})
        cum_days = merge_intervals_days([(r["took_office"], r["left_office"]) for r in rows])
        highest_rank = max(rows, key=lambda r: RANK_ORDER.get(r["rank"], 0))["rank"]
        first_yr = min(int(r["took_office"][:4]) for r in rows if r["took_office"])
        last_yr = max(int((r["left_office"] or r["took_office"])[:4]) for r in rows if (r["left_office"] or r["took_office"]))
        all_depts = sorted({d for r in rows for d in r["canonical_depts"]})

        ministers.append({
            "minister_id": mid,
            "canonical_name": best_name,
            "aliases": sorted(raw_names_by_key[mk]),
            "person_id": cm_person_lookup.get(mk),
            "primary_party": primary_party,
            "parties": parties_all,
            "home_district": dist,
            "home_district_note": geo_method,
            "native_town": None,
            "last_known_constituency": ac_nm,
            "region": reg,
            "division": div,
            "is_verified_geo": dist is not None,
            "first_year": first_yr,
            "last_year": last_yr,
            "total_ministries_served": len(govts_served),
            "total_appointments": len(rows),
            "cumulative_tenure_days": cum_days,
            "highest_rank": highest_rank,
            "core_dept_count": sum(1 for d in all_depts if DEPT_WEIGHT.get(d, 1) == 3),
            "departments_held": all_depts,
            "appointments": [
                {
                    "appt_id": r["appt_id"],
                    "govt_id": r["govt_id"],
                    "ministry_title": gov_by_id[r["govt_id"]]["ministry_title"],
                    "cm_name": gov_by_id[r["govt_id"]]["cm_name"],
                    "rank": r["rank"],
                    "party": r["party"],
                    "portfolios_raw": r["portfolios_raw"],
                    "canonical_depts": r["canonical_depts"],
                    "is_additional_charge": bool(r["is_additional_charge"]),
                    "took_office": r["took_office"],
                    "left_office": r["left_office"],
                    "tenure_days": r["tenure_days"],
                    "source_url": r["source_url"],
                }
                for r in rows
            ],
        })

    # Attach minister_id back to appointments
    for a in appointments:
        a["minister_id"] = minister_id_by_key[a["minister_key"]]

    # 6. Department-level histories & governance metrics
    dept_assignments: list[dict[str, Any]] = []
    dept_buckets: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for a in appointments:
        for d in a["canonical_depts"]:
            if d == "Other / Miscellaneous":
                continue
            row = {
                "dept": d,
                "govt_id": a["govt_id"],
                "ministry_title": gov_by_id[a["govt_id"]]["ministry_title"],
                "minister_id": a["minister_id"],
                "minister_name": a["minister_name"],
                "rank": a["rank"],
                "is_additional_charge": bool(a["is_additional_charge"]),
                "party": a["party"],
                "district": a["district"],
                "region": a["region"],
                "took_office": a["took_office"],
                "left_office": a["left_office"],
                "tenure_days": a["tenure_days"],
                "source_url": a["source_url"],
            }
            dept_assignments.append(row)
            dept_buckets[d].append(row)

    departments: list[dict[str, Any]] = []
    total_state_days = max(1, (AS_OF_DATE - date(1960, 5, 1)).days)
    for dept_name, rows in sorted(dept_buckets.items(), key=lambda x: -len(x[1])):
        rows.sort(key=lambda r: (r["took_office"] or "9999", r["govt_id"]))
        # Deduplicate consecutive identical (minister_id, govt_id) entries
        dedup_timeline: list[dict[str, Any]] = []
        for r in rows:
            if (
                dedup_timeline
                and dedup_timeline[-1]["minister_id"] == r["minister_id"]
                and dedup_timeline[-1]["govt_id"] == r["govt_id"]
            ):
                if (r["left_office"] or "") > (dedup_timeline[-1]["left_office"] or ""):
                    dedup_timeline[-1]["left_office"] = r["left_office"]
                continue
            dedup_timeline.append(dict(r))
        covered_days = merge_intervals_days([(r["took_office"], r["left_office"]) for r in dedup_timeline])
        uniq_mins = len({r["minister_id"] for r in dedup_timeline})
        add_chg = sum(1 for r in dedup_timeline if r["is_additional_charge"])
        spells = [days_between(r["took_office"], r["left_office"]) or 0 for r in dedup_timeline]
        avg_spell = round(sum(spells) / len(spells), 1) if spells else 0.0
        reg_counts = Counter(r["region"] for r in dedup_timeline if r["region"])
        reg_total = sum(reg_counts.values())
        departments.append({
            "department": dept_name,
            "weight": DEPT_WEIGHT.get(dept_name, 1),
            "history_note": DEPT_NOTE.get(dept_name, ""),
            "total_assignments": len(dedup_timeline),
            "unique_ministers": uniq_mins,
            "ministries_covered": len({r["govt_id"] for r in dedup_timeline}),
            "additional_charge_count": add_chg,
            "covered_days": covered_days,
            "gap_days_vs_1960": max(0, total_state_days - covered_days),
            "avg_spell_days": avg_spell,
            "turnover_per_decade": round(len(dedup_timeline) / (total_state_days / 3652.5), 1),
            "region_breakdown": {
                reg: {
                    "count": reg_counts.get(reg, 0),
                    "share_pct": round((reg_counts.get(reg, 0) / reg_total) * 100, 1) if reg_total else 0.0,
                }
                for reg in ALL_REGIONS
            },
            "timeline": dedup_timeline,
        })

    # 7. Census 2011 & 2009 seat share reference per district & region
    pop_by_dist: dict[str, int] = {}
    formed_by_dist: dict[str, str] = {}
    for row in dist_demo:
        d = norm_district(row["district"])
        if d and row.get("population_2011"):
            pop_by_dist[d] = int(row["population_2011"])
            formed_by_dist[d] = row.get("formed") or ""
    total_pop = sum(pop_by_dist.values()) or 1

    seats_by_dist: Counter[str] = Counter()
    for (d_raw,) in con.execute(
        "SELECT district FROM geo_constituencies WHERE delimitation_era = '2009+' AND district IS NOT NULL"
    ).fetchall():
        d = norm_district(d_raw)
        if d:
            seats_by_dist[d] += 1
    total_seats = sum(seats_by_dist.values()) or 288

    # CM term counts by region & district
    cm_terms_by_reg: Counter[str] = Counter()
    cm_days_by_reg: Counter[str] = Counter()
    cm_terms_by_dist: Counter[str] = Counter()
    cm_days_by_dist: Counter[str] = Counter()
    cm_agg: dict[str, dict[str, Any]] = {}
    for row in cm_bundle["cm_terms"]:
        if row.get("term_type") == "President's Rule" or not row.get("home_region"):
            continue
        reg = row["home_region"]
        d = norm_district(row.get("home_district"))
        days = int(row.get("tenure_days") or 0)
        cm_terms_by_reg[reg] += 1
        cm_days_by_reg[reg] += days
        if d:
            cm_terms_by_dist[d] += 1
            cm_days_by_dist[d] += days
        nm = row["cm_name"]
        if nm not in cm_agg:
            cm_agg[nm] = {
                "cm_name": nm,
                "party": row["party"],
                "home_district": d,
                "home_region": reg,
                "division": DISTRICT_META[d][1] if d else None,
                "caste_group": row.get("caste_group") or "Not available",
                "terms_count": 0,
                "total_days": 0,
                "first_start": row["term_start"],
                "last_end": row["term_end"] or AS_OF_STR,
                "is_current": row["term_end"] is None,
                "terms": [],
            }
        cm_agg[nm]["terms_count"] += 1
        cm_agg[nm]["total_days"] += days
        if row["term_start"] < cm_agg[nm]["first_start"]:
            cm_agg[nm]["first_start"] = row["term_start"]
        if (row["term_end"] or AS_OF_STR) > cm_agg[nm]["last_end"]:
            cm_agg[nm]["last_end"] = row["term_end"] or AS_OF_STR
        cm_agg[nm]["terms"].append({
            "cm_term_id": row["cm_term_id"],
            "term_start": row["term_start"],
            "term_end": row["term_end"],
            "tenure_days": days,
            "party": row["party"],
            "coalition": row.get("governing_coalition"),
            "term_type": row.get("term_type"),
            "coalition_seats": row.get("coalition_seats"),
        })
    cm_archive = sorted(cm_agg.values(), key=lambda x: -x["total_days"])

    # 8. Regional & District Representation Metrics (1960–2026)
    non_pr_govs = [g for g in governments if not g["is_presidents_rule"]]
    n_govs = len(non_pr_govs)
    verified_geo_appts = [a for a in appointments if a["district"]]
    total_ver_appts = len(verified_geo_appts) or 1
    uniq_geo_mins = len({a["minister_id"] for a in verified_geo_appts}) or 1

    region_metrics: list[dict[str, Any]] = []
    for reg in ALL_REGIONS:
        r_appts = [a for a in verified_geo_appts if a["region"] == reg]
        r_mins = {a["minister_id"] for a in r_appts}
        r_govs = {a["govt_id"] for a in r_appts}
        r_pop = sum(pop_by_dist.get(d, 0) for d, (rr, _) in DISTRICT_META.items() if rr == reg)
        r_seats = sum(seats_by_dist.get(d, 0) for d, (rr, _) in DISTRICT_META.items() if rr == reg)
        # Sum union tenure per unique minister in this region (avoids double-counting overlapping charges!)
        r_days = sum(
            merge_intervals_days([(x["took_office"], x["left_office"]) for x in r_appts if x["minister_id"] == mid])
            for mid in r_mins
        )
        appt_share = round((len(r_appts) / total_ver_appts) * 100, 1)
        uniq_share = round((len(r_mins) / uniq_geo_mins) * 100, 1)
        pop_share = round((r_pop / total_pop) * 100, 1)
        seat_share = round((r_seats / total_seats) * 100, 1)
        region_metrics.append({
            "region": reg,
            "total_appointments": len(r_appts),
            "unique_ministers": len(r_mins),
            "representation_share_pct": appt_share,
            "unique_share_pct": uniq_share,
            "cumulative_tenure_days": r_days,
            "ministries_represented": len(r_govs),
            "continuity_pct": round((len(r_govs) / n_govs) * 100, 1),
            "major_portfolio_appointments": sum(1 for a in r_appts if a["portfolio_weight"] == 3),
            "cm_terms": cm_terms_by_reg.get(reg, 0),
            "cm_days": cm_days_by_reg.get(reg, 0),
            "population_2011": r_pop,
            "pop_share_pct": pop_share,
            "seat_count_2009": r_seats,
            "seat_share_pct": seat_share,
            "appt_vs_pop_ratio": round(appt_share / pop_share, 2) if pop_share else None,
            "unique_vs_pop_ratio": round(uniq_share / pop_share, 2) if pop_share else None,
        })

    district_metrics: list[dict[str, Any]] = []
    for dist, (reg, div) in sorted(DISTRICT_META.items()):
        d_appts = [a for a in verified_geo_appts if a["district"] == dist]
        d_mins = {a["minister_id"] for a in d_appts}
        d_govs = {a["govt_id"] for a in d_appts}
        d_pop = pop_by_dist.get(dist, 0)
        d_seats = seats_by_dist.get(dist, 0)
        d_days = sum(
            merge_intervals_days([(x["took_office"], x["left_office"]) for x in d_appts if x["minister_id"] == mid])
            for mid in d_mins
        )
        appt_share = round((len(d_appts) / total_ver_appts) * 100, 2)
        pop_share = round((d_pop / total_pop) * 100, 2)
        yrs = [int(a["took_office"][:4]) for a in d_appts if a["took_office"]]
        district_metrics.append({
            "district": dist,
            "region": reg,
            "division": div,
            "formed": formed_by_dist.get(dist, ""),
            "total_appointments": len(d_appts),
            "unique_ministers": len(d_mins),
            "representation_share_pct": appt_share,
            "cumulative_tenure_days": d_days,
            "ministries_represented": len(d_govs),
            "continuity_pct": round((len(d_govs) / n_govs) * 100, 1),
            "major_portfolio_appointments": sum(1 for a in d_appts if a["portfolio_weight"] == 3),
            "cm_terms": cm_terms_by_dist.get(dist, 0),
            "cm_days": cm_days_by_dist.get(dist, 0),
            "population_2011": d_pop,
            "pop_share_pct": pop_share,
            "seat_count_2009": d_seats,
            "appt_vs_pop_ratio": round(appt_share / pop_share, 2) if pop_share else None,
            "first_year": min(yrs) if yrs else None,
            "last_year": max(yrs) if yrs else None,
            "top_ministers": [
                m["canonical_name"]
                for m in sorted(
                    [mm for mm in ministers if mm["home_district"] == dist],
                    key=lambda x: -x["cumulative_tenure_days"],
                )[:8]
            ],
        })

    # 9. Decade-wise timeline, CM-region matrix, region-dept matrix, turnover heatmap
    decades = ["1960s", "1970s", "1980s", "1990s", "2000s", "2010s", "2020s"]
    decade_timeline: list[dict[str, Any]] = []
    for dec in decades:
        d_start = int(dec[:4])
        d_appts = [a for a in verified_geo_appts if a["took_office"] and d_start <= int(a["took_office"][:4]) < d_start + 10]
        tot = len(d_appts) or 1
        row_out: dict[str, Any] = {"decade": dec, "total_verified_appts": len(d_appts)}
        for reg in ALL_REGIONS:
            cnt = sum(1 for a in d_appts if a["region"] == reg)
            row_out[reg] = round((cnt / tot) * 100, 1)
            row_out[f"{reg}_n"] = cnt
        decade_timeline.append(row_out)

    # Enrich each government object with live stats
    gov_summary_appts: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for a in appointments:
        gov_summary_appts[a["govt_id"]].append(a)

    cm_region_matrix: list[dict[str, Any]] = []
    for g in governments:
        ga = gov_summary_appts.get(g["govt_id"], [])
        g_uniq = sorted({a["minister_id"] for a in ga})
        g_geo = [a for a in ga if a["region"]]
        g_geo_tot = len(g_geo) or 1
        party_cnt = Counter(a["party"] for a in ga if a["party"] != "Not available")
        reg_cnt = Counter(a["region"] for a in g_geo)
        g["total_appointments"] = len(ga)
        g["unique_ministers"] = len(g_uniq)
        g["geo_matched_appointments"] = len(g_geo)
        g["geo_match_pct"] = round((len(g_geo) / len(ga)) * 100, 1) if ga else 0.0
        g["party_mix"] = dict(party_cnt.most_common(6))
        g["region_mix"] = {r: reg_cnt.get(r, 0) for r in ALL_REGIONS}
        if not g["is_presidents_rule"]:
            m_row: dict[str, Any] = {
                "govt_id": g["govt_id"],
                "ministry_title": g["ministry_title"],
                "cm_name": g["cm_name"],
                "term_start": g["term_start"],
                "year": int(g["term_start"][:4]),
                "total_geo_appts": len(g_geo),
                "total_appts": len(ga),
            }
            for r in ALL_REGIONS:
                m_row[r] = round((reg_cnt.get(r, 0) / g_geo_tot) * 100, 1) if g_geo else 0.0
                m_row[f"{r}_n"] = reg_cnt.get(r, 0)
            cm_region_matrix.append(m_row)

    # Top 18 departments for Region x Dept matrix & Turnover Heatmap
    top_depts = departments[:18]
    region_dept_matrix = [
        {
            "department": d["department"],
            "weight": d["weight"],
            "total_assignments": d["total_assignments"],
            "unique_ministers": d["unique_ministers"],
            "additional_charge_count": d["additional_charge_count"],
            "regions": d["region_breakdown"],
        }
        for d in top_depts
    ]

    turnover_heatmap = []
    for d in top_depts:
        dec_counts = {}
        for dec in decades:
            ds = int(dec[:4])
            dec_counts[dec] = sum(
                1 for t in d["timeline"] if t["took_office"] and ds <= int(t["took_office"][:4]) < ds + 10
            )
        turnover_heatmap.append({
            "department": d["department"],
            "weight": d["weight"],
            "total": d["total_assignments"],
            "turnover_per_decade": d["turnover_per_decade"],
            "decades": dec_counts,
        })

    # 10. Save normalized relational tables to SQLite (non-destructive: gov_* prefix)
    con.executescript(
        """
        DROP TABLE IF EXISTS gov_states;
        DROP TABLE IF EXISTS gov_governments;
        DROP TABLE IF EXISTS gov_ministers;
        DROP TABLE IF EXISTS gov_appointments;
        DROP TABLE IF EXISTS gov_department_assignments;
        DROP TABLE IF EXISTS gov_audit_issues;

        CREATE TABLE gov_states (
          state_code TEXT PRIMARY KEY,
          state_name TEXT NOT NULL,
          formation_date TEXT NOT NULL,
          legislature_type TEXT,
          current_seats INTEGER
        );
        CREATE TABLE gov_governments (
          govt_id TEXT PRIMARY KEY,
          state_code TEXT NOT NULL,
          election_year INTEGER,
          ministry_title TEXT NOT NULL,
          cm_name TEXT,
          cm_party TEXT,
          coalition TEXT,
          term_start TEXT,
          term_end TEXT,
          tenure_days INTEGER,
          is_presidents_rule INTEGER,
          is_current INTEGER,
          era_group TEXT,
          source_name TEXT,
          source_url TEXT,
          verification_status TEXT
        );
        CREATE TABLE gov_ministers (
          minister_id TEXT PRIMARY KEY,
          state_code TEXT NOT NULL,
          canonical_name TEXT NOT NULL,
          aliases_json TEXT,
          person_id TEXT,
          primary_party TEXT,
          home_district TEXT,
          home_district_note TEXT,
          native_town TEXT,
          last_known_constituency TEXT,
          region TEXT,
          division TEXT,
          is_verified_geo INTEGER,
          first_year INTEGER,
          last_year INTEGER,
          total_ministries_served INTEGER,
          total_appointments INTEGER,
          cumulative_tenure_days INTEGER,
          highest_rank TEXT
        );
        CREATE TABLE gov_appointments (
          appt_id TEXT PRIMARY KEY,
          state_code TEXT NOT NULL,
          govt_id TEXT NOT NULL,
          minister_id TEXT NOT NULL,
          minister_name_raw TEXT,
          rank TEXT,
          is_additional_charge INTEGER,
          portfolios_raw TEXT,
          portfolio_weight INTEGER,
          party TEXT,
          constituency_raw TEXT,
          district TEXT,
          region TEXT,
          division TEXT,
          geo_match_method TEXT,
          took_office TEXT,
          left_office TEXT,
          tenure_days INTEGER,
          source_name TEXT,
          source_url TEXT,
          verification_status TEXT,
          confidence TEXT
        );
        CREATE TABLE gov_department_assignments (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          state_code TEXT NOT NULL,
          govt_id TEXT NOT NULL,
          minister_id TEXT NOT NULL,
          department_canonical TEXT,
          rank TEXT,
          is_additional_charge INTEGER,
          party TEXT,
          district TEXT,
          region TEXT,
          took_office TEXT,
          left_office TEXT,
          tenure_days INTEGER,
          source_url TEXT
        );
        CREATE TABLE gov_audit_issues (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          issue_type TEXT,
          severity TEXT,
          govt_id TEXT,
          entity_name TEXT,
          detail TEXT
        );
        """
    )

    con.execute(
        "INSERT INTO gov_states VALUES (?, ?, ?, ?, ?)",
        (STATE_CODE, "Maharashtra", "1960-05-01", "Bicameral (Vidhan Sabha + Vidhan Parishad)", 288),
    )
    con.executemany(
        "INSERT INTO gov_governments VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            (
                g["govt_id"], STATE_CODE, g["election_year"], g["ministry_title"], g["cm_name"],
                g["cm_party"], g["coalition"], g["term_start"], g["term_end"], g["tenure_days"],
                int(g["is_presidents_rule"]), int(g["is_current"]), g["era_group"],
                g["source_name"], g["source_url"], g["verification_status"],
            )
            for g in governments
        ],
    )
    con.executemany(
        "INSERT INTO gov_ministers VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            (
                m["minister_id"], STATE_CODE, m["canonical_name"], json.dumps(m["aliases"]),
                m["person_id"], m["primary_party"], m["home_district"], m["home_district_note"],
                m["native_town"], m["last_known_constituency"], m["region"], m["division"],
                int(m["is_verified_geo"]), m["first_year"], m["last_year"],
                m["total_ministries_served"], m["total_appointments"], m["cumulative_tenure_days"],
                m["highest_rank"],
            )
            for m in ministers
        ],
    )
    con.executemany(
        "INSERT INTO gov_appointments VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            (
                a["appt_id"], STATE_CODE, a["govt_id"], a["minister_id"], a["minister_name"],
                a["rank"], int(a["is_additional_charge"]), a["portfolios_raw"], a["portfolio_weight"],
                a["party"], a["constituency_raw"], a["district"], a["region"], a["division"],
                a["geo_match_method"], a["took_office"], a["left_office"], a["tenure_days"],
                a["source_name"], a["source_url"], a["verification_status"], a["confidence"],
            )
            for a in appointments
        ],
    )
    con.executemany(
        "INSERT INTO gov_department_assignments (state_code, govt_id, minister_id, department_canonical, rank, is_additional_charge, party, district, region, took_office, left_office, tenure_days, source_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            (
                STATE_CODE, r["govt_id"], r["minister_id"], r["dept"], r["rank"],
                int(r["is_additional_charge"]), r["party"], r["district"], r["region"],
                r["took_office"], r["left_office"], r["tenure_days"], r["source_url"],
            )
            for r in dept_assignments
        ],
    )
    con.executemany(
        "INSERT INTO gov_audit_issues (issue_type, severity, govt_id, entity_name, detail) VALUES (?, ?, ?, ?, ?)",
        [(i["issue_type"], i["severity"], i["govt_id"], i["entity_name"], i["detail"]) for i in audit_issues],
    )
    con.commit()
    con.close()

    # 11. Build lean static JSON bundle for instant interactive frontend exploration
    # Trim appointment list inside top-level payload (already embedded in each minister profile & department timeline!)
    bundle = {
        "meta": {
            "state_code": STATE_CODE,
            "state_name": "Maharashtra",
            "formation_date": "1960-05-01",
            "as_of_date": AS_OF_STR,
            "total_governments": n_govs,
            "total_presidents_rule": len(governments) - n_govs,
            "total_unique_cms": len(cm_archive),
            "total_unique_ministers": len(ministers),
            "verified_geo_ministers": sum(1 for m in ministers if m["is_verified_geo"]),
            "verified_geo_pct": round((sum(1 for m in ministers if m["is_verified_geo"]) / len(ministers)) * 100, 1) if ministers else 0.0,
            "total_appointments": len(appointments),
            "verified_geo_appointments": total_ver_appts,
            "verified_geo_appointments_pct": round((total_ver_appts / len(appointments)) * 100, 1) if appointments else 0.0,
            "total_departments": len(departments),
            "census_year": 2011,
            "caveat_geo": "Electoral district / assigned district is linked strictly via verified cabinet tables, CM archives, or unambiguous ECI/TCPD winner matches (±12 yrs). Native town/village is left NULL unless independently sourced. Districts carved after 1960 (e.g., Mumbai Suburban 1990, Gondia & Hingoli 1999, Palghar 2014) reflect modern boundaries.",
            "caveat_tenure": "Cumulative tenure merges overlapping portfolio spells per minister so additional charges never inflate time in office.",
            "caveat_departments": "Fewer appointments or shorter spells do not automatically imply neglect — departments are frequently renamed, merged, or held as additional charges.",
        },
        "governments": governments,
        "cm_archive": cm_archive,
        "ministers": ministers,
        "departments": departments,
        "regional_metrics": region_metrics,
        "district_metrics": district_metrics,
        "decade_timeline": decade_timeline,
        "cm_region_matrix": cm_region_matrix,
        "region_dept_matrix": region_dept_matrix,
        "turnover_heatmap": turnover_heatmap,
        "verified_2025_2026_events": cm_bundle.get("verified_2025_2026_events", []),
        "current_cabinet_verified": cm_bundle.get("cabinet_2024_2026", []),
        "audit": {
            "duplicate_name_variants_merged": dup_merges,
            "unmatched_geo_ministers": sum(1 for m in ministers if not m["is_verified_geo"]),
            "missing_date_fallbacks": sum(1 for i in audit_issues if i["issue_type"] == "missing_start_date_inferred_from_ministry"),
            "date_order_anomalies_fixed": sum(1 for i in audit_issues if i["issue_type"] == "date_order_anomaly"),
            "single_source_records_pct": round((sum(1 for a in appointments if a["verification_status"] == "Single source") / len(appointments)) * 100, 1) if appointments else 0.0,
            "sample_issues": audit_issues[:25],
        },
    }

    OUT_JSON.write_text(json.dumps(bundle, ensure_ascii=False, separators=(",", ":")))
    search_items: list[dict[str, str]] = []
    for m in ministers:
        dist_txt = m["home_district"] or "District unverified"
        search_items.append({
            "type": "minister",
            "id": m["minister_id"],
            "label": m["canonical_name"],
            "sublabel": f"{m['highest_rank']} · {m['primary_party']} · {dist_txt} ({m['first_year']}–{m['last_year']})",
            "aliases": " ".join(m["aliases"] + [m["home_district"] or "", m["last_known_constituency"] or "", m["region"] or "", m["primary_party"]]),
        })
    for d in departments:
        search_items.append({
            "type": "department",
            "id": d["department"],
            "label": d["department"],
            "sublabel": f"Department history · {d['unique_ministers']} ministers · {d['ministries_covered']} ministries",
            "aliases": f"ministry portfolio {d['history_note']}",
        })
    search_out = DATA_DIR / "governance_search.json"
    search_out.write_text(json.dumps(search_items, ensure_ascii=False, separators=(",", ":")))
    size_kb = OUT_JSON.stat().st_size / 1024
    print(f"Built {OUT_JSON.name} ({size_kb:.1f} KB) + {search_out.name} ({len(search_items)} items, {search_out.stat().st_size/1024:.1f} KB)")
    print(f"  Governments: {n_govs} ministries + {len(governments)-n_govs} President's Rule = {len(governments)}")
    print(f"  Unique Ministers: {len(ministers)} ({bundle['meta']['verified_geo_ministers']} geo-verified, {bundle['meta']['verified_geo_pct']}%)")
    print(f"  Appointments: {len(appointments)} ({total_ver_appts} geo-verified, {bundle['meta']['verified_geo_appointments_pct']}%)")
    print(f"  Departments: {len(departments)} | Audit dup merges: {dup_merges} | Date anomalies: {bundle['audit']['date_order_anomalies_fixed']}")
    print("  Regions:")
    for r in region_metrics:
        print(f"    {r['region']:24s} appts={r['total_appointments']:4d} ({r['representation_share_pct']:4.1f}%) uniq={r['unique_ministers']:3d} pop={r['pop_share_pct']:4.1f}% ratio={r['appt_vs_pop_ratio']}")


if __name__ == "__main__":
    run()
