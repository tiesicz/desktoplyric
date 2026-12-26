import type { Lang } from './i18n'

export type Mode = 'desktop' | 'fullscreen'
export type Repeat = 'off' | 'context' | 'track'

export interface Track {
  id: string
  uri?: string
  title: string
  artists: string
  album: string
  cover: string // https- oder data-URL
  durationMs: number
}

export interface Caps {
  seek: boolean
  shuffle: boolean
  repeat: boolean
  volume: boolean
  like: boolean
  devices: boolean
}

export interface PlaybackState {
  source: 'spotify' | 'system' | 'none'
  app?: string
  track: Track | null
  isPlaying: boolean
  progressMs: number
  at: number // Date.now(), zu dem progressMs galt
  shuffle: boolean
  repeat: Repeat
  volume: number | null
  liked: boolean | null
  device: string | null
  caps: Caps
}

export interface Settings {
  language: Lang
  clientId: string
  mode: Mode
  /** Display-id des Bildschirms für DesktopLyric; '' = Hauptmonitor */
  display: string
  clock: {
    h24: boolean; seconds: boolean; size: number; color: string; opacity: number
    font: string
    autoColor: boolean // Farbe aus dem Albumcover statt fester Farbe
    dateFormat: 'short' | 'long' | 'numeric' | 'none'
    style: 'glass' | 'classic' // glass: hohe Glas-Ziffern wie auf dem Sperrbildschirm
    stretch: number // zusätzliche Streckung in der Höhe, 0.6..2.5 (Ziehgriff an der Uhr)
  }
  visible: { clock: boolean; album: boolean; player: boolean; playlist: boolean; lyrics: boolean }
  /** Versatz in px; w/h = Fenstergröße beim Speichern (fehlt bei alten Einträgen) */
  positions: Record<string, { x: number; y: number; w?: number; h?: number }>
  /** Quelle des Playlist-Panels: 'queue' | 'recent' | 'liked' | 'playlist:<id>' */
  listSource: string
  lyrics: {
    style: LyricStyle; fonts: Record<LyricStyle, string>; size: number
    color: 'cover' | 'white' | 'custom'
    custom: string
    tilt: boolean // angewinkelt zur Mitte
  }
  /** Pro Song (Track-id): gewählte LRCLIB-id und Timing-Offset in ms (+ = später) */
  lyricsPrefs: Record<string, { id?: number; offset?: number }>
  glow: {
    enabled: boolean
    style: GlowStyle
    thickness: number // px
    blur: number // px
    intensity: number // 0.2..2
    position: 'all' | 'bottom' | 'top' | 'corners'
    colors: 'cover' | 'custom' | 'rainbow'
    c1: string // eigener Farbverlauf
    c2: string
    /** Display-id → an/aus. Hauptmonitor ist an, solange nicht false; weitere Monitore nur bei true. */
    displays: Record<string, boolean>
  }
  background: {
    /** video: Musikvideo zum Song, sonst `fallback` */
    mode: 'video' | BgFallback
    fallback: BgFallback
    file: string // eigenes Bild/Video (Pfad)
    youtubeKey: string // optional, für die automatische Videosuche
    dim: number // Abdunklung 0..0.8
    blur: number // Unschärfe des Covers in px, 0 = scharf
    motion: boolean // Cover/Farbverlauf bewegt sich langsam
  }
  /** Pro Song (Track-id): YouTube-Video-id; '' = bewusst kein Video */
  bgPrefs: Record<string, string>
  /** Sparmodus im Akkubetrieb */
  saver: boolean
  /** Im Desktop-Modus ausblenden, solange eine andere App im Vollbild läuft */
  autoHide: boolean
  /** Ansicht: Cover-Flow oder Lyrics mit Album-Karte (Punkte unten) */
  layout: Layout
  look: {
    glass: boolean // Apple Glass (Milchglas) oder komplett transparent
    accentFromCover: boolean
    panelOpacity: number // 0..1, Deckkraft des Glases
    effects: boolean // Pop-/Federeffekte beim Hovern und Songwechsel
    tilt: boolean // Seitenpanels zur Mitte angewinkelt
    accent: string // feste Akzentfarbe, wenn nicht aus dem Cover
  }
  /** Cover-Flow und Kreis */
  flow: {
    size: number // Faktor 0.6..1.6
    sides: number // Cover je Seite (Cover-Flow) bzw. halber Kreis
    reflection: boolean
  }
  themes: Record<string, Theme>
  /** Einstellungs-Version für einmalige Umstellungen */
  version: number
}

