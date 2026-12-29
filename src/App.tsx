import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ColorEditorModal from "./components/ColorEditorModal";
import SidebarDock from "./components/SidebarDock";
import TitleBar from "./components/TitleBar";
import ToastPill from "./components/ToastPill";
import GiftLibraryPage from "./pages/GiftLibraryPage";
import ActionsPage from "./pages/ActionsPage";
import HotkeysPage from "./pages/HotkeysPage";
import MotionPage from "./pages/MotionPage";
import OverviewPage from "./pages/OverviewPage";
import ThemeStudioPage from "./pages/ThemeStudioPage";
import { isDesktop, getHotkeyStatus, listenForHotkeys, loadSettings, saveSettings, setHotkeysEnabled, sendRoundCommand, getServerError } from "./lib/tauriBridge";
import { PALETTES } from "./theme/palettes";
import {
  DEFAULT_SETTINGS,
  INITIAL_GIFTS,
  type AppSettings,
  type HotkeyName,
  type HotkeyStatus,
  type GiftPosition,
  type PageId,
  type Palette,
} from "./types/app";

const PAGE_TITLES = [
  "Overview",
  "Gift Library",
  "Motion & Performance",
  "Hotkeys & Connection",
  "Theme Studio",
  "Live Actions",
];

function normalizeLoadedSettings(settings: AppSettings): AppSettings {
  const palette = Math.max(0, Math.min(PALETTES.length - 1, Number(settings.palette) || 0));
  const validGifts = new Set(INITIAL_GIFTS.map((gift) => gift.file));
  const redGifts = Array.isArray(settings.redGifts)
    ? settings.redGifts.filter((file) => validGifts.has(file))
    : [...DEFAULT_SETTINGS.redGifts];
  const blueGifts = Array.isArray(settings.blueGifts)
    ? settings.blueGifts.filter((file) => validGifts.has(file))
    : [...DEFAULT_SETTINGS.blueGifts];
  const giftPositions = Object.fromEntries(
    Object.entries(settings.giftPositions ?? {}).flatMap(([key, position]): [string, GiftPosition][] => {
      if (!/^(red|blue):.+/.test(key) || !position || !Number.isFinite(position.x) || !Number.isFinite(position.y)) return [];
      return [[key, { x: Math.max(0, Math.min(1, position.x)), y: Math.max(0, Math.min(1, position.y)) }]];
    }),
  );
  return {
    ...DEFAULT_SETTINGS,
    ...settings,
    palette,
    panelOpacity: Math.min(0.82, Math.max(0.65, Number(settings.panelOpacity) || 0.74)),
    animationSpeed: Math.min(2, Math.max(0.1, Number(settings.animationSpeed) || 1.2)),
    overlayScale: Math.min(2.2, Math.max(0.7, Number(settings.overlayScale) || 1)),
    giftScale: Math.min(2.0, Math.max(0.5, Number(settings.giftScale) || 1)),
    giftPositions,
    roundLength: Math.min(4, Math.max(0, Number(settings.roundLength) || 0)),
    roundActive: false,
    actions: Array.isArray(settings.actions)
      ? settings.actions.map((action) => ({
        ...action,
        thankYouMessage: typeof action.thankYouMessage === "string" ? action.thankYouMessage : "Thank you, {user}!",
      }))
      : [],
    redTeamName: typeof settings.redTeamName === "string" ? settings.redTeamName : DEFAULT_SETTINGS.redTeamName,
    blueTeamName: typeof settings.blueTeamName === "string" ? settings.blueTeamName : DEFAULT_SETTINGS.blueTeamName,
    redGifts,
    blueGifts,
  };
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>({ ...DEFAULT_SETTINGS });
  const [page, setPage] = useState<PageId>(0);
  const [loaded, setLoaded] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [roundStartedAt, setRoundStartedAt] = useState(0);
  const [editorOpen, setEditorOpen] = useState(false);
  const [hotkeyStatus, setHotkeyStatus] = useState<HotkeyStatus>({
    enabled: false,
    registered: [],
    unavailable: [],
    message: "Shortcuts are being checked",
  });
  const [toast, setToast] = useState("Settings are saved on this PC");
  const [toastVisible, setToastVisible] = useState(true);
  const activePalette = PALETTES[settings.palette] ?? PALETTES[0];
  const activeAccent = settings.customColor ? settings.accent : activePalette.accent;
  const gifts = useMemo(
    () => INITIAL_GIFTS.map((gift) => ({
      ...gift,
      red: settings.redGifts.includes(gift.file),
      blue: settings.blueGifts.includes(gift.file),
    })),
    [settings.redGifts, settings.blueGifts],
  );

  const notify = useCallback((message: string) => {
    setToast(message);
    setToastVisible(true);
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([loadSettings(), getHotkeyStatus()])
      .then(([savedSettings, status]) => {
        if (!active) return;
        const normalized = normalizeLoadedSettings(savedSettings);
        setSettings(normalized);
        setHotkeyStatus(status);
        setLoaded(true);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoaded(true);
        notify("Using default settings: " + String(error));
      });
    return () => { active = false; };
  }, [notify]);

  useEffect(() => {
    if (!loaded) return;
    const timer = window.setTimeout(() => {
      void saveSettings(settings).catch(() => notify("Could not save settings"));
    }, 180);
    return () => window.clearTimeout(timer);
  }, [loaded, settings, notify]);

  useEffect(() => {
    function onGiftPosition(event: MessageEvent) {
      if (event.origin !== "http://127.0.0.1:8766") return;
      const data = event.data as { type?: unknown; key?: unknown; position?: { x?: unknown; y?: unknown } } | null;
      const key = data?.key;
      const x = data?.position?.x;
      const y = data?.position?.y;
      if (data?.type !== "teamwar:gift-position" || typeof key !== "string" || !/^(red|blue):.+/.test(key)) return;
      if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) return;
      setSettings((current) => ({
        ...current,
        giftPositions: {
          ...current.giftPositions,
          [key]: { x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) },
        },
      }));
    }
    window.addEventListener("message", onGiftPosition);
    return () => window.removeEventListener("message", onGiftPosition);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setToastVisible(false), 1800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    void getServerError().then(setServerError).catch(() => {});
  }, []);

  const runRound = useCallback((action: "start" | "end") => {
    setSettings((current) => ({ ...current, roundActive: action === "start" }));
    setRoundStartedAt(Date.now());
    notify(action === "start" ? "Round started" : "Round ended");
    void sendRoundCommand(action).catch(() => notify("Could not reach the overlay"));
  }, [notify]);

  // A timed round ends by itself in the overlay, so clear the app's chip too.
  useEffect(() => {
    const seconds = [0, 60, 180, 300, 600][settings.roundLength] ?? 0;
    if (!settings.roundActive || !seconds) return;
    const timer = window.setTimeout(
      () => setSettings((current) => ({ ...current, roundActive: false })),
      seconds * 1000,
    );
    return () => window.clearTimeout(timer);
  }, [settings.roundActive, settings.roundLength, roundStartedAt]);

  const hotkeysOn = useRef(settings.hotkeys);
  hotkeysOn.current = settings.hotkeys;

  const onHotkey = useCallback((key: HotkeyName) => {
    if (!hotkeysOn.current) return;
    if (key === "f8") {
      setSettings((current) => ({ ...current, overlayVisible: !current.overlayVisible }));
      notify("Overlay visibility toggled");
    } else {
      runRound(key === "f9" ? "start" : "end");
    }
  }, [notify, runRound]);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let disposed = false;
    void listenForHotkeys(onHotkey).then((stop) => {
      if (disposed) stop?.();
      else unlisten = stop;
    }).catch(() => notify("Could not listen for global shortcuts"));
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [onHotkey, notify]);

  useEffect(() => {
    if (isDesktop) return;
    function onKeyDown(event: KeyboardEvent) {
      if (!settings.hotkeys) return;
      if (event.key === "F8" || event.key === "F9" || event.key === "F10") {
        event.preventDefault();
        onHotkey(event.key.toLowerCase() as HotkeyName);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [settings.hotkeys, onHotkey]);

  function updateSettings(patch: Partial<AppSettings>) {
    setSettings((current) => ({ ...current, ...patch }));
  }

  function selectPalette(palette: Palette, index: number) {
    setSettings((current) => ({
      ...current,
      palette: index,
      customColor: false,
      accent: palette.accent,
      originalColor: palette.accent,
    }));
    notify("Palette: " + palette.name);
  }

  function openColorEditor() {
    updateSettings({
      accent: activeAccent,
      originalColor: activeAccent,
    });
    setEditorOpen(true);
  }

  function updateColor(hex: string) {
    setSettings((current) => ({ ...current, accent: hex.toUpperCase(), customColor: true }));
  }

  async function applyColor() {
    const next = {
      ...settings,
      accent: activeAccent,
      originalColor: activeAccent,
      customColor: activeAccent.toUpperCase() !== activePalette.accent.toUpperCase(),
    };
    setSettings(next);
    setEditorOpen(false);
    try {
      await saveSettings(next);
      notify("Accent applied");
    } catch {
      notify("Accent applied, but settings could not be saved");
    }
  }

  function restoreColor() {
    updateColor(settings.originalColor);
    notify("Original accent restored");
  }

  function toggleGift(file: string, team: "red" | "blue") {
    setSettings((current) => {
      const field = team === "red" ? "redGifts" : "blueGifts";
      const assigned = current[field].includes(file);
      return {
        ...current,
        [field]: assigned
          ? current[field].filter((item) => item !== file)
          : [...current[field], file],
      };
    });
  }

  async function changeHotkeys(enabled: boolean) {
    try {
      const status = await setHotkeysEnabled(enabled);
      setHotkeyStatus(status);
      updateSettings({ hotkeys: enabled });
      notify(status.message);
    } catch {
      setHotkeyStatus({
        enabled: false,
        registered: [],
        unavailable: ["F8", "F9", "F10"],
        message: "Could not change global shortcuts",
      });
      notify("Could not change global shortcuts");
    }
  }

  return (
    <div
      className={"veltrium-shell " + (settings.animations ? "is-animated" : "no-motion")}
      style={{
        "--accent": activeAccent,
        "--accent-2": activePalette.secondary,
        "--red-team": activePalette.red,
        "--blue-team": activePalette.blue,
        "--glass-alpha": settings.panelOpacity,
        "--anim-speed": Math.max(0.2, 2.4 / settings.animationSpeed) + "s",
      } as React.CSSProperties}
    >
      <TitleBar settings={settings} hotkeys={settings.hotkeys} onToast={notify} />
      <div className="body-grid">
        <SidebarDock
          page={page}
          paletteIndex={settings.palette}
          customColor={settings.customColor}
          accent={activeAccent}
          onPageChange={setPage}
          onPaletteChange={selectPalette}
          onOpenEditor={openColorEditor}
        />
        <main className="workspace">
          <div className="crumb">TEAM WAR <span>/</span> {PAGE_TITLES[page]}</div>
          <h1 className="page-title">{PAGE_TITLES[page]}</h1>
          {serverError && <div className="hotkey-status warning">{serverError}</div>}
          {/* Stays mounted so the preview keeps counting gifts on other pages. */}
          <div hidden={page !== 0}>
            <OverviewPage
              settings={settings}
              gifts={gifts}
              palette={activePalette}
              onSettingsChange={updateSettings}
              onToast={notify}
              onRound={runRound}
            />
          </div>
          {page === 5 && <ActionsPage settings={settings} onChange={setSettings} onToast={notify} />}
          {page === 1 && <GiftLibraryPage gifts={gifts} onToggle={toggleGift} />}
          {page === 2 && <MotionPage settings={settings} onChange={updateSettings} />}
          {page === 3 && (
            <HotkeysPage
              settings={settings}
              hotkeyStatus={hotkeyStatus}
              onChange={updateSettings}
              onHotkeysChange={changeHotkeys}
            />
          )}
          {page === 4 && (
            <ThemeStudioPage
              settings={settings}
              activeAccent={activeAccent}
              onChange={updateSettings}
              onPaletteChange={selectPalette}
              onOpenEditor={openColorEditor}
            />
          )}
        </main>
      </div>

      <ColorEditorModal
        open={editorOpen}
        accent={activeAccent}
        originalColor={settings.originalColor}
        onAccentChange={updateColor}
        onRestore={restoreColor}
        onApply={applyColor}
        onClose={() => setEditorOpen(false)}
        onPreset={(index) => selectPalette(PALETTES[index], index)}
      />
      <ToastPill message={toast} visible={toastVisible} />
    </div>
  );
}
