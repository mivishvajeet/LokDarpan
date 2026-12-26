"""Curated, source-attributed reference data for Maharashtra (1960-2026).

Data integrity rules:
- Missing/unsourced values are None (stored as SQL NULL and shown as 'Not available').
- Caste/sub-caste recorded only where a citable public source states it.
- Pending criminal cases are never equated with convictions.
- Every reference row carries Source_Name, Source_URL, Retrieved_On, Verification_Status.
"""

from __future__ import annotations

RETRIEVED_ON = "2026-12-26"
AS_OF_DATE = "2026-12-26"

# ---------------------------------------------------------------------------
# 1. Sources Registry
# ---------------------------------------------------------------------------
SOURCES = [
    {
        "source_id": "ECI_STAT",
        "source_name": "Election Commission of India (Statistical Reports)",
        "source_url": "https://www.eci.gov.in/statistical-reports",
        "category": "Official Count",
        "citation": "Election Commission of India, Statistical Reports on General Election to the Legislative Assembly of Maharashtra (1962-2024) and Bye-elections (2022-2026).",
        "licence_note": "Public government statistical publication.",
        "retrieved_on": RETRIEVED_ON,
        "verification_status": "Verified",
    },
    {
        "source_id": "INROLLS_ECI_2024",
        "source_name": "in-rolls/eci_results (ECI 2024 & Bye-elections Archive)",
        "source_url": "https://github.com/in-rolls/eci_results",
        "category": "Official Count",
        "citation": "ECI 2024 Maharashtra Assembly & 2022-2026 Bye-elections compiled in TCPD schema (AE_2023_2026.csv.gz, AE_byelections_2022_2026.csv.gz).",
        "licence_note": "Open repository re-packaging ECI statistical reports.",
        "retrieved_on": RETRIEVED_ON,
        "verification_status": "Verified",
    },
    {
        "source_id": "TCPD_LOKDHABA",
        "source_name": "TCPD Lok Dhaba (via OpenCity / avkad3 archive)",
        "source_url": "https://lokdhaba.ashoka.edu.in/",
        "category": "Academic Archive",
        "citation": "Jensenius, F. R. & Verniers, G. (2017). Studying Indian Politics with Large-scale Data: Indian Election Data 1961-Today. Studies in Indian Politics, 5(2), 269-275. Development Data Lab SHRUG (docs.devdatalab.org).",
        "licence_note": "TCPD Lok Dhaba academic open dataset (CC BY-NC-SA).",
        "retrieved_on": RETRIEVED_ON,
        "verification_status": "Verified",
    },
    {
        "source_id": "DATAMEET_AE",
        "source_name": "DataMeet India Election Data (1962-2009)",
        "source_url": "https://github.com/datameet/india-election-data",
        "category": "Official Count (Community Digitized)",
        "citation": "DataMeet community repository of historical ECI Assembly Election candidate-level results (assembly.csv, 1962-2009).",
        "licence_note": "Open community dataset derived from ECI statistical reports.",
        "retrieved_on": RETRIEVED_ON,
        "verification_status": "Verified",
    },
    {
        "source_id": "DATAMEET_MAPS",
        "source_name": "DataMeet Maps (India_AC & Census 2011 Districts)",
        "source_url": "https://github.com/datameet/maps",
        "category": "Geospatial Boundary",
        "citation": "DataMeet India_AC shapefile (post-2008 delimitation, scraped from ECI psleci.nic.in) and Census 2011 district boundaries.",
        "licence_note": "CC BY 2.5 India. Note: README flags minor positional shifts and pre-2014 Palghar-within-Thane grouping.",
        "retrieved_on": RETRIEVED_ON,
        "verification_status": "Verified",
    },
    {
        "source_id": "TCPD_PRE2008_MAPS",
        "source_name": "TCPD pre2008Maps (Maharashtra pre-2008 AC GeoJSON)",
        "source_url": "https://github.com/tcpd/pre2008Maps",
        "category": "Geospatial Boundary",
        "citation": "Trivedi Centre for Political Data (Ashoka University), pre-2008 Maharashtra 288 Assembly Constituency boundary polygons (1978-2004 delimitation era).",
        "licence_note": "Academic open dataset. Spatial-joined to Census 2011 districts for Region assignment.",
        "retrieved_on": RETRIEVED_ON,
        "verification_status": "Verified",
    },
    {
        "source_id": "MAHASUGAR",
        "source_name": "Sugar Commissionerate, Government of Maharashtra",
        "source_url": "https://mahasugar.in/sugar-factories.php",
        "category": "Official Record",
        "citation": "Official list of registered cooperative sugar factories (daily crushing capacity TCD, registration dates) and 2011-2025/26 sugar statistics table.",
        "licence_note": "Kept strictly at district level; never copied down to individual AC seats.",
        "retrieved_on": RETRIEVED_ON,
        "verification_status": "Verified",
    },
    {
        "source_id": "TCPD_IED",
        "source_name": "TCPD Indian Elections Dataset (1951-62) & PPI (1962-2021)",
        "source_url": "https://github.com/tcpd/IndianElectionsDataset_1951-to-1962",
        "category": "Academic Archive",
        "citation": "Bombay State 1952 & 1957 Assembly summaries (pre-bifurcation; source of 1st Maharashtra Assembly formed 1 May 1960) and Political Parties of India metadata.",
        "licence_note": "TCPD academic open release on GitHub.",
        "retrieved_on": RETRIEVED_ON,
        "verification_status": "Verified",
    },
    {
        "source_id": "ADR_MYNETA",
        "source_name": "ADR / Maharashtra Election Watch / MyNeta",
        "source_url": "https://www.myneta.info/",
        "category": "Affidavit Self-Declaration",
        "citation": "Association for Democratic Reforms (adrindia.org) & MyNeta. Affidavit linkage method cited from Prakash, Rockmore & Uppal (2019), Journal of Development Economics.",
        "licence_note": "Candidate self-declarations filed with ECI. Pending cases are not convictions.",
        "retrieved_on": RETRIEVED_ON,
        "verification_status": "Verified",
    },
    {
        "source_id": "MH_LEGISLATURE",
        "source_name": "Maharashtra Legislature Secretariat & Govt Gazette",
        "source_url": "https://www.mls.org.in/",
        "category": "Official Record",
        "citation": "Maharashtra Legislative Assembly / Council Secretariat, PRS Legislative Research (prsindia.org), and Government of Maharashtra Gazette notifications.",
        "licence_note": "Official state legislative record.",
        "retrieved_on": RETRIEVED_ON,
        "verification_status": "Verified",
    },
    {
        "source_id": "CSDS_LOKNITI",
        "source_name": "CSDS-Lokniti Post-Poll Survey",
        "source_url": "https://www.lokniti.org/",
        "category": "Survey Estimate",
        "citation": "Centre for the Study of Developing Societies (CSDS) - Lokniti Maharashtra Assembly Post-Poll Surveys (2014; 2024 published in The Hindu, n=3,959 across 40 ACs / 160 polling stations).",
        "licence_note": "Survey estimates only; ECI does not record votes by caste.",
        "retrieved_on": RETRIEVED_ON,
        "verification_status": "Verified",
    },
    {
        "source_id": "CENSUS_2011",
        "source_name": "Census of India 2011 (Maharashtra)",
        "source_url": "https://censusindia.gov.in/",
        "category": "Official Count",
        "citation": "Office of the Registrar General & Census Commissioner, India. Total MH pop: 112,374,333; SC: 11.81%; ST: 9.35%; Religion tables C-01.",
        "licence_note": "Official decennial census.",
        "retrieved_on": RETRIEVED_ON,
        "verification_status": "Verified",
    },
    {
        "source_id": "MSBCC_COMMISSIONS",
        "source_name": "Maharashtra State Backward Class Commissions (Gaikwad 2018 & Banthia 2022)",
        "source_url": "https://main.sci.gov.in/",
        "category": "Commission Estimate (Litigated)",
        "citation": "Justice M.G. Gaikwad Commission (2018, Maratha ~30%; SEBC Act 2018 struck down in Dr. Jaishri Laxmanrao Patil v. State of Maharashtra, May 2021). Jayantkumar Banthia Commission (2022, OBC ~37% for local body quota subject to 50% ceiling).",
        "licence_note": "Estimates contested in litigation; explicitly distinguished from Census counts.",
        "retrieved_on": RETRIEVED_ON,
        "verification_status": "Verified",
    },
    {
        "source_id": "NEWS_2025_2026",
        "source_name": "Press Reporting (The Hindu, Indian Express, India Today, TOI, 2025-2026)",
        "source_url": "https://www.thehindu.com/",
        "category": "Secondary News Source",
        "citation": "Verified cross-reported events: Dhananjay Munde resignation (4 Mar 2025), Chhagan Bhujbal induction (20 May 2025), Manikrao Kokate reshuffle (31 Jul 2025) & resignation (18 Dec 2025), Ajit Pawar demise (28 Jan 2026), Sunetra Pawar swearing-in (31 Jan 2026), Baramati & Rahuri bye-elections (Apr/May 2026).",
        "licence_note": "Cross-checked across multiple national newspapers and Wikipedia/ECI summaries.",
        "retrieved_on": RETRIEVED_ON,
        "verification_status": "Verified",
    },
    {
        "source_id": "DERIVED_ANALYTICS",
        "source_name": "SattaGraph Derived Analytics",
        "source_url": "https://github.com/SattaGraph",
        "category": "Derived Metric",
        "citation": "Computed reproducibly from raw tables: ENP = 1/sum(v_i^2), Pedersen volatility, Spoiler-gap flag, Portfolio Power Disparity, Moran's I (Queen contiguity, 999 perms, BH-FDR), logistic regression.",
        "licence_note": "Derived metric; inspect source formula in methodology panel.",
        "retrieved_on": RETRIEVED_ON,
        "verification_status": "Verified",
    },
]

# ---------------------------------------------------------------------------
# 2. Delimitation Eras
# ---------------------------------------------------------------------------
DELIMITATION_ERAS = [
    {
        "era_id": "pre-1967",
        "label": "Pre-1967 (1962 Assembly)",
        "house_size": 264,
        "elections": "1962",
        "has_ac_polygons": 0,
        "notes": "Based on Delimitation Order 1956 (post-1960 bifurcation of Bombay State). No open AC shapefile exists; shown via district boundaries & seat grid.",
    },
    {
        "era_id": "1967-1972",
        "label": "1967–1972 (1967, 1972 Assemblies)",
        "house_size": 270,
        "elections": "1967, 1972",
        "has_ac_polygons": 0,
        "notes": "Based on Delimitation Commission Order 1966 (270 elected seats). No open AC shapefile exists; shown via district boundaries & seat grid.",
    },
    {
        "era_id": "1978-2004",
        "label": "1978–2004 (7 Assemblies)",
        "house_size": 288,
        "elections": "1978, 1980, 1985, 1990, 1995, 1999, 2004",
        "has_ac_polygons": 1,
        "notes": "Based on Delimitation Order 1976 (288 elected seats). Vector polygons from TCPD pre2008Maps (288/288 exact match). No seat-level swing computed across 2004→2009.",
    },
    {
        "era_id": "2009+",
        "label": "2009 Onwards (Post-2008 Delimitation)",
        "house_size": 288,
        "elections": "2009, 2014, 2019, 2024",
        "has_ac_polygons": 1,
        "notes": "Based on Delimitation Order 2008 (288 elected seats). Vector polygons from DataMeet India_AC (CC BY 2.5 India). No seat-level swing computed between 2004 and 2009.",
    },
]

