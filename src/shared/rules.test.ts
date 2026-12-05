import test from 'node:test';
import assert from 'node:assert/strict';
import {
  REPLAY_STAGES,
  REPLAY_THRESHOLDS,
  buildDeepLinkUrl,
  buildEvaluatedAlert,
  buildWhatsappShareUrl,
  computeGaugeMetrics,
  evaluateFloodSeverity,
  evaluateStation,
  matchesStateFilter,
  parseUrlState,
  sortStationsBySeverity,
  stepReplayStage,
} from './rules';
import { SAFETY_ACTIONS } from './glossary';
import type { LanguageCode } from './types';
import { normalizeFloodRecord } from '../../server/liveFeed';

test('evaluateFloodSeverity matches all 4 JPS hydrological bands and exact boundaries', () => {
  // Below alert -> Normal
  assert.equal(evaluateFloodSeverity(25.2, REPLAY_THRESHOLDS).severity, 'Normal');
  assert.equal(evaluateFloodSeverity(27.99, REPLAY_THRESHOLDS).severity, 'Normal');

  // Exact alert boundary -> Waspada
  const atAlert = evaluateFloodSeverity(28.0, REPLAY_THRESHOLDS);
  assert.equal(atAlert.severity, 'Waspada');
  assert.match(atAlert.rule_trace, /\(28\.00m\) >= alert_threshold_m \(28\.00m\) -> WASPADA/);

  assert.equal(evaluateFloodSeverity(28.4, REPLAY_THRESHOLDS).severity, 'Waspada');
  assert.equal(evaluateFloodSeverity(29.49, REPLAY_THRESHOLDS).severity, 'Waspada');

  // Exact warning boundary -> Amaran
  const atWarn = evaluateFloodSeverity(29.5, REPLAY_THRESHOLDS);
  assert.equal(atWarn.severity, 'Amaran');
  assert.match(atWarn.rule_trace, /\(29\.50m\) >= warning_threshold_m \(29\.50m\) -> AMARAN/);

  assert.equal(evaluateFloodSeverity(29.8, REPLAY_THRESHOLDS).severity, 'Amaran');
  assert.equal(evaluateFloodSeverity(30.99, REPLAY_THRESHOLDS).severity, 'Amaran');

  // Exact danger boundary & above -> Bahaya
  const atDanger = evaluateFloodSeverity(31.0, REPLAY_THRESHOLDS);
  assert.equal(atDanger.severity, 'Bahaya');
  assert.match(atDanger.rule_trace, /\(31\.00m\) >= danger_threshold_m \(31\.00m\) -> BAHAYA/);

  const replayDanger = evaluateFloodSeverity(31.5, REPLAY_THRESHOLDS);
  assert.equal(replayDanger.severity, 'Bahaya');
  assert.match(replayDanger.rule_trace, /\(31\.50m\) >= danger_threshold_m \(31\.00m\) -> BAHAYA/);
});

test('sortStationsBySeverity orders Bahaya -> Amaran -> Waspada -> Normal', () => {
  const input = [
    evaluateStation(REPLAY_STAGES.normal.station),
    evaluateStation(REPLAY_STAGES.bahaya.station),
    evaluateStation(REPLAY_STAGES.waspada.station),
    evaluateStation(REPLAY_STAGES.amaran.station),
  ];
  const sorted = sortStationsBySeverity(input);
  assert.deepEqual(
    sorted.map((s) => s.severity),
    ['Bahaya', 'Amaran', 'Waspada', 'Normal']
  );
});

test('stepReplayStage transitions and clamps cleanly', () => {
  assert.equal(stepReplayStage('normal', 'prev'), 'normal');
  assert.equal(stepReplayStage('normal', 'next'), 'waspada');
  assert.equal(stepReplayStage('waspada', 'next'), 'amaran');
  assert.equal(stepReplayStage('amaran', 'next'), 'bahaya');
  assert.equal(stepReplayStage('bahaya', 'next'), 'bahaya');
  assert.equal(stepReplayStage('bahaya', 'reset'), 'normal');
  assert.equal(stepReplayStage('normal', 'set', 'amaran'), 'amaran');
});

test('parseUrlState validates allowlisted query params and sanitizes station IDs', () => {
  const parsed = parseUrlState('?mode=live&station=WL-KL-001&lang=ta');
  assert.equal(parsed.mode, 'live');
  assert.equal(parsed.station, 'WL-KL-001');
  assert.equal(parsed.lang, 'ta');
  assert.equal(parsed.stage, null);

  const fallback = parseUrlState('?mode=evil&station=<script>alert(1)</script>&lang=fr&stage=bad');
  assert.equal(fallback.mode, 'replay');
  assert.equal(fallback.lang, 'ms');
  assert.equal(fallback.stage, null);
  assert.doesNotMatch(fallback.station ?? '', /[<>()]/);
});

