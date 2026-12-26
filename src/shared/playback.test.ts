import { describe, expect, it } from 'vitest'
import { emptyState, mapCard, mapSpotify, mapTrack, progressAt, smoothMerge } from './playback'

const track = { id: 'a', title: 'T', artists: 'A', album: 'B', cover: '', durationMs: 10_000 }
const playing = { ...emptyState, source: 'spotify' as const, track, isPlaying: true, progressMs: 1000, at: 0 }

describe('progressAt', () => {
  it('interpoliert beim Abspielen und klemmt an der Dauer', () => {
    expect(progressAt(playing, 500)).toBe(1500)
    expect(progressAt(playing, 99_000)).toBe(10_000)
  })
  it('steht bei Pause', () => {
    expect(progressAt({ ...playing, isPlaying: false }, 5000)).toBe(1000)
  })
})

describe('smoothMerge', () => {
  it('behält die lokale Basis bei kleinem Drift', () => {
    const next = { ...playing, progressMs: 2200, at: 1000 } // erwartet 2000, Drift 200
    expect(smoothMerge(playing, next, 1000).at).toBe(0)
  })
  it('übernimmt Sprünge (Seek) und Songwechsel', () => {
    expect(smoothMerge(playing, { ...playing, progressMs: 8000, at: 1000 }, 1000).progressMs).toBe(8000)
    const other = { ...playing, track: { ...track, id: 'b' }, at: 1000 }
    expect(smoothMerge(playing, other, 1000).track?.id).toBe('b')
  })
})

describe('mapTrack / mapCard', () => {
  it('nimmt das größte Cover und filtert lokale Dateien und Folgen', () => {
    const t = mapTrack({ type: 'track', id: 'x', uri: 'spotify:track:x', name: 'S', duration_ms: 5,
      artists: [{ name: 'A' }], album: { name: 'B', images: [{ url: 'big' }, { url: 'small' }] } })
    expect(t).toMatchObject({ uri: 'spotify:track:x', cover: 'big', artists: 'A' })
    expect(mapTrack({ type: 'track', uri: 'spotify:local:x', is_local: true })).toBeNull()
    expect(mapTrack({ type: 'episode', uri: 'spotify:episode:x' })).toBeNull()
    expect(mapTrack(null)).toBeNull()
  })
  it('mappt Playlists ohne Bilder', () => {
    expect(mapCard({ id: 'p', uri: 'spotify:playlist:p', name: 'P' }, 'me')).toMatchObject({ cover: '', sub: 'me' })
  })
})

describe('mapSpotify', () => {
  it('liefert null ohne Item', () => {
    expect(mapSpotify({ is_playing: false }, null, 0)).toBeNull()
  })
  it('mappt einen Track', () => {
    const s = mapSpotify({
      is_playing: true, progress_ms: 42, shuffle_state: true, repeat_state: 'track',
      device: { name: 'PC', volume_percent: 50, supports_volume: true },
      item: { type: 'track', id: 'x', uri: 'spotify:track:x', name: 'Song', duration_ms: 1000,
        artists: [{ name: 'A' }, { name: 'B' }], album: { name: 'Alb', images: [{ url: 'u' }] } }
    }, true, 7)!
    expect(s.track).toMatchObject({ title: 'Song', artists: 'A, B', album: 'Alb', cover: 'u' })
    expect(s).toMatchObject({ isPlaying: true, progressMs: 42, at: 7, repeat: 'track', liked: true, volume: 50 })
    expect(s.caps.like).toBe(true)
  })
  it('mappt eine Podcast-Folge ohne Like', () => {
    const s = mapSpotify({ item: { type: 'episode', id: 'e', name: 'Ep', show: { name: 'Show' }, images: [] } }, true, 0)!
    expect(s.track?.artists).toBe('Show')
    expect(s.liked).toBeNull()
    expect(s.caps.like).toBe(false)
  })
})
