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
  red: boolean;
  blue: boolean;
};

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
  roundLength: number;
  renderMode: number;
  redTeamName: string;
  blueTeamName: string;
  streamer: string;
  tikfinity: string;
  redGifts: string[];
  blueGifts: string[];
};

export type HotkeyName = "f8" | "f9" | "f10";

export type HotkeyStatus = {
  enabled: boolean;
  registered: string[];
  unavailable: string[];
  message: string;
};

export type PageId = 0 | 1 | 2 | 3 | 4;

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
  roundLength: 0,
  renderMode: 0,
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

export const INITIAL_GIFTS: Gift[] = [
  { name: "Rose", file: "rose.png", red: true, blue: false },
  { name: "Money Gun", file: "money-gun.png", red: true, blue: false },
  { name: "Whale", file: "whale-diving.png", red: true, blue: false },
  { name: "Hand Heart", file: "hand-heart.png", red: true, blue: false },
  { name: "Cap", file: "cap.png", red: true, blue: false },
  { name: "Ice Cream Cone", file: "ice-cream-cone.png", red: false, blue: true },
  { name: "Galaxy", file: "galaxy.png", red: false, blue: true },
  { name: "Leon the Kitten", file: "leon-the-kitten.png", red: false, blue: true },
  { name: "Cowboy Hat", file: "pink-cowboy.png", red: false, blue: true },
  { name: "Disco Top Hat", file: "disco-top-hat.png", red: false, blue: true },
  { name: "Finger Heart", file: "finger-heart.png", red: false, blue: false },
  { name: "Doughnut", file: "doughnut.png", red: false, blue: false },
  { name: "Hand Hearts", file: "hand-hearts.png", red: false, blue: false },
  { name: "Confetti", file: "confetti.png", red: false, blue: false },
  { name: "Corgi", file: "corgi.png", red: false, blue: false },
  { name: "TikTok", file: "tiktok.png", red: false, blue: false },
  { name: "Shield", file: "shield.png", red: false, blue: false },
  { name: "Heart Me", file: "heart-me.png", red: false, blue: false },
];
