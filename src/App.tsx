import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActiveAlertCard } from './components/ActiveAlertCard';
import { ControlBar } from './components/ControlBar';
import { DemoCaptionBar } from './components/DemoCaptionBar';
import { EmergencyFooter } from './components/EmergencyFooter';
import { EmergencyTopBar } from './components/EmergencyTopBar';
import { LiveStationPicker } from './components/LiveStationPicker';
import { QrCodeModal } from './components/QrCodeModal';
import { ReplayStepper } from './components/ReplayStepper';
import {
  RumourVerifierPanel,
  type RumourVerifierHandle,
} from './components/RumourVerifierPanel';
import { useSpeechPlayer } from './hooks/useSpeechPlayer';
import {
  JUDGE_DEMO_STEPS,
  TOTAL_DEMO_STEPS,
  type DemoSpotlightTarget,
} from './shared/demoTimeline';
import { LANGUAGES, LOCKED_GLOSSARY, UI_STRINGS } from './shared/glossary';
import {
  REPLAY_STAGES,
  buildDeepLinkUrl,
  buildEvaluatedAlert,
  formatMytTimestamp,
  matchesStateFilter,
  parseUrlState,
  stepReplayStage,
} from './shared/rules';
import type {
  DataMode,
  EvaluatedStation,
  LanguageCode,
  LiveStationsResponse,
  ReplayStageKey,
  StateFilterOption,
  WeatherWarning,
} from './shared/types';

type WaitOutcome = 'completed' | 'skipped' | 'stopped';

