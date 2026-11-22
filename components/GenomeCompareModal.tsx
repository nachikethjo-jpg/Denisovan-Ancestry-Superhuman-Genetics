/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ArrowLeftRight,
  ArrowUpRight,
  AlertTriangle,
  ShieldCheck,
  Check,
  Minus,
} from 'lucide-react';
import { SavedGenomeRecord } from '../firebase';
import { SUPERHUMAN_GENES } from './Diagrams';
import {
  evaluateGenomeProfile,
  METRIC_DEFINITIONS,
  PhysiologicalMetrics,
} from '../utils/genomeMetrics';

export interface ComparableGenome {
  id: string;
  label: string;
  geneIds: string[];
  notes?: string;
  isBaseline?: boolean;
}

export const HUMAN_BASELINE_PROFILE: ComparableGenome = {
  id: '__baseline__',
  label: 'Baseline Human (No Edits)',
  geneIds: [],
  notes: 'Reference unedited modern Homo sapiens physiological profile.',
  isBaseline: true,
};

interface GenomeCompareModalProps {
  open: boolean;
  onClose: () => void;
  savedGenomes: SavedGenomeRecord[];
  initialPair: [string, string];
  onLoadGenome: (geneIds: string[]) => void;
}

export const GenomeCompareModal: React.FC<GenomeCompareModalProps> = ({
  open,
  onClose,
  savedGenomes,
  initialPair,
  onLoadGenome,
}) => {
  const allOptions = useMemo<ComparableGenome[]>(
    () => [
      ...savedGenomes.map((g) => ({
        id: g.id,
        label: g.label,
        geneIds: g.geneIds,
        notes: g.notes,
      })),
      HUMAN_BASELINE_PROFILE,
    ],
    [savedGenomes]
  );

  const [slotAId, setSlotAId] = useState<string>(initialPair[0]);
  const [slotBId, setSlotBId] = useState<string>(initialPair[1]);
  const [hoveredAxis, setHoveredAxis] = useState<keyof PhysiologicalMetrics | null>(null);

  useEffect(() => {
    if (open) {
      setSlotAId(initialPair[0]);
      setSlotBId(initialPair[1]);
    }
  }, [open, initialPair]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const profileA = useMemo(
    () => allOptions.find((o) => o.id === slotAId) ?? allOptions[0] ?? HUMAN_BASELINE_PROFILE,
    [allOptions, slotAId]
  );
  const profileB = useMemo(
    () =>
      allOptions.find((o) => o.id === slotBId) ??
      allOptions[1] ??
      HUMAN_BASELINE_PROFILE,
    [allOptions, slotBId]
  );

  const evalA = useMemo(() => evaluateGenomeProfile(profileA.geneIds), [profileA.geneIds]);
  const evalB = useMemo(() => evaluateGenomeProfile(profileB.geneIds), [profileB.geneIds]);

  const sharedGenes = useMemo(
    () => profileA.geneIds.filter((id) => profileB.geneIds.includes(id)),
    [profileA.geneIds, profileB.geneIds]
  );

  // Spider / Radar Chart Geometry (6 radial axes)
  const radarSpec = useMemo(() => {
    const size = 280;
    const cx = size / 2;
    const cy = size / 2;
    const radius = 92;
    const levels = [25, 50, 75, 100];

    const pointAt = (index: number, value: number) => {
      const angle = (Math.PI * 2 * index) / METRIC_DEFINITIONS.length - Math.PI / 2;
      const r = (Math.max(0, Math.min(100, value)) / 100) * radius;
      return {
        x: cx + r * Math.cos(angle),
        y: cy + r * Math.sin(angle),
      };
    };

    const ringPaths = levels.map((lvl) =>
      METRIC_DEFINITIONS.map((_, i) => {
        const pt = pointAt(i, lvl);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      }).join(' ')
    );

    const polygonPoints = (metrics: PhysiologicalMetrics) =>
      METRIC_DEFINITIONS.map((m, i) => {
        const pt = pointAt(i, metrics[m.key]);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      }).join(' ');

    const axes = METRIC_DEFINITIONS.map((m, i) => {
      const end = pointAt(i, 100);
      const labelPt = pointAt(i, 123);
      return {
        ...m,
        end,
        labelPt,
        ptA: pointAt(i, evalA.metrics[m.key]),
        ptB: pointAt(i, evalB.metrics[m.key]),
      };
    });

    return {
      size,
      cx,
      cy,
      ringPaths,
      polyA: polygonPoints(evalA.metrics),
      polyB: polygonPoints(evalB.metrics),
      axes,
    };
  }, [evalA.metrics, evalB.metrics]);

  if (!open || typeof document === 'undefined') return null;

  const handleSwap = () => {
    setSlotAId(profileB.id);
    setSlotBId(profileA.id);
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-genomes-title"
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-6"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-stone-950/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Surface */}
      <div className="relative z-10 w-full max-w-4xl max-h-[90vh] bg-[#F9F8F4] border border-stone-200 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-stone-200 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-stone-500">
              Research Notebook · Comparative Genomics
            </p>
            <h2
              id="compare-genomes-title"
              className="font-serif text-xl sm:text-2xl text-stone-900 mt-0.5"
            >
              Compare Genomes Side by Side
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close genome comparison"
            className="p-2 text-stone-500 hover:text-stone-900 rounded-lg hover:bg-stone-100 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Profile Selector Ribbon */}
        <div className="px-6 py-3.5 bg-stone-100/70 border-b border-stone-200 grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-3">
          {/* Slot A */}
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full bg-amber-700 shrink-0"
              aria-hidden="true"
            />
            <label htmlFor="compare-slot-a" className="text-xs font-mono text-stone-500 shrink-0">
              A
            </label>
            <select
              id="compare-slot-a"
              value={profileA.id}
              onChange={(e) => setSlotAId(e.target.value)}
              className="flex-1 min-w-0 px-3 py-1.5 text-xs font-medium bg-white border border-stone-200 rounded-lg text-stone-900 focus:outline-none focus:border-stone-500"
            >
              {allOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label} ({opt.geneIds.length} {opt.geneIds.length === 1 ? 'edit' : 'edits'})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleSwap}
            title="Swap Genome A and Genome B"
            aria-label="Swap Genome A and Genome B"
            className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs text-stone-600 hover:text-stone-900 bg-white border border-stone-200 rounded-lg hover:bg-stone-50 transition-colors self-center"
          >
            <ArrowLeftRight size={13} />
            <span className="sm:hidden">Swap</span>
          </button>

          {/* Slot B */}
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full bg-teal-700 shrink-0"
              aria-hidden="true"
            />
            <label htmlFor="compare-slot-b" className="text-xs font-mono text-stone-500 shrink-0">
              B
            </label>
            <select
              id="compare-slot-b"
              value={profileB.id}
              onChange={(e) => setSlotBId(e.target.value)}
              className="flex-1 min-w-0 px-3 py-1.5 text-xs font-medium bg-white border border-stone-200 rounded-lg text-stone-900 focus:outline-none focus:border-stone-500"
            >
              {allOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label} ({opt.geneIds.length} {opt.geneIds.length === 1 ? 'edit' : 'edits'})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Scrollable Comparison Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Top KPI Comparison Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Mutual Synergy Index */}
            <div className="bg-white border border-stone-200 rounded-xl p-4">
              <div className="text-[11px] font-mono text-stone-500">Mutual Synergy Index</div>
              <div className="mt-2 flex items-baseline justify-between gap-2 font-mono tabular-nums">
                <div>
                  <span className="text-[11px] text-amber-800 mr-1">A</span>
                  <span className="text-xl font-semibold text-stone-900">
                    {evalA.synergyIndex}%
                  </span>
                </div>
                <span className="text-xs text-stone-400">vs</span>
                <div>
                  <span className="text-[11px] text-teal-800 mr-1">B</span>
                  <span className="text-xl font-semibold text-stone-900">
                    {evalB.synergyIndex}%
                  </span>
                </div>
              </div>
              <div className="mt-2 pt-2 border-t border-stone-100 text-[11px] font-mono tabular-nums text-stone-500 flex justify-between">
                <span>Delta (B − A)</span>
                <span
                  className={
                    evalB.synergyIndex > evalA.synergyIndex
                      ? 'text-teal-700 font-semibold'
                      : evalB.synergyIndex < evalA.synergyIndex
                        ? 'text-amber-800 font-semibold'
                        : 'text-stone-500'
                  }
                >
                  {evalB.synergyIndex - evalA.synergyIndex > 0 ? '+' : ''}
                  {evalB.synergyIndex - evalA.synergyIndex}%
                </span>
              </div>
            </div>

            {/* Biological Aging Pace */}
            <div className="bg-white border border-stone-200 rounded-xl p-4">
              <div className="text-[11px] font-mono text-stone-500">
                Biological Aging Pace (Age 38)
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2 font-mono tabular-nums">
                <div>
                  <span className="text-[11px] text-amber-800 mr-1">A</span>
                  <span className="text-xl font-semibold text-stone-900">
                    {evalA.agingPace.toFixed(2)}×
                  </span>
                </div>
                <span className="text-xs text-stone-400">vs</span>
                <div>
                  <span className="text-[11px] text-teal-800 mr-1">B</span>
                  <span className="text-xl font-semibold text-stone-900">
                    {evalB.agingPace.toFixed(2)}×
                  </span>
                </div>
              </div>
              <div className="mt-2 pt-2 border-t border-stone-100 text-[11px] font-mono tabular-nums text-stone-500 flex justify-between">
                <span>Est. Bio Age</span>
                <span>
                  {evalA.geneticAgeAt38.toFixed(1)}y vs {evalB.geneticAgeAt38.toFixed(1)}y
                </span>
              </div>
            </div>

            {/* Shared Traits & Conflicts */}
            <div className="bg-white border border-stone-200 rounded-xl p-4">
              <div className="text-[11px] font-mono text-stone-500">
                Genetic Overlap &amp; Stability
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2 font-mono tabular-nums">
                <div>
                  <span className="text-xl font-semibold text-stone-900">
                    {sharedGenes.length}
                  </span>
                  <span className="text-xs text-stone-500 ml-1">shared genes</span>
                </div>
              </div>
              <div className="mt-2 pt-2 border-t border-stone-100 text-[11px] font-mono tabular-nums text-stone-500 flex justify-between">
                <span>Conflicts (A / B)</span>
                <span>
                  {evalA.conflicts.length} / {evalB.conflicts.length}
                </span>
              </div>
            </div>
          </div>

          {/* Primary Visual Split: 6-Axis Radar Chart + Paired Physiological Bars */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Radar Chart */}
            <div className="lg:col-span-5 bg-white border border-stone-200 rounded-xl p-5 flex flex-col justify-between">
              <div>
                <h3 className="font-serif text-base font-semibold text-stone-900">
                  Physiological Profile Overlay
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Six-axis comparison across oxygen, skeletal, sleep, pain, power, and buoyancy.
                </p>
              </div>

              <div className="my-3 flex items-center justify-center">
                <svg
                  viewBox={`0 0 ${radarSpec.size} ${radarSpec.size}`}
                  className="w-full max-w-[260px] h-auto"
                  role="img"
                  aria-label={`Radar chart comparing ${profileA.label} and ${profileB.label} across six physiological metrics`}
                >
                  {/* Concentric Grid Polygons */}
                  {radarSpec.ringPaths.map((pts, idx) => (
                    <polygon
                      key={idx}
                      points={pts}
                      fill="none"
                      stroke="#E7E5E4"
                      strokeWidth="1"
                    />
                  ))}

                  {/* Radial Spokes & Labels */}
                  {radarSpec.axes.map((axis) => {
                    const isFocused = hoveredAxis === axis.key;
                    return (
                      <g key={axis.key}>
                        <line
                          x1={radarSpec.cx}
                          y1={radarSpec.cy}
                          x2={axis.end.x}
                          y2={axis.end.y}
                          stroke={isFocused ? '#57534E' : '#E7E5E4'}
                          strokeWidth={isFocused ? '1.5' : '1'}
                        />
                        <text
                          x={axis.labelPt.x}
                          y={axis.labelPt.y}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize="9.5"
                          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                          fill={isFocused ? '#1C1917' : '#57534E'}
                          fontWeight={isFocused ? '700' : '500'}
                        >
                          {axis.shortLabel}
                        </text>
                      </g>
                    );
                  })}

                  {/* Genome A Polygon (Amber) */}
                  <polygon
                    points={radarSpec.polyA}
                    fill="#B45309"
                    fillOpacity="0.18"
                    stroke="#B45309"
                    strokeWidth="2"
                  />

                  {/* Genome B Polygon (Teal) */}
                  <polygon
                    points={radarSpec.polyB}
                    fill="#0F766E"
                    fillOpacity="0.18"
                    stroke="#0F766E"
                    strokeWidth="2"
                  />

                  {/* Data Vertex Dots */}
                  {radarSpec.axes.map((axis) => (
                    <g key={`dots-${axis.key}`}>
                      <circle
                        cx={axis.ptA.x}
                        cy={axis.ptA.y}
                        r={hoveredAxis === axis.key ? 4 : 3}
                        fill="#B45309"
                        stroke="#FFFFFF"
                        strokeWidth="1.2"
                      />
                      <circle
                        cx={axis.ptB.x}
                        cy={axis.ptB.y}
                        r={hoveredAxis === axis.key ? 4 : 3}
                        fill="#0F766E"
                        stroke="#FFFFFF"
                        strokeWidth="1.2"
                      />
                    </g>
                  ))}
                </svg>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-4 pt-3 border-t border-stone-100 text-xs text-stone-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-700" />
                  <span className="truncate max-w-[120px]">{profileA.label}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-teal-700" />
                  <span className="truncate max-w-[120px]">{profileB.label}</span>
                </span>
              </div>
            </div>

            {/* Paired Metric Delta Bars */}
            <div className="lg:col-span-7 bg-white border border-stone-200 rounded-xl p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-serif text-base font-semibold text-stone-900">
                  Physiological Impact Breakdown
                </h3>
                <span className="text-[11px] font-mono text-stone-400">
                  Hover row to highlight axis
                </span>
              </div>

              <div className="space-y-3.5">
                {METRIC_DEFINITIONS.map((m) => {
                  const valA = evalA.metrics[m.key];
                  const valB = evalB.metrics[m.key];
                  const delta = valB - valA;
                  return (
                    <div
                      key={m.key}
                      onMouseEnter={() => setHoveredAxis(m.key)}
                      onMouseLeave={() => setHoveredAxis(null)}
                      className={`p-2 -mx-2 rounded-lg transition-colors ${
                        hoveredAxis === m.key ? 'bg-stone-50' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                        <span className="font-medium text-stone-800">{m.label}</span>
                        <div className="flex items-center gap-3 font-mono tabular-nums text-[11px]">
                          <span className="text-amber-800">A: {valA}%</span>
                          <span className="text-teal-800">B: {valB}%</span>
                          <span
                            className={`w-12 text-right font-semibold ${
                              delta > 0
                                ? 'text-teal-700'
                                : delta < 0
                                  ? 'text-amber-800'
                                  : 'text-stone-400'
                            }`}
                          >
                            {delta > 0 ? `+${delta}%` : delta < 0 ? `${delta}%` : '0%'}
                          </span>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-amber-700 rounded-full transition-all duration-200"
                            style={{ width: `${valA}%` }}
                          />
                        </div>
                        <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-teal-700 rounded-full transition-all duration-200"
                            style={{ width: `${valB}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Genetic Traits Matrix */}
          <div className="bg-white border border-stone-200 rounded-xl p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-4">
              <h3 className="font-serif text-base font-semibold text-stone-900">
                Genetic Trait Matrix
              </h3>
              <span className="text-xs text-stone-500">
                Direct allele presence and divergence across all 6 vault mutations
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-[11px] font-mono text-stone-500">
                    <th className="py-2 pr-4 font-medium">Gene &amp; Trait</th>
                    <th className="py-2 px-3 font-medium text-amber-800">Genome A</th>
                    <th className="py-2 px-3 font-medium text-teal-800">Genome B</th>
                    <th className="py-2 pl-3 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {SUPERHUMAN_GENES.map((gene) => {
                    const hasA = profileA.geneIds.includes(gene.id);
                    const hasB = profileB.geneIds.includes(gene.id);
                    const statusText =
                      hasA && hasB
                        ? 'Shared'
                        : hasA
                          ? 'Only in A'
                          : hasB
                            ? 'Only in B'
                            : 'Absent';
                    const statusTone =
                      hasA && hasB
                        ? 'text-stone-900 font-semibold'
                        : hasA
                          ? 'text-amber-800 font-medium'
                          : hasB
                            ? 'text-teal-800 font-medium'
                            : 'text-stone-400';

                    return (
                      <tr key={gene.id} className="hover:bg-stone-50/70">
                        <td className="py-2.5 pr-4">
                          <div className="font-medium text-stone-900">
                            {gene.geneName}{' '}
                            <span className="font-normal text-stone-500">· {gene.name}</span>
                          </div>
                          <div className="text-[11px] text-stone-400">
                            {gene.chromosome} · {gene.superpower}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          {hasA ? (
                            <span className="inline-flex items-center gap-1 text-amber-800 font-medium">
                              <Check size={13} />
                              Spliced
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-stone-400">
                              <Minus size={12} />
                              Baseline
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          {hasB ? (
                            <span className="inline-flex items-center gap-1 text-teal-800 font-medium">
                              <Check size={13} />
                              Spliced
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-stone-400">
                              <Minus size={12} />
                              Baseline
                            </span>
                          )}
                        </td>
                        <td className={`py-2.5 pl-3 text-right font-mono text-[11px] ${statusTone}`}>
                          {statusText}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Side-by-Side Biological Conflicts Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { tag: 'Genome A', profile: profileA, evalData: evalA, accent: 'text-amber-800' },
              { tag: 'Genome B', profile: profileB, evalData: evalB, accent: 'text-teal-800' },
            ].map(({ tag, profile, evalData, accent }) => (
              <div
                key={tag}
                className="bg-white border border-stone-200 rounded-xl p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className={`text-[11px] font-mono ${accent}`}>{tag}</span>
                    <h4 className="font-serif text-sm font-semibold text-stone-900 truncate">
                      {profile.label}
                    </h4>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-stone-500 shrink-0">
                    At Age 80: {evalData.projectedDeltaAt80 > 0 ? '+' : ''}
                    {evalData.projectedDeltaAt80.toFixed(1)}y
                  </span>
                </div>

                {evalData.conflicts.length === 0 ? (
                  <div className="flex items-center gap-2 text-xs text-teal-800 bg-teal-50/70 border border-teal-200 rounded-lg p-3">
                    <ShieldCheck size={14} className="shrink-0" />
                    <span>No antagonistic biological trade-offs detected.</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {evalData.conflicts.map((c) => (
                      <div
                        key={c.id}
                        className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg p-2.5 flex items-start gap-2"
                      >
                        <AlertTriangle size={13} className="shrink-0 mt-0.5 text-red-700" />
                        <div>
                          <div className="font-semibold">
                            {c.title} (-{c.synergyPenalty}%)
                          </div>
                          <p className="text-[11px] text-red-700 mt-0.5">{c.summary}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-white border-t border-stone-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onLoadGenome(profileA.geneIds);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-amber-900 bg-amber-50 hover:bg-amber-100/80 border border-amber-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <span>Load Genome A in Lab</span>
              <ArrowUpRight size={13} />
            </button>
            <button
              type="button"
              onClick={() => {
                onLoadGenome(profileB.geneIds);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-teal-900 bg-teal-50 hover:bg-teal-100/80 border border-teal-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <span>Load Genome B in Lab</span>
              <ArrowUpRight size={13} />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-white bg-stone-900 hover:bg-stone-800 rounded-lg transition-colors whitespace-nowrap"
          >
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
