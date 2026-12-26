<script lang="ts">
  import { fade } from 'svelte/transition'
  import type { RowItem } from '../../shared/carousel'
  import { canPlay, carousel, goTo, play, row, wheel } from '../carousel.svelte'
  import { draggable } from '../draggable.svelte'
  import { tr, ui } from '../state.svelte'
  import Icon from './Icon.svelte'

  let width = $state(innerWidth)
  const f = $derived(ui.settings.flow)
  // auf schmalen Bildschirmen weniger Cover je Seite
  const sides = $derived(Math.min(f.sides, width >= 2200 ? 4 : width >= 1600 ? 3 : 2))
  const items = $derived(row())
  const visible = $derived(items.filter((it) => Math.abs(it.rel - carousel.offset) <= sides + 1))
  const focus = $derived(items.find((it) => it.rel === carousel.offset) ?? items.find((it) => it.rel === 0))

  function click(it: RowItem) {
    if (it.rel === carousel.offset) play(it)
    else goTo(it.rel, items) // erst in die Mitte holen, zweiter Klick spielt
  }
</script>

<svelte:window bind:innerWidth={width} />

<div class="flow hit" class:reflect={f.reflection} use:draggable={'flow'} style:--scale={f.size}
  onwheel={(e) => wheel(e, items)} role="listbox" tabindex="-1" aria-label={tr('Songs, mit dem Mausrad blättern')}
  onkeydown={(e) => {
    if (e.key === 'ArrowLeft') goTo(carousel.offset - 1, items)
    if (e.key === 'ArrowRight') goTo(carousel.offset + 1, items)
    if (e.key === 'Enter' && focus) play(focus)
  }}>
  <div class="stage">
    {#each visible as it (it.id)}
      {@const k = it.rel - carousel.offset}
      {@const a = Math.abs(k)}
      <button class="cover" class:center={k === 0} class:playing={it.rel === 0} class:hidden={a > sides}
        disabled={k === 0 && !canPlay(it)} transition:fade={{ duration: 300 }}
        role="option" aria-selected={k === 0}
        aria-label={k === 0 ? (it.rel === 0 ? tr('Abspielen/Pause') : tr('{title} abspielen', { title: it.track.title })) : it.track.title}
        style:--k={k} style:--a={a} style:z-index={20 - a}
        onclick={() => click(it)}>
        {#key it.rel === 0 ? ui.playback.track?.id : ''}
          <span class="art" class:pop={it.rel === 0}>
            {#if it.track.cover}
              <img src={it.track.cover} alt="" draggable="false" />
            {:else}
              <span class="ph">{it.track.title.slice(0, 1)}</span>
            {/if}
          </span>
        {/key}
        {#if k === 0 && canPlay(it)}
          <!-- Blättern spielt nichts ab; erst ein Druck auf das mittlere Cover -->
          <span class="ov" class:show={it.rel !== 0 || !ui.playback.isPlaying}>
            <Icon name={it.rel === 0 && ui.playback.isPlaying ? 'pause' : 'play'} size={30} />
          </span>
        {/if}
      </button>
    {/each}
  </div>

  {#if focus}
    {#key focus.id}
      <div class="label shadow-text" in:fade={{ duration: 250 }}>
        <div class="t">{focus.track.title}</div>
        <div class="a">{focus.track.artists}</div>
        {#if focus.rel !== 0}
          <div class="hint">{focus.rel < 0 ? tr('Schon gehört') : focus.rel === 1 ? tr('In 1 Song') : tr('In {n} Songs', { n: focus.rel })}{canPlay(focus) ? tr(' · Klicken zum Abspielen') : ''}</div>
        {/if}
      </div>
    {/key}
  {/if}
</div>

<style>
  .flow {
    --size: calc(clamp(170px, 12.5vw, 300px) * var(--scale));
    position: absolute;
    left: 50%;
    top: 56%;
    transform: translate(-50%, -50%);
    width: var(--size);
    cursor: grab;
    outline: none;
  }
  .stage { position: relative; width: var(--size); height: var(--size); perspective: 1400px; }
  .cover {
    position: absolute;
    inset: 0;
    padding: 0;
    border-radius: 16px;
    /* Seiten: kleiner, zur Mitte gedreht, nach hinten versetzt */
    --tf:
      translateX(calc(var(--k) * var(--size) * 0.62 + clamp(-1, var(--k), 1) * var(--size) * 0.4))
      translateZ(calc(var(--a) * -70px))
      rotateY(calc(clamp(-1, var(--k), 1) * -28deg))
      scale(calc(1 - min(var(--a), 4) * 0.08));
    transform: var(--tf);
    transition: transform 0.55s var(--spring-soft), opacity 0.4s, filter 0.4s;
    opacity: calc(1 - var(--a) * 0.14);
    filter: brightness(calc(1 - var(--a) * 0.12));
  }
  .cover.hidden { opacity: 0; pointer-events: none; }
  .cover:hover:not(:disabled) {
    background: none;
    transform: var(--tf) translateY(-10px) scale(1.09);
    filter: brightness(1.08);
    z-index: 40 !important;
  }
  .cover:active:not(:disabled) { transform: var(--tf) scale(0.95); }
  .cover:disabled { cursor: default; }
  .reflect .cover { -webkit-box-reflect: below 6px linear-gradient(transparent 70%, rgba(255, 255, 255, 0.16)); }

  .art { display: block; width: 100%; height: 100%; border-radius: 16px; }
  img, .ph {
    width: 100%;
    height: 100%;
    border-radius: 16px;
    object-fit: cover;
    display: block;
    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.45);
  }
  .center img, .center .ph { box-shadow: 0 28px 70px rgba(0, 0, 0, 0.55); }
  .playing img, .playing .ph {
    outline: 1.5px solid color-mix(in srgb, var(--accent) 70%, white);
    outline-offset: -1px;
    box-shadow: 0 0 50px color-mix(in srgb, var(--accent) 40%, transparent), 0 28px 70px rgba(0, 0, 0, 0.55);
  }
  .ph { display: grid; place-items: center; background: rgba(255, 255, 255, 0.1); font: 700 48px var(--display-font); color: var(--text-dim); }

  .ov {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 72px;
    height: 72px;
    margin: -36px 0 0 -36px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    color: #fff;
    background: rgba(255, 255, 255, 0.18);
    backdrop-filter: blur(18px) saturate(1.8);
    box-shadow: inset 0 0.5px 0 rgba(255, 255, 255, 0.5), 0 8px 24px rgba(0, 0, 0, 0.3);
    opacity: 0;
    transform: scale(0.6);
    transition: opacity 0.25s, transform 0.35s var(--ease-ios);
    pointer-events: none;
  }
  .ov.show, .cover:hover .ov { opacity: 1; transform: scale(1); }
  .cover:hover .ov.show { transform: scale(1.12); }

  /* Songwechsel: Cover federt einmal auf */
  .pop { animation: pop 0.7s var(--ease-ios); }
  @keyframes pop { 0% { transform: scale(0.82); opacity: 0.4; } 100% { transform: scale(1); opacity: 1; } }

  .label {
    margin-top: calc(var(--size) * 0.3 + 18px);
    width: max(var(--size), 420px);
    margin-left: calc((var(--size) - max(var(--size), 420px)) / 2);
    text-align: center;
  }
  .t { font: 700 20px/1.25 var(--display-font); letter-spacing: -0.02em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .a { font-size: 14px; color: var(--text-dim); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .hint { font-size: 12px; color: color-mix(in srgb, var(--accent) 70%, white); margin-top: 6px; }

  :global(:root.calm) .cover, :global(:root.calm) .cover:hover { transition: opacity 0.3s; }
  :global(:root.calm) .cover:hover:not(:disabled) { transform: var(--tf); }
  :global(:root.calm) .pop { animation: none; }
</style>
