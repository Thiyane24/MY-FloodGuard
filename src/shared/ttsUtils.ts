import type { LanguageCode } from './types';

export interface VoiceDescriptor {
  name: string;
  lang: string;
}

/**
 * Normalizes alert text strictly for natural spoken pronunciation while keeping
 * on-screen display strings untouched (e.g., Tamil reads "29.80m" as "29.80 மீட்டர்").
 */
export function prepareTextForTts(text: string, lang: LanguageCode): string {
  const trimmed = text.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';

  if (lang === 'ta') {
    return trimmed
      .replace(/(\d+(?:\.\d+)?)\s*m(?:-ஐ)?\b/gi, '$1 மீட்டர்')
      .replace(/\s*@\s*/g, ' அருகே ')
      .replace(/\s*—\s*/g, '. ')
      .replace(/\bJPS\b/g, 'ஜே.பி.எஸ்')
      .replace(/\bNADMA\b/g, 'நாட்மா')
      .replace(/\bAPM\b/g, 'ஏ.பி.எம்')
      .replace(/\bMERS\s*999\b/g, 'மெர்ஸ் 999')
      .replace(/\bPPS\b/g, 'பி.பி.எஸ்')
      .replace(/\bNormal\b/g, 'இயல்பு')
      .replace(/\bWaspada\b/g, 'வஸ்பாடா')
      .replace(/\bAmaran\b/g, 'அமாரான்')
      .replace(/\bBahaya\b/g, 'பஹாயா')
      .replace(/\bPusat Pemindahan Sementara\b/gi, 'தற்காலிக நிவாரண மையம்')
      .replace(/\bSungai Klang\b/gi, 'சுங்கை கிள்ளான்')
      .replace(/\bJambatan Sulaiman\b/gi, 'ஜம்பாத்தான் சுலைமான்');
  }

  if (lang === 'ms') {
    return trimmed
      .replace(/(\d+(?:\.\d+)?)\s*m\b/gi, '$1 meter')
      .replace(/\s*@\s*/g, ' di ');
  }

  if (lang === 'zh') {
    return trimmed
      .replace(/(\d+(?:\.\d+)?)\s*m\b/gi, '$1米')
      .replace(/\s*@\s*/g, ' ');
  }

  // English
  return trimmed
    .replace(/(\d+(?:\.\d+)?)\s*m\b/gi, '$1 metres')
    .replace(/\s*@\s*/g, ' at ');
}

/**
 * Checks whether a byte buffer starts with a valid RIFF...WAVE header.
 */
export function isRiffWav(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 44 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x41 && // A
    bytes[10] === 0x56 && // V
    bytes[11] === 0x45 // E
  );
}

/**
 * Gemini 3.8 unary TTS returns a complete RIFF WAV file by default (24kHz mono 16-bit).
 * Returns existing WAV bytes untouched; wraps raw L16 PCM only when no RIFF header is present.
 */
export function ensureWavBytes(
  raw: Uint8Array,
  mimeType = 'audio/wav',
  sampleRate = 24000
): Uint8Array {
  if (isRiffWav(raw)) {
    return raw;
  }
  const lower = mimeType.toLowerCase();
  if (!lower.includes('pcm') && !lower.includes('l16')) {
    return raw;
  }

  const header = new Uint8Array(44);
  const view = new DataView(header.buffer);
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);

  header.set([0x52, 0x49, 0x46, 0x46], 0); // "RIFF"
  view.setUint32(4, 36 + raw.byteLength, true);
  header.set([0x57, 0x41, 0x56, 0x45], 8); // "WAVE"
  header.set([0x66, 0x6d, 0x74, 0x20], 12); // "fmt "
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // Linear PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  header.set([0x64, 0x61, 0x74, 0x61], 36); // "data"
  view.setUint32(40, raw.byteLength, true);

  const combined = new Uint8Array(44 + raw.byteLength);
  combined.set(header, 0);
  combined.set(raw, 44);
  return combined;
}

const ALLOWED_PREFIXES: Record<LanguageCode, string[]> = {
  ms: ['ms', 'id'],
  en: ['en'],
  zh: ['zh', 'cmn'],
  ta: ['ta'],
};

/**
 * Strictly matches an installed browser SpeechSynthesis voice for the requested language.
 * NEVER falls back to an unrelated English voice (e.g. voices[0]) when Tamil/Malay/Mandarin
 * voices are missing on the user's device.
 */
export function matchDeviceVoice<T extends VoiceDescriptor>(
  voices: T[],
  lang: LanguageCode,
  preferredLocales: string[]
): { voice: T | null; isExact: boolean; targetLocale: string } {
  const targetLocale = preferredLocales[0] ?? lang;

  // 1. Exact locale match (e.g. ta-IN, ta-MY, ta-SG)
  for (let i = 0; i < preferredLocales.length; i += 1) {
    const code = preferredLocales[i].toLowerCase();
    const exact = voices.find((v) => v.lang.toLowerCase().replace('_', '-') === code);
    if (exact) {
      return {
        voice: exact,
        isExact: exact.lang.toLowerCase().startsWith(lang),
        targetLocale,
      };
    }
  }

  // 2. Prefix match restricted strictly to the language's own allowed family
  const allowed = ALLOWED_PREFIXES[lang];
  for (const prefix of allowed) {
    const partial = voices.find((v) => {
      const normalized = v.lang.toLowerCase().replace('_', '-');
      return normalized === prefix || normalized.startsWith(`${prefix}-`);
    });
    if (partial) {
      return {
        voice: partial,
        isExact: partial.lang.toLowerCase().startsWith(lang),
        targetLocale,
      };
    }
  }

  // 3. No compatible voice installed — return null rather than reading Tamil in English
  return { voice: null, isExact: false, targetLocale };
}
