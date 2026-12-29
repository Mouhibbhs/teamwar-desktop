# Team War overlay (beta)

Red team vs blue team overlay for TikTok LIVE, with a compact two-card scoreboard and floating gift animations. Optional top-gifter rows can be enabled in settings.

**Open it:** https://manacorelabs.github.io/teamwar/

## Run locally on Windows

Double-click `run-local.cmd`. It uses Windows PowerShell, which is built into Windows, to start a local web server and open the settings page. Python is not required. Keep the server window open while using the overlay. The default overlay URL is `http://127.0.0.1:8765/overlay.html`; the settings page creates a customized overlay link for OBS or TikTok LIVE Studio.

TikFinity Desktop must be running on the same PC. The default WebSocket address is `ws://localhost:21213/`.

📘 **New here? Follow the step-by-step [SETUP guide](SETUP.md).**

## Setup (about 2 minutes)

1. Install and open **TikFinity Desktop**, connected to your TikTok account. The overlay reads gifts from TikFinity on your own PC.
2. Open the link above. On Windows, you can instead double-click `run-local.cmd` to open the local settings page. Pick team names, colors, font, and which gifts count for red or blue.
3. Optional: enter your TikTok @name so you can control the battle from your own chat.
4. Click **Copy overlay link**.
5. Paste it into **TikTok LIVE Studio** (Add source → Link) or **OBS** (Browser source). The overlay resizes to fit the box.

## Test it first (no real gifts needed)

Click **Copy test link (fake gifts)** and paste that into your streaming app instead. Fake gifts arrive every 1–2 seconds, so you can check size and placement. Fake scores stay separate from your real battle. Swap in the real link before you go live.

## Remote control

Settings gives you a private **remote control link**. Open it on your phone to **Reset battle**, **Start round** or **End round** while you're live.

## Keyboard shortcuts

Use the overlay link from the local settings page while `run-local.cmd` is running: **F9** starts a round, **F10** ends it, and **F8** hides or restores the overlay from anywhere in Windows. The launcher window reports if another app already uses one of those keys. Without the local launcher, shortcuts work only while the overlay page has keyboard focus.

## Chat commands (beta)

- `!teamreset`: new battle, scores to zero
- `!roundstart`: start a timed round (only if round length is set)
- `!roundend`: end the round now and show the winner

## Rounds

Rounds are off by default (one endless battle). Set a round length to turn them on. When a round ends, the overlay waits until you start the next one, unless you tick auto-start.

## Not working?

- **Scores don't update on gifts:** make sure TikFinity Desktop is open *before* you start, and connected to your LIVE.
- **Check the connection:** open your overlay link in Chrome with `?controls=1` added before the `#` (`.../overlay.html?controls=1#...`). The bottom right says *TikFinity connected* or *not connected*. If Chrome asks to allow access to devices on your local network, click **Allow**: that's how the page reaches TikFinity on your PC.
- **Cut off:** make the source box wider; the overlay scales to fit.

## Problems or ideas

[Report a problem or idea](https://github.com/Mouhibbhs/teamwar-desktop/issues/new/choose). Please blur viewer names in screenshots.

Your data stays on your PC. The page only loads fonts from Google Fonts and viewer avatars from TikTok. The remote control sends only the words reset / startRound / endRound through the free ntfy.sh relay on a random private channel. Settings live in the link, and scores live in your streaming app's browser storage.

## Windows desktop app

The Windows desktop control app uses Tauri v2, React, TypeScript, and Rust. Run npm install once, then use npm run desktop:dev for development or npm run desktop:build for a Windows installer. The app uses a frameless glass UI, hides to the system tray when its X is pressed, and keeps F8/F9/F10 global shortcuts available while the window is hidden. Settings migrate from %APPDATA%\TeamWarDesktop\settings.ini to settings.json on first launch.

The desktop app starts its own local overlay server on port 8766. Copy the overlay link from Overview, then add it as an OBS browser source or TikTok LIVE Studio link source. The live preview, global hotkeys, team labels, gift assignments, and floating gift size stay synchronized with the stream overlay while Team War is running.
