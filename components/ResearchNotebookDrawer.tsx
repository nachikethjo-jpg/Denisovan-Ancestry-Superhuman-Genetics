/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { X, Trash2, BookOpen, Dna, LogOut, ArrowUpRight, Share2, Check, GitCompareArrows, Radar, Printer } from 'lucide-react';
import { useFirebase } from './FirebaseProvider';
import { GENETIC_GLOSSARY } from './GeneticTermOverlay';
import { SUPERHUMAN_GENES } from './Diagrams';
import { buildShareUrl, copyTextToClipboard } from '../utils/shareState';
import { evaluateGenomeProfile } from '../utils/genomeMetrics';
import { GenomeCompareModal, HUMAN_BASELINE_PROFILE } from './GenomeCompareModal';
import { NotebookRiskRadar } from './NotebookRiskRadar';
import { GenomePrintReportModal } from './GenomePrintReportModal';

interface ResearchNotebookDrawerProps {
  open: boolean;
  onClose: () => void;
  onLoadGenome: (geneIds: string[]) => void;
  activeLabGenes?: string[];
  activeGwasGeneId?: string | null;
}

export const ResearchNotebookDrawer: React.FC<ResearchNotebookDrawerProps> = ({
  open,
  onClose,
  onLoadGenome,
  activeLabGenes = [],
  activeGwasGeneId = null,
}) => {
  const {
    user,
    savedGenomes,
    savedTerms,
    removeGenome,
    toggleBookmarkTerm,
    signOutUser,
  } = useFirebase();
  const [activeTab, setActiveTab] = useState<'genomes' | 'radar' | 'terms'>('genomes');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState<boolean>(false);
  const [printReportOpen, setPrintReportOpen] = useState<boolean>(false);
  const [comparePair, setComparePair] = useState<[string, string]>([
    HUMAN_BASELINE_PROFILE.id,
    HUMAN_BASELINE_PROFILE.id,
  ]);

  const activeEvaluation = useMemo(
    () => evaluateGenomeProfile(activeLabGenes),
    [activeLabGenes]
  );

  const activeGeneSummary = useMemo(() => {
    if (activeLabGenes.length === 0) return 'Wild-Type Baseline (0 edits)';
    return activeLabGenes
      .map((gid) => SUPERHUMAN_GENES.find((g) => g.id === gid)?.geneName || gid.toUpperCase())
      .join(' · ');
  }, [activeLabGenes]);

  // Keep selected compare IDs pruned if a saved genome is deleted
  useEffect(() => {
    setCompareIds((prev) =>
      prev.filter((id) => savedGenomes.some((g) => g.id === id))
    );
  }, [savedGenomes]);

  const handleToggleCompare = (genomeId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(genomeId)) {
        return prev.filter((id) => id !== genomeId);
      }
      if (prev.length >= 2) {
        return [prev[1], genomeId];
      }
      return [...prev, genomeId];
    });
  };

  const handleOpenCompare = () => {
    if (compareIds.length === 2) {
      setComparePair([compareIds[0], compareIds[1]]);
      setCompareOpen(true);
    } else if (compareIds.length === 1) {
      setComparePair([compareIds[0], HUMAN_BASELINE_PROFILE.id]);
      setCompareOpen(true);
    } else if (savedGenomes.length >= 2) {
      setComparePair([savedGenomes[0].id, savedGenomes[1].id]);
      setCompareIds([savedGenomes[0].id, savedGenomes[1].id]);
      setCompareOpen(true);
    } else if (savedGenomes.length === 1) {
      setComparePair([savedGenomes[0].id, HUMAN_BASELINE_PROFILE.id]);
      setCompareOpen(true);
    }
  };

  const handleCopySavedLink = async (id: string, geneIds: string[]) => {
    const url = buildShareUrl({
      genes: geneIds,
      gwasGeneId: activeGwasGeneId,
      section: 'crispr',
    });
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
    }
  };

  if (!open || !user) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-stone-950/40 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <aside
        aria-label="Research Notebook"
        className="relative z-10 w-full max-w-md bg-[#F9F8F4] h-full border-l border-stone-200 shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="px-6 py-5 bg-white border-b border-stone-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-stone-500">Synced Research Notebook</p>
            <h2 className="font-serif text-xl text-stone-900 truncate mt-0.5">
              {user.displayName || 'Researcher'}
            </h2>
            <p className="text-xs font-mono text-stone-400 truncate mt-0.5">
              {user.email}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notebook"
            className="p-2 text-stone-500 hover:text-stone-900 rounded-lg hover:bg-stone-100 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Active Genome Summary & Print Report Bar */}
        <div className="px-6 py-3.5 bg-white border-b border-stone-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
              <span>Active Genome</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-stone-700">
                {activeEvaluation.synergyIndex}% synergy
              </span>
              {activeEvaluation.conflicts.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-red-700">
                    {activeEvaluation.conflicts.length}{' '}
                    {activeEvaluation.conflicts.length === 1 ? 'conflict' : 'conflicts'}
                  </span>
                </>
              )}
            </div>
            <p className="text-xs font-mono font-medium text-stone-900 truncate mt-0.5">
              {activeGeneSummary}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPrintReportOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Printer size={13} />
            <span>Print Summary</span>
          </button>
        </div>

        {/* Segmented Tab Controls */}
        <div className="px-6 pt-4 pb-3 bg-[#F9F8F4] border-b border-stone-200">
          <div className="grid grid-cols-3 gap-1 p-1 bg-stone-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('genomes')}
              className={`flex items-center justify-center gap-1 py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'genomes'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Dna size={13} />
              <span>Genomes ({savedGenomes.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('radar')}
              className={`flex items-center justify-center gap-1 py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'radar'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Radar size={13} />
              <span>Risk Radar</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('terms')}
              className={`flex items-center justify-center gap-1 py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'terms'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <BookOpen size={13} />
              <span>Glossary ({savedTerms.length})</span>
            </button>
          </div>
        </div>

        {/* Content List */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {activeTab === 'genomes' ? (
            savedGenomes.length === 0 ? (
              <div className="bg-white border border-stone-200 rounded-xl p-6 text-center">
                <p className="font-serif text-base text-stone-900">No saved genomes yet</p>
                <p className="text-xs text-stone-500 mt-1.5 leading-relaxed">
                  Splice mutations in the CRISPR Lab below and click Save Profile to keep
                  track of your custom genomic combinations here.
                </p>
              </div>
            ) : (
              <>
                {/* Compare Genomes Action Bar */}
                <div className="bg-white border border-stone-200 rounded-xl p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-stone-900">
                      Compare Genomes
                    </div>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      {compareIds.length === 2
                        ? '2 configurations selected for side-by-side analysis.'
                        : compareIds.length === 1
                          ? 'Select a 2nd genome, or compare against Human Baseline.'
                          : savedGenomes.length >= 2
                            ? 'Pick any 2 saved genomes below to compare traits & impact.'
                            : 'Compare your saved genome against the Human Baseline.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenCompare}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      compareIds.length === 2
                        ? 'bg-stone-900 hover:bg-stone-800 text-white'
                        : 'bg-stone-100 hover:bg-stone-200 text-stone-900 border border-stone-200'
                    }`}
                  >
                    <GitCompareArrows size={13} />
                    <span>
                      {compareIds.length === 2
                        ? 'Compare (2)'
                        : compareIds.length === 1
                          ? 'vs. Baseline'
                          : savedGenomes.length >= 2
                            ? 'Compare Top 2'
                            : 'vs. Baseline'}
                    </span>
                  </button>
                </div>

                {savedGenomes.map((item) => {
                  const geneLabels = item.geneIds
                    .map((gid) => SUPERHUMAN_GENES.find((g) => g.id === gid)?.geneName || gid)
                    .join(' · ');
                  const slotIndex = compareIds.indexOf(item.id);
                  const isSelectedForCompare = slotIndex !== -1;
                  const slotTag = slotIndex === 0 ? 'A' : slotIndex === 1 ? 'B' : null;

                  return (
                    <div
                      key={item.id}
                      className={`bg-white border rounded-xl p-4 space-y-2.5 transition-colors ${
                        isSelectedForCompare
                          ? slotIndex === 0
                            ? 'border-amber-600/80 ring-1 ring-amber-600/20'
                            : 'border-teal-700/80 ring-1 ring-teal-700/20'
                          : 'border-stone-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            {slotTag && (
                              <span
                                className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded text-white ${
                                  slotTag === 'A' ? 'bg-amber-700' : 'bg-teal-700'
                                }`}
                              >
                                {slotTag}
                              </span>
                            )}
                            <h3 className="font-serif text-base font-semibold text-stone-900 truncate">
                              {item.label}
                            </h3>
                          </div>
                          <p className="text-[11px] font-mono text-stone-500 mt-0.5">
                            {geneLabels}
                          </p>
                        </div>
                        <span className="text-xs font-mono font-semibold tabular-nums text-stone-700 shrink-0">
                          {item.synergyIndex}% synergy
                        </span>
                      </div>

                      {item.notes && (
                        <p className="text-xs text-stone-600 leading-relaxed border-t border-stone-100 pt-2">
                          {item.notes}
                        </p>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-100 flex-wrap">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleToggleCompare(item.id)}
                            className={`inline-flex items-center gap-1 text-xs font-medium transition-colors whitespace-nowrap ${
                              isSelectedForCompare
                                ? slotIndex === 0
                                  ? 'text-amber-800'
                                  : 'text-teal-800'
                                : 'text-stone-600 hover:text-stone-900'
                            }`}
                          >
                            <GitCompareArrows size={13} />
                            <span>
                              {isSelectedForCompare ? `Selected (${slotTag})` : 'Compare'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onLoadGenome(item.geneIds);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 text-xs font-medium text-stone-900 hover:text-amber-800 transition-colors whitespace-nowrap"
                          >
                            <span>Load</span>
                            <ArrowUpRight size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopySavedLink(item.id, item.geneIds)}
                            className="inline-flex items-center gap-1 text-xs text-stone-600 hover:text-stone-900 transition-colors whitespace-nowrap"
                          >
                            {copiedId === item.id ? (
                              <Check size={13} className="text-teal-700" />
                            ) : (
                              <Share2 size={13} />
                            )}
                            <span>{copiedId === item.id ? 'Copied' : 'Link'}</span>
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeGenome(item.id)}
                          aria-label={`Delete ${item.label}`}
                          className="inline-flex items-center gap-1 text-xs text-stone-400 hover:text-red-600 transition-colors whitespace-nowrap"
                        >
                          <Trash2 size={13} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </>
            )
          ) : activeTab === 'radar' ? (
            <NotebookRiskRadar savedGenomes={savedGenomes} />
          ) : savedTerms.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-xl p-6 text-center">
              <p className="font-serif text-base text-stone-900">
                No bookmarked genetic terms
              </p>
              <p className="text-xs text-stone-500 mt-1.5 leading-relaxed">
                Hover over any dotted genetic term in the text to open its simplified
                definition card, then click Save to build your personal glossary.
              </p>
            </div>
          ) : (
            savedTerms.map((saved) => {
              const entry = GENETIC_GLOSSARY[saved.termKey];
              return (
                <div
                  key={saved.id}
                  className="bg-white border border-stone-200 rounded-xl p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] text-stone-500">{saved.category}</p>
                      <h3 className="font-serif text-base font-semibold text-stone-900">
                        {saved.termLabel}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        toggleBookmarkTerm({
                          termKey: saved.termKey,
                          termLabel: saved.termLabel,
                          category: saved.category,
                        })
                      }
                      aria-label={`Remove ${saved.termLabel}`}
                      className="p-1.5 text-stone-400 hover:text-red-600 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  {entry && (
                    <p className="text-xs text-stone-600 leading-relaxed">
                      {entry.plainDefinition}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-white border-t border-stone-200 flex items-center justify-between">
          <span className="text-[11px] text-stone-400">Stored privately in Firestore</span>
          <button
            type="button"
            onClick={async () => {
              await signOutUser();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-700 border border-stone-200 rounded-lg hover:bg-stone-100 transition-colors"
          >
            <LogOut size={13} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Side-by-Side Genome Comparison Modal */}
      <GenomeCompareModal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        savedGenomes={savedGenomes}
        initialPair={comparePair}
        onLoadGenome={(geneIds) => {
          onLoadGenome(geneIds);
          onClose();
        }}
      />

      {/* Printable PDF Summary Report Modal */}
      <GenomePrintReportModal
        open={printReportOpen}
        onClose={() => setPrintReportOpen(false)}
        activeLabGenes={activeLabGenes}
        savedGenomes={savedGenomes}
        activeGwasGeneId={activeGwasGeneId}
        researcherName={user.displayName || 'Researcher'}
        researcherEmail={user.email || ''}
      />
    </div>
  );
};
