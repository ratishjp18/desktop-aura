import { describe, expect, it } from 'vitest';
import { nextWallpaper, slideshowPool } from '../src/shared/slideshow';

const base = { favorites: [], playlistShuffle: false, activeSceneId: 'wormhole' } as const;

describe('slideshow', () => {
  it('needs two favourites when shuffle is off', () => {
    expect(nextWallpaper({ ...base, favorites: ['wormhole'] })).toBeNull();
  });

  it('goes through the favourites in order', () => {
    const favorites = ['wormhole', 'earthrise'] as const;
    expect(nextWallpaper({ ...base, favorites: [...favorites] })).toBe('earthrise');
  });

  it('shuffles all wallpapers without favourites and never repeats the current one', () => {
    const config = { ...base, favorites: [], playlistShuffle: true };
    expect(slideshowPool(config).length).toBeGreaterThan(30);
    expect(slideshowPool(config)).not.toContain('custom-image');
    for (let i = 0; i < 50; i++) {
      expect(nextWallpaper(config, () => i / 50)).not.toBe('wormhole');
    }
  });
});
