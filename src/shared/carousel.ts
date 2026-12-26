import type { Track } from './types'

export const songKey = (t: Track) => t.uri ?? `${t.title}|${t.artists}`

export interface RowItem {
  /** Abstand zum laufenden Song: <0 schon gehört, 0 läuft, >0 kommt noch */
  rel: number
  track: Track
  /** stabil über Songwechsel hinweg, damit Cover beim Weiterschalten gleiten statt neu zu erscheinen */
  id: string
}

/** Reihe für Cover-Flow und Kreis: gehörte Songs links (ältester außen), aktueller, Warteschlange rechts. Ohne Doppelte. */
export function songRow(current: Track | null, history: Track[], queue: Track[], per: number): RowItem[] {
  if (!current) return []
  const cur = songKey(current)
  const seen = new Set([cur])
  const take = (list: Track[]) =>
    list.filter((t) => { const k = songKey(t); return !seen.has(k) && !!seen.add(k) }).slice(0, per)
  const qi = queue.findIndex((t) => songKey(t) === cur)
  const next = take(queue.slice(qi + 1))
  const past = take(history)
  return [
    ...past.map((t, i) => ({ rel: -(i + 1), track: t, id: songKey(t) })).reverse(),
    { rel: 0, track: current, id: cur },
    ...next.map((t, i) => ({ rel: i + 1, track: t, id: songKey(t) }))
  ]
}
