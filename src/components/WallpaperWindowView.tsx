import React, { useEffect, useMemo, useState } from 'react';
import { WallpaperCanvas } from './WallpaperCanvas';
import { useAppStore } from '../store/useAppStore';

export const WallpaperWindowView: React.FC = () => {
  const { config, timeOfDay, hydrateFromElectron, tickClock } = useAppStore();
  const [paused, setPaused] = useState(false);

  const displayId = useMemo(() => {
    const hash = window.location.hash;
    const qIdx = hash.indexOf('?');
    if (qIdx === -1) return null;
    const params = new URLSearchParams(hash.slice(qIdx + 1));
    const raw = params.get('displayId');
    return raw ? Number(raw) : null;
  }, []);

  useEffect(() => {
    void hydrateFromElectron();
    const clockTimer = setInterval(() => tickClock(), 15000);

    const unsubState = window.desktopAura?.onStateUpdate((snapshot) => {
      if (snapshot.config) {
        useAppStore.setState({ config: snapshot.config });
      }
      if (snapshot.timeOfDay) {
        useAppStore.setState({ timeOfDay: snapshot.timeOfDay });
      }
    });

    const unsubPause = window.desktopAura?.onPauseChanged((isPaused) => {
      setPaused(isPaused);
    });

    return () => {
      clearInterval(clockTimer);
      unsubState?.();
      unsubPause?.();
    };
  }, [hydrateFromElectron, tickClock]);

  const sceneId =
    (displayId !== null ? config.displayScenes[displayId] : undefined) ??
    config.activeSceneId;

  return (
    <div className="w-screen h-screen bg-[#050811] overflow-hidden">
      <WallpaperCanvas
        sceneId={sceneId}
        customImagePath={config.customImagePath}
        effects={config.effects}
        timeOfDay={timeOfDay}
        performance={config.performance}
        paused={paused}
      />
    </div>
  );
};
