import {
  app, BrowserWindow, desktopCapturer, dialog, ipcMain, net, powerMonitor, protocol, screen, session, shell
} from 'electron'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Account, Mode, Result, Settings, Status, Track } from '../shared/types'
import { displayIdOf, displays, glowWindows, mainDisplay, syncGlowWindows } from './glowWindows'
import { alternatives, lyricsFor } from './lyrics'
import { stopSystem } from './media/smtc'
import { control, currentState, pollSoon, setSlow, startPolling } from './playback'
import { getSettings, loadSettings, tr, updateSettings } from './settings'
import { account as spotifyAccount, devices } from './spotify/api'
import { isLoggedIn, loadTokens, login, logout } from './spotify/auth'
import { playlists, search, trackList } from './spotify/library'
import { createTray, refreshTray, setTrayTrack } from './tray'
import { startUpdates } from './updater'
import { clearDesk, otherAppFullscreen, restoreDesk, sendToBottom } from './win32'
import { findVideos } from './youtube'

app.setAppUserModelId('app.desktoplyric')
// Eigenes Profil (Einstellungen, Token, Verlauf) z. B. zum Testen neben der installierten App
const profile = process.env.DESKTOPLYRIC_PROFILE?.replace(/[^\w-]/g, '')
const appData = app.getPath('appData')
if (profile) app.setPath('userData', join(appData, `desktoplyric-${profile}`))
// Früherer Name: dessen Ordner weiterverwenden, sonst wären Einstellungen, Spotify-Login und Verlauf weg.
// (Das Token ist mit einem Schlüssel aus genau diesem Ordner verschlüsselt, Kopieren reicht nicht.)
else if (!existsSync(join(appData, 'DesktopLyric')) && existsSync(join(appData, 'Nachklang')))
  app.setPath('userData', join(appData, 'Nachklang'))
if (!app.requestSingleInstanceLock()) app.quit()

// Eigene Bild-/Videodatei als Hintergrund; das Schema liefert nur genau die gewählte Datei aus
protocol.registerSchemesAsPrivileged([
  { scheme: 'desktoplyric-media', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true } }
])

let win: BrowserWindow
let acct: Account = { configured: false, loggedIn: false }
let inputFocus = false
let userVisible = true
let desk: ReturnType<typeof clearDesk> | null = null
let status: Status = { battery: false, saver: false, paused: false, moon: false }

/** Track aus dem Renderer: nur die nötigen Felder, als Strings mit Längenlimit */
const cleanTrack = (t: Partial<Track>): Track => ({
  id: String(t?.id ?? '').slice(0, 300), title: String(t?.title ?? '').slice(0, 300),
  artists: String(t?.artists ?? '').slice(0, 300), album: String(t?.album ?? '').slice(0, 300),
  cover: '', durationMs: Number(t?.durationMs) || 0
})

/** An das Hauptfenster und alle Randlicht-Fenster */
const send = (channel: string, v?: unknown) => {
  for (const w of [win, ...glowWindows()]) if (!w.isDestroyed()) w.webContents.send(channel, v)
}

/** Fehler als { error } an die Oberfläche statt als unbehandelte Exception. */
function handle<A extends unknown[]>(channel: string, fn: (...a: A) => unknown): void {
  ipcMain.handle(channel, async (_e, ...a) => {
    try { return { ok: (await fn(...(a as A))) ?? true } satisfies Result } catch (e) { return { error: (e as Error).message } }
  })
}

function setStatus(patch: Partial<Status>): void {
  const next = { ...status, ...patch }
  next.saver = next.battery && getSettings().saver
  const pausedChanged = next.paused !== status.paused
  status = next
  setSlow(status.saver)
  if (pausedChanged) applyVisibility()
  send('status', status)
  refreshTray()
}

async function refreshAccount(): Promise<void> {
  const s = getSettings()
  acct = { configured: !!s.clientId, loggedIn: isLoggedIn() }
  if (acct.loggedIn && s.clientId) {
    try { Object.assign(acct, await spotifyAccount()) } catch (e) { console.warn('[spotify] /me', (e as Error).message) }
    acct.loggedIn = isLoggedIn() // Refresh kann abgelaufen sein
  }
  send('account', acct)
  refreshTray()
}

let capturing = false
/** Desktop-Modus: Klicks auf leere Flächen gehen an den Desktop. Vollbild: alles bleibt in der App,
 *  sonst holt ein Klick ins Leere das Fenster dahinter nach vorn und DesktopLyric „verschwindet“. */
function setCapture(capture: boolean): void {
  capturing = capture
  const through = !capture && getSettings().mode === 'desktop'
  win.setIgnoreMouseEvents(through, { forward: true })
}

