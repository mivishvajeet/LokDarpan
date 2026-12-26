# Historical District Case Audit

## Purpose

This note separates three different concepts that were previously easy to conflate:

1. **Historical district at the time of an election** — the legal administrative district used in that period.
2. **Modern district containing a place** — a current town or taluka's administrative district.
3. **Modern district overlay of a historical constituency polygon** — a spatial comparison against the 2011 district boundary layer used by SattaGraph.

A modern district overlay is not automatically a historical district label, and a constituency's name is not proof that its full polygon belongs to the similarly named modern district.

## Amgaon — constituency key `1978-2004_148`

### Documentary context

- The Government of Maharashtra's Groundwater Surveys and Development Agency records that Gondia district was created by dividing Bhandara district on **1 May 1999**.
- The same official district profile lists **Amgaon** among Gondia's talukas.
- This means the modern place/taluka context is Gondia, while elections held before 1 May 1999 took place under the then-existing Bhandara district administration. A single timeless `district` value would conceal that change.

Sources:
- [GSDA — Gondia district history and administrative structure](https://gsda.maharashtra.gov.in/en-gondia-district/)
- [District Census Handbook: Gondiya (2001)](https://censusindia.gov.in/nada/index.php/catalog/27796/download/30965/DH_27_2001_GON.pdf)
- [Maharashtra State Election Commissioner's district-wise Assembly constituency list](https://ceoelection.maharashtra.gov.in/Downloads/PDF/ACs.pdf)

### Geometry QA evidence

The current TCPD pre-2008 polygon, intersected with Census 2011 district boundaries, reports:

| Measure | Result |
|---|---:|
| Largest overlap | Gondia |
| Share of constituency polygon | 59.27% |
| Next overlap | Gadchiroli |
| Share of constituency polygon | 17.64% |
| Total area covered by 2011 district polygons | 76.91% |
| Centroid | Outside all 2011 district polygons |

### Decision

Do **not** write `Gondia` into the constituency's single district field yet. The majority-overlap result is useful evidence, but 23.09% of the polygon is not covered by the district layer and the centroid does not resolve to a district. The field should remain unresolved until the historical constituency extent and boundary registration are independently reconciled.

For a future schema, prefer explicit fields such as `district_at_election`, `modern_district_overlay`, `overlay_method`, and `overlay_confidence`, rather than overloading one `district` value.

## Ichalkaranji — constituency key `1978-2004_278`

### Documentary context

- The Maharashtra Gazetteers Department's Kolhapur gazetteer identifies Ichalkaranji town as being in **Hatkanangale taluka**.
- The official Maharashtra CEO's current district-wise constituency list places the current Ichalkaranji Assembly constituency under **Kolhapur**. In that current list it is numbered **279**, not 278.
- The distinction matters: the old pre-2008 constituency key `1978-2004_278` and the current constituency number are from different delimitation systems. The town's location alone does not establish the full historical polygon's overlay.

Sources:
- [Maharashtra Gazetteers Department — Ichalkaranji, Kolhapur district gazetteer](https://gazetteers.maharashtra.gov.in/cultural.maharashtra.gov.in/english/gazetteer/KOLHAPUR/places_Ichalkaranji.html)
- [Chief Electoral Officer, Maharashtra — district-wise Assembly constituency list](https://ceoelection.maharashtra.gov.in/Downloads/PDF/ACs.pdf)
- [Election Commission of India — archive of delimitation orders](https://www.eci.gov.in/146-archive-delimitation-orders)

### Geometry QA evidence

The current TCPD pre-2008 polygon intersects the 2011 Kolhapur district polygon by only **3.24%**. Total coverage by the 2011 district polygons is also only **3.24%**, and the polygon centroid is outside all 2011 district polygons.

### Decision

Do **not** assign Kolhapur to the historical constituency polygon on the strength of the seat name or town gazetteer entry. The very low intersection coverage is a geometry-registration warning, not a normal district-boundary edge case. Reconcile the source polygon against the 1976 delimitation schedule and independent reference geometry before assigning any overlay.

## Implementation guardrails

- Keep both cases in the geometry QA report's unmatched-centroid diagnostics.
- Keep the exported `district` values blank until a defensible assignment method and source are recorded.
- Never convert a current town district or a modern constituency district list into a historical constituency boundary claim.
- Add a regression test for the two known diagnostic profiles so a future pipeline change cannot silently make the warning disappear.
- Any future assignment should record the period, target boundary vintage, method (centroid, largest-area overlap, or authoritative legal extent), coverage percentage, source URL, and verification status.

## Historical legal source

The 1976 Delimitation of Parliamentary and Assembly Constituencies Order is the relevant legal source family for the 1978–2004 constituency era. The Election Commission of India maintains an archive of delimitation orders; the order is also catalogued in the Google Books record below.

- [ECI — Archive Delimitation Orders](https://www.eci.gov.in/146-archive-delimitation-orders)
- [Delimitation of Parliamentary and Assembly Constituencies Order, 1976 — catalogue](https://books.google.com/books?id=o9qe4X2F6EMC)
