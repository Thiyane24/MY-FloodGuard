import { SEVERITY_COLORS } from '../shared/glossary';
import { computeGaugeMetrics } from '../shared/rules';
import type { FloodSeverity, StationThresholds } from '../shared/types';

interface RiverGaugeProps {
  waterLevelM: number;
  thresholds: StationThresholds;
  severity: FloodSeverity;
  label: string;
}

export function RiverGauge({
  waterLevelM,
  thresholds,
  severity,
  label,
}: RiverGaugeProps) {
  const m = computeGaugeMetrics(waterLevelM, thresholds);
  const activeColor = SEVERITY_COLORS[severity];

  return (
    <div
      className="space-y-3"
      role="img"
      aria-label={`${label}: ${waterLevelM.toFixed(2)} metres, severity ${severity}. Normal ${thresholds.normal_m.toFixed(2)}m, Waspada ${thresholds.alert_m.toFixed(2)}m, Amaran ${thresholds.warning_m.toFixed(2)}m, Bahaya ${thresholds.danger_m.toFixed(2)}m.`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-slate-600">{label}</span>
        <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
          <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {waterLevelM.toFixed(2)}
          </span>
          <span className="text-sm font-medium text-slate-500">m</span>
        </div>
      </div>

      {/* Horizontal segmented threshold track */}
      <div className="relative pt-2 pb-1">
        <div className="relative h-3.5 w-full rounded-full overflow-hidden bg-slate-100 border border-slate-200 flex">
          {/* Normal band */}
          <div
            className="h-full bg-[#15803D]/22"
            style={{ width: `${m.alertPct}%` }}
          />
          {/* Waspada band */}
          <div
            className="h-full bg-[#B45309]/26 border-l border-white/80"
            style={{ width: `${Math.max(0, m.warningPct - m.alertPct)}%` }}
          />
          {/* Amaran band */}
          <div
            className="h-full bg-[#C2410C]/28 border-l border-white/80"
            style={{ width: `${Math.max(0, m.dangerPct - m.warningPct)}%` }}
          />
          {/* Bahaya band */}
          <div
            className="h-full bg-[#B91C1C]/30 border-l border-white/80 flex-1"
          />
        </div>

        {/* Active filled bar */}
        <div
          className="absolute top-2 left-0 h-3.5 rounded-l-full pointer-events-none transition-all duration-300"
          style={{
            width: `${Math.min(100, Math.max(2, m.waterPct))}%`,
            backgroundColor: activeColor.hex,
            opacity: 0.78,
          }}
        />

        {/* Threshold tick marks */}
        {[
          { pct: m.normalPct, key: 'normal' },
          { pct: m.alertPct, key: 'alert' },
          { pct: m.warningPct, key: 'warning' },
          { pct: m.dangerPct, key: 'danger' },
        ].map((tick) => (
          <span
            key={tick.key}
            aria-hidden="true"
            className="absolute top-1.5 w-px h-4.5 bg-slate-700/45 pointer-events-none"
            style={{ left: `${tick.pct}%` }}
          />
        ))}

        {/* Current water level indicator marker */}
        <div
          aria-hidden="true"
          className="absolute top-0.5 -translate-x-1/2 w-5 h-5 rounded-full bg-white border-[3px] shadow-xs transition-all duration-300 pointer-events-none"
          style={{
            left: `${Math.min(98, Math.max(2, m.waterPct))}%`,
            borderColor: activeColor.hex,
          }}
        />
      </div>

      {/* 4 Threshold Readouts (clean hairline grid, tabular numerals) */}
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2 pt-1 text-xs">
        <div className="flex items-center justify-between sm:block border-t border-slate-100 pt-1.5">
          <dt className="text-slate-500 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#15803D] inline-block shrink-0" aria-hidden="true" />
            <span>Normal</span>
          </dt>
          <dd className="font-mono font-semibold text-slate-800 tabular-nums sm:mt-0.5">
            {thresholds.normal_m.toFixed(2)} m
          </dd>
        </div>

        <div className="flex items-center justify-between sm:block border-t border-slate-100 pt-1.5">
          <dt className="text-slate-500 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#B45309] inline-block shrink-0" aria-hidden="true" />
            <span>Waspada</span>
          </dt>
          <dd className="font-mono font-semibold text-slate-800 tabular-nums sm:mt-0.5">
            {thresholds.alert_m.toFixed(2)} m
          </dd>
        </div>

        <div className="flex items-center justify-between sm:block border-t border-slate-100 pt-1.5">
          <dt className="text-slate-500 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#C2410C] inline-block shrink-0" aria-hidden="true" />
            <span>Amaran</span>
          </dt>
          <dd className="font-mono font-semibold text-slate-800 tabular-nums sm:mt-0.5">
            {thresholds.warning_m.toFixed(2)} m
          </dd>
        </div>

        <div className="flex items-center justify-between sm:block border-t border-slate-100 pt-1.5">
          <dt className="text-slate-500 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#B91C1C] inline-block shrink-0" aria-hidden="true" />
            <span>Bahaya</span>
          </dt>
          <dd className="font-mono font-semibold text-slate-800 tabular-nums sm:mt-0.5">
            {thresholds.danger_m.toFixed(2)} m
          </dd>
        </div>
      </dl>
    </div>
  );
}
