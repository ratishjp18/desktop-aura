import React from 'react';
import {
  CloudFog,
  CloudRain,
  Contrast,
  Droplets,
  Gauge,
  Palette,
  RotateCcw,
  Snowflake,
  Sun,
  Wind,
  Zap,
} from 'lucide-react';
import { DEFAULT_CONFIG } from '../shared/constants';
import { useAppStore } from '../store/useAppStore';
import type { EffectSettings } from '../shared/types';

type SliderKey =
  | 'rainIntensity'
  | 'dropletSize'
  | 'fogDensity'
  | 'windIntensity'
  | 'snowIntensity'
  | 'lightningIntensity'
  | 'brightness'
  | 'saturation'
  | 'animationSpeed'
  | 'blur';

interface SliderSpec {
  key: SliderKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  min: number;
  max: number;
}

const GROUPS: { title: string; sliders: SliderSpec[] }[] = [
  {
    title: 'Weather',
    sliders: [
      { key: 'rainIntensity', label: 'Rain', icon: CloudRain, min: 0, max: 1 },
      { key: 'dropletSize', label: 'Drop size', icon: Droplets, min: 0.5, max: 2 },
      { key: 'fogDensity', label: 'Fog', icon: CloudFog, min: 0, max: 1 },
      { key: 'windIntensity', label: 'Wind', icon: Wind, min: 0, max: 1 },
      { key: 'snowIntensity', label: 'Snow', icon: Snowflake, min: 0, max: 1 },
      {
        key: 'lightningIntensity',
        label: 'Lightning',
        icon: Zap,
        min: 0,
        max: 1,
      },
    ],
  },
  {
    title: 'Picture',
    sliders: [
      { key: 'brightness', label: 'Brightness', icon: Sun, min: 0.4, max: 1.4 },
      { key: 'saturation', label: 'Colour', icon: Palette, min: 0.2, max: 1.6 },
      { key: 'animationSpeed', label: 'Speed', icon: Gauge, min: 0.25, max: 2 },
      { key: 'blur', label: 'Blur', icon: Contrast, min: 0, max: 1 },
    ],
  },
];

/** Clears the weather and puts the picture settings back to their defaults. */
const RESET: Partial<EffectSettings> = {
  ...DEFAULT_CONFIG.effects,
  rainIntensity: 0,
  fogDensity: 0,
  windIntensity: 0,
  snowIntensity: 0,
  lightningEnabled: false,
};

export const QuickControls: React.FC = () => {
  const { config, setEffects } = useAppStore();
  const { effects } = config;

  return (
    <div className="acrylic-card rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-100">Quick Intensity</h3>
        <button
          type="button"
          onClick={() => setEffects(RESET)}
          className="px-3 py-1 rounded-full text-xs font-medium bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] flex items-center gap-1.5"
        >
          <RotateCcw className="w-3 h-3" />
          Reset
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-4">
        {GROUPS.map((group) => (
          <div key={group.title} className="space-y-2.5">
            <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
              {group.title}
            </div>
            {group.sliders.map(({ key, label, icon: Icon, min, max }) => {
              const lightning = key === 'lightningIntensity';
              const value = lightning && !effects.lightningEnabled ? 0 : effects[key];
              return (
                <label key={key} className="flex items-center gap-3">
                  <Icon className="w-4 h-4 text-sky-400 shrink-0" />
                  <span className="text-xs text-slate-300 w-20">{label}</span>
                  <input
                    type="range"
                    min={min}
                    max={max}
                    step={0.01}
                    value={value}
                    onChange={(e) => {
                      const next = parseFloat(e.target.value);
                      setEffects(
                        lightning
                          ? { lightningIntensity: next, lightningEnabled: next > 0.05 }
                          : { [key]: next }
                      );
                    }}
                    className="aura-slider flex-1"
                  />
                  <span className="text-xs font-mono text-slate-400 w-10 text-right">
                    {Math.round(value * 100)}%
                  </span>
                </label>
              );
            })}
          </div>
        ))}
      </div>
      <p className="text-[11px] text-slate-500">
        Lightning shows only when Rain is above 35%.
      </p>
    </div>
  );
};
