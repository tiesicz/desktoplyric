import { Vibrant } from 'node-vibrant/browser'
import { translate } from '../shared/i18n'
import { emptyState, progressAt, smoothMerge } from '../shared/playback'
import {
  defaultSettings, type Account, type ControlAction, type PlaybackState, type Settings, type Status, type Track, type TrackList
} from '../shared/types'

export const ui = $state({
  ready: false,
  displayId: '',
  settings: defaultSettings as Settings,
  account: { configured: false, loggedIn: false } as Account,
  playback: emptyState as PlaybackState,
  status: { battery: false, saver: false, paused: false, moon: false } as Status,
  settingsOpen: false,
  searchOpen: false,
  videoOpen: false,
  focus: false, // Fokus: nur Lyrics, Album-Karte und Player
  toast: ''
})

/** Oberflächentext in der gewählten Sprache; reagiert auf Umstellen */
export const tr = (text: string, vars?: Record<string, string | number>) => translate(ui.settings.language, text, vars)

export function dateText(d: Date, format: Settings['clock']['dateFormat']): string {
  if (format === 'none') return ''
  // Englisch: Schreibweise des Systems (US/UK), wenn es selbst englisch ist
  const loc = ui.settings.language === 'de' ? 'de-DE' : navigator.language.startsWith('en') ? navigator.language : 'en-GB'
  if (format === 'numeric') return d.toLocaleDateString(loc)
  if (format === 'long') return d.toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' })
  const short = d.toLocaleDateString(loc, { weekday: 'short', day: 'numeric', month: 'short' })
  return loc === 'de-DE' ? short.replace('.,', '').replace(/\.$/, '') : short // „Do 10. Dez“
}

/** Automatisch gefundenes Musikvideo zum aktuellen Song */
export const bg = $state({ autoIds: [] as string[], autoIndex: 0 })

/** Farben aus dem Cover: a/b fürs Randlicht, accent für Akzente der Oberfläche */
export const colors = $state({ a: '#7aa2ff', b: '#9b6bff', accent: '#ffffff' })
let colorCover = ''

async function updateColors(cover: string): Promise<void> {
  if (!cover || cover === colorCover) return
  colorCover = cover
  try {
    const p = await Vibrant.from(cover).getPalette()
    if (cover !== colorCover) return // inzwischen anderes Cover
    colors.a = p.Vibrant?.hex ?? p.LightVibrant?.hex ?? colors.a
    // helle Zweitfarbe: dunkle Töne wirken als Licht am Rand schlammig
    colors.b = p.LightVibrant?.hex ?? p.Muted?.hex ?? p.DarkVibrant?.hex ?? colors.b
    colors.accent = p.LightVibrant?.hex ?? p.Vibrant?.hex ?? '#ffffff'
  } catch { /* Cover nicht lesbar: letzte Farben bleiben */ }
}

/** Zuletzt gehörte Songs (auch ohne Spotify), neueste zuerst; bleibt über Neustarts */
export const history = $state<{ tracks: Track[] }>({ tracks: loadHistory() })
function loadHistory(): Track[] {
  try { return JSON.parse(localStorage.getItem('history') ?? '[]') } catch { return [] }
}
const sameSong = (a: Track, b: Track) => a.id === b.id || (a.title === b.title && a.artists === b.artists)
function remember(prev: Track | null, next: Track | null): void {
  if (!prev || (next && sameSong(prev, next))) return
  history.tracks = [prev, ...history.tracks.filter((t) => !sameSong(t, prev))].slice(0, 30)
  // Cover als data:-URL (Windows-Mediensitzung) nur im Speicher halten, nicht dauerhaft: zu groß
  const slim = history.tracks.map((t) => (t.cover.startsWith('data:') ? { ...t, cover: '' } : t))
  localStorage.setItem('history', JSON.stringify(slim))
}

/** Liste des Playlist-Panels (gewählte Quelle) und Warteschlange für den Cover-Flow */
export const lib = $state({ list: null as TrackList | null, loading: false, error: '', queue: [] as Track[] })

export async function loadList(): Promise<void> {
  if (!ui.account.loggedIn) return
  lib.loading = true
  const r = await window.api.trackList(ui.settings.listSource)
  lib.loading = false
  if (r.error) { lib.error = r.error; lib.list = null } else { lib.error = ''; lib.list = r.ok! }
}

export async function loadQueue(): Promise<void> {
  if (!ui.account.loggedIn) { lib.queue = []; return }
  const r = await window.api.trackList('queue')
  lib.queue = r.ok?.tracks ?? []
}

/** Gemeinsamer Takt für Fortschritt und Lyrics; App.svelte treibt ihn nur, solange etwas läuft. */
export const frame = $state({ now: Date.now() })

/** Song aus einer Liste abspielen; danach geht es in derselben Liste weiter. */
export function playFrom(list: TrackList, t: Track): Promise<void> {
  if (list.contextUri) return control('play', { context_uri: list.contextUri, offset: { uri: t.uri } })
  // lange Listen (z. B. 2000 Lieblingssongs): nur ab dem gewählten Song weiter, Spotify lehnt riesige Anfragen ab
  const i = Math.max(0, list.tracks.indexOf(t))
  return control('play', { uris: list.tracks.slice(i, i + 100).map((x) => x.uri), offset: { uri: t.uri } })
}

export async function init(): Promise<void> {
  const i = await window.api.init()
  Object.assign(ui, {
    settings: i.settings, account: i.account, playback: i.state, status: i.status, displayId: i.displayId, ready: true
  })
  window.api.onStatus((s) => { ui.status = s })
  updateColors(i.state.track?.cover ?? '')
  window.api.onState((s) => {
    remember(ui.playback.track, s.track)
    ui.playback = smoothMerge(ui.playback, s, Date.now())
    updateColors(s.track?.cover ?? '')
  })
  window.api.onSettings((s) => { ui.settings = s })
  window.api.onAccount((a) => { ui.account = a })
  window.api.onOpenSettings(() => { ui.settingsOpen = true })
}

let toastTimer: ReturnType<typeof setTimeout>
export function toast(msg: string): void {
  ui.toast = msg
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { ui.toast = '' }, 4500)
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  Object.assign(ui.settings, patch)
  // $state-Proxies lassen sich nicht über IPC klonen
  await window.api.setSettings($state.snapshot(patch) as Partial<Settings>)
}

/** Steuerbefehl mit optimistischer Anzeige; Fehler (z. B. kein Premium) als Hinweis. */
export async function control(action: ControlAction, arg?: unknown): Promise<void> {
  const p = ui.playback, now = Date.now()
  if (action === 'toggle') ui.playback = { ...p, isPlaying: !p.isPlaying, progressMs: progressAt(p, now), at: now }
  if (action === 'seek') ui.playback = { ...p, progressMs: arg as number, at: now }
  if (action === 'shuffle') ui.playback = { ...p, shuffle: !!arg }
  if (action === 'repeat') ui.playback = { ...p, repeat: arg as PlaybackState['repeat'] }
  if (action === 'like') ui.playback = { ...p, liked: !!arg }
  if (action === 'volume') ui.playback = { ...p, volume: arg as number }
  const r = await window.api.control(action, arg)
  if (r.error) { toast(r.error); ui.playback = p }
}

export async function connectSpotify(): Promise<void> {
  if (!ui.settings.clientId) { ui.settingsOpen = true; return }
  toast(tr('Browser geöffnet, bitte bei Spotify anmelden …'))
  const r = await window.api.login()
  toast(r.error ?? tr('Mit Spotify verbunden.'))
}
