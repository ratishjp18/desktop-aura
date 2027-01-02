import React, { useState } from 'react';
import { useAppStore } from '../store/useAppStore';

export const TitleBar: React.FC = () => {
  const { metrics, config } = useAppStore();
  const [isMaximized, setIsMaximized] = useState(false);

  return (
    <header className="titlebar-drag h-11 pl-4 pr-0 flex items-center justify-between border-b border-white/[0.07] bg-[#0b101b]/90 select-none shrink-0">
      <div className="flex items-center gap-2.5">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 256 256"
          className="w-6 h-6 rounded-lg shadow-sm shadow-cyan-500/30 shrink-0"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="titlebar-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0f172a" />
              <stop offset="55%" stopColor="#0c2d48" />
              <stop offset="100%" stopColor="#0891b2" />
            </linearGradient>
            <linearGradient id="titlebar-drop" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#bae6fd" />
              <stop offset="50%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
          </defs>
          <rect width="256" height="256" rx="56" fill="url(#titlebar-bg)" />
          <path
            d="M128 54 C128 54 78 118 78 152 C78 179.6 100.4 202 128 202 C155.6 202 178 179.6 178 152 C178 118 128 54 128 54 Z"
            fill="url(#titlebar-drop)"
          />
        </svg>
        <span className="text-sm font-semibold tracking-tight text-slate-100">
          Weather Aura
        </span>
        <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/[0.06] text-slate-400 border border-white/[0.06]">
          {config.wallpaperApplied
            ? metrics.workerWAttached
              ? 'Live on Desktop'
              : 'Desktop Fallback'
            : 'Preview Mode'}
        </span>
      </div>

      <div className="titlebar-no-drag flex items-stretch h-full">
        <button
          type="button"
          onClick={() => window.weatherAura?.minimizeWindow()}
          className="w-[46px] h-full flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors"
          title="Minimize"
          aria-label="Minimize"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
            <path d="M1 5.5H9" stroke="currentColor" strokeWidth="1.1" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => {
            setIsMaximized((prev) => !prev);
            window.weatherAura?.maximizeWindow();
          }}
          className="w-[46px] h-full flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors"
          title={isMaximized ? 'Restore' : 'Maximize'}
          aria-label={isMaximized ? 'Restore' : 'Maximize'}
        >
          {isMaximized ? (
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
              <path
                d="M3 2.5V1.5C3 1.22 3.22 1 3.5 1H8.5C8.78 1 9 1.22 9 1.5V6.5C9 6.78 8.78 7 8.5 7H7.5"
                stroke="currentColor"
                strokeWidth="1.1"
              />
              <rect
                x="1"
                y="3"
                width="6"
                height="6"
                rx="0.7"
                stroke="currentColor"
                strokeWidth="1.1"
              />
            </svg>
          ) : (
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
              <rect
                x="1.25"
                y="1.25"
                width="7.5"
                height="7.5"
                rx="0.7"
                stroke="currentColor"
                strokeWidth="1.1"
              />
            </svg>
          )}
        </button>
        <button
          type="button"
          onClick={() => window.weatherAura?.closeWindow()}
          className="w-[46px] h-full flex items-center justify-center text-slate-300 hover:text-white hover:bg-[#c42b1c] transition-colors"
          title="Hide to Tray"
          aria-label="Hide to Tray"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
            <path d="M1.5 1.5L8.5 8.5M8.5 1.5L1.5 8.5" stroke="currentColor" strokeWidth="1.1" />
          </svg>
        </button>
      </div>
    </header>
  );
};
