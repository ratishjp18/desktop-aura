import React, { useMemo, useRef, useState } from 'react';
import { Check, ListMusic, Search, Star, Trash2, Upload } from 'lucide-react';
import { MAX_CUSTOM_IMAGES, SCENES, SCENE_MAP } from '../shared/constants';
import { useAppStore } from '../store/useAppStore';
import type { SceneCategory, SceneId, SceneMetadata } from '../shared/types';
import { getScenePreviewThumbnails } from '../renderer/scenePreviewCache';

const SCENE_GRADIENTS: Record<SceneId, string> = {
  'custom-image': 'from-slate-800 via-slate-900 to-sky-950',
  'aurora-borealis': 'from-emerald-950 via-teal-900 to-purple-950',
  'cosmic-nebula': 'from-violet-950 via-indigo-950 to-sky-950',
  'saturn-rings': 'from-slate-950 via-amber-950 to-indigo-950',
  'solar-eclipse': 'from-black via-orange-950 to-slate-950',
  'galaxy-spiral': 'from-indigo-950 via-sky-950 to-slate-950',
  'binary-sun-planet': 'from-orange-950 via-sky-950 to-slate-950',
  'ice-moon-europa': 'from-cyan-950 via-blue-950 to-slate-950',
  'andromeda-core': 'from-amber-950 via-purple-950 to-slate-950',
  'black-hole-accretion': 'from-black via-amber-950 to-slate-950',
  'blood-moon-eclipse': 'from-rose-950 via-red-950 to-slate-950',
  'quasar-jet': 'from-cyan-950 via-indigo-950 to-purple-950',
  'exoplanet-ring-moon': 'from-slate-950 via-blue-950 to-amber-950',
  'supernova-remnant': 'from-fuchsia-950 via-cyan-950 to-slate-950',
  'planetary-alignment': 'from-indigo-950 via-slate-950 to-cyan-950',
  'pulsar-magnetosphere': 'from-sky-950 via-violet-950 to-slate-950',
  'great-comet': 'from-slate-950 via-blue-950 to-amber-950',
  'earthrise': 'from-slate-950 via-blue-900 to-slate-800',
  'dust-pillars': 'from-teal-950 via-cyan-900 to-amber-950',
  'meteor-shower': 'from-indigo-950 via-violet-950 to-slate-950',
  'wormhole': 'from-indigo-950 via-purple-900 to-cyan-900',
  'star-cluster': 'from-slate-950 via-amber-950 to-blue-950',
  'colliding-galaxies': 'from-blue-950 via-slate-950 to-rose-950',
  'solar-surface': 'from-red-950 via-orange-900 to-amber-900',
  'asteroid-belt': 'from-stone-900 via-orange-950 to-slate-950',
  'milky-way': 'from-slate-950 via-blue-950 to-orange-950',
  'emerald-veil': 'from-emerald-950 via-teal-900 to-blue-950',
  'rose-nebula': 'from-rose-950 via-red-900 to-violet-950',
  'hyperspace': 'from-blue-950 via-indigo-900 to-slate-950',
  'cosmic-whirlpool': 'from-purple-950 via-blue-900 to-rose-950',
  'seven-sisters': 'from-slate-950 via-blue-900 to-indigo-950',
  'aurora-crown': 'from-emerald-950 via-cyan-900 to-purple-950',
  'stardust-waves': 'from-cyan-950 via-fuchsia-950 to-slate-950',
  'golden-nebula': 'from-amber-950 via-orange-900 to-teal-950',
};

const FILTERS: { id: 'all' | 'favorites' | SceneCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'favorites', label: 'Favourites' },
  { id: 'planets', label: 'Planets' },
  { id: 'nebulas', label: 'Nebulas' },
  { id: 'galaxies', label: 'Galaxies' },
  { id: 'stars', label: 'Stars & Comets' },
  { id: 'cosmic', label: 'Cosmic' },
  { id: 'custom', label: 'My Images' },
];

interface CardProps {
  title: string;
  description: string;
  image?: string;
  gradient: string;
  badge: string;
  active: boolean;
  onPick: () => void;
  action: { label: string; icon: React.ReactNode; onClick: () => void };
}

const WallpaperCard: React.FC<CardProps> = (card) => (
  <div
    className={`relative rounded-2xl overflow-hidden border transition-all group ${
      card.active
        ? 'border-sky-400 ring-2 ring-sky-400/25 bg-slate-900/90'
        : 'border-white/[0.08] hover:border-white/20 bg-slate-900/60'
    }`}
  >
    <button type="button" onClick={card.onPick} className="block w-full text-left">
      <div className={`h-36 w-full bg-gradient-to-br ${card.gradient} relative overflow-hidden`}>
        {card.image && (
          <img
            src={card.image}
            alt={card.title}
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        )}
        <span className="absolute top-3 left-3 text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-black/55 text-slate-200">
          {card.badge}
        </span>
        {card.active && (
          <span className="absolute bottom-3 right-3 w-6 h-6 rounded-full bg-sky-400 text-slate-950 flex items-center justify-center shadow">
            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
          </span>
        )}
      </div>
      <div className="p-3.5 space-y-1">
        <div className="text-sm font-semibold text-slate-100 group-hover:text-sky-300 transition-colors">
          {card.title}
        </div>
        <div className="text-xs text-slate-400 line-clamp-2">{card.description}</div>
      </div>
    </button>
    {/* A sibling of the card button, because buttons cannot be nested */}
    <button
      type="button"
      aria-label={card.action.label}
      title={card.action.label}
      onClick={card.action.onClick}
      className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/55 text-slate-200 hover:bg-black/80"
    >
      {card.action.icon}
    </button>
  </div>
);

