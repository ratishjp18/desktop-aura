import koffi from 'koffi';

export interface WorkerWAttachResult {
  attached: boolean;
  workerWHandle: number;
  status: string;
}

interface User32Api {
  FindWindowW: (lpClassName: string | null, lpWindowName: string | null) => number;
  FindWindowExW: (
    hWndParent: number,
    hWndChildAfter: number,
    lpszClass: string | null,
    lpszWindow: string | null
  ) => number;
  SendMessageTimeoutW: (
    hWnd: number,
    msg: number,
    wParam: number,
    lParam: number,
    fuFlags: number,
    uTimeout: number,
    lpdwResult: Buffer
  ) => number;
  SetParent: (hWndChild: number, hWndNewParent: number) => number;
  SetWindowPos: (
    hWnd: number,
    hWndInsertAfter: number,
    x: number,
    y: number,
    cx: number,
    cy: number,
    uFlags: number
  ) => number;
  IsWindow: (hWnd: number) => number;
  GetForegroundWindow: () => number;
  GetWindowRect: (hWnd: number, rectBuf: Buffer) => number;
  GetClassNameW: (hWnd: number, lpClassName: Buffer, nMaxCount: number) => number;
  EnumWindows: (cb: unknown, lParam: number) => number;
  SystemParametersInfoW: (
    uiAction: number,
    uiParam: number,
    pvParam: unknown,
    fWinIni: number
  ) => number;
}

let user32: User32Api | null = null;
let enumCallbackProto: unknown = null;

function ensureUser32(): User32Api | null {
  if (process.platform !== 'win32') return null;
  if (user32) return user32;

  try {
    const lib = koffi.load('user32.dll');
    enumCallbackProto = koffi.proto('bool __stdcall EnumWindowsProc(uintptr hwnd, uintptr lParam)');

    user32 = {
      FindWindowW: lib.func('uintptr __stdcall FindWindowW(str16 lpClassName, str16 lpWindowName)'),
      FindWindowExW: lib.func(
        'uintptr __stdcall FindWindowExW(uintptr hWndParent, uintptr hWndChildAfter, str16 lpszClass, str16 lpszWindow)'
      ),
      SendMessageTimeoutW: lib.func(
        'uintptr __stdcall SendMessageTimeoutW(uintptr hWnd, uint32 Msg, uintptr wParam, uintptr lParam, uint32 fuFlags, uint32 uTimeout, void *lpdwResult)'
      ),
      SetParent: lib.func('uintptr __stdcall SetParent(uintptr hWndChild, uintptr hWndNewParent)'),
      SetWindowPos: lib.func(
        'bool __stdcall SetWindowPos(uintptr hWnd, uintptr hWndInsertAfter, int32 X, int32 Y, int32 cx, int32 cy, uint32 uFlags)'
      ),
      IsWindow: lib.func('bool __stdcall IsWindow(uintptr hWnd)'),
      GetForegroundWindow: lib.func('uintptr __stdcall GetForegroundWindow()'),
      GetWindowRect: lib.func('bool __stdcall GetWindowRect(uintptr hWnd, void *lpRect)'),
      GetClassNameW: lib.func('int32 __stdcall GetClassNameW(uintptr hWnd, void *lpClassName, int32 nMaxCount)'),
      EnumWindows: lib.func('bool __stdcall EnumWindows(EnumWindowsProc *lpEnumFunc, uintptr lParam)'),
      SystemParametersInfoW: lib.func(
        'bool __stdcall SystemParametersInfoW(uint32 uiAction, uint32 uiParam, void *pvParam, uint32 fWinIni)'
      ),
    };
    return user32;
  } catch {
    return null;
  }
}

/**
 * Finds the Windows WorkerW window positioned behind desktop icons (SHELLDLL_DefView).
 * Supports both:
 * - Windows 11 24H2+ (WorkerW is a child of Progman behind SHELLDLL_DefView)
 * - Windows 10 / 11 <=23H2 (WorkerW is a top-level sibling after the window holding SHELLDLL_DefView)
 */
export function findWorkerW(): number {
  const api = ensureUser32();
  if (!api || !enumCallbackProto) return 0;

  const progman = api.FindWindowW('Progman', null);
  if (!progman) return 0;

  // Send 0x052C to Progman to spawn WorkerW behind desktop icons
  const resultBuf = Buffer.alloc(8);
  api.SendMessageTimeoutW(progman, 0x052c, 0x000d, 0x0001, 0x0000, 1000, resultBuf);

  // 1. Windows 11 24H2+ check: WorkerW is spawned as a child of Progman
  const progmanChildWorkerW = api.FindWindowExW(progman, 0, 'WorkerW', null);
  if (progmanChildWorkerW) {
    // Ensure SHELLDLL_DefView (desktop icons) stays above WorkerW
    const shellView = api.FindWindowExW(progman, 0, 'SHELLDLL_DefView', null);
    if (shellView) {
      // HWND_TOP = 0, SWP_NOMOVE (0x0002) | SWP_NOSIZE (0x0001) | SWP_NOACTIVATE (0x0010)
      api.SetWindowPos(shellView, 0, 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010);
    }
    return progmanChildWorkerW;
  }

  // 2. Classic Windows 10 / 11 <=23H2: top-level sibling WorkerW
  let workerW = 0;
  const cb = koffi.register((hwnd: number) => {
    const shellView = api.FindWindowExW(hwnd, 0, 'SHELLDLL_DefView', null);
    if (shellView) {
      workerW = api.FindWindowExW(0, hwnd, 'WorkerW', null);
      if (workerW) {
        return false; // stop enumerating
      }
    }
    return true;
  }, koffi.pointer(enumCallbackProto as koffi.IKoffiCType));

  try {
    api.EnumWindows(cb, 0);
  } finally {
    koffi.unregister(cb);
  }

  return workerW;
}

