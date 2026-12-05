import { CloudRain, RefreshCw } from 'lucide-react';
import { SEVERITY_COLORS, type UiStrings } from '../shared/glossary';
import {
  STATE_FILTER_OPTIONS,
  type EvaluatedStation,
  type StateFilterOption,
  type WeatherWarning,
} from '../shared/types';

interface LiveStationPickerProps {
  stations: EvaluatedStation[];
  totalCount: number;
  selectedStationId: string | null;
  onSelectStation: (stationId: string) => void;
  stateFilter: StateFilterOption;
  onChangeStateFilter: (state: StateFilterOption) => void;
  upstreamStatus: 'live' | 'cached' | 'unavailable';
  fetchedAtMyt: string;
  notice?: string;
  weatherWarnings: WeatherWarning[];
  loading: boolean;
  onRefresh: () => void;
  onSwitchToReplay: () => void;
  highlighted?: boolean;
  ui: UiStrings;
}

export function LiveStationPicker({
  stations,
  totalCount,
  selectedStationId,
  onSelectStation,
  stateFilter,
  onChangeStateFilter,
  upstreamStatus,
  fetchedAtMyt,
  notice,
  weatherWarnings,
  loading,
  onRefresh,
  onSwitchToReplay,
  highlighted = false,
  ui,
}: LiveStationPickerProps) {
  const counts = {
    Bahaya: stations.filter((s) => s.severity === 'Bahaya').length,
    Amaran: stations.filter((s) => s.severity === 'Amaran').length,
    Waspada: stations.filter((s) => s.severity === 'Waspada').length,
    Normal: stations.filter((s) => s.severity === 'Normal').length,
  };

  return (
    <section
      data-demo-target="live-feed"
      aria-label="Live Malaysian JPS river stations"
      className={`bg-white border border-[#CBD5E1] rounded-lg p-4 sm:p-5 space-y-4 transition-shadow ${
        highlighted ? 'ring-2 ring-slate-900/20 border-slate-900' : ''
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
            <span className="font-semibold text-slate-900">
              {upstreamStatus === 'cached' ? ui.cachedBadge : ui.liveBadge}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{fetchedAtMyt}</span>
            {totalCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{totalCount} stations</span>
              </>
            )}
          </div>
          {totalCount > 0 && (
            <p className="text-xs text-slate-500 tabular-nums">
              Bahaya: <strong className="text-slate-800">{counts.Bahaya}</strong>
              {' · '}Amaran: <strong className="text-slate-800">{counts.Amaran}</strong>
              {' · '}Waspada: <strong className="text-slate-800">{counts.Waspada}</strong>
              {' · '}Normal: <strong className="text-slate-800">{counts.Normal}</strong>
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-800 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw
            className={`w-4 h-4 shrink-0 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{ui.refreshNow}</span>
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className="px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
        >
          <span>{notice}</span>
          {upstreamStatus === 'unavailable' && (
            <button
              type="button"
              onClick={onSwitchToReplay}
              className="min-h-[40px] px-3 py-1.5 rounded-md bg-slate-900 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {ui.replayModeLabel}
            </button>
          )}
        </div>
      )}

      {/* State Filter Buttons */}
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-slate-600">{ui.stateFilterLabel}</p>
        <div
          role="group"
          aria-label={ui.stateFilterLabel}
          className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
        >
          {STATE_FILTER_OPTIONS.map((stateOpt) => {
            const active = stateFilter === stateOpt;
            const label = stateOpt === 'All States' ? ui.allStatesLabel : stateOpt;
            return (
              <button
                key={stateOpt}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeStateFilter(stateOpt)}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Station Selector Dropdown */}
      <div className="space-y-1.5">
        <label
          htmlFor="live-station-select"
          className="block text-xs font-medium text-slate-600"
        >
          {ui.selectStationLabel} ({stations.length})
        </label>

        {loading && stations.length === 0 ? (
          <div className="h-12 w-full rounded-lg bg-slate-100 animate-pulse border border-slate-200" />
        ) : stations.length > 0 ? (
          <select
            id="live-station-select"
            value={selectedStationId ?? stations[0].station_id}
            onChange={(e) => onSelectStation(e.target.value)}
            className="w-full min-h-[48px] px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 font-medium focus:border-slate-900"
          >
            {stations.map((st) => (
              <option key={st.station_id} value={st.station_id}>
                [{st.severity.toUpperCase()}] {st.station_name} — {st.water_level_m.toFixed(2)}m ({st.state})
              </option>
            ))}
          </select>
        ) : (
          <p className="text-sm text-slate-600 py-2">
            {totalCount > 0
              ? `No stations currently listed for ${stateFilter}. Choose another state or All States.`
              : 'Waiting for live JPS stations — displaying the labelled Replay Simulator baseline below.'}
          </p>
        )}
      </div>

      {/* Compact Top Severity Quick List (up to 4 highest-severity stations) */}
      {stations.length > 1 && (
        <div className="divide-y divide-slate-100 border-t border-slate-100 pt-1">
          {stations.slice(0, 4).map((st) => {
            const isSelected = st.station_id === (selectedStationId ?? stations[0].station_id);
            const sevColor = SEVERITY_COLORS[st.severity];
            return (
              <button
                key={st.station_id}
                type="button"
                onClick={() => onSelectStation(st.station_id)}
                className={`w-full min-h-[48px] px-2.5 py-2 flex items-center justify-between gap-3 text-left transition-colors rounded-md cursor-pointer ${
                  isSelected ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {st.station_name}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {st.district} · {st.state}
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className={`text-xs font-semibold ${sevColor.badgeTextClass}`}>
                    {st.severity}
                  </span>
                  <span className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums w-20 text-right">
                    {st.water_level_m.toFixed(2)} m
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Supplemental MET Malaysia Weather Warnings */}
      {weatherWarnings.length > 0 && (
        <div className="border-t border-slate-100 pt-3 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <CloudRain className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
            <span>{ui.weatherWarningsTitle}</span>
          </div>
          <ul className="space-y-1.5">
            {weatherWarnings.slice(0, 2).map((w) => (
              <li key={w.id} className="text-xs text-slate-600 leading-relaxed">
                <span className="font-semibold text-slate-800">{w.heading}: </span>
                {w.summary}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
