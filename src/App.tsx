import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { nextWallpaper } from './shared/slideshow';
import { useAppStore } from './store/useAppStore';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TitleBar } from './components/TitleBar';
import { Sidebar } from './components/Sidebar';
import { HomeView } from './components/HomeView';
import { GalleryView } from './components/GalleryView';
import { DisplaysView } from './components/DisplaysView';
import { PerformanceView } from './components/PerformanceView';
import { SettingsView } from './components/SettingsView';
import { WallpaperWindowView } from './components/WallpaperWindowView';

export const App: React.FC = () => {
  const isWallpaperRoute = window.location.hash.startsWith('#/wallpaper');
  if (isWallpaperRoute) {
    return <WallpaperWindowView />;
  }

  return <ControlPanelApp />;
};

const ControlPanelApp: React.FC = () => {
  const {
    activeTab,
    config,
    hydrateFromElectron,
    tickClock,
    setMetrics,
    setScene,
  } = useAppStore();

  useEffect(() => {
    void hydrateFromElectron();

    // Update time-of-day clock every 15 seconds
    const clockTimer = setInterval(() => tickClock(), 15 * 1000);

    // Poll Electron metrics gently every 4 seconds only while Control Panel is visible
    const metricsTimer = setInterval(async () => {
      if (document.hidden) return;
      if (window.desktopAura?.getMetrics) {
        const m = await window.desktopAura.getMetrics();
        setMetrics({
          appMemoryMb: m.appMemoryMb,
          gpuMemoryMb: m.gpuMemoryMb,
          pausedReason: m.pausedReason,
          workerWAttached: m.workerWAttached,
          workerWStatus: m.workerWStatus,
        });
      }
    }, 4000);

    return () => {
      clearInterval(clockTimer);
      clearInterval(metricsTimer);
    };
  }, [hydrateFromElectron, tickClock, setMetrics]);

  // Slideshow timer
  useEffect(() => {
    if (!config.playlistEnabled) return;
    const timer = setTimeout(() => {
      const next = nextWallpaper(config);
      if (next) setScene(next);
    }, config.playlistMinutes * 60 * 1000);
    return () => clearTimeout(timer);
  }, [
    config.playlistEnabled,
    config.playlistMinutes,
    config.playlistShuffle,
    config.favorites,
    config.activeSceneId,
    setScene,
  ]);

  const renderTab = () => {
    switch (activeTab) {
      case 'home':
        return <HomeView />;
      case 'gallery':
        return <GalleryView />;
      case 'displays':
        return <DisplaysView />;
      case 'performance':
        return <PerformanceView />;
      case 'settings':
        return <SettingsView />;
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-gradient-to-br from-[#0d0919] via-[#160f29] to-[#120b21] text-slate-100 overflow-hidden">
      <TitleBar />
      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <main className="flex-1 overflow-y-auto p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="max-w-6xl mx-auto"
            >
              <ErrorBoundary>{renderTab()}</ErrorBoundary>
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
};

export default App;
