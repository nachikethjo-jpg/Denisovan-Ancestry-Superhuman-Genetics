/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Printer,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  FileText,
} from 'lucide-react';
import { SUPERHUMAN_GENES } from './Diagrams';
import { SavedGenomeRecord } from '../firebase';
import {
  evaluateGenomeProfile,
  evaluateRiskRadarScores,
  GLOBAL_HUMAN_AVERAGE_SCORES,
  METRIC_DEFINITIONS,
  PhysiologicalMetrics,
  RiskRadarScores,
} from '../utils/genomeMetrics';
import { buildShareUrl } from '../utils/shareState';

interface GenomePrintReportModalProps {
  open: boolean;
  onClose: () => void;
  activeLabGenes: string[];
  savedGenomes: SavedGenomeRecord[];
  activeGwasGeneId?: string | null;
  researcherName: string;
  researcherEmail: string;
}

const BASELINE_METRICS: PhysiologicalMetrics = {
  oxygen: 30,
  bones: 30,
  sleep: 30,
  pain: 30,
  speed: 30,
  buoyancy: 50,
};

const RADAR_AXES: Array<{
  key: keyof Omit<RiskRadarScores, 'riskClassification'>;
  label: string;
  shortLabel: string;
  higherIsBetter: boolean;
}> = [
  { key: 'successProbability', label: 'Success Probability', shortLabel: 'Success Prob.', higherIsBetter: true },
  { key: 'metabolicStability', label: 'Metabolic Stability', shortLabel: 'Stability', higherIsBetter: true },
  { key: 'therapeuticBenefit', label: 'Therapeutic Benefit', shortLabel: 'Benefit', higherIsBetter: true },
  { key: 'ethicalRisk', label: 'Ethical Risk Score', shortLabel: 'Ethical Risk', higherIsBetter: false },
  { key: 'offTargetLoad', label: 'Off-Target Editing Load', shortLabel: 'Off-Target', higherIsBetter: false },
  { key: 'inequityImpact', label: 'Socio-Ethical Inequity', shortLabel: 'Inequity', higherIsBetter: false },
];

const CONFLICT_MITIGATIONS: Record<string, string> = {
  'actn3-lrp5':
    'De-conflict by decoupling skeletal hyper-density (LRP5) from explosive fast-twitch recruitment (ACTN3), or prioritize endurance-oriented oxygen efficiency instead of maximal peak acceleration.',
  'lrp5-fam178b':
    'Avoid pairing hyper-dense skeletal ballast (LRP5) with deep-water breath-hold traits (FAM178B). Removing LRP5 restores neutral aquatic buoyancy and prevents accelerated dive oxygen depletion.',
  'actn3-oxygen':
    'Separate anaerobic burst capacity (ACTN3) from hypoxic conservation alleles (EPAS1 / FAM178B). Simultaneous expression creates competing cellular ATP and capillary oxygen demands.',
  'faahout-trauma':
    'Retain intact nociceptive warning signaling when combining high-force musculoskeletal or extreme-environment edits. Removing FAAH-OUT restores protective pain feedback against silent tissue failure.',
};

function normalizeGeneKey(ids: string[]): string {
  return Array.from(new Set(ids)).sort().join(',');
}

