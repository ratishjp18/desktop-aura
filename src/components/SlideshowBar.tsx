import React from 'react';
import { Play, Square } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

const INTERVALS = [1, 5, 15, 30, 60, 120];

/** Slideshow of the starred wallpapers: one button and how often to change. */
export const SlideshowBar: React.FC = () => {
  const { config, updateConfig } = useAppStore();
  const { favorites, playlistEnabled, playlistMinutes } = config;
  const ready = favorites.length >= 2;

  const toggle = () => {
    if (playlistEnabled) {
      updateConfig({ playlistEnabled: false });
      return;
    }
    // Start on a favourite straight away, so it is clear the slideshow is running
    updateConfig({
      playlistEnabled: true,
      displayScenes: {},
      activeSceneId: favorites.includes(config.activeSceneId) ? config.activeSceneId : favorites[0],
    });
  };

  return (
    <div className="acrylic-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div>
        <div className="text-sm font-semibold text-slate-100">Favourites Slideshow</div>
        <div className="text-xs text-slate-400">
          {ready
            ? `Changes between your ${favorites.length} starred wallpapers`
            : 'Click the star on at least 2 wallpapers to use this'}
        </div>
      </div>
      <div className="flex items-center gap-2 text-xs text-slate-300">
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
