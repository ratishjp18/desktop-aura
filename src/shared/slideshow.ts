import { SCENES } from './constants';
import type { AppConfig, SceneId } from './types';

type SlideshowConfig = Pick<AppConfig, 'favorites' | 'playlistShuffle' | 'activeSceneId'>;

/**
 * What the slideshow chooses from: the starred wallpapers when there are at
 * least two. Shuffle also works without stars, using every built-in wallpaper.
 */
export function slideshowPool({ favorites, playlistShuffle }: SlideshowConfig): SceneId[] {
  if (favorites.length >= 2) return favorites;
  if (!playlistShuffle) return [];
  return SCENES.map((s) => s.id).filter((id) => id !== 'custom-image');
}

/** The wallpaper to show next, or null when the slideshow cannot run. */
export function nextWallpaper(
  config: SlideshowConfig,
  random: () => number = Math.random
): SceneId | null {
  const pool = slideshowPool(config);
  if (pool.length < 2) return null;
  if (config.playlistShuffle) {
    // never the one already on screen
    const others = pool.filter((id) => id !== config.activeSceneId);
    return others[Math.floor(random() * others.length)];
  }
  return pool[(pool.indexOf(config.activeSceneId) + 1) % pool.length];
}
