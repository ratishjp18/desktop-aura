import * as THREE from 'three';

/**
 * Paints the Multiverse Threads wallpaper once: thousands of fine strands need
 * far more strokes than a shader can draw every frame. The scene shader then
 * only has to move the picture and send light along it.
 */
const WIDTH = 2560;
const HEIGHT = 1440;

type Point = [number, number];

interface Palette {
  sky: string;
  clouds: [string, string];
  haze: string;
  core: string;
  knot: string;
  crackle: string;
  /** Hue ranges as [start, size] in degrees */
  main: [number, number];
  accent: [number, number];
}

const BLUE: Palette = {
  sky: '#020a26',
  clouds: ['70, 24, 110', '8, 44, 130'],
  haze: '130, 80, 190',
  core: '245, 235, 255',
  knot: '170, 110, 255',
  crackle: '226, 196, 255',
  main: [205, 22],
  accent: [265, 30],
};

const TEAL: Palette = {
  sky: '#030a1c',
  clouds: ['96, 14, 96', '6, 70, 104'],
  haze: '190, 60, 160',
  core: '232, 252, 255',
  knot: '255, 100, 210',
  crackle: '255, 205, 240',
  main: [180, 30],
  accent: [305, 30],
};

const GOLD: Palette = {
  sky: '#06100d',
  clouds: ['90, 52, 6', '6, 70, 52'],
  haze: '190, 130, 30',
  core: '255, 246, 214',
  knot: '90, 235, 170',
  crackle: '255, 240, 190',
  main: [34, 18],
  accent: [130, 36],
};

interface Branch {
  /** Cubic Bezier control points, as fractions of the picture (y grows downward) */
  path: [Point, Point, Point, Point];
  /** Bundle width in pixels at the start, middle and end */
  spread: [number, number, number];
  strands: number;
  strength: number;
}

// Far branches, drawn out of focus
const MULTIVERSE_FAR: Branch[] = [
  { path: [[-0.05, 0.22], [0.2, 0.02], [0.45, 0.36], [0.62, -0.05]], spread: [30, 14, 30], strands: 34, strength: 0.7 },
  { path: [[0.3, -0.05], [0.42, 0.3], [0.7, 0.16], [1.05, 0.44]], spread: [18, 26, 40], strands: 34, strength: 0.6 },
  { path: [[0.55, 1.05], [0.6, 0.7], [0.86, 0.66], [0.82, -0.05]], spread: [46, 16, 20], strands: 30, strength: 0.5 },
  { path: [[-0.05, 0.72], [0.22, 0.6], [0.2, 0.95], [0.34, 1.05]], spread: [30, 22, 40], strands: 28, strength: 0.55 },
  { path: [[0.66, -0.05], [0.72, 0.2], [0.94, 0.12], [1.05, 0.02]], spread: [20, 30, 20], strands: 24, strength: 0.5 },
];

// Branches in focus
const MULTIVERSE_NEAR: Branch[] = [
  { path: [[-0.05, 0.03], [0.28, 0.06], [0.36, 0.26], [0.66, -0.04]], spread: [36, 14, 34], strands: 90, strength: 0.8 },
  { path: [[0.02, -0.05], [0.16, 0.42], [0.3, 0.5], [0.46, 0.51]], spread: [10, 30, 44], strands: 110, strength: 0.9 },
  { path: [[0.46, 0.51], [0.6, 0.52], [0.66, 0.36], [0.8, 0.45]], spread: [44, 12, 30], strands: 130, strength: 1 },
  { path: [[0.8, 0.45], [0.9, 0.53], [0.92, 0.52], [1.05, 0.58]], spread: [30, 46, 50], strands: 80, strength: 0.8 },
  { path: [[-0.05, 0.28], [0.18, 0.18], [0.24, 0.56], [0.36, 0.5]], spread: [30, 16, 20], strands: 60, strength: 0.7 },
  { path: [[0.66, -0.04], [0.56, 0.36], [0.72, 0.42], [0.86, 0.47]], spread: [8, 18, 36], strands: 60, strength: 0.7 },
  { path: [[0.34, 1.05], [0.36, 0.66], [0.56, 0.54], [0.72, 0.65]], spread: [20, 30, 24], strands: 70, strength: 0.8 },
  { path: [[0.72, 0.65], [0.84, 0.74], [0.88, 0.86], [1.05, 0.95]], spread: [24, 56, 74], strands: 120, strength: 0.9 },
  { path: [[0.46, -0.05], [0.5, 0.34], [0.6, 0.38], [0.72, 0.65]], spread: [8, 16, 22], strands: 34, strength: 0.6 },
];

