export type SceneId =
  | 'custom-image'
  | 'aurora-borealis'
  | 'cosmic-nebula'
  | 'saturn-rings'
  | 'solar-eclipse'
  | 'galaxy-spiral'
  | 'binary-sun-planet'
  | 'ice-moon-europa'
  | 'andromeda-core'
  | 'black-hole-accretion'
  | 'blood-moon-eclipse'
  | 'quasar-jet'
  | 'exoplanet-ring-moon'
  | 'supernova-remnant'
  | 'planetary-alignment'
  | 'pulsar-magnetosphere'
  | 'great-comet'
  | 'earthrise'
  | 'dust-pillars'
  | 'meteor-shower'
  | 'wormhole'
  | 'star-cluster'
  | 'colliding-galaxies'
  | 'solar-surface'
  | 'asteroid-belt'
  | 'milky-way'
  | 'emerald-veil'
  | 'rose-nebula'
  | 'hyperspace'
  | 'cosmic-whirlpool'
  | 'seven-sisters'
  | 'aurora-crown'
  | 'stardust-waves'
  | 'golden-nebula'
  | 'multiverse-threads'
  | 'timeline-vortex'
  | 'timeline-tree';

export type SceneCategory = 'planets' | 'nebulas' | 'galaxies' | 'stars' | 'cosmic' | 'custom';

export interface SceneMetadata {
  id: SceneId;
  name: string;
  subtitle: string;
  description: string;
  category: SceneCategory;
  defaultWeather: WeatherCondition;
  recommendedTimeOfDay?: TimeOfDayPhase;
  accentColor: string;
  tags: string[];
}

export type WeatherCondition =
  | 'clear'
  | 'partly_cloudy'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'heavy_rain'
  | 'thunderstorm'
  | 'snow'
  | 'blizzard';

export type WeatherMode =
  | 'realtime'
  | 'manual'
  | 'random'
  | 'scheduled'
  | 'cinematic';

export type TimeOfDayPhase =
  | 'dawn'
  | 'sunrise'
  | 'morning'
  | 'afternoon'
  | 'golden_hour'
  | 'sunset'
  | 'blue_hour'
  | 'night'
  | 'midnight';

export interface WeatherData {
  city: string;
  country?: string;
  latitude: number;
  longitude: number;
  temperature: number;
  apparentTemperature?: number;
  weatherCode: number;
  condition: WeatherCondition;
  rainIntensity: number; // 0..1
  snowIntensity: number; // 0..1
  windSpeed: number; // km/h
  windDirection: number; // degrees 0..360
  cloudCover: number; // 0..1
  visibility?: number;
  sunrise: string; // ISO string
  sunset: string; // ISO string
  isDay: boolean;
  fetchedAt: number; // epoch ms
  isCached?: boolean;
}

export interface CitySearchResult {
  id: number;
  name: string;
  country: string;
  admin1?: string;
  latitude: number;
  longitude: number;
}

export interface EffectSettings {
  rainIntensity: number; // 0..1
  dropletSize: number; // 0.5..2.0
  refractionStrength: number; // 0..1.5
  fogDensity: number; // 0..1
  windIntensity: number; // 0..1
  windAngle: number; // -1..1 horizontal lean
  lightningEnabled: boolean;
  lightningIntensity: number; // 0..1
  snowIntensity: number; // 0..1
  sunRaysIntensity: number; // 0..1
  animationSpeed: number; // 0.25..2.0
  blur: number; // 0..1
  brightness: number; // 0.4..1.4
  saturation: number; // 0.2..1.6
  mouseInteraction: boolean;
}

export interface CustomWeatherPreset {
  id: string;
  name: string;
  condition: WeatherCondition;
  timeOfDay: TimeOfDayPhase;
  effects: EffectSettings;
}

export interface DisplayInfo {
  id: number;
  label: string;
  bounds: { x: number; y: number; width: number; height: number };
  scaleFactor: number;
  isPrimary: boolean;
  sceneId: SceneId;
  enabled: boolean;
}

export interface PerformanceSettings {
  targetFps: 15 | 30 | 60;
  adaptiveResolution: boolean;
  renderScale: number; // 0.5..1.0
  batterySaver: boolean;
  pauseOnFullscreen: boolean;
  pauseOnGames: boolean;
  pauseOnDisplayOff: boolean;
  pauseWhenCovered: boolean;
  lowPowerMode: boolean;
  lowerFpsOnBattery: boolean;
}

export interface AppConfig {
  activeSceneId: SceneId;
  customImagePath: string | null;
  /** Every imported image; customImagePath is the one in use */
  customImages: string[];
  favorites: SceneId[];
  /** Raised when a default changes and saved settings need updating once */
  settingsVersion: number;
  weatherMode: WeatherMode;
  manualCondition: WeatherCondition;
  manualTimeOfDay: TimeOfDayPhase;
  syncTimeOfDayWithClock: boolean;
  autoLocation: boolean;
  selectedCity: CitySearchResult;
  effects: EffectSettings;
  linkEffectsToWeather: boolean;
  performance: PerformanceSettings;
  launchAtStartup: boolean;
  startMinimized: boolean;
  offlineMode: boolean;
  wallpaperApplied: boolean;
  previewMode: 'windowed' | 'desktop';
  displayScenes: Record<number, SceneId>;
  customPresets: CustomWeatherPreset[];
  playlistEnabled: boolean;
  /** How often the favourites slideshow changes the wallpaper */
  playlistMinutes: number;
  playlistShuffle: boolean;
  cachedWeather: WeatherData | null;
}

export interface SystemMetrics {
  fps: number;
  gpuMemoryMb: number;
  appMemoryMb: number;
  cpuPercent: number;
  pausedReason: string | null;
  workerWAttached: boolean;
  workerWStatus: string;
}

export interface WallpaperStateSnapshot {
  config: AppConfig;
  weather: WeatherData | null;
  timeOfDay: TimeOfDayPhase;
  sunProgress: number; // 0..1 across 24h
  metrics: SystemMetrics;
}
