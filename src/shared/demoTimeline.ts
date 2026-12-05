export type DemoSpotlightTarget =
  | 'emergency-bar'
  | 'live-feed'
  | 'replay-stepper'
  | 'rule-trace'
  | 'alert-card'
  | 'voice-player'
  | 'lang-switcher'
  | 'whatsapp-share'
  | 'rumour-panel'
  | 'rumour-verdict'
  | null;

export interface JudgeDemoStep {
  stepNumber: number;
  id: string;
  title: string;
  durationMs: number;
  caption: string;
  spotlight: DemoSpotlightTarget;
}

/**
 * Exact 12-step slow Judge Presentation Mode timeline (~129s active dwell, ~145–150s with smooth transitions & AI checks).
 */
export const JUDGE_DEMO_STEPS: readonly JudgeDemoStep[] = [
  {
    stepNumber: 1,
    id: 'live-overview',
    title: 'Civic Safety & Live Feed',
    durationMs: 8000,
    caption:
      '1/12: Live Malaysian JPS hydrological telemetry with persistent 999 / 991 emergency hotlines.',
    spotlight: 'emergency-bar',
  },
  {
    stepNumber: 2,
    id: 'replay-normal',
    title: 'Replay Stage 1 — Normal',
    durationMs: 8000,
    caption:
      '2/12: Switching to Replay Simulator — Stage 1: Normal baseline (25.20m) at Sungai Klang.',
    spotlight: 'replay-stepper',
  },
  {
    stepNumber: 3,
    id: 'replay-waspada-trace',
    title: 'Stage 2 — Waspada & Rule Trace',
    durationMs: 9000,
    caption:
      '3/12: Stage 2: Waspada (Alert) — 100% deterministic threshold rule trace (zero AI guesswork).',
    spotlight: 'rule-trace',
  },
  {
    stepNumber: 4,
    id: 'replay-amaran-ms',
    title: 'Stage 3 — Amaran (BM)',
    durationMs: 9000,
    caption:
      '4/12: Stage 3: Amaran (Warning) — Plain-language Bahasa Melayu warning & NADMA checklist.',
    spotlight: 'alert-card',
  },
  {
    stepNumber: 5,
    id: 'voice-ms',
    title: 'Voice Alert — Bahasa Melayu',
    durationMs: 12000,
    caption:
      '5/12: Playing Malaysian neural voice alert in Bahasa Melayu for elderly & low-literacy accessibility.',
    spotlight: 'voice-player',
  },
  {
    stepNumber: 6,
    id: 'lang-en-zh',
    title: 'Instant Translation (EN & 中文)',
    durationMs: 8000,
    caption:
      '6/12: Instant translation across English and Mandarin (中文) with locked JPS/PPS terms.',
    spotlight: 'lang-switcher',
  },
  {
    stepNumber: 7,
    id: 'voice-ta',
    title: 'Tamil Alert & Voice Playback',
    durationMs: 12000,
    caption:
      '7/12: Switching to Tamil (தமிழ்) and playing Tamil neural voice warning.',
    spotlight: 'alert-card',
  },
  {
    stepNumber: 8,
    id: 'replay-bahaya-en',
    title: 'Stage 4 — Bahaya Evacuation',
    durationMs: 10000,
    caption:
      '8/12: Stage 4: Bahaya (Danger, 31.50m) — Immediate evacuation to Pusat Pemindahan Sementara (PPS).',
    spotlight: 'alert-card',
  },
  {
    stepNumber: 9,
    id: 'qr-and-whatsapp',
    title: 'Mobile QR & WhatsApp Share',
    durationMs: 10000,
    caption:
      '9/12: Zero-install mobile QR code & one-tap WhatsApp family alert sharing.',
    spotlight: 'whatsapp-share',
  },
  {
    stepNumber: 10,
    id: 'rumour-match',
    title: 'Rumour Case 1 — Official Match',
    durationMs: 14000,
    caption:
      '10/12: AI Rumour Checker (Case 1) — Claim verified against active JPS telemetry: Matches Official Data.',
    spotlight: 'rumour-verdict',
  },
  {
    stepNumber: 11,
    id: 'rumour-unconfirmed',
    title: 'Rumour Case 2 — Dam Rumour',
    durationMs: 14000,
    caption:
      '11/12: AI Rumour Checker (Case 2) — False viral dam-collapse rumour flagged as Not Confirmed.',
    spotlight: 'rumour-verdict',
  },
  {
    stepNumber: 12,
    id: 'rumour-sos',
    title: 'Rumour Case 3 — Trapped SOS',
    durationMs: 15000,
    caption:
      '12/12: AI Rumour Checker (Case 3) — Trapped resident SOS escalated immediately to 999 / 991.',
    spotlight: 'rumour-verdict',
  },
] as const;

export const TOTAL_DEMO_STEPS = JUDGE_DEMO_STEPS.length;

export function getTotalDemoDwellSeconds(): number {
  const totalMs = JUDGE_DEMO_STEPS.reduce((sum, step) => sum + step.durationMs, 0);
  return Math.round(totalMs / 1000);
}

export function computeStepProgressPct(stepNumber: number, stepElapsedRatio = 0): number {
  if (TOTAL_DEMO_STEPS === 0) return 0;
  const clampedStep = Math.max(1, Math.min(TOTAL_DEMO_STEPS, stepNumber));
  const clampedRatio = Math.max(0, Math.min(1, stepElapsedRatio));
  return Math.round(((clampedStep - 1 + clampedRatio) / TOTAL_DEMO_STEPS) * 100);
}

/**
 * Tiny valid silent PCM WAV (44 bytes + 2 zero samples) used strictly to unlock
 * browser HTMLAudioElement playback policies synchronously on user click.
 */
export const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';