// The broad river of light
const MULTIVERSE_RIVER: Branch[] = [
  { path: [[-0.06, 0.34], [0.16, 0.55], [0.3, 0.55], [0.44, 0.9]], spread: [70, 100, 190], strands: 300, strength: 0.75 },
  { path: [[-0.06, 0.4], [0.2, 0.62], [0.33, 0.66], [0.56, 1.08]], spread: [40, 60, 130], strands: 200, strength: 0.8 },
];

/** A position given in pixels around a centre, as fractions of the picture */
function around(cx: number, cy: number, angle: number, radius: number): Point {
  return [cx + (Math.cos(angle) * radius) / WIDTH, cy + (Math.sin(angle) * radius) / HEIGHT];
}

/** Arms that wind from beyond the screen into one point */
function spiral(arms: number, turn: number, reach: number, spread: [number, number, number], count: number): Branch[] {
  return Array.from({ length: arms }, (_, i): Branch => {
    const a = (i / arms) * Math.PI * 2 + turn;
    return {
      path: [
        around(0.54, 0.5, a, reach),
        around(0.54, 0.5, a + 0.6, reach * 0.55),
        around(0.54, 0.5, a + 1.5, reach * 0.28),
        around(0.54, 0.5, a + 2.6, 30),
      ],
      spread,
      strands: count,
      strength: 0.6 + ((i * 3) % 4) * 0.13,
    };
  });
}

const branch = (
  path: Branch['path'],
  spread: Branch['spread'],
  count: number,
  strength = 0.85
): Branch => ({ path, spread, strands: count, strength });

interface Composition {
  seed: number;
  palette: Palette;
  far: Branch[];
  near: Branch[];
  river: Branch[];
  /** Soft haze and bright cores, as [x, y, radius in pixels, opacity] */
  haze: [number, number, number, number];
  cores: [number, number, number, number][];
}

const COMPOSITIONS = {
  'multiverse-threads': {
    seed: 7,
    palette: BLUE,
    far: MULTIVERSE_FAR,
    near: MULTIVERSE_NEAR,
    river: MULTIVERSE_RIVER,
    haze: [0.34, 0.82, 720, 0.5],
    cores: [
      [0.37, 0.88, 420, 0.6],
      [0.24, 0.56, 260, 0.25],
    ],
  },
  'timeline-vortex': {
    seed: 23,
    palette: TEAL,
    far: spiral(6, 0.5, 1700, [70, 40, 8], 30),
    near: spiral(7, 0, 1550, [60, 34, 6], 80),
    river: spiral(2, 0.9, 1500, [150, 80, 22], 90),
    haze: [0.54, 0.5, 640, 0.55],
    cores: [
      [0.54, 0.5, 300, 0.45],
      [0.54, 0.5, 80, 0.6],
    ],
  },
  'timeline-tree': {
    seed: 41,
    palette: GOLD,
    far: [
      branch([[0.5, 0.72], [0.34, 0.6], [0.2, 0.7], [-0.05, 0.5]], [20, 30, 40], 30, 0.6),
      branch([[0.5, 0.72], [0.66, 0.62], [0.82, 0.74], [1.05, 0.56]], [20, 30, 40], 30, 0.6),
      branch([[0.46, 0.52], [0.4, 0.3], [0.5, 0.14], [0.44, -0.05]], [14, 24, 36], 28, 0.55),
      branch([[0.58, 0.5], [0.7, 0.34], [0.6, 0.18], [0.7, -0.05]], [14, 24, 36], 28, 0.55),
    ],
    near: [
      branch([[0.5, 0.62], [0.46, 0.42], [0.28, 0.44], [0.2, 0.22]], [50, 30, 22], 90),
      branch([[0.2, 0.22], [0.15, 0.1], [0.06, 0.14], [-0.05, 0.02]], [22, 30, 46], 60),
      branch([[0.2, 0.22], [0.23, 0.08], [0.32, 0.08], [0.34, -0.05]], [16, 20, 30], 44),
      branch([[0.5, 0.62], [0.54, 0.4], [0.72, 0.42], [0.79, 0.2]], [50, 30, 22], 90),
      branch([[0.79, 0.2], [0.84, 0.08], [0.94, 0.14], [1.05, 0.02]], [22, 30, 46], 60),
      branch([[0.79, 0.2], [0.76, 0.07], [0.66, 0.08], [0.63, -0.05]], [16, 20, 30], 44),
      branch([[0.5, 0.6], [0.5, 0.4], [0.47, 0.24], [0.53, -0.05]], [44, 20, 30], 70, 0.8),
      branch([[0.33, 0.42], [0.22, 0.5], [0.14, 0.34], [-0.05, 0.36]], [14, 22, 36], 44, 0.7),
      branch([[0.67, 0.4], [0.8, 0.48], [0.86, 0.32], [1.05, 0.36]], [14, 22, 36], 44, 0.7),
    ],
    river: [
      branch([[0.5, 1.1], [0.47, 0.9], [0.52, 0.76], [0.5, 0.58]], [230, 90, 80], 220, 0.42),
      branch([[0.34, 1.1], [0.5, 0.96], [0.48, 0.8], [0.5, 0.6]], [50, 50, 44], 70, 0.42),
      branch([[0.68, 1.1], [0.52, 0.96], [0.52, 0.8], [0.5, 0.6]], [50, 50, 44], 70, 0.42),
    ],
    haze: [0.5, 0.7, 660, 0.42],
    cores: [
      [0.5, 0.63, 300, 0.12],
      [0.5, 0.95, 260, 0.3],
    ],
  },
} satisfies Record<string, Composition>;

