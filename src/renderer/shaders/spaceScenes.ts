/**
 * GLSL for the space wallpapers. Included by sceneShader, so it can use the
 * shared uniforms and hash/noise/fbm helpers declared there.
 */
export const spaceScenesShader = /* glsl */ `
  // --- Shared space toolkit ---
  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec2 cell = i.xy + vec2(37.0, 17.0) * i.z + f.xy;
    vec2 v = textureLod(uNoiseTex, (cell + 0.5) / 256.0, 0.0).yx;
    return mix(v.x, v.y, f.z);
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise3(p);
      p = p * 2.07 + vec3(1.7, 9.2, 4.1);
      a *= 0.5;
    }
    return v;
  }

  float pixelSize() { return 1.4 / max(1.0, uResolution.y); }

  vec2 screenCentre() { return vec2(0.5 * uResolution.x / max(1.0, uResolution.y), 0.5); }

  mat2 rotate2d(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }

  // Soft highlight roll-off, so bright cores keep colour instead of clipping
  vec3 tone(vec3 c) { return 1.0 - exp(-c * 1.35); }

  // Each star dims and flares on its own rhythm
  float blink(float seed) {
    float phase = hash11(seed) * 6.2831;
    float speed = 1.2 + hash11(seed + 3.1) * 2.6;
    float wave = 0.5 + 0.5 * sin(uTime * speed + phase);
    return 0.18 + 1.12 * wave * wave;
  }

  vec3 starLayer(vec2 p, float density, float threshold, float size) {
    vec2 g = p * density;
    vec2 id = floor(g);
    float pick = hash21(id + density);
    if (pick < threshold) return vec3(0.0);
    vec2 offset = (hash22(id + density) - 0.5) * 0.6;
    float d = length(fract(g) - 0.5 - offset) / density;
    float bright = (pick - threshold) / (1.0 - threshold);
    float r = max(size * (0.5 + bright), pixelSize() * 0.6);
    float twinkle = blink(pick * 437.0);
    float t = hash21(id * 1.31 + 7.0);
    vec3 tint = mix(vec3(0.66, 0.78, 1.0), vec3(1.0, 0.84, 0.66), t);
    return tint * smoothstep(r, r * 0.15, d) * (0.35 + 0.75 * bright) * twinkle;
  }

  // Layered stars, a faint galactic dust band and a few bright flared stars
  vec3 deepSpace(vec2 p, vec3 sky, vec3 dustTint) {
    vec3 col = vec3(0.004, 0.006, 0.014) + sky * 0.1;
    float band = exp(-pow((p.y - 0.25 - p.x * 0.3) * 3.0, 2.0));
    float dust = fbm(p * 3.2 + 4.0);
    col += dustTint * band * dust * dust * 0.22;
    col += dustTint * pow(fbm(p * 1.4 - 2.0), 3.0) * 0.16;

    col += starLayer(p, 190.0, 0.93, 0.0009) * (0.5 + band);
    col += starLayer(p, 85.0, 0.93, 0.0017);
    col += starLayer(p, 34.0, 0.95, 0.0028);

    vec2 g = p * 5.0;
    vec2 id = floor(g);
    if (hash21(id + 31.0) > 0.86) {
      vec2 d = (fract(g) - 0.5 - (hash22(id) - 0.5) * 0.7) / 5.0;
      float core = exp(-length(d) * 620.0);
      float spike = exp(-abs(d.x) * 900.0) * exp(-abs(d.y) * 90.0) +
                    exp(-abs(d.y) * 900.0) * exp(-abs(d.x) * 90.0);
      col += vec3(0.82, 0.89, 1.0) * (core * 1.3 + spike * 0.45) * blink(dot(id, vec2(7.0, 13.0)));
    }
    return col;
  }

  // Point on the visible hemisphere of a unit sphere
  vec3 sphereNormal(vec2 q) { return vec3(q, sqrt(max(0.0, 1.0 - dot(q, q)))); }

  vec3 spin(vec3 n, float a) {
    return vec3(n.x * cos(a) + n.z * sin(a), n.y, -n.x * sin(a) + n.z * cos(a));
  }

  // Glow of an atmosphere just outside a planet, brightest on the lit side
  vec3 halo(vec2 delta, float radius, vec3 light, vec3 tint) {
    float out_ = length(delta) - radius;
    float lit = 0.25 + 0.75 * smoothstep(-0.5, 0.8, dot(normalize(delta + 1e-5), normalize(light.xy)));
    return tint * exp(-max(0.0, out_) / (radius * 0.07)) * step(0.0, out_) * lit * 0.6;
  }

  vec3 gasGiant(vec3 n, vec3 light, vec3 colA, vec3 colB, vec3 colC, float seed) {
    vec3 s = spin(n, uTime * 0.02);
    float warp = fbm3(s * 3.0 + seed);
    float lat = s.y + (warp - 0.5) * 0.2;
    float bands = 0.5 + 0.5 * sin(lat * 17.0 + sin(lat * 7.0 + seed) * 2.2);
    float fine = fbm3(vec3(s.x * 2.5, lat * 22.0, s.z * 2.5) + seed);
    vec3 base = mix(colA, colB, bands);
    base = mix(base, colC, smoothstep(0.42, 0.72, fine));
    base *= 0.82 + 0.36 * fbm3(s * 9.0 + warp * 2.0);
    float diff = smoothstep(-0.12, 0.85, dot(n, light));
    float limb = 0.55 + 0.45 * pow(n.z, 0.45);
    float rim = pow(1.0 - n.z, 2.5) * smoothstep(-0.2, 0.6, dot(n, light));
    return base * (0.025 + 1.08 * diff) * limb + colB * rim * 0.55;
  }

  vec3 rockyBody(vec3 n, vec3 light, vec3 colA, vec3 colB, float seed) {
    vec3 s = spin(n, uTime * 0.015);
    float land = fbm3(s * 3.2 + seed);
    float grain = fbm3(s * 14.0 + seed);
    float relief = fbm3((s + light * 0.035) * 8.0 + seed) - fbm3(s * 8.0 + seed);
    vec3 base = mix(colA, colB, smoothstep(0.35, 0.68, land)) * (0.65 + 0.7 * grain);
    float diff = smoothstep(-0.08, 0.9, dot(n, light) - relief * 1.6);
    return base * (0.02 + 1.1 * diff) * (0.6 + 0.4 * pow(n.z, 0.35));
  }

  // Ring system seen at an angle; q is the pixel offset from the planet centre
  vec3 ringedPlanet(vec3 col, vec2 q, float radius, vec3 light, float tilt,
                    vec3 colA, vec3 colB, vec3 colC, vec3 ringTint) {
    vec2 r = rotate2d(-tilt) * q;
    float rr = length(vec2(r.x, r.y * 3.3)) / radius;
    float ringMask = smoothstep(1.24, 1.3, rr) * smoothstep(2.35, 2.24, rr);
    float grooves = 0.35 + 0.65 * noise(vec2(rr * 34.0, 3.0));
    grooves *= 0.55 + 0.45 * noise(vec2(rr * 120.0, 9.0));
    float gap = 1.0 - smoothstep(0.035, 0.012, abs(rr - 1.92));
    float alpha = ringMask * gap * clamp(grooves * 1.7, 0.0, 0.95);
    vec3 ringCol = mix(ringTint, ringTint.bgr * 0.4 + ringTint * 0.6, noise(vec2(rr * 9.0, 1.0)));
    float behind = step(0.0, r.y);
    float shadow = smoothstep(radius * 0.9, radius * 1.15, length(q + light.xy * radius * 0.9));
    ringCol *= (0.35 + 0.85 * shadow * behind + 0.85 * (1.0 - behind));

    col += halo(q, radius, light, colB);
    col = mix(col, ringCol, alpha * behind);
    float disc = smoothstep(radius + pixelSize(), radius - pixelSize(), length(q));
    if (disc > 0.0) {
      vec3 planet = gasGiant(sphereNormal(q / radius), light, colA, colB, colC, 4.0);
      float ringShadow = exp(-pow((r.y - 0.17 * radius + r.x * r.x * 0.12 / radius) / (radius * 0.07), 2.0));
      planet *= 1.0 - 0.55 * ringShadow;
      col = mix(col, planet, disc);
    }
    return mix(col, ringCol, alpha * (1.0 - behind));
  }

  // Height of a world's curved edge at this point of the screen
  float limbHeight(vec2 p, float top) {
    float dx = p.x - screenCentre().x;
    return top - 2.4 + sqrt(max(0.0, 5.76 - dx * dx));
  }

  // The top of a planet seen from orbit: clouds, atmosphere and optional city lights
  vec3 planetLimb(vec3 col, vec2 p, float top, vec3 sea, vec3 cloudTint, vec3 air, float day, float cities) {
    float edge = limbHeight(p, top);
    float depth = edge - p.y;
    float above = max(0.0, -depth);
    col += air * (exp(-above * 75.0) * 0.75 + exp(-above * 16.0) * 0.22) * step(depth, 0.0);
    float m = smoothstep(-pixelSize(), pixelSize(), depth);
    if (m <= 0.0) return col;

    // Project onto the sphere so detail foreshortens towards the edge
    vec3 n = vec3((p.x - screenCentre().x) / 2.4, (p.y - top + 2.4) / 2.4, 0.0);
    n.z = sqrt(max(0.0, 1.0 - dot(n.xy, n.xy)));
    vec3 w = spin(n.xzy, uTime * 0.004) * 9.0;
    float warp = fbm3(w * 1.3);
    float cloud = smoothstep(0.44, 0.76, fbm3(w * 2.2 + warp * 2.4));
    float land = smoothstep(0.5, 0.57, fbm3(w * 0.9 + 4.0));
    vec3 ground = mix(sea, sea * 0.45 + vec3(0.02, 0.03, 0.015), land) * (0.8 + 0.4 * fbm3(w * 6.0));
    vec3 surface = mix(ground, cloudTint, cloud * 0.75) * (0.12 + day * exp(-depth * 2.2));
    float towns = smoothstep(0.56, 0.72, fbm3(w * 3.0 + 9.0)) * smoothstep(0.62, 0.86, noise3(w * 42.0));
    surface += vec3(1.0, 0.68, 0.3) * towns * land * (1.0 - cloud) * cities * 2.2;
    surface += air * (exp(-depth * 55.0) * 0.9 + exp(-depth * 11.0) * 0.25);
    return mix(col, surface, m);
  }

  // --- Scene 10: Aurora Borealis ---
  vec3 renderAurora(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.08, 0.2, 0.35));
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float x = aspectUv.x + fi * 1.7;
      float wave = fbm(vec2(x * 1.3 + uTime * 0.025, fi * 3.0));
      float hem = limbHeight(aspectUv, 0.3) + 0.05 + fi * 0.13 + (wave - 0.5) * 0.22 + 0.04 * sin(x * 3.0 + uTime * 0.12);
      float h = uv.y - hem;
      float fold = x + wave * 0.5;
      float rays = 0.45 + 0.75 * fbm(vec2(fold * 26.0, uTime * 0.12 + fi));
      rays *= 0.5 + 0.8 * noise(vec2(fold * 90.0 - uTime * 0.3, 2.0));
      float patches = smoothstep(0.28, 0.66, fbm(vec2(fold * 1.8 - uTime * 0.03, 5.0 + fi)));
      float curtain = smoothstep(-0.08, 0.09, h) * exp(-max(0.0, h) * (4.6 - fi * 0.6));
      vec3 hue = mix(vec3(0.12, 1.0, 0.55), vec3(0.1, 0.75, 0.85), smoothstep(0.0, 0.14, h));
      hue = mix(hue, vec3(0.6, 0.22, 0.9), smoothstep(0.1, 0.32, h));
      col += hue * curtain * rays * patches * (1.55 - fi * 0.3);
      col += vec3(0.5, 1.0, 0.75) * exp(-abs(h - 0.05) * 22.0) * patches * rays * 0.16;
    }
    col = tone(col * 1.1);
    return planetLimb(col, aspectUv, 0.3, vec3(0.012, 0.05, 0.12), vec3(0.16, 0.3, 0.36),
                      vec3(0.12, 0.75, 0.7), 0.35, 1.0);
  }

  // --- Scene 13: Cosmic Nebula ---
  vec3 renderCosmicNebula(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec2 p = aspectUv * 2.1;
    float t = uTime * 0.012;
    vec2 q = vec2(fbm(p + t), fbm(p + vec2(5.2, 1.3) - t));
    vec2 r = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2)), fbm(p + 3.0 * q + vec2(8.3, 2.8)));
    float density = fbm(p + 2.6 * r);
    float lanes = fbm(p * 2.3 + 2.0 * r + 11.0);

    vec3 col = deepSpace(aspectUv, sky, vec3(0.2, 0.1, 0.35));
    float cloud = smoothstep(0.24, 0.68, density);
    vec3 gas = mix(vec3(0.1, 0.03, 0.28), vec3(0.03, 0.3, 0.55), smoothstep(0.35, 0.65, q.x));
    gas = mix(gas, vec3(0.85, 0.2, 0.55), smoothstep(0.42, 0.72, r.y));
    gas = mix(gas, vec3(1.0, 0.66, 0.42), smoothstep(0.6, 0.82, r.x) * cloud);
    float filament = pow(1.0 - abs(fbm(p * 3.0 + 3.0 * r) * 2.0 - 1.0), 7.0);
    col = mix(col, gas * (0.6 + 1.7 * cloud), cloud * 0.95);
    col += gas * filament * cloud * 0.9;
    col *= 1.0 - smoothstep(0.52, 0.74, lanes) * 0.7;
    col += starLayer(aspectUv, 22.0, 0.93, 0.0035) * 1.2;
    return tone(col);
  }

  // --- Scene 17: Ringed Planet Horizon ---
  vec3 renderRingedPlanet(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.28, 0.2, 0.14));
    vec3 light = normalize(vec3(0.75, 0.35, 0.45));
    col = ringedPlanet(col, aspectUv - screenCentre() - vec2(-0.04, 0.1), 0.23, light, 0.36,
                       vec3(0.55, 0.36, 0.22), vec3(0.95, 0.8, 0.55), vec3(0.98, 0.93, 0.8),
                       vec3(0.85, 0.72, 0.52));
    vec2 c = aspectUv - screenCentre();
    vec2 m1 = c - vec2(-0.5, -0.24);
    vec2 m2 = c - vec2(0.55, 0.3);
    float a = smoothstep(0.055 + pixelSize(), 0.055 - pixelSize(), length(m1));
    if (a > 0.0) col = mix(col, rockyBody(sphereNormal(m1 / 0.055), light, vec3(0.3, 0.25, 0.2),
                                          vec3(0.75, 0.66, 0.54), 12.0), a);
    float b = smoothstep(0.022 + pixelSize(), 0.022 - pixelSize(), length(m2));
    if (b > 0.0) col = mix(col, rockyBody(sphereNormal(m2 / 0.022), light, vec3(0.3, 0.3, 0.33),
                                          vec3(0.7, 0.7, 0.74), 19.0), b);
    return col;
  }

  // --- Scene 18: Solar Eclipse Corona ---
  vec3 renderSolarEclipse(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.12, 0.12, 0.2));
    vec2 d = aspectUv - screenCentre() - vec2(0.0, 0.03);
    float dist = length(d);
    float radius = 0.165;
    float out_ = max(0.0, dist - radius);
    vec2 dir = d / max(dist, 1e-4);

    // Sampling noise on the direction avoids a seam where the angle wraps
    float wide = fbm(dir * 2.6 + vec2(uTime * 0.02, 0.0));
    float fine = fbm(dir * 11.0 + out_ * 2.5 - uTime * 0.03);
    float streamers = pow(wide, 2.0) * 2.4 + pow(fine, 3.0) * 2.2;
    float inner = exp(-out_ * 34.0);
    float outer = exp(-out_ * (11.0 - streamers * 5.0)) * streamers;
    col += vec3(1.0, 0.93, 0.82) * inner * 1.1;
    col += mix(vec3(1.0, 0.62, 0.32), vec3(0.55, 0.68, 1.0), smoothstep(0.02, 0.28, out_)) * outer * 0.55;
    col += vec3(0.35, 0.48, 0.8) * exp(-out_ * 4.0) * 0.16;

    // Prominences on the rim
    float flame = smoothstep(0.58, 0.75, fbm(dir * 7.0 + 3.0));
    col += vec3(1.0, 0.22, 0.28) * flame * exp(-abs(dist - radius - 0.008) * 120.0) * 1.3;

    // Diamond ring
    vec2 jewel = d - vec2(0.707) * radius;
    col += vec3(1.0, 0.96, 0.88) * (exp(-length(jewel) * 42.0) * 1.6 +
           exp(-abs(jewel.y) * 500.0) * exp(-abs(jewel.x) * 14.0) * 0.55);

    vec3 lit = tone(col);
    float disc = smoothstep(radius + pixelSize(), radius - pixelSize(), dist);
    vec3 moon = vec3(0.006, 0.008, 0.016) + vec3(0.02, 0.022, 0.035) *
                fbm(d * 26.0) * smoothstep(radius, 0.0, dist);
    return mix(lit, moon, disc);
  }

  // --- Scene 19: Deep Space Spiral Galaxy ---
  vec3 renderSpiralGalaxy(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.1, 0.14, 0.3));
    vec2 d = rotate2d(0.35) * (aspectUv - screenCentre() - vec2(0.0, 0.02));
    d.y *= 1.75;
    float r = length(d);
    vec2 s = rotate2d(uTime * 0.025 - log(r + 0.02) * 2.7) * d;
    float ang = atan(s.y, s.x);
    float clumps = fbm(s * 11.0);
    float fine = fbm(s * 34.0);
    float arms = pow(0.5 + 0.5 * cos(ang * 2.0 + (clumps - 0.5) * 2.6), 2.2);
    float disc = exp(-r * 3.4) * smoothstep(0.82, 0.25, r);

    col += vec3(0.3, 0.5, 0.95) * disc * arms * (0.35 + 1.9 * clumps * clumps) * 1.25;
    col += vec3(0.45, 0.36, 0.62) * disc * 0.3 * (0.4 + fine);
    float nebulae = smoothstep(0.66, 0.8, fbm(s * 17.0 + 6.0)) * arms * disc;
    col += vec3(1.0, 0.3, 0.55) * nebulae * 2.4;
    float lanes = smoothstep(0.42, 0.72, fbm(s * 15.0 + 2.0)) *
                  pow(0.5 + 0.5 * cos(ang * 2.0 - 1.0 + (clumps - 0.5) * 2.0), 3.0);
    col *= 1.0 - lanes * smoothstep(0.6, 0.08, r) * 0.7;
    col += vec3(1.0, 0.82, 0.55) * exp(-r * 13.0) * 1.3;
    col += vec3(1.0, 0.95, 0.85) * exp(-r * 45.0) * 1.2;
    col += starLayer(s, 120.0, 0.9, 0.0016) * disc * (1.0 + arms * 3.0);
    return tone(col);
  }

  // --- Scene 20: Binary Suns Exoplanet ---
  vec3 sunDisc(vec3 col, vec2 q, float radius, vec3 hot, vec3 edge) {
    float dist = length(q);
    float out_ = max(0.0, dist - radius);
    float flare = 0.7 + 0.6 * fbm(q / max(dist, 1e-4) * 6.0 + uTime * 0.05);
    col += edge * (exp(-out_ * 38.0) * 0.9 * flare + exp(-out_ * 7.0) * 0.3);
    float disc = smoothstep(radius + pixelSize(), radius - pixelSize(), dist);
    if (disc > 0.0) {
      vec3 n = sphereNormal(q / radius);
      float cells = fbm3(spin(n, uTime * 0.03) * 11.0);
      vec3 surface = mix(edge, hot, pow(n.z, 0.6)) * (0.72 + 0.62 * cells);
      col = mix(col, surface * 1.5, disc);
    }
    return col;
  }

  vec3 renderBinarySuns(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.22, 0.12, 0.1));
    vec2 c = screenCentre();
    col = sunDisc(col, aspectUv - c - vec2(-0.17, -0.02), 0.095, vec3(1.0, 0.9, 0.55), vec3(1.0, 0.4, 0.08));
    col = sunDisc(col, aspectUv - c - vec2(0.19, 0.12), 0.046, vec3(0.92, 0.97, 1.0), vec3(0.2, 0.55, 1.0));
    col = tone(col * 0.95);
    return planetLimb(col, aspectUv, 0.24, vec3(0.2, 0.07, 0.04), vec3(0.75, 0.42, 0.28),
                      vec3(1.0, 0.45, 0.16), 0.55, 0.0);
  }

  // --- Scene 21: Frozen Moon Horizon ---
  vec3 renderIceMoon(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.08, 0.22, 0.32));
    vec3 light = normalize(vec3(0.8, 0.3, 0.42));
    vec2 q = aspectUv - screenCentre() - vec2(0.06, 0.08);
    float radius = 0.29;
    col += halo(q, radius, light, vec3(0.25, 0.8, 1.0));
    float disc = smoothstep(radius + pixelSize(), radius - pixelSize(), length(q));
    if (disc > 0.0) {
      vec3 planet = gasGiant(sphereNormal(q / radius), light, vec3(0.03, 0.22, 0.42),
                             vec3(0.2, 0.68, 0.86), vec3(0.8, 0.96, 1.0), 11.0);
      col = mix(col, planet, disc);
    }
    vec2 mq = aspectUv - screenCentre() - vec2(-0.42, 0.24);
    float moon = smoothstep(0.04 + pixelSize(), 0.04 - pixelSize(), length(mq));
    if (moon > 0.0) {
      col = mix(col, rockyBody(sphereNormal(mq / 0.04), light, vec3(0.3, 0.33, 0.38),
                               vec3(0.66, 0.7, 0.76), 3.0), moon);
    }
    return planetLimb(col, aspectUv, 0.16, vec3(0.12, 0.24, 0.34), vec3(0.7, 0.85, 0.95),
                      vec3(0.3, 0.75, 1.0), 0.4, 0.0);
  }

  // --- Scene 22: Andromeda Galaxy Core ---
  vec3 renderAndromedaCore(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.14, 0.09, 0.24));
    vec2 d = rotate2d(0.45) * (aspectUv - screenCentre() - vec2(0.0, 0.02));
    vec2 p = vec2(d.x, d.y * 2.9);
    float r = length(p);
    vec2 s = rotate2d(uTime * 0.012 - log(r + 0.03) * 3.4) * p;
    float clumps = fbm(s * 9.0);
    float arms = 0.45 + 0.55 * pow(0.5 + 0.5 * cos(atan(s.y, s.x) * 2.0 + clumps * 2.0), 2.0);
    float disc = exp(-r * 2.7);

    col += mix(vec3(0.95, 0.68, 0.48), vec3(0.38, 0.4, 0.9), smoothstep(0.08, 0.5, r)) *
           disc * arms * (0.45 + 1.1 * clumps);
    col += vec3(1.0, 0.35, 0.6) * smoothstep(0.66, 0.8, fbm(s * 15.0 + 4.0)) * disc * 1.1;
    float ringDust = pow(0.5 + 0.5 * sin(r * 34.0 + fbm(s * 6.0) * 5.0), 4.0);
    float lanes = ringDust * smoothstep(0.08, 0.2, r) * smoothstep(0.75, 0.3, r) *
                  smoothstep(0.3, 0.6, fbm(s * 13.0));
    col *= 1.0 - lanes * (d.y < 0.0 ? 0.85 : 0.45);
    col += vec3(1.0, 0.84, 0.58) * exp(-length(vec2(d.x, d.y * 1.7)) * 10.0) * 1.15;
    col += vec3(1.0, 0.97, 0.9) * exp(-length(d) * 40.0);
    col += starLayer(s, 110.0, 0.9, 0.0015) * disc * 3.0;

    vec2 companion = d - vec2(0.2, 0.17);
    col += vec3(0.9, 0.78, 0.68) * exp(-length(companion * vec2(1.0, 1.5)) * 38.0) * 0.8;
    return tone(col);
  }

  // --- Scene 23: Black Hole Accretion ---
  vec3 diskLight(vec2 p, float inner, float outer) {
    float r = length(p);
    float band = smoothstep(inner, inner * 1.12, r) * smoothstep(outer, inner * 1.3, r);
    if (band <= 0.0) return vec3(0.0);
    vec2 s = rotate2d(uTime * 0.35 * inner / max(r, 0.01) + r * 9.0) * p;
    float streaks = 0.35 + 1.3 * pow(fbm(vec2(r * 75.0, fbm(s * 7.0) * 3.0)), 1.6);
    float heat = smoothstep(outer, inner, r);
    vec3 hue = mix(vec3(0.75, 0.2, 0.04), vec3(1.0, 0.66, 0.24), heat);
    hue = mix(hue, vec3(1.0, 0.95, 0.82), pow(heat, 4.0));
    // The side rotating towards the viewer is brighter
    float beaming = 1.0 - 0.55 * p.x / max(r, 0.01);
    return hue * band * streaks * beaming * (0.35 + 1.5 * heat);
  }

  vec3 renderBlackHole(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec2 d = aspectUv - screenCentre() - vec2(0.0, 0.02);
    float dist = length(d);
    float hole = 0.12;

    // Stars bend around the event horizon
    vec2 bent = aspectUv - d / max(dist * dist, 0.004) * hole * hole * 0.9;
    vec3 col = deepSpace(bent, sky, vec3(0.2, 0.12, 0.1));
    d = rotate2d(0.07) * d;

    // Far side of the disk, lifted over and under the hole by gravity
    float ringR = dist / hole;
    float lift = smoothstep(1.04, 1.16, ringR) * smoothstep(2.3, 1.2, ringR);
    float side = d.y > 0.0 ? 1.0 : 0.38;
    vec2 wrap = normalize(d + 1e-5) * (hole * 1.45 + (dist - hole * 1.1) * 2.2);
    col += diskLight(wrap, hole * 1.4, hole * 3.6) * lift * side * 0.9;

    col *= smoothstep(hole - pixelSize(), hole + pixelSize(), dist);
    col += vec3(1.0, 0.86, 0.6) * exp(-abs(dist - hole * 1.045) * 260.0) * 1.1;
    col += vec3(1.0, 0.55, 0.18) * exp(-abs(dist - hole * 1.1) * 30.0) * 0.28 * step(hole, dist);

    // Near side of the disk passes in front of the hole
    vec2 flat_ = vec2(d.x, d.y * 4.6);
    vec3 front = diskLight(flat_, hole * 1.25, hole * 4.6);
    float nearSide = step(d.y, 0.0);
    col += front * max(nearSide, smoothstep(hole - pixelSize(), hole + pixelSize(), dist));
    col += vec3(1.0, 0.5, 0.15) * exp(-abs(d.y) * 38.0) * exp(-abs(d.x) * 4.5) * 0.12;
    return tone(col);
  }

  // --- Scene 25: Crimson Lunar Eclipse ---
  vec3 renderBloodMoon(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.3, 0.07, 0.1));
    vec2 q = aspectUv - screenCentre() - vec2(0.0, 0.02);
    float radius = 0.23;
    float out_ = max(0.0, length(q) - radius);
    col += vec3(0.7, 0.11, 0.1) * (exp(-out_ * 22.0) * 0.35 + exp(-out_ * 5.5) * 0.2) * step(radius, length(q));

    float disc = smoothstep(radius + pixelSize(), radius - pixelSize(), length(q));
    if (disc > 0.0) {
      vec3 n = sphereNormal(q / radius);
      float maria = smoothstep(0.42, 0.62, fbm3(n * 2.3 + 6.0));
      float grain = fbm3(n * 17.0);
      vec3 surface = mix(vec3(0.86, 0.34, 0.17), vec3(0.34, 0.07, 0.06), maria) * (0.6 + 0.8 * grain);

      // Craters: raised bright rim, darker floor
      for (int i = 0; i < 2; i++) {
        float scale = 9.0 + float(i) * 13.0;
        vec2 g = n.xy / (0.35 + 0.65 * n.z) * scale * 0.7;
        vec2 id = floor(g);
        vec2 cq = fract(g) - 0.5 - (hash22(id + float(i) * 9.0) - 0.5) * 0.4;
        float size = 0.1 + 0.2 * hash21(id + 4.0);
        float cd = length(cq) / size;
        float present = step(0.55, hash21(id * 1.7 + float(i)));
        float rimLight = exp(-pow((cd - 1.0) * 4.0, 2.0));
        float facing = dot(normalize(cq + 1e-5), normalize(vec2(0.6, 0.7)));
        surface *= 1.0 + present * (rimLight * facing * 0.55 - smoothstep(1.0, 0.4, cd) * 0.16);
      }
      float shade = 0.3 + 0.85 * smoothstep(-0.55, 0.95, dot(n, normalize(vec3(-0.45, -0.4, 0.75))));
      surface *= shade * (0.45 + 0.55 * pow(n.z, 0.5));
      surface += vec3(1.0, 0.55, 0.3) * pow(1.0 - n.z, 3.0) *
                 smoothstep(-0.2, 0.9, dot(n.xy, vec2(-0.7, -0.6))) * 0.7;
      col = mix(col, surface, disc);
    }
    return col;
  }

  // --- Scene 26: Relativistic Quasar Jet ---
  vec3 renderQuasarJet(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.14, 0.1, 0.3));
    vec2 d = aspectUv - screenCentre();
    vec2 rd = rotate2d(0.55) * d;
    float along = abs(rd.x);
    float wobble = (fbm(vec2(rd.x * 5.0 - sign(rd.x) * uTime * 0.5, 1.0)) - 0.5) * 0.07 * along;
    float across = rd.y - wobble;
    float width = 0.008 + along * 0.075;
    float knots = 0.55 + 0.9 * pow(fbm(vec2(along * 17.0 - uTime * 0.9, across / width * 1.4)), 1.7);
    float fade = exp(-along * 1.25);
    col += vec3(0.16, 0.5, 1.0) * exp(-pow(across / width, 2.0)) * knots * fade * 0.9;
    col += vec3(0.75, 0.92, 1.0) * exp(-pow(across / (width * 0.28), 2.0)) * knots * fade * 0.85;
    col += vec3(0.2, 0.3, 0.9) * exp(-abs(across) / (width * 3.0)) * fade * 0.14;

    // Swirling accretion disk, seen nearly edge on
    vec2 p = vec2(rd.y, rd.x * 3.4);
    float r = length(p);
    vec2 s = rotate2d(uTime * 0.2 - log(r + 0.02) * 3.0) * p;
    float swirl = 0.3 + 1.4 * pow(fbm(s * 16.0), 1.8);
    col += mix(vec3(1.0, 0.7, 0.85), vec3(0.5, 0.18, 0.85), smoothstep(0.02, 0.24, r)) *
           exp(-r * 9.0) * swirl * 1.7;
    col += vec3(0.62, 0.3, 1.0) * exp(-length(d) * 7.0) * 0.45;
    col += vec3(1.0, 0.95, 0.92) * exp(-length(d) * 36.0) * 2.2;
    col += vec3(0.8, 0.85, 1.0) * exp(-abs(d.y) * 420.0) * exp(-abs(d.x) * 7.0) * 0.4;
    return tone(col);
  }

  // --- Scene 27: Moonrise Over Ringed World ---
  vec3 renderExoplanetRingMoon(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.1, 0.16, 0.32));
    vec3 light = normalize(vec3(0.72, 0.38, 0.45));
    vec2 c = screenCentre();
    col = ringedPlanet(col, aspectUv - c - vec2(0.15, 0.08), 0.2, light, 0.4,
                       vec3(0.05, 0.14, 0.4), vec3(0.24, 0.55, 0.92), vec3(0.66, 0.84, 1.0),
                       vec3(0.5, 0.72, 0.95));
    vec2 mq = aspectUv - c - vec2(-0.34, -0.08);
    float radius = 0.125;
    float disc = smoothstep(radius + pixelSize(), radius - pixelSize(), length(mq));
    if (disc > 0.0) {
      col = mix(col, rockyBody(sphereNormal(mq / radius), light, vec3(0.42, 0.34, 0.27),
                               vec3(0.92, 0.82, 0.66), 7.0), disc);
    }
    return col;
  }

  // --- Scene 28: Supernova Remnant ---
  vec3 renderSupernovaRemnant(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.16, 0.1, 0.24));
    vec2 d = aspectUv - screenCentre() - vec2(0.0, 0.02);
    float r = length(d);
    vec2 dir = d / max(r, 1e-4);
    vec2 warp = vec2(fbm(d * 5.0 + uTime * 0.02), fbm(d * 5.0 + 7.0 - uTime * 0.02)) - 0.5;
    float wr = length(d + warp * 0.17);
    float strands = pow(1.0 - abs(fbm(d * 11.0 + warp * 5.0) * 2.0 - 1.0), 5.0);
    float knots = pow(1.0 - abs(fbm(d * 24.0 + warp * 8.0) * 2.0 - 1.0), 6.0);
    float shell = exp(-pow((wr - 0.29) * 13.0, 2.0));
    float inner = exp(-pow((wr - 0.18) * 11.0, 2.0));
    float cloud = smoothstep(0.36, 0.1, wr) * fbm(d * 8.0 + warp * 3.0);

    col += vec3(0.95, 0.22, 0.45) * shell * (0.12 + 1.5 * strands + 0.9 * knots);
    col += vec3(1.0, 0.62, 0.25) * exp(-pow((wr - 0.33) * 22.0, 2.0)) * strands * 1.1;
    col += vec3(0.1, 0.72, 0.85) * inner * (0.15 + 1.3 * knots + 0.6 * strands);
    col += vec3(0.28, 0.2, 0.7) * cloud * 0.75;
    float jets = pow(fbm(dir * 9.0 + 2.0), 4.0);
    col += vec3(0.85, 0.5, 0.75) * jets * smoothstep(0.55, 0.28, r) * smoothstep(0.24, 0.32, r) * 1.6;
    col += vec3(1.0, 0.9, 0.7) * exp(-r * 30.0) * 1.6;
    col += vec3(0.85, 0.9, 1.0) * (exp(-abs(d.y) * 500.0) * exp(-abs(d.x) * 18.0) +
           exp(-abs(d.x) * 500.0) * exp(-abs(d.y) * 18.0)) * 0.5;
    return tone(col);
  }

  // --- Scene 29: Planetary Alignment ---
  vec3 renderPlanetaryAlignment(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.1, 0.14, 0.3));
    vec2 q = aspectUv - screenCentre() - vec2(0.0, 0.03);
    vec3 light = normalize(vec3(0.78, 0.25, 0.42));
    float line = q.y - q.x * 0.22;
    col += vec3(0.3, 0.52, 1.0) * (exp(-abs(line) * 420.0) * 0.4 + exp(-abs(line) * 45.0) * 0.09);

    // The sun lighting them, just off screen
    vec2 sunQ = q - vec2(0.98, 0.3);
    col += vec3(1.0, 0.72, 0.4) * exp(-length(sunQ) * 4.2) * 0.55;

    vec2 p1 = q - vec2(-0.43, -0.095);
    vec2 p3 = q - vec2(0.44, 0.097);
    col += halo(p1, 0.068, light, vec3(1.0, 0.5, 0.3));
    col += halo(q, 0.135, light, vec3(0.35, 0.68, 1.0));
    float m1 = smoothstep(0.068 + pixelSize(), 0.068 - pixelSize(), length(p1));
    if (m1 > 0.0) {
      col = mix(col, rockyBody(sphereNormal(p1 / 0.068), light, vec3(0.35, 0.13, 0.08),
                               vec3(0.95, 0.5, 0.28), 2.0), m1);
    }
    float m2 = smoothstep(0.135 + pixelSize(), 0.135 - pixelSize(), length(q));
    if (m2 > 0.0) {
      col = mix(col, gasGiant(sphereNormal(q / 0.135), light, vec3(0.05, 0.2, 0.46),
                              vec3(0.3, 0.64, 0.94), vec3(0.85, 0.94, 1.0), 8.0), m2);
    }
    col = ringedPlanet(col, p3, 0.05, light, 0.3, vec3(0.5, 0.38, 0.22), vec3(0.92, 0.8, 0.55),
                       vec3(1.0, 0.94, 0.8), vec3(0.75, 0.66, 0.5));
    return col;
  }

  // --- Scene 30: Spinning Pulsar Beacon ---
  vec3 renderPulsar(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.08, 0.14, 0.3));
    vec2 d = aspectUv - screenCentre() - vec2(0.0, 0.02);
    float r = length(d);
    float tilt = 0.75 + 0.25 * sin(uTime * 0.6);
    vec2 b = rotate2d(tilt) * d;

    // Lighthouse beams
    float along = abs(b.y);
    float width = 0.006 + along * 0.11;
    float smoke = 0.55 + 0.9 * fbm(vec2(b.x / width * 1.6, along * 9.0 - uTime * 1.4));
    col += vec3(0.16, 0.75, 1.0) * exp(-pow(b.x / width, 2.0)) * exp(-along * 1.7) * smoke * 0.85;
    col += vec3(0.82, 0.96, 1.0) * exp(-pow(b.x / (width * 0.22), 2.0)) * exp(-along * 2.6) * 0.8;

    // Magnetic field lines follow r = L sin^2(theta)
    float sinSq = (b.x * b.x) / max(r * r, 1e-5);
    float shellSize = r / max(sinSq, 0.015);
    float fade = smoothstep(0.02, 0.05, r);
    for (int i = 0; i < 4; i++) {
      float L = 0.11 + float(i) * 0.075;
      float gapPx = abs(shellSize - L) * sinSq;
      float flow = 0.6 + 0.4 * sin(atan(b.y, b.x) * 14.0 - uTime * 2.0 + float(i) * 2.0);
      col += vec3(0.42, 0.45, 1.0) * exp(-gapPx * 520.0) * fade * flow * (0.75 - float(i) * 0.14);
    }

    float ripple = pow(0.5 + 0.5 * sin(r * 70.0 - uTime * 4.0), 6.0);
    col += vec3(0.4, 0.3, 0.9) * ripple * exp(-r * 6.0) * 0.18;
    col += vec3(0.55, 0.35, 1.0) * exp(-r * 8.0) * 0.55;
    col += vec3(0.9, 0.97, 1.0) * exp(-r * 42.0) * 2.4;
    return tone(col);
  }

  // --- Scene 31: Great Comet ---
  vec3 renderComet(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.08, 0.14, 0.3));
    vec2 q = rotate2d(-0.48) * (aspectUv - screenCentre() - vec2(-0.26, -0.11));
    float along = max(q.x, 0.0);
    float tailOn = smoothstep(-0.02, 0.03, q.x) * exp(-along * 1.5);
    float width = 0.012 + along * 0.16;
    float wisps = 0.35 + 1.3 * fbm(vec2(along * 5.0 - uTime * 0.5, q.y / width * 2.2));
    col += vec3(0.95, 0.82, 0.62) * exp(-pow((q.y + along * along * 0.16) / width, 2.0)) * wisps * tailOn * 0.6;
    float ion = fbm(vec2(along * 9.0 - uTime * 1.3, q.y / (0.006 + along * 0.02)));
    col += vec3(0.25, 0.6, 1.0) * exp(-pow((q.y - along * 0.09) / (0.006 + along * 0.028), 2.0)) *
           (0.3 + 1.4 * ion) * tailOn * 0.85;
    col += vec3(0.4, 0.95, 0.85) * exp(-length(q) * 22.0) * 0.8;
    col += vec3(1.0, 0.98, 0.92) * exp(-length(q) * 80.0) * 2.2;
    col = planetLimb(tone(col), aspectUv, 0.18, vec3(0.01, 0.04, 0.11), vec3(0.14, 0.22, 0.36),
                     vec3(0.2, 0.5, 1.0), 0.35, 1.0);
    return col;
  }

  // --- Scene 32: Earthrise ---
  vec3 renderEarthrise(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.1, 0.12, 0.22));
    vec3 light = normalize(vec3(-0.7, 0.45, 0.5));
    vec2 q = aspectUv - screenCentre() - vec2(0.12, 0.1);
    float radius = 0.2;
    col += halo(q, radius, light, vec3(0.3, 0.6, 1.0)) * 1.4;
    float disc = smoothstep(radius + pixelSize(), radius - pixelSize(), length(q));
    if (disc > 0.0) {
      vec3 n = sphereNormal(q / radius);
      vec3 s = spin(n, uTime * 0.03);
      float land = smoothstep(0.5, 0.56, fbm3(s * 2.6 + 3.0));
      vec3 ground = mix(vec3(0.09, 0.3, 0.1), vec3(0.55, 0.42, 0.22), smoothstep(0.4, 0.66, fbm3(s * 6.0)));
      vec3 surface = mix(vec3(0.02, 0.13, 0.42), ground, land);
      surface = mix(surface, vec3(0.9, 0.95, 1.0), smoothstep(0.72, 0.86, abs(s.y)));
      float cloud = smoothstep(0.48, 0.72, fbm3(s * 4.0 + fbm3(s * 7.0) * 1.6));
      surface = mix(surface, vec3(0.96, 0.98, 1.0), cloud * 0.9);
      float diff = smoothstep(-0.12, 0.8, dot(n, light));
      surface *= 0.02 + 1.1 * diff;
      surface += vec3(0.25, 0.55, 1.0) * pow(1.0 - n.z, 2.2) * (0.2 + diff);
      col = mix(col, surface, disc);
    }
    // Grey lunar ground, curving away
    float horizon = 0.3 - pow((uv.x - 0.45) * 0.55, 2.0) + (fbm(vec2(aspectUv.x * 7.0, 1.0)) - 0.5) * 0.045;
    float m = smoothstep(horizon + pixelSize(), horizon - pixelSize(), uv.y);
    if (m > 0.0) {
      float depth = horizon - uv.y;
      vec2 gp = vec2((aspectUv.x - screenCentre().x) / (depth + 0.12), 1.0 / (depth + 0.09)) * 2.4;
      vec2 cell = floor(gp);
      vec2 cq = fract(gp) - 0.5 - (hash22(cell) - 0.5) * 0.4;
      float cd = length(cq) / (0.12 + 0.22 * hash21(cell + 2.0));
      float crater = step(0.5, hash21(cell * 1.9)) *
                     (exp(-pow((cd - 1.0) * 3.5, 2.0)) * dot(normalize(cq + 1e-5), vec2(0.8, -0.6)) * 0.5 -
                      smoothstep(1.0, 0.3, cd) * 0.18);
      float grain = fbm(gp * 1.6) * 0.6 + fbm(aspectUv * 120.0) * 0.4;
      vec3 rock = vec3(0.3, 0.3, 0.32) * (0.35 + 1.1 * grain) * (1.0 + crater) * exp(-depth * 2.6);
      rock += vec3(0.5, 0.5, 0.54) * exp(-depth * 90.0) * 0.6;
      col = mix(col, rock, m);
    }
    return col;
  }

  // --- Scene 33: Pillars of Dust ---
  vec3 renderPillars(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec2 p = aspectUv * 2.4;
    float t = uTime * 0.008;
    float back = fbm(p + vec2(fbm(p * 1.6 + t), fbm(p * 1.6 + 4.0)) * 1.8);
    vec3 col = mix(vec3(0.015, 0.05, 0.12), vec3(0.06, 0.42, 0.52), smoothstep(0.3, 0.75, back));
    col = mix(col, vec3(0.75, 0.6, 0.35), smoothstep(0.55, 0.85, back) * smoothstep(0.9, 0.2, uv.y));
    col += starLayer(aspectUv, 90.0, 0.93, 0.0016) + starLayer(aspectUv, 26.0, 0.92, 0.0032);

    float cx = screenCentre().x;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float base = cx + (fi == 0.0 ? -0.34 : (fi == 1.0 ? 0.02 : 0.33));
      float top = fi == 0.0 ? 0.82 : (fi == 1.0 ? 0.64 : 0.47);
      vec2 warp = vec2(fbm(aspectUv * 6.0 + fi * 9.0), fbm(aspectUv * 6.0 + fi * 9.0 + 5.0)) - 0.5;
      vec2 w = aspectUv + warp * 0.11;
      float width = 0.05 + max(0.0, top - w.y) * 0.12 + (fbm(vec2(w.y * 9.0, fi)) - 0.5) * 0.07;
      float lean = (w.y - 0.4) * (fi - 1.0) * 0.09;
      float side = abs(w.x - base - lean) - width;
      float cap = length(vec2(w.x - base - lean, max(0.0, w.y - top) * 1.4)) - width;
      float d = w.y > top ? cap : side;
      float body = smoothstep(0.006, -0.006, d);
      vec3 dust = mix(vec3(0.05, 0.025, 0.02), vec3(0.3, 0.15, 0.08), pow(fbm(w * 13.0 + fi), 2.0) * 1.6);
      float edge = exp(-abs(d) * 75.0);
      col = mix(col, dust * (0.55 + 0.6 * smoothstep(0.0, top, w.y)), body);
      col += vec3(1.0, 0.72, 0.42) * edge * smoothstep(top - 0.34, top, w.y) * 0.75;
      col += vec3(0.3, 0.7, 0.75) * exp(-max(0.0, d) * 22.0) * (1.0 - body) * 0.1;
    }
    col += starLayer(aspectUv + 3.7, 9.0, 0.82, 0.004) * 1.4;
    return tone(col * 1.1);
  }

  // --- Scene 34: Meteor Shower ---
  vec3 renderMeteors(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.14, 0.12, 0.34));
    col += mix(vec3(0.1, 0.06, 0.16), vec3(0.0), smoothstep(0.1, 0.75, uv.y)) * 0.6;
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 dir = normalize(vec2(-0.82, -0.57));
    for (int i = 0; i < 9; i++) {
      float fi = float(i);
      float cycle = uTime * (0.22 + 0.17 * hash11(fi + 2.0)) + hash11(fi) * 7.0;
      float life = fract(cycle);
      float run = floor(cycle);
      vec2 start = vec2((0.2 + hash11(fi * 3.3 + run) * 0.95) * aspect, 0.6 + 0.45 * hash11(fi * 7.1 + run));
      vec2 head = start + dir * life * 0.75;
      vec2 rel = aspectUv - head;
      float behind = -dot(rel, dir);
      float across = abs(rel.x * dir.y - rel.y * dir.x);
      float len = 0.1 + 0.14 * hash11(fi + 5.0);
      float tail = step(0.0, behind) * smoothstep(len, 0.0, behind) * exp(-across * 650.0);
      float fade = sin(life * 3.14159);
      col += vec3(0.75, 0.86, 1.0) * (tail * 1.4 + exp(-length(rel) * 220.0) * 1.3) * fade;
    }
    return planetLimb(col, aspectUv, 0.27, vec3(0.02, 0.03, 0.1), vec3(0.2, 0.18, 0.36),
                      vec3(0.5, 0.35, 1.0), 0.3, 1.0);
  }

  // --- Scene 35: Wormhole ---
  vec3 renderWormhole(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec2 d = aspectUv - screenCentre();
    float r = length(d);
    vec2 dir = d / max(r, 1e-4);
    float depth = 0.22 / max(r, 0.02);
    float twist = depth * 0.9 - uTime * 0.12;
    vec2 wall = rotate2d(twist) * dir;
    float flow = depth + uTime * 0.6;
    float a = fbm(wall * 3.2 + vec2(0.0, flow * 0.9));
    float b = fbm(wall * 7.0 + vec2(flow * 1.7, 0.0));
    float streak = pow(1.0 - abs(b * 2.0 - 1.0), 6.0);
    vec3 col = mix(vec3(0.02, 0.02, 0.1), vec3(0.2, 0.12, 0.7), smoothstep(0.3, 0.65, a));
    col = mix(col, vec3(0.1, 0.75, 0.95), smoothstep(0.55, 0.8, a));
    col += vec3(0.9, 0.35, 0.85) * streak * a * 1.3;
    col *= smoothstep(0.02, 0.3, r) * (1.0 - smoothstep(0.55, 1.15, r) * 0.75);
    col += vec3(0.8, 0.95, 1.0) * exp(-r * 17.0) * 1.8;
    col += deepSpace(aspectUv, sky, vec3(0.1, 0.1, 0.3)) * smoothstep(0.3, 0.8, r);
    return tone(col);
  }

  // --- Scene 36: Globular Star Cluster ---
  vec3 renderStarCluster(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.1, 0.1, 0.24));
    vec2 d = aspectUv - screenCentre();
    float r = length(d);
    vec2 s = rotate2d(uTime * 0.006) * d;
    float core = exp(-r * r * 38.0);
    float mid = exp(-r * r * 11.0);
    float wide = exp(-r * r * 4.0);
    col += starLayer(s + 1.3, 200.0, 0.55, 0.0011) * mid * 1.5;
    col += starLayer(s + 5.1, 110.0, 0.62, 0.0017) * (core * 1.6 + wide * 0.8);
    col += starLayer(s + 9.7, 55.0, 0.8, 0.0028) * wide * 1.6;
    col += starLayer(s + 2.9, 24.0, 0.86, 0.0042) * mid * 1.8;
    col += vec3(1.0, 0.82, 0.6) * core * 0.55 + vec3(0.35, 0.45, 0.85) * mid * 0.16;
    return tone(col * 1.1);
  }

  // --- Scene 37: Colliding Galaxies ---
  vec3 spiralAt(vec2 d, float size, float turn, float squash, vec3 armTint, float seed) {
    d = rotate2d(turn) * d / size;
    d.y *= squash;
    float r = length(d);
    vec2 s = rotate2d(uTime * 0.018 - log(r + 0.03) * 2.6) * d;
    float clumps = fbm(s * 7.0 + seed);
    float arms = pow(0.5 + 0.5 * cos(atan(s.y, s.x) * 2.0 + (clumps - 0.5) * 3.0), 2.0);
    float disc = exp(-r * 2.8) * smoothstep(1.3, 0.3, r);
    vec3 col = armTint * disc * arms * (0.3 + 2.0 * clumps * clumps) * 1.6;
    col += vec3(1.0, 0.35, 0.6) * smoothstep(0.64, 0.8, fbm(s * 12.0 + seed)) * arms * disc * 2.0;
    col += vec3(1.0, 0.84, 0.6) * exp(-r * 11.0) * 1.2;
    return col;
  }

  vec3 renderCollidingGalaxies(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.12, 0.1, 0.26));
    vec2 d = aspectUv - screenCentre();
    col += spiralAt(d - vec2(-0.2, -0.05), 0.4, 0.5, 1.5, vec3(0.3, 0.52, 1.0), 2.0);
    col += spiralAt(d - vec2(0.27, 0.13), 0.27, -0.8, 1.9, vec3(0.9, 0.55, 0.45), 9.0);
    // Stream of stars and gas pulled between the two
    float x = clamp((d.x + 0.2) / 0.47, 0.0, 1.0);
    float path = mix(-0.05, 0.13, x) + sin(x * 3.14159) * 0.11;
    float bridge = exp(-pow((d.y - path) * 26.0, 2.0)) * sin(x * 3.14159);
    col += vec3(0.45, 0.55, 0.95) * bridge * fbm(d * 18.0) * 0.75;
    col += starLayer(aspectUv, 130.0, 0.86, 0.0014) * bridge * 2.5;
    return tone(col);
  }

  // --- Scene 38: Solar Surface ---
  vec3 renderSolarFlare(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.3, 0.12, 0.05));
    vec2 centre = vec2(screenCentre().x, -0.62);
    vec2 q = aspectUv - centre;
    float dist = length(q);
    float radius = 1.06;
    float out_ = max(0.0, dist - radius);
    vec2 dir = q / dist;
    float flame = fbm(vec2(dir.x * 22.0, out_ * 14.0 - uTime * 0.25));
    col += vec3(1.0, 0.36, 0.05) * (exp(-out_ * 16.0) * (0.3 + 1.6 * flame * flame) + exp(-out_ * 4.0) * 0.2) *
           step(radius, dist);
    // Looping prominences
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float angle = 1.5708 + (fi - 1.0) * 0.36 + 0.05;
      vec2 foot = centre + vec2(cos(angle), sin(angle)) * radius;
      vec2 e = aspectUv - foot;
      float size = 0.075 + 0.045 * hash11(fi + 4.0);
      float wobble = (fbm(e * 16.0 + uTime * 0.12 + fi) - 0.5) * 0.045;
      float loop_ = exp(-abs(length(e * vec2(1.0, 0.8)) - size + wobble) * 95.0);
      col += vec3(1.0, 0.45, 0.1) * loop_ * step(radius, dist) * (0.55 + 0.9 * fbm(e * 30.0 - uTime * 0.2));
    }
    float disc = smoothstep(radius + pixelSize(), radius - pixelSize(), dist);
    if (disc > 0.0) {
      vec3 n = sphereNormal(q / radius);
      vec3 s = spin(n, uTime * 0.01);
      float churn = fbm3(s * 9.0 + fbm3(s * 16.0 + uTime * 0.05) * 1.5);
      float grain = fbm3(s * 55.0 + uTime * 0.08);
      vec3 surface = mix(vec3(0.55, 0.07, 0.0), vec3(1.0, 0.48, 0.04), smoothstep(0.32, 0.62, churn));
      surface = mix(surface, vec3(1.0, 0.9, 0.45), smoothstep(0.55, 0.75, grain) * 0.75);
      surface *= 1.0 - smoothstep(0.66, 0.74, fbm3(s * 4.0 + 12.0)) * 0.75;
      surface *= 0.55 + 0.55 * pow(n.z, 0.35);
      surface += vec3(1.0, 0.6, 0.15) * pow(1.0 - n.z, 3.0);
      col = mix(col, surface, disc);
    }
    return col;
  }

  // --- Scene 39: Asteroid Belt ---
  vec3 renderAsteroidBelt(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.22, 0.16, 0.14));
    vec3 light = normalize(vec3(0.75, 0.4, 0.45));
    vec2 c = screenCentre();
    vec2 pq = aspectUv - c - vec2(-0.45, 0.2);
    col += halo(pq, 0.13, light, vec3(0.9, 0.55, 0.3));
    float planet = smoothstep(0.13 + pixelSize(), 0.13 - pixelSize(), length(pq));
    if (planet > 0.0) {
      col = mix(col, gasGiant(sphereNormal(pq / 0.13), light, vec3(0.4, 0.14, 0.08),
                              vec3(0.85, 0.46, 0.24), vec3(0.98, 0.78, 0.55), 17.0), planet);
    }
    vec2 r = rotate2d(-0.22) * (aspectUv - c);
    float band = exp(-pow((r.y + 0.05) * 6.5, 2.0));
    col += vec3(0.55, 0.42, 0.32) * band * fbm(r * 7.0) * 0.22;

    for (int layer = 0; layer < 3; layer++) {
      float fl = float(layer);
      float scale = 24.0 - fl * 8.5;
      vec2 g = vec2(r.x + uTime * (0.006 + fl * 0.007), r.y + 0.05) * scale;
      vec2 id = floor(g);
      float pick = hash21(id + fl * 31.0);
      float near = exp(-pow((id.y + 0.5) / scale * (7.5 - fl), 2.0));
      if (pick > near * 0.72) continue;
      vec2 q = fract(g) - 0.5 - (hash22(id + fl) - 0.5) * 0.3;
      float size = 0.11 + 0.2 * hash21(id + 8.0);
      float lump = 0.62 + 0.75 * fbm(q / max(length(q), 1e-4) * 1.7 + pick * 20.0);
      float d = length(q) / (size * lump);
      float m = smoothstep(1.0 + pixelSize() * scale / size, 1.0, d);
      if (m <= 0.0) continue;
      vec3 n = sphereNormal(q / (size * lump));
      vec3 rock = rockyBody(n, light, vec3(0.2, 0.16, 0.13), vec3(0.62, 0.52, 0.42), pick * 40.0);
      col = mix(col, rock * (0.55 + fl * 0.3), m);
    }
    return col;
  }

  // --- Scene 40: Milky Way Over Still Water ---
  vec3 milkySky(vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.1, 0.14, 0.3));
    vec2 d = rotate2d(-0.95) * (aspectUv - screenCentre() - vec2(0.0, 0.1));
    float bend = d.y + (fbm(vec2(d.x * 2.0, 3.0)) - 0.5) * 0.12;
    float band = exp(-pow(bend * 4.6, 2.0));
    float cloud = fbm(d * 7.0 + fbm(d * 13.0));
    float heart = exp(-dot(d, d) * 5.0);
    col += mix(vec3(0.22, 0.3, 0.62), vec3(1.0, 0.72, 0.48), heart) * band * (0.1 + 1.5 * cloud * cloud);
    col += vec3(0.6, 0.25, 0.6) * band * smoothstep(0.55, 0.8, fbm(d * 5.0 + 8.0)) * 0.3;
    float rift = smoothstep(0.42, 0.68, fbm(d * vec2(8.0, 14.0) + 3.0)) * exp(-pow(bend * 11.0, 2.0));
    col *= 1.0 - rift * 0.72;
    col += starLayer(aspectUv + 4.0, 230.0, 0.8, 0.001) * band * 1.6;
    col += starLayer(aspectUv + 8.0, 120.0, 0.86, 0.0016) * band;
    col = tone(col);
    return col + vec3(0.02, 0.09, 0.14) * exp(-abs(aspectUv.y - 0.27) * 9.0);
  }

  vec3 renderMilkyWay(vec2 uv, vec2 aspectUv, vec3 sky) {
    float shore = 0.27;
    vec2 p = aspectUv;
    float water = step(p.y, shore);
    if (water > 0.0) {
      float depth = shore - p.y;
      float ripple = noise(vec2(p.x * 9.0, depth * 170.0 - uTime * 0.7)) - 0.5;
      p = vec2(p.x + ripple * depth * 0.09, shore + depth * 1.7 + ripple * 0.012);
    }
    vec3 col = milkySky(p, sky);
    if (water > 0.0) col = col * vec3(0.4, 0.5, 0.66) * (0.5 + 0.5 * exp(-(shore - aspectUv.y) * 3.0));
    // Far shore: a low, distant line of hills and its reflection
    float hill = 0.008 + 0.05 * pow(fbm(vec2(aspectUv.x * 2.6, 4.0)), 2.0);
    float away = aspectUv.y - shore;
    float land = smoothstep(pixelSize(), -pixelSize(), away > 0.0 ? away - hill : -away - hill * 0.7);
    return mix(col, vec3(0.006, 0.012, 0.024), land);
  }

  // --- Scene 41: Emerald Veil Nebula ---
  vec3 renderEmeraldVeil(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.05, 0.22, 0.2));
    vec2 p = aspectUv * 2.2;
    float t = uTime * 0.014;
    vec2 q = vec2(fbm(p + t), fbm(p + vec2(3.1, 7.7) - t));
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float path = 0.28 + fi * 0.22 + (fbm(vec2(aspectUv.x * 1.6 + q.x * 1.5 + fi * 4.0, t)) - 0.5) * 0.55;
      float h = uv.y - path + (q.y - 0.5) * 0.22;
      float veil = exp(-abs(h) * (9.0 - fi)) * smoothstep(0.25, 0.7, fbm(p * 1.3 + q * 2.0 + fi * 5.0));
      float silk = pow(1.0 - abs(fbm(vec2(aspectUv.x * 3.0 + q.y * 3.0, h * 26.0 + fi)) * 2.0 - 1.0), 4.0);
      vec3 hue = fi == 0.0 ? vec3(0.05, 0.9, 0.6) : (fi == 1.0 ? vec3(0.1, 0.6, 0.95) : vec3(0.75, 0.95, 0.45));
      col += hue * veil * (0.55 + 1.5 * silk);
    }
    col += starLayer(aspectUv, 26.0, 0.92, 0.0035) * 1.2;
    return tone(col);
  }

  // --- Scene 42: Rose Nebula ---
  vec3 renderRoseNebula(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.3, 0.08, 0.16));
    vec2 d = aspectUv - screenCentre();
    vec2 p = rotate2d(uTime * 0.008) * d;
    vec2 warp = vec2(fbm(p * 4.0), fbm(p * 4.0 + 8.0)) - 0.5;
    float r = length(d + warp * 0.3);
    float petals = pow(1.0 - abs(fbm(p * 7.0 + warp * 6.0) * 2.0 - 1.0), 3.0);
    float body = smoothstep(0.62, 0.2, r) * smoothstep(0.03, 0.2, r);
    vec3 hue = mix(vec3(1.0, 0.55, 0.45), vec3(0.9, 0.12, 0.38), smoothstep(0.14, 0.34, r));
    hue = mix(hue, vec3(0.32, 0.08, 0.6), smoothstep(0.32, 0.56, r));
    col += hue * body * (0.25 + 1.4 * petals + 0.5 * fbm(p * 12.0 + warp * 4.0));
    col += vec3(0.3, 0.75, 0.9) * exp(-r * r * 55.0) * 0.75;
    col *= 1.0 - smoothstep(0.55, 0.75, fbm(p * 9.0 + warp * 5.0 + 3.0)) * body * 0.7;
    col += starLayer(aspectUv + 2.0, 60.0, 0.9, 0.0024) * exp(-r * r * 30.0) * 2.0;
    return tone(col);
  }

  // --- Scene 43: Hyperspace Jump ---
  vec3 renderHyperspace(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec2 d = aspectUv - screenCentre();
    float r = max(length(d), 0.001);
    float turn = atan(d.y, d.x) / 6.28318 + 0.5;
    vec3 col = vec3(0.006, 0.01, 0.035) + sky * 0.1;
    col += vec3(0.1, 0.16, 0.55) * fbm(d / r * 2.5 + vec2(uTime * 0.05, r * 2.0)) * smoothstep(0.0, 0.7, r) * 0.55;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float lanes = 140.0 + fi * 90.0;
      float lane = floor(turn * lanes);
      float pick = hash11(lane + fi * 500.0);
      float travel = fract(uTime * (0.25 + pick * 0.45) + pick * 9.0);
      float head = travel * travel * 1.5;
      float len = 0.05 + travel * 0.4;
      float along = smoothstep(head - len, head, r) * step(r, head);
      float across = smoothstep(0.42, 0.0, abs(fract(turn * lanes) - 0.5));
      vec3 hue = mix(vec3(0.45, 0.68, 1.0), vec3(0.85, 0.5, 1.0), hash11(lane + 3.0));
      col += hue * along * across * step(0.35, pick) * smoothstep(0.03, 0.2, r) * 1.1;
    }
    col += vec3(0.7, 0.85, 1.0) * exp(-r * 13.0) * 1.3;
    return tone(col * 1.2);
  }

  // --- Scene 44: Cosmic Whirlpool ---
  vec3 renderWhirlpool(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec2 d = aspectUv - screenCentre();
    float r = length(d);
    vec2 s = rotate2d(uTime * 0.05 - log(r + 0.04) * 2.4) * d;
    float a = fbm(s * 4.5);
    float b = fbm(s * 9.0 + a * 3.0);
    float bands = 0.5 + 0.5 * cos(atan(s.y, s.x) * 3.0 + a * 4.0);
    vec3 col = mix(vec3(0.02, 0.01, 0.09), vec3(0.45, 0.08, 0.7), smoothstep(0.25, 0.75, bands));
    col = mix(col, vec3(0.05, 0.55, 0.85), smoothstep(0.48, 0.72, b));
    col = mix(col, vec3(1.0, 0.45, 0.35), smoothstep(0.58, 0.8, a) * bands);
    col *= 0.25 + 1.5 * b * b + 0.4 * bands;
    col *= 1.0 - smoothstep(0.45, 1.1, r) * 0.65;
    col += vec3(1.0, 0.86, 0.7) * exp(-r * 11.0) * 1.3;
    col += starLayer(s, 70.0, 0.9, 0.002) * 1.3 + deepSpace(aspectUv, sky, vec3(0.0)) * smoothstep(0.35, 0.8, r);
    return tone(col);
  }

  // --- Scene 45: Seven Sisters Cluster ---
  vec3 renderSisters(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.08, 0.14, 0.35));
    vec2 d = aspectUv - screenCentre();
    vec2 warp = vec2(fbm(d * 3.0 + uTime * 0.006), fbm(d * 3.0 + 5.0)) - 0.5;
    float wisps = pow(fbm(rotate2d(0.6) * (d + warp * 0.3) * vec2(5.0, 17.0)), 2.0);
    col += vec3(0.16, 0.38, 0.95) * wisps * exp(-dot(d, d) * 6.0) * 1.9;
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      vec2 at = vec2(cos(fi * 2.4), sin(fi * 2.4)) * (0.05 + 0.047 * fi) * vec2(1.25, 0.85);
      vec2 q = d - at;
      float dist = length(q);
      float size = 1.0 - fi * 0.07;
      float shine = 0.6 + 0.4 * blink(fi * 17.0);
      col += vec3(0.35, 0.58, 1.0) * exp(-dist * 17.0 / size) * 0.6;
      col += vec3(0.9, 0.95, 1.0) * exp(-dist * 190.0 / size) * 2.2 * shine;
      col += vec3(0.7, 0.82, 1.0) * (exp(-abs(q.x) * 700.0) * exp(-abs(q.y) * 26.0 / size) +
             exp(-abs(q.y) * 700.0) * exp(-abs(q.x) * 26.0 / size)) * 0.7 * shine;
    }
    col += starLayer(aspectUv + 6.0, 45.0, 0.9, 0.0024) * exp(-dot(d, d) * 5.0);
    return tone(col);
  }

  // --- Scene 46: Aurora Crown ---
  vec3 renderAuroraCrown(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.06, 0.18, 0.3));
    vec2 d = aspectUv - screenCentre() - vec2(0.0, 0.08);
    float r = length(d);
    vec2 dir = d / max(r, 1e-4);
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float wave = fbm(dir * (2.0 + fi) + vec2(uTime * 0.03, fi * 7.0));
      float ring = 0.1 + fi * 0.11 + (wave - 0.5) * 0.3;
      float h = r - ring;
      float rays = 0.35 + 1.3 * pow(fbm(dir * (19.0 + fi * 8.0) + vec2(fi * 3.0, uTime * 0.1)), 1.7);
      float curtain = smoothstep(-0.05, 0.04, h) * exp(-max(0.0, h) * (7.5 - fi * 1.5));
      vec3 hue = mix(vec3(0.15, 1.0, 0.55), vec3(0.12, 0.7, 0.95), smoothstep(0.0, 0.13, h));
      hue = mix(hue, vec3(0.75, 0.2, 0.85), smoothstep(0.09, 0.28, h));
      col += hue * curtain * rays * (1.25 - fi * 0.25);
    }
    // Light gathering where the rays meet overhead
    col = mix(col, vec3(0.12, 0.62, 0.48), exp(-r * r * 260.0));
    col += vec3(0.6, 1.0, 0.85) * exp(-r * 22.0) * 0.55;
    return tone(col);
  }

  // --- Scene 47: Stardust Waves ---
  vec3 renderStardustWaves(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec3 col = deepSpace(aspectUv, sky, vec3(0.16, 0.1, 0.3));
    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      float x = aspectUv.x;
      float path = 0.5 + 0.17 * sin(x * 2.3 + fi * 0.7 + uTime * 0.14) +
                   0.09 * sin(x * 4.7 - fi * 1.3 - uTime * 0.1) + (fi - 2.0) * 0.045;
      float h = uv.y - path;
      vec3 hue = mix(vec3(0.1, 0.75, 1.0), vec3(1.0, 0.25, 0.7), fi / 4.0);
      hue = mix(hue, vec3(1.0, 0.7, 0.3), smoothstep(1.0, 1.7, x) * 0.6);
      col += hue * (exp(-abs(h) * 260.0) * 0.55 + exp(-abs(h) * 28.0) * 0.2);
      float dust = exp(-abs(h) * 24.0);
      col += hue * starLayer(vec2(x - uTime * 0.012 * (1.0 + fi * 0.2), h + fi), 105.0, 0.8, 0.0017) * dust * 2.4;
    }
    return tone(col);
  }

  // --- Scene 48: Golden Nebula ---
  vec3 renderGoldenNebula(vec2 uv, vec2 aspectUv, vec3 sky) {
    vec2 p = aspectUv * 1.8 + 13.0;
    float t = uTime * 0.01;
    vec2 q = vec2(fbm(p + t), fbm(p + vec2(8.4, 2.1) - t));
    vec2 r = vec2(fbm(p + 4.0 * q), fbm(p + 4.0 * q + vec2(2.8, 6.3)));
    float density = fbm(p + 3.0 * r);
    vec3 col = deepSpace(aspectUv, sky, vec3(0.3, 0.2, 0.08));
    float cloud = smoothstep(0.38, 0.76, density);
    vec3 gas = mix(vec3(0.18, 0.04, 0.02), vec3(0.85, 0.34, 0.04), smoothstep(0.32, 0.62, q.y));
    gas = mix(gas, vec3(1.0, 0.82, 0.38), smoothstep(0.46, 0.72, r.x));
    gas = mix(gas, vec3(0.08, 0.42, 0.55), smoothstep(0.55, 0.75, r.y));
    float filament = pow(1.0 - abs(fbm(p * 2.6 + 3.5 * r) * 2.0 - 1.0), 8.0);
    col = mix(col, gas * (0.12 + 0.72 * cloud), cloud * 0.93);
    col += vec3(1.0, 0.78, 0.42) * filament * cloud * 0.45;
    col *= 1.0 - smoothstep(0.54, 0.74, fbm(p * 2.0 + 2.0 * r + 9.0)) * 0.72;
    col += starLayer(aspectUv, 24.0, 0.92, 0.0037) * 1.3;
    return tone(col);
  }

  // --- Scenes 49-51: Multiverse Threads, Timeline Vortex, Tree of Timelines ---
  // The strands are painted once into uThreadTex (see threadTexture.ts)
  vec3 renderMultiverse(vec2 uv, vec2 aspectUv, vec3 sky) {
    // fill the screen without stretching the 16:9 picture
    float screen = uResolution.x / max(1.0, uResolution.y);
    vec2 t = (uv - 0.5) * vec2(min(1.0, screen / 1.7778), min(1.0, 1.7778 / screen));
    t = t * 0.97 + 0.5;

    // the strands sway slowly, like threads in a current
    vec2 sway = vec2(noise(aspectUv * 3.0 + uTime * 0.07), noise(aspectUv * 3.0 - uTime * 0.06 + 9.0)) - 0.5;
    vec3 col = texture2D(uThreadTex, t + sway * 0.012).rgb;

    // pulses of energy travelling along the bright strands
    float light = max(col.b, col.r);
    float pulse = noise(vec2(aspectUv.x * 7.0 - uTime * 0.55, aspectUv.y * 11.0 + uTime * 0.12));
    col *= 1.0 + smoothstep(0.55, 0.85, pulse) * smoothstep(0.2, 0.8, light) * 0.7;

    col += starLayer(aspectUv + sway * 0.02, 120.0, 0.96, 0.0011) * 0.5;
    return col;
  }
`;
