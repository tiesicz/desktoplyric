/* eslint-disable @typescript-eslint/no-explicit-any */
import { tr } from '../settings'
import { mapSpotify } from '../../shared/playback'
import type { Account, ControlAction, Device, PlaybackState } from '../../shared/types'
import { getSettings } from '../settings'
import { accessToken } from './auth'

let backoffUntil = 0

export async function api(method: string, path: string, body?: unknown, retried = false): Promise<any> {
  if (Date.now() < backoffUntil) throw new Error(tr('Spotify drosselt gerade, gleich nochmal versuchen.'))
  const token = await accessToken(getSettings().clientId, retried)
  const r = await fetch('https://api.spotify.com/v1' + path, {
    method,
    headers: { Authorization: 'Bearer ' + token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined
  })
  if (r.status === 401 && !retried) return api(method, path, body, true)
  if (r.status === 429) {
    backoffUntil = Date.now() + (Number(r.headers.get('Retry-After')) || 5) * 1000
    throw new Error(tr('Spotify drosselt gerade, gleich nochmal versuchen.'))
  }
  const text = await r.text()
  let j: any = null
  try { j = text ? JSON.parse(text) : null } catch { /* manche Player-Endpunkte liefern keinen JSON-Body */ }
  if (!r.ok) {
    const reason = j?.error?.reason
    const isControl = method !== 'GET' && path.startsWith('/me/player')
    if (reason === 'PREMIUM_REQUIRED' || (r.status === 403 && isControl))
      throw new Error(tr('Diese Steuerung braucht Spotify Premium.'))
    if (reason === 'NO_ACTIVE_DEVICE' || (r.status === 404 && isControl))
      throw new Error(tr('Kein aktives Spotify-Gerät. Starte Spotify oder wähle ein Gerät.'))
    throw new Error(j?.error?.message ?? tr('Spotify-Fehler {n}', { n: r.status }))
  }
  return j
}

let likedCache = { id: '', liked: null as boolean | null }

export async function getPlayback(): Promise<PlaybackState | null> {
  const j = await api('GET', '/me/player?additional_types=episode')
  const id = j?.item?.type === 'track' ? j.item.id : ''
  if (id && id !== likedCache.id) {
    likedCache = { id, liked: null }
    try { likedCache.liked = (await api('GET', `/me/tracks/contains?ids=${id}`))?.[0] ?? null } catch { /* Like-Status optional */ }
  }
  return mapSpotify(j, likedCache.liked, Date.now())
}

export async function account(): Promise<Pick<Account, 'name' | 'premium'>> {
  const me = await api('GET', '/me')
  return { name: me?.display_name ?? me?.id, premium: me?.product === 'premium' }
}

export async function devices(): Promise<Device[]> {
  const j = await api('GET', '/me/player/devices')
  return (j?.devices ?? []).map((d: any) => ({ id: d.id, name: d.name, type: d.type, active: d.is_active }))
}

const q = (v: unknown) => encodeURIComponent(String(v))

export async function control(action: ControlAction, arg: any, current: PlaybackState): Promise<void> {
  switch (action) {
    case 'toggle': return api('PUT', current.isPlaying ? '/me/player/pause' : '/me/player/play')
    case 'next': return api('POST', '/me/player/next')
    case 'previous': return api('POST', '/me/player/previous')
    case 'seek': return api('PUT', `/me/player/seek?position_ms=${Math.round(arg)}`)
    case 'shuffle': return api('PUT', `/me/player/shuffle?state=${!!arg}`)
    case 'repeat': return api('PUT', `/me/player/repeat?state=${q(arg)}`)
    case 'volume': return api('PUT', `/me/player/volume?volume_percent=${Math.round(arg)}`)
    case 'like': {
      const id = current.track?.id
      if (!id) return
      await api(arg ? 'PUT' : 'DELETE', `/me/tracks?ids=${q(id)}`)
      likedCache = { id, liked: !!arg }
      return
    }
    case 'transfer': return api('PUT', '/me/player', { device_ids: [arg], play: true })
    // arg: { uris } für Songs oder { context_uri, offset } für Album/Playlist
    case 'play': return api('PUT', '/me/player/play', arg)
    case 'queue': return api('POST', `/me/player/queue?uri=${q(arg)}`)
  }
}
