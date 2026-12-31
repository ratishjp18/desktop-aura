import { create } from 'zustand';
import type {
  AppConfig,
  CitySearchResult,
  CustomWeatherPreset,
  DisplayInfo,
  EffectSettings,
  PerformanceSettings,
  SceneId,
  SystemMetrics,
  TimeOfDayPhase,
  WeatherCondition,
  WeatherData,
  WeatherMode,
} from '../shared/types';
import { DEFAULT_CONFIG } from '../shared/constants';
import {
  computeTimeOfDayPhase,
  mapWeatherToEffects,
} from '../services/weatherMapping';
import {
  fetchCurrentWeather,
  requestBrowserCoordinates,
  searchCities,
} from '../services/openMeteoService';

export type SidebarTab =
  | 'home'
  | 'gallery'
  | 'weather'
  | 'displays'
  | 'performance'
  | 'settings';

interface AppState {
  activeTab: SidebarTab;
  config: AppConfig;
  weather: WeatherData | null;
  timeOfDay: TimeOfDayPhase;
  sunProgress: number;
  displays: DisplayInfo[];
  metrics: SystemMetrics;
  isRefreshingWeather: boolean;
  weatherError: string | null;
  cityResults: CitySearchResult[];
  isSearchingCity: boolean;

  setActiveTab: (tab: SidebarTab) => void;
  hydrateFromElectron: () => Promise<void>;
  updateConfig: (partial: Partial<AppConfig>) => void;
  setScene: (sceneId: SceneId) => void;
  setEffects: (partial: Partial<EffectSettings>) => void;
  setPerformance: (partial: Partial<PerformanceSettings>) => void;
  setWeatherMode: (mode: WeatherMode) => void;
  setManualCondition: (condition: WeatherCondition) => void;
  setManualTimeOfDay: (phase: TimeOfDayPhase) => void;
  selectCity: (city: CitySearchResult) => Promise<void>;
  searchCityQuery: (query: string) => Promise<void>;
  detectLocationAndFetch: () => Promise<void>;
  refreshWeather: () => Promise<void>;
  tickClock: () => void;
  stepRandomWeather: () => void;
  stepCinematicMode: () => void;
  applyPreset: (preset: CustomWeatherPreset) => void;
  saveCustomPreset: (name: string) => void;
  deleteCustomPreset: (id: string) => void;
  setFpsMetric: (fps: number) => void;
  setMetrics: (metrics: Partial<SystemMetrics>) => void;
  setDisplays: (displays: DisplayInfo[]) => void;
  applyWallpaperToDesktop: () => Promise<void>;
  restoreOriginalWallpaper: () => Promise<void>;
}

const RANDOM_CONDITIONS: WeatherCondition[] = [
  'clear',
  'partly_cloudy',
  'fog',
  'drizzle',
  'rain',
  'heavy_rain',
  'thunderstorm',
  'snow',
];

const CINEMATIC_PHASES: TimeOfDayPhase[] = [
  'dawn',
  'sunrise',
  'golden_hour',
  'sunset',
  'blue_hour',
  'night',
  'midnight',
];

function persistConfig(config: AppConfig) {
  if (window.weatherAura?.saveConfig) {
    window.weatherAura.saveConfig(config);
  } else {
    try {
      localStorage.setItem('weather-aura-config', JSON.stringify(config));
    } catch {
      // ignore storage quota errors
    }
  }
}

