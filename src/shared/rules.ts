import {
  LOCKED_GLOSSARY,
  SAFETY_ACTIONS,
  formatPlainLanguageAlert,
  formatVoiceScript,
} from './glossary';
import type {
  DataMode,
  EvaluatedAlert,
  EvaluatedStation,
  FloodSeverity,
  LanguageCode,
  ParsedUrlState,
  ReplayStageKey,
  StationReading,
  StationThresholds,
} from './types';

export const SEVERITY_RANK: Record<FloodSeverity, number> = {
  Bahaya: 4,
  Amaran: 3,
  Waspada: 2,
  Normal: 1,
};

export interface SeverityEvaluation {
  severity: FloodSeverity;
  severity_rank: number;
  rule_trace: string;
  exceeded_threshold_label: string;
  exceeded_threshold_m: number;
}

/**
 * Pure deterministic hydrological threshold rule engine.
 * Zero LLM involvement — strictly evaluates water_level_m against JPS thresholds.
 */
export function evaluateFloodSeverity(
  waterLevelM: number,
  thresholds: StationThresholds
): SeverityEvaluation {
  const wl = Number(waterLevelM);
  const { normal_m, alert_m, warning_m, danger_m } = thresholds;

  if (!Number.isFinite(wl)) {
    return {
      severity: 'Normal',
      severity_rank: SEVERITY_RANK.Normal,
      rule_trace: `water_level_m (invalid) -> NORMAL | NADMA/JPS Standard`,
      exceeded_threshold_label: 'normal_threshold_m',
      exceeded_threshold_m: normal_m,
    };
  }

  if (Number.isFinite(danger_m) && danger_m > 0 && wl >= danger_m) {
    return {
      severity: 'Bahaya',
      severity_rank: SEVERITY_RANK.Bahaya,
      rule_trace: `water_level_m (${wl.toFixed(2)}m) >= danger_threshold_m (${danger_m.toFixed(2)}m) -> BAHAYA | NADMA/JPS Standard`,
      exceeded_threshold_label: 'danger_threshold_m',
      exceeded_threshold_m: danger_m,
    };
  }

  if (Number.isFinite(warning_m) && warning_m > 0 && wl >= warning_m) {
    return {
      severity: 'Amaran',
      severity_rank: SEVERITY_RANK.Amaran,
      rule_trace: `water_level_m (${wl.toFixed(2)}m) >= warning_threshold_m (${warning_m.toFixed(2)}m) -> AMARAN | NADMA/JPS Standard`,
      exceeded_threshold_label: 'warning_threshold_m',
      exceeded_threshold_m: warning_m,
    };
  }

  if (Number.isFinite(alert_m) && alert_m > 0 && wl >= alert_m) {
    return {
      severity: 'Waspada',
      severity_rank: SEVERITY_RANK.Waspada,
      rule_trace: `water_level_m (${wl.toFixed(2)}m) >= alert_threshold_m (${alert_m.toFixed(2)}m) -> WASPADA | NADMA/JPS Standard`,
      exceeded_threshold_label: 'alert_threshold_m',
      exceeded_threshold_m: alert_m,
    };
  }

  return {
    severity: 'Normal',
    severity_rank: SEVERITY_RANK.Normal,
    rule_trace: `water_level_m (${wl.toFixed(2)}m) < alert_threshold_m (${alert_m.toFixed(2)}m) -> NORMAL | NADMA/JPS Standard`,
    exceeded_threshold_label: 'normal_threshold_m',
    exceeded_threshold_m: normal_m,
  };
}

export function evaluateStation(reading: StationReading): EvaluatedStation {
  const result = evaluateFloodSeverity(reading.water_level_m, reading.thresholds);
  return {
    ...reading,
    ...result,
  };
}

/**
 * Sorts stations descending by severity (Bahaya -> Amaran -> Waspada -> Normal),
 * then by relative water ratio to danger threshold, then alphabetically.
 */
