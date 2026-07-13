import type { BrushPreset, BrushSettings } from "../types/app";

export const defaultBrushSettings: BrushSettings = {
  size: 18,
  minSize: 2,
  maxSize: 96,
  opacity: 1,
  flow: 0.82,
  spacing: 0.18,
  stabilisation: 0.28,
  streamline: 0.42,
  taperStart: 0.18,
  taperEnd: 0.22,
  pressureSize: 0.75,
  pressureOpacity: 0.35,
  angle: 0,
  rotation: 0,
  scatter: 0,
  jitter: 0.08,
  hardness: 0.72,
  grainIntensity: 0,
  textureScale: 1,
  wetness: 0.1,
  smudgeStrength: 0.36,
  colorVariation: 0
};

const variant = (settings: Partial<BrushSettings>): BrushSettings => ({
  ...defaultBrushSettings,
  ...settings
});

const make = (id: string, name: string, category: string, settings: Partial<BrushSettings>): BrushPreset => ({
  id,
  name,
  category,
  settings: variant(settings)
});

export const brushPresets: BrushPreset[] = [
  make("hb-pencil", "HB Pencil", "Pencil", { size: 7, opacity: 0.78, flow: 0.6, grainIntensity: 0.28, hardness: 0.46 }),
  make("2b-pencil", "2B Pencil", "Pencil", { size: 9, opacity: 0.84, flow: 0.66, grainIntensity: 0.36, hardness: 0.4 }),
  make("4b-pencil", "4B Pencil", "Pencil", { size: 12, opacity: 0.88, flow: 0.7, grainIntensity: 0.42, hardness: 0.34 }),
  make("mechanical-pencil", "Mechanical Pencil", "Pencil", { size: 4, minSize: 1, maxSize: 18, hardness: 0.8, stabilisation: 0.52 }),
  make("rough-sketch-pencil", "Rough Sketch Pencil", "Pencil", { size: 14, opacity: 0.58, flow: 0.55, grainIntensity: 0.55, jitter: 0.2 }),
  make("soft-shading-pencil", "Soft Shading Pencil", "Pencil", { size: 36, opacity: 0.3, flow: 0.38, hardness: 0.18, grainIntensity: 0.3 }),
  make("colored-pencil", "Colored Pencil", "Pencil", { size: 10, opacity: 0.7, flow: 0.58, colorVariation: 0.08, grainIntensity: 0.32 }),

  make("technical-pen", "Technical Pen", "Ink", { size: 5, minSize: 4, maxSize: 14, opacity: 1, flow: 1, hardness: 0.96, stabilisation: 0.7 }),
  make("fine-liner", "Fine Liner", "Ink", { size: 3, minSize: 2, maxSize: 10, opacity: 1, flow: 1, hardness: 0.9 }),
  make("studio-pen", "Studio Pen", "Ink", { size: 14, minSize: 2, maxSize: 64, opacity: 1, flow: 0.95, pressureSize: 0.92 }),
  make("calligraphy-pen", "Calligraphy Pen", "Ink", { size: 22, angle: -28, rotation: -28, pressureSize: 0.45, hardness: 0.88 }),
  make("marker-pen", "Marker Pen", "Ink", { size: 28, opacity: 0.72, flow: 0.7, hardness: 0.6 }),
  make("dry-ink", "Dry Ink", "Ink", { size: 20, opacity: 0.92, grainIntensity: 0.55, jitter: 0.18, hardness: 0.5 }),
  make("comic-inker", "Comic Inker", "Ink", { size: 18, flow: 1, pressureSize: 1, taperStart: 0.3, taperEnd: 0.42, hardness: 0.98 }),

  make("soft-round-brush", "Soft Round Brush", "Painting", { size: 42, flow: 0.62, opacity: 0.82, spacing: 0.08, hardness: 0.08 }),
  make("round-paint-brush", "Round Paint Brush", "Painting", { size: 32, flow: 0.78, wetness: 0.35, hardness: 0.52 }),
  make("flat-paint-brush", "Flat Paint Brush", "Painting", { size: 42, angle: 12, flow: 0.74, wetness: 0.25, hardness: 0.48 }),
  make("gouache-brush", "Gouache Brush", "Painting", { size: 40, flow: 0.65, opacity: 0.9, grainIntensity: 0.18, hardness: 0.42 }),
  make("oil-brush", "Oil Brush", "Painting", { size: 46, flow: 0.62, wetness: 0.72, grainIntensity: 0.25, textureScale: 1.4 }),
  make("acrylic-brush", "Acrylic Brush", "Painting", { size: 38, flow: 0.76, wetness: 0.42, hardness: 0.5 }),
  make("watercolor-brush", "Watercolor Brush", "Painting", { size: 48, opacity: 0.42, flow: 0.46, wetness: 0.9, hardness: 0.16 }),
  make("wet-wash", "Wet Wash", "Painting", { size: 72, opacity: 0.25, flow: 0.32, wetness: 1, hardness: 0.08 }),
  make("dry-brush", "Dry Brush", "Painting", { size: 44, flow: 0.42, grainIntensity: 0.7, hardness: 0.28 }),
  make("soft-blender", "Soft Blender", "Painting", { size: 54, opacity: 0.38, flow: 0.28, smudgeStrength: 0.74, hardness: 0.05 }),
  make("fan-brush", "Fan Brush", "Painting", { size: 56, scatter: 0.32, jitter: 0.18, flow: 0.52 }),

  make("charcoal-pencil", "Charcoal Pencil", "Charcoal", { size: 16, opacity: 0.82, grainIntensity: 0.58, hardness: 0.32 }),
  make("soft-charcoal", "Soft Charcoal", "Charcoal", { size: 46, opacity: 0.6, grainIntensity: 0.75, hardness: 0.12 }),
  make("vine-charcoal", "Vine Charcoal", "Charcoal", { size: 24, opacity: 0.52, grainIntensity: 0.64, jitter: 0.2 }),
  make("compressed-charcoal", "Compressed Charcoal", "Charcoal", { size: 30, opacity: 0.92, grainIntensity: 0.5, hardness: 0.28 }),
  make("charcoal-block", "Charcoal Block", "Charcoal", { size: 58, opacity: 0.66, grainIntensity: 0.78, scatter: 0.12 }),
  make("charcoal-smudge", "Charcoal Smudge", "Charcoal", { size: 54, opacity: 0.35, smudgeStrength: 0.82, hardness: 0.05 }),

  make("wax-crayon", "Wax Crayon", "Crayon and Pastel", { size: 18, opacity: 0.8, grainIntensity: 0.62, hardness: 0.38 }),
  make("soft-crayon", "Soft Crayon", "Crayon and Pastel", { size: 26, opacity: 0.72, grainIntensity: 0.5, hardness: 0.2 }),
  make("oil-pastel", "Oil Pastel", "Crayon and Pastel", { size: 34, opacity: 0.9, flow: 0.76, wetness: 0.32, grainIntensity: 0.42 }),
  make("chalk-pastel", "Chalk Pastel", "Crayon and Pastel", { size: 42, opacity: 0.64, flow: 0.48, grainIntensity: 0.74, hardness: 0.12 }),
  make("rough-pastel", "Rough Pastel", "Crayon and Pastel", { size: 38, opacity: 0.7, grainIntensity: 0.85, jitter: 0.22 }),
  make("kids-crayon", "Kids Crayon", "Crayon and Pastel", { size: 24, opacity: 0.84, grainIntensity: 0.48, colorVariation: 0.15 }),

  make("grain", "Grain", "Texture", { size: 34, opacity: 0.42, scatter: 0.55, grainIntensity: 0.9 }),
  make("noise", "Noise", "Texture", { size: 30, opacity: 0.34, scatter: 0.8, jitter: 0.5, grainIntensity: 1 }),
  make("sponge", "Sponge", "Texture", { size: 48, opacity: 0.46, scatter: 0.55, hardness: 0.22 }),
  make("paper-texture", "Paper Texture", "Texture", { size: 62, opacity: 0.18, grainIntensity: 1, textureScale: 2 }),
  make("speckle", "Speckle", "Texture", { size: 26, opacity: 0.5, scatter: 0.88, spacing: 0.45 }),
  make("dust", "Dust", "Texture", { size: 40, opacity: 0.2, scatter: 0.75, spacing: 0.5 }),
  make("spray", "Spray", "Texture", { size: 46, opacity: 0.35, scatter: 0.95, hardness: 0.12 }),
  make("stipple", "Stipple", "Texture", { size: 20, opacity: 0.74, scatter: 0.7, spacing: 0.34 }),
  make("rough-texture", "Rough Texture", "Texture", { size: 44, opacity: 0.58, scatter: 0.4, grainIntensity: 0.95 }),

  make("pixel-brush", "Pixel Brush", "Special", { size: 12, minSize: 4, maxSize: 48, hardness: 1, stabilisation: 0, pressureSize: 0 }),
  make("airbrush", "Airbrush", "Special", { size: 54, opacity: 0.24, flow: 0.2, hardness: 0.02 }),
  make("glow-brush", "Glow Brush", "Special", { size: 36, opacity: 0.74, flow: 0.56, hardness: 0.12 }),
  make("neon-brush", "Neon Brush", "Special", { size: 22, opacity: 0.92, flow: 0.85, hardness: 0.2 }),
  make("pattern-brush", "Pattern Brush", "Special", { size: 30, scatter: 0.25, jitter: 0.22, spacing: 0.3 }),
  make("hair-brush", "Hair Brush", "Special", { size: 18, scatter: 0.18, taperStart: 0.45, taperEnd: 0.7 }),
  make("grass-brush", "Grass Brush", "Special", { size: 34, scatter: 0.35, jitter: 0.34, colorVariation: 0.18 }),
  make("cloud-brush", "Cloud Brush", "Special", { size: 88, opacity: 0.32, scatter: 0.28, hardness: 0.02 }),
  make("leaf-brush", "Leaf Brush", "Special", { size: 32, scatter: 0.44, rotation: 20, colorVariation: 0.2 })
];

export const brushCategories = ["All", ...Array.from(new Set(brushPresets.map((brush) => brush.category))), "Favorites", "Recent"];
