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

  vec3 starLayer(vec2 p, float density, float threshold, float size) {
    vec2 g = p * density;
    vec2 id = floor(g);
    float pick = hash21(id + density);
    if (pick < threshold) return vec3(0.0);
    vec2 offset = (hash22(id + density) - 0.5) * 0.6;
    float d = length(fract(g) - 0.5 - offset) / density;
    float bright = (pick - threshold) / (1.0 - threshold);
    float r = max(size * (0.5 + bright), pixelSize() * 0.6);
    float twinkle = 0.82 + 0.18 * sin(uTime * (0.6 + bright * 2.0) + pick * 90.0);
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
      col += vec3(0.82, 0.89, 1.0) * (core * 1.3 + spike * 0.45);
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
`;
