import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Award, ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-react';
import {
  CabinetRow,
  CasteBundle,
  CensusPcaBundle,
  DistrictDemoRow,
  Fadnavis3FullBundle,
  PartyInfo,
  SeatResult,
  StrongholdsBundle,
  TcpdWinnerProfile,
  TreesBundle,
} from '../types';
import { fmtNum, fmtPct, partyColor, partyGlyph } from '../lib/constants';
import { SourceTag } from './SourceTag';

interface SeatDrawerProps {
  seat: SeatResult | null;
  history: SeatResult[];
  tcpdProfiles: TcpdWinnerProfile[];
  cabinetRows: CabinetRow[];
  casteBundle: CasteBundle | null;
  treesBundle: TreesBundle | null;
  sugarBundle?: { by_district: { district: string; factories: number; total_tcd: number }[] } | null;
  districtDemos?: DistrictDemoRow[];
  censusPca?: CensusPcaBundle | null;
  fadnavis3Full?: Fadnavis3FullBundle | null;
  strongholds?: StrongholdsBundle | null;
  partyMap: Map<string, PartyInfo>;
  availableSeatKeys?: string[];
  onSelectSeatKey?: (acKey: string) => void;
  onSelectYear?: (year: number) => void;
  onClose: () => void;
  onJumpToTree: (personId: string) => void;
}

