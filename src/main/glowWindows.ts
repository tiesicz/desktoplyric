import { BrowserWindow, screen, type WebContents } from 'electron'
import { join } from 'node:path'
import type { DisplayInfo, Settings } from '../shared/types'
import { sendToBottom } from './win32'

/** Reine Randlicht-Fenster für weitere Monitore (nicht klickbar, ganz unten). */
const wins = new Map<number, BrowserWindow>()

export const glowWindows = () => [...wins.values()].filter((w) => !w.isDestroyed())

/** Bildschirm des Hauptfensters: der gewählte, sonst (nicht angesteckt / keiner gewählt) der Hauptmonitor */
export function mainDisplay(s: Settings): Electron.Display {
  return screen.getAllDisplays().find((d) => String(d.id) === s.display) ?? screen.getPrimaryDisplay()
}

export function displayIdOf(sender: WebContents, s: Settings): string {
  for (const [id, w] of wins) if (!w.isDestroyed() && w.webContents === sender) return String(id)
  return String(mainDisplay(s).id)
}

/** primary = Bildschirm des Hauptfensters (dort ist das Randlicht an, solange nicht abgeschaltet) */
export function displays(s: Settings): DisplayInfo[] {
  const main = mainDisplay(s).id
  return screen.getAllDisplays().map((d, i) => ({
    id: String(d.id), primary: d.id === main,
    label: `${d.label || `Monitor ${i + 1}`} (${d.size.width}×${d.size.height})`
  }))
}

export function syncGlowWindows(s: Settings): void {
  const primary = mainDisplay(s).id
  const wanted = new Set(
    s.glow.enabled ? screen.getAllDisplays().filter((d) => d.id !== primary && s.glow.displays[d.id] === true) : []
  )
  for (const [id, w] of wins) {
    if (![...wanted].some((d) => d.id === id)) { if (!w.isDestroyed()) w.destroy(); wins.delete(id) }
  }
  for (const d of wanted) {
    const existing = wins.get(d.id)
    if (existing && !existing.isDestroyed()) { existing.setBounds(d.bounds); continue }
    const w = new BrowserWindow({
      ...d.bounds,
      frame: false, transparent: true, backgroundColor: '#00000000', resizable: false,
      skipTaskbar: true, hasShadow: false, focusable: false, show: false,
      webPreferences: { preload: join(__dirname, '../preload/index.js') }
    })
    w.setIgnoreMouseEvents(true)
    w.once('ready-to-show', () => { w.showInactive(); sendToBottom(w) })
    if (process.env.ELECTRON_RENDERER_URL) w.loadURL(process.env.ELECTRON_RENDERER_URL + '#glow')
    else w.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'glow' })
    wins.set(d.id, w)
  }
}
