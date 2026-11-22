/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { ShieldAlert, ShieldCheck, AlertTriangle } from 'lucide-react';
import { SavedGenomeRecord } from '../firebase';
import {
  evaluateRiskRadarScores,
  GLOBAL_HUMAN_AVERAGE_SCORES,
  RiskRadarScores,
} from '../utils/genomeMetrics';

interface AxisSpec {
  key: keyof Omit<RiskRadarScores, 'riskClassification'>;
  label: string;
}

const RADAR_AXES: AxisSpec[] = [
  { key: 'successProbability', label: 'Success Prob.' },
  { key: 'metabolicStability', label: 'Stability' },
  { key: 'therapeuticBenefit', label: 'Benefit' },
  { key: 'ethicalRisk', label: 'Ethical Risk' },
  { key: 'offTargetLoad', label: 'Off-Target' },
  { key: 'inequityImpact', label: 'Inequity' },
];

const SERIES_PALETTE = [
  '#B45309', // Amber
  '#0F766E', // Teal
  '#1D4ED8', // Cobalt
  '#9333EA', // Violet
  '#BE123C', // Rose
  '#4D7C0F', // Olive
];

interface NotebookRiskRadarProps {
  savedGenomes: SavedGenomeRecord[];
}

export const NotebookRiskRadar: React.FC<NotebookRiskRadarProps> = ({ savedGenomes }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [focusedId, setFocusedId] = useState<string>('__all__');

  const evaluatedSeries = useMemo(
    () =>
      savedGenomes.map((genome, idx) => ({
        id: genome.id,
        label: genome.label,
        geneCount: genome.geneIds.length,
        color: SERIES_PALETTE[idx % SERIES_PALETTE.length],
        scores: evaluateRiskRadarScores(genome.geneIds),
      })),
    [savedGenomes]
  );

  // Reset focusedId if the selected saved genome was deleted
  useEffect(() => {
    if (
      focusedId !== '__all__' &&
      !evaluatedSeries.some((item) => item.id === focusedId)
    ) {
      setFocusedId('__all__');
    }
  }, [evaluatedSeries, focusedId]);

  const inspectedSeries = useMemo(() => {
    if (focusedId === '__all__') {
      return evaluatedSeries[0] ?? null;
    }
    return evaluatedSeries.find((s) => s.id === focusedId) ?? null;
  }, [evaluatedSeries, focusedId]);

  // Render D3 Radar Chart
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const width = 340;
    const height = 290;
    const cx = width / 2;
    const cy = height / 2 + 4;
    const maxRadius = 96;
    const angleSlice = (Math.PI * 2) / RADAR_AXES.length;

    const rScale = d3.scaleLinear().domain([0, 100]).range([0, maxRadius]);

    const radialLine = d3
      .lineRadial<number>()
      .radius((d) => rScale(d))
      .angle((_d, i) => i * angleSlice)
      .curve(d3.curveLinearClosed);

    const svg = d3.select(svgEl);
    svg.attr('viewBox', `0 0 ${width} ${height}`);

    let root = svg.select<SVGGElement>('g.radar-root');
    if (root.empty()) {
      root = svg
        .append('g')
        .attr('class', 'radar-root')
        .attr('transform', `translate(${cx},${cy})`);

      // Concentric reference rings (25, 50, 75, 100)
      const gridGroup = root.append('g').attr('class', 'radar-grid');
      [25, 50, 75, 100].forEach((level) => {
        const ringValues = RADAR_AXES.map(() => level);
        gridGroup
          .append('path')
          .attr('d', radialLine(ringValues) || '')
          .attr('fill', 'none')
          .attr('stroke', '#E7E5E4')
          .attr('stroke-width', 1);

        gridGroup
          .append('text')
          .attr('x', 4)
          .attr('y', -rScale(level) - 2)
          .attr('font-size', '8px')
          .attr('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
          .attr('fill', '#A8A29E')
          .text(`${level}`);
      });

      // Radial spokes & axis labels
      const axisGroup = root.append('g').attr('class', 'radar-axes');
      RADAR_AXES.forEach((axis, i) => {
        const angle = i * angleSlice - Math.PI / 2;
        const x2 = Math.cos(angle) * maxRadius;
        const y2 = Math.sin(angle) * maxRadius;
        const lx = Math.cos(angle) * (maxRadius + 22);
        const ly = Math.sin(angle) * (maxRadius + 18);

        axisGroup
          .append('line')
          .attr('x1', 0)
          .attr('y1', 0)
          .attr('x2', x2)
          .attr('y2', y2)
          .attr('stroke', '#E7E5E4')
          .attr('stroke-width', 1);

        axisGroup
          .append('text')
          .attr('x', lx)
          .attr('y', ly)
          .attr('text-anchor', Math.abs(lx) < 10 ? 'middle' : lx > 0 ? 'start' : 'end')
          .attr('dominant-baseline', 'middle')
          .attr('font-size', '9.5px')
          .attr('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
          .attr('fill', axis.key === 'ethicalRisk' ? '#B91C1C' : axis.key === 'successProbability' ? '#0F766E' : '#57534E')
          .attr('font-weight', axis.key === 'ethicalRisk' || axis.key === 'successProbability' ? '700' : '500')
          .text(axis.label);
      });

      // Static Global Human Average reference layer
      const baselineValues = RADAR_AXES.map((a) => GLOBAL_HUMAN_AVERAGE_SCORES[a.key]);
      root
        .append('path')
        .attr('class', 'radar-global-average')
        .attr('d', radialLine(baselineValues) || '')
        .attr('fill', '#78716C')
        .attr('fill-opacity', 0.12)
        .attr('stroke', '#57534E')
        .attr('stroke-width', 1.5)
        .attr('stroke-dasharray', '4 3');

      root.append('g').attr('class', 'radar-series-layer');
    }

    // Bind dynamic saved genome polygons via D3 data join
    const visibleSeries =
      focusedId === '__all__'
        ? evaluatedSeries
        : evaluatedSeries.filter((s) => s.id === focusedId);

    const seriesLayer = root.select<SVGGElement>('g.radar-series-layer');
    const t = d3.transition().duration(320).ease(d3.easeCubicOut);

    const groups = seriesLayer
      .selectAll<SVGGElement, (typeof evaluatedSeries)[number]>('g.genome-poly')
      .data(visibleSeries, (d) => d.id);

    const groupsEnter = groups
      .enter()
      .append('g')
      .attr('class', 'genome-poly')
      .style('cursor', 'pointer')
      .on('click', (_e, d) => {
        setFocusedId((prev) => (prev === d.id ? '__all__' : d.id));
      });

    groupsEnter
      .append('path')
      .attr('class', 'poly-area')
      .attr('d', radialLine(RADAR_AXES.map(() => 0)) || '')
      .attr('stroke-width', 2);

    const merged = groupsEnter.merge(groups);

    merged
      .select<SVGPathElement>('path.poly-area')
      .transition(t)
      .attr('d', (d) => radialLine(RADAR_AXES.map((a) => d.scores[a.key])) || '')
      .attr('fill', (d) => d.color)
      .attr('fill-opacity', visibleSeries.length > 1 ? 0.14 : 0.22)
      .attr('stroke', (d) => d.color)
      .attr('stroke-opacity', 0.92);

    // Vertex dots for single focused series (keeps multi-overlay crisp)
    merged.each(function (d) {
      const g = d3.select(this);
      const pts = RADAR_AXES.map((a, i) => {
        const angle = i * angleSlice - Math.PI / 2;
        const r = rScale(d.scores[a.key]);
        return { x: Math.cos(angle) * r, y: Math.sin(angle) * r, color: d.color };
      });
      const dots = g.selectAll<SVGCircleElement, (typeof pts)[number]>('circle.poly-dot').data(pts);
      dots
        .enter()
        .append('circle')
        .attr('class', 'poly-dot')
        .attr('r', 3)
        .attr('stroke', '#FFFFFF')
        .attr('stroke-width', 1.2)
        .merge(dots)
        .transition(t)
        .attr('cx', (p) => p.x)
        .attr('cy', (p) => p.y)
        .attr('fill', (p) => p.color);
      dots.exit().remove();
    });

    groups.exit().remove();
  }, [evaluatedSeries, focusedId]);

  const activeScores = inspectedSeries?.scores ?? GLOBAL_HUMAN_AVERAGE_SCORES;
  const successDelta =
    activeScores.successProbability - GLOBAL_HUMAN_AVERAGE_SCORES.successProbability;
  const riskDelta =
    activeScores.ethicalRisk - GLOBAL_HUMAN_AVERAGE_SCORES.ethicalRisk;

  return (
    <div className="space-y-4">
      {/* Main D3 Radar Card */}
      <div className="bg-white border border-stone-200 rounded-xl p-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div>
            <p className="text-[11px] font-mono text-stone-500">
              D3 Bioethics &amp; Viability Projection
            </p>
            <h3 className="font-serif text-base font-semibold text-stone-900">
              Success Probability vs. Ethical Risk
            </h3>
          </div>
          <span className="text-[11px] font-mono text-stone-400 tabular-nums shrink-0">
            {evaluatedSeries.length} {evaluatedSeries.length === 1 ? 'profile' : 'profiles'}
          </span>
        </div>

        {/* Filter buttons for saved genomes */}
        {evaluatedSeries.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 mb-3">
            <button
              type="button"
              onClick={() => setFocusedId('__all__')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap ${
                focusedId === '__all__'
                  ? 'bg-stone-900 text-white border-stone-900'
                  : 'bg-stone-50 text-stone-600 border-stone-200 hover:text-stone-900'
              }`}
            >
              All ({evaluatedSeries.length})
            </button>
            {evaluatedSeries.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFocusedId(item.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors max-w-[140px] ${
                  focusedId === item.id
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </div>
        )}

        {/* D3 SVG Viewport */}
        <div className="w-full flex items-center justify-center bg-[#F9F8F4] border border-stone-100 rounded-lg py-2">
          <svg
            ref={svgRef}
            className="w-full max-w-[330px] h-auto select-none"
            role="img"
            aria-label="D3 radar chart plotting success probability versus ethical risk for saved genomes against the global human average"
          />
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 mt-2 border-t border-stone-100 text-[11px] text-stone-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 border-t border-dashed border-stone-600" />
            <span>Global Human Average (92% success · 10% risk)</span>
          </span>
        </div>
      </div>

      {/* Selected Profile Readout vs Global Human Average */}
      {evaluatedSeries.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-5 text-center">
          <p className="font-serif text-sm font-semibold text-stone-900">
            Showing Global Human Average Baseline
          </p>
          <p className="text-xs text-stone-500 mt-1 leading-relaxed">
            Save spliced configurations in the CRISPR Lab to compare their Success
            Probability and Ethical Risk polygons against the unedited human average.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-mono text-stone-400">
                {focusedId === '__all__' ? 'Latest Saved Profile' : 'Selected Profile'}
              </p>
              <h4 className="font-serif text-base font-semibold text-stone-900 truncate">
                {inspectedSeries?.label}
              </h4>
            </div>
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-medium shrink-0 ${
                activeScores.riskClassification === 'High Bioethical Concern'
                  ? 'text-red-700'
                  : activeScores.riskClassification === 'Elevated Enhancement Risk'
                    ? 'text-amber-800'
                    : 'text-teal-700'
              }`}
            >
              {activeScores.riskClassification === 'High Bioethical Concern' ? (
                <ShieldAlert size={13} />
              ) : activeScores.riskClassification === 'Elevated Enhancement Risk' ? (
                <AlertTriangle size={13} />
              ) : (
                <ShieldCheck size={13} />
              )}
              <span>{activeScores.riskClassification}</span>
            </span>
          </div>

          {/* Primary 2-Column Score Comparison */}
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-stone-100">
            <div className="p-3 bg-stone-50 border border-stone-200/80 rounded-lg">
              <div className="text-[11px] text-stone-500">Success Probability</div>
              <div className="flex items-baseline justify-between mt-1 font-mono tabular-nums">
                <span className="text-xl font-semibold text-teal-800">
                  {activeScores.successProbability}%
                </span>
                <span className="text-[11px] text-stone-500">
                  {successDelta >= 0 ? `+${successDelta}` : successDelta}% vs avg
                </span>
              </div>
            </div>

            <div className="p-3 bg-stone-50 border border-stone-200/80 rounded-lg">
              <div className="text-[11px] text-stone-500">Ethical Risk Score</div>
              <div className="flex items-baseline justify-between mt-1 font-mono tabular-nums">
                <span className="text-xl font-semibold text-red-700">
                  {activeScores.ethicalRisk}%
                </span>
                <span className="text-[11px] text-stone-500">
                  +{riskDelta}% vs avg
                </span>
              </div>
            </div>
          </div>

          {/* Compact All-Saved Comparison Table */}
          {evaluatedSeries.length > 1 && (
            <div className="pt-2 border-t border-stone-100">
              <div className="text-[11px] font-mono text-stone-400 mb-1.5">
                All Saved Configurations vs. Global Average
              </div>
              <div className="divide-y divide-stone-100 text-xs">
                {evaluatedSeries.map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() =>
                      setFocusedId((prev) => (prev === row.id ? '__all__' : row.id))
                    }
                    className={`w-full py-2 flex items-center justify-between gap-2 text-left hover:bg-stone-50 rounded px-1.5 -mx-1.5 transition-colors ${
                      focusedId === row.id ? 'bg-stone-50' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: row.color }}
                      />
                      <span className="font-medium text-stone-800 truncate">
                        {row.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 font-mono tabular-nums text-[11px] shrink-0">
                      <span className="text-teal-800">
                        {row.scores.successProbability}% ok
                      </span>
                      <span className="text-red-700">
                        {row.scores.ethicalRisk}% risk
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
