# Desktop Aura Architecture

Desktop Aura is separated into independent, strongly typed modules:

## 1. Electron Main Process (`electron/`)
- `electron/main.ts`: Application lifecycle, single-instance lock, Control Panel window, multi-monitor Wallpaper windows (`#/wallpaper?displayId=...`), System Tray, IPC handlers, and background health/pause monitors.
- `electron/preload.ts`: Secure `contextBridge` exposing `window.desktopAura` with `contextIsolation: true` and `nodeIntegration: false`.
- `electron/configStore.ts`: Local JSON configuration persistence in Electron `userData`.
- `electron/windowsIntegration.ts`: Native Windows `user32.dll` integration via `koffi` FFI for `WorkerW` discovery, `SetParent` attachment, Explorer restart detection (`IsWindow`), fullscreen foreground detection (`GetForegroundWindow` + `GetWindowRect`), and `SystemParametersInfoW` wallpaper restoration.

## 2. WebGL / Three.js Wallpaper Renderer (`src/renderer/`)
- `WallpaperEngine.ts`: Two-pass WebGL rendering pipeline:
  - **Pass 1 (`sceneShader.ts`)**: Renders the dynamic sky gradient, stars, sun/moon, crepuscular rays, volumetric-style clouds, branching procedural lightning, the selected space scene (or custom user image), drifting fog, distant rain streaks, and 4-layer depth-of-field snow into an offscreen `WebGLRenderTarget`.
  - **Pass 2 (`rainGlassShader.ts`)**: Samples the offscreen scene texture through a procedural glass raindrop simulation (static micro-droplets, 2 sliding droplet layers with surface-tension hesitation, merging, tapering water trails, optical refraction with chromatic dispersion, selective glass blur, and a 16-point mouse-wipe ring buffer).
- Smoothly interpolates (`lerp`) all shader uniforms every frame so weather and time-of-day transitions never snap abruptly.

## 3. Weather & Time Engine (`src/services/`)
- `openMeteoService.ts`: Queries Open-Meteo Geocoding and Forecast APIs with 15-minute auto-refresh and cached fallback.
- `weatherMapping.ts`: Pure functions mapping WMO weather codes, wind, cloud cover, and sunrise/sunset timestamps to `WeatherCondition`, `TimeOfDayPhase`, and `EffectSettings`.

## 4. State & Control Panel UI (`src/store/`, `src/components/`)
- `useAppStore.ts`: Zustand store synchronizing UI state, Electron IPC broadcasts, and local storage fallback.
- Windows 11-inspired acrylic dark UI (`Home`, `Wallpaper Gallery`, `Weather`, `Effects`, `Displays`, `Performance`, `Settings`).