function buildReportId(geneIds: string[], date: Date): string {
  const datePart = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(
    date.getDate()
  ).padStart(2, '0')}`;
  const sig =
    geneIds.length === 0
      ? 'WT00'
      : geneIds
          .map((id) => id.slice(0, 2).toUpperCase())
          .sort()
          .join('')
          .slice(0, 6);
  return `GM-${datePart}-${sig}`;
}

interface PrintRadarSvgProps {
  scores: RiskRadarScores;
  accentColor: string;
}

const PrintRadarSvg: React.FC<PrintRadarSvgProps> = ({ scores, accentColor }) => {
  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 86;
  const angleStep = (Math.PI * 2) / RADAR_AXES.length;

  const pointFor = (value: number, index: number) => {
    const angle = index * angleStep - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, value)) / 100) * maxR;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  };

  const polygonPoints = (vals: number[]) =>
    vals
      .map((v, i) => {
        const pt = pointFor(v, i);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');

  const baselineVals = RADAR_AXES.map((a) => GLOBAL_HUMAN_AVERAGE_SCORES[a.key]);
  const activeVals = RADAR_AXES.map((a) => scores[a.key]);

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="w-full max-w-[260px] h-auto mx-auto"
      role="img"
      aria-label="Six-axis bioethical and physiological feasibility radar chart"
    >
      {/* Concentric calibration polygons */}
      {[25, 50, 75, 100].map((level) => (
        <g key={level}>
          <polygon
            points={polygonPoints(RADAR_AXES.map(() => level))}
            fill="none"
            stroke="#E7E5E4"
            strokeWidth={1}
          />
          <text
            x={cx + 4}
            y={cy - (level / 100) * maxR - 2}
            fontSize="8"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            fill="#A8A29E"
          >
            {level}
          </text>
        </g>
      ))}

      {/* Spokes & Axis Labels */}
      {RADAR_AXES.map((axis, i) => {
        const angle = i * angleStep - Math.PI / 2;
        const endX = cx + Math.cos(angle) * maxR;
        const endY = cy + Math.sin(angle) * maxR;
        const labelX = cx + Math.cos(angle) * (maxR + 22);
        const labelY = cy + Math.sin(angle) * (maxR + 18);
        const anchor =
          Math.abs(labelX - cx) < 10 ? 'middle' : labelX > cx ? 'start' : 'end';

        return (
          <g key={axis.key}>
            <line
              x1={cx}
              y1={cy}
              x2={endX}
              y2={endY}
              stroke="#E7E5E4"
              strokeWidth={1}
            />
            <text
              x={labelX}
              y={labelY}
              textAnchor={anchor}
              dominantBaseline="middle"
              fontSize="8.5"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              fontWeight={
                axis.key === 'ethicalRisk' || axis.key === 'successProbability'
                  ? 700
                  : 500
              }
              fill={
                axis.key === 'ethicalRisk'
                  ? '#B91C1C'
                  : axis.key === 'successProbability'
                    ? '#0F766E'
                    : '#57534E'
              }
            >
              {axis.shortLabel}
            </text>
          </g>
        );
      })}

      {/* Global Human Average dashed polygon */}
      <polygon
        points={polygonPoints(baselineVals)}
        fill="#78716C"
        fillOpacity={0.12}
        stroke="#57534E"
        strokeWidth={1.5}
        strokeDasharray="4 3"
      />

      {/* Active Configuration polygon */}
      <polygon
        points={polygonPoints(activeVals)}
        fill={accentColor}
        fillOpacity={0.18}
        stroke={accentColor}
        strokeWidth={2}
      />

      {/* Vertex data points */}
      {activeVals.map((val, i) => {
        const pt = pointFor(val, i);
        return (
          <circle
            key={RADAR_AXES[i].key}
            cx={pt.x}
            cy={pt.y}
            r={3.2}
            fill={accentColor}
            stroke="#FFFFFF"
            strokeWidth={1.2}
          />
        );
      })}
    </svg>
  );
};

interface ReportDocumentProps {
  title: string;
  subtitle: string;
  geneIds: string[];
  notes?: string;
  researcherName: string;
  researcherEmail: string;
  activeGwasGeneId?: string | null;
  generatedAt: Date;
}

const GenomeSummaryDocument: React.FC<ReportDocumentProps> = ({
  title,
  subtitle,
  geneIds,
  notes,
  researcherName,
  researcherEmail,
  activeGwasGeneId,
  generatedAt,
}) => {
  const uniqueIds = useMemo(() => Array.from(new Set(geneIds)), [geneIds]);
  const evaluation = useMemo(() => evaluateGenomeProfile(uniqueIds), [uniqueIds]);
  const radar = useMemo(() => evaluateRiskRadarScores(uniqueIds), [uniqueIds]);

  const activeGeneRecords = useMemo(
    () =>
      uniqueIds
        .map((id) => SUPERHUMAN_GENES.find((g) => g.id === id))
        .filter((g): g is NonNullable<typeof g> => Boolean(g)),
    [uniqueIds]
  );

  const gwasGene = useMemo(
    () => SUPERHUMAN_GENES.find((g) => g.id === activeGwasGeneId) ?? null,
    [activeGwasGeneId]
  );

  const reportId = useMemo(
    () => buildReportId(uniqueIds, generatedAt),
    [uniqueIds, generatedAt]
  );

  const shareUrl = useMemo(
    () =>
      buildShareUrl({
        genes: uniqueIds,
        gwasGeneId: activeGwasGeneId ?? null,
        section: 'crispr',
      }),
    [uniqueIds, activeGwasGeneId]
  );

  const successDelta =
    radar.successProbability - GLOBAL_HUMAN_AVERAGE_SCORES.successProbability;
  const riskDelta = radar.ethicalRisk - GLOBAL_HUMAN_AVERAGE_SCORES.ethicalRisk;
  const radarAccent =
    radar.riskClassification === 'High Bioethical Concern'
      ? '#B91C1C'
      : radar.riskClassification === 'Elevated Enhancement Risk'
        ? '#B45309'
        : '#0F766E';

  const formattedDate = generatedAt.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const formattedTime = generatedAt.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <article className="bg-white text-stone-900 w-full max-w-[820px] mx-auto px-8 py-9 sm:px-10 sm:py-10">
      {/* Masthead */}
      <header className="border-b border-stone-300 pb-5">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <div className="font-serif font-bold text-sm tracking-wider text-stone-900">
              GENE.MOSAIC
            </div>
            <p className="text-xs text-stone-500 mt-0.5">
              Genomic Configuration &amp; Physiological Risk Analysis Report
            </p>
          </div>
          <div className="text-right font-mono text-[11px] text-stone-500 tabular-nums">
            <div>Report ID: {reportId}</div>
            <div>
              {formattedDate} · {formattedTime}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-stone-900 leading-tight">
              {title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500 mt-1.5">
              <span>{subtitle}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {uniqueIds.length} active {uniqueIds.length === 1 ? 'locus' : 'loci'}
              </span>
              <span aria-hidden="true">·</span>
              <span>Investigator: {researcherName}</span>
            </div>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 text-xs font-semibold shrink-0 ${
              radar.riskClassification === 'High Bioethical Concern'
                ? 'text-red-700'
                : radar.riskClassification === 'Elevated Enhancement Risk'
                  ? 'text-amber-800'
                  : 'text-teal-800'
            }`}
          >
            {radar.riskClassification === 'High Bioethical Concern' ? (
              <ShieldAlert size={15} />
            ) : radar.riskClassification === 'Elevated Enhancement Risk' ? (
              <AlertTriangle size={15} />
            ) : (
              <ShieldCheck size={15} />
            )}
            <span>{radar.riskClassification}</span>
          </div>
        </div>
      </header>

      {/* Executive KPI Telemetry Strip */}
      <section className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 print-avoid-break">
        <div className="border border-stone-200 rounded-lg p-3.5 bg-[#FAF9F6]">
          <div className="text-[11px] text-stone-500">Synergy Index</div>
          <div className="mt-1 flex items-baseline gap-1 font-mono tabular-nums">
            <span className="text-2xl font-semibold text-stone-900">
              {evaluation.synergyIndex}
            </span>
            <span className="text-xs text-stone-400">%</span>
          </div>
          <div className="text-[11px] font-mono text-stone-500 mt-1 tabular-nums">
            {evaluation.conflicts.length === 0
              ? 'No conflict penalties'
              : `${evaluation.conflicts.length} active ${
                  evaluation.conflicts.length === 1 ? 'conflict' : 'conflicts'
                }`}
          </div>
        </div>

        <div className="border border-stone-200 rounded-lg p-3.5 bg-[#FAF9F6]">
          <div className="text-[11px] text-stone-500">Success Probability</div>
          <div className="mt-1 flex items-baseline gap-1 font-mono tabular-nums">
            <span className="text-2xl font-semibold text-teal-800">
              {radar.successProbability}
            </span>
            <span className="text-xs text-stone-400">%</span>
          </div>
          <div className="text-[11px] font-mono text-stone-500 mt-1 tabular-nums">
            {successDelta >= 0 ? `+${successDelta}` : successDelta}% vs. 92% avg
          </div>
        </div>

        <div className="border border-stone-200 rounded-lg p-3.5 bg-[#FAF9F6]">
          <div className="text-[11px] text-stone-500">Ethical Risk Score</div>
          <div className="mt-1 flex items-baseline gap-1 font-mono tabular-nums">
            <span className="text-2xl font-semibold text-red-700">
              {radar.ethicalRisk}
            </span>
            <span className="text-xs text-stone-400">/ 100</span>
          </div>
          <div className="text-[11px] font-mono text-stone-500 mt-1 tabular-nums">
            {riskDelta >= 0 ? `+${riskDelta}` : riskDelta} vs. 10 avg
          </div>
        </div>

        <div className="border border-stone-200 rounded-lg p-3.5 bg-[#FAF9F6]">
          <div className="text-[11px] text-stone-500">Biological Aging Pace</div>
          <div className="mt-1 flex items-baseline gap-1 font-mono tabular-nums">
            <span className="text-2xl font-semibold text-stone-900">
              {evaluation.agingPace.toFixed(2)}
            </span>
            <span className="text-xs text-stone-400">×</span>
          </div>
          <div className="text-[11px] font-mono text-stone-500 mt-1 tabular-nums">
            Age {evaluation.geneticAgeAt38.toFixed(1)} yrs at 38
          </div>
        </div>
      </section>

      {/* Section 01: Active Genomic Inventory */}
      <section className="mt-7 print-avoid-break">
        <div className="flex items-baseline justify-between border-b border-stone-200 pb-2 mb-3">
          <h2 className="font-serif text-lg font-semibold text-stone-900">
            01. Active Spliced Loci &amp; Genomic Inventory
          </h2>
          <span className="text-[11px] font-mono text-stone-500 tabular-nums">
            {activeGeneRecords.length} / {SUPERHUMAN_GENES.length} loci active
          </span>
        </div>

        {activeGeneRecords.length === 0 ? (
          <div className="border border-stone-200 rounded-lg p-4 bg-[#FAF9F6] text-xs text-stone-600 leading-relaxed">
            No CRISPR edits are currently active. This report documents the unedited{' '}
            <strong className="font-semibold text-stone-900">
              Wild-Type Human Baseline
            </strong>{' '}
            (100% physiological synergy, 1.00× aging pace, 92% success probability, 10/100
            ethical risk).
          </div>
        ) : (
          <div className="border border-stone-200 rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF9F6] border-b border-stone-200 text-[11px] font-mono text-stone-500">
                  <th className="py-2.5 px-3 font-medium">Locus</th>
                  <th className="py-2.5 px-3 font-medium">Chr</th>
                  <th className="py-2.5 px-3 font-medium">Evolutionary Source</th>
                  <th className="py-2.5 px-3 font-medium">Phenotypic Mechanism</th>
                  <th className="py-2.5 px-3 font-medium text-right">GWAS −log₁₀(p)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {activeGeneRecords.map((gene) => (
                  <tr key={gene.id} className="align-top">
                    <td className="py-2.5 px-3 font-mono font-semibold text-stone-900 whitespace-nowrap">
                      {gene.geneName}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-stone-600 whitespace-nowrap tabular-nums">
                      {gene.chromosome}
                    </td>
                    <td className="py-2.5 px-3 text-stone-700">{gene.source}</td>
                    <td className="py-2.5 px-3 text-stone-600 leading-relaxed">
                      <span className="font-medium text-stone-900">{gene.name}:</span>{' '}
                      {gene.superpower}.
                    </td>
                    <td className="py-2.5 px-3 font-mono text-stone-800 text-right tabular-nums whitespace-nowrap">
                      {gene.yValue.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {notes && (
          <div className="mt-3 border border-stone-200 rounded-lg px-4 py-3 bg-[#FAF9F6]">
            <div className="text-[11px] font-mono text-stone-500">Researcher Notes</div>
            <p className="text-xs text-stone-700 mt-1 leading-relaxed">{notes}</p>
          </div>
        )}
      </section>

      {/* Section 02: Physiological Impact Profile & Bio-Aging */}
      <section className="mt-7 print-avoid-break">
        <div className="flex items-baseline justify-between border-b border-stone-200 pb-2 mb-3">
          <h2 className="font-serif text-lg font-semibold text-stone-900">
            02. Physiological Impact Profile &amp; Bio-Aging Trajectory
          </h2>
          <span className="text-[11px] font-mono text-stone-500">
            Active vs. Wild-Type Reference
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5">
          {METRIC_DEFINITIONS.map((metric) => {
            const value = evaluation.metrics[metric.key];
            const baseline = BASELINE_METRICS[metric.key];
            const delta = value - baseline;
            const barColor =
              metric.key === 'buoyancy' && value < 30
                ? 'bg-red-700'
                : delta > 0
                  ? 'bg-teal-700'
                  : delta < 0
                    ? 'bg-amber-700'
                    : 'bg-stone-500';

            return (
              <div key={metric.key} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-medium text-stone-800">{metric.label}</span>
                  <div className="flex items-baseline gap-2 font-mono tabular-nums">
                    <span className="font-semibold text-stone-900">
                      {value}
                      {metric.unit}
                    </span>
                    <span
                      className={`text-[11px] ${
                        delta > 0
                          ? 'text-teal-800'
                          : delta < 0
                            ? 'text-red-700'
                            : 'text-stone-400'
                      }`}
                    >
                      {delta > 0 ? `+${delta}` : delta}% vs. {baseline}%
                    </span>
                  </div>
                </div>
                <div className="relative h-2 bg-stone-100 border border-stone-200 rounded-sm overflow-hidden">
                  <div
                    className={`h-full ${barColor}`}
                    style={{ width: `${Math.max(2, Math.min(100, value))}%` }}
                  />
                  {/* Baseline calibration tick */}
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-stone-900/70"
                    style={{ left: `${baseline}%` }}
                    title={`Human baseline: ${baseline}%`}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Bio-Aging Calibration Strip */}
        <div className="mt-4 border border-stone-200 rounded-lg p-3.5 bg-[#FAF9F6] grid grid-cols-3 gap-4 text-xs">
          <div>
            <div className="text-[11px] text-stone-500">Aging Velocity</div>
            <div className="font-mono font-semibold text-stone-900 mt-0.5 tabular-nums">
              {evaluation.agingPace.toFixed(2)}× baseline
            </div>
          </div>
          <div>
            <div className="text-[11px] text-stone-500">Genetic Age (at Chronological 38)</div>
            <div className="font-mono font-semibold text-stone-900 mt-0.5 tabular-nums">
              {evaluation.geneticAgeAt38.toFixed(1)} yrs
            </div>
          </div>
          <div>
            <div className="text-[11px] text-stone-500">Projected Age-80 Cumulative Shift</div>
            <div
              className={`font-mono font-semibold mt-0.5 tabular-nums ${
                evaluation.projectedDeltaAt80 < 0
                  ? 'text-teal-800'
                  : evaluation.projectedDeltaAt80 > 0
                    ? 'text-red-700'
                    : 'text-stone-900'
              }`}
            >
              {evaluation.projectedDeltaAt80 > 0
                ? `+${evaluation.projectedDeltaAt80.toFixed(1)}`
                : evaluation.projectedDeltaAt80.toFixed(1)}{' '}
              yrs
            </div>
          </div>
        </div>
      </section>

      {/* Section 03: Bioethical & Feasibility Risk Radar */}
      <section className="mt-7 print-avoid-break">
        <div className="flex items-baseline justify-between border-b border-stone-200 pb-2 mb-3">
          <h2 className="font-serif text-lg font-semibold text-stone-900">
            03. Bioethical &amp; Feasibility Risk Radar
          </h2>
          <span className="text-[11px] font-mono text-stone-500">
            Six-Axis Projection vs. Global Human Average
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
          <div className="sm:col-span-5 border border-stone-200 rounded-lg p-3 bg-[#FAF9F6]">
            <PrintRadarSvg scores={radar} accentColor={radarAccent} />
            <div className="mt-2 pt-2 border-t border-stone-200 flex items-center justify-center gap-4 text-[10px] font-mono text-stone-500">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-3 h-0.5 inline-block"
                  style={{ backgroundColor: radarAccent }}
                />
                <span>Active Config</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 border-t border-dashed border-stone-600 inline-block" />
                <span>Global Avg</span>
              </span>
            </div>
          </div>

          <div className="sm:col-span-7 border border-stone-200 rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF9F6] border-b border-stone-200 text-[11px] font-mono text-stone-500">
                  <th className="py-2 px-3 font-medium">Dimension</th>
                  <th className="py-2 px-3 font-medium text-right">Active</th>
                  <th className="py-2 px-3 font-medium text-right">Global Avg</th>
                  <th className="py-2 px-3 font-medium text-right">Delta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 font-mono tabular-nums">
                {RADAR_AXES.map((axis) => {
                  const val = radar[axis.key];
                  const base = GLOBAL_HUMAN_AVERAGE_SCORES[axis.key];
                  const diff = val - base;
                  const favorable = axis.higherIsBetter ? diff >= 0 : diff <= 0;
                  return (
                    <tr key={axis.key}>
                      <td className="py-2 px-3 font-sans text-stone-800">
                        {axis.label}
                      </td>
                      <td className="py-2 px-3 text-right font-semibold text-stone-900">
                        {val}
                      </td>
                      <td className="py-2 px-3 text-right text-stone-500">{base}</td>
                      <td
                        className={`py-2 px-3 text-right font-medium ${
                          diff === 0
                            ? 'text-stone-400'
                            : favorable
                              ? 'text-teal-800'
                              : 'text-red-700'
                        }`}
                      >
                        {diff > 0 ? `+${diff}` : diff}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Section 04: Biological Conflict Warnings & Risk Assessment */}
      <section className="mt-7 print-avoid-break">
        <div className="flex items-baseline justify-between border-b border-stone-200 pb-2 mb-3">
          <h2 className="font-serif text-lg font-semibold text-stone-900">
            04. Physiological Risk &amp; Biological Conflict Analysis
          </h2>
          <span className="text-[11px] font-mono text-stone-500 tabular-nums">
            {evaluation.conflicts.length} detected{' '}
            {evaluation.conflicts.length === 1 ? 'conflict' : 'conflicts'}
          </span>
        </div>

        {evaluation.conflicts.length === 0 ? (
          <div className="border border-stone-200 rounded-lg p-4 bg-[#FAF9F6] space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-800">
              <ShieldCheck size={15} />
              <span>No Antagonistic Physiological Conflicts Detected</span>
            </div>
            <p className="text-xs text-stone-600 leading-relaxed">
              {uniqueIds.length === 0
                ? 'The baseline human genome exhibits no engineered conflict penalties or multiplex CRISPR off-target overhead.'
                : `All ${uniqueIds.length} active loci operate without mutually exclusive trade-offs in oxygen economy, skeletal buoyancy, or nociceptive safety. Residual CRISPR off-target editing load is estimated at ${radar.offTargetLoad}/100 across multiplexed guide RNAs.`}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {evaluation.conflicts.map((conflict) => {
              const locusNames = conflict.conflictingGenes
                .map(
                  (gid) =>
                    SUPERHUMAN_GENES.find((g) => g.id === gid)?.geneName ||
                    gid.toUpperCase()
                )
                .join(' × ');
              const mitigation = CONFLICT_MITIGATIONS[conflict.id];

              return (
                <div
                  key={conflict.id}
                  className="border border-stone-300 rounded-lg p-4 bg-[#FAF9F6] space-y-2 print-avoid-break"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {conflict.severity === 'Critical Trade-off' ? (
                        <ShieldAlert size={14} className="text-red-700 shrink-0" />
                      ) : (
                        <AlertTriangle size={14} className="text-amber-800 shrink-0" />
                      )}
                      <h3 className="font-serif text-sm font-semibold text-stone-900">
                        {conflict.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums">
                      <span
                        className={
                          conflict.severity === 'Critical Trade-off'
                            ? 'text-red-700 font-semibold'
                            : 'text-amber-800 font-semibold'
                        }
                      >
                        {conflict.severity}
                      </span>
                      <span aria-hidden="true" className="text-stone-300">
                        ·
                      </span>
                      <span className="text-stone-700">{locusNames}</span>
                      <span aria-hidden="true" className="text-stone-300">
                        ·
                      </span>
                      <span className="text-red-700 font-semibold">
                        −{conflict.synergyPenalty}% synergy
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-stone-700 leading-relaxed">
                    {conflict.summary}
                  </p>
                  {mitigation && (
                    <p className="text-[11px] text-stone-600 leading-relaxed pt-1.5 border-t border-stone-200">
                      <strong className="font-semibold text-stone-800">
                        Mitigation Protocol:
                      </strong>{' '}
                      {mitigation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 05: Archival Metadata & Reproducibility Footer */}
      <footer className="mt-8 pt-4 border-t border-stone-300 text-[11px] text-stone-500 space-y-1.5 print-avoid-break">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
          <span>
            Loci Manifest:{' '}
            {activeGeneRecords.length > 0
              ? activeGeneRecords.map((g) => g.geneName).join(', ')
              : 'WILD-TYPE BASELINE'}
            {gwasGene ? ` · GWAS Focus: ${gwasGene.geneName}` : ''}
          </span>
          <span>Account: {researcherEmail}</span>
        </div>
        <div className="font-mono text-[10px] text-stone-400 break-all">
          Reproducible URL: {shareUrl}
        </div>
        <p className="text-[10px] text-stone-400 pt-1">
          GeneMosaic Paleogenomics &amp; CRISPR Simulation Dossier. Physiological risk
          projections and bioethical scores are educational models derived from published
          high-altitude, freediving, and rare-variant literature and do not constitute
          clinical medical advice.
        </p>
      </footer>
    </article>
  );
};

export const GenomePrintReportModal: React.FC<GenomePrintReportModalProps> = ({
  open,
  onClose,
  activeLabGenes,
  savedGenomes,
  activeGwasGeneId = null,
  researcherName,
  researcherEmail,
}) => {
  const [selectedSource, setSelectedSource] = useState<string>('__active__');
  const [generatedAt, setGeneratedAt] = useState<Date>(() => new Date());

  // Always default to the currently active genome configuration when opened
  useEffect(() => {
    if (open) {
      setSelectedSource('__active__');
      setGeneratedAt(new Date());
    }
  }, [open]);

  // Toggle body print class so @media print prints only the dedicated portal sheet
  useEffect(() => {
    if (!open) return;
    document.body.classList.add('genome-report-print-active');
    return () => {
      document.body.classList.remove('genome-report-print-active');
    };
  }, [open]);

  // Escape key closes preview modal
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const matchedSavedForActive = useMemo(() => {
    if (activeLabGenes.length === 0) return null;
    const activeKey = normalizeGeneKey(activeLabGenes);
    return (
      savedGenomes.find((g) => normalizeGeneKey(g.geneIds) === activeKey) ?? null
    );
  }, [activeLabGenes, savedGenomes]);

  const reportPayload = useMemo(() => {
    if (selectedSource === '__active__') {
      if (matchedSavedForActive) {
        return {
          title: matchedSavedForActive.label,
          subtitle: 'Active CRISPR Lab Configuration (Matched Saved Profile)',
          geneIds: activeLabGenes,
          notes: matchedSavedForActive.notes,
        };
      }
      return {
        title:
          activeLabGenes.length === 0
            ? 'Wild-Type Human Baseline'
            : 'Active CRISPR Lab Configuration',
        subtitle:
          activeLabGenes.length === 0
            ? 'Unedited Reference Genome'
            : 'Live Workspace Configuration',
        geneIds: activeLabGenes,
        notes: undefined,
      };
    }

    const saved = savedGenomes.find((g) => g.id === selectedSource);
    if (saved) {
      return {
        title: saved.label,
        subtitle: 'Saved Research Notebook Profile',
        geneIds: saved.geneIds,
        notes: saved.notes,
      };
    }

    return {
      title: 'Active CRISPR Lab Configuration',
      subtitle: 'Live Workspace Configuration',
      geneIds: activeLabGenes,
      notes: undefined,
    };
  }, [selectedSource, activeLabGenes, matchedSavedForActive, savedGenomes]);

  if (!open) return null;

  const handlePrint = () => {
    window.print();
  };

  const docProps: ReportDocumentProps = {
    title: reportPayload.title,
    subtitle: reportPayload.subtitle,
    geneIds: reportPayload.geneIds,
    notes: reportPayload.notes,
    researcherName,
    researcherEmail,
    activeGwasGeneId,
    generatedAt,
  };

  return (
    <>
      {/* Interactive Print Preview Modal */}
      <div
        className="fixed inset-0 z-[70] flex flex-col bg-stone-950/65 backdrop-blur-[2px]"
        role="dialog"
        aria-modal="true"
        aria-label="Printable Genome Summary Report Preview"
      >
        {/* Top Action Toolbar (Hidden in print) */}
        <div className="bg-white border-b border-stone-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-2 text-stone-900 font-serif font-semibold text-base whitespace-nowrap">
              <FileText size={16} className="text-stone-700 shrink-0" />
              <span>Print Summary Preview</span>
            </div>

            {/* Optional switcher between active genome and saved profiles */}
            <label className="hidden sm:flex items-center gap-2 text-xs text-stone-500">
              <span className="sr-only">Report configuration source</span>
              <select
                value={selectedSource}
                onChange={(e) => setSelectedSource(e.target.value)}
                className="bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-800 focus:outline-none focus:ring-2 focus:ring-stone-400 max-w-[240px]"
              >
                <option value="__active__">
                  Active CRISPR Lab ({activeLabGenes.length}{' '}
                  {activeLabGenes.length === 1 ? 'locus' : 'loci'})
                </option>
                {savedGenomes.map((g) => (
                  <option key={g.id} value={g.id}>
                    Saved: {g.label} ({g.geneIds.length})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Printer size={14} />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close print preview"
              className="p-2 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition-colors"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Mobile configuration selector */}
        {savedGenomes.length > 0 && (
          <div className="sm:hidden bg-stone-50 border-b border-stone-200 px-4 py-2 shrink-0">
            <select
              value={selectedSource}
              onChange={(e) => setSelectedSource(e.target.value)}
              aria-label="Report configuration source"
              className="w-full bg-white border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-800"
            >
              <option value="__active__">
                Active CRISPR Lab ({activeLabGenes.length}{' '}
                {activeLabGenes.length === 1 ? 'locus' : 'loci'})
              </option>
              {savedGenomes.map((g) => (
                <option key={g.id} value={g.id}>
                  Saved: {g.label} ({g.geneIds.length})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Scrollable Paper Sheet Preview */}
        <div
          className="flex-1 overflow-y-auto px-4 py-6 sm:py-8"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <div className="max-w-[820px] mx-auto bg-white border border-stone-300 shadow-2xl rounded-sm overflow-hidden">
            <GenomeSummaryDocument {...docProps} />
          </div>
        </div>
      </div>

      {/* Dedicated Print-Only Portal mounted directly under document.body */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div className="genome-print-portal">
            <GenomeSummaryDocument {...docProps} />
          </div>,
          document.body
        )}
    </>
  );
};
