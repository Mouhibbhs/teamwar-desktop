import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { AppSettings, HotkeyName, HotkeyStatus } from "../types/app";
import { DEFAULT_SETTINGS } from "../types/app";

function hasTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export const isDesktop = hasTauriRuntime();

export async function loadSettings(): Promise<AppSettings> {
  if (isDesktop) {
    return invoke<AppSettings>("load_settings");
  }
  try {
    const saved = window.localStorage.getItem("team-war-settings");
    if (saved) return { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } as AppSettings;
  } catch {
    // A broken browser preview value falls back to the same defaults as desktop.
  }
  return { ...DEFAULT_SETTINGS };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  if (isDesktop) {
    await invoke("save_settings", { settings });
    return;
  }
  try {
    window.localStorage.setItem("team-war-settings", JSON.stringify(settings));
  } catch {
    // Browser preview remains usable when local storage is blocked.
  }
}

export async function setHotkeysEnabled(enabled: boolean): Promise<HotkeyStatus> {
  if (isDesktop) {
    return invoke<HotkeyStatus>("set_hotkeys_enabled", { enabled });
  }
  return {
    enabled,
    registered: enabled ? ["F8", "F9", "F10"] : [],
    unavailable: [],
    message: enabled
      ? "Browser preview keys are active while this tab is focused"
      : "System shortcuts are off",
  };
}

export async function getHotkeyStatus(): Promise<HotkeyStatus> {
  if (isDesktop) return invoke<HotkeyStatus>("get_hotkey_status");
  return {
    enabled: false,
    registered: [],
    unavailable: [],
    message: "Browser preview only receives keys while this tab is focused",
  };
}

export async function listenForHotkeys(handler: (key: HotkeyName) => void): Promise<UnlistenFn | undefined> {
  if (!isDesktop) return undefined;
  return listen<string>("hotkey", (event) => {
    if (event.payload === "f8" || event.payload === "f9" || event.payload === "f10") {
      handler(event.payload);
    }
  });
}

export async function hideToTray(settings: AppSettings): Promise<void> {
  if (!isDesktop) return;
  await invoke("save_settings", { settings });
  await getCurrentWindow().hide();
}

export async function sendRoundCommand(action: "start" | "end"): Promise<void> {
  if (isDesktop) await invoke("round_command", { action });
}

export async function getServerError(): Promise<string | null> {
  return isDesktop ? invoke<string | null>("get_server_error") : null;
}

export async function importVideo(): Promise<{ file: string; name: string } | null> {
  return invoke<{ file: string; name: string } | null>("import_video");
}

export async function deleteVideo(file: string): Promise<void> {
  if (isDesktop) await invoke("delete_video", { file });
}

export async function testAction(id: string): Promise<void> {
  if (isDesktop) await invoke("test_action", { id });
}
