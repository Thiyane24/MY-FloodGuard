import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { SEVERITY_COLORS, type UiStrings } from '../shared/glossary';
import { REPLAY_STAGES, REPLAY_STAGE_ORDER } from '../shared/rules';
import type { ReplayStageKey } from '../shared/types';

interface ReplayStepperProps {
  stage: ReplayStageKey;
  onSelectStage: (stage: ReplayStageKey) => void;
  onStep: (action: 'prev' | 'next' | 'reset') => void;
  fallbackNotice?: string;
  highlighted?: boolean;
  ui: UiStrings;
}

export function ReplayStepper({
  stage,
  onSelectStage,
  onStep,
  fallbackNotice,
  highlighted = false,
  ui,
}: ReplayStepperProps) {
  const currentIdx = REPLAY_STAGE_ORDER.indexOf(stage);
  const currentDef = REPLAY_STAGES[stage];

  return (
    <section
      data-demo-target="replay-stepper"
      aria-label="4-stage flood replay simulator"
      className={`bg-white border border-[#CBD5E1] rounded-lg p-4 sm:p-5 space-y-4 transition-shadow ${
        highlighted ? 'ring-2 ring-slate-900/20 border-slate-900' : ''
      }`}
    >
      {fallbackNotice && (
        <div
          role="status"
          className="px-3.5 py-2.5 rounded-lg bg-slate-50 border border-[#CBD5E1] text-xs sm:text-sm text-slate-800"
        >
          {fallbackNotice}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span className="inline-flex items-center px-2 py-0.5 rounded-sm font-mono text-[11px] font-semibold tracking-wide bg-[#0F172A] text-white">
            {ui.replayBadge}
          </span>
          <span className="text-slate-700 font-medium">
            Sungai Klang @ Jambatan Sulaiman, KL
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-slate-300">·</span>
          <span className="w-full sm:w-auto font-mono text-slate-500 tabular-nums">
            {currentDef.sim_time_label}
          </span>
        </div>

        <span className="text-xs font-mono text-slate-600 tabular-nums shrink-0">
          Stage {currentDef.stepNumber} / 4
        </span>
      </div>

      {/* 4-Stage Timeline Stepper — restrained semantic active indicator (no solid neon brick fills) */}
      <ol
        className="grid grid-cols-2 sm:grid-cols-4 border border-[#CBD5E1] rounded-lg overflow-hidden divide-x divide-y sm:divide-y-0 divide-[#CBD5E1] bg-slate-50"
        aria-label="Replay hydrological stages"
      >
        {REPLAY_STAGE_ORDER.map((key) => {
          const def = REPLAY_STAGES[key];
          const isActive = key === stage;
          const colors = SEVERITY_COLORS[def.label];

          return (
            <li key={key} className="min-w-0">
              <button
                type="button"
                aria-current={isActive ? 'step' : undefined}
                onClick={() => onSelectStage(key)}
                className={`relative w-full min-h-[60px] px-3 py-2.5 text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-white text-[#0F172A]'
                    : 'bg-slate-50 hover:bg-slate-100/80 text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {/* Disciplined 3px top semantic active marker */}
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-0 right-0 h-[3px] transition-opacity"
                  style={{
                    backgroundColor: colors.hex,
                    opacity: isActive ? 1 : 0,
                  }}
                />
                <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      isActive ? colors.dotClass : 'bg-slate-300'
                    }`}
                  />
                  <span className={isActive ? colors.badgeTextClass : 'text-slate-600'}>
                    {def.stepNumber}. {def.label}
                  </span>
                </div>
                <div className="mt-1 font-mono text-sm sm:text-base font-bold tabular-nums text-[#0F172A]">
                  {def.water_level_m.toFixed(2)} m
                </div>
              </button>
            </li>
          );
        })}
      </ol>

      {/* Prev / Next / Reset Controls — zero overflow or clipping on 360px mobile */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-0.5">
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            disabled={currentIdx === 0}
            onClick={() => onStep('prev')}
            className="min-h-[48px] inline-flex items-center justify-center gap-1 px-3 sm:px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-[#0F172A] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer min-w-0"
          >
            <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{ui.prevStage}</span>
          </button>
          <button
            type="button"
            disabled={currentIdx === REPLAY_STAGE_ORDER.length - 1}
            onClick={() => onStep('next')}
            className="min-h-[48px] inline-flex items-center justify-center gap-1 px-3 sm:px-4 py-2 rounded-lg bg-[#0F172A] hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer min-w-0"
          >
            <span className="hidden sm:inline">{ui.nextStage}</span>
            <span className="sm:hidden">{ui.nextStageShort}</span>
            <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onStep('reset')}
          className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{ui.resetStage}</span>
        </button>
      </div>
    </section>
  );
}
