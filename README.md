<div align="center">

# DesktopLyric

**Turn your Windows desktop into a now-playing screen.**
A lock-screen style clock, cover flow, synced lyrics and an edge glow that pulses with your music. All in glass.

[![Download for Windows](https://img.shields.io/github/v/release/tiesicz/desktoplyric?label=Download%20for%20Windows&style=for-the-badge&color=8f43ff&logo=windows)](https://github.com/tiesicz/desktoplyric/releases/latest/download/DesktopLyric-Setup.exe)
&nbsp;
[![Downloads](https://img.shields.io/github/downloads/tiesicz/desktoplyric/total?style=for-the-badge&color=ff5fa2&label=Downloads)](https://github.com/tiesicz/desktoplyric/releases)

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)

Windows 10 and 11 · free and open source · updates itself

![DesktopLyric switching between lyrics, cover flow, record and different colors](demo.gif)

</div>

## Features

- **Three views:** cover flow you scroll with the mouse wheel, a spinning record with your songs around it, or the cover with lyrics next to it.
- **Synced lyrics.** Click a line to jump to that part of the song. Color from the cover, white, or your own.
- **Lock-screen style clock.** Tall glass digits you can resize and stretch like a widget.
- **Edge glow that follows the music.** Waves, aurora, neon or pulse, in cover colors, your own gradient or rainbow.
- **Music video as your background**, or the cover, a gradient, or your own image or video.
- **Desktop mode or fullscreen**, on whichever monitor you choose.
- **Works without a login:** shows whatever is playing in Windows (Spotify, browser, other players). Connect Spotify to add playlists, queue and search.
- **English and German**, switchable in the settings.
- **Moon button:** hides all other windows until you want them back.

| Lyrics | Cover flow |
| --- | --- |
| ![Lyrics view](lyrics.jpg) | ![Cover flow](flow.jpg) |
| **Circle** | **Settings** |
| ![Circle view](circle.jpg) | ![Settings](settings.jpg) |

## Install

1. **[Download DesktopLyric-Setup.exe](https://github.com/tiesicz/desktoplyric/releases/latest/download/DesktopLyric-Setup.exe)** and run it.
2. Windows may show "Windows protected your PC" because the installer is not code-signed. To continue, click **More info → Run anyway**.
3. DesktopLyric now sits in the system tray. Right-click its icon for the menu, or use the gear at the top left for settings.

The app downloads new versions in the background and installs them the next time you quit.

## Connect Spotify (optional)

Playlists, queue and search need your own Client ID from [developer.spotify.com](https://developer.spotify.com/dashboard). Add `http://127.0.0.1:8888/callback` as the Redirect URI, then paste the Client ID into the app's settings. Controlling Spotify playback through the connected account requires Premium.

## Privacy

- No DesktopLyric account, no ads, no analytics.
- Your Spotify login is stored encrypted on your PC.
- The edge glow reads your system audio level in real time. It does not use the microphone, and nothing is recorded or saved.
- To find lyrics and music videos, the app sends the song title and artist to [LRCLIB](https://lrclib.net) and YouTube. Updates come from GitHub.

## Build it yourself

You need Windows and [Node.js](https://nodejs.org) 22 or newer.

```powershell
git clone https://github.com/tiesicz/desktoplyric.git
cd desktoplyric
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the app with live reload |
| `npm test` | Runs the tests |
| `npm run typecheck` | Checks the types |
| `npm run dist` | Builds the installer into `dist/` |

It is an Electron app written in TypeScript and Svelte. `src/main` talks to Windows, Spotify and the lyrics service, `src/renderer` is everything you see, `src/shared` is used by both. Texts live in `src/shared/i18n.ts`, with German as the key and English as the translation. Code comments are in German.

## Contributing

Found a bug or have an idea? [Open an issue](https://github.com/tiesicz/desktoplyric/issues). Pull requests are welcome.

If you publish your own version, change `build.publish` in `package.json` to your repository. Otherwise your copy will update itself to this one.

## License

[GPL v3](LICENSE). You can use, change and share DesktopLyric. If you share a changed version, you have to publish its source code under the same license.

---

<sub>DesktopLyric is an independent project and is not affiliated with Spotify or Apple. The songs in the screenshots are made up.</sub>
