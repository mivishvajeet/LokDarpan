# SattaGraph Milestone 1 — Boundary Accuracy & Geometry QA Report

**Generated:** 2026-12-26  |  **QA Tool:** `pipeline/geometry_qa.py` (`1.0.0`)

**Metric Evaluation CRS:** `+proj=aea +lat_0=19 +lon_0=76.5 +lat_1=16 +lat_2=22 +x_0=0 +y_0=0 +datum=WGS84 +units=m +no_defs` *(Maharashtra-centred Albers Equal-Area Conic — avoids UTM 43N/44N seam distortion across 72.6°E–80.9°E)*

## 1. Source File Provenance & Integrity Checksums (Unmodified)
| File | Size (KB) | SHA-256 (prefix) |
|---|---:|---|
| `data/raw/India_AC.shp` | 6,116.7 | `0e89b00a228b5500…` |
| `data/raw/Maharashtra_pre2008ac.geojson` | 2,444.4 | `43d8ee1a30aaa9b8…` |
| `data/raw/2011_Dist.shp` | 9,981.2 | `3636e627a519f67b…` |

## 2. Layer Audit Summary (Pre-Repair Authoritative Sources + Current Outputs)
| Layer | Features | Expected | CRS | Missing IDs | Dup IDs | Invalid | Empty | Multipart | Overlaps (>100 m²) | Holes (km²) | Total Area (km²) |
|---|---:|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `raw_post2008_ac` | 288 | 288 | `EPSG:4326` | 0 | 0 | **0** | 0 | 4 | 0 (0.0 km²) | 5 (0.0) | 306,902.28 |
| `raw_pre2008_ac` | 288 | 288 | `EPSG:4326` | 0 | 0 | **0** | 0 | 288 | 0 (0.0 km²) | 99 (0.0) | 310,142.81 |
| `raw_2011_districts` | 35 | 35 | `EPSG:4326` | 0 | 0 | **0** | 0 | 3 | 0 (0.0 km²) | 2 (21.9534) | 307,661.75 |
| `display_post2008_ac` | 288 | 288 | `EPSG:4326` | 0 | 0 | **0** | 0 | 4 | 34 (0.2432 km²) | 25 (0.4001) | 306,902.16 |
| `display_pre2008_ac` | 288 | 288 | `EPSG:4326` | 0 | 0 | **0** | 0 | 4 | 59 (0.4158 km²) | 42 (0.3871) | 310,142.80 |
| `display_districts` | 35 | 35 | `EPSG:4326` | 0 | 0 | **0** | 0 | 3 | 26 (0.4415 km²) | 36 (22.4305) | 307,661.44 |
| `display_regions` | 5 | 5 | `EPSG:4326` | 0 | 0 | **0** | 0 | 1 | 2 (0.0718 km²) | 5 (22.0244) | 307,661.52 |

### Largest Polygon Overlaps (> 100 m²)

**`display_post2008_ac`** (34 pairs, total `0.2432 km²`):
- `249` (Solapur City Central) ∩ `250` (Akkalkot): **0.11799 km²** (11.799 ha)
- `28` (Akot) ∩ `40` (Daryapur): **0.02991 km²** (2.991 ha)
- `258` (Man) ∩ `286` (Khanapur): **0.01388 km²** (1.388 ha)
- `250` (Akkalkot) ∩ `251` (Solapur South): **0.01114 km²** (1.114 ha)
- `223` (Rahuri) ∩ `231` (Ashti): **0.00881 km²** (0.881 ha)
- `165` (Andheri West) ∩ `166` (Andheri East): **0.00724 km²** (0.724 ha)
- `216` (Akole) ∩ `217` (Sangamner): **0.00639 km²** (0.639 ha)
- `168` (Chandivali) ∩ `174` (Kurla): **0.00565 km²** (0.565 ha)
- `248` (Solapur City North) ∩ `250` (Akkalkot): **0.00522 km²** (0.522 ha)
- `158` (Jogeshwari East) ∩ `165` (Andheri West): **0.00392 km²** (0.392 ha)