export function sortStationsBySeverity(stations: EvaluatedStation[]): EvaluatedStation[] {
  return [...stations].sort((a, b) => {
    if (b.severity_rank !== a.severity_rank) {
      return b.severity_rank - a.severity_rank;
    }
    const ratioA = a.thresholds.danger_m > 0 ? a.water_level_m / a.thresholds.danger_m : 0;
    const ratioB = b.thresholds.danger_m > 0 ? b.water_level_m / b.thresholds.danger_m : 0;
    if (Math.abs(ratioB - ratioA) > 0.0001) {
      return ratioB - ratioA;
    }
    return a.station_name.localeCompare(b.station_name);
  });
}

export const REPLAY_STAGE_ORDER: ReplayStageKey[] = [
  'normal',
  'waspada',
  'amaran',
  'bahaya',
];

export interface ReplayStageDefinition {
  key: ReplayStageKey;
  stepNumber: number;
  label: FloodSeverity;
  water_level_m: number;
  sim_time_label: string;
  station: StationReading;
}

export const REPLAY_THRESHOLDS: StationThresholds = {
  normal_m: 25.0,
  alert_m: 28.0,
  warning_m: 29.5,
  danger_m: 31.0,
};

export const REPLAY_STATION_ID = 'WL-KL-001';

export const REPLAY_STAGES: Record<ReplayStageKey, ReplayStageDefinition> = {
  normal: {
    key: 'normal',
    stepNumber: 1,
    label: 'Normal',
    water_level_m: 25.2,
    sim_time_label: 'T+00:00 (08:00 MYT)',
    station: {
      station_id: REPLAY_STATION_ID,
      station_name: 'Sungai Klang @ Jambatan Sulaiman',
      district: 'Kuala Lumpur',
      state: 'WP Kuala Lumpur',
      river_basin: 'Lembangan Sungai Klang',
      water_level_m: 25.2,
      thresholds: REPLAY_THRESHOLDS,
      last_updated_myt: 'Simulasi · 08:00 MYT',
      data_source: 'REPLAY SIMULATION DATA',
    },
  },
  waspada: {
    key: 'waspada',
    stepNumber: 2,
    label: 'Waspada',
    water_level_m: 28.4,
    sim_time_label: 'T+01:15 (09:15 MYT)',
    station: {
      station_id: REPLAY_STATION_ID,
      station_name: 'Sungai Klang @ Jambatan Sulaiman',
      district: 'Kuala Lumpur',
      state: 'WP Kuala Lumpur',
      river_basin: 'Lembangan Sungai Klang',
      water_level_m: 28.4,
      thresholds: REPLAY_THRESHOLDS,
      last_updated_myt: 'Simulasi · 09:15 MYT',
      data_source: 'REPLAY SIMULATION DATA',
    },
  },
  amaran: {
    key: 'amaran',
    stepNumber: 3,
    label: 'Amaran',
    water_level_m: 29.8,
    sim_time_label: 'T+02:30 (10:30 MYT)',
    station: {
      station_id: REPLAY_STATION_ID,
      station_name: 'Sungai Klang @ Jambatan Sulaiman',
      district: 'Kuala Lumpur',
      state: 'WP Kuala Lumpur',
      river_basin: 'Lembangan Sungai Klang',
      water_level_m: 29.8,
      thresholds: REPLAY_THRESHOLDS,
      last_updated_myt: 'Simulasi · 10:30 MYT',
      data_source: 'REPLAY SIMULATION DATA',
    },
  },
  bahaya: {
    key: 'bahaya',
    stepNumber: 4,
    label: 'Bahaya',
    water_level_m: 31.5,
    sim_time_label: 'T+03:45 (11:45 MYT)',
    station: {
      station_id: REPLAY_STATION_ID,
      station_name: 'Sungai Klang @ Jambatan Sulaiman',
      district: 'Kuala Lumpur',
      state: 'WP Kuala Lumpur',
      river_basin: 'Lembangan Sungai Klang',
      water_level_m: 31.5,
      thresholds: REPLAY_THRESHOLDS,
      last_updated_myt: 'Simulasi · 11:45 MYT',
      data_source: 'REPLAY SIMULATION DATA',
    },
  },
};

