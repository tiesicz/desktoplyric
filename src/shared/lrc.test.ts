import { describe, expect, it } from 'vitest'
import { lineAt, parseLrc } from './lrc'

describe('parseLrc', () => {
  it('liest Zeitstempel, Metadaten und leere Pausen', () => {
    const l = parseLrc('[ar:X]\n[00:01.50]Eins\n[00:03.00]\n[01:02.25]Zwei <01:02.50>Wort')
    expect(l).toEqual([
      { t: 1500, text: 'Eins' },
      { t: 3000, text: '' },
      { t: 62250, text: 'Zwei Wort' }
    ])
  })
  it('sortiert Zeilen mit mehreren Zeitstempeln (Refrain)', () => {
    const l = parseLrc('[00:10.00][00:30.00]Refrain\n[00:20.00]Strophe')
    expect(l.map((x) => x.t)).toEqual([10000, 20000, 30000])
    expect(l[2].text).toBe('Refrain')
  })
  it('wendet [offset:] an', () => {
    expect(parseLrc('[offset:+500]\n[00:02.00]A')[0].t).toBe(1500)
  })
})

describe('lineAt', () => {
  const lines = parseLrc('[00:01.00]A\n[00:02.00]B\n[00:03.00]C')
  it('findet die aktive Zeile', () => {
    expect(lineAt(lines, 500)).toBe(-1)
    expect(lineAt(lines, 1000)).toBe(0)
    expect(lineAt(lines, 2999)).toBe(1)
    expect(lineAt(lines, 99_000)).toBe(2)
    expect(lineAt([], 5)).toBe(-1)
  })
})
