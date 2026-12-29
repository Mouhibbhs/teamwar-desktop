import { useEffect, useRef, useState } from "react";
import { PALETTES, hexToRgb, rgbToHex } from "../theme/palettes";

type Props = {
  open: boolean;
  accent: string;
  originalColor: string;
  onAccentChange: (hex: string) => void;
  onRestore: () => void;
  onApply: () => void;
  onClose: () => void;
  onPreset: (index: number) => void;
};

type DragState = {
  pointerX: number;
  pointerY: number;
  left: number;
  top: number;
};

export default function ColorEditorModal({
  open,
  accent,
  originalColor,
  onAccentChange,
  onRestore,
  onApply,
  onClose,
  onPreset,
}: Props) {
  const [hexDraft, setHexDraft] = useState(accent);
  const [position, setPosition] = useState({ left: Math.max(18, window.innerWidth - 378), top: 70 });
  const dragState = useRef<DragState | null>(null);

  useEffect(() => setHexDraft(accent.toUpperCase()), [accent]);

  if (!open) return null;

  const rgb = hexToRgb(accent) ?? { r: 0, g: 217, b: 255 };

  function updateHexDraft(value: string) {
    const normalized = value.toUpperCase();
    setHexDraft(normalized);
    if (hexToRgb(normalized)) onAccentChange(normalized.startsWith("#") ? normalized : "#" + normalized);
  }

  function changeChannel(channel: "r" | "g" | "b", rawValue: string) {
    if (rawValue.trim() === "") return;
    const value = Number(rawValue);
    if (!Number.isFinite(value)) return;
    const next = {
      r: rgb.r,
      g: rgb.g,
      b: rgb.b,
      [channel]: Math.max(0, Math.min(255, Math.round(value))),
    };
    onAccentChange(rgbToHex(next.r, next.g, next.b));
  }

  function beginDrag(event: React.PointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest("button")) return;
    dragState.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      left: position.left,
      top: position.top,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: React.PointerEvent<HTMLDivElement>) {
    const start = dragState.current;
    if (!start) return;
    const left = Math.max(8, Math.min(window.innerWidth - 330, start.left + event.clientX - start.pointerX));
    const top = Math.max(48, Math.min(window.innerHeight - 120, start.top + event.clientY - start.pointerY));
    setPosition({ left, top });
  }

  return (
    <section
      className="color-editor-float glass-card"
      role="dialog"
      aria-modal="false"
      aria-label="Color editor"
      style={{ left: position.left, top: position.top }}
    >
      <div
        className="editor-head"
        onPointerDown={beginDrag}
        onPointerMove={moveDrag}
        onPointerUp={() => { dragState.current = null; }}
        onPointerCancel={() => { dragState.current = null; }}
      >
        <div>
          <div className="editor-title">Color editor</div>
          <div className="micro-label">LIVE ACCENT COLOR</div>
        </div>
        <button type="button" className="editor-close" onClick={onClose} aria-label="Close color editor">×</button>
      </div>

      <div className="compare-row">
        <div className="compare-group">
          <div className="micro-label">NEW</div>
          <div className="compare-box" style={{ background: accent }} />
        </div>
        <div className="compare-group">
          <div className="micro-label">ORIGINAL</div>
          <button
            type="button"
            className="compare-box original-swatch"
            style={{ background: originalColor }}
            title="Restore the original color"
            onClick={() => onAccentChange(originalColor)}
          />
        </div>
      </div>

      <div className="editor-color-row">
        <label className="field-label" htmlFor="veltrium-color-picker">SV / HUE PICKER</label>
        <input
          id="veltrium-color-picker"
          type="color"
          className="color-wheel"
          value={accent}
          onChange={(event) => onAccentChange(event.target.value.toUpperCase())}
        />
      </div>

      <div className="rgb-grid">
        {(["r", "g", "b"] as const).map((channel) => (
          <label key={channel} className="rgb-field">
            <span className="micro-label">{channel.toUpperCase()}</span>
            <input
              type="number"
              min={0}
              max={255}
              className="glass-input tabular"
              value={rgb[channel]}
              onChange={(event) => changeChannel(channel, event.target.value)}
            />
          </label>
        ))}
      </div>

      <label className="field-label" htmlFor="veltrium-hex">HEX COLOR</label>
      <input
        id="veltrium-hex"
        className="glass-input tabular"
        value={hexDraft}
        spellCheck={false}
        maxLength={7}
        onChange={(event) => updateHexDraft(event.target.value)}
      />
      <div className="hex-hint">
        {hexToRgb(hexDraft) ? "Valid six-digit color" : "Enter six hexadecimal digits"}
      </div>

      <div className="micro-label preset-kicker">PRESET QUICK CHIPS</div>
      <div className="editor-preset-grid">
        {PALETTES.map((palette, index) => (
          <button
            key={palette.name}
            type="button"
            className="editor-preset-chip"
            style={{ background: palette.accent }}
            title={palette.name}
            aria-label={"Apply " + palette.name + " preset"}
            onClick={() => onPreset(index)}
          />
        ))}
      </div>

      <div className="editor-actions">
        <button type="button" className="pill-btn primary" onClick={onApply}>Apply</button>
        <button type="button" className="pill-btn" onClick={onRestore}>Restore original</button>
      </div>
    </section>
  );
}
