import React, { useMemo, useRef, useState } from 'react';
import { Check, ListMusic, Upload } from 'lucide-react';
import { SCENES } from '../shared/constants';
import { useAppStore } from '../store/useAppStore';
import type { SceneId } from '../shared/types';
import { getScenePreviewThumbnails } from '../renderer/scenePreviewCache';

const SCENE_GRADIENTS: Record<SceneId, string> = {
  'rainy-metropolitan': 'from-slate-900 via-sky-950 to-cyan-900',
  'cyberpunk-neon': 'from-purple-950 via-fuchsia-900 to-cyan-900',
  'misty-mountains': 'from-slate-800 via-blue-950 to-slate-900',
  'forest-cabin': 'from-emerald-950 via-teal-950 to-amber-950',
  'ocean-horizon': 'from-sky-900 via-cyan-800 to-slate-950',
  'cozy-apartment': 'from-amber-950 via-orange-950 to-slate-950',
  'japanese-street': 'from-rose-950 via-slate-900 to-cyan-950',
  'snow-village': 'from-blue-950 via-slate-800 to-indigo-950',
  'minimal-sky': 'from-indigo-900 via-sky-800 to-amber-700',
  'aurora-borealis': 'from-emerald-950 via-teal-900 to-purple-950',
  'desert-dunes': 'from-amber-900 via-orange-900 to-slate-950',
  'cherry-blossom': 'from-pink-950 via-rose-900 to-slate-950',
  'cosmic-nebula': 'from-violet-950 via-indigo-950 to-sky-950',
  'golden-skyline': 'from-amber-900 via-orange-950 to-slate-950',
  'storm-metropolis': 'from-slate-950 via-zinc-900 to-red-950',
  'emerald-cyber-towers': 'from-emerald-950 via-teal-950 to-slate-950',
  'saturn-rings': 'from-slate-950 via-amber-950 to-indigo-950',
  'solar-eclipse': 'from-black via-orange-950 to-slate-950',
  'galaxy-spiral': 'from-indigo-950 via-sky-950 to-slate-950',
  'custom-image': 'from-slate-800 via-slate-900 to-sky-950',
};

export const GalleryView: React.FC = () => {
  const { config, setScene, updateConfig } = useAppStore();
  const [filter, setFilter] = useState<'all' | 'urban' | 'nature' | 'cozy' | 'minimal' | 'custom'>('all');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previews = useMemo(() => getScenePreviewThumbnails(), []);

  const filtered =
    filter === 'all' ? SCENES : SCENES.filter((s) => s.category === filter);

  const handleUploadCustom = async () => {
    if (window.weatherAura?.selectCustomImage) {
      const dataUrl = await window.weatherAura.selectCustomImage();
      if (dataUrl) {
        updateConfig({ customImagePath: dataUrl, activeSceneId: 'custom-image' });
      }
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateConfig({
          customImagePath: reader.result,
          activeSceneId: 'custom-image',
        });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Wallpaper Gallery</h2>
          <p className="text-xs text-slate-400">
            Modular real-time procedural WebGL scenes with live weather & glass rain
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => void handleUploadCustom()}
            className="px-3.5 py-2 rounded-xl text-xs font-medium bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-400/30 transition-colors flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            Import Custom Image
          </button>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-1.5">
        {(['all', 'urban', 'nature', 'cozy', 'minimal', 'custom'] as const).map(
          (cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                filter === cat
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-white/[0.05] text-slate-300 hover:bg-white/[0.09]'
              }`}
            >
              {cat}
            </button>
          )
        )}
      </div>

      {/* Scene Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((scene) => {
          const isActive = config.activeSceneId === scene.id;
          return (
            <button
              key={scene.id}
              type="button"
              onClick={() => setScene(scene.id)}
              className={`text-left rounded-2xl overflow-hidden border transition-all group ${
                isActive
                  ? 'border-sky-400 ring-2 ring-sky-400/25 bg-slate-900/90'
                  : 'border-white/[0.08] hover:border-white/20 bg-slate-900/60'
              }`}
            >
              <div
                className={`h-36 w-full bg-gradient-to-br ${
                  SCENE_GRADIENTS[scene.id]
                } relative p-3 flex flex-col justify-between overflow-hidden`}
              >
                {scene.id === 'custom-image' && config.customImagePath ? (
                  <img
                    src={config.customImagePath}
                    alt="Custom wallpaper"
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  previews[scene.id] && (
                    <img
                      src={previews[scene.id]}
                      alt={scene.name}
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  )
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/25 pointer-events-none" />
                <div className="relative z-10 flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-black/45 text-slate-200 backdrop-blur-md">
                    {scene.category}
                  </span>
                  {isActive && (
                    <span className="w-6 h-6 rounded-full bg-sky-400 text-slate-950 flex items-center justify-center shadow">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>
                  )}
                </div>
                <div className="relative z-10 flex gap-1 flex-wrap">
                  {scene.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-black/40 text-slate-200"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="p-3.5 space-y-1">
                <div className="text-sm font-semibold text-slate-100 group-hover:text-sky-300 transition-colors">
                  {scene.name}
                </div>
                <div className="text-xs text-slate-400 line-clamp-2">
                  {scene.description}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Scheduled Scene Playlist */}
      <div className="acrylic-card rounded-2xl p-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-sky-500/15 flex items-center justify-center text-sky-400">
            <ListMusic className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-100">
              Scheduled Wallpaper Playlist
            </div>
            <div className="text-xs text-slate-400">
              Automatically rotates through Rainy Metropolitan, Japanese Street, and Misty Mountains every 30 min
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            updateConfig({ playlistEnabled: !config.playlistEnabled })
          }
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
            config.playlistEnabled
              ? 'bg-sky-500 text-slate-950'
              : 'bg-white/[0.07] text-slate-300 hover:bg-white/[0.12]'
          }`}
        >
          {config.playlistEnabled ? 'Playlist Active' : 'Enable Playlist'}
        </button>
      </div>
    </div>
  );
};
