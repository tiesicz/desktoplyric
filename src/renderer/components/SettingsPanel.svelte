<script lang="ts">
  import { materialize } from '../materialize'
  import { connectSpotify, saveSettings, dateText, toast, tr, ui } from '../state.svelte'
  import Icon from './Icon.svelte'
  import {
    bgNames, glowStyles, layoutNames, layouts, lyricStyles, themeKeys, type BgFallback, type DisplayInfo, type GlowStyle, type LyricStyle, type Settings, type Theme
  } from '../../shared/types'

  const s = $derived(ui.settings)
  let clientId = $state(ui.settings.clientId)
  const idValid = $derived(/^[0-9a-f]{32}$/i.test(clientId.trim()))

  async function saveId() {
    await saveSettings({ clientId: clientId.trim() })
    connectSpotify()
  }
  async function logout() {
    const r = await window.api.logout()
    toast(r.error ?? tr('Von Spotify abgemeldet.'))
  }
  const clock = (patch: Partial<typeof s.clock>) => saveSettings({ clock: { ...s.clock, ...patch } })
  const visible = (patch: Partial<typeof s.visible>) => saveSettings({ visible: { ...s.visible, ...patch } })
  const lyrics = (patch: Partial<typeof s.lyrics>) => saveSettings({ lyrics: { ...s.lyrics, ...patch } })
  const glow = (patch: Partial<typeof s.glow>) => saveSettings({ glow: { ...s.glow, ...patch } })
  const glowNames: Record<GlowStyle, string> = { aurora: 'Aurora', wave: 'Wellen', pulse: 'Puls', soft: 'Sanft', neon: 'Neon' }
  const look = (patch: Partial<typeof s.look>) => saveSettings({ look: { ...s.look, ...patch } })
  const swatches = ['#ffffff', '#ff375f', '#ff9f0a', '#ffd60a', '#30d158', '#64d2ff', '#0a84ff', '#bf5af2']
  const gradients = [['#ff2d95', '#3d7bff'], ['#ff9f0a', '#ff375f'], ['#30d158', '#64d2ff'], ['#bf5af2', '#ff375f'], ['#ffd60a', '#30d158'], ['#0a84ff', '#5e5ce6']]
  const flowSet =(patch: Partial<typeof s.flow>) => saveSettings({ flow: { ...s.flow, ...patch } })
  const bgSet = (patch: Partial<typeof s.background>) => saveSettings({ background: { ...s.background, ...patch } })

  const today = new Date()

  let themeName = $state('')
  function saveTheme() {
    const name = themeName.trim()
    if (!name) return
    const snap = $state.snapshot(s)
    const { youtubeKey: _, ...background } = snap.background
    const theme = { ...Object.fromEntries(themeKeys.map((k) => [k, snap[k]])), background } as Theme
    saveSettings({ themes: { ...snap.themes, [name]: theme } })
    themeName = ''
    toast(tr('Theme „{name}“ gespeichert.', { name }))
  }
  function applyTheme(name: string) {
    const t = $state.snapshot(s.themes[name])
    if (!t) return
    // API-Key bleibt; fehlende Felder (ältere Themes) bleiben wie sie sind
    saveSettings({ ...t, clock: { ...s.clock, ...t.clock }, background: { ...s.background, ...t.background } })
  }
  function deleteTheme(name: string) {
    const themes = { ...$state.snapshot(s.themes) }
    delete themes[name]
    saveSettings({ themes })
  }

  let monitors = $state<DisplayInfo[]>([])
  const loadMonitors = () => window.api.displays().then((r) => { monitors = r.ok ?? [] })
  loadMonitors()
  // Schriften, die bei Windows 10/11 dabei sind
  const fonts = [
    'Segoe UI Variable Display', 'Segoe UI', 'Bahnschrift', 'Bahnschrift Light Condensed', 'Georgia',
    'Cambria', 'Constantia', 'Palatino Linotype', 'Consolas', 'Cascadia Mono', 'Impact', 'Gabriola', 'Segoe Script', 'Ink Free'
  ]
