import React from 'react';
import { Play, Shuffle, Square } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { nextWallpaper, slideshowPool } from '../shared/slideshow';

const INTERVALS = [1, 5, 15, 30, 60, 120];

/** Slideshow of the starred wallpapers, or a shuffle of all of them. */
export const SlideshowBar: React.FC = () => {
  const { config, updateConfig } = useAppStore();
  const { favorites, playlistEnabled, playlistMinutes, playlistShuffle } = config;
  const ready = slideshowPool(config).length >= 2;
  const starred = favorites.length >= 2;

  const toggle = () => {
    if (playlistEnabled) {
      updateConfig({ playlistEnabled: false });
      return;
    }
    // Change straight away when needed, so it is clear the slideshow is running
    const stay = !playlistShuffle && favorites.includes(config.activeSceneId);
    updateConfig({
      playlistEnabled: true,
      displayScenes: {},
      activeSceneId: stay ? config.activeSceneId : (nextWallpaper(config) ?? config.activeSceneId),
    });
  };

  return (
    <div className="acrylic-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div>
        <div className="text-sm font-semibold text-slate-100">Slideshow</div>
        <div className="text-xs text-slate-400">
          {starred
            ? `${playlistShuffle ? 'Shuffles' : 'Changes between'} your ${favorites.length} starred wallpapers`
            : playlistShuffle
              ? 'Shuffles all wallpapers. Star at least 2 to shuffle only those'
              : 'Star at least 2 wallpapers, or turn on Shuffle to use them all'}
        </div>
      </div>
      <div className="flex items-center gap-2 text-xs text-slate-300">
        <button
          type="button"
          aria-pressed={playlistShuffle}
          onClick={() =>
            updateConfig({
              playlistShuffle: !playlistShuffle,
              // without stars, turning shuffle off leaves nothing to play
              ...(playlistShuffle && !starred ? { playlistEnabled: false } : {}),
            })
          }
          className={`px-3 py-1.5 rounded-full font-semibold flex items-center gap-1.5 border transition-colors ${
            playlistShuffle
              ? 'bg-sky-500/20 text-sky-300 border-sky-400/40'
              : 'bg-white/[0.05] text-slate-300 border-transparent hover:bg-white/[0.1]'
          }`}
        >
          <Shuffle className="w-3 h-3" />
          Shuffle
        </button>
        every
        <select
          aria-label="Change wallpaper every"
          value={playlistMinutes}
          onChange={(e) => updateConfig({ playlistMinutes: Number(e.target.value) })}
          className="px-2.5 py-1.5 rounded-lg bg-slate-950/80 border border-white/[0.1] text-xs text-slate-100 focus:outline-none focus:border-sky-400"
        >
          {INTERVALS.map((minutes) => (
            <option key={minutes} value={minutes}>
              {minutes} min
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={toggle}
          disabled={!ready && !playlistEnabled}
          className={`px-3.5 py-1.5 rounded-full font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-40 ${
            playlistEnabled
              ? 'bg-sky-500 text-slate-950'
              : 'bg-white/[0.07] text-slate-200 hover:bg-white/[0.12]'
          }`}
        >
          {playlistEnabled ? <Square className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current" />}
          {playlistEnabled ? 'Stop' : 'Start'}
        </button>
      </div>
    </div>
  );
};