/**
 * Attaches an Electron BrowserWindow's native HWND to the Windows WorkerW layer.
 */
export function attachWindowToWorkerW(
  hwndBuffer: Buffer,
  x: number,
  y: number,
  width: number,
  height: number
): WorkerWAttachResult {
  const api = ensureUser32();
  if (!api) {
    return {
      attached: false,
      workerWHandle: 0,
      status: 'Fallback: Windows User32 FFI unavailable',
    };
  }

  const workerW = findWorkerW();
  if (!workerW) {
    return {
      attached: false,
      workerWHandle: 0,
      status: 'Fallback: WorkerW not found (running in safe desktop-behind mode)',
    };
  }

  const hwnd = Number(hwndBuffer.readBigUInt64LE(0));
  api.SetParent(hwnd, workerW);
  // SWP_NOACTIVATE (0x0010) | SWP_SHOWWINDOW (0x0040)
  api.SetWindowPos(hwnd, 0, x, y, width, height, 0x0010 | 0x0040);

  return {
    attached: true,
    workerWHandle: workerW,
    status: 'Attached to Windows Desktop (WorkerW)',
  };
}

/**
 * Detaches a window from WorkerW back to top-level desktop.
 */
export function detachFromWorkerW(hwndBuffer: Buffer): void {
  const api = ensureUser32();
  if (!api) return;
  try {
    const hwnd = Number(hwndBuffer.readBigUInt64LE(0));
    api.SetParent(hwnd, 0);
  } catch {
    // ignore if window already destroyed
  }
}

/**
 * Checks whether a WorkerW handle is still valid (returns false if Explorer restarted).
 */
export function isWorkerWValid(workerWHandle: number): boolean {
  const api = ensureUser32();
  if (!api || !workerWHandle) return false;
  return Boolean(api.IsWindow(workerWHandle));
}

/**
 * Triggers Windows to refresh the user's original desktop wallpaper.
 */
export function refreshOriginalDesktopWallpaper(): void {
  const api = ensureUser32();
  if (!api) return;
  try {
    // SPI_SETDESKWALLPAPER = 0x0014, SPIF_SENDCHANGE = 0x0002
    api.SystemParametersInfoW(0x0014, 0, null, 0x0002);
  } catch {
    // ignore
  }
}

/** Windows' own screens. They fill the monitor briefly, but the wallpaper should keep moving. */
const SHELL_WINDOW_CLASSES = new Set([
  'Progman',
  'WorkerW',
  'Shell_TrayWnd',
  'Shell_SecondaryTrayWnd',
  'NotifyIconOverflowWindow',
  'XamlExplorerHostIslandWindow', // Alt+Tab and Task View on Windows 11
  'MultitaskingViewFrame', // Alt+Tab and Task View on Windows 10
  'TaskSwitcherWnd',
  'ForegroundStaging', // shown for a moment while switching windows
  'Windows.UI.Core.CoreWindow', // Start, Search and notification panels
]);

/**
 * Detects whether the current foreground window covers an entire monitor (fullscreen app/game).
 */
export function isForegroundFullscreen(
  displays: Array<{ bounds: { x: number; y: number; width: number; height: number } }>,
  ownHwnds: number[]
): boolean {
  const api = ensureUser32();
  if (!api) return false;

  const fg = api.GetForegroundWindow();
  if (!fg || ownHwnds.includes(fg)) return false;

  const clsBuf = Buffer.alloc(128);
  const clsLen = api.GetClassNameW(fg, clsBuf, 64);
  if (clsLen > 0) {
    const className = clsBuf.toString('utf16le', 0, clsLen * 2);
    if (SHELL_WINDOW_CLASSES.has(className)) return false;
  }

  const rectBuf = Buffer.alloc(16);
  if (!api.GetWindowRect(fg, rectBuf)) return false;

  const left = rectBuf.readInt32LE(0);
  const top = rectBuf.readInt32LE(4);
  const right = rectBuf.readInt32LE(8);
  const bottom = rectBuf.readInt32LE(12);
  const w = right - left;
  const h = bottom - top;

  return displays.some(
    (d) =>
      left <= d.bounds.x + 2 &&
      top <= d.bounds.y + 2 &&
      w >= d.bounds.width - 4 &&
      h >= d.bounds.height - 4
  );
}
