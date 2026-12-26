<script lang="ts">
  import { fade } from 'svelte/transition'
  import type { RowItem } from '../../shared/carousel'
  import { progressAt } from '../../shared/playback'
  import { canPlay, carousel, goTo, play, row, wheel } from '../carousel.svelte'
  import { draggable } from '../draggable.svelte'
  import { control, frame, tr, ui } from '../state.svelte'
  import Icon from './Icon.svelte'

  const f = $derived(ui.settings.flow)
  const p = $derived(ui.playback)
  const items = $derived(row())
  // Ring: Blickposition oben, Nachbarn im Uhrzeigersinn rechts herum, gehörte links herum
  const span = $derived(Math.max(3, f.sides + 2))
  const step = $derived(150 / span)
  const visible = $derived(items.filter((it) => Math.abs(it.rel - carousel.offset) <= span))
  const focus = $derived(items.find((it) => it.rel === carousel.offset) ?? items.find((it) => it.rel === 0))

  const pos = $derived(progressAt(p, frame.now))
  const dur = $derived(p.track?.durationMs ?? 0)
  const fmt = (ms: number) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
  const C = 2 * Math.PI * 48 // Umfang des Fortschrittsrings (viewBox 100)

  function click(it: RowItem) {
    if (it.rel === carousel.offset) play(it)
    else goTo(it.rel, items)
  }
  function seek(e: MouseEvent) {
    if (!p.caps.seek || !dur) return
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const ang = Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2)))
    control('seek', (((ang / (2 * Math.PI)) + 1) % 1) * dur)
  }
</script>

