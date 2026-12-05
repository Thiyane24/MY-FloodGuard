import {
  ChevronDown,
  ChevronUp,
  MessageCircle,
  Phone,
  QrCode,
} from 'lucide-react';
import {
  LANGUAGES,
  LOCKED_GLOSSARY,
  SEVERITY_COLORS,
  type UiStrings,
} from '../shared/glossary';
import type { DemoSpotlightTarget } from '../shared/demoTimeline';
import type { EvaluatedAlert } from '../shared/types';
import type { SpeechState } from '../hooks/useSpeechPlayer';
import { RiverGauge } from './RiverGauge';
import { VoiceAlertPlayer } from './VoiceAlertPlayer';

interface ActiveAlertCardProps {
  alert: EvaluatedAlert;
  speechState: SpeechState;
  speechProgress: number;
  speechSupported: boolean;
  usedFallbackVoice: boolean;
  activeVoiceName: string | null;
  speechErrorMessage?: string | null;
  onPlayVoice: () => void;
  onPauseVoice: () => void;
  onResumeVoice: () => void;
  onStopVoice: () => void;
  onOpenQr: () => void;
  traceOpen: boolean;
  onToggleTrace: () => void;
  spotlight?: DemoSpotlightTarget;
  ui: UiStrings;
}

export function ActiveAlertCard({
  alert,
  speechState,
  speechProgress,
  speechSupported,
  usedFallbackVoice,
  activeVoiceName,
  speechErrorMessage = null,
  onPlayVoice,
  onPauseVoice,
  onResumeVoice,
  onStopVoice,
  onOpenQr,
  traceOpen,
  onToggleTrace,
  spotlight = null,
  ui,
}: ActiveAlertCardProps) {
  const sevStyle = SEVERITY_COLORS[alert.severity];
  const langMeta = LANGUAGES.find((l) => l.code === alert.language) ?? LANGUAGES[0];
  const glossarySev = LOCKED_GLOSSARY[alert.language][alert.severity] ?? alert.severity;
  const isReplay = alert.data_source === 'REPLAY SIMULATION DATA';
  const showPrimary999 = alert.severity === 'Bahaya';
  const showSecondary999 = alert.severity === 'Amaran';

  return (
    <article
      lang={langMeta.htmlLang}
      data-demo-target="alert-card"
      aria-label={`Active flood alert for ${alert.station_name}`}
      className={`bg-white border border-[#CBD5E1] border-l-4 ${sevStyle.borderClass} rounded-lg overflow-hidden transition-shadow ${
        spotlight === 'alert-card' ? 'ring-2 ring-slate-900/20' : ''
      }`}
    >
      {/* Header block: provenance metadata, station title, and compact semantic severity pill badge */}
      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
              <span
                className={
                  isReplay
                    ? 'font-mono text-[11px] font-semibold text-[#0F172A]'
                    : 'font-medium text-slate-700'
                }
              >
                {isReplay ? ui.replayBadge : alert.data_source}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-mono tabular-nums text-slate-500">{alert.station_id}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-mono tabular-nums text-slate-500">
                {ui.updatedLabel}: {alert.last_updated_myt}
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] leading-snug">
              {alert.station_name}
            </h2>
            <p className="text-sm text-slate-600">
              {alert.district}, {alert.state}
            </p>
          </div>

          {/* Compact high-contrast severity pill badge: ● BAHAYA • 31.50 m */}
          <div
            data-testid="severity-badge"
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs sm:text-sm font-bold tracking-wide whitespace-nowrap shrink-0 self-start tabular-nums ${sevStyle.badgeBgClass} ${sevStyle.badgeTextClass}`}
          >
            <span
              aria-hidden="true"
              className={`w-2 h-2 rounded-full ${sevStyle.dotClass}`}
            />
            <span>{alert.severity.toUpperCase()}</span>
            <span aria-hidden="true">•</span>
            <span className="font-mono">{alert.water_level_m.toFixed(2)} m</span>
          </div>
        </div>

        {/* Plain-Language Warning Summary (18px–20px, 1.6 line-height for elderly & low-literacy readers) */}
        <div className="pt-3 border-t border-slate-200">
          <p className="text-xs font-semibold text-slate-500 mb-1.5">
            {glossarySev}
          </p>
          <p
            data-testid="plain-language-alert"
            className="text-[18px] sm:text-[20px] leading-[1.6] font-medium text-[#0F172A]"
          >
            {alert.plain_language_alert}
          </p>
        </div>

        {/* One-Tap Voice Audio Player (>= 48px target) */}
        <div
          data-demo-target="voice-player"
          className={`pt-1 rounded-lg transition-shadow ${
            spotlight === 'voice-player'
              ? 'ring-2 ring-slate-900/20 p-2 -mx-2 bg-slate-50/70'
              : ''
          }`}
        >
          <VoiceAlertPlayer
            lang={alert.language}
            speechState={speechState}
            progress={speechProgress}
            supported={speechSupported}
            usedFallbackVoice={usedFallbackVoice}
            activeVoiceName={activeVoiceName}
            errorMessage={speechErrorMessage}
            onPlay={onPlayVoice}
            onPause={onPauseVoice}
            onResume={onResumeVoice}
            onStop={onStopVoice}
            ui={ui}
          />
        </div>

        {/* Urgent 999 / 991 Call Banner strictly on Bahaya (restrained neutral surface + red CTA) */}
        {showPrimary999 && (
          <div
            role="alert"
            className="p-4 rounded-lg bg-slate-50 border border-[#CBD5E1] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-bold text-[#0F172A]">
                {ui.call999Urgent}
              </p>
              <p className="text-xs text-slate-600 mt-0.5">{ui.call999Sub}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href="tel:999"
                className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#B91C1C] hover:bg-red-800 text-white text-sm font-bold whitespace-nowrap transition-colors tabular-nums"
              >
                <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>MERS 999</span>
              </a>
              <a
                href="tel:991"
                className="min-h-[48px] inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-slate-100 text-[#0F172A] text-sm font-semibold whitespace-nowrap transition-colors tabular-nums"
              >
                <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{ui.call991Label}</span>
              </a>
            </div>
          </div>
        )}

        {showSecondary999 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 text-xs sm:text-sm text-slate-700">
            <span>{ui.call999Urgent}</span>
            <div className="flex items-center gap-3 font-mono font-semibold tabular-nums">
              <a href="tel:999" className="text-[#C2410C] underline underline-offset-2 hover:text-[#0F172A]">
                MERS 999
              </a>
              <span aria-hidden="true" className="text-slate-300">/</span>
              <a href="tel:991" className="text-[#0F172A] underline underline-offset-2 hover:text-slate-700">
                APM 991
              </a>
            </div>
          </div>
        )}
      </div>

      {/* River Level Progress Gauge Section */}
      <div className="px-5 sm:px-6 py-5 border-t border-slate-200 bg-slate-50/50">
        <RiverGauge
          waterLevelM={alert.water_level_m}
          thresholds={alert.thresholds}
          severity={alert.severity}
          label={ui.currentWaterLevel}
        />
      </div>

      {/* Numbered Official NADMA / JPS Safety Checklist */}
      <div className="p-5 sm:p-6 border-t border-slate-200 space-y-3">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-[#0F172A]">
            {ui.safetyChecklistTitle}
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">{ui.safetyChecklistSub}</p>
        </div>

        <ol className="divide-y divide-slate-200">
          {alert.safety_actions.map((step, index) => (
            <li
              key={index}
              className="py-3 first:pt-1 last:pb-0 flex items-start gap-3.5"
            >
              <span
                aria-hidden="true"
                className="w-7 h-7 rounded-md bg-slate-100 border border-[#CBD5E1] text-[#0F172A] font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums"
              >
                {index + 1}
              </span>
              <span className="text-[15px] sm:text-base leading-[1.6] text-[#0F172A]">
                {step}
              </span>
            </li>
          ))}
        </ol>
      </div>

      {/* Zero-Install Delivery Actions: WhatsApp Share + Mobile QR Code */}
      <div
        data-demo-target="whatsapp-share"
        className={`px-5 sm:px-6 py-4 border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 transition-shadow ${
          spotlight === 'whatsapp-share'
            ? 'ring-2 ring-inset ring-slate-900/20 bg-slate-50'
            : ''
        }`}
      >
        <a
          href={alert.whatsapp_share_url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-slate-50 text-[#0F172A] text-sm font-semibold transition-colors whitespace-nowrap"
        >
          <MessageCircle className="w-4 h-4 text-[#15803D] shrink-0" aria-hidden="true" />
          <span className="truncate">{ui.whatsappButton}</span>
        </a>

        <button
          type="button"
          onClick={onOpenQr}
          className="sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-slate-50 text-[#0F172A] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
        >
          <QrCode className="w-4 h-4 text-slate-700 shrink-0" aria-hidden="true" />
          <span>{ui.qrButton}</span>
        </button>
      </div>

      {/* Collapsible Deterministic Rule Trace Disclosure Row */}
      <div
        data-demo-target="rule-trace"
        className={`border-t border-[#CBD5E1] bg-slate-50/80 transition-shadow ${
          spotlight === 'rule-trace' ? 'ring-2 ring-inset ring-slate-900/20 bg-slate-100/70' : ''
        }`}
      >
        <button
          type="button"
          aria-expanded={traceOpen}
          aria-controls="deterministic-rule-trace-panel"
          onClick={onToggleTrace}
          className="w-full min-h-[48px] px-5 sm:px-6 py-3 flex items-center justify-between gap-2 text-left text-xs sm:text-sm font-semibold text-slate-800 hover:text-[#0F172A] hover:bg-slate-100/80 transition-colors cursor-pointer"
        >
          <span>{ui.ruleTraceToggle}</span>
          {traceOpen ? (
            <ChevronUp className="w-4 h-4 shrink-0 text-slate-600" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 shrink-0 text-slate-600" aria-hidden="true" />
          )}
        </button>

        {traceOpen && (
          <div
            id="deterministic-rule-trace-panel"
            className="px-5 sm:px-6 pb-4 pt-2 space-y-2 border-t border-slate-200"
          >
            <code className="block w-full overflow-x-auto px-3 py-2.5 rounded-md bg-white border border-[#CBD5E1] font-mono text-xs text-[#0F172A] tabular-nums">
              {alert.rule_trace}
            </code>
            <p className="text-xs text-slate-600">{ui.ruleTraceNote}</p>
          </div>
        )}
      </div>
    </article>
  );
}
