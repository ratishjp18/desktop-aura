import React from 'react';
import {
  CloudSun,
  Cpu,
  Home,
  Images,
  Monitor,
  Settings,
} from 'lucide-react';
import { useAppStore, type SidebarTab } from '../store/useAppStore';

const NAV_ITEMS: Array<{ id: SidebarTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'gallery', label: 'Wallpaper Gallery', icon: Images },
  { id: 'weather', label: 'Weather', icon: CloudSun },
  { id: 'displays', label: 'Displays', icon: Monitor },
  { id: 'performance', label: 'Performance', icon: Cpu },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC = () => {
  const { activeTab, setActiveTab, metrics } = useAppStore();

  return (
    <aside className="w-60 shrink-0 border-r border-white/[0.07] bg-[#0d1320]/75 backdrop-blur-xl p-3 flex flex-col justify-between">
      <nav className="space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all relative ${
                active
                  ? 'bg-sky-500/15 text-sky-300 border border-sky-400/25 shadow-sm shadow-sky-500/10'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.05] border border-transparent'
              }`}
            >
              {active && (
                <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-sky-400" />
              )}
              <Icon className={`w-4 h-4 ${active ? 'text-sky-400' : 'text-slate-400'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="acrylic-card rounded-xl p-3 text-xs space-y-1.5">
        <div className="flex items-center justify-between text-slate-400">
          <span>Engine FPS</span>
          <span className="font-mono text-sky-300">{metrics.fps || 30} fps</span>
        </div>
        <div className="flex items-center justify-between text-slate-400">
          <span>Status</span>
          <span className="text-emerald-400 font-medium truncate max-w-[115px]">
            {metrics.pausedReason ? 'Paused' : 'Active'}
          </span>
        </div>
      </div>
    </aside>
  );
};