# ---------------------------------------------------------------------------
# 3. Fixed Colourblind-Safe Muted Party Palette & Canonical Codes
# ---------------------------------------------------------------------------
PARTIES = [
    {"party_code": "BJP", "party_name": "Bharatiya Janata Party", "marathi_name": "भारतीय जनता पक्ष", "short_label": "BJP", "color_hex": "#D97706", "symbol_glyph": "●", "founded_year": 1980, "parent_party": "JNP", "notes": "Formed in 1980 from the erstwhile Bharatiya Jana Sangh faction of Janata Party."},
    {"party_code": "INC", "party_name": "Indian National Congress", "marathi_name": "भारतीय राष्ट्रीय काँग्रेस", "short_label": "INC", "color_hex": "#0F766E", "symbol_glyph": "■", "founded_year": 1885, "parent_party": None, "notes": "Experienced splits in 1969, 1978 (INC-I/INC-U), and 1999 (NCP)."},
    {"party_code": "SHS", "party_name": "Shiv Sena", "marathi_name": "शिवसेना", "short_label": "SHS", "color_hex": "#B45309", "symbol_glyph": "▲", "founded_year": 1966, "parent_party": None, "notes": "Founded 1966. Split in 2006 (MNS) and 2022 (ECI recognised Eknath Shinde faction as SHS)."},
    {"party_code": "SS-UBT", "party_name": "Shiv Sena (Uddhav Balasaheb Thackeray)", "marathi_name": "शिवसेना (उद्धव बाळासाहेब ठाकरे)", "short_label": "UBT", "color_hex": "#9A3412", "symbol_glyph": "◆", "founded_year": 2022, "parent_party": "SHS", "notes": "Formed following the June 2022 split in Shiv Sena; symbol allotted by ECI."},
    {"party_code": "NCP", "party_name": "Nationalist Congress Party", "marathi_name": "राष्ट्रवादी काँग्रेस पक्ष", "short_label": "NCP", "color_hex": "#4338CA", "symbol_glyph": "▼", "founded_year": 1999, "parent_party": "INC", "notes": "Formed May 1999 by Sharad Pawar, P.A. Sangma, Tariq Anwar. Split July 2023 (ECI recognised Ajit Pawar faction as NCP)."},
    {"party_code": "NCP-SP", "party_name": "NCP (Sharadchandra Pawar)", "marathi_name": "राष्ट्रवादी काँग्रेस (शरदचंद्र पवार)", "short_label": "SP-N", "color_hex": "#3B82F6", "symbol_glyph": "◇", "founded_year": 2023, "parent_party": "NCP", "notes": "Formed following the July 2023 split in NCP; led by Sharad Pawar."},
    {"party_code": "MNS", "party_name": "Maharashtra Navnirman Sena", "marathi_name": "महाराष्ट्र नवनिर्माण सेना", "short_label": "MNS", "color_hex": "#7C3AED", "symbol_glyph": "△", "founded_year": 2006, "parent_party": "SHS", "notes": "Founded March 2006 by Raj Thackeray after exiting Shiv Sena."},
    {"party_code": "JNP", "party_name": "Janata Party", "marathi_name": "जनता पक्ष", "short_label": "JNP", "color_hex": "#0284C7", "symbol_glyph": "□", "founded_year": 1977, "parent_party": "BJS", "notes": "Coalition formed post-Emergency in 1977; major opposition in 1978 (99 seats)."},
    {"party_code": "JD", "party_name": "Janata Dal", "marathi_name": "जनता दल", "short_label": "JD", "color_hex": "#0369A1", "symbol_glyph": "□", "founded_year": 1988, "parent_party": "JNP", "notes": "Successor merger of Janata Party factions in 1988."},
    {"party_code": "BJS", "party_name": "Bharatiya Jana Sangh", "marathi_name": "भारतीय जनसंघ", "short_label": "BJS", "color_hex": "#EA580C", "symbol_glyph": "●", "founded_year": 1951, "parent_party": None, "notes": "Predecessor to BJP; merged into Janata Party in 1977."},
    {"party_code": "INC(U)", "party_name": "Indian National Congress (Urs) / Congress (S)", "marathi_name": "काँग्रेस (उर्स / एस)", "short_label": "IC-S", "color_hex": "#14B8A6", "symbol_glyph": "■", "founded_year": 1978, "parent_party": "INC", "notes": "1978 split; led in Maharashtra by Sharad Pawar as IC(S) before merging back into INC in 1986."},
    {"party_code": "PWPI", "party_name": "Peasants and Workers Party of India", "marathi_name": "शेतकरी कामगार पक्ष", "short_label": "PWP", "color_hex": "#BE123C", "symbol_glyph": "★", "founded_year": 1947, "parent_party": None, "notes": "Historic Maharashtra agrarian left party, primary opposition in 1962 & 1967."},
    {"party_code": "RPI", "party_name": "Republican Party of India / BBM", "marathi_name": "रिपब्लिकन पक्ष / भारीप", "short_label": "RPI", "color_hex": "#4F46E5", "symbol_glyph": "○", "founded_year": 1957, "parent_party": None, "notes": "Ambedkarite party lineage; multiple factions including RPI(A) and Bharipa Bahujan Mahasangh (BBM)."},
    {"party_code": "CPI", "party_name": "Communist Party of India", "marathi_name": "भारतीय कम्युनिस्ट पक्ष", "short_label": "CPI", "color_hex": "#9F1239", "symbol_glyph": "✦", "founded_year": 1925, "parent_party": None, "notes": "Left party active in Mumbai, Konkan, and Vidarbha."},
    {"party_code": "CPM", "party_name": "CPI (Marxist)", "marathi_name": "माकप", "short_label": "CPM", "color_hex": "#881337", "symbol_glyph": "✦", "founded_year": 1964, "parent_party": "CPI", "notes": "Formed after 1964 CPI split; strong pockets in Palghar/Thane & Nashik tribal belts."},
    {"party_code": "PSP", "party_name": "Praja Socialist Party / SSP", "marathi_name": "प्रजा समाजवादी पक्ष", "short_label": "PSP", "color_hex": "#0D9488", "symbol_glyph": "◇", "founded_year": 1952, "parent_party": None, "notes": "Socialist party active in 1962-1972."},
    {"party_code": "SP", "party_name": "Samajwadi Party", "marathi_name": "समाजवादी पक्ष", "short_label": "SP", "color_hex": "#15803D", "symbol_glyph": "●", "founded_year": 1992, "parent_party": "JD", "notes": "Active in urban pockets (Mumbai, Malegaon, Bhiwandi)."},
    {"party_code": "AIMIM", "party_name": "AIMIM", "marathi_name": "एआयएमआयएम", "short_label": "AIM", "color_hex": "#166534", "symbol_glyph": "■", "founded_year": 1957, "parent_party": None, "notes": "Won seats in 2014 (2), 2019 (2), 2024 (1)."},
    {"party_code": "BSP", "party_name": "Bahujan Samaj Party", "marathi_name": "बहुजन समाज पक्ष", "short_label": "BSP", "color_hex": "#1D4ED8", "symbol_glyph": "▲", "founded_year": 1984, "parent_party": None, "notes": "Contests broadly, especially in Vidarbha."},
    {"party_code": "BVA", "party_name": "Bahujan Vikas Aaghadi", "marathi_name": "बहुजन विकास आघाडी", "short_label": "BVA", "color_hex": "#65A30D", "symbol_glyph": "●", "founded_year": 2009, "parent_party": None, "notes": "Regional party based in Vasai-Virar / Palghar belt."},
    {"party_code": "JSS", "party_name": "Jan Surajya Shakti", "marathi_name": "जनसुराज्य शक्ती", "short_label": "JSS", "color_hex": "#CA8A04", "symbol_glyph": "◆", "founded_year": 2004, "parent_party": None, "notes": "Western Maharashtra regional party (Kolhapur belt)."},
    {"party_code": "SWP", "party_name": "Swabhimani Paksha", "marathi_name": "स्वाभिमानी पक्ष", "short_label": "SWP", "color_hex": "#6D28D9", "symbol_glyph": "○", "founded_year": 2004, "parent_party": None, "notes": "Farmers' movement party in Western Maharashtra."},
    {"party_code": "IND", "party_name": "Independent", "marathi_name": "अपक्ष", "short_label": "IND", "color_hex": "#64748B", "symbol_glyph": "·", "founded_year": None, "parent_party": None, "notes": "Non-party independent candidates (45 won in 1995, 13 in 2019, 2 in 2024)."},
    {"party_code": "OTH", "party_name": "Other Parties", "marathi_name": "इतर पक्ष", "short_label": "OTH", "color_hex": "#94A3B8", "symbol_glyph": "×", "founded_year": None, "parent_party": None, "notes": "Smaller registered/unrecognised parties grouped for visualization."},
]

# Raw-to-canonical party code mapping (original raw code preserved in candidates table)
PARTY_NORMALIZE = {
    "INC": "INC", "INC(I)": "INC", "INCI": "INC", "NCO": "INC",
    "INC(U)": "INC(U)", "ICS": "INC(U)", "IC(S)": "INC(U)", "INC(S)": "INC(U)",
    "BJP": "BJP", "BJS": "BJS", "JNP": "JNP", "JNP(SC)": "JNP", "JNP(JP)": "JNP",
    "JD": "JD", "JD(S)": "JD", "JD(U)": "JD",
    "SHS": "SHS", "SS": "SHS",
    "SHSUBT": "SS-UBT", "SS(UBT)": "SS-UBT", "SHS(UBT)": "SS-UBT", "ShivSena (Uddhav Balasaheb Thackeray)": "SS-UBT",
    "NCP": "NCP",
    "NCPSP": "NCP-SP", "NCP(SP)": "NCP-SP", "NCP-SP": "NCP-SP",
    "MNS": "MNS",
    "PWP": "PWPI", "PWPI": "PWPI",
    "CPI": "CPI", "CPM": "CPM", "CPI(M)": "CPM",
    "PSP": "PSP", "SSP": "PSP", "SOC": "PSP", "SOP": "PSP",
    "RPI": "RPI", "RPK": "RPI", "RPI(A)": "RPI", "BBM": "RPI", "VBA": "RPI",
    "SP": "SP", "AIMIM": "AIMIM", "BSP": "BSP", "BVA": "BVA", "JSS": "JSS", "SWP": "SWP",
    "IND": "IND",
}

# Lineage harmonization (maps split factions back to parent lineage for continuity Pedersen volatility)
LINEAGE_HARMONIZE = {
    "INC(U)": "INC",
    "NCP": "INC",
    "NCP-SP": "INC",
    "BJS": "BJP",
    "JNP": "JD",
    "SS-UBT": "SHS",
    "MNS": "SHS",
}

PARTY_LINEAGE_EDGES = [
    {"from_party": "BJS", "to_party": "JNP", "event_year": 1977, "event_type": "Merger", "summary": "BJS merged into Janata Party post-Emergency.", "source_id": "ECI_STAT"},
    {"from_party": "JNP", "to_party": "BJP", "event_year": 1980, "event_type": "Split/Re-founding", "summary": "Former BJS leaders launched Bharatiya Janata Party in April 1980.", "source_id": "ECI_STAT"},
    {"from_party": "INC", "to_party": "INC(U)", "event_year": 1978, "event_type": "Split", "summary": "INC split into INC(I) and INC(U)/Congress(S); Sharad Pawar led PDF coalition.", "source_id": "ECI_STAT"},
    {"from_party": "INC(U)", "to_party": "INC", "event_year": 1986, "event_type": "Merger", "summary": "Congress(S) under Sharad Pawar merged back into INC.", "source_id": "MH_LEGISLATURE"},
    {"from_party": "INC", "to_party": "NCP", "event_year": 1999, "event_type": "Split", "summary": "Sharad Pawar, P.A. Sangma and Tariq Anwar founded NCP (May 1999).", "source_id": "ECI_STAT"},
    {"from_party": "SHS", "to_party": "MNS", "event_year": 2006, "event_type": "Split", "summary": "Raj Thackeray exited Shiv Sena and launched MNS (March 2006).", "source_id": "ECI_STAT"},
    {"from_party": "SHS", "to_party": "SS-UBT", "event_year": 2022, "event_type": "Split", "summary": "Eknath Shinde faction recognised as SHS; Uddhav Thackeray camp named SS-UBT (June 2022 split).", "source_id": "ECI_STAT"},
    {"from_party": "NCP", "to_party": "NCP-SP", "event_year": 2023, "event_type": "Split", "summary": "Ajit Pawar faction recognised as NCP; Sharad Pawar camp named NCP-SP (July 2023 split).", "source_id": "ECI_STAT"},
    {"from_party": "CPI", "to_party": "CPM", "event_year": 1964, "event_type": "Split", "summary": "CPI(M) split from CPI nationally in 1964.", "source_id": "ECI_STAT"},
    {"from_party": "JNP", "to_party": "JD", "event_year": 1988, "event_type": "Merger", "summary": "Janata Party factions merged into Janata Dal in 1988.", "source_id": "ECI_STAT"},
]

# ---------------------------------------------------------------------------
# 4. District-to-Region Mapping (with old/new names & Marathi spellings)
# ---------------------------------------------------------------------------
DISTRICT_REGION_MAP = [
    # Western Maharashtra (6 districts, 70 seats post-2008)
    {"raw_key": "PUNE", "district": "Pune", "old_name": "Poona", "marathi": "पुणे", "region": "Western Maharashtra", "tier_hint": "Metro"},
    {"raw_key": "SATARA", "district": "Satara", "old_name": None, "marathi": "सातारा", "region": "Western Maharashtra", "tier_hint": "Rural"},
    {"raw_key": "SANGLI", "district": "Sangli", "old_name": None, "marathi": "सांगली", "region": "Western Maharashtra", "tier_hint": "Semi-Urban"},
    {"raw_key": "KOLHAPUR", "district": "Kolhapur", "old_name": None, "marathi": "कोल्हापूर", "region": "Western Maharashtra", "tier_hint": "Semi-Urban"},
    {"raw_key": "SOLAPUR", "district": "Solapur", "old_name": "Sholapur", "marathi": "सोलापूर", "region": "Western Maharashtra", "tier_hint": "Semi-Urban"},
    {"raw_key": "AHMADNAGAR", "district": "Ahilyanagar", "old_name": "Ahmednagar", "marathi": "अहिल्यानगर / अहमदनगर", "region": "Western Maharashtra", "tier_hint": "Semi-Urban"},
    # Vidarbha (11 districts, 62 seats)
    {"raw_key": "NAGPUR", "district": "Nagpur", "old_name": None, "marathi": "नागपूर", "region": "Vidarbha", "tier_hint": "Metro"},
    {"raw_key": "WARDHA", "district": "Wardha", "old_name": None, "marathi": "वर्धा", "region": "Vidarbha", "tier_hint": "Rural"},
    {"raw_key": "BHANDARA", "district": "Bhandara", "old_name": None, "marathi": "भंडारा", "region": "Vidarbha", "tier_hint": "Rural"},
    {"raw_key": "GONDIYA", "district": "Gondia", "old_name": "Gondiya", "marathi": "गोंदिया", "region": "Vidarbha", "tier_hint": "Rural"},
    {"raw_key": "CHANDRAPUR", "district": "Chandrapur", "old_name": "Chanda", "marathi": "चंद्रपूर", "region": "Vidarbha", "tier_hint": "Semi-Urban"},
    {"raw_key": "GADCHIROLI", "district": "Gadchiroli", "old_name": "Garhchiroli", "marathi": "गडचिरोली", "region": "Vidarbha", "tier_hint": "Rural"},
    {"raw_key": "AMRAVATI", "district": "Amravati", "old_name": None, "marathi": "अमरावती", "region": "Vidarbha", "tier_hint": "Semi-Urban"},
    {"raw_key": "AKOLA", "district": "Akola", "old_name": None, "marathi": "अकोला", "region": "Vidarbha", "tier_hint": "Semi-Urban"},
    {"raw_key": "WASHIM", "district": "Washim", "old_name": None, "marathi": "वाशिम", "region": "Vidarbha", "tier_hint": "Rural"},
    {"raw_key": "BULDANA", "district": "Buldhana", "old_name": "Buldana", "marathi": "बुलढाणा", "region": "Vidarbha", "tier_hint": "Rural"},
    {"raw_key": "YAVATMAL", "district": "Yavatmal", "old_name": "Yeotmal", "marathi": "यवतमाळ", "region": "Vidarbha", "tier_hint": "Rural"},
    # Marathwada (8 districts, 46 seats)
    {"raw_key": "AURANGABAD", "district": "Chhatrapati Sambhajinagar", "old_name": "Aurangabad", "marathi": "छत्रपती संभाजीनगर / औरंगाबाद", "region": "Marathwada", "tier_hint": "Semi-Urban"},
    {"raw_key": "JALNA", "district": "Jalna", "old_name": None, "marathi": "जालना", "region": "Marathwada", "tier_hint": "Rural"},
    {"raw_key": "BID", "district": "Beed", "old_name": "Bid", "marathi": "बीड", "region": "Marathwada", "tier_hint": "Rural"},
    {"raw_key": "LATUR", "district": "Latur", "old_name": None, "marathi": "लातूर", "region": "Marathwada", "tier_hint": "Semi-Urban"},
    {"raw_key": "OSMANABAD", "district": "Dharashiv", "old_name": "Osmanabad", "marathi": "धाराशिव / उस्मानाबाद", "region": "Marathwada", "tier_hint": "Rural"},
    {"raw_key": "NANDED", "district": "Nanded", "old_name": None, "marathi": "नांदेड", "region": "Marathwada", "tier_hint": "Semi-Urban"},
    {"raw_key": "PARBHANI", "district": "Parbhani", "old_name": None, "marathi": "परभणी", "region": "Marathwada", "tier_hint": "Semi-Urban"},
    {"raw_key": "HINGOLI", "district": "Hingoli", "old_name": None, "marathi": "हिंगोली", "region": "Marathwada", "tier_hint": "Rural"},
    # Konkan and Mumbai MMR (6 districts in 2011 Census/DataMeet; Palghar split from Thane Aug 2014; 75 seats)
    {"raw_key": "MUMBAI", "district": "Mumbai City", "old_name": "Bombay City", "marathi": "मुंबई शहर", "region": "Konkan and Mumbai MMR", "tier_hint": "Metro"},
    {"raw_key": "MUMBAI SUBURBAN", "district": "Mumbai Suburban", "old_name": "Bombay Suburban", "marathi": "मुंबई उपनगर", "region": "Konkan and Mumbai MMR", "tier_hint": "Metro"},
    {"raw_key": "THANE", "district": "Thane", "old_name": "Thana (incl. Palghar)", "marathi": "ठाणे / पालघर", "region": "Konkan and Mumbai MMR", "tier_hint": "Metro"},
    {"raw_key": "RAIGARH", "district": "Raigad", "old_name": "Kolaba / Raigarh", "marathi": "रायगड / कुलाबा", "region": "Konkan and Mumbai MMR", "tier_hint": "Semi-Urban"},
    {"raw_key": "RATNAGIRI", "district": "Ratnagiri", "old_name": None, "marathi": "रत्नागिरी", "region": "Konkan and Mumbai MMR", "tier_hint": "Rural"},
    {"raw_key": "SINDHUDURG", "district": "Sindhudurg", "old_name": None, "marathi": "सिंधुदुर्ग", "region": "Konkan and Mumbai MMR", "tier_hint": "Rural"},
    # North Maharashtra (4 districts, 35 seats)
    {"raw_key": "NASHIK", "district": "Nashik", "old_name": "Nasik", "marathi": "नाशिक", "region": "North Maharashtra", "tier_hint": "Semi-Urban"},
    {"raw_key": "DHULE", "district": "Dhule", "old_name": "Dhulia", "marathi": "धुळे", "region": "North Maharashtra", "tier_hint": "Semi-Urban"},
    {"raw_key": "NANDURBAR", "district": "Nandurbar", "old_name": None, "marathi": "नंदुरबार", "region": "North Maharashtra", "tier_hint": "Rural"},
    {"raw_key": "JALGAON", "district": "Jalgaon", "old_name": "East Khandesh", "marathi": "जळगाव", "region": "North Maharashtra", "tier_hint": "Semi-Urban"},
]

