import {
  evaluateStation,
  formatMytTimestamp,
  matchesStateFilter,
  sortStationsBySeverity,
} from '../src/shared/rules';
import type {
  EvaluatedStation,
  LiveStationsResponse,
  StationReading,
  WeatherWarning,
} from '../src/shared/types';

const FLOOD_WARNING_URL = 'https://api.data.gov.my/flood-warning';
const WEATHER_WARNING_URL = 'https://api.data.gov.my/weather/warning';
const FETCH_TIMEOUT_MS = 8000;
export const CACHE_TTL_SECONDS = 180; // 3 minutes
const MANUAL_REFRESH_COOLDOWN_MS = 10_000;

interface FeedCache {
  stations: EvaluatedStation[];
  weatherWarnings: WeatherWarning[];
  fetchedAtMs: number;
  fetchedAtMyt: string;
  lastRefreshAttemptMs: number;
  lastError?: string;
}

const cache: FeedCache = {
  stations: [],
  weatherWarnings: [],
  fetchedAtMs: 0,
  fetchedAtMyt: formatMytTimestamp(),
  lastRefreshAttemptMs: 0,
};

let inflightFetch: Promise<LiveStationsResponse> | null = null;

function toNum(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const cleaned = value.replace(/[^0-9.-]/g, '').trim();
    if (!cleaned) return null;
    const parsed = Number.parseFloat(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function toStr(value: unknown, fallback = ''): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : fallback;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return fallback;
}

function formatRecordTimestamp(raw: Record<string, unknown>, fallback: string): string {
  const combined =
    toStr(raw.water_level_update_datetime) ||
    toStr(raw.last_updated) ||
    toStr(raw.datetime) ||
    toStr(raw.update_datetime);

  if (combined) {
    const parsed = new Date(combined.includes('T') || combined.includes('+') ? combined : `${combined.replace(' ', 'T')}+08:00`);
    if (!Number.isNaN(parsed.getTime())) {
      return formatMytTimestamp(parsed);
    }
    return combined.includes('MYT') ? combined : `${combined} MYT`;
  }

  const d = toStr(raw.water_level_update_date) || toStr(raw.date);
  const t = toStr(raw.water_level_update_time) || toStr(raw.time);
  if (d && t) return `${d} ${t} MYT`;
  if (d) return `${d} MYT`;
  return fallback;
}

function normalizeStateName(rawState: string): string {
  const s = rawState.trim();
  const map: Record<string, string> = {
    WPK: 'WP Kuala Lumpur',
    KUL: 'WP Kuala Lumpur',
    'KUALA LUMPUR': 'WP Kuala Lumpur',
    'WILAYAH PERSEKUTUAN KUALA LUMPUR': 'WP Kuala Lumpur',
    SEL: 'Selangor',
    SELANGOR: 'Selangor',
    PHG: 'Pahang',
    PAHANG: 'Pahang',
    JHR: 'Johor',
    JOHOR: 'Johor',
    KEL: 'Kelantan',
    KELANTAN: 'Kelantan',
    TRG: 'Terengganu',
    TERENGGANU: 'Terengganu',
    SWK: 'Sarawak',
    SRK: 'Sarawak',
    SARAWAK: 'Sarawak',
    SBH: 'Sabah',
    SABAH: 'Sabah',
    PRK: 'Perak',
    PERAK: 'Perak',
    KDH: 'Kedah',
    KEDAH: 'Kedah',
    PLS: 'Perlis',
    PERLIS: 'Perlis',
    PNG: 'Pulau Pinang',
    'PULAU PINANG': 'Pulau Pinang',
    NSN: 'Negeri Sembilan',
    'NEGERI SEMBILAN': 'Negeri Sembilan',
    MLK: 'Melaka',
    MELAKA: 'Melaka',
    WPP: 'WP Putrajaya',
    WPL: 'WP Labuan',
  };
  const upper = s.toUpperCase();
  if (map[upper]) return map[upper];
  // Title-case unknown uppercase state strings
  if (s === upper && s.length > 3) {
    return s
      .toLowerCase()
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
  }
  return s || 'Malaysia';
}

/**
 * Normalizes heterogeneous records from api.data.gov.my/flood-warning.
 */
export function normalizeFloodRecord(
  raw: Record<string, unknown>,
  index: number,
  fallbackTimestamp: string
): EvaluatedStation | null {
  const stationId =
    toStr(raw.station_id) ||
    toStr(raw.id) ||
    toStr(raw.station_code) ||
    `JPS-${index + 1}`;

  const stationName =
    toStr(raw.station_name) ||
    toStr(raw.name) ||
    toStr(raw.station) ||
    '';

  if (!stationName) return null;

  const waterLevel =
    toNum(raw.water_level_current) ??
    toNum(raw.water_level_m) ??
    toNum(raw.water_level) ??
    toNum(raw.level) ??
    toNum(raw.current_level);

  const normalM =
    toNum(raw.water_level_normal_level) ??
    toNum(raw.water_level_normal) ??
    toNum(raw.normal_m) ??
    toNum(raw.normal);

  const alertM =
    toNum(raw.water_level_alert_level) ??
    toNum(raw.water_level_alert) ??
    toNum(raw.alert_m) ??
    toNum(raw.alert);

  const warningM =
    toNum(raw.water_level_warning_level) ??
    toNum(raw.water_level_warning) ??
    toNum(raw.warning_m) ??
    toNum(raw.warning);

  const dangerM =
    toNum(raw.water_level_danger_level) ??
    toNum(raw.water_level_danger) ??
    toNum(raw.danger_m) ??
    toNum(raw.danger);

  // Skip rainfall-only rows or invalid telemetry lacking both water level and thresholds
  if (waterLevel === null || waterLevel < -10 || waterLevel > 5000) return null;
  if (dangerM === null || dangerM <= 0) return null;

  // Enforce ascending monotonicity (some upstream JPS open-data rows publish warning_level <= alert_level)
  let safeNormal =
    normalM !== null && normalM >= 0 && normalM < dangerM
      ? normalM
      : Math.max(0, dangerM - 3);
  let safeAlert =
    alertM !== null && alertM > safeNormal && alertM < dangerM
      ? alertM
      : Number((safeNormal + (dangerM - safeNormal) * 0.45).toFixed(2));
  let safeWarning =
    warningM !== null && warningM > safeAlert && warningM < dangerM
      ? warningM
      : Number((safeAlert + (dangerM - safeAlert) * 0.5).toFixed(2));

  if (safeNormal > safeAlert) safeNormal = Math.max(0, safeAlert - 0.5);
  if (safeAlert >= safeWarning) {
    safeAlert = Number((safeNormal + (dangerM - safeNormal) * 0.45).toFixed(2));
    safeWarning = Number((safeAlert + (dangerM - safeAlert) * 0.5).toFixed(2));
  }

  const state = normalizeStateName(toStr(raw.state) || toStr(raw.negeri) || 'Malaysia');
  const district = toStr(raw.district) || toStr(raw.daerah) || state;
  const riverBasin = toStr(raw.basin) || toStr(raw.river_basin) || toStr(raw.main_basin) || undefined;

  const reading: StationReading = {
    station_id: stationId.replace(/[^a-zA-Z0-9._-]/g, '-'),
    station_name: stationName,
    district,
    state,
    river_basin: riverBasin,
    water_level_m: Number(waterLevel.toFixed(2)),
    thresholds: {
      normal_m: Number(safeNormal.toFixed(2)),
      alert_m: Number(safeAlert.toFixed(2)),
      warning_m: Number(safeWarning.toFixed(2)),
      danger_m: Number(dangerM.toFixed(2)),
    },
    last_updated_myt: formatRecordTimestamp(raw, fallbackTimestamp),
    data_source: 'Official JPS / data.gov.my',
  };

  return evaluateStation(reading);
}

function normalizeWeatherWarnings(payload: unknown): WeatherWarning[] {
  const rows = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object' && Array.isArray((payload as Record<string, unknown>).data)
    ? ((payload as Record<string, unknown>).data as unknown[])
    : [];

  const warnings: WeatherWarning[] = [];
  for (let i = 0; i < Math.min(rows.length, 6); i += 1) {
    const item = rows[i];
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const heading =
      toStr(r.heading_en) ||
      toStr(r.heading_bm) ||
      toStr(r.title) ||
      toStr(r.warning_type);
    const summary =
      toStr(r.text_bm) ||
      toStr(r.text_en) ||
      toStr(r.instruction_bm) ||
      toStr(r.description);
    if (!heading && !summary) continue;
    warnings.push({
      id: `MET-${i + 1}`,
      heading: heading || 'Amaran Cuaca MET Malaysia',
      summary: summary.slice(0, 260),
      valid_from: toStr(r.valid_from) || undefined,
      valid_to: toStr(r.valid_to) || undefined,
    });
  }
  return warnings;
}

async function fetchJsonWithTimeout(url: string): Promise<unknown> {
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'User-Agent': 'MY-FloodGuard/1.0 (+civic-open-data)',
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`Upstream HTTP ${res.status}`);
  }
  return res.json();
}

