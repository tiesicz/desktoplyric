import { app } from 'electron'
import { autoUpdater } from 'electron-updater'
import { tr } from './settings'

/** Updates aus dem in package.json (build.publish) eingetragenen Ort: im Hintergrund laden,
 *  beim nächsten Beenden installieren. Ohne publish-Eintrag (keine app-update.yml) passiert nichts. */
let state: { text: string; vars?: Record<string, string | number>; kind?: 'busy' | 'ready' } = { text: '' }
let onChange = () => {}

export const updateState = () => tr(state.text, state.vars)
export const updateBusy = () => state.kind === 'busy'

export function startUpdates(changed: () => void): void {
  onChange = changed
  if (!app.isPackaged) return
  const set = (text: string, kind?: 'busy' | 'ready', vars?: Record<string, string | number>) => { state = { text, kind, vars }; onChange() }
  autoUpdater.on('checking-for-update', () => set('Suche nach Updates …', 'busy'))
  autoUpdater.on('update-not-available', () => set('Aktuell'))
  autoUpdater.on('download-progress', (p) => set('Update lädt … {p} %', 'busy', { p: Math.round(p.percent) }))
  autoUpdater.on('update-downloaded', (i) => set('Update {v} bereit – jetzt neu starten', 'ready', { v: i.version }))
  autoUpdater.on('error', (e) => {
    console.warn('[update]', e.message)
    set(e.message.includes('app-update.yml') ? 'Updates: noch keine Quelle eingerichtet' : 'Update-Suche fehlgeschlagen')
  })
  checkNow()
  setInterval(checkNow, 4 * 60 * 60 * 1000)
}

export function checkNow(): void {
  if (!app.isPackaged) return
  autoUpdater.checkForUpdatesAndNotify().catch(() => { /* über 'error' gemeldet */ })
}

export const updateReady = () => state.kind === 'ready'
export const installNow = () => autoUpdater.quitAndInstall()
