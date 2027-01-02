export const rainGlassVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/**
 * Flagship procedural glass raindrop shader:
 * - Multiple layers of sliding raindrops with surface-tension hesitation & wobble
 * - Droplet merging & tapering water trails
 * - Static micro-droplets & condensation
 * - Optical refraction with subtle chromatic dispersion
 * - Selective background blur (frosted/wet glass blurred, inside droplets & trails sharp)
 * - Interactive mouse wipe ring buffer that clears droplets and lets them reform
 */
export const rainGlassFragmentShader = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform sampler2D uSceneTex;
  uniform vec2 uResolution;
  uniform float uTime;

  // Rain & Glass controls
  uniform float uRainIntensity;
  uniform float uDropletSize;
  uniform float uRefractionStrength;
  uniform float uWindAngle;
  uniform float uBlur;
  uniform float uBrightness;
  uniform float uSaturation;

  // Mouse wipe trail: xy = normalized UV, z = timestamp when wiped
  uniform vec3 uWipePoints[16];
  uniform float uMouseInteraction;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 345.45));
    p += dot(p, p + 34.345);
    return fract(p.x * p.y);
  }

  float S(float a, float b, float t) {
    return smoothstep(a, b, t);
  }

  // Returns vec3(offsetX, offsetY, trailMask) for a single sliding-raindrop layer
  vec3 rainDropLayer(vec2 uv, float t, float sizeScale) {
    vec2 aspect = vec2(2.0, 1.0);
    vec2 st = uv * aspect * (4.2 / max(0.45, sizeScale));
    st.y += t * 0.24;

    vec2 gv = fract(st) - 0.5;
    vec2 id = floor(st);

    float n = hash21(id);
    t += n * 6.28318;

    // Surface-tension stick-slip downward motion
    float w = uv.y * 10.0;
    float x = (n - 0.5) * 0.8;
    x += (0.4 - abs(x)) * sin(3.0 * w) * pow(sin(w), 6.0) * 0.45;

    // Variable speed & hesitation
    float y = -sin(t + sin(t + sin(t) * 0.5)) * 0.45;
    y -= (gv.x - x) * (gv.x - x);

    vec2 dropPos = (gv - vec2(x, y)) / aspect;
    float drop = S(0.052, 0.032, length(dropPos));

    // Tapering water trail left behind
    vec2 trailPos = (gv - vec2(x, t * 0.24)) / aspect;
    trailPos.y = (fract(trailPos.y * 8.0) - 0.5) / 8.0;
    float trail = S(0.032, 0.012, length(trailPos));
    float fogTrail = S(-0.05, 0.05, dropPos.y);
    fogTrail *= S(0.5, y, gv.y);
    trail *= fogTrail;
    fogTrail *= S(0.052, 0.038, abs(dropPos.x));

    // Merging micro-droplet above main drop
    vec2 mergePos = (gv - vec2(x * 0.8, y + 0.16)) / aspect;
    float mergeDrop = S(0.028, 0.014, length(mergePos)) * S(0.4, -0.2, y);

    vec2 offs = drop * dropPos + trail * trailPos + mergeDrop * mergePos * 0.65;
    return vec3(offs, fogTrail);
  }

  // Static condensation micro-droplets
  float staticDrops(vec2 uv, float t, float sizeScale) {
    uv *= (36.0 / max(0.5, sizeScale));
    vec2 id = floor(uv);
    uv = fract(uv) - 0.5;
    float n = hash21(id);
    vec2 p = vec2(fract(n * 17.3), fract(n * 43.1)) - 0.5;
    float d = length(uv - p * 0.65);
    float fade = fract(t * 0.08 + n);
    fade = S(0.0, 0.15, fade) * S(1.0, 0.35, fade);
    return S(0.28, 0.06, d) * fade;
  }

  // Computes mouse wipe factor (0 = untouched, 1 = freshly wiped clear)
  float computeWipeMask(vec2 aspectUv) {
    if (uMouseInteraction < 0.5) return 0.0;
    float mask = 0.0;
    for (int i = 0; i < 16; i++) {
      vec3 wp = uWipePoints[i];
      if (wp.z > 0.0) {
        float age = uTime - wp.z;
        if (age >= 0.0 && age < 8.5) {
          vec2 wpAspect = vec2(wp.x * (uResolution.x / max(1.0, uResolution.y)), wp.y);
          float d = length(aspectUv - wpAspect);
          float life = 1.0 - smoothstep(1.5, 8.5, age);
          float wipe = smoothstep(0.075, 0.018, d) * life;
          mask = max(mask, wipe);
        }
      }
    }
    return mask;
  }

  // Fast 9-tap Gaussian-style glass blur
  vec3 sampleBlurred(sampler2D tex, vec2 uv, float radius) {
    if (radius <= 0.0005) return texture2D(tex, uv).rgb;
    vec3 sum = vec3(0.0);
    vec2 px = vec2(radius);
    sum += texture2D(tex, uv + vec2(-px.x, -px.y)).rgb * 0.075;
    sum += texture2D(tex, uv + vec2(0.0, -px.y)).rgb   * 0.125;
    sum += texture2D(tex, uv + vec2(px.x, -px.y)).rgb  * 0.075;
    sum += texture2D(tex, uv + vec2(-px.x, 0.0)).rgb   * 0.125;
    sum += texture2D(tex, uv).rgb                      * 0.200;
    sum += texture2D(tex, uv + vec2(px.x, 0.0)).rgb    * 0.125;
    sum += texture2D(tex, uv + vec2(-px.x, px.y)).rgb  * 0.075;
    sum += texture2D(tex, uv + vec2(0.0, px.y)).rgb    * 0.125;
    sum += texture2D(tex, uv + vec2(px.x, px.y)).rgb   * 0.075;
    return sum;
  }

  void main() {
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 aspectUv = vec2(vUv.x * aspect, vUv.y);
    float t = uTime;

    // Tilt rain coordinates slightly with wind
    vec2 tiltedUv = aspectUv;
    tiltedUv.x -= (tiltedUv.y - 0.5) * uWindAngle * 0.32;

    float wipeMask = computeWipeMask(aspectUv);
    float rainAmount = clamp(uRainIntensity * (1.0 - wipeMask * 0.92), 0.0, 1.0);

    // Combine static micro-droplets + 2 sliding rivulet layers for 3D glass depth
    float statDrops = staticDrops(tiltedUv, t, uDropletSize) * S(0.05, 0.45, rainAmount);
    vec3 layer1 = rainDropLayer(tiltedUv * 1.05, t * 0.95, uDropletSize) * S(0.02, 0.35, rainAmount);
    vec3 layer2 = rainDropLayer(tiltedUv * 1.68 + vec2(1.7, 3.2), t * 1.18, uDropletSize * 0.82) * S(0.32, 0.85, rainAmount);

    float c = clamp(statDrops * 0.65 + layer1.z * 0.9 + layer2.z * 0.75, 0.0, 1.0);
    vec2 normal = (layer1.xy + layer2.xy * 0.85) * uRefractionStrength;

    // Background blur: crisp inside droplets & trails, gently frosted outside
    float glassBlur = uBlur * 0.011 * (1.0 - c * 0.95) * (1.0 - wipeMask * 0.9);
    vec2 refractedUv = clamp(vUv - normal * 0.82, vec2(0.002), vec2(0.998));

    // Chromatic dispersion on refracted droplet edges
    float disp = length(normal) * 0.075 * uRefractionStrength;
    vec3 col;
    if (disp > 0.0004) {
      float r = sampleBlurred(uSceneTex, clamp(refractedUv + vec2(disp, 0.0), 0.002, 0.998), glassBlur).r;
      float g = sampleBlurred(uSceneTex, refractedUv, glassBlur).g;
      float b = sampleBlurred(uSceneTex, clamp(refractedUv - vec2(disp, 0.0), 0.002, 0.998), glassBlur).b;
      col = vec3(r, g, b);
    } else {
      col = sampleBlurred(uSceneTex, refractedUv, glassBlur);
    }

    // Crisp 3D specular rim highlight on droplet domes
    float dropMag = length(normal);
    float rim = smoothstep(0.006, 0.045, dropMag);
    col += vec3(0.78, 0.9, 1.0) * rim * 0.48 * rainAmount;
    // Slight contrast boost inside refracted droplets
    col *= 1.0 + rim * 0.16 * rainAmount;

    // Brightness & saturation grading
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(luma), col, uSaturation);
    col *= uBrightness;

    // Gentle edge vignette
    float vig = 1.0 - 0.18 * dot(vUv - 0.5, vUv - 0.5);
    col *= vig;

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;
