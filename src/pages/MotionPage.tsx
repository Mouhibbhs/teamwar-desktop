import type { AppSettings } from "../types/app";

type Props = {
  settings: AppSettings;
  onChange: (patch: Partial<AppSettings>) => void;
};

export default function MotionPage({ settings, onChange }: Props) {
  return (
    <div className="two-col settings-grid">
      <section className="glass-card rolling-border settings-card">
        <div className="card-kicker">ANIMATION</div>
        <div className="card-sub">Tune motion or switch it off for the lightest render.</div>
        <label className="pill-toggle">
          <span>
            <strong>Enable animations</strong>
            <small>App and stream overlay motion</small>
          </span>
          <input
            type="checkbox"
            checked={settings.animations}
            onChange={(event) => onChange({ animations: event.target.checked })}
          />
          <span className="pill-slider" />
        </label>
        <div className="slider-row">
          <span>Gradient speed</span>
          <span className="tabular">{settings.animationSpeed.toFixed(1)}x</span>
        </div>
        <input
          aria-label="Gradient speed"
          type="range"
          min={0.1}
          max={2}
          step={0.1}
          value={settings.animationSpeed}
          onChange={(event) => onChange({ animationSpeed: Number(event.target.value) })}
        />
        <div className="slider-row">
          <span>Overlay scale</span>
          <span className="tabular">{settings.overlayScale.toFixed(1)}x</span>
        </div>
        <input
          aria-label="Overlay scale"
          type="range"
          min={0.7}
          max={2.2}
          step={0.1}
          value={settings.overlayScale}
          onChange={(event) => onChange({ overlayScale: Number(event.target.value) })}
        />
      </section>

      <section className="glass-card rolling-border settings-card">
        <div className="card-kicker">ROUNDS</div>
        <div className="card-sub">How long each timed round lasts.</div>
        <label className="field-label" htmlFor="round-length">ROUND LENGTH</label>
        <select
          id="round-length"
          className="glass-input"
          value={settings.roundLength}
          onChange={(event) => onChange({ roundLength: Number(event.target.value) })}
        >
          <option value={0}>No timer</option>
          <option value={1}>1 minute</option>
          <option value={2}>3 minutes</option>
          <option value={3}>5 minutes</option>
          <option value={4}>10 minutes</option>
        </select>
        <div className="resource-note">
          <span className="status-dot" />
          No background redraw while the window is hidden to the tray.
        </div>
      </section>
    </div>
  );
}
