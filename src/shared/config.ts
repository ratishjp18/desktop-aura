import {
  DEFAULT_CONFIG,
  MAX_CUSTOM_IMAGES,
  SCENE_MAP,
  TIME_OF_DAY_LABELS,
  WEATHER_CONDITION_LABELS,
} from './constants';
import type { AppConfig, SceneId } from './types';

const has = (obj: object, key: unknown): boolean =>
  typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key);

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Copies `value` over `defaults`, keeping only fields whose type matches the default. */
function mergeTyped<T extends object>(defaults: T, value: unknown): T {
  const result = { ...defaults } as Record<string, unknown>;
  if (isObject(value)) {
    for (const [key, fallback] of Object.entries(defaults)) {
      const next = value[key];
      if (typeof next !== typeof fallback) continue;
      if (typeof next === 'number' && !Number.isFinite(next)) continue;
      result[key] = next;
    }
  }
  return result as T;
}

/**
 * Turns whatever was stored on disk (possibly from an older version, or damaged)
 * into a config that is safe to render.
 */
export function normalizeConfig(raw: unknown): AppConfig {
  const parsed = (isObject(raw) ? raw : {}) as Partial<AppConfig>;
  const d = DEFAULT_CONFIG;
  const isScene = (id: unknown): id is SceneId => has(SCENE_MAP, id);

  const performance = mergeTyped(d.performance, parsed.performance);
  if (![15, 30, 60].includes(performance.targetFps)) {
    performance.targetFps = d.performance.targetFps;
  }

  // Settings saved before version 2 get the new pause-when-covered default once
  if (isObject(raw) && !parsed.settingsVersion) performance.pauseWhenCovered = true;

  const current = typeof parsed.customImagePath === 'string' ? parsed.customImagePath : null;
  const customImages = (Array.isArray(parsed.customImages) ? parsed.customImages : []).filter(
    (image) => typeof image === 'string'
  );
  if (current && !customImages.includes(current)) customImages.unshift(current);

  const presets = Array.isArray(parsed.customPresets)
    ? parsed.customPresets
        .filter(
          (p) =>
            isObject(p) &&
            has(WEATHER_CONDITION_LABELS, p.condition) &&
            has(TIME_OF_DAY_LABELS, p.timeOfDay)
        )
        .map((p) => ({ ...p, effects: mergeTyped(d.effects, p.effects) }))
    : d.customPresets;

  const city = parsed.selectedCity;
  const weather = parsed.cachedWeather;

  const result = {
    ...d,
    ...parsed,
    activeSceneId: isScene(parsed.activeSceneId) ? parsed.activeSceneId : d.activeSceneId,
    customImagePath: current,
    customImages: customImages.slice(0, MAX_CUSTOM_IMAGES),
    favorites: (Array.isArray(parsed.favorites) ? parsed.favorites : []).filter(isScene),
    settingsVersion: d.settingsVersion,
    manualCondition: has(WEATHER_CONDITION_LABELS, parsed.manualCondition)
      ? parsed.manualCondition!
      : d.manualCondition,
    manualTimeOfDay: has(TIME_OF_DAY_LABELS, parsed.manualTimeOfDay)
      ? parsed.manualTimeOfDay!
      : d.manualTimeOfDay,
    selectedCity:
      Number.isFinite(city?.latitude) && Number.isFinite(city?.longitude)
        ? city!
        : d.selectedCity,
    effects: mergeTyped(d.effects, parsed.effects),
    performance,
    displayScenes: Object.fromEntries(
      Object.entries(isObject(parsed.displayScenes) ? parsed.displayScenes : {}).filter(
        ([, id]) => isScene(id)
      )
    ) as Record<number, SceneId>,
    customPresets: presets,
    playlistMinutes:
      Number.isFinite(parsed.playlistMinutes) && parsed.playlistMinutes! >= 1
        ? parsed.playlistMinutes!
        : d.playlistMinutes,
    playlistShuffle: parsed.playlistShuffle === true,
    cachedWeather: isObject(weather) ? weather : null,
  };
  delete (result as { playlist?: unknown }).playlist;
  return result;
}
