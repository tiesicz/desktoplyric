<script lang="ts">
  import { untrack } from 'svelte'
  import { backOut } from 'svelte/easing'
  import { fade, scale } from 'svelte/transition'
  import { carousel } from './carousel.svelte'
  import AlbumCard from './components/AlbumCard.svelte'
  import CircleView from './components/CircleView.svelte'
  import Background from './components/Background.svelte'
  import Clock from './components/Clock.svelte'
  import CoverFlow from './components/CoverFlow.svelte'
  import EdgeGlow from './components/EdgeGlow.svelte'
  import Icon from './components/Icon.svelte'
  import Lyrics from './components/Lyrics.svelte'
  import PlayerBar from './components/PlayerBar.svelte'
  import PlaylistPanel from './components/PlaylistPanel.svelte'
  import Search from './components/Search.svelte'
  import SettingsPanel from './components/SettingsPanel.svelte'
  import { drag } from './draggable.svelte'
  import { colors, connectSpotify, frame, init, loadQueue, tr, ui } from './state.svelte'

  init()

  /** Zusatzfenster auf weiteren Monitoren zeigen nur das Randlicht */
  const glowOnly = location.hash === '#glow'

  // Klicks gehen durch, außer der Mauszeiger ist über einem Element mit .hit
  let capturing = false
  function onMove(e: MouseEvent) {
    if (drag.active || glowOnly) return
    const hit = !!(e.target as Element | null)?.closest?.('.hit')
    if (hit !== capturing) window.api.setCapture((capturing = hit))
  }

  // requestAnimationFrame nur, solange Musik läuft
  const playing = $derived(ui.playback.isPlaying)
  $effect(() => {
    frame.now = Date.now()
    if (!playing || glowOnly) return
    let raf = requestAnimationFrame(function loop() { frame.now = Date.now(); raf = requestAnimationFrame(loop) })
    return () => cancelAnimationFrame(raf)
  })

  // Textfelder brauchen Tastaturfokus, auch im Desktop-Modus
  $effect(() => { if (!glowOnly) window.api.setInputFocus(ui.settingsOpen || ui.searchOpen || ui.videoOpen) })

  // Design: Glas oder transparent, Akzentfarbe aus dem Cover
  $effect(() => {
    const root = document.documentElement, look = ui.settings.look
    root.classList.toggle('clear', !look.glass)
    root.style.setProperty('--glass-alpha', String(look.panelOpacity))
    root.style.setProperty('--accent', look.accentFromCover ? colors.accent : look.accent)
    root.classList.toggle('tilt', look.tilt)
  })

  // Warteschlange für Cover-Flow/Kreis bei jedem Songwechsel; Blickposition zurück zum laufenden Song
  // $derived, damit nur ein echter Songwechsel zählt und nicht jeder Poll (neues Objekt)
  const songId = $derived(ui.playback.track?.id)
  $effect(() => {
    void songId
    void ui.account.loggedIn
    untrack(() => { carousel.offset = 0; if (!glowOnly) loadQueue() })
  })

  $effect(() => { document.documentElement.classList.toggle('calm', !ui.settings.look.effects) })

  $effect(() => { document.documentElement.lang = ui.settings.language })

  const layout = $derived(ui.settings.layout)
</script>

<svelte:window onmousemove={onMove} onkeydown={(e) => e.key === 'Escape' && (ui.settingsOpen = ui.searchOpen = ui.videoOpen = false)} />

{#if ui.ready && glowOnly}
  <EdgeGlow active={ui.settings.glow.enabled && ui.settings.glow.displays[ui.displayId] === true} />
{:else if ui.ready}
  <Background />
  <EdgeGlow active={ui.settings.glow.enabled && ui.settings.glow.displays[ui.displayId] !== false} />
  {#if ui.settings.visible.clock && !ui.focus}<Clock />{/if}
  {#if ui.playback.track}
    {#key layout}
      <div class="view" in:scale={{ duration: 450, start: 0.94, easing: backOut }}>
        {#if layout === 'flow'}
          {#if ui.settings.visible.album}<CoverFlow />{/if}
        {:else if layout === 'circle'}
          <CircleView />
        {:else}
          {#if ui.settings.visible.album}<AlbumCard />{/if}
          {#if ui.settings.visible.lyrics}<Lyrics />{/if}
        {/if}
      </div>
    {/key}
  {/if}
  {#if ui.settings.visible.playlist && !ui.focus}<PlaylistPanel />{/if}
  {#if ui.settings.visible.player}<PlayerBar />{/if}
  {#if ui.searchOpen}<Search />{/if}

  <div class="corner hit">
    <button class="gear glass" aria-label={tr('Einstellungen')} aria-expanded={ui.settingsOpen}
      onclick={() => (ui.settingsOpen = !ui.settingsOpen)}>
      <Icon name="gear" size={19} />
    </button>
    {#if !ui.account.loggedIn}
      <button class="chip glass" onclick={connectSpotify}>{tr('Spotify verbinden')}</button>
    {/if}
  </div>

  {#if ui.settingsOpen}<SettingsPanel />{/if}

  {#if ui.toast}
    <div class="toast glass panel-solid" role="status" transition:fade={{ duration: 200 }}>{ui.toast}</div>
  {/if}
{/if}

<style>
  .view { position: absolute; inset: 0; pointer-events: none; }
  .view :global(.hit) { pointer-events: auto; }
  .corner { position: absolute; top: 18px; left: 22px; display: flex; gap: 8px; align-items: center; z-index: 20; }
  .chip { padding: 8px 14px; font-size: 13px; font-weight: 600; }
  .gear { width: 38px; height: 38px; }
  .toast {
    position: absolute;
    left: 50%;
    bottom: calc(4vh + 170px);
    transform: translateX(-50%);
    padding: 10px 18px;
    border-radius: 999px;
    font-size: 14px;
  }
</style>
