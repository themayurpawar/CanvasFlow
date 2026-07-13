import type { CanvasTemplate } from "../types/app";

export const canvasTemplates: CanvasTemplate[] = [
  { id: "instagram-post", name: "Instagram Post", width: 1080, height: 1080, dpi: 144, category: "Social" },
  { id: "instagram-story", name: "Instagram Story", width: 1080, height: 1920, dpi: 144, category: "Social" },
  { id: "a4-portrait", name: "A4 Portrait", width: 2480, height: 3508, dpi: 300, category: "Print" },
  { id: "a4-landscape", name: "A4 Landscape", width: 3508, height: 2480, dpi: 300, category: "Print" },
  { id: "a3-portrait", name: "A3 Portrait", width: 3508, height: 4961, dpi: 300, category: "Print" },
  { id: "a3-landscape", name: "A3 Landscape", width: 4961, height: 3508, dpi: 300, category: "Print" },
  { id: "hd", name: "HD", width: 1920, height: 1080, dpi: 144, category: "Screen" },
  { id: "4k", name: "4K", width: 3840, height: 2160, dpi: 144, category: "Screen" },
  { id: "square", name: "Square Illustration", width: 2048, height: 2048, dpi: 300, category: "Illustration" }
];

export const defaultTemplate = canvasTemplates[0];
