/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SUPERHUMAN_GENES } from '../components/Diagrams';

export interface PhysiologicalMetrics {
  oxygen: number;
  bones: number;
  sleep: number;
  pain: number;
  speed: number;
  buoyancy: number;
}

export interface ConflictSummary {
  id: string;
  title: string;
  severity: 'Critical Trade-off' | 'High Risk';
  synergyPenalty: number;
  conflictingGenes: string[];
  summary: string;
}

export interface GenomeEvaluation {
  metrics: PhysiologicalMetrics;
  conflicts: ConflictSummary[];
  synergyIndex: number;
  agingPace: number;
  geneticAgeAt38: number;
  projectedDeltaAt80: number;
}

export const METRIC_DEFINITIONS: Array<{
  key: keyof PhysiologicalMetrics;
  label: string;
  shortLabel: string;
  unit: string;
}> = [
  { key: 'oxygen', label: 'Oxygen Conservation', shortLabel: 'Oxygen', unit: '%' },
  { key: 'bones', label: 'Skeletal Density', shortLabel: 'Bones', unit: '%' },
  { key: 'sleep', label: 'Sleep Efficiency', shortLabel: 'Sleep', unit: '%' },
  { key: 'pain', label: 'Pain Immunity', shortLabel: 'Pain Imm.', unit: '%' },
  { key: 'speed', label: 'Fast-Twitch Power', shortLabel: 'Power', unit: '%' },
  { key: 'buoyancy', label: 'Static Buoyancy', shortLabel: 'Buoyancy', unit: '%' },
];

const GENE_AGING_DELTAS: Record<string, number> = {
  epas1: -0.07,
  fam178b: -0.04,
  lrp5: -0.06,
  dec2: -0.05,
  faahout: 0.03,
  actn3: 0.04,
};

export function evaluateGenomeProfile(geneIds: string[]): GenomeEvaluation {
  const uniqueIds = Array.from(new Set(geneIds));

  const metrics: PhysiologicalMetrics = {
    oxygen: 30,
    bones: 30,
    sleep: 30,
    pain: 30,
    speed: 30,
    buoyancy: 50,
  };

  for (const geneId of uniqueIds) {
    const gene = SUPERHUMAN_GENES.find((g) => g.id === geneId);
    if (!gene) continue;
    metrics.oxygen = Math.max(0, Math.min(100, metrics.oxygen + gene.impact.oxygen));
    metrics.bones = Math.max(0, Math.min(100, metrics.bones + gene.impact.bones));
    metrics.sleep = Math.max(0, Math.min(100, metrics.sleep + gene.impact.sleep));
    metrics.pain = Math.max(0, Math.min(100, metrics.pain + gene.impact.pain));
    metrics.speed = Math.max(0, Math.min(100, metrics.speed + gene.impact.speed));
    metrics.buoyancy = Math.max(0, Math.min(100, metrics.buoyancy + gene.impact.buoyancy));
  }

  const conflicts: ConflictSummary[] = [];
  let agingRateDelta = uniqueIds.reduce(
    (sum, id) => sum + (GENE_AGING_DELTAS[id] ?? 0),
    0
  );

  if (uniqueIds.includes('actn3') && uniqueIds.includes('lrp5')) {
    metrics.speed = Math.max(15, metrics.speed - 25);
    conflicts.push({
      id: 'actn3-lrp5',
      title: 'Inertial Acceleration Conflict',
      severity: 'Critical Trade-off',
      synergyPenalty: 25,
      conflictingGenes: ['actn3', 'lrp5'],
      summary: 'Heavy LRP5 bone inertia drags down ACTN3 fast-twitch acceleration.',
    });
    agingRateDelta += 0.07;
  }

  if (uniqueIds.includes('lrp5') && uniqueIds.includes('fam178b')) {
    conflicts.push({
      id: 'lrp5-fam178b',
      title: 'The Sinking Sprinter Paradox',
      severity: 'Critical Trade-off',
      synergyPenalty: 30,
      conflictingGenes: ['lrp5', 'fam178b'],
      summary: 'Negative skeletal buoyancy increases oxygen drain during dives.',
    });
    agingRateDelta += 0.06;
  }

  if (
    uniqueIds.includes('actn3') &&
    (uniqueIds.includes('epas1') || uniqueIds.includes('fam178b'))
  ) {
    const oxyGenes = ['actn3'];
    if (uniqueIds.includes('epas1')) oxyGenes.push('epas1');
    if (uniqueIds.includes('fam178b')) oxyGenes.push('fam178b');
    conflicts.push({
      id: 'actn3-oxygen',
      title: 'The Oxygen Paradox',
      severity: 'Critical Trade-off',
      synergyPenalty: 30,
      conflictingGenes: oxyGenes,
      summary: 'High anaerobic oxygen burn opposes hypoxic conservation.',
    });
    agingRateDelta += 0.09;
  }

  if (
    uniqueIds.includes('faahout') &&
    (uniqueIds.includes('actn3') ||
      uniqueIds.includes('fam178b') ||
      uniqueIds.includes('lrp5'))
  ) {
    const painGenes = ['faahout'];
    if (uniqueIds.includes('actn3')) painGenes.push('actn3');
    if (uniqueIds.includes('lrp5')) painGenes.push('lrp5');
    if (uniqueIds.includes('fam178b')) painGenes.push('fam178b');
    conflicts.push({
      id: 'faahout-trauma',
      title: 'Silent Tissue Failure Warning',
      severity: 'High Risk',
      synergyPenalty: 15,
      conflictingGenes: painGenes,
      summary: 'Absent nociception masks repetitive high-force tissue injury.',
    });
    agingRateDelta += 0.11;
  }

  const totalPenalty = conflicts.reduce((sum, c) => sum + c.synergyPenalty, 0);
  const synergyIndex = Math.max(10, 100 - totalPenalty);
  const agingPace = Math.max(0.72, Math.min(1.38, Number((1 + agingRateDelta).toFixed(2))));
  const geneticAgeAt38 = Number((18 + 20 * agingPace).toFixed(1));
  const projectedDeltaAt80 = Number((62 * (agingPace - 1)).toFixed(1));

  return {
    metrics,
    conflicts,
    synergyIndex,
    agingPace,
    geneticAgeAt38,
    projectedDeltaAt80,
  };
}
