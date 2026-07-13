import type { CanvasPoint, Unit } from "../types/app";

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export const normalizeRect = (x1: number, y1: number, x2: number, y2: number) => ({
  x: Math.min(x1, x2),
  y: Math.min(y1, y2),
  width: Math.abs(x2 - x1),
  height: Math.abs(y2 - y1)
});

export const unitToPixels = (value: number, unit: Unit, dpi: number): number => {
  if (unit === "px") return Math.round(value);
  if (unit === "in") return Math.round(value * dpi);
  if (unit === "cm") return Math.round((value / 2.54) * dpi);
  return Math.round((value / 25.4) * dpi);
};

export const pixelsToUnit = (value: number, unit: Unit, dpi: number): number => {
  if (unit === "px") return value;
  if (unit === "in") return value / dpi;
  if (unit === "cm") return (value / dpi) * 2.54;
  return (value / dpi) * 25.4;
};

export const distance = (a: CanvasPoint, b: CanvasPoint): number => Math.hypot(a.x - b.x, a.y - b.y);

export const midpoint = (a: CanvasPoint, b: CanvasPoint): CanvasPoint => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
  pressure: (a.pressure + b.pressure) / 2,
  time: (a.time + b.time) / 2
});

export const smoothPoint = (previous: CanvasPoint, next: CanvasPoint, amount: number): CanvasPoint => ({
  x: previous.x + (next.x - previous.x) * (1 - amount),
  y: previous.y + (next.y - previous.y) * (1 - amount),
  pressure: previous.pressure + (next.pressure - previous.pressure) * (1 - amount),
  tiltX: next.tiltX,
  tiltY: next.tiltY,
  time: next.time
});

export const fitScale = (sourceWidth: number, sourceHeight: number, targetWidth: number, targetHeight: number): number => {
  if (sourceWidth <= 0 || sourceHeight <= 0) return 1;
  return Math.min(targetWidth / sourceWidth, targetHeight / sourceHeight);
};
