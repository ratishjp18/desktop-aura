import * as THREE from 'three';
import type {
  EffectSettings,
  PerformanceSettings,
  SceneId,
  TimeOfDayPhase,
} from '../shared/types';
import { getTimePalette } from '../services/weatherMapping';
import { sceneVertexShader, sceneFragmentShader } from './shaders/sceneShader';
import { createNoiseTexture } from './noiseTexture';
import { createThreadTexture, isThreadScene } from './threadTexture';
import { SCENE_INDEX_MAP } from './sceneIndex';
import { rainGlassVertexShader, rainGlassFragmentShader } from './shaders/rainGlassShader';

export class WallpaperEngine {
  private renderer: THREE.WebGLRenderer;
  private scenePass: THREE.Scene;
  private glassPass: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private renderTarget: THREE.WebGLRenderTarget;

  private sceneMaterial: THREE.ShaderMaterial;
  private glassMaterial: THREE.ShaderMaterial;
  private quadGeo: THREE.PlaneGeometry;

  private customTexture: THREE.Texture | null = null;
  private currentCustomImagePath: string | null = null;
  private disposed = false;
  private threadTexture: THREE.Texture | null = null;
  private fadeImage: HTMLImageElement | null = null;
  private readonly noiseTexture = createNoiseTexture();

  private rafId: number | null = null;
  private lastFrameTime = 0;
  private elapsedTime = 0;
  private paused = false;

  // FPS measurement
  private fpsFrames = 0;
  private fpsLastSample = performance.now();
  private onFpsUpdate?: (fps: number) => void;

  // Target states for smooth interpolation
  private targetEffects: EffectSettings;
  private currentEffects: EffectSettings;
  private targetTimePhase: TimeOfDayPhase = 'night';
  private currentSkyTop = new THREE.Vector3(0.02, 0.04, 0.1);
  private currentSkyHorizon = new THREE.Vector3(0.06, 0.11, 0.21);
  private currentAmbientTint = new THREE.Vector3(0.72, 0.82, 1.0);
  private currentBuildingLit = 0.95;
  private currentSunElevation = -0.5;
  private currentStarVis = 0.9;

  private performance: PerformanceSettings;

  // Lightning state
  private lightningFlash = 0;
  private lightningSeed = 1.0;
  private nextLightningAt = 4.0;

  // Mouse wipe ring buffer
  private wipePoints: THREE.Vector3[] = Array.from(
    { length: 16 },
    () => new THREE.Vector3(-10, -10, -100)
  );
  private wipeIndex = 0;
  private lastWipeAt = 0;

  private width = 1280;
  private height = 720;

