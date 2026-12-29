import type { Palette } from "../types/app";

export const PALETTES: Palette[] = [
  { name: "Cyan Wave", accent: "#00D9FF", secondary: "#5273FF", red: "#F5335C", blue: "#1AC2F5" },
  { name: "Violet Pulse", accent: "#9E4FFF", secondary: "#F240AD", red: "#FA4075", blue: "#6B6BFF" },
  { name: "Crimson Edge", accent: "#FF2647", secondary: "#FF6B26", red: "#FF294A", blue: "#2EA1F0" },
  { name: "Emerald Glass", accent: "#14E68F", secondary: "#00B8D9", red: "#F53D61", blue: "#1AC2F5" },
  { name: "Amber Solar", accent: "#FFAD14", secondary: "#FF5C2E", red: "#F5335C", blue: "#1FBDED" },
  { name: "Ice Frost", accent: "#94E0FF", secondary: "#D1EFFF", red: "#FA3B61", blue: "#217AFA" },
  { name: "Rose Neon", accent: "#FF428C", secondary: "#B833F2", red: "#FF3D63", blue: "#2EB8F5" },
  { name: "Lime Toxic", accent: "#8CFF26", secondary: "#1AD973", red: "#FA4061", blue: "#1AB8F0" },
  { name: "Sunset Gold", accent: "#FF804D", secondary: "#F2388C", red: "#F04D63", blue: "#57B8F2" },
  { name: "Arctic Slate", accent: "#669EFA", secondary: "#8CC7EB", red: "#F04D63", blue: "#57B8F2" },
];

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.trim().replace(/^#/, "");
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return null;
  return {
    r: Number.parseInt(clean.slice(0, 2), 16),
    g: Number.parseInt(clean.slice(2, 4), 16),
    b: Number.parseInt(clean.slice(4, 6), 16),
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (value: number) => Math.max(0, Math.min(255, Math.round(value)));
  return "#" + [clamp(r), clamp(g), clamp(b)]
    .map((value) => value.toString(16).padStart(2, "0").toUpperCase())
    .join("");
}
