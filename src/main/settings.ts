import { app } from 'electron'
import { copyFileSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { translate } from '../shared/i18n'
import { defaultSettings, type Settings } from '../shared/types'

const file = () => join(app.getPath('userData'), 'settings.json')
let current: Settings = defaultSettings

export const tr = (text: string, vars?: Record<string, string | number>) => translate(current.language, text, vars)

export function loadSettings(): Settings {
  let saved: Partial<Settings> = {}
  try {
    saved = JSON.parse(readFileSync(file(), 'utf8'))
  } catch (e) {
    // Kaputte Datei sichern statt still zu überschreiben
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') copyFileSync(file(), file() + '.broken')
  }
  current = {
    ...defaultSettings, ...saved,
    language: saved.language ?? (app.getLocale().startsWith('de') ? 'de' : 'en'),
    clock: { ...defaultSettings.clock, ...saved.clock },
    visible: { ...defaultSettings.visible, ...saved.visible },
    positions: { ...saved.positions },
    lyrics: {
      ...defaultSettings.lyrics, ...saved.lyrics,
      fonts: { ...defaultSettings.lyrics.fonts, ...saved.lyrics?.fonts }
    },
    lyricsPrefs: { ...saved.lyricsPrefs },
    glow: { ...defaultSettings.glow, ...saved.glow, displays: { ...saved.glow?.displays } },
    background: { ...defaultSettings.background, ...saved.background },
    bgPrefs: { ...saved.bgPrefs },
    look: { ...defaultSettings.look, ...saved.look },
    flow: { ...defaultSettings.flow, ...saved.flow },
    themes: { ...saved.themes }
  }
  // v2: neues Design – Musikvideo, Uhrfarbe aus dem Cover, nicht mehr selbst ausblenden
  if ((saved.version ?? 1) < 2 && Object.keys(saved).length) {
    current.background = { ...current.background, mode: 'video' }
    current.clock = { ...current.clock, autoColor: true }
    current.autoHide = false
    current.positions = {} // altes Layout passt nicht mehr
    current.version = 2
    updateSettings({}) // sofort speichern, sonst greift die Umstellung bei jedem Start
  }
  return current
}

export const getSettings = () => current

/** Flaches Merge auf oberster Ebene; verschachtelte Objekte werden komplett ersetzt. */
export function updateSettings(patch: Partial<Settings>): Settings {
  current = { ...current, ...patch }
  const tmp = file() + '.tmp'
  writeFileSync(tmp, JSON.stringify(current, null, 2))
  renameSync(tmp, file())
  return current
}
