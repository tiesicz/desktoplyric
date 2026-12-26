import { tr } from '../settings'
import { app } from 'electron'
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { noCaps } from '../../shared/playback'
import type { PlaybackState } from '../../shared/types'

const script = () =>
  join(app.isPackaged ? process.resourcesPath : join(__dirname, '../../resources'), 'smtc.ps1')

let proc: ChildProcessWithoutNullStreams | null = null
let waiting: ((line: string) => void)[] = []

function ensure(): ChildProcessWithoutNullStreams {
  if (proc) return proc
  const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script()], { windowsHide: true })
  createInterface({ input: p.stdout }).on('line', (l) => waiting.shift()?.(l))
  p.stderr.on('data', (d) => console.error('[smtc]', String(d).trim()))
  p.on('exit', () => {
    if (proc === p) proc = null
    waiting.splice(0).forEach((r) => r('{}'))
  })
  return (proc = p)
}

/** Ein Befehl, eine JSON-Zeile zurück. Hängt die Brücke, wird sie neu gestartet. */
function send(cmd: string): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    const p = ensure()
    const timer = setTimeout(() => p.kill(), 8000)
    waiting.push((line) => {
      clearTimeout(timer)
      try { resolve(JSON.parse(line)) } catch { resolve({}) }
    })
    p.stdin.write(cmd + '\n')
  })
}

let cover = { key: '', url: '' }

export async function systemState(): Promise<PlaybackState | null> {
  const j = await send('state') as {
    key?: string; app?: string; title?: string; artist?: string; album?: string; playing?: boolean
    posMs?: number; durMs?: number; cover?: string | null; canSeek?: boolean
  }
  if (!j.key || !j.title) return null
  if (j.key !== cover.key) cover = { key: j.key, url: '' }
  if (j.cover) cover.url = j.cover
  return {
    source: 'system',
    app: (j.app ?? '').split('!').pop()!.replace(/\.exe$/i, ''),
    track: { id: j.key, title: j.title, artists: j.artist ?? '', album: j.album ?? '', cover: cover.url, durationMs: j.durMs ?? 0 },
    isPlaying: !!j.playing,
    progressMs: j.posMs ?? 0,
    at: Date.now(),
    shuffle: false, repeat: 'off', volume: null, liked: null, device: null,
    caps: { ...noCaps, seek: !!j.canSeek && !!j.durMs }
  }
}

export async function systemControl(action: string, arg?: number): Promise<void> {
  if (!['toggle', 'next', 'previous', 'seek'].includes(action)) throw new Error(tr('Mit diesem Player nicht möglich.'))
  const r = await send(action === 'seek' ? `seek ${Math.round(arg ?? 0)}` : action)
  if (r.error) throw new Error(String(r.error))
}

export const stopSystem = () => proc?.kill()