**`display_pre2008_ac`** (59 pairs, total `0.4158 km²`):
- `188` (Bhokardan) ∩ `194` (Aurangabad East): **0.06069 km²** (6.069 ha)
- `189` (Sillod) ∩ `194` (Aurangabad East): **0.05185 km²** (5.185 ha)
- `106` (Mehkar) ∩ `112` (Balapur): **0.03151 km²** (3.151 ha)
- `268` (Shirala) ∩ `269` (Walva): **0.02836 km²** (2.836 ha)
- `219` (Mangalvedhe) ∩ `220` (Mohol): **0.02282 km²** (2.282 ha)
- `28` (Parel) ∩ `29` (Shivadi): **0.02136 km²** (2.136 ha)
- `95` (Jalgaon) ∩ `98` (Bhusawal): **0.01968 km²** (1.968 ha)
- `90` (Chalisgaon) ∩ `190` (Kannad): **0.01443 km²** (1.443 ha)
- `229` (Ahmednagar South) ∩ `230` (Ahmednagar North): **0.01428 km²** (1.428 ha)
- `219` (Mangalvedhe) ∩ `223` (Pandharpur): **0.01249 km²** (1.249 ha)

**`display_districts`** (26 pairs, total `0.4415 km²`):
- `Pune` (Pune) ∩ `Satara` (Satara): **0.06627 km²** (6.627 ha)
- `Pune` (Pune) ∩ `Solapur` (Solapur): **0.0519 km²** (5.19 ha)
- `Beed` (Beed) ∩ `Dharashiv` (Dharashiv): **0.04116 km²** (4.116 ha)
- `Hingoli` (Hingoli) ∩ `Nanded` (Nanded): **0.03508 km²** (3.508 ha)
- `Buldhana` (Buldhana) ∩ `Jalgaon` (Jalgaon): **0.03083 km²** (3.083 ha)
- `Raigad` (Raigad) ∩ `Thane` (Thane): **0.02742 km²** (2.742 ha)
- `Mumbai Suburban` (Mumbai Suburban) ∩ `Raigad` (Raigad): **0.02473 km²** (2.473 ha)
- `Nashik` (Nashik) ∩ `Thane` (Thane): **0.02324 km²** (2.324 ha)
- `Ahilyanagar` (Ahilyanagar) ∩ `Beed` (Beed): **0.02011 km²** (2.011 ha)
- `Sangli` (Sangli) ∩ `Solapur` (Solapur): **0.01842 km²** (1.842 ha)

**`display_regions`** (2 pairs, total `0.0718 km²`):
- `Marathwada` (Marathwada) ∩ `Western Maharashtra` (Western Maharashtra): **0.06102 km²** (6.102 ha)
- `North Maharashtra` (North Maharashtra) ∩ `Vidarbha` (Vidarbha): **0.01079 km²** (1.079 ha)

## 3. Simplification & Coordinate-Rounding Error Analysis

Evaluated in metres using Maharashtra-centred Albers Equal-Area Conic against unmodified (in-memory validated) source geometry.

### Post-2008 ACs (`India_AC.shp`, 288 seats)
| Scenario | Vertices | Red. % | ~Coord KB | Total |ΔArea| km² | Mean ΔArea % | Max ΔArea % | Mean Haus. (m) | Max Haus. (m) | Invalid | Worst Hausdorff AC |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `authoritative_raw` | 30,404 | 0.0% | 1068.9 | 0.0 | 0.0% | 0.0% | 0.0 | 0.0 | 0 |  () |
| `round_5dp_only` | 30,404 | 0.0% | 579.0 | 1.146 | 0.0026% | 0.0537% | 0.7 | 0.8 | 0 | 272 (Radhanagari) |
| `round_4dp_only` | 30,404 | 0.0% | 519.6 | 11.493 | 0.0287% | 0.4002% | 6.8 | 7.5 | 0 | 19 (Jamner) |
| `legacy_0.0025deg_only` | 29,763 | 2.11% | 1046.4 | 77.023 | 0.3293% | 10.1097% | 148.2 | 366.6 | 0 | 34 (Washim (SC)) |
| `legacy_0.0025deg_round4` | 29,763 | 2.11% | 508.6 | 80.076 | 0.3317% | 9.9629% | 149.1 | 363.9 | 0 | 34 (Washim (SC)) |
| `metric_5m` | 30,356 | 0.16% | 1067.2 | 0.074 | 0.0007% | 0.0649% | 0.2 | 4.1 | 0 | 216 (Akole (ST)) |
| `metric_10m` | 30,349 | 0.18% | 1067.0 | 0.113 | 0.0015% | 0.1653% | 0.4 | 9.8 | 0 | 41 (Melghat (ST)) |
| `metric_25m` | 30,316 | 0.29% | 1065.8 | 1.049 | 0.0038% | 0.2307% | 2.4 | 24.5 | 0 | 152 (Borivali) |
| `metric_50m` | 30,248 | 0.51% | 1063.4 | 3.548 | 0.0201% | 1.75% | 9.2 | 50.0 | 0 | 205 (Chinchwad) |
| `metric_100m` | 30,146 | 0.85% | 1059.8 | 12.656 | 0.0605% | 2.7371% | 28.6 | 100.0 | 0 | 75 (Warora) |
| `metric_250m` | 29,810 | 1.95% | 1048.0 | 69.528 | 0.2898% | 6.1319% | 133.4 | 366.6 | 0 | 34 (Washim (SC)) |
| `metric_25m_round5` | 30,316 | 0.29% | 577.3 | 1.982 | 0.0057% | 0.2095% | 2.9 | 25.0 | 0 | 152 (Borivali) |
| `metric_50m_round5` | 30,248 | 0.51% | 576.0 | 4.241 | 0.0217% | 1.7211% | 9.6 | 50.4 | 0 | 205 (Chinchwad) |
| `metric_100m_round5` | 30,146 | 0.85% | 574.1 | 13.037 | 0.0618% | 2.7466% | 28.9 | 100.1 | 0 | 75 (Warora) |

