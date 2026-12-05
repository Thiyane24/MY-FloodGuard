export type LanguageCode = 'ms' | 'en' | 'zh' | 'ta';

export type DataMode = 'live' | 'replay';

export type FloodSeverity = 'Normal' | 'Waspada' | 'Amaran' | 'Bahaya';

export type ReplayStageKey = 'normal' | 'waspada' | 'amaran' | 'bahaya';

export type RumourVerdict =
  | 'Matches Official Data'
  | 'Not Confirmed'
  | 'Possible Emergency — Call 999';

export interface StationThresholds {
  normal_m: number;
  alert_m: number;
  warning_m: number;
  danger_m: number;
}

export interface StationReading {
  station_id: string;
  station_name: string;
  district: string;
  state: string;
  water_level_m: number;
  thresholds: StationThresholds;
  last_updated_myt: string;
  data_source: string;
  river_basin?: string;
}

export interface EvaluatedStation extends StationReading {
  severity: FloodSeverity;
  severity_rank: number;
  rule_trace: string;
  exceeded_threshold_label: string;
  exceeded_threshold_m: number;
}

export interface EvaluatedAlert {
  mode: DataMode;
  data_source: string;
  upstream_status: 'live' | 'cached' | 'replay' | 'fallback_replay';
  stage?: ReplayStageKey;
  station_id: string;
  station_name: string;
  district: string;
  state: string;
  water_level_m: number;
  thresholds: StationThresholds;
  severity: FloodSeverity;
  rule_trace: string;
  last_updated_myt: string;
  language: LanguageCode;
  plain_language_alert: string;
  voice_script: string;
  safety_actions: string[];
  whatsapp_share_url: string;
}

export interface WeatherWarning {
  id: string;
  heading: string;
  summary: string;
  valid_from?: string;
  valid_to?: string;
}

export interface LiveStationsResponse {
  stations: EvaluatedStation[];
  weather_warnings: WeatherWarning[];
  upstream_status: 'live' | 'cached' | 'unavailable';
  fetched_at_myt: string;
  cache_ttl_seconds: number;
  notice?: string;
  total_count: number;
}

export interface ExtractedClaim {
  place: string;
  time: string;
  event: string;
}

export interface RumourVerificationResult {
  verdict: RumourVerdict;
  extracted: ExtractedClaim;
  explanation: string;
  anti_panic_guidance: string;
  official_source: string;
  verified_at_myt: string;
  emergency_action_required: boolean;
  verification_method: 'gemini_flash' | 'deterministic_fallback';
  limitation_note: string;
  had_image: boolean;
  notice?: string;
}

export interface SafetyQaResponse {
  question: string;
  answer: string;
  key_points: string[];
  source_citation: string;
  answered_at_myt: string;
  refused: boolean;
  emergency_recommended: boolean;
  method: 'gemini_flash' | 'deterministic_fallback';
  notice?: string;
}

export interface ParsedUrlState {
  mode: DataMode;
  station: string | null;
  lang: LanguageCode;
  stage: ReplayStageKey | null;
}

export const STATE_FILTER_OPTIONS = [
  'All States',
  'Kuala Lumpur',
  'Selangor',
  'Pahang',
  'Johor',
  'Kelantan',
  'Terengganu',
  'Sarawak',
  'Sabah',
] as const;

export type StateFilterOption = (typeof STATE_FILTER_OPTIONS)[number];
