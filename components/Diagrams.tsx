/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Play, RotateCcw, Activity, HelpCircle, AlertTriangle, ShieldCheck, Info, Zap, Save, Check, Share2, Link2, X, ShieldAlert } from 'lucide-react';
import { GeneticTerm } from './GeneticTermOverlay';
import { useFirebase } from './FirebaseProvider';
import { buildShareUrl, copyTextToClipboard } from '../utils/shareState';
import { GeneticAgeCalculator } from './GeneticAgeCalculator';
import { EditHistoryTimeline, GenomeEditStep } from './EditHistoryTimeline';
import { evaluateGenomeProfile } from '../utils/genomeMetrics';

// --- TYPE DECLARATIONS ---
export interface GeneInfo {
  id: string;
  name: string;
  geneName: string;
  chromosome: string;
  source: string;
  superpower: string;
  description: string;
  yValue: number; // Significance value on Manhattan plot
  impact: {
    oxygen: number;
    bones: number;
    sleep: number;
    pain: number;
    speed: number;
    buoyancy: number;
  };
}

// 6 Target Superhuman Genes based on the article
export const SUPERHUMAN_GENES: GeneInfo[] = [
  {
    id: 'epas1',
    name: 'High-Altitude Oxygen Efficiency',
    geneName: 'EPAS1',
    chromosome: 'Chr 2',
    source: 'Denisovan Introgression',
    superpower: 'Thin, efficient blood in hypoxic conditions',
    description: 'Prevents extreme red blood cell overproduction at high altitudes, keeping blood thin and preventing clots/strains while utilizing oxygen with maximum biological efficiency.',
    yValue: 9.8,
    impact: { oxygen: 90, bones: 0, sleep: 0, pain: 0, speed: 10, buoyancy: 0 }
  },
  {
    id: 'fam178b',
    name: 'Deep Sea CO₂ Buffering',
    geneName: 'FAM178B',
    chromosome: 'Chr 2',
    source: 'Denisovan Introgression',
    superpower: 'Blood pH balancing during breath-hold',
    description: 'Maintains blood pH balance by buffering toxic carbon dioxide build-up. Prevents the painful, panicked urge to breathe, allowing extreme underwater dives.',
    yValue: 8.2,
    impact: { oxygen: 85, bones: 0, sleep: 0, pain: 15, speed: 0, buoyancy: 0 }
  },
  {
    id: 'lrp5',
    name: 'Unbreakable Bones',
    geneName: 'LRP5',
    chromosome: 'Chr 11',
    source: 'Spontaneous Mutation (Gain-of-Function)',
    superpower: 'Hyper-dense, shatterproof skeletal structure',
    description: 'Triggers continuous bone density buildup without breakdown. Resulting in virtually unbreakable bones and zero osteoporosis risk, but significantly increases skeletal weight.',
    yValue: 7.9,
    impact: { oxygen: 0, bones: 100, sleep: 0, pain: 0, speed: -10, buoyancy: -60 }
  },
  {
    id: 'dec2',
    name: 'Super-Efficient Sleep',
    geneName: 'DEC2',
    chromosome: 'Chr 19',
    source: 'Spontaneous Mutation',
    superpower: 'Requires only 4-6 hours of sleep',
    description: 'Regulates wakefulness and circadian rhythm hormones, creating hyper-efficient sleep cycles. Individuals wake fully refreshed and energetic after minimal sleep with zero side effects.',
    yValue: 8.9,
    impact: { oxygen: 10, bones: 0, sleep: 95, pain: 0, speed: 10, buoyancy: 0 }
  },
  {
    id: 'faahout',
    name: 'Congenital Pain/Anxiety Immunity',
    geneName: 'FAAH-OUT',
    chromosome: 'Chr 1',
    source: 'Spontaneous Microdeletion',
    superpower: 'Feels zero pain, anxiety, or panic',
    description: 'Blocks breakdown of anandamide (the "bliss molecule"), flooding the system with endorphin-like effects. Causes complete immunity to physical pain, anxiety, and fast, low-scar healing.',
    yValue: 8.5,
    impact: { oxygen: 0, bones: 0, sleep: 10, pain: 100, speed: 0, buoyancy: 0 }
  },
  {
    id: 'actn3',
    name: 'Explosive Sprinter Muscle',
    geneName: 'ACTN3',
    chromosome: 'Chr 11',
    source: 'Explosive Fast-Twitch Muscle',
    superpower: 'Maximum fast-twitch muscle contraction power',
    description: 'Produces alpha-actinin-3, a protein exclusive to fast-twitch fibers. Supercharges muscular force for explosive, lightning-fast bursts of power and sprinting acceleration.',
    yValue: 8.1,
    impact: { oxygen: -20, bones: 15, sleep: 0, pain: 0, speed: 95, buoyancy: -10 }
  }
];