</script>

<div class="panel glass thick hit" transition:materialize={{ x: -16, y: -16 }} role="dialog" aria-label={tr('Einstellungen')}>
  <header>
    <h2>{tr('Einstellungen')}</h2>
    <button class="x" aria-label={tr('Schließen')} onclick={() => (ui.settingsOpen = false)}><Icon name="close" size={18} /></button>
  </header>

  <section>
    <h3>Design</h3>
    <div class="field">{tr('Sprache')}
      <div class="seg">
        <button class:on={s.language === 'en'} lang="en" onclick={() => saveSettings({ language: 'en' })}>English</button>
        <button class:on={s.language === 'de'} lang="de" onclick={() => saveSettings({ language: 'de' })}>Deutsch</button>
      </div>
    </div>
    <div class="seg">
      <button class:on={s.look.glass} onclick={() => look({ glass: true })}>Apple Glass</button>
      <button class:on={!s.look.glass} onclick={() => look({ glass: false })}>Transparent</button>
    </div>
    {#if s.look.glass}
      <label>{tr('Glas-Deckkraft')} <input type="range" min="0.1" max="0.9" step="0.05" value={s.look.panelOpacity}
        oninput={(e) => look({ panelOpacity: +e.currentTarget.value })} /></label>
    {/if}
    <label class="row"><input type="checkbox" class="switch" checked={s.look.accentFromCover} onchange={(e) => look({ accentFromCover: e.currentTarget.checked })} /> {tr('Akzentfarbe aus dem Cover')}</label>
    {#if !s.look.accentFromCover}
      <div class="swatches">
        {#each swatches as c (c)}
          <button class="sw" class:on={s.look.accent === c} style:background={c} aria-label={tr('Akzentfarbe {c}', { c })} onclick={() => look({ accent: c })}></button>
        {/each}
        <input type="color" value={s.look.accent} aria-label={tr('Eigene Akzentfarbe')} onchange={(e) => look({ accent: e.currentTarget.value })} />
      </div>
    {/if}
    <label class="row"><input type="checkbox" class="switch" checked={s.look.effects} onchange={(e) => look({ effects: e.currentTarget.checked })} /> {tr('Pop- und Federeffekte')}</label>
    <label class="row"><input type="checkbox" class="switch" checked={s.look.tilt} onchange={(e) => look({ tilt: e.currentTarget.checked })} /> {tr('Panels zur Mitte anwinkeln')}</label>
    <div class="field">{tr('Ansicht')}
      <div class="seg three">
        {#each layouts as l (l)}
          <button class:on={s.layout === l} onclick={() => saveSettings({ layout: l })}>{tr(layoutNames[l])}</button>
        {/each}
      </div>
    </div>
  </section>

  <section>
    <h3>{tr('Cover-Flow & Kreis')}</h3>
    <label>{tr('Größe')} <input type="range" min="0.6" max="1.6" step="0.05" value={s.flow.size}
      oninput={(e) => flowSet({ size: +e.currentTarget.value })} /></label>
    <label>{tr('Cover je Seite')}: {s.flow.sides} <input type="range" min="1" max="6" step="1" value={s.flow.sides}
      oninput={(e) => flowSet({ sides: +e.currentTarget.value })} /></label>
    <label class="row"><input type="checkbox" class="switch" checked={s.flow.reflection} onchange={(e) => flowSet({ reflection: e.currentTarget.checked })} /> {tr('Spiegelung')}</label>
    <p class="hint">{tr('Mausrad: hoch = nach links, runter = nach rechts. Klick holt ein Cover in die Mitte, zweiter Klick spielt es. Nach 8 Sekunden springt die Ansicht zum laufenden Song zurück.')}</p>
  </section>

  <section>
    <h3>Spotify</h3>
    {#if ui.account.loggedIn}
      <p>{tr('Angemeldet als')} <b>{ui.account.name ?? '…'}</b>
        {#if ui.account.premium === false}<br /><span class="warn">{tr('Kein Premium: Anzeige geht, Steuerung nicht.')}</span>{/if}
      </p>
      <button class="btn" onclick={logout}>{tr('Abmelden')}</button>
    {:else}
      <label>
        Client ID
        <input type="text" bind:value={clientId} placeholder={tr('32 Zeichen von developer.spotify.com')} spellcheck="false" />
      </label>
      <p class="hint">{tr('Redirect URI in deiner Spotify-App:')} <code>http://127.0.0.1:8888/callback</code></p>
      <button class="btn primary" disabled={!idValid} onclick={saveId}>{tr('Speichern & verbinden')}</button>
      <p class="hint">{tr('Ohne Anmeldung zeigt die App, was in Windows gerade läuft (Spotify, Browser, andere Player).')}</p>
    {/if}
  </section>

  <section>
    <h3>{tr('Fenster')}</h3>
    <div class="seg">
      <button class:on={s.mode === 'desktop'} onclick={() => saveSettings({ mode: 'desktop' })}>{tr('Desktop-Modus')}</button>
      <button class:on={s.mode === 'fullscreen'} onclick={() => saveSettings({ mode: 'fullscreen' })}>{tr('Vollbild')}</button>
    </div>
    {#if monitors.length > 1}
      <label>{tr('Bildschirm')}
        <select value={monitors.some((m) => m.id === s.display) ? s.display : ''}
          onchange={async (e) => { await saveSettings({ display: e.currentTarget.value }); loadMonitors()
            ui.displayId = (await window.api.init()).displayId /* Randlicht-Schalter hängen am Monitor */ }}>
          <option value="">{tr('Hauptmonitor von Windows')}</option>
          {#each monitors as m (m.id)}<option value={m.id}>{m.label}</option>{/each}
        </select>
      </label>
    {/if}
  </section>

  <section>
    <h3>{tr('Elemente')}</h3>
    <label class="row"><input type="checkbox" class="switch" checked={s.visible.clock} onchange={(e) => visible({ clock: e.currentTarget.checked })} /> {tr('Uhr')}</label>
    <label class="row"><input type="checkbox" class="switch" checked={s.visible.album} onchange={(e) => visible({ album: e.currentTarget.checked })} /> {tr('Cover-Flow / Album-Karte')}</label>
    <label class="row"><input type="checkbox" class="switch" checked={s.visible.playlist} onchange={(e) => visible({ playlist: e.currentTarget.checked })} /> {tr('Playlist-Panel')}</label>
    <label class="row"><input type="checkbox" class="switch" checked={s.visible.player} onchange={(e) => visible({ player: e.currentTarget.checked })} /> {tr('Player-Leiste')}</label>
    <button class="btn" onclick={() => saveSettings({ positions: {} })}>{tr('Positionen zurücksetzen')}</button>
  </section>

  <section>
    <h3>Lyrics</h3>
    <label class="row"><input type="checkbox" class="switch" checked={s.visible.lyrics} onchange={(e) => visible({ lyrics: e.currentTarget.checked })} /> {tr('Anzeigen')}</label>
    <label>{tr('Stil')}
      <select value={s.lyrics.style} onchange={(e) => lyrics({ style: e.currentTarget.value as LyricStyle })}>
        {#each lyricStyles as st (st)}<option value={st}>{st[0].toUpperCase() + st.slice(1)}</option>{/each}
      </select>
    </label>
    <label>{tr('Schrift für diesen Stil')}
      <select value={s.lyrics.fonts[s.lyrics.style]}
        onchange={(e) => lyrics({ fonts: { ...s.lyrics.fonts, [s.lyrics.style]: e.currentTarget.value } })}>
        {#each fonts as f (f)}<option value={f} style:font-family={f}>{f}</option>{/each}
      </select>
    </label>
    <label>{tr('Größe')} <input type="range" min="24" max="96" value={s.lyrics.size} onchange={(e) => lyrics({ size: +e.currentTarget.value })} /></label>
    <div class="field">{tr('Farbe der aktuellen Zeile')}
      <div class="seg three">
        <button class:on={s.lyrics.color === 'cover'} onclick={() => lyrics({ color: 'cover' })}>{tr('Aus dem Cover')}</button>
        <button class:on={s.lyrics.color === 'white'} onclick={() => lyrics({ color: 'white' })}>{tr('Weiß')}</button>
        <button class:on={s.lyrics.color === 'custom'} onclick={() => lyrics({ color: 'custom' })}>{tr('Eigene')}</button>
      </div>
    </div>
    {#if s.lyrics.color === 'custom'}
      <div class="swatches">
        {#each swatches as c (c)}
          <button class="sw" class:on={s.lyrics.custom === c} style:background={c} aria-label={tr('Lyrics-Farbe {c}', { c })} onclick={() => lyrics({ custom: c })}></button>
        {/each}
        <input type="color" value={s.lyrics.custom} aria-label={tr('Eigene Lyrics-Farbe')} onchange={(e) => lyrics({ custom: e.currentTarget.value })} />
      </div>
    {/if}
    <label class="row"><input type="checkbox" class="switch" checked={s.lyrics.tilt} onchange={(e) => lyrics({ tilt: e.currentTarget.checked })} /> {tr('Angewinkelt zur Mitte')}</label>
    <p class="hint">{tr('Zeile anklicken springt im Song dorthin.')}</p>
  </section>

  <section>
    <h3>{tr('Randlicht')}</h3>
    <label class="row"><input type="checkbox" class="switch" checked={s.glow.enabled} onchange={(e) => glow({ enabled: e.currentTarget.checked })} /> {tr('Anzeigen')}</label>
    {#if s.glow.enabled}
      <label>{tr('Stil')}
        <select value={s.glow.style} onchange={(e) => glow({ style: e.currentTarget.value as GlowStyle })}>
          {#each glowStyles as st (st)}<option value={st}>{tr(glowNames[st])}</option>{/each}
        </select>
      </label>
      <div class="field">{tr('Farben')}
        <div class="seg three">
          <button class:on={s.glow.colors === 'cover'} onclick={() => glow({ colors: 'cover' })}>{tr('Aus dem Cover')}</button>
          <button class:on={s.glow.colors === 'custom'} onclick={() => glow({ colors: 'custom' })}>{tr('Verlauf')}</button>
          <button class:on={s.glow.colors === 'rainbow'} onclick={() => glow({ colors: 'rainbow' })}>{tr('Regenbogen')}</button>
        </div>
      </div>
      {#if s.glow.colors === 'custom'}
        <div class="grad-pick">
          <input type="color" value={s.glow.c1} aria-label={tr('Verlauf: erste Farbe')} onchange={(e) => glow({ c1: e.currentTarget.value })} />
          <span class="grad-prev" style:background="linear-gradient(90deg, {s.glow.c1}, {s.glow.c2})"></span>
          <input type="color" value={s.glow.c2} aria-label={tr('Verlauf: zweite Farbe')} onchange={(e) => glow({ c2: e.currentTarget.value })} />
        </div>
        <div class="presets">
          {#each gradients as [a, b] (a + b)}
            <button class="gp" style:background="linear-gradient(90deg, {a}, {b})" aria-label={tr('Verlauf {a} bis {b}', { a, b })} onclick={() => glow({ c1: a, c2: b })}></button>
          {/each}
        </div>
      {/if}
      <label>Position
        <select value={s.glow.position} onchange={(e) => glow({ position: e.currentTarget.value as Settings['glow']['position'] })}>
          <option value="all">{tr('Rundum')}</option><option value="bottom">{tr('Unten')}</option>
          <option value="top">{tr('Oben')}</option><option value="corners">{tr('Nur Ecken')}</option>
        </select>
      </label>
      <label>{tr('Dicke')} <input type="range" min="30" max="400" value={s.glow.thickness} onchange={(e) => glow({ thickness: +e.currentTarget.value })} /></label>
      <label>Glow <input type="range" min="0" max="80" value={s.glow.blur} onchange={(e) => glow({ blur: +e.currentTarget.value })} /></label>
      <label>{tr('Intensität')} <input type="range" min="0.2" max="2" step="0.1" value={s.glow.intensity} onchange={(e) => glow({ intensity: +e.currentTarget.value })} /></label>
      {#if monitors.length > 1}
        {#each monitors as m (m.id)}
          <label class="row">
            <input type="checkbox" class="switch" checked={m.primary ? s.glow.displays[m.id] !== false : s.glow.displays[m.id] === true}
              onchange={(e) => glow({ displays: { ...s.glow.displays, [m.id]: e.currentTarget.checked } })} />
            {m.label}{m.primary ? ` · ${tr('Hauptmonitor')}` : ''}
          </label>
        {/each}
      {/if}
      <p class="hint">{tr('Reagiert auf den Beat des System-Sounds (Loopback, kein Mikrofon, nichts wird gespeichert).')}</p>
    {/if}
  </section>

  <section>
    <h3>{tr('Uhr')}</h3>
    <div class="seg">
      <button class:on={s.clock.style === 'glass'} onclick={() => clock({ style: 'glass' })}>{tr('Sperrbildschirm')}</button>
      <button class:on={s.clock.style === 'classic'} onclick={() => clock({ style: 'classic' })}>{tr('Klassisch')}</button>
    </div>
    <label class="row"><input type="checkbox" class="switch" checked={s.clock.h24} onchange={(e) => clock({ h24: e.currentTarget.checked })} /> {tr('24 Stunden')}</label>
    <label class="row"><input type="checkbox" class="switch" checked={s.clock.seconds} onchange={(e) => clock({ seconds: e.currentTarget.checked })} /> {tr('Sekunden')}</label>
    <label>{tr('Größe')} <input type="range" min="60" max="400" value={s.clock.size} oninput={(e) => clock({ size: +e.currentTarget.value })} /></label>
    <label>{tr('Höhe strecken')} <input type="range" min="0.6" max="2.5" step="0.05" value={s.clock.stretch} oninput={(e) => clock({ stretch: +e.currentTarget.value })} /></label>
    <p class="hint">{tr('Oder direkt an der Uhr: Griff unten rechts ziehen (seitlich = Größe, hoch/runter = Höhe), Doppelklick setzt zurück.')}</p>
    <label>{tr('Transparenz')} <input type="range" min="0.2" max="1" step="0.05" value={s.clock.opacity} onchange={(e) => clock({ opacity: +e.currentTarget.value })} /></label>
    <label class="row"><input type="checkbox" class="switch" checked={s.clock.autoColor} onchange={(e) => clock({ autoColor: e.currentTarget.checked })} /> {tr('Farbe aus dem Cover')}</label>
    {#if !s.clock.autoColor}
      <label class="row">{tr('Farbe')} <input type="color" value={s.clock.color} onchange={(e) => clock({ color: e.currentTarget.value })} /></label>
    {/if}
    <label>{tr('Schrift')}
      <select value={s.clock.font} onchange={(e) => clock({ font: e.currentTarget.value })}>
        {#each fonts as f (f)}<option value={f} style:font-family={f}>{f}</option>{/each}
      </select>
    </label>
    <label>{tr('Datum')}
      <select value={s.clock.dateFormat} onchange={(e) => clock({ dateFormat: e.currentTarget.value as Settings['clock']['dateFormat'] })}>
        <option value="short">{dateText(today, 'short')}</option><option value="long">{dateText(today, 'long')}</option>
        <option value="numeric">{dateText(today, 'numeric')}</option><option value="none">{tr('Kein Datum')}</option>
      </select>
    </label>
  </section>

  <section>
    <h3>{tr('Hintergrund')}</h3>
    <!-- Vorschau-Kacheln wie im iOS-Hintergrundbild-Menü -->
    <div class="bg-grid">
      {#each Object.entries(bgNames) as [m, name] (m)}
        <button class="bg-tile tile-{m}" class:on={s.background.mode === m} style:--cov="url('{ui.playback.track?.cover ?? ''}')"
          onclick={() => bgSet({ mode: m as Settings['background']['mode'] })}><span>{tr(name)}</span></button>
      {/each}
    </div>
    {#if s.background.mode === 'video'}
      <label>{tr('Ohne Video')}
        <select value={s.background.fallback} onchange={(e) => bgSet({ fallback: e.currentTarget.value as BgFallback })}>
          {#each Object.entries(bgNames).filter(([m]) => m !== 'video') as [m, name] (m)}<option value={m}>{tr(name)}</option>{/each}
        </select>
      </label>
      <label>{tr('YouTube-API-Key (optional)')}
        <input type="text" value={s.background.youtubeKey} placeholder={tr('Ohne Key sucht die App trotzdem')} spellcheck="false"
          onchange={(e) => bgSet({ youtubeKey: e.currentTarget.value.trim() })} />
      </label>
      <p class="hint">{tr('Anderes Video für diesen Song: Video-Knopf rechts über der Player-Leiste. Die Wahl wird gemerkt.')}</p>
    {/if}
    {#if s.background.mode === 'cover' || (s.background.mode === 'video' && s.background.fallback === 'cover')}
      <label>{tr('Unschärfe')}: {s.background.blur ? s.background.blur + ' px' : tr('scharf')}
        <input type="range" min="0" max="140" step="5" value={s.background.blur} oninput={(e) => bgSet({ blur: +e.currentTarget.value })} /></label>
    {/if}
    {#if s.background.mode !== 'transparent'}
      <label class="row"><input type="checkbox" class="switch" checked={s.background.motion} onchange={(e) => bgSet({ motion: e.currentTarget.checked })} /> {tr('Langsame Bewegung')}</label>
    {/if}
    {#if s.background.mode === 'custom' || (s.background.mode === 'video' && s.background.fallback === 'custom')}
      <button class="btn" onclick={async () => { const r = await window.api.pickBackground(); if (r.error) toast(r.error) }}>
        {s.background.file ? tr('Andere Datei …') : tr('Datei wählen …')}
      </button>
      {#if s.background.file}<p class="hint">{s.background.file.split(/[\\/]/).pop()}</p>{/if}
    {/if}
    {#if s.background.mode !== 'transparent'}
      <label>{tr('Abdunkeln')} <input type="range" min="0" max="0.8" step="0.05" value={s.background.dim} oninput={(e) => bgSet({ dim: +e.currentTarget.value })} /></label>
    {/if}
  </section>

  <section>
    <h3>Themes</h3>
    <div class="themes">
      {#each Object.keys(s.themes) as name (name)}
        <span class="theme">
          <button onclick={() => applyTheme(name)}>{name}</button>
          <button class="del" aria-label={tr('Theme {name} löschen', { name })} onclick={() => deleteTheme(name)}><Icon name="close" size={12} /></button>
        </span>
      {:else}
        <p class="hint">{tr('Noch keine Themes. Speichert Farben, Schriften, Positionen, Sichtbarkeit, Randlicht und Hintergrund.')}</p>
      {/each}
    </div>
    <div class="link">
      <input type="text" bind:value={themeName} placeholder="Name" maxlength="30" onkeydown={(e) => e.key === 'Enter' && saveTheme()} />
      <button class="btn" disabled={!themeName.trim()} onclick={saveTheme}>{tr('Aktuelles speichern')}</button>
    </div>
  </section>

  <section>
    <h3>{tr('Verhalten & Leistung')}</h3>
    <label class="row"><input type="checkbox" class="switch" checked={s.autoHide} onchange={(e) => saveSettings({ autoHide: e.currentTarget.checked })} /> {tr('Bei Vollbild-Spielen ausblenden')}</label>
    <label class="row"><input type="checkbox" class="switch" checked={s.saver} onchange={(e) => saveSettings({ saver: e.currentTarget.checked })} /> {tr('Sparmodus im Akkubetrieb')}</label>
    <p class="hint">
      {ui.status.saver ? tr('Sparmodus aktiv: kein Musikvideo, keine Animationen, seltenere Abfragen.') : ui.status.battery ? tr('Akkubetrieb.') : tr('Netzbetrieb.')}
      {tr('DesktopLyric bleibt offen, bis du es beendest. „Minimieren“ legt es nur in den Tray.')}
    </p>
    <p class="hint">{tr('Sound/EQ gibt es bewusst nicht: Ein systemweiter Equalizer braucht einen Audio-Treiber (APO), den eine App nicht sauber mitbringen kann.')}</p>
  </section>

  <button class="quit" onclick={() => window.api.quit()}><Icon name="power" size={16} />{tr('DesktopLyric beenden')}</button>
</div>

<style>
  /* iOS-Einstellungen: gruppierte Karten, Schalter rechts */
  .panel {
    position: absolute;
    z-index: 30;
    top: 66px;
    left: 22px;
    transform-origin: 0 0; /* wächst aus dem Zahnrad oben links */
    width: 360px;
    max-height: calc(100vh - 90px);
    overflow-y: auto;
    scrollbar-width: none;
    padding: 16px 14px 18px;
    border-radius: 26px;
    background: rgba(28, 28, 32, 0.72);
    user-select: text;
  }
  :global(:root.clear) .panel { background: rgba(22, 22, 26, 0.92); backdrop-filter: blur(40px); }
  header { display: flex; justify-content: space-between; align-items: center; padding: 0 6px; }
  h2 { margin: 0; font: 700 22px var(--display-font); letter-spacing: -0.02em; }
  h3 { margin: 0 0 2px; font-size: 12px; font-weight: 600; color: var(--text-dim); text-transform: uppercase; letter-spacing: 0.02em; }
  .x { width: 30px; height: 30px; background: rgba(255, 255, 255, 0.1); }
  section { margin-top: 14px; display: grid; gap: 11px; padding: 12px 14px; border-radius: 16px; background: rgba(255, 255, 255, 0.06); }
  p { margin: 0; font-size: 14px; line-height: 1.45; }
  .hint { font-size: 12px; color: var(--text-dim); }
  .warn { color: #ffd60a; font-size: 13px; }
  code { font-size: 12px; background: rgba(255, 255, 255, 0.08); padding: 1px 5px; border-radius: 4px; user-select: all; }
  label { display: grid; gap: 6px; font-size: 14px; }
  label.row { display: flex; flex-direction: row-reverse; justify-content: space-between; align-items: center; gap: 10px; min-height: 28px; }
  .quit {
    width: 100%;
    margin-top: 14px;
    padding: 11px;
    border-radius: 14px;
    display: flex;
    justify-content: center;
    gap: 8px;
    font-size: 14px;
    font-weight: 600;
    color: #ff453a;
    background: rgba(255, 255, 255, 0.06);
  }
  input[type='text'] {
    font: inherit; font-size: 13px; color: inherit;
    background: rgba(255, 255, 255, 0.07);
    border: 1px solid var(--glass-border);
    border-radius: 10px;
    padding: 9px 11px;
    outline: none;
  }
  input[type='text']:focus { border-color: rgba(255, 255, 255, 0.4); }
  input[type='range'], input[type='checkbox'] { accent-color: #fff; }
  select {
    font: inherit; font-size: 13px; color: inherit;
    background: rgba(255, 255, 255, 0.07);
    border: 1px solid var(--glass-border);
    border-radius: 10px;
    padding: 7px 9px;
  }
  option { background: #1b1b20; }
  input[type='color'] { width: 36px; height: 24px; border: 0; background: none; padding: 0; }
  .btn { justify-self: start; padding: 8px 14px; border-radius: 10px; background: rgba(255, 255, 255, 0.1); font-size: 13px; }
  .btn.primary { background: #fff; color: #000; }
  .seg { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; border-radius: 12px; background: rgba(255, 255, 255, 0.06); }
  .seg button { padding: 8px; border-radius: 9px; font-size: 13px; }
  .seg button.on { background: rgba(255, 255, 255, 0.2); box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2); font-weight: 600; }
  .seg.three { grid-template-columns: repeat(3, 1fr); }
  .swatches, .presets { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .sw { width: 26px; height: 26px; border-radius: 50%; padding: 0; box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.25); transition: transform 0.25s var(--ease-ios); }
  .sw:hover { transform: scale(1.18); }
  .sw.on { box-shadow: 0 0 0 2px rgba(20, 20, 24, 0.9), 0 0 0 4px #0a84ff; }
  .swatches input[type='color'], .grad-pick input[type='color'] { width: 30px; height: 30px; padding: 0; border: 0; border-radius: 50%; background: none; cursor: pointer; }
  .grad-pick { display: flex; gap: 8px; align-items: center; }
  .grad-prev { flex: 1; height: 14px; border-radius: 999px; }
  .gp { width: 44px; height: 22px; border-radius: 999px; padding: 0; transition: transform 0.25s var(--ease-ios); }
  .gp:hover { transform: scale(1.12); }
  .field { display: grid; gap: 6px; font-size: 14px; }
  .bg-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .bg-tile {
    aspect-ratio: 3 / 4;
    border-radius: 12px;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding: 6px;
    font-size: 11px;
    font-weight: 600;
    text-align: center;
    line-height: 1.2;
    background: #222 center / cover;
    border: 2px solid transparent;
    overflow: hidden;
    position: relative;
    text-shadow: 0 1px 4px rgba(0, 0, 0, 0.8);
    transition: transform 0.25s var(--ease-ios), border-color 0.2s;
  }
  .bg-tile:hover { transform: scale(1.05); }
  .bg-tile.on { border-color: #0a84ff; }
  .tile-video { background-image: linear-gradient(transparent, rgba(0, 0, 0, 0.6)), var(--cov); }
  .tile-video::before { content: '▶'; position: absolute; top: 38%; font-size: 20px; opacity: 0.9; }
  .tile-cover { background-image: var(--cov); }
  .tile-cover::before { content: ''; position: absolute; inset: 0; backdrop-filter: blur(8px); }
  .tile-gradient { background-image: radial-gradient(at 20% 25%, var(--accent), transparent 60%), radial-gradient(at 80% 80%, #6b4bff, transparent 60%); background-color: #111; }
  .tile-custom { background-image: repeating-linear-gradient(45deg, #2a2a30 0 8px, #33333a 8px 16px); }
  .tile-transparent { background-image: conic-gradient(#444 25%, #2a2a2a 0 50%, #444 0 75%, #2a2a2a 0); background-size: 16px 16px; }
  .bg-tile span { position: relative; }
  .themes { display: flex; flex-wrap: wrap; gap: 6px; }
  .theme { display: flex; align-items: center; border-radius: 10px; background: rgba(255, 255, 255, 0.08); }
  .theme button { padding: 6px 4px 6px 12px; font-size: 13px; }
  .theme .del { padding: 6px 8px; opacity: 0.6; }
  .link { display: flex; gap: 6px; }
  .link input { flex: 1; min-width: 0; }
</style>
