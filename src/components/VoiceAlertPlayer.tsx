import { Loader2, Pause, Play, Square, Volume2 } from 'lucide-react';
import { LANGUAGES, type UiStrings } from '../shared/glossary';
import type { LanguageCode } from '../shared/types';
import type { SpeechState } from '../hooks/useSpeechPlayer';

const LOADING_LABEL_BY_LANG: Record<LanguageCode, string> = {
  ms: 'Memuatkan audio...',
  en: 'Loading audio...',
  zh: '正在加载语音...',
  ta: 'ஆடியோ ஏற்றுகிறது...',
};

interface VoiceAlertPlayerProps {
  lang: LanguageCode;
  speechState: SpeechState;
  progress: number;
  supported: boolean;
  usedFallbackVoice: boolean;
  activeVoiceName: string | null;
  errorMessage?: string | null;
  onPlay: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  ui: UiStrings;
}

export function VoiceAlertPlayer({
  lang,
  speechState,
  progress,
  supported,
  usedFallbackVoice,
  activeVoiceName,
  errorMessage = null,
  onPlay,
  onPause,
  onResume,
  onStop,
  ui,
}: VoiceAlertPlayerProps) {
  const langMeta = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];
  const isLoading = speechState === 'loading';
  const isPlaying = speechState === 'playing';
  const isPaused = speechState === 'paused';

  return (
    <div className="space-y-2.5" aria-label="Voice alert audio player">
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        {speechState === 'idle' ? (
          <button
            type="button"
            onClick={onPlay}
            data-testid="voice-play-btn"
            className="w-full sm:w-auto min-h-[52px] inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-sm sm:text-base font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Volume2 className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{ui.listenButton}</span>
            <span className="text-xs font-mono text-slate-300 font-normal">
              ({langMeta.shortLabel})
            </span>
          </button>
        ) : isLoading ? (
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              disabled
              className="flex-1 sm:flex-none min-h-[52px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#0F172A] text-white text-sm sm:text-base font-semibold whitespace-nowrap opacity-90 cursor-wait"
            >
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              <span>{LOADING_LABEL_BY_LANG[lang]}</span>
            </button>
            <button
              type="button"
              onClick={onStop}
              aria-label={ui.stopButton}
              className="min-h-[52px] inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-lg border border-[#CBD5E1] bg-white hover:bg-slate-50 text-[#0F172A] text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              <Square className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{ui.stopButton}</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 w-full sm:w-auto">
            {isPlaying ? (
              <button
                type="button"
                onClick={onPause}
                className="flex-1 sm:flex-none min-h-[52px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-sm sm:text-base font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{ui.pauseButton}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onResume}
                className="flex-1 sm:flex-none min-h-[52px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-sm sm:text-base font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{ui.resumeButton}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onStop}
              aria-label={ui.stopButton}
              className="min-h-[52px] inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-lg border border-[#CBD5E1] bg-white hover:bg-slate-50 text-[#0F172A] text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              <Square className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{ui.stopButton}</span>
            </button>
          </div>
        )}

        {/* Voice waveform + playback progress bar */}
        <div className="flex-1 min-w-0 flex items-center gap-3 px-3.5 py-2.5 min-h-[52px] rounded-lg bg-slate-50 border border-[#CBD5E1]">
          <div className="flex items-center gap-0.5 h-5 shrink-0" aria-hidden="true">
            {[0, 120, 240, 80, 190].map((delay, idx) => (
              <span
                key={idx}
                className={`w-1 rounded-full transition-colors ${
                  isPlaying
                    ? 'h-5 bg-[#0F172A] animate-voice-bar'
                    : isLoading
                    ? 'h-3 bg-slate-400 animate-pulse'
                    : isPaused
                    ? 'h-2.5 bg-slate-500'
                    : 'h-2 bg-slate-300'
                }`}
                style={isPlaying || isLoading ? { animationDelay: `${delay}ms` } : undefined}
              />
            ))}
          </div>

          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
              <span className="truncate font-medium" data-testid="voice-status-label">
                {isLoading
                  ? `${langMeta.label} · ${LOADING_LABEL_BY_LANG[lang]}`
                  : isPlaying
                  ? `${langMeta.label} · ${activeVoiceName ?? langMeta.speechLangs[0]}`
                  : isPaused
                  ? `${ui.pauseButton} · ${langMeta.label}`
                  : `${langMeta.label} · ${langMeta.speechLangs[0]}`}
              </span>
              <span className="font-mono tabular-nums shrink-0">{progress}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                className={`h-full bg-[#0F172A] transition-[width] duration-150 ${
                  isLoading ? 'w-1/3 animate-pulse' : ''
                }`}
                style={isLoading ? undefined : { width: `${progress}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {!supported && (
        <p role="status" className="text-xs text-slate-600">
          {ui.noSpeechSupport}
        </p>
      )}
      {errorMessage && (
        <p role="alert" data-testid="voice-error" className="text-xs text-[#B91C1C] font-medium">
          {errorMessage}
        </p>
      )}
      {supported && !errorMessage && usedFallbackVoice && (
        <p role="status" className="text-xs text-slate-500">
          {ui.voiceFallbackNotice}
        </p>
      )}
    </div>
  );
}
