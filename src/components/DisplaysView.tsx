import React from 'react';
import { Monitor, CheckCircle2 } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { SCENES } from '../shared/constants';
import type { SceneId } from '../shared/types';

export const DisplaysView: React.FC = () => {
  const { displays, config, updateConfig, setDisplays } = useAppStore();

  // An empty choice removes the override, so the monitor follows the Gallery again
  const handleDisplaySceneChange = (displayId: number, choice: SceneId | '') => {
    const nextDisplayScenes = { ...config.displayScenes };
    if (choice) nextDisplayScenes[displayId] = choice;
    else delete nextDisplayScenes[displayId];
    updateConfig({ displayScenes: nextDisplayScenes });
    setDisplays(
      displays.map((d) =>
        d.id === displayId ? { ...d, sceneId: choice || config.activeSceneId } : d
      )
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-white">Multi-Monitor Displays</h2>
        <p className="text-xs text-slate-400">
          Assign independent Weather Aura scenes per monitor across 1080p, 1440p, and 4K displays
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {displays.map((d) => {
          const assigned = config.displayScenes[d.id] ?? '';
          return (
            <div
              key={d.id}
              className="acrylic-card rounded-2xl p-4 space-y-4 border border-white/[0.08]"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-sky-500/15 flex items-center justify-center text-sky-400">
                    <Monitor className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white flex items-center gap-2">
                      {d.label}
                      {d.isPrimary && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/30">
                          Primary
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400">
                      {d.bounds.width} × {d.bounds.height} · Scale {d.scaleFactor}x
                    </div>
                  </div>
                </div>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-slate-300 font-medium block">
                  Assigned Scene
                </label>
                <select
                  value={assigned}
                  onChange={(e) =>
                    handleDisplaySceneChange(d.id, e.target.value as SceneId | '')
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950/80 border border-white/[0.1] text-xs text-slate-100 focus:outline-none focus:border-sky-400"
                >
                  <option value="">Same as Gallery</option>
                  {SCENES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
