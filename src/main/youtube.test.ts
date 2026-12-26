import { expect, it } from 'vitest'
import { parseInitialData } from './youtube'

it('liest Videos aus der verschachtelten Suchseite und überspringt Livestreams', () => {
  const v = (id: string, live = false) => ({
    videoRenderer: {
      videoId: id,
      title: { runs: [{ text: 'Song ' }, { text: id }] },
      ownerText: { runs: [{ text: 'Kanal' }] },
      thumbnail: { thumbnails: [{ url: 'klein' }, { url: 'groß' }] },
      ...(live ? { badges: [{ metadataBadgeRenderer: { style: 'BADGE_STYLE_TYPE_LIVE_NOW' } }] } : {})
    }
  })
  const data = { contents: { a: [{ ad: {} }, v('aaaaaaaaaaa'), { shelf: { items: [v('bbbbbbbbbbb', true), v('ccccccccccc')] } }] } }
  expect(parseInitialData(data)).toEqual([
    { id: 'aaaaaaaaaaa', title: 'Song aaaaaaaaaaa', channel: 'Kanal', thumb: 'groß' },
    { id: 'ccccccccccc', title: 'Song ccccccccccc', channel: 'Kanal', thumb: 'groß' }
  ])
})
