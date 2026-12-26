<script lang="ts">
  import { tick, untrack } from 'svelte'
  import { fade } from 'svelte/transition'
  import { lineAt, parseLrc, type LrcLine } from '../../shared/lrc'
  import { progressAt } from '../../shared/playback'
  import { lyricStyles, type Lyrics, type LyricsHit, type Track } from '../../shared/types'
  import { draggable } from '../draggable.svelte'
  import { colors, control, frame, saveSettings, toast, tr, ui } from '../state.svelte'

  const styleNames = { karaoke: 'Karaoke', typewriter: 'Typewriter', neon: 'Neon', echo: 'Echo', glitch: 'Glitch', cinema: 'Cinema' }

  const trackId = $derived(ui.playback.track?.id ?? '')
  const prefId = $derived(ui.settings.lyricsPrefs[trackId]?.id)
  const offset = $derived(ui.settings.lyricsPrefs[trackId]?.offset ?? 0)
  const style = $derived(ui.settings.lyrics.style)
  const font = $derived(ui.settings.lyrics.fonts[style])

  let lyr = $state<Lyrics | null>(null)
  let status = $state<'loading' | 'ok' | 'none' | 'error'>('loading')
  let seq = 0

  async function load() {
    const my = ++seq
    lyr = null
    alts = null
    const t = $state.snapshot(ui.playback.track) as Track | null
    if (!t) return
    status = 'loading'
    const r = await window.api.lyrics(t, prefId)
    if (my !== seq) return // inzwischen anderer Song
    if (r.error) status = 'error'
    else if (!r.ok || (!r.ok.synced && !r.ok.plain && !r.ok.instrumental)) status = 'none'
    else { lyr = r.ok; status = 'ok' }
  }
  $effect(() => { void trackId; void prefId; untrack(load) })

  const synced = $derived(!!lyr?.synced)
  const lines = $derived<LrcLine[]>(
    lyr?.synced ? parseLrc(lyr.synced) : (lyr?.plain ?? '').split(/\r?\n/).map((text, i) => ({ t: i, text }))
  )
  const ms = $derived(progressAt(ui.playback, frame.now) - offset)
  // Unsynchronisierte Lyrics scrollen nur grob mit dem Songfortschritt mit
  const idx = $derived(
    synced ? lineAt(lines, ms)
      : Math.floor((ms / (ui.playback.track?.durationMs || 1)) * lines.length)
  )
  const lineP = $derived.by(() => {
    if (!synced || idx < 0) return 0
    const start = lines[idx].t, end = lines[idx + 1]?.t ?? start + 4000
    return Math.max(0, Math.min(1, (ms - start) / Math.max(1, end - start)))
  })

  // Aktuelle Zeile vertikal zentrieren (nur bei Zeilenwechsel messen)
  let listEl = $state<HTMLElement>()
  let shift = $state(0)
  $effect(() => {
    void idx; void lines; void style
    const measure = () => {
      const el = listEl?.children[Math.max(0, idx)] as HTMLElement | undefined
      shift = el ? el.offsetTop + el.offsetHeight / 2 : 0
    }
    tick().then(measure)
    const t = setTimeout(measure, 380) // nach der Schriftgrößen-Animation nachmessen
    return () => clearTimeout(t)
  })

  function typed(text: string) {
    return text.slice(0, Math.ceil(text.length * Math.min(1, lineP * 1.6)))
  }

  function setPref(patch: { id?: number; offset?: number }) {
    const prefs = { ...ui.settings.lyricsPrefs }
    const next = { ...prefs[trackId], ...patch }
    if (!next.id) delete next.id
    if (!next.offset) delete next.offset
    if (Object.keys(next).length) prefs[trackId] = next
    else delete prefs[trackId]
    saveSettings({ lyricsPrefs: prefs })
  }
  const nudge = (d: number) => setPref({ offset: Math.round((offset + d) / 50) * 50 })

  function cycleStyle() {
    const i = lyricStyles.indexOf(style)
    saveSettings({ lyrics: { ...ui.settings.lyrics, style: lyricStyles[(i + 1) % lyricStyles.length] } })
  }

  let alts = $state<LyricsHit[] | null>(null)
  let altsOpen = $state(false)
  async function openAlts() {
    altsOpen = !altsOpen
    if (!altsOpen || alts) return
    const r = await window.api.lyricsAlternatives($state.snapshot(ui.playback.track) as Track)
    if (r.error) { toast(r.error); altsOpen = false } else alts = r.ok!
  }
  function choose(id?: number) {
    altsOpen = false
    setPref({ id })
  }
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

  // rechts neben dem Cover in der Mitte; ohne Cover selbst mittig
  const left = $derived(ui.settings.visible.album ? 'calc(50% + 1.5vw)' : '24vw')
  const L = $derived(ui.settings.lyrics)
  const lc = $derived(L.color === 'cover' ? colors.accent : L.color === 'custom' ? L.custom : '#ffffff')
  const canSeek = $derived(synced && ui.playback.caps.seek)
  const seekTo = (l: LrcLine) => { if (canSeek) control('seek', Math.max(0, l.t + offset)) }