DISTRICT_ALIASES = {
    "AHMADNAGAR": "AHMADNAGAR", "AHMEDNAGAR": "AHMADNAGAR", "AHILYANAGAR": "AHMADNAGAR",
    "BID": "BID", "BEED": "BID",
    "BULDANA": "BULDANA", "BULDHANA": "BULDANA",
    "GARHCHIROLI": "GADCHIROLI", "GADCHIROLI": "GADCHIROLI",
    "GONDIYA": "GONDIYA", "GONDIYA *": "GONDIYA", "GONDIA": "GONDIYA",
    "HINGOLI": "HINGOLI", "HINGOLI *": "HINGOLI",
    "NANDURBAR": "NANDURBAR", "NANDURBAR *": "NANDURBAR",
    "WASHIM": "WASHIM", "WASHIM *": "WASHIM",
    "MUMBAI": "MUMBAI", "MUMBAI CITY": "MUMBAI",
    "MUMBAI (SUBURBAN) *": "MUMBAI SUBURBAN", "MUMBAI SUBURBAN": "MUMBAI SUBURBAN",
    "RAIGARH": "RAIGARH", "RAIGAD": "RAIGARH",
    "DISTRICT SINDHUDURG": "SINDHUDURG", "SINDHUDURG": "SINDHUDURG",
    "AURANGABAD": "AURANGABAD", "CHHATRAPATI SAMBHAJINAGAR": "AURANGABAD",
    "OSMANABAD": "OSMANABAD", "DHARASHIV": "OSMANABAD",
}

def normalize_district_key(raw: str | None) -> str | None:
    if not raw:
        return None
    s = str(raw).strip().upper()
    return DISTRICT_ALIASES.get(s, s.replace(" *", "").strip())

# ---------------------------------------------------------------------------
# 5. Official Election Metadata (All 14 General Elections 1962-2024)
# ---------------------------------------------------------------------------
ELECTIONS_META = [
    {"year": 1962, "assembly_no": 2, "era": "pre-1967", "house_size": 264, "statewide_turnout_pct": 60.36, "total_electors": None, "ruling_alliance": "INC", "pre_poll_note": "Single-party INC majority", "cm_post_election": "Yashwantrao Chavan", "cm_home_region": "Western Maharashtra", "coalition_seats": 215, "source_id": "ECI_STAT"},
    {"year": 1967, "assembly_no": 3, "era": "1967-1972", "house_size": 270, "statewide_turnout_pct": 64.84, "total_electors": 22213004, "ruling_alliance": "INC", "pre_poll_note": "Single-party INC majority", "cm_post_election": "Vasantrao Naik", "cm_home_region": "Vidarbha", "coalition_seats": 203, "source_id": "ECI_STAT"},
    {"year": 1972, "assembly_no": 4, "era": "1967-1972", "house_size": 270, "statewide_turnout_pct": 60.63, "total_electors": 25869383, "ruling_alliance": "INC", "pre_poll_note": "Single-party INC majority", "cm_post_election": "Vasantrao Naik", "cm_home_region": "Vidarbha", "coalition_seats": 222, "source_id": "ECI_STAT"},
    {"year": 1978, "assembly_no": 5, "era": "1978-2004", "house_size": 288, "statewide_turnout_pct": 67.60, "total_electors": 31014716, "ruling_alliance": "INC(I)+INC(U) Coalition", "pre_poll_note": "Hung assembly; INC(I)+INC(U) post-poll govt (later PDF under Sharad Pawar)", "cm_post_election": "Vasantdada Patil", "cm_home_region": "Western Maharashtra", "coalition_seats": 131, "source_id": "ECI_STAT"},
    {"year": 1980, "assembly_no": 6, "era": "1978-2004", "house_size": 288, "statewide_turnout_pct": 53.30, "total_electors": 33524472, "ruling_alliance": "INC(I)", "pre_poll_note": "Dissolved PDF govt; post-President's Rule snap poll", "cm_post_election": "A. R. Antulay", "cm_home_region": "Konkan and Mumbai MMR", "coalition_seats": 186, "source_id": "ECI_STAT"},
    {"year": 1985, "assembly_no": 7, "era": "1978-2004", "house_size": 288, "statewide_turnout_pct": 59.17, "total_electors": 38407597, "ruling_alliance": "INC", "pre_poll_note": "Single-party INC majority; IC(S) main opposition (54)", "cm_post_election": "Vasantdada Patil", "cm_home_region": "Western Maharashtra", "coalition_seats": 161, "source_id": "ECI_STAT"},
    {"year": 1990, "assembly_no": 8, "era": "1978-2004", "house_size": 288, "statewide_turnout_pct": 62.26, "total_electors": 47440399, "ruling_alliance": "INC", "pre_poll_note": "INC minority/supported govt; first major Yuti (SHS+BJP) opposition", "cm_post_election": "Sharad Pawar", "cm_home_region": "Western Maharashtra", "coalition_seats": 141, "source_id": "ECI_STAT"},
    {"year": 1995, "assembly_no": 9, "era": "1978-2004", "house_size": 288, "statewide_turnout_pct": 71.69, "total_electors": 53598307, "ruling_alliance": "SHS+BJP (Yuti)", "pre_poll_note": "First non-Congress elected govt; SHS+BJP supported by Independents", "cm_post_election": "Manohar Joshi", "cm_home_region": "Konkan and Mumbai MMR", "coalition_seats": 138, "source_id": "ECI_STAT"},
    {"year": 1999, "assembly_no": 10, "era": "1978-2004", "house_size": 288, "statewide_turnout_pct": 60.95, "total_electors": 58165274, "ruling_alliance": "INC+NCP (DF)", "pre_poll_note": "Contested separately post-1999 split; post-poll Democratic Front coalition", "cm_post_election": "Vilasrao Deshmukh", "cm_home_region": "Marathwada", "coalition_seats": 133, "source_id": "ECI_STAT"},
    {"year": 2004, "assembly_no": 11, "era": "1978-2004", "house_size": 288, "statewide_turnout_pct": 63.44, "total_electors": 70612795, "ruling_alliance": "INC+NCP (DF/UPA)", "pre_poll_note": "Pre-poll Democratic Front alliance retained power", "cm_post_election": "Vilasrao Deshmukh", "cm_home_region": "Marathwada", "coalition_seats": 140, "source_id": "ECI_STAT"},
    {"year": 2009, "assembly_no": 12, "era": "2009+", "house_size": 288, "statewide_turnout_pct": 59.68, "total_electors": 75968312, "ruling_alliance": "INC+NCP (DF/UPA)", "pre_poll_note": "First election on post-2008 delimitation boundaries; no seat swing vs 2004", "cm_post_election": "Ashok Chavan", "cm_home_region": "Marathwada", "coalition_seats": 144, "source_id": "ECI_STAT"},
    {"year": 2014, "assembly_no": 13, "era": "2009+", "house_size": 288, "statewide_turnout_pct": 63.38, "total_electors": 83528310, "ruling_alliance": "BJP+SHS (NDA)", "pre_poll_note": "Four-cornered contest (both alliances broke pre-poll); post-poll BJP+SHS govt", "cm_post_election": "Devendra Fadnavis", "cm_home_region": "Vidarbha", "coalition_seats": 185, "source_id": "TCPD_LOKDHABA"},
    {"year": 2019, "assembly_no": 14, "era": "2009+", "house_size": 288, "statewide_turnout_pct": 61.44, "total_electors": 89722019, "ruling_alliance": "MVA (SHS+NCP+INC)", "pre_poll_note": "Pre-poll BJP+SHS won 161; after fallout & 80-hr Fadnavis term, post-poll MVA formed", "cm_post_election": "Uddhav Thackeray", "cm_home_region": "Konkan and Mumbai MMR", "coalition_seats": 154, "source_id": "TCPD_LOKDHABA"},
    {"year": 2024, "assembly_no": 15, "era": "2009+", "house_size": 288, "statewide_turnout_pct": 66.05, "total_electors": 97141289, "ruling_alliance": "Mahayuti (BJP+SHS+NCP)", "pre_poll_note": "Post-2022 SHS & 2023 NCP splits; Mahayuti swept 230 core seats (235+ w/ allies)", "cm_post_election": "Devendra Fadnavis", "cm_home_region": "Vidarbha", "coalition_seats": 230, "source_id": "INROLLS_ECI_2024"},
]

def party_alliance_for_year(party: str, year: int) -> str:
    if year >= 2024:
        if party in ("BJP", "SHS", "NCP", "JSS", "RSPS", "RSVA"):
            return "Mahayuti"
        if party in ("INC", "SS-UBT", "NCP-SP"):
            return "MVA"
        return "Others/IND"
    if year == 2019:
        if party in ("BJP", "SHS"):
            return "NDA (Pre-poll)"
        if party in ("INC", "NCP"):
            return "UPA (Pre-poll)"
        return "Others/IND"
    if year in (2004, 2009, 2014):
        if party in ("BJP", "SHS"):
            return "NDA/Yuti"
        if party in ("INC", "NCP"):
            return "UPA/DF"
        return "Others/IND"
    if year in (1990, 1995, 1999):
        if party in ("BJP", "SHS"):
            return "Yuti (SHS-BJP)"
        if party in ("INC", "NCP"):
            return "INC/NCP"
        return "Others/IND"
    if party == "INC":
        return "INC"
    if party in ("INC(U)", "JNP", "JD"):
        return "Non-INC Front"
    return "Others/IND"

