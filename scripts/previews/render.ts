import * as THREE from 'three';
import { SCENES } from '../../src/shared/constants';
import { getTimePalette } from '../../src/services/weatherMapping';
import { createNoiseTexture } from '../../src/renderer/noiseTexture';
import { createThreadTexture, isThreadScene } from '../../src/renderer/threadTexture';
import { SCENE_INDEX_MAP } from '../../src/renderer/sceneIndex';
import { sceneFragmentShader, sceneVertexShader } from '../../src/renderer/shaders/sceneShader';

/** Draws every wallpaper once, without weather, and returns them as PNG data URLs. */
(window as unknown as { renderPreviews: () => unknown }).renderPreviews = () => {
  const width = 1536;
  const height = 864;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true });
  renderer.setSize(width, height, false);
  const errors: string[] = [];
  renderer.debug.onShaderError = (gl, program) =>
    errors.push(gl.getProgramInfoLog(program) || 'Shader failed to compile');

  const vector = () => ({ value: new THREE.Vector3() });
  const number = (value = 0) => ({ value });
  const uniforms = {
    uTime: number(4.5),
    uResolution: { value: new THREE.Vector2(width, height) },
    uCustomTex: { value: null },
    uNoiseTex: { value: createNoiseTexture() },
    uThreadTex: { value: null as THREE.Texture | null },
    uHasCustomTex: number(),
    uSkyTop: vector(),
    uSkyHorizon: vector(),
    uAmbientTint: vector(),
    uBuildingLit: number(),
    uSunElevation: number(),
    uStarVisibility: number(),
    uRainIntensity: number(),
    uFogDensity: number(),
    uWindIntensity: number(0.1),
    uWindAngle: number(0.1),
    uSnowIntensity: number(),
    uSunRaysIntensity: number(),
    uLightningFlash: number(),
    uLightningSeed: number(1),
  };
  const material = new THREE.ShaderMaterial({
    vertexShader: sceneVertexShader,
    fragmentShader: sceneFragmentShader,
    uniforms,
    defines: { SCENE_ID: 0 },
  });
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const images: Record<string, string> = {};
  for (const meta of SCENES) {
    if (meta.id === 'custom-image') continue;
    const palette = getTimePalette(meta.recommendedTimeOfDay ?? 'midnight');
    uniforms.uSkyTop.value.set(...palette.skyTop);
    uniforms.uSkyHorizon.value.set(...palette.skyHorizon);
    uniforms.uAmbientTint.value.set(...palette.ambientTint);
    uniforms.uStarVisibility.value = palette.starVisibility;
    uniforms.uSunElevation.value = palette.sunElevation;
    if (isThreadScene(meta.id)) uniforms.uThreadTex.value = createThreadTexture(meta.id);
    material.defines.SCENE_ID = SCENE_INDEX_MAP[meta.id];
    material.needsUpdate = true;
    renderer.render(scene, camera);
    images[meta.id] = canvas.toDataURL('image/png');
  }
  return { images, errors };
};