async function performLiveFetch(): Promise<LiveStationsResponse> {
  const nowMs = Date.now();
  const nowMyt = formatMytTimestamp(new Date(nowMs));
  cache.lastRefreshAttemptMs = nowMs;

  try {
    const [floodRes, weatherRes] = await Promise.allSettled([
      fetchJsonWithTimeout(`${FLOOD_WARNING_URL}?limit=200`),
      fetchJsonWithTimeout(`${WEATHER_WARNING_URL}?limit=5`),
    ]);

    const weatherWarnings =
      weatherRes.status === 'fulfilled'
        ? normalizeWeatherWarnings(weatherRes.value)
        : cache.weatherWarnings;

    if (floodRes.status === 'fulfilled') {
      const payload = floodRes.value;
      const rows = Array.isArray(payload)
        ? payload
        : payload && typeof payload === 'object' && Array.isArray((payload as Record<string, unknown>).data)
        ? ((payload as Record<string, unknown>).data as unknown[])
        : [];

      const seen = new Set<string>();
      const normalized: EvaluatedStation[] = [];

      for (let i = 0; i < rows.length; i += 1) {
        const row = rows[i];
        if (!row || typeof row !== 'object') continue;
        const station = normalizeFloodRecord(row as Record<string, unknown>, i, nowMyt);
        if (!station) continue;
        if (seen.has(station.station_id)) continue;
        seen.add(station.station_id);
        normalized.push(station);
      }

      if (normalized.length > 0) {
        const sorted = sortStationsBySeverity(normalized);
        cache.stations = sorted;
        cache.weatherWarnings = weatherWarnings;
        cache.fetchedAtMs = nowMs;
        cache.fetchedAtMyt = nowMyt;
        cache.lastError = undefined;

        return {
          stations: sorted,
          weather_warnings: weatherWarnings,
          upstream_status: 'live',
          fetched_at_myt: nowMyt,
          cache_ttl_seconds: CACHE_TTL_SECONDS,
          total_count: sorted.length,
        };
      }
    }

    const reason =
      floodRes.status === 'rejected'
        ? floodRes.reason instanceof Error
          ? floodRes.reason.message
          : 'Upstream request failed'
        : 'No water-level station readings returned';

    cache.lastError = reason;
    if (weatherWarnings.length > 0) {
      cache.weatherWarnings = weatherWarnings;
    }

    if (cache.stations.length > 0) {
      return {
        stations: cache.stations,
        weather_warnings: cache.weatherWarnings,
        upstream_status: 'cached',
        fetched_at_myt: cache.fetchedAtMyt,
        cache_ttl_seconds: CACHE_TTL_SECONDS,
        notice: `Showing cached JPS snapshot from ${cache.fetchedAtMyt} while api.data.gov.my reconnects.`,
        total_count: cache.stations.length,
      };
    }

    return {
      stations: [],
      weather_warnings: weatherWarnings,
      upstream_status: 'unavailable',
      fetched_at_myt: nowMyt,
      cache_ttl_seconds: CACHE_TTL_SECONDS,
      notice:
        'Live api.data.gov.my feed is temporarily unreachable from this environment. Replay Simulator remains fully available.',
      total_count: 0,
    };
  } catch {
    if (cache.stations.length > 0) {
      return {
        stations: cache.stations,
        weather_warnings: cache.weatherWarnings,
        upstream_status: 'cached',
        fetched_at_myt: cache.fetchedAtMyt,
        cache_ttl_seconds: CACHE_TTL_SECONDS,
        notice: `Showing cached JPS snapshot from ${cache.fetchedAtMyt}.`,
        total_count: cache.stations.length,
      };
    }
    return {
      stations: [],
      weather_warnings: cache.weatherWarnings,
      upstream_status: 'unavailable',
      fetched_at_myt: nowMyt,
      cache_ttl_seconds: CACHE_TTL_SECONDS,
      notice:
        'Live api.data.gov.my feed is temporarily unreachable. Replay Simulator remains available.',
      total_count: 0,
    };
  }
}

