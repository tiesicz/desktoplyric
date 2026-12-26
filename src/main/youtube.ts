/* eslint-disable @typescript-eslint/no-explicit-any */
import { tr } from './settings'
import type { Track, VideoHit } from '../shared/types'
import { cleanTitle } from './lyrics'

const decode = (s: string) =>
  s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')

const cache = new Map<string, VideoHit[]>()

/**
 * Musikvideos über die YouTube Data API (eigener API-Key nötig).
 * shortcut: eine Suche kostet 100 Einheiten vom Tageskontingent (10.000), daher Cache pro Sitzung.
 */
export async function findVideos(t: Track, key: string, artistOnly = false): Promise<VideoHit[]> {
  const artist = t.artists.split(/,\s*/)[0]
  const q = artistOnly ? `${artist} official music video` : `${artist} ${cleanTitle(t.title)} official video`
  if (cache.has(q)) return cache.get(q)!
  if (!key.trim()) {
    const hits = await scrapeSearch(q)
    cache.set(q, hits)
    return hits
  }
  const p = new URLSearchParams({
    part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: '10', q, key: key.trim()
  })
  const r = await fetch('https://www.googleapis.com/youtube/v3/search?' + p, { signal: AbortSignal.timeout(8000) })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j?.error?.message ? `YouTube: ${j.error.message}` : tr('YouTube-Fehler {n}', { n: r.status }))
  const hits: VideoHit[] = (j.items ?? []).filter((i: any) => i.id?.videoId).map((i: any) => ({
    id: i.id.videoId,
    title: decode(i.snippet?.title ?? ''),
    channel: decode(i.snippet?.channelTitle ?? ''),
    thumb: i.snippet?.thumbnails?.medium?.url ?? ''
  }))
  cache.set(q, hits)
  return hits
}

/** Videos aus einem ytInitialData-Objekt (öffentliche Suchseite) */
export function parseInitialData(data: unknown): VideoHit[] {
  const hits: VideoHit[] = []
  const walk = (o: any): void => {
    if (!o || typeof o !== 'object' || hits.length >= 10) return
    if (Array.isArray(o)) { o.forEach(walk); return }
    const v = o.videoRenderer
    if (v?.videoId && !v.badges?.some((b: any) => /LIVE/.test(b?.metadataBadgeRenderer?.style ?? ''))) {
      hits.push({
        id: v.videoId,
        title: v.title?.runs?.map((r: any) => r.text).join('') ?? '',
        channel: v.ownerText?.runs?.[0]?.text ?? '',
        thumb: v.thumbnail?.thumbnails?.at(-1)?.url ?? ''
      })
      return
    }
    for (const k in o) walk(o[k])
  }
  walk(data)
  return hits
}

/**
 * Ohne API-Key: die öffentliche Suchseite lesen.
 * shortcut: hängt am Seitenaufbau von YouTube; bricht der, hilft der API-Key (offizielle API).
 */
async function scrapeSearch(q: string): Promise<VideoHit[]> {
  const r = await fetch('https://www.youtube.com/results?' + new URLSearchParams({ search_query: q, hl: 'de' }), {
    signal: AbortSignal.timeout(8000),
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36',
      'Accept-Language': 'de-DE,de;q=0.9,en;q=0.8',
      Cookie: 'SOCS=CAI' // Cookie-Abfrage (EU) überspringen: nur notwendige Cookies
    }
  })
  if (!r.ok) throw new Error(tr('YouTube-Suche fehlgeschlagen ({n}).', { n: r.status }))
  const html = await r.text()
  const m = html.match(/var ytInitialData = (\{.*?\});<\/script>/s)
  if (!m) throw new Error(tr('YouTube-Suche: Seite nicht lesbar. Mit API-Key geht es zuverlässig.'))
  return parseInitialData(JSON.parse(m[1]))
}