export function stepReplayStage(
  current: ReplayStageKey,
  action: 'next' | 'prev' | 'reset' | 'set',
  target?: ReplayStageKey
): ReplayStageKey {
  if (action === 'reset') return 'normal';
  if (action === 'set' && target && target in REPLAY_STAGES) return target;
  const idx = REPLAY_STAGE_ORDER.indexOf(current);
  if (action === 'next') {
    return REPLAY_STAGE_ORDER[Math.min(idx + 1, REPLAY_STAGE_ORDER.length - 1)];
  }
  if (action === 'prev') {
    return REPLAY_STAGE_ORDER[Math.max(idx - 1, 0)];
  }
  return current;
}

export function formatMytTimestamp(date: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kuala_Lumpur',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(date);
    const map: Record<string, string> = {};
    for (const part of parts) {
      map[part.type] = part.value;
    }
    return `${map.year}-${map.month}-${map.day} ${map.hour}:${map.minute}:${map.second} MYT`;
  } catch {
    return `${date.toISOString().slice(0, 19).replace('T', ' ')} MYT`;
  }
}

export function buildDeepLinkUrl(params: {
  origin: string;
  mode: DataMode;
  stationId: string;
  lang: LanguageCode;
  stage?: ReplayStageKey;
}): string {
  const safeOrigin = params.origin.replace(/\/+$/, '');
  const query = new URLSearchParams();
  query.set('mode', params.mode);
  query.set('station', params.stationId);
  query.set('lang', params.lang);
  if (params.mode === 'replay' && params.stage) {
    query.set('stage', params.stage);
  }
  return `${safeOrigin}/?${query.toString()}`;
}

export function buildWhatsappShareUrl(params: {
  stationName: string;
  district: string;
  state: string;
  severity: FloodSeverity;
  waterLevelM: number;
  plainLanguageAlert: string;
  topAction: string;
  lang: LanguageCode;
  dataSource: string;
  deepLink: string;
}): string {
  const sevLabel = LOCKED_GLOSSARY[params.lang][params.severity] ?? params.severity;
  const headerTag =
    params.dataSource === 'REPLAY SIMULATION DATA'
      ? `[SIMULATION] MY-FloodGuard`
      : `MY-FloodGuard`;

  const actionPrefix: Record<LanguageCode, string> = {
    ms: 'Tindakan Utama',
    en: 'Top Action',
    zh: '首要行动',
    ta: 'முக்கிய நடவடிக்கை',
  };

  const emergencyLine: Record<LanguageCode, string> = {
    ms: 'Kecemasan: MERS 999 | APM 991',
    en: 'Emergency: MERS 999 | APM 991',
    zh: '紧急热线：MERS 999 | APM 991',
    ta: 'அவசர எண்: MERS 999 | APM 991',
  };

  const lines = [
    `*${headerTag} — ${sevLabel}*`,
    `${params.stationName} (${params.district}, ${params.state})`,
    `${params.waterLevelM.toFixed(2)}m`,
    '',
    params.plainLanguageAlert,
    '',
    `${actionPrefix[params.lang]}: ${params.topAction}`,
    emergencyLine[params.lang],
    params.deepLink,
  ];

  const query = new URLSearchParams({ text: lines.join('\n') });
  return `https://wa.me/?${query.toString()}`;
}

