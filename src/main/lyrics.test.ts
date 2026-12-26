import { expect, it } from 'vitest'
import { cleanTitle } from './lyrics'

it('cleanTitle entfernt Zusätze, die die LRCLIB-Suche stören', () => {
  expect(cleanTitle('Hips Don\'t Lie (feat. Wyclef Jean)')).toBe('Hips Don\'t Lie')
  expect(cleanTitle('Bohemian Rhapsody - Remastered 2011')).toBe('Bohemian Rhapsody')
  expect(cleanTitle('Song [with X] - Live')).toBe('Song')
  expect(cleanTitle('Plain')).toBe('Plain')
})
