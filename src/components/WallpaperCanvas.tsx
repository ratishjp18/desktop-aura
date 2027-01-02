import React, { useEffect, useRef } from 'react';
import { WallpaperEngine } from '../renderer/WallpaperEngine';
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
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<WallpaperEngine | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const engine = new WallpaperEngine(canvas, effects, performance, onFpsUpdate);
    engineRef.current = engine;
    onEngineReady?.(engine);

    const rect = container.getBoundingClientRect();
    engine.resize(rect.width || 1280, rect.height || 720);
    engine.setScene(sceneId);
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

    return () => {
      ro.disconnect();
      onEngineReady?.(null);
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    engineRef.current?.setPerformance(performance);
  }, [performance]);

  useEffect(() => {
    engineRef.current?.setPaused(paused);
  }, [paused]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactive || !engineRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    engineRef.current.addMouseWipe(nx, ny);
  };

  return (
    <div ref={containerRef} className={`relative w-full h-full overflow-hidden ${className}`}>
      <canvas
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        className="block w-full h-full"
      />
    </div>
  );
};
