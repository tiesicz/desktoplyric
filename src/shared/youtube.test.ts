import { expect, it } from 'vitest'
import { embedUrl, videoIdFrom } from './youtube'

it('liest Video-ids aus allen üblichen Link-Formen', () => {
  const id = 'dQw4w9WgXcQ'
  for (const s of [
    id, `https://www.youtube.com/watch?v=${id}`, `https://youtu.be/${id}?t=10`, `https://www.youtube.com/embed/${id}`,
    `https://youtube.com/shorts/${id}`, `https://m.youtube.com/watch?feature=share&v=${id}`, `  ${id}  `
  ]) expect(videoIdFrom(s)).toBe(id)
  expect(videoIdFrom('https://example.com')).toBeNull()
  expect(videoIdFrom('zu-kurz')).toBeNull()
})

it('baut eine stumme Endlos-Einbettung ab der Songposition', () => {
  const u = new URL(embedUrl('dQw4w9WgXcQ', 42.7))
  expect(u.hostname).toBe('www.youtube-nocookie.com')
  expect(u.searchParams.get('mute')).toBe('1')
  expect(u.searchParams.get('start')).toBe('42')
  expect(u.searchParams.get('playlist')).toBe('dQw4w9WgXcQ')
})
