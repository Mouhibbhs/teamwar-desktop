import type { AppSettings, Gift, Palette } from "../types/app";

const LOCAL_OVERLAY_URL = "http://127.0.0.1:8766/overlay.html";
export const OVERLAY_PREVIEW_URL = LOCAL_OVERLAY_URL;
export const ACTIONS_OVERLAY_URL = "http://127.0.0.1:8766/actions.html";

function encodeConfig(config: Record<string, unknown>): string {
  const bytes = new TextEncoder().encode(JSON.stringify(config));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function buildOverlayLink(settings: AppSettings, gifts: Gift[], palette: Palette): string {
  const roundSeconds = [0, 60, 180, 300, 600][settings.roundLength] ?? 0;
  const streamer = settings.streamer.replace(/^@/, "").trim();
  const config = {
    red: { name: settings.redTeamName.trim() || "PUNISHERS", color: palette.red },
    blue: { name: settings.blueTeamName.trim() || "HELPERS", color: palette.blue },
    font: "Bebas Neue",
    textColor: "#ffffff",
    plateOpacity: settings.panelOpacity,
    scale: settings.overlayScale,
    giftScale: settings.giftScale,
    giftPositions: settings.giftPositions,
    position: "top",
    roundSeconds,
    autoNextRound: false,
    winBanner: "WINS THE ROUND",
    showBoards: false,
    boardSize: 3,
    keepBoardsBetweenRounds: true,
    redGifts: gifts.filter((gift) => gift.red).map((gift) => gift.name),
    blueGifts: gifts.filter((gift) => gift.blue).map((gift) => gift.name),
    unknownGifts: "ignore",
    tikfinityUrl: settings.tikfinity,
    hostUsername: /^your tiktok username$/i.test(streamer) ? "" : streamer,
    modCommands: true,
    resetOnLive: true,
  };
  return LOCAL_OVERLAY_URL + "#" + encodeConfig(config);
}

export async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const input = document.createElement("textarea");
    input.value = text;
    input.setAttribute("readonly", "");
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.append(input);
    input.select();
    const copied = document.execCommand("copy");
    input.remove();
    if (!copied) throw new Error("Clipboard access was blocked");
  }
}
