import palettes from "../../shared/palettes.json";
import type { Palette } from "../types/app";

export const PALETTES: Palette[] = palettes;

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
