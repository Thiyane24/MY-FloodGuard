import { ArrowRight, Pause, Play, Square } from 'lucide-react';
import { computeStepProgressPct } from '../shared/demoTimeline';

interface DemoCaptionBarProps {
  visible: boolean;
  stepIndex: number;
  totalSteps: number;
  caption: string;
  isPaused: boolean;
  secondsRemaining: number;
  stepElapsedRatio: number;
  onTogglePause: () => void;
  onNextStep: () => void;
  onStop: () => void;
}

export function DemoCaptionBar({
  visible,
  stepIndex,
  totalSteps,
  caption,
  isPaused,
  secondsRemaining,
  stepElapsedRatio,
  onTogglePause,
  onNextStep,
  onStop,
}: DemoCaptionBarProps) {
  if (!visible) return null;

  const progressPct = computeStepProgressPct(stepIndex, stepElapsedRatio);
  const isLastStep = stepIndex >= totalSteps;

  return (
    <div
      role="region"
      aria-label="Judge presentation walkthrough controls"
      aria-live="polite"
      data-testid="demo-caption-pill"
      className="fixed bottom-5 right-5 left-4 sm:left-auto z-50 sm:w-[380px] bg-[#0F172A] text-white border border-slate-700 rounded-lg shadow-lg p-4 space-y-3"
    >
      {/* Top row: Step X of 12 + dwell countdown */}
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="font-mono font-semibold text-white tabular-nums">
          Step {stepIndex} of {totalSteps}
        </span>
        <span className="font-mono text-slate-300 tabular-nums">
          {isPaused ? 'Paused' : `${Math.max(0, Math.ceil(secondsRemaining))}s left`}
        </span>
      </div>

      {/* Thin clean progress bar */}
      <div
        role="progressbar"
        aria-valuenow={progressPct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Walkthrough progress: step ${stepIndex} of ${totalSteps}`}
        className="h-1.5 w-full rounded-full bg-slate-700 overflow-hidden"
      >
        <div
          className="h-full bg-white transition-[width] duration-150"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Plain-English presenter caption */}
      <p
        data-testid="demo-caption-text"
        className="text-xs sm:text-sm font-medium text-slate-100 leading-relaxed"
      >
        {caption}
      </p>

      {/* Live pitch controls: Pause/Resume, Next Step →, Stop */}
      <div className="flex items-center gap-2 pt-0.5">
        <button
          type="button"
          onClick={onTogglePause}
          className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-slate-600 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
        >
          {isPaused ? (
            <>
              <Play className="w-3.5 h-3.5 fill-white shrink-0" aria-hidden="true" />
              <span>Resume</span>
            </>
          ) : (
            <>
              <Pause className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Pause</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onNextStep}
          className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-white hover:bg-slate-100 text-[#0F172A] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
        >
          <span>{isLastStep ? 'Finish Demo' : 'Next Step'}</span>
          {!isLastStep && <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
        </button>

        <button
          type="button"
          onClick={onStop}
          aria-label="Stop judge demo"
          className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-red-400/50 bg-transparent hover:bg-red-950/60 text-red-200 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
        >
          <Square className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
          <span>Stop</span>
        </button>
      </div>
    </div>
  );
}
