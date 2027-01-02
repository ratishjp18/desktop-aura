import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, SCENES, SCENE_MAP } from '../src/shared/constants';

describe('Configuration & Scene Presets', () => {
  it('includes all 20 required scene presets', () => {
    expect(SCENES).toHaveLength(20);
    expect(SCENE_MAP['rainy-metropolitan']).toBeDefined();
    expect(SCENE_MAP['cyberpunk-neon']).toBeDefined();
    expect(SCENE_MAP['misty-mountains']).toBeDefined();
    expect(SCENE_MAP['forest-cabin']).toBeDefined();
    expect(SCENE_MAP['ocean-horizon']).toBeDefined();
    expect(SCENE_MAP['cozy-apartment']).toBeDefined();
    expect(SCENE_MAP['japanese-street']).toBeDefined();
    expect(SCENE_MAP['snow-village']).toBeDefined();
    expect(SCENE_MAP['minimal-sky']).toBeDefined();
    expect(SCENE_MAP['aurora-borealis']).toBeDefined();
    expect(SCENE_MAP['desert-dunes']).toBeDefined();
    expect(SCENE_MAP['cherry-blossom']).toBeDefined();
    expect(SCENE_MAP['cosmic-nebula']).toBeDefined();
    expect(SCENE_MAP['custom-image']).toBeDefined();
  });

  it('has sensible default performance & weather configuration', () => {
    expect(DEFAULT_CONFIG.activeSceneId).toBe('rainy-metropolitan');
    expect([15, 30, 60]).toContain(DEFAULT_CONFIG.performance.targetFps);
    expect(DEFAULT_CONFIG.performance.pauseOnFullscreen).toBe(false);
    expect(DEFAULT_CONFIG.performance.pauseOnGames).toBe(false);
    expect(DEFAULT_CONFIG.effects.rainIntensity).toBeGreaterThan(0);
  });
});