function loadLocalConfig(): AppConfig {
  try {
    const raw = localStorage.getItem('weather-aura-config');
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AppConfig>;
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      effects: { ...DEFAULT_CONFIG.effects, ...(parsed.effects ?? {}) },
      performance: { ...DEFAULT_CONFIG.performance, ...(parsed.performance ?? {}) },
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

const initialConfig = loadLocalConfig();
const initialClock = computeTimeOfDayPhase(new Date());

export const useAppStore = create<AppState>((set, get) => ({
  activeTab: 'home',
  config: initialConfig,
  weather: initialConfig.cachedWeather,
  timeOfDay: initialConfig.syncTimeOfDayWithClock
    ? initialClock.phase
    : initialConfig.manualTimeOfDay,
  sunProgress: initialClock.sunProgress,
  displays: [
    {
      id: 1,
      label: 'Primary Display',
      bounds: { x: 0, y: 0, width: 1920, height: 1080 },
      scaleFactor: 1,
      isPrimary: true,
      sceneId: initialConfig.activeSceneId,
      enabled: true,
    },
  ],
  metrics: {
    fps: 0,
    gpuMemoryMb: 0,
    appMemoryMb: 0,
    cpuPercent: 0,
    pausedReason: null,
    workerWAttached: false,
    workerWStatus: 'Windowed Preview Mode',
  },
  isRefreshingWeather: false,
  weatherError: null,
  cityResults: [],
  isSearchingCity: false,

  setActiveTab: (activeTab) => set({ activeTab }),

  hydrateFromElectron: async () => {
    const bridge = window.weatherAura;
    if (!bridge) return;
    try {
      const [remoteConfig, displays, metrics] = await Promise.all([
        bridge.getConfig(),
        bridge.getDisplays(),
        bridge.getMetrics(),
      ]);
      const merged: AppConfig = {
        ...DEFAULT_CONFIG,
        ...remoteConfig,
        effects: { ...DEFAULT_CONFIG.effects, ...(remoteConfig.effects ?? {}) },
        performance: { ...DEFAULT_CONFIG.performance, ...(remoteConfig.performance ?? {}) },
      };
      set({
        config: merged,
        weather: merged.cachedWeather,
        displays,
        metrics,
      });
      get().tickClock();
    } catch {
      // fallback to local config
    }
  },

  updateConfig: (partial) => {
    const nextConfig: AppConfig = { ...get().config, ...partial };
    set({ config: nextConfig });
    persistConfig(nextConfig);
    window.weatherAura?.broadcastState({
      config: nextConfig,
      weather: get().weather,
      timeOfDay: get().timeOfDay,
      sunProgress: get().sunProgress,
    });
  },

  setScene: (sceneId) => {
    get().updateConfig({ activeSceneId: sceneId });
  },

  setEffects: (partial) => {
    const nextEffects = { ...get().config.effects, ...partial };
    get().updateConfig({ effects: nextEffects });
  },

  setPerformance: (partial) => {
    const nextPerf = { ...get().config.performance, ...partial };
    get().updateConfig({ performance: nextPerf });
    if (partial.targetFps !== undefined || partial.batterySaver !== undefined) {
      const effectiveFps = nextPerf.batterySaver
        ? Math.min(20, nextPerf.targetFps)
        : nextPerf.targetFps;
      set((s) => ({ metrics: { ...s.metrics, fps: effectiveFps } }));
    }
  },

  setWeatherMode: (weatherMode) => {
    get().updateConfig({ weatherMode });
    if (weatherMode === 'realtime') {
      void get().refreshWeather();
    } else if (weatherMode === 'manual') {
      const mapped = mapWeatherToEffects(
        get().config.manualCondition,
        null,
        get().config.effects
      );
      get().updateConfig({ effects: mapped });
    }
  },

  setManualCondition: (manualCondition) => {
    const mapped = get().config.linkEffectsToWeather
      ? mapWeatherToEffects(manualCondition, null, get().config.effects)
      : get().config.effects;
    get().updateConfig({
      weatherMode: 'manual',
      manualCondition,
      effects: mapped,
    });
  },

  setManualTimeOfDay: (manualTimeOfDay) => {
    set({ timeOfDay: manualTimeOfDay });
    get().updateConfig({
      syncTimeOfDayWithClock: false,
      manualTimeOfDay,
    });
  },

  selectCity: async (city) => {
    get().updateConfig({ selectedCity: city, autoLocation: false });
    set({ cityResults: [] });
    await get().refreshWeather();
  },

  searchCityQuery: async (query) => {
    if (query.trim().length < 2) {
      set({ cityResults: [], isSearchingCity: false });
      return;
    }
    set({ isSearchingCity: true });
    try {
      const results = await searchCities(query);
      set({ cityResults: results, isSearchingCity: false });
    } catch {
      set({ cityResults: [], isSearchingCity: false });
    }
  },

  detectLocationAndFetch: async () => {
    try {
      const coords = await requestBrowserCoordinates();
      const city: CitySearchResult = {
        id: 0,
        name: 'Current Location',
        country: '',
        latitude: coords.latitude,
        longitude: coords.longitude,
      };
      get().updateConfig({ selectedCity: city, autoLocation: true });
      await get().refreshWeather();
    } catch (err) {
      set({
        weatherError: err instanceof Error ? err.message : 'Location detection failed',
      });
    }
  },

  refreshWeather: async () => {
    const { config } = get();
    if (config.offlineMode) {
      if (config.cachedWeather) {
        set({ weather: { ...config.cachedWeather, isCached: true }, weatherError: null });
      }
      return;
    }

    set({ isRefreshingWeather: true, weatherError: null });
    try {
      const { selectedCity } = config;
      const fresh = await fetchCurrentWeather(
        selectedCity.latitude,
        selectedCity.longitude,
        selectedCity.name,
        selectedCity.country
      );

      const nextEffects =
        config.weatherMode === 'realtime' && config.linkEffectsToWeather
          ? mapWeatherToEffects(fresh.condition, fresh, config.effects)
          : config.effects;

      const updatedConfig: AppConfig = {
        ...config,
        cachedWeather: fresh,
        effects: nextEffects,
      };
      set({
        weather: fresh,
        config: updatedConfig,
        isRefreshingWeather: false,
      });
      persistConfig(updatedConfig);
      get().tickClock();
    } catch (err) {
      const cached = get().config.cachedWeather;
      set({
        isRefreshingWeather: false,
        weather: cached ? { ...cached, isCached: true } : get().weather,
        weatherError:
          err instanceof Error
            ? `${err.message} (using cached weather)`
            : 'Weather sync failed',
      });
    }
  },

  tickClock: () => {
    const { config, weather } = get();
    if (!config.syncTimeOfDayWithClock) {
      set({ timeOfDay: config.manualTimeOfDay });
      return;
    }
    const { phase, sunProgress } = computeTimeOfDayPhase(
      new Date(),
      weather?.sunrise,
      weather?.sunset
    );
    set({ timeOfDay: phase, sunProgress });
  },

  stepRandomWeather: () => {
    const cond =
      RANDOM_CONDITIONS[Math.floor(Math.random() * RANDOM_CONDITIONS.length)];
    const mapped = mapWeatherToEffects(cond, null, get().config.effects);
    get().updateConfig({ manualCondition: cond, effects: mapped });
  },

  stepCinematicMode: () => {
    const currentIdx = CINEMATIC_PHASES.indexOf(get().timeOfDay);
    const nextPhase = CINEMATIC_PHASES[(currentIdx + 1) % CINEMATIC_PHASES.length];
    set({ timeOfDay: nextPhase });
  },

  applyPreset: (preset) => {
    set({ timeOfDay: preset.timeOfDay });
    get().updateConfig({
      weatherMode: 'manual',
      manualCondition: preset.condition,
      manualTimeOfDay: preset.timeOfDay,
      syncTimeOfDayWithClock: false,
      effects: { ...preset.effects },
    });
  },

  saveCustomPreset: (name) => {
    const { config, timeOfDay } = get();
    const newPreset: CustomWeatherPreset = {
      id: `preset-${Date.now()}`,
      name: name.trim() || 'Custom Preset',
      condition: config.manualCondition,
      timeOfDay,
      effects: { ...config.effects },
    };
    get().updateConfig({
      customPresets: [...config.customPresets, newPreset],
    });
  },

  deleteCustomPreset: (id) => {
    get().updateConfig({
      customPresets: get().config.customPresets.filter((p) => p.id !== id),
    });
  },

  setFpsMetric: (fps) => {
    set((state) => ({ metrics: { ...state.metrics, fps } }));
  },

  setMetrics: (partial) => {
    set((state) => ({ metrics: { ...state.metrics, ...partial } }));
  },

  setDisplays: (displays) => set({ displays }),

  applyWallpaperToDesktop: async () => {
    get().updateConfig({ wallpaperApplied: true, previewMode: 'desktop' });
    if (window.weatherAura?.applyDesktopWallpaper) {
      const res = await window.weatherAura.applyDesktopWallpaper();
      set((state) => ({
        metrics: {
          ...state.metrics,
          workerWAttached: res.attached,
          workerWStatus: res.status,
        },
      }));
    }
  },

  restoreOriginalWallpaper: async () => {
    get().updateConfig({ wallpaperApplied: false, previewMode: 'windowed' });
    if (window.weatherAura?.restoreDesktopWallpaper) {
      const res = await window.weatherAura.restoreDesktopWallpaper();
      set((state) => ({
        metrics: {
          ...state.metrics,
          workerWAttached: false,
          workerWStatus: res.status,
        },
      }));
    }
  },
}));
