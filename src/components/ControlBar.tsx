import { Play, Radio, RotateCcw, Square } from 'lucide-react';
import { LANGUAGES, type UiStrings } from '../shared/glossary';
import type { DataMode, LanguageCode } from '../shared/types';

interface ControlBarProps {
  lang: LanguageCode;
  onChangeLang: (lang: LanguageCode) => void;
  mode: DataMode;
  onChangeMode: (mode: DataMode) => void;
  demoRunning: boolean;
  onStartDemo: () => void;
  onStopDemo: () => void;
  langHighlighted?: boolean;
  ui: UiStrings;
}

export function ControlBar({
  lang,
  onChangeLang,
  mode,
  onChangeMode,
  demoRunning,
  onStartDemo,
  onStopDemo,
  langHighlighted = false,
  ui,
}: ControlBarProps) {
  return (
    <header className="w-full bg-white border-b border-[#CBD5E1]">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 py-4 space-y-3.5">
        {/* Row 1: Brand wordmark & 4-Language Segmented Switcher */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              aria-hidden="true"
              className="w-10 h-10 rounded-lg bg-[#0F172A] text-white flex items-center justify-center shrink-0"
            >
              <svg
                viewBox="0 0 24 24"
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 2.5 4.5 5.5v5.8c0 4.9 3.2 8.9 7.5 10.2 4.3-1.3 7.5-5.3 7.5-10.2V5.5L12 2.5Z" />
                <path d="M7.5 12.2c1.1-.9 2.2-.9 3.3 0 1.1.9 2.2.9 3.3 0 1-.8 1.9-.8 2.4-.3" />
                <path d="M8.5 15.5c1-.7 2-.7 3 0 1 .7 2 .7 3 0" />
              </svg>
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] leading-tight whitespace-nowrap">
                MY-FloodGuard
              </h1>
              <p className="text-xs sm:text-[13px] text-slate-600 truncate">
                Malaysia Multilingual Voice-First Flood Early Warning &amp; Rumour Verification
              </p>
            </div>
          </div>

          {/* 4-Language Segmented Switcher — crisp 1px hairlines, >= 48px touch targets */}
          <nav
            data-demo-target="lang-switcher"
            aria-label="Select alert language"
            className={`grid grid-cols-4 sm:inline-flex items-stretch rounded-lg border border-[#CBD5E1] divide-x divide-[#CBD5E1] overflow-hidden bg-white transition-shadow ${
              langHighlighted ? 'ring-2 ring-slate-900/20 border-slate-900' : ''
            }`}
          >
            {LANGUAGES.map((item) => {
              const active = item.code === lang;
              return (
                <button
                  key={item.code}
                  type="button"
                  lang={item.htmlLang}
                  aria-pressed={active}
                  onClick={() => onChangeLang(item.code)}
                  className={`min-h-[48px] px-2 sm:px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#0F172A] text-white'
                      : 'bg-white text-slate-700 hover:bg-slate-50 hover:text-[#0F172A]'
                  }`}
                >
                  <span className="hidden sm:inline">{item.label}</span>
                  <span className="sm:hidden">{item.shortLabel}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Row 2: Dual Data Mode Segmented Toggle + Judge Presentation Walkthrough */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-3.5 border-t border-slate-200">
          <div
            role="group"
            aria-label="Select telemetry data mode"
            className="grid grid-cols-2 sm:inline-flex items-stretch rounded-lg border border-[#CBD5E1] divide-x divide-[#CBD5E1] overflow-hidden bg-slate-50"
          >
            <button
              type="button"
              aria-pressed={mode === 'live'}
              onClick={() => onChangeMode('live')}
              className={`min-h-[48px] inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'live'
                  ? 'bg-white text-[#0F172A]'
                  : 'bg-slate-100/80 text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]'
              }`}
            >
              <Radio className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{ui.liveModeLabel}</span>
              <span className="sm:hidden">{ui.liveModeShort}</span>
            </button>
            <button
              type="button"
              aria-pressed={mode === 'replay'}
              onClick={() => onChangeMode('replay')}
              className={`min-h-[48px] inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'replay'
                  ? 'bg-white text-[#0F172A]'
                  : 'bg-slate-100/80 text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]'
              }`}
            >
              <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{ui.replayModeLabel}</span>
              <span className="sm:hidden">{ui.replayModeShort}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {!demoRunning ? (
              <button
                type="button"
                data-testid="start-judge-demo-btn"
                onClick={onStartDemo}
                className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-slate-50 hover:border-slate-400 text-[#0F172A] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-[#0F172A] shrink-0" aria-hidden="true" />
                <span>{ui.autoDemoStart}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onStopDemo}
                className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#B91C1C] bg-white hover:bg-red-50/70 text-[#B91C1C] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-[#B91C1C] shrink-0" aria-hidden="true" />
                <span>{ui.autoDemoStop}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
