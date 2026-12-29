import type { AppSettings, Palette } from "../types/app";
import { PALETTES } from "../theme/palettes";

type Props = {
  settings: AppSettings;
  activeAccent: string;
  onChange: (patch: Partial<AppSettings>) => void;
  onPaletteChange: (palette: Palette, index: number) => void;
  onOpenEditor: () => void;
};

export default function ThemeStudioPage({ settings, activeAccent, onChange, onPaletteChange, onOpenEditor }: Props) {
  return (
    <div className="theme-layout">
      <section className="glass-card rolling-border theme-presets-card">
        <div className="card-kicker">10 COLOR PRESETS</div>
        <div className="card-sub">Choose a palette, then refine its accent in the live color editor.</div>
        <div className="preset-grid">
          {PALETTES.map((palette, index) => (
            <button
              key={palette.name}
              type="button"
              className={"palette-choice " + (!settings.customColor && settings.palette === index ? "selected" : "")}
              onClick={() => onPaletteChange(palette, index)}
            >
              <span className="mini-dot" style={{ background: palette.accent }} />
              <span>{palette.name}</span>
              <span className="palette-secondary" style={{ background: palette.secondary }} />
            </button>
          ))}
        </div>
      </section>

      <section className="glass-card rolling-border theme-surface-card">
        <div className="card-kicker">GLASS SURFACE</div>
        <div className="card-sub">Frosted dark panels with soft borders and a rolling accent edge.</div>
        <div className="slider-row">
          <span>Panel opacity</span>
          <span className="tabular">{settings.panelOpacity.toFixed(2)}</span>
        </div>
        <input
          aria-label="Panel opacity"
          type="range"
          min={0.65}
          max={0.82}
          step={0.01}
          value={settings.panelOpacity}
          onChange={(event) => onChange({ panelOpacity: Number(event.target.value) })}
        />
        <div className="current-accent">
          <div className="accent-preview" style={{ background: activeAccent }} />
          <div>
            <div className="field-label">CURRENT ACCENT</div>
            <div className="accent-value tabular">{activeAccent}</div>
          </div>
          <button type="button" className="pill-btn primary" onClick={onOpenEditor}>Edit color</button>
        </div>
        <div className="theme-footer">The palette dock stays available at the bottom of the sidebar.</div>
      </section>
    </div>
  );
}
