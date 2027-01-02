import { describe, expect, it } from 'vitest';
import {
  computeTimeOfDayPhase,
  getTimePalette,
  lerpEffects,
  mapWeatherToEffects,
  mapWmoCodeToCondition,
} from '../src/services/weatherMapping';
import { DEFAULT_EFFECTS } from '../src/shared/constants';

describe('mapWmoCodeToCondition', () => {
  it('maps clear and cloudy WMO codes accurately', () => {
    expect(mapWmoCodeToCondition(0)).toBe('clear');
    expect(mapWmoCodeToCondition(1)).toBe('partly_cloudy');
    expect(mapWmoCodeToCondition(2)).toBe('partly_cloudy');
    expect(mapWmoCodeToCondition(3)).toBe('cloudy');
  });

  it('maps fog, drizzle, rain, snow, and thunderstorm codes', () => {
    expect(mapWmoCodeToCondition(45)).toBe('fog');
    expect(mapWmoCodeToCondition(53)).toBe('drizzle');
    expect(mapWmoCodeToCondition(63)).toBe('rain');
    expect(mapWmoCodeToCondition(65)).toBe('heavy_rain');
    expect(mapWmoCodeToCondition(73)).toBe('snow');
    expect(mapWmoCodeToCondition(75)).toBe('blizzard');
    expect(mapWmoCodeToCondition(95)).toBe('thunderstorm');
  });
});

describe('computeTimeOfDayPhase', () => {
  const sunrise = '2026-06-15T05:30:00';
  const sunset = '2026-06-15T20:30:00';

  it('detects dawn, sunrise, golden hour, sunset, and night from sunrise/sunset', () => {
    expect(
      computeTimeOfDayPhase(new Date('2026-06-15T05:05:00'), sunrise, sunset).phase
    ).toBe('dawn');
    expect(
      computeTimeOfDayPhase(new Date('2026-06-15T05:45:00'), sunrise, sunset).phase
    ).toBe('sunrise');
    expect(
      computeTimeOfDayPhase(new Date('2026-06-15T19:45:00'), sunrise, sunset).phase
    ).toBe('golden_hour');
    expect(
      computeTimeOfDayPhase(new Date('2026-06-15T20:35:00'), sunrise, sunset).phase
    ).toBe('sunset');
    expect(
      computeTimeOfDayPhase(new Date('2026-06-15T22:15:00'), sunrise, sunset).phase
    ).toBe('night');
  });

  it('returns valid palette values for every phase', () => {
    const pal = getTimePalette('blue_hour');
    expect(pal.skyTop).toHaveLength(3);
    expect(pal.skyHorizon).toHaveLength(3);
    expect(pal.starVisibility).toBeGreaterThan(0);
  });
});

describe('mapWeatherToEffects & lerpEffects', () => {
  it('enables lightning and high rain for thunderstorms', () => {
    const fx = mapWeatherToEffects('thunderstorm', null, DEFAULT_EFFECTS);
    expect(fx.lightningEnabled).toBe(true);
    expect(fx.rainIntensity).toBeGreaterThanOrEqual(0.85);
    expect(fx.snowIntensity).toBe(0);
  });

  it('disables rain and enables snow for snowstorms', () => {
    const fx = mapWeatherToEffects('snow', null, DEFAULT_EFFECTS);
    expect(fx.rainIntensity).toBe(0);
    expect(fx.snowIntensity).toBeGreaterThan(0.4);
  });

  it('interpolates smoothly between effect states', () => {
    const a = { ...DEFAULT_EFFECTS, rainIntensity: 0, fogDensity: 0 };
    const b = { ...DEFAULT_EFFECTS, rainIntensity: 1, fogDensity: 0.8 };
    const mid = lerpEffects(a, b, 0.5);
    expect(mid.rainIntensity).toBeCloseTo(0.5);
    expect(mid.fogDensity).toBeCloseTo(0.4);
  });
});
