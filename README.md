# Weather Aura

**Weather Aura** is a premium open-source Windows live wallpaper application that transforms your desktop into a living glass window responding to real-world weather, time of day, and seasonal atmosphere.

## Highlights

- **Flagship Procedural Raindrop Shader**: Multi-layered sliding water droplets with surface-tension stick-slip motion, droplet merging, tapering water trails, optical refraction with chromatic dispersion, selective glass blur, and interactive mouse wiping.
- **Full Weather Suite**: Procedural branching lightning with environmental illumination, multi-layer depth-of-field snow, volumetric-style drifting fog, sun rays, and dynamic night cityscapes.
- **10 Modular Procedural Scenes**:
  1. Rainy Metropolitan Skyline *(Flagship)*
  2. Cyberpunk Neon City
  3. Misty Mountains
  4. Forest Cabin
  5. Ocean Horizon
  6. Cozy Apartment Window
  7. Japanese Street at Night
  8. Snow-Covered Mountain Village
  9. Minimal Gradient Sky
  10. Custom User-Uploaded Wallpaper
- **Real-Time Open-Meteo Integration**: City search, optional location detection, 15-minute auto-refresh, cached offline fallback, and smooth parameter interpolation.
- **Dynamic Time of Day**: Smooth transitions across Dawn, Sunrise, Morning, Afternoon, Golden Hour, Sunset, Blue Hour, Night, and Midnight using local sunrise/sunset data.
- **Windows Desktop Integration**: Attaches behind desktop icons via Windows `WorkerW` (`user32.dll` via Koffi FFI), recovers automatically if Windows Explorer restarts, supports multiple monitors, and includes a safe fallback mode.
- **Windows 11-Inspired Control Panel**: Dark translucent acrylic UI with live interactive preview, system tray controls, performance telemetry, smart pause (fullscreen apps, games, display off), and wallpaper playlists.

## Quick Start

```bash
npm install
npm run dev:electron
```

## Scripts

- `npm run dev` — Run Vite renderer in browser preview mode
- `npm run dev:electron` — Run full Electron app in development
- `npm run typecheck` — TypeScript check for renderer and Electron main
- `npm test` — Run unit tests (Vitest)
- `npm run build` — Build production renderer and Electron main
- `npm run dist` — Package Windows NSIS installer via `electron-builder`

## Documentation

- [Installation Guide](docs/INSTALLATION.md)
- [Architecture Overview](docs/ARCHITECTURE.md)
- [Asset Attribution](ATTRIBUTION.md)

## License

MIT — see [LICENSE](LICENSE).
