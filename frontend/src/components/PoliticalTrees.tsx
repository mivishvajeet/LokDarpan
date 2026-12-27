import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { ExternalLink } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CabinetsBundle, Fadnavis3FullBundle, MlaCareersBundle, PartyInfo, TreeEdge, TreeNode, TreesBundle } from '../types';
import { partyColor } from '../lib/constants';
import { SourceTag } from './SourceTag';
import { InteractiveChartTooltip } from './InteractiveChartTooltip';

interface PoliticalTreesProps {
  bundle: TreesBundle;
  cabinets: CabinetsBundle;
  fadnavis3Full?: Fadnavis3FullBundle | null;
  mlaCareers?: MlaCareersBundle | null;
  partyMap: Map<string, PartyInfo>;
  initialPersonId?: string | null;
}

const EDGE_STYLES: Record<TreeEdge['edge_type'], { stroke: string; dash: string; label: string }> = {
  mentorship: { stroke: '#0F766E', dash: '', label: 'Mentorship (solid)' },
  family: { stroke: '#4338CA', dash: '6,3', label: 'Family / Kinship (dashed)' },
  party_migration: { stroke: '#C2410C', dash: '2,3', label: 'Party Migration / Split (dotted)' },
};

export const PoliticalTrees: React.FC<PoliticalTreesProps> = ({
  bundle,
  cabinets,
  fadnavis3Full = null,
  mlaCareers = null,
  partyMap,
  initialPersonId,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [treeFilter, setTreeFilter] = useState<string>('ALL');
  const [selectedNode, setSelectedNode] = useState<TreeNode | null>(() => {
    if (initialPersonId) return bundle.nodes.find((n) => n.id === initialPersonId) || null;
    // Default to highest-degree leader so the dossier panel is immediately informative
    return [...bundle.nodes].sort((a, b) => b.degree - a.degree)[0] || null;
  });
  const [selectedEdge, setSelectedEdge] = useState<TreeEdge | null>(null);
  const [selectedCareerYear, setSelectedCareerYear] = useState<number | null>(null);
  const [histCabinets, setHistCabinets] = useState<any>(null);
  const [histIdx, setHistIdx] = useState<number>(0);
  const [histQuery, setHistQuery] = useState('');

  useEffect(() => {
    fetch('/data/cabinets_historical_1960_2013.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setHistCabinets(d))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (initialPersonId) {
      const n = bundle.nodes.find((x) => x.id === initialPersonId);
      if (n) {
        setSelectedNode(n);
        if (n.tree_id) setTreeFilter('ALL');
      }
    }
  }, [initialPersonId, bundle.nodes]);

  const treeIds = useMemo(() => {
    const s = new Set<string>();
    bundle.nodes.forEach((n) => {
      if (n.tree_id) s.add(n.tree_id);
    });
    return ['ALL', ...Array.from(s).sort()];
  }, [bundle.nodes]);

  const { nodes, edges } = useMemo(() => {
    if (treeFilter === 'ALL') return { nodes: bundle.nodes, edges: bundle.edges };
    const ns = bundle.nodes.filter((n) => n.tree_id === treeFilter);
    const idSet = new Set(ns.map((n) => n.id));
    const es = bundle.edges.filter((e) => idSet.has(e.source) && idSet.has(e.target));
    return { nodes: ns, edges: es };
  }, [bundle, treeFilter]);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const width = 920;
    const height = 520;
    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const defs = svg.append('defs');
    (Object.keys(EDGE_STYLES) as TreeEdge['edge_type'][]).forEach((t) => {
      defs
        .append('marker')
        .attr('id', `arrow-${t}`)
        .attr('viewBox', '0 -4 8 8')
        .attr('refX', 18)
        .attr('refY', 0)
        .attr('markerWidth', 6)
        .attr('markerHeight', 6)
        .attr('orient', 'auto')
        .append('path')
        .attr('d', 'M0,-4L8,0L0,4')
        .attr('fill', EDGE_STYLES[t].stroke);
    });

    const g = svg.append('g');
    const zoom = d3.zoom<SVGSVGElement, unknown>().scaleExtent([0.4, 3]).on('zoom', (ev) => {
      g.attr('transform', ev.transform);
    });
    svg.call(zoom as any);

    const simNodes = nodes.map((n) => ({ ...n })) as (TreeNode & d3.SimulationNodeDatum)[];
    const nodeById = new Map(simNodes.map((n) => [n.id, n]));
    const simLinks = edges
      .filter((e) => nodeById.has(e.source) && nodeById.has(e.target))
      .map((e) => ({ ...e })) as any[];

    const sim = d3
      .forceSimulation(simNodes)
      .force('link', d3.forceLink(simLinks).id((d: any) => d.id).distance(treeFilter === 'ALL' ? 88 : 118))
      .force('charge', d3.forceManyBody().strength(treeFilter === 'ALL' ? -380 : -480))
      .force('x', d3.forceX(width / 2).strength(0.06))
      .force('y', d3.forceY(height / 2).strength(0.09))
      .force('collision', d3.forceCollide(treeFilter === 'ALL' ? 36 : 46).iterations(3));

    const fitToBox = () => {
      if (simNodes.length === 0) return;
      const xs = simNodes.map((n) => n.x ?? width / 2);
      const ys = simNodes.map((n) => n.y ?? height / 2);
      const minX = Math.min(...xs) - 95;
      const maxX = Math.max(...xs) + 125;
      const minY = Math.min(...ys) - 42;
      const maxY = Math.max(...ys) + 42;
      const bw = Math.max(100, maxX - minX);
      const bh = Math.max(100, maxY - minY);
      const scale = Math.min(1.15, Math.min(width / bw, height / bh) * 0.95);
      const tx = width / 2 - ((minX + maxX) / 2) * scale;
      const ty = height / 2 - ((minY + maxY) / 2) * scale;
      svg.call(zoom.transform as any, d3.zoomIdentity.translate(tx, ty).scale(scale));
    };

    const link = g
      .append('g')
      .selectAll('line')
      .data(simLinks)
      .join('line')
      .attr('stroke', (d: any) => EDGE_STYLES[d.edge_type as TreeEdge['edge_type']].stroke)
      .attr('stroke-width', 1.8)
      .attr('stroke-dasharray', (d: any) => EDGE_STYLES[d.edge_type as TreeEdge['edge_type']].dash)
      .attr('marker-end', (d: any) => `url(#arrow-${d.edge_type})`)
      .attr('stroke-opacity', 0.8)
      .style('cursor', 'pointer')
      .on('click', (_ev, d: any) => {
        setSelectedEdge({
          source: d.source.id,
          target: d.target.id,
          edge_type: d.edge_type,
          label: d.label,
          year: d.year,
          source_name: d.source_name,
          source_url: d.source_url,
          verification_status: d.verification_status,
        });
      });

    const node = g
      .append('g')
      .selectAll('g')
      .data(simNodes)
      .join('g')
      .style('cursor', 'pointer')
      .on('click', (_ev, d) => {
        setSelectedNode(d);
        setSelectedEdge(null);
      })
      .call(
        d3
          .drag<SVGGElement, any>()
          .on('start', (ev, d) => {
            if (!ev.active) sim.alphaTarget(0.3).restart();
            d.fx = d.x;
            d.fy = d.y;
          })
          .on('drag', (ev, d) => {
            d.fx = ev.x;
            d.fy = ev.y;
          })
          .on('end', (ev, d) => {
            if (!ev.active) sim.alphaTarget(0);
            d.fx = null;
            d.fy = null;
          }) as any
      );

    node
      .append('circle')
      .attr('r', (d) => (d.id === selectedNode?.id ? 14 : Math.max(8, Math.min(13, 7 + d.degree))))
      .attr('fill', (d) => {
        const traj = d.trajectory || '';
        if (traj.includes('BJP')) return '#D97706';
        if (traj.includes('SS-UBT')) return '#9A3412';
        if (traj.includes('SHS')) return '#B45309';
        if (traj.includes('NCP-SP')) return '#3B82F6';
        if (traj.includes('NCP')) return '#4338CA';
        if (traj.includes('INC')) return '#0F766E';
        return '#52504A';
      })
      .attr('stroke', (d) => (d.id === selectedNode?.id ? '#171916' : '#FFFFFF'))
      .attr('stroke-width', (d) => (d.id === selectedNode?.id ? 3 : 1.8));

    const labels = node
      .append('text')
      .text((d) => d.name)
      .attr('font-size', treeFilter === 'ALL' ? 9.5 : 10.5)
      .attr('font-weight', (d) => (d.id === selectedNode?.id ? 700 : 500))
      .attr('fill', '#171916')
      .attr('stroke', '#FAF9F6')
      .attr('stroke-width', 3.5)
      .attr('paint-order', 'stroke');

    // Run ticks synchronously up front so first paint is already laid out & fitted cleanly!
    sim.stop();
    for (let i = 0; i < 280; i++) sim.tick();

    // Smart label placement: push labels away from nearby nodes + resolve vertical label collisions
    const placeLabels = () => {
      const placed: { x1: number; y1: number; x2: number; y2: number }[] = [];
      const order = [...simNodes].sort((a, b) => (a.y ?? 0) - (b.y ?? 0));
      const labelPos = new Map<string, { dx: number; dy: number; anchor: string }>();

      order.forEach((n) => {
        const nx = n.x ?? width / 2;
        const ny = n.y ?? height / 2;
        const estW = Math.max(48, n.name.length * (treeFilter === 'ALL' ? 5.1 : 5.8));
        const r = n.id === selectedNode?.id ? 14 : Math.max(8, Math.min(13, 7 + n.degree));

        // Candidate positions: right, left, top, bottom
        const cands = [
          { dx: r + 4, dy: 3.5, anchor: 'start', x1: nx + r + 4, x2: nx + r + 4 + estW, y1: ny - 6, y2: ny + 6 },
          { dx: -(r + 4), dy: 3.5, anchor: 'end', x1: nx - r - 4 - estW, x2: nx - r - 4, y1: ny - 6, y2: ny + 6 },
          { dx: 0, dy: -(r + 5), anchor: 'middle', x1: nx - estW / 2, x2: nx + estW / 2, y1: ny - r - 15, y2: ny - r - 3 },
          { dx: 0, dy: r + 12, anchor: 'middle', x1: nx - estW / 2, x2: nx + estW / 2, y1: ny + r + 2, y2: ny + r + 14 },
        ];

        const score = (c: (typeof cands)[0]) => {
          let hits = 0;
          for (const p of placed) {
            if (c.x1 < p.x2 + 2 && c.x2 > p.x1 - 2 && c.y1 < p.y2 + 2 && c.y2 > p.y1 - 2) hits += 10;
          }
          for (const m of simNodes) {
            if (m.id === n.id) continue;
            const mx = m.x ?? 0;
            const my = m.y ?? 0;
            if (mx > c.x1 - 10 && mx < c.x2 + 10 && my > c.y1 - 10 && my < c.y2 + 10) hits += 6;
          }
          return hits;
        };

        let best = cands[0];
        let bestS = score(best);
        for (let i = 1; i < cands.length; i++) {
          const s = score(cands[i]);
          if (s < bestS) {
            best = cands[i];
            bestS = s;
          }
        }
        placed.push({ x1: best.x1, y1: best.y1, x2: best.x2, y2: best.y2 });
        labelPos.set(n.id, { dx: best.dx, dy: best.dy, anchor: best.anchor });
      });

      labels
        .attr('x', (d: any) => labelPos.get(d.id)?.dx ?? 12)
        .attr('y', (d: any) => labelPos.get(d.id)?.dy ?? 3.5)
        .attr('text-anchor', (d: any) => labelPos.get(d.id)?.anchor ?? 'start');
    };

    const renderPositions = () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);
      node.attr('transform', (d: any) => `translate(${d.x},${d.y})`);
    };
    renderPositions();
    placeLabels();
    fitToBox();

    sim.on('tick', renderPositions);

    return () => {
      sim.stop();
    };
  }, [nodes, edges, selectedNode?.id, treeFilter]);

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 space-y-6 bg-white">
      <header className="space-y-5 border-b border-[#E5E5E3] pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#77736A]">Chapter IV · Power Networks</div>
            <h1 className="mt-1 text-[34px] sm:text-[42px] font-bold tracking-[-0.04em] leading-none text-[#171916]">
              Ministers and Political Trees
            </h1>
            <p className="mt-2 max-w-[660px] text-[13.5px] text-[#52504A]">
              Interactive mentorship, family/kinship, and party-migration graphs linked to verified 2025–2026 cabinet changes and historical MLA career trajectories.
            </p>
          </div>
          <SourceTag label="Maharashtra Legislature / ADR / News" url="https://www.mls.org.in/" kind="official" />
        </div>
        <div className="grid grid-cols-3 gap-4 border-t border-[#E5E5E3] pt-4 text-[12px]">
          <div className="border-l-2 border-[#171916] pl-3">
            <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#77736A]">Tracked Leaders</div>
            <div className="mt-0.5 text-[24px] font-bold tabular leading-tight text-[#171916]">{bundle.stats.total_nodes}</div>
            <div className="text-[11px] text-[#52504A]">CMs, deputies &amp; cabinet figures</div>
          </div>
          <div className="border-l-2 border-[#0F766E] pl-3">
            <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#77736A]">Sourced Ties</div>
            <div className="mt-0.5 text-[24px] font-bold tabular leading-tight text-[#171916]">{bundle.stats.total_edges}</div>
            <div className="text-[11px] text-[#52504A]">Mentorship, kinship &amp; party shifts</div>
          </div>
          <div className="border-l-2 border-[#A94332] pl-3">
            <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#77736A]">Cabinet Horizon</div>
            <div className="mt-0.5 text-[24px] font-bold tabular leading-tight text-[#171916]">2025–26</div>
            <div className="text-[11px] text-[#52504A] whitespace-nowrap">Through {cabinets.as_of_date}</div>
          </div>
        </div>
      </header>

      {/* Interactive Graph Card */}
      <section className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="overflow-hidden rounded-md border border-[#D6D3CB] bg-white ">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6D3CB] bg-[#FAF9F6] px-4 py-2.5">
            <div className="flex w-full sm:w-auto flex-nowrap overflow-x-auto sm:flex-wrap gap-1 pb-0.5 sm:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {treeIds.map((tid) => (
                <button
                  key={tid}
                  onClick={() => setTreeFilter(tid)}
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                    treeFilter === tid ? 'bg-[#171916] text-white' : 'bg-white border border-[#D6D3CB] text-[#52504A] hover:text-[#171916]'
                  }`}
                >
                  {tid === 'ALL' ? 'All Networks' : tid.replace(/_/g, ' ')}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-3 text-[11px] text-[#52504A]">
              {(Object.entries(EDGE_STYLES) as [TreeEdge['edge_type'], typeof EDGE_STYLES['mentorship']][]).map(([k, s]) => (
                <span key={k} className="inline-flex items-center gap-1.5">
                  <svg width="22" height="6">
                    <line x1="0" y1="3" x2="22" y2="3" stroke={s.stroke} strokeWidth="2" strokeDasharray={s.dash} />
                  </svg>
                  {s.label}
                </span>
              ))}
            </div>
          </div>
          <svg
            ref={svgRef}
            viewBox="0 0 920 520"
            className="h-[460px] w-full bg-[#FAF9F6]"
            aria-label="Interactive political lineage graph"
          />
          <div className="border-t border-[#D6D3CB] px-4 py-2 text-[11px] text-[#52504A]">
            Drag nodes to rearrange, scroll to zoom, click any node or edge to inspect its source citation.
          </div>
        </div>

        {/* Detail Inspector */}
        <div className="rounded-md border border-[#D6D3CB] bg-white p-4  space-y-3 overflow-y-auto max-h-[540px]">
          {selectedEdge ? (
            <div className="space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Selected Relationship</div>
              <div className="text-[15px] font-bold text-[#171916]">{selectedEdge.label}</div>
              <div className="text-[12px] text-[#52504A]">
                Type: <strong className="capitalize">{selectedEdge.edge_type.replace('_', ' ')}</strong> · Year: <span className="tabular">{selectedEdge.year ?? '—'}</span>
              </div>
              <div className="pt-1">
                <SourceTag label={selectedEdge.source_name} url={selectedEdge.source_url} kind="official" />
              </div>
            </div>
          ) : selectedNode ? (
            <div className="space-y-3">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{selectedNode.tree_id?.replace(/_/g, ' ')}</div>
                <h2 className="text-[17px] font-bold text-[#171916]">{selectedNode.name}</h2>
                <p className="text-[12px] text-[#52504A]">{selectedNode.kinship_tag} · {selectedNode.origin || 'Origin Not available'}</p>
              </div>
              <dl className="grid grid-cols-2 gap-2 text-[12px]">
                <div className="rounded bg-[#FAF9F6] p-2">
                  <dt className="text-[10px] uppercase text-slate-500">Education</dt>
                  <dd className="font-medium text-[#171916]">{selectedNode.education || 'Not available'}</dd>
                </div>
                <div className="rounded bg-[#FAF9F6] p-2">
                  <dt className="text-[10px] uppercase text-slate-500">Sourced Caste</dt>
                  <dd className="font-medium text-[#171916]">
                    {selectedNode.sub_caste && selectedNode.sub_caste !== 'Not available' ? selectedNode.sub_caste : 'Not available'}
                  </dd>
                </div>
                <div className="rounded bg-[#FAF9F6] p-2">
                  <dt className="text-[10px] uppercase text-slate-500">Network Degree</dt>
                  <dd className="font-semibold tabular text-[#171916]">{selectedNode.degree}</dd>
                </div>
                <div className="rounded bg-[#FAF9F6] p-2">
                  <dt className="text-[10px] uppercase text-slate-500">Betweenness</dt>
                  <dd className="font-semibold tabular text-[#171916]">{selectedNode.betweenness}</dd>
                </div>
              </dl>
              <div className="text-[12px]">
                <div className="text-[10px] font-semibold uppercase text-slate-500">Career Party Trajectory</div>
                <p className="mt-0.5 text-[#171916]">{selectedNode.trajectory || 'Not available'}</p>
              </div>
              {selectedNode.portfolios.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase text-slate-500">2024–2026 Portfolios</div>
                  {selectedNode.portfolios.map((pf, i) => (
                    <div key={i} className="rounded border border-[#D6D3CB] p-2 text-[11px]">
                      <div className="flex justify-between font-semibold text-[#171916]">
                        <span>{pf.minister_rank}</span>
                        <span className="tabular">Weight {pf.portfolio_weight}</span>
                      </div>
                      <div className="text-[#52504A]">{pf.portfolios_held}</div>
                      <div className="mt-0.5 text-[10px] tabular text-slate-500">
                        {pf.term_start} → {pf.term_end || 'Present'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <a
                href={selectedNode.source_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 hover:underline"
              >
                {selectedNode.source_name} <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center text-center text-[12px] text-[#52504A] py-12">
              <p className="font-medium text-[#171916]">Select any leader or link</p>
              <p className="mt-1">Click a node to inspect education, sourced caste, party trajectory and portfolios, or click any arrow to verify its source.</p>
            </div>
          )}
        </div>
      </section>

      {/* Verified 2025-2026 Cabinet Change Timeline */}
      <section className="rounded-md border border-[#D6D3CB] bg-white p-5 ">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold text-[#171916]">Verified 2025–2026 Cabinet & By-Election Timeline</h2>
            <p className="text-[12px] text-[#52504A]">As of {cabinets.as_of_date} · Cross-checked against national press & ECI by-election releases.</p>
          </div>
          <SourceTag label="Press / ECI 2025–2026" url="https://www.thehindu.com/" kind="news" />
        </div>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {cabinets.verified_2025_2026_events.map((ev, i) => (
            <div key={i} className="rounded-lg border border-[#D6D3CB] bg-[#FAF9F6] p-3">
              <div className="tabular text-[11px] font-semibold text-indigo-700">{ev.date}</div>
              <div className="mt-0.5 text-[13px] font-bold text-[#171916]">{ev.title}</div>
              <p className="mt-1 text-[12px] text-[#52504A]">{ev.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CM Regional Power Shift Strip (1960–2026) */}
      <section className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-editorial text-[20px] font-semibold text-[#171916]">
              Chief Minister Regional Power Shift (1960–2026)
            </h2>
            <p className="text-[12px] text-[#52504A]">
              From Western MH & Marathwada dominance (1960–2014) to Vidarbha & Konkan–MMR (2014–2026). Bar width scales with tenure days; includes President’s Rule & 80-hr Nov 2019 term.
            </p>
          </div>
          <SourceTag label="Maharashtra Legislature" url="https://www.mls.org.in/" kind="official" />
        </div>
        <div className="flex h-10 w-full overflow-hidden rounded border border-[#D6D3CB]">
          {(() => {
            const totalDays = cabinets.cm_terms.reduce((s, t) => s + (t.tenure_days || 10), 0);
            const regColor: Record<string, string> = {
              'Western Maharashtra': '#0F766E',
              Vidarbha: '#D97706',
              Marathwada: '#4338CA',
              'Konkan and Mumbai MMR': '#B45309',
            };
            return cabinets.cm_terms.map((t) => {
              const pct = ((t.tenure_days || 10) / totalDays) * 100;
              const isPr = t.term_type.includes("President's Rule");
              const bg = isPr ? '#78716C' : (t.home_region && regColor[t.home_region]) || '#64748B';
              return (
                <div
                  key={t.cm_term_id}
                  style={{ width: `${pct}%`, backgroundColor: bg }}
                  className="h-full border-r border-white/40 hover:opacity-80 transition-opacity cursor-default"
                  title={`${t.cm_name} (${t.term_start} → ${t.term_end || 'Present'}) · ${t.home_region || 'Central Rule'} · ${t.tenure_days ?? '?'} days · ${t.caste_group || ''}`}
                />
              );
            });
          })()}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#52504A]">
          {[
            ['Western Maharashtra', '#0F766E'],
            ['Vidarbha', '#D97706'],
            ['Marathwada', '#4338CA'],
            ['Konkan & MMR', '#B45309'],
            ["President's Rule", '#78716C'],
          ].map(([lbl, col]) => (
            <span key={lbl} className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: col }} />
              {lbl}
            </span>
          ))}
        </div>
      </section>

      {/* Cabinet Roster Table */}
      <section className="rounded-md border border-[#D6D3CB] bg-white p-5 ">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold text-[#171916]">Third Fadnavis Ministry — Tracked Periods (2024–2026)</h2>
          <SourceTag label="Maharashtra Gazette / News" url="https://www.mls.org.in/" kind="official" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px]">
            <thead className="border-b border-[#D6D3CB] bg-[#FAF9F6] text-slate-600">
              <tr>
                <th className="px-2.5 py-2">Minister</th>
                <th className="px-2.5 py-2">Party</th>
                <th className="px-2.5 py-2">Rank</th>
                <th className="px-2.5 py-2">Portfolios</th>
                <th className="px-2.5 py-2 text-center">Wt (Sum)</th>
                <th className="px-2.5 py-2">Home AC / Region</th>
                <th className="px-2.5 py-2">Term</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE4]">
              {cabinets.cabinet_2024_2026.map((c) => (
                <tr key={c.cab_row_id} className={c.term_end ? 'bg-slate-50/70 text-slate-500' : 'hover:bg-[#FAF9F6]'}>
                  <td className="px-2.5 py-2 font-semibold text-[#171916] whitespace-nowrap">{c.minister_name}</td>
                  <td className="px-2.5 py-2 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: partyColor(c.party, partyMap) }} />
                      {c.party}
                    </span>
                  </td>
                  <td className="px-2.5 py-2 whitespace-nowrap">{c.minister_rank}</td>
                  <td className="px-2.5 py-2 max-w-[280px]">{c.portfolios_held}</td>
                  <td className="px-2.5 py-2 text-center tabular font-semibold">{c.portfolio_weight} ({c.sum_portfolio_weight})</td>
                  <td className="px-2.5 py-2 whitespace-nowrap">
                    {c.is_mlc ? <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800">MLC</span> : c.home_ac_name}
                    <div className="text-[10px] text-slate-400">{c.home_region}</div>
                  </td>
                  <td className="px-2.5 py-2 tabular text-[11px] whitespace-nowrap">
                    {c.term_start} → {c.term_end || 'Present'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {/* Full 36-District Guardian Ministers (Palak Mantri) Directory */}
      {fadnavis3Full && fadnavis3Full.guardian_ministers.length > 0 && (
        <section className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-editorial text-[20px] font-semibold text-[#171916]">
                Guardian Ministers (Palak Mantri) — All {fadnavis3Full.guardian_ministers.length} Districts
              </h2>
              <p className="text-[12px] text-[#52504A]">
                Official Maharashtra district assignments (2025–2026), covering even the {fadnavis3Full.zero_minister_districts.length} zero-home-minister districts.
              </p>
            </div>
            <SourceTag label="Maharashtra Gazette / Wiki" url={fadnavis3Full.source_url} kind="official" />
          </div>
          <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {fadnavis3Full.guardian_ministers.map((g, i) => (
              <div key={i} className="rounded border border-[#D6D3CB] bg-[#FAF9F6] px-2.5 py-2 text-[11px]">
                <div className="font-semibold text-[#171916]">{g.district}</div>
                <div className="mt-0.5 flex items-center justify-between gap-1 text-[#52504A]">
                  <span className="truncate">{g.minister}</span>
                  {g.party && (
                    <span
                      className="shrink-0 rounded px-1 py-0.2 text-[9px] font-semibold text-white"
                      style={{ backgroundColor: partyColor(g.party, partyMap) }}
                    >
                      {g.party}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Longitudinal MLA Careers, Incumbency Survival & Turncoats (1967–2019) */}
      {mlaCareers && mlaCareers.incumbency_by_year.length > 0 && (
        <section className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-editorial text-[20px] font-semibold text-[#171916]">
                Incumbency Survival, Turncoats &amp; Veteran MLAs (1967–2019)
              </h2>
              <p className="text-[12px] text-[#52504A]">{mlaCareers.note}</p>
            </div>
            <SourceTag label="TCPD Lok Dhaba (Official)" url={mlaCareers.source_url} kind="official" />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-[11px] tabular">
            <div className="rounded border border-[#D6D3CB] bg-[#FAF9F6] p-3">
              <div className="text-[10px] uppercase text-[#52504A]">Loyalist Recontest Win Rate</div>
              <div className="mt-1 text-[22px] font-bold text-teal-800">{mlaCareers.turncoat_summary.same_party.win_rate_pct}%</div>
              <div className="text-[10px] text-[#52504A]">{mlaCareers.turncoat_summary.same_party.won.toLocaleString('en-IN')} / {mlaCareers.turncoat_summary.same_party.contested.toLocaleString('en-IN')} contests</div>
            </div>
            <div className="rounded border border-[#D6D3CB] bg-[#FAF9F6] p-3">
              <div className="text-[10px] uppercase text-[#52504A]">Turncoat Recontest Win Rate</div>
              <div className="mt-1 text-[22px] font-bold text-orange-800">{mlaCareers.turncoat_summary.turncoat.win_rate_pct}%</div>
              <div className="text-[10px] text-[#52504A]">{mlaCareers.turncoat_summary.turncoat.won.toLocaleString('en-IN')} / {mlaCareers.turncoat_summary.turncoat.contested.toLocaleString('en-IN')} party-switchers</div>
            </div>
            <div className="rounded border border-[#D6D3CB] bg-[#FAF9F6] p-3">
              <div className="text-[10px] uppercase text-[#52504A]">Median Winner Age (Latest)</div>
              <div className="mt-1 text-[22px] font-bold text-[#171916]">
                {mlaCareers.age_by_year[mlaCareers.age_by_year.length - 1]?.median_age ?? '—'} yrs
              </div>
              <div className="text-[10px] text-[#52504A]">
                {mlaCareers.age_by_year[mlaCareers.age_by_year.length - 1]?.year} Assembly (mean {mlaCareers.age_by_year[mlaCareers.age_by_year.length - 1]?.mean_age})
              </div>
            </div>
            <div className="rounded border border-[#D6D3CB] bg-[#FAF9F6] p-3">
              <div className="text-[10px] uppercase text-[#52504A]">Coded Winner Professions</div>
              <div className="mt-1 text-[22px] font-bold text-indigo-900">{mlaCareers.professions.n_coded.toLocaleString('en-IN')}</div>
              <div className="text-[10px] text-[#52504A]">Top non-“Other”: Business, Agriculture</div>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <div className="mb-1.5 text-[12px] font-semibold text-[#171916]">Sitting MLA Re-election Rate (1978–2019)</div>
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={mlaCareers.incumbency_by_year} margin={{ top: 5, right: 10, left: -16, bottom: 5 }} onClick={(event: any) => { const year = Number(event?.activeLabel); if (Number.isFinite(year)) setSelectedCareerYear(year); }} style={{ cursor: "crosshair" }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" />
                    <XAxis dataKey="year" tick={{ fontSize: 10, fill: '#52504A' }} />
                    <YAxis unit="%" domain={[20, 90]} tick={{ fontSize: 10, fill: '#52504A' }} />
                    <Tooltip content={<InteractiveChartTooltip suffix="%" precision={1} />} />
                    <Line isAnimationActive={false} type="monotone" dataKey="win_rate_pct" name="Incumbent Win %" stroke="#0F766E" strokeWidth={2.2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-[12px] font-semibold text-[#171916]">Loyalist vs Turncoat Win Rate by Election</div>
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={mlaCareers.turncoat_by_year} margin={{ top: 5, right: 10, left: -16, bottom: 5 }} onClick={(event: any) => { const year = Number(event?.activeLabel); if (Number.isFinite(year)) setSelectedCareerYear(year); }} style={{ cursor: "crosshair" }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" />
                    <XAxis dataKey="year" tick={{ fontSize: 10, fill: '#52504A' }} />
                    <YAxis unit="%" tick={{ fontSize: 10, fill: '#52504A' }} />
                    <Tooltip content={<InteractiveChartTooltip suffix="%" precision={1} />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar isAnimationActive={false} dataKey="same_party_pct" name="Same Party %" fill="#0F766E" radius={[2, 2, 0, 0]} />
                    <Bar isAnimationActive={false} dataKey="turncoat_pct" name="Turncoat %" fill="#C2410C" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {selectedCareerYear !== null && (() => {
            const incumbency = mlaCareers.incumbency_by_year.find((row) => row.year === selectedCareerYear);
            const turncoat = mlaCareers.turncoat_by_year.find((row) => row.year === selectedCareerYear);
            if (!incumbency && !turncoat) return null;
            return (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-[#CFC9BC] bg-[#FAF9F6] px-4 py-3 text-[11px] tabular" aria-live="polite">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#68645C]">{selectedCareerYear} election · selected chart detail</div>
                  <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-[#171916]">
                    {incumbency && <span>Incumbents re-contesting: <strong>{incumbency.recontesting.toLocaleString("en-IN")}</strong> · Won: <strong>{incumbency.won.toLocaleString("en-IN")}</strong> · Win rate: <strong>{incumbency.win_rate_pct.toFixed(1)}%</strong></span>}
                    {turncoat && <span>Loyalists: <strong>{turncoat.same_party_pct.toFixed(1)}%</strong> ({turncoat.same_party_n} contests) · Turncoats: <strong>{turncoat.turncoat_pct.toFixed(1)}%</strong> ({turncoat.turncoat_n} contests)</span>}
                  </div>
                </div>
                <button type="button" onClick={() => setSelectedCareerYear(null)} className="rounded border border-[#D6D3CB] px-2.5 py-1 font-medium text-[#52504A] hover:border-[#171916]">Clear selection</button>
              </div>
            );
          })()}

          <div className="grid gap-5 lg:grid-cols-2 border-t border-[#EFECE4] pt-4">
            <div className="overflow-x-auto">
              <div className="mb-2 text-[12px] font-semibold text-[#171916]">Longest-Serving MLAs (TCPD pid-linked, through 2019)</div>
              <table className="w-full text-left text-[11px]">
                <thead className="border-b border-[#D6D3CB] text-[#52504A]">
                  <tr>
                    <th className="py-1 pr-2">MLA</th>
                    <th className="py-1 px-1">Seat</th>
                    <th className="py-1 px-1">Party</th>
                    <th className="py-1 pl-1 text-right">Terms</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFEA] tabular">
                  {mlaCareers.top_mlas.slice(0, 10).map((m) => (
                    <tr key={m.pid}>
                      <td className="py-1.5 pr-2 font-sans font-medium text-[#171916]">{m.name}</td>
                      <td className="py-1.5 px-1 font-sans text-[#52504A]">{m.latest_constituency}</td>
                      <td className="py-1.5 px-1 font-sans">{m.latest_party}</td>
                      <td className="py-1.5 pl-1 text-right font-bold">{m.terms}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="overflow-x-auto">
              <div className="mb-2 text-[12px] font-semibold text-[#171916]">2019 Winners Who Switched Constituencies</div>
              <table className="w-full text-left text-[11px]">
                <thead className="border-b border-[#D6D3CB] text-[#52504A]">
                  <tr>
                    <th className="py-1 pr-2">Winner</th>
                    <th className="py-1 px-1">Previous → 2019 Seat</th>
                    <th className="py-1 pl-1 text-right">Party</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFEA]">
                  {mlaCareers.seat_switchers_2019.slice(0, 10).map((s, i) => (
                    <tr key={i}>
                      <td className="py-1.5 pr-2 font-medium text-[#171916]">{s.name}</td>
                      <td className="py-1.5 px-1 text-[#52504A]">{s.from_ac} → <strong className="text-[#171916]">{s.to_ac}</strong></td>
                      <td className="py-1.5 pl-1 text-right">{s.party}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Historical Cabinet Archive (1960–2014): ALL 29 Ministries */}
      {histCabinets?.ministries?.length > 0 && (() => {
        const active = histCabinets.ministries[histIdx] || histCabinets.ministries[0];
        const q = histQuery.trim().toLowerCase();
        const filteredRows = active.entries.filter(
          (r: any) => !q || r.minister_name.toLowerCase().includes(q) || r.portfolios_held.toLowerCase().includes(q) || r.party.toLowerCase().includes(q)
        );
        return (
          <section className="rounded-md border border-[#E5E5E3] bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E5E3] pb-3">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#A94332]">Complete Pre-2014 Archive · 1960–2014</div>
                <h2 className="text-[18px] font-bold text-[#171916]">
                  All {histCabinets.total_ministries} Historical Maharashtra Ministries
                </h2>
                <p className="text-[11.5px] text-[#52504A] tabular">
                  {histCabinets.total_portfolio_entries.toLocaleString('en-IN')} portfolio entries · {histCabinets.unique_minister_names} unique minister names (combined with 2014–2026 covers 66 continuous years).
                </p>
              </div>
              <SourceTag label="Wikipedia Council Archive" url={active.source_url} kind="official" />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={histIdx}
                onChange={(e) => setHistIdx(Number(e.target.value))}
                aria-label="Select historical Maharashtra ministry"
                className="min-w-[240px] flex-1 sm:flex-none rounded border border-[#D6D3CB] bg-[#FAF9F6] px-2.5 py-1.5 text-[12px] font-medium text-[#171916]"
              >
                {histCabinets.ministries.map((m: any, i: number) => (
                  <option key={m.term_start + m.ministry_title} value={i}>
                    {m.term_start.slice(0, 4)} · {m.ministry_title} ({m.entries_count})
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={histQuery}
                onChange={(e) => setHistQuery(e.target.value)}
                placeholder="Filter minister, portfolio, or party…"
                className="min-w-[200px] flex-1 rounded border border-[#D6D3CB] bg-white px-2.5 py-1.5 text-[12px] text-[#171916] placeholder:text-[#969187]"
              />
              <a
                href={active.source_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded border border-[#D6D3CB] px-2.5 py-1.5 text-[11px] font-medium text-[#171916] hover:bg-[#FAF9F6]"
              >
                Source page <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <div className="max-h-[420px] overflow-auto rounded border border-[#ECEAE4]">
              <table className="w-full text-left text-[11.5px] border-collapse">
                <thead className="sticky top-0 border-b border-[#D6D3CB] bg-[#FAF9F6] text-[10px] uppercase tracking-wider text-[#52504A]">
                  <tr>
                    <th className="px-3 py-2">Minister</th>
                    <th className="px-2 py-2">Rank</th>
                    <th className="px-2 py-2">Portfolios</th>
                    <th className="px-2 py-2 text-center">Wt</th>
                    <th className="px-2 py-2">Party</th>
                    <th className="px-3 py-2">Term</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFEA]">
                  {filteredRows.map((r: any, idx: number) => (
                    <tr key={`${r.minister_name}-${idx}`} className="hover:bg-[#FAF9F6]">
                      <td className="px-3 py-1.5 font-medium text-[#171916] whitespace-nowrap">{r.minister_name}</td>
                      <td className="px-2 py-1.5 text-[#52504A] whitespace-nowrap">{r.minister_rank}</td>
                      <td className="px-2 py-1.5 text-[#171916] max-w-[340px]">{r.portfolios_held}</td>
                      <td className="px-2 py-1.5 text-center font-mono font-semibold text-[#171916]">{r.portfolio_weight}</td>
                      <td className="px-2 py-1.5 font-mono text-[10.5px] text-[#52504A] whitespace-nowrap">{r.party}</td>
                      <td className="px-3 py-1.5 font-mono text-[10.5px] text-[#68645C] whitespace-nowrap">{r.term_start} → {r.term_end}</td>
                    </tr>
                  ))}
                  {filteredRows.length === 0 && (
                    <tr><td colSpan={6} className="px-3 py-6 text-center text-[#68645C]">No entries match “{histQuery}”.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="text-[10.5px] text-[#68645C]">{histCabinets.note}</p>
          </section>
        );
      })()}
    </main>
  );
};
