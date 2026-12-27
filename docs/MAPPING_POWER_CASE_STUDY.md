# Mapping Power: Six Decades of Maharashtra’s Political Evolution

*An independent computational political science study using **SattaGraph (VidhanAtlas)** — [github.com/mivishvajeet/SattaGraph](https://github.com/mivishvajeet/SattaGraph)*

> **We are not trying to predict who will come to power. We are trying to understand how political power has evolved, how it is distributed, and what the available evidence tells us about the forces surrounding it.**

![Six cycles of Maharashtra Legislative Assembly results from 1980 to 2024, animated across pre-2008 and post-2008 constituency boundaries](assets/cs_maharashtra_evolution.gif)
*Figure 1 — Animated evolution across six pivotal Maharashtra Assembly elections (1980, 1995, 2004, 2014, 2019, and 2024). Note the 2008 delimitation break separating pre-2008 polygons from post-2008 polygons; SattaGraph never computes seat-level swing across that boundary line.*

---

## 1. Where Geography, Society, and Ballot Boxes Meet

On the morning after an Indian state election, the story usually collapses into a single headline: a seat tally, a victory margin, and a winner’s photograph. Within forty-eight hours, television panels move on to the next news cycle. Yet beneath that one-night score lies something far slower, messier, and more revealing than a horse race.

Maharashtra is one of India’s most instructive places to watch that deeper machinery at work. Formed in 1960 out of the former Bombay State, it spans five distinct political geographies — Western Maharashtra’s irrigated sugar belt, Vidarbha’s cotton and forest districts, Marathwada’s agrarian heartland, North Maharashtra’s tribal and onion corridors, and Konkan’s coastal strip anchored by Mumbai’s metropolitan economy. Over 66 years, 14 general Assembly elections, 87 recorded by-elections, and 36 Chief Ministerial and President’s Rule periods, the state has moved from one-party Congress dominance to coalition bargaining, from regional party splits to competitive multi-cornered contests, and from rural cooperative networks to intensely urbanised metropolitan politics.

Look closely at a map of Maharashtra’s 288 constituencies across decades and you stop seeing isolated election nights. You start seeing patterns of persistence and rupture: seats that have flipped in every single election since 2009 alongside fortresses that have stayed loyal to one party for fifteen years; cities that consistently record lower turnout than farming districts; cabinet portfolios clustering in certain regions while others wait on the margins; and candidate wealth climbing steadily into the tens and hundreds of crores.

---

## 2. Why This Project Exists

Most public election tools are built for **election night**, not for **long-term understanding**. They show who won in 2024, colour a map, and stop there. When a researcher, student, or journalist tries to ask a harder historical question — *did Maharashtra really become more volatile in 2024, or did two major party splits just split the labels?* — the data required to answer honestly sits scattered across dozens of disconnected sources: Election Commission PDFs, academic CSV archives, separate shapefiles drawn before and after 2008, state cooperative commission HTML tables, Census abstracts, and self-sworn candidate affidavit pages.

**SattaGraph (VidhanAtlas)** was built to turn that fragmented public record into a single, reproducible, transparent political observatory. Rather than chasing forecasts or opinion polls, the project connects electoral results directly to boundary history, regional cabinet power, demographic structure, cooperative sugar institutions, leadership lineages, and financial disclosures — keeping every missing value explicitly marked as unavailable rather than smoothed over with guesses.

---

## 3. The Central Research Questions

Everything inside SattaGraph revolves around a small set of open, testable questions:

1. **Change vs. relabelling:** How much of Maharashtra’s recent electoral turbulence reflects voters changing parties versus historic parties splitting into rival factions?
2. **Spatial structure:** Do electoral swings happen uniformly across the state, or do neighbouring constituencies move together in statistically detectable regional waves?
3. **Geography of participation and alignment:** Which district-level demographic and economic characteristics actually correlate with voter turnout and ruling-alliance seat share — and which widely repeated assumptions do *not* hold up in the data?
4. **Power after the vote:** Once seats are won, how evenly are senior ministerial portfolios distributed across Maharashtra’s five regions and documented social groups?
5. **Accountability and political persistence:** How have declared winner assets and self-declared pending criminal cases shifted over the last decade, and what pre-election traits are associated with an incumbent MLA winning re-election?
6. **Political networks:** How do mentorship, family ties, and party migrations link Maharashtra’s leadership core across generations?

---

## 4. What We Investigate — and Why Each Dimension Matters

### Electoral Evolution
Raw seat counts tell only half of a democracy’s story. Under a first-past-the-post system, a modest shift in votes can produce a dramatic swing in seats. Tracking vote share, seat share, effective number of parties, disproportionality, deposits forfeited, and split-adjusted volatility side by side lets us separate genuine realignment from mechanical amplification.

![Interactive Party Rise and Fall view from 1962 to 2024 with the 2008 delimitation break clearly marked and constituency-level breakthrough tracking](assets/cs_parties.png)
*Figure 2 — Party Rise and Fall (1962–2024) tracks vote share, seat share, seats won, and strike rate across all 14 Assembly cycles, with an explicit dashed line at the 2008 delimitation break and a district-to-constituency breakthrough explorer below.*

### Political Geography
Boundaries are never neutral containers. Maharashtra elected 264 MLAs in 1962, 270 in 1967 and 1972, and 288 from 1978 onward — and those 288 seats were redrawn substantially in 2008. Treating “AC #201” in 2004 as the same place as “AC #201” in 2009 silently corrupts historical maps. SattaGraph enforces separate `(Delimitation_Era, AC_Key)` identities, lets readers move smoothly from **35 districts** (showing exact MLA seat counts per district) down into individual **288 constituencies**, and supports side-by-side historical comparison with explicit comparability warnings.

![Maharashtra 2024 Assembly map showing all 288 constituencies overlaid with subtle district outlines, vote-share opacity ramp, and Arabian Sea cartographic framing](assets/cs_map_seats.png)

![District-level overview displaying all 35 Census 2011 districts with exact MLA seat counts and leading-party color indicators](assets/cs_map_districts.png)

![Zoomed-in drilldown into Pune district highlighting all 21 MLA constituencies with collision-avoided labels, dimmed neighbors, and party seat breakdown](assets/cs_map_pune.png)

![Side-by-side comparison of 2019 and 2024 Maharashtra Assembly elections with synchronized hover, flips mode, presets, and single-row seat-shift summary](assets/cs_compare.png)
*Figure 3 — Multi-scale spatial exploration: (1) all 288 seats with subtle district outlines, (2) the 35-district overview showing exact MLA seat counts per district, (3) a drilldown into Pune’s 21 constituencies, and (4) synchronized side-by-side comparison of 2019 vs. 2024 highlighting 96 flipped seats.*

### Political Economy
For decades, political commentary on Maharashtra has pointed to cooperative sugar factories, district banks, and agrarian distress as structural engines of local influence. SattaGraph keeps those institutional datasets at their **true geographic level**: official records for 252 cooperative sugar mills across 26 districts (from the Maharashtra Sugar Commissionerate) and Census 2011 worker/infrastructure indicators sit at the district level rather than being artificially copied onto individual constituencies without a verified taluka-level crosswalk.

### Social Representation
Democracy is about both *who votes* and *who sits at the cabinet table*. Because India’s Election Commission does not record votes by caste, SattaGraph draws a sharp visual boundary between three distinct kinds of evidence: official Census 2011 counts and SC/ST reserved-seat winners, litigated commission estimates (Gaikwad 2018 and Banthia 2022), and labelled post-poll survey estimates from CSDS–Lokniti (such as the published 2014 caste matrix and 2024 summary headlines, `n = 3,959`). Unreleased 2024 split-party survey cells remain explicitly blank.

![Caste, Cooperatives and Cabinet Power overview showing the three-number lead strip, mandatory data-type distinction notice, regional cabinet disparity index, and sourced group shares](assets/cs_cabinet_overview.png)
*Figure 4 — Cabinet Power & Representation pairs weighted ministerial portfolio shares against each region’s share of ruling MLAs, surfacing where executive influence concentrates relative to legislative seats.*

### Political Networks
Elections are fought by party symbols, but governments are built by people — mentors, protégés, relatives, rivals, and leaders who switch camps. Using `NetworkX`, SattaGraph models curated leadership relationships as a typed, directed graph separating **mentorship** (solid), **family/kinship** (dashed), and **party migration** (dotted) links, each tied back to public legislative, affidavit, or press sources.

![Interactive Ministers and Political Trees network graph showing mentorship, family/kinship, and party-migration links across 48 key Maharashtra leaders with degree and betweenness metrics](assets/cs_networks.png)
*Figure 5 — Interactive political lineage explorer tracking 48 key leaders across 34 rendered network connections (with 37 typed source-tagged edge records spanning mentorship, kinship, and party migration), plus a verified 2025–2026 cabinet and by-election timeline below.*

### Political Accountability
Self-sworn candidate affidavits filed under ADR/MyNeta make it possible to track how the material profile of Maharashtra’s elected representatives has changed over time. Across matched winners in 2014 (`n = 248`), 2019 (`n = 242`), and 2024 (`n = 255`), SattaGraph tracks declared assets (in nominal INR, clearly marked as *not* inflation-adjusted) and self-declared pending criminal cases — always emphasising that **a pending case is not a conviction or finding of guilt**.

### Statistical Investigation
Maps invite storytelling; formal statistical tests help keep storytelling honest. By pairing visual cartography with reproducible Python analytics, readers can check whether an apparent pattern is large, consistent across years, statistically distinguishable from random chance, or simply an artefact of aggregation.

---

## 5. Data Sources, Coverage, and Pipeline Architecture

SattaGraph is built as a **single-command, reproducible Python pipeline** (`python -m pipeline.build_all`) that ingests raw public files, enforces strict foreign-key and vote-share QA checks, exports structured research tables, and writes lightweight JSON/GeoJSON bundles for the React, TypeScript, MapLibre GL, Recharts, and D3 frontend.

| Layer | Primary Source | Coverage / Rows (as of 26 Dec 2026) | Status |
|---|---|---|---|
| Post-2008 Polygons | DataMeet `India_AC` (CC BY 2.5 India) | 288 ACs (`2009–2026`), zero display overlaps after QA cleanup | Filled |
| Pre-2008 Polygons | TCPD `pre2008Maps` | 288 ACs (`1978–2004`, upstream ~7.8 km southward offset noted) | Filled |
| Pre-1978 Geometry | DataMeet `2011_Dist` + seat tile grid | 1962, 1967, 1972 (no open AC shapefiles exist) | Partial |
| Election Results (1962–2019) | TCPD Lok Dhaba (`Maharashtra_AE`) | 34,381 candidate rows, 13 general cycles + 68 by-elections | Filled |
| Election Results (2024–2026) | `in-rolls/eci_results` (ECI reports) | 288 seats (4,424 candidates) + 87 total by-elections (`1963–2026`, incl. Baramati & Rahuri 2026) | Filled |
| District Demographics | Census 2011 PCA | 35 districts (`112,374,333` population; Palghar grouped with Thane) | Filled |
| Sugar Cooperatives | Sugar Commissionerate (`mahasugar.in`) | 252 cooperative mills across 26 districts + 2011–2016 profit/loss & FRP | Filled (district) |
| Affidavits & Assets | ADR / MyNeta (`myneta.info`) | 745 matched winner affidavits (`2014/2019/2024`) + 220 repeat-winner growth pairs | Filled |
| Cabinets & CMs | Legislative records & verified press | 36 CM/President’s Rule terms (`1960–2026`); 4-ministry timeline (`2014–2026`); 42 Fadnavis III ministers | Filled (`2014–26`) |
| Social Surveys | CSDS–Lokniti published tables | 2014 full matrix + 2024 headlines (`n = 3,959`); unreleased split-party cells kept `NULL` | Partial |

Structured research outputs are exported simultaneously to **SQLite** (`sattagraph.sqlite` — 15 tables, including `38,907` candidate rows and `4,059` constituency-election rows), **PostgreSQL DDL**, an **Excel workbook**, **15 CSV files**, and **45 static JSON/GeoJSON web bundles**.

> **Data integrity check:** Every display GeoJSON now passes zero-overlap QA (`0` overlaps across `display_post2008_ac`, `display_pre2008_ac`, `display_districts`, and `display_regions`), while authoritative raw source geometries remain completely unmodified.

---

## 6. Statistical and Analytical Methods — Explained in Plain English

- **Effective Number of Parties (ENP):** Measures *how fragmented* a race really is rather than just counting tiny fringe candidates. An ENP of `2.0` behaves like a tight two-party contest; `7.0` means votes are dispersed across many contenders. SattaGraph computes `1 / sum(v_i^2)` both statewide and for every constituency.
- **Pedersen Volatility:** Captures the percentage of voters who collectively appear to shift between parties from one election to the next (`0.5 × sum(|p_t - p_{t-1}|)`). Crucially, we compute **two versions**: *raw* (treating every split party as a brand-new party) and *lineage-harmonized* (grouping breakaway factions back with their historical parent to separate true voter movement from party splits).
- **Gallagher Disproportionality Index:** Summarises the gap between the share of *votes* parties win and the share of *seats* they actually take home. Higher numbers mean the electoral system magnified the winner’s advantage more sharply.
- **Global & Local Moran’s *I* (`libpysal` / `esda`):** Tests whether constituencies with similar vote swings sit physically next to each other more often than chance would explain. We use Queen contiguity weights (touching borders or corners), 999 pinned random permutations per transition, explicit zero-lag handling for 2 isolated pre-2008 islands, and Benjamini–Hochberg false-discovery-rate correction (`α = 0.05`) to avoid flagging noise as “hotspots”.
- **District Ecological Correlations (`scipy`):** Measures linear association (`Pearson r`) between structural district traits and 2024 outcomes across the 35 Census 2011 districts — strictly framed as aggregate associations, never individual voter behaviour.
- **L2 Logistic Regression (`scikit-learn`):** Evaluates which *strictly pre-election* incumbent traits were associated with winning re-election in the `2014→2019` panel (`n = 227`, 70/30 held-out split). Variables lacking verified 288-seat series (like full seat-level cooperative control or complete candidate asset growth) were deliberately *omitted* rather than imputed.
- **Network Science (`NetworkX`):** Exports leader mentorship, family, and party-migration ties with node degree and betweenness centrality so readers can see which political figures act as bridges across parties and generations.

---

## 7. Verified Findings: What the Evidence Actually Shows

Every figure below comes directly from the repository’s verified data exports and reproducible analytics outputs.

### A. In 2024, Party Splits Made Volatility Look Three Times Larger Than It Was
Across 1962–2024, the sharpest *raw* swings occurred in `1985→1990` (**35.55%**) and `1978→1980` (**30.70%**). In `2019→2024`, raw Pedersen volatility jumped to **23.03%** — a dramatic number on its own. Yet once the 2022 Shiv Sena split and 2023 NCP split are harmonized back to their parent lineages, volatility drops sharply to **7.14%**. Meanwhile, statewide vote fragmentation more than doubled over six decades — from **3.15** in 1962 (and **2.78** in 1972) to **7.13** in 2024 — while *seat* fragmentation compressed from **5.38** (2009) to **3.59** (2024). The Gallagher Index tells the same mechanical story: jumping from **9.69** (2019) to **17.57** (2024), as BJP converted **26.77%** of votes into **45.83%** of seats (`132/288`) while NCP-SP converted **11.28%** of votes into **3.47%** of seats (`10/288`).

### B. Electoral Swings Do Cluster Geographically — Most of the Time
Within comparable boundary eras, five of six tested alliance swings exhibit statistically significant positive spatial clustering (`Global Moran’s I`):

| Transition | Era | Global Moran’s *I* | Permutation *p* | BH-FDR LISA Cluster Seats (`α = 0.05`) |
|---|---|---:|---:|---:|
| `1990→1995` | `1978–2004` | `+0.0684` | `0.031` | `0` |
| `1995→1999` | `1978–2004` | `+0.1458` | `0.001` | `0` |
| `1999→2004` | `1978–2004` | `−0.0049` | `0.479` | `0` |
| `2009→2014` | `2009+` | `+0.1194` | `0.001` | `0` |
| `2014→2019` | `2009+` | `+0.0915` | `0.008` | **`6`** |
| `2019→2024` | `2009+` | `+0.1464` | `0.001` | `0` |

Two takeaways stand out. First, `1999→2004` was spatially indistinguishable from noise (`I = −0.0049, p = 0.479`), reminding us that not every election is a tidy regional wave. Second, once strict Benjamini–Hochberg correction is applied, **only `2014→2019` retains 6 statistically significant local cluster seats** — showing how rigorous multiple-testing correction tempers overly eager hotspot claims.

### C. Seat Stability (`2009–2024`): Almost Half Flipped Only Once
Across the four elections sharing identical post-2008 boundaries, **47 of 288 constituencies (`16.3%`)** never changed winning party (`0` flips), **139 (`48.3%`)** flipped once, **66 (`22.9%`)** flipped twice, and **36 (`12.5%`)** changed winning party in every single cycle (`3` flips). Between 2019 and 2024 alone, **96 of 288 seats** changed winning party label (though many of those reflect the 2022–2023 splits rather than cross-bloc swings).

### D. Urbanisation Strongly Tracks Turnout — Not Necessarily Alliance Control

![Cross-Dataset Spatial and Wealth Lab showing the district scatterplot with OLS trendline, 3x3 bivariate choropleth, and 2014-2024 declared winner wealth distribution](assets/cs_cross_lab.png)
*Figure 6 — Cross-Dataset Lab linking district structural indicators (`n = 35`) to 2024 turnout, a 3×3 bivariate choropleth, and nominal declared winner wealth distributions across 2014, 2019, and 2024.*

Across Maharashtra’s 35 Census 2011 districts:
- **2024 turnout** tracks structural demography tightly: negatively with **Urban Share** (`r = −0.821, p < 0.0001`, `R² = 0.67`) and **LPG/PNG Household Share** (`r = −0.655, p < 0.0001`), and positively with **Farm Workers Share** (`r = +0.757, p < 0.0001`) and **Sex Ratio** (`r = +0.571, p = 0.0003`).
- **2024 Mahayuti Seat Share**, by contrast, shows **no statistically significant** district-level linear relationship at `α = 0.05` with any tested Census or sugar variable. The strongest correlation — **Registered Sugar Mills** (`r = −0.332, p = 0.0513`) — sits right on the borderline. That non-finding matters: broad-brush clichés linking one structural indicator directly to partisan sweep rarely survive a 35-district check.

### E. Declared Winner Wealth Shifted Sharply Upward (Nominal INR)
Among matched winning candidates with verified ADR/MyNeta affidavits:
- **Median declared assets** tripled in nominal terms from **₹4.31 Cr** (`2014, n = 248`) to **₹8.76 Cr** (`2019, n = 242`) to **₹12.79 Cr** (`2024, n = 255`; mean **₹46.19 Cr**).
- The **tail grew fastest**: winners declaring **`>₹100 Cr`** rose from **4 (`1.6%`)** in 2014 to **17 (`6.7%`)** in 2024, while those declaring **`<₹1 Cr`** fell from **32 (`12.9%`)** to **8 (`3.1%`)**.
- Among **repeat winners**, median nominal asset growth reached **+84.8%** across `2014→2019` (`n = 84`) and **+62.7%** across `2019→2024` (`n = 136`).
- Self-declared **pending criminal cases** (again, *not* convictions) appeared in **56.5%** of matched 2014 winners, **60.3%** in 2019, and **65.5%** in 2024.

### F. Senior Cabinet Weight Is Unevenly Distributed by Region
As of 26 December 2026, among the **19 tracked senior ministers** carrying verified official portfolios (`32` max-weight points across core executive ministries), portfolio power disparity (`portfolio share ÷ ruling MLA share`) runs **1.31×** in **North Maharashtra** (`4` ministers, `6` pts), **1.24×** in **Western Maharashtra** (`5` ministers, `9` pts), **1.20×** in **Vidarbha** (`4` ministers, `8` pts), **1.01×** in **Konkan & Mumbai MMR** (`5` ministers, `8` pts), and **0.18×** in **Marathwada** (`1` tracked senior minister, `1` pt despite holding `40/230`, or `17.4%`, of ruling MLAs). *(A broader roster tracks 42 ministers and 36 Guardian Ministers across districts; unverified MoS portfolio changes are explicitly flagged as partial.)*

### G. Incumbency Survival Models (`2014→2019` & Pooled `1980–2019`): Associations, Not Causes
On the single `2014→2019` cycle (`n = 227` matched incumbent MLAs; `158` train, `69` held-out test; base re-election rate **55.9%**), a regularized L2 logistic regression achieved a held-out **ROC AUC of 0.85** and **Brier score of 0.161**:
- **Prior Terms Served:** `OR = 3.39` (`95% CI` for log-odds `[0.726, 2.183]`)
- **2014 Victory Margin:** `OR = 1.75` (`[0.106, 0.975]`)
- **Pre-poll Alliance (`BJP/SHS 2019`):** `OR = 1.48` (`[0.018, 0.823]`)
- **Turncoat Flag (switched party):** `OR = 0.69` (`[−1.081, 0.012]` — CI spans zero)

When pooled across **all 7 comparable TCPD transitions (`1980→1985` through `2014→2019`, `n = 1,431`, strictly excluding `2004→2009`)** and evaluated strictly out-of-time on `2019` (`train: 1985–2014, n = 1,204`; `test: 2019, n = 227`; base re-election rate **56.3%**), the model achieves **ROC AUC = 0.798** and **Brier = 0.182**:
- **Prior Terms Served:** `OR = 3.33` (`[0.953, 1.496]`)
- **Prior Victory Margin:** `OR = 1.57` (`[0.323, 0.605]`)
- **Turncoat Flag (switched party):** `OR = 1.01` (`[−0.099, 0.135]` — virtually zero average association once pooled across 34 years)

Party-switchers outperformed loyalists in 1985 (`+4.7 pp`), 1990 (`+7.4 pp`), and 2014 (`+4.4 pp`), yet lagged sharply in 1995 (`−11.3 pp`), 1999 (`−16.2 pp`), and 2019 (`−15.9 pp`). These weights summarize historical associations — they do not establish causality and are *not* built to forecast future elections.

---

## 8. Who Benefits From This Work?

- **Researchers & Political Scientists:** A clean, relational, boundary-aware SQLite/CSV/Excel backbone uniting TCPD, ECI, DataMeet, Census 2011, `mahasugar.in`, and ADR/MyNeta records without hours of repetitive data wrangling.
- **Journalists & Fact-Checkers:** Seconds-to-verify historical margins, by-elections (including Baramati and Rahuri 2026), flip lists, cabinet reshuffles, and source badges separating official counts from survey estimates.
- **Students & Educators:** Plain-language explanations of real computational political science concepts — delimitation breaks, Moran’s *I*, ecological fallacy, Gallagher disproportionality, and network centrality — anchored in familiar Indian history.
- **Ordinary Citizens:** An uncluttered, non-partisan way to zoom straight into their own district or constituency, see who represented it across six decades, inspect disclosed assets and pending cases responsibly, and verify where every figure came from.

---

## 9. Limitations, Data Integrity, and Research Ethics

Credible public-interest data work earns trust by stating what it **cannot** prove:

1. **Correlation is not causation.** District correlations show patterns that travel together, not proof that urbanisation *causes* lower turnout or that sugar mills *cause* seat losses.
2. **Ecological fallacy.** Knowing a district has a high farm-worker or Muslim or SC population share does **not** tell us how any individual voter in that district cast a ballot.
3. **Affidavit disclosures require care.** Asset figures are reported in **nominal INR** (not adjusted for inflation) and rely on self-declarations; **pending criminal cases are accusations/charges, not convictions**.
4. **Official tallies vs. surveys.** ECI never records votes by caste. Every caste vote-share figure is a survey estimate carrying sampling error and an explicit `CSDS–Lokniti` badge.
5. **Known coverage gaps.** Pre-1978 constituency shapefiles (`1962–1972`) do not openly exist; the upstream TCPD pre-2008 GeoJSON contains a documented ~7.8 km southward shift; raw TCPD `1972` candidate records code all `1,196` rows as `'M'` (so `1972` women-MLA counts are reported as `null`, not zero); AC-level female turnout and village-level SHRUG v2.2 covariates require manual portal downloads; and unreleased 2024 split-party CSDS survey cells remain `NULL`.

---

## 10. Open Questions & Future Directions

Because SattaGraph is intentionally modular, several important questions remain open for future investigation once additional primary datasets are integrated:

- **Sub-constituency voting behaviour:** Linking CEO Maharashtra **Form 20** polling-booth sheets with **SHRUG v2.2** village/town Census keys would let researchers test ecological inference (`pyei`) carefully inside constituencies rather than relying on 35-district aggregates.
- **Real-terms wealth analysis:** Deflating declared assets against CPI/real-estate benchmarks and extending affidavit matching back to 2004/2009 would test how much of the nominal climb reflects asset inflation versus real concentration.
- **Cooperative economics at taluka scale:** Mapping all 252 cooperative sugar mills to exact constituency polygons via taluka/LGD crosswalks would allow a much sharper test of whether sugarcane arrears and mill profitability relate to swings in Western Maharashtra and Marathwada.
- **Extending incumbency models to 2024:** Once TCPD publishes `pid`-linked 2024 candidate records (with explicit split-party controls for the 2022 Shiv Sena and 2023 NCP splits), adding `2019→2024` will test whether the pooled 1985–2019 pattern holds after major faction realignments.
- **Full historical cabinet tracking:** Extending the portfolio-weighted cabinet database systematically back from 2014 to 1960 would make sixty-year shifts in regional and social executive power directly measurable.

---

## 11. Making Political History Accessible Through Evidence

Political memory is surprisingly short. Within a few election cycles, landslides feel inevitable, regional coalitions feel permanent, and contested histories flatten into convenient slogans. Putting six decades of Maharashtra’s electoral records, redrawn maps, cabinet reshuffles, cooperative institutions, and financial disclosures side by side slows that amnesia down. It reminds citizens that power is neither static nor mysterious: it has a geography, a history, a network of relationships, and a paper trail. By making that paper trail open, honest about its gaps, and readable in seconds, SattaGraph aims to offer something quieter — and far more durable — than another election prediction: a clearer mirror for understanding how democracy works over time.

---

## References & Primary Data Sources

1. **Election Commission of India (ECI)** — Statistical Reports on General Elections to the Legislative Assembly of Maharashtra (`1962–2024`) & 2024 Electors Summary: [eci.gov.in](https://www.eci.gov.in/)
2. **Trivedi Centre for Political Data (TCPD), Ashoka University** — *Lok Dhaba* Maharashtra Assembly Dataset (`1962–2019`), `IndianElectionsDataset_1951-to-1962`, `ppi`, and `pre2008Maps`; Jensenius & Verniers (2017), *Studies in Indian Politics*: [lokdhaba.ashoka.edu.in](https://lokdhaba.ashoka.edu.in/) · [github.com/tcpd](https://github.com/tcpd/)
3. **in-rolls / ECI Results Archive** — 2024 Maharashtra Assembly & 2022–2026 By-election CSV archives: [github.com/in-rolls/eci_results](https://github.com/in-rolls/eci_results)
4. **DataMeet Community Maps** — Post-2008 Assembly Constituency (`India_AC`, CC BY 2.5 India) and Census 2011 District Boundaries: [github.com/datameet/maps](https://github.com/datameet/maps)
5. **Office of the Registrar General & Census Commissioner, India** — Census 2011 Primary Census Abstract (District-level SC, ST, religion, workers & household infrastructure): [censusindia.gov.in](https://censusindia.gov.in/)
6. **Sugar Commissionerate, Government of Maharashtra** — Licensed cooperative sugar factories & 2011–2016 statistical reports: [mahasugar.in](https://mahasugar.in/)
7. **Association for Democratic Reforms (ADR) & MyNeta** — Candidate self-sworn affidavits (`2014`, `2019`, `2024` winners); Prakash, Rockmore & Uppal (2019): [myneta.info/Maharashtra2024](https://www.myneta.info/Maharashtra2024/) · [adrindia.org](https://adrindia.org/)
8. **CSDS–Lokniti Data Unit** — Published post-poll survey estimates (`2014` matrix & `2024` headlines): [lokniti.org](https://www.lokniti.org/)
9. **Maharashtra Legislature Secretariat & PRS Legislative Research** — Cabinet transitions, legislative histories, and 2025–2026 reshuffle records: [mls.org.in](https://mls.org.in/) · [prsindia.org/mlatrack](https://prsindia.org/mlatrack)
10. **SattaGraph (VidhanAtlas) Source Code & QA Reports** — Full Python pipeline, SQLite/PostgreSQL schemas, `DATA_COVERAGE_REPORT.md`, and `GEOMETRY_QA_REPORT.md`: [github.com/mivishvajeet/SattaGraph](https://github.com/mivishvajeet/SattaGraph)