export const layouts = ['flow', 'circle', 'lyrics'] as const
export type Layout = (typeof layouts)[number]
export const layoutNames: Record<Layout, string> = { flow: 'Cover-Flow', circle: 'Kreis', lyrics: 'Lyrics' }

export const bgNames = {
  video: 'Musikvideo', cover: 'Cover', gradient: 'Farbverlauf aus dem Cover', custom: 'Eigenes Bild/Video', transparent: 'Transparent'
} as const
export type BgFallback = Exclude<keyof typeof bgNames, 'video'>

/** Speicherbares Aussehen (ohne Zugangsdaten und Song-Zuordnungen) */
export type Theme = Pick<Settings, 'clock' | 'visible' | 'positions' | 'lyrics' | 'glow' | 'layout' | 'look' | 'flow'> & {
  background: Omit<Settings['background'], 'youtubeKey'>
}
export const themeKeys = ['clock', 'visible', 'positions', 'lyrics', 'glow', 'background', 'layout', 'look', 'flow'] as const

/** Laufzeitstatus aus dem Hauptprozess */
export interface Status {
  battery: boolean
  saver: boolean // Sparmodus gerade aktiv
  paused: boolean // andere App im Vollbild
  moon: boolean
}

export interface VideoHit {
  id: string
  title: string
  channel: string
  thumb: string
}

export const glowStyles = ['aurora', 'wave', 'pulse', 'soft', 'neon'] as const
export type GlowStyle = (typeof glowStyles)[number]

export interface DisplayInfo {
  id: string
  label: string
  primary: boolean
}

export const lyricStyles = ['karaoke', 'typewriter', 'neon', 'echo', 'glitch', 'cinema'] as const
export type LyricStyle = (typeof lyricStyles)[number]

export const defaultSettings: Settings = {
  language: 'en', // beim ersten Start: Sprache von Windows (loadSettings)
  clientId: '',
  mode: 'desktop',
  display: '',
  clock: {
    h24: true, seconds: false, size: 160, color: '#ffffff', opacity: 0.92,
    font: 'Bahnschrift Light Condensed', autoColor: true, dateFormat: 'short', style: 'glass', stretch: 1
  },
  visible: { clock: true, album: true, player: true, playlist: true, lyrics: true },
  positions: {},
  listSource: 'queue',
  lyrics: {
    style: 'karaoke',
    size: 44,
    color: 'cover',
    custom: '#7cff6b',
    tilt: true,
    fonts: {
      karaoke: 'Segoe UI Variable Display', typewriter: 'Consolas', neon: 'Bahnschrift',
      echo: 'Segoe UI Variable Display', glitch: 'Bahnschrift', cinema: 'Georgia'
    }
  },
  lyricsPrefs: {},
  glow: { enabled: true, style: 'aurora', thickness: 140, blur: 24, intensity: 1, position: 'all', colors: 'cover', c1: '#ff2d95', c2: '#3d7bff', displays: {} },
  background: { mode: 'video', fallback: 'cover', file: '', youtubeKey: '', dim: 0.35, blur: 70, motion: true },
  bgPrefs: {},
  saver: true,
  autoHide: false,
  layout: 'flow',
  look: { glass: true, accentFromCover: true, panelOpacity: 0.5, effects: true, tilt: true, accent: '#ffffff' },
  flow: { size: 1, sides: 3, reflection: true },
  themes: {},
  version: 2
}

export interface Lyrics {
  id: number
  synced: string | null
  plain: string | null
  instrumental: boolean
}

export interface LyricsHit {
  id: number
  title: string
  artist: string
  album: string
  durationS: number
  synced: boolean
  instrumental: boolean
}

export interface TrackList {
  source: string
  name: string
  contextUri?: string // Playlist: wird mit Offset abgespielt, damit es danach weitergeht
  tracks: Track[]
}

/** Playlist, Album oder Künstler (Dropdown und Suchtreffer) */
export interface Card {
  id: string
  name: string
  sub: string
  uri: string
  cover: string
}

export interface SearchResults {
  tracks: Track[]
  albums: Card[]
  artists: Card[]
}

export interface Account {
  configured: boolean
  loggedIn: boolean
  name?: string
  premium?: boolean
}

export interface Device {
  id: string
  name: string
  type: string
  active: boolean
}

export type ControlAction =
  | 'toggle' | 'next' | 'previous' | 'seek' | 'shuffle' | 'repeat'
  | 'volume' | 'like' | 'transfer' | 'play' | 'queue'

export interface Result<T = unknown> {
  ok?: T
  error?: string
}
