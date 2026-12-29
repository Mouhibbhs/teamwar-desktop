import type { AppSettings, HotkeyStatus } from "../types/app";

type Props = {
  settings: AppSettings;
  hotkeyStatus: HotkeyStatus;
  onChange: (patch: Partial<AppSettings>) => void;
  onHotkeysChange: (enabled: boolean) => Promise<void>;
};

export default function HotkeysPage({ settings, hotkeyStatus, onChange, onHotkeysChange }: Props) {
  return (
    <div className="two-col settings-grid">
      <section className="glass-card rolling-border settings-card">
        <div className="card-kicker">HOTKEYS</div>
        <div className="card-sub">Control the round from anywhere in Windows.</div>
        <label className="pill-toggle">
          <span>
            <strong>Enable global hotkeys</strong>
            <small>Available while Team War is unfocused or in the tray</small>
          </span>
          <input
            type="checkbox"
            checked={settings.hotkeys}
            onChange={(event) => void onHotkeysChange(event.target.checked)}
          />
          <span className="pill-slider" />
        </label>
        <div className={"hotkey-status " + (hotkeyStatus.unavailable.length ? "warning" : "")}>
          <span className="status-dot" />
          {hotkeyStatus.message}
        </div>
        <div className="key-list">
          <div><kbd>F8</kbd><span>Toggle overlay visibility</span></div>
          <div><kbd>F9</kbd><span>Start round</span></div>
          <div><kbd>F10</kbd><span>End round</span></div>
        </div>
      </section>

      <section className="glass-card rolling-border settings-card connection-card">
        <div className="card-kicker">TIKFINITY SETTINGS</div>
        <div className="card-sub">Connection details for the existing TikFinity setup.</div>
        <label className="field-label" htmlFor="tikfinity-url">WEBSOCKET URL</label>
        <input
          id="tikfinity-url"
          className="glass-input"
          value={settings.tikfinity}
          placeholder="ws://localhost:21213/"
          onChange={(event) => onChange({ tikfinity: event.target.value })}
        />
        <label className="field-label" htmlFor="streamer-name">TIKTOK USERNAME</label>
        <input
          id="streamer-name"
          className="glass-input"
          value={settings.streamer}
          placeholder="@username"
          onChange={(event) => onChange({ streamer: event.target.value })}
        />
        <div className="endpoint-note">
          <span className="endpoint-icon">↗</span>
          <span>Settings are stored locally on this PC.</span>
        </div>
      </section>
    </div>
  );
}