export const SeatDrawer: React.FC<SeatDrawerProps> = ({
  seat,
  history,
  tcpdProfiles,
  cabinetRows,
  casteBundle,
  treesBundle,
  sugarBundle,
  districtDemos = [],
  censusPca = null,
  fadnavis3Full = null,
  strongholds = null,
  partyMap,
  availableSeatKeys = [],
  onSelectSeatKey,
  onSelectYear,
  onClose,
  onJumpToTree,
}) => {
  const [subTab, setSubTab] = useState<'history' | 'profile' | 'drivers' | 'sources'>('history');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && seat) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [seat, onClose]);

  const linkedMinisters = useMemo(() => {
    if (!seat) return [];
    return cabinetRows.filter((c) => c.home_ac_key === seat.ac_key);
  }, [seat, cabinetRows]);

  const treeNode = useMemo(() => {
    if (!treesBundle || linkedMinisters.length === 0) return null;
    const pid = linkedMinisters[0].person_id;
    return treesBundle.nodes.find((n) => n.id === pid) || null;
  }, [treesBundle, linkedMinisters]);

  const miniEdges = useMemo(() => {
    if (!treesBundle || !treeNode) return [];
    return treesBundle.edges
      .filter((e) => e.source === treeNode.id || e.target === treeNode.id)
      .slice(0, 6);
  }, [treesBundle, treeNode]);

  const regionDriver = useMemo(() => {
    if (!seat?.region || !casteBundle) return null;
    return casteBundle.economy_drivers.find((d) => d.region === seat.region) || null;
  }, [seat, casteBundle]);

  if (!seat) return null;

  const pColor = partyColor(seat.winner_party, partyMap);
  const latestTcpd = [...tcpdProfiles].sort((a, b) => b.election_year - a.election_year)[0] || null;
  const activeMinister = linkedMinisters.find((m) => !m.term_end) || linkedMinisters[0] || null;
  const seatIdx = availableSeatKeys.indexOf(seat.ac_key);
  const prevSeatKey = seatIdx > 0 ? availableSeatKeys[seatIdx - 1] : null;
  const nextSeatKey = seatIdx >= 0 && seatIdx < availableSeatKeys.length - 1 ? availableSeatKeys[seatIdx + 1] : null;
  const generalHistory = history.filter((h) => h.election_type === 'General');
  const eraYears = [...new Set(generalHistory.map((h) => h.election_year))].sort((a, b) => a - b);

  return (
    <aside
      aria-label={`Details for ${seat.ac_name}`}
      className="fixed inset-x-0 top-[max(4.5rem,12dvh)] bottom-0 z-[1100] flex w-full flex-col overflow-hidden rounded-t-xl border-t border-[#D6D3CB] bg-[#FAF9F6] pb-[env(safe-area-inset-bottom)] shadow-2xl sm:inset-y-14 sm:left-auto sm:right-0 sm:w-[460px] sm:rounded-none sm:border-l sm:border-t-0"
    >
      <div className="mx-auto mt-2 mb-1 h-1 w-10 shrink-0 rounded-full bg-[#C9C3B8] sm:hidden" aria-hidden="true" />
      {/* Header */}
      <div className="shrink-0 border-b border-[#D6D3CB] bg-[#F4F1E9] px-4 pt-2 pb-0 sm:pt-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="tabular rounded border border-[#D6D3CB] bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#171916]">
                AC {seat.ac_no} · {seat.delimitation_era}
              </span>
              {seat.reservation_status && seat.reservation_status !== 'GEN' && (
                <span className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                  {seat.reservation_status}
                </span>
              )}
              {(() => {
                const st = strongholds?.seats.find((x) => x.ac_key === seat.ac_key);
                if (!st) return null;
                if (st.flips === 0) {
                  return (
                    <span className="rounded bg-teal-50 border border-teal-200 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800">
                      Fortress · 0 flips (09–24)
                    </span>
                  );
                }
                if (st.flips === 3) {
                  return (
                    <span className="rounded bg-rose-50 border border-rose-200 px-1.5 py-0.5 text-[10px] font-semibold text-rose-800">
                      Battleground · 3 flips (09–24)
                    </span>
                  );
                }
                return (
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                    {st.flips} flip{st.flips > 1 ? 's' : ''} (09–24)
                  </span>
                );
              })()}
              <span className="text-[11px] text-[#52504A]">{seat.election_year}</span>
            </div>
            <div className="mt-2 text-[9px] font-bold uppercase tracking-[0.18em] text-[#A84632]">Constituency profile</div>
            <h2 className="mt-0.5 font-serif text-[22px] font-semibold leading-tight tracking-[-0.02em] text-[#171916]">{seat.ac_name}</h2>
            <p className="text-[12px] text-[#52504A]">
              {seat.district || 'District Not available'} · {seat.region || 'Region Not available'}
            </p>
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            {onSelectSeatKey && (
              <>
                <button
                  onClick={() => prevSeatKey && onSelectSeatKey(prevSeatKey)}
                  disabled={!prevSeatKey}
                  aria-label="Previous constituency"
                  title="Previous constituency"
                  className="rounded p-1 text-[#52504A] hover:bg-white disabled:opacity-30"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={() => nextSeatKey && onSelectSeatKey(nextSeatKey)}
                  disabled={!nextSeatKey}
                  aria-label="Next constituency"
                  title="Next constituency"
                  className="rounded p-1 text-[#52504A] hover:bg-white disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
            <button
              onClick={onClose}
              aria-label="Close constituency drawer"
              className="rounded-md p-1.5 text-[#52504A] hover:bg-white hover:text-[#171916]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {seat.ac_key === '1978-2004_148' && (
          <div className="mt-2 rounded-md border border-[#D8B4A8] bg-[#F7EEEA] p-2.5 text-[11px] leading-relaxed text-[#6E2318]">
            <div className="flex items-center gap-1.5 font-bold"><AlertTriangle className="h-3.5 w-3.5 shrink-0" /> Historical boundary registration unresolved</div>
            <p className="mt-1">Amgaon’s TCPD pre-2008 polygon overlaps Gondia by 59.27%, but only 76.91% of the polygon is covered by 2011 district boundaries; its centroid falls outside every district polygon. This is not a verified Gondia district assignment.</p>
            <a className="mt-1 inline-flex items-center gap-1 font-semibold underline underline-offset-2" href="https://github.com/mivishvajeet/SattaGraph/blob/main/docs/HISTORICAL_GEOGRAPHY_INTEGRITY.md" target="_blank" rel="noreferrer">Read the geometry case audit <ExternalLink className="h-3 w-3" /></a>
          </div>
        )}
        {seat.ac_key === '1978-2004_278' && (
          <div className="mt-2 rounded-md border border-[#D8B4A8] bg-[#F7EEEA] p-2.5 text-[11px] leading-relaxed text-[#6E2318]">
            <div className="flex items-center gap-1.5 font-bold"><AlertTriangle className="h-3.5 w-3.5 shrink-0" /> Historical boundary registration unresolved</div>
            <p className="mt-1">Ichalkaranji’s TCPD pre-2008 polygon intersects the 2011 Kolhapur district polygon by only 3.24%; total district coverage is also 3.24%, and its centroid falls outside every district polygon. Do not interpret the town name or this small overlap as a verified Kolhapur assignment.</p>
            <a className="mt-1 inline-flex items-center gap-1 font-semibold underline underline-offset-2" href="https://github.com/mivishvajeet/SattaGraph/blob/main/docs/HISTORICAL_GEOGRAPHY_INTEGRITY.md" target="_blank" rel="noreferrer">Read the geometry case audit <ExternalLink className="h-3 w-3" /></a>
          </div>
        )}

        {/* Era Election-Year Switcher */}
        {onSelectYear && eraYears.length > 1 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {eraYears.map((yr) => (
              <button
                key={yr}
                onClick={() => onSelectYear(yr)}
                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold tabular transition-colors ${
                  seat.election_year === yr
                    ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]'
                    : 'border-[#D6D3CB] bg-white text-[#52504A] hover:border-[#171916]'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>
        )}

        {/* Sub-tabs */}
        <div role="tablist" aria-label="Constituency research sections" className="mt-3 flex gap-1 overflow-x-auto border-b border-[#D6D3CB] -mb-px">
          {[
            ['history', 'History'],
            ['profile', 'MLA / Min'],
            ['drivers', 'Drivers'],
            ['sources', 'Sources'],
          ].map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={subTab === id}
              onClick={() => setSubTab(id as typeof subTab)}
              className={`whitespace-nowrap border-b-2 px-3 pb-2.5 text-[12px] font-semibold transition-colors ${
                subTab === id
                  ? 'border-[#171916] text-[#171916]'
                  : 'border-transparent text-[#52504A] hover:text-[#171916]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Body */}
      <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-4">
        {subTab === 'history' && (
          <>
            {/* Winner Card */}
            <section className="overflow-hidden rounded-lg border border-[#D6D3CB] bg-white">
              <div className="h-1" style={{ backgroundColor: pColor }} />
              <div className="p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#77736B]">Election result · {seat.election_year}</span>
                  <span
                    className="inline-flex items-center gap-1.5 rounded-sm px-2 py-1 text-[10px] font-bold text-white"
                    style={{ backgroundColor: pColor }}
                  >
                    <span>{partyGlyph(seat.winner_party, partyMap)}</span>
                    {seat.winner_party}
                  </span>
                </div>
                <div className="mt-2 font-serif text-[21px] font-semibold leading-tight tracking-[-0.02em] text-[#171916]">{seat.winner_name}</div>
                {seat.contest_status === 'Unopposed' ? (
                  <div className="mt-3 rounded-md border border-[#D8C9A5] bg-[#F7F2E7] p-2.5 text-[11px] text-[#5B4825]">
                    <div className="font-bold uppercase tracking-[0.12em]">Elected unopposed</div>
                    <div className="mt-1">No poll was held; vote totals, margin and turnout are not applicable.</div>
                    {seat.contest_status_source_url && (
                      <a className="mt-1.5 inline-block underline underline-offset-2" href={seat.contest_status_source_url} target="_blank" rel="noreferrer">Verification source</a>
                    )}
                  </div>
                ) : (
                <>
                <div className="mt-2.5 grid grid-cols-2 gap-3 border-t border-[#E8E5DE] pt-2.5">
                  <div>
                    <div className="text-[9px] font-semibold uppercase tracking-wider text-[#77736B]">Votes secured</div>
                    <div className="mt-0.5 text-[17px] font-semibold tabular text-[#171916]">{fmtNum(seat.winner_votes)}</div>
                  </div>
                  <div>
                    <div className="text-[9px] font-semibold uppercase tracking-wider text-[#77736B]">Vote share</div>
                    <div className="mt-0.5 text-[17px] font-semibold tabular text-[#171916]">{fmtPct(seat.winner_vote_pct)}</div>
                  </div>
                </div>
                {seat.runnerup_name && (
                  <div className="mt-3 flex items-start justify-between gap-3 border-t border-dashed border-[#D6D3CB] pt-2.5 text-[11px]">
                    <div className="min-w-0">
                      <div className="text-[9px] font-semibold uppercase tracking-wider text-[#77736B]">Runner-up</div>
                      <div className="mt-0.5 truncate font-semibold text-[#171916]">{seat.runnerup_name}</div>
                      <div className="text-[#77736B]">{seat.runnerup_party}</div>
                    </div>
                    <div className="shrink-0 pt-3 text-right font-semibold tabular text-[#52504A]">{fmtNum(seat.runnerup_votes)} votes</div>
                  </div>
                )}
                </>
                )}
              </div>
            </section>

            {/* Key Stats Grid */}
            {seat.contest_status !== 'Unopposed' && <div className="grid grid-cols-2 gap-2.5">
              <Stat label="Margin" value={seat.margin_pct != null ? `${fmtPct(seat.margin_pct)} (${fmtNum(seat.margin_votes)})` : 'Not available'} />
              <Stat label="Turnout" value={fmtPct(seat.turnout_pct)} />
              <Stat label="Female Turnout" value={fmtPct(seat.female_turnout_pct)} hint="Seat-level ECI PDF not bundled" />
              <Stat label="Effective Parties (ENP)" value={seat.enp != null ? seat.enp.toFixed(2) : 'Not available'} />
            </div>}

            {seat.contest_status !== 'Unopposed' && seat.spoiler_gap_flag === 1 && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[12px] text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                <div>
                  <strong>Spoiler-gap flagged:</strong> 3rd-place votes ({fmtNum(seat.third_votes)}) exceeded the victory margin ({fmtNum(seat.margin_votes)}).
                </div>
              </div>
            )}

            {/* Era Timeline */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-[12px] font-semibold uppercase tracking-wide text-[#52504A]">
                  {seat.delimitation_era === '2009+' ? 'Post-2008 Seat Timeline (2009–2026)' : 'Pre-2008 Seat Timeline (1978–2004)'}
                </h3>
                <SourceTag label="ECI / TCPD" url={seat.source_url} kind="official" />
              </div>
              <div className="rounded-md border border-[#D6D3CB] bg-[#FAF9F6] px-2.5 py-1.5 text-[11px] text-[#52504A] mb-2">
                Hard boundary break at <strong>2009</strong> (Delimitation Order 2008). Keyed strictly on <code>({seat.delimitation_era}, AC {seat.ac_no})</code>.
              </div>
              {history.length === 0 ? (
                <div className="text-[12px] text-[#52504A] py-2">
                  Seat-level timeline unavailable for early pre-1978 eras (1962–1972).
                </div>
              ) : (
                <div className="space-y-1.5">
                  {generalHistory.length > 1 && (
                    <div className="rounded border border-[#D6D3CB] bg-white px-2.5 py-2 mb-2">
                      <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[#52504A] mb-1">
                        Party Transition Strip ({seat.delimitation_era})
                      </div>
                      <div className="flex flex-wrap items-center gap-1 text-[10px]">
                        {generalHistory.map((h, i) => {
                          const flipped = i > 0 && generalHistory[i - 1].winner_party !== h.winner_party;
                          return (
                            <React.Fragment key={h.election_year}>
                              {i > 0 && (
                                <span className={flipped ? 'font-bold text-[#A94332]' : 'text-[#A8A29E]'}>
                                  {flipped ? '→*' : '→'}
                                </span>
                              )}
                              <button
                                onClick={() => onSelectYear?.(h.election_year)}
                                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-white font-semibold tabular hover:opacity-90"
                                style={{ backgroundColor: partyColor(h.winner_party, partyMap) }}
                                title={`${h.election_year}: ${h.winner_name} (${fmtPct(h.winner_vote_pct)})`}
                              >
                                {String(h.election_year).slice(2)} {h.winner_party}
                              </button>
                            </React.Fragment>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  {[...history].reverse().map((h, i) => (
                    <div
                      key={`${h.election_year}-${h.election_type}-${i}`}
                      onClick={() => h.election_type === 'General' && onSelectYear?.(h.election_year)}
                      className={`flex items-center justify-between rounded-md border px-2.5 py-2 text-[12px] ${
                        h.election_year === seat.election_year && h.election_type === seat.election_type
                          ? 'border-[#171916] bg-white'
                          : 'border-[#E2DFD7] bg-white/70'
                      } ${h.election_type === 'General' && onSelectYear ? 'cursor-pointer hover:border-[#171916]' : ''}`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-1.5">
                          <span className="tabular font-semibold text-[#171916]">{h.election_year}</span>
                          {h.election_type === 'By-election' && (
                            <span className="rounded bg-indigo-50 border border-indigo-200 px-1 py-0.2 text-[9px] font-semibold uppercase text-indigo-700">
                              By-poll
                            </span>
                          )}
                          <span
                            className="inline-block h-2 w-2 rounded-full"
                            style={{ backgroundColor: partyColor(h.winner_party, partyMap) }}
                          />
                          <span className="font-medium text-[#171916]">{h.winner_party}</span>
                        </div>
                        <div className="truncate text-[11px] text-[#52504A]">{h.winner_name}</div>
                      </div>
                      <div className="text-right tabular shrink-0">
                        <div className="font-medium text-[#171916]">{fmtPct(h.winner_vote_pct)}</div>
                        <div className="text-[10px] text-[#52504A]">M: {fmtPct(h.margin_pct)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {subTab === 'profile' && (
          <div className="space-y-3">
            {activeMinister && (
              <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-900">
                    <Award className="h-3.5 w-3.5" /> {activeMinister.minister_rank}
                    {activeMinister.term_end ? ` (Ended ${activeMinister.term_end})` : ' (Active)'}
                  </span>
                  <span className="tabular rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-900">
                    Weight {activeMinister.portfolio_weight}
                  </span>
                </div>
                <div className="text-[14px] font-bold text-[#171916]">{activeMinister.minister_name}</div>
                <p className="text-[12px] text-[#52504A]">{activeMinister.portfolios_held}</p>
                {activeMinister.change_note && (
                  <p className="text-[11px] text-indigo-800">{activeMinister.change_note}</p>
                )}
                <div className="pt-1">
                  <SourceTag label={activeMinister.source_name} url={activeMinister.source_url} kind="news" />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <Stat label="Education (TCPD/MyNeta)" value={treeNode?.education || latestTcpd?.education || 'Not available'} />
              <Stat
                label="Caste / Sub-caste (sourced)"
                value={
                  treeNode?.sub_caste && treeNode.sub_caste !== 'Not available'
                    ? `${treeNode.caste_group} · ${treeNode.sub_caste}`
                    : 'Not available'
                }
                hint="Never inferred from surname or region"
              />
              <Stat label="Prior Terms (TCPD 2019)" value={latestTcpd?.no_terms != null ? String(latestTcpd.no_terms) : 'Not available'} />
              <Stat
                label="Turncoat Flag (TCPD)"
                value={latestTcpd?.turncoat_flag != null ? (latestTcpd.turncoat_flag ? 'Yes (switched)' : 'No') : 'Not available'}
              />
              <Stat
                label="Last Won From (TCPD)"
                value={latestTcpd?.last_constituency_won || 'Not available'}
                hint={latestTcpd?.age ? `Age ${latestTcpd.age} · ${latestTcpd.sex || ''}` : 'Historical seat tracking'}
              />
              <Stat
                label="Declared Assets (ADR/MyNeta)"
                value={
                  latestTcpd?.declared_assets_inr != null
                    ? `₹${(latestTcpd.declared_assets_inr / 1e7).toFixed(2)} Cr`
                    : 'Not available'
                }
                hint={latestTcpd ? `Self-declared (${latestTcpd.election_year})` : 'Not matched'}
              />
              <Stat
                label="Pending Criminal Cases"
                value={
                  latestTcpd?.criminal_cases_count != null
                    ? String(latestTcpd.criminal_cases_count)
                    : 'Not available'
                }
                hint="Self-declared pending ≠ guilt"
              />
            </div>

            {treeNode && (
              <div className="rounded-lg border border-[#D6D3CB] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[12px] font-semibold text-[#171916]">Mini Political Tree</h3>
                  <button
                    onClick={() => onJumpToTree(treeNode.id)}
                    className="inline-flex items-center gap-0.5 text-[11px] font-medium text-teal-700 hover:underline"
                  >
                    Open full tree <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="text-[11px] text-[#52504A]">
                  <strong>Trajectory:</strong> {treeNode.trajectory || 'Not available'}
                </div>
                {miniEdges.length > 0 && (
                  <ul className="space-y-1 text-[11px]">
                    {miniEdges.map((e, idx) => (
                      <li key={idx} className="flex items-center justify-between rounded bg-[#FAF9F6] px-2 py-1">
                        <span className="text-[#171916]">{e.label}</span>
                        <span className="text-[10px] uppercase text-slate-500">{e.edge_type.replace('_', ' ')}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-[#52504A]">Affidavit linkage: Prakash et al. (2019)</span>
              <SourceTag label="ADR / MyNeta" url="https://www.myneta.info/" kind="affidavit" />
            </div>
          </div>
        )}

        {subTab === 'drivers' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <Stat label="Reservation Status" value={seat.reservation_status || 'GEN'} />
              <Stat label="Urban / Rural Tier" value={seat.urban_rural_tier || 'Not available'} />
              <Stat label="Male Electors (2024)" value={fmtNum(seat.male_electors_2024)} />
              <Stat label="Female Electors (2024)" value={fmtNum(seat.female_electors_2024)} />
              <Stat label="Third Gender (2024)" value={fmtNum(seat.third_gender_electors_2024)} />
              <Stat label="Total Valid Votes" value={fmtNum(seat.total_valid_votes)} />
            </div>

            {/* Official Census 2011 District Profile */}
            {(() => {
              const dm = districtDemos.find((d) => d.district === seat.district);
              const pcaDist = censusPca?.districts.find((d) => d.district === seat.district);
              const gm = fadnavis3Full?.guardian_ministers.find((g) => g.district === seat.district);
              const hub = fadnavis3Full?.ministers_by_district.find((m) => m.district === seat.district);
              return (
                <>
                  {dm && (
                    <div className="rounded-lg border border-[#D6D3CB] bg-[#FAF9F6] p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <h3 className="text-[12px] font-semibold text-[#171916]">Census 2011 — {dm.district}</h3>
                        <SourceTag label="Census 2011" url={dm.source_url} kind="official" />
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[12px] tabular">
                        <div><span className="text-[10px] uppercase text-[#52504A] block">Population</span><strong>{dm.population_2011?.toLocaleString('en-IN') ?? 'N/A'}</strong></div>
                        <div><span className="text-[10px] uppercase text-[#52504A] block">Literacy</span><strong>{dm.literacy_pct ?? 'N/A'}%</strong></div>
                        <div><span className="text-[10px] uppercase text-[#52504A] block">Urban Share</span><strong>{dm.urban_pct ?? 'N/A'}%</strong></div>
                        <div><span className="text-[10px] uppercase text-[#52504A] block">Sex Ratio</span><strong>{dm.sex_ratio ?? 'N/A'} / 1,000</strong></div>
                        <div><span className="text-[10px] uppercase text-[#52504A] block">Density</span><strong>{dm.density_per_km2 ?? 'N/A'} /km²</strong></div>
                        <div><span className="text-[10px] uppercase text-[#52504A] block">Tehsils</span><strong>{dm.tehsils ?? 'N/A'}</strong></div>
                      </div>
                    </div>
                  )}
                  {pcaDist && (
                    <div className="rounded-lg border border-[#D6D3CB] bg-white p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <h3 className="text-[12px] font-semibold text-[#171916]">Census 2011 PCA — {pcaDist.district}</h3>
                        <SourceTag label="District-level only" url={censusPca?.source_url} kind="official" />
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 text-[11px] tabular">
                        <div className="rounded bg-[#FAF9F6] p-1.5"><span className="text-[9px] uppercase text-[#52504A] block">SC</span><strong>{pcaDist.sc_pct ?? '—'}%</strong></div>
                        <div className="rounded bg-[#FAF9F6] p-1.5"><span className="text-[9px] uppercase text-[#52504A] block">ST</span><strong>{pcaDist.st_pct ?? '—'}%</strong></div>
                        <div className="rounded bg-[#FAF9F6] p-1.5"><span className="text-[9px] uppercase text-[#52504A] block">Buddhist</span><strong>{pcaDist.buddhist_pct ?? '—'}%</strong></div>
                        <div className="rounded bg-[#FAF9F6] p-1.5"><span className="text-[9px] uppercase text-[#52504A] block">Hindu</span><strong>{pcaDist.hindu_pct ?? '—'}%</strong></div>
                        <div className="rounded bg-[#FAF9F6] p-1.5"><span className="text-[9px] uppercase text-[#52504A] block">Muslim</span><strong>{pcaDist.muslim_pct ?? '—'}%</strong></div>
                        <div className="rounded bg-[#FAF9F6] p-1.5"><span className="text-[9px] uppercase text-[#52504A] block">Jain/Chr</span><strong>{((pcaDist.jain_pct ?? 0) + (pcaDist.christian_pct ?? 0)).toFixed(1)}%</strong></div>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 text-[11px] tabular border-t border-[#F1EFEA] pt-2">
                        <div><span className="text-[10px] text-[#52504A]">Cultivators:</span> <strong>{pcaDist.cultivator_pct_workers ?? '—'}%</strong></div>
                        <div><span className="text-[10px] text-[#52504A]">Agri Labour:</span> <strong>{pcaDist.agri_labour_pct_workers ?? '—'}%</strong></div>
                        <div><span className="text-[10px] text-[#52504A]">LPG/PNG HH:</span> <strong>{pcaDist.lpg_png_hh_pct ?? '—'}%</strong></div>
                        <div><span className="text-[10px] text-[#52504A]">Electricity HH:</span> <strong>{pcaDist.electricity_hh_pct ?? '—'}%</strong></div>
                        <div><span className="text-[10px] text-[#52504A]">Sanitation HH:</span> <strong>{pcaDist.latrine_hh_pct ?? '—'}%</strong></div>
                        <div><span className="text-[10px] text-[#52504A]">Internet HH:</span> <strong>{pcaDist.internet_hh_pct ?? '—'}%</strong></div>
                      </div>
                    </div>
                  )}
                  {(gm || hub) && (
                    <div className="rounded-lg border border-indigo-200 bg-indigo-50/40 p-3 space-y-1 text-[12px]">
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-indigo-900">District Ministerial Presence (2024–2026)</div>
                      <div><strong>Guardian Minister:</strong> {gm ? `${gm.minister} (${gm.party || ''})` : 'Not listed'}</div>
                      <div><strong>Home Ministers:</strong> {hub ? (hub.count > 0 ? `${hub.count} (${hub.ministers.join(', ')})` : '0 — Zero-Minister District') : 'Not listed'}</div>
                    </div>
                  )}
                </>
              );
            })()}

            <div className="rounded-lg border border-[#D6D3CB] bg-[#FAF9F6] p-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[12px] font-semibold text-[#171916]">District Sugar Belt (mahasugar.in)</h3>
                <SourceTag label="District-level only" url="https://mahasugar.in/sugar-factories.php" kind="official" />
              </div>
              {(() => {
                const sg = sugarBundle?.by_district.find((d) => d.district === seat.district);
                return sg ? (
                  <div className="grid grid-cols-2 gap-2 text-[12px] tabular">
                    <div>
                      <span className="text-[10px] uppercase text-[#52504A] block">Registered Mills</span>
                      <strong className="text-[16px] text-[#171916]">{sg.factories}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-[#52504A] block">Total Capacity (TCD)</span>
                      <strong className="text-[16px] text-[#171916]">{sg.total_tcd.toLocaleString('en-IN')}</strong>
                    </div>
                  </div>
                ) : (
                  <p className="text-[12px] text-[#52504A]">0 registered cooperative sugar factories listed in {seat.district || 'this district'}.</p>
                );
              })()}
            </div>

            <div className="rounded-lg border border-[#D6D3CB] p-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[12px] font-semibold text-[#171916]">Region-Level Context ({seat.region})</h3>
                <SourceTag label="Region-level only" kind="derived" />
              </div>
              <p className="text-[12px] text-[#52504A]">
                {regionDriver?.key_catalyst_note || 'No region-level driver record loaded.'}
              </p>
              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1.5">
                Sugar factory counts are shown at their true <strong>district</strong> level (never copied down to individual seats).
              </p>
            </div>
          </div>
        )}

        {subTab === 'sources' && (
          <div className="space-y-3">
            <div className="rounded-md border border-[#D6D3CB] bg-white p-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#52504A]">Primary Record Provenance</span>
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                  seat.verification_status === 'Verified'
                    ? 'bg-[#496B58]/15 text-[#283E32]'
                    : 'bg-amber-100 text-amber-900'
                }`}>
                  {seat.verification_status || 'Unverified'}
                </span>
              </div>
              <div className="text-[12px] font-medium text-[#171916]">{seat.source_name}</div>
              <a
                href={seat.source_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#496B58] hover:underline"
              >
                Verify upstream source <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <div className="rounded-md border border-[#D6D3CB] bg-white p-3 space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#52504A]">
                Field Completeness &amp; Verification States
              </h3>
              <ul className="divide-y divide-[#EFECE4] text-[11.5px]">
                {[
                  ['Official Election Result', seat.winner_votes != null ? 'Complete' : 'Incomplete'],
                  ['Turnout & ENP', seat.turnout_pct != null && seat.enp != null ? 'Complete' : 'Incomplete'],
                  ['Female Turnout %', seat.female_turnout_pct != null ? 'Complete' : 'Unavailable'],
                  ['ADR / MyNeta Affidavit', latestTcpd?.declared_assets_inr != null ? 'Complete' : 'Unavailable'],
                  ['Criminal Convictions', 'Unavailable'],
                  ['District Census 2011 PCA', seat.district && censusPca?.districts.some((d) => d.district === seat.district) ? 'District-level' : 'Unavailable'],
                  ['Pre-2008 Geo Offset', seat.delimitation_era === '1978-2004' ? 'Offset noted' : 'N/A (2009+)'],
                  ['AC-level SHRUG v2.2', 'Unavailable'],
                ].map(([field, status]) => {
                  const badge =
                    status === 'Complete'
                      ? 'bg-[#496B58]/15 text-[#283E32]'
                      : status === 'District-level'
                      ? 'bg-slate-100 text-slate-700'
                      : status === 'Offset noted' || status === 'Incomplete'
                      ? 'bg-amber-100 text-amber-900'
                      : status === 'N/A (2009+)'
                      ? 'bg-slate-50 text-slate-400'
                      : 'bg-[#A94332]/10 text-[#6E2318]';
                  return (
                    <li key={field} className="flex items-center justify-between py-1.5">
                      <span className="text-[#171916]">{field}</span>
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${badge}`}>{status}</span>
                    </li>
                  );
                })}
              </ul>
            </div>

            <p className="text-[11px] text-[#52504A] leading-relaxed">
              Pending criminal cases are self-declared affidavit counts and do <strong>not</strong> indicate guilt. Caste is displayed only where a citable public source states it. Pre-2008 and post-2008 constituency keys are never joined on <code>AC_NO</code> alone.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
};

const Stat: React.FC<{ label: string; value: string; hint?: string }> = ({ label, value, hint }) => (
  <div className="min-w-0 rounded-md border border-[#E1DED6] bg-white px-3 py-2.5">
    <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#77736B]">{label}</div>
    <div className="mt-1 break-words text-[14px] font-semibold leading-snug text-[#171916] tabular">{value}</div>
    {hint && <div className="mt-1 text-[10px] leading-snug text-[#89857D]">{hint}</div>}
  </div>
);
