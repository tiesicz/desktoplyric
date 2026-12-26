<script lang="ts">
  import { fade } from 'svelte/transition'
  import { draggable } from '../draggable.svelte'
  import { colors, dateText, saveSettings, tr, ui } from '../state.svelte'

  const c = $derived(ui.settings.clock)
  const t = $derived(ui.playback.track)
  let now = $state(new Date())

  $effect(() => {
    const step = c.seconds ? 1000 : 60_000
    let t: ReturnType<typeof setTimeout>
    const tick = () => { now = new Date(); t = setTimeout(tick, step - (Date.now() % step) + 5) }
    tick()
    return () => clearTimeout(t)
  })

  const pad = (n: number) => String(n).padStart(2, '0')
  const date = $derived(dateText(now, c.dateFormat))
  const hours = $derived(c.h24 ? pad(now.getHours()) : String(now.getHours() % 12 || 12))
  // Widget-Griff unten rechts: waagerecht = Größe, senkrecht = Streckung; gespeichert wird beim Loslassen
  let live = $state<{ size: number; stretch: number } | null>(null)
  const size = $derived(live?.size ?? c.size)
  const stretch = $derived(live?.stretch ?? c.stretch)
  const clamp = (lo: number, hi: number, v: number) => Math.min(hi, Math.max(lo, v))
  const fit = (p: { size: number; stretch: number }) => ({ size: Math.round(clamp(60, 400, p.size)), stretch: +clamp(0.6, 2.5, p.stretch).toFixed(2) })
  const commit = (p: { size: number; stretch: number }) => saveSettings({ clock: { ...c, ...fit(p) } })

  function grip(e: PointerEvent) {
    if (e.button !== 0) return
    const el = e.currentTarget as HTMLElement
    el.setPointerCapture(e.pointerId)
    const sx = e.clientX, sy = e.clientY, s0 = c.size, st0 = c.stretch
    const h = el.parentElement!.getBoundingClientRect().height
    const move = (ev: PointerEvent) => { live = fit({ size: s0 + (ev.clientX - sx) * 0.6, stretch: st0 * (1 + (ev.clientY - sy) / h) }) }
    const up = () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      if (live) commit(live)
      live = null
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
  }
  function gripKey(e: KeyboardEvent) {
    const d: Record<string, [number, number]> = { ArrowRight: [8, 0], ArrowLeft: [-8, 0], ArrowDown: [0, 0.05], ArrowUp: [0, -0.05] }
    if (!d[e.key]) return
    e.preventDefault()
    commit({ size: c.size + d[e.key][0], stretch: c.stretch + d[e.key][1] })
  }

  const time = $derived(`${hours}:${pad(now.getMinutes())}${c.seconds ? ':' + pad(now.getSeconds()) : ''}`)
</script>

