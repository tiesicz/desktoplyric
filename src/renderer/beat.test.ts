import { expect, it } from 'vitest'
import { beatStep, initialBeat, type BeatState } from './beat'

const run = (s: BeatState, bass: number, frames: number) => {
  for (let i = 0; i < frames; i++) s = beatStep(s, bass, bass, 16)
  return s
}

it('erkennt einen Bass-Kick nach ruhiger Phase und lässt ihn abklingen', () => {
  let s = run(initialBeat, 0.2, 60) // ruhiger Bass
  expect(s.pulse).toBe(0)
  s = beatStep(s, 0.8, 0.8, 16) // Kick
  expect(s.pulse).toBe(1)
  s = run(s, 0.2, 30) // ~0,5 s später
  expect(s.pulse).toBeLessThan(0.1)
})

it('feuert bei Dauer-Bass nicht ständig', () => {
  let s = run(initialBeat, 0.8, 120) // 2 s konstant laut
  const before = s.sinceKick
  s = beatStep(s, 0.8, 0.8, 16)
  expect(s.sinceKick).toBeGreaterThan(before) // kein neuer Kick
})

it('ignoriert leise Spitzen', () => {
  const s = beatStep(run(initialBeat, 0.05, 60), 0.25, 0.25, 16)
  expect(s.pulse).toBe(0)
})