export default function App() {
  const initialUrl = useMemo(
    () =>
      parseUrlState(
        typeof window !== 'undefined' ? window.location.search : ''
      ),
    []
  );

  // Core UI state — defaults to Bahasa Melayu ('ms') per spec
  const [lang, setLang] = useState<LanguageCode>(initialUrl.lang);
  const [mode, setMode] = useState<DataMode>(initialUrl.mode);
  const [replayStage, setReplayStage] = useState<ReplayStageKey>(
    initialUrl.stage ?? 'bahaya'
  );
  const [traceOpen, setTraceOpen] = useState<boolean>(false);
  const [stateFilter, setStateFilter] = useState<StateFilterOption>('All States');
  const [selectedLiveStationId, setSelectedLiveStationId] = useState<string | null>(
    initialUrl.mode === 'live' ? initialUrl.station : null
  );

  // Live JPS feed cache state
  const [allLiveStations, setAllLiveStations] = useState<EvaluatedStation[]>([]);
  const [weatherWarnings, setWeatherWarnings] = useState<WeatherWarning[]>([]);
  const [upstreamStatus, setUpstreamStatus] = useState<'live' | 'cached' | 'unavailable'>('live');
  const [fetchedAtMyt, setFetchedAtMyt] = useState<string>(() => formatMytTimestamp());
  const [liveNotice, setLiveNotice] = useState<string | undefined>(undefined);
  const [liveLoading, setLiveLoading] = useState<boolean>(false);

  // QR Modal state
  const [qrOpen, setQrOpen] = useState<boolean>(false);

  // Slow 12-Step Judge Presentation Mode state + ref flags (zero race conditions)
  const [demoRunning, setDemoRunning] = useState<boolean>(false);
  const [demoPaused, setDemoPaused] = useState<boolean>(false);
  const [demoStepIndex, setDemoStepIndex] = useState<number>(0);
  const [demoCaption, setDemoCaption] = useState<string>('');
  const [demoSecondsLeft, setDemoSecondsLeft] = useState<number>(0);
  const [demoStepElapsedRatio, setDemoStepElapsedRatio] = useState<number>(0);
  const [spotlight, setSpotlight] = useState<DemoSpotlightTarget>(null);

  const isRunningRef = useRef<boolean>(false);
  const isPausedRef = useRef<boolean>(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const stepAbortRef = useRef<AbortController | null>(null);
  const skipStepRequestedRef = useRef<boolean>(false);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  const verifierRef = useRef<RumourVerifierHandle | null>(null);
  const speech = useSpeechPlayer(audioElRef);

  const ui = UI_STRINGS[lang];

  // Keep <html lang="..."> synced for screen readers & typography
  useEffect(() => {
    const meta = LANGUAGES.find((l) => l.code === lang);
    if (meta) {
      document.documentElement.lang = meta.htmlLang;
    }
  }, [lang]);

  // Cleanup any running demo on unmount
  useEffect(() => {
    return () => {
      isRunningRef.current = false;
      isPausedRef.current = false;
      abortControllerRef.current?.abort();
      stepAbortRef.current?.abort();
    };
  }, []);

  // Fetch live Malaysian JPS stations from backend proxy (cached 3 min on server)
  const fetchLiveFeed = useCallback(
    async (forceRefresh = false) => {
      setLiveLoading(true);
      try {
        const url = forceRefresh ? '/api/live/stations?refresh=1' : '/api/live/stations';
        const res = await fetch(url);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as LiveStationsResponse;
        setAllLiveStations(data.stations ?? []);
        setWeatherWarnings(data.weather_warnings ?? []);
        setUpstreamStatus(data.upstream_status);
        setFetchedAtMyt(data.fetched_at_myt || formatMytTimestamp());
        setLiveNotice(data.notice);
        if (data.stations && data.stations.length > 0) {
          setSelectedLiveStationId((prev) => {
            if (prev && data.stations.some((s) => s.station_id === prev)) return prev;
            return data.stations[0].station_id;
          });
        }
      } catch {
        setUpstreamStatus((prev) =>
          allLiveStations.length > 0 ? 'cached' : prev === 'live' ? 'unavailable' : prev
        );
        setLiveNotice(
          'Could not refresh api.data.gov.my right now. Cached or replay simulation data remains active.'
        );
      } finally {
        setLiveLoading(false);
      }
    },
    [allLiveStations.length]
  );

  useEffect(() => {
    void fetchLiveFeed(false);
    const interval = window.setInterval(() => {
      void fetchLiveFeed(false);
    }, 180_000);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredLiveStations = useMemo(() => {
    if (stateFilter === 'All States') return allLiveStations;
    return allLiveStations.filter((st) => matchesStateFilter(st.state, stateFilter));
  }, [allLiveStations, stateFilter]);

  const activeLiveStation = useMemo(() => {
    if (filteredLiveStations.length === 0) return null;
    if (selectedLiveStationId) {
      const found = filteredLiveStations.find((s) => s.station_id === selectedLiveStationId);
      if (found) return found;
    }
    return filteredLiveStations[0];
  }, [filteredLiveStations, selectedLiveStationId]);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';

  // Deterministic alert evaluation (zero-flicker instant switch across modes, stations & 4 languages)
  const activeAlert = useMemo(() => {
    if (mode === 'live' && activeLiveStation) {
      return buildEvaluatedAlert({
        reading: activeLiveStation,
        mode: 'live',
        upstreamStatus: upstreamStatus === 'cached' ? 'cached' : 'live',
        lang,
        origin,
      });
    }

    const usingFallback = mode === 'live' && allLiveStations.length === 0 && !liveLoading;
    const stageDef = REPLAY_STAGES[replayStage];
    return buildEvaluatedAlert({
      reading: stageDef.station,
      mode: 'replay',
      upstreamStatus: usingFallback ? 'fallback_replay' : 'replay',
      lang,
      origin,
      stage: stageDef.key,
    });
  }, [
    mode,
    activeLiveStation,
    upstreamStatus,
    lang,
    origin,
    allLiveStations.length,
    liveLoading,
    replayStage,
  ]);

  const deepLink = useMemo(
    () =>
      buildDeepLinkUrl({
        origin,
        mode: activeAlert.mode,
        stationId: activeAlert.station_id,
        lang,
        stage: activeAlert.mode === 'replay' ? replayStage : undefined,
      }),
    [origin, activeAlert.mode, activeAlert.station_id, lang, replayStage]
  );

  // Sync URL query params cleanly without reloading or polluting history
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const query = new URLSearchParams();
    query.set('mode', mode);
    query.set('station', activeAlert.station_id);
    query.set('lang', lang);
    if (mode === 'replay') {
      query.set('stage', replayStage);
    }
    const nextUrl = `${window.location.pathname}?${query.toString()}`;
    window.history.replaceState(null, '', nextUrl);
  }, [mode, activeAlert.station_id, lang, replayStage]);

  const handleChangeLang = useCallback(
    (nextLang: LanguageCode) => {
      speech.stop();
      setLang(nextLang);
    },
    [speech]
  );

  const handleChangeMode = useCallback(
    (nextMode: DataMode) => {
      speech.stop();
      setMode(nextMode);
      if (nextMode === 'live' && allLiveStations.length === 0) {
        void fetchLiveFeed(false);
      }
    },
    [speech, allLiveStations.length, fetchLiveFeed]
  );

  const syncReplayWithServer = useCallback(
    (action: 'next' | 'prev' | 'reset' | 'set', nextStage: ReplayStageKey) => {
      void fetch('/api/replay/step', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, stage: nextStage, lang }),
      }).catch(() => undefined);
    },
    [lang]
  );

  const handleSelectReplayStage = useCallback(
    (nextStage: ReplayStageKey) => {
      speech.stop();
      setReplayStage(nextStage);
      syncReplayWithServer('set', nextStage);
    },
    [speech, syncReplayWithServer]
  );

  const handleStepReplay = useCallback(
    (action: 'prev' | 'next' | 'reset') => {
      speech.stop();
      setReplayStage((prev) => {
        const next = stepReplayStage(prev, action);
        syncReplayWithServer(action, next);
        return next;
      });
    },
    [speech, syncReplayWithServer]
  );

  const handlePlayVoice = useCallback(() => {
    speech.unlock();
    void speech.play(activeAlert.voice_script, activeAlert.language).catch(() => undefined);
  }, [speech, activeAlert.voice_script, activeAlert.language]);

  /**
   * Smoothly scrolls the active demo spotlight section into view (centered).
   */
  const focusDemoTarget = useCallback((target: DemoSpotlightTarget) => {
    setSpotlight(target);
    if (!target || typeof document === 'undefined') return;
    if (target === 'emergency-bar') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.requestAnimationFrame(() => {
      const el = document.querySelector(`[data-demo-target="${target}"]`);
      if (el instanceof HTMLElement) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }, []);

  /**
   * Interruptible sleep helper for Judge Presentation Mode:
   * - Pauses cleanly while isPausedRef.current === true
   * - Exits immediately if Stop Demo is clicked (abortControllerRef)
   * - Exits immediately with 'skipped' if Next Step → is clicked
   */
  const waitMs = useCallback(
    async (
      durationMs: number,
      totalStepMs: number,
      offsetBeforeMs = 0
    ): Promise<WaitOutcome> => {
      const tickMs = 100;
      let elapsed = 0;

      while (elapsed < durationMs) {
        if (!isRunningRef.current || abortControllerRef.current?.signal.aborted) {
          return 'stopped';
        }
        if (skipStepRequestedRef.current) {
          return 'skipped';
        }

        const totalElapsed = Math.min(totalStepMs, offsetBeforeMs + elapsed);
        setDemoSecondsLeft(Math.max(0, (totalStepMs - totalElapsed) / 1000));
        setDemoStepElapsedRatio(totalStepMs > 0 ? totalElapsed / totalStepMs : 1);

        await new Promise<void>((resolve) => window.setTimeout(resolve, tickMs));

        if (!isRunningRef.current || abortControllerRef.current?.signal.aborted) {
          return 'stopped';
        }
        if (skipStepRequestedRef.current) {
          return 'skipped';
        }
        if (!isPausedRef.current) {
          elapsed += tickMs;
        }
      }

      const finalElapsed = Math.min(totalStepMs, offsetBeforeMs + durationMs);
      setDemoSecondsLeft(Math.max(0, (totalStepMs - finalElapsed) / 1000));
      setDemoStepElapsedRatio(totalStepMs > 0 ? finalElapsed / totalStepMs : 1);
      return 'completed';
    },
    []
  );

  const stopDemo = useCallback(() => {
    isRunningRef.current = false;
    isPausedRef.current = false;
    skipStepRequestedRef.current = false;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    stepAbortRef.current?.abort();
    stepAbortRef.current = null;

    setDemoRunning(false);
    setDemoPaused(false);
    setDemoStepIndex(0);
    setDemoCaption('');
    setDemoSecondsLeft(0);
    setDemoStepElapsedRatio(0);
    setSpotlight(null);
    setQrOpen(false);
    speech.stop();
    try {
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current.currentTime = 0;
      }
    } catch {
      // Safe ignore
    }
  }, [speech]);

  const togglePauseDemo = useCallback(() => {
    if (!isRunningRef.current) return;
    const nextPaused = !isPausedRef.current;
    isPausedRef.current = nextPaused;
    setDemoPaused(nextPaused);
    if (nextPaused) {
      speech.pause();
    } else {
      speech.resume();
    }
  }, [speech]);

  const advanceDemoStep = useCallback(() => {
    if (!isRunningRef.current) return;
    // Unpause automatically when judge manually advances to next step
    if (isPausedRef.current) {
      isPausedRef.current = false;
      setDemoPaused(false);
    }
    skipStepRequestedRef.current = true;
    stepAbortRef.current?.abort();
    speech.stop();
  }, [speech]);

  const prefetchDemoVoice = useCallback(
    (stageKey: ReplayStageKey, langCode: LanguageCode) => {
      const previewAlert = buildEvaluatedAlert({
        reading: REPLAY_STAGES[stageKey].station,
        mode: 'replay',
        upstreamStatus: 'replay',
        lang: langCode,
        origin,
        stage: stageKey,
      });
      void speech.prefetch(previewAlert.voice_script, langCode);
    },
    [origin, speech]
  );

  const playDemoVoiceNonBlocking = useCallback(
    async (stageKey: ReplayStageKey, langCode: LanguageCode) => {
      const previewAlert = buildEvaluatedAlert({
        reading: REPLAY_STAGES[stageKey].station,
        mode: 'replay',
        upstreamStatus: 'replay',
        lang: langCode,
        origin,
        stage: stageKey,
      });
      try {
        await speech.play(previewAlert.voice_script, langCode);
      } catch {
        // Autoplay restriction handled gracefully; dwell timer still holds full step pause
      }
    },
    [origin, speech]
  );

  const runJudgeDemo = useCallback(async () => {
    const masterController = new AbortController();
    abortControllerRef.current = masterController;
    isRunningRef.current = true;
    isPausedRef.current = false;
    skipStepRequestedRef.current = false;

    setDemoRunning(true);
    setDemoPaused(false);
    setQrOpen(false);

    try {
      for (const step of JUDGE_DEMO_STEPS) {
        if (!isRunningRef.current || masterController.signal.aborted) break;

        skipStepRequestedRef.current = false;
        stepAbortRef.current?.abort();
        const stepController = new AbortController();
        stepAbortRef.current = stepController;

        setDemoStepIndex(step.stepNumber);
        setDemoCaption(step.caption);
        setDemoSecondsLeft(step.durationMs / 1000);
        setDemoStepElapsedRatio(0);
        speech.stop();

        switch (step.stepNumber) {
          case 1: {
            // 8s — Civic Safety & Live Feed Overview
            setMode('live');
            setLang('en');
            setTraceOpen(false);
            setQrOpen(false);
            if (allLiveStations.length === 0) {
              void fetchLiveFeed(false);
            }
            focusDemoTarget('emergency-bar');
            await waitMs(step.durationMs, step.durationMs);
            break;
          }

          case 2: {
            // 8s — Switch to 4-Stage Replay Simulator (Normal, 25.20m)
            setMode('replay');
            setReplayStage('normal');
            setTraceOpen(false);
            focusDemoTarget('replay-stepper');
            await waitMs(step.durationMs, step.durationMs);
            break;
          }

          case 3: {
            // 9s — Stage 2 (Waspada, 28.40m) & Deterministic Rule Trace expanded
            setMode('replay');
            setReplayStage('waspada');
            setTraceOpen(true);
            focusDemoTarget('rule-trace');
            await waitMs(step.durationMs, step.durationMs);
            break;
          }

          case 4: {
            // 9s — Stage 3 (Amaran, 29.80m) in Bahasa Melayu (ms) + pre-warm BM voice
            setMode('replay');
            setReplayStage('amaran');
            setLang('ms');
            setTraceOpen(false);
            focusDemoTarget('alert-card');
            prefetchDemoVoice('amaran', 'ms');
            await waitMs(step.durationMs, step.durationMs);
            break;
          }

          case 5: {
            // 12s — One-Tap Voice Audio (Bahasa Melayu)
            setMode('replay');
            setReplayStage('amaran');
            setLang('ms');
            focusDemoTarget('voice-player');
            void playDemoVoiceNonBlocking('amaran', 'ms');
            await waitMs(step.durationMs, step.durationMs);
            speech.stop();
            break;
          }

          case 6: {
            // 8s — Instant switch: English (4s) -> Mandarin 中文 (4s) + pre-warm Tamil voice
            setMode('replay');
            setReplayStage('amaran');
            setLang('en');
            focusDemoTarget('lang-switcher');
            prefetchDemoVoice('amaran', 'ta');
            const firstHalf = await waitMs(4000, step.durationMs, 0);
            if (firstHalf === 'completed') {
              setLang('zh');
              await waitMs(4000, step.durationMs, 4000);
            }
            break;
          }

          case 7: {
            // 12s — Tamil (ta) + Tamil voice playback
            setMode('replay');
            setReplayStage('amaran');
            setLang('ta');
            focusDemoTarget('alert-card');
            void playDemoVoiceNonBlocking('amaran', 'ta');
            await waitMs(step.durationMs, step.durationMs);
            speech.stop();
            break;
          }

          case 8: {
            // 10s — Stage 4 (Bahaya, 31.50m) Evacuation Alert in English
            setMode('replay');
            setReplayStage('bahaya');
            setLang('en');
            focusDemoTarget('alert-card');
            await waitMs(step.durationMs, step.durationMs);
            break;
          }

          case 9: {
            // 10s — Mobile QR Code Modal (7s) -> Close -> Spotlight WhatsApp Share (3s)
            setMode('replay');
            setReplayStage('bahaya');
            setLang('en');
            setSpotlight(null);
            setQrOpen(true);
            const qrOutcome = await waitMs(7000, step.durationMs, 0);
            setQrOpen(false);
            if (qrOutcome === 'completed') {
              focusDemoTarget('whatsapp-share');
              await waitMs(3000, step.durationMs, 7000);
            }
            break;
          }

          case 10: {
            // 14s — AI Rumour Checker Case 1 (Matches Official Data)
            setMode('replay');
            setReplayStage('bahaya');
            setLang('en');
            setQrOpen(false);
            focusDemoTarget('rumour-panel');
            const t0 = Date.now();
            await verifierRef.current?.runSampleCase(
              'official_match',
              'en',
              stepController.signal
            );
            if (!isRunningRef.current || masterController.signal.aborted) break;
            if (!skipStepRequestedRef.current) {
              focusDemoTarget('rumour-verdict');
              const spent = Math.min(step.durationMs - 1500, Date.now() - t0);
              await waitMs(Math.max(1500, step.durationMs - spent), step.durationMs, Math.max(0, spent));
            }
            break;
          }

          case 11: {
            // 14s — AI Rumour Checker Case 2 (Not Confirmed Viral Dam Rumour)
            focusDemoTarget('rumour-panel');
            const t0 = Date.now();
            await verifierRef.current?.runSampleCase(
              'false_dam_rumour',
              'en',
              stepController.signal
            );
            if (!isRunningRef.current || masterController.signal.aborted) break;
            if (!skipStepRequestedRef.current) {
              focusDemoTarget('rumour-verdict');
              const spent = Math.min(step.durationMs - 1500, Date.now() - t0);
              await waitMs(Math.max(1500, step.durationMs - spent), step.durationMs, Math.max(0, spent));
            }
            break;
          }

          case 12: {
            // 15s — AI Rumour Checker Case 3 (Possible Emergency — Call 999)
            focusDemoTarget('rumour-panel');
            const t0 = Date.now();
            await verifierRef.current?.runSampleCase(
              'trapped_sos',
              'en',
              stepController.signal
            );
            if (!isRunningRef.current || masterController.signal.aborted) break;
            if (!skipStepRequestedRef.current) {
              focusDemoTarget('rumour-verdict');
              const spent = Math.min(step.durationMs - 1500, Date.now() - t0);
              await waitMs(Math.max(1500, step.durationMs - spent), step.durationMs, Math.max(0, spent));
            }
            break;
          }
        }
      }
    } finally {
      if (abortControllerRef.current === masterController) {
        stopDemo();
      }
    }
  }, [
    allLiveStations.length,
    fetchLiveFeed,
    focusDemoTarget,
    playDemoVoiceNonBlocking,
    prefetchDemoVoice,
    speech,
    stopDemo,
    waitMs,
  ]);

  /**
   * Synchronously primes/unlocks the <audio> element inside the Start button click gesture
   * so autoplay policies permit subsequent playback without throwing unhandled rejections.
   */
  const handleStartDemoClick = useCallback(() => {
    speech.unlock();
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Safe fallback when browser restricts audio context
    }
    void runJudgeDemo();
  }, [runJudgeDemo, speech]);

  const showLiveFallbackInCard =
    mode === 'live' && allLiveStations.length === 0 && !liveLoading;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* Hidden audio element unlocked synchronously on Judge Demo button click */}
      <audio ref={audioElRef} preload="none" aria-hidden="true" className="hidden" />

      {/* Persistent Single-Row Sticky Emergency & Prototype Disclaimer Bar */}
      <EmergencyTopBar ui={ui} highlighted={spotlight === 'emergency-bar'} />

      {/* Header with Brand, 4-Language Segmented Switcher, Dual Data Mode, and Judge Demo */}
      <ControlBar
        lang={lang}
        onChangeLang={handleChangeLang}
        mode={mode}
        onChangeMode={handleChangeMode}
        demoRunning={demoRunning}
        onStartDemo={handleStartDemoClick}
        onStopDemo={stopDemo}
        langHighlighted={spotlight === 'lang-switcher'}
        ui={ui}
      />

      {/* Main Content: ~66% Primary Alert Column + ~34% AI Rumour & Q&A Verification Column */}
      <main className="flex-1 w-full mx-auto max-w-[1280px] px-4 sm:px-6 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Primary Column */}
          <div className="lg:col-span-8 space-y-5 min-w-0">
            {mode === 'replay' ? (
              <ReplayStepper
                stage={replayStage}
                onSelectStage={handleSelectReplayStage}
                onStep={handleStepReplay}
                highlighted={spotlight === 'replay-stepper'}
                ui={ui}
              />
            ) : (
              <LiveStationPicker
                stations={filteredLiveStations}
                totalCount={allLiveStations.length}
                selectedStationId={activeLiveStation?.station_id ?? null}
                onSelectStation={(id) => {
                  speech.stop();
                  setSelectedLiveStationId(id);
                }}
                stateFilter={stateFilter}
                onChangeStateFilter={(nextState) => {
                  speech.stop();
                  setStateFilter(nextState);
                }}
                upstreamStatus={upstreamStatus}
                fetchedAtMyt={fetchedAtMyt}
                notice={
                  showLiveFallbackInCard ? ui.fallbackReplayNotice : liveNotice
                }
                weatherWarnings={weatherWarnings}
                loading={liveLoading}
                onRefresh={() => void fetchLiveFeed(true)}
                onSwitchToReplay={() => handleChangeMode('replay')}
                highlighted={spotlight === 'live-feed' || spotlight === 'emergency-bar'}
                ui={ui}
              />
            )}

            <ActiveAlertCard
              alert={activeAlert}
              speechState={speech.state}
              speechProgress={speech.progress}
              speechSupported={speech.supported}
              usedFallbackVoice={speech.usedFallbackVoice}
              activeVoiceName={speech.activeVoiceName}
              speechErrorMessage={speech.errorMessage}
              onPlayVoice={handlePlayVoice}
              onPauseVoice={speech.pause}
              onResumeVoice={speech.resume}
              onStopVoice={speech.stop}
              onOpenQr={() => setQrOpen(true)}
              traceOpen={traceOpen}
              onToggleTrace={() => setTraceOpen((prev) => !prev)}
              spotlight={spotlight}
              ui={ui}
            />
          </div>

          {/* Right Verification Column (non-overlapping sticky offset below 48px top bar) */}
          <div className="lg:col-span-4 min-w-0 lg:sticky lg:top-16">
            <RumourVerifierPanel
              ref={verifierRef}
              mode={activeAlert.mode}
              stationId={activeAlert.station_id}
              stage={replayStage}
              lang={lang}
              spotlight={spotlight}
              ui={ui}
            />
          </div>
        </div>
      </main>

      {/* Footer Emergency Strip + Official JPS / NADMA Attribution */}
      <EmergencyFooter ui={ui} />

      {/* Scannable Mobile QR Code Modal */}
      <QrCodeModal
        open={qrOpen}
        deepLink={deepLink}
        stationName={activeAlert.station_name}
        severityLabel={`${LOCKED_GLOSSARY[lang][activeAlert.severity] ?? activeAlert.severity} · ${activeAlert.water_level_m.toFixed(2)} m`}
        onClose={() => setQrOpen(false)}
        ui={ui}
      />

      {/* Floating Bottom-Right Judge Walkthrough Presenter Controller Bar */}
      <DemoCaptionBar
        visible={demoRunning}
        stepIndex={demoStepIndex}
        totalSteps={TOTAL_DEMO_STEPS}
        caption={demoCaption}
        isPaused={demoPaused}
        secondsRemaining={demoSecondsLeft}
        stepElapsedRatio={demoStepElapsedRatio}
        onTogglePause={togglePauseDemo}
        onNextStep={advanceDemoStep}
        onStop={stopDemo}
      />
    </div>
  );
}