export async function getLiveStations(options?: {
  forceRefresh?: boolean;
  stateFilter?: string;
}): Promise<LiveStationsResponse> {
  const now = Date.now();
  const isCacheFresh =
    cache.stations.length > 0 && now - cache.fetchedAtMs < CACHE_TTL_SECONDS * 1000;
  const inCooldown =
    now - cache.lastRefreshAttemptMs < MANUAL_REFRESH_COOLDOWN_MS &&
    cache.lastRefreshAttemptMs > 0;

  let base: LiveStationsResponse;

  if (!options?.forceRefresh && isCacheFresh) {
    base = {
      stations: cache.stations,
      weather_warnings: cache.weatherWarnings,
      upstream_status: 'live',
      fetched_at_myt: cache.fetchedAtMyt,
      cache_ttl_seconds: CACHE_TTL_SECONDS,
      total_count: cache.stations.length,
    };
  } else if (options?.forceRefresh && inCooldown && cache.stations.length > 0) {
    base = {
      stations: cache.stations,
      weather_warnings: cache.weatherWarnings,
      upstream_status: 'cached',
      fetched_at_myt: cache.fetchedAtMyt,
      cache_ttl_seconds: CACHE_TTL_SECONDS,
      total_count: cache.stations.length,
    };
  } else {
    if (!inflightFetch) {
      inflightFetch = performLiveFetch().finally(() => {
        inflightFetch = null;
      });
    }
    base = await inflightFetch;
  }

  const filter = options?.stateFilter?.trim();
  if (filter && filter !== 'All States') {
    const filtered = base.stations.filter((st) => matchesStateFilter(st.state, filter));
    return {
      ...base,
      stations: filtered,
      total_count: base.stations.length,
    };
  }

  return base;
}

export function getCachedStationCount(): number {
  return cache.stations.length;
}

export function getCachedStationsSync(): EvaluatedStation[] {
  return cache.stations;
}

export function startBackgroundPoller(): void {
  // Warm up cache on boot (non-blocking)
  void getLiveStations({ forceRefresh: true }).catch(() => undefined);
  const timer = setInterval(() => {
    void getLiveStations({ forceRefresh: true }).catch(() => undefined);
  }, CACHE_TTL_SECONDS * 1000);
  timer.unref?.();
}
