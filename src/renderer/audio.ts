/**
 * System-Audio per WASAPI-Loopback (über Electrons getDisplayMedia-Handler), nur zur Pegelanalyse.
 * Es wird nichts abgespielt, aufgenommen oder gespeichert; das Mikrofon wird nicht benutzt.
 */
let stream: MediaStream | null = null
let ctx: AudioContext | null = null
let analyser: AnalyserNode | null = null
let bins: Uint8Array<ArrayBuffer> | null = null
let starting: Promise<boolean> | null = null

export function startLoopback(): Promise<boolean> {
  if (analyser) return Promise.resolve(true)
  starting ??= (async () => {
    try {
      // Chromium verlangt video: true; den Videotrack beenden wir sofort
      stream = await navigator.mediaDevices.getDisplayMedia({ audio: true, video: true })
      stream.getVideoTracks().forEach((t) => t.stop())
      if (!stream.getAudioTracks().length) throw new Error('kein Audiotrack')
      ctx = new AudioContext()
      analyser = ctx.createAnalyser()
      analyser.fftSize = 1024
      analyser.smoothingTimeConstant = 0.5
      ctx.createMediaStreamSource(stream).connect(analyser) // bewusst nicht mit ctx.destination verbunden
      bins = new Uint8Array(analyser.frequencyBinCount)
      return true
    } catch (e) {
      console.warn('[loopback]', (e as Error).message)
      stopLoopback()
      return false
    } finally {
      starting = null
    }
  })()
  return starting
}

export function stopLoopback(): void {
  stream?.getTracks().forEach((t) => t.stop())
  ctx?.close()
  stream = ctx = analyser = bins = null
}

/** Bass (≈ 40–190 Hz) und Gesamtpegel, je 0..1; null ohne Audio */
export function readLevels(): { bass: number; level: number } | null {
  if (!analyser || !bins || !ctx) return null
  analyser.getByteFrequencyData(bins)
  const hz = ctx.sampleRate / analyser.fftSize
  const lo = Math.max(1, Math.round(40 / hz)), hi = Math.max(lo + 1, Math.round(190 / hz))
  let bass = 0, all = 0
  for (let i = lo; i <= hi; i++) bass += bins[i]
  const top = Math.round(8000 / hz)
  for (let i = 1; i < top; i++) all += bins[i]
  return { bass: bass / ((hi - lo + 1) * 255), level: all / ((top - 1) * 255) }
}
