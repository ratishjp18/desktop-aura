import type {
  EffectSettings,
  TimeOfDayPhase,
  WeatherCondition,
  WeatherData,
} from '../shared/types';
import { DEFAULT_EFFECTS } from '../shared/constants';

/**
 * Maps Open-Meteo WMO weather interpretation codes to Desktop Aura conditions.
 * Reference: https://open-meteo.com/en/docs
 */
export function mapWmoCodeToCondition(code: number): WeatherCondition {
  if (code === 0) return 'clear';
  if (code === 1 || code === 2) return 'partly_cloudy';
  if (code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if (code === 51 || code === 53 || code === 55 || code === 56 || code === 57) {
    return 'drizzle';
  }
  if (code === 61 || code === 63 || code === 66 || code === 80 || code === 81) {
    return 'rain';
  }
  if (code === 65 || code === 67 || code === 82) {
    return 'heavy_rain';
  }
  if (code === 71 || code === 73 || code === 77 || code === 85) {
    return 'snow';
  }
  if (code === 75 || code === 86) {
    return 'blizzard';
  }
  if (code === 95 || code === 96 || code === 99) {
    return 'thunderstorm';
  }
  return 'partly_cloudy';
}

/**
 * Computes the current TimeOfDayPhase using local sunrise/sunset timestamps if available,
 * or falls back to standard solar hours.
 */
export function computeTimeOfDayPhase(
  now: Date,
  sunriseIso?: string,
  sunsetIso?: string
): { phase: TimeOfDayPhase; sunProgress: number } {
  const currentMinutes = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  const sunProgress = currentMinutes / 1440;

  let sunriseMin = 6 * 60 + 15;
  let sunsetMin = 18 * 60 + 30;

  if (sunriseIso && sunsetIso) {
    const sr = new Date(sunriseIso);
    const ss = new Date(sunsetIso);
    if (!Number.isNaN(sr.getTime()) && !Number.isNaN(ss.getTime())) {
      sunriseMin = sr.getHours() * 60 + sr.getMinutes();
      sunsetMin = ss.getHours() * 60 + ss.getMinutes();
    }
  }

  // Guard against extreme polar edge cases
  if (sunsetMin <= sunriseMin + 60) {
    sunriseMin = 6 * 60;
    sunsetMin = 18 * 60;
  }

  if (currentMinutes < sunriseMin - 45) {
    return { phase: currentMinutes < 240 ? 'midnight' : 'night', sunProgress };
  }
  if (currentMinutes < sunriseMin - 10) {
    return { phase: 'dawn', sunProgress };
  }
  if (currentMinutes < sunriseMin + 35) {
    return { phase: 'sunrise', sunProgress };
  }
  if (currentMinutes < 12 * 60) {
    return { phase: 'morning', sunProgress };
  }
  if (currentMinutes < sunsetMin - 65) {
    return { phase: 'afternoon', sunProgress };
  }
  if (currentMinutes < sunsetMin - 20) {
    return { phase: 'golden_hour', sunProgress };
  }
  if (currentMinutes < sunsetMin + 20) {
    return { phase: 'sunset', sunProgress };
  }
  if (currentMinutes < sunsetMin + 55) {
    return { phase: 'blue_hour', sunProgress };
  }
  if (currentMinutes < 23 * 60) {
    return { phase: 'night', sunProgress };
  }
  return { phase: 'midnight', sunProgress };
}

/**
 * Converts a WeatherCondition + optional live WeatherData into target shader effect parameters.
 */
export function mapWeatherToEffects(
  condition: WeatherCondition,
  weather?: WeatherData | null,
  baseEffects: EffectSettings = DEFAULT_EFFECTS
): EffectSettings {
  const windNorm = weather ? Math.min(1, Math.max(0.05, weather.windSpeed / 45)) : 0.25;
  const windAngle = weather
    ? Math.sin((weather.windDirection * Math.PI) / 180) * windNorm * 0.65
    : 0.15;

  const cloudNorm = weather ? weather.cloudCover : 0.5;

  const target: EffectSettings = { ...baseEffects };

  switch (condition) {
    case 'clear':
      target.rainIntensity = 0;
      target.snowIntensity = 0;
      target.fogDensity = 0.05;
      target.lightningEnabled = false;
      target.sunRaysIntensity = 0.85;
      target.blur = 0.05;
      target.windIntensity = Math.min(0.25, windNorm);
      target.windAngle = windAngle * 0.5;
      target.brightness = 1.08;
      target.saturation = 1.12;
      break;

    case 'partly_cloudy':
      target.rainIntensity = 0;
      target.snowIntensity = 0;
      target.fogDensity = 0.12;
      target.lightningEnabled = false;
      target.sunRaysIntensity = 0.55;
      target.blur = 0.08;
      target.windIntensity = windNorm;
      target.windAngle = windAngle;
      target.brightness = 1.02;
      target.saturation = 1.05;
      break;

    case 'cloudy':
      target.rainIntensity = 0;
      target.snowIntensity = 0;
      target.fogDensity = 0.22 + cloudNorm * 0.15;
      target.lightningEnabled = false;
      target.sunRaysIntensity = 0.15;
      target.blur = 0.12;
      target.windIntensity = windNorm;
      target.windAngle = windAngle;
      target.brightness = 0.92;
      target.saturation = 0.9;
      break;

    case 'fog':
      target.rainIntensity = 0.05;
      target.snowIntensity = 0;
      target.fogDensity = 0.78;
      target.lightningEnabled = false;
      target.sunRaysIntensity = 0.1;
      target.blur = 0.45;
      target.windIntensity = 0.15;
      target.windAngle = 0.05;
      target.brightness = 0.9;
      target.saturation = 0.78;
      break;

    case 'drizzle':
      target.rainIntensity = Math.max(0.32, weather?.rainIntensity ?? 0.35);
      target.dropletSize = 0.82;
      target.snowIntensity = 0;
      target.fogDensity = 0.24;
      target.lightningEnabled = false;
      target.sunRaysIntensity = 0.15;
      target.blur = 0.24;
      target.windIntensity = windNorm;
      target.windAngle = windAngle;
      target.brightness = 0.94;
      target.saturation = 0.98;
      break;

    case 'rain':
      target.rainIntensity = Math.max(0.62, weather?.rainIntensity ?? 0.72);
      target.dropletSize = 1.02;
      target.snowIntensity = 0;
      target.fogDensity = 0.3;
      target.lightningEnabled = false;
      target.sunRaysIntensity = 0.05;
      target.blur = 0.34;
      target.windIntensity = Math.max(0.28, windNorm);
      target.windAngle = windAngle;
      target.brightness = 0.9;
      target.saturation = 1.02;
      break;

    case 'heavy_rain':
      target.rainIntensity = Math.max(0.88, weather?.rainIntensity ?? 0.92);
      target.dropletSize = 1.18;
      target.snowIntensity = 0;
      target.fogDensity = 0.44;
      target.lightningEnabled = false;
      target.sunRaysIntensity = 0;
      target.blur = 0.46;
      target.windIntensity = Math.max(0.55, windNorm);
      target.windAngle = windAngle;
      target.brightness = 0.82;
      target.saturation = 0.96;
      break;

    case 'thunderstorm':
      target.rainIntensity = Math.max(0.85, weather?.rainIntensity ?? 0.95);
      target.dropletSize = 1.15;
      target.snowIntensity = 0;
      target.fogDensity = 0.42;
      target.lightningEnabled = true;
      target.lightningIntensity = 0.85;
      target.sunRaysIntensity = 0;
      target.blur = 0.44;
      target.windIntensity = Math.max(0.65, windNorm);
      target.windAngle = windAngle;
      target.brightness = 0.8;
      target.saturation = 1.04;
      break;

    case 'snow':
      target.rainIntensity = 0;
      target.snowIntensity = Math.max(0.55, weather?.snowIntensity ?? 0.65);
      target.fogDensity = 0.32;
      target.lightningEnabled = false;
      target.sunRaysIntensity = 0.15;
      target.blur = 0.22;
      target.windIntensity = Math.max(0.25, windNorm);
      target.windAngle = windAngle;
      target.brightness = 1.02;
      target.saturation = 0.85;
      break;

    case 'blizzard':
      target.rainIntensity = 0;
      target.snowIntensity = 1.0;
      target.fogDensity = 0.62;
      target.lightningEnabled = false;
      target.sunRaysIntensity = 0;
      target.blur = 0.38;
      target.windIntensity = 0.9;
      target.windAngle = 0.55;
      target.brightness = 0.92;
      target.saturation = 0.72;
      break;
  }

  return target;
}

/**
 * Smoothly interpolates between two EffectSettings objects so weather updates
 * never cause abrupt visual snaps.
 */
export function lerpEffects(
  current: EffectSettings,
  target: EffectSettings,
  alpha: number
): EffectSettings {
  const t = Math.min(1, Math.max(0, alpha));
  const mix = (a: number, b: number) => a + (b - a) * t;

  return {
    rainIntensity: mix(current.rainIntensity, target.rainIntensity),
    dropletSize: mix(current.dropletSize, target.dropletSize),
    refractionStrength: mix(current.refractionStrength, target.refractionStrength),
    fogDensity: mix(current.fogDensity, target.fogDensity),
    windIntensity: mix(current.windIntensity, target.windIntensity),
    windAngle: mix(current.windAngle, target.windAngle),
    lightningEnabled: target.lightningEnabled,
    lightningIntensity: mix(current.lightningIntensity, target.lightningIntensity),
    snowIntensity: mix(current.snowIntensity, target.snowIntensity),
    sunRaysIntensity: mix(current.sunRaysIntensity, target.sunRaysIntensity),
    animationSpeed: mix(current.animationSpeed, target.animationSpeed),
    blur: mix(current.blur, target.blur),
    brightness: mix(current.brightness, target.brightness),
    saturation: mix(current.saturation, target.saturation),
    mouseInteraction: target.mouseInteraction,
  };
}

export interface TimePalette {
  skyTop: [number, number, number];
  skyHorizon: [number, number, number];
  buildingLit: number;
  sunElevation: number; // -1..1
  starVisibility: number; // 0..1
  ambientTint: [number, number, number];
}

const TIME_PALETTES: Record<TimeOfDayPhase, TimePalette> = {
  dawn: {
    skyTop: [0.09, 0.13, 0.28],
    skyHorizon: [0.46, 0.34, 0.48],
    buildingLit: 0.65,
    sunElevation: -0.08,
    starVisibility: 0.35,
    ambientTint: [0.85, 0.82, 0.95],
  },
  sunrise: {
    skyTop: [0.16, 0.28, 0.52],
    skyHorizon: [0.95, 0.54, 0.34],
    buildingLit: 0.35,
    sunElevation: 0.12,
    starVisibility: 0.05,
    ambientTint: [1.05, 0.9, 0.82],
  },
  morning: {
    skyTop: [0.2, 0.48, 0.82],
    skyHorizon: [0.62, 0.78, 0.94],
    buildingLit: 0.12,
    sunElevation: 0.52,
    starVisibility: 0.0,
    ambientTint: [1.0, 1.0, 1.02],
  },
  afternoon: {
    skyTop: [0.18, 0.45, 0.78],
    skyHorizon: [0.58, 0.76, 0.9],
    buildingLit: 0.1,
    sunElevation: 0.72,
    starVisibility: 0.0,
    ambientTint: [1.02, 1.0, 0.98],
  },
  golden_hour: {
    skyTop: [0.2, 0.3, 0.54],
    skyHorizon: [0.98, 0.62, 0.28],
    buildingLit: 0.42,
    sunElevation: 0.18,
    starVisibility: 0.0,
    ambientTint: [1.08, 0.92, 0.76],
  },
  sunset: {
    skyTop: [0.12, 0.16, 0.36],
    skyHorizon: [0.88, 0.36, 0.32],
    buildingLit: 0.68,
    sunElevation: 0.02,
    starVisibility: 0.18,
    ambientTint: [1.02, 0.8, 0.78],
  },
  blue_hour: {
    skyTop: [0.05, 0.09, 0.24],
    skyHorizon: [0.14, 0.28, 0.52],
    buildingLit: 0.88,
    sunElevation: -0.15,
    starVisibility: 0.55,
    ambientTint: [0.74, 0.85, 1.06],
  },
  night: {
    skyTop: [0.02, 0.04, 0.1],
    skyHorizon: [0.06, 0.11, 0.21],
    buildingLit: 0.95,
    sunElevation: -0.5,
    starVisibility: 0.9,
    ambientTint: [0.72, 0.82, 1.0],
  },
  midnight: {
    skyTop: [0.01, 0.02, 0.06],
    skyHorizon: [0.04, 0.06, 0.13],
    buildingLit: 0.78,
    sunElevation: -0.85,
    starVisibility: 1.0,
    ambientTint: [0.68, 0.76, 0.96],
  },
};

export function getTimePalette(phase: TimeOfDayPhase): TimePalette {
  return TIME_PALETTES[phase];
}