export type ThreadSceneId = keyof typeof COMPOSITIONS;

export function isThreadScene(id: string): id is ThreadSceneId {
  return id in COMPOSITIONS;
}

/** Same picture every time: a small seeded random generator */
function randomSource(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function bezier([a, b, c, d]: Branch['path'], t: number): Point {
  const u = 1 - t;
  const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return [
    (a[0] * w[0] + b[0] * w[1] + c[0] * w[2] + d[0] * w[3]) * WIDTH,
    (a[1] * w[0] + b[1] * w[1] + c[1] * w[2] + d[1] * w[3]) * HEIGHT,
  ];
}

function layer(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d')!;
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  return [canvas, ctx];
}

/** A point on the branch, pushed sideways by `offset` times the bundle width */
function place(branch: Branch, t: number, offset: number): Point {
  const [x, y] = bezier(branch.path, t);
  const [nx, ny] = bezier(branch.path, t + 0.01);
  const [px, py] = bezier(branch.path, t - 0.01);
  const length = Math.hypot(nx - px, ny - py) || 1;
  const [a, b, c] = branch.spread;
  const width = t < 0.5 ? a + (b - a) * t * 2 : b + (c - b) * (t - 0.5) * 2;
  return [x - ((ny - py) / length) * offset * width, y + ((nx - px) / length) * offset * width];
}

function strands(
  ctx: CanvasRenderingContext2D,
  branch: Branch,
  random: () => number,
  palette: Palette
): void {
  const gauss = () => (random() + random() + random() - 1.5) * 1.3;
  for (let i = 0; i < branch.strands; i++) {
    const base = gauss();
    const drift = gauss() * 0.9;
    const wave = 4 + random() * 10;
    const phase = random() * 6.28;
    const [hue, range] = random() < 0.16 ? palette.accent : palette.main;
    const light = 55 + random() * 30;
    const alpha = (0.05 + random() * random() * 0.3) * branch.strength;

    const colour = `${hue + random() * range}, 100%, ${light}%`;
    // run past both ends and fade, so that joined branches blend into each other
    const from = -0.04 - random() * 0.14;
    const to = 1.04 + random() * 0.14;
    const [x1, y1] = place(branch, from, base);
    const [x2, y2] = place(branch, to, base);
    const fade = ctx.createLinearGradient(x1, y1, x2, y2);
    fade.addColorStop(0, `hsla(${colour}, 0)`);
    fade.addColorStop(0.2, `hsla(${colour}, ${alpha})`);
    fade.addColorStop(0.8, `hsla(${colour}, ${alpha})`);
    fade.addColorStop(1, `hsla(${colour}, 0)`);
    ctx.strokeStyle = fade;
    ctx.lineWidth = 0.7 + random() * random() * 2.6;
    ctx.beginPath();
    for (let s = 0; s <= 90; s++) {
      const t = from + ((to - from) * s) / 90;
      const offset = base + drift * (t - 0.5) + Math.sin(t * wave + phase) * 0.18;
      const [x, y] = place(branch, t, offset);
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

/** Thin curling offshoots and loose particles that make the branches look torn */
function fray(
  ctx: CanvasRenderingContext2D,
  branch: Branch,
  random: () => number,
  palette: Palette
): void {
  const shade = () => {
    const [hue, range] = random() < 0.4 ? palette.accent : palette.main;
    return hue + random() * range;
  };
  // tendrils gather in ragged patches rather than evenly along the branch
  const patches = [random(), random(), random(), random()];
  for (let i = 0; i < branch.strands * 2.4; i++) {
    const patch = patches[i % patches.length];
    const t = Math.min(1, Math.max(0, patch + (random() - 0.5) * 0.24));
    let [x, y] = place(branch, t, (random() - 0.5) * 1.3);
    let angle = random() * 6.28;
    ctx.strokeStyle = `hsla(${shade()}, 100%, ${66 + random() * 24}%, ${0.1 + random() * 0.3})`;
    ctx.lineWidth = 0.5 + random() * random() * 1.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const steps = 3 + Math.floor(random() * random() * 26);
    for (let step = 0; step < steps; step++) {
      angle += (random() - 0.5) * 1.9;
      x += Math.cos(angle) * 4;
      y += Math.sin(angle) * 4;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let i = 0; i < branch.strands * 5; i++) {
    const [x, y] = place(branch, random(), (random() - 0.5) * (2 + random() * 3));
    ctx.fillStyle = `hsla(${shade()}, 100%, 80%, ${random() * random() * 0.7})`;
    ctx.beginPath();
    ctx.arc(x, y, 0.4 + random() * random() * 1.8, 0, 6.29);
    ctx.fill();
  }
}

function glow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  colour: string
): void {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, `rgba(${colour})`);
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function paintThreads(id: ThreadSceneId): HTMLCanvasElement {
  const { seed, palette, far: farSet, near: nearSet, river: riverSet, haze, cores }: Composition =
    COMPOSITIONS[id];
  const random = randomSource(seed);
  const [picture, ctx] = layer();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = palette.sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.globalCompositeOperation = 'lighter';

  // uneven clouds behind everything
  for (let i = 0; i < 70; i++) {
    const tint = palette.clouds[random() < 0.25 ? 0 : 1];
    glow(ctx, random() * WIDTH, random() * HEIGHT, 120 + random() * 380, `${tint}, 0.15`);
  }
  glow(ctx, WIDTH * haze[0], HEIGHT * haze[1], haze[2], `${palette.haze}, ${haze[3]}`);

  const [far, farCtx] = layer();
  farSet.forEach((item) => {
    strands(farCtx, item, random, palette);
    fray(farCtx, item, random, palette);
  });
  const [near, nearCtx] = layer();
  nearSet.forEach((item) => {
    strands(nearCtx, item, random, palette);
    fray(nearCtx, item, random, palette);
  });
  const [river, riverCtx] = layer();
  riverSet.forEach((item) => strands(riverCtx, item, random, palette));

  const composite = (source: HTMLCanvasElement, blur: number, alpha: number) => {
    ctx.filter = blur ? `blur(${blur}px)` : 'none';
    ctx.globalAlpha = alpha;
    ctx.drawImage(source, 0, 0);
  };
  composite(far, 26, 0.9);
  composite(far, 5, 0.85);
  composite(near, 34, 0.95);
  composite(near, 8, 0.6);
  composite(near, 0, 1);
  composite(river, 50, 1);
  composite(river, 12, 0.7);
  composite(river, 0, 1);
  ctx.filter = 'none';
  ctx.globalAlpha = 1;

  // hot cores, and bright knots along the branches
  cores.forEach(([x, y, radius, alpha]) =>
    glow(ctx, WIDTH * x, HEIGHT * y, radius, `${palette.core}, ${alpha}`)
  );
  nearSet.forEach((item) => {
    const t = 0.1 + random() * 0.8;
    const [x, y] = place(item, t, (random() - 0.5) * 0.6);
    glow(ctx, x, y, 40 + random() * 50, `${palette.knot}, 0.3`);
    // a crooked crackle of light lying along the branch
    for (let i = 0; i < 9; i++) {
      let [px, py] = place(item, Math.min(1, t + (random() - 0.5) * 0.06), (random() - 0.5) * 0.5);
      ctx.strokeStyle = `rgba(${palette.crackle}, ${0.2 + random() * 0.45})`;
      ctx.lineWidth = 0.8 + random() * 2.2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      for (let step = 0; step < 9; step++) {
        px += (random() - 0.4) * 9;
        py += (random() - 0.5) * 11;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  });

  // faint filaments stretched between the branches
  for (let i = 0; i < 70; i++) {
    const [x1, y1] = place(nearSet[i % nearSet.length], random(), random() - 0.5);
    const [x2, y2] = place(nearSet[(i * 3 + 1) % nearSet.length], random(), random() - 0.5);
    if (Math.hypot(x2 - x1, y2 - y1) > 700) continue;
    ctx.strokeStyle = `hsla(${palette.main[0] + random() * 40}, 100%, 70%, ${0.05 + random() * 0.14})`;
    ctx.lineWidth = 0.6 + random() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(x1 + (x2 - x1) * 0.2, y2 + (random() - 0.5) * 120, x2, y2);
    ctx.stroke();
  }

  return picture;
}

export function createThreadTexture(id: ThreadSceneId): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(paintThreads(id));
  texture.anisotropy = 4;
  return texture;
}