# ---------------------------------------------------------------------------
# 6. Governments & CM Regional Gravity (1960–2026, incl. President's Rule)
# ---------------------------------------------------------------------------
CM_TERMS = [
    {"cm_term_id": "CM_01", "govt_id": "GOV_1960", "election_year": 1957, "cm_name": "Yashwantrao Chavan", "person_id": "P_YB_CHAVAN", "party": "INC", "term_start": "1960-05-01", "term_end": "1962-03-08", "tenure_days": 676, "term_type": "CM (1st Assembly, from 1957 Bombay State)", "home_ac_key": "pre-1967_212", "home_district": "Satara", "home_region": "Western Maharashtra", "caste_group": "Maratha", "coalition_seats": 215, "cm_home_region_seats": None, "pre_poll_alliance": "INC", "governing_coalition": "INC", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_02", "govt_id": "GOV_1962_A", "election_year": 1962, "cm_name": "Yashwantrao Chavan", "person_id": "P_YB_CHAVAN", "party": "INC", "term_start": "1962-03-09", "term_end": "1962-11-19", "tenure_days": 255, "term_type": "CM", "home_ac_key": "pre-1967_212", "home_district": "Satara", "home_region": "Western Maharashtra", "caste_group": "Maratha", "coalition_seats": 215, "cm_home_region_seats": None, "pre_poll_alliance": "INC", "governing_coalition": "INC", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_03", "govt_id": "GOV_1962_B", "election_year": 1962, "cm_name": "Marotrao Kannamwar", "person_id": "P_M_KANNAMWAR", "party": "INC", "term_start": "1962-11-20", "term_end": "1963-11-24", "tenure_days": 369, "term_type": "CM", "home_ac_key": None, "home_district": "Chandrapur", "home_region": "Vidarbha", "caste_group": "Not available", "coalition_seats": 215, "cm_home_region_seats": None, "pre_poll_alliance": "INC", "governing_coalition": "INC", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_04", "govt_id": "GOV_1962_C", "election_year": 1962, "cm_name": "P. K. Sawant", "person_id": "P_PK_SAWANT", "party": "INC", "term_start": "1963-11-25", "term_end": "1963-12-04", "tenure_days": 9, "term_type": "Acting CM", "home_ac_key": None, "home_district": "Ratnagiri", "home_region": "Konkan and Mumbai MMR", "caste_group": "Maratha", "coalition_seats": 215, "cm_home_region_seats": None, "pre_poll_alliance": "INC", "governing_coalition": "INC", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_05", "govt_id": "GOV_1963", "election_year": 1962, "cm_name": "Vasantrao Naik", "person_id": "P_V_NAIK", "party": "INC", "term_start": "1963-12-05", "term_end": "1967-03-01", "tenure_days": 1182, "term_type": "CM", "home_ac_key": None, "home_district": "Yavatmal", "home_region": "Vidarbha", "caste_group": "Banjara", "coalition_seats": 215, "cm_home_region_seats": None, "pre_poll_alliance": "INC", "governing_coalition": "INC", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_06", "govt_id": "GOV_1967", "election_year": 1967, "cm_name": "Vasantrao Naik", "person_id": "P_V_NAIK", "party": "INC", "term_start": "1967-03-01", "term_end": "1972-03-13", "tenure_days": 1839, "term_type": "CM", "home_ac_key": None, "home_district": "Yavatmal", "home_region": "Vidarbha", "caste_group": "Banjara", "coalition_seats": 203, "cm_home_region_seats": None, "pre_poll_alliance": "INC", "governing_coalition": "INC", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_07", "govt_id": "GOV_1972_A", "election_year": 1972, "cm_name": "Vasantrao Naik", "person_id": "P_V_NAIK", "party": "INC", "term_start": "1972-03-13", "term_end": "1975-02-20", "tenure_days": 1074, "term_type": "CM", "home_ac_key": None, "home_district": "Yavatmal", "home_region": "Vidarbha", "caste_group": "Banjara", "coalition_seats": 222, "cm_home_region_seats": None, "pre_poll_alliance": "INC", "governing_coalition": "INC", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_08", "govt_id": "GOV_1972_B", "election_year": 1972, "cm_name": "Shankarrao Chavan", "person_id": "P_SB_CHAVAN", "party": "INC", "term_start": "1975-02-21", "term_end": "1977-05-16", "tenure_days": 815, "term_type": "CM", "home_ac_key": None, "home_district": "Nanded", "home_region": "Marathwada", "caste_group": "Maratha", "coalition_seats": 222, "cm_home_region_seats": None, "pre_poll_alliance": "INC", "governing_coalition": "INC", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_09", "govt_id": "GOV_1972_C", "election_year": 1972, "cm_name": "Vasantdada Patil", "person_id": "P_V_PATIL", "party": "INC", "term_start": "1977-05-17", "term_end": "1978-03-05", "tenure_days": 292, "term_type": "CM", "home_ac_key": None, "home_district": "Sangli", "home_region": "Western Maharashtra", "caste_group": "Maratha", "coalition_seats": 222, "cm_home_region_seats": None, "pre_poll_alliance": "INC", "governing_coalition": "INC", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_10", "govt_id": "GOV_1978_A", "election_year": 1978, "cm_name": "Vasantdada Patil", "person_id": "P_V_PATIL", "party": "INC", "term_start": "1978-03-07", "term_end": "1978-07-18", "tenure_days": 133, "term_type": "CM", "home_ac_key": None, "home_district": "Sangli", "home_region": "Western Maharashtra", "caste_group": "Maratha", "coalition_seats": 131, "cm_home_region_seats": None, "pre_poll_alliance": "INC(I) / INC(U) separate", "governing_coalition": "INC(I) + INC(U)", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_11", "govt_id": "GOV_1978_B", "election_year": 1978, "cm_name": "Sharad Pawar", "person_id": "P_SHARAD_PAWAR", "party": "INC(U)", "term_start": "1978-07-18", "term_end": "1980-02-17", "tenure_days": 579, "term_type": "CM (PDF Coalition)", "home_ac_key": None, "home_district": "Pune", "home_region": "Western Maharashtra", "caste_group": "Maratha", "coalition_seats": 176, "cm_home_region_seats": None, "pre_poll_alliance": "Post-poll rebellion", "governing_coalition": "PDF (IC-S + JNP + PWPI)", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "PR_01", "govt_id": "PR_1980", "election_year": 1978, "cm_name": "President's Rule", "person_id": None, "party": "OTH", "term_start": "1980-02-17", "term_end": "1980-06-08", "tenure_days": 112, "term_type": "President's Rule", "home_ac_key": None, "home_district": None, "home_region": None, "caste_group": None, "coalition_seats": None, "cm_home_region_seats": None, "pre_poll_alliance": "None", "governing_coalition": "President's Rule (Article 356)", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_12", "govt_id": "GOV_1980_A", "election_year": 1980, "cm_name": "A. R. Antulay", "person_id": "P_AR_ANTULAY", "party": "INC", "term_start": "1980-06-09", "term_end": "1982-01-12", "tenure_days": 582, "term_type": "CM", "home_ac_key": None, "home_district": "Raigad", "home_region": "Konkan and Mumbai MMR", "caste_group": "Muslim", "coalition_seats": 186, "cm_home_region_seats": None, "pre_poll_alliance": "INC(I)", "governing_coalition": "INC(I)", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_13", "govt_id": "GOV_1980_B", "election_year": 1980, "cm_name": "Babasaheb Bhosale", "person_id": "P_B_BHOSALE", "party": "INC", "term_start": "1982-01-21", "term_end": "1983-02-01", "tenure_days": 376, "term_type": "CM", "home_ac_key": None, "home_district": "Mumbai City", "home_region": "Konkan and Mumbai MMR", "caste_group": "Maratha", "coalition_seats": 186, "cm_home_region_seats": None, "pre_poll_alliance": "INC(I)", "governing_coalition": "INC(I)", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_14", "govt_id": "GOV_1980_C", "election_year": 1980, "cm_name": "Vasantdada Patil", "person_id": "P_V_PATIL", "party": "INC", "term_start": "1983-02-02", "term_end": "1985-06-01", "tenure_days": 850, "term_type": "CM", "home_ac_key": None, "home_district": "Sangli", "home_region": "Western Maharashtra", "caste_group": "Maratha", "coalition_seats": 186, "cm_home_region_seats": None, "pre_poll_alliance": "INC", "governing_coalition": "INC", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_15", "govt_id": "GOV_1985_A", "election_year": 1985, "cm_name": "Shivajirao Patil Nilangekar", "person_id": "P_S_NILANGEKAR", "party": "INC", "term_start": "1985-06-03", "term_end": "1986-03-06", "tenure_days": 276, "term_type": "CM", "home_ac_key": None, "home_district": "Latur", "home_region": "Marathwada", "caste_group": "Maratha", "coalition_seats": 161, "cm_home_region_seats": None, "pre_poll_alliance": "INC", "governing_coalition": "INC", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_16", "govt_id": "GOV_1985_B", "election_year": 1985, "cm_name": "Shankarrao Chavan", "person_id": "P_SB_CHAVAN", "party": "INC", "term_start": "1986-03-14", "term_end": "1988-06-24", "tenure_days": 833, "term_type": "CM (MLC)", "home_ac_key": None, "home_district": "Nanded", "home_region": "Marathwada", "caste_group": "Maratha", "coalition_seats": 161, "cm_home_region_seats": None, "pre_poll_alliance": "INC", "governing_coalition": "INC", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_17", "govt_id": "GOV_1985_C", "election_year": 1985, "cm_name": "Sharad Pawar", "person_id": "P_SHARAD_PAWAR", "party": "INC", "term_start": "1988-06-25", "term_end": "1990-03-04", "tenure_days": 617, "term_type": "CM", "home_ac_key": None, "home_district": "Pune", "home_region": "Western Maharashtra", "caste_group": "Maratha", "coalition_seats": 161, "cm_home_region_seats": None, "pre_poll_alliance": "INC", "governing_coalition": "INC", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_18", "govt_id": "GOV_1990_A", "election_year": 1990, "cm_name": "Sharad Pawar", "person_id": "P_SHARAD_PAWAR", "party": "INC", "term_start": "1990-03-04", "term_end": "1991-06-25", "tenure_days": 478, "term_type": "CM", "home_ac_key": None, "home_district": "Pune", "home_region": "Western Maharashtra", "caste_group": "Maratha", "coalition_seats": 141, "cm_home_region_seats": None, "pre_poll_alliance": "INC", "governing_coalition": "INC (with Independents)", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_19", "govt_id": "GOV_1990_B", "election_year": 1990, "cm_name": "Sudhakarrao Naik", "person_id": "P_S_NAIK", "party": "INC", "term_start": "1991-06-25", "term_end": "1993-02-22", "tenure_days": 608, "term_type": "CM", "home_ac_key": None, "home_district": "Yavatmal", "home_region": "Vidarbha", "caste_group": "Banjara", "coalition_seats": 141, "cm_home_region_seats": None, "pre_poll_alliance": "INC", "governing_coalition": "INC", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_20", "govt_id": "GOV_1990_C", "election_year": 1990, "cm_name": "Sharad Pawar", "person_id": "P_SHARAD_PAWAR", "party": "INC", "term_start": "1993-03-06", "term_end": "1995-03-14", "tenure_days": 738, "term_type": "CM", "home_ac_key": None, "home_district": "Pune", "home_region": "Western Maharashtra", "caste_group": "Maratha", "coalition_seats": 141, "cm_home_region_seats": None, "pre_poll_alliance": "INC", "governing_coalition": "INC", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_21", "govt_id": "GOV_1995_A", "election_year": 1995, "cm_name": "Manohar Joshi", "person_id": "P_M_JOSHI", "party": "SHS", "term_start": "1995-03-14", "term_end": "1999-01-31", "tenure_days": 1419, "term_type": "CM", "home_ac_key": None, "home_district": "Mumbai City", "home_region": "Konkan and Mumbai MMR", "caste_group": "Brahmin", "coalition_seats": 138, "cm_home_region_seats": None, "pre_poll_alliance": "SHS + BJP (Yuti)", "governing_coalition": "SHS + BJP + Independents", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_22", "govt_id": "GOV_1995_B", "election_year": 1995, "cm_name": "Narayan Rane", "person_id": "P_N_RANE", "party": "SHS", "term_start": "1999-02-01", "term_end": "1999-10-17", "tenure_days": 258, "term_type": "CM", "home_ac_key": None, "home_district": "Sindhudurg", "home_region": "Konkan and Mumbai MMR", "caste_group": "Maratha", "coalition_seats": 138, "cm_home_region_seats": None, "pre_poll_alliance": "SHS + BJP (Yuti)", "governing_coalition": "SHS + BJP + Independents", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_23", "govt_id": "GOV_1999_A", "election_year": 1999, "cm_name": "Vilasrao Deshmukh", "person_id": "P_V_DESHMUKH", "party": "INC", "term_start": "1999-10-18", "term_end": "2003-01-17", "tenure_days": 1187, "term_type": "CM", "home_ac_key": None, "home_district": "Latur", "home_region": "Marathwada", "caste_group": "Maratha", "coalition_seats": 133, "cm_home_region_seats": None, "pre_poll_alliance": "Separate (INC & NCP)", "governing_coalition": "Democratic Front (INC+NCP)", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_24", "govt_id": "GOV_1999_B", "election_year": 1999, "cm_name": "Sushilkumar Shinde", "person_id": "P_SK_SHINDE", "party": "INC", "term_start": "2003-01-18", "term_end": "2004-10-30", "tenure_days": 651, "term_type": "CM", "home_ac_key": None, "home_district": "Solapur", "home_region": "Western Maharashtra", "caste_group": "SC", "coalition_seats": 133, "cm_home_region_seats": None, "pre_poll_alliance": "Separate (INC & NCP)", "governing_coalition": "Democratic Front (INC+NCP)", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_25", "govt_id": "GOV_2004_A", "election_year": 2004, "cm_name": "Vilasrao Deshmukh", "person_id": "P_V_DESHMUKH", "party": "INC", "term_start": "2004-11-01", "term_end": "2008-12-05", "tenure_days": 1495, "term_type": "CM", "home_ac_key": None, "home_district": "Latur", "home_region": "Marathwada", "caste_group": "Maratha", "coalition_seats": 140, "cm_home_region_seats": None, "pre_poll_alliance": "DF (INC+NCP)", "governing_coalition": "DF (INC+NCP)", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_26", "govt_id": "GOV_2004_B", "election_year": 2004, "cm_name": "Ashok Chavan", "person_id": "P_ASHOK_CHAVAN", "party": "INC", "term_start": "2008-12-08", "term_end": "2009-11-07", "tenure_days": 334, "term_type": "CM", "home_ac_key": None, "home_district": "Nanded", "home_region": "Marathwada", "caste_group": "Maratha", "coalition_seats": 140, "cm_home_region_seats": None, "pre_poll_alliance": "DF (INC+NCP)", "governing_coalition": "DF (INC+NCP)", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_27", "govt_id": "GOV_2009_A", "election_year": 2009, "cm_name": "Ashok Chavan", "person_id": "P_ASHOK_CHAVAN", "party": "INC", "term_start": "2009-11-07", "term_end": "2010-11-09", "tenure_days": 367, "term_type": "CM", "home_ac_key": "2009+_085", "home_district": "Nanded", "home_region": "Marathwada", "caste_group": "Maratha", "coalition_seats": 144, "cm_home_region_seats": None, "pre_poll_alliance": "DF (INC+NCP)", "governing_coalition": "DF (INC+NCP)", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_28", "govt_id": "GOV_2009_B", "election_year": 2009, "cm_name": "Prithviraj Chavan", "person_id": "P_PRITHVIRAJ_CHAVAN", "party": "INC", "term_start": "2010-11-11", "term_end": "2014-09-26", "tenure_days": 1415, "term_type": "CM (MLC)", "home_ac_key": "2009+_260", "home_district": "Satara", "home_region": "Western Maharashtra", "caste_group": "Maratha", "coalition_seats": 144, "cm_home_region_seats": None, "pre_poll_alliance": "DF (INC+NCP)", "governing_coalition": "DF (INC+NCP)", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "PR_02", "govt_id": "PR_2014", "election_year": 2009, "cm_name": "President's Rule", "person_id": None, "party": "OTH", "term_start": "2014-09-28", "term_end": "2014-10-31", "tenure_days": 33, "term_type": "President's Rule", "home_ac_key": None, "home_district": None, "home_region": None, "caste_group": None, "coalition_seats": None, "cm_home_region_seats": None, "pre_poll_alliance": "None", "governing_coalition": "President's Rule (Article 356)", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_29", "govt_id": "GOV_2014", "election_year": 2014, "cm_name": "Devendra Fadnavis", "person_id": "P_D_FADNAVIS", "party": "BJP", "term_start": "2014-10-31", "term_end": "2019-11-08", "tenure_days": 1834, "term_type": "CM", "home_ac_key": "2009+_052", "home_district": "Nagpur", "home_region": "Vidarbha", "caste_group": "Brahmin", "coalition_seats": 185, "cm_home_region_seats": None, "pre_poll_alliance": "Separate (BJP & SHS broke pre-poll)", "governing_coalition": "BJP + SHS (NDA)", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "PR_03", "govt_id": "PR_2019", "election_year": 2019, "cm_name": "President's Rule", "person_id": None, "party": "OTH", "term_start": "2019-11-12", "term_end": "2019-11-23", "tenure_days": 11, "term_type": "President's Rule", "home_ac_key": None, "home_district": None, "home_region": None, "caste_group": None, "coalition_seats": None, "cm_home_region_seats": None, "pre_poll_alliance": "None", "governing_coalition": "President's Rule (Article 356)", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_30", "govt_id": "GOV_2019_SHORT", "election_year": 2019, "cm_name": "Devendra Fadnavis", "person_id": "P_D_FADNAVIS", "party": "BJP", "term_start": "2019-11-23", "term_end": "2019-11-26", "tenure_days": 3, "term_type": "Short-lived CM (80-hr term)", "home_ac_key": "2009+_052", "home_district": "Nagpur", "home_region": "Vidarbha", "caste_group": "Brahmin", "coalition_seats": 105, "cm_home_region_seats": None, "pre_poll_alliance": "BJP+SHS (broken post-poll)", "governing_coalition": "BJP + Ajit Pawar faction (no floor test)", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_31", "govt_id": "GOV_2019_MVA", "election_year": 2019, "cm_name": "Uddhav Thackeray", "person_id": "P_U_THACKERAY", "party": "SHS", "term_start": "2019-11-28", "term_end": "2022-06-30", "tenure_days": 945, "term_type": "CM (MLC)", "home_ac_key": None, "home_district": "Mumbai Suburban", "home_region": "Konkan and Mumbai MMR", "caste_group": "CKP", "coalition_seats": 154, "cm_home_region_seats": None, "pre_poll_alliance": "BJP+SHS vs INC+NCP", "governing_coalition": "MVA (SHS+NCP+INC)", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_32", "govt_id": "GOV_2022_SHINDE", "election_year": 2019, "cm_name": "Eknath Shinde", "person_id": "P_E_SHINDE", "party": "SHS", "term_start": "2022-06-30", "term_end": "2024-12-05", "tenure_days": 889, "term_type": "CM (Mid-term realignment)", "home_ac_key": "2009+_147", "home_district": "Thane", "home_region": "Konkan and Mumbai MMR", "caste_group": "Maratha", "coalition_seats": 164, "cm_home_region_seats": None, "pre_poll_alliance": "2022 SHS split; 2023 NCP split", "governing_coalition": "Mahayuti (SHS+BJP; +NCP Jul 2023)", "source_id": "MH_LEGISLATURE"},
    {"cm_term_id": "CM_33", "govt_id": "GOV_2024", "election_year": 2024, "cm_name": "Devendra Fadnavis", "person_id": "P_D_FADNAVIS", "party": "BJP", "term_start": "2024-12-05", "term_end": None, "tenure_days": 751, "term_type": "CM (Current, as of Dec 2026)", "home_ac_key": "2009+_052", "home_district": "Nagpur", "home_region": "Vidarbha", "caste_group": "Brahmin", "coalition_seats": 230, "cm_home_region_seats": None, "pre_poll_alliance": "Mahayuti (BJP+SHS+NCP)", "governing_coalition": "Mahayuti (BJP+SHS+NCP)", "source_id": "MH_LEGISLATURE"},
]

