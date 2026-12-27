import React, { useEffect, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { AnalyticsBundle, CoverageBundle, DataGapItem, MetaBundle } from '../types';

interface SourcesModalProps {
  open: boolean;
  onClose: () => void;
  meta: MetaBundle;
  coverage: CoverageBundle | null;
  analytics: AnalyticsBundle | null;
  dataGaps?: DataGapItem[];
}

export const SourcesModal: React.FC<SourcesModalProps> = ({
  open,
  onClose,
  meta,
  coverage,
  analytics,
  dataGaps = [],
}) => {
  const [section, setSection] = useState<'sources' | 'methods' | 'coverage' | 'districts' | 'gaps'>('sources');
  const [shiftAudit, setShiftAudit] = useState<any>(null);

  useEffect(() => {
    if (!open || shiftAudit) return;
    fetch('/data/pre2008_shift_audit.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setShiftAudit(d))
      .catch(() => {});
  }, [open, shiftAudit]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-slate-900/40 p-3 md:p-6 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="sources-modal-title"
    >
      <div
        className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-md border border-[#D6D3CB] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#D6D3CB] px-5 py-3.5">
          <div>
            <h2 id="sources-modal-title" className="text-[16px] font-bold text-[#171916]">
              Sources, Methodology & Data Coverage
            </h2>
            <p className="text-[12px] text-[#52504A] tabular">
              As of {meta.as_of_date} · All missing values explicitly stored as NULL / “Not available”
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close sources dialog"
            className="rounded-md p-1.5 text-[#52504A] hover:bg-slate-100 hover:text-[#171916]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-1 border-b border-[#D6D3CB] bg-[#FAF9F6] px-5 pt-2">
          {[
            ['sources', 'Sources & Licences'],
            ['methods', 'Statistical Methods'],
            ['coverage', 'Coverage Report'],
            ['gaps', 'Data Gaps — Dig With Me'],
            ['districts', 'District→Region Map'],
          ].map(([id, label]) => (
            <button
              key={id}
              onClick={() => setSection(id as typeof section)}
              className={`rounded-t-md border-b-2 px-3 py-2 text-[12px] font-medium transition-colors ${
                section === id
                  ? 'border-[#171916] bg-white text-[#171916]'
                  : 'border-transparent text-[#52504A] hover:text-[#171916]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {section === 'sources' && (
            <div className="space-y-3">
              {meta.sources.map((s) => (
                <div key={s.source_id} className="rounded-lg border border-[#D6D3CB] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-semibold text-[#171916]">{s.source_name}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                        {s.category}
                      </span>
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                        {s.verification_status}
                      </span>
                    </div>
                    <a
                      href={s.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 hover:underline"
                    >
                      Source <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  {s.citation && <p className="mt-1.5 text-[12px] text-[#52504A]">{s.citation}</p>}
                  {s.licence_note && (
                    <p className="mt-1 text-[11px] text-slate-500">
                      <strong>Note / Licence:</strong> {s.licence_note} · Retrieved {s.retrieved_on}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {section === 'methods' && (
            <div className="space-y-4 text-[13px] text-[#171916]">
              <div className="rounded-lg border border-[#D6D3CB] p-3.5">
                <h3 className="font-semibold">Delimitation Era Integrity</h3>
                <p className="mt-1 text-[#52504A]">
                  Constituencies are keyed by <code className="tabular rounded bg-slate-100 px-1 text-[12px]">(Delimitation_Era, AC_NO)</code>, never AC number alone.
                  House size: 264 (1962), 270 (1967, 1972), 288 (1978–2024). Post-2008 boundaries apply to 2009–2024; <strong>no seat-level swing is computed between 2004 and 2009</strong>.
                </p>
              </div>
              <div className="rounded-lg border border-[#D6D3CB] p-3.5">
                <h3 className="font-semibold">Core Formulas</h3>
                <ul className="mt-1.5 space-y-1.5 text-[12px] text-[#52504A]">
                  <li><strong>Effective Number of Parties (ENP):</strong> <code className="tabular">1 / Σ vᵢ²</code> computed across all candidates in each seat and statewide.</li>
                  <li><strong>Spoiler-Gap Flag:</strong> Flagged when 3rd-place candidate votes exceed the winner–runner-up margin.</li>
                  <li><strong>Pedersen Volatility:</strong> <code className="tabular">0.5 × Σ |pₜ − pₜ₋₁|</code> reported both <em>raw</em> (split factions counted separately) and <em>lineage-harmonized</em> (splits folded to parent lineage).</li>
                  <li><strong>Portfolio Weight:</strong> 3 = CM, Home, Finance, Urban Dev, Revenue, Water Resources/Irrigation; 2 = PWD, Industries, Agriculture, Rural Dev, Health, Excise; 1 = all others & MoS. Both <em>max_weight</em> and <em>sum_weight</em> are reported.</li>
                </ul>
              </div>
              {analytics && (
                <div className="rounded-lg border border-[#D6D3CB] p-3.5">
                  <h3 className="font-semibold">Spatial Autocorrelation (Global & Local Moran’s I)</h3>
                  <p className="mt-1 text-[12px] text-[#52504A]">{analytics.spatial.swing_note}</p>
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full text-left text-[12px]">
                      <thead className="border-b border-[#D6D3CB] text-slate-500">
                        <tr>
                          <th className="py-1.5 pr-3">Comparison</th>
                          <th className="py-1.5 pr-3">Global I</th>
                          <th className="py-1.5 pr-3">z-score</th>
                          <th className="py-1.5 pr-3">p (999 perms)</th>
                          <th className="py-1.5 pr-3">FDR&lt;0.05 Seats</th>
                          <th className="py-1.5">Islands</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFECE4] tabular">
                        {analytics.spatial.morans_i.map((m) => (
                          <tr key={`${m.from_year}-${m.to_year}`}>
                            <td className="py-1.5 pr-3 font-medium">{m.from_year}→{m.to_year}</td>
                            <td className="py-1.5 pr-3">{m.global_morans_i.toFixed(4)}</td>
                            <td className="py-1.5 pr-3">{m.z_score.toFixed(3)}</td>
                            <td className="py-1.5 pr-3">{m.p_perm.toFixed(4)}</td>
                            <td className="py-1.5 pr-3">{m.significant_fdr_05}</td>
                            <td className="py-1.5">{m.n_islands}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
              {analytics?.reelection_model?.status === 'computed' && (
                <div className="rounded-lg border border-[#D6D3CB] p-3.5">
                  <h3 className="font-semibold">Incumbent Re-election Model (Associational, Not Causal)</h3>
                  <p className="mt-1 text-[12px] text-[#52504A]">
                    {analytics.reelection_model.model} · Panel: {analytics.reelection_model.panel} · n={analytics.reelection_model.n_total} (test AUC={analytics.reelection_model.test_roc_auc}, Brier={analytics.reelection_model.test_brier_score}).
                  </p>
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full text-left text-[12px]">
                      <thead className="border-b border-[#D6D3CB] text-slate-500">
                        <tr>
                          <th className="py-1 pr-3">Pre-election Feature</th>
                          <th className="py-1 pr-3">Std Coef</th>
                          <th className="py-1 pr-3">OR (per 1 SD)</th>
                          <th className="py-1">Bootstrap 95% CI</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFECE4] tabular">
                        {analytics.reelection_model.coefficients.map((c) => (
                          <tr key={c.feature}>
                            <td className="py-1 pr-3 font-sans font-medium">{c.label}</td>
                            <td className="py-1 pr-3">{c.std_coef.toFixed(3)}</td>
                            <td className="py-1 pr-3">{c.odds_ratio_1sd.toFixed(2)}</td>
                            <td className="py-1">[{c.ci95_low.toFixed(3)}, {c.ci95_high.toFixed(3)}]</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-2 text-[11px] text-amber-800">{analytics.reelection_model.omitted_features_note}</p>
                  {analytics.reelection_model.multi_cycle?.pooled_temporal && (
                    <div className="mt-3 border-t border-[#EFECE4] pt-3">
                      <h4 className="text-[12px] font-semibold text-[#171916]">
                        Pooled Multi-Cycle Temporal Check (1980–2019, excludes 2004→2009)
                      </h4>
                      <p className="mt-0.5 text-[11px] text-[#52504A] tabular">
                        Train: {analytics.reelection_model.multi_cycle.pooled_temporal.train_cycles} (n={analytics.reelection_model.multi_cycle.pooled_temporal.n_train}) · Test: {analytics.reelection_model.multi_cycle.pooled_temporal.test_cycle} (n={analytics.reelection_model.multi_cycle.pooled_temporal.n_test}) · AUC={analytics.reelection_model.multi_cycle.pooled_temporal.test_roc_auc} · Brier={analytics.reelection_model.multi_cycle.pooled_temporal.test_brier_score}.
                      </p>
                      <div className="mt-2 overflow-x-auto">
                        <table className="w-full text-left text-[11.5px]">
                          <thead className="border-b border-[#D6D3CB] text-slate-500">
                            <tr>
                              <th className="py-1 pr-3">Feature</th>
                              <th className="py-1 pr-3">Std Coef</th>
                              <th className="py-1 pr-3">OR (per 1 SD)</th>
                              <th className="py-1">Bootstrap 95% CI</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EFECE4] tabular">
                            {analytics.reelection_model.multi_cycle.pooled_temporal.coefficients.map((c) => (
                              <tr key={c.feature}>
                                <td className="py-1 pr-3 font-sans font-medium">{c.label}</td>
                                <td className="py-1 pr-3">{c.std_coef.toFixed(3)}</td>
                                <td className="py-1 pr-3">{c.odds_ratio_1sd.toFixed(2)}</td>
                                <td className="py-1">[{c.ci95_low.toFixed(3)}, {c.ci95_high.toFixed(3)}]</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}
              <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3 text-[11.5px] text-amber-950">
                <strong>1972 Official ECI Forensic Finding:</strong> ECI’s digitized <code>StatReport_MT_72.pdf</code> records <strong>56 women contestants</strong> (p. 14), yet prints <code>SEX=M</code> on all 270 rows in the Successful Candidates table (hence TCPD’s 0 women). We preserve <code>null</code> in the raw panel while listing <strong>23 verified women winners</strong> extracted directly from pp. 6–12 (see Parties → Women MLAs).
              </div>
              {shiftAudit && (
                <div className="rounded-lg border border-[#D6D3CB] p-3.5 space-y-2">
                  <h3 className="font-semibold">Pre-2008 Boundary Shift &amp; Pre-1978 Open-Data Audit</h3>
                  <p className="text-[12px] text-[#52504A]">{shiftAudit.conclusion}</p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[11.5px]">
                      <thead className="border-b border-[#D6D3CB] text-slate-500">
                        <tr>
                          <th className="py-1 pr-3">Boundary File</th>
                          <th className="py-1 pr-3 text-right">Unique AC</th>
                          <th className="py-1 pr-3 text-right">Invalid</th>
                          <th className="py-1 text-right">IoU vs 2011 Dist</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFECE4] tabular">
                        {shiftAudit.comparison.map((row: any) => (
                          <tr key={row.dataset}>
                            <td className="py-1 pr-3 font-sans font-medium">{row.dataset}</td>
                            <td className="py-1 pr-3 text-right">{row.unique_ac_no}</td>
                            <td className="py-1 pr-3 text-right">{row.invalid_geoms}</td>
                            <td className="py-1 text-right font-semibold">{row.iou_vs_2011_districts.toFixed(5)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-[11px] text-[#52504A]">
                    <strong>Unresolved district overlays after rigid-shift diagnostic:</strong> Amgaon (AC 148 → Gondiya 59.3% → <strong>85.1%</strong>), Ichalkaranji (AC 278 → Kolhapur 3.2% → <strong>67.5%</strong>). Raw source geometry remains unmodified.
                  </p>
                </div>
              )}
            </div>
          )}

          {section === 'coverage' && coverage && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {Object.entries(coverage.table_counts).slice(0, 8).map(([k, v]) => (
                  <div key={k} className="rounded-lg border border-[#D6D3CB] bg-[#FAF9F6] p-2.5">
                    <div className="text-[10px] uppercase tracking-wide text-[#52504A] truncate">{k}</div>
                    <div className="text-[16px] font-bold tabular text-[#171916]">{v.toLocaleString('en-IN')}</div>
                  </div>
                ))}
              </div>
              <div className="overflow-x-auto rounded-lg border border-[#D6D3CB]">
                <table className="w-full text-left text-[12px]">
                  <thead className="bg-[#FAF9F6] border-b border-[#D6D3CB] text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Dataset</th>
                      <th className="px-3 py-2">Period</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE4]">
                    {coverage.items.map((it) => (
                      <tr key={it.dataset}>
                        <td className="px-3 py-2 font-medium text-[#171916] whitespace-nowrap">{it.dataset}</td>
                        <td className="px-3 py-2 tabular text-[#52504A] whitespace-nowrap">{it.period}</td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              it.status.startsWith('Filled')
                                ? 'bg-emerald-50 text-emerald-700'
                                : it.status.startsWith('Partial')
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {it.status}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-[#52504A]">{it.detail}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {section === 'gaps' && (
            <div className="space-y-3">
              <p className="text-[12px] text-[#52504A]">
                These sources from your inventory require manual download, academic registration, PDF parsing, or hit edge firewalls. Drop the downloaded CSV/GeoJSON files into <code className="tabular rounded bg-slate-100 px-1">data/raw/</code> and re-run the pipeline.
              </p>
              <div className="space-y-2.5">
                {dataGaps.map((g, i) => (
                  <div key={i} className="rounded-lg border border-amber-200 bg-amber-50/40 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[#171916]">{g.layer}</span>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                          {g.status}
                        </span>
                        <a href={g.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 hover:underline">
                          Portal <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                    <p className="mt-1 text-[11px] text-[#52504A]"><strong>Why not auto-fetched:</strong> {g.reason}</p>
                    <p className="mt-0.5 text-[11px] text-[#171916]"><strong>Unlocks:</strong> {g.what_it_unlocks}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === 'districts' && (
            <div className="space-y-2">
              <p className="text-[12px] text-[#52504A]">
                Published district-to-region mapping (35 Census 2011 / DataMeet districts; Palghar carved out of Thane in Aug 2014). Includes old/new names and Marathi spellings.
              </p>
              <div className="overflow-x-auto rounded-lg border border-[#D6D3CB]">
                <table className="w-full text-left text-[12px]">
                  <thead className="bg-[#FAF9F6] border-b border-[#D6D3CB] text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Region</th>
                      <th className="px-3 py-2">District</th>
                      <th className="px-3 py-2">Former / Alt Name</th>
                      <th className="px-3 py-2">Marathi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE4]">
                    {meta.districts.map((d) => (
                      <tr key={d.raw_key}>
                        <td className="px-3 py-1.5 font-medium text-[#171916]">{d.region}</td>
                        <td className="px-3 py-1.5">{d.district}</td>
                        <td className="px-3 py-1.5 text-[#52504A]">{d.old_name || '—'}</td>
                        <td className="px-3 py-1.5 text-[#52504A]">{d.marathi || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
