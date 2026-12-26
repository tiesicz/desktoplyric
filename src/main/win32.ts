import type { BrowserWindow } from 'electron'
import koffi from 'koffi'

const user32 = koffi.load('user32.dll')
const shell32 = koffi.load('shell32.dll')
const dwmapi = koffi.load('dwmapi.dll')

const SetWindowPos = user32.func(
  'bool __stdcall SetWindowPos(intptr_t hWnd, intptr_t after, int x, int y, int cx, int cy, uint32_t flags)'
)
const EnumWindowsProc = koffi.proto('bool __stdcall EnumWindowsProc(intptr_t hwnd, intptr_t lParam)')
const EnumWindows = user32.func('bool __stdcall EnumWindows(EnumWindowsProc *cb, intptr_t lParam)')
const IsWindowVisible = user32.func('bool __stdcall IsWindowVisible(intptr_t hwnd)')
const IsIconic = user32.func('bool __stdcall IsIconic(intptr_t hwnd)')
const IsWindow = user32.func('bool __stdcall IsWindow(intptr_t hwnd)')
const ShowWindow = user32.func('bool __stdcall ShowWindow(intptr_t hwnd, int cmd)')
const GetWindow = user32.func('intptr_t __stdcall GetWindow(intptr_t hwnd, uint32_t cmd)')
const GetWindowLongPtrW = user32.func('intptr_t __stdcall GetWindowLongPtrW(intptr_t hwnd, int index)')
const GetClassNameW = user32.func('int __stdcall GetClassNameW(intptr_t hwnd, void *buf, int max)')
const GetWindowTextLengthW = user32.func('int __stdcall GetWindowTextLengthW(intptr_t hwnd)')
const GetWindowThreadProcessId = user32.func('uint32_t __stdcall GetWindowThreadProcessId(intptr_t hwnd, void *pid)')
const DwmGetWindowAttribute = dwmapi.func('int32_t __stdcall DwmGetWindowAttribute(intptr_t hwnd, uint32_t attr, void *val, uint32_t size)')
const SHQueryUserNotificationState = shell32.func('int32_t __stdcall SHQueryUserNotificationState(void *state)')

const HWND_BOTTOM = 1
const SWP_NOSIZE = 0x1, SWP_NOMOVE = 0x2, SWP_NOACTIVATE = 0x10
const SW_HIDE = 0, SW_SHOW = 5, SW_SHOWMINNOACTIVE = 7, SW_RESTORE = 9
const GW_OWNER = 4, GWL_EXSTYLE = -20, WS_EX_TOOLWINDOW = 0x80, DWMWA_CLOAKED = 14

export const hwnd = (win: BrowserWindow) => Number(win.getNativeWindowHandle().readBigUInt64LE(0))

/** Fenster ganz nach unten in der Z-Order: hinter alle Fenster, über das Wallpaper. */
export function sendToBottom(win: BrowserWindow): void {
  SetWindowPos(hwnd(win), HWND_BOTTOM, 0, 0, 0, 0, SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE)
}

function className(h: number): string {
  const buf = Buffer.alloc(512)
  const n = GetClassNameW(h, buf, 256)
  return buf.toString('utf16le', 0, n * 2)
}

function pidOf(h: number): number {
  const buf = Buffer.alloc(4)
  GetWindowThreadProcessId(h, buf)
  return buf.readUInt32LE(0)
}

function cloaked(h: number): boolean {
  const buf = Buffer.alloc(4)
  return DwmGetWindowAttribute(h, DWMWA_CLOAKED, buf, 4) === 0 && buf.readInt32LE(0) !== 0
}

/** Alle Top-Level-Fenster in Z-Order (oben zuerst) */
function topLevel(): number[] {
  const list: number[] = []
  EnumWindows((h: number) => { list.push(Number(h)); return true }, 0)
  return list
}

const SHELL = new Set(['Progman', 'WorkerW', 'Shell_TrayWnd', 'Shell_SecondaryTrayWnd'])

/** Was der Mond ausblenden würde (ohne etwas zu verändern) */
export function deskWindows(): { minimized: number[]; taskbars: number[] } {
  const all = topLevel()
  const minimized = all.filter((h) =>
    IsWindowVisible(h) && !IsIconic(h) && !GetWindow(h, GW_OWNER) &&
    !(Number(GetWindowLongPtrW(h, GWL_EXSTYLE)) & WS_EX_TOOLWINDOW) &&
    GetWindowTextLengthW(h) > 0 && !cloaked(h) &&
    pidOf(h) !== process.pid && !SHELL.has(className(h))
  )
  const taskbars = all.filter((h) => IsWindowVisible(h) && /^Shell_(Secondary)?TrayWnd$/.test(className(h)))
  return { minimized, taskbars }
}

/** Mond: sichtbare App-Fenster minimieren und Taskleisten verstecken; gibt zurück, was wiederherzustellen ist. */
export function clearDesk(): { minimized: number[]; taskbars: number[] } {
  const { minimized, taskbars } = deskWindows()
  minimized.forEach((h) => ShowWindow(h, SW_SHOWMINNOACTIVE))
  taskbars.forEach((h) => ShowWindow(h, SW_HIDE))
  return { minimized, taskbars }
}

/** Mond aus: Taskleisten zeigen, Fenster von unten nach oben wiederherstellen (Z-Order und Maximiert-Status bleiben). */
export function restoreDesk(saved: { minimized: number[]; taskbars: number[] }): void {
  saved.taskbars.forEach((h) => { if (IsWindow(h)) ShowWindow(h, SW_SHOW) })
  ;[...saved.minimized].reverse().forEach((h) => { if (IsWindow(h) && IsIconic(h)) ShowWindow(h, SW_RESTORE) })
}

/** true, wenn eine andere App im Vollbild läuft (Spiel, Präsentation, Video) */
export function otherAppFullscreen(): boolean {
  const buf = Buffer.alloc(4)
  if (SHQueryUserNotificationState(buf) !== 0) return false
  const s = buf.readInt32LE(0) // 2 = BUSY, 3 = D3D-Vollbild, 4 = Präsentation
  return s === 2 || s === 3 || s === 4
}