function applyMode(mode: Mode): void {
  const target = mainDisplay(getSettings())
  const { bounds } = target
  setCapture(capturing)
  if (mode === 'desktop') {
    win.setFullScreen(false)
    win.setBounds(bounds)
    win.setFocusable(inputFocus) // nicht aktivierbar → bleibt hinter allen Fenstern
    sendToBottom(win)
  } else {
    win.setFocusable(true)
    // Vollbild greift auf dem Bildschirm, auf dem das Fenster gerade liegt
    if (win.isFullScreen() && screen.getDisplayMatching(win.getBounds()).id !== target.id) win.setFullScreen(false)
    if (!win.isFullScreen()) win.setBounds(bounds)
    win.setFullScreen(true)
    win.focus()
  }
}

/** Sichtbar, wenn der Nutzer es will und keine andere App im Vollbild läuft. Versteckt = Chromium rendert nichts. */
function applyVisibility(): void {
  const show = userVisible && !status.paused
  if (show && !win.isVisible()) {
    getSettings().mode === 'desktop' ? win.showInactive() : win.show()
    applyMode(getSettings().mode)
  } else if (!show && win.isVisible()) win.hide()
  for (const g of glowWindows()) {
    if (status.paused) g.hide()
    else if (!g.isVisible()) { g.showInactive(); sendToBottom(g) }
  }
}

function toggleVisible(): void {
  userVisible = !userVisible
  applyVisibility()
  refreshTray()
}

/** Mond: alles außer dieser App ausblenden; zweiter Aufruf stellt alles wieder her. */
function toggleMoon(): boolean {
  if (desk) {
    restoreDesk(desk)
    desk = null
  } else {
    desk = clearDesk()
  }
  if (getSettings().mode === 'desktop') sendToBottom(win)
  setStatus({ moon: !!desk })
  return !!desk
}

async function doLogin(): Promise<void> {
  const id = getSettings().clientId
  if (!/^[0-9a-f]{32}$/i.test(id)) {
    send('open-settings')
    throw new Error(tr('Bitte zuerst eine gültige Client ID eintragen.'))
  }
  await login(id)
  await refreshAccount()
  pollSoon()
}

function setSettings(patch: Partial<Settings>): Settings {
  const before = getSettings()
  if (patch.clientId !== undefined) patch.clientId = patch.clientId.trim()
  const s = updateSettings(patch)
  if ((patch.mode && patch.mode !== before.mode) || (patch.display !== undefined && patch.display !== before.display)) applyMode(s.mode)
  if (patch.clientId !== undefined && patch.clientId !== before.clientId) {
    logout() // Token gehört zur alten App
    refreshAccount()
  }
  if (patch.glow || patch.display !== undefined) syncGlowWindows(s)
  if (patch.saver !== undefined) setStatus({})
  if (patch.autoHide === false && status.paused) setStatus({ paused: false })
  refreshTray()
  send('settings', s)
  return s
}

async function pickBackground(): Promise<string> {
  const r = await dialog.showOpenDialog(win, {
    title: tr('Hintergrund wählen'),
    properties: ['openFile'],
    filters: [{ name: tr('Bilder und Videos'), extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'mp4', 'webm', 'mov', 'mkv'] }]
  })
  if (r.canceled || !r.filePaths[0]) return getSettings().background.file
  setSettings({ background: { ...getSettings().background, file: r.filePaths[0], mode: 'custom' } })
  return r.filePaths[0]
}

