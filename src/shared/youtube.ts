/** YouTube-Link oder nackte id → 11-stellige Video-id, sonst null */
export function videoIdFrom(input: string): string | null {
  const s = input.trim()
  if (/^[\w-]{11}$/.test(s)) return s
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})(?![\w-])/)
  return m ? m[1] : null
}

/** Einbettungs-URL: stumm, ohne Bedienelemente, in Schleife, per postMessage steuerbar */
export function embedUrl(id: string, startS = 0): string {
  const p = new URLSearchParams({
    autoplay: '1', mute: '1', controls: '0', loop: '1', playlist: id, rel: '0', playsinline: '1',
    modestbranding: '1', iv_load_policy: '3', disablekb: '1', enablejsapi: '1', start: String(Math.max(0, Math.floor(startS)))
  })
  return `https://www.youtube-nocookie.com/embed/${id}?${p}`
}
