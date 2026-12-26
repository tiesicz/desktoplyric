<script lang="ts">
  import { materialize } from '../materialize'
  import type { Card, SearchResults, Track } from '../../shared/types'
  import { control, toast, tr, ui } from '../state.svelte'
  import Icon from './Icon.svelte'

  let q = $state('')
  let res = $state<SearchResults | null>(null)
  let busy = $state(false)
  let timer: ReturnType<typeof setTimeout>
  let seq = 0

  function onInput() {
    clearTimeout(timer)
    timer = setTimeout(run, 300)
  }

  async function run() {
    const my = ++seq
    if (!q.trim()) { res = null; return }
    busy = true
    const r = await window.api.search(q)
    if (my !== seq) return // veraltete Antwort
    busy = false
    if (r.error) toast(r.error)
    else res = r.ok!
  }

  const close = () => (ui.searchOpen = false)
  const playTrack = (t: Track) => { control('play', { uris: [t.uri] }); close() }
  const playCard = (c: Card) => { control('play', { context_uri: c.uri }); close() }
  async function queue(e: MouseEvent, t: Track) {
    e.stopPropagation()
    const r = await window.api.control('queue', t.uri)
    toast(r.error ?? tr('„{title}“ zur Warteschlange hinzugefügt.', { title: t.title }))
  }

  const focus = (el: HTMLInputElement) => { setTimeout(() => el.focus(), 50) }
</script>

<div class="search glass hit" role="dialog" tabindex="-1" aria-label={tr('Suche')} transition:materialize={{ y: 18 }}
  onkeydown={(e) => e.key === 'Escape' && close()}>
  <div class="field">
    <Icon name="search" size={18} />
    <input use:focus bind:value={q} oninput={onInput} placeholder={tr('Songs, Alben, Künstler')} spellcheck="false"
      onkeydown={(e) => e.key === 'Enter' && res?.tracks[0] && playTrack(res.tracks[0])} />
    <button class="x" aria-label={tr('Suche schließen')} onclick={close}><Icon name="close" size={16} /></button>
  </div>

  {#if !ui.account.loggedIn}
    <p class="hint">{tr('Die Suche braucht eine Spotify-Anmeldung.')}</p>
  {:else if res}
    <div class="results">
      {#if res.tracks.length}
        <h3>Songs</h3>
        {#each res.tracks as t (t.uri)}
          <div class="row">
            <button class="main" onclick={() => playTrack(t)}>
              <img src={t.cover} alt="" /><span class="txt"><span class="t">{t.title}</span><span class="a">{t.artists}</span></span>
            </button>
            <button class="add" aria-label={tr('Zur Warteschlange')} title={tr('Zur Warteschlange')} onclick={(e) => queue(e, t)}><Icon name="queue" size={16} /></button>
          </div>
        {/each}
      {/if}
      {#if res.albums.length}
        <h3>{tr('Alben')}</h3>
        <div class="cards">
          {#each res.albums as c (c.uri)}
            <button class="card" onclick={() => playCard(c)}><img src={c.cover} alt="" /><span class="t">{c.name}</span><span class="a">{c.sub}</span></button>
          {/each}
        </div>
      {/if}
      {#if res.artists.length}
        <h3>{tr('Künstler')}</h3>
        <div class="cards">
          {#each res.artists as c (c.uri)}
            <button class="card artist" onclick={() => playCard(c)}><img src={c.cover} alt="" /><span class="t">{c.name}</span></button>
          {/each}
        </div>
      {/if}
      {#if !res.tracks.length && !res.albums.length && !res.artists.length}
        <p class="hint">{tr('Nichts gefunden.')}</p>
      {/if}
    </div>
  {:else if busy}
    <p class="hint">{tr('Suche …')}</p>
  {/if}
</div>

<style>
  /* direkt über der Player-Leiste; Ergebnisse wachsen nach oben, das Feld bleibt unten */
  .search {
    position: absolute;
    left: 50%;
    bottom: calc(4vh + 150px);
    translate: -50% 0; /* transform bleibt frei für das Einblenden */
    transform-origin: 50% 100%;
    width: min(760px, 90vw);
    max-height: 60vh;
    display: flex;
    flex-direction: column-reverse;
    border-radius: 28px;
    background: rgba(16, 16, 20, 0.78);
    padding: 10px;
    z-index: 5;
    box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent) 45%, transparent), 0 0 40px color-mix(in srgb, var(--accent) 25%, transparent), 0 24px 60px rgba(0, 0, 0, 0.45);
  }
  .field {
    display: flex; align-items: center; gap: 12px; padding: 8px 8px 8px 18px; color: var(--text);
    border-radius: 20px; background: rgba(255, 255, 255, 0.08);
  }
  input { flex: 1; font: inherit; font-size: 21px; font-weight: 500; color: var(--text); background: none; border: 0; outline: none; padding: 10px 0; }
  input::placeholder { color: var(--text-dim); }
  .x { width: 32px; height: 32px; }
  .results { overflow-y: auto; padding: 4px 6px 8px; scrollbar-width: thin; }
  h3 { margin: 14px 8px 6px; font-size: 12px; font-weight: 600; color: var(--text-dim); letter-spacing: 0.05em; }
  .row { display: flex; align-items: center; }
  .main { flex: 1; min-width: 0; display: flex; gap: 12px; justify-content: flex-start; padding: 6px 8px; border-radius: 12px; text-align: left; }
  .main img { width: 40px; height: 40px; border-radius: 6px; object-fit: cover; flex: none; background: rgba(255, 255, 255, 0.08); }
  .txt { display: grid; min-width: 0; }
  .t, .a { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .t { font-size: 14px; font-weight: 600; }
  .a { font-size: 12.5px; color: var(--text-dim); }
  .add { width: 34px; height: 34px; flex: none; color: var(--text-dim); }
  .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 6px; }
  .card { display: grid; gap: 4px; justify-items: start; align-content: start; padding: 8px; border-radius: 12px; text-align: left; min-width: 0; }
  .card img { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 8px; background: rgba(255, 255, 255, 0.08); }
  .card.artist img { border-radius: 50%; }
  .card .t, .card .a { max-width: 100%; }
  .hint { color: var(--text-dim); font-size: 14px; padding: 10px 14px; margin: 0; }
</style>
