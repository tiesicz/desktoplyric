/* eslint-disable @typescript-eslint/no-explicit-any */
import { tr } from './settings'
import type { Lyrics, LyricsHit, Track } from '../shared/types'

const BASE = 'https://lrclib.net/api'
const UA = 'DesktopLyric/0.1 (Now-Playing-App fuer Windows)' // LRCLIB bittet um einen eigenen User-Agent

async function get(path: string): Promise<any> {
  const r = await fetch(BASE + path, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(8000) })
  if (r.status === 404) return null
  if (!r.ok) throw new Error(tr('LRCLIB-Fehler {n}', { n: r.status }))
  return r.json()
}

const toLyrics = (j: any): Lyrics | null =>
  j ? { id: j.id, synced: j.syncedLyrics || null, plain: j.plainLyrics || null, instrumental: !!j.instrumental } : null

const toHit = (j: any): LyricsHit => ({
  id: j.id, title: j.trackName ?? '', artist: j.artistName ?? '', album: j.albumName ?? '',
  durationS: Math.round(j.duration ?? 0), synced: !!j.syncedLyrics, instrumental: !!j.instrumental
})

/** „Song - Remastered 2011 (feat. X)“ → „Song“ für die unscharfe Suche */
export const cleanTitle = (s: string) =>
  s.replace(/\s+-\s+.*$/, '').replace(/\s*[([](feat\.?|ft\.?|with|from)[^)\]]*[)\]]/gi, '').trim()

const firstArtist = (s: string) => s.split(/,\s*|\s+&\s+|\s+feat\.?\s+/i)[0].trim()

async function searchRaw(t: Track): Promise<any[]> {
  const p = new URLSearchParams({ track_name: cleanTitle(t.title), artist_name: firstArtist(t.artists) })
  const a = (await get('/search?' + p)) ?? []
  return a.length ? a : ((await get('/search?' + new URLSearchParams({ q: `${cleanTitle(t.title)} ${firstArtist(t.artists)}` }))) ?? [])
}

const cache = new Map<string, Lyrics | null>()

/** Beste Lyrics zu einem Song, oder die gespeicherte Auswahl (`id`). */
export async function lyricsFor(t: Track, id?: number): Promise<Lyrics | null> {
  const key = id ? `id:${id}` : `${t.title}|${t.artists}|${t.album}|${Math.round(t.durationMs / 1000)}`
  if (cache.has(key)) return cache.get(key)!
  let res: Lyrics | null = null
  if (id) res = toLyrics(await get(`/get/${Math.trunc(id)}`))
  else {
    const dur = Math.round(t.durationMs / 1000)
    if (dur) {
      res = toLyrics(await get('/get?' + new URLSearchParams({
        track_name: t.title, artist_name: firstArtist(t.artists), album_name: t.album, duration: String(dur)
      })))
    }
    if (!res?.synced && !res?.instrumental) {
      // Fallback: Suche, bevorzugt synchron und mit passender Dauer
      const hits = await searchRaw(t)
      const score = (h: any) => (h.syncedLyrics ? 0 : 10) + (dur ? Math.min(Math.abs((h.duration ?? 0) - dur), 9) : 0)
      const best = hits.filter((h) => h.syncedLyrics || h.plainLyrics).sort((a, b) => score(a) - score(b))[0]
      if (best && (!res || best.syncedLyrics)) res = toLyrics(best)
    }
  }
  cache.set(key, res)
  return res
}

export async function alternatives(t: Track): Promise<LyricsHit[]> {
  return (await searchRaw(t)).filter((h) => h.syncedLyrics || h.plainLyrics || h.instrumental).slice(0, 20).map(toHit)
}
