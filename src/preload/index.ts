import { contextBridge, ipcRenderer } from 'electron'
import type {
  Account, Card, ControlAction, Device, DisplayInfo, Lyrics, LyricsHit, PlaybackState, Result, SearchResults, Settings, Status, Track, TrackList, VideoHit
} from '../shared/types'

function on<T>(channel: string) {
  return (cb: (v: T) => void) => {
    const f = (_e: unknown, v: T) => cb(v)
    ipcRenderer.on(channel, f)
    return () => { ipcRenderer.off(channel, f) }
  }
}

const api = {
  init: () => ipcRenderer.invoke('init') as Promise<{
    settings: Settings; account: Account; state: PlaybackState; status: Status; displayId: string
  }>,
  displays: () => ipcRenderer.invoke('displays') as Promise<Result<DisplayInfo[]>>,
  onState: on<PlaybackState>('state'),
  onSettings: on<Settings>('settings'),
  onAccount: on<Account>('account'),
  onOpenSettings: on<void>('open-settings'),
  setSettings: (patch: Partial<Settings>) => ipcRenderer.invoke('settings:set', patch) as Promise<Settings>,
  control: (action: ControlAction, arg?: unknown) => ipcRenderer.invoke('control', action, arg) as Promise<Result>,
  devices: () => ipcRenderer.invoke('devices') as Promise<Result<Device[]>>,
  playlists: () => ipcRenderer.invoke('lib:playlists') as Promise<Result<Card[]>>,
  trackList: (source: string) => ipcRenderer.invoke('lib:list', source) as Promise<Result<TrackList>>,
  search: (q: string) => ipcRenderer.invoke('lib:search', q) as Promise<Result<SearchResults>>,
  hide: () => ipcRenderer.send('hide'),
  quit: () => ipcRenderer.send('quit'),
  onStatus: on<Status>('status'),
  moon: () => ipcRenderer.invoke('moon') as Promise<Result<boolean>>,
  pickBackground: () => ipcRenderer.invoke('bg:pick') as Promise<Result<string>>,
  findVideos: (t: Track, artistOnly = false) => ipcRenderer.invoke('yt:find', t, artistOnly) as Promise<Result<VideoHit[]>>,
  lyrics: (t: Track, id?: number) => ipcRenderer.invoke('lyrics:get', t, id) as Promise<Result<Lyrics | null>>,
  lyricsAlternatives: (t: Track) => ipcRenderer.invoke('lyrics:alts', t) as Promise<Result<LyricsHit[]>>,
  login: () => ipcRenderer.invoke('login') as Promise<Result>,
  logout: () => ipcRenderer.invoke('logout') as Promise<Result>,
  /** true: Fenster nimmt Maus an (über einem Element); false: Klicks gehen zum Desktop durch */
  setCapture: (capture: boolean) => ipcRenderer.send('capture', capture),
  /** Tastatureingabe erlauben (auch im Desktop-Modus, z. B. für Textfelder) */
  setInputFocus: (focus: boolean) => ipcRenderer.send('input-focus', focus),
  openExternal: (url: string) => ipcRenderer.send('open-external', url)
}

contextBridge.exposeInMainWorld('api', api)
export type Api = typeof api
