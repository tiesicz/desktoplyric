import type { Card, PlaybackState, Repeat, Track } from './types'

export const noCaps = { seek: false, shuffle: false, repeat: false, volume: false, like: false, devices: false }

export const emptyState: PlaybackState = {
  source: 'none', track: null, isPlaying: false, progressMs: 0, at: 0,
  shuffle: false, repeat: 'off', volume: null, liked: null, device: null, caps: noCaps
}

/** Fortschritt zum Zeitpunkt `now`, lokal interpoliert. */
export function progressAt(s: PlaybackState, now: number): number {
  if (!s.track) return 0
  const p = s.isPlaying ? s.progressMs + (now - s.at) : s.progressMs
  const dur = s.track.durationMs
  return Math.max(0, dur ? Math.min(p, dur) : p)
}

/** Neuer Poll-Stand; kleine Abweichungen durch Netzlatenz werden ignoriert, damit der Balken nicht ruckelt. */
export function smoothMerge(prev: PlaybackState, next: PlaybackState, now: number): PlaybackState {
  const same = prev.track?.id === next.track?.id && prev.isPlaying && next.isPlaying
  if (same && Math.abs(progressAt(prev, now) - progressAt(next, now)) < 600) {
    return { ...next, progressMs: prev.progressMs, at: prev.at }
  }
  return next
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Spotify-Track-Objekt → Track mit größtem Cover (scharf im Cover-Flow). Null bei lokalen/fehlenden Einträgen. */
export function mapTrack(t: any): Track | null {
  if (!t?.uri || t.type !== 'track' || t.is_local) return null
  const images: { url: string }[] = t.album?.images ?? []
  return {
    id: t.id, uri: t.uri, title: t.name ?? '',
    artists: (t.artists ?? []).map((a: any) => a.name).join(', '),
    album: t.album?.name ?? '',
    cover: images[0]?.url ?? '',
    durationMs: t.duration_ms ?? 0
  }
}

/** Playlist/Album/Künstler → Card */
export function mapCard(o: any, sub: string): Card | null {
  if (!o?.uri) return null
  const images: { url: string }[] = o.images ?? []
  return { id: o.id, name: o.name ?? '', sub, uri: o.uri, cover: (images.at(-1) ?? images[0])?.url ?? '' }
}

/** Antwort von GET /me/player → PlaybackState (Tracks und Podcast-Folgen). */
export function mapSpotify(j: any, liked: boolean | null, now: number): PlaybackState | null {
  const t = j?.item
  if (!t) return null
  const isTrack = t.type === 'track'
  const images: { url: string }[] = t.album?.images ?? t.images ?? []
  const dev = j.device
  return {
    source: 'spotify',
    app: 'Spotify',
    track: {
      id: t.id ?? t.uri,
      uri: t.uri,
      title: t.name ?? '',
      artists: isTrack ? (t.artists ?? []).map((a: any) => a.name).join(', ') : (t.show?.name ?? ''),
      album: isTrack ? (t.album?.name ?? '') : (t.show?.publisher ?? ''),
      cover: images[0]?.url ?? '',
      durationMs: t.duration_ms ?? 0
    },
    isPlaying: !!j.is_playing,
    progressMs: j.progress_ms ?? 0,
    at: now,
    shuffle: !!j.shuffle_state,
    repeat: (j.repeat_state ?? 'off') as Repeat,
    volume: dev?.volume_percent ?? null,
    liked: isTrack ? liked : null,
    device: dev?.name ?? null,
    caps: {
      seek: true, shuffle: true, repeat: true,
      volume: dev?.supports_volume !== false && dev?.volume_percent != null,
      like: isTrack && !!t.id, devices: true
    }
  }
}
