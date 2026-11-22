/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  History,
  Plus,
  Minus,
  RotateCcw,
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  FolderOpen,
} from 'lucide-react';
import { ConflictSummary } from '../utils/genomeMetrics';

export interface GenomeEditStep {
  id: string;
  stepNumber: number;
  timestampLabel: string;
  action: 'add' | 'remove' | 'load' | 'reset';
  subjectLabel: string;
  resultingGenes: string[];
  synergyIndex: number;
  activeConflicts: ConflictSummary[];
  triggeredConflicts: ConflictSummary[];
  resolvedConflicts: ConflictSummary[];
}

interface EditHistoryTimelineProps {
  steps: GenomeEditStep[];
  currentGenes: string[];
  onRestoreStep: (geneIds: string[], stepNumber: number) => void;
  onClearHistory: () => void;
}

export const EditHistoryTimeline: React.FC<EditHistoryTimelineProps> = ({
  steps,
  currentGenes,
  onRestoreStep,
  onClearHistory,
}) => {
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);

  const activeStep =
    steps.find((s) => s.id === selectedStepId) ?? steps[steps.length - 1] ?? null;

  const isSameAsCurrent = (genes: string[]) => {
    if (genes.length !== currentGenes.length) return false;
    const set = new Set(currentGenes);
    return genes.every((g) => set.has(g));
  };

  return (
    <div className="mt-6 pt-6 border-t border-stone-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-mono text-stone-500">
            <History size={13} className="text-stone-400" />
            <span>Sequential Recombination Log</span>
          </div>
          <h4 className="font-serif text-lg text-stone-900 mt-0.5">
            Genetic Edit Timeline &amp; Conflict Triggers
          </h4>
        </div>

        {steps.length > 0 && (
          <div className="flex items-center gap-3 self-start sm:self-auto">
            <span className="text-xs font-mono tabular-nums text-stone-500">
              {steps.length} {steps.length === 1 ? 'edit' : 'edits'} recorded
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedStepId(null);
                onClearHistory();
              }}
              className="text-xs text-stone-500 hover:text-stone-900 transition-colors underline underline-offset-2"
            >
              Clear log
            </button>
          </div>
        )}
      </div>

      {steps.length === 0 ? (
        <div className="bg-stone-50 border border-dashed border-stone-300 rounded-lg p-5 text-center">
          <p className="text-xs text-stone-600">
            No genetic edits recorded yet. Toggle mutations in the Gene Splicing Vault
            above to trace each edit step and observe exactly when Biological Conflict
            Warnings trigger or resolve.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Horizontal Step Track */}
          <div className="bg-stone-50 border border-stone-200 rounded-lg p-4 overflow-x-auto">
            <div className="flex items-start min-w-max">
              {steps.map((step, index) => {
                const isSelected = activeStep?.id === step.id;
                const triggered = step.triggeredConflicts.length > 0;
                const resolved = !triggered && step.resolvedConflicts.length > 0;
                const hasConflicts = step.activeConflicts.length > 0;

                const nodeStyle = triggered
                  ? 'bg-red-700 border-red-800 text-white'
                  : resolved
                    ? 'bg-teal-700 border-teal-800 text-white'
                    : hasConflicts
                      ? 'bg-amber-700 border-amber-800 text-white'
                      : 'bg-stone-900 border-stone-900 text-white';

                return (
                  <React.Fragment key={step.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedStepId(step.id)}
                      className={`group flex flex-col items-center text-center w-28 px-1.5 py-1 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-700 ${
                        isSelected ? 'bg-white shadow-xs ring-1 ring-stone-200' : 'hover:bg-white/70'
                      }`}
                    >
                      <div className="text-[10px] font-mono tabular-nums text-stone-400 mb-1.5">
                        #{String(step.stepNumber).padStart(2, '0')} · {step.timestampLabel}
                      </div>

                      <div
                        className={`w-7 h-7 rounded-full border flex items-center justify-center transition-transform ${nodeStyle} ${
                          isSelected ? 'scale-110' : 'group-hover:scale-105'
                        }`}
                      >
                        {step.action === 'add' && <Plus size={13} />}
                        {step.action === 'remove' && <Minus size={13} />}
                        {step.action === 'reset' && <RotateCcw size={12} />}
                        {step.action === 'load' && <FolderOpen size={12} />}
                      </div>

                      <div className="text-xs font-medium text-stone-900 mt-2 truncate w-full">
                        {step.action === 'add'
                          ? `+ ${step.subjectLabel}`
                          : step.action === 'remove'
                            ? `− ${step.subjectLabel}`
                            : step.subjectLabel}
                      </div>

                      <div className="text-[10px] font-mono tabular-nums text-stone-500 mt-0.5">
                        {step.synergyIndex}% synergy
                      </div>

                      <div className="mt-1 min-h-[16px]">
                        {triggered ? (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-red-700">
                            <AlertTriangle size={10} />
                            +{step.triggeredConflicts.length} conflict
                          </span>
                        ) : resolved ? (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-teal-700">
                            <CheckCircle2 size={10} />
                            Resolved
                          </span>
                        ) : hasConflicts ? (
                          <span className="text-[10px] text-amber-800 font-medium">
                            {step.activeConflicts.length} active
                          </span>
                        ) : (
                          <span className="text-[10px] text-stone-400">Stable</span>
                        )}
                      </div>
                    </button>

                    {index < steps.length - 1 && (
                      <div className="w-6 flex items-center justify-center pt-[38px] shrink-0">
                        <div
                          className={`h-[2px] w-full ${
                            steps[index + 1].triggeredConflicts.length > 0
                              ? 'bg-red-300'
                              : steps[index + 1].resolvedConflicts.length > 0
                                ? 'bg-teal-300'
                                : 'bg-stone-300'
                          }`}
                        />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          {/* Selected Step Inspection Card */}
          {activeStep && (
            <div className="bg-white border border-stone-200 rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-mono text-stone-500 tabular-nums">
                    Step {String(activeStep.stepNumber).padStart(2, '0')} ·{' '}
                    {activeStep.timestampLabel} · Synergy {activeStep.synergyIndex}%
                  </div>
                  <h5 className="font-serif text-base font-semibold text-stone-900 mt-0.5">
                    {activeStep.action === 'add'
                      ? `Spliced ${activeStep.subjectLabel} into genome`
                      : activeStep.action === 'remove'
                        ? `Removed ${activeStep.subjectLabel} from genome`
                        : activeStep.action === 'reset'
                          ? 'Reset genome to Human Baseline'
                          : `Loaded ${activeStep.subjectLabel}`}
                  </h5>
                  <p className="text-[11px] font-mono text-stone-500 mt-0.5">
                    Active state:{' '}
                    {activeStep.resultingGenes.length === 0
                      ? 'Baseline Human (0 edits)'
                      : activeStep.resultingGenes.map((g) => g.toUpperCase()).join(' · ')}
                  </p>
                </div>

                {!isSameAsCurrent(activeStep.resultingGenes) && (
                  <button
                    type="button"
                    onClick={() =>
                      onRestoreStep(activeStep.resultingGenes, activeStep.stepNumber)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-stone-100 hover:bg-stone-200/80 border border-stone-200 text-stone-800 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCcw size={12} />
                    <span>Restore Step #{activeStep.stepNumber}</span>
                  </button>
                )}
              </div>

              {/* Conflict Delta Details for this Step */}
              <div className="pt-2.5 border-t border-stone-100 space-y-2">
                {activeStep.triggeredConflicts.length > 0 && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3 space-y-1">
                    <div className="text-[11px] font-mono font-semibold text-red-800 flex items-center gap-1.5">
                      <AlertTriangle size={12} />
                      <span>
                        Biological Conflict Triggered on Step {activeStep.stepNumber}
                      </span>
                    </div>
                    {activeStep.triggeredConflicts.map((c) => (
                      <p key={c.id} className="text-xs text-red-700 leading-snug">
                        <strong>{c.title} (-{c.synergyPenalty}%):</strong> {c.summary}
                      </p>
                    ))}
                  </div>
                )}

                {activeStep.resolvedConflicts.length > 0 && (
                  <div className="bg-teal-50/80 border border-teal-200 rounded-lg p-3 space-y-1">
                    <div className="text-[11px] font-mono font-semibold text-teal-800 flex items-center gap-1.5">
                      <CheckCircle2 size={12} />
                      <span>Conflict Resolved on Step {activeStep.stepNumber}</span>
                    </div>
                    {activeStep.resolvedConflicts.map((c) => (
                      <p key={c.id} className="text-xs text-teal-800 leading-snug">
                        Cleared <strong>{c.title}</strong> (+{c.synergyPenalty}% synergy recovered).
                      </p>
                    ))}
                  </div>
                )}

                {activeStep.triggeredConflicts.length === 0 &&
                  activeStep.resolvedConflicts.length === 0 && (
                    <div className="flex items-center gap-2 text-xs text-stone-600">
                      {activeStep.activeConflicts.length === 0 ? (
                        <>
                          <ShieldCheck size={14} className="text-teal-700 shrink-0" />
                          <span>
                            No biological conflicts triggered. Genome remained metabolically stable.
                          </span>
                        </>
                      ) : (
                        <>
                          <AlertTriangle size={14} className="text-amber-700 shrink-0" />
                          <span>
                            {activeStep.activeConflicts.length} pre-existing{' '}
                            {activeStep.activeConflicts.length === 1
                              ? 'conflict remains'
                              : 'conflicts remain'}{' '}
                            unresolved ({activeStep.activeConflicts.map((c) => c.title).join(', ')}).
                          </span>
                        </>
                      )}
                    </div>
                  )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
