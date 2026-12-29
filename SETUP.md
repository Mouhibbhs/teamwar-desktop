# Team War Desktop setup

## Install and connect TikFinity

1. Download and run the Windows x64 installer from [GitHub Releases](https://github.com/Mouhibbhs/teamwar-desktop/releases/latest).
2. Start TikFinity Desktop, connect your TikTok account, and leave TikFinity open.
3. Open Team War Desktop. On **Hotkeys & Connection**, confirm the WebSocket URL is `ws://localhost:21213/`. Change it only if your TikFinity setup uses a different address.

## Configure the battle

1. Open **Gift Library** and assign each gift to the team it should score for.
2. On **Overview**, edit the red and blue team labels.
3. Adjust **Floating gift size** to make the persistent gift icons easier to see.
4. Check the live preview to confirm the layout, gifts, and team names.
5. Select **Copy overlay link**.
6. In OBS, add a **Browser Source** and paste the link. In TikTok LIVE Studio, add a **Link** source and paste it there. Size the source to fit your canvas.

Team War serves the overlay from this PC on port `8766`. Keep Team War running during the stream. The window may be hidden to the tray.

## Live video actions

1. Open **Live Actions** and click **Add video (MP4 / WebM)**.
2. Choose **Gift coins** or **Likes**, set the threshold, and adjust volume.
3. Click **Test in overlay** to preview the video.
4. Click **Copy actions link** and add it as a second OBS Browser Source or TikTok LIVE Studio Link source.

Gift actions play the video with the highest threshold reached by the gift's total coin value. Like actions play each time the stream crosses the selected like count. Imported videos are stored in `%APPDATA%\TeamWarDesktop\media`. In OBS, enable **Control audio via OBS** on the actions source to hear its audio.

## Hotkeys and tray

- **F8** hides or restores the stream overlay.
- **F9** starts a round and shows the start animation.
- **F10** ends the round.
- The window's **X** hides the control app to the tray. Choose **Exit Team War** from the tray menu to close it completely.

Enable or disable global shortcuts on **Hotkeys & Connection**. Team War displays which keys are registered and any conflicts.

## Troubleshooting

- **Overlay link does not open:** launch Team War Desktop, copy the link again, and confirm port `8766` is not being used by another program.
- **Overlay shows no gift scores:** confirm TikFinity is running and connected, then confirm the gift is assigned in Team War's Gift Library.
- **A change is missing from an older source:** refresh the OBS Browser Source or TikTok LIVE Studio source. Current app settings synchronize live while Team War is running.
- **A hotkey does nothing:** check the status on **Hotkeys & Connection** and disable other software that is using the same key.

Settings are stored locally at `%APPDATA%\TeamWarDesktop\settings.json`.