### Pre-2008 ACs (`Maharashtra_pre2008ac.geojson`, 288 seats)
| Scenario | Vertices | Red. % | ~Coord KB | Total |ΔArea| km² | Mean ΔArea % | Max ΔArea % | Mean Haus. (m) | Max Haus. (m) | Invalid | Worst Hausdorff AC |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `authoritative_raw` | 55,475 | 0.0% | 1950.3 | 0.0 | 0.0% | 0.0% | 0.0 | 0.0 | 0 |  () |
| `round_5dp_only` | 55,475 | 0.0% | 1056.4 | 0.007 | 0.0% | 0.0% | 0.5 | 0.5 | 0 | 1 (Sawantwadi) |
| `round_4dp_only` | 55,475 | 0.0% | 948.1 | 0.007 | 0.0% | 0.0% | 4.0 | 4.1 | 0 | 1 (Sawantwadi) |
| `legacy_0.0025deg_only` | 24,080 | 56.59% | 846.6 | 350.212 | 0.8631% | 24.067% | 264.4 | 351.7 | 0 | 129 (Wardha) |
| `legacy_0.0025deg_round4` | 24,080 | 56.59% | 411.5 | 350.212 | 0.8631% | 24.0671% | 264.6 | 353.5 | 0 | 129 (Wardha) |
| `metric_5m` | 54,371 | 1.99% | 1911.5 | 0.994 | 0.001% | 0.0357% | 2.9 | 5.0 | 0 | 190 (Kannad) |
| `metric_10m` | 53,466 | 3.62% | 1879.7 | 2.883 | 0.0036% | 0.1148% | 6.9 | 10.0 | 0 | 191 (Vaijapur) |
| `metric_25m` | 51,267 | 7.59% | 1802.4 | 9.682 | 0.0174% | 0.4728% | 20.5 | 29.5 | 0 | 194 (Aurangabad East) |
| `metric_50m` | 47,273 | 14.79% | 1661.9 | 30.459 | 0.066% | 1.8451% | 45.3 | 50.0 | 0 | 68 (Deolali) |
| `metric_100m` | 39,208 | 29.32% | 1378.4 | 94.556 | 0.1964% | 5.6601% | 93.8 | 140.3 | 0 | 259 (Man) |
| `metric_250m` | 25,184 | 54.6% | 885.4 | 308.799 | 0.7372% | 24.067% | 241.1 | 339.6 | 0 | 125 (Badnera) |
| `metric_25m_round5` | 51,267 | 7.59% | 976.3 | 9.682 | 0.0174% | 0.4728% | 20.6 | 29.6 | 0 | 194 (Aurangabad East) |
| `metric_50m_round5` | 47,273 | 14.79% | 900.2 | 30.459 | 0.066% | 1.8451% | 45.4 | 50.4 | 0 | 277 (Shirol) |
| `metric_100m_round5` | 39,208 | 29.32% | 746.6 | 94.557 | 0.1964% | 5.6601% | 93.9 | 140.6 | 0 | 259 (Man) |

