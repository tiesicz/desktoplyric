<script lang="ts">
  import { fade } from 'svelte/transition'
  import type { Track, VideoHit } from '../../shared/types'
  import { videoIdFrom } from '../../shared/youtube'
  import { bg, saveSettings, toast, tr, ui } from '../state.svelte'

  const t = $derived(ui.playback.track)
  const pref = $derived(t ? ui.settings.bgPrefs[t.id] : undefined)
  const current = $derived(pref !== undefined ? pref : bg.autoIds[bg.autoIndex])
  let hits = $state<VideoHit[] | null>(null)
  let busy = $state(false)
  let link = $state('')

  function setPref(id: string | undefined) {
    if (!t) return
    const prefs = { ...ui.settings.bgPrefs }
    if (id === undefined) delete prefs[t.id]
    else prefs[t.id] = id
    saveSettings({ bgPrefs: prefs })
  }

  async function find(artistOnly: boolean) {
    if (!t) return
    busy = true
    const r = await window.api.findVideos($state.snapshot(t) as Track, artistOnly)
    busy = false
    if (r.error) toast(r.error)
    else hits = r.ok!
  }

  function useLink() {
    const id = videoIdFrom(link)
    if (!id) return toast(tr('Das ist kein gültiger YouTube-Link.'))
    setPref(id)
    link = ''
  }
</script>

<div class="picker glass hit" role="dialog" tabindex="-1" aria-label={tr('Musikvideo wählen')} transition:fade={{ duration: 120 }}
  onkeydown={(e) => e.key === 'Escape' && (ui.videoOpen = false)}>
  <div class="head">{tr('Musikvideo für „{title}“', { title: t?.title ?? '–' })}</div>
  <div class="row">
    <button class:on={pref === undefined} onclick={() => setPref(undefined)}>{tr('Automatisch')}</button>
    <button class:on={pref === ''} onclick={() => setPref('')}>{tr('Kein Video')}</button>
  </div>
  <div class="link">
    <input bind:value={link} placeholder={tr('YouTube-Link einfügen')} spellcheck="false" onkeydown={(e) => e.key === 'Enter' && useLink()} />
    <button onclick={useLink} disabled={!link.trim()}>{tr('Übernehmen')}</button>
  </div>
  <div class="row">
      <button onclick={() => find(false)} disabled={busy}>{tr('Videos zum Song')}</button>
      <button onclick={() => find(true)} disabled={busy}>{tr('Weitere vom Künstler')}</button>
    </div>
    <div class="hits">
      {#each hits ?? [] as h (h.id)}
        <button class="hitrow" class:on={current === h.id} onclick={() => setPref(h.id)}>
          <img src={h.thumb} alt="" /><span class="txt"><span class="t">{h.title}</span><span class="a">{h.channel}</span></span>
        </button>
      {/each}
    </div>
</div>

<style>
  .picker {
    position: absolute;
    bottom: calc(4vh + 170px);
    left: 50%;
    transform: translateX(-50%);
    width: 420px;
    max-height: 56vh;
    overflow-y: auto;
    padding: 12px;
    border-radius: 18px;
    background: rgba(16, 16, 20, 0.88);
    display: grid;
    gap: 10px;
    user-select: text;
  }
  .head { font-size: 14px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .row { display: flex; gap: 6px; flex-wrap: wrap; }
  .row button, .link button { padding: 7px 12px; border-radius: 10px; font-size: 13px; background: rgba(255, 255, 255, 0.08); }
  .row button.on { background: #fff; color: #000; }
  .link { display: flex; gap: 6px; }
  input {
    flex: 1; font: inherit; font-size: 13px; color: inherit; outline: none;
    background: rgba(255, 255, 255, 0.07); border: 1px solid var(--glass-border); border-radius: 10px; padding: 7px 10px;
  }
  .hits { display: grid; gap: 2px; }
  .hitrow { display: flex; gap: 10px; justify-content: flex-start; padding: 6px; border-radius: 10px; text-align: left; }
  .hitrow.on { background: rgba(255, 255, 255, 0.14); }
  .hitrow img { width: 96px; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 6px; flex: none; }
  .txt { display: grid; min-width: 0; align-content: center; }
  .t, .a { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .t { font-size: 13px; }
  .a { font-size: 12px; color: var(--text-dim); }
</style>
