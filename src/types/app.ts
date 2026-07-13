export type ToolId =
  | "select"
  | "transform"
  | "move"
  | "brush"
  | "pencil"
  | "eraser"
  | "smudge"
  | "fill"
  | "gradient"
  | "eyedropper"
  | "shape"
  | "line"
  | "pen"
  | "text"
  | "crop"
  | "hand"
  | "zoom"
  | "import";

export type InspectorTab = "brushes" | "layers" | "color" | "properties" | "history";

export type AutosaveStatus = "saved" | "saving" | "unsaved" | "error";

export type TextMode = "point" | "paragraph";

export type TextFontStyle = "normal" | "italic";

export type GradientMode = "linear" | "radial";

export type BlendMode =
  | "normal"
  | "multiply"
  | "screen"
  | "overlay"
  | "soft-light"
  | "hard-light"
  | "darken"
  | "lighten"
  | "color-dodge"
  | "color-burn"
  | "difference";

export type LayerType = "raster" | "image" | "text" | "shape" | "group";

export type ShapeKind =
  | "rectangle"
  | "rounded-rectangle"
  | "circle"
  | "ellipse"
  | "triangle"
  | "polygon"
  | "star"
  | "line"
  | "arrow"
  | "freeform";

export type Unit = "px" | "in" | "cm" | "mm";

export interface CanvasTemplate {
  id: string;
  name: string;
  width: number;
  height: number;
  dpi: number;
  category: string;
}

export interface BrushSettings {
  size: number;
  minSize: number;
  maxSize: number;
  opacity: number;
  flow: number;
  spacing: number;
  stabilisation: number;
  streamline: number;
  taperStart: number;
  taperEnd: number;
  pressureSize: number;
  pressureOpacity: number;
  angle: number;
  rotation: number;
  scatter: number;
  jitter: number;
  hardness: number;
  grainIntensity: number;
  textureScale: number;
  wetness: number;
  smudgeStrength: number;
  colorVariation: number;
}

export interface BrushPreset {
  id: string;
  name: string;
  category: string;
  settings: BrushSettings;
  favorite?: boolean;
  custom?: boolean;
  recent?: boolean;
}

export interface Palette {
  id: string;
  name: string;
  colors: string[];
  custom?: boolean;
}

export interface CanvasPoint {
  x: number;
  y: number;
  pressure: number;
  tiltX?: number;
  tiltY?: number;
  time: number;
}

export interface ShapePoint {
  x: number;
  y: number;
  inX?: number;
  inY?: number;
  outX?: number;
  outY?: number;
}

export interface Layer {
  id: string;
  name: string;
  type: LayerType;
  visible: boolean;
  locked: boolean;
  opacity: number;
  blendMode: BlendMode;
  dataUrl?: string;
  thumbnail?: string;
  parentId?: string;
  alphaLock?: boolean;
  clippingMask?: boolean;
  mask?: LayerMask;
  offsetX: number;
  offsetY: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  text?: TextObject;
  shape?: ShapeObject;
  image?: ImportedImageObject;
}

export interface LayerMask {
  dataUrl: string;
  thumbnail?: string;
  enabled: boolean;
  inverted: boolean;
}

export interface TextObject {
  content: string;
  mode?: TextMode;
  x: number;
  y: number;
  width: number;
  height: number;
  fontFamily: string;
  fontStyle?: TextFontStyle;
  weight: string;
  size: number;
  lineHeight: number;
  letterSpacing: number;
  underline?: boolean;
  color: string;
  opacity: number;
  align: CanvasTextAlign;
}

export interface ShapeObject {
  kind: ShapeKind;
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
  cornerRadius: number;
  opacity: number;
  rotation: number;
  points?: ShapePoint[];
  closed?: boolean;
}

export interface ImportedImageObject {
  name: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
}

export interface SelectionRect {
  x: number;
  y: number;
  width: number;
  height: number;
  kind: "rectangle" | "ellipse" | "lasso" | "polygon";
}

export interface CanvasView {
  zoom: number;
  panX: number;
  panY: number;
  rotation: number;
  showGrid: boolean;
  showRulers: boolean;
  showGuides: boolean;
  snap: boolean;
  flipped: boolean;
  brightness: number;
  coordinates: { x: number; y: number };
}

export interface AppSettings {
  interfaceScale: number;
  theme: "light" | "dark";
  canvasBackground: string;
  leftHanded: boolean;
  toolbarPosition: "left" | "right" | "bottom";
  performanceMode: boolean;
  brushCursor: "ring" | "crosshair" | "dot";
  autosaveFrequency: number;
  historyLimit: number;
  touchGestures: boolean;
  stylusPressure: boolean;
}

export interface HistoryEntry {
  id: string;
  label: string;
  timestamp: number;
  snapshot: ProjectSnapshot;
}

export interface ProjectSnapshot {
  id: string;
  title: string;
  width: number;
  height: number;
  dpi: number;
  background: string;
  transparent: boolean;
  layers: Layer[];
  selectedLayerIds: string[];
}

export interface CanvasProject extends ProjectSnapshot {
  createdAt: number;
  updatedAt: number;
  appVersion: string;
}

export interface RecentArtwork {
  id: string;
  title: string;
  width: number;
  height: number;
  updatedAt: number;
  thumbnail?: string;
}

export interface ExportOptions {
  fileName: string;
  format: "png" | "jpeg" | "webp" | "bmp" | "svg" | "pdf" | "canvasflow";
  width: number;
  height: number;
  scale: 1 | 2 | 3;
  quality: number;
  transparent: boolean;
  includeBackground: boolean;
  flattenLayers: boolean;
  pdfPageSize: "canvas" | "a4" | "letter";
  pdfOrientation: "portrait" | "landscape";
}

export interface ToastMessage {
  id: string;
  type: "success" | "info" | "warning" | "error";
  title: string;
  body?: string;
}

export interface ContextMenuItem {
  id: string;
  label: string;
  disabled?: boolean;
  onSelect: () => void;
}
