import { expect, it, vi } from 'vitest'

const pages: Record<string, unknown> = {
  '/me/tracks?limit=50': { items: [1, 2], next: 'https://api.spotify.com/v1/me/tracks?offset=2&limit=50' },
  '/me/tracks?offset=2&limit=50': { items: [3], next: null }
}
vi.mock('./api', () => ({ api: vi.fn(async (_m: string, path: string) => pages[path]) }))

it('lädt alle Seiten über next, nicht nur die ersten 50', async () => {
  const { allPages } = await import('./library')
  expect(await allPages('/me/tracks?limit=50')).toEqual([1, 2, 3])
  expect(await allPages('/me/tracks?limit=50', 2)).toEqual([1, 2]) // Obergrenze
})
