import gifts from "../../shared/gifts.json";

export type GiftAction = {
  id: string;
  name: string;
  trigger: "coins" | "likes";
  amount: number;
  file: string;
  volume: number;
  thankYouMessage: string;
};

export type Palette = {
  name: string;
  accent: string;
  secondary: string;
  red: string;
  blue: string;
};

export type Gift = {
  name: string;
  file: string;
  coins?: number;
  red: boolean;
  blue: boolean;
};

export type GiftPosition = { x: number; y: number };

export type AppSettings = {
  palette: number;
  customColor: boolean;
  accent: string;
  originalColor: string;
  panelOpacity: number;
  animationSpeed: number;
  animations: boolean;
  hotkeys: boolean;
  overlayVisible: boolean;
  roundActive: boolean;
  overlayScale: number;
  giftScale: number;
  giftPositions: Record<string, GiftPosition>;
  roundLength: number;
  redTeamName: string;
  blueTeamName: string;
  streamer: string;
  tikfinity: string;
  redGifts: string[];
  blueGifts: string[];
  actions: GiftAction[];
};

export type HotkeyName = "f8" | "f9" | "f10";

export type HotkeyStatus = {
  enabled: boolean;
  registered: string[];
  unavailable: string[];
  message: string;
};

export type PageId = 0 | 1 | 2 | 3 | 4 | 5;

export const DEFAULT_SETTINGS: AppSettings = {
  palette: 0,
  customColor: false,
  accent: "#00D9FF",
  originalColor: "#00D9FF",
  panelOpacity: 0.74,
  animationSpeed: 1.2,
  animations: true,
  hotkeys: true,
  overlayVisible: true,
  roundActive: false,
  overlayScale: 1,
  giftScale: 1,
  giftPositions: {},
  roundLength: 0,
  actions: [],
  redTeamName: "PUNISHERS",
  blueTeamName: "HELPERS",
  streamer: "Your TikTok username",
  tikfinity: "ws://localhost:21213/",
  redGifts: [
    "rose.png",
    "money-gun.png",
    "whale-diving.png",
    "hand-heart.png",
    "cap.png",
  ],
  blueGifts: [
    "ice-cream-cone.png",
    "galaxy.png",
    "leon-the-kitten.png",
    "pink-cowboy.png",
    "disco-top-hat.png",
  ],
};

export const INITIAL_GIFTS: Gift[] = gifts.map((gift) => ({
  ...gift,
  red: DEFAULT_SETTINGS.redGifts.includes(gift.file),
  blue: DEFAULT_SETTINGS.blueGifts.includes(gift.file),
}));
