import { useState } from "react";
import { hideToTray, isDesktop } from "../lib/tauriBridge";
import type { AppSettings } from "../types/app";
import UpdateControl from "./UpdateControl";

type Props = {
  settings: AppSettings;
  hotkeys: boolean;
  onToast: (message: string) => void;
};

export default function TitleBar({ settings, hotkeys, onToast }: Props) {
  const [busy, setBusy] = useState(false);

  async function closeToTray() {
    if (busy) return;
    setBusy(true);
    try {
      await hideToTray(settings);
      if (!isDesktop) onToast("Tray controls are available in the desktop app");
    } catch {
      onToast("Could not hide Team War to the tray");
    } finally {
      setBusy(false);
    }
  }

  return (
    <header className="topbar" data-tauri-drag-region>
      <div className="brand-row" data-tauri-drag-region>
        <span className="brand-title">TEAM WAR</span>
        <span className="brand-sub">DESKTOP CONTROL</span>
      </div>
      <div className="topbar-right">
        {isDesktop && <UpdateControl />}
        <span className={"key-pill " + (hotkeys ? "on" : "off")} data-tauri-drag-region="false">
          <span className="status-dot" />
          {hotkeys ? "GLOBAL KEYS ON" : "GLOBAL KEYS OFF"}
        </span>
        <button
          type="button"
          className="tray-close-btn"
          title="Close to system tray"
          aria-label="Hide Team War to system tray"
          data-tauri-drag-region="false"
          onClick={closeToTray}
        >
          ×
        </button>
      </div>
    </header>
  );
}
