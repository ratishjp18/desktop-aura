import React from 'react';
import { Info, RotateCcw, ShieldCheck } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

export const SettingsView: React.FC = () => {
  const { config, metrics, updateConfig, restoreOriginalWallpaper } = useAppStore();

  const handleStartupToggle = async (enabled: boolean) => {
    updateConfig({ launchAtStartup: enabled });
    if (window.weatherAura?.setLaunchAtStartup) {
      await window.weatherAura.setLaunchAtStartup(enabled);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-white">Application Settings</h2>
        <p className="text-xs text-slate-400">
          Windows startup, offline mode, desktop integration status, and restore controls
        </p>
      </div>

      <div className="acrylic-card rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
          <div>
            <div className="text-xs font-medium text-slate-100">
              Launch with Windows
            </div>
            <div className="text-[11px] text-slate-400">
              Automatically start Weather Aura when you sign in to Windows
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleStartupToggle(!config.launchAtStartup)}
            className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
              config.launchAtStartup ? 'bg-sky-500' : 'bg-white/[0.12]'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                config.launchAtStartup ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between py-2">
          <div>
            <div className="text-xs font-medium text-slate-100">
              Start Minimized to System Tray
            </div>
            <div className="text-[11px] text-slate-400">
              Keep Control Panel hidden in the tray on startup
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              updateConfig({ startMinimized: !config.startMinimized })
            }
            className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
              config.startMinimized ? 'bg-sky-500' : 'bg-white/[0.12]'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                config.startMinimized ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Windows Desktop Integration Status */}
      <div className="acrylic-card rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-sky-400" />
            <h3 className="text-sm font-semibold text-slate-100">
              Windows Desktop Integration
            </h3>
          </div>
          <button
            type="button"
            onClick={() => void restoreOriginalWallpaper()}
            className="px-3 py-1.5 rounded-xl text-xs font-medium bg-white/[0.07] hover:bg-white/[0.14] text-slate-200 flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restore Original Wallpaper
          </button>
        </div>
        <div className="text-xs text-slate-300 bg-slate-950/60 rounded-xl p-3 border border-white/[0.06]">
          Status: <span className="text-sky-300 font-medium">{metrics.workerWStatus}</span>
        </div>
      </div>

      <div className="acrylic-card rounded-2xl p-4 flex items-start gap-3">
        <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-400 leading-relaxed">
          <strong className="text-slate-200">Weather Aura v1.1.0</strong> — Open-source
          Windows live wallpaper powered by Three.js, custom GLSL procedural shaders,
          Open-Meteo weather data, and Windows WorkerW desktop integration. Licensed
          under MIT.
        </div>
      </div>
    </div>
  );
};
