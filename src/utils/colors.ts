import { clamp } from "./canvasMath";

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

export const hexToRgba = (hex: string, alpha = 1): Rgba => {
  const clean = hex.replace("#", "").trim();
  const expanded = clean.length === 3 ? clean.split("").map((char) => char + char).join("") : clean;
  const value = Number.parseInt(expanded || "000000", 16);
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
    a: clamp(alpha, 0, 1)
  };
};

export const rgbaToHex = ({ r, g, b }: Rgba): string =>
  `#${[r, g, b].map((value) => clamp(Math.round(value), 0, 255).toString(16).padStart(2, "0")).join("")}`;

export const rgbaCss = (hex: string, alpha = 1): string => {
  const rgba = hexToRgba(hex, alpha);
  return `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, ${rgba.a})`;
};

export const rgbToHsl = ({ r, g, b }: Rgba): { h: number; s: number; l: number } => {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const l = (max + min) / 2;

  if (max === min) return { h: 0, s: 0, l };

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === red) h = (green - blue) / d + (green < blue ? 6 : 0);
  if (max === green) h = (blue - red) / d + 2;
  if (max === blue) h = (red - green) / d + 4;
  return { h: Math.round((h / 6) * 360), s, l };
};

const hueToRgb = (p: number, q: number, t: number): number => {
  let value = t;
  if (value < 0) value += 1;
  if (value > 1) value -= 1;
  if (value < 1 / 6) return p + (q - p) * 6 * value;
  if (value < 1 / 2) return q;
  if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6;
  return p;
};

export const hslToRgb = (h: number, s: number, l: number, a = 1): Rgba => {
  const hue = ((h % 360) + 360) % 360 / 360;
  if (s === 0) {
    const gray = Math.round(l * 255);
    return { r: gray, g: gray, b: gray, a };
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: Math.round(hueToRgb(p, q, hue + 1 / 3) * 255),
    g: Math.round(hueToRgb(p, q, hue) * 255),
    b: Math.round(hueToRgb(p, q, hue - 1 / 3) * 255),
    a
  };
};

export const mixColor = (baseHex: string, amount: number): string => {
  const rgba = hexToRgba(baseHex);
  const delta = Math.round(255 * amount);
  return rgbaToHex({
    ...rgba,
    r: clamp(rgba.r + delta, 0, 255),
    g: clamp(rgba.g + delta, 0, 255),
    b: clamp(rgba.b + delta, 0, 255)
  });
};