export const GalleryView: React.FC = () => {
  const { config, updateConfig } = useAppStore();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('all');
  const [query, setQuery] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previews = useMemo(() => getScenePreviewThumbnails(), []);
  const { favorites, customImages } = config;

  // A Gallery pick goes to every monitor, replacing choices made on the Displays page
  const pickScene = (activeSceneId: SceneId) => updateConfig({ activeSceneId, displayScenes: {} });
  const pickImage = (customImagePath: string, images = customImages) =>
    updateConfig({
      customImagePath,
      customImages: images,
      activeSceneId: 'custom-image',
      displayScenes: {},
    });

  const addImage = (image: string) =>
    pickImage(image, [image, ...customImages.filter((i) => i !== image)].slice(0, MAX_CUSTOM_IMAGES));

  const removeImage = (image: string) => {
    const rest = customImages.filter((i) => i !== image);
    const wasShown = config.customImagePath === image;
    updateConfig({
      customImages: rest,
      customImagePath: wasShown ? (rest[0] ?? null) : config.customImagePath,
      // With no image left there is nothing to show for the custom wallpaper
      ...(rest.length === 0 && config.activeSceneId === 'custom-image'
        ? { activeSceneId: 'galaxy-spiral' as SceneId }
        : {}),
    });
  };

  const toggleFavorite = (id: SceneId) =>
    updateConfig({
      favorites: favorites.includes(id) ? favorites.filter((f) => f !== id) : [...favorites, id],
    });

  const words = query.trim().toLowerCase();
  const matches = (scene: SceneMetadata) =>
    !words ||
    [scene.name, scene.description, scene.category, ...scene.tags]
      .join(' ')
      .toLowerCase()
      .includes(words);

  const scenes = SCENES.filter(
    (s) =>
      s.id !== 'custom-image' &&
      (filter === 'all' || (filter === 'favorites' ? favorites.includes(s.id) : s.category === filter)) &&
      matches(s)
  );
  const showImages = (filter === 'all' || filter === 'custom') && matches(SCENE_MAP['custom-image']);

  const handleUploadCustom = async () => {
    if (window.weatherAura?.selectCustomImage) {
      const dataUrl = await window.weatherAura.selectCustomImage();
      if (dataUrl) addImage(dataUrl);
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') addImage(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Wallpaper Gallery</h2>
          <p className="text-xs text-slate-400">
            Live space scenes with weather and glass rain
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search wallpapers"
              aria-label="Search wallpapers"
              className="pl-8 pr-3 py-2 w-48 rounded-xl bg-slate-950/80 border border-white/[0.1] text-xs text-slate-100 focus:outline-none focus:border-sky-400"
            />
          </label>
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
            title={`Keeps your last ${MAX_CUSTOM_IMAGES} images`}
            className="px-3.5 py-2 rounded-xl text-xs font-medium bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-400/30 transition-colors flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            Import Custom Image
          </button>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              filter === f.id
                ? 'bg-sky-500 text-slate-950'
                : 'bg-white/[0.05] text-slate-300 hover:bg-white/[0.09]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {scenes.length === 0 && !(showImages && customImages.length > 0) && (
        <p className="text-xs text-slate-400 py-8 text-center">
          {words
            ? 'Nothing matches that search.'
            : filter === 'favorites'
              ? 'No favourites yet. Click the star on a wallpaper to add it.'
              : 'No images yet. Use Import Custom Image to add one.'}
        </p>
      )}

      {/* Scene Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {showImages &&
          customImages.map((image, index) => (
            <WallpaperCard
              key={image}
              title={`My Image ${index + 1}`}
              description="Your own picture with live glass rain and weather."
              image={image}
              gradient={SCENE_GRADIENTS['custom-image']}
              badge="custom"
              active={config.activeSceneId === 'custom-image' && config.customImagePath === image}
              onPick={() => pickImage(image)}
              action={{
                label: 'Remove image',
                icon: <Trash2 className="w-3.5 h-3.5" />,
                onClick: () => removeImage(image),
              }}
            />
          ))}
        {scenes.map((scene) => {
          const favorite = favorites.includes(scene.id);
          return (
            <WallpaperCard
              key={scene.id}
              title={scene.name}
              description={scene.description}
              image={previews[scene.id]}
              gradient={SCENE_GRADIENTS[scene.id]}
              badge={scene.category}
              active={config.activeSceneId === scene.id}
              onPick={() => pickScene(scene.id)}
              action={{
                label: favorite ? 'Remove from favourites' : 'Add to favourites',
                icon: (
                  <Star className={`w-3.5 h-3.5 ${favorite ? 'fill-amber-300 text-amber-300' : ''}`} />
                ),
                onClick: () => toggleFavorite(scene.id),
              }}
            />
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
              Automatically rotates through Spiral Galaxy, Ringed Planet, and Black Hole every 30 min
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
