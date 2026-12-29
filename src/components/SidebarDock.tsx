import type { PageId, Palette } from "../types/app";
import { PALETTES } from "../theme/palettes";

const NAV_ITEMS: { id: PageId; code: string; label: string }[] = [
  { id: 0, code: "OV", label: "Overview" },
  { id: 1, code: "G", label: "Gift library" },
  { id: 5, code: "LA", label: "Live actions" },
  { id: 2, code: "FX", label: "Motion & performance" },
  { id: 3, code: "HK", label: "Hotkeys & connection" },
  { id: 4, code: "TH", label: "Theme studio" },
];

type Props = {
  page: PageId;
  paletteIndex: number;
  customColor: boolean;
  accent: string;
  onPageChange: (page: PageId) => void;
  onPaletteChange: (palette: Palette, index: number) => void;
  onOpenEditor: () => void;
};

export default function SidebarDock({
  page,
  paletteIndex,
  customColor,
  accent,
  onPageChange,
  onPaletteChange,
  onOpenEditor,
}: Props) {
  function selectPreset(index: number) {
    const wrapped = ((index % PALETTES.length) + PALETTES.length) % PALETTES.length;
    onPaletteChange(PALETTES[wrapped], wrapped);
  }

  return (
    <aside className="sidebar glass-card">
      <div className="sidebar-head">
        <div className="tw-badge" style={{ color: accent }} data-tauri-drag-region="false">TW</div>
        <div>
          <div className="rail-title">TEAM WAR</div>
          <div className="rail-sub">DESKTOP CONTROL</div>
        </div>
      </div>

      <nav className="nav-list" aria-label="Main pages">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={"nav-btn " + (page === item.id ? "active" : "")}
            aria-current={page === item.id ? "page" : undefined}
            onClick={() => onPageChange(item.id)}
          >
            <span className="nav-code">{item.code}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="palette-dock">
        <div className="micro-label">PALETTE DOCK</div>
        <div className="swatch-grid">
          {PALETTES.map((palette, index) => (
            <button
              key={palette.name}
              type="button"
              title={palette.name}
              aria-label={"Select " + palette.name + " palette"}
              aria-pressed={!customColor && paletteIndex === index}
              className={"swatch-dot " + (!customColor && paletteIndex === index ? "selected" : "")}
              style={{ background: palette.accent }}
              onClick={() => selectPreset(index)}
            />
          ))}
        </div>
        <div className="dock-actions">
          <button type="button" className="pill-btn" onClick={() => selectPreset(paletteIndex + 1)}>
            Cycle <span aria-hidden="true">›</span>
          </button>
          <button type="button" className="pill-btn primary" onClick={onOpenEditor}>
            Color editor
          </button>
        </div>
        <div className="credit">MADE BY mouhib@ft9</div>
      </div>
    </aside>
  );
}
