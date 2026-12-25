<div align="center">

# DesktopLyric

**Turn your Windows desktop into a now-playing screen.**
A lock-screen style clock, cover flow, synced lyrics and an edge glow that pulses with your music. All in glass.

[![Download for Windows](https://img.shields.io/github/v/release/tiesicz/desktoplyric?label=Download%20for%20Windows&style=for-the-badge&color=8f43ff&logo=windows)](https://github.com/tiesicz/desktoplyric/releases/latest/download/DesktopLyric-Setup.exe)
&nbsp;
[![Downloads](https://img.shields.io/github/downloads/tiesicz/desktoplyric/total?style=for-the-badge&color=ff5fa2&label=Downloads)](https://github.com/tiesicz/desktoplyric/releases)

Windows 10 and 11 · free · updates itself

![DesktopLyric showing the lyrics view](lyrics.jpg)

</div>

> **Note:** The app's interface is currently in German only.

## Features

- **Three views:** cover flow you scroll with the mouse wheel, a spinning record with your songs around it, or the cover with lyrics next to it.
- **Synced lyrics.** Click a line to jump to that part of the song. Color from the cover, white, or your own.
- **Lock-screen style clock.** Tall glass digits you can resize and stretch like a widget.
- **Edge glow that follows the music.** Waves, aurora, neon or pulse, in cover colors, your own gradient or rainbow.
- **Music video as your background**, or the cover, a gradient, or your own image or video.
- **Desktop mode or fullscreen**, on whichever monitor you choose.
- **Works without a login:** shows whatever is playing in Windows (Spotify, browser, other players). Connect Spotify to add playlists, queue and search.
- **Moon button:** hides all other windows until you want them back.

| Cover flow | Circle | Settings |
| --- | --- | --- |
| ![Cover flow](flow.jpg) | ![Circle view](circle.jpg) | ![Settings](settings.jpg) |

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

---

<sub>DesktopLyric is an independent project and is not affiliated with Spotify or Apple. The songs in the screenshots are made up.</sub>
