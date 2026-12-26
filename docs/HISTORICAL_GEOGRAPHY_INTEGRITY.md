# Historical Geography Integrity Notes

## Scope

SattaGraph has four constituency eras in its registry:

| Era | Registry seats | Open constituency polygons |
|---|---:|---|
| Pre-1967 | 264 | Not available in the current source bundle |
| 1967–1972 | 270 | Not available in the current source bundle |
| 1978–2004 | 288 | TCPD pre2008Maps |
| 2009 onwards | 288 | DataMeet India_AC |

The absence of constituency polygons for the first two eras is a source-coverage limitation. It is not evidence that the constituencies themselves did not exist. The application must not imply that a district-level or seat-grid view is a constituency boundary map for those periods.

## 1978–2004 district overlay

The current pre-2008 constituency polygons are spatially joined to Census 2011 district boundaries. This is a modern geographic overlay, not a historical legal district label. Several districts were created or reorganised after the 1978 delimitation, so historical constituency geometry may cross modern district boundaries.

Two constituency records currently have no district assignment in the generated registry:

- `1978-2004_148` — Amgaon
- `1978-2004_278` — Ichalkaranji

These are retained as unresolved rather than assigning a district without supporting evidence. A future correction must cite a source and distinguish historical district at the time from a modern overlay assignment.

## Regression policy

The historical geography tests enforce:

1. Unique constituency keys and expected registry counts by delimitation era.
2. Every election-result constituency key resolves to the registry.
3. The 1978–2004 and 2009+ polygon IDs match their corresponding registry keys exactly.
4. The two known unresolved 1978–2004 district overlays remain explicit.
5. Every post-2008 constituency has a district assignment.

The tests deliberately do not require constituency polygons for pre-1978 eras and do not infer historical district labels from 2011 district boundaries.
