<div align="center">
  <img src="assets/icon.svg" alt="Desktop Aura logo" width="128" />

  # Desktop Aura

  **Your desktop, a window to the universe.**

  Live space and cosmic wallpapers for Windows.
</div>

## Highlights

- **36 space wallpapers**: planets, nebulas, galaxies, stars, comets and cosmic phenomena, drawn and animated on your computer.
- **Your own pictures**: keep up to 6 custom images.
- **Gallery**: categories, search, favourites and a favourites slideshow.
- **Quick Intensity**: add rain, fog, wind, snow and lightning, and adjust brightness, colour, speed and blur.
- **Multiple monitors**: one wallpaper everywhere, or a different one on each.
- **Light on your computer**: pauses when the desktop is covered and lowers the frame rate on battery.

## Install

Windows 10 or 11 (64-bit).

1. Build the installer with `npm install` and then `npm run dist`.
2. Run `release/Desktop Aura Setup <version>.exe`. The installer is not signed, so Windows may warn you: choose **More info**, then **Run anyway**.
3. Open Desktop Aura, pick a wallpaper in the Gallery, then click **Apply Wallpaper** on Home.

The app keeps running in the system tray when you close its window.

## Development

```bash
npm install
npm run dev:electron
```

| Command | What it does |
|---|---|
| `npm run dev` | Preview the interface in a browser |
| `npm run dev:electron` | Run the full app in development |
| `npm run typecheck` | Check TypeScript |
| `npm test` | Run the unit tests |
| `npm run build` | Build the app |
| `npm run dist` | Make the Windows installer |
| `npm run previews` | Redraw the Gallery pictures |

## Documentation

- [Installation Guide](docs/INSTALLATION.md)
- [Architecture Overview](docs/ARCHITECTURE.md)
- [Asset Attribution](ATTRIBUTION.md)

## License

MIT — see [LICENSE](LICENSE).
