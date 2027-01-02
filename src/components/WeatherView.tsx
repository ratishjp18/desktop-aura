import React from 'react';
import { useAppStore } from '../store/useAppStore';
import {
  TIME_OF_DAY_LABELS,
  WEATHER_CONDITION_LABELS,
} from '../shared/constants';
import type {
  TimeOfDayPhase,
  WeatherCondition,
  WeatherMode,
} from '../shared/types';

const WEATHER_MODES: Array<{ id: WeatherMode; label: string; desc: string }> = [
  { id: 'manual', label: 'Manual', desc: 'Pick any weather & time of day' },
  { id: 'random', label: 'Random', desc: 'Gentle weather shifts every 90 sec' },
  { id: 'scheduled', label: 'Scheduled', desc: 'Follows local time-of-day clock' },
  { id: 'cinematic', label: 'Cinematic', desc: 'Cycles through dramatic sky phases' },
];

export const WeatherView: React.FC = () => {
  const {
    config,
    timeOfDay,
    setWeatherMode,
    setManualCondition,
    setManualTimeOfDay,
    updateConfig,
  } = useAppStore();

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-white">Weather & Time of Day</h2>
        <p className="text-xs text-slate-400">
          Choose a weather mode, condition, and time-of-day atmosphere
        </p>
      </div>

      {/* Weather Mode Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {WEATHER_MODES.map((m) => {
          const active = config.weatherMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setWeatherMode(m.id)}
              className={`p-3 rounded-xl border text-left transition-all ${
                active
                  ? 'bg-sky-500/15 border-sky-400/50 text-sky-200'
                  : 'bg-white/[0.03] border-white/[0.07] text-slate-300 hover:bg-white/[0.06]'
              }`}
            >
              <div className="text-xs font-semibold">{m.label}</div>
              <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                {m.desc}
              </div>
            </button>
          );
        })}
      </div>

      {/* Manual Weather & Time of Day Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="acrylic-card rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-semibold text-slate-100">
            Weather Condition Override
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(WEATHER_CONDITION_LABELS) as WeatherCondition[]).map(
              (cond) => (
                <button
                  key={cond}
                  type="button"
                  onClick={() => setManualCondition(cond)}
                  className={`px-3 py-2 rounded-xl text-xs font-medium text-left border transition-colors ${
                    config.manualCondition === cond && config.weatherMode === 'manual'
                      ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                      : 'bg-white/[0.03] border-white/[0.07] text-slate-300 hover:bg-white/[0.07]'
                  }`}
                >
                  {WEATHER_CONDITION_LABELS[cond]}
                </button>
              )
            )}
          </div>
        </div>

        <div className="acrylic-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">Time of Day</h3>
            <button
              type="button"
              onClick={() =>
                updateConfig({
                  syncTimeOfDayWithClock: !config.syncTimeOfDayWithClock,
                })
              }
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium ${
                config.syncTimeOfDayWithClock
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                  : 'bg-white/[0.06] text-slate-400'
              }`}
            >
              {config.syncTimeOfDayWithClock ? 'Auto Clock: ON' : 'Manual Phase'}
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(TIME_OF_DAY_LABELS) as TimeOfDayPhase[]).map((phase) => (
              <button
                key={phase}
                type="button"
                onClick={() => setManualTimeOfDay(phase)}
                className={`px-2.5 py-2 rounded-xl text-xs font-medium border transition-colors ${
                  timeOfDay === phase
                    ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                    : 'bg-white/[0.03] border-white/[0.07] text-slate-300 hover:bg-white/[0.07]'
                }`}
              >
                {TIME_OF_DAY_LABELS[phase]}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
