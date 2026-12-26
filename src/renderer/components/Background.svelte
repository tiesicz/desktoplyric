<script lang="ts">
  import { untrack } from 'svelte'
  import { fade } from 'svelte/transition'
  import { progressAt } from '../../shared/playback'
  import type { Track } from '../../shared/types'
  import { embedUrl } from '../../shared/youtube'
  import { bg, colors, tr, ui } from '../state.svelte'

  const YT = 'https://www.youtube-nocookie.com'
  const b = $derived(ui.settings.background)
  const mode = $derived(b.mode)
  const saver = $derived(ui.status.saver)
  const playing = $derived(ui.playback.isPlaying)
  const trackId = $derived(ui.playback.track?.id ?? '')
  const pref = $derived(trackId ? ui.settings.bgPrefs[trackId] : undefined)

  // Automatische Videosuche (ohne Key über die Suchseite, mit Key über die API)
  $effect(() => {
    const id = trackId
    bg.autoIds = []
    bg.autoIndex = 0
    if (mode !== 'video' || pref !== undefined || saver || !id) return
    untrack(async () => {
      const r = await window.api.findVideos($state.snapshot(ui.playback.track) as Track)
      if (trackId === id && r.ok) bg.autoIds = r.ok.slice(0, 5).map((h) => h.id)
    })
  })

  const videoId = $derived(
    mode !== 'video' || saver ? null : pref !== undefined ? pref || null : (bg.autoIds[bg.autoIndex] ?? null)
  )
  // Nach dem Song ohne Video: zurück zum normalen Hintergrund
  const eff = $derived(videoId ? 'video' : mode === 'video' ? b.fallback : mode)
  const songSec = () => untrack(() => progressAt(ui.playback, Date.now())) / 1000
  const src = $derived(videoId ? embedUrl(videoId, songSec()) : '')
  const cover = $derived(ui.playback.track?.cover ?? '')
  const fileUrl = $derived(b.file ? `desktoplyric-media://bg/?f=${encodeURIComponent(b.file)}` : '')
  const fileIsVideo = $derived(/\.(mp4|webm|mov|mkv)$/i.test(b.file))
  const still = $derived(saver || !playing || !b.motion)

  let frame = $state<HTMLIFrameElement>()
  let fileVideo = $state<HTMLVideoElement>()
  const send = (func: string, args: unknown[] = []) =>
    frame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), YT)

  // Ereignisse des Players abonnieren; Einbetten verboten (101/150/153) oder Video weg (100) → nächster Treffer
  function onFrameLoad() {
    frame?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 'bg', channel: 'widget' }), YT)
  }
  function onMessage(e: MessageEvent) {
    if (e.origin !== YT || typeof e.data !== 'string') return
    let d: { event?: string; info?: unknown }
    try { d = JSON.parse(e.data) } catch { return }
    if (d.event === 'onError' && pref === undefined) bg.autoIndex++
  }

  // Video im Takt der Musik; Chromium pausiert Videos in verdeckten Fenstern → beim Aufdecken an die Songstelle springen
  let visible = $state(document.visibilityState === 'visible')
  const onVis = () => {
    visible = document.visibilityState === 'visible'
    if (visible) send('seekTo', [songSec(), true])
  }
  $effect(() => {
    const run = playing && visible
    send(run ? 'playVideo' : 'pauseVideo')
    if (fileVideo) { if (run && !saver) fileVideo.play().catch(() => {}); else fileVideo.pause() }
  })
</script>

<svelte:document onvisibilitychange={onVis} />
<svelte:window onmessage={onMessage} />

{#if eff !== 'transparent'}
  <div class="bg" aria-hidden="true">
    {#key eff + src + (eff === 'cover' ? cover : '') + (eff === 'custom' ? fileUrl : '')}
      <!-- Farbverlauf bleibt beim Songwechsel stehen, nur die Farben gleiten über -->
      <div class="layer" transition:fade={{ duration: 900 }}>
        {#if eff === 'video'}
          <iframe bind:this={frame} {src} onload={onFrameLoad} title={tr('Musikvideo')} allow="autoplay; encrypted-media" tabindex="-1"></iframe>
        {:else if eff === 'cover' && cover}
          <img class="cover" class:still={still} src={cover} alt="" style:--blur="{b.blur}px" />
        {:else if eff === 'gradient'}
          <div class="grad" class:still={still} style:--ga={colors.a} style:--gb={colors.b} style:--gc={colors.accent}></div>
        {:else if eff === 'custom' && fileUrl}
          {#if fileIsVideo}
            <!-- svelte-ignore a11y_media_has_caption -->
            <video bind:this={fileVideo} src={fileUrl} muted loop autoplay playsinline></video>
          {:else}
            <img src={fileUrl} alt="" />
          {/if}
        {/if}
      </div>
    {/key}
    <div class="dim" style:opacity={b.dim}></div>
  </div>
{/if}

<style>
  .bg { position: fixed; inset: 0; overflow: hidden; pointer-events: none; background: #000; }
  .layer { position: absolute; inset: 0; }
  iframe {
    position: absolute;
    top: 50%;
    left: 50%;
    /* 16:9 bildschirmfüllend */
    /* mindestens 30 % größer als der Bildschirm: YouTubes Titelzeile, Logo und „Weitere Videos“
       liegen am Rand des Players und werden so abgeschnitten (bei 16:9 sonst sichtbar) */
    width: max(100vw, 231.1vh);
    height: max(130vh, 56.25vw);
    transform: translate(-50%, -50%);
    border: 0;
  }
  img, video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .cover {
    inset: -10%;
    width: 120%;
    height: 120%;
    filter: blur(var(--blur)) saturate(1.4) brightness(0.8);
    animation: drift 40s ease-in-out infinite alternate;
  }
  .cover.still, .grad.still { animation-play-state: paused; }
  /* Farbverlauf aus den Cover-Farben, Farben gleiten beim Songwechsel über */
  .grad {
    position: absolute;
    /* Quadrat über der Bilddiagonale: deckt beim Drehen auch auf Ultrawide alle Ecken */
    left: 50%;
    top: 50%;
    width: 150vmax;
    height: 150vmax;
    margin: -75vmax 0 0 -75vmax;
    background:
      radial-gradient(at 20% 25%, var(--ga), transparent 55%),
      radial-gradient(at 80% 30%, var(--gc), transparent 50%),
      radial-gradient(at 50% 85%, var(--gb), transparent 60%),
      #0b0b0e;
    filter: saturate(1.3);
    transition: --ga 2s, --gb 2s, --gc 2s;
    animation: swirl 30s ease-in-out infinite alternate;
  }
  @property --ga { syntax: '<color>'; inherits: false; initial-value: #333; }
  @property --gb { syntax: '<color>'; inherits: false; initial-value: #222; }
  @property --gc { syntax: '<color>'; inherits: false; initial-value: #444; }
  @keyframes swirl {
    from { transform: rotate(0deg) scale(1); }
    to { transform: rotate(25deg) scale(1.2); }
  }
  @keyframes drift {
    from { transform: scale(1) rotate(0deg); }
    to { transform: scale(1.15) rotate(6deg); }
  }
  .dim { position: absolute; inset: 0; background: #000; transition: opacity 0.4s; }
</style>
