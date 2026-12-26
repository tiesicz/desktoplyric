import { emptyState } from '../shared/playback'
import type { ControlAction, PlaybackState } from '../shared/types'
import { systemControl, systemState } from './media/smtc'
import { control as spotifyControl, getPlayback } from './spotify/api'
import { isLoggedIn } from './spotify/auth'
import { getSettings, tr } from './settings'

let state: PlaybackState = emptyState
let timer: NodeJS.Timeout | undefined
let running = false
let lastError = ''
let emit: (s: PlaybackState) => void = () => {}

const spotifyReady = () => isLoggedIn() && !!getSettings().clientId

/** Spotify zuerst; läuft dort nichts (oder kein Login), die Windows-Mediensitzung. */
async function tick(): Promise<void> {
  if (running) return
  running = true
  clearTimeout(timer)
  let next: PlaybackState | null = null
  if (spotifyReady()) {
    try {
      next = await getPlayback()
      lastError = ''
    } catch (e) {
      const msg = (e as Error).message
      if (msg !== lastError) console.warn('[spotify]', (lastError = msg))
    }
  }
  if (!next) next = await systemState().catch(() => null)
  state = next ?? emptyState
  emit(state)
  running = false
  timer = setTimeout(tick, (state.isPlaying ? 1000 : 2500) * (slow ? 2 : 1))
}

let slow = false
/** Sparmodus: halb so oft abfragen */
export const setSlow = (on: boolean) => { slow = on }

export function startPolling(onState: (s: PlaybackState) => void): void {
  emit = onState
  tick()
}

export const currentState = () => state
export const pollSoon = () => { clearTimeout(timer); timer = setTimeout(tick, 250) }

export async function control(action: ControlAction, arg: unknown): Promise<void> {
  if (state.source === 'spotify') await spotifyControl(action, arg, state)
  else if (state.source === 'system') await systemControl(action, arg as number)
  else if (spotifyReady() && action === 'play') await spotifyControl(action, arg, state)
  else throw new Error(tr('Gerade läuft nichts.'))
  pollSoon()
}
