import type { SceneId } from '../shared/types';

// Pre-rendered from the scene shader: compiling every scene just to draw the
// gallery would freeze the window for several seconds.
const files = import.meta.glob<string>('../assets/previews/*.jpg', {
  eager: true,
  query: '?url',
  import: 'default',
});

const previews: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.split('/').pop()!.replace('.jpg', ''), url])
);

export function getScenePreviewThumbnails(): Record<SceneId, string> {
  return previews as Record<SceneId, string>;
}