test('multilingual alerts preserve exact numbers and locked PPS/JPS/NADMA terminology', () => {
  const langs: LanguageCode[] = ['ms', 'en', 'zh', 'ta'];
  for (const lang of langs) {
    const alert = buildEvaluatedAlert({
      reading: REPLAY_STAGES.bahaya.station,
      mode: 'replay',
      upstreamStatus: 'replay',
      lang,
      origin: 'https://my-floodguard.example',
      stage: 'bahaya',
    });
    assert.equal(alert.severity, 'Bahaya');
    assert.match(alert.plain_language_alert, /31\.50m/);
    assert.match(alert.plain_language_alert, /31\.00m/);
    assert.match(alert.plain_language_alert, /PPS/);
    assert.equal(alert.safety_actions.length, 4);
    assert.equal(SAFETY_ACTIONS[lang].Normal.length, 4);
    assert.ok(alert.whatsapp_share_url.startsWith('https://wa.me/?text='));
    assert.match(decodeURIComponent(alert.whatsapp_share_url), /999/);
    assert.match(decodeURIComponent(alert.whatsapp_share_url), /991/);
  }
});

test('buildDeepLinkUrl and matchesStateFilter behave as expected', () => {
  const link = buildDeepLinkUrl({
    origin: 'https://floodguard.my/',
    mode: 'replay',
    stationId: 'WL-KL-001',
    lang: 'zh',
    stage: 'amaran',
  });
  assert.equal(link, 'https://floodguard.my/?mode=replay&station=WL-KL-001&lang=zh&stage=amaran');

  assert.equal(matchesStateFilter('WP Kuala Lumpur', 'Kuala Lumpur'), true);
  assert.equal(matchesStateFilter('Selangor', 'All States'), true);
  assert.equal(matchesStateFilter('Johor', 'Pahang'), false);
});

test('buildWhatsappShareUrl encodes station, severity, water level, and deep link', () => {
  const url = buildWhatsappShareUrl({
    stationName: 'Sungai Klang @ Jambatan Sulaiman',
    district: 'Kuala Lumpur',
    state: 'WP Kuala Lumpur',
    severity: 'Bahaya',
    waterLevelM: 31.5,
    plainLanguageAlert: 'Test alert',
    topAction: 'Evacuate to PPS',
    lang: 'en',
    dataSource: 'REPLAY SIMULATION DATA',
    deepLink: 'https://example.com/?mode=replay&station=WL-KL-001&lang=en',
  });
  assert.ok(url.startsWith('https://wa.me/?text='));
  const decoded = new URL(url).searchParams.get('text') ?? '';
  assert.match(decoded, /31\.50m/);
  assert.match(decoded, /Bahaya/);
  assert.match(decoded, /MERS 999/);
  assert.match(decoded, /APM 991/);
});

test('computeGaugeMetrics stays bounded within [0, 100]', () => {
  const m = computeGaugeMetrics(31.5, REPLAY_THRESHOLDS);
  assert.ok(m.normalPct < m.alertPct);
  assert.ok(m.alertPct < m.warningPct);
  assert.ok(m.warningPct < m.dangerPct);
  assert.ok(m.waterPct > m.dangerPct);
  assert.ok(m.waterPct <= 100);
});

test('normalizeFloodRecord enforces ascending threshold monotonicity on dirty JPS rows', () => {
  const row = {
    station_id: '_CRAU0042',
    station_name: 'Sg. Dong di Kg. Peruas',
    district: 'Raub',
    state: 'PAHANG',
    water_level_current: 133.36,
    water_level_normal_level: 133.4,
    water_level_alert_level: 133.93,
    water_level_warning_level: 133.33, // inverted upstream value
    water_level_danger_level: 135.0,
    water_level_update_datetime: '2024-02-23 14:45:00',
  };
  const station = normalizeFloodRecord(row, 0, '2026-12-05 12:00:00 MYT');
  assert.ok(station !== null);
  assert.equal(station.state, 'Pahang');
  assert.ok(station.thresholds.normal_m < station.thresholds.alert_m);
  assert.ok(station.thresholds.alert_m < station.thresholds.warning_m);
  assert.ok(station.thresholds.warning_m < station.thresholds.danger_m);
  assert.equal(station.severity, 'Normal');
});
