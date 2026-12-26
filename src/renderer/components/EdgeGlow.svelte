<script lang="ts">
  import { readLevels, startLoopback, stopLoopback } from '../audio'
  import { beatStep, initialBeat } from '../beat'
  import { colors, ui } from '../state.svelte'

  let { active }: { active: boolean } = $props()

  const g = $derived(ui.settings.glow)
  const playing = $derived(ui.playback.isPlaying)
  const saver = $derived(ui.status.saver)
  const edges = $derived(g.position === 'all' ? ['top', 'bottom', 'left', 'right'] : [g.position])
  const c1 = $derived(g.colors === 'custom' ? g.c1 : g.colors === 'rainbow' ? '#ff2d55' : colors.a)
  const c2 = $derived(g.colors === 'custom' ? g.c2 : g.colors === 'rainbow' ? '#0a84ff' : colors.b)

  // Wellen-Maske je Kante: unregelmäßige Wellen (Breite/Höhe je Bogen verschieden, jede Kante eigene Folge),
  // beginnt und endet auf der Grundlinie → nahtlos kachelbar. Kachel = W Einheiten = 13 × Dicke.
  const W = 1000
  const wavePath = (seed: number) => {
    let r = seed
    const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647)
    let d = 'M0 55', x = 0, up = 1
    while (x < W) {
      const w = Math.min(W - x, 70 + rnd() * 150)
      const a = up * (8 + rnd() * 30)
      d += `C${(x + w * 0.3).toFixed(1)} ${(55 + a).toFixed(1)} ${(x + w * 0.7).toFixed(1)} ${(55 + a).toFixed(1)} ${(x + w).toFixed(1)} 55`
      x += w
      up = -up
    }
    return d + 'V0H0Z'
  }
  const seeds: Record<string, number> = { top: 7, bottom: 4242, left: 911, right: 31337 }
  const tf: Record<string, string> = { top: '', bottom: 'matrix(1 0 0 -1 0 100)', left: 'matrix(0 1 1 0 0 0)', right: 'matrix(0 1 -1 0 100 0)' }
  const waveMask = (e: string) => {
    const vb = e === 'top' || e === 'bottom' ? `0 0 ${W} 100` : `0 0 100 ${W}`
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='${vb}' preserveAspectRatio='none'><path transform='${tf[e]}' d='${wavePath(seeds[e])}'/></svg>`
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
  }
  // jede Kante läuft in eigenem Tempo, damit nichts im Gleichschritt wirkt
  const waveSpeed: Record<string, string> = { top: '23s', bottom: '31s', left: '27s', right: '19s' }

  // Bei Pause 2,5 s ausblenden, danach gar nicht mehr rendern und Audio freigeben
  let mounted = $state(false)
  let shown = $state(false)
  $effect(() => {
    if (playing && active) {
      mounted = true
      // Sparmodus: kein Audio-Mitschnitt, Licht atmet nur
      if (saver) stopLoopback()
      else startLoopback()
      const raf = requestAnimationFrame(() => (shown = true))
      return () => cancelAnimationFrame(raf)
    }
    shown = false
    const t = setTimeout(() => { mounted = false; stopLoopback() }, 2600)
    return () => clearTimeout(t)
  })

  // Pegel und Kicks als CSS-Variablen; nur transform/opacity ändern sich pro Frame
  let el = $state<HTMLElement>()
  $effect(() => {
    if (!el) return
    const node = el
    let s = initialBeat, last = performance.now(), raf = 0
    const loop = (t: number) => {
      const dt = Math.min(100, t - last)
      last = t
      const lv = readLevels()
      // ohne Audio (Loopback nicht verfügbar): sanftes Atmen statt Beat
      s = lv ? beatStep(s, lv.bass, lv.level, dt) : { ...s, pulse: 0, level: 0.3 + 0.12 * Math.sin(t / 1400) }
      node.style.setProperty('--pulse', s.pulse.toFixed(3))
      node.style.setProperty('--level', Math.min(1, s.level * 2).toFixed(3))
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  })
</script>

{#if mounted}
  <div class="glow g-{g.style}" class:shown class:rainbow={g.colors === 'rainbow'} bind:this={el} aria-hidden="true"
    style:--c1={c1} style:--c2={c2} style:--th="{g.thickness}px" style:--blur="{g.blur}px" style:--k={g.intensity}>
    {#if g.position === 'corners'}
      {#each ['tl', 'tr', 'bl', 'br'] as c (c)}<div class="corner {c}"></div>{/each}
    {:else}
      {#each edges as e (e)}<div class="edge {e}"><div class="drift" style:--wm={g.style === 'wave' ? waveMask(e) : null} style:--ws={waveSpeed[e]}></div></div>{/each}
    {/if}
  </div>
{/if}

<style>
  .glow {
    position: fixed;
    inset: 0;
    pointer-events: none;
    opacity: 0;
    transition: opacity 2.5s ease;
    --pulse: 0;
    --level: 0.3;
    /* Stil-Parameter: kp = Kick-Stoß, ko = Deckkraft, kt = Dicke */
    --kp: 0.6;
    --ko: 1;
    --kt: 1;
    --drift: 18s;
  }
  .glow.shown { opacity: 1; transition-duration: 1.2s; }
  .g-pulse { --kp: 1.3; --drift: 40s; }
  .g-soft { --kp: 0.25; --ko: 0.55; --drift: 30s; }
  .g-neon { --kp: 0.5; --ko: 1.3; --kt: 0.35; }

  .edge, .corner {
    position: absolute;
    overflow: hidden;
    filter: blur(var(--blur));
    opacity: min(1, calc((0.3 + var(--level) * 0.7) * var(--k) * var(--ko)));
    will-change: transform, opacity;
  }
  .edge.top, .edge.bottom { left: 0; right: 0; height: calc(var(--th) * var(--kt)); }
  .edge.left, .edge.right { top: 0; bottom: 0; width: calc(var(--th) * var(--kt)); }
  .edge.top { top: 0; transform-origin: top; mask-image: linear-gradient(to bottom, #000, transparent); }
  .edge.bottom { bottom: 0; transform-origin: bottom; mask-image: linear-gradient(to top, #000, transparent); }
  .edge.left { left: 0; transform-origin: left; mask-image: linear-gradient(to right, #000, transparent); }
  .edge.right { right: 0; transform-origin: right; mask-image: linear-gradient(to left, #000, transparent); }
  .g-neon .edge.top { mask-image: linear-gradient(to bottom, #000 25%, transparent); }
  .g-neon .edge.bottom { mask-image: linear-gradient(to top, #000 25%, transparent); }
  .g-neon .edge.left { mask-image: linear-gradient(to right, #000 25%, transparent); }
  .g-neon .edge.right { mask-image: linear-gradient(to left, #000 25%, transparent); }
  /* Bass-Kick schiebt das Licht nach vorn */
  .edge.top, .edge.bottom { transform: scaleY(calc(1 + var(--pulse) * var(--kp) * var(--k))); }
  .edge.left, .edge.right { transform: scaleX(calc(1 + var(--pulse) * var(--kp) * var(--k))); }

  /* Ruhige Stellen: die Farben treiben langsam am Rand entlang */
  .drift { position: absolute; }
  .top .drift, .bottom .drift {
    inset: 0 auto 0 -50%;
    width: 200%;
    background: linear-gradient(90deg, var(--c1), var(--c2), var(--c1), var(--c2), var(--c1));
    animation: drift-x var(--drift) ease-in-out infinite alternate;
  }
  .left .drift, .right .drift {
    inset: -50% 0 auto 0;
    height: 200%;
    background: linear-gradient(180deg, var(--c2), var(--c1), var(--c2), var(--c1), var(--c2));
    animation: drift-y var(--drift) ease-in-out infinite alternate;
  }
  .g-pulse .drift { background: var(--c1); }

  /* Regenbogen statt Cover-Farben */
  .rainbow .top .drift, .rainbow .bottom .drift { background: linear-gradient(90deg, #ff2d55, #ff9500, #ffd60a, #34c759, #0a84ff, #bf5af2, #ff2d55, #ff9500, #ffd60a); }
  .rainbow .left .drift, .rainbow .right .drift { background: linear-gradient(180deg, #ff2d55, #ff9500, #ffd60a, #34c759, #0a84ff, #bf5af2, #ff2d55, #ff9500, #ffd60a); }

  /* Wellen: Kante als laufende, unregelmäßige Welle; eine Kachel = 13 × Dicke */
  .g-wave { --kp: 0.8; --ko: 1.15; --wl: calc(var(--th) * 13); }
  .g-wave .edge { filter: blur(calc(var(--blur) * 0.45)); }
  .g-wave .drift { mask-image: var(--wm); mask-repeat: repeat; }
  .g-wave .top .drift, .g-wave .bottom .drift { mask-size: var(--wl) 100%; animation: wave-x var(--ws) linear infinite; }
  .g-wave .left .drift, .g-wave .right .drift { mask-size: 100% var(--wl); animation: wave-y var(--ws) linear infinite; }
  .g-wave .bottom .drift, .g-wave .left .drift { animation-direction: reverse; }
  @keyframes wave-x { from { mask-position: 0 0; } to { mask-position: var(--wl) 0; } }
  @keyframes wave-y { from { mask-position: 0 0; } to { mask-position: 0 var(--wl); } }
  @keyframes drift-x { from { transform: translateX(-20%); } to { transform: translateX(20%); } }
  @keyframes drift-y { from { transform: translateY(-20%); } to { transform: translateY(20%); } }

  .corner {
    width: calc(var(--th) * 3.2);
    aspect-ratio: 1;
    overflow: visible;
    transform: scale(calc(1 + var(--pulse) * var(--kp) * 0.6 * var(--k)));
  }
  .tl { top: 0; left: 0; transform-origin: top left; background: radial-gradient(circle at 0 0, var(--c1), color-mix(in srgb, var(--c2) 60%, transparent) 35%, transparent 70%); }
  .tr { top: 0; right: 0; transform-origin: top right; background: radial-gradient(circle at 100% 0, var(--c2), color-mix(in srgb, var(--c1) 60%, transparent) 35%, transparent 70%); }
  .bl { bottom: 0; left: 0; transform-origin: bottom left; background: radial-gradient(circle at 0 100%, var(--c2), color-mix(in srgb, var(--c1) 60%, transparent) 35%, transparent 70%); }
  .br { bottom: 0; right: 0; transform-origin: bottom right; background: radial-gradient(circle at 100% 100%, var(--c1), color-mix(in srgb, var(--c2) 60%, transparent) 35%, transparent 70%); }

  @media (prefers-reduced-motion: reduce) {
    .drift { animation: none; }
  }
</style>
