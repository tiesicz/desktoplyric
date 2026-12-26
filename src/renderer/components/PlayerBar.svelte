<script lang="ts">
  import { fade } from 'svelte/transition'
  import { progressAt } from '../../shared/playback'
  import { layoutNames, layouts, type Device, type Layout, type Repeat } from '../../shared/types'
  import { draggable } from '../draggable.svelte'
  import { control, frame, saveSettings, toast, tr, ui } from '../state.svelte'
  import Icon from './Icon.svelte'
  import VideoPicker from './VideoPicker.svelte'

  const p = $derived(ui.playback)
  const t = $derived(p.track)
  const s = $derived(ui.settings)

  const pos = $derived(progressAt(p, frame.now))
  const dur = $derived(t?.durationMs ?? 0)

  const fmt = (ms: number) => {
    const sec = Math.floor(ms / 1000)
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`
  }

  function seek(e: MouseEvent) {
    if (!p.caps.seek || !dur) return
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    control('seek', Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * dur)
  }

  const nextRepeat: Record<Repeat, Repeat> = { off: 'context', context: 'track', track: 'off' }
  const setLayout = (layout: Layout) => saveSettings({ layout })

  let volTimer: ReturnType<typeof setTimeout>
  function volume(e: Event) {
    const v = Number((e.target as HTMLInputElement).value)
    ui.playback = { ...ui.playback, volume: v }
    clearTimeout(volTimer)
    volTimer = setTimeout(() => control('volume', v), 200)
  }

  let menu = $state(false)
  let devices = $state<Device[]>([])
  async function openMenu() {
    menu = !menu
    if (!menu || !p.caps.devices) return
    const r = await window.api.devices()
    if (r.error) toast(r.error)
    else devices = r.ok ?? []
  }
  const srcName = $derived(p.source === 'spotify' ? 'Spotify' : (p.app ?? tr('Kein Player')))
</script>

<svelte:window onclick={(e) => { if (!(e.target as Element).closest?.('.menu-wrap')) menu = false }} />

<div class="player hit shadow-text" use:draggable={'player'}>
  <!-- Zeile 1: Ansichten · Titel · Werkzeuge -->
  <div class="row top">
    <div class="dots" role="tablist" aria-label={tr('Ansicht')}>
      {#each layouts as l (l)}
        <button role="tab" class="dot" class:on={s.layout === l} aria-selected={s.layout === l}
          aria-label={tr(layoutNames[l])} title={tr(layoutNames[l])} onclick={() => setLayout(l)}></button>
      {/each}
    </div>
    <div class="info">
      {#key t?.id}
        <div in:fade={{ duration: 300 }}>
          <div class="title">{t?.title ?? tr('Gerade läuft nichts')}</div>
          <div class="sub">{t ? t.artists : (ui.account.loggedIn ? tr('Starte Musik in Spotify') : tr('Starte Musik in einem Player'))}</div>
        </div>
      {/key}
    </div>
    <div class="tools">
      {#if s.background.mode === 'video'}
        <button class="round glass" aria-label={tr('Musikvideo wählen')} aria-expanded={ui.videoOpen} class:on={ui.videoOpen}
          onclick={() => (ui.videoOpen = !ui.videoOpen)}><Icon name="video" size={15} /></button>
      {/if}
      <button class="pill glass" aria-pressed={ui.searchOpen} class:on={ui.searchOpen}
        onclick={() => (ui.searchOpen = !ui.searchOpen)}><Icon name="search" size={15} /><span>{tr('Suchen')}</span></button>
      <button class="round glass" aria-label={tr('Fokus: nur Cover und Player')} aria-pressed={ui.focus} class:on={ui.focus}
        onclick={() => (ui.focus = !ui.focus)}><Icon name="focus" size={15} /></button>
      <button class="round glass" aria-label={tr('In den Tray minimieren')} title={tr('In den Tray (läuft weiter)')}
        onclick={() => window.api.hide()}><Icon name="minimize" size={15} /></button>
    </div>
  </div>

  <!-- Zeile 2: Fortschritt -->
  <div class="progress">
    <span>{fmt(pos)}</span>
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <div class="track" class:seekable={p.caps.seek} role="slider" tabindex="-1" aria-label="Position"
      aria-valuemin={0} aria-valuemax={dur} aria-valuenow={pos} onclick={seek}>
      <div class="fill" style:transform="scaleX({dur ? pos / dur : 0})"></div>
    </div>
    <span>{fmt(dur)}</span>
  </div>

  <!-- Zeile 3: Quelle · Steuerung · Extras -->
  <div class="row controls">
    <div class="side">
      <span class="src" title={srcName}><Icon name={p.source === 'spotify' ? 'note' : 'monitor'} size={16} /></span>
      <div class="menu-wrap">
        <button class="sm" aria-label={tr('Mehr')} aria-expanded={menu} onclick={openMenu}><Icon name="dots" size={18} /></button>
        {#if menu}
          <div class="menu glass panel-solid" transition:fade={{ duration: 120 }}>
            <div class="menu-head">{tr('Quelle')}: {srcName}</div>
            {#if p.caps.devices}
              <div class="menu-head">{tr('Wiedergabe auf')}</div>
              {#each devices as d (d.id)}
                <button class="item" class:on={d.active} onclick={() => { menu = false; control('transfer', d.id) }}>
                  <Icon name={d.type === 'Computer' ? 'monitor' : 'speaker'} size={16} />{d.name}
                </button>
              {:else}
                <div class="menu-head">{tr('Keine Geräte gefunden')}</div>
              {/each}
            {/if}
            {#if p.caps.shuffle}
              <button class="item" class:on={p.shuffle} onclick={() => control('shuffle', !p.shuffle)}>
                <Icon name="shuffle" size={16} />{p.shuffle ? tr('Zufallswiedergabe an') : tr('Zufallswiedergabe aus')}
              </button>
            {/if}
            <button class="item" onclick={() => { menu = false; ui.settingsOpen = true }}><Icon name="sliders" size={16} />{tr('Einstellungen')}</button>
          </div>
        {/if}
      </div>
    </div>

    <div class="center">
      {#if p.caps.like}
        <button class="sm" class:liked={p.liked} aria-label={p.liked ? tr('Aus Lieblingssongs entfernen') : tr('Zu Lieblingssongs')}
          aria-pressed={!!p.liked} onclick={() => control('like', !p.liked)}>
          <Icon name={p.liked ? 'heartFill' : 'heart'} size={18} />
        </button>
      {/if}
      <button class="sm" aria-label={tr('Zurück')} disabled={!t} onclick={() => control('previous')}><Icon name="prev" size={20} /></button>
      <button class="play" aria-label={p.isPlaying ? 'Pause' : tr('Abspielen')} disabled={!t} onclick={() => control('toggle')}>
        <Icon name={p.isPlaying ? 'pause' : 'play'} size={26} />
      </button>
      <button class="sm" aria-label={tr('Weiter')} disabled={!t} onclick={() => control('next')}><Icon name="next" size={20} /></button>
      {#if p.caps.repeat}
        <button class="sm" class:on={p.repeat !== 'off'} aria-label={p.repeat === 'track' ? tr('Wiederholen: Song') : p.repeat === 'context' ? tr('Wiederholen: alle') : tr('Wiederholen: aus')}
          onclick={() => control('repeat', nextRepeat[p.repeat])}>
          <Icon name={p.repeat === 'track' ? 'repeatOne' : 'repeat'} size={18} />
        </button>
      {/if}
    </div>

    <div class="side right">
      <button class="sm" class:on={s.layout === 'lyrics'} aria-label="Lyrics" aria-pressed={s.layout === 'lyrics'}
        onclick={() => setLayout(s.layout === 'lyrics' ? 'flow' : 'lyrics')}><Icon name="lyrics" size={17} /></button>
      <button class="sm" class:on={s.visible.playlist} aria-label="Playlist" aria-pressed={s.visible.playlist}
        onclick={() => saveSettings({ visible: { ...s.visible, playlist: !s.visible.playlist } })}><Icon name="queue" size={17} /></button>
      <button class="sm" class:on={ui.status.moon} aria-pressed={ui.status.moon}
        aria-label={ui.status.moon ? tr('Schreibtisch wiederherstellen') : tr('Aufgeräumter Schreibtisch')}
        title={ui.status.moon ? tr('Alles wiederherstellen') : tr('Alles andere ausblenden')}
        onclick={async () => { const r = await window.api.moon(); if (r.error) toast(r.error) }}>
        <Icon name="moon" size={17} />
      </button>
      {#if p.caps.volume && p.volume !== null}
        <div class="vol">
          <Icon name={p.volume === 0 ? 'mute' : 'volume'} size={17} />
          <input type="range" min="0" max="100" value={p.volume} oninput={volume} aria-label={tr('Lautstärke')} />
        </div>
      {/if}
    </div>
  </div>
</div>
{#if ui.videoOpen}<VideoPicker />{/if}

<style>
  .player {
    position: absolute;
    left: 50%;
    bottom: 4vh;
    transform: translateX(-50%);
    width: clamp(560px, 42vw, 820px);
    display: grid;
    gap: 10px;
    cursor: grab;
  }
  .row { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 12px; }
  .dots { display: flex; gap: 2px; }
  .dot { width: 18px; height: 18px; }
  .dot::after { content: ''; width: 6px; height: 6px; border-radius: 50%; background: rgba(255, 255, 255, 0.35); transition: all 0.2s; }
  .dot.on::after { background: #fff; width: 7px; height: 7px; }
  .dot:hover { background: none; }
  .info { text-align: center; min-width: 0; max-width: 36vw; }
  .title, .sub { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .title { font-size: 13px; font-weight: 600; }
  .sub { font-size: 11.5px; color: var(--text-dim); margin-top: 1px; }
  .tools { display: flex; gap: 8px; justify-content: flex-end; }
  .round { width: 32px; height: 32px; }
  .round.on, .pill.on { background: rgba(255, 255, 255, 0.28); }
  .pill { display: flex; gap: 7px; align-items: center; height: 32px; padding: 0 14px 0 12px; font-size: 13px; font-weight: 600; }
  .round, .pill { transition: transform 0.3s var(--ease-ios), background 0.2s; }
  .round:hover, .pill:hover { transform: scale(1.12); }
  .play { transition: transform 0.3s var(--ease-ios); }
  .play:hover { transform: scale(1.12); }
  :global(:root.calm) .round:hover, :global(:root.calm) .pill:hover, :global(:root.calm) .play:hover { transform: none; }

  .progress { display: flex; align-items: center; gap: 12px; font-size: 11px; color: var(--text-dim); font-variant-numeric: tabular-nums; }
  .track { flex: 1; height: 3px; border-radius: 3px; background: rgba(255, 255, 255, 0.22); overflow: hidden; transition: height 0.15s; }
  .track.seekable { cursor: pointer; }
  .track.seekable:hover { height: 6px; }
  .fill { height: 100%; background: color-mix(in srgb, var(--accent) 80%, white); transform-origin: left; }

  .side { display: flex; align-items: center; gap: 2px; }
  .side.right { justify-content: flex-end; }
  .center { display: flex; align-items: center; gap: 8px; }
  .src { color: var(--text-dim); display: grid; width: 30px; place-items: center; }
  .sm { width: 34px; height: 34px; color: var(--text); }
  .sm.on { color: var(--accent); }
  .play { width: 46px; height: 46px; }
  .play:hover { background: rgba(255, 255, 255, 0.14); }
  .liked { color: #ff375f; }
  .vol { display: flex; align-items: center; gap: 6px; margin-left: 4px; color: var(--text); }
  .vol input { width: 72px; accent-color: #fff; cursor: pointer; }

  .menu-wrap { position: relative; }
  .menu {
    position: absolute;
    bottom: 44px;
    left: -8px;
    min-width: 240px;
    padding: 6px;
    border-radius: 14px;
    display: grid;
    gap: 1px;
    cursor: default;
    text-shadow: none;
  }
  .menu-head { font-size: 11.5px; color: var(--text-dim); padding: 6px 10px 4px; }
  .item { display: flex; gap: 10px; justify-content: flex-start; padding: 8px 10px; border-radius: 9px; font-size: 13.5px; text-align: left; }
  .item.on { color: #30d158; }
</style>