<div class="clock hit shadow-text" class:lock={c.style === 'glass'} use:draggable={'clock'}
  style:color={c.autoColor ? colors.accent : c.color} style:opacity={c.opacity} style:--size="calc({size} * var(--u))" style:--st={stretch}
  style:--tint={c.autoColor ? colors.accent : c.color} style:--clock-font="'{c.font}'">
  {#if date}<div class="date">{date}</div>{/if}
  <div class="time" data-t={time}>{time}{#if !c.h24}<span class="ampm">{now.getHours() < 12 ? 'AM' : 'PM'}</span>{/if}</div>
  <button class="grip" aria-label={tr('Uhr skalieren: ziehen oder Pfeiltasten, Doppelklick setzt zurück')} title={tr('Ziehen: Größe und Höhe')}
    onpointerdown={grip} onkeydown={gripKey} ondblclick={() => commit({ size: 160, stretch: 1 })}></button>
  {#if ui.settings.layout === 'flow' && t}
    {#key t.id}
      <div class="song" in:fade={{ duration: 500 }}>
        <div class="title">{t.title}</div>
        <div class="artist">{t.artists}</div>
      </div>
    {/key}
  {/if}
</div>

<style>
  .clock {
    position: absolute;
    top: 5vh;
    left: 50%;
    transform: translateX(-50%);
    text-align: center;
    cursor: grab;
  }
  .date {
    font: 500 calc(var(--size) * 0.13) / 1 var(--ui-font);
    letter-spacing: 0.04em;
    opacity: 0.8;
  }
  .time {
    /* Bahnschrift ist bei Windows 10/11 dabei und hat schmale, hohe Schnitte */
    font-family: var(--clock-font), 'Bahnschrift', var(--ui-font);
    transition: color 1s ease;
    font-stretch: condensed;
    font-weight: 300;
    font-size: var(--size);
    line-height: 0.95;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.01em;
    transform: scaleY(var(--st));
    transform-origin: top;
    margin-bottom: calc(var(--size) * 0.95 * (var(--st) - 1));
  }
  .ampm { font-size: 0.22em; margin-left: 0.15em; }

  /* Ziehgriff wie bei Widgets: erscheint beim Drüberfahren */
  .grip {
    position: absolute;
    right: -14px;
    bottom: -14px;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    cursor: nwse-resize;
    opacity: 0;
    background: rgba(255, 255, 255, 0.18);
    backdrop-filter: blur(12px) saturate(1.6);
    box-shadow: inset 1px 1px 0 rgba(255, 255, 255, 0.5), 0 4px 14px rgba(0, 0, 0, 0.25);
    transition: opacity 0.25s ease, transform 0.25s ease;
  }
  .grip::after {
    content: '';
    position: absolute;
    inset: 8px;
    border-right: 2px solid rgba(255, 255, 255, 0.85);
    border-bottom: 2px solid rgba(255, 255, 255, 0.85);
    border-radius: 0 0 4px 0;
  }
  .clock:hover .grip, .grip:focus-visible { opacity: 1; }
  .grip:hover { transform: scale(1.15); }

  /* Sperrbildschirm: hohe, schmale Ziffern aus getöntem Glas mit hellem Rand */
  .lock { transition: transform 0.4s var(--ease-ios); }
  .lock:hover { transform: translateX(-50%) scale(1.03); }
  .lock .date { color: color-mix(in srgb, var(--tint) 35%, white); text-shadow: 0 1px 10px rgba(0, 0, 0, 0.25); }
  .lock .time {
    position: relative;
    font-size: calc(var(--size) * 1.15);
    font-weight: 300;
    line-height: 1;
    letter-spacing: -0.02em;
    transform: scaleY(calc(1.32 * var(--st)));
    transform-origin: top;
    margin-bottom: calc(var(--size) * 1.15 * (1.32 * var(--st) - 1));
    color: transparent;
    /* Glasfüllung: oben heller, unten mehr Farbe */
    background: linear-gradient(170deg,
      color-mix(in srgb, var(--tint) 18%, rgba(255, 255, 255, 0.75)) 0%,
      color-mix(in srgb, var(--tint) 45%, rgba(255, 255, 255, 0.28)) 55%,
      color-mix(in srgb, var(--tint) 60%, rgba(255, 255, 255, 0.4)) 100%);
    -webkit-background-clip: text;
    background-clip: text;
    -webkit-text-stroke: 1.2px rgba(255, 255, 255, 0.7);
    text-shadow: none;
    filter: drop-shadow(0 6px 18px rgba(0, 0, 0, 0.22)) drop-shadow(0 0 22px color-mix(in srgb, var(--tint) 35%, transparent));
  }
  /* Lichtkante oben links, wie bei Liquid Glass */
  .lock .time::after {
    content: attr(data-t);
    position: absolute;
    inset: 0;
    color: transparent;
    -webkit-text-stroke: 0.6px rgba(255, 255, 255, 0.95);
    mask-image: linear-gradient(160deg, #000 0%, transparent 45%);
    pointer-events: none;
  }
  .lock .ampm { -webkit-text-stroke: 1px rgba(255, 255, 255, 0.7); }
  .date { font-family: var(--ui-font); font-weight: 600; }
  .song { margin-top: calc(var(--size) * 0.12); color: var(--text); max-width: 60vw; }
  .title {
    font: 700 calc(var(--size) * 0.14) / 1.2 var(--display-font);
    letter-spacing: -0.02em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .artist { font: 500 calc(var(--size) * 0.085) / 1.4 var(--ui-font); color: var(--text-dim); }
</style>
