import { spaceScenesShader } from './spaceScenes';

export const sceneVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const sceneFragmentShader = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform float uTime;
  uniform vec2 uResolution;
  // One program per scene (SCENE_ID define): compiling all of them together is
  // slow enough to crash the graphics driver
  #define uSceneId SCENE_ID
  uniform sampler2D uCustomTex;
  uniform sampler2D uNoiseTex;
  uniform sampler2D uThreadTex;
  uniform float uHasCustomTex;

  // Time of day & atmosphere
  uniform vec3 uSkyTop;
  uniform vec3 uSkyHorizon;
  uniform vec3 uAmbientTint;
  uniform float uBuildingLit;
  uniform float uSunElevation;
  uniform float uStarVisibility;

  // Weather
  uniform float uRainIntensity;
  uniform float uFogDensity;
  uniform float uWindIntensity;
  uniform float uWindAngle;
  uniform float uSnowIntensity;
  uniform float uSunRaysIntensity;
  uniform float uLightningFlash;
  uniform float uLightningSeed;

  // --- Hash & Noise Utilities ---
  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  float hash21(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }

  float noise(vec2 p) {
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return textureLod(uNoiseTex, (floor(p) + u + 0.5) / 256.0, 0.0).r;
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = rot * p * 2.03;
      a *= 0.5;
    }
    return v;
  }

  // --- Sky, Stars, Sun/Moon, Clouds ---
  vec3 renderSky(vec2 uv, vec2 aspectUv) {
    float y = clamp(uv.y, 0.0, 1.0);
    vec3 sky = mix(uSkyHorizon, uSkyTop, pow(y, 0.65));

    // Subtle stars at night
    if (uStarVisibility > 0.01) {
      vec2 starGrid = aspectUv * 120.0;
      vec2 id = floor(starGrid);
      vec2 gv = fract(starGrid) - 0.5;
      float rnd = hash21(id);
      if (rnd > 0.965) {
        float twinkle = 0.55 + 0.45 * sin(uTime * (1.5 + rnd * 4.0) + rnd * 50.0);
        float d = length(gv);
        float star = smoothstep(0.18, 0.0, d) * twinkle;
        sky += vec3(0.85, 0.92, 1.0) * star * uStarVisibility * smoothstep(0.15, 0.6, y);
      }
    }

    // Drifting procedural storm clouds with internal lightning scatter
    float cloudSpeed = 0.018 + uWindIntensity * 0.05;
    vec2 cloudUv = vec2(aspectUv.x * 1.15 + uTime * cloudSpeed * (1.0 + uWindAngle), aspectUv.y * 2.6);
    float c1 = fbm(cloudUv);
    float c2 = fbm(cloudUv * 2.3 - vec2(uTime * cloudSpeed * 0.55, 0.0));
    float clouds = smoothstep(0.36, 0.82, c1 * 0.62 + c2 * 0.38);
    vec3 cloudDark = uSkyTop * 0.55 + vec3(0.025, 0.038, 0.075);
    vec3 cloudBright = mix(uSkyHorizon, vec3(0.95, 0.92, 0.9), 0.32);
    vec3 cloudCol = mix(cloudDark, cloudBright, clamp(uSunElevation + 0.42, 0.14, 0.92));
    // Internal lightning illumination inside storm clouds
    cloudCol += vec3(0.52, 0.72, 1.0) * uLightningFlash * (0.45 + 0.85 * c2);
    sky = mix(sky, cloudCol, clouds * smoothstep(0.1, 0.62, y) * (0.55 + uFogDensity * 0.38));

    return sky;
  }

  // --- Procedural Branching Lightning ---
  vec3 renderLightning(vec2 uv, vec2 aspectUv, vec3 col) {
    if (uLightningFlash <= 0.005) return col;

    // Sky & cloud flash
    col += vec3(0.45, 0.65, 1.0) * uLightningFlash * 0.55;

    // Branching bolt in upper sky
    float aspect = uResolution.x / max(1.0, uResolution.y);
    float boltX = (0.35 + hash11(uLightningSeed) * 0.45) * aspect;
    float yNorm = clamp(uv.y, 0.28, 1.0);
    float jag = (fbm(vec2(yNorm * 16.0, uLightningSeed * 7.3)) - 0.5) * 0.24;
    float distBolt = abs(aspectUv.x - (boltX + jag));
    float boltCore = smoothstep(0.0045, 0.0, distBolt);
    float boltGlow = exp(-distBolt * 48.0) * 0.65;
    float boltMask = (boltCore + boltGlow) * smoothstep(0.28, 0.42, uv.y) * smoothstep(1.0, 0.86, uv.y);

    // Secondary branch
    float branchJag = (fbm(vec2(yNorm * 20.0 + 3.0, uLightningSeed * 11.1)) - 0.5) * 0.34;
    float distBranch = abs(aspectUv.x - (boltX + jag * 0.6 + branchJag + (0.82 - uv.y) * 0.2));
    float branchMask = (smoothstep(0.003, 0.0, distBranch) + exp(-distBranch * 60.0) * 0.45) *
                       smoothstep(0.36, 0.48, uv.y) * smoothstep(0.78, 0.66, uv.y);

    float bolt = (boltMask + branchMask * 0.75) * uLightningFlash;
    col += vec3(0.88, 0.95, 1.0) * bolt * 2.2;
    return col;
  }

  // --- Scene 9: Custom User Wallpaper ---
  vec3 renderCustom(vec2 uv, vec3 sky) {
    if (uHasCustomTex < 0.5) return sky;
    vec3 texCol = texture2D(uCustomTex, uv).rgb;
    texCol *= uAmbientTint;
    texCol += vec3(0.45, 0.55, 0.85) * uLightningFlash * 0.35;
    return texCol;
  }

  ${spaceScenesShader}

  // --- Multi-layer Depth-of-Field Snow ---
  vec3 renderSnow(vec2 aspectUv, vec3 col) {
    if (uSnowIntensity <= 0.01) return col;
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float scale = 14.0 + fi * 11.0;
      float speed = (0.14 + fi * 0.05) * (0.7 + uWindIntensity * 0.6);
      vec2 p = aspectUv * scale;
      p.y += uTime * speed * 4.0;
      p.x -= uTime * uWindAngle * 2.4 + sin(p.y * 0.35 + fi * 2.0) * 0.45;

      vec2 id = floor(p);
      vec2 gv = fract(p) - 0.5;
      vec2 rnd = hash22(id + fi * 19.0) - 0.5;
      float d = length(gv - rnd * 0.65);
      float size = (0.08 + 0.06 * hash21(id)) * (1.2 - fi * 0.15);
      float flake = smoothstep(size, size * 0.25, d);
      float densityMask = step(1.0 - uSnowIntensity * 0.65, hash21(id * 1.7 + fi));
      col += vec3(0.92, 0.96, 1.0) * flake * densityMask * (0.55 - fi * 0.08);
    }
    return col;
  }

  void main() {
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 aspectUv = vec2(vUv.x * aspect, vUv.y);

    vec3 sky = renderSky(vUv, aspectUv);
    sky = renderLightning(vUv, aspectUv, sky);

    vec3 col = sky;
    if (uSceneId == 9) {
      col = renderCustom(vUv, sky);
    } else if (uSceneId == 10) {
      col = renderAurora(vUv, aspectUv, sky);
    } else if (uSceneId == 13) {
      col = renderCosmicNebula(vUv, aspectUv, sky);
    } else if (uSceneId == 17) {
      col = renderRingedPlanet(vUv, aspectUv, sky);
    } else if (uSceneId == 18) {
      col = renderSolarEclipse(vUv, aspectUv, sky);
    } else if (uSceneId == 19) {
      col = renderSpiralGalaxy(vUv, aspectUv, sky);
    } else if (uSceneId == 20) {
      col = renderBinarySuns(vUv, aspectUv, sky);
    } else if (uSceneId == 21) {
      col = renderIceMoon(vUv, aspectUv, sky);
    } else if (uSceneId == 22) {
      col = renderAndromedaCore(vUv, aspectUv, sky);
    } else if (uSceneId == 23) {
      col = renderBlackHole(vUv, aspectUv, sky);
    } else if (uSceneId == 25) {
      col = renderBloodMoon(vUv, aspectUv, sky);
    } else if (uSceneId == 26) {
      col = renderQuasarJet(vUv, aspectUv, sky);
    } else if (uSceneId == 27) {
      col = renderExoplanetRingMoon(vUv, aspectUv, sky);
    } else if (uSceneId == 28) {
      col = renderSupernovaRemnant(vUv, aspectUv, sky);
    } else if (uSceneId == 29) {
      col = renderPlanetaryAlignment(vUv, aspectUv, sky);
    } else if (uSceneId == 30) {
      col = renderPulsar(vUv, aspectUv, sky);
    } else if (uSceneId == 31) {
      col = renderComet(vUv, aspectUv, sky);
    } else if (uSceneId == 32) {
      col = renderEarthrise(vUv, aspectUv, sky);
    } else if (uSceneId == 33) {
      col = renderPillars(vUv, aspectUv, sky);
    } else if (uSceneId == 34) {
      col = renderMeteors(vUv, aspectUv, sky);
    } else if (uSceneId == 35) {
      col = renderWormhole(vUv, aspectUv, sky);
    } else if (uSceneId == 36) {
      col = renderStarCluster(vUv, aspectUv, sky);
    } else if (uSceneId == 37) {
      col = renderCollidingGalaxies(vUv, aspectUv, sky);
    } else if (uSceneId == 38) {
      col = renderSolarFlare(vUv, aspectUv, sky);
    } else if (uSceneId == 39) {
      col = renderAsteroidBelt(vUv, aspectUv, sky);
    } else if (uSceneId == 40) {
      col = renderMilkyWay(vUv, aspectUv, sky);
    } else if (uSceneId == 41) {
      col = renderEmeraldVeil(vUv, aspectUv, sky);
    } else if (uSceneId == 42) {
      col = renderRoseNebula(vUv, aspectUv, sky);
    } else if (uSceneId == 43) {
      col = renderHyperspace(vUv, aspectUv, sky);
    } else if (uSceneId == 44) {
      col = renderWhirlpool(vUv, aspectUv, sky);
    } else if (uSceneId == 45) {
      col = renderSisters(vUv, aspectUv, sky);
    } else if (uSceneId == 46) {
      col = renderAuroraCrown(vUv, aspectUv, sky);
    } else if (uSceneId == 47) {
      col = renderStardustWaves(vUv, aspectUv, sky);
    } else if (uSceneId == 48) {
      col = renderGoldenNebula(vUv, aspectUv, sky);
    } else if (uSceneId >= 49 && uSceneId <= 51) {
      col = renderMultiverse(vUv, aspectUv, sky);
    }

    // Volumetric-style drifting fog overlay
    if (uFogDensity > 0.01) {
      float fogNoise = fbm(vec2(aspectUv.x * 1.5 - uTime * 0.03 * (1.0 + uWindIntensity), aspectUv.y * 2.2));
      float fogMask = clamp(uFogDensity * (0.45 + 0.55 * fogNoise) * (1.0 - vUv.y * 0.45), 0.0, 0.82);
      vec3 fogCol = mix(uSkyHorizon, vec3(0.7, 0.78, 0.88), 0.3) * uAmbientTint;
      col = mix(col, fogCol, fogMask);
    }

    // Distant wind-driven falling rain streaks in the air behind the glass
    if (uRainIntensity > 0.05) {
      vec2 rainUv = aspectUv;
      rainUv.x += rainUv.y * uWindAngle * 0.6;
      vec2 rGrid = rainUv * vec2(65.0, 6.0);
      rGrid.y += uTime * 16.0;
      vec2 rId = floor(rGrid);
      vec2 rGv = fract(rGrid);
      float streak = smoothstep(0.08, 0.0, abs(rGv.x - 0.5)) * smoothstep(0.0, 0.3, rGv.y) * smoothstep(1.0, 0.6, rGv.y);
      float rMask = step(1.0 - uRainIntensity * 0.45, hash21(rId));
      col += vec3(0.65, 0.78, 0.92) * streak * rMask * 0.14 * uRainIntensity;
    }

    col = renderSnow(aspectUv, col);

    col += (hash21(gl_FragCoord.xy) - 0.5) / 255.0;

    gl_FragColor = vec4(col, 1.0);
  }
`;
