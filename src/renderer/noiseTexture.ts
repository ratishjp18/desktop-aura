import * as THREE from 'three';

const SIZE = 256;

/**
 * Random values the scene shader reads as noise. Far cheaper to compile and run
 * than computing the noise in the shader.
 */
export function createNoiseTexture(): THREE.DataTexture {
  const data = new Uint8Array(SIZE * SIZE * 4);
  // Fixed seed, so a wallpaper looks the same on every start
  let seed = 1234567;
  for (let i = 0; i < SIZE * SIZE; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i * 4] = seed >>> 24;
    data[i * 4 + 3] = 255;
  }
  // Green is red shifted by (37, 17), which lets 3D noise use a single lookup
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const from = (((y - 17) & 255) * SIZE + ((x - 37) & 255)) * 4;
      data[(y * SIZE + x) * 4 + 1] = data[from];
    }
  }

  const texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