export function buildEvaluatedAlert(params: {
  reading: StationReading;
  mode: DataMode;
  upstreamStatus: 'live' | 'cached' | 'replay' | 'fallback_replay';
  lang: LanguageCode;
  origin: string;
  stage?: ReplayStageKey;
}): EvaluatedAlert {
  const evaluated = evaluateStation(params.reading);
  const plain = formatPlainLanguageAlert({
    lang: params.lang,
    severity: evaluated.severity,
    stationName: evaluated.station_name,
    waterLevelM: evaluated.water_level_m,
    thresholds: evaluated.thresholds,
  });
  const actions = SAFETY_ACTIONS[params.lang][evaluated.severity];
  const voiceScript = formatVoiceScript({
    lang: params.lang,
    plainAlert: plain,
    safetyActions: actions,
    isReplay: params.mode === 'replay',
  });
  const deepLink = buildDeepLinkUrl({
    origin: params.origin,
    mode: params.mode,
    stationId: evaluated.station_id,
    lang: params.lang,
    stage: params.mode === 'replay' ? params.stage : undefined,
  });

  return {
    mode: params.mode,
    data_source: evaluated.data_source,
    upstream_status: params.upstreamStatus,
    stage: params.mode === 'replay' ? params.stage : undefined,
    station_id: evaluated.station_id,
    station_name: evaluated.station_name,
    district: evaluated.district,
    state: evaluated.state,
    water_level_m: evaluated.water_level_m,
    thresholds: evaluated.thresholds,
    severity: evaluated.severity,
    rule_trace: evaluated.rule_trace,
    last_updated_myt: evaluated.last_updated_myt,
    language: params.lang,
    plain_language_alert: plain,
    voice_script: voiceScript,
    safety_actions: actions,
    whatsapp_share_url: buildWhatsappShareUrl({
      stationName: evaluated.station_name,
      district: evaluated.district,
      state: evaluated.state,
      severity: evaluated.severity,
      waterLevelM: evaluated.water_level_m,
      plainLanguageAlert: plain,
      topAction: actions[0],
      lang: params.lang,
      dataSource: evaluated.data_source,
      deepLink,
    }),
  };
}

export function parseLanguage(value: unknown, fallback: LanguageCode = 'ms'): LanguageCode {
  if (typeof value !== 'string') return fallback;
  const v = value.trim().toLowerCase();
  if (v === 'ms' || v === 'en' || v === 'zh' || v === 'ta') return v;
  return fallback;
}

export function parseDataMode(value: unknown, fallback: DataMode = 'replay'): DataMode {
  if (typeof value !== 'string') return fallback;
  const v = value.trim().toLowerCase();
  if (v === 'live' || v === 'replay') return v;
  return fallback;
}

export function parseReplayStage(value: unknown): ReplayStageKey | null {
  if (typeof value !== 'string') return null;
  const v = value.trim().toLowerCase();
  if (v === 'normal' || v === 'waspada' || v === 'amaran' || v === 'bahaya') return v;
  return null;
}

export function parseUrlState(search: string): ParsedUrlState {
  const params = new URLSearchParams(search);
  const rawStation = params.get('station') ?? params.get('station_id');
  const sanitizedStation = rawStation
    ? rawStation.trim().replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 64)
    : null;

  return {
    mode: parseDataMode(params.get('mode'), 'replay'),
    station: sanitizedStation && sanitizedStation.length > 0 ? sanitizedStation : null,
    lang: parseLanguage(params.get('lang'), 'ms'),
    stage: parseReplayStage(params.get('stage')),
  };
}

export function matchesStateFilter(stationState: string, filter: string): boolean {
  if (!filter || filter === 'All States') return true;
  const normalizedStation = stationState.toLowerCase().replace(/^wp\.?\s+/, '').trim();
  const normalizedFilter = filter.toLowerCase().trim();
  return (
    normalizedStation.includes(normalizedFilter) ||
    normalizedFilter.includes(normalizedStation)
  );
}

/**
 * Computes visual gauge marker percentages safely on [0, 100].
 */
export function computeGaugeMetrics(waterLevelM: number, thresholds: StationThresholds) {
  const { normal_m, alert_m, warning_m, danger_m } = thresholds;
  const span = Math.max(danger_m - normal_m, 1);
  const minVal = Math.max(0, normal_m - span * 0.25);
  const maxVal = Math.max(danger_m + span * 0.3, waterLevelM + span * 0.12);
  const total = Math.max(maxVal - minVal, 0.5);

  const toPct = (v: number) => Math.max(0, Math.min(100, ((v - minVal) / total) * 100));

  return {
    minVal,
    maxVal,
    waterPct: toPct(waterLevelM),
    normalPct: toPct(normal_m),
    alertPct: toPct(alert_m),
    warningPct: toPct(warning_m),
    dangerPct: toPct(danger_m),
  };
}