## 4. Historical Geography Audit — Pre-2008 ACs vs 2011 Districts

> **CRITICAL UPSTREAM REGISTRATION FINDING:** State-level IoU between `India_AC.shp` (post-2008) and `2011_Dist.shp` is **`0.9937`**, whereas TCPD `Maharashtra_pre2008ac.geojson` vs `2011_Dist.shp` is only **`0.9388`** — shifted approximately **`-0.0053°` lon (~-0.55 km)**, **`-0.0703°` lat (~-7.82 km)** (southern bound `15.5238°N` vs `15.6068°N`). Do NOT overwrite source geometry automatically. Any spatial join between `Maharashtra_pre2008ac.geojson` and `2011_Dist.shp` inherits this ~8 km southward offset until an official/georeferenced pre-2008 boundary source replaces it or a documented datum-shift correction is approved.

- **Total pre-2008 ACs audited:** 288
- **Single district (≥ 99% area):** 92
- **Minor boundary sliver (95–99% area):** 33
- **Major cross-boundary (< 95% in primary district):** **163**
- **Centroid outside all 2011 districts:** **2**
- **Centroid ≠ largest-area-overlap mismatches:** **7**

> **Historical caveat:** Census 2011 district boundaries reflect splits created after 1978: Sindhudurg (from Ratnagiri, 1981), Jalna (from Aurangabad, 1981), Latur (from Osmanabad, 1982), Gadchiroli (from Chandrapur, 1982), Mumbai Suburban (from Greater Bombay, 1990), Washim (from Akola, 1998), Nandurbar (from Dhule, 1998), Hingoli (from Parbhani, 1999), Gondia (from Bhandara, 1999), and Palghar (from Thane, 2014 — post-Census 2011). Assigning 1978–2004 ACs to 2011 districts is a modern geographic overlay, NOT a historical legal district label.

### Centroid ≠ Largest-Area-Overlap Mismatches
- AC `101` **Edlabad**: centroid → `Buldhana`, largest overlap → **`Jalgaon`** (Jalgaon 64.98%, Buldhana 32.15%)
- AC `96` **Pachora**: centroid → `Chhatrapati Sambhajinagar`, largest overlap → **`Jalgaon`** (Jalgaon 68.14%, Chhatrapati Sambhajinagar 31.86%)
- AC `130` **Hinganghat**: centroid → `Chandrapur`, largest overlap → **`Wardha`** (Wardha 56.65%, Chandrapur 36.12%, Yavatmal 7.23%)
- AC `114` **Washim**: centroid → `Washim`, largest overlap → **`Hingoli`** (Hingoli 47.49%, Washim 40.26%, Yavatmal 8.89%, Parbhani 3.36%)
- AC `168` **Kinwat**: centroid → `Yavatmal`, largest overlap → **`Nanded`** (Nanded 68.87%, Yavatmal 13.61%)
- AC `54` **Belapur**: centroid → `Mumbai Suburban`, largest overlap → **`Thane`** (Thane 63.76%, Mumbai Suburban 29.52%, Raigad 6.72%)
- AC `227` **Karjat**: centroid → `Solapur`, largest overlap → **`Ahilyanagar`** (Ahilyanagar 59.26%, Solapur 21.88%, Dharashiv 11.68%, Pune 7.17%)

### Unmatched Centroids
- AC `148` **Amgaon**: `centroid_outside_all_2011_districts` (largest overlap: Gondia 59.27%)
- AC `278` **Ichalkaranji**: `centroid_outside_all_2011_districts` (largest overlap: Kolhapur 3.24%)