# ---------------------------------------------------------------------------
# 7. Politician Master (Major CMs, Current Ministers, Political Tree Nodes)
#    Caste recorded ONLY where citable public source states it.
# ---------------------------------------------------------------------------
POLITICIANS = [
    {"person_id": "P_YB_CHAVAN", "full_name": "Yashwantrao Chavan", "caste_group": "Maratha", "sub_caste": "Maratha", "gender": "M", "birth_year": 1913, "education": "BA, LLB", "political_tree_id": "CHAVAN_PAWAR", "mentor_parent_id": None, "kinship_tag": "First generation", "career_party_trajectory": "INC", "grassroots_origin": "Freedom Movement / Party Organisation", "source_id": "MH_LEGISLATURE"},
    {"person_id": "P_M_KANNAMWAR", "full_name": "Marotrao Kannamwar", "caste_group": "Not available", "sub_caste": "Not available", "gender": "M", "birth_year": 1900, "education": "Not available", "political_tree_id": "VIDARBHA_INC", "mentor_parent_id": None, "kinship_tag": "First generation", "career_party_trajectory": "INC", "grassroots_origin": "Freedom Movement / Party Organisation", "source_id": "MH_LEGISLATURE"},
    {"person_id": "P_PK_SAWANT", "full_name": "P. K. Sawant", "caste_group": "Maratha", "sub_caste": "Maratha", "gender": "M", "birth_year": 1908, "education": "Not available", "political_tree_id": "KONKAN_INC", "mentor_parent_id": None, "kinship_tag": "First generation", "career_party_trajectory": "INC", "grassroots_origin": "Party Organisation", "source_id": "MH_LEGISLATURE"},
    {"person_id": "P_V_NAIK", "full_name": "Vasantrao Naik", "caste_group": "VJNT", "sub_caste": "Banjara", "gender": "M", "birth_year": 1913, "education": "BA, LLB", "political_tree_id": "NAIK_PUSAD", "mentor_parent_id": "P_YB_CHAVAN", "kinship_tag": "First generation", "career_party_trajectory": "INC", "grassroots_origin": "Party Organisation", "source_id": "MH_LEGISLATURE"},
    {"person_id": "P_S_NAIK", "full_name": "Sudhakarrao Naik", "caste_group": "VJNT", "sub_caste": "Banjara", "gender": "M", "birth_year": 1934, "education": "Graduate", "political_tree_id": "NAIK_PUSAD", "mentor_parent_id": "P_V_NAIK", "kinship_tag": "Nephew/Niece", "career_party_trajectory": "INC", "grassroots_origin": "ZP President", "source_id": "MH_LEGISLATURE"},
    {"person_id": "P_SB_CHAVAN", "full_name": "Shankarrao Chavan", "caste_group": "Maratha", "sub_caste": "Maratha", "gender": "M", "birth_year": 1920, "education": "BA, LLB", "political_tree_id": "CHAVAN_NANDED", "mentor_parent_id": None, "kinship_tag": "First generation", "career_party_trajectory": "INC", "grassroots_origin": "Party Organisation", "source_id": "MH_LEGISLATURE"},
    {"person_id": "P_ASHOK_CHAVAN", "full_name": "Ashok Chavan", "caste_group": "Maratha", "sub_caste": "Maratha", "gender": "M", "birth_year": 1958, "education": "BSc, MBA", "political_tree_id": "CHAVAN_NANDED", "mentor_parent_id": "P_SB_CHAVAN", "kinship_tag": "Son/Daughter", "career_party_trajectory": "INC -> BJP (Feb 2024)", "grassroots_origin": "Party Organisation", "source_id": "ADR_MYNETA"},
    {"person_id": "P_V_PATIL", "full_name": "Vasantdada Patil", "caste_group": "Maratha", "sub_caste": "Maratha", "gender": "M", "birth_year": 1917, "education": "Not available", "political_tree_id": "SUGAR_COOP", "mentor_parent_id": None, "kinship_tag": "First generation", "career_party_trajectory": "INC", "grassroots_origin": "Sugar Mill Chair", "source_id": "MH_LEGISLATURE"},
    {"person_id": "P_SHARAD_PAWAR", "full_name": "Sharad Pawar", "caste_group": "Maratha", "sub_caste": "Maratha", "gender": "M", "birth_year": 1940, "education": "B.Com", "political_tree_id": "PAWAR", "mentor_parent_id": "P_YB_CHAVAN", "kinship_tag": "First generation", "career_party_trajectory": "INC -> INC(U)/IC(S) (1978) -> INC (1986) -> NCP (1999) -> NCP-SP (2023)", "grassroots_origin": "Student Wing", "source_id": "ADR_MYNETA"},
    {"person_id": "P_AJIT_PAWAR", "full_name": "Ajit Pawar", "caste_group": "Maratha", "sub_caste": "Maratha", "gender": "M", "birth_year": 1959, "education": "HSC (12th)", "political_tree_id": "PAWAR", "mentor_parent_id": "P_SHARAD_PAWAR", "kinship_tag": "Nephew/Niece", "career_party_trajectory": "INC -> NCP (1999) -> NCP-Ajit (2023) [Deceased 28 Jan 2026]", "grassroots_origin": "Sugar Mill Chair", "source_id": "ADR_MYNETA"},
    {"person_id": "P_SUNETRA_PAWAR", "full_name": "Sunetra Pawar", "caste_group": "Maratha", "sub_caste": "Maratha", "gender": "F", "birth_year": 1963, "education": "B.Com", "political_tree_id": "PAWAR", "mentor_parent_id": "P_AJIT_PAWAR", "kinship_tag": "Spouse", "career_party_trajectory": "NCP (RS MP 2024; Dy CM Jan 2026; Baramati MLA May 2026)", "grassroots_origin": "Party Organisation", "source_id": "NEWS_2025_2026"},
    {"person_id": "P_SUPRIYA_SULE", "full_name": "Supriya Sule", "caste_group": "Maratha", "sub_caste": "Maratha", "gender": "F", "birth_year": 1969, "education": "BSc (Microbiology)", "political_tree_id": "PAWAR", "mentor_parent_id": "P_SHARAD_PAWAR", "kinship_tag": "Son/Daughter", "career_party_trajectory": "NCP -> NCP-SP (2023)", "grassroots_origin": "Party Organisation", "source_id": "ADR_MYNETA"},
    {"person_id": "P_ROHIT_PAWAR", "full_name": "Rohit Pawar", "caste_group": "Maratha", "sub_caste": "Maratha", "gender": "M", "birth_year": 1985, "education": "BMS", "political_tree_id": "PAWAR", "mentor_parent_id": "P_SHARAD_PAWAR", "kinship_tag": "Other relative", "career_party_trajectory": "NCP -> NCP-SP (2023)", "grassroots_origin": "ZP President", "source_id": "ADR_MYNETA"},
    {"person_id": "P_AR_ANTULAY", "full_name": "A. R. Antulay", "caste_group": "Muslim", "sub_caste": "Muslim", "gender": "M", "birth_year": 1929, "education": "BA, Bar-at-Law", "political_tree_id": "KONKAN_INC", "mentor_parent_id": None, "kinship_tag": "First generation", "career_party_trajectory": "INC", "grassroots_origin": "Party Organisation", "source_id": "MH_LEGISLATURE"},
    {"person_id": "P_B_BHOSALE", "full_name": "Babasaheb Bhosale", "caste_group": "Maratha", "sub_caste": "Maratha", "gender": "M", "birth_year": 1921, "education": "BA, LLB", "political_tree_id": "MUMBAI_INC", "mentor_parent_id": None, "kinship_tag": "First generation", "career_party_trajectory": "INC", "grassroots_origin": "Party Organisation", "source_id": "MH_LEGISLATURE"},
    {"person_id": "P_S_NILANGEKAR", "full_name": "Shivajirao Patil Nilangekar", "caste_group": "Maratha", "sub_caste": "Maratha", "gender": "M", "birth_year": 1931, "education": "BA, LLB", "political_tree_id": "MARATHWADA_INC", "mentor_parent_id": None, "kinship_tag": "First generation", "career_party_trajectory": "INC", "grassroots_origin": "Party Organisation", "source_id": "MH_LEGISLATURE"},
    {"person_id": "P_BAL_THACKERAY", "full_name": "Balasaheb Thackeray", "caste_group": "Upper Caste", "sub_caste": "CKP", "gender": "M", "birth_year": 1926, "education": "Not available", "political_tree_id": "THACKERAY", "mentor_parent_id": None, "kinship_tag": "First generation", "career_party_trajectory": "SHS (Founder 1966)", "grassroots_origin": "Party Organisation", "source_id": "MH_LEGISLATURE"},
    {"person_id": "P_U_THACKERAY", "full_name": "Uddhav Thackeray", "caste_group": "Upper Caste", "sub_caste": "CKP", "gender": "M", "birth_year": 1960, "education": "Diploma in Applied Art (JJ School)", "political_tree_id": "THACKERAY", "mentor_parent_id": "P_BAL_THACKERAY", "kinship_tag": "Son/Daughter", "career_party_trajectory": "SHS -> SS-UBT (2022)", "grassroots_origin": "Party Organisation", "source_id": "ADR_MYNETA"},
    {"person_id": "P_AADITYA_THACKERAY", "full_name": "Aaditya Thackeray", "caste_group": "Upper Caste", "sub_caste": "CKP", "gender": "M", "birth_year": 1990, "education": "BA, LLB", "political_tree_id": "THACKERAY", "mentor_parent_id": "P_U_THACKERAY", "kinship_tag": "Son/Daughter", "career_party_trajectory": "SHS -> SS-UBT (2022)", "grassroots_origin": "Student Wing", "source_id": "ADR_MYNETA"},
    {"person_id": "P_RAJ_THACKERAY", "full_name": "Raj Thackeray", "caste_group": "Upper Caste", "sub_caste": "CKP", "gender": "M", "birth_year": 1968, "education": "Graduate (JJ School of Art)", "political_tree_id": "THACKERAY", "mentor_parent_id": "P_BAL_THACKERAY", "kinship_tag": "Nephew/Niece", "career_party_trajectory": "SHS -> MNS (Founder 2006)", "grassroots_origin": "Student Wing", "source_id": "ADR_MYNETA"},
    {"person_id": "P_ANAND_DIGHE", "full_name": "Anand Dighe", "caste_group": "Not available", "sub_caste": "Not available", "gender": "M", "birth_year": 1951, "education": "Not available", "political_tree_id": "THACKERAY", "mentor_parent_id": "P_BAL_THACKERAY", "kinship_tag": "First generation", "career_party_trajectory": "SHS", "grassroots_origin": "Party Organisation", "source_id": "MH_LEGISLATURE"},
    {"person_id": "P_E_SHINDE", "full_name": "Eknath Shinde", "caste_group": "Maratha", "sub_caste": "Maratha", "gender": "M", "birth_year": 1964, "education": "BA (YCMOU)", "political_tree_id": "THACKERAY", "mentor_parent_id": "P_ANAND_DIGHE", "kinship_tag": "First generation", "career_party_trajectory": "SHS -> SHS (Shinde faction 2022)", "grassroots_origin": "Corporator", "source_id": "ADR_MYNETA"},
    {"person_id": "P_M_JOSHI", "full_name": "Manohar Joshi", "caste_group": "Upper Caste", "sub_caste": "Brahmin", "gender": "M", "birth_year": 1937, "education": "MA, LLB", "political_tree_id": "THACKERAY", "mentor_parent_id": "P_BAL_THACKERAY", "kinship_tag": "First generation", "career_party_trajectory": "SHS", "grassroots_origin": "Corporator", "source_id": "MH_LEGISLATURE"},
    {"person_id": "P_N_RANE", "full_name": "Narayan Rane", "caste_group": "Maratha", "sub_caste": "Maratha", "gender": "M", "birth_year": 1952, "education": "SSC", "political_tree_id": "THACKERAY", "mentor_parent_id": "P_BAL_THACKERAY", "kinship_tag": "First generation", "career_party_trajectory": "SHS -> INC (2005) -> MSWP (2017) -> BJP (2019)", "grassroots_origin": "Corporator", "source_id": "ADR_MYNETA"},
    {"person_id": "P_V_DESHMUKH", "full_name": "Vilasrao Deshmukh", "caste_group": "Maratha", "sub_caste": "Maratha", "gender": "M", "birth_year": 1945, "education": "BSc, BA, LLB", "political_tree_id": "DESHMUKH_LATUR", "mentor_parent_id": None, "kinship_tag": "First generation", "career_party_trajectory": "INC", "grassroots_origin": "ZP President", "source_id": "MH_LEGISLATURE"},
    {"person_id": "P_AMIT_DESHMUKH", "full_name": "Amit Deshmukh", "caste_group": "Maratha", "sub_caste": "Maratha", "gender": "M", "birth_year": 1976, "education": "BE", "political_tree_id": "DESHMUKH_LATUR", "mentor_parent_id": "P_V_DESHMUKH", "kinship_tag": "Son/Daughter", "career_party_trajectory": "INC", "grassroots_origin": "Party Organisation", "source_id": "ADR_MYNETA"},
    {"person_id": "P_SK_SHINDE", "full_name": "Sushilkumar Shinde", "caste_group": "SC", "sub_caste": "Not available", "gender": "M", "birth_year": 1941, "education": "BA, LLB", "political_tree_id": "PAWAR", "mentor_parent_id": "P_SHARAD_PAWAR", "kinship_tag": "First generation", "career_party_trajectory": "INC", "grassroots_origin": "Party Organisation", "source_id": "MH_LEGISLATURE"},
    {"person_id": "P_PRITHVIRAJ_CHAVAN", "full_name": "Prithviraj Chavan", "caste_group": "Maratha", "sub_caste": "Maratha", "gender": "M", "birth_year": 1946, "education": "BE (BITS), MS (UC Berkeley)", "political_tree_id": "CHAVAN_PAWAR", "mentor_parent_id": None, "kinship_tag": "Son/Daughter", "career_party_trajectory": "INC", "grassroots_origin": "Party Organisation", "source_id": "ADR_MYNETA"},
    {"person_id": "P_GOPINATH_MUNDE", "full_name": "Gopinath Munde", "caste_group": "OBC", "sub_caste": "Vanjari", "gender": "M", "birth_year": 1949, "education": "B.Com, LLB", "political_tree_id": "BJP_MUNDE_FADNAVIS", "mentor_parent_id": None, "kinship_tag": "First generation", "career_party_trajectory": "BJS -> JNP -> BJP", "grassroots_origin": "Student Wing", "source_id": "MH_LEGISLATURE"},
    {"person_id": "P_PANKAJA_MUNDE", "full_name": "Pankaja Munde", "caste_group": "OBC", "sub_caste": "Vanjari", "gender": "F", "birth_year": 1979, "education": "BSc, MBA", "political_tree_id": "BJP_MUNDE_FADNAVIS", "mentor_parent_id": "P_GOPINATH_MUNDE", "kinship_tag": "Son/Daughter", "career_party_trajectory": "BJP", "grassroots_origin": "Party Organisation", "source_id": "ADR_MYNETA"},
    {"person_id": "P_DHANANJAY_MUNDE", "full_name": "Dhananjay Munde", "caste_group": "OBC", "sub_caste": "Vanjari", "gender": "M", "birth_year": 1975, "education": "BSL, LLB (Symbiosis)", "political_tree_id": "BJP_MUNDE_FADNAVIS", "mentor_parent_id": "P_GOPINATH_MUNDE", "kinship_tag": "Nephew/Niece", "career_party_trajectory": "BJP -> NCP (2012) -> NCP-Ajit (2023)", "grassroots_origin": "ZP President", "source_id": "ADR_MYNETA"},
    {"person_id": "P_D_FADNAVIS", "full_name": "Devendra Fadnavis", "caste_group": "Upper Caste", "sub_caste": "Brahmin", "gender": "M", "birth_year": 1970, "education": "LLB, PGDBM, Dip. Project Mgmt (Berlin)", "political_tree_id": "BJP_MUNDE_FADNAVIS", "mentor_parent_id": "P_GOPINATH_MUNDE", "kinship_tag": "Son/Daughter", "career_party_trajectory": "BJP", "grassroots_origin": "Corporator", "source_id": "ADR_MYNETA"},
    {"person_id": "P_C_BAWANKULE", "full_name": "Chandrashekhar Bawankule", "caste_group": "OBC", "sub_caste": "Teli", "gender": "M", "birth_year": 1969, "education": "HSC (12th)", "political_tree_id": "BJP_MUNDE_FADNAVIS", "mentor_parent_id": "P_D_FADNAVIS", "kinship_tag": "First generation", "career_party_trajectory": "BJP", "grassroots_origin": "ZP President", "source_id": "ADR_MYNETA"},
    {"person_id": "P_G_MAHAJAN", "full_name": "Girish Mahajan", "caste_group": "Not available", "sub_caste": "Not available", "gender": "M", "birth_year": 1960, "education": "B.Com", "political_tree_id": "BJP_MUNDE_FADNAVIS", "mentor_parent_id": "P_GOPINATH_MUNDE", "kinship_tag": "First generation", "career_party_trajectory": "BJP", "grassroots_origin": "Student Wing", "source_id": "ADR_MYNETA"},
    {"person_id": "P_R_VIKHE_PATIL", "full_name": "Radhakrishna Vikhe Patil", "caste_group": "Maratha", "sub_caste": "Maratha", "gender": "M", "birth_year": 1959, "education": "B.Com", "political_tree_id": "SUGAR_COOP", "mentor_parent_id": None, "kinship_tag": "Son/Daughter", "career_party_trajectory": "INC -> SHS (1995) -> INC (1999) -> BJP (2019)", "grassroots_origin": "Sugar Mill Chair", "source_id": "ADR_MYNETA"},
    {"person_id": "P_C_BHUJBAL", "full_name": "Chhagan Bhujbal", "caste_group": "OBC", "sub_caste": "Mali", "gender": "M", "birth_year": 1947, "education": "SSC (Dip. Mech. Engg)", "political_tree_id": "PAWAR", "mentor_parent_id": "P_BAL_THACKERAY", "kinship_tag": "First generation", "career_party_trajectory": "SHS -> INC (1991) -> NCP (1999) -> NCP-Ajit (2023)", "grassroots_origin": "Corporator", "source_id": "ADR_MYNETA"},
    {"person_id": "P_M_KOKATE", "full_name": "Manikrao Kokate", "caste_group": "Maratha", "sub_caste": "Maratha", "gender": "M", "birth_year": 1957, "education": "BA, LLB", "political_tree_id": "PAWAR", "mentor_parent_id": "P_AJIT_PAWAR", "kinship_tag": "First generation", "career_party_trajectory": "INC -> SHS -> INC -> BJP -> NCP (2019)", "grassroots_origin": "Party Organisation", "source_id": "ADR_MYNETA"},
    {"person_id": "P_H_MUSHRIF", "full_name": "Hasan Mushrif", "caste_group": "Muslim", "sub_caste": "Muslim", "gender": "M", "birth_year": 1954, "education": "B.Com", "political_tree_id": "PAWAR", "mentor_parent_id": "P_SHARAD_PAWAR", "kinship_tag": "First generation", "career_party_trajectory": "INC -> NCP (1999) -> NCP-Ajit (2023)", "grassroots_origin": "Sugar Mill Chair", "source_id": "ADR_MYNETA"},
    {"person_id": "P_D_BHARNE", "full_name": "Dattatray Bharne", "caste_group": "OBC", "sub_caste": "Dhangar", "gender": "M", "birth_year": 1973, "education": "HSC (12th)", "political_tree_id": "PAWAR", "mentor_parent_id": "P_AJIT_PAWAR", "kinship_tag": "First generation", "career_party_trajectory": "NCP -> NCP-Ajit (2023)", "grassroots_origin": "ZP President", "source_id": "ADR_MYNETA"},
    {"person_id": "P_C_PATIL", "full_name": "Chandrakant Patil", "caste_group": "Maratha", "sub_caste": "Maratha", "gender": "M", "birth_year": 1959, "education": "B.Com", "political_tree_id": "BJP_MUNDE_FADNAVIS", "mentor_parent_id": None, "kinship_tag": "First generation", "career_party_trajectory": "BJP", "grassroots_origin": "Student Wing", "source_id": "ADR_MYNETA"},
    {"person_id": "P_U_SAMANT", "full_name": "Uday Samant", "caste_group": "Maratha", "sub_caste": "Maratha", "gender": "M", "birth_year": 1975, "education": "Dip. Mechanical Engg", "political_tree_id": "THACKERAY", "mentor_parent_id": "P_E_SHINDE", "kinship_tag": "First generation", "career_party_trajectory": "NCP -> SHS (2014) -> SHS-Shinde (2022)", "grassroots_origin": "Party Organisation", "source_id": "ADR_MYNETA"},
    {"person_id": "P_G_NAIK", "full_name": "Ganesh Naik", "caste_group": "OBC", "sub_caste": "Agri-Koli", "gender": "M", "birth_year": 1950, "education": "SSC", "political_tree_id": "THACKERAY", "mentor_parent_id": "P_BAL_THACKERAY", "kinship_tag": "First generation", "career_party_trajectory": "SHS -> NCP (1999) -> BJP (2019)", "grassroots_origin": "Corporator", "source_id": "ADR_MYNETA"},
    {"person_id": "P_D_BHUSE", "full_name": "Dadaji Bhuse", "caste_group": "Maratha", "sub_caste": "Maratha", "gender": "M", "birth_year": 1964, "education": "Dip. Civil Engg", "political_tree_id": "THACKERAY", "mentor_parent_id": "P_E_SHINDE", "kinship_tag": "First generation", "career_party_trajectory": "IND -> SHS -> SHS-Shinde (2022)", "grassroots_origin": "Party Organisation", "source_id": "ADR_MYNETA"},
    {"person_id": "P_G_PATIL", "full_name": "Gulabrao Patil", "caste_group": "OBC", "sub_caste": "Not available", "gender": "M", "birth_year": 1966, "education": "HSC (12th)", "political_tree_id": "THACKERAY", "mentor_parent_id": "P_E_SHINDE", "kinship_tag": "First generation", "career_party_trajectory": "SHS -> SHS-Shinde (2022)", "grassroots_origin": "Party Organisation", "source_id": "ADR_MYNETA"},
    {"person_id": "P_S_RATHOD", "full_name": "Sanjay Rathod", "caste_group": "VJNT", "sub_caste": "Banjara", "gender": "M", "birth_year": 1971, "education": "BA", "political_tree_id": "THACKERAY", "mentor_parent_id": "P_E_SHINDE", "kinship_tag": "First generation", "career_party_trajectory": "SHS -> SHS-Shinde (2022)", "grassroots_origin": "Party Organisation", "source_id": "ADR_MYNETA"},
    {"person_id": "P_MP_LODHA", "full_name": "Mangal Prabhat Lodha", "caste_group": "Upper Caste", "sub_caste": "Marwari", "gender": "M", "birth_year": 1955, "education": "B.Com, LLB", "political_tree_id": "BJP_MUNDE_FADNAVIS", "mentor_parent_id": None, "kinship_tag": "First generation", "career_party_trajectory": "BJP", "grassroots_origin": "Party Organisation", "source_id": "ADR_MYNETA"},
    {"person_id": "P_A_TATKARE", "full_name": "Aditi Tatkare", "caste_group": "Not available", "sub_caste": "Not available", "gender": "F", "birth_year": 1988, "education": "MA (Political Science)", "political_tree_id": "PAWAR", "mentor_parent_id": "P_AJIT_PAWAR", "kinship_tag": "Son/Daughter", "career_party_trajectory": "NCP -> NCP-Ajit (2023)", "grassroots_origin": "ZP President", "source_id": "ADR_MYNETA"},
    {"person_id": "P_A_UIKE", "full_name": "Ashok Uike", "caste_group": "ST", "sub_caste": "Not available", "gender": "M", "birth_year": 1970, "education": "Graduate", "political_tree_id": "BJP_MUNDE_FADNAVIS", "mentor_parent_id": "P_D_FADNAVIS", "kinship_tag": "First generation", "career_party_trajectory": "BJP", "grassroots_origin": "Party Organisation", "source_id": "ADR_MYNETA"},
]

