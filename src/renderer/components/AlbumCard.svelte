<script lang="ts">
  import { fade, scale } from 'svelte/transition'
  import { draggable } from '../draggable.svelte'
  import { control, tr, ui } from '../state.svelte'
  import Icon from './Icon.svelte'

  const t = $derived(ui.playback.track!)
  const playing = $derived(ui.playback.isPlaying)
</script>

<div class="card glass hit" use:draggable={'album'}>
  <div class="stack art">
    {#key t.cover}
      <div class="cover" in:scale={{ start: 0.9, duration: 650 }} out:fade={{ duration: 500 }}>
        {#if t.cover}<img src={t.cover} alt="" draggable="false" />{/if}
      </div>
    {/key}
    <!-- Abspielen nur per Druck auf den Knopf; sichtbar bei Pause oder beim Drüberfahren -->
    <button class="playbtn glass" class:paused={!playing} aria-label={playing ? 'Pause' : tr('Abspielen')} onclick={() => control('toggle')}>
      <Icon name={playing ? 'pause' : 'play'} size={34} />
    </button>
  </div>
  <div class="stack">
    {#key t.id}
      <div class="meta" in:fade={{ duration: 500, delay: 150 }} out:fade={{ duration: 250 }}>
        <div class="title">{t.title}</div>
        <div class="artist">{t.artists}</div>
      </div>
    {/key}
  </div>
</div>

<style>
  /* links neben der Mitte; die Lyrics stehen rechts daneben */
  .card {
    --pos: translate(-108%, -56%);
    position: absolute;
    left: 50%;
    top: 50%;
    transform: var(--pos);
    width: clamp(240px, 18vw, 380px);
    padding: 12px 12px 18px;
    border-radius: 28px;
    cursor: grab;
    transition: transform 0.6s var(--ease-ios);
  }
  :global(:root.tilt) .card { transform: var(--pos) perspective(1100px) rotateY(12deg); }
  .card:hover, :global(:root.tilt) .card:hover { transform: var(--pos) scale(1.04); }
  .stack { display: grid; }
  .stack > * { grid-area: 1 / 1; }
  .cover {
    aspect-ratio: 1;
    border-radius: 18px;
    overflow: hidden;
    background: rgba(255, 255, 255, 0.06);
    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.4), 0 0 50px color-mix(in srgb, var(--accent) 25%, transparent);
  }
  img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .playbtn {
    place-self: center;
    width: 76px;
    height: 76px;
    color: #fff;
    opacity: 0;
    transform: scale(0.7);
    transition: opacity 0.25s, transform 0.35s var(--ease-ios);
  }
  .playbtn.paused, .art:hover .playbtn { opacity: 1; transform: scale(1); }
  .playbtn:hover { transform: scale(1.12) !important; background: rgba(255, 255, 255, 0.3); }
  .meta { padding: 14px 6px 0; min-width: 0; }
  .title {
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.02em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .artist { margin-top: 3px; font-size: 15px; color: var(--text-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  :global(:root.calm) .card:hover { transform: var(--pos); }
</style>
