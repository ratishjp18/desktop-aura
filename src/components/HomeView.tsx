import React, { useRef, useState } from 'react';
import {
  Camera,
  Play,
  RotateCcw,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { SCENE_MAP } from '../shared/constants';
import { WallpaperCanvas } from './WallpaperCanvas';
import { QuickControls } from './QuickControls';
import type { WallpaperEngine } from '../renderer/WallpaperEngine';

export const HomeView: React.FC = () => {
  const {
    config,
    timeOfDay,
    setFpsMetric,
    applyWallpaperToDesktop,
    restoreOriginalWallpaper,
  } = useAppStore();

  const engineRef = useRef<WallpaperEngine | null>(null);
  const [screenshotNote, setScreenshotNote] = useState<string | null>(null);

  const scene = SCENE_MAP[config.activeSceneId] ?? SCENE_MAP['galaxy-spiral'];

  const handleScreenshot = async () => {
    if (!engineRef.current) return;
    try {
      const dataUrl = engineRef.current.captureScreenshot();
      if (window.desktopAura?.saveScreenshot) {
        const saved = await window.desktopAura.saveScreenshot(dataUrl);
        setScreenshotNote(saved ? `Saved to ${saved}` : 'Screenshot saved');
      } else {
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `desktop-aura-${config.activeSceneId}.png`;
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

        {/* Bottom-Left Scene Info & Interactive Hint */}
        <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex items-end justify-between">
          <div className="acrylic-panel rounded-xl px-4 py-2.5">
            <div className="text-[11px] uppercase tracking-wider text-sky-400 font-semibold">
              Active Scene
            </div>
            <div className="text-base font-semibold text-white">{scene.name}</div>
            {config.effects.rainIntensity > 0 && (
              <div className="text-xs text-slate-300">
                Move cursor across glass to wipe raindrops
              </div>
            )}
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

      <QuickControls />
    </div>
  );
};
