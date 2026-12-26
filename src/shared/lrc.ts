export interface LrcLine {
  t: number // ms
  text: string // leer = instrumentale Pause
}

const STAMP = /\[(\d+):(\d+(?:\.\d+)?)\]/g

/** LRC → zeitlich sortierte Zeilen. Unterstützt mehrere Zeitstempel pro Zeile, [offset:] und Wort-Zeitstempel <mm:ss.xx>. */
export function parseLrc(src: string): LrcLine[] {
  let offset = 0
  const out: LrcLine[] = []
  for (const raw of src.split(/\r?\n/)) {
    const off = raw.match(/^\[offset:\s*([+-]?\d+)\s*\]/i)
    if (off) { offset = Number(off[1]); continue }
    const stamps = [...raw.matchAll(STAMP)]
    if (!stamps.length) continue
    const text = raw.replace(STAMP, '').replace(/<\d+:\d+(?:\.\d+)?>/g, '').trim()
    // [offset:+500] heißt: Lyrics 500 ms früher zeigen
    for (const s of stamps) out.push({ t: Math.round((Number(s[1]) * 60 + Number(s[2])) * 1000) - offset, text })
  }
  return out.sort((a, b) => a.t - b.t)
}

/** Index der Zeile, die bei `ms` aktiv ist; -1 vor der ersten Zeile. */
export function lineAt(lines: LrcLine[], ms: number): number {
  let lo = 0, hi = lines.length - 1, ans = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (lines[mid].t <= ms) { ans = mid; lo = mid + 1 } else hi = mid - 1
  }
  return ans
}
