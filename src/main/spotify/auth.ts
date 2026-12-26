import { tr } from '../settings'
import { app, safeStorage, shell } from 'electron'
import { createHash, randomBytes } from 'node:crypto'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'

export const REDIRECT_URI = 'http://127.0.0.1:8888/callback'
const SCOPES = [
  'user-read-playback-state', 'user-modify-playback-state', 'user-read-currently-playing',
  'playlist-read-private', 'playlist-read-collaborative', 'user-library-read',
  'user-library-modify', 'user-read-recently-played'
].join(' ')

interface Tokens { access: string; refresh: string; expiresAt: number }
let tokens: Tokens | null = null
const file = () => join(app.getPath('userData'), 'spotify-token.bin')

export function loadTokens(): void {
  try { tokens = JSON.parse(safeStorage.decryptString(readFileSync(file()))) } catch { tokens = null }
}
function save(t: Tokens): void {
  tokens = t
  writeFileSync(file(), safeStorage.encryptString(JSON.stringify(t)))
}
export function logout(): void {
  tokens = null
  rmSync(file(), { force: true })
}
export const isLoggedIn = () => !!tokens

export function pkcePair(): { verifier: string; challenge: string } {
  const verifier = randomBytes(64).toString('base64url')
  return { verifier, challenge: createHash('sha256').update(verifier).digest('base64url') }
}

async function tokenRequest(clientId: string, params: Record<string, string>): Promise<void> {
  const r = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId, ...params })
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw Object.assign(new Error(j.error_description || j.error || tr('Token-Fehler {n}', { n: r.status })), { code: j.error })
  save({
    access: j.access_token,
    refresh: j.refresh_token ?? tokens?.refresh ?? '',
    expiresAt: Date.now() + j.expires_in * 1000
  })
}

const page = (msg: string) =>
  `<!doctype html><meta charset="utf-8"><body style="font:16px system-ui;background:#111;color:#eee;display:grid;place-items:center;height:90vh">${msg}</body>`

let pending: Promise<void> | null = null

/** Authorization Code + PKCE über einen kurzlebigen Loopback-Server. */
export function login(clientId: string): Promise<void> {
  if (pending) return pending
  pending = new Promise<void>((resolve, reject) => {
    const { verifier, challenge } = pkcePair()
    const state = randomBytes(16).toString('base64url')
    const timer = setTimeout(() => { server.close(); reject(new Error(tr('Anmeldung abgelaufen (5 min).'))) }, 5 * 60_000)
    const server = createServer(async (req, res) => {
      const url = new URL(req.url ?? '/', REDIRECT_URI)
      if (url.pathname !== '/callback') { res.writeHead(404).end(); return }
      const code = url.searchParams.get('code')
      const ok = !!code && url.searchParams.get('state') === state
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        .end(page(ok ? tr('Verbunden. Du kannst dieses Fenster schließen.') : tr('Anmeldung abgebrochen.')))
      clearTimeout(timer)
      server.close()
      if (!ok) return reject(new Error(url.searchParams.get('error') ?? tr('Ungültige Antwort von Spotify.')))
      try {
        await tokenRequest(clientId, { grant_type: 'authorization_code', code: code!, redirect_uri: REDIRECT_URI, code_verifier: verifier })
        resolve()
      } catch (e) { reject(e) }
    })
    server.on('error', (e: NodeJS.ErrnoException) => {
      clearTimeout(timer)
      reject(new Error(e.code === 'EADDRINUSE' ? tr('Port 8888 ist belegt. Schließe das Programm, das ihn nutzt.') : e.message))
    })
    server.listen(8888, '127.0.0.1', () => {
      shell.openExternal('https://accounts.spotify.com/authorize?' + new URLSearchParams({
        client_id: clientId, response_type: 'code', redirect_uri: REDIRECT_URI, scope: SCOPES,
        code_challenge_method: 'S256', code_challenge: challenge, state
      }))
    })
  }).finally(() => { pending = null })
  return pending
}

let refreshing: Promise<void> | null = null

/** Gültiges Access-Token, bei Bedarf automatisch erneuert. */
export async function accessToken(clientId: string, force = false): Promise<string> {
  if (!tokens) throw new Error(tr('Nicht bei Spotify angemeldet.'))
  if (force || Date.now() > tokens.expiresAt - 60_000) {
    refreshing ??= tokenRequest(clientId, { grant_type: 'refresh_token', refresh_token: tokens.refresh })
      .finally(() => { refreshing = null })
    try { await refreshing } catch (e) {
      if ((e as { code?: string }).code === 'invalid_grant') logout() // Zugriff widerrufen → neu anmelden
      throw e
    }
  }
  return tokens!.access
}
