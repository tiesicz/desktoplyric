import { app, Menu, nativeImage, Tray, type NativeImage } from 'electron'
import type { Mode, Track } from '../shared/types'
import { tr } from './settings'
import { checkNow, installNow, updateBusy, updateReady, updateState } from './updater'

export interface TrayHandlers {
  isVisible(): boolean
  toggleVisible(): void
  mode(): Mode
  setMode(m: Mode): void
  openSettings(): void
  loggedIn(): boolean
  login(): void
  logout(): void
  moon(): boolean
  toggleMoon(): void
}

let tray: Tray | null = null
let h: TrayHandlers
let coverKey = ''

/** Weißer Punkt als Icon, solange kein Cover da ist (kein Asset nötig). */
function dotIcon(): NativeImage {
  const s = 32, buf = Buffer.alloc(s * s * 4)
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const a = Math.round(Math.max(0, Math.min(1, 11 - Math.hypot(x - 15.5, y - 15.5))) * 255)
    buf.fill(a, (y * s + x) * 4, (y * s + x) * 4 + 4) // BGRA, vormultipliziert
  }
  return nativeImage.createFromBitmap(buf, { width: s, height: s })
}

export function createTray(handlers: TrayHandlers): void {
  h = handlers
  tray = new Tray(dotIcon())
  tray.setToolTip(app.getName())
  tray.on('click', () => h.toggleVisible())
  refreshTray()
}

export function refreshTray(): void {
  if (!tray) return
  const mode = h.mode()
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: h.isVisible() ? tr('Verstecken') : tr('Anzeigen'), click: () => h.toggleVisible() },
    { type: 'separator' },
    { label: tr('Desktop-Modus'), type: 'radio', checked: mode === 'desktop', click: () => h.setMode('desktop') },
    { label: tr('Vollbild'), type: 'radio', checked: mode === 'fullscreen', click: () => h.setMode('fullscreen') },
    { type: 'separator' },
    { label: tr('Aufgeräumter Schreibtisch'), type: 'checkbox', checked: h.moon(), click: () => h.toggleMoon() },
    { type: 'separator' },
    { label: tr('Einstellungen …'), click: () => h.openSettings() },
    h.loggedIn()
      ? { label: tr('Von Spotify abmelden'), click: () => h.logout() }
      : { label: tr('Mit Spotify verbinden'), click: () => h.login() },
    {
      label: tr('Mit Windows starten'), type: 'checkbox',
      checked: app.getLoginItemSettings().openAtLogin,
      click: (item) => app.setLoginItemSettings({ openAtLogin: item.checked })
    },
    { type: 'separator' },
    updateReady()
      ? { label: updateState(), click: () => installNow() }
      : { label: updateState() || tr('Nach Updates suchen'), enabled: !updateBusy(), click: () => checkNow() },
    { label: tr('Beenden'), click: () => app.quit() }
  ]))
}

/** Tray-Icon zeigt das aktuelle Cover, Tooltip den Titel. */
export async function setTrayTrack(track: Track | null): Promise<void> {
  if (!tray) return
  tray.setToolTip(track ? `${track.title} – ${track.artists}`.slice(0, 127) : app.getName())
  const key = track?.cover ?? ''
  if (key === coverKey) return
  coverKey = key
  let img = dotIcon()
  try {
    if (key.startsWith('data:')) img = nativeImage.createFromDataURL(key)
    else if (key) img = nativeImage.createFromBuffer(Buffer.from(await (await fetch(key)).arrayBuffer()))
  } catch { /* Cover nicht ladbar: Punkt bleibt */ }
  if (key === coverKey && !img.isEmpty()) tray.setImage(img.resize({ width: 32, height: 32, quality: 'best' }))
}
