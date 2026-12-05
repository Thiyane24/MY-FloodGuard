import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { SILENT_WAV_DATA_URI } from '../shared/demoTimeline';
import { LANGUAGES } from '../shared/glossary';
import { matchDeviceVoice, prepareTextForTts } from '../shared/ttsUtils';
import type { LanguageCode } from '../shared/types';

export type SpeechState = 'idle' | 'loading' | 'playing' | 'paused';

const CLIENT_CACHE_MAX = 24;

const UNAVAILABLE_BY_LANG: Record<LanguageCode, string> = {
  ms: 'Audio suara Bahasa Melayu tidak dapat dimuatkan buat sementara waktu. Sila cuba lagi.',
  en: 'Voice audio could not be loaded right now. Please tap Listen to try again.',
  zh: '暂时无法加载语音播报，请稍后重试。',
  ta: 'தமிழ் குரல் ஆடியோவை இப்போது ஏற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
};

const AUTOPLAY_BLOCKED_BY_LANG: Record<LanguageCode, string> = {
  ms: 'Pelayar menyekat main balik automatik. Tekan "Dengar Amaran" untuk memainkan audio.',
  en: 'Autoplay was blocked by your browser. Tap "Listen to Alert" to play the audio.',
  zh: '浏览器阻止了自动播放，请点击“收听语音警报”播放。',
  ta: 'தானியங்கி ஒலிபரப்பை உலாவி தடுத்துள்ளது. "எச்சரிக்கையைக் கேட்க" பொத்தானை அழுத்தவும்.',
};

interface UseSpeechPlayerResult {
  state: SpeechState;
  progress: number; // 0 to 100
  supported: boolean;
  usedFallbackVoice: boolean;
  activeVoiceName: string | null;
  errorMessage: string | null;
  unlock: () => void;
  prefetch: (text: string, lang: LanguageCode) => Promise<void>;
  play: (text: string, lang: LanguageCode) => Promise<void>;
  pause: () => void;
  resume: () => void;
  stop: () => void;
}