app.whenReady().then(() => {
  loadSettings()
  loadTokens()
  // Alte Positionen ohne Fenstergröße: wurden auf dem bisherigen Bildschirm gespeichert, so skalieren sie mit
  const pos = getSettings().positions
  if (Object.values(pos).some((p) => !p.w)) {
    const { width: w, height: h } = mainDisplay(getSettings()).bounds
    updateSettings({ positions: Object.fromEntries(Object.entries(pos).map(([k, p]) => [k, { w, h, ...p }])) })
  }
  const { bounds } = mainDisplay(getSettings())
  win = new BrowserWindow({
    ...bounds,
    frame: false, transparent: true, backgroundColor: '#00000000',
    resizable: false, skipTaskbar: true, hasShadow: false, show: false,
    title: 'DesktopLyric',
    webPreferences: { preload: join(__dirname, '../preload/index.js') }
  })
  win.setIgnoreMouseEvents(true, { forward: true })

  // Randlicht: System-Audio per Loopback statt Bildschirmaufnahme-Dialog. Nur eigene Seiten dürfen das.
  session.defaultSession.setDisplayMediaRequestHandler(async (req, cb) => {
    const own = req.frame?.url.startsWith(process.env.ELECTRON_RENDERER_URL ?? 'file://')
    if (!own || !req.audioRequested) return cb({})
    const [screenSrc] = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } })
    cb({ video: screenSrc, audio: 'loopback' })
  })

  // YouTube-Einbettungen verweigern Seiten ohne Referrer (file://); dann einen setzen
  session.defaultSession.webRequest.onBeforeSendHeaders({ urls: ['https://www.youtube-nocookie.com/*'] }, (d, cb) => {
    if (!d.requestHeaders.Referer) d.requestHeaders.Referer = 'http://localhost/'
    cb({ requestHeaders: d.requestHeaders })
  })

  protocol.handle('desktoplyric-media', (req) => {
    const f = getSettings().background.file
    if (!f || !existsSync(f)) return new Response('', { status: 404 })
    return net.fetch(pathToFileURL(f).toString(), { headers: req.headers }) // Range-Header für Videos durchreichen
  })

  win.once('ready-to-show', () => { win.showInactive(); applyMode(getSettings().mode) })
  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else win.loadFile(join(__dirname, '../renderer/index.html'))

  // Bildschirm geändert (Auflösung, Monitor ab-/angesteckt)
  const fit = () => {
    // gewählter Monitor abgesteckt → zurück auf den Hauptmonitor (mainDisplay fällt dann zurück)
    if (getSettings().mode === 'desktop') win.setBounds(mainDisplay(getSettings()).bounds)
    syncGlowWindows(getSettings())
  }
  screen.on('display-metrics-changed', fit)
  screen.on('display-removed', fit)
  screen.on('display-added', fit)
  syncGlowWindows(getSettings())

  // Akku und Vollbild-Apps
  powerMonitor.on('on-battery', () => setStatus({ battery: true }))
  powerMonitor.on('on-ac', () => setStatus({ battery: false }))
  setStatus({ battery: powerMonitor.isOnBatteryPower() })
  setInterval(() => {
    const s = getSettings()
    const paused = s.autoHide && s.mode === 'desktop' && otherAppFullscreen()
    if (paused !== status.paused) setStatus({ paused })
  }, 3000)

  ipcMain.handle('init', (e) => ({
    settings: getSettings(), account: acct, state: currentState(), status, displayId: displayIdOf(e.sender, getSettings())
  }))
  handle('displays', () => displays(getSettings()))
  ipcMain.handle('settings:set', (_e, p: Partial<Settings>) => setSettings(p))
  handle('control', control)
  handle('devices', devices)
  handle('lib:playlists', playlists)
  handle('lib:list', (source: string) => trackList(String(source)))
  handle('lib:search', (q: string) => search(String(q)))
  handle('lyrics:get', (t: Track, id?: number) => lyricsFor(cleanTrack(t), Number(id) || undefined))
  handle('lyrics:alts', (t: Track) => alternatives(cleanTrack(t)))
  handle('yt:find', (t: Track, artistOnly?: boolean) => findVideos(cleanTrack(t), getSettings().background.youtubeKey, !!artistOnly))
  handle('bg:pick', pickBackground)
  handle('moon', toggleMoon)
  ipcMain.on('hide', () => { if (userVisible) toggleVisible() })
  handle('login', doLogin)
  handle('logout', async () => { logout(); await refreshAccount(); pollSoon() })
  ipcMain.on('capture', (_e, capture: boolean) => setCapture(capture))
  ipcMain.on('quit', () => app.quit())
  ipcMain.on('input-focus', (_e, focus: boolean) => {
    inputFocus = focus
    if (getSettings().mode !== 'desktop') return
    win.setFocusable(focus)
    if (focus) win.focus()
    else sendToBottom(win)
  })
  ipcMain.on('open-external', (_e, url: string) => { if (/^https:\/\//.test(url)) shell.openExternal(url) })

  createTray({
    isVisible: () => userVisible,
    toggleVisible,
    mode: () => getSettings().mode,
    setMode: (mode) => setSettings({ mode }),
    openSettings: () => { if (!userVisible) toggleVisible(); send('open-settings') },
    loggedIn: isLoggedIn,
    login: () => doLogin().catch((e) => console.warn('[login]', e.message)),
    logout: () => { logout(); refreshAccount(); pollSoon() },
    moon: () => status.moon,
    toggleMoon
  })

  startPolling((s) => {
    send('state', s)
    setTrayTrack(s.track) // lädt das Cover nur, wenn es sich geändert hat
  })
  refreshAccount()
  startUpdates(refreshTray)
})

app.on('second-instance', () => { if (!userVisible) toggleVisible() })
app.on('before-quit', () => {
  stopSystem()
  if (desk) { restoreDesk(desk); desk = null } // Taskleiste nie versteckt zurücklassen
})
