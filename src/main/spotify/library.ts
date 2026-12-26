/* eslint-disable @typescript-eslint/no-explicit-any */
import { tr } from '../settings'
import { mapCard, mapTrack } from '../../shared/playback'
import type { Card, SearchResults, Track, TrackList } from '../../shared/types'
import { api } from './api'

const tracks = (items: any[], pick: (i: any) => any = (i) => i): Track[] =>
  items.map((i) => mapTrack(pick(i))).filter((t): t is Track => !!t)

const cards = (items: any[] = [], sub: (o: any) => string): Card[] =>
  items.map((o) => mapCard(o, sub(o))).filter((c): c is Card => !!c)

/** Alle Seiten einer Spotify-Liste über `next` laden. shortcut: höchstens `max` Einträge, damit riesige Listen das Panel nicht lähmen */
export async function allPages(path: string, max = 2000): Promise<any[]> {
  const items: any[] = []
  let next: string | null = path
  while (next && items.length < max) {
    const j: any = await api('GET', next)
    items.push(...(j?.items ?? []))
    next = typeof j?.next === 'string' ? j.next.replace(/^https:\/\/api\.spotify\.com\/v1/, '') : null
  }
  return items
}

export async function playlists(): Promise<Card[]> {
  return cards(await allPages('/me/playlists?limit=50', 500), (p) => p.owner?.display_name ?? '')
}

async function playlistTracks(id: string): Promise<any[]> {
  try {
    return await allPages(`/playlists/${id}/items?limit=100`)
  } catch {
    return await allPages(`/playlists/${id}/tracks?limit=100`) // älterer Endpunkt
  }
}

export async function trackList(source: string): Promise<TrackList> {
  if (source === 'queue') {
    const j = await api('GET', '/me/player/queue')
    return { source, name: tr('Warteschlange'), tracks: tracks([j?.currently_playing, ...(j?.queue ?? [])]) }
  }
  if (source === 'recent') {
    const j = await api('GET', '/me/player/recently-played?limit=50')
    // neueste zuerst; doppelte Songs nur einmal
    const seen = new Set<string>()
    const list = tracks(j?.items ?? [], (i) => i.track).filter((t) => !seen.has(t.uri!) && !!seen.add(t.uri!))
    return { source, name: tr('Zuletzt gehört'), tracks: list }
  }
  if (source === 'liked') {
    return { source, name: tr('Lieblingssongs'), tracks: tracks(await allPages('/me/tracks?limit=50'), (i) => i.track) }
  }
  if (source.startsWith('playlist:')) {
    const id = source.slice(9)
    if (!/^[A-Za-z0-9]+$/.test(id)) throw new Error(tr('Ungültige Playlist.'))
    const [meta, items] = await Promise.all([api('GET', `/playlists/${id}?fields=name,uri`), playlistTracks(id)])
    return { source, name: meta?.name ?? 'Playlist', contextUri: meta?.uri, tracks: tracks(items, (i) => i.item ?? i.track) }
  }
  throw new Error(tr('Unbekannte Quelle.'))
}

export async function search(q: string): Promise<SearchResults> {
  const query = q.trim().slice(0, 200)
  if (!query) return { tracks: [], albums: [], artists: [] }
  const j = await api('GET', `/search?type=track,album,artist&limit=10&q=${encodeURIComponent(query)}`)
  return {
    tracks: tracks(j?.tracks?.items ?? []),
    albums: cards(j?.albums?.items, (a) => (a.artists ?? []).map((x: any) => x.name).join(', ')),
    artists: cards(j?.artists?.items, () => tr('Künstler'))
  }
}
