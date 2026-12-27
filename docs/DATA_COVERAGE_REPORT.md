# SattaGraph Data Coverage Report

**As of:** 2026-12-26  |  **Retrieved:** 2026-12-26

## Row Counts by Table

| Table | Rows |
|---|---:|
| `geo_constituencies` | 1,110 |
| `election_results_ac` | 4,059 |
| `politician_master` | 48 |
| `politician_electoral_history` | 7,775 |
| `cabinets_and_ministers` | 23 |
| `cm_regional_gravity` | 36 |
| `caste_demographics` | 25 |
| `political_economy_drivers` | 5 |
| `candidates` | 38,907 |
| `swing_metrics` | 1,728 |
| `parties` | 24 |
| `party_lineage` | 10 |
| `elections_meta` | 14 |
| `sources` | 15 |
| `politician_edges` | 37 |

## Coverage Status by Dataset

| Dataset | Period | Status | Notes |
|---|---|---|---|
| 1_Geo_Constituencies (2009+) | 2009–2026 | **Filled** | 288 exact vector polygons from DataMeet India_AC (CC BY 2.5 India) + 2024 male/female/third-gender electors. |
| 1_Geo_Constituencies (1978–2004) | 1978–2004 | **Filled** | 288 exact vector polygons from TCPD pre2008Maps (288/288 match) spatial-joined to Census 2011 districts. |
| 1_Geo_Constituencies (1962–1972) | 1962–1972 | **Partial** | All AC keys & names loaded; no open pre-1978 AC shapefiles exist, shown via district outlines + seat tile grid. |
| 2_Election_Results_AC (1962–2019) | 1962–2019 | **Filled** | Official TCPD Lok Dhaba Maharashtra_AE (34,381 rows, 13 cycles + 68 by-elections): full electors, turnout, ENP, pid, terms, turncoat, deposit lost. |
| 2_Election_Results_AC (2024 & 2022–26) | 2024–2026 | **Filled** | 288 seats (4,424 candidates) + 87 total verified by-elections (1963–2026) incl. Baramati & Rahuri (Apr/May 2026). AC-level female turnout NULL. |
| 1st Assembly (Bombay 1952/1957) | 1952–1962 | **Partial** | CM term metadata + TCPD IED 1952/1957 Bombay State summary (339 seats in 1957) loaded. |
| 3_Politician_Master & Trees | 1960–2026 | **Filled (curated)** | 48 key CMs, Deputy CMs, Cabinet Ministers & dynastic/mentor nodes; 37 typed, source-tagged edges. |
| 4_Politician_Electoral_History | 1962–2024 | **Filled** | 7,775 PID-linked rows + 745 ADR/MyNeta winner affidavit matches (2014/2019/2024 assets & pending cases) + 220 repeat-winner asset-growth pairs. |
| 5_Cabinets_and_Ministers | 2014–2026 | **Filled (2014–26)** | 4-ministry district hub timeline (Fadnavis I, MVA, Shinde, Fadnavis III: 42 ministers, 15 zero-minister districts, 36 Guardian Ministers) + all verified 2025–2026 transitions. |
| 6_CM_Regional_Gravity | 1960–2026 | **Filled** | All 36 terms incl. 3 President's Rule periods, P.K. Sawant interim, 80-hr Nov 2019 term, MVA, Shinde & Fadnavis 3rd term. |
| 7_Caste_Demographics & CSDS | 1962–2024 | **Partial** | Official Census 2011 PCA (35 districts, 112.37M pop: SC/ST/religion/farm workers/infrastructure) + SC/ST reserved-seat winners (1962–2024) + Gaikwad (2018) & Banthia (2022) commissions + CSDS–Lokniti 2014 matrix & 2024 headlines (n=3,959). Unreleased 2024 split-party cells kept NULL. |
| 8_Political_Economy_Drivers | 2011–2026 | **Filled (district)** | Official mahasugar.in 252 cooperative sugar factories across 26 districts + 2011–2016 profit/loss & FRP vs price paid + 20 district ecological correlations vs 2024 outcomes. SHRUG v2.2 village covariates require manual login. |

## Integrity Notes

- Zero fabricated, interpolated, or guessed values. All unavailable series are stored as `NULL` and displayed as **Not available**.
- Pre-1978 constituency polygons (1962–1972) are not openly published; district outlines + seat tile grids are rendered instead. Exact 288-AC boundaries are used for both 1978–2004 and 2009+.
- No seat-level swing is computed between 2004 (`1978-2004`) and 2009 (`2009+`) due to the 2008 Delimitation Order.
- Raw TCPD `1972` candidate rows code all `1,196` candidates as `'M'` (`0` `'F'`); `women_contested` and `women_won` are exported as `null` for `1972` rather than zero.
- Pooled multi-cycle incumbency survival model spans `7` comparable transitions (`1980→1985` through `2014→2019`, `n = 1,431`, excluding `2004→2009`), with strict out-of-time evaluation on `2019` (`n = 227`, `AUC = 0.798`, `Brier = 0.182`).