// --- 1. INTERACTIVE INTROGRESSION DIAGRAM ---
export const AdaptiveIntrogressionDiagram: React.FC = () => {
  const [activeStep, setActiveStep] = useState<number>(0);

  const steps = [
    {
      title: '1. Ancient Encounter',
      subtitle: '50,000 Years Ago',
      desc: 'As modern humans migrated out of Africa into Eurasia, they encountered and interbred with Denisovans (extinct cousin species). In doing so, modern humans inherited fragments of ancient DNA.',
      visual: (
        <div className="relative w-full h-40 bg-stone-900 rounded-lg flex items-center justify-center overflow-hidden border border-stone-800">
          <div className="absolute top-0 left-0 text-[9px] font-mono p-2 text-stone-500">EURASIAN HYBRIDIZATION REGION</div>
          {/* Visualizing Interbreeding */}
          <div className="flex items-center gap-12 relative z-10">
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 rounded-full bg-blue-600/30 border-2 border-blue-500 flex items-center justify-center text-white text-[10px] font-bold animate-pulse">Sapiens</div>
              <span className="text-[10px] text-stone-400 mt-2">Modern Ancestors</span>
            </div>
            
            <div className="h-0.5 w-16 bg-gradient-to-r from-blue-500 via-purple-500 to-red-500 relative flex items-center justify-center">
              <span className="absolute text-[10px] text-purple-300 font-bold bg-stone-900 px-1 border border-stone-800 rounded -top-3">Admixture</span>
            </div>

            <div className="flex flex-col items-center">
              <div className="w-12 h-12 rounded-full bg-red-600/30 border-2 border-red-500 flex items-center justify-center text-white text-[10px] font-bold animate-pulse">Denisovan</div>
              <span className="text-[10px] text-stone-400 mt-2">Extinct Hominins</span>
            </div>
          </div>
          <div className="absolute bottom-3 text-xs font-serif text-purple-200">Recombination delivers EPAS1 & FAM178B variants</div>
        </div>
      )
    },
    {
      title: '2. Geographical Splitting',
      subtitle: '40,000 Years Ago',
      desc: 'Sapiens populations split and migrated. One group crossed into the frigid, low-oxygen Tibetan Plateau. Another migrated to Southeast Asia, taking up a maritime, coastal existence (ancestral Bajau).',
      visual: (
        <div className="relative w-full h-40 bg-stone-900 rounded-lg flex items-center justify-center overflow-hidden border border-stone-800">
          <div className="absolute top-0 left-0 text-[9px] font-mono p-2 text-stone-500">DIVERGENT MIGRATIONS</div>
          
          <div className="flex justify-around w-full px-6 relative z-10">
            <div className="flex flex-col items-center">
              <div className="text-xl">🏔️</div>
              <span className="text-xs font-bold text-sky-400">Tibetan Plateau</span>
              <span className="text-[10px] text-stone-400">Extreme Altitude</span>
            </div>
            <div className="flex flex-col items-center justify-center text-stone-500">
              <div className="text-sm">← (Eurasian Hub) →</div>
            </div>
            <div className="flex flex-col items-center">
              <div className="text-xl">🌊</div>
              <span className="text-xs font-bold text-teal-400">S.E. Asian Coasts</span>
              <span className="text-[10px] text-stone-400">Deep-Sea Diving</span>
            </div>
          </div>
          <div className="absolute bottom-3 text-xs font-serif text-stone-300">Dormant genes carried to the absolute limits of survival</div>
        </div>
      )
    },
    {
      title: '3. Adaptive Selection',
      subtitle: '10,000 Years Ago - Present',
      desc: 'Natural selection acts like a sieve. In thin mountain air, those with the Denisovan EPAS1 gene survive without thickened blood. In coastal waters, those with the Denisovan FAM178B gene dive deeper for food. Non-carriers face extreme biological strains.',
      visual: (
        <div className="relative w-full h-40 bg-stone-900 rounded-lg flex flex-col items-center justify-center overflow-hidden border border-stone-800 px-4">
          <div className="absolute top-0 left-0 text-[9px] font-mono p-2 text-stone-500">ADAPTIVE INTROGRESSION SELECTION</div>
          <div className="grid grid-cols-2 gap-6 w-full text-center relative z-10">
            <div className="border border-sky-900/30 bg-sky-950/20 p-2 rounded">
              <div className="text-[11px] font-bold text-sky-400">EPAS1 Variant (Tibetans)</div>
              <div className="text-[9px] text-stone-300 mt-1">Saves from altitude hypoxia. Spreads to 90%+ of population.</div>
            </div>
            <div className="border border-teal-900/30 bg-teal-950/20 p-2 rounded">
              <div className="text-[11px] font-bold text-teal-400">FAM178B Variant (Bajau)</div>
              <div className="text-[9px] text-stone-300 mt-1">Buffers CO2 toxicity. Spreads to dive-reliant sea nomads.</div>
            </div>
          </div>
        </div>
      )
    }
  ];

  return (
    <div className="flex flex-col p-6 bg-white rounded-xl shadow-sm border border-stone-200 w-full max-w-2xl mx-auto my-6">
      <h3 className="font-serif text-xl mb-1 text-stone-900 text-center">Adaptive Introgression: Sky & Sea</h3>
      <p className="text-xs text-stone-500 mb-6 text-center">
        How ancient Denisovan genomes gave modern humans "pre-packaged" evolutionary advantages.
      </p>

      {/* Step Buttons */}
      <div className="grid grid-cols-3 gap-2 mb-6">
        {steps.map((step, idx) => (
          <button
            key={idx}
            onClick={() => setActiveStep(idx)}
            className={`py-2 px-1 text-center rounded-lg border text-xs font-medium transition-all ${activeStep === idx ? 'bg-stone-900 text-white border-stone-900 shadow-sm' : 'bg-stone-50 text-stone-500 border-stone-200 hover:bg-stone-100'}`}
          >
            <div className="font-bold text-[9px] uppercase text-stone-400">{step.subtitle}</div>
            <div className="truncate">{step.title.split('. ')[1]}</div>
          </button>
        ))}
      </div>

      {/* Visual Canvas Area */}
      <div className="mb-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeStep}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {steps[activeStep].visual}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Narrative block */}
      <div className="bg-stone-50 p-4 rounded-lg border border-stone-200 min-h-[96px] flex flex-col justify-center">
        <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400 mb-1">Historical Dynamics:</div>
        <p className="text-xs text-stone-600 leading-relaxed">{steps[activeStep].desc}</p>
      </div>
    </div>
  );
};