### Major Cross-Boundary Pre-2008 Constituencies (< 95% in Primary 2011 District)
| AC No | Constituency | Centroid District | Primary % | 2011 District Breakdown |
|---:|---|---|---:|---|
| 278 | Ichalkaranji | UNMATCHED | 3.24% | Kolhapur (3.24%) |
| 114 | Washim | Washim | 47.49% | Hingoli (47.49%), Washim (40.26%), Yavatmal (8.89%), Parbhani (3.36%) |
| 121 | Morshi | Amravati | 49.37% | Amravati (49.37%), Nagpur (26.62%), Wardha (22.34%) |
| 5 | Rajapur | Ratnagiri | 49.91% | Ratnagiri (49.91%), Sindhudurg (43.45%), Kolhapur (0.0%) |
| 81 | Nawapur | Dhule | 50.29% | Dhule (50.29%), Nandurbar (42.98%) |
| 277 | Shirol | Kolhapur | 54.16% | Kolhapur (54.16%) |
| 56 | Ambernath | Thane | 54.17% | Thane (54.17%), Raigad (45.83%) |
| 213 | Tuljapur | Dharashiv | 55.47% | Dharashiv (55.47%), Solapur (43.87%) |
| 201 | Kaij | Beed | 55.62% | Beed (55.62%), Dharashiv (30.36%), Latur (14.02%) |
| 257 | Bhor | Pune | 55.87% | Pune (55.87%), Satara (24.74%), Raigad (19.39%) |
| 130 | Hinganghat | Chandrapur | 56.65% | Wardha (56.65%), Chandrapur (36.12%), Yavatmal (7.23%) |
| 231 | Pathardi | Ahilyanagar | 56.79% | Ahilyanagar (56.79%), Beed (43.21%) |
| 272 | Miraj | Kolhapur | 58.26% | Kolhapur (58.26%), Sangli (38.77%) |
| 267 | Karad South | Sangli | 58.91% | Sangli (58.91%), Satara (40.5%), Kolhapur (0.59%) |
| 227 | Karjat | Solapur | 59.26% | Ahilyanagar (59.26%), Solapur (21.88%), Dharashiv (11.68%), Pune (7.17%) |
| 148 | Amgaon | UNMATCHED | 59.27% | Gondia (59.27%), Gadchiroli (17.64%) |
| 27 | Mazgaon | Mumbai Suburban | 59.81% | Mumbai Suburban (59.81%), Mumbai City (36.7%), Raigad (3.49%) |
| 117 | Karanja | Washim | 60.45% | Washim (60.45%), Akola (27.11%), Yavatmal (9.53%), Amravati (2.91%) |
| 288 | Chandgad | Kolhapur | 60.56% | Kolhapur (60.56%), Sindhudurg (16.51%) |
| 23 | Opera House | Mumbai City | 60.61% | Mumbai City (60.61%) |
| 269 | Walva | Sangli | 61.02% | Sangli (61.02%), Kolhapur (38.98%) |
| 131 | Umred | Nagpur | 61.07% | Nagpur (61.07%), Chandrapur (20.91%), Bhandara (13.25%), Wardha (4.77%) |
| 211 | Nilanga | Latur | 61.78% | Latur (61.78%), Dharashiv (19.53%) |
| 199 | Ashti | Beed | 61.91% | Beed (61.91%), Ahilyanagar (34.82%), Dharashiv (3.26%) |
| 167 | Umarkhed | Yavatmal | 61.94% | Yavatmal (61.94%), Nanded (38.06%) |

## 5. Three-Tier Geometry Architecture (Design)
| Tier | Role | Path / Source | Simplification | Consumers |
|---|---|---|---|---|
| **1. Authoritative** | Unmodified upstream source geometry | `data/raw/India_AC.shp`, `Maharashtra_pre2008ac.geojson`, `2011_Dist.shp` | None (read-only, SHA-256 tracked) | `geometry_qa.py` |
| **2. Analytical** | Topology-validated, unsimplified geometry | `data/processed/mh_ac_2009_clean.geojson`, `mh_ac_pre2008_clean.geojson` | None (`buffer(0)` only if invalid; log all repairs) | `analytics.py` (Queen contiguity, Moran's I, centroids) |
| **3. Display** | Web-optimised GeoJSON for rendering | `frontend/public/data/geo_ac_*.geojson`, `geo_districts.geojson`, `geo_regions.geojson` | Metric Albers tolerance chosen from §3 evidence (never used for spatial stats) | Leaflet (M1) / MapLibre (M2) |

## 6. Frontend GeoJSON Contract Check
| File | Features | Size (KB) | Top-level `id` | Missing Keys |
|---|---:|---:|---|---|
| `geo_ac_2009.geojson` | 288 | 695.8 | True | `[]` |
| `geo_ac_pre2008.geojson` | 288 | 1018.7 | True | `[]` |
| `geo_districts.geojson` | 35 | 547.7 | True | `[]` |
| `geo_regions.geojson` | 5 | 269.3 | True | `[]` |
