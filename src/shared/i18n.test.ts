import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { en, translate } from './i18n'

test('translate: Sprache, Platzhalter, unbekannter Text', () => {
  expect(translate('en', 'In {n} Songs', { n: 3 })).toBe('In 3 songs')
  expect(translate('de', 'In {n} Songs', { n: 3 })).toBe('In 3 Songs')
  expect(translate('en', 'Neon')).toBe('Neon')
})

test('jeder tr(…)-Text ist übersetzt, mit denselben Platzhaltern', () => {
  const src = join(__dirname, '..')
  const used = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => /\.(ts|svelte)$/.test(f))
    .flatMap((f) => [...readFileSync(join(src, f), 'utf8').matchAll(/\btr\('([^']+)'/g)].map((m) => m[1]))
  expect(used.length).toBeGreaterThan(150)
  expect(used.filter((k) => !(k in en))).toEqual([])
  const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
  expect(Object.entries(en).filter(([k, v]) => vars(k) !== vars(v))).toEqual([])
})
