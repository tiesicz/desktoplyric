import { songRow, type RowItem } from '../shared/carousel'
import { control, history, lib, toast, tr, ui } from './state.svelte'

/** Blickposition beim Durchblättern, relativ zum laufenden Song (0 = läuft gerade) */
export const carousel = $state({ offset: 0 })

/** Bis zu 20 Songs je Seite zum Durchblättern; angezeigt wird nur ein Fenster um die Blickposition. */
export const row = (): RowItem[] => songRow(ui.playback.track, history.tracks, lib.queue, 20)

let back: ReturnType<typeof setTimeout>
let lastStep = 0
/** Mausrad: hoch = nach links, runter = nach rechts. Nach 8 s ohne Bewegung zurück zum laufenden Song. */
export function wheel(e: WheelEvent, items: RowItem[]): void {
  const now = Date.now()
  if (now - lastStep < 110 || !items.length) return // Touchpads feuern sehr viele Ereignisse
  lastStep = now
  const d = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) > 0 ? 1 : -1
  goTo(carousel.offset + d, items)
}

export function goTo(offset: number, items: RowItem[]): void {
  const min = items[0]?.rel ?? 0, max = items.at(-1)?.rel ?? 0
  carousel.offset = Math.max(min, Math.min(max, offset))
  clearTimeout(back)
  if (carousel.offset !== 0) back = setTimeout(() => { carousel.offset = 0 }, 8000)
}

export const canPlay = (it: RowItem) => it.rel >= -1 || (!!it.track.uri && ui.account.loggedIn)

/** Song aus der Reihe abspielen: Warteschlange per Weiter, Verlauf per Spotify-URI oder Zurück. */
export async function play(it: RowItem): Promise<void> {
  carousel.offset = 0
  if (it.rel === 0) return control('toggle')
  if (it.rel > 0) { for (let i = 0; i < it.rel; i++) await control('next'); return }
  if (it.track.uri && ui.account.loggedIn) return control('play', { uris: [it.track.uri] })
  if (it.rel === -1) return control('previous')
  toast(tr('Ältere Songs abspielen geht mit Spotify.'))
}
