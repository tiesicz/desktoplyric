import { expect, it } from 'vitest'
import { songRow } from './carousel'
import type { Track } from './types'

const t = (n: string): Track => ({ id: n, uri: 'spotify:track:' + n, title: n, artists: 'A', album: '', cover: '', durationMs: 1 })

it('ordnet Verlauf links, Warteschlange rechts, ohne Doppelte', () => {
  const row = songRow(t('c'), [t('b'), t('a'), t('c'), t('x')], [t('c'), t('d'), t('b'), t('e')], 2)
  // b kommt in der Warteschlange wieder → steht rechts, nicht doppelt links
  expect(row.map((r) => `${r.rel}:${r.track.id}`)).toEqual(['-2:x', '-1:a', '0:c', '1:d', '2:b'])
})

it('ohne Song: leer; ohne Spotify-Warteschlange: nur links', () => {
  expect(songRow(null, [t('a')], [], 3)).toEqual([])
  expect(songRow(t('c'), [t('a')], [], 3).map((r) => r.rel)).toEqual([-1, 0])
})
