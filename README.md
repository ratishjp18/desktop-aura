# Desktop Aura

**Your desktop, a window to the universe.**

Desktop Aura is an open-source live wallpaper app for Windows. It puts animated space scenes behind your desktop icons and can layer real-world weather over them.

## Highlights

- **33 space wallpapers**: planets, nebulas, galaxies, stars, comets and cosmic phenomena, all drawn live by shaders, with blinking stars.
- **Your own pictures**: keep up to 6 custom images.
- **Gallery**: categories, search, favourites and a favourites slideshow.
- **Weather and glass rain**: real-time Open-Meteo data, raindrops, snow, fog and lightning, with time-of-day lighting.
- **Multiple monitors**: one wallpaper everywhere, or a different one on each.
- **Light on your computer**: pauses when the desktop is covered and lowers the frame rate on battery.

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
- `npm run previews` — Regenerate the Gallery preview pictures

## Documentation

- [Installation Guide](docs/INSTALLATION.md)
- [Architecture Overview](docs/ARCHITECTURE.md)
- [Asset Attribution](ATTRIBUTION.md)

## License

MIT — see [LICENSE](LICENSE).