  constructor(
    canvas: HTMLCanvasElement,
    initialEffects: EffectSettings,
    initialPerformance: PerformanceSettings,
    onFpsUpdate?: (fps: number) => void
  ) {
    this.targetEffects = { ...initialEffects };
    this.currentEffects = { ...initialEffects };
    this.performance = { ...initialPerformance };
    this.onFpsUpdate = onFpsUpdate;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: initialPerformance.lowPowerMode ? 'low-power' : 'high-performance',
      alpha: false,
      preserveDrawingBuffer: true, // enables instant screenshot capture
    });
    this.renderer.setPixelRatio(1);

    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadGeo = new THREE.PlaneGeometry(2, 2);

    this.renderTarget = new THREE.WebGLRenderTarget(1280, 720, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: false,
      stencilBuffer: false,
    });

    this.scenePass = new THREE.Scene();
    this.sceneMaterial = new THREE.ShaderMaterial({
      vertexShader: sceneVertexShader,
      fragmentShader: sceneFragmentShader,
      defines: { SCENE_ID: SCENE_INDEX_MAP['galaxy-spiral'] },
      depthWrite: false,
      depthTest: false,
      uniforms: {
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(1280, 720) },
        uCustomTex: { value: null },
        uNoiseTex: { value: this.noiseTexture },
        uHasCustomTex: { value: 0 },
        uSkyTop: { value: this.currentSkyTop.clone() },
        uSkyHorizon: { value: this.currentSkyHorizon.clone() },
        uAmbientTint: { value: this.currentAmbientTint.clone() },
        uBuildingLit: { value: this.currentBuildingLit },
        uSunElevation: { value: this.currentSunElevation },
        uStarVisibility: { value: this.currentStarVis },
        uThreadTex: { value: null },
        uRainIntensity: { value: initialEffects.rainIntensity },
        uFogDensity: { value: initialEffects.fogDensity },
        uWindIntensity: { value: initialEffects.windIntensity },
        uWindAngle: { value: initialEffects.windAngle },
        uSnowIntensity: { value: initialEffects.snowIntensity },
        uSunRaysIntensity: { value: initialEffects.sunRaysIntensity },
        uLightningFlash: { value: 0 },
        uLightningSeed: { value: 1 },
      },
    });
    this.scenePass.add(new THREE.Mesh(this.quadGeo, this.sceneMaterial));

    this.glassPass = new THREE.Scene();
    this.glassMaterial = new THREE.ShaderMaterial({
      vertexShader: rainGlassVertexShader,
      fragmentShader: rainGlassFragmentShader,
      depthWrite: false,
      depthTest: false,
      uniforms: {
        uSceneTex: { value: this.renderTarget.texture },
        uResolution: { value: new THREE.Vector2(1280, 720) },
        uTime: { value: 0 },
        uRainIntensity: { value: initialEffects.rainIntensity },
        uDropletSize: { value: initialEffects.dropletSize },
        uRefractionStrength: { value: initialEffects.refractionStrength },
        uWindAngle: { value: initialEffects.windAngle },
        uBlur: { value: initialEffects.blur },
        uBrightness: { value: initialEffects.brightness },
        uSaturation: { value: initialEffects.saturation },
        uWipePoints: { value: this.wipePoints },
        uMouseInteraction: { value: initialEffects.mouseInteraction ? 1 : 0 },
      },
    });
    this.glassPass.add(new THREE.Mesh(this.quadGeo, this.glassMaterial));
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(2, Math.floor(width));
    this.height = Math.max(2, Math.floor(height));

    // Render at the screen's real pixels, so scaled Windows displays are not blurry
    const scale = this.computeEffectiveScale() * Math.min(2, window.devicePixelRatio || 1);
    const rw = Math.max(2, Math.floor(this.width * scale));
    const rh = Math.max(2, Math.floor(this.height * scale));

    this.renderer.setSize(rw, rh, false);
    this.renderTarget.setSize(rw, rh);
    this.sceneMaterial.uniforms.uResolution.value.set(rw, rh);
    this.glassMaterial.uniforms.uResolution.value.set(rw, rh);
  }

  private computeEffectiveScale(): number {
    let scale = this.performance.renderScale;
    if (this.performance.batterySaver || this.performance.lowPowerMode) {
      scale = Math.min(scale, 0.65);
    }
    return Math.min(1.0, Math.max(0.45, scale));
  }

  public setScene(sceneId: SceneId): void {
    const id = SCENE_INDEX_MAP[sceneId] ?? SCENE_INDEX_MAP['galaxy-spiral'];
    if (this.sceneMaterial.defines.SCENE_ID === id) return;
    this.fadeFromCurrentFrame();
    // Painting takes a moment, so only do it if this wallpaper is chosen
    if (isThreadScene(sceneId)) {
      this.threadTexture?.dispose();
      this.threadTexture = createThreadTexture(sceneId);
      this.sceneMaterial.uniforms.uThreadTex.value = this.threadTexture;
    }
    this.sceneMaterial.defines.SCENE_ID = id;
    this.sceneMaterial.needsUpdate = true;
  }

  /** Holds the old picture over the canvas and fades it away once the new one is drawn. */
  private fadeFromCurrentFrame(): void {
    const canvas = this.renderer.domElement;
    const parent = canvas.parentElement;
    if (!parent || this.elapsedTime === 0) return;

    this.fadeImage?.remove();
    const image = document.createElement('img');
    image.src = canvas.toDataURL('image/jpeg', 0.92);
    image.alt = '';
    image.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;transition:opacity 900ms ease';
    canvas.after(image);
    this.fadeImage = image;

    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (this.disposed) return;
        // Draw now, so the new scene is ready even while the wallpaper is paused
        this.renderFrame(0);
        image.style.opacity = '0';
        window.setTimeout(() => image.remove(), 1000);
      })
    );
  }

  public setEffects(effects: EffectSettings): void {
    this.targetEffects = { ...effects };
  }

  public setTimeOfDay(phase: TimeOfDayPhase): void {
    this.targetTimePhase = phase;
  }

  public setPerformance(perf: PerformanceSettings): void {
    const scaleChanged =
      perf.renderScale !== this.performance.renderScale ||
      perf.batterySaver !== this.performance.batterySaver ||
      perf.lowPowerMode !== this.performance.lowPowerMode;
    this.performance = { ...perf };
    if (scaleChanged) {
      this.resize(this.width, this.height);
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public setCustomImage(dataUrlOrPath: string | null): void {
    if (dataUrlOrPath === this.currentCustomImagePath) return;
    this.currentCustomImagePath = dataUrlOrPath;

    if (this.customTexture) {
      this.customTexture.dispose();
      this.customTexture = null;
    }

    if (!dataUrlOrPath) {
      this.sceneMaterial.uniforms.uCustomTex.value = null;
      this.sceneMaterial.uniforms.uHasCustomTex.value = 0;
      return;
    }

    const loader = new THREE.TextureLoader();
    loader.load(
      dataUrlOrPath,
      (tex) => {
        // Ignore a load that finished after disposal or after a newer image was chosen
        if (this.disposed || dataUrlOrPath !== this.currentCustomImagePath) {
          tex.dispose();
          return;
        }
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        this.customTexture = tex;
        this.sceneMaterial.uniforms.uCustomTex.value = tex;
        this.sceneMaterial.uniforms.uHasCustomTex.value = 1;
      },
      undefined,
      () => {
        this.sceneMaterial.uniforms.uHasCustomTex.value = 0;
      }
    );
  }

  public addMouseWipe(normX: number, normY: number): void {
    if (!this.currentEffects.mouseInteraction) return;
    if (this.elapsedTime - this.lastWipeAt < 0.03) return;
    this.lastWipeAt = this.elapsedTime;
    this.wipePoints[this.wipeIndex].set(normX, 1.0 - normY, this.elapsedTime);
    this.wipeIndex = (this.wipeIndex + 1) % this.wipePoints.length;
  }

  public captureScreenshot(): string {
    this.renderFrame(0.016);
    return this.renderer.domElement.toDataURL('image/png');
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastFrameTime = performance.now();
    const loop = (now: number) => {
      this.rafId = requestAnimationFrame(loop);
      if (this.paused) return;

      const targetFps = this.performance.batterySaver
        ? Math.min(20, this.performance.targetFps)
        : this.performance.targetFps;
      const minInterval = 1000 / targetFps;
      const deltaMs = now - this.lastFrameTime;

      if (targetFps < 60 && deltaMs < minInterval * 0.92) return;
      this.lastFrameTime = now;

      const dt = Math.min(0.1, deltaMs / 1000);
      this.renderFrame(dt);

      this.fpsFrames++;
      if (now - this.fpsLastSample >= 1000) {
        const fps = Math.round((this.fpsFrames * 1000) / (now - this.fpsLastSample));
        this.fpsFrames = 0;
        this.fpsLastSample = now;
        this.onFpsUpdate?.(fps);
      }
    };
    this.rafId = requestAnimationFrame(loop);
  }

  private renderFrame(dt: number): void {
    const speed = this.currentEffects.animationSpeed;
    this.elapsedTime += dt * speed;

    // Smoothly interpolate effect parameters
    const alpha = Math.min(1, dt * 2.5);
    const mix = (a: number, b: number) => a + (b - a) * alpha;

    this.currentEffects.rainIntensity = mix(
      this.currentEffects.rainIntensity,
      this.targetEffects.rainIntensity
    );
    this.currentEffects.dropletSize = mix(
      this.currentEffects.dropletSize,
      this.targetEffects.dropletSize
    );
    this.currentEffects.refractionStrength = mix(
      this.currentEffects.refractionStrength,
      this.targetEffects.refractionStrength
    );
    this.currentEffects.fogDensity = mix(
      this.currentEffects.fogDensity,
      this.targetEffects.fogDensity
    );
    this.currentEffects.windIntensity = mix(
      this.currentEffects.windIntensity,
      this.targetEffects.windIntensity
    );
    this.currentEffects.windAngle = mix(
      this.currentEffects.windAngle,
      this.targetEffects.windAngle
    );
    this.currentEffects.lightningIntensity = mix(
      this.currentEffects.lightningIntensity,
      this.targetEffects.lightningIntensity
    );
    this.currentEffects.snowIntensity = mix(
      this.currentEffects.snowIntensity,
      this.targetEffects.snowIntensity
    );
    this.currentEffects.sunRaysIntensity = mix(
      this.currentEffects.sunRaysIntensity,
      this.targetEffects.sunRaysIntensity
    );
    this.currentEffects.animationSpeed = mix(
      this.currentEffects.animationSpeed,
      this.targetEffects.animationSpeed
    );
    this.currentEffects.blur = mix(this.currentEffects.blur, this.targetEffects.blur);
    this.currentEffects.brightness = mix(
      this.currentEffects.brightness,
      this.targetEffects.brightness
    );
    this.currentEffects.saturation = mix(
      this.currentEffects.saturation,
      this.targetEffects.saturation
    );
    this.currentEffects.lightningEnabled = this.targetEffects.lightningEnabled;
    this.currentEffects.mouseInteraction = this.targetEffects.mouseInteraction;

    // Smoothly interpolate time-of-day palette
    const pal = getTimePalette(this.targetTimePhase);
    const tAlpha = Math.min(1, dt * 1.4);
    this.currentSkyTop.lerp(
      new THREE.Vector3(...pal.skyTop),
      tAlpha
    );
    this.currentSkyHorizon.lerp(
      new THREE.Vector3(...pal.skyHorizon),
      tAlpha
    );
    this.currentAmbientTint.lerp(
      new THREE.Vector3(...pal.ambientTint),
      tAlpha
    );
    this.currentBuildingLit += (pal.buildingLit - this.currentBuildingLit) * tAlpha;
    this.currentSunElevation += (pal.sunElevation - this.currentSunElevation) * tAlpha;
    this.currentStarVis += (pal.starVisibility - this.currentStarVis) * tAlpha;

    // Procedural lightning pulse
    if (
      this.currentEffects.lightningEnabled &&
      this.currentEffects.lightningIntensity > 0.05 &&
      this.currentEffects.rainIntensity > 0.35
    ) {
      if (this.elapsedTime >= this.nextLightningAt) {
        this.lightningFlash = 0.65 + Math.random() * 0.45 * this.currentEffects.lightningIntensity;
        this.lightningSeed = Math.random() * 100.0;
        const interval = 3.5 + (1.0 - this.currentEffects.lightningIntensity) * 9.0 + Math.random() * 5.0;
        this.nextLightningAt = this.elapsedTime + interval;
      }
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);

    // Update Pass 1 uniforms
    const su = this.sceneMaterial.uniforms;
    su.uTime.value = this.elapsedTime;
    su.uSkyTop.value.copy(this.currentSkyTop);
    su.uSkyHorizon.value.copy(this.currentSkyHorizon);
    su.uAmbientTint.value.copy(this.currentAmbientTint);
    su.uBuildingLit.value = this.currentBuildingLit;
    su.uSunElevation.value = this.currentSunElevation;
    su.uStarVisibility.value = this.currentStarVis;
    su.uRainIntensity.value = this.currentEffects.rainIntensity;
    su.uFogDensity.value = this.currentEffects.fogDensity;
    su.uWindIntensity.value = this.currentEffects.windIntensity;
    su.uWindAngle.value = this.currentEffects.windAngle;
    su.uSnowIntensity.value = this.currentEffects.snowIntensity;
    su.uSunRaysIntensity.value = this.currentEffects.sunRaysIntensity;
    su.uLightningFlash.value = this.lightningFlash;
    su.uLightningSeed.value = this.lightningSeed;

    // Update Pass 2 uniforms
    const gu = this.glassMaterial.uniforms;
    gu.uTime.value = this.elapsedTime;
    gu.uRainIntensity.value = this.currentEffects.rainIntensity;
    gu.uDropletSize.value = this.currentEffects.dropletSize;
    gu.uRefractionStrength.value = this.currentEffects.refractionStrength;
    gu.uWindAngle.value = this.currentEffects.windAngle;
    gu.uBlur.value = this.currentEffects.blur;
    gu.uBrightness.value = this.currentEffects.brightness;
    gu.uSaturation.value = this.currentEffects.saturation;
    gu.uMouseInteraction.value = this.currentEffects.mouseInteraction ? 1 : 0;

    // Render Pass 1 -> RenderTarget
    this.renderer.setRenderTarget(this.renderTarget);
    this.renderer.render(this.scenePass, this.camera);

    // Render Pass 2 -> Screen
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.glassPass, this.camera);
  }

  public dispose(): void {
    this.disposed = true;
    this.threadTexture?.dispose();
    this.fadeImage?.remove();
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.customTexture?.dispose();
    this.renderTarget.dispose();
    this.noiseTexture.dispose();
    this.quadGeo.dispose();
    this.sceneMaterial.dispose();
    this.glassMaterial.dispose();
    this.renderer.dispose();
    // Browsers cap live WebGL contexts; release this one now instead of waiting for GC
    this.renderer.forceContextLoss();
  }
}
