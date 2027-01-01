import * as THREE from 'three';
import { SCENES } from '../shared/constants';
import type { SceneId } from '../shared/types';
import { getTimePalette } from '../services/weatherMapping';
import { sceneFragmentShader, sceneVertexShader } from './shaders/sceneShader';

const SCENE_INDEX_MAP: Record<SceneId, number> = {
  'rainy-metropolitan': 0,
  'cyberpunk-neon': 1,
  'misty-mountains': 2,
  'forest-cabin': 3,
  'ocean-horizon': 4,
  'cozy-apartment': 5,
  'japanese-street': 6,
  'snow-village': 7,
  'minimal-sky': 8,
  'custom-image': 9,
  'aurora-borealis': 10,
  'desert-dunes': 11,
  'cherry-blossom': 12,
  'cosmic-nebula': 13,
  'golden-skyline': 14,
  'storm-metropolis': 15,
  'emerald-cyber-towers': 16,
  'saturn-rings': 17,
  'solar-eclipse': 18,
  'galaxy-spiral': 19,
};

let cachedPreviews: Record<string, string> | null = null;

/**
 * Renders a crisp 16:9 thumbnail (Pass 1 scene shader, no glass blur) for each
 * procedural wallpaper using a single temporary WebGL context, then caches the data URLs.
 */
export function getScenePreviewThumbnails(): Record<string, string> {
  if (cachedPreviews) return cachedPreviews;

  const result: Record<string, string> = {};
  const width = 384;
  const height = 216;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'low-power',
      preserveDrawingBuffer: true,
    });
    renderer.setSize(width, height, false);

    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const geo = new THREE.PlaneGeometry(2, 2);
    const mat = new THREE.ShaderMaterial({
      vertexShader: sceneVertexShader,
      fragmentShader: sceneFragmentShader,
      depthWrite: false,
      depthTest: false,
      uniforms: {
        uTime: { value: 4.5 },
        uResolution: { value: new THREE.Vector2(width, height) },
        uSceneId: { value: 0 },
        uCustomTex: { value: null },
        uHasCustomTex: { value: 0 },
        uSkyTop: { value: new THREE.Vector3(0.02, 0.04, 0.1) },
        uSkyHorizon: { value: new THREE.Vector3(0.06, 0.11, 0.21) },
        uAmbientTint: { value: new THREE.Vector3(0.85, 0.9, 1.0) },
        uBuildingLit: { value: 0.95 },
        uSunElevation: { value: -0.35 },
        uStarVisibility: { value: 0.85 },
        uRainIntensity: { value: 0.15 },
        uFogDensity: { value: 0.18 },
        uWindIntensity: { value: 0.25 },
        uWindAngle: { value: 0.1 },
        uSnowIntensity: { value: 0.0 },
        uSunRaysIntensity: { value: 0.45 },
        uLightningFlash: { value: 0.0 },
        uLightningSeed: { value: 1.0 },
      },
    });

    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(geo, mat));

    for (const meta of SCENES) {
      if (meta.id === 'custom-image') continue;
      const pal = getTimePalette(meta.recommendedTimeOfDay ?? 'night');
      mat.uniforms.uSceneId.value = SCENE_INDEX_MAP[meta.id] ?? 0;
      mat.uniforms.uSkyTop.value.set(...pal.skyTop);
      mat.uniforms.uSkyHorizon.value.set(...pal.skyHorizon);
      mat.uniforms.uAmbientTint.value.set(...pal.ambientTint);
      mat.uniforms.uBuildingLit.value = pal.buildingLit;
      mat.uniforms.uSunElevation.value = pal.sunElevation;
      mat.uniforms.uStarVisibility.value = pal.starVisibility;
      mat.uniforms.uSnowIntensity.value = meta.defaultWeather === 'snow' ? 0.55 : 0.0;
      mat.uniforms.uFogDensity.value = meta.defaultWeather === 'fog' ? 0.35 : 0.12;
      mat.uniforms.uRainIntensity.value =
        meta.defaultWeather === 'rain' || meta.defaultWeather === 'thunderstorm' ? 0.25 : 0.0;

      renderer.render(scene, camera);
      result[meta.id] = canvas.toDataURL('image/jpeg', 0.9);
    }

    geo.dispose();
    mat.dispose();
    renderer.dispose();
    cachedPreviews = result;
  } catch {
    // Fallback gracefully to gradient cards if WebGL is unavailable
  }

  return result;
}