export function useSpeechPlayer(
  sharedAudioRef?: RefObject<HTMLAudioElement | null>
): UseSpeechPlayerResult {
  const [hasSpeechSynth] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      'SpeechSynthesisUtterance' in window
  );
  const [supported] = useState<boolean>(
    () => typeof window !== 'undefined' && (typeof Audio !== 'undefined' || hasSpeechSynth)
  );
  const [state, setState] = useState<SpeechState>('idle');
  const [progress, setProgress] = useState<number>(0);
  const [usedFallbackVoice, setUsedFallbackVoice] = useState<boolean>(false);
  const [activeVoiceName, setActiveVoiceName] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fallbackAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeEngineRef = useRef<'audio' | 'synth' | null>(null);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const blobCacheRef = useRef<Map<string, string>>(new Map());
  const prefetchPendingRef = useRef<Map<string, Promise<string | null>>>(new Map());

  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const elapsedBeforePauseRef = useRef<number>(0);
  const estimatedDurationRef = useRef<number>(9000);
  const sessionIdRef = useRef<number>(0);

  const getAudioElement = useCallback((): HTMLAudioElement | null => {
    if (sharedAudioRef?.current) return sharedAudioRef.current;
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!fallbackAudioRef.current) {
      const el = new Audio();
      el.preload = 'auto';
      fallbackAudioRef.current = el;
    }
    return fallbackAudioRef.current;
  }, [sharedAudioRef]);

  const clearProgressTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const detachAudioListeners = useCallback((el: HTMLAudioElement | null) => {
    if (!el) return;
    el.ontimeupdate = null;
    el.onended = null;
    el.onerror = null;
    el.onplaying = null;
  }, []);

  const cacheBlobUrl = useCallback((key: string, url: string) => {
    const cache = blobCacheRef.current;
    if (cache.has(key)) {
      const old = cache.get(key);
      if (old && old !== url) URL.revokeObjectURL(old);
      cache.delete(key);
    } else if (cache.size >= CLIENT_CACHE_MAX) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey) {
        const oldUrl = cache.get(oldestKey);
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        cache.delete(oldestKey);
      }
    }
    cache.set(key, url);
  }, []);

  useEffect(() => {
    if (hasSpeechSynth) {
      const synth = window.speechSynthesis;
      const loadVoices = () => {
        voicesRef.current = synth.getVoices();
      };
      loadVoices();
      synth.addEventListener?.('voiceschanged', loadVoices);
      return () => {
        synth.removeEventListener?.('voiceschanged', loadVoices);
      };
    }
    return undefined;
  }, [hasSpeechSynth]);

  useEffect(() => {
    const cacheRef = blobCacheRef;
    return () => {
      sessionIdRef.current += 1;
      fetchAbortRef.current?.abort();
      clearProgressTimer();
      const el = sharedAudioRef?.current ?? fallbackAudioRef.current;
      if (el) {
        detachAudioListeners(el);
        try {
          el.pause();
        } catch {
          // Ignore teardown error
        }
      }
      if (hasSpeechSynth) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore teardown error
        }
      }
      for (const url of cacheRef.current.values()) {
        URL.revokeObjectURL(url);
      }
      cacheRef.current.clear();
    };
  }, [clearProgressTimer, detachAudioListeners, hasSpeechSynth, sharedAudioRef]);

  const startSynthProgressTimer = useCallback(
    (sessionId: number) => {
      clearProgressTimer();
      startTimeRef.current = Date.now();
      timerRef.current = window.setInterval(() => {
        if (sessionIdRef.current !== sessionId) {
          clearProgressTimer();
          return;
        }
        const elapsed = elapsedBeforePauseRef.current + (Date.now() - startTimeRef.current);
        const pct = Math.min(96, Math.round((elapsed / estimatedDurationRef.current) * 100));
        setProgress(pct);
      }, 120);
    },
    [clearProgressTimer]
  );

  /**
   * Synchronously primes the <audio> element inside a user click gesture so async
   * neural WAV fetches can play cleanly under strict browser autoplay policies.
   */
  const unlock = useCallback(() => {
    try {
      const el = getAudioElement();
      if (!el) return;
      if (!el.paused) return;
      el.src = SILENT_WAV_DATA_URI;
      el.volume = 0;
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (el.src === SILENT_WAV_DATA_URI) {
            el.pause();
            el.currentTime = 0;
            el.volume = 1;
          }
        }).catch(() => {
          el.volume = 1;
        });
      }
    } catch {
      // Safe ignore when browser restricts audio unlock
    }
  }, [getAudioElement]);

  const stop = useCallback(() => {
    sessionIdRef.current += 1;
    fetchAbortRef.current?.abort();
    fetchAbortRef.current = null;
    clearProgressTimer();
    elapsedBeforePauseRef.current = 0;
    activeEngineRef.current = null;

    const el = getAudioElement();
    if (el) {
      detachAudioListeners(el);
      try {
        el.pause();
        el.currentTime = 0;
        el.volume = 1;
      } catch {
        // Safe ignore
      }
    }

    if (hasSpeechSynth) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Safe ignore
      }
    }

    setState('idle');
    setProgress(0);
    setActiveVoiceName(null);
    setUsedFallbackVoice(false);
    setErrorMessage(null);
  }, [clearProgressTimer, detachAudioListeners, getAudioElement, hasSpeechSynth]);

  const pause = useCallback(() => {
    if (state !== 'playing') return;
    if (activeEngineRef.current === 'audio') {
      const el = getAudioElement();
      if (el) {
        try {
          el.pause();
          setState('paused');
        } catch {
          stop();
        }
      }
      return;
    }
    if (activeEngineRef.current === 'synth' && hasSpeechSynth) {
      try {
        window.speechSynthesis.pause();
        elapsedBeforePauseRef.current += Date.now() - startTimeRef.current;
        clearProgressTimer();
        setState('paused');
      } catch {
        stop();
      }
    }
  }, [clearProgressTimer, getAudioElement, hasSpeechSynth, state, stop]);

  const resume = useCallback(() => {
    if (state !== 'paused') return;
    if (activeEngineRef.current === 'audio') {
      const el = getAudioElement();
      if (el) {
        el.play()
          .then(() => setState('playing'))
          .catch(() => stop());
      }
      return;
    }
    if (activeEngineRef.current === 'synth' && hasSpeechSynth) {
      try {
        window.speechSynthesis.resume();
        setState('playing');
        startSynthProgressTimer(sessionIdRef.current);
      } catch {
        stop();
      }
    }
  }, [getAudioElement, hasSpeechSynth, startSynthProgressTimer, state, stop]);

  const fetchNeuralAudioUrl = useCallback(
    async (text: string, lang: LanguageCode, signal?: AbortSignal): Promise<string> => {
      const cacheKey = `${lang}::${text.trim()}`;
      const cached = blobCacheRef.current.get(cacheKey);
      if (cached) return cached;

      const existingPrefetch = prefetchPendingRef.current.get(cacheKey);
      if (existingPrefetch) {
        const resolved = await existingPrefetch;
        if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
        if (resolved) return resolved;
      }

      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text.trim().slice(0, 1200), lang }),
        signal,
      });

      if (!res.ok) {
        throw new Error(`TTS HTTP ${res.status}`);
      }

      const contentType = res.headers.get('content-type') ?? '';
      if (!contentType.includes('audio/')) {
        throw new Error('Unexpected TTS response type');
      }

      const blob = await res.blob();
      if (blob.size < 128) {
        throw new Error('Empty audio payload');
      }

      const blobUrl = URL.createObjectURL(blob);
      cacheBlobUrl(cacheKey, blobUrl);
      return blobUrl;
    },
    [cacheBlobUrl]
  );

  /**
   * Quietly pre-warms server and client WAV audio cache (e.g. before Judge Demo audio steps).
   */
  const prefetch = useCallback(
    async (text: string, lang: LanguageCode): Promise<void> => {
      const cleaned = text.trim();
      if (!cleaned) return;
      const cacheKey = `${lang}::${cleaned}`;
      if (blobCacheRef.current.has(cacheKey) || prefetchPendingRef.current.has(cacheKey)) {
        return;
      }

      const task = (async (): Promise<string | null> => {
        try {
          const res = await fetch('/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: cleaned.slice(0, 1200), lang }),
          });
          if (!res.ok) return null;
          const ct = res.headers.get('content-type') ?? '';
          if (!ct.includes('audio/')) return null;
          const blob = await res.blob();
          if (blob.size < 128) return null;
          const url = URL.createObjectURL(blob);
          cacheBlobUrl(cacheKey, url);
          return url;
        } catch {
          return null;
        }
      })();

      prefetchPendingRef.current.set(cacheKey, task);
      try {
        await task;
      } finally {
        prefetchPendingRef.current.delete(cacheKey);
      }
    },
    [cacheBlobUrl]
  );

  /**
   * Strict language-matched SpeechSynthesis fallback used ONLY when server neural TTS
   * is unavailable. Never falls back to an English voice for Tamil/Malay/Mandarin.
   */
  const tryMatchedDeviceSpeech = useCallback(
    (text: string, lang: LanguageCode, mySession: number): boolean => {
      if (!hasSpeechSynth) return false;
      try {
        const synth = window.speechSynthesis;
        const voices = synth.getVoices().length > 0 ? synth.getVoices() : voicesRef.current;
        voicesRef.current = voices;
        const meta = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];
        const picked = matchDeviceVoice(voices, lang, meta.speechLangs);

        // Critical: NEVER speak Tamil/Malay/Mandarin using an unrelated English voice
        if (!picked.voice) {
          return false;
        }

        synth.cancel();
        const spokenText = prepareTextForTts(text, lang);
        const utterance = new SpeechSynthesisUtterance(spokenText);
        utterance.voice = picked.voice;
        utterance.lang = picked.voice.lang;
        utterance.rate = lang === 'zh' || lang === 'ta' ? 0.94 : 0.96;
        utterance.pitch = 1.0;

        activeEngineRef.current = 'synth';
        setUsedFallbackVoice(!picked.isExact);
        setActiveVoiceName(`${picked.voice.name} (${picked.voice.lang})`);
        setErrorMessage(null);

        const charsPerSec = lang === 'zh' ? 5 : 13;
        estimatedDurationRef.current = Math.max(
          4000,
          Math.min(28000, (spokenText.length / charsPerSec) * 1000)
        );

        setState('playing');
        setProgress(4);
        startSynthProgressTimer(mySession);

        const finish = (completed: boolean) => {
          if (sessionIdRef.current !== mySession) return;
          clearProgressTimer();
          activeEngineRef.current = null;
          setProgress(completed ? 100 : 0);
          setState('idle');
          if (completed) {
            window.setTimeout(() => {
              if (sessionIdRef.current === mySession) setProgress(0);
            }, 400);
          }
        };

        utterance.onend = () => finish(true);
        utterance.onerror = () => finish(false);
        synth.speak(utterance);
        return true;
      } catch {
        return false;
      }
    },
    [clearProgressTimer, hasSpeechSynth, startSynthProgressTimer]
  );

  const play = useCallback(
    async (text: string, lang: LanguageCode): Promise<void> => {
      sessionIdRef.current += 1;
      const mySession = sessionIdRef.current;

      fetchAbortRef.current?.abort();
      const abortController = new AbortController();
      fetchAbortRef.current = abortController;

      clearProgressTimer();
      elapsedBeforePauseRef.current = 0;
      activeEngineRef.current = null;
      setErrorMessage(null);
      setUsedFallbackVoice(false);

      const audioEl = getAudioElement();
      if (audioEl) {
        detachAudioListeners(audioEl);
        try {
          audioEl.pause();
          audioEl.currentTime = 0;
        } catch {
          // Safe ignore
        }
      }
      if (hasSpeechSynth) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Safe ignore
        }
      }

      if (!supported) {
        setState('idle');
        setProgress(0);
        return;
      }

      const meta = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];
      const cacheKey = `${lang}::${text.trim()}`;
      const isCached = blobCacheRef.current.has(cacheKey);

      setActiveVoiceName(isCached ? `${meta.speechLangs[0]} · Neural` : `${meta.speechLangs[0]}`);
      setState('loading');
      setProgress(0);

      // 1. Primary: Server-side native neural TTS (consistent Tamil/BM/ZH/EN across all devices)
      if (audioEl) {
        try {
          const blobUrl = await fetchNeuralAudioUrl(text, lang, abortController.signal);
          if (sessionIdRef.current !== mySession || abortController.signal.aborted) {
            return;
          }

          activeEngineRef.current = 'audio';
          audioEl.src = blobUrl;
          audioEl.volume = 1;
          audioEl.currentTime = 0;

          audioEl.onplaying = () => {
            if (sessionIdRef.current !== mySession) return;
            setState('playing');
            setActiveVoiceName(`${meta.speechLangs[0]} · Neural`);
          };

          audioEl.ontimeupdate = () => {
            if (sessionIdRef.current !== mySession) return;
            if (audioEl.duration && Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
              const pct = Math.min(99, Math.round((audioEl.currentTime / audioEl.duration) * 100));
              setProgress(pct);
            }
          };

          audioEl.onended = () => {
            if (sessionIdRef.current !== mySession) return;
            detachAudioListeners(audioEl);
            activeEngineRef.current = null;
            setProgress(100);
            setState('idle');
            window.setTimeout(() => {
              if (sessionIdRef.current === mySession) setProgress(0);
            }, 400);
          };

          audioEl.onerror = () => {
            if (sessionIdRef.current !== mySession) return;
            detachAudioListeners(audioEl);
            activeEngineRef.current = null;
            setState('idle');
            setProgress(0);
            setErrorMessage(UNAVAILABLE_BY_LANG[lang]);
          };

          await audioEl.play();
          if (sessionIdRef.current === mySession) {
            setState('playing');
            setActiveVoiceName(`${meta.speechLangs[0]} · Neural`);
          }
          return;
        } catch (err) {
          if (
            sessionIdRef.current !== mySession ||
            abortController.signal.aborted ||
            (err instanceof Error && err.name === 'AbortError')
          ) {
            return;
          }

          // If the browser blocked autoplay of valid WAV audio, do NOT drop into an English OS voice
          if (err instanceof Error && err.name === 'NotAllowedError') {
            detachAudioListeners(audioEl);
            activeEngineRef.current = null;
            setState('idle');
            setProgress(0);
            setActiveVoiceName(null);
            setErrorMessage(AUTOPLAY_BLOCKED_BY_LANG[lang]);
            return;
          }
          // Otherwise fall through to strict language-matched OS speech fallback
        }
      }

      if (sessionIdRef.current !== mySession) return;

      // 2. Fallback: Only if the user's device actually has a native voice for this exact language
      const started = tryMatchedDeviceSpeech(text, lang, mySession);
      if (!started && sessionIdRef.current === mySession) {
        activeEngineRef.current = null;
        setState('idle');
        setProgress(0);
        setActiveVoiceName(null);
        setErrorMessage(UNAVAILABLE_BY_LANG[lang]);
      }
    },
    [
      clearProgressTimer,
      detachAudioListeners,
      fetchNeuralAudioUrl,
      getAudioElement,
      hasSpeechSynth,
      supported,
      tryMatchedDeviceSpeech,
    ]
  );

  return {
    state,
    progress,
    supported,
    usedFallbackVoice,
    activeVoiceName,
    errorMessage,
    unlock,
    prefetch,
    play,
    pause,
    resume,
    stop,
  };
}
