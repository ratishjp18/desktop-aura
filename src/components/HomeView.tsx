import React, { useRef, useState } from 'react';
import {
  Camera,
  CloudRain,
  Droplets,
  Play,
  RotateCcw,
  Sparkles,
  Wind,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import {
  SCENE_MAP,
  TIME_OF_DAY_LABELS,
  WEATHER_CONDITION_LABELS,
} from '../shared/constants';
import { WallpaperCanvas } from './WallpaperCanvas';
import type { WallpaperEngine } from '../renderer/WallpaperEngine';

export const HomeView: React.FC = () => {
  const {
    config,
    timeOfDay,
    setEffects,
    setWeatherMode,
    setFpsMetric,
    applyWallpaperToDesktop,
    restoreOriginalWallpaper,
  } = useAppStore();

  const engineRef = useRef<WallpaperEngine | null>(null);
  const [screenshotNote, setScreenshotNote] = useState<string | null>(null);

  const scene = SCENE_MAP[config.activeSceneId] ?? SCENE_MAP['galaxy-spiral'];
  const activeCondition = config.manualCondition;

  const handleScreenshot = async () => {
    if (!engineRef.current) return;
    try {
      const dataUrl = engineRef.current.captureScreenshot();
      if (window.weatherAura?.saveScreenshot) {
        const saved = await window.weatherAura.saveScreenshot(dataUrl);
        setScreenshotNote(saved ? `Saved to ${saved}` : 'Screenshot saved');
      } else {
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `weather-aura-${config.activeSceneId}.png`;
        a.click();
        setScreenshotNote('Screenshot downloaded');
      }
    } catch (err) {
      console.error('Screenshot failed', err);
      setScreenshotNote('Screenshot could not be saved');
    }
    setTimeout(() => setScreenshotNote(null), 3500);
  };

  return (
    <div className="space-y-5">
      {/* Large Live Wallpaper Preview */}
      <div className="relative rounded-2xl overflow-hidden border border-white/[0.1] shadow-2xl h-[360px] bg-slate-950 group">
        <WallpaperCanvas
          sceneId={config.activeSceneId}
          customImagePath={config.customImagePath}
          effects={config.effects}
          timeOfDay={timeOfDay}
          performance={config.performance}
          onFpsUpdate={setFpsMetric}
          onEngineReady={(eng) => {
            engineRef.current = eng;
          }}
        />

        {/* Subtle Top-Left Weather Overlay */}
        <div className="pointer-events-none absolute top-4 left-4 flex items-center gap-3">
          <div className="acrylic-panel rounded-xl px-3.5 py-2 flex items-center gap-2.5">
            <CloudRain className="w-4 h-4 text-sky-400" />
            <div>
              <div className="text-xs font-semibold text-slate-100">
                {WEATHER_CONDITION_LABELS[activeCondition]}
              </div>
              <div className="text-[11px] text-slate-300">
                {TIME_OF_DAY_LABELS[timeOfDay]} · {config.weatherMode}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom-Left Scene Info & Interactive Hint */}
        <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex items-end justify-between">
          <div className="acrylic-panel rounded-xl px-4 py-2.5">
            <div className="text-[11px] uppercase tracking-wider text-sky-400 font-semibold">
              Active Scene
            </div>
            <div className="text-base font-semibold text-white">{scene.name}</div>
            <div className="text-xs text-slate-300">
              Move cursor across glass to wipe raindrops
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={handleScreenshot}
              className="acrylic-panel px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-white/15 transition-colors flex items-center gap-1.5"
            >
              <Camera className="w-3.5 h-3.5 text-sky-400" />
              Screenshot
            </button>
            {config.wallpaperApplied ? (
              <button
                type="button"
                onClick={() => void restoreOriginalWallpaper()}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800/90 hover:bg-slate-700 text-slate-100 border border-white/15 transition-all flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restore Original
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void applyWallpaperToDesktop()}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-slate-950 shadow-lg shadow-sky-500/25 transition-all flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Apply Wallpaper
              </button>
            )}
          </div>
        </div>
      </div>

      {screenshotNote && (
        <div className="text-xs text-sky-300 bg-sky-500/10 border border-sky-400/20 rounded-xl px-3.5 py-2">
          {screenshotNote}
        </div>
      )}

      {/* Quick Controls Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="acrylic-card rounded-2xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-sky-400" />
              <h3 className="text-sm font-semibold text-slate-100">
                Weather Mode
              </h3>
            </div>
            <button
              type="button"
              onClick={() =>
                setWeatherMode(
                  config.weatherMode === 'random' ? 'manual' : 'random'
                )
              }
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                config.weatherMode === 'random'
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                  : 'bg-white/[0.06] text-slate-400 border border-white/[0.08]'
              }`}
            >
              {config.weatherMode === 'random' ? 'Random Weather: ON' : 'Manual Weather'}
            </button>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Automatically shifts weather every 90 seconds in Random mode, or pick your own condition and sky phase on the Weather page.
          </p>
        </div>

        <div className="acrylic-card rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-semibold text-slate-100">Quick Intensity</h3>

          <div className="space-y-2.5">
            <div className="flex items-center gap-3">
              <CloudRain className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="text-xs text-slate-300 w-20">Rain</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={config.effects.rainIntensity}
                onChange={(e) =>
                  setEffects({ rainIntensity: parseFloat(e.target.value) })
                }
                className="aura-slider flex-1"
              />
              <span className="text-xs font-mono text-slate-400 w-10 text-right">
                {Math.round(config.effects.rainIntensity * 100)}%
              </span>
            </div>

            <div className="flex items-center gap-3">
              <Droplets className="w-4 h-4 text-cyan-400 shrink-0" />
              <span className="text-xs text-slate-300 w-20">Fog</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={config.effects.fogDensity}
                onChange={(e) =>
                  setEffects({ fogDensity: parseFloat(e.target.value) })
                }
                className="aura-slider flex-1"
              />
              <span className="text-xs font-mono text-slate-400 w-10 text-right">
                {Math.round(config.effects.fogDensity * 100)}%
              </span>
            </div>

            <div className="flex items-center gap-3">
              <Wind className="w-4 h-4 text-indigo-400 shrink-0" />
              <span className="text-xs text-slate-300 w-20">Wind</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={config.effects.windIntensity}
                onChange={(e) =>
                  setEffects({ windIntensity: parseFloat(e.target.value) })
                }
                className="aura-slider flex-1"
              />
              <span className="text-xs font-mono text-slate-400 w-10 text-right">
                {Math.round(config.effects.windIntensity * 100)}%
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
