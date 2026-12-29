# Team War Desktop

Team War Desktop is a Windows control app for a two-team TikTok LIVE gift battle. It is built with Tauri, React, TypeScript, and Rust. The app includes the scoreboard overlay, live preview, gift library, global hotkeys, and tray controls.

## Download

Get the current Windows x64 installer from [GitHub Releases](https://github.com/Mouhibbhs/teamwar-desktop/releases/latest): `Team War Desktop_2.0.0_x64-setup.exe`.

## Quick setup

1. Install and open Team War Desktop.
2. Open TikFinity Desktop and connect it to your LIVE. Team War's default WebSocket address is `ws://localhost:21213/`.
3. In **Gift Library**, assign gifts to the red or blue team. In **Overview**, set the team labels and floating gift size.
4. Click **Copy overlay link** on Overview.
5. Add the link in OBS as a Browser Source, or in TikTok LIVE Studio as a Link source.

The app runs the local overlay server on port `8766`. Keep Team War running while streaming; closing the window hides it to the system tray. The Overview page shows the live overlay preview. Gift assignments, team labels, gift size, and F8 visibility changes sync to the stream overlay while the app is running.

## Live actions

Open **Live actions**, add an MP4 or WebM video, choose **Gift coins** or **Likes**, and set the amount. A like video plays every time the stream passes that many likes (every 1000: at 1000, 2000 and so on). Click **Copy actions link** and add it as a second Browser Source in OBS or Link source in TikTok LIVE Studio. A gift plays the video with the highest value it reaches (combo gifts count as their total), one video at a time. **Test in overlay** plays it without a gift. In OBS, enable **Control audio via OBS** on the source if you do not hear it. Videos are copied to `%APPDATA%\TeamWarDesktop\media`.

## Controls

- **F8** toggles the stream overlay visibility.
- **F9** starts a round and plays the start animation.
- **F10** ends the round.
- **X** hides Team War to the tray. Use the tray menu's **Exit Team War** to quit.

Global hotkeys can be enabled or disabled in **Hotkeys & Connection**.

## Build from source

Requirements: Windows, Node.js, Rust, and the Windows build tools needed by Tauri.

```powershell
npm ci
npm run desktop:dev
```

Create the Windows installer with:

```powershell
npm run desktop:build
```

The installer is written to `src-tauri/target/release/bundle/nsis/`.

## Settings and troubleshooting

Settings are stored in `%APPDATA%\TeamWarDesktop\settings.json`.

- If the overlay link does not open, make sure Team War Desktop is running and copy the link again.
- If gifts do not score, make sure TikFinity Desktop is connected and that the gift is assigned to a team.
- If F8/F9/F10 are unavailable, another program may already have claimed the shortcut. Check the status shown on **Hotkeys & Connection**.
- If the local overlay port `8766` is already in use, close the other app using it and restart Team War.
