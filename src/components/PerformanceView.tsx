import React from 'react';
import { Activity, BatteryCharging, Cpu, Gauge } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

interface ToggleRowProps {
  title: string;
  desc: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({
  title,
  desc,
  checked,
  onChange,
}) => (
  <div className="flex items-center justify-between py-2.5 border-b border-white/[0.06] last:border-b-0">
    <div>
      <div className="text-xs font-medium text-slate-100">{title}</div>
      <div className="text-[11px] text-slate-400">{desc}</div>
    </div>
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
        checked ? 'bg-sky-500' : 'bg-white/[0.12]'
      }`}
    >
      <div
        className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);

export const PerformanceView: React.FC = () => {
  const { config, metrics, setPerformance } = useAppStore();
  const perf = config.performance;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-white">Performance & Power</h2>
        <p className="text-xs text-slate-400">
          Keep background GPU and CPU usage minimal with smart pausing and adaptive resolution
        </p>
      </div>

      {/* Telemetry Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="acrylic-card rounded-2xl p-3.5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Gauge className="w-4 h-4 text-sky-400" />
            <span>Frame Rate</span>
          </div>
          <div className="text-xl font-bold text-white mt-1">
            {metrics.fps || perf.targetFps} FPS
          </div>
        </div>
        <div className="acrylic-card rounded-2xl p-3.5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Cpu className="w-4 h-4 text-cyan-400" />
            <span>App Memory</span>
          </div>
          <div className="text-xl font-bold text-white mt-1">
            {metrics.appMemoryMb ? `${metrics.appMemoryMb} MB` : 'Web Preview'}
          </div>
        </div>
        <div className="acrylic-card rounded-2xl p-3.5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Activity className="w-4 h-4 text-indigo-400" />
            <span>Est. VRAM</span>
          </div>
          <div className="text-xl font-bold text-white mt-1">
            {metrics.gpuMemoryMb ? `${metrics.gpuMemoryMb} MB` : 'Low'}
          </div>
        </div>
        <div className="acrylic-card rounded-2xl p-3.5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <BatteryCharging className="w-4 h-4 text-emerald-400" />
            <span>Engine State</span>
          </div>
          <div className="text-sm font-semibold text-emerald-300 mt-2 truncate">
            {metrics.pausedReason ?? 'Running Smoothly'}
          </div>
        </div>
      </div>

      {/* FPS & Render Scale */}
      <div className="acrylic-card rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-slate-100">Target FPS</div>
            <div className="text-xs text-slate-400">
              30 FPS is recommended for smooth rain with minimal GPU draw
            </div>
          </div>
          <div className="flex items-center gap-2">
            {([15, 30, 60] as const).map((fps) => (
              <button
                key={fps}
                type="button"
                onClick={() => setPerformance({ targetFps: fps })}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  perf.targetFps === fps
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12]'
                }`}
              >
                {fps} FPS
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-200 font-medium">Render Resolution Scale</span>
            <span className="font-mono text-sky-300">
              {Math.round(perf.renderScale * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.5}
            max={1.0}
            step={0.05}
            value={perf.renderScale}
            onChange={(e) =>
              setPerformance({ renderScale: parseFloat(e.target.value) })
            }
            className="aura-slider w-full"
          />
        </div>
      </div>

      {/* Smart Pause & Power Toggles */}
      <div className="acrylic-card rounded-2xl p-4">
        <ToggleRow
          title="Adaptive Resolution"
          desc="Automatically scales shader target for 1440p/4K displays"
          checked={perf.adaptiveResolution}
          onChange={(v) => setPerformance({ adaptiveResolution: v })}
        />
        <ToggleRow
          title="Battery Saver Mode"
          desc="Caps frame rate to 20 FPS and reduces render scale on battery"
          checked={perf.batterySaver}
          onChange={(v) => setPerformance({ batterySaver: v })}
        />
        <ToggleRow
          title="Lower Frame Rate on Battery"
          desc="Draws at 30 FPS or less while unplugged"
          checked={perf.lowerFpsOnBattery}
          onChange={(v) => setPerformance({ lowerFpsOnBattery: v })}
        />
        <ToggleRow
          title="Pause When a Window Covers the Desktop"
          desc="Stops drawing while a maximised window hides the wallpaper"
          checked={perf.pauseWhenCovered}
          onChange={(v) => setPerformance({ pauseWhenCovered: v })}
        />
        <ToggleRow
          title="Pause When Fullscreen Apps Are Open"
          desc="Suspends WebGL rendering while watching fullscreen video or apps"
          checked={perf.pauseOnFullscreen}
          onChange={(v) => setPerformance({ pauseOnFullscreen: v })}
        />
        <ToggleRow
          title="Pause When Playing Games"
          desc="Frees 100% of GPU resources when a fullscreen game is active"
          checked={perf.pauseOnGames}
          onChange={(v) => setPerformance({ pauseOnGames: v })}
        />
        <ToggleRow
          title="Pause When Display Is Off or Locked"
          desc="Stops rendering when Windows locks or turns off monitors"
          checked={perf.pauseOnDisplayOff}
          onChange={(v) => setPerformance({ pauseOnDisplayOff: v })}
        />
        <ToggleRow
          title="Low-Power Mode (Integrated Graphics)"
          desc="Requests low-power GPU adapter and lowers offscreen buffer resolution"
          checked={perf.lowPowerMode}
          onChange={(v) => setPerformance({ lowPowerMode: v })}
        />
      </div>
    </div>
  );
};
