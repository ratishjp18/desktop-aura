import React, { useEffect, useRef, useState } from 'react';
import { WallpaperEngine } from '../renderer/WallpaperEngine';
import { useOnBattery } from './useOnBattery';
import type {
  EffectSettings,
  PerformanceSettings,
  SceneId,
  TimeOfDayPhase,
} from '../shared/types';

interface WallpaperCanvasProps {
  sceneId: SceneId;
  customImagePath: string | null;
  effects: EffectSettings;
  timeOfDay: TimeOfDayPhase;
  performance: PerformanceSettings;
  paused?: boolean;
  interactive?: boolean;
  className?: string;
  onFpsUpdate?: (fps: number) => void;
  onEngineReady?: (engine: WallpaperEngine | null) => void;
}

export const WallpaperCanvas: React.FC<WallpaperCanvasProps> = ({
  sceneId,
  customImagePath,
  effects,
  timeOfDay,
  performance,
  paused = false,
  interactive = true,
  className = '',
  onFpsUpdate,
  onEngineReady,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<WallpaperEngine | null>(null);
  // Bumped to rebuild the engine on a fresh canvas after a WebGL failure
  const [generation, setGeneration] = useState(0);
  const [failed, setFailed] = useState(false);
  const onBattery = useOnBattery();
  const interactiveRef = useRef(interactive);
  interactiveRef.current = interactive;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // The canvas is owned by this effect: a disposed WebGL context cannot be reused
    const canvas = document.createElement('canvas');
    canvas.className = 'block w-full h-full';
    container.appendChild(canvas);

    let retryTimer: number | undefined;
    const rebuild = (delayMs: number) => {
      window.clearTimeout(retryTimer);
      retryTimer = window.setTimeout(() => setGeneration((g) => g + 1), delayMs);
    };

    let engine: WallpaperEngine;
    try {
      engine = new WallpaperEngine(canvas, effects, performance, onFpsUpdate);
    } catch (err) {
      console.error('WebGL unavailable', err);
      canvas.remove();
      setFailed(true);
      rebuild(5000);
      return () => window.clearTimeout(retryTimer);
    }
    setFailed(false);
    engineRef.current = engine;
    onEngineReady?.(engine);

    const rect = container.getBoundingClientRect();
    engine.resize(rect.width || 1280, rect.height || 720);
    engine.setScene(sceneId);
    engine.setEffects(effects);
    engine.setTimeOfDay(timeOfDay);
    engine.setCustomImage(customImagePath);
    engine.setPaused(paused);
    engine.start();

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          engine.resize(width, height);
        }
      }
    });
    ro.observe(container);

    // Three.js restores a lost context itself; rebuild only if that never happens
    const handleLost = () => rebuild(5000);
    const handleRestored = () => window.clearTimeout(retryTimer);
    canvas.addEventListener('webglcontextlost', handleLost);
    canvas.addEventListener('webglcontextrestored', handleRestored);

    const handlePointerMove = (e: PointerEvent) => {
      if (!interactiveRef.current) return;
      const bounds = canvas.getBoundingClientRect();
      if (bounds.width <= 0 || bounds.height <= 0) return;
      engine.addMouseWipe(
        (e.clientX - bounds.left) / bounds.width,
        (e.clientY - bounds.top) / bounds.height
      );
    };
    canvas.addEventListener('pointermove', handlePointerMove);

    return () => {
      window.clearTimeout(retryTimer);
      canvas.removeEventListener('webglcontextlost', handleLost);
      canvas.removeEventListener('webglcontextrestored', handleRestored);
      ro.disconnect();
      onEngineReady?.(null);
      engine.dispose();
      engineRef.current = null;
      canvas.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generation]);

  useEffect(() => {
    engineRef.current?.setScene(sceneId);
  }, [sceneId]);

  useEffect(() => {
    engineRef.current?.setCustomImage(customImagePath);
  }, [customImagePath]);

  useEffect(() => {
    engineRef.current?.setEffects(effects);
  }, [effects]);

  useEffect(() => {
    engineRef.current?.setTimeOfDay(timeOfDay);
  }, [timeOfDay]);

  useEffect(() => {
    engineRef.current?.setPerformance(
      onBattery && performance.lowerFpsOnBattery
        ? { ...performance, targetFps: performance.targetFps === 60 ? 30 : performance.targetFps }
        : performance
    );
  }, [performance, onBattery, generation]);

  useEffect(() => {
    engineRef.current?.setPaused(paused);
  }, [paused]);

  return (
    <div ref={containerRef} className={`relative w-full h-full overflow-hidden ${className}`}>
      {failed && (
        <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-400">
          Graphics unavailable, retrying…
        </div>
      )}
    </div>
  );
};