// --- 2. INTERACTIVE MANHATTAN PLOT DIAGRAM ---
export const ManhattanPlotDiagram: React.FC<{
  onSelectGene: (gene: GeneInfo) => void;
  selectedGene: GeneInfo | null;
  activeLabGenes?: string[];
}> = ({ onSelectGene, selectedGene, activeLabGenes = [] }) => {
  const [hoveredNode, setHoveredNode] = useState<GeneInfo | null>(null);
  const [copiedGwasLink, setCopiedGwasLink] = useState(false);

  const handleCopyGwasShareLink = async () => {
    const shareUrl = buildShareUrl({
      genes: activeLabGenes,
      gwasGeneId: selectedGene?.id ?? null,
      section: 'gwas',
    });
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopiedGwasLink(true);
      window.setTimeout(() => setCopiedGwasLink(false), 2400);
    }
  };

  // Generate background noise points for the Manhattan plot to look real
  const [backgroundPoints] = useState(() => {
    const points: Array<{ chr: number; y: number; xOffset: number }> = [];
    for (let chr = 1; chr <= 23; chr++) {
      const numPoints = Math.floor(Math.random() * 12) + 6;
      for (let i = 0; i < numPoints; i++) {
        points.push({
          chr,
          y: Math.random() * 3.8 + 0.5, // Well below standard significance threshold of 5.0
          xOffset: 10 + Math.random() * 80 // Spread horizontally
        });
      }
    }
    return points;
  });

  return (
    <div className="flex flex-col p-6 bg-stone-950 text-stone-100 rounded-xl border border-stone-800 shadow-xl my-6 w-full max-w-3xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-4">
        <div>
          <h3 className="font-serif text-xl text-nobel-gold">Genome-Wide Association Study (GWAS)</h3>
          <p className="text-stone-400 text-xs mt-1">
            Manhattan Plot: Tall peaks represent genetic variants with high statistical correlation to extreme{' '}
            <GeneticTerm termKey="phenotype" variant="dark">phenotypes</GeneticTerm>.
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopyGwasShareLink}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-200 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0"
        >
          {copiedGwasLink ? <Check size={13} className="text-emerald-400" /> : <Share2 size={13} />}
          <span>{copiedGwasLink ? 'Link Copied' : 'Copy Share Link'}</span>
        </button>
      </div>

      {/* Plot Area */}
      <div className="relative w-full h-64 border-b border-l border-stone-700 bg-stone-900/40 rounded p-4 flex flex-col justify-between mt-2">
        {/* Horizontal Threshold Line at Y = 5.0 */}
        <div className="absolute left-0 right-0 h-[1px] bg-red-500/60 border-t border-dashed border-red-500 z-10" style={{ bottom: '50%' }}>
          <span className="absolute right-2 -top-4 text-[8px] font-mono text-red-400 tracking-wider">GENOME-WIDE SIGNIFICANCE THRESHOLD (-log10 p = 5.0)</span>
        </div>

        {/* Y Axis grid lines */}
        <div className="absolute inset-0 p-4 flex flex-col justify-between pointer-events-none opacity-5">
          <div className="w-full h-[1px] bg-stone-300"></div>
          <div className="w-full h-[1px] bg-stone-300"></div>
          <div className="w-full h-[1px] bg-stone-300"></div>
          <div className="w-full h-[1px] bg-stone-300"></div>
        </div>

        {/* Plot Graph Container */}
        <div className="relative w-full h-full flex items-end">
          {/* Background scatter noise */}
          {backgroundPoints.map((pt, i) => {
            const leftPercent = ((pt.chr - 1) / 23) * 94 + (pt.xOffset / 100) * 3;
            const bottomPercent = (pt.y / 10) * 100;
            return (
              <div
                key={`bg-${i}`}
                className="absolute w-1 h-1 bg-stone-600 rounded-full opacity-40 pointer-events-none"
                style={{ left: `${leftPercent}%`, bottom: `${bottomPercent}%` }}
              />
            );
          })}

          {/* Spikes / Target Genes */}
          {SUPERHUMAN_GENES.map((gene) => {
            // Extract numerical chromosome number
            const chrNum = parseInt(gene.chromosome.replace('Chr ', '')) || 23;
            // Map horizontal index
            const leftPercent = ((chrNum - 1) / 23) * 94 + 2;
            const bottomPercent = (gene.yValue / 10) * 100;
            
            const isSelected = selectedGene?.id === gene.id;
            const isHovered = hoveredNode?.id === gene.id;

            return (
              <div key={gene.id}>
                {/* Vertical Line Spike representation */}
                <div 
                  className={`absolute w-[2px] transition-all duration-300 pointer-events-none ${isSelected ? 'bg-nobel-gold/50' : 'bg-stone-800'}`}
                  style={{ left: `${leftPercent}%`, bottom: 0, height: `${bottomPercent}%` }}
                />

                {/* Interactive Clickable Node */}
                <button
                  onClick={() => onSelectGene(gene)}
                  onMouseEnter={() => setHoveredNode(gene)}
                  onMouseLeave={() => setHoveredNode(null)}
                  className={`absolute w-3 h-3 -ml-1 -mb-1 rounded-full border transition-all duration-200 z-20 ${isSelected ? 'bg-nobel-gold border-white scale-125 shadow-[0_0_12px_#C5A059]' : 'bg-red-500 border-stone-950 hover:bg-nobel-gold hover:scale-125'}`}
                  style={{ left: `${leftPercent}%`, bottom: `${bottomPercent}%` }}
                />
              </div>
            );
          })}
        </div>

        {/* X Axis Chromosome Labels */}
        <div className="absolute left-0 right-0 -bottom-6 flex justify-between px-2 text-[8px] font-mono text-stone-500">
          <span>Chr 1</span>
          <span>Chr 4</span>
          <span>Chr 8</span>
          <span>Chr 11</span>
          <span>Chr 15</span>
          <span>Chr 19</span>
          <span>Chr 23 (X)</span>
        </div>
      </div>

      {/* Details Box */}
      <div className="mt-8 bg-stone-900 border border-stone-800 rounded-lg p-4 min-h-[140px] relative overflow-hidden transition-all duration-300">
        <AnimatePresence mode="wait">
          {selectedGene ? (
            <motion.div
              key={selectedGene.id}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 z-10 relative"
            >
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                  <span className="text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 bg-nobel-gold text-stone-950 rounded font-sans">{selectedGene.chromosome}</span>
                  <span className="text-xs font-mono font-bold text-stone-300">Gene: {selectedGene.geneName}</span>
                  <span className="text-[10px] text-stone-400 font-serif italic">({selectedGene.source})</span>
                </div>
                <h4 className="font-serif text-lg text-white font-medium">{selectedGene.name}</h4>
                <p className="text-xs text-stone-400 mt-2 leading-relaxed">{selectedGene.description}</p>
                <div className="text-[10px] font-mono text-nobel-gold mt-2 font-bold uppercase tracking-wider">
                  SUPERPOWER: {selectedGene.superpower}
                </div>
              </div>
              
              <div className="flex flex-col items-center justify-center p-3 border border-stone-800 bg-stone-950 rounded-lg text-center shrink-0 w-24">
                <div className="text-[8px] font-mono uppercase tracking-wider text-stone-500 leading-tight">P-Value Significance</div>
                <div className="text-2xl font-serif text-nobel-gold font-bold mt-1">10<sup className="text-xs">-{selectedGene.yValue.toFixed(0)}</sup></div>
                <span className="text-[9px] font-mono text-green-500 font-bold mt-1">★ EXTREME</span>
              </div>
            </motion.div>
          ) : hoveredNode ? (
            <div className="flex flex-col h-full justify-center">
              <h4 className="text-sm font-mono text-stone-300">Peak: Chromosome {hoveredNode.chromosome} ({hoveredNode.geneName})</h4>
              <p className="text-xs text-stone-500 mt-1">Click this signal node to extract physical adaptation details.</p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center text-center h-28">
              <Info className="text-stone-600 mb-2" size={24} />
              <p className="text-xs text-stone-400 max-w-sm">
                Click any of the high <span className="text-red-400 font-bold">red peaks</span> in the Manhattan plot skyline to analyze specific superhuman genetic mutations.
              </p>
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

// --- 3. GENE LAB SIMULATOR (COMBINATION & CRISPR LAB) ---
export interface GeneLabSimulatorProps {
  selectedGenes?: string[];
  onChangeSelectedGenes?: (genes: string[]) => void;
  activeGwasGeneId?: string | null;
}

interface BiologicalConflict {
  id: string;
  title: string;
  severity: 'Critical Trade-off' | 'High Risk';
  synergyPenalty: number;
  conflictingGenes: string[];
  summary: string;
  evolutionaryReason: string;
}

function evaluateBiologicalConflicts(selectedGenes: string[]): BiologicalConflict[] {
  const conflicts: BiologicalConflict[] = [];

  // 1. Inertial Acceleration Conflict (ACTN3 sprinter + LRP5 hyper-dense bone mass)
  if (selectedGenes.includes('actn3') && selectedGenes.includes('lrp5')) {
    conflicts.push({
      id: 'actn3-lrp5',
      title: 'Inertial Acceleration Conflict',
      severity: 'Critical Trade-off',
      synergyPenalty: 25,
      conflictingGenes: ['actn3', 'lrp5'],
      summary:
        'Combining explosive ACTN3 fast-twitch fibers with hyper-dense LRP5 bone mass pits maximal acceleration against heavy skeletal inertia.',
      evolutionaryReason:
        'Sprinting efficiency requires a high power-to-weight ratio. Heavy, calcified limb bones sharply raise rotational inertia and transmit extreme shear forces across tendons during explosive starts.',
    });
  }

  // 2. Sinking Sprinter Paradox (LRP5 bone density + FAM178B diving)
  if (selectedGenes.includes('lrp5') && selectedGenes.includes('fam178b')) {
    conflicts.push({
      id: 'lrp5-fam178b',
      title: 'The Sinking Sprinter Paradox',
      severity: 'Critical Trade-off',
      synergyPenalty: 30,
      conflictingGenes: ['lrp5', 'fam178b'],
      summary:
        'Heavy LRP5 skeletal density destroys natural aquatic buoyancy, forcing constant muscular strain to stay afloat.',
      evolutionaryReason:
        'Negative ballast accelerates oxygen consumption underwater, directly neutralizing the breath-hold CO₂ buffering conferred by FAM178B.',
    });
  }

  // 3. Oxygen Paradox (ACTN3 sprinter fast-twitch + EPAS1 altitude or FAM178B diving)
  if (
    selectedGenes.includes('actn3') &&
    (selectedGenes.includes('epas1') || selectedGenes.includes('fam178b'))
  ) {
    const oxyGenes = ['actn3'];
    if (selectedGenes.includes('epas1')) oxyGenes.push('epas1');
    if (selectedGenes.includes('fam178b')) oxyGenes.push('fam178b');
    conflicts.push({
      id: 'actn3-oxygen',
      title: 'The Oxygen Paradox',
      severity: 'Critical Trade-off',
      synergyPenalty: 30,
      conflictingGenes: oxyGenes,
      summary:
        'Explosive fast-twitch ACTN3 fibers rapidly consume oxygen and ATP, colliding with hypoxic conservation pathways.',
      evolutionaryReason:
        'High-altitude (EPAS1) and deep-dive (FAM178B) survival depend on slow, oxygen-sparing oxidative metabolism that cannot sustain anaerobic fast-twitch burn.',
    });
  }

  // 4. Undetected Tissue Failure (FAAH-OUT no-pain + high-stress physical alleles)
  if (
    selectedGenes.includes('faahout') &&
    (selectedGenes.includes('actn3') ||
      selectedGenes.includes('fam178b') ||
      selectedGenes.includes('lrp5'))
  ) {
    const painGenes = ['faahout'];
    if (selectedGenes.includes('actn3')) painGenes.push('actn3');
    if (selectedGenes.includes('lrp5')) painGenes.push('lrp5');
    if (selectedGenes.includes('fam178b')) painGenes.push('fam178b');
    conflicts.push({
      id: 'faahout-trauma',
      title: 'Silent Tissue Failure Warning',
      severity: 'High Risk',
      synergyPenalty: 15,
      conflictingGenes: painGenes,
      summary:
        'Disabling nociception (FAAH-OUT) removes biological warning signals needed to limit high-force physical exertion.',
      evolutionaryReason:
        'Without acute pain alarms, explosive muscle tears (ACTN3), heavy joint loads (LRP5), or deep-water barotrauma (FAM178B) accumulate unnoticed into catastrophic injury.',
    });
  }

  return conflicts;
}

export const GeneLabSimulator: React.FC<GeneLabSimulatorProps> = ({
  selectedGenes: controlledGenes,
  onChangeSelectedGenes,
  activeGwasGeneId = null,
}) => {
  const { user, saveGenome, savedGenomes } = useFirebase();
  const [internalGenes, setInternalGenes] = useState<string[]>([]);
  const selectedGenes = controlledGenes ?? internalGenes;
  const setSelectedGenes = (updater: string[] | ((prev: string[]) => string[])) => {
    const next = typeof updater === 'function' ? updater(selectedGenes) : updater;
    if (onChangeSelectedGenes) {
      onChangeSelectedGenes(next);
    } else {
      setInternalGenes(next);
    }
  };

  const [profileLabel, setProfileLabel] = useState<string>('');
  const [profileNotes, setProfileNotes] = useState<string>('');
  const [savingProfile, setSavingProfile] = useState<boolean>(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copiedShareUrl, setCopiedShareUrl] = useState<boolean>(false);
  const [showShareUrlBar, setShowShareUrlBar] = useState<boolean>(false);
  const [conflictOverlayOpen, setConflictOverlayOpen] = useState<boolean>(false);
  const [editHistory, setEditHistory] = useState<GenomeEditStep[]>([]);
  const prevConflictIdsRef = useRef<string[]>([]);
  const prevGenesRef = useRef<string[]>(selectedGenes);
  const nextStepNumberRef = useRef<number>(1);
  const pendingActionLabelRef = useRef<{ action: GenomeEditStep['action']; label: string } | null>(null);

  const activeConflicts = useMemo(
    () => evaluateBiologicalConflicts(selectedGenes),
    [selectedGenes]
  );

  const conflictingGeneSet = useMemo(() => {
    const set = new Set<string>();
    activeConflicts.forEach((c) => c.conflictingGenes.forEach((g) => set.add(g)));
    return set;
  }, [activeConflicts]);

  const compIndex = useMemo(() => {
    const penalty = activeConflicts.reduce((sum, c) => sum + c.synergyPenalty, 0);
    return Math.max(10, 100 - penalty);
  }, [activeConflicts]);

  const metrics = useMemo(() => {
    const baseMetrics = { oxygen: 30, bones: 30, sleep: 30, pain: 30, speed: 30, buoyancy: 50 };
    selectedGenes.forEach((geneId) => {
      const gene = SUPERHUMAN_GENES.find((g) => g.id === geneId);
      if (gene) {
        baseMetrics.oxygen = Math.max(0, Math.min(100, baseMetrics.oxygen + gene.impact.oxygen));
        baseMetrics.bones = Math.max(0, Math.min(100, baseMetrics.bones + gene.impact.bones));
        baseMetrics.sleep = Math.max(0, Math.min(100, baseMetrics.sleep + gene.impact.sleep));
        baseMetrics.pain = Math.max(0, Math.min(100, baseMetrics.pain + gene.impact.pain));
        baseMetrics.speed = Math.max(0, Math.min(100, baseMetrics.speed + gene.impact.speed));
        baseMetrics.buoyancy = Math.max(0, Math.min(100, baseMetrics.buoyancy + gene.impact.buoyancy));
      }
    });
    // Reflect ACTN3 + LRP5 inertial speed drag in live output
    if (selectedGenes.includes('actn3') && selectedGenes.includes('lrp5')) {
      baseMetrics.speed = Math.max(15, baseMetrics.speed - 25);
    }
    return baseMetrics;
  }, [selectedGenes]);

  // Automatically trigger the Biological Conflict Warning overlay when a NEW conflict is introduced
  useEffect(() => {
    const currentIds = activeConflicts.map((c) => c.id);
    const prevIds = prevConflictIdsRef.current;
    const hasNewConflict = currentIds.some((id) => !prevIds.includes(id));

    if (hasNewConflict) {
      setConflictOverlayOpen(true);
    } else if (currentIds.length === 0) {
      setConflictOverlayOpen(false);
    }
    prevConflictIdsRef.current = currentIds;
  }, [activeConflicts]);

  // Record every genetic edit transition and its Biological Conflict Warning delta
  useEffect(() => {
    const prev = prevGenesRef.current;
    const prevSet = new Set(prev);
    const nextSet = new Set(selectedGenes);
    const sameLength = prev.length === selectedGenes.length;
    const unchanged = sameLength && prev.every((g) => nextSet.has(g));
    if (unchanged) return;

    const added = selectedGenes.filter((g) => !prevSet.has(g));
    const removed = prev.filter((g) => !nextSet.has(g));

    let action: GenomeEditStep['action'] = 'load';
    let subjectLabel = 'Saved Profile';

    if (pendingActionLabelRef.current) {
      action = pendingActionLabelRef.current.action;
      subjectLabel = pendingActionLabelRef.current.label;
      pendingActionLabelRef.current = null;
    } else if (selectedGenes.length === 0) {
      action = 'reset';
      subjectLabel = 'Baseline Reset';
    } else if (added.length === 1 && removed.length === 0) {
      action = 'add';
      subjectLabel =
        SUPERHUMAN_GENES.find((g) => g.id === added[0])?.geneName ?? added[0].toUpperCase();
    } else if (removed.length === 1 && added.length === 0) {
      action = 'remove';
      subjectLabel =
        SUPERHUMAN_GENES.find((g) => g.id === removed[0])?.geneName ?? removed[0].toUpperCase();
    } else {
      action = 'load';
      subjectLabel = `${selectedGenes.length}-Gene Preset`;
    }

    const prevEval = evaluateGenomeProfile(prev);
    const nextEval = evaluateGenomeProfile(selectedGenes);
    const prevConflictIds = new Set(prevEval.conflicts.map((c) => c.id));
    const nextConflictIds = new Set(nextEval.conflicts.map((c) => c.id));

    const triggeredConflicts = nextEval.conflicts.filter((c) => !prevConflictIds.has(c.id));
    const resolvedConflicts = prevEval.conflicts.filter((c) => !nextConflictIds.has(c.id));

    const now = new Date();
    const timestampLabel = now.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });

    const stepNumber = nextStepNumberRef.current;
    nextStepNumberRef.current += 1;

    const entry: GenomeEditStep = {
      id: `step_${stepNumber}_${now.getTime()}`,
      stepNumber,
      timestampLabel,
      action,
      subjectLabel,
      resultingGenes: [...selectedGenes],
      synergyIndex: nextEval.synergyIndex,
      activeConflicts: nextEval.conflicts,
      triggeredConflicts,
      resolvedConflicts,
    };

    setEditHistory((curr) => [...curr.slice(-19), entry]);
    prevGenesRef.current = [...selectedGenes];
  }, [selectedGenes]);

  const handleRestoreTimelineStep = (geneIds: string[], stepNumber: number) => {
    pendingActionLabelRef.current = {
      action: 'load',
      label: `Step #${stepNumber} Snapshot`,
    };
    setSelectedGenes([...geneIds]);
  };

  const handleClearHistory = () => {
    setEditHistory([]);
    nextStepNumberRef.current = 1;
  };

  // Support Escape key dismissal for the conflict overlay
  useEffect(() => {
    if (!conflictOverlayOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConflictOverlayOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [conflictOverlayOpen]);

  const shareUrl = useMemo(
    () =>
      buildShareUrl({
        genes: selectedGenes,
        gwasGeneId: activeGwasGeneId,
        section: 'crispr',
      }),
    [selectedGenes, activeGwasGeneId]
  );

  const handleCopyShareLink = async () => {
    setShowShareUrlBar(true);
    const copied = await copyTextToClipboard(shareUrl);
    if (copied) {
      setCopiedShareUrl(true);
      window.setTimeout(() => setCopiedShareUrl(false), 2400);
    }
  };

  const handleToggleGene = (id: string) => {
    setSaveMessage(null);
    setSaveError(null);
    setSelectedGenes((prev) =>
      prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id]
    );
  };

  const handleRemoveConflictingGene = (geneId: string) => {
    setSelectedGenes((prev) => prev.filter((g) => g !== geneId));
  };

  const handleClear = () => {
    setSelectedGenes([]);
    setProfileLabel('');
    setProfileNotes('');
    setSaveMessage(null);
    setSaveError(null);
    setConflictOverlayOpen(false);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedGenes.length === 0) return;
    setSavingProfile(true);
    setSaveError(null);
    setSaveMessage(null);
    try {
      const defaultLabel = selectedGenes
        .map((id) => SUPERHUMAN_GENES.find((g) => g.id === id)?.geneName || id)
        .join(' + ');
      const createdId = await saveGenome({
        label: profileLabel.trim() || defaultLabel,
        geneIds: selectedGenes,
        synergyIndex: compIndex,
        notes: profileNotes.trim(),
      });
      if (createdId) {
        setProfileLabel('');
        setProfileNotes('');
        setSaveMessage('Saved to your Research Notebook.');
      }
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Unable to save genome profile.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="relative flex flex-col p-6 bg-white rounded-xl shadow-sm border border-stone-200 w-full max-w-3xl mx-auto my-6">
      {/* Dynamic Biological Conflict Warning UI Overlay */}
      <AnimatePresence>
        {conflictOverlayOpen && activeConflicts.length > 0 && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="biological-conflict-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="absolute inset-0 z-30 bg-stone-950/55 backdrop-blur-[3px] rounded-xl flex items-center justify-center p-4 sm:p-6"
            onClick={() => setConflictOverlayOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white border border-red-200 rounded-xl shadow-2xl overflow-hidden max-h-[90%] flex flex-col"
            >
              {/* Overlay Header */}
              <div className="px-5 py-4 bg-red-50/80 border-b border-red-200/80 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert size={18} className="text-red-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[11px] font-mono text-red-700">
                      Biological Conflict Warning · {activeConflicts.length}{' '}
                      {activeConflicts.length === 1 ? 'Incompatibility' : 'Incompatibilities'}
                    </p>
                    <h4
                      id="biological-conflict-title"
                      className="font-serif text-lg font-semibold text-stone-900 leading-snug mt-0.5"
                    >
                      Mutually Exclusive Genetic Combination
                    </h4>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setConflictOverlayOpen(false)}
                  aria-label="Close biological conflict warning"
                  className="p-1.5 text-stone-500 hover:text-stone-900 rounded-lg hover:bg-red-100/70 transition-colors"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Conflict Details List */}
              <div className="px-5 py-4 space-y-4 overflow-y-auto">
                {activeConflicts.map((conflict) => {
                  const geneObjects = conflict.conflictingGenes
                    .map((gid) => SUPERHUMAN_GENES.find((g) => g.id === gid))
                    .filter((g): g is GeneInfo => Boolean(g));

                  return (
                    <div
                      key={conflict.id}
                      className="p-4 bg-stone-50 border border-stone-200 rounded-lg space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-serif font-semibold text-stone-900">
                            {conflict.title}
                          </div>
                          <div className="text-[11px] font-mono text-stone-500 mt-0.5">
                            {geneObjects.map((g) => g.geneName).join(' × ')} · {conflict.severity}
                          </div>
                        </div>
                        <span className="text-xs font-mono font-semibold tabular-nums text-red-700 shrink-0">
                          -{conflict.synergyPenalty}% synergy
                        </span>
                      </div>

                      <p className="text-xs text-stone-700 leading-relaxed">
                        {conflict.summary}
                      </p>
                      <p className="text-[11px] text-stone-500 leading-relaxed border-t border-stone-200/70 pt-2">
                        <span className="font-medium text-stone-700">Why nature disallows this: </span>
                        {conflict.evolutionaryReason}
                      </p>

                      {/* Direct One-Click Conflict Resolution Buttons */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {geneObjects.map((gene) => (
                          <button
                            key={gene.id}
                            type="button"
                            onClick={() => handleRemoveConflictingGene(gene.id)}
                            className="px-3 py-1.5 bg-white hover:bg-stone-100 border border-stone-300 text-stone-800 text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
                          >
                            Remove {gene.geneName}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Overlay Footer */}
              <div className="px-5 py-3.5 bg-stone-50 border-t border-stone-200 flex items-center justify-between gap-3">
                <span className="text-xs font-mono tabular-nums text-stone-500">
                  Synergy Index: <strong className="text-red-700">{compIndex}%</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setConflictOverlayOpen(false)}
                  className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
                >
                  Keep Spliced &amp; Inspect Trade-offs
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
        <div>
          <h3 className="font-serif text-xl font-medium text-stone-900">CRISPR Splicing & Compatibility Simulator</h3>
          <p className="text-xs text-stone-500 mt-1 max-w-lg">
            Test the biological boundaries of human genetic modification. Splice different mutations together, watch physical trade-offs, and share your exact configuration link.
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopyShareLink}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-stone-100 hover:bg-stone-200/80 border border-stone-200 text-stone-800 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 self-start"
        >
          {copiedShareUrl ? <Check size={14} className="text-teal-700" /> : <Share2 size={14} />}
          <span>{copiedShareUrl ? 'Link Copied' : 'Copy Share Link'}</span>
        </button>
      </div>

      {/* Selectable Share URL Preview Bar */}
      {showShareUrlBar && (
        <div className="mb-5 p-3 bg-stone-50 border border-stone-200 rounded-lg flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="flex items-center gap-2 text-xs text-stone-500 shrink-0">
            <Link2 size={14} className="text-stone-400" />
            <span className="font-medium text-stone-700">Shareable URL</span>
          </div>
          <input
            type="text"
            readOnly
            value={shareUrl}
            aria-label="Shareable genome configuration URL"
            onFocus={(e) => e.currentTarget.select()}
            onClick={(e) => e.currentTarget.select()}
            className="flex-1 px-2.5 py-1.5 text-[11px] font-mono bg-white border border-stone-200 rounded text-stone-600 focus:outline-none focus:border-stone-500"
          />
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="px-3 py-1.5 bg-stone-900 text-white text-xs font-medium rounded hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0"
          >
            {copiedShareUrl ? 'Copied' : 'Copy'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* Left Side: Interactive Toggles */}
        <div className="md:col-span-5 flex flex-col gap-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400 mb-1">Gene Splicing Vault</div>
          
          {SUPERHUMAN_GENES.map((gene) => {
            const isActive = selectedGenes.includes(gene.id);
            const hasConflict = isActive && conflictingGeneSet.has(gene.id);
            return (
              <button
                key={gene.id}
                type="button"
                onClick={() => handleToggleGene(gene.id)}
                className={`flex justify-between items-center p-3 rounded-lg border text-left transition-all ${
                  hasConflict
                    ? 'bg-stone-900 text-white border-red-500/80 shadow-sm ring-1 ring-red-400/50'
                    : isActive
                      ? 'bg-stone-900 text-white border-stone-900 shadow-sm ring-1 ring-nobel-gold/50'
                      : 'bg-stone-50 hover:bg-stone-100 border-stone-200 text-stone-700'
                }`}
              >
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider opacity-70 flex items-center gap-1.5">
                    <span>{gene.chromosome} • {gene.geneName}</span>
                    {hasConflict && (
                      <span className="text-red-300 font-semibold">· Conflict</span>
                    )}
                  </div>
                  <div className="text-xs font-bold font-serif leading-tight mt-0.5">{gene.name}</div>
                </div>
                
                <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                  hasConflict
                    ? 'border-red-400 bg-red-500/20 text-red-300'
                    : isActive
                      ? 'border-nobel-gold bg-nobel-gold/20 text-nobel-gold'
                      : 'border-stone-300 bg-white'
                }`}>
                  {hasConflict ? <AlertTriangle size={11} /> : isActive ? <Zap size={10} /> : <div className="w-1.5 h-1.5 bg-transparent rounded-full" />}
                </div>
              </button>
            );
          })}

          {selectedGenes.length > 0 && (
            <button 
              onClick={handleClear}
              className="mt-2 text-center text-xs text-stone-400 hover:text-stone-800 font-mono transition-colors py-1.5 border border-dashed border-stone-200 rounded"
            >
              Reset / Reset Genome
            </button>
          )}
        </div>

        {/* Right Side: Attributes and Live Simulator Result */}
        <div className="md:col-span-7 bg-stone-50 border border-stone-200 p-5 rounded-xl">
          {/* Header Indicators */}
          <div className="flex justify-between items-center border-b border-stone-200 pb-3 mb-4">
            <div>
              <div className="text-[9px] font-mono text-stone-400">GENOMIC PROFILE</div>
              <div className="text-sm font-bold font-serif text-stone-800">
                {selectedGenes.length === 0 ? "Baseline Lowlander Sapiens" : `Spliced Genome (${selectedGenes.length} Edits)`}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[9px] font-mono text-stone-400">MUTUAL SYNERGY INDEX</div>
              <div className={`text-sm font-bold font-mono ${compIndex > 70 ? 'text-green-600' : compIndex > 40 ? 'text-amber-500' : 'text-red-500 animate-pulse'}`}>
                {compIndex}% {compIndex > 70 ? '• Optimal' : compIndex > 40 ? '• Unstable' : '• Lethal Tradeoff'}
              </div>
            </div>
          </div>

          {/* Core Metrics Bars */}
          <div className="space-y-3">
            {[
              { label: "Oxygen Conservation (EPAS1 / FAM178B)", value: metrics.oxygen, color: "bg-blue-500" },
              { label: "Skeletal Density & Mass (LRP5)", value: metrics.bones, color: "bg-stone-600" },
              { label: "Sleep Cycle Efficiency (DEC2)", value: metrics.sleep, color: "bg-indigo-500" },
              { label: "Nociception Pain Immunity (FAAH-OUT)", value: metrics.pain, color: "bg-red-500" },
              { label: "Fast-Twitch Muscular Power (ACTN3)", value: metrics.speed, color: "bg-amber-500" },
              { label: "Static Buoyancy Level (Negative Sinking)", value: metrics.buoyancy, color: "bg-teal-500" }
            ].map((bar) => (
              <div key={bar.label}>
                <div className="flex justify-between text-[10px] text-stone-500 font-mono mb-0.5">
                  <span>{bar.label}</span>
                  <span className="font-bold">{bar.value}%</span>
                </div>
                <div className="w-full bg-stone-200 h-1.5 rounded-full overflow-hidden">
                  <motion.div
                    className={`h-full ${bar.color}`}
                    initial={{ width: '30%' }}
                    animate={{ width: `${bar.value}%` }}
                    transition={{ type: "spring", stiffness: 60, damping: 12 }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Dangers & Warnings Area */}
          <div className="mt-6">
            <AnimatePresence mode="wait">
              {activeConflicts.length > 0 ? (
                <motion.div
                  key="conflict-summary"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="bg-red-50 border border-red-200 p-3.5 rounded-lg space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[11px] font-mono text-red-800 font-semibold flex items-center gap-1.5">
                      <AlertTriangle size={13} />
                      <span>
                        Biological Conflict Warning ({activeConflicts.length})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setConflictOverlayOpen(true)}
                      className="text-[11px] font-medium text-red-800 underline underline-offset-2 hover:text-red-950 transition-colors whitespace-nowrap"
                    >
                      Open Warning Overlay
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {activeConflicts.map((conflict) => (
                      <p key={conflict.id} className="text-[11px] text-red-700 leading-snug">
                        <strong className="font-semibold">{conflict.title}:</strong>{' '}
                        {conflict.summary}
                      </p>
                    ))}
                  </div>
                </motion.div>
              ) : selectedGenes.length > 0 ? (
                <motion.div
                  key="splicing-stable"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="bg-teal-50/70 border border-teal-200 p-3.5 rounded-lg text-teal-900 text-[11px] leading-relaxed flex items-center gap-2"
                >
                  <ShieldCheck size={15} className="shrink-0 text-teal-700" />
                  <div>
                    <strong>Splicing Stable:</strong> The current combination shows no antagonistic biological trade-offs. The edited profile remains metabolically viable.
                  </div>
                </motion.div>
              ) : (
                <div className="border border-dashed border-stone-300 p-4 text-center rounded-lg text-stone-500 text-xs font-serif italic">
                  Select mutations from the Gene Splicing Vault to begin CRISPR recombination.
                </div>
              )}
            </AnimatePresence>
          </div>

          {/* Save Spliced Genome to Firestore */}
          {selectedGenes.length > 0 && (
            <form
              onSubmit={handleSaveProfile}
              className="mt-5 pt-4 border-t border-stone-200 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <label
                  htmlFor="genome-profile-label"
                  className="text-xs font-medium text-stone-700"
                >
                  Save to Research Notebook
                </label>
                {user && (
                  <span className="text-[11px] font-mono text-stone-400 tabular-nums">
                    {savedGenomes.length} saved
                  </span>
                )}
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="genome-profile-label"
                  type="text"
                  maxLength={80}
                  value={profileLabel}
                  onChange={(e) => setProfileLabel(e.target.value)}
                  placeholder="Profile name (e.g. Alpine Endurance)"
                  className="flex-1 px-3 py-2 text-xs bg-white border border-stone-200 rounded-lg text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-stone-500"
                />
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-stone-900 text-white text-xs font-medium rounded-lg hover:bg-stone-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  {saveMessage ? <Check size={13} /> : <Save size={13} />}
                  <span>
                    {savingProfile
                      ? 'Saving...'
                      : user
                        ? 'Save Profile'
                        : 'Sign in & Save'}
                  </span>
                </button>
              </div>
              <input
                type="text"
                maxLength={400}
                value={profileNotes}
                onChange={(e) => setProfileNotes(e.target.value)}
                placeholder="Optional observation notes..."
                aria-label="Optional observation notes"
                className="w-full px-3 py-1.5 text-xs bg-white border border-stone-200 rounded-lg text-stone-700 placeholder:text-stone-400 focus:outline-none focus:border-stone-500"
              />
              {saveMessage && (
                <p className="text-[11px] text-teal-700 font-medium">{saveMessage}</p>
              )}
              {saveError && (
                <p className="text-[11px] text-red-600">{saveError}</p>
              )}
            </form>
          )}
        </div>
      </div>

      {/* Sequential Genetic Edit Timeline & Conflict Triggers */}
      <EditHistoryTimeline
        steps={editHistory}
        currentGenes={selectedGenes}
        onRestoreStep={handleRestoreTimelineStep}
        onClearHistory={handleClearHistory}
      />

      {/* Genetic Age Calculator synced with active spliced mutations */}
      <GeneticAgeCalculator selectedGenes={selectedGenes} />
    </div>
  );
};
