# <img src="frontend/public/lokdarpan-logo.svg" width="32" height="32" align="absmiddle" alt="लोकदर्पण logo" /> लोकदर्पण — Maharashtra Electoral & Political Economy Platform (1960–2026)

> *लोकदर्पण (LokDarpan — "Mirror of the People")* · Formerly SattaGraph / VidhanAtlas. Repository URL remains `github.com/mivishvajeet/SattaGraph`.

An end-to-end reproducible data pipeline and interactive editorial web application covering all 14 Maharashtra Legislative Assembly elections (1962–2024), 87 verified by-elections (1963–2026, including Baramati & Rahuri, May 2026), Chief Ministers and President's Rule periods (1960–2026), 4 consecutive ministries (`2014–2026`), CSDS–Lokniti survey estimates, official cooperative sugar mills (`mahasugar.in`), Census 2011 district demographics, and ADR/MyNeta affidavits (**as of 26 December 2026**).

## Quick Start

```bash
# 1. Python pipeline (one-command rebuild)
python3.13 -m venv .venv
.venv/bin/pip install pandas numpy networkx scikit-learn openpyxl scipy shapely geopandas libpysal esda pytest requests pyogrio
.venv/bin/python -m pipeline.build_all
.venv/bin/pytest -v

# 2. Frontend application
npm install --prefix frontend
npm run dev --prefix frontend
# Production build:
npm run build --prefix frontend
```

## Keyboard Shortcuts
- `1`–`7` — Switch between tabs (`Home`, `Atlas`, `Browse`, `Parties`, `Cabinet`, `Networks`, `Research`)
- `⌘K` / `Ctrl+K` / `/` — Open global command search palette across districts, constituencies, MLAs, CMs & parties
- `←` / `→` — Step election year backward/forward on **Atlas**
- `Esc` — Close open palette, drawer, or Sources modal

## Key Raw Sources (`data/raw/`)
| File | Source | Coverage |
|---|---|---|
| `India_AC.{shp,dbf,shx,prj}` | DataMeet Maps (CC BY 2.5 India) | 288 post-2008 Maharashtra ACs |
| `Maharashtra_pre2008ac.geojson` | TCPD `pre2008Maps` | 288 pre-2008 Maharashtra ACs (`1978–2004`, exact 288/288 match) |
| `2011_Dist.{shp,dbf,shx,prj}` | DataMeet Maps (Census 2011) | 35 district outlines (pre-1978 fallback & Context layer) |
| `TCPD_Maharashtra_AE.csv.gz` | TCPD Lok Dhaba (`tcpd-ld-data-archive`) | `1962–2019` (34,381 rows, full electors/turnout/ENP/`pid`/terms/turncoat/deposit lost + 68 by-elections) |
| `AE_2023_2026.csv.gz` & `AE_byelections_2022_2026.csv.gz` | `in-rolls/eci_results` (ECI reports) | 2024 Assembly (4,424 candidates) + 6 by-elections (incl. Baramati & Rahuri 2026) |
| `avkad_mh_2024_electors.csv` | ECI 2024 electors summary | Male, Female & Third-Gender electors for 288 ACs |
| `myneta_{2014,2019,2024}_winners.html` | ADR / MyNeta (`myneta.info`) | 745 matched winners (assets, liabilities, pending cases) + 220 repeat-winner asset-growth pairs |
| `india_districts_census_2011_pca.csv` | Census 2011 PCA (ORGI / GitHub mirror) | Official 35-district SC, ST, religion, cultivators, agri-labour & household infrastructure (`112,374,333` total pop) |
| `mahasugar_factories.html` & `mahasugar_stat.html` | Sugar Commissionerate (`mahasugar.in`) | 252 cooperative mills across 26 districts + 2011–2016 profit/loss & FRP vs paid |
| `wiki_mh_districts.json` & `wiki_{fadnavis1,mva,shinde,fadnavis3}.json` | Census 2011 & Maharashtra ministries | 36 district demographics, 4-ministry hub timeline (`2014–2026`), 42 Fadnavis III ministers & 36 Guardian Ministers |
| `TCPD_IED_1951-62.csv` & `TCPD_PPI_1962_2021.csv` | TCPD GitHub open releases | Bombay 1952/1957 summary + 529 MH party metadata entries |

## Analytics Implemented
- **ENP (`1 / sum(v_i^2)`)** per seat & statewide
- **Pedersen Volatility** (raw & lineage-harmonized)
- **Gallagher Disproportionality Index** (`1962–2024`)
- **Dual-Era Global & Local Moran's I** (`libpysal` Queen contiguity, 999 perms, BH-FDR; zero swing across `2004→2009`)
- **Deposits Forfeited (%)** (`1962–2019`, 33,802 candidates)
- **Portfolio Power Disparity** (`max_weight` & `sum_weight`)
- **Re-election Logistic Regression** (`scikit-learn`, TCPD): single-cycle `2014→2019` (`n=227`, test `AUC=0.85`, Brier=`0.161`) and pooled multi-cycle `1980–2019` (`n=1,431` across 7 comparable transitions excluding `2004→2009`, out-of-time `2019` test `AUC=0.798`, Brier=`0.182`; `turncoat OR=1.01×`, 95% CI `[-0.099, 0.135]`; associations, not causes)
- **Upstream Data-Gap Guardrails**: TCPD `1972` codes all `1,196` candidates as `'M'`, so `women_contested` and `women_won` are exported as `null` rather than zero
- **District Ecological Correlations** (`scipy`, `n=35` Census 2011 PCA districts & sugar mills vs 2024 turnout & Mahayuti seat share — 20 pairs; `pyei` hook ready for SHRUG v2.2 & Form 20)
- **NetworkX Political Lineage Graph** exported for D3

## Generated Deliverables
- SQLite DB: `data/exports/sattagraph.sqlite`
- PostgreSQL DDL: `data/exports/sattagraph_schema_postgres.sql`
- Excel workbook: `data/exports/sattagraph_workbook.xlsx`
- CSVs (15 tables): `data/exports/csv/*.csv`
- Coverage report: `docs/DATA_COVERAGE_REPORT.md`
- Research case study: [`docs/MAPPING_POWER_CASE_STUDY.md`](docs/MAPPING_POWER_CASE_STUDY.md)
- Static app bundles: `frontend/public/data/` (45 JSON/GeoJSON files)

## Deployment
Configured for both **Vercel** (`vercel.json`) and **GitHub Actions CI** (`.github/workflows/deploy.yml`). Deploy `frontend/dist/` directly to Vercel, Netlify, Cloudflare Pages, or GitHub Pages.
