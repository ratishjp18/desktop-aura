import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, SCENES, SCENE_MAP } from '../src/shared/constants';

describe('Configuration & Scene Presets', () => {
  it('includes all 16 required scene presets', () => {
    expect(SCENES).toHaveLength(16);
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
  });

  it('has sensible default performance & weather configuration', () => {
    expect(DEFAULT_CONFIG.activeSceneId).toBe('galaxy-spiral');
    expect([15, 30, 60]).toContain(DEFAULT_CONFIG.performance.targetFps);
    expect(DEFAULT_CONFIG.performance.pauseOnFullscreen).toBe(false);
    expect(DEFAULT_CONFIG.performance.pauseOnGames).toBe(false);
    expect(DEFAULT_CONFIG.effects.rainIntensity).toBeGreaterThan(0);
  });
});