<div class="circle hit" use:draggable={'circle'} style:--scale={f.size} onwheel={(e) => wheel(e, items)}
  role="listbox" tabindex="-1" aria-label={tr('Songs im Kreis, mit dem Mausrad drehen')}
  onkeydown={(e) => {
    if (e.key === 'ArrowLeft') goTo(carousel.offset - 1, items)
    if (e.key === 'ArrowRight') goTo(carousel.offset + 1, items)
    if (e.key === 'Enter' && focus) play(focus)
  }}>
  <!-- Fortschrittsring: anklicken zum Spulen -->
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <svg class="ring" data-nodrag viewBox="0 0 100 100" role="slider" tabindex="-1" aria-label="Position"
    aria-valuemin={0} aria-valuemax={dur} aria-valuenow={pos} onclick={seek}>
    <circle cx="50" cy="50" r="48" class="bgc" />
    <circle cx="50" cy="50" r="48" class="fg" stroke-dasharray={C} stroke-dashoffset={dur ? C * (1 - pos / dur) : C} />
  </svg>

  <!-- Platte in der Mitte: dreht sich, solange Musik läuft -->
  <button class="disc" class:spin={p.isPlaying} aria-label={p.isPlaying ? 'Pause' : tr('Abspielen')} onclick={() => control('toggle')}>
    {#key p.track?.id}
      <span class="disc-art pop" in:fade={{ duration: 400 }}>
        {#if p.track?.cover}<img src={p.track.cover} alt="" draggable="false" />{/if}
      </span>
    {/key}
    <span class="hole"></span>
  </button>

  {#each visible as it (it.id)}
    {@const k = it.rel - carousel.offset}
    <button class="orb" class:focus={k === 0} class:playing={it.rel === 0} class:hidden={Math.abs(k) > span - 1}
      style:--ang="{k * step}deg" style:z-index={10 - Math.abs(k)} transition:fade={{ duration: 300 }}
      role="option" aria-selected={k === 0} aria-label={it.track.title} title="{it.track.title} · {it.track.artists}"
      onclick={() => click(it)}>
      <span class="orb-in">
        {#if it.track.cover}<img src={it.track.cover} alt="" draggable="false" />{:else}<span class="ph">{it.track.title.slice(0, 1)}</span>{/if}
        {#if k === 0 && it.rel !== 0 && canPlay(it)}<span class="ov"><Icon name="play" size={16} /></span>{/if}
      </span>
    </button>
  {/each}

  {#if focus}
    {#key focus.id}
      <div class="label shadow-text" in:fade={{ duration: 250 }}>
        <div class="t">{focus.track.title}</div>
        <div class="a">{focus.track.artists}</div>
        {#if focus.rel === 0}
          <div class="time">{fmt(pos)} / {fmt(dur)}</div>
        {:else}
          <div class="hint">{focus.rel < 0 ? tr('Schon gehört') : focus.rel === 1 ? tr('In 1 Song') : tr('In {n} Songs', { n: focus.rel })}{canPlay(focus) ? tr(' · Klicken zum Abspielen') : ''}</div>
        {/if}
      </div>
    {/key}
  {/if}
</div>

<style>
  .circle {
    --d: calc(clamp(220px, 16vw, 340px) * var(--scale)); /* Platte */
    --r: calc(var(--d) / 2 + 96px * var(--scale)); /* Radius der Cover */
    --o: calc(62px * var(--scale)); /* Cover im Ring */
    position: absolute;
    left: 50%;
    top: 52%;
    width: var(--d);
    height: var(--d);
    transform: translate(-50%, -50%);
    cursor: grab;
    outline: none;
  }
  .ring { position: absolute; inset: -18px; width: calc(100% + 36px); height: calc(100% + 36px); transform: rotate(-90deg); cursor: pointer; }
  .ring circle { fill: none; stroke-width: 1.6; }
  .bgc { stroke: rgba(255, 255, 255, 0.16); }
  .fg { stroke: color-mix(in srgb, var(--accent) 85%, white); stroke-linecap: round; filter: drop-shadow(0 0 3px var(--accent)); }

  .disc { position: absolute; inset: 0; padding: 0; border-radius: 50%; overflow: hidden; box-shadow: 0 30px 80px rgba(0, 0, 0, 0.55), 0 0 60px color-mix(in srgb, var(--accent) 30%, transparent); }
  .disc:hover { background: none; transform: scale(1.03); }
  .disc-art { position: absolute; inset: 0; animation: spin 24s linear infinite paused; }
  .spin .disc-art { animation-play-state: running; }
  .disc img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .hole { position: absolute; left: 50%; top: 50%; width: 14%; height: 14%; transform: translate(-50%, -50%); border-radius: 50%; background: rgba(10, 10, 12, 0.85); box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.15); }
  @keyframes spin { to { transform: rotate(360deg); } }

  .orb {
    position: absolute;
    left: calc(50% - var(--o) / 2);
    top: calc(50% - var(--o) / 2);
    width: var(--o);
    height: var(--o);
    padding: 0;
    border-radius: 14px;
    /* um die Mitte drehen, Cover selbst bleibt aufrecht */
    --tf: rotate(var(--ang)) translateY(calc(-1 * var(--r))) rotate(calc(-1 * var(--ang)));
    transform: var(--tf);
    transition: transform 0.6s var(--spring-soft), opacity 0.4s;
  }
  .orb-in { display: block; width: 100%; height: 100%; border-radius: 14px; overflow: hidden; box-shadow: 0 10px 26px rgba(0, 0, 0, 0.45); transition: transform 0.35s var(--ease-ios); }
  .orb img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .orb.focus .orb-in { transform: scale(1.45); box-shadow: 0 16px 40px rgba(0, 0, 0, 0.5); outline: 1.5px solid rgba(255, 255, 255, 0.6); outline-offset: -1px; }
  .orb.playing .orb-in { outline: 1.5px solid color-mix(in srgb, var(--accent) 70%, white); outline-offset: -1px; }
  .orb:hover { background: none; }
  .orb:hover .orb-in { transform: scale(1.3); }
  .orb.focus:hover .orb-in { transform: scale(1.55); }
  .orb.hidden { opacity: 0; pointer-events: none; }
  .orb-in { position: relative; }
  .ov { position: absolute; inset: 0; display: grid; place-items: center; color: #fff; background: rgba(0, 0, 0, 0.3); }
  .ph { display: grid; place-items: center; width: 100%; height: 100%; background: rgba(255, 255, 255, 0.12); font: 700 22px var(--display-font); }

  .pop { animation: pop 0.7s var(--ease-ios), spin 24s linear infinite paused; }
  .spin .pop { animation-play-state: running; }
  @keyframes pop { 0% { scale: 0.8; } 100% { scale: 1; } }

  .label {
    position: absolute;
    top: calc(100% + var(--r) - var(--d) / 2 + var(--o));
    left: 50%;
    transform: translateX(-50%);
    width: 460px;
    text-align: center;
  }
  .t { font: 700 20px/1.25 var(--display-font); letter-spacing: -0.02em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .a { font-size: 14px; color: var(--text-dim); margin-top: 2px; }
  .time { font-size: 12px; color: var(--text-dim); margin-top: 6px; font-variant-numeric: tabular-nums; }
  .hint { font-size: 12px; color: color-mix(in srgb, var(--accent) 70%, white); margin-top: 6px; }

  :global(:root.calm) .orb, :global(:root.calm) .orb-in { transition: opacity 0.3s; }
  :global(:root.calm) .pop { animation: spin 24s linear infinite paused; }
</style>