</script>

<div class="wrap" class:tilt={L.tilt} use:draggable={'lyrics'} style:left style:--lc={lc}>
  <div class="viewport hit style-{style}" title={tr('Ziehen zum Verschieben, Zeile anklicken zum Springen')} class:plain={!synced}
    class:seek={canSeek} style:--font="'{font}'" style:--size="calc({L.size} * var(--u))">
    {#if status === 'ok' && lyr?.instrumental && !lines.some((l) => l.text)}
      <p class="note">Instrumental</p>
    {:else if status === 'ok'}
      <div class="lines" bind:this={listEl} style:transform="translateY({-shift}px)">
        {#each lines as l, i (i)}
          {@const d = i - idx}
          <div class="line" class:current={d === 0} class:past={d < 0} data-text={l.text}
            style:--d={Math.abs(d)} style:--p={d === 0 ? lineP : 0}
            role="button" tabindex="-1" onclick={() => seekTo(l)} onkeydown={(e) => e.key === 'Enter' && seekTo(l)}>
            {#if d === 0 && synced && style === 'typewriter'}{typed(l.text)}<span class="caret"></span>{:else}{l.text || '♪'}{/if}
          </div>
        {/each}
      </div>
    {:else if status === 'none'}
      <p class="note" transition:fade>{tr('Keine Lyrics gefunden')}</p>
    {:else if status === 'error'}
      <p class="note" transition:fade>{tr('Lyrics gerade nicht erreichbar')}</p>
    {/if}
  </div>

  <div class="bar hit">
    <button onclick={cycleStyle} title={tr('Stil wechseln')}>{styleNames[style]}</button>
    {#if synced}
      <span class="sep"></span>
      <button aria-label={tr('Lyrics früher')} title={tr('Früher')} onclick={() => nudge(-250)}>−</button>
      <span class="off" title={tr('Timing-Offset für diesen Song')}>{offset > 0 ? '+' : ''}{(offset / 1000).toFixed(2)} s</span>
      <button aria-label={tr('Lyrics später')} title={tr('Später')} onclick={() => nudge(250)}>+</button>
    {/if}
    <span class="sep"></span>
    <div class="alt-wrap">
      <button aria-expanded={altsOpen} onclick={openAlts}>{tr('Andere Lyrics')}</button>
      {#if altsOpen}
        <div class="alts glass" transition:fade={{ duration: 120 }}>
          <button class:on={!prefId} onclick={() => choose(undefined)}>{tr('Automatisch')}</button>
          {#each alts ?? [] as h (h.id)}
            <button class:on={prefId === h.id} onclick={() => choose(h.id)}>
              <span class="t">{h.title} — {h.artist}</span>
              <span class="a">{h.album} · {fmt(h.durationS)} · {h.synced ? tr('synchron') : h.instrumental ? 'instrumental' : tr('nur Text')}</span>
            </button>
          {:else}
            <span class="a pad">{alts ? tr('Keine weiteren Treffer') : tr('Suche …')}</span>
          {/each}
        </div>
      {/if}
    </div>
  </div>
</div>

<style>
  .wrap {
    position: absolute;
    right: 5vw;
    top: 19vh;
    bottom: calc(4vh + 150px);
    display: flex;
    flex-direction: column;
    pointer-events: none;
    transition: transform 0.7s var(--spring-soft);
  }
  /* zur Mitte angewinkelt, wie eine Wand neben dem Cover */
  .wrap.tilt { transform: perspective(1300px) rotateY(-16deg); }
  .wrap.tilt:hover { transform: perspective(1300px) rotateY(-7deg); }
  :global(:root.calm) .wrap.tilt:hover { transform: perspective(1300px) rotateY(-16deg); }
  .viewport {
    pointer-events: auto; /* am Text greifen und verschieben */
    cursor: grab;
    position: relative;
    flex: 1;
    overflow: hidden;
    mask-image: linear-gradient(transparent, #000 18%, #000 82%, transparent);
    font-family: var(--font), var(--ui-font);
  }
  .lines {
    position: absolute;
    top: 50%;
    left: 0;
    right: 0;
    transition: transform 0.7s cubic-bezier(0.2, 0.7, 0.2, 1);
  }
  .line {
    font-size: calc(var(--size) * 0.6);
    font-weight: 600;
    line-height: 1.2;
    padding: 0.28em 0;
    opacity: max(0.1, calc(0.42 - var(--d) * 0.07));
    transition: font-size 0.35s ease, opacity 0.5s ease, filter 0.5s ease;
    text-shadow: 0 2px 20px rgba(0, 0, 0, 0.35);
    overflow-wrap: anywhere;
  }
  .line.past { opacity: max(0.06, calc(0.3 - var(--d) * 0.08)); filter: blur(0.6px); }
  .line.current {
    font-size: var(--size); font-weight: 800; opacity: 1; filter: none; letter-spacing: -0.01em;
    color: var(--lc);
    /* dunkle Kontur, damit die Farbe auf jedem Hintergrund lesbar bleibt */
    text-shadow: 0 2px 0 rgba(0, 0, 0, 0.35), 0 0 30px color-mix(in srgb, var(--lc) 45%, transparent);
    animation: line-in 0.5s var(--ease-ios);
  }
  @keyframes line-in { from { transform: scale(0.92) translateY(0.2em); opacity: 0.4; } }
  /* Zeilen anklicken zum Springen */
  .seek .line { cursor: pointer; transform-origin: left center; transition: font-size 0.35s ease, opacity 0.3s ease, filter 0.5s ease, transform 0.3s var(--ease-ios); }
  .seek .line:not(.current):hover { opacity: 0.85; filter: none; transform: translateX(0.3em) scale(1.04); }
  :global(:root.calm) .line.current { animation: none; }
  .plain .line, .plain .line.current { font-size: calc(var(--size) * 0.55); font-weight: 500; opacity: 0.7; filter: none; }

  /* Karaoke: Zeile füllt sich mit dem Fortschritt */
  .style-karaoke .line.current {
    background: linear-gradient(90deg, var(--lc) calc(var(--p) * 100%), rgba(255, 255, 255, 0.38) calc(var(--p) * 100%));
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
    text-shadow: none;
  }
  /* Typewriter */
  .style-typewriter .line { font-weight: 500; }
  .caret { display: inline-block; width: 0.08em; height: 0.9em; margin-left: 0.06em; background: currentColor; vertical-align: -0.1em; animation: blink 1s steps(1) infinite; }
  @keyframes blink { 50% { opacity: 0; } }
  /* Neon */
  .style-neon .line.current {
    color: #fff;
    text-shadow: 0 0 6px var(--lc), 0 0 18px var(--lc), 0 0 42px color-mix(in srgb, var(--lc) 70%, #ff3df2);
    animation: flicker 0.6s linear 1;
  }
  @keyframes flicker { 0%, 18%, 22%, 40% { opacity: 1; } 20%, 38% { opacity: 0.4; } }
  /* Echo: zwei Geisterkopien laufen beim Zeilenwechsel nach außen */
  .style-echo .line.current { position: relative; }
  .style-echo .line.current::before, .style-echo .line.current::after {
    content: attr(data-text);
    position: absolute;
    inset: 0.28em 0;
    color: transparent;
    -webkit-text-stroke: 1px rgba(255, 255, 255, 0.5);
    animation: echo 1.2s ease-out 1 forwards;
    pointer-events: none;
  }
  .style-echo .line.current::after { animation-delay: 0.18s; }
  @keyframes echo { from { transform: scale(1); opacity: 0.8; } to { transform: scale(1.12) translateY(-0.2em); opacity: 0; } }
  /* Glitch: kurzer RGB-Versatz beim Zeilenwechsel */
  .style-glitch .line.current { animation: glitch 0.45s steps(2) 1; }
  @keyframes glitch {
    0% { text-shadow: 3px 0 #ff2a6d, -3px 0 #05d9e8; clip-path: inset(10% 0 40% 0); transform: translateX(-4px); }
    30% { text-shadow: -4px 0 #ff2a6d, 4px 0 #05d9e8; clip-path: inset(50% 0 5% 0); transform: translateX(3px); }
    60% { text-shadow: 2px 0 #ff2a6d, -2px 0 #05d9e8; clip-path: inset(0 0 70% 0); }
    100% { text-shadow: 0 2px 20px rgba(0, 0, 0, 0.35); clip-path: inset(0); transform: none; }
  }
  /* Cinema: nur die aktuelle Zeile, mittig wie ein Untertitel */
  .style-cinema { mask-image: none; }
  .style-cinema .line { text-align: center; opacity: 0; font-weight: 400; font-style: italic; transition: opacity 0.8s ease, font-size 0s; }
  .style-cinema .line.current { opacity: 1; font-weight: 400; letter-spacing: 0.02em; }

  .note { margin: 0; position: absolute; top: 45%; left: 0; font-size: 18px; color: var(--text-dim); font-family: var(--ui-font); }

  .bar {
    pointer-events: auto;
    align-self: flex-start;
    display: flex;
    align-items: center;
    gap: 2px;
    margin-top: 10px;
    padding: 3px;
    border-radius: 999px;
    font-size: 12.5px;
    color: var(--text-dim);
    background: rgba(0, 0, 0, 0.18);
    opacity: 0.45;
    transition: opacity 0.2s;
    cursor: grab;
  }
  .bar:hover, .bar:focus-within { opacity: 1; }
  .bar button { padding: 5px 10px; min-width: 28px; }
  .sep { width: 1px; height: 14px; background: rgba(255, 255, 255, 0.15); margin: 0 4px; }
  .off { font-variant-numeric: tabular-nums; min-width: 52px; text-align: center; }
  .alt-wrap { position: relative; }
  .alts {
    position: absolute;
    bottom: 34px;
    left: 0;
    width: 380px;
    max-height: 40vh;
    overflow-y: auto;
    padding: 6px;
    border-radius: 14px;
    background: rgba(20, 20, 24, 0.92);
    display: grid;
    gap: 1px;
    cursor: default;
  }
  .alts button { display: grid; justify-items: start; text-align: left; padding: 8px 10px; border-radius: 9px; color: var(--text); }
  .alts button.on { background: rgba(255, 255, 255, 0.12); }
  .t, .a { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .t { font-size: 13.5px; }
  .a { font-size: 12px; color: var(--text-dim); }
  .pad { padding: 8px 10px; }
</style>