# Typed edges for Tab 4 political trees: mentorship | family | party_migration
POLITICIAN_EDGES = [
    # Pawar / Chavan Network
    {"from_id": "P_YB_CHAVAN", "to_id": "P_SHARAD_PAWAR", "edge_type": "mentorship", "label": "Political mentor (1960s INC)", "year": 1967, "source_id": "MH_LEGISLATURE"},
    {"from_id": "P_YB_CHAVAN", "to_id": "P_V_NAIK", "edge_type": "mentorship", "label": "Succeeded as CM (1963)", "year": 1963, "source_id": "MH_LEGISLATURE"},
    {"from_id": "P_V_NAIK", "to_id": "P_S_NAIK", "edge_type": "family", "label": "Uncle–Nephew (Pusad)", "year": 1991, "source_id": "MH_LEGISLATURE"},
    {"from_id": "P_SB_CHAVAN", "to_id": "P_ASHOK_CHAVAN", "edge_type": "family", "label": "Father–Son (Bhokar/Nanded)", "year": 1986, "source_id": "MH_LEGISLATURE"},
    {"from_id": "P_SHARAD_PAWAR", "to_id": "P_AJIT_PAWAR", "edge_type": "family", "label": "Uncle–Nephew (Baramati)", "year": 1991, "source_id": "MH_LEGISLATURE"},
    {"from_id": "P_SHARAD_PAWAR", "to_id": "P_AJIT_PAWAR", "edge_type": "party_migration", "label": "2023 NCP split (Ajit left to Mahayuti)", "year": 2023, "source_id": "ECI_STAT"},
    {"from_id": "P_AJIT_PAWAR", "to_id": "P_SUNETRA_PAWAR", "edge_type": "family", "label": "Spouse; succeeded as Dy CM & Baramati MLA", "year": 2026, "source_id": "NEWS_2025_2026"},
    {"from_id": "P_SHARAD_PAWAR", "to_id": "P_SUPRIYA_SULE", "edge_type": "family", "label": "Father–Daughter (Baramati LS)", "year": 2006, "source_id": "ADR_MYNETA"},
    {"from_id": "P_SHARAD_PAWAR", "to_id": "P_ROHIT_PAWAR", "edge_type": "family", "label": "Grand-uncle–Grand-nephew", "year": 2019, "source_id": "ADR_MYNETA"},
    {"from_id": "P_SHARAD_PAWAR", "to_id": "P_SK_SHINDE", "edge_type": "mentorship", "label": "Mentor (1978 PDF & INC)", "year": 1978, "source_id": "MH_LEGISLATURE"},
    {"from_id": "P_SHARAD_PAWAR", "to_id": "P_H_MUSHRIF", "edge_type": "party_migration", "label": "Joined NCP-Ajit faction (2023)", "year": 2023, "source_id": "NEWS_2025_2026"},
    {"from_id": "P_AJIT_PAWAR", "to_id": "P_D_BHARNE", "edge_type": "mentorship", "label": "Mentor (Indapur / Agri 2025)", "year": 2014, "source_id": "NEWS_2025_2026"},
    {"from_id": "P_AJIT_PAWAR", "to_id": "P_M_KOKATE", "edge_type": "mentorship", "label": "NCP mentor (resigned Dec 2025)", "year": 2019, "source_id": "NEWS_2025_2026"},
    # Thackeray / Shiv Sena Network
    {"from_id": "P_BAL_THACKERAY", "to_id": "P_U_THACKERAY", "edge_type": "family", "label": "Father–Son (SS-UBT)", "year": 2003, "source_id": "MH_LEGISLATURE"},
    {"from_id": "P_U_THACKERAY", "to_id": "P_AADITYA_THACKERAY", "edge_type": "family", "label": "Father–Son (Worli MLA)", "year": 2019, "source_id": "ADR_MYNETA"},
    {"from_id": "P_BAL_THACKERAY", "to_id": "P_RAJ_THACKERAY", "edge_type": "family", "label": "Uncle–Nephew", "year": 1995, "source_id": "MH_LEGISLATURE"},
    {"from_id": "P_BAL_THACKERAY", "to_id": "P_RAJ_THACKERAY", "edge_type": "party_migration", "label": "Left SHS to found MNS (2006)", "year": 2006, "source_id": "ECI_STAT"},
    {"from_id": "P_BAL_THACKERAY", "to_id": "P_ANAND_DIGHE", "edge_type": "mentorship", "label": "Thane Shiv Sena mentor", "year": 1984, "source_id": "MH_LEGISLATURE"},
    {"from_id": "P_ANAND_DIGHE", "to_id": "P_E_SHINDE", "edge_type": "mentorship", "label": "Thane political mentor", "year": 1997, "source_id": "MH_LEGISLATURE"},
    {"from_id": "P_U_THACKERAY", "to_id": "P_E_SHINDE", "edge_type": "party_migration", "label": "2022 SHS split (Shinde to BJP alliance)", "year": 2022, "source_id": "ECI_STAT"},
    {"from_id": "P_BAL_THACKERAY", "to_id": "P_M_JOSHI", "edge_type": "mentorship", "label": "First SHS CM (1995)", "year": 1995, "source_id": "MH_LEGISLATURE"},
    {"from_id": "P_BAL_THACKERAY", "to_id": "P_N_RANE", "edge_type": "party_migration", "label": "Left SHS (2005) -> INC -> BJP", "year": 2005, "source_id": "MH_LEGISLATURE"},
    {"from_id": "P_BAL_THACKERAY", "to_id": "P_C_BHUJBAL", "edge_type": "party_migration", "label": "Left SHS (1991) -> INC -> NCP", "year": 1991, "source_id": "MH_LEGISLATURE"},
    {"from_id": "P_BAL_THACKERAY", "to_id": "P_G_NAIK", "edge_type": "party_migration", "label": "SHS -> NCP (1999) -> BJP (2019)", "year": 1999, "source_id": "MH_LEGISLATURE"},
    {"from_id": "P_E_SHINDE", "to_id": "P_U_SAMANT", "edge_type": "mentorship", "label": "Joined SHS-Shinde (2022)", "year": 2022, "source_id": "NEWS_2025_2026"},
    {"from_id": "P_E_SHINDE", "to_id": "P_D_BHUSE", "edge_type": "mentorship", "label": "Joined SHS-Shinde (2022)", "year": 2022, "source_id": "NEWS_2025_2026"},
    {"from_id": "P_E_SHINDE", "to_id": "P_G_PATIL", "edge_type": "mentorship", "label": "Joined SHS-Shinde (2022)", "year": 2022, "source_id": "NEWS_2025_2026"},
    {"from_id": "P_E_SHINDE", "to_id": "P_S_RATHOD", "edge_type": "mentorship", "label": "Joined SHS-Shinde (2022)", "year": 2022, "source_id": "NEWS_2025_2026"},
    # BJP / Munde / Fadnavis Network
    {"from_id": "P_GOPINATH_MUNDE", "to_id": "P_PANKAJA_MUNDE", "edge_type": "family", "label": "Father–Daughter (Parli)", "year": 2009, "source_id": "ADR_MYNETA"},
    {"from_id": "P_GOPINATH_MUNDE", "to_id": "P_DHANANJAY_MUNDE", "edge_type": "family", "label": "Uncle–Nephew (Beed)", "year": 2010, "source_id": "ADR_MYNETA"},
    {"from_id": "P_GOPINATH_MUNDE", "to_id": "P_DHANANJAY_MUNDE", "edge_type": "party_migration", "label": "Left BJP for NCP (2012)", "year": 2012, "source_id": "ADR_MYNETA"},
    {"from_id": "P_GOPINATH_MUNDE", "to_id": "P_D_FADNAVIS", "edge_type": "mentorship", "label": "BJP Maharashtra mentor", "year": 1999, "source_id": "MH_LEGISLATURE"},
    {"from_id": "P_GOPINATH_MUNDE", "to_id": "P_G_MAHAJAN", "edge_type": "mentorship", "label": "North MH BJP mentor", "year": 1995, "source_id": "MH_LEGISLATURE"},
    {"from_id": "P_D_FADNAVIS", "to_id": "P_C_BAWANKULE", "edge_type": "mentorship", "label": "Nagpur BJP / State President", "year": 2014, "source_id": "NEWS_2025_2026"},
    {"from_id": "P_V_DESHMUKH", "to_id": "P_AMIT_DESHMUKH", "edge_type": "family", "label": "Father–Son (Latur City)", "year": 2009, "source_id": "ADR_MYNETA"},
    {"from_id": "P_D_FADNAVIS", "to_id": "P_ASHOK_CHAVAN", "edge_type": "party_migration", "label": "INC -> BJP induction (Feb 2024)", "year": 2024, "source_id": "NEWS_2025_2026"},
    {"from_id": "P_D_FADNAVIS", "to_id": "P_R_VIKHE_PATIL", "edge_type": "party_migration", "label": "INC -> BJP induction (2019)", "year": 2019, "source_id": "ADR_MYNETA"},
]

