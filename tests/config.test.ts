import { normalizeConfig } from '../src/shared/config';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, SCENES, SCENE_MAP } from '../src/shared/constants';

describe('Configuration & Scene Presets', () => {
  it('includes all 37 required scene presets', () => {
    expect(SCENES).toHaveLength(37);
    expect(SCENE_MAP['custom-image']).toBeDefined();
    expect(SCENE_MAP['aurora-borealis']).toBeDefined();
    expect(SCENE_MAP['cosmic-nebula']).toBeDefined();
    expect(SCENE_MAP['saturn-rings']).toBeDefined();
    expect(SCENE_MAP['solar-eclipse']).toBeDefined();
    expect(SCENE_MAP['galaxy-spiral']).toBeDefined();
    expect(SCENE_MAP['binary-sun-planet']).toBeDefined();
    expect(SCENE_MAP['ice-moon-europa']).toBeDefined();
    expect(SCENE_MAP['andromeda-core']).toBeDefined();
    expect(SCENE_MAP['black-hole-accretion']).toBeDefined();
    expect(SCENE_MAP['blood-moon-eclipse']).toBeDefined();
    expect(SCENE_MAP['quasar-jet']).toBeDefined();
    expect(SCENE_MAP['exoplanet-ring-moon']).toBeDefined();
    expect(SCENE_MAP['supernova-remnant']).toBeDefined();
    expect(SCENE_MAP['planetary-alignment']).toBeDefined();
    expect(SCENE_MAP['pulsar-magnetosphere']).toBeDefined();
    expect(SCENE_MAP['great-comet']).toBeDefined();
    expect(SCENE_MAP['earthrise']).toBeDefined();
    expect(SCENE_MAP['dust-pillars']).toBeDefined();
    expect(SCENE_MAP['meteor-shower']).toBeDefined();
    expect(SCENE_MAP['wormhole']).toBeDefined();
    expect(SCENE_MAP['star-cluster']).toBeDefined();
    expect(SCENE_MAP['colliding-galaxies']).toBeDefined();
    expect(SCENE_MAP['solar-surface']).toBeDefined();
    expect(SCENE_MAP['asteroid-belt']).toBeDefined();
    expect(SCENE_MAP['milky-way']).toBeDefined();
    expect(SCENE_MAP['emerald-veil']).toBeDefined();
    expect(SCENE_MAP['rose-nebula']).toBeDefined();
    expect(SCENE_MAP['hyperspace']).toBeDefined();
    expect(SCENE_MAP['cosmic-whirlpool']).toBeDefined();
    expect(SCENE_MAP['seven-sisters']).toBeDefined();
    expect(SCENE_MAP['aurora-crown']).toBeDefined();
    expect(SCENE_MAP['stardust-waves']).toBeDefined();
    expect(SCENE_MAP['golden-nebula']).toBeDefined();
    expect(SCENE_MAP['multiverse-threads']).toBeDefined();
    expect(SCENE_MAP['timeline-vortex']).toBeDefined();
    expect(SCENE_MAP['timeline-tree']).toBeDefined();
  });

  it('has sensible default performance & weather configuration', () => {
    expect(DEFAULT_CONFIG.activeSceneId).toBe('galaxy-spiral');
    expect([15, 30, 60]).toContain(DEFAULT_CONFIG.performance.targetFps);
    expect(DEFAULT_CONFIG.performance.pauseOnFullscreen).toBe(false);
    expect(DEFAULT_CONFIG.performance.pauseOnGames).toBe(false);
    expect(DEFAULT_CONFIG.effects.rainIntensity).toBeGreaterThan(0);
  });
});

describe('normalizeConfig', () => {
  it('drops scene ids that no longer exist', () => {
    const config = normalizeConfig({
      activeSceneId: 'rainy-metropolitan',
      displayScenes: { 1: 'japanese-street', 2: 'andromeda-core' },
      playlistMinutes: -5,
    });
    expect(config.activeSceneId).toBe(DEFAULT_CONFIG.activeSceneId);
    expect(config.displayScenes).toEqual({ 2: 'andromeda-core' });
    expect(config.playlistMinutes).toBe(DEFAULT_CONFIG.playlistMinutes);
  });

  it('repairs damaged values that would break rendering', () => {
    const config = normalizeConfig({
      manualTimeOfDay: 'noon',
      effects: { rainIntensity: null, blur: 0.5 },
      performance: { targetFps: 0 },
      customPresets: 'oops',
      selectedCity: null,
    });
    expect(config.manualTimeOfDay).toBe(DEFAULT_CONFIG.manualTimeOfDay);
    expect(config.effects.rainIntensity).toBe(DEFAULT_CONFIG.effects.rainIntensity);
    expect(config.effects.blur).toBe(0.5);
    expect(config.performance.targetFps).toBe(DEFAULT_CONFIG.performance.targetFps);
    expect(config.customPresets).toEqual(DEFAULT_CONFIG.customPresets);
    expect(config.selectedCity).toEqual(DEFAULT_CONFIG.selectedCity);
  });

  it('handles a config that is not an object', () => {
    expect(normalizeConfig(null)).toEqual(DEFAULT_CONFIG);
    expect(normalizeConfig('[]')).toEqual(DEFAULT_CONFIG);
  });
});

describe('favourites, custom images and pause settings', () => {
  it('keeps only favourites that still exist', () => {
    const config = normalizeConfig({ favorites: ['wormhole', 'rainy-metropolitan', 5] });
    expect(config.favorites).toEqual(['wormhole']);
  });

  it('adds the image already in use to the image list', () => {
    const config = normalizeConfig({ customImagePath: 'data:a', settingsVersion: 2 });
    expect(config.customImages).toEqual(['data:a']);
  });

  it('turns on pause-when-covered once for older settings, then respects the choice', () => {
    const old = normalizeConfig({ performance: { pauseWhenCovered: false } });
    expect(old.performance.pauseWhenCovered).toBe(true);
    const chosen = normalizeConfig({ ...old, performance: { ...old.performance, pauseWhenCovered: false } });
    expect(chosen.performance.pauseWhenCovered).toBe(false);
  });
});
