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
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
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

  // --- Flagship Scene 0: Rainy Waterfront Metropolitan Skyline ---
  vec3 renderMetropolitan(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky;
    float aspect = uResolution.x / max(1.0, uResolution.y);
    float horizon = 0.34;

    // 1. Three depth layers of skyscrapers above the bay horizon
    for (int layer = 0; layer < 3; layer++) {
      float fl = float(layer);
      float cols = 13.0 + fl * 9.0;
      float xScaled = aspectUv.x * cols + fl * 3.7;
      float bId = floor(xScaled);
      float bLocalX = fract(xScaled);

      float hRand = hash11(bId * 13.7 + fl * 41.3);
      float bHeight = horizon + (0.14 + hRand * 0.34) * (1.0 - fl * 0.14);
      if (layer == 2) bHeight += 0.09 * step(0.72, hRand);

      float gap = 0.06 + hash11(bId + 9.1) * 0.09;
      if (bLocalX > gap && bLocalX < 1.0 - gap && uv.y >= horizon && uv.y < bHeight) {
        float depthFade = 1.0 - fl * 0.22;
        vec3 bBase = mix(vec3(0.025, 0.038, 0.072), uSkyHorizon * 0.32, 0.22 * fl) * uAmbientTint;
        bBase += vec3(0.3, 0.45, 0.7) * uLightningFlash * (0.28 + 0.35 * (1.0 - fl * 0.28));

        // Office & apartment windows
        float winCols = 4.0 + floor(hash11(bId * 3.1) * 5.0);
        float winRows = floor((bHeight - horizon) * 68.0);
        vec2 winGrid = vec2(
          (bLocalX - gap) / (1.0 - 2.0 * gap) * winCols,
          ((uv.y - horizon) / max(0.01, bHeight - horizon)) * winRows
        );
        vec2 wId = floor(winGrid);
        vec2 wUv = fract(winGrid);

        float isWin = step(0.2, wUv.x) * step(wUv.x, 0.8) * step(0.22, wUv.y) * step(wUv.y, 0.78);
        float wRand = hash21(wId + vec2(bId * 17.0, fl * 31.0));
        float litThresh = 1.0 - (0.18 + uBuildingLit * 0.56);

        if (isWin > 0.5 && wRand > litThresh && uv.y > horizon + 0.02) {
          float colorPick = hash21(wId * 2.3 + bId);
          vec3 winCol = mix(vec3(1.0, 0.78, 0.42), vec3(0.55, 0.88, 1.0), step(0.7, colorPick));
          if (colorPick > 0.91) winCol = vec3(1.0, 0.25, 0.65);
          float flicker = 0.88 + 0.12 * sin(uTime * 1.2 + wRand * 40.0);
          bBase += winCol * (0.65 + 0.45 * depthFade) * uBuildingLit * flicker;
        }

        // Glowing rooftop neon sign or beacon
        if (uv.y > bHeight - 0.016 && bLocalX > 0.25 && bLocalX < 0.75 && hRand > 0.62) {
          vec3 signCol = hRand > 0.82 ? vec3(1.0, 0.22, 0.62) : vec3(1.0, 0.35, 0.2);
          bBase += signCol * (0.9 + 0.4 * uBuildingLit);
        }

        col = mix(col, bBase, 0.96);
      }

      float mist = exp(-max(0.0, uv.y - horizon) * (7.5 - fl * 1.4)) * (0.14 + uFogDensity * 0.28);
      col = mix(col, uSkyHorizon * 0.7 + vec3(0.05, 0.09, 0.18), clamp(mist, 0.0, 0.6));
    }

    // 2. Sweeping Coastal Boulevard & Rippling Bay Water below horizon
    if (uv.y < horizon) {
      float d = (horizon - uv.y) / horizon; // 0 at horizon -> 1 at bottom
      // Curved waterfront edge sweeping from left-bottom toward center-right horizon
      float curveX = 0.56 * aspect - d * 0.28 * aspect + sin(d * 2.2) * 0.05;
      float roadDist = abs(aspectUv.x - curveX);
      float roadWidth = 0.08 + d * 0.22;

      if (aspectUv.x < curveX + roadWidth) {
        // Wet asphalt boulevard with golden streetlamps & warm/red traffic trails
        vec3 roadCol = vec3(0.025, 0.03, 0.05) + vec3(0.08, 0.12, 0.22) * uLightningFlash;
        float lane = smoothstep(roadWidth, 0.0, roadDist);
        float trafficA = 0.5 + 0.5 * sin(d * 34.0 - uTime * 2.6);
        float trafficB = 0.5 + 0.5 * sin(d * 28.0 + uTime * 2.1 + 1.5);
        vec3 warmGlow = vec3(1.0, 0.58, 0.18) * pow(trafficA, 3.0) * 1.1;
        vec3 tailGlow = vec3(1.0, 0.18, 0.15) * pow(trafficB, 3.0) * 0.9;
        float lamps = exp(-roadDist * 14.0) * (0.55 + 0.45 * sin(d * 24.0));
        roadCol += (warmGlow + tailGlow + vec3(1.0, 0.72, 0.35) * lamps) * lane * (0.45 + 0.65 * uBuildingLit);
        // Wet reflection streak
        roadCol += vec3(0.25, 0.45, 0.75) * exp(-d * 4.0) * 0.18;
        col = roadCol;
      } else {
        // Dark rippling bay water reflecting city skyline & lightning
        float ripple = sin(aspectUv.x * 38.0 + d * 24.0 + uTime * 1.8) * 0.5 +
                       sin(aspectUv.x * 72.0 - d * 42.0 - uTime * 2.3) * 0.5;
        vec3 water = mix(vec3(0.03, 0.07, 0.14), vec3(0.015, 0.03, 0.07), d);
        water += vec3(0.18, 0.34, 0.58) * uLightningFlash * (0.35 + 0.25 * ripple);
        // Shimmering city light reflections on water
        float cityRefl = exp(-abs(aspectUv.x - (curveX + roadWidth + 0.06)) * 6.0);
        water += vec3(1.0, 0.62, 0.28) * cityRefl * (0.25 + 0.25 * ripple) * uBuildingLit;
        water += vec3(0.45, 0.72, 0.95) * max(0.0, ripple) * 0.06;
        col = water;
      }
    }

    return col;
  }

  // --- Scene 1: Cyberpunk Neon City ---
  vec3 renderCyberpunk(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky * vec3(0.65, 0.5, 0.95);
    for (int layer = 0; layer < 3; layer++) {
      float fl = float(layer);
      float cols = 10.0 + fl * 7.0;
      float xScaled = aspectUv.x * cols + fl * 2.9;
      float bId = floor(xScaled);
      float bLocalX = fract(xScaled);
      float hRand = hash11(bId * 19.3 + fl * 23.0);
      float bHeight = (0.34 + hRand * 0.48) * (1.0 - fl * 0.14);

      if (bLocalX > 0.07 && bLocalX < 0.93 && uv.y < bHeight) {
        vec3 bCol = vec3(0.025, 0.02, 0.055) + vec3(0.18, 0.1, 0.35) * uLightningFlash;
        // Neon vertical strips & signs
        float strip = step(0.84, fract(bLocalX * 2.0)) * step(0.55, hash11(bId + 5.0));
        vec3 neonA = vec3(0.95, 0.2, 0.78);
        vec3 neonB = vec3(0.1, 0.9, 1.0);
        vec3 neonCol = mix(neonA, neonB, step(0.5, hash11(bId * 7.7)));
        bCol += neonCol * strip * (0.7 + 0.3 * sin(uTime * 2.5 + bId));

        // Holographic sign block
        float signY = 0.2 + hash11(bId * 4.2) * (bHeight - 0.3);
        if (abs(uv.y - signY) < 0.022 && bLocalX > 0.22 && bLocalX < 0.78) {
          bCol += neonCol * 1.15;
        }
        col = bCol;
      }
      float neonMist = exp(-uv.y * 4.5) * (0.18 + uFogDensity * 0.25);
      col = mix(col, vec3(0.18, 0.06, 0.28), neonMist);
    }
    return col;
  }

  // --- Scene 2: Misty Mountains ---
  vec3 renderMountains(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky;
    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      float freq = 1.6 + fi * 0.9;
      float offset = fi * 12.4;
      float ridge = 0.15 + (4.0 - fi) * 0.1 + 0.16 * fbm(vec2(aspectUv.x * freq + offset, fi * 3.1));
      if (uv.y < ridge) {
        float t = fi / 4.0;
        vec3 farCol = mix(uSkyHorizon, vec3(0.18, 0.26, 0.38), 0.45);
        vec3 nearCol = vec3(0.04, 0.07, 0.11) * uAmbientTint;
        col = mix(farCol, nearCol, t);
      }
      // Valley fog between ridges
      float valleyFog = exp(-abs(uv.y - ridge) * 18.0) * (0.18 + uFogDensity * 0.45);
      col = mix(col, mix(uSkyHorizon, vec3(0.75, 0.82, 0.9), 0.35), clamp(valleyFog, 0.0, 0.65));
    }
    return col;
  }

  // --- Scene 3: Forest Cabin ---
  vec3 renderForestCabin(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky;
    // Layered pine trees
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float sway = sin(uTime * (0.8 + uWindIntensity * 1.5) + aspectUv.x * 4.0 + fi) * 0.012 * uWindIntensity;
      float x = (aspectUv.x + sway) * (18.0 + fi * 12.0) + fi * 5.3;
      float treeId = floor(x);
      float localX = abs(fract(x) - 0.5) * 2.0;
      float treeH = 0.22 + hash11(treeId + fi * 17.0) * (0.28 - fi * 0.04);
      float pineShape = treeH * (1.0 - localX * 0.85);
      if (uv.y < pineShape) {
        vec3 treeCol = mix(vec3(0.06, 0.12, 0.1), vec3(0.02, 0.04, 0.04), fi * 0.35) * uAmbientTint;
        col = treeCol;
      }
    }
    // Cozy cabin silhouette on right-center
    vec2 cabinPos = vec2(0.78, 0.14);
    if (abs(aspectUv.x - cabinPos.x) < 0.14 && uv.y < 0.21) {
      col = vec3(0.03, 0.025, 0.02);
      // Warm glowing window
      if (abs(aspectUv.x - cabinPos.x) < 0.045 && uv.y > 0.07 && uv.y < 0.15) {
        float flicker = 0.9 + 0.1 * sin(uTime * 4.0);
        col = vec3(1.0, 0.72, 0.32) * flicker * (0.5 + 0.5 * uBuildingLit);
      }
    }
    return col;
  }

  // --- Scene 4: Ocean Horizon ---
  vec3 renderOcean(vec2 uv, vec2 aspectUv, vec3 sky) {
    float horizon = 0.42;
    if (uv.y >= horizon) return sky;

    float depth = (horizon - uv.y) / horizon;
    float wave = sin(aspectUv.x * 14.0 + uTime * 1.4 + depth * 18.0) * 0.5 +
                 sin(aspectUv.x * 29.0 - uTime * 2.1 + depth * 32.0) * 0.5;
    vec3 waterDeep = mix(uSkyHorizon * 0.4, vec3(0.02, 0.08, 0.16), depth);
    vec3 waterCol = waterDeep + vec3(0.05, 0.09, 0.14) * wave * (1.0 - depth * 0.5);

    // Specular sun/moon path
    float sunX = 0.72 * (uResolution.x / uResolution.y);
    float spec = exp(-abs(aspectUv.x - sunX + wave * 0.03) * (8.0 + depth * 14.0));
    vec3 specCol = uSunElevation > -0.05 ? vec3(1.0, 0.82, 0.55) : vec3(0.75, 0.88, 1.0);
    waterCol += specCol * spec * 0.65 * (1.0 - uFogDensity * 0.5);
    return waterCol;
  }

  // --- Scene 5: Cozy Apartment Window (Warm Bokeh) ---
  vec3 renderCozyApartment(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = mix(sky * 0.55, vec3(0.05, 0.035, 0.045), 0.55);
    // Soft out-of-focus streetlamp & room bokeh circles
    for (int i = 0; i < 18; i++) {
      float fi = float(i);
      vec2 pos = hash22(vec2(fi * 3.7, 11.2));
      pos.x *= (uResolution.x / uResolution.y);
      pos.y = pos.y * 0.68 + 0.06;
      float r = 0.04 + hash11(fi * 9.1) * 0.08;
      float d = length(aspectUv - pos);
      float bokeh = smoothstep(r, r * 0.45, d) * 0.32;
      vec3 bCol = mix(vec3(1.0, 0.68, 0.32), vec3(0.4, 0.78, 1.0), step(0.68, hash11(fi * 5.4)));
      col += bCol * bokeh * (0.45 + 0.55 * uBuildingLit);
    }
    return col;
  }

  // --- Scene 6: Japanese Street at Night ---
  vec3 renderJapaneseStreet(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky * 0.75;
    float aspect = uResolution.x / uResolution.y;
    // Alleyway buildings on left & right framing a central street
    float centerDist = abs(aspectUv.x - aspect * 0.5);
    if (centerDist > 0.18) {
      col = vec3(0.025, 0.025, 0.045) + vec3(0.15, 0.2, 0.35) * uLightningFlash;
      // Glowing paper lanterns
      for (int i = 0; i < 6; i++) {
        float fi = float(i);
        float lx = aspect * 0.5 + (fi < 3.0 ? -0.26 - fi * 0.14 : 0.26 + (fi - 3.0) * 0.14);
        float ly = 0.28 + mod(fi, 3.0) * 0.14;
        float sway = sin(uTime * 1.4 + fi) * 0.008 * (0.3 + uWindIntensity);
        float d = length(aspectUv - vec2(lx + sway, ly));
        col += vec3(1.0, 0.28, 0.22) * exp(-d * 18.0) * 0.85;
        col += vec3(1.0, 0.75, 0.45) * smoothstep(0.024, 0.01, d);
      }
      // Vertical neon kanji-style sign blocks
      float signGrid = step(0.82, fract(aspectUv.x * 16.0)) * step(0.32, uv.y) * step(uv.y, 0.72);
      col += vec3(0.2, 0.88, 1.0) * signGrid * 0.35 * uBuildingLit;
    }
    // Wet asphalt reflections at bottom
    if (uv.y < 0.22) {
      float wet = (0.22 - uv.y) / 0.22;
      float ripple = sin(aspectUv.x * 40.0 + uTime * 3.0) * 0.5 + 0.5;
      col += vec3(1.0, 0.32, 0.28) * wet * 0.22 * ripple;
      col += vec3(0.2, 0.8, 1.0) * wet * 0.15 * (1.0 - ripple);
    }
    return col;
  }

  // --- Scene 7: Snow-Covered Mountain Village ---
  vec3 renderSnowVillage(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = renderMountains(uv, aspectUv, sky);
    // Snowy slope at bottom
    float slope = 0.18 + 0.04 * sin(aspectUv.x * 3.2);
    if (uv.y < slope) {
      col = mix(vec3(0.68, 0.78, 0.9), vec3(0.88, 0.93, 0.98), uv.y / slope) * uAmbientTint;
    }
    // Chalets with warm windows
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float cx = 0.28 + fi * 0.34;
      float cy = 0.12 + 0.02 * sin(fi * 2.0);
      if (abs(aspectUv.x - cx) < 0.055 && uv.y > cy - 0.04 && uv.y < cy + 0.03) {
        col = vec3(0.08, 0.06, 0.06);
        if (abs(aspectUv.x - cx) < 0.018 && uv.y > cy - 0.02 && uv.y < cy + 0.01) {
          col = vec3(1.0, 0.76, 0.34) * (0.65 + 0.35 * uBuildingLit);
        }
      }
    }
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

  // --- Scene 10: Aurora Borealis ---
  vec3 renderAurora(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky;
    // Shimmering aurora curtains in upper sky
    float t = uTime * 0.18;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float wave = sin(aspectUv.x * (2.2 + fi * 0.9) + t * (1.0 + fi * 0.3) + fi * 1.7) * 0.08;
      float bandY = 0.56 + fi * 0.07 + wave + fbm(vec2(aspectUv.x * 2.0 + t * 0.4, fi)) * 0.14;
      float dist = abs(uv.y - bandY);
      float curtain = exp(-dist * 16.0) * smoothstep(0.25, 0.72, uv.y);
      float rays = 0.55 + 0.45 * sin(aspectUv.x * 28.0 + fbm(vec2(aspectUv.x * 5.0, t)) * 6.0);
      vec3 aCol = mix(vec3(0.1, 0.95, 0.58), vec3(0.58, 0.25, 0.95), fi * 0.45 + 0.15 * sin(aspectUv.x + t));
      col += aCol * curtain * rays * 0.52;
    }
    // Snow-dusted arctic peaks
    float ridge1 = 0.27 + 0.09 * fbm(vec2(aspectUv.x * 1.8 + 4.0, 1.0));
    float ridge2 = 0.19 + 0.06 * fbm(vec2(aspectUv.x * 2.8 + 11.0, 2.0));
    if (uv.y < ridge1) {
      vec3 rock = mix(vec3(0.05, 0.08, 0.14), vec3(0.45, 0.65, 0.75), smoothstep(ridge1 - 0.02, ridge1, uv.y)) * uAmbientTint;
      col = mix(col, rock, smoothstep(ridge1, ridge1 - 0.005, uv.y));
    }
    if (uv.y < ridge2) {
      vec3 fg = vec3(0.03, 0.06, 0.11) * uAmbientTint;
      col = mix(col, fg, smoothstep(ridge2, ridge2 - 0.004, uv.y));
    }
    return col;
  }

  // --- Scene 11: Sahara Desert Dunes ---
  vec3 renderDesertDunes(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky;
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float baseH = 0.44 - fi * 0.09;
      float dune = baseH + 0.06 * sin(aspectUv.x * (1.8 + fi * 0.6) + fi * 2.3) + 0.03 * fbm(vec2(aspectUv.x * 2.5 + fi * 5.0, fi));
      if (uv.y < dune) {
        float shade = smoothstep(dune - 0.12, dune, uv.y);
        vec3 sandDark = vec3(0.16, 0.09, 0.05) * uAmbientTint;
        vec3 sandLit = mix(vec3(0.68, 0.42, 0.22), vec3(0.95, 0.68, 0.35), clamp(uSunElevation + 0.5, 0.0, 1.0)) * uAmbientTint;
        vec3 dCol = mix(sandDark, sandLit, shade * (0.45 + 0.55 * (1.0 - fi * 0.2)));
        col = mix(col, dCol, smoothstep(dune, dune - 0.004, uv.y));
      }
    }
    return col;
  }

  // --- Scene 12: Cherry Blossom Park ---
  vec3 renderCherryBlossom(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky;
    // Soft distant park hills
    float hill = 0.26 + 0.05 * sin(aspectUv.x * 1.6) + 0.03 * fbm(vec2(aspectUv.x * 2.0, 3.0));
    if (uv.y < hill) {
      col = mix(col, vec3(0.08, 0.05, 0.10) * uAmbientTint, smoothstep(hill, hill - 0.004, uv.y));
    }
    // Blossom canopy clusters along top corners
    float canopy = fbm(vec2(aspectUv.x * 3.2, uv.y * 3.2)) * 0.35 + smoothstep(0.52, 0.95, uv.y) * 0.65;
    float edgeMask = smoothstep(0.35, 0.95, abs(uv.x - 0.5) * 1.4 + uv.y * 0.6);
    float blossom = smoothstep(0.52, 0.78, canopy * edgeMask);
    vec3 pink = mix(vec3(0.45, 0.16, 0.28), vec3(0.96, 0.62, 0.76), fbm(aspectUv * 8.0)) * uAmbientTint;
    col = mix(col, pink, blossom * 0.85);
    // Warm park lantern glow
    float lanternPos = length(vec2(uv.x - 0.24, uv.y - 0.24) * vec2(aspectUv.x / max(0.001, uv.x), 1.0));
    col += vec3(1.0, 0.62, 0.28) * exp(-lanternPos * 14.0) * (0.4 + 0.6 * uBuildingLit);
    // Drifting sakura petals
    for (int i = 0; i < 2; i++) {
      float fi = float(i);
      vec2 p = aspectUv * (16.0 + fi * 9.0);
      p.y += uTime * (0.45 + fi * 0.2);
      p.x -= uTime * (0.35 + uWindAngle * 0.6) + sin(p.y * 0.5) * 0.4;
      vec2 id = floor(p);
      vec2 gv = fract(p) - 0.5;
      vec2 rnd = hash22(id + fi * 7.0) - 0.5;
      float d = length((gv - rnd * 0.6) * vec2(1.0, 1.8));
      float petal = smoothstep(0.11, 0.03, d) * step(0.72, hash21(id + 3.1));
      col = mix(col, vec3(0.98, 0.72, 0.84), petal * 0.8);
    }
    return col;
  }

  // --- Scene 13: Cosmic Nebula ---
  vec3 renderCosmicNebula(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky * 0.45;
    float t = uTime * 0.04;
    float n1 = fbm(aspectUv * 2.2 + vec2(t, -t * 0.5));
    float n2 = fbm(aspectUv * 3.8 + vec2(-t * 0.6, t * 0.4) + n1 * 1.4);
    vec3 neb1 = vec3(0.45, 0.14, 0.78) * smoothstep(0.25, 0.85, n1);
    vec3 neb2 = vec3(0.10, 0.65, 0.88) * smoothstep(0.35, 0.90, n2);
    vec3 neb3 = vec3(0.92, 0.35, 0.58) * smoothstep(0.55, 0.95, n1 * n2 * 1.8);
    col += (neb1 + neb2 + neb3) * 0.85;
    // Dense twinkling starfield
    vec2 sGrid = aspectUv * 55.0;
    vec2 sId = floor(sGrid);
    vec2 sGv = fract(sGrid) - 0.5;
    float star = smoothstep(0.12, 0.01, length(sGv - (hash22(sId) - 0.5) * 0.65));
    float twinkle = 0.55 + 0.45 * sin(uTime * 2.5 + hash21(sId) * 20.0);
    col += vec3(0.9, 0.95, 1.0) * star * step(0.84, hash21(sId * 2.3)) * twinkle;
    return col;
  }

  // --- Scene 14: Golden Sunset Skyline ---
  vec3 renderGoldenSkyline(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky;
    float horizon = 0.28;
    // Tall glass skyscrapers
    for (int layer = 0; layer < 2; layer++) {
      float fl = float(layer);
      float cols = 16.0 + fl * 12.0;
      float cell = floor(aspectUv.x * cols + fl * 3.7);
      float localX = fract(aspectUv.x * cols + fl * 3.7);
      float h = horizon + 0.14 + hash21(vec2(cell, fl + 4.0)) * (0.42 - fl * 0.1);
      if (uv.y > horizon && uv.y < h && localX > 0.08 && localX < 0.92) {
        vec3 glass = mix(vec3(0.08, 0.06, 0.12), vec3(0.45, 0.25, 0.18), uv.y) * uAmbientTint;
        // Sunset reflection strip on building edge
        float edge = smoothstep(0.65, 0.92, localX);
        glass += vec3(0.95, 0.55, 0.22) * edge * 0.35;
        // Warm lit windows
        vec2 wGrid = vec2(localX * 5.0, (uv.y - horizon) * 42.0);
        vec2 wId = floor(wGrid);
        vec2 wUv = fract(wGrid);
        float win = step(0.25, wUv.x) * step(wUv.x, 0.75) * step(0.25, wUv.y) * step(wUv.y, 0.75);
        float lit = step(0.62, hash21(vec2(cell * 11.0 + wId.x, wId.y + fl * 9.0)));
        glass += vec3(1.0, 0.82, 0.48) * win * lit * (0.3 + 0.7 * uBuildingLit);
        col = glass;
      }
    }
    // Shimmering waterfront reflection below horizon
    if (uv.y <= horizon) {
      float ry = (horizon - uv.y) / horizon;
      float ripple = sin(uv.y * 120.0 + uTime * 2.0 + fbm(aspectUv * 8.0) * 4.0) * 0.5 + 0.5;
      vec3 water = mix(vec3(0.18, 0.1, 0.14), vec3(0.85, 0.48, 0.2), (1.0 - ry) * 0.55 * ripple) * uAmbientTint;
      col = water;
    }
    return col;
  }

  // --- Scene 15: Stormy Gotham Towers ---
  vec3 renderStormMetropolis(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky * 0.75;
    float cols = 14.0;
    float cell = floor(aspectUv.x * cols);
    float localX = fract(aspectUv.x * cols);
    float h = 0.22 + hash21(vec2(cell, 9.1)) * 0.58;
    if (uv.y < h && localX > 0.1 && localX < 0.9) {
      col = vec3(0.03, 0.04, 0.07) * uAmbientTint;
      // Art-deco vertical ribs & glowing windows
      float rib = smoothstep(0.42, 0.5, abs(localX - 0.5));
      col += vec3(0.06, 0.08, 0.12) * rib * uLightningFlash;
      vec2 wGrid = vec2(localX * 6.0, uv.y * 46.0);
      vec2 wId = floor(wGrid);
      vec2 wUv = fract(wGrid);
      float win = step(0.3, wUv.x) * step(wUv.x, 0.7) * step(0.3, wUv.y) * step(wUv.y, 0.7);
      float lit = step(0.76, hash21(vec2(cell * 13.0 + wId.x, wId.y)));
      col += vec3(0.95, 0.85, 0.55) * win * lit * uBuildingLit;
    }
    // Red aircraft warning beacons on tallest roofs
    if (h > 0.65) {
      float beacon = length(vec2(localX - 0.5, (uv.y - h) * 14.0));
      float pulse = 0.5 + 0.5 * sin(uTime * 3.0 + cell);
      col += vec3(1.0, 0.12, 0.12) * exp(-beacon * 16.0) * pulse;
    }
    return col;
  }

  // --- Scene 16: Emerald Matrix Skyline ---
  vec3 renderEmeraldTowers(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky * 0.7;
    float cols = 18.0;
    float cell = floor(aspectUv.x * cols);
    float localX = fract(aspectUv.x * cols);
    float h = 0.25 + hash21(vec2(cell, 2.7)) * 0.55;
    if (uv.y < h && localX > 0.09 && localX < 0.91) {
      col = vec3(0.02, 0.06, 0.07);
      // Vertical emerald data-stream columns
      float streamX = floor(localX * 6.0);
      float streamSpeed = 0.6 + hash21(vec2(cell, streamX)) * 1.4;
      float stream = fract(uv.y * 5.0 + uTime * streamSpeed + hash21(vec2(streamX, cell)));
      float glow = smoothstep(0.85, 0.0, stream) * step(0.55, hash21(vec2(cell * 7.0, streamX)));
      col += vec3(0.08, 0.95, 0.62) * glow * 0.45;
      // Roof cyan accent strip
      float roof = smoothstep(0.012, 0.0, abs(uv.y - h + 0.01));
      col += vec3(0.1, 0.9, 0.75) * roof * 0.7;
    }
    return col;
  }

  // --- Scene 17: Ringed Planet Horizon ---
  vec3 renderRingedPlanet(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky * 0.35;
    // Starfield
    vec2 sGrid = aspectUv * 48.0;
    vec2 sId = floor(sGrid);
    vec2 sGv = fract(sGrid) - 0.5;
    float star = smoothstep(0.11, 0.01, length(sGv - (hash22(sId) - 0.5) * 0.6));
    col += vec3(0.9, 0.95, 1.0) * star * step(0.86, hash21(sId * 1.9));

    // Giant ringed planet
    vec2 pCenter = vec2(0.85, 0.62);
    vec2 pDelta = aspectUv - pCenter;
    float pDist = length(pDelta);
    float radius = 0.24;
    // Rings (tilted ellipse)
    vec2 rDelta = vec2(pDelta.x * 0.6 + pDelta.y * 0.25, (pDelta.y * 0.6 - pDelta.x * 0.25) * 3.4);
    float rDist = length(rDelta);
    if (rDist > 0.20 && rDist < 0.42) {
      float ringBands = 0.55 + 0.45 * sin(rDist * 95.0);
      float ringAlpha = smoothstep(0.20, 0.22, rDist) * smoothstep(0.42, 0.39, rDist);
      if (pDist > radius || rDelta.y < 0.0) {
        col = mix(col, vec3(0.88, 0.74, 0.52) * ringBands, ringAlpha * 0.78);
      }
    }
    if (pDist < radius) {
      float lit = smoothstep(-0.2, 0.25, pDelta.x + pDelta.y * 0.5);
      float bands = 0.8 + 0.2 * sin(pDelta.y * 42.0 + fbm(pDelta * 8.0) * 3.0);
      vec3 planetCol = mix(vec3(0.06, 0.06, 0.12), vec3(0.92, 0.76, 0.52) * bands, lit);
      col = mix(col, planetCol, smoothstep(radius, radius - 0.005, pDist));
    }
    // Cratered moon horizon
    float moonH = 0.18 + 0.04 * sin(aspectUv.x * 2.1) + 0.02 * fbm(aspectUv * 4.0);
    if (uv.y < moonH) {
      col = mix(col, vec3(0.08, 0.09, 0.13), smoothstep(moonH, moonH - 0.004, uv.y));
    }
    return col;
  }

  // --- Scene 18: Solar Eclipse Corona ---
  vec3 renderSolarEclipse(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky * 0.22;
    vec2 center = vec2(0.88, 0.54);
    vec2 d = aspectUv - center;
    float dist = length(d);
    float angle = atan(d.y, d.x);
    float radius = 0.16;

    // Shimmering plasma corona rays
    float rays = 0.65 + 0.35 * sin(angle * 12.0 + uTime * 0.6) * cos(angle * 7.0 - uTime * 0.4);
    float corona = exp(-max(0.0, dist - radius) * 9.5) * rays;
    col += vec3(1.0, 0.58, 0.22) * corona * 1.15;
    col += vec3(0.55, 0.72, 1.0) * exp(-max(0.0, dist - radius) * 4.2) * 0.35;

    // Diamond-ring flare on upper-right rim
    float flare = length(d - normalize(vec2(0.7, 0.7)) * radius);
    col += vec3(1.0, 0.95, 0.85) * exp(-flare * 26.0) * 1.2;

    // Dark eclipsing moon disc
    if (dist < radius) {
      col = mix(col, vec3(0.01, 0.01, 0.02), smoothstep(radius, radius - 0.004, dist));
    }
    return col;
  }

  // --- Scene 19: Deep Space Spiral Galaxy ---
  vec3 renderSpiralGalaxy(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky * 0.2;
    vec2 center = vec2(0.88, 0.52);
    vec2 d = aspectUv - center;
    d.y *= 1.35;
    float r = length(d);
    float a = atan(d.y, d.x) - uTime * 0.04;
    float spiral = sin(a * 2.0 + log(max(0.01, r)) * 6.5);
    float arms = smoothstep(-0.2, 0.9, spiral) * exp(-r * 3.2);
    float core = exp(-r * 9.5);
    col += vec3(0.25, 0.58, 0.98) * arms * 0.95;
    col += vec3(0.72, 0.32, 0.95) * arms * fbm(d * 8.0) * 0.65;
    col += vec3(1.0, 0.88, 0.68) * core * 1.2;

    // Background stars
    vec2 sGrid = aspectUv * 58.0;
    vec2 sId = floor(sGrid);
    vec2 sGv = fract(sGrid) - 0.5;
    float star = smoothstep(0.11, 0.01, length(sGv - (hash22(sId) - 0.5) * 0.65));
    col += vec3(0.92, 0.96, 1.0) * star * step(0.85, hash21(sId * 2.7));
    return col;
  }

  // --- Scene 20: Binary Suns Exoplanet ---
  vec3 renderBinarySuns(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky * 0.25;
    vec2 sGrid = aspectUv * 52.0;
    vec2 sId = floor(sGrid);
    vec2 sGv = fract(sGrid) - 0.5;
    float star = smoothstep(0.11, 0.01, length(sGv - (hash22(sId) - 0.5) * 0.6));
    col += vec3(0.9, 0.95, 1.0) * star * step(0.86, hash21(sId * 2.1));

    // Amber giant sun
    float d1 = length(aspectUv - vec2(0.72, 0.48));
    col += vec3(1.0, 0.48, 0.16) * exp(-d1 * 8.5) * 1.1;
    col += vec3(1.0, 0.85, 0.55) * smoothstep(0.085, 0.075, d1);

    // Blue dwarf companion star
    float d2 = length(aspectUv - vec2(1.08, 0.62));
    col += vec3(0.28, 0.68, 1.0) * exp(-d2 * 13.0) * 0.95;
    col += vec3(0.85, 0.96, 1.0) * smoothstep(0.045, 0.038, d2);

    // Exoplanet horizon
    float ridge = 0.22 + 0.04 * sin(aspectUv.x * 2.3) + 0.025 * fbm(aspectUv * 3.5);
    if (uv.y < ridge) {
      col = mix(col, vec3(0.06, 0.05, 0.09), smoothstep(ridge, ridge - 0.004, uv.y));
    }
    return col;
  }

  // --- Scene 21: Frozen Moon Horizon ---
  vec3 renderIceMoon(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky * 0.25;
    vec2 sGrid = aspectUv * 55.0;
    vec2 sId = floor(sGrid);
    vec2 sGv = fract(sGrid) - 0.5;
    float star = smoothstep(0.1, 0.01, length(sGv - (hash22(sId) - 0.5) * 0.6));
    col += vec3(0.88, 0.96, 1.0) * star * step(0.85, hash21(sId * 1.7));

    // Giant icy cyan gas planet
    vec2 pCenter = vec2(0.95, 0.58);
    vec2 pDelta = aspectUv - pCenter;
    float pDist = length(pDelta);
    float radius = 0.28;
    if (pDist < radius) {
      float lit = smoothstep(-0.18, 0.26, pDelta.x + pDelta.y * 0.4);
      float bands = 0.78 + 0.22 * sin(pDelta.y * 38.0 + fbm(pDelta * 6.0) * 3.0);
      vec3 iceCol = mix(vec3(0.03, 0.06, 0.12), vec3(0.32, 0.85, 0.98) * bands, lit);
      col = mix(col, iceCol, smoothstep(radius, radius - 0.005, pDist));
    }
    float moonH = 0.17 + 0.035 * fbm(vec2(aspectUv.x * 3.0, 2.0));
    if (uv.y < moonH) {
      col = mix(col, vec3(0.07, 0.12, 0.18), smoothstep(moonH, moonH - 0.004, uv.y));
    }
    return col;
  }

  // --- Scene 22: Andromeda Galaxy Core ---
  vec3 renderAndromedaCore(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky * 0.2;
    vec2 center = vec2(0.88, 0.52);
    vec2 d = aspectUv - center;
    float angle = 0.42;
    vec2 rd = vec2(d.x * cos(angle) - d.y * sin(angle), (d.x * sin(angle) + d.y * cos(angle)) * 2.5);
    float r = length(rd);
    float dust = fbm(rd * 7.0 + uTime * 0.02);
    col += vec3(0.62, 0.34, 0.95) * exp(-r * 2.8) * (0.55 + 0.45 * dust);
    col += vec3(1.0, 0.82, 0.52) * exp(-r * 7.5) * 1.15;

    vec2 sGrid = aspectUv * 60.0;
    vec2 sId = floor(sGrid);
    vec2 sGv = fract(sGrid) - 0.5;
    float star = smoothstep(0.11, 0.01, length(sGv - (hash22(sId) - 0.5) * 0.65));
    col += vec3(0.95, 0.96, 1.0) * star * step(0.84, hash21(sId * 3.1));
    return col;
  }

  // --- Scene 23: Black Hole Accretion ---
  vec3 renderBlackHole(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky * 0.15;
    vec2 center = vec2(0.88, 0.52);
    vec2 d = aspectUv - center;
    float dist = length(d);
    float bhRadius = 0.13;

    // Tilted accretion disk
    vec2 diskUv = vec2(d.x, d.y * 3.6);
    float diskR = length(diskUv);
    float swirl = 0.65 + 0.35 * sin(atan(diskUv.y, diskUv.x) * 3.0 - uTime * 1.5 + diskR * 25.0);
    float diskMask = exp(-abs(diskR - 0.24) * 14.0) * swirl;
    if (dist > bhRadius || diskUv.y < 0.0) {
      col += vec3(1.0, 0.62, 0.18) * diskMask * 1.2;
    }
    // Gravitational lensing photon ring
    col += vec3(1.0, 0.78, 0.42) * exp(-abs(dist - bhRadius * 1.08) * 35.0) * 1.1;
    if (dist < bhRadius) {
      col = mix(col, vec3(0.0), smoothstep(bhRadius, bhRadius - 0.004, dist));
    }
    return col;
  }

  // --- Scene 24: Orbital Ring Skyline ---
  vec3 renderOrbitalSkyline(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky * 0.35;
    // Starfield
    vec2 sGrid = aspectUv * 50.0;
    vec2 sId = floor(sGrid);
    vec2 sGv = fract(sGrid) - 0.5;
    float star = smoothstep(0.11, 0.01, length(sGv - (hash22(sId) - 0.5) * 0.6));
    col += vec3(0.9, 0.96, 1.0) * star * step(0.86, hash21(sId * 2.3));

    // Sweeping orbital ring arc across the sky
    float arcY = 0.52 + 0.22 * sin(aspectUv.x * 1.6 - 0.4);
    float ringGlow = exp(-abs(uv.y - arcY) * 42.0);
    col += vec3(0.28, 0.78, 1.0) * ringGlow * 0.85;

    // Futuristic skyline silhouette
    float cols = 18.0;
    float cell = floor(aspectUv.x * cols);
    float localX = fract(aspectUv.x * cols);
    float h = 0.18 + hash21(vec2(cell, 5.4)) * 0.44;
    if (uv.y < h && localX > 0.08 && localX < 0.92) {
      col = vec3(0.02, 0.04, 0.08);
      vec2 wGrid = vec2(localX * 5.0, uv.y * 44.0);
      vec2 wId = floor(wGrid);
      vec2 wUv = fract(wGrid);
      float win = step(0.28, wUv.x) * step(wUv.x, 0.72) * step(0.28, wUv.y) * step(wUv.y, 0.72);
      float lit = step(0.7, hash21(vec2(cell * 11.0 + wId.x, wId.y)));
      col += vec3(0.35, 0.82, 1.0) * win * lit * 0.85;
    }
    return col;
  }

  // --- Scene 25: Crimson Lunar Eclipse ---
  vec3 renderBloodMoon(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky * 0.18;
    vec2 sGrid = aspectUv * 56.0;
    vec2 sId = floor(sGrid);
    vec2 sGv = fract(sGrid) - 0.5;
    float star = smoothstep(0.11, 0.01, length(sGv - (hash22(sId) - 0.5) * 0.65));
    col += vec3(0.95, 0.9, 0.95) * star * step(0.85, hash21(sId * 2.4));

    vec2 center = vec2(0.88, 0.52);
    vec2 d = aspectUv - center;
    float dist = length(d);
    float r = 0.22;
    col += vec3(0.75, 0.12, 0.18) * exp(-max(0.0, dist - r) * 6.5) * 0.65;
    if (dist < r) {
      float craters = 0.72 + 0.28 * fbm(d * 18.0);
      float limb = smoothstep(r, r * 0.35, dist);
      vec3 moonCol = mix(vec3(0.18, 0.03, 0.05), vec3(0.88, 0.22, 0.18) * craters, limb);
      col = mix(col, moonCol, smoothstep(r, r - 0.004, dist));
    }
    return col;
  }

  // --- Scene 26: Relativistic Quasar Jet ---
  vec3 renderQuasarJet(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky * 0.16;
    vec2 center = vec2(0.88, 0.50);
    vec2 d = aspectUv - center;
    float angle = 0.55;
    vec2 rd = vec2(d.x * cos(angle) - d.y * sin(angle), d.x * sin(angle) + d.y * cos(angle));

    // Twin relativistic plasma jets
    float jetBeam = exp(-abs(rd.y) * (24.0 / (0.15 + abs(rd.x) * 2.5))) * exp(-abs(rd.x) * 1.4);
    float pulse = 0.75 + 0.25 * sin(abs(rd.x) * 28.0 - uTime * 3.0);
    col += vec3(0.25, 0.78, 1.0) * jetBeam * pulse * 1.1;
    col += vec3(0.72, 0.35, 1.0) * exp(-length(d) * 6.0) * 1.2;
    col += vec3(1.0, 0.96, 0.9) * exp(-length(d) * 22.0) * 1.4;

    vec2 sGrid = aspectUv * 54.0;
    vec2 sId = floor(sGrid);
    vec2 sGv = fract(sGrid) - 0.5;
    float star = smoothstep(0.1, 0.01, length(sGv - (hash22(sId) - 0.5) * 0.6));
    col += vec3(0.9, 0.95, 1.0) * star * step(0.86, hash21(sId * 1.8));
    return col;
  }

  // --- Scene 27: Moonrise Over Ringed World ---
  vec3 renderExoplanetRingMoon(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky * 0.18;
    vec2 sGrid = aspectUv * 52.0;
    vec2 sId = floor(sGrid);
    vec2 sGv = fract(sGrid) - 0.5;
    float star = smoothstep(0.1, 0.01, length(sGv - (hash22(sId) - 0.5) * 0.6));
    col += vec3(0.9, 0.95, 1.0) * star * step(0.86, hash21(sId * 2.2));

    // Distant ringed exoplanet
    vec2 pC = vec2(1.05, 0.58);
    vec2 pd = aspectUv - pC;
    float pDist = length(pd);
    vec2 rd = vec2(pd.x * 0.7 + pd.y * 0.3, (pd.y * 0.7 - pd.x * 0.3) * 3.2);
    float rDist = length(rd);
    if (rDist > 0.22 && rDist < 0.44 && (pDist > 0.20 || rd.y < 0.0)) {
      float ringAlpha = smoothstep(0.22, 0.24, rDist) * smoothstep(0.44, 0.41, rDist);
      col = mix(col, vec3(0.45, 0.72, 0.95) * (0.6 + 0.4 * sin(rDist * 90.0)), ringAlpha * 0.7);
    }
    if (pDist < 0.20) {
      float lit = smoothstep(-0.15, 0.2, pd.x + pd.y * 0.4);
      col = mix(col, mix(vec3(0.03, 0.05, 0.1), vec3(0.32, 0.62, 0.95), lit), smoothstep(0.20, 0.195, pDist));
    }

    // Foreground orbiting crescent moon
    vec2 mC = vec2(0.54, 0.42);
    vec2 md = aspectUv - mC;
    float mDist = length(md);
    if (mDist < 0.12) {
      float lit = smoothstep(-0.04, 0.1, md.x + md.y * 0.3);
      float tex = 0.78 + 0.22 * fbm(md * 22.0);
      col = mix(col, mix(vec3(0.02, 0.02, 0.04), vec3(0.92, 0.85, 0.72) * tex, lit), smoothstep(0.12, 0.115, mDist));
    }
    return col;
  }

  // --- Scene 28: Supernova Remnant ---
  vec3 renderSupernovaRemnant(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky * 0.16;
    vec2 center = vec2(0.88, 0.52);
    vec2 d = aspectUv - center;
    float r = length(d);
    float shell = exp(-abs(r - 0.26 - 0.05 * fbm(d * 7.0 + uTime * 0.08)) * 16.0);
    col += vec3(0.92, 0.28, 0.78) * shell * 0.95;
    col += vec3(0.18, 0.85, 0.95) * exp(-abs(r - 0.18) * 14.0) * 0.75;
    col += vec3(1.0, 0.9, 0.65) * exp(-r * 16.0) * 1.25;

    vec2 sGrid = aspectUv * 58.0;
    vec2 sId = floor(sGrid);
    vec2 sGv = fract(sGrid) - 0.5;
    float star = smoothstep(0.1, 0.01, length(sGv - (hash22(sId) - 0.5) * 0.6));
    col += vec3(0.92, 0.96, 1.0) * star * step(0.85, hash21(sId * 2.9));
    return col;
  }

  // --- Scene 29: Planetary Alignment ---
  vec3 renderPlanetaryAlignment(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky * 0.16;
    vec2 sGrid = aspectUv * 54.0;
    vec2 sId = floor(sGrid);
    vec2 sGv = fract(sGrid) - 0.5;
    float star = smoothstep(0.1, 0.01, length(sGv - (hash22(sId) - 0.5) * 0.6));
    col += vec3(0.9, 0.95, 1.0) * star * step(0.86, hash21(sId * 2.1));

    // Faint orbital arc
    float arc = exp(-abs(uv.y - (0.34 + aspectUv.x * 0.22)) * 55.0);
    col += vec3(0.35, 0.55, 0.95) * arc * 0.28;

    // 3 aligned planets along the arc
    vec2 p1 = vec2(0.45, 0.44);
    vec2 p2 = vec2(0.88, 0.53);
    vec2 p3 = vec2(1.32, 0.63);
    if (length(aspectUv - p1) < 0.065) {
      float lit = smoothstep(-0.04, 0.05, aspectUv.x - p1.x);
      col = mix(col, mix(vec3(0.03, 0.04, 0.08), vec3(0.88, 0.45, 0.28), lit), smoothstep(0.065, 0.061, length(aspectUv - p1)));
    }
    if (length(aspectUv - p2) < 0.13) {
      float lit = smoothstep(-0.08, 0.1, aspectUv.x - p2.x);
      col = mix(col, mix(vec3(0.03, 0.05, 0.1), vec3(0.38, 0.72, 0.98), lit), smoothstep(0.13, 0.125, length(aspectUv - p2)));
    }
    if (length(aspectUv - p3) < 0.048) {
      float lit = smoothstep(-0.03, 0.04, aspectUv.x - p3.x);
      col = mix(col, mix(vec3(0.03, 0.04, 0.08), vec3(0.85, 0.78, 0.55), lit), smoothstep(0.048, 0.044, length(aspectUv - p3)));
    }
    return col;
  }

  // --- Scene 30: Spinning Pulsar Beacon ---
  vec3 renderPulsar(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = sky * 0.16;
    vec2 center = vec2(0.88, 0.52);
    vec2 d = aspectUv - center;
    float r = length(d);
    float a = atan(d.y, d.x) + uTime * 0.9;

    // Spinning pulsar beams + magnetic field loops
    float beam = pow(abs(cos(a)), 18.0) * exp(-r * 2.2);
    float loops = exp(-abs(r - 0.16 * abs(sin(a * 2.0))) * 24.0) * 0.65;
    col += vec3(0.22, 0.88, 1.0) * (beam * 1.2 + loops * 0.6);
    col += vec3(0.62, 0.38, 1.0) * exp(-r * 7.0) * 0.85;
    col += vec3(1.0) * exp(-r * 28.0) * 1.4;

    vec2 sGrid = aspectUv * 58.0;
    vec2 sId = floor(sGrid);
    vec2 sGv = fract(sGrid) - 0.5;
    float star = smoothstep(0.1, 0.01, length(sGv - (hash22(sId) - 0.5) * 0.6));
    col += vec3(0.9, 0.96, 1.0) * star * step(0.85, hash21(sId * 2.7));
    return col;
  }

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
    if (uSceneId == 0) {
      col = renderMetropolitan(vUv, aspectUv, sky);
    } else if (uSceneId == 1) {
      col = renderCyberpunk(vUv, aspectUv, sky);
    } else if (uSceneId == 2) {
      col = renderMountains(vUv, aspectUv, sky);
    } else if (uSceneId == 3) {
      col = renderForestCabin(vUv, aspectUv, sky);
    } else if (uSceneId == 4) {
      col = renderOcean(vUv, aspectUv, sky);
    } else if (uSceneId == 5) {
      col = renderCozyApartment(vUv, aspectUv, sky);
    } else if (uSceneId == 6) {
      col = renderJapaneseStreet(vUv, aspectUv, sky);
    } else if (uSceneId == 7) {
      col = renderSnowVillage(vUv, aspectUv, sky);
    } else if (uSceneId == 9) {
      col = renderCustom(vUv, sky);
    } else if (uSceneId == 10) {
      col = renderAurora(vUv, aspectUv, sky);
    } else if (uSceneId == 11) {
      col = renderDesertDunes(vUv, aspectUv, sky);
    } else if (uSceneId == 12) {
      col = renderCherryBlossom(vUv, aspectUv, sky);
    } else if (uSceneId == 13) {
      col = renderCosmicNebula(vUv, aspectUv, sky);
    } else if (uSceneId == 14) {
      col = renderGoldenSkyline(vUv, aspectUv, sky);
    } else if (uSceneId == 15) {
      col = renderStormMetropolis(vUv, aspectUv, sky);
    } else if (uSceneId == 16) {
      col = renderEmeraldTowers(vUv, aspectUv, sky);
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
    } else if (uSceneId == 24) {
      col = renderOrbitalSkyline(vUv, aspectUv, sky);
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

    gl_FragColor = vec4(col, 1.0);
  }
`;
