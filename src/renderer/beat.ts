export interface BeatState {
  avgBass: number // gleitender Mittelwert
  pulse: number // 0..1, springt bei Kick auf 1 und klingt ab
  level: number // geglätteter Gesamtpegel 0..1
  sinceKick: number // ms
}

export const initialBeat: BeatState = { avgBass: 0, pulse: 0, level: 0, sinceKick: 1e9 }

/**
 * Ein Analyse-Schritt. bass und level sind 0..1 (aus der FFT), dt in ms.
 * Kick = Bass deutlich über seinem Mittel und laut genug, frühestens alle 180 ms.
 */
export function beatStep(s: BeatState, bass: number, level: number, dt: number): BeatState {
  const sinceKick = s.sinceKick + dt
  const kick = bass > 0.3 && bass > s.avgBass * 1.3 && sinceKick > 180
  const a = 1 - Math.exp(-dt / 400) // Mittel über ~0,4 s
  return {
    avgBass: s.avgBass + (bass - s.avgBass) * a,
    pulse: kick ? 1 : s.pulse * Math.exp(-dt / 200),
    level: s.level + (level - s.level) * (1 - Math.exp(-dt / 120)),
    sinceKick: kick ? 0 : sinceKick
  }
}
