<p align="center">
  <img src="frontend/public/lokdarpan-logo.svg" width="56" height="56" alt="लोकदर्पण logo" />
</p>

<h1 align="center">लोकदर्पण (LokDarpan)</h1>

<p align="center">
  <strong>Mirror of Maharashtra’s Democracy — Electoral, Cabinet & Political Economy Observatory (1960–2026)</strong>
</p>

<p align="center">
  <em>Built to explain how political power evolved — never to predict who wins next.</em>
</p>

<p align="center">
  <a href="https://lok-darpan-eta.vercel.app"><strong>Live Observatory → lok-darpan-eta.vercel.app</strong></a>
  &nbsp;·&nbsp;
  <a href="docs/MAPPING_POWER_CASE_STUDY.md">Case Study</a>
  &nbsp;·&nbsp;
  <a href="docs/DATA_COVERAGE_REPORT.md">Data Coverage</a>
</p>

---

## Why We Are Building This

Most election websites are built for **election night**: a bright map, a seat tally, and a winner’s photo. Forty-eight hours later the cycle moves on, and the historical record scatters back across disconnected ECI PDFs, academic CSV archives, pre- and post-2008 shapefiles, cooperative commission tables, and affidavit pages.

**लोकदर्पण** brings six decades of Maharashtra’s public record into one open, reproducible, non-partisan research observatory so that **researchers, journalists, students, and ordinary citizens** can click any constituency, trace any party split, inspect 66 years of cabinets, and verify every figure’s source in seconds.

### Non-Negotiable Rules
- **Zero fabrication:** missing data stays `NULL` and renders as **Not available** — never estimated or silently turned into zero.
- **Boundary honesty:** pre-2008 (`1978–2004`) and post-2008 (`2009+`) polygons never mix; no seat-level swing is computed across the 2008 delimitation break.
- **Official vs. survey vs. derived:** ECI counts, CSDS–Lokniti survey estimates, ADR self-declarations (pending cases ≠ guilt), and derived statistics remain visibly distinct.
- **Full provenance:** every chart, map layer, and record links back to its upstream source.

---

## Visual Overview

<p align="center">
  <img src="docs/assets/lokdarpan_evolution.gif" width="880" alt="Six decades of Maharashtra Legislative Assembly elections (1980–2024)" />
</p>
<p align="center"><sub>Six pivotal Assembly cycles (1980, 1995, 2004, 2014, 2019, 2024) rendered across their own delimitation-era boundaries.</sub></p>

<table>
  <tr>
    <td width="50%">
      <img src="docs/assets/lokdarpan_home.png" alt="लोकदर्पण home overview" />
      <br /><sub><strong>Home Overview</strong> — 3-column Swiss layout, equal-area cartogram toggle & ranked 35-district rail.</sub>
    </td>
    <td width="50%">
      <img src="docs/assets/lokdarpan_compare.png" alt="Side-by-side 2019 vs 2024 election comparison" />
      <br /><sub><strong>Comparison Studio</strong> — synchronized 2019 vs 2024 pan/zoom maps highlighting flips & swings.</sub>
    </td>
  </tr>
</table>

> **Read the interactive essay inside the portal:** **Research → Featured Case Study** (live `Recharts` graphs, screenshots & animated evolution GIF — no external redirect). Markdown mirror: [`docs/MAPPING_POWER_CASE_STUDY.md`](docs/MAPPING_POWER_CASE_STUDY.md).

---

## Key Verified Coverage (as of 27 December 2026)

| Layer | Scope | Source |
|---|---|---|
| **Assembly Elections** | 14 general cycles (`1962–2024`) + **87 by-elections** (`1963–2026`, incl. Baramati & Rahuri 2026) | ECI · TCPD Lok Dhaba · `in-rolls/eci_results` |
| **Boundaries** | 288 post-2008 ACs (`DataMeet`, CC BY 2.5 India) · 288 pre-2008 ACs (`TCPD pre2008Maps`, shift-audited) · 35 districts | DataMeet · TCPD · Census 2011 |
| **Cabinets (66 years)** | **33 ministries + 3 President’s Rule** (`1960–2026`), **320 unique ministers**, **1,380 appointments** (`84.3%` geo-linked), **35 departments** — 7-view **Governance Intelligence** explorer | MH Legislature · Wikipedia Council Archives · Press |
| **Incumbency & Splits** | `7` TCPD `pid`-linked cycles (`1980–2019`, `n=1,431`, OOT `AUC=0.798`) + name-matched `2019→2024` (`n=238`) | TCPD · ECI 2024 |
| **1972 Forensic Audit** | `56` women contested (`StatReport_MT_72.pdf` p. 14); `23` verified women winners documented despite ECI’s digitized `SEX=M` bug | Official ECI 1972 PDF |
| **Political Economy** | 252 cooperative sugar mills (`mahasugar.in`) · Census 2011 PCA (`35` districts) · 745 ADR/MyNeta winner affidavits (`2014/2019/2024`) | Sugar Commissionerate · ORGI · ADR/MyNeta |
| **Caste & Surveys** | Census 2011 official counts · Gaikwad/Banthia commissions · CSDS–Lokniti 2014 matrix & 2024 headlines (`n=3,959`) | CSDS–Lokniti (survey estimates only) |

---

## Quick Start

```bash
# 1. Python pipeline (one-command rebuild + 42 QA tests)
python3.13 -m venv .venv
.venv/bin/pip install pandas numpy networkx scikit-learn openpyxl scipy shapely geopandas libpysal esda pytest requests pyogrio
.venv/bin/python -m pipeline.build_all
.venv/bin/pytest -v

# 2. Frontend application (React + TypeScript + MapLibre GL + Recharts + D3)
npm install --prefix frontend
npm run dev --prefix frontend
# Production build:
npm test --prefix frontend && npm run build --prefix frontend
```

### Keyboard Shortcuts
- `1`–`7` — Switch tabs (`Home`, `Atlas`, `Browse`, `Parties`, `Cabinet`, `Networks`, `Research`)
- `⌘K` / `Ctrl+K` / `/` — Global command palette (districts, constituencies, MLAs, CMs & parties)
- `←` / `→` — Step election year on **Atlas** · `Esc` — Close drawer/modal

---

## Repository Structure
- `pipeline/` — Ingestion, spatial QA, dual-era Moran’s *I*, incumbency models, historical cabinets & `2019→2024` matcher
- `frontend/` — Lazy-loaded React/TypeScript editorial portal with interactive in-app case study blog (`/blog/`)
- `data/raw/` & `data/exports/` — Raw public sources, SQLite DB, PostgreSQL schema, Excel workbook & CSV exports
- `docs/` — [`MAPPING_POWER_CASE_STUDY.md`](docs/MAPPING_POWER_CASE_STUDY.md), [`DATA_COVERAGE_REPORT.md`](docs/DATA_COVERAGE_REPORT.md), [`GEOMETRY_QA_REPORT.md`](docs/GEOMETRY_QA_REPORT.md), [`HISTORICAL_GEOGRAPHY_INTEGRITY.md`](docs/HISTORICAL_GEOGRAPHY_INTEGRITY.md)
- `tests/` — 42 automated Python data-integrity & geometry QA tests + 8 frontend runtime tests

---

## Deployment
Configured for **Vercel** (`vercel.json`) and **GitHub Actions** (`.github/workflows/deploy.yml`). Built outputs deploy directly from `frontend/dist/`.

*Repository: [github.com/mivishvajeet/LokDarpan](https://github.com/mivishvajeet/LokDarpan) · Independent public-interest project by [mivishvajeet](https://mivishvajeet.github.io/). Not affiliated with any government body or political party.*