# ---------------------------------------------------------------------------
# 8. Third Fadnavis Cabinet (Dec 2024 – Dec 2026), incl. ALL verified changes
#    Portfolio Weight: 3 = CM, Home, Finance, Urban Dev, Revenue, Irrigation/Water Resources
#                      2 = PWD, Industries, Agriculture, Rural Dev, Health, Excise
#                      1 = all others and every MoS
# ---------------------------------------------------------------------------
CABINET_2024_2026 = [
    # Core Leadership
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2024-12-05", "term_end": None, "person_id": "P_D_FADNAVIS", "name": "Devendra Fadnavis", "party": "BJP", "rank": "CM", "portfolios": "Chief Minister; Home; Finance & Planning (post-28 Jan 2026); Energy (excl. Renewable); Law & Judiciary; GAD; IPR", "portfolio_weight": 3, "sum_weight": 9, "home_ac_key": "2009+_052", "home_ac_name": "Nagpur South West", "home_district": "Nagpur", "home_region": "Vidarbha", "is_mlc": 0, "caste_group": "Upper Caste", "sub_caste": "Brahmin", "change_note": "Sworn in 5 Dec 2024 (3rd term); assumed Finance & Planning charge after Ajit Pawar's demise on 28 Jan 2026.", "source_id": "MH_LEGISLATURE"},
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2024-12-05", "term_end": None, "person_id": "P_E_SHINDE", "name": "Eknath Shinde", "party": "SHS", "rank": "Deputy CM", "portfolios": "Urban Development; Housing; Public Works (Public Undertakings)", "portfolio_weight": 3, "sum_weight": 5, "home_ac_key": "2009+_147", "home_ac_name": "Kopri-Pachpakhadi", "home_district": "Thane", "home_region": "Konkan and Mumbai MMR", "is_mlc": 0, "caste_group": "Maratha", "sub_caste": "Maratha", "change_note": "Sworn in as Deputy CM on 5 Dec 2024.", "source_id": "MH_LEGISLATURE"},
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2024-12-05", "term_end": "2026-01-28", "person_id": "P_AJIT_PAWAR", "name": "Ajit Pawar", "party": "NCP", "rank": "Deputy CM", "portfolios": "Finance & Planning; State Excise", "portfolio_weight": 3, "sum_weight": 5, "home_ac_key": "2009+_201", "home_ac_name": "Baramati", "home_district": "Pune", "home_region": "Western Maharashtra", "is_mlc": 0, "caste_group": "Maratha", "sub_caste": "Maratha", "change_note": "Died in plane crash at Baramati on 28 Jan 2026.", "source_id": "NEWS_2025_2026"},
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2026-01-31", "term_end": None, "person_id": "P_SUNETRA_PAWAR", "name": "Sunetra Pawar", "party": "NCP", "rank": "Deputy CM", "portfolios": "State Excise; Sports & Youth Welfare; Minority Development", "portfolio_weight": 2, "sum_weight": 4, "home_ac_key": "2009+_201", "home_ac_name": "Baramati", "home_district": "Pune", "home_region": "Western Maharashtra", "is_mlc": 0, "caste_group": "Maratha", "sub_caste": "Maratha", "change_note": "Sworn in 31 Jan 2026 (Maharashtra's first woman Dy CM, non-MLA at oath); won Baramati bye-election (Apr/May 2026).", "source_id": "NEWS_2025_2026"},
    # Key Verified 2025 Transitions
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2024-12-21", "term_end": "2025-03-04", "person_id": "P_DHANANJAY_MUNDE", "name": "Dhananjay Munde", "party": "NCP", "rank": "Cabinet", "portfolios": "Food, Civil Supplies & Consumer Protection", "portfolio_weight": 1, "sum_weight": 1, "home_ac_key": "2009+_233", "home_ac_name": "Parli", "home_district": "Beed", "home_region": "Marathwada", "is_mlc": 0, "caste_group": "OBC", "sub_caste": "Vanjari", "change_note": "Resigned 4 Mar 2025.", "source_id": "NEWS_2025_2026"},
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2025-05-20", "term_end": None, "person_id": "P_C_BHUJBAL", "name": "Chhagan Bhujbal", "party": "NCP", "rank": "Cabinet", "portfolios": "Food, Civil Supplies & Consumer Protection", "portfolio_weight": 1, "sum_weight": 1, "home_ac_key": "2009+_119", "home_ac_name": "Yeola", "home_district": "Nashik", "home_region": "North Maharashtra", "is_mlc": 0, "caste_group": "OBC", "sub_caste": "Mali", "change_note": "Inducted into cabinet 20 May 2025 following Munde resignation.", "source_id": "NEWS_2025_2026"},
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2024-12-21", "term_end": "2025-07-31", "person_id": "P_M_KOKATE", "name": "Manikrao Kokate", "party": "NCP", "rank": "Cabinet", "portfolios": "Agriculture", "portfolio_weight": 2, "sum_weight": 2, "home_ac_key": "2009+_120", "home_ac_name": "Sinnar", "home_district": "Nashik", "home_region": "North Maharashtra", "is_mlc": 0, "caste_group": "Maratha", "sub_caste": "Maratha", "change_note": "Moved out of Agriculture on 31 Jul 2025.", "source_id": "NEWS_2025_2026"},
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2025-07-31", "term_end": "2025-12-18", "person_id": "P_M_KOKATE", "name": "Manikrao Kokate", "party": "NCP", "rank": "Cabinet", "portfolios": "Sports & Youth Welfare; Minority Development", "portfolio_weight": 1, "sum_weight": 2, "home_ac_key": "2009+_120", "home_ac_name": "Sinnar", "home_district": "Nashik", "home_region": "North Maharashtra", "is_mlc": 0, "caste_group": "Maratha", "sub_caste": "Maratha", "change_note": "Resigned 18 Dec 2025 after conviction upheld in 1995 housing case.", "source_id": "NEWS_2025_2026"},
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2025-07-31", "term_end": None, "person_id": "P_D_BHARNE", "name": "Dattatray Bharne", "party": "NCP", "rank": "Cabinet", "portfolios": "Agriculture", "portfolio_weight": 2, "sum_weight": 2, "home_ac_key": "2009+_200", "home_ac_name": "Indapur", "home_district": "Pune", "home_region": "Western Maharashtra", "is_mlc": 0, "caste_group": "OBC", "sub_caste": "Dhangar", "change_note": "Reassigned Agriculture portfolio 31 Jul 2025.", "source_id": "NEWS_2025_2026"},
    # Senior Cabinet Ministers (Verified Portfolios)
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2024-12-21", "term_end": None, "person_id": "P_C_BAWANKULE", "name": "Chandrashekhar Bawankule", "party": "BJP", "rank": "Cabinet", "portfolios": "Revenue", "portfolio_weight": 3, "sum_weight": 3, "home_ac_key": "2009+_058", "home_ac_name": "Kamthi", "home_district": "Nagpur", "home_region": "Vidarbha", "is_mlc": 0, "caste_group": "OBC", "sub_caste": "Teli", "change_note": "Active cabinet minister.", "source_id": "MH_LEGISLATURE"},
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2024-12-21", "term_end": None, "person_id": "P_R_VIKHE_PATIL", "name": "Radhakrishna Vikhe Patil", "party": "BJP", "rank": "Cabinet", "portfolios": "Water Resources (Godavari & Krishna Valley)", "portfolio_weight": 3, "sum_weight": 3, "home_ac_key": "2009+_218", "home_ac_name": "Shirdi", "home_district": "Ahilyanagar", "home_region": "Western Maharashtra", "is_mlc": 0, "caste_group": "Maratha", "sub_caste": "Maratha", "change_note": "Active cabinet minister.", "source_id": "MH_LEGISLATURE"},
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2024-12-21", "term_end": None, "person_id": "P_G_MAHAJAN", "name": "Girish Mahajan", "party": "BJP", "rank": "Cabinet", "portfolios": "Water Resources (Vidarbha, Tapi & Konkan); Disaster Management", "portfolio_weight": 3, "sum_weight": 4, "home_ac_key": "2009+_019", "home_ac_name": "Jamner", "home_district": "Jalgaon", "home_region": "North Maharashtra", "is_mlc": 0, "caste_group": "Not available", "sub_caste": "Not available", "change_note": "Active cabinet minister.", "source_id": "MH_LEGISLATURE"},
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2024-12-21", "term_end": None, "person_id": "P_C_PATIL", "name": "Chandrakant Patil", "party": "BJP", "rank": "Cabinet", "portfolios": "Higher & Technical Education; Parliamentary Affairs", "portfolio_weight": 1, "sum_weight": 2, "home_ac_key": "2009+_210", "home_ac_name": "Kothrud", "home_district": "Pune", "home_region": "Western Maharashtra", "is_mlc": 0, "caste_group": "Maratha", "sub_caste": "Maratha", "change_note": "Active cabinet minister.", "source_id": "MH_LEGISLATURE"},
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2024-12-21", "term_end": None, "person_id": "P_G_NAIK", "name": "Ganesh Naik", "party": "BJP", "rank": "Cabinet", "portfolios": "Forests", "portfolio_weight": 1, "sum_weight": 1, "home_ac_key": "2009+_150", "home_ac_name": "Airoli", "home_district": "Thane", "home_region": "Konkan and Mumbai MMR", "is_mlc": 0, "caste_group": "OBC", "sub_caste": "Agri-Koli", "change_note": "Active cabinet minister.", "source_id": "MH_LEGISLATURE"},
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2024-12-21", "term_end": None, "person_id": "P_MP_LODHA", "name": "Mangal Prabhat Lodha", "party": "BJP", "rank": "Cabinet", "portfolios": "Skill Development & Entrepreneurship", "portfolio_weight": 1, "sum_weight": 1, "home_ac_key": "2009+_185", "home_ac_name": "Malabar Hill", "home_district": "Mumbai City", "home_region": "Konkan and Mumbai MMR", "is_mlc": 0, "caste_group": "Upper Caste", "sub_caste": "Marwari", "change_note": "Active cabinet minister.", "source_id": "MH_LEGISLATURE"},
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2024-12-21", "term_end": None, "person_id": "P_PANKAJA_MUNDE", "name": "Pankaja Munde", "party": "BJP", "rank": "Cabinet", "portfolios": "Environment & Climate Change; Animal Husbandry", "portfolio_weight": 1, "sum_weight": 2, "home_ac_key": None, "home_ac_name": "MLC (Legislative Council)", "home_district": "Beed", "home_region": "Marathwada", "is_mlc": 1, "caste_group": "OBC", "sub_caste": "Vanjari", "change_note": "MLC entry; no Assembly seat.", "source_id": "MH_LEGISLATURE"},
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2024-12-21", "term_end": None, "person_id": "P_H_MUSHRIF", "name": "Hasan Mushrif", "party": "NCP", "rank": "Cabinet", "portfolios": "Medical Education", "portfolio_weight": 1, "sum_weight": 1, "home_ac_key": "2009+_273", "home_ac_name": "Kagal", "home_district": "Kolhapur", "home_region": "Western Maharashtra", "is_mlc": 0, "caste_group": "Muslim", "sub_caste": "Muslim", "change_note": "Active cabinet minister.", "source_id": "MH_LEGISLATURE"},
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2024-12-21", "term_end": None, "person_id": "P_U_SAMANT", "name": "Uday Samant", "party": "SHS", "rank": "Cabinet", "portfolios": "Industries; Marathi Language", "portfolio_weight": 2, "sum_weight": 3, "home_ac_key": "2009+_266", "home_ac_name": "Ratnagiri", "home_district": "Ratnagiri", "home_region": "Konkan and Mumbai MMR", "is_mlc": 0, "caste_group": "Maratha", "sub_caste": "Maratha", "change_note": "Active cabinet minister.", "source_id": "MH_LEGISLATURE"},
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2024-12-21", "term_end": None, "person_id": "P_G_PATIL", "name": "Gulabrao Patil", "party": "SHS", "rank": "Cabinet", "portfolios": "Water Supply & Sanitation", "portfolio_weight": 1, "sum_weight": 1, "home_ac_key": "2009+_014", "home_ac_name": "Jalgaon Rural", "home_district": "Jalgaon", "home_region": "North Maharashtra", "is_mlc": 0, "caste_group": "OBC", "sub_caste": "Not available", "change_note": "Active cabinet minister.", "source_id": "MH_LEGISLATURE"},
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2024-12-21", "term_end": None, "person_id": "P_D_BHUSE", "name": "Dadaji Bhuse", "party": "SHS", "rank": "Cabinet", "portfolios": "School Education", "portfolio_weight": 1, "sum_weight": 1, "home_ac_key": "2009+_115", "home_ac_name": "Malegaon Outer", "home_district": "Nashik", "home_region": "North Maharashtra", "is_mlc": 0, "caste_group": "Maratha", "sub_caste": "Maratha", "change_note": "Active cabinet minister.", "source_id": "MH_LEGISLATURE"},
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2024-12-21", "term_end": None, "person_id": "P_S_RATHOD", "name": "Sanjay Rathod", "party": "SHS", "rank": "Cabinet", "portfolios": "Soil & Water Conservation", "portfolio_weight": 1, "sum_weight": 1, "home_ac_key": "2009+_079", "home_ac_name": "Digras", "home_district": "Yavatmal", "home_region": "Vidarbha", "is_mlc": 0, "caste_group": "VJNT", "sub_caste": "Banjara", "change_note": "Active cabinet minister.", "source_id": "MH_LEGISLATURE"},
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2024-12-21", "term_end": None, "person_id": "P_A_TATKARE", "name": "Aditi Tatkare", "party": "NCP", "rank": "Cabinet", "portfolios": "Women & Child Development", "portfolio_weight": 1, "sum_weight": 1, "home_ac_key": "2009+_193", "home_ac_name": "Shrivardhan", "home_district": "Raigad", "home_region": "Konkan and Mumbai MMR", "is_mlc": 0, "caste_group": "Not available", "sub_caste": "Not available", "change_note": "Active cabinet minister (daughter of Sunil Tatkare).", "source_id": "MH_LEGISLATURE"},
    {"govt_id": "GOV_2024", "election_year": 2024, "term_start": "2024-12-21", "term_end": None, "person_id": "P_A_UIKE", "name": "Ashok Uike", "party": "BJP", "rank": "Cabinet", "portfolios": "Tribal Development", "portfolio_weight": 1, "sum_weight": 1, "home_ac_key": "2009+_077", "home_ac_name": "Ralegaon", "home_district": "Yavatmal", "home_region": "Vidarbha", "is_mlc": 0, "caste_group": "ST", "sub_caste": "Not available", "change_note": "Active cabinet minister (Ralegaon ST reserved seat).", "source_id": "MH_LEGISLATURE"},
]

# ---------------------------------------------------------------------------
# 9. Caste Demographics & CSDS-Lokniti Published Post-Poll Surveys
#    NEVER invent missing survey cells — keep None if not published!
# ---------------------------------------------------------------------------
CASTE_DEMOGRAPHICS = [
    # Census 2011 Official Counts
    {"election_year": 2011, "social_bloc": "Scheduled Castes (SC)", "sub_group": "All SC (Census 2011)", "est_population_pct": 11.81, "population_count": 13275898, "data_type_flag": "Official Census 2011", "sample_size": None, "csds_inc_pct": None, "csds_ncp_pct": None, "csds_bjp_pct": None, "csds_shs_pct": None, "csds_other_pct": None, "note": "Official decennial Census 2011 count (total MH pop: 112,374,333). 29 reserved SC ACs in 2008 delimitation.", "source_id": "CENSUS_2011"},
    {"election_year": 2011, "social_bloc": "Scheduled Tribes (ST)", "sub_group": "All ST (Census 2011)", "est_population_pct": 9.35, "population_count": 10510213, "data_type_flag": "Official Census 2011", "sample_size": None, "csds_inc_pct": None, "csds_ncp_pct": None, "csds_bjp_pct": None, "csds_shs_pct": None, "csds_other_pct": None, "note": "Official decennial Census 2011 count. 25 reserved ST ACs in 2008 delimitation.", "source_id": "CENSUS_2011"},
    {"election_year": 2011, "social_bloc": "Religion (Census 2011)", "sub_group": "Hindu", "est_population_pct": 79.83, "population_count": 89703057, "data_type_flag": "Official Census 2011", "sample_size": None, "csds_inc_pct": None, "csds_ncp_pct": None, "csds_bjp_pct": None, "csds_shs_pct": None, "csds_other_pct": None, "note": "Census 2011 Table C-01.", "source_id": "CENSUS_2011"},
    {"election_year": 2011, "social_bloc": "Religion (Census 2011)", "sub_group": "Muslim", "est_population_pct": 11.54, "population_count": 12971152, "data_type_flag": "Official Census 2011", "sample_size": None, "csds_inc_pct": None, "csds_ncp_pct": None, "csds_bjp_pct": None, "csds_shs_pct": None, "csds_other_pct": None, "note": "Census 2011 Table C-01.", "source_id": "CENSUS_2011"},
    {"election_year": 2011, "social_bloc": "Religion (Census 2011)", "sub_group": "Buddhist", "est_population_pct": 5.81, "population_count": 6531200, "data_type_flag": "Official Census 2011", "sample_size": None, "csds_inc_pct": None, "csds_ncp_pct": None, "csds_bjp_pct": None, "csds_shs_pct": None, "csds_other_pct": None, "note": "Census 2011 Table C-01.", "source_id": "CENSUS_2011"},
    {"election_year": 2011, "social_bloc": "Religion (Census 2011)", "sub_group": "Jain", "est_population_pct": 1.25, "population_count": 1400349, "data_type_flag": "Official Census 2011", "sample_size": None, "csds_inc_pct": None, "csds_ncp_pct": None, "csds_bjp_pct": None, "csds_shs_pct": None, "csds_other_pct": None, "note": "Census 2011 Table C-01.", "source_id": "CENSUS_2011"},
    {"election_year": 2011, "social_bloc": "Religion (Census 2011)", "sub_group": "Christian", "est_population_pct": 0.96, "population_count": 1080073, "data_type_flag": "Official Census 2011", "sample_size": None, "csds_inc_pct": None, "csds_ncp_pct": None, "csds_bjp_pct": None, "csds_shs_pct": None, "csds_other_pct": None, "note": "Census 2011 Table C-01.", "source_id": "CENSUS_2011"},
    {"election_year": 2011, "social_bloc": "Religion (Census 2011)", "sub_group": "Sikh", "est_population_pct": 0.20, "population_count": 223247, "data_type_flag": "Official Census 2011", "sample_size": None, "csds_inc_pct": None, "csds_ncp_pct": None, "csds_bjp_pct": None, "csds_shs_pct": None, "csds_other_pct": None, "note": "Census 2011 Table C-01.", "source_id": "CENSUS_2011"},
    # Commission Estimates (Explicitly Marked Litigated / Non-Census)
    {"election_year": 2018, "social_bloc": "Commission Estimate", "sub_group": "Maratha (Gaikwad Commission)", "est_population_pct": 30.0, "population_count": None, "data_type_flag": "Commission Estimate (Litigated)", "sample_size": None, "csds_inc_pct": None, "csds_ncp_pct": None, "csds_bjp_pct": None, "csds_shs_pct": None, "csds_other_pct": None, "note": "MSBCC (Justice M.G. Gaikwad, 2018) estimated ~30%. Resulting SEBC Act 2018 struck down by Supreme Court in May 2021 (Jaishri Laxmanrao Patil v. State of Maharashtra) for breaching 50% cap.", "source_id": "MSBCC_COMMISSIONS"},
    {"election_year": 2022, "social_bloc": "Commission Estimate", "sub_group": "OBC / BCC (Banthia Commission)", "est_population_pct": 37.0, "population_count": None, "data_type_flag": "Commission Estimate (Local Bodies)", "sample_size": None, "csds_inc_pct": None, "csds_ncp_pct": None, "csds_bjp_pct": None, "csds_shs_pct": None, "csds_other_pct": None, "note": "Dedicated Commission (Jayantkumar Banthia, 2022) estimated ~37% BCC/OBC for local body political reservations up to 27% subject to 50% ceiling.", "source_id": "MSBCC_COMMISSIONS"},
    # CSDS-Lokniti 2014 Post-Poll Survey (Published table)
    {"election_year": 2014, "social_bloc": "Maratha-Kunbi", "sub_group": "Maratha-Kunbi", "est_population_pct": None, "population_count": None, "data_type_flag": "Survey Estimate (CSDS–Lokniti)", "sample_size": None, "csds_inc_pct": 11.0, "csds_ncp_pct": 18.0, "csds_bjp_pct": 24.0, "csds_shs_pct": 30.0, "csds_other_pct": 18.0, "note": "Published CSDS-Lokniti 2014 post-poll table (rows may total 101% due to rounding).", "source_id": "CSDS_LOKNITI"},
    {"election_year": 2014, "social_bloc": "OBC", "sub_group": "Peasant OBCs", "est_population_pct": None, "population_count": None, "data_type_flag": "Survey Estimate (CSDS–Lokniti)", "sample_size": None, "csds_inc_pct": 12.0, "csds_ncp_pct": 23.0, "csds_bjp_pct": 41.0, "csds_shs_pct": 14.0, "csds_other_pct": 10.0, "note": "Published CSDS-Lokniti 2014 post-poll table.", "source_id": "CSDS_LOKNITI"},
    {"election_year": 2014, "social_bloc": "OBC", "sub_group": "Other OBCs", "est_population_pct": None, "population_count": None, "data_type_flag": "Survey Estimate (CSDS–Lokniti)", "sample_size": None, "csds_inc_pct": 11.0, "csds_ncp_pct": 16.0, "csds_bjp_pct": 33.0, "csds_shs_pct": 23.0, "csds_other_pct": 18.0, "note": "Published CSDS-Lokniti 2014 post-poll table.", "source_id": "CSDS_LOKNITI"},
    {"election_year": 2014, "social_bloc": "SC (Dalit)", "sub_group": "Dalits (SCs)", "est_population_pct": 11.81, "population_count": None, "data_type_flag": "Survey Estimate (CSDS–Lokniti)", "sample_size": None, "csds_inc_pct": 25.0, "csds_ncp_pct": 18.0, "csds_bjp_pct": 18.0, "csds_shs_pct": 11.0, "csds_other_pct": 28.0, "note": "Includes 2% RPI(A) + 26% Others/NOTA in published 2014 table.", "source_id": "CSDS_LOKNITI"},
    {"election_year": 2014, "social_bloc": "Upper Caste", "sub_group": "Other Upper Castes", "est_population_pct": None, "population_count": None, "data_type_flag": "Survey Estimate (CSDS–Lokniti)", "sample_size": None, "csds_inc_pct": 16.0, "csds_ncp_pct": 11.0, "csds_bjp_pct": 49.0, "csds_shs_pct": 11.0, "csds_other_pct": 14.0, "note": "Published CSDS-Lokniti 2014 post-poll table.", "source_id": "CSDS_LOKNITI"},
    {"election_year": 2014, "social_bloc": "ST (Adivasi)", "sub_group": "STs (Adivasis)", "est_population_pct": 9.35, "population_count": None, "data_type_flag": "Survey Estimate (CSDS–Lokniti)", "sample_size": None, "csds_inc_pct": 13.0, "csds_ncp_pct": 17.0, "csds_bjp_pct": 32.0, "csds_shs_pct": 9.0, "csds_other_pct": 29.0, "note": "Published CSDS-Lokniti 2014 post-poll table.", "source_id": "CSDS_LOKNITI"},
    {"election_year": 2014, "social_bloc": "Muslim", "sub_group": "Muslims", "est_population_pct": 11.54, "population_count": None, "data_type_flag": "Survey Estimate (CSDS–Lokniti)", "sample_size": None, "csds_inc_pct": 54.0, "csds_ncp_pct": 17.0, "csds_bjp_pct": 12.0, "csds_shs_pct": 10.0, "csds_other_pct": 8.0, "note": "Published CSDS-Lokniti 2014 post-poll table.", "source_id": "CSDS_LOKNITI"},
    # CSDS-Lokniti 2024 Post-Poll Findings (ONLY published headline figures; exact split-party cells marked None!)
    {"election_year": 2024, "social_bloc": "Maratha-Kunbi", "sub_group": "Maratha (incl. Kunbi) — BJP headline", "est_population_pct": None, "population_count": None, "data_type_flag": "Survey Estimate (CSDS–Lokniti)", "sample_size": 3959, "csds_inc_pct": None, "csds_ncp_pct": None, "csds_bjp_pct": 30.0, "csds_shs_pct": None, "csds_other_pct": None, "note": "Published headline in The Hindu: 'nearly 3 out of 10 Marathas (incl. Kunbis)' preferred BJP (n=3,959, 40 ACs / 160 polling stations). Full split-party breakdown not publicly released in summary article.", "source_id": "CSDS_LOKNITI"},
    {"election_year": 2024, "social_bloc": "OBC", "sub_group": "OBC — BJP headline", "est_population_pct": None, "population_count": None, "data_type_flag": "Survey Estimate (CSDS–Lokniti)", "sample_size": 3959, "csds_inc_pct": None, "csds_ncp_pct": None, "csds_bjp_pct": 40.0, "csds_shs_pct": None, "csds_other_pct": None, "note": "Published headline in The Hindu: 'a little less than 4 out of 10 OBC respondents' preferred BJP (n=3,959). Split-party alliance cells shown as Not available.", "source_id": "CSDS_LOKNITI"},
    {"election_year": 2024, "social_bloc": "SC (Dalit)", "sub_group": "SC — BJP headline", "est_population_pct": 11.81, "population_count": None, "data_type_flag": "Survey Estimate (CSDS–Lokniti)", "sample_size": 3959, "csds_inc_pct": None, "csds_ncp_pct": None, "csds_bjp_pct": 20.0, "csds_shs_pct": None, "csds_other_pct": None, "note": "Published headline in The Hindu: 'roughly 1 out of 5 SC respondents' supported BJP/Mahayuti (n=3,959); remaining split heavily toward non-MVA/non-Mahayuti alternatives.", "source_id": "CSDS_LOKNITI"},
    # 2014 Regional Maratha-Kunbi Split (Lokniti-CSDS Post-Poll Survey)
    {"election_year": 2014, "social_bloc": "Maratha-Kunbi (Regional)", "sub_group": "East Vidarbha", "est_population_pct": None, "population_count": None, "data_type_flag": "Survey Estimate (CSDS–Lokniti Regional)", "sample_size": None, "csds_inc_pct": None, "csds_ncp_pct": None, "csds_bjp_pct": 71.0, "csds_shs_pct": None, "csds_other_pct": None, "note": "Published Lokniti-CSDS 2014 regional finding: BJP polled 71% of Maratha-Kunbi votes in East Vidarbha.", "source_id": "CSDS_LOKNITI"},
    {"election_year": 2014, "social_bloc": "Maratha-Kunbi (Regional)", "sub_group": "Mumbai–Thane", "est_population_pct": None, "population_count": None, "data_type_flag": "Survey Estimate (CSDS–Lokniti Regional)", "sample_size": None, "csds_inc_pct": None, "csds_ncp_pct": None, "csds_bjp_pct": None, "csds_shs_pct": 44.0, "csds_other_pct": None, "note": "Published Lokniti-CSDS 2014 regional finding: Shiv Sena led with 44% of Maratha-Kunbi votes in Mumbai-Thane.", "source_id": "CSDS_LOKNITI"},
    {"election_year": 2014, "social_bloc": "Maratha-Kunbi (Regional)", "sub_group": "West Vidarbha", "est_population_pct": None, "population_count": None, "data_type_flag": "Survey Estimate (CSDS–Lokniti Regional)", "sample_size": None, "csds_inc_pct": None, "csds_ncp_pct": None, "csds_bjp_pct": None, "csds_shs_pct": 36.0, "csds_other_pct": None, "note": "Published Lokniti-CSDS 2014 regional finding: Shiv Sena led with 36% of Maratha-Kunbi votes in West Vidarbha.", "source_id": "CSDS_LOKNITI"},
    {"election_year": 2014, "social_bloc": "Maratha-Kunbi (Regional)", "sub_group": "Western Maharashtra", "est_population_pct": None, "population_count": None, "data_type_flag": "Survey Estimate (CSDS–Lokniti Regional)", "sample_size": None, "csds_inc_pct": None, "csds_ncp_pct": 26.0, "csds_bjp_pct": None, "csds_shs_pct": 34.0, "csds_other_pct": None, "note": "Published Lokniti-CSDS 2014 regional finding: Shiv Sena 34% vs NCP 26% among Maratha-Kunbi voters.", "source_id": "CSDS_LOKNITI"},
    {"election_year": 2014, "social_bloc": "Maratha-Kunbi (Regional)", "sub_group": "Marathwada", "est_population_pct": None, "population_count": None, "data_type_flag": "Survey Estimate (CSDS–Lokniti Regional)", "sample_size": None, "csds_inc_pct": None, "csds_ncp_pct": 33.0, "csds_bjp_pct": None, "csds_shs_pct": 25.0, "csds_other_pct": None, "note": "Published Lokniti-CSDS 2014 regional finding: NCP 33% vs Shiv Sena 25% among Maratha-Kunbi voters.", "source_id": "CSDS_LOKNITI"},
]

# ---------------------------------------------------------------------------
# 10. Region-Level Political Economy Drivers (NO fake seat-level copying!)
# ---------------------------------------------------------------------------
POLITICAL_ECONOMY_DRIVERS = [
    {"election_year": 2024, "region": "Western Maharashtra", "ac_key": None, "cooperative_control_index": None, "agrarian_shock_index": None, "dbt_welfare_reach_pct": None, "key_catalyst_note": "Dense cooperative sugar factory belt (Pune, Satara, Sangli, Kolhapur, Solapur, Ahilyanagar), DCCBs & APMCs. Seat-level factory/DCCB dataset not yet loaded; shown as region-level context only.", "source_id": "MH_LEGISLATURE"},
    {"election_year": 2024, "region": "Vidarbha", "ac_key": None, "cooperative_control_index": None, "agrarian_shock_index": None, "dbt_welfare_reach_pct": None, "key_catalyst_note": "Cotton & soybean price distress belt; irrigation backlog debates. Post-Lok Sabha 2024 swing reversed toward Mahayuti in Assembly polls.", "source_id": "NEWS_2025_2026"},
    {"election_year": 2024, "region": "Marathwada", "ac_key": None, "cooperative_control_index": None, "agrarian_shock_index": None, "dbt_welfare_reach_pct": None, "key_catalyst_note": "Maratha reservation agitation epicentre (Jalna/Beed/Dharashiv/Nanded) alongside soybean distress and drought cycles.", "source_id": "NEWS_2025_2026"},
    {"election_year": 2024, "region": "North Maharashtra", "ac_key": None, "cooperative_control_index": None, "agrarian_shock_index": None, "dbt_welfare_reach_pct": None, "key_catalyst_note": "Onion export policy & MSP sensitivity (Nashik/Lasalgaon APMC, Jalgaon cotton/banana belt); tribal ST reserved belt in Nandurbar/Dhule.", "source_id": "NEWS_2025_2026"},
    {"election_year": 2024, "region": "Konkan and Mumbai MMR", "ac_key": None, "cooperative_control_index": None, "agrarian_shock_index": None, "dbt_welfare_reach_pct": None, "key_catalyst_note": "High urbanisation, MMR infrastructure (Metro/Coastal Road), Thackeray vs Shinde Shiv Sena contest; lowest historical turnout in Mumbai City/Suburban.", "source_id": "ECI_STAT"},
]
