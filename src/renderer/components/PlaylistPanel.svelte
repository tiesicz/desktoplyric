<script lang="ts">
  import { tick, untrack } from 'svelte'
  import { fade } from 'svelte/transition'
  import type { Card, Track } from '../../shared/types'
  import { draggable } from '../draggable.svelte'
  import { connectSpotify, control, history, lib, loadList, playFrom, saveSettings, toast, tr, ui } from '../state.svelte'
  import Equalizer from './Equalizer.svelte'
  import Icon from './Icon.svelte'

  const fixed = $derived([
    { source: 'queue', name: tr('Als Nächstes') },
    { source: 'recent', name: tr('Zuletzt gehört') },
    { source: 'liked', name: tr('Lieblingssongs') }
  ])

  let dropdown = $state(false)
  let playlists = $state<Card[]>([])
  let menu = $state<{ x: number; y: number; track: Track } | null>(null)
  let listEl = $state<HTMLElement>()

  const online = $derived(ui.account.loggedIn)
  const source = $derived(ui.settings.listSource)
  const now = $derived(ui.playback.track)
  const sub = $derived(
    !online ? tr('Zuletzt gehört')
      : lib.list?.name ?? fixed.find((f) => f.source === source)?.name ?? 'Playlist'
  )
  // Ohne Spotify: aktueller Song oben, darunter der Verlauf
  const tracks = $derived(online ? (lib.list?.tracks ?? []) : [...(now ? [now] : []), ...history.tracks])
  const isCurrent = (t: Track) =>
    !!now && (t.uri ? t.uri === now.uri : t.title === now.title && t.artists === now.artists)

  // Neu laden bei Quellwechsel, Login und (nur Warteschlange) bei jedem Songwechsel
  $effect(() => {
    if (!online) return
    void source
    void ui.settings.language // Listenname kommt übersetzt aus dem Hauptprozess
    if (source === 'queue') void now?.id
    untrack(loadList)
  })

  // Nur bei Songwechsel oder neuer Liste zum aktuellen Song springen, und nicht, solange der Nutzer selbst scrollt
  let userScroll = 0
  let followed = ''
  $effect(() => {
    const key = `${now?.id}|${lib.list?.source}|${tracks.length > 0}`
    if (key === followed) return
    followed = key
    if (Date.now() - userScroll < 8000) return
    tick().then(() => listEl?.querySelector('.current')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
  })

  async function toggleDropdown() {
    if (!online) return connectSpotify()
    dropdown = !dropdown
    if (!dropdown || playlists.length) return
    const r = await window.api.playlists()
    if (r.error) toast(r.error)
    else playlists = r.ok!
  }

  function choose(s: string) {
    dropdown = false
    if (s !== source) { lib.list = null; saveSettings({ listSource: s }) }
  }

  function play(t: Track) {
    if (isCurrent(t)) return control('toggle')
    if (online && lib.list) return playFrom(lib.list, t)
    if (online && t.uri) return control('play', { uris: [t.uri] })
    toast(tr('Songs aus dem Verlauf abspielen geht mit Spotify.'))
  }

  function openMenu(e: MouseEvent, track: Track) {
    if (!online || !track.uri) return
    e.preventDefault()
    menu = { x: Math.min(e.clientX, innerWidth - 220), y: Math.min(e.clientY, innerHeight - 100), track }
  }

  async function enqueue(t: Track, msg: string) {
    menu = null
    const r = await window.api.control('queue', t.uri)
    toast(r.error ?? msg)
  }
</script>

<svelte:window onclick={() => (menu = null)} />

<div class="panel glass thick hit" use:draggable={'playlist'}>
  <header>
    {#if now?.cover}<img class="head-cover" src={now.cover} alt="" draggable="false" />{:else}<span class="head-cover ph"></span>{/if}
    <div class="pick">
      <button class="name" aria-haspopup="listbox" aria-expanded={dropdown} onclick={toggleDropdown}>
        <span>{tr('Weiter hören')}</span><Icon name="chevron" size={14} />
      </button>
      <div class="sub">{sub}</div>
      {#if dropdown}
        <div class="dropdown glass panel-solid" role="listbox" transition:fade={{ duration: 120 }}>
          {#each fixed as f (f.source)}
            <button role="option" aria-selected={source === f.source} class:on={source === f.source} onclick={() => choose(f.source)}>{f.name}</button>
          {/each}
          {#if playlists.length}<div class="sep">Playlists</div>{/if}
          {#each playlists as p (p.id)}
            <button role="option" aria-selected={source === 'playlist:' + p.id} class:on={source === 'playlist:' + p.id} onclick={() => choose('playlist:' + p.id)}>
              {#if p.cover}<img src={p.cover} alt="" />{/if}<span>{p.name}</span>
            </button>
          {/each}
        </div>
      {/if}
    </div>
    {#if online}
      <button class="icon" class:spin={lib.loading} aria-label={tr('Aktualisieren')} onclick={loadList}><Icon name="refresh" size={15} /></button>
    {/if}
  </header>

  <!-- merkt nur, dass der Nutzer selbst scrollt -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="list" bind:this={listEl} onwheel={() => (userScroll = Date.now())} onpointerdown={() => (userScroll = Date.now())}>
    {#if online && lib.error}
      <p class="hint">{lib.error}</p>
    {:else if !tracks.length}
      <p class="hint">{online && source === 'queue' ? tr('Die Warteschlange ist leer.') : tr('Noch nichts gehört.')}</p>
    {/if}
    {#each tracks as t, i (i + (t.uri ?? t.title))}
      {@const current = isCurrent(t)}
      <button class="row" class:current oncontextmenu={(e) => openMenu(e, t)} onclick={() => play(t)}>
        {#if t.cover}<img src={t.cover} alt="" loading="lazy" draggable="false" />{:else}<span class="ph"></span>{/if}
        <span class="txt"><span class="t">{t.title}</span><span class="a">{t.artists}</span></span>
        {#if current}<Equalizer playing={ui.playback.isPlaying} />{/if}
      </button>
    {/each}
  </div>

  {#if !online}
    <button class="connect" onclick={connectSpotify}>{tr('Mit Spotify: Playlists & Warteschlange')}</button>
  {/if}
</div>

{#if menu}
  {@const t = menu.track}
  <div class="ctx glass panel-solid hit" role="menu" style:left="{menu.x}px" style:top="{menu.y}px" transition:fade={{ duration: 100 }}>
    <button role="menuitem" onclick={() => enqueue(t, tr('Kommt als Nächstes.'))}><Icon name="next2" size={16} />{tr('Als Nächstes')}</button>
    <button role="menuitem" onclick={() => enqueue(t, tr('Zur Warteschlange hinzugefügt.'))}><Icon name="queue" size={16} />{tr('Zur Warteschlange')}</button>
  </div>
{/if}

<style>
  .panel {
    position: absolute;
    left: 2.6vw;
    top: 24vh;
    width: 300px;
    max-height: 60vh;
    border-radius: 22px;
    display: flex;
    flex-direction: column;
    padding: 12px 8px 8px;
    cursor: grab;
    transform-origin: left center;
    transition: transform 0.6s var(--ease-ios), box-shadow 0.4s;
  }
  /* zur Mitte angewinkelt; beim Drüberfahren dreht es sich nach vorn */
  :global(:root.tilt) .panel { transform: perspective(1100px) rotateY(16deg); box-shadow: 18px 24px 60px rgba(0, 0, 0, 0.35); }
  :global(:root.tilt) .panel:hover { transform: perspective(1100px) rotateY(5deg) scale(1.02); }
  header { display: flex; align-items: center; gap: 10px; padding: 0 6px 8px; }
  .head-cover { width: 38px; height: 38px; border-radius: 8px; object-fit: cover; flex: none; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35); }
  .pick { position: relative; flex: 1; min-width: 0; }
  .name { display: flex; gap: 4px; padding: 0; font-size: 15px; font-weight: 700; letter-spacing: -0.02em; }
  .name:hover { background: none; opacity: 0.8; }
  .sub { font-size: 11.5px; color: var(--text-dim); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .icon { width: 30px; height: 30px; flex: none; background: rgba(255, 255, 255, 0.1); }
  .spin :global(svg) { animation: spin 0.9s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }

  .dropdown {
    position: absolute;
    top: 44px;
    left: -48px;
    z-index: 2;
    width: 280px;
    max-height: 46vh;
    overflow-y: auto;
    padding: 6px;
    border-radius: 14px;
    display: grid;
    gap: 1px;
    cursor: default;
  }
  .dropdown button { display: flex; gap: 10px; justify-content: flex-start; padding: 8px 10px; border-radius: 9px; font-size: 13.5px; text-align: left; }
  .dropdown button span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dropdown button.on { background: rgba(255, 255, 255, 0.12); }
  .dropdown img { width: 24px; height: 24px; border-radius: 4px; object-fit: cover; flex: none; }
  .sep { font-size: 11px; color: var(--text-dim); padding: 8px 10px 4px; }

  .list {
    flex: 1;
    overflow-y: auto;
    scrollbar-width: none;
    mask-image: linear-gradient(#000 0, #000 85%, transparent);
    padding: 4px 0 24px;
    cursor: default;
  }
  .row {
    display: flex;
    width: 100%;
    gap: 11px;
    align-items: center;
    justify-content: flex-start;
    padding: 6px 10px 6px 6px;
    border-radius: 13px;
    border: 1px solid transparent;
    text-align: left;
    transition: transform 0.3s var(--ease-ios), background 0.2s;
  }
  .row:hover { transform: translateX(4px) scale(1.03); }
  .row img { transition: transform 0.3s var(--ease-ios); }
  .row:hover img { transform: scale(1.12) rotate(-2deg); }
  :global(:root.calm) .row:hover, :global(:root.calm) .row:hover img { transform: none; }
  .row.current {
    background: color-mix(in srgb, var(--accent) 34%, rgba(40, 40, 44, 0.5));
    border-color: color-mix(in srgb, var(--accent) 60%, transparent);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25), inset 0 0.5px 0 rgba(255, 255, 255, 0.3);
    padding-top: 9px;
    padding-bottom: 9px;
  }
  .row.current .t { color: color-mix(in srgb, var(--accent) 45%, white); }
  .row img, .ph { width: 36px; height: 36px; border-radius: 7px; object-fit: cover; flex: none; background: rgba(255, 255, 255, 0.08); }
  .row.current img { width: 44px; height: 44px; }
  .txt { flex: 1; min-width: 0; display: grid; }
  .t, .a { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .t { font-size: 13px; font-weight: 600; color: var(--text); }
  .a { font-size: 11.5px; color: var(--text-dim); margin-top: 1px; }
  .hint { color: var(--text-dim); font-size: 12.5px; padding: 8px 12px; margin: 0; }
  .connect { margin: 4px 6px 2px; padding: 8px; border-radius: 10px; font-size: 12px; color: var(--text-dim); background: rgba(255, 255, 255, 0.06); }

  .ctx { position: fixed; z-index: 10; min-width: 200px; padding: 6px; border-radius: 12px; display: grid; }
  .ctx button { display: flex; gap: 10px; justify-content: flex-start; padding: 8px 10px; border-radius: 8px; font-size: 13.5px; }
</style>
