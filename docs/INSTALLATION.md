# Installation Guide

## System Requirements

- **OS**: Windows 10 (1903+) or Windows 11 (64-bit)
- **GPU**: DirectX 11 / WebGL 2 compatible graphics adapter (integrated or discrete)
- **Node.js** *(for building from source)*: Node.js 20+ LTS

## Installing from Release Installer

1. Download the `Desktop Aura Setup x.x.x.exe` installer from the Releases page (or build it locally with `npm run dist`).
2. Run the installer and follow the setup wizard.
3. Launch **Desktop Aura** from the Start Menu or Desktop shortcut.
4. Click **Apply Wallpaper** on the Home screen to attach the live shader to your Windows desktop.

## Building from Source

```bash
git clone https://github.com/your-org/desktop-aura.git
cd desktop-aura
npm install
npm run build
npm run dist
```

The NSIS installer will be output to `release/`.

## Windows Desktop Integration & Compatibility Notes

Desktop Aura uses the Windows `Progman` / `WorkerW` window hierarchy (`0x052C` message + `SetParent`) to render behind desktop icons while keeping icons and the taskbar fully interactive.

- **Explorer Restarts**: If `explorer.exe` restarts, Desktop Aura detects the invalidated `WorkerW` handle within 4 seconds and automatically re-attaches.
- **Fallback Mode**: On certain Windows 11 Insider/24H2 configurations or third-party desktop shell replacements where `WorkerW` is unavailable, Desktop Aura automatically falls back to a safe desktop-behind window mode without crashing, and you can always use **Windowed Preview Mode** or **Restore Original Wallpaper** at any time.
- **Restoring Original Wallpaper**: Click **Restore Original** in the Control Panel or right-click the **System Tray** icon and choose **Restore Original Wallpaper**.
