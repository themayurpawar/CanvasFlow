import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import type { BrushPreset, BrushSettings, CanvasPoint, Layer, ShapeObject, ShapePoint, TextObject, ToolId } from "../types/app";
import { clamp, distance, normalizeRect } from "../utils/canvasMath";
import { floodFill } from "../utils/floodFill";
import { useAppStore } from "../stores/appStore";
import { createThumbnail, drawShapeObject, loadCanvasImage, renderLayerToCanvas, renderProjectToCanvas } from "./renderLayer";
import { renderShapeWithKonva } from "../utils/konvaRasterizer";
import { alignChoices, fontChoices, weightChoices } from "../data/fonts";

type TransformHandle = "move" | "n" | "e" | "s" | "w" | "nw" | "ne" | "sw" | "se";
type LayerTransformPatch = Partial<Pick<Layer, "offsetX" | "offsetY" | "scaleX" | "scaleY" | "rotation">>;
type SmartGuideAxis = "x" | "y";

interface SmartGuideCandidate {
  axis: SmartGuideAxis;
  value: number;
  start: number;
  end: number;
  label: string;
}

interface SmartGuideLine extends SmartGuideCandidate {
  from: number;
  to: number;
}

interface StrokeSession {
  tool: ToolId;
  layerId: string;
  points: CanvasPoint[];
  lastIndex: number;
  raf: number | null;
  lastPaintedPoint?: CanvasPoint;
  imageData?: ImageData;
  startPoint?: CanvasPoint;
  startBounds?: { x: number; y: number; width: number; height: number };
  transformHandle?: TransformHandle;
  usesLayerLocalPoints?: boolean;
  penAnchorIndex?: number;
  penDragged?: boolean;
  paintTarget?: "layer" | "mask";
  lastSmudgePoint?: CanvasPoint;
  startTransform?: {
    offsetX: number;
    offsetY: number;
    scaleX: number;
    scaleY: number;
    rotation: number;
  };
  currentTransform?: {
    offsetX?: number;
    offsetY?: number;
    scaleX?: number;
    scaleY?: number;
    rotation?: number;
  };
}

interface PointerSample {
  clientX: number;
  clientY: number;
  pointerType: string;
  pressure: number;
  tiltX: number;
  tiltY: number;
}

interface TextDraft {
  layerId?: string;
  baseText?: TextObject;
  x: number;
  y: number;
  width: number;
  height: number;
  content: string;
  mode: "point" | "paragraph";
}

const layerTransformStyle = (transform: { offsetX: number; offsetY: number; rotation: number; scaleX: number; scaleY: number }) =>
  `translate(${transform.offsetX}px, ${transform.offsetY}px) rotate(${transform.rotation}deg) scale(${transform.scaleX}, ${transform.scaleY})`;

const rotateVector = (x: number, y: number, degrees: number) => {
  const angle = (degrees * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    x: x * cos - y * sin,
    y: x * sin + y * cos
  };
};

const resizeAnchorForHandle = (handle: TransformHandle, bounds: { x: number; y: number; width: number; height: number }) => {
  const left = bounds.x;
  const right = bounds.x + bounds.width;
  const top = bounds.y;
  const bottom = bounds.y + bounds.height;
  const centerX = bounds.x + bounds.width / 2;
  const centerY = bounds.y + bounds.height / 2;

  return {
    x: handle.includes("w") ? right : handle.includes("e") ? left : centerX,
    y: handle.includes("n") ? bottom : handle.includes("s") ? top : centerY
  };
};

const normaliseBounds = (bounds: { x: number; y: number; width: number; height: number }) => ({
  x: bounds.width < 0 ? bounds.x + bounds.width : bounds.x,
  y: bounds.height < 0 ? bounds.y + bounds.height : bounds.y,
  width: Math.abs(bounds.width),
  height: Math.abs(bounds.height)
});

const pointDistance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

const colorToMaskGray = (color: string) => {
  const match = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(color.trim());
  if (!match) return "#ffffff";
  const red = parseInt(match[1], 16);
  const green = parseInt(match[2], 16);
  const blue = parseInt(match[3], 16);
  const gray = Math.round(red * 0.2126 + green * 0.7152 + blue * 0.0722);
  const hex = gray.toString(16).padStart(2, "0");
  return `#${hex}${hex}${hex}`;
};

const colorWithAlpha = (color: string, alpha: number) => {
  const match = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(color.trim());
  if (!match) return color;
  return `rgba(${parseInt(match[1], 16)}, ${parseInt(match[2], 16)}, ${parseInt(match[3], 16)}, ${clamp(alpha, 0, 1)})`;
};

const renderMaskToCanvas = async (canvas: HTMLCanvasElement, project: { width: number; height: number }, layer: Layer) => {
  canvas.width = project.width;
  canvas.height = project.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!layer.mask) return;
  const image = await loadCanvasImage(layer.mask.dataUrl);
  ctx.drawImage(image, 0, 0, project.width, project.height);
};

const pressureFor = (event: PointerSample): number => {
  if (event.pointerType === "mouse") return 1;
  return event.pressure > 0 ? event.pressure : 0.5;
};

const getContext = (canvas: HTMLCanvasElement | undefined | null) => canvas?.getContext("2d") ?? null;

const brushWidth = (settings: BrushSettings, pressure: number, pressureEnabled: boolean) => {
  const pressureMix = pressureEnabled ? settings.minSize + (settings.size - settings.minSize) * (settings.pressureSize * pressure + (1 - settings.pressureSize)) : settings.size;
  return clamp(pressureMix, settings.minSize, settings.maxSize);
};

const brushFamily = (brush: BrushPreset) => `${brush.category} ${brush.name}`.toLowerCase();

const stampBrush = (
  ctx: CanvasRenderingContext2D,
  point: CanvasPoint,
  brush: BrushPreset,
  color: string,
  alpha: number,
  width: number,
  mode: "paint" | "erase" | "pencil"
) => {
  const family = brushFamily(brush);
  const settings = brush.settings;
  const radius = Math.max(0.5, width / 2);
  const hardness = clamp(settings.hardness, 0, 1);

  if (mode === "erase") {
    ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha = 1;
    if (hardness < 0.98) {
      const gradient = ctx.createRadialGradient(point.x, point.y, radius * hardness, point.x, point.y, radius);
      gradient.addColorStop(0, "rgba(0,0,0,1)");
      gradient.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  ctx.globalCompositeOperation = family.includes("glow") || family.includes("neon") ? "lighter" : "source-over";
  ctx.fillStyle = color;

  if (family.includes("pixel")) {
    const size = Math.max(1, Math.round(width));
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = false;
    ctx.fillRect(Math.round(point.x - size / 2), Math.round(point.y - size / 2), size, size);
    return;
  }

  if (family.includes("airbrush") || family.includes("watercolor") || family.includes("wash") || family.includes("cloud")) {
    const gradient = ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, radius * 1.45);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.globalAlpha = alpha * (family.includes("airbrush") ? 0.38 : 0.52);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius * 1.45, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (family.includes("charcoal") || family.includes("pastel") || family.includes("crayon") || family.includes("texture") || family.includes("dry")) {
    const particles = Math.max(8, Math.round((settings.grainIntensity + settings.scatter + settings.jitter + 0.25) * 22));
    ctx.globalAlpha = alpha * 0.32;
    for (let index = 0; index < particles; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const spread = radius * (0.25 + Math.random() * (1.2 + settings.scatter));
      const px = point.x + Math.cos(angle) * spread;
      const py = point.y + Math.sin(angle) * spread;
      const grain = Math.max(0.7, radius * (0.08 + Math.random() * 0.18));
      ctx.beginPath();
      ctx.arc(px, py, grain, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = alpha * (family.includes("charcoal") ? 0.18 : 0.24);
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius * 0.85, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (family.includes("marker")) {
    ctx.globalAlpha = alpha * 0.52;
    ctx.beginPath();
    ctx.ellipse(point.x, point.y, radius * 1.25, radius * 0.72, settings.angle * Math.PI / 180, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (family.includes("flat") || family.includes("calligraphy")) {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.ellipse(point.x, point.y, radius * 1.3, radius * 0.42, settings.angle * Math.PI / 180, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (hardness < 0.98) {
    const gradient = ctx.createRadialGradient(point.x, point.y, radius * hardness, point.x, point.y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, colorWithAlpha(color, 0));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
  ctx.fill();
};

const drawBrushSegment = (
  ctx: CanvasRenderingContext2D,
  previous: CanvasPoint,
  current: CanvasPoint,
  brush: BrushPreset,
  color: string,
  opacity: number,
  mode: "paint" | "erase" | "pencil",
  pressureEnabled: boolean
) => {
  const settings = brush.settings;
  const width = mode === "pencil" ? Math.max(1, brushWidth(settings, current.pressure, pressureEnabled) * 0.46) : brushWidth(settings, current.pressure, pressureEnabled);
  const alphaPressure = pressureEnabled ? settings.pressureOpacity * current.pressure + (1 - settings.pressureOpacity) : 1;
  const alpha = clamp(settings.opacity * settings.flow * opacity * alphaPressure, 0.02, 1);
  const segmentDistance = Math.max(0.1, distance(previous, current));
  const family = brushFamily(brush);
  const spacing = family.includes("pixel") ? Math.max(1, width * 0.82) : Math.max(0.6, width * clamp(settings.spacing, 0.025, 0.2));
  const steps = Math.max(1, Math.ceil(segmentDistance / spacing));

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = family.includes("pixel") ? "butt" : "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = family.includes("glow") || family.includes("neon") ? color : "transparent";
  ctx.shadowBlur = family.includes("glow") || family.includes("neon") ? width * 0.75 : 0;

  if (!family.includes("pixel")) {
    const isSoftBrush = family.includes("airbrush") || family.includes("watercolor") || family.includes("wash") || family.includes("cloud");
    const isTexturedBrush = family.includes("charcoal") || family.includes("pastel") || family.includes("crayon") || family.includes("texture") || family.includes("dry");
    const foundationAlpha = isSoftBrush ? 0.34 : isTexturedBrush ? 0.46 : clamp(settings.hardness, 0.15, 1);
    ctx.globalAlpha = mode === "erase" ? 1 : alpha * foundationAlpha;
    ctx.globalCompositeOperation = mode === "erase" ? "destination-out" : family.includes("glow") || family.includes("neon") ? "lighter" : "source-over";
    if (mode !== "erase" || settings.hardness > 0.82) {
      const originalWidth = ctx.lineWidth;
      ctx.lineWidth = mode === "erase" ? width : width * clamp(settings.hardness, 0.18, 1);
      ctx.beginPath();
      ctx.moveTo(previous.x, previous.y);
      ctx.lineTo(current.x, current.y);
      ctx.stroke();
      ctx.lineWidth = originalWidth;
    }
  }

  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    const pressure = previous.pressure + (current.pressure - previous.pressure) * t;
    const point = {
      x: previous.x + (current.x - previous.x) * t,
      y: previous.y + (current.y - previous.y) * t,
      pressure,
      time: previous.time + (current.time - previous.time) * t
    };
    const stampWidth = mode === "pencil" ? Math.max(1, brushWidth(settings, pressure, pressureEnabled) * 0.46) : brushWidth(settings, pressure, pressureEnabled);
    stampBrush(ctx, point, brush, color, alpha, stampWidth, mode);
  }
  ctx.restore();
};

const smudgeSegment = (
  ctx: CanvasRenderingContext2D,
  previous: CanvasPoint,
  current: CanvasPoint,
  settings: BrushSettings
) => {
  const radius = clamp(settings.size * 0.6, 4, 80);
  ctx.save();
  ctx.globalAlpha = clamp(settings.smudgeStrength, 0.05, 0.95);
  ctx.filter = `blur(${Math.max(0.5, radius * 0.04)}px)`;
  ctx.drawImage(ctx.canvas, previous.x - radius, previous.y - radius, radius * 2, radius * 2, current.x - radius, current.y - radius, radius * 2, radius * 2);
  ctx.restore();
};

const drawPreviewShape = (
  ctx: CanvasRenderingContext2D,
  shape: ShapeObject,
  label?: string
) => {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  drawShapeObject(ctx, shape);
  ctx.save();
  ctx.strokeStyle = "#9fcdf3";
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 2;
  ctx.strokeRect(shape.x, shape.y, shape.width, shape.height);
  if (label) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.76)";
    ctx.fillRect(shape.x, shape.y - 28, ctx.measureText(label).width + 18, 22);
    ctx.fillStyle = "#ffffff";
    ctx.font = "12px Inter, sans-serif";
    ctx.fillText(label, shape.x + 9, shape.y - 22);
  }
  ctx.restore();
};

const drawGradientFill = (
  ctx: CanvasRenderingContext2D,
  start: CanvasPoint,
  end: CanvasPoint,
  mode: "linear" | "radial",
  fromColor: string,
  toColor: string,
  alpha: number
) => {
  const gradient = mode === "radial"
    ? ctx.createRadialGradient(start.x, start.y, 0, start.x, start.y, Math.max(1, distance(start, end)))
    : ctx.createLinearGradient(start.x, start.y, end.x, end.y);
  gradient.addColorStop(0, colorWithAlpha(fromColor, alpha));
  gradient.addColorStop(1, colorWithAlpha(toColor, alpha));
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
};

const drawPenPathPreview = (
  ctx: CanvasRenderingContext2D,
  points: ShapePoint[],
  hoverPoint: CanvasPoint | null,
  color: string,
  zoom: number
) => {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  if (!points.length) return;
  const lineWidth = 2 / Math.max(zoom, 0.2);
  const anchorSize = 8 / Math.max(zoom, 0.2);
  const handleSize = 5 / Math.max(zoom, 0.2);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = "#ffffff";
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  points.slice(1).forEach((point, index) => {
    const previous = points[index];
    const hasCurve = previous.outX !== undefined || previous.outY !== undefined || point.inX !== undefined || point.inY !== undefined;
    if (hasCurve) {
      ctx.bezierCurveTo(
        previous.outX ?? previous.x,
        previous.outY ?? previous.y,
        point.inX ?? point.x,
        point.inY ?? point.y,
        point.x,
        point.y
      );
    } else {
      ctx.lineTo(point.x, point.y);
    }
  });
  if (hoverPoint) {
    const previous = points[points.length - 1];
    if (previous.outX !== undefined || previous.outY !== undefined) {
      ctx.bezierCurveTo(previous.outX ?? previous.x, previous.outY ?? previous.y, hoverPoint.x, hoverPoint.y, hoverPoint.x, hoverPoint.y);
    } else {
      ctx.lineTo(hoverPoint.x, hoverPoint.y);
    }
  }
  ctx.stroke();

  ctx.strokeStyle = "rgba(49, 95, 131, 0.72)";
  ctx.fillStyle = "#9fcdf3";
  ctx.lineWidth = 1 / Math.max(zoom, 0.2);
  points.forEach((point) => {
    if (point.inX !== undefined && point.inY !== undefined) {
      ctx.beginPath();
      ctx.moveTo(point.x, point.y);
      ctx.lineTo(point.inX, point.inY);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(point.inX, point.inY, handleSize, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (point.outX !== undefined && point.outY !== undefined) {
      ctx.beginPath();
      ctx.moveTo(point.x, point.y);
      ctx.lineTo(point.outX, point.outY);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(point.outX, point.outY, handleSize, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  });

  ctx.strokeStyle = color;
  ctx.fillStyle = "#ffffff";
  points.forEach((point) => {
    ctx.beginPath();
    ctx.rect(point.x - anchorSize / 2, point.y - anchorSize / 2, anchorSize, anchorSize);
    ctx.fill();
    ctx.stroke();
  });
  ctx.restore();
};

const shapeChoices: Array<{ kind: ShapeObject["kind"]; label: string }> = [
  { kind: "rectangle", label: "Rectangle" },
  { kind: "circle", label: "Circle" },
  { kind: "triangle", label: "Triangle" },
  { kind: "polygon", label: "Hexagon" },
  { kind: "star", label: "Star" },
  { kind: "rounded-rectangle", label: "Rounded" }
];

export function CanvasStage() {
  const store = useAppStore();
  const { project, view, activeTool, foregroundColor, backgroundColor, colorOpacity, settings, activeBrushId, brushes, selection, shapeKind, textMode, textFontFamily, textSize, textWeight, textFontStyle, textLineHeight, textLetterSpacing, textUnderline, textAlign, gradientMode, activeMaskLayerId } = store;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const artboardRef = useRef<HTMLDivElement | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const transformBoxRef = useRef<HTMLDivElement | null>(null);
  const textDraftRef = useRef<HTMLTextAreaElement | null>(null);
  const canvasRefs = useRef<Record<string, HTMLCanvasElement | null>>({});
  const maskCanvasRefs = useRef<Record<string, HTMLCanvasElement | null>>({});
  const strokeRef = useRef<StrokeSession | null>(null);
  const spaceDownRef = useRef(false);
  const coordinateUpdateRef = useRef(0);
  const [cursor, setCursor] = useState("crosshair");
  const [textDraft, setTextDraft] = useState<TextDraft | null>(null);
  const [penDraft, setPenDraft] = useState<ShapePoint[]>([]);
  const activeBrush = useMemo(() => brushes.find((brush) => brush.id === activeBrushId) ?? brushes[0], [activeBrushId, brushes]);
  const selectedLayerId = project?.selectedLayerIds[project.selectedLayerIds.length - 1];
  const selectedLayer = project?.layers.find((layer) => layer.id === selectedLayerId);
  const selectedBounds = useMemo(() => {
    if (!project || !selectedLayer) return null;
    if (selectedLayer.image) return selectedLayer.image;
    if (selectedLayer.shape) return selectedLayer.shape;
    if (selectedLayer.text) return selectedLayer.text;
    return { x: 0, y: 0, width: project.width, height: project.height };
  }, [project, selectedLayer]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Space") spaceDownRef.current = true;
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") spaceDownRef.current = false;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  useEffect(() => {
    if (!project) return;
    project.layers.forEach((layer) => {
      const canvas = canvasRefs.current[layer.id];
      if (canvas) {
        void renderLayerToCanvas(canvas, project, layer);
      }
      const maskCanvas = maskCanvasRefs.current[layer.id];
      if (maskCanvas && layer.mask) {
        void renderMaskToCanvas(maskCanvas, project, layer);
      }
    });
    const preview = previewRef.current;
    if (preview) {
      preview.width = project.width;
      preview.height = project.height;
      getContext(preview)?.clearRect(0, 0, preview.width, preview.height);
    }
  }, [project]);

  useEffect(() => {
    const map: Record<ToolId, string> = {
      select: "default",
      transform: "default",
      move: "move",
      brush: "none",
      pencil: "none",
      eraser: "none",
      smudge: "none",
      fill: "cell",
      gradient: "crosshair",
      eyedropper: "copy",
      shape: "crosshair",
      line: "crosshair",
      pen: "crosshair",
      text: "text",
      crop: "crosshair",
      hand: "grab",
      zoom: "zoom-in",
      import: "copy"
    };
    setCursor(map[activeTool]);
  }, [activeTool]);

  useEffect(() => {
    if (!textDraft) return;
    requestAnimationFrame(() => {
      textDraftRef.current?.focus();
      textDraftRef.current?.setSelectionRange(textDraft.content.length, textDraft.content.length);
    });
  }, [textDraft]);

  const clearPreview = useCallback(() => {
    const preview = previewRef.current;
    const ctx = getContext(preview);
    if (preview && ctx) ctx.clearRect(0, 0, preview.width, preview.height);
  }, []);

  const commitTextDraft = useCallback(
    (draft = textDraft) => {
      if (!draft) return;
      const content = draft.content.trimEnd();
      if (content.trim()) {
        if (draft.layerId && draft.baseText) {
          store.updateLayer(
            draft.layerId,
            {
              text: {
                ...draft.baseText,
                content,
                mode: draft.mode,
                x: draft.x,
                y: draft.y,
                width: draft.width,
                height: draft.height
              }
            },
            "Text edited"
          );
        } else {
          store.addTextLayer(content, draft.x, draft.y, {
            width: draft.width,
            height: draft.height,
            mode: draft.mode
          });
        }
      }
      setTextDraft(null);
    },
    [store, textDraft]
  );

  const cancelTextDraft = useCallback(() => setTextDraft(null), []);

  useEffect(() => {
    const selectedText = selectedLayer?.text;
    if (!textDraft?.layerId || !selectedText || selectedLayer.id !== textDraft.layerId) return;
    setTextDraft((current) =>
      current?.layerId === selectedLayer.id
        ? {
            ...current,
            baseText: selectedText,
            x: selectedText.x,
            y: selectedText.y,
            width: selectedText.width,
            height: selectedText.height,
            mode: selectedText.mode ?? current.mode
          }
        : current
    );
  }, [selectedLayer?.id, selectedLayer?.text, textDraft?.layerId]);

  const applyTextPatch = useCallback(
    (
      defaultsPatch: Parameters<typeof store.setTextDefaults>[0],
      textPatch: Partial<TextObject>
    ) => {
      store.setTextDefaults(defaultsPatch);
      if (selectedLayer?.text) {
        store.updateLayer(selectedLayer.id, { text: { ...selectedLayer.text, ...textPatch } }, "Text style changed");
      }
      setTextDraft((current) =>
        current?.baseText
          ? {
              ...current,
              baseText: { ...current.baseText, ...textPatch },
              width: textPatch.width ?? current.width,
              height: textPatch.height ?? current.height,
              mode: textPatch.mode ?? current.mode
            }
          : current
      );
    },
    [selectedLayer, store]
  );

  const applyTextColor = useCallback(
    (color: string) => {
      store.setForegroundColor(color);
      if (selectedLayer?.text) {
        store.updateLayer(selectedLayer.id, { text: { ...selectedLayer.text, color } }, "Text color changed");
      }
      setTextDraft((current) => current?.baseText ? { ...current, baseText: { ...current.baseText, color } } : current);
    },
    [selectedLayer, store]
  );

  const layerBounds = useCallback(
    (layer: Layer) => {
      if (!project) return null;
      if (layer.image) return layer.image;
      if (layer.shape) return layer.shape;
      if (layer.text) return layer.text;
      return { x: 0, y: 0, width: project.width, height: project.height };
    },
    [project]
  );

  const transformedLayerBounds = useCallback(
    (layer: Layer, transformPatch: LayerTransformPatch = {}) => {
      if (!project) return null;
      const bounds = layerBounds(layer);
      if (!bounds) return null;
      const offsetX = transformPatch.offsetX ?? layer.offsetX;
      const offsetY = transformPatch.offsetY ?? layer.offsetY;
      const scaleX = transformPatch.scaleX ?? layer.scaleX;
      const scaleY = transformPatch.scaleY ?? layer.scaleY;
      const centerX = project.width / 2 + offsetX;
      const centerY = project.height / 2 + offsetY;
      return normaliseBounds({
        x: centerX + (bounds.x - project.width / 2) * scaleX,
        y: centerY + (bounds.y - project.height / 2) * scaleY,
        width: bounds.width * scaleX,
        height: bounds.height * scaleY
      });
    },
    [layerBounds, project]
  );

  const drawSmartGuides = useCallback(
    (guides: SmartGuideLine[]) => {
      const preview = previewRef.current;
      const ctx = getContext(preview);
      if (!project || !preview || !ctx) return;
      ctx.clearRect(0, 0, preview.width, preview.height);
      if (!guides.length) return;

      ctx.save();
      ctx.strokeStyle = "#ff4bc8";
      ctx.fillStyle = "rgba(255, 75, 200, 0.92)";
      ctx.lineWidth = Math.max(1, 1.4 / Math.max(view.zoom, 0.2));
      ctx.setLineDash([]);
      ctx.font = `${Math.max(10, 11 / Math.max(view.zoom, 0.45))}px Inter, sans-serif`;
      guides.forEach((guide) => {
        ctx.beginPath();
        if (guide.axis === "x") {
          const from = clamp(guide.from, 0, project.height);
          const to = clamp(guide.to, 0, project.height);
          ctx.moveTo(guide.value, from);
          ctx.lineTo(guide.value, to);
          ctx.stroke();
          ctx.fillText(guide.label, guide.value + 7 / Math.max(view.zoom, 0.2), Math.max(14, from + 14 / Math.max(view.zoom, 0.2)));
        } else {
          const from = clamp(guide.from, 0, project.width);
          const to = clamp(guide.to, 0, project.width);
          ctx.moveTo(from, guide.value);
          ctx.lineTo(to, guide.value);
          ctx.stroke();
          ctx.fillText(guide.label, Math.max(6, from + 7 / Math.max(view.zoom, 0.2)), guide.value - 7 / Math.max(view.zoom, 0.2));
        }
      });
      ctx.restore();
    },
    [project, view.zoom]
  );

  const applySmartGuides = useCallback(
    (layerId: string, transformPatch: NonNullable<StrokeSession["currentTransform"]>, snap = true) => {
      if (!project) return transformPatch;
      const layer = project.layers.find((item) => item.id === layerId);
      if (!layer) return transformPatch;
      const proposedBounds = transformedLayerBounds(layer, transformPatch);
      if (!proposedBounds) return transformPatch;

      const xTargets = [
        { value: proposedBounds.x, label: "left" },
        { value: proposedBounds.x + proposedBounds.width / 2, label: "center" },
        { value: proposedBounds.x + proposedBounds.width, label: "right" }
      ];
      const yTargets = [
        { value: proposedBounds.y, label: "top" },
        { value: proposedBounds.y + proposedBounds.height / 2, label: "middle" },
        { value: proposedBounds.y + proposedBounds.height, label: "bottom" }
      ];
      const xCandidates: SmartGuideCandidate[] = [
        { axis: "x", value: 0, start: 0, end: project.height, label: "canvas left" },
        { axis: "x", value: project.width / 2, start: 0, end: project.height, label: "canvas center" },
        { axis: "x", value: project.width, start: 0, end: project.height, label: "canvas right" }
      ];
      const yCandidates: SmartGuideCandidate[] = [
        { axis: "y", value: 0, start: 0, end: project.width, label: "canvas top" },
        { axis: "y", value: project.height / 2, start: 0, end: project.width, label: "canvas middle" },
        { axis: "y", value: project.height, start: 0, end: project.width, label: "canvas bottom" }
      ];

      project.layers
        .filter((item) => item.id !== layerId && item.visible && item.type !== "group")
        .forEach((item) => {
          const bounds = transformedLayerBounds(item);
          if (!bounds) return;
          xCandidates.push(
            { axis: "x", value: bounds.x, start: bounds.y, end: bounds.y + bounds.height, label: `${item.name} left` },
            { axis: "x", value: bounds.x + bounds.width / 2, start: bounds.y, end: bounds.y + bounds.height, label: `${item.name} center` },
            { axis: "x", value: bounds.x + bounds.width, start: bounds.y, end: bounds.y + bounds.height, label: `${item.name} right` }
          );
          yCandidates.push(
            { axis: "y", value: bounds.y, start: bounds.x, end: bounds.x + bounds.width, label: `${item.name} top` },
            { axis: "y", value: bounds.y + bounds.height / 2, start: bounds.x, end: bounds.x + bounds.width, label: `${item.name} middle` },
            { axis: "y", value: bounds.y + bounds.height, start: bounds.x, end: bounds.x + bounds.width, label: `${item.name} bottom` }
          );
        });

      const threshold = Math.max(3, 8 / Math.max(view.zoom, 0.2));
      const closestX = xTargets
        .flatMap((target) => xCandidates.map((candidate) => ({ target, candidate, distance: Math.abs(candidate.value - target.value), delta: candidate.value - target.value })))
        .filter((match) => match.distance <= threshold)
        .sort((a, b) => a.distance - b.distance)[0];
      const closestY = yTargets
        .flatMap((target) => yCandidates.map((candidate) => ({ target, candidate, distance: Math.abs(candidate.value - target.value), delta: candidate.value - target.value })))
        .filter((match) => match.distance <= threshold)
        .sort((a, b) => a.distance - b.distance)[0];

      const nextTransform = { ...transformPatch };
      const guides: SmartGuideLine[] = [];
      if (closestX) {
        if (snap) nextTransform.offsetX = (nextTransform.offsetX ?? layer.offsetX) + closestX.delta;
        guides.push({
          ...closestX.candidate,
          from: Math.min(closestX.candidate.start, proposedBounds.y) - 48,
          to: Math.max(closestX.candidate.end, proposedBounds.y + proposedBounds.height) + 48,
          label: closestX.candidate.label
        });
      }
      if (closestY) {
        if (snap) nextTransform.offsetY = (nextTransform.offsetY ?? layer.offsetY) + closestY.delta;
        guides.push({
          ...closestY.candidate,
          from: Math.min(closestY.candidate.start, proposedBounds.x) - 48,
          to: Math.max(closestY.candidate.end, proposedBounds.x + proposedBounds.width) + 48,
          label: closestY.candidate.label
        });
      }
      drawSmartGuides(guides);
      return nextTransform;
    },
    [drawSmartGuides, project, transformedLayerBounds, view.zoom]
  );

  const layerLocalPoint = useCallback(
    (layer: Layer, point: CanvasPoint) => {
      if (!project) return point;
      const centerX = project.width / 2;
      const centerY = project.height / 2;
      const angle = (-layer.rotation * Math.PI) / 180;
      const translatedX = point.x - centerX - layer.offsetX;
      const translatedY = point.y - centerY - layer.offsetY;
      const rotatedX = translatedX * Math.cos(angle) - translatedY * Math.sin(angle);
      const rotatedY = translatedX * Math.sin(angle) + translatedY * Math.cos(angle);
      return {
        ...point,
        x: centerX + rotatedX / Math.max(0.001, layer.scaleX),
        y: centerY + rotatedY / Math.max(0.001, layer.scaleY)
      };
    },
    [project]
  );

  const layerContainsPoint = useCallback(
    (layer: Layer, point: CanvasPoint) => {
      if (!project || !layer.visible || layer.locked || layer.type === "group") return false;
      const local = layerLocalPoint(layer, point);
      const bounds = layerBounds(layer);
      if (!bounds) return false;
      const insideBounds =
        local.x >= bounds.x &&
        local.y >= bounds.y &&
        local.x <= bounds.x + bounds.width &&
        local.y <= bounds.y + bounds.height;
      if (!insideBounds) return false;

      const canvas = canvasRefs.current[layer.id];
      const ctx = getContext(canvas);
      if (!ctx) return true;
      try {
        const alpha = ctx.getImageData(Math.round(local.x), Math.round(local.y), 1, 1).data[3];
        return alpha > 6;
      } catch {
        return true;
      }
    },
    [layerBounds, layerLocalPoint, project]
  );

  const pickLayerAtPoint = useCallback(
    (point: CanvasPoint) => {
      if (!project) return null;
      return [...project.layers].reverse().find((layer) => layerContainsPoint(layer, point)) ?? null;
    },
    [layerContainsPoint, project]
  );

  const textLayerContainsPoint = useCallback(
    (layer: Layer, point: CanvasPoint) => {
      if (!layer.text || !layer.visible || layer.locked) return false;
      const local = layerLocalPoint(layer, point);
      const padding = Math.max(8, layer.text.size * 0.15);
      return (
        local.x >= layer.text.x - padding &&
        local.y >= layer.text.y - padding &&
        local.x <= layer.text.x + layer.text.width + padding &&
        local.y <= layer.text.y + layer.text.height + padding
      );
    },
    [layerLocalPoint]
  );

  const pickTextLayerAtPoint = useCallback(
    (point: CanvasPoint) => {
      if (!project) return null;
      if (selectedLayer?.text && textLayerContainsPoint(selectedLayer, point)) return selectedLayer;
      return [...project.layers].reverse().find((layer) => textLayerContainsPoint(layer, point)) ?? null;
    },
    [project, selectedLayer, textLayerContainsPoint]
  );

  const isPaintableRasterLayer = useCallback((layer: Layer | undefined) => {
    if (!layer || layer.locked || layer.type !== "raster") return false;
    return layer.offsetX === 0 && layer.offsetY === 0 && layer.rotation === 0 && layer.scaleX === 1 && layer.scaleY === 1;
  }, []);

  const resolvePaintLayer = useCallback(() => {
    if (!project) return null;
    if (isPaintableRasterLayer(selectedLayer)) return selectedLayer;
    const selectedIndex = selectedLayer ? project.layers.findIndex((layer) => layer.id === selectedLayer.id) : -1;
    const fallback = [...project.layers]
      .reverse()
      .find((layer) => isPaintableRasterLayer(layer) && (selectedIndex < 0 || project.layers.findIndex((item) => item.id === layer.id) > selectedIndex));
    if (fallback) {
      store.selectLayer(fallback.id);
      return fallback;
    }
    return null;
  }, [isPaintableRasterLayer, project, selectedLayer, store]);

  const isErasableLayer = useCallback((layer: Layer | undefined) => {
    return Boolean(layer && layer.visible && !layer.locked && layer.type !== "group" && canvasRefs.current[layer.id]);
  }, []);

  const layerHasPixelAtPoint = useCallback(
    (layer: Layer, point: CanvasPoint) => {
      const canvas = canvasRefs.current[layer.id];
      const ctx = getContext(canvas);
      if (!canvas || !ctx) return false;
      const local = layerLocalPoint(layer, point);
      if (local.x < 0 || local.y < 0 || local.x >= canvas.width || local.y >= canvas.height) return false;
      try {
        return ctx.getImageData(Math.round(local.x), Math.round(local.y), 1, 1).data[3] > 6;
      } catch {
        return false;
      }
    },
    [layerLocalPoint]
  );

  const resolveEraserLayer = useCallback(
    (point: CanvasPoint) => {
      if (!project) return null;
      if (selectedLayer && isErasableLayer(selectedLayer) && layerHasPixelAtPoint(selectedLayer, point)) return selectedLayer;
      const hitLayer = [...project.layers].reverse().find((layer) => isErasableLayer(layer) && layerHasPixelAtPoint(layer, point));
      if (hitLayer) {
        if (hitLayer.id !== selectedLayerId) store.selectLayer(hitLayer.id);
        return hitLayer;
      }
      return selectedLayer && isErasableLayer(selectedLayer) ? selectedLayer : null;
    },
    [isErasableLayer, layerHasPixelAtPoint, project, selectedLayer, selectedLayerId, store]
  );

  const pointForStrokeSession = useCallback(
    (session: StrokeSession, point: CanvasPoint) => {
      if (!session.usesLayerLocalPoints || !project) return point;
      const layer = project.layers.find((item) => item.id === session.layerId);
      return layer ? layerLocalPoint(layer, point) : point;
    },
    [layerLocalPoint, project]
  );

  const completePenDraft = useCallback(
    (points = penDraft, closed = false) => {
      if (!project || points.length < 2) {
        setPenDraft([]);
        clearPreview();
        return;
      }

      const boundsPoints = points.flatMap((item) => [
        { x: item.x, y: item.y },
        item.inX !== undefined && item.inY !== undefined ? { x: item.inX, y: item.inY } : null,
        item.outX !== undefined && item.outY !== undefined ? { x: item.outX, y: item.outY } : null
      ]).filter((item): item is { x: number; y: number } => Boolean(item));
      const xs = boundsPoints.map((item) => item.x);
      const ys = boundsPoints.map((item) => item.y);
      const shape: ShapeObject = {
        kind: "freeform",
        x: Math.min(...xs),
        y: Math.min(...ys),
        width: Math.max(1, Math.max(...xs) - Math.min(...xs)),
        height: Math.max(1, Math.max(...ys) - Math.min(...ys)),
        fill: closed ? foregroundColor : "transparent",
        stroke: foregroundColor,
        strokeWidth: Math.max(1, activeBrush.settings.size * 0.18),
        cornerRadius: 0,
        opacity: colorOpacity,
        rotation: 0,
        points: points.map(({ x, y, inX, inY, outX, outY }) => ({ x, y, inX, inY, outX, outY })),
        closed
      };
      const temp = document.createElement("canvas");
      temp.width = project.width;
      temp.height = project.height;
      const ctx = temp.getContext("2d");
      if (ctx) drawShapeObject(ctx, shape);
      store.addShapeLayer(temp.toDataURL("image/png"), shape);
      setPenDraft([]);
      clearPreview();
    },
    [activeBrush.settings.size, clearPreview, colorOpacity, foregroundColor, penDraft, project, store]
  );

  useEffect(() => {
    if (activeTool !== "pen") {
      if (penDraft.length) {
        setPenDraft([]);
        clearPreview();
      }
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Enter") {
        event.preventDefault();
        completePenDraft();
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setPenDraft([]);
        clearPreview();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTool, clearPreview, completePenDraft, penDraft.length]);

  const pointFromPointer = useCallback(
    (event: PointerSample, time = performance.now()): CanvasPoint | null => {
      if (!project || !artboardRef.current) return null;
      const rect = artboardRef.current.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * project.width;
      const y = ((event.clientY - rect.top) / rect.height) * project.height;
      const pointX = view.flipped ? project.width - x : x;
      return {
        x: clamp(pointX, -project.width, project.width * 2),
        y: clamp(y, -project.height, project.height * 2),
        pressure: pressureFor(event),
        tiltX: event.tiltX,
        tiltY: event.tiltY,
        time
      };
    },
    [project, view.flipped]
  );

  const pointFromEvent = useCallback(
    (event: React.PointerEvent): CanvasPoint | null => pointFromPointer(event),
    [pointFromPointer]
  );

  const pointsFromEvent = useCallback(
    (event: React.PointerEvent): CanvasPoint[] => {
      const nativeEvent = event.nativeEvent;
      const coalesced = typeof nativeEvent.getCoalescedEvents === "function" ? nativeEvent.getCoalescedEvents() : [];
      const samples: PointerSample[] = coalesced.length > 0 ? coalesced : [event];
      const now = performance.now();
      return samples
        .map((sample, index) => pointFromPointer(sample, now + index * 0.01))
        .filter((point): point is CanvasPoint => Boolean(point));
    },
    [pointFromPointer]
  );

  const updateCoordinates = (point: CanvasPoint, immediate = false) => {
    const now = performance.now();
    if (!immediate && now - coordinateUpdateRef.current < 48) return;
    coordinateUpdateRef.current = now;
    store.setView({ coordinates: { x: Math.round(point.x), y: Math.round(point.y) } });
  };

  const flushStroke = useCallback(() => {
    const session = strokeRef.current;
    if (!session) return;
    session.raf = null;
    const canvas = canvasRefs.current[session.layerId];
    const ctx = getContext(canvas);
    if (!ctx) return;

    for (let index = Math.max(1, session.lastIndex); index < session.points.length; index += 1) {
      const previous = session.points[index - 1];
      const current = session.points[index];
      if (session.tool === "smudge") {
        smudgeSegment(ctx, previous, current, activeBrush.settings);
      } else {
        drawBrushSegment(
          ctx,
          previous,
          current,
          activeBrush,
          foregroundColor,
          colorOpacity,
          session.tool === "eraser" ? "erase" : session.tool === "pencil" ? "pencil" : "paint",
          settings.stylusPressure
        );
      }
    }
    session.lastIndex = Math.max(1, session.points.length - 1);
  }, [activeBrush, colorOpacity, foregroundColor, settings.stylusPressure]);

  const scheduleStrokeFlush = () => {
    const session = strokeRef.current;
    if (!session || session.raf !== null) return;
    session.raf = requestAnimationFrame(flushStroke);
  };

  const saveLayerCanvas = useCallback(
    (layerId: string, label: string) => {
      const canvas = canvasRefs.current[layerId];
      if (!canvas) return;
      store.updateLayerData(layerId, canvas.toDataURL("image/png"), createThumbnail(canvas), label);
    },
    [store]
  );

  const saveLayerMaskCanvas = useCallback(
    (layerId: string) => {
      const maskCanvas = maskCanvasRefs.current[layerId];
      const visibleCanvas = canvasRefs.current[layerId];
      const layer = project?.layers.find((item) => item.id === layerId);
      if (!maskCanvas || !layer || !project) return;
      store.updateLayerMaskData(layerId, maskCanvas.toDataURL("image/png"), createThumbnail(maskCanvas), "Layer mask painted");
      if (visibleCanvas) void renderLayerToCanvas(visibleCanvas, project, layer, { maskCanvas });
    },
    [project, store]
  );

  const applyGradient = useCallback(
    (start: CanvasPoint, end: CanvasPoint) => {
      if (!project) return;
      const maskLayer = activeMaskLayerId ? project.layers.find((layer) => layer.id === activeMaskLayerId) : null;
      if (maskLayer?.mask) {
        const maskCanvas = maskCanvasRefs.current[maskLayer.id];
        const ctx = getContext(maskCanvas);
        if (!maskCanvas || !ctx) return;
        const localStart = layerLocalPoint(maskLayer, start);
        const localEnd = layerLocalPoint(maskLayer, end);
        drawGradientFill(ctx, localStart, localEnd, gradientMode, colorToMaskGray(foregroundColor), colorToMaskGray(backgroundColor), 1);
        saveLayerMaskCanvas(maskLayer.id);
        store.selectLayer(maskLayer.id);
        return;
      }

      const targetLayer = isPaintableRasterLayer(selectedLayer) ? selectedLayer : null;
      const targetCanvas = targetLayer ? canvasRefs.current[targetLayer.id] : document.createElement("canvas");
      if (!targetCanvas) return;
      if (!targetLayer) {
        targetCanvas.width = project.width;
        targetCanvas.height = project.height;
      }
      const ctx = targetCanvas.getContext("2d");
      if (!ctx) return;
      if (targetLayer) {
        drawGradientFill(ctx, start, end, gradientMode, foregroundColor, backgroundColor, colorOpacity);
        saveLayerCanvas(targetLayer.id, "Gradient");
        return;
      }

      drawGradientFill(ctx, start, end, gradientMode, foregroundColor, backgroundColor, colorOpacity);
      const layerId = store.addLayer("raster", "Gradient Layer");
      if (layerId) store.updateLayerData(layerId, targetCanvas.toDataURL("image/png"), createThumbnail(targetCanvas), "Gradient");
    },
    [activeMaskLayerId, backgroundColor, colorOpacity, foregroundColor, gradientMode, isPaintableRasterLayer, layerLocalPoint, project, saveLayerCanvas, saveLayerMaskCanvas, selectedLayer, store]
  );

  const paintImmediateSegment = useCallback(
    (session: StrokeSession, point: CanvasPoint) => {
      const canvas = session.paintTarget === "mask" ? maskCanvasRefs.current[session.layerId] : canvasRefs.current[session.layerId];
      const ctx = getContext(canvas);
      const previous = session.lastPaintedPoint ?? session.points[session.points.length - 1];
      if (!ctx || !previous) return;
      if (session.tool === "smudge") {
        smudgeSegment(ctx, previous, point, activeBrush.settings);
      } else {
        const maskColor = session.paintTarget === "mask"
          ? session.tool === "eraser"
            ? "#ffffff"
            : colorToMaskGray(foregroundColor)
          : foregroundColor;
        drawBrushSegment(
          ctx,
          previous,
          point,
          activeBrush,
          maskColor,
          colorOpacity,
          session.paintTarget === "mask" ? session.tool === "pencil" ? "pencil" : "paint" : session.tool === "eraser" ? "erase" : session.tool === "pencil" ? "pencil" : "paint",
          settings.stylusPressure
        );
      }
      session.lastPaintedPoint = point;
    },
    [activeBrush, colorOpacity, foregroundColor, settings.stylusPressure]
  );

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!project) return;
    const clickedInsideArtboard = artboardRef.current?.contains(event.target as Node | null) ?? false;
    if (!clickedInsideArtboard && !spaceDownRef.current && activeTool !== "hand" && activeTool !== "zoom") {
      if (textDraft) commitTextDraft(textDraft);
      store.clearLayerSelection();
      clearPreview();
      strokeRef.current = null;
      return;
    }
    const point = pointFromEvent(event);
    if (!point) return;
    updateCoordinates(point, true);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Some automation and compatibility mouse paths do not expose a capturable pointer id.
    }

    if (activeTool === "import") {
      window.dispatchEvent(new Event("canvasflow:open-import"));
      return;
    }

    if (spaceDownRef.current || activeTool === "hand") {
      strokeRef.current = { tool: "hand", layerId: "", points: [point], lastIndex: 0, raf: null, startPoint: { ...point, x: event.clientX, y: event.clientY } };
      return;
    }

    if (activeTool === "zoom") {
      store.zoomBy(event.altKey ? -0.15 : 0.15);
      return;
    }

    if (activeTool === "fill") {
      if (!selectedLayerId || !isPaintableRasterLayer(selectedLayer)) {
        store.addToast({ type: "warning", title: "Choose a raster layer", body: "Fill works on raster paint layers, not placed image or text layers." });
        return;
      }
      const canvas = canvasRefs.current[selectedLayerId];
      const ctx = getContext(canvas);
      if (ctx && selectedLayer && !selectedLayer.locked && floodFill(ctx, point.x, point.y, foregroundColor, colorOpacity)) {
        saveLayerCanvas(selectedLayerId, "Fill bucket");
      }
      return;
    }

    if (activeTool === "gradient") {
      strokeRef.current = { tool: "gradient", layerId: selectedLayerId || activeMaskLayerId || "", points: [point], lastIndex: 0, raf: null, startPoint: point };
      return;
    }

    if (activeTool === "eyedropper") {
      const composite = document.createElement("canvas");
      void renderProjectToCanvas(composite, project, !project.transparent).then(() => {
        const ctx = composite.getContext("2d");
        if (!ctx) return;
        const pixel = ctx.getImageData(Math.floor(point.x), Math.floor(point.y), 1, 1).data;
        const color = `#${[pixel[0], pixel[1], pixel[2]].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
        store.setForegroundColor(color);
        store.addToast({ type: "success", title: "Color sampled", body: color.toUpperCase() });
      });
      return;
    }

    if (activeTool === "text") {
      event.preventDefault();
      if (textDraft) commitTextDraft(textDraft);
      const picked = pickTextLayerAtPoint(point) ?? pickLayerAtPoint(point);
      if (picked?.text) {
        store.selectLayer(picked.id);
        setTextDraft({
          layerId: picked.id,
          baseText: picked.text,
          x: picked.text.x,
          y: picked.text.y,
          width: picked.text.width,
          height: picked.text.height,
          content: picked.text.content,
          mode: picked.text.mode ?? "paragraph"
        });
        return;
      }
      strokeRef.current = { tool: "text", layerId: "", points: [point], lastIndex: 0, raf: null, startPoint: point };
      return;
    }

    if (activeTool === "pen") {
      event.preventDefault();
      const closeThreshold = Math.max(8, 14 / Math.max(view.zoom, 0.2));
      if (penDraft.length >= 3 && pointDistance(point, penDraft[0]) <= closeThreshold) {
        completePenDraft(penDraft, true);
        return;
      }
      if (event.detail >= 2 && penDraft.length > 1) {
        completePenDraft(penDraft);
        return;
      }
      const nextDraft = [...penDraft, { x: point.x, y: point.y }];
      setPenDraft(nextDraft);
      strokeRef.current = {
        tool: "pen",
        layerId: "",
        points: [point],
        lastIndex: 0,
        raf: null,
        startPoint: point,
        penAnchorIndex: nextDraft.length - 1
      };
      const previewCtx = getContext(previewRef.current);
      if (previewCtx) drawPenPathPreview(previewCtx, nextDraft, null, foregroundColor, view.zoom);
      return;
    }

    if (activeTool === "shape" || activeTool === "line" || activeTool === "select" || activeTool === "crop") {
      strokeRef.current = { tool: activeTool, layerId: selectedLayerId || "", points: [point], lastIndex: 0, raf: null, startPoint: point };
      return;
    }

    if (activeTool === "move" || activeTool === "transform") {
      const handleTarget = (event.target as HTMLElement | null)?.closest("[data-transform-handle]") as HTMLElement | null;
      const pickedLayer = handleTarget ? selectedLayer ?? null : pickLayerAtPoint(point);
      const targetLayer = pickedLayer ?? selectedLayer;
      const targetLayerId = targetLayer?.id ?? selectedLayerId;
      if (targetLayer && targetLayer.id !== selectedLayerId) store.selectLayer(targetLayer.id);
      const canvas = targetLayerId ? canvasRefs.current[targetLayerId] : null;
      const ctx = getContext(canvas);
      if (!canvas || !ctx || !targetLayerId || !targetLayer || targetLayer.locked) return;
      const bounds = layerBounds(targetLayer) ?? { x: 0, y: 0, width: project.width, height: project.height };
      strokeRef.current = {
        tool: activeTool,
        layerId: targetLayerId,
        points: [point],
        lastIndex: 0,
        raf: null,
        startPoint: point,
        startBounds: bounds,
        transformHandle: activeTool === "transform" ? ((handleTarget?.dataset.transformHandle as TransformHandle | undefined) ?? "move") : "move",
        imageData: ctx.getImageData(0, 0, canvas.width, canvas.height),
        startTransform: {
          offsetX: targetLayer.offsetX,
          offsetY: targetLayer.offsetY,
          scaleX: targetLayer.scaleX,
          scaleY: targetLayer.scaleY,
          rotation: targetLayer.rotation
        }
      };
      return;
    }

    if (activeMaskLayerId && (activeTool === "brush" || activeTool === "pencil" || activeTool === "eraser")) {
      const maskLayer = project.layers.find((layer) => layer.id === activeMaskLayerId);
      if (maskLayer?.mask) {
        const maskCanvas = maskCanvasRefs.current[maskLayer.id];
        const maskCtx = getContext(maskCanvas);
        const localPoint = layerLocalPoint(maskLayer, point);
        store.selectLayer(maskLayer.id);
        strokeRef.current = {
          tool: activeTool,
          layerId: maskLayer.id,
          points: [localPoint],
          lastIndex: 0,
          raf: null,
          lastPaintedPoint: localPoint,
          usesLayerLocalPoints: true,
          paintTarget: "mask"
        };
        if (maskCanvas && maskCtx) {
          const maskColor = activeTool === "eraser" ? "#ffffff" : colorToMaskGray(foregroundColor);
          drawBrushSegment(maskCtx, localPoint, { ...localPoint, x: localPoint.x + 0.1, y: localPoint.y + 0.1 }, activeBrush, maskColor, colorOpacity, activeTool === "pencil" ? "pencil" : "paint", settings.stylusPressure);
        }
        return;
      }
      store.setActiveMaskLayer(null);
    }

    if (activeTool === "eraser") {
      const eraseLayer = resolveEraserLayer(point);
      if (!eraseLayer) {
        store.addToast({ type: "warning", title: "Nothing to erase", body: "Choose a visible, unlocked layer or erase over visible pixels." });
        return;
      }
      const localPoint = layerLocalPoint(eraseLayer, point);
      const canvas = canvasRefs.current[eraseLayer.id];
      const ctx = getContext(canvas);
      store.selectLayer(eraseLayer.id);
      strokeRef.current = {
        tool: activeTool,
        layerId: eraseLayer.id,
        points: [localPoint],
        lastIndex: 0,
        raf: null,
        lastPaintedPoint: localPoint,
        usesLayerLocalPoints: true
      };
      if (canvas && ctx) {
        drawBrushSegment(ctx, localPoint, { ...localPoint, x: localPoint.x + 0.1, y: localPoint.y + 0.1 }, activeBrush, foregroundColor, colorOpacity, "erase", settings.stylusPressure);
      }
      return;
    }

    if (activeTool === "brush" || activeTool === "pencil" || activeTool === "smudge") {
      const paintLayer = resolvePaintLayer();
      const paintLayerId = paintLayer?.id ?? store.addLayer("raster", "Paint Layer");
      if (!paintLayerId) return;
      if (!paintLayer) {
        store.addToast({ type: "info", title: "Paint layer created", body: "Drawing will stay separate from placed image and text layers." });
      }
      const canvas = canvasRefs.current[paintLayerId];
      const ctx = getContext(canvas);
      strokeRef.current = { tool: activeTool, layerId: paintLayerId, points: [point], lastIndex: 0, raf: null, lastPaintedPoint: point };
      if (canvas && ctx) {
        drawBrushSegment(ctx, point, { ...point, x: point.x + 0.1, y: point.y + 0.1 }, activeBrush, foregroundColor, colorOpacity, activeTool === "pencil" ? "pencil" : "paint", settings.stylusPressure);
      }
    }
  };

  const openTextEditorForLayer = useCallback(
    (layer: Layer) => {
      if (!layer.text) return;
      if (textDraft) commitTextDraft(textDraft);
      store.setActiveTool("text");
      store.selectLayer(layer.id);
      setTextDraft({
        layerId: layer.id,
        baseText: layer.text,
        x: layer.text.x,
        y: layer.text.y,
        width: layer.text.width,
        height: layer.text.height,
        content: layer.text.content,
        mode: layer.text.mode ?? "paragraph"
      });
    },
    [commitTextDraft, store, textDraft]
  );

  const handleDoubleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!project) return;
    const point = pointFromPointer({
      clientX: event.clientX,
      clientY: event.clientY,
      pointerType: "mouse",
      pressure: 1,
      tiltX: 0,
      tiltY: 0
    });
    if (!point) return;
    const picked = pickTextLayerAtPoint(point) ?? pickLayerAtPoint(point);
    if (picked?.text) {
      event.preventDefault();
      openTextEditorForLayer(picked);
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!project) return;
    const sampledPoints = pointsFromEvent(event);
    const point = sampledPoints[sampledPoints.length - 1] ?? pointFromEvent(event);
    if (!point) return;
    updateCoordinates(point);

    const preview = previewRef.current;
    const previewCtx = getContext(preview);
    if (settings.brushCursor === "ring" && previewCtx && (activeTool === "brush" || activeTool === "pencil" || activeTool === "eraser" || activeTool === "smudge")) {
      previewCtx.clearRect(0, 0, preview!.width, preview!.height);
      previewCtx.save();
      previewCtx.strokeStyle = activeTool === "eraser" ? "#ef7b7b" : "#9fcdf3";
      previewCtx.lineWidth = 1.5 / Math.max(view.zoom, 0.2);
      previewCtx.beginPath();
      previewCtx.arc(point.x, point.y, Math.max(3, activeBrush.settings.size / 2), 0, Math.PI * 2);
      previewCtx.stroke();
      previewCtx.restore();
    }

    const session = strokeRef.current;

    if (session?.tool === "pen" && session.startPoint && session.penAnchorIndex !== undefined) {
      const dragDistance = distance(session.startPoint, point);
      if (dragDistance > 2) {
        session.penDragged = true;
        setPenDraft((current) => {
          if (!current[session.penAnchorIndex!]) return current;
          const next = [...current];
          const anchor = next[session.penAnchorIndex!];
          const dx = point.x - session.startPoint!.x;
          const dy = point.y - session.startPoint!.y;
          next[session.penAnchorIndex!] = {
            ...anchor,
            inX: anchor.x - dx,
            inY: anchor.y - dy,
            outX: anchor.x + dx,
            outY: anchor.y + dy
          };
          if (previewCtx) drawPenPathPreview(previewCtx, next, null, foregroundColor, view.zoom);
          return next;
        });
      }
      return;
    }

    if (activeTool === "pen" && penDraft.length > 0) {
      if (previewCtx) drawPenPathPreview(previewCtx, penDraft, point, foregroundColor, view.zoom);
      return;
    }

    if (!session) return;

    if (session.tool === "hand" && session.startPoint) {
      store.setView({
        panX: view.panX + (event.clientX - session.startPoint.x),
        panY: view.panY + (event.clientY - session.startPoint.y)
      });
      session.startPoint = { ...session.startPoint, x: event.clientX, y: event.clientY };
      return;
    }

    if (session.tool === "move" && session.startPoint && session.startTransform) {
      const canvas = canvasRefs.current[session.layerId];
      const dx = Math.round(point.x - session.startPoint.x);
      const dy = Math.round(point.y - session.startPoint.y);
      const currentTransform = applySmartGuides(session.layerId, {
        offsetX: session.startTransform.offsetX + dx,
        offsetY: session.startTransform.offsetY + dy
      });
      session.currentTransform = currentTransform;
      const transformStyle = layerTransformStyle({
        offsetX: currentTransform.offsetX ?? session.startTransform.offsetX,
        offsetY: currentTransform.offsetY ?? session.startTransform.offsetY,
        rotation: session.startTransform.rotation,
        scaleX: session.startTransform.scaleX,
        scaleY: session.startTransform.scaleY
      });
      if (canvas) {
        canvas.style.transform = transformStyle;
      }
      if (transformBoxRef.current) transformBoxRef.current.style.transform = transformStyle;
      return;
    }

    if (session.tool === "transform" && session.startPoint && session.startTransform) {
      const canvas = canvasRefs.current[session.layerId];
      const dx = point.x - session.startPoint.x;
      const dy = point.y - session.startPoint.y;
      const handle = session.transformHandle ?? "move";
      const currentTransform: NonNullable<StrokeSession["currentTransform"]> =
        handle === "move"
          ? applySmartGuides(session.layerId, {
              offsetX: session.startTransform.offsetX + Math.round(dx),
              offsetY: session.startTransform.offsetY + Math.round(dy)
            })
          : (() => {
              const affectsX = handle.includes("e") || handle.includes("w");
              const affectsY = handle.includes("n") || handle.includes("s");
              const bounds = session.startBounds ?? { x: 0, y: 0, width: project.width, height: project.height };
              const width = Math.max(1, bounds.width);
              const height = Math.max(1, bounds.height);
              const drag = rotateVector(dx, dy, -session.startTransform.rotation);
              const spanX = affectsX ? width * (handle.includes("w") ? -1 : 1) : 0;
              const spanY = affectsY ? height * (handle.includes("n") ? -1 : 1) : 0;
              let nextScaleX = affectsX ? session.startTransform.scaleX + drag.x / spanX : session.startTransform.scaleX;
              let nextScaleY = affectsY ? session.startTransform.scaleY + drag.y / spanY : session.startTransform.scaleY;

              if (event.shiftKey) {
                const factorX = affectsX ? nextScaleX / Math.max(0.001, session.startTransform.scaleX) : 1;
                const factorY = affectsY ? nextScaleY / Math.max(0.001, session.startTransform.scaleY) : 1;
                const xDelta = affectsX ? Math.abs(factorX - 1) : 0;
                const yDelta = affectsY ? Math.abs(factorY - 1) : 0;
                const uniformFactor = xDelta >= yDelta ? factorX : factorY;
                nextScaleX = session.startTransform.scaleX * uniformFactor;
                nextScaleY = session.startTransform.scaleY * uniformFactor;
              }

              nextScaleX = clamp(nextScaleX, 0.15, 5);
              nextScaleY = clamp(nextScaleY, 0.15, 5);

              const anchor = event.altKey || event.metaKey
                ? { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }
                : resizeAnchorForHandle(handle, bounds);
              const center = { x: project.width / 2, y: project.height / 2 };
              const anchorFromCenter = { x: anchor.x - center.x, y: anchor.y - center.y };
              const startScaledAnchor = rotateVector(
                anchorFromCenter.x * session.startTransform.scaleX,
                anchorFromCenter.y * session.startTransform.scaleY,
                session.startTransform.rotation
              );
              const nextScaledAnchor = rotateVector(
                anchorFromCenter.x * nextScaleX,
                anchorFromCenter.y * nextScaleY,
                session.startTransform.rotation
              );

              const resizedTransform = {
                offsetX: session.startTransform.offsetX + startScaledAnchor.x - nextScaledAnchor.x,
                offsetY: session.startTransform.offsetY + startScaledAnchor.y - nextScaledAnchor.y,
                scaleX: nextScaleX,
                scaleY: nextScaleY
              };
              return applySmartGuides(session.layerId, resizedTransform, false);
            })();
      session.currentTransform = currentTransform;
      const transformStyle = layerTransformStyle({
        offsetX: currentTransform.offsetX ?? session.startTransform.offsetX,
        offsetY: currentTransform.offsetY ?? session.startTransform.offsetY,
        rotation: session.startTransform.rotation,
        scaleX: currentTransform.scaleX ?? session.startTransform.scaleX,
        scaleY: currentTransform.scaleY ?? session.startTransform.scaleY
      });
      if (canvas) {
        canvas.style.transform = transformStyle;
      }
      if (transformBoxRef.current) transformBoxRef.current.style.transform = transformStyle;
      return;
    }

    if (session.tool === "gradient" && session.startPoint && previewCtx) {
      previewCtx.clearRect(0, 0, preview!.width, preview!.height);
      previewCtx.save();
      previewCtx.strokeStyle = "#315f83";
      previewCtx.lineWidth = 2 / Math.max(view.zoom, 0.2);
      previewCtx.setLineDash([8, 6]);
      previewCtx.beginPath();
      previewCtx.moveTo(session.startPoint.x, session.startPoint.y);
      previewCtx.lineTo(point.x, point.y);
      previewCtx.stroke();
      previewCtx.fillStyle = foregroundColor;
      previewCtx.beginPath();
      previewCtx.arc(session.startPoint.x, session.startPoint.y, 5 / Math.max(view.zoom, 0.2), 0, Math.PI * 2);
      previewCtx.fill();
      previewCtx.fillStyle = backgroundColor;
      previewCtx.beginPath();
      previewCtx.arc(point.x, point.y, 5 / Math.max(view.zoom, 0.2), 0, Math.PI * 2);
      previewCtx.fill();
      previewCtx.restore();
      return;
    }

    if (session.tool === "text" && session.startPoint && previewCtx) {
      const rect = normalizeRect(session.startPoint.x, session.startPoint.y, point.x, point.y);
      previewCtx.clearRect(0, 0, preview!.width, preview!.height);
      if (rect.width > 6 || rect.height > 6) {
        previewCtx.save();
        previewCtx.fillStyle = "rgba(184, 220, 255, 0.14)";
        previewCtx.strokeStyle = "#9fcdf3";
        previewCtx.setLineDash([7, 5]);
        previewCtx.lineWidth = 2 / Math.max(view.zoom, 0.2);
        previewCtx.fillRect(rect.x, rect.y, rect.width, rect.height);
        previewCtx.strokeRect(rect.x, rect.y, rect.width, rect.height);
        previewCtx.restore();
      }
      return;
    }

    if ((session.tool === "shape" || session.tool === "line" || session.tool === "select" || session.tool === "crop") && session.startPoint && previewCtx) {
      const rect = normalizeRect(session.startPoint.x, session.startPoint.y, point.x, point.y);
      if (session.tool === "select" || session.tool === "crop") {
        previewCtx.clearRect(0, 0, preview!.width, preview!.height);
        previewCtx.save();
        previewCtx.fillStyle = session.tool === "crop" ? "rgba(184, 220, 255, 0.16)" : "rgba(184, 220, 255, 0.22)";
        previewCtx.strokeStyle = "#9fcdf3";
        previewCtx.setLineDash([8, 6]);
        previewCtx.lineWidth = 2 / Math.max(view.zoom, 0.2);
        previewCtx.fillRect(rect.x, rect.y, rect.width, rect.height);
        previewCtx.strokeRect(rect.x, rect.y, rect.width, rect.height);
        previewCtx.restore();
      } else {
        const constrained = event.shiftKey ? Math.max(rect.width, rect.height) : null;
        const shape: ShapeObject = {
          kind: session.tool === "line" ? "line" : shapeKind,
          x: rect.x,
          y: rect.y,
          width: constrained ?? rect.width,
          height: constrained ?? rect.height,
          fill: session.tool === "line" ? "transparent" : foregroundColor,
          stroke: foregroundColor,
          strokeWidth: Math.max(1, activeBrush.settings.size * 0.18),
          cornerRadius: 18,
          opacity: colorOpacity,
          rotation: 0
        };
        drawPreviewShape(previewCtx, shape, event.shiftKey ? "Constrained" : undefined);
      }
      return;
    }

    if (session.tool === "brush" || session.tool === "pencil" || session.tool === "eraser" || session.tool === "smudge") {
      sampledPoints.forEach((sampledPoint) => {
        const strokePoint = pointForStrokeSession(session, sampledPoint);
        session.points.push(strokePoint);
        paintImmediateSegment(session, strokePoint);
      });
    }
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const session = strokeRef.current;
    if (!session || !project) {
      clearPreview();
      return;
    }
    const point = pointFromEvent(event);
    if (session.tool === "pen") {
      strokeRef.current = null;
      return;
    }
    if (session.raf !== null) {
      cancelAnimationFrame(session.raf);
      session.raf = null;
      flushStroke();
    }
    if (point && (session.tool === "brush" || session.tool === "pencil" || session.tool === "eraser" || session.tool === "smudge")) {
      paintImmediateSegment(session, pointForStrokeSession(session, point));
    }

    if (session.paintTarget === "mask" && session.layerId) {
      saveLayerMaskCanvas(session.layerId);
    } else if ((session.tool === "brush" || session.tool === "pencil" || session.tool === "eraser" || session.tool === "smudge") && session.layerId) {
      saveLayerCanvas(session.layerId, session.tool === "eraser" ? "Erase" : session.tool === "smudge" ? "Smudge" : "Brush stroke");
    }

    if ((session.tool === "move" || session.tool === "transform") && session.layerId) {
      if (session.currentTransform) {
        store.updateLayer(session.layerId, session.currentTransform, session.tool === "move" ? "Layer moved" : "Transform");
      }
    }

    if (point && session.startPoint && session.tool === "gradient") {
      applyGradient(session.startPoint, point);
    }

    if (point && session.startPoint && session.tool === "text") {
      const rect = normalizeRect(session.startPoint.x, session.startPoint.y, point.x, point.y);
      const dragged = rect.width > 12 || rect.height > 12;
      const mode = dragged || textMode === "paragraph" ? "paragraph" : "point";
      const safeX = clamp(dragged ? rect.x : session.startPoint.x, 0, Math.max(0, project.width - 180));
      const safeY = clamp(dragged ? rect.y : session.startPoint.y, 0, Math.max(0, project.height - 80));
      setTextDraft({
        x: safeX,
        y: safeY,
        width: mode === "paragraph" ? clamp(dragged ? rect.width : 420, 160, project.width - safeX) : 360,
        height: mode === "paragraph" ? clamp(dragged ? rect.height : 132, 70, project.height - safeY) : 88,
        content: "",
        mode
      });
    }

    if (point && session.startPoint && (session.tool === "shape" || session.tool === "line")) {
      const rect = normalizeRect(session.startPoint.x, session.startPoint.y, point.x, point.y);
      if (rect.width > 3 || rect.height > 3) {
        const temp = document.createElement("canvas");
        temp.width = project.width;
        temp.height = project.height;
        const ctx = temp.getContext("2d");
        const constrained = event.shiftKey ? Math.max(rect.width, rect.height) : null;
        const shape: ShapeObject = {
          kind: session.tool === "line" ? "line" : shapeKind,
          x: rect.x,
          y: rect.y,
          width: constrained ?? rect.width,
          height: constrained ?? rect.height,
          fill: session.tool === "line" ? "transparent" : foregroundColor,
          stroke: foregroundColor,
          strokeWidth: Math.max(1, activeBrush.settings.size * 0.18),
          cornerRadius: 18,
          opacity: colorOpacity,
          rotation: 0
        };
        if (ctx) drawShapeObject(ctx, shape);
        const konvaKinds = new Set(["rectangle", "rounded-rectangle", "circle", "ellipse"]);
        const dataUrl = konvaKinds.has(shape.kind) ? renderShapeWithKonva(shape, project.width, project.height) ?? temp.toDataURL("image/png") : temp.toDataURL("image/png");
        store.addShapeLayer(dataUrl, shape);
      }
    }

    if (point && session.startPoint && (session.tool === "select" || session.tool === "crop")) {
      const rect = normalizeRect(session.startPoint.x, session.startPoint.y, point.x, point.y);
      store.setSelection({ ...rect, kind: "rectangle" });
    }

    strokeRef.current = null;
    clearPreview();
  };

  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (!project) return;
    event.preventDefault();
    if (event.ctrlKey || event.metaKey || activeTool === "zoom") {
      store.zoomBy(event.deltaY > 0 ? -0.08 : 0.08);
    } else {
      store.setView({ panX: view.panX - event.deltaX, panY: view.panY - event.deltaY });
    }
  };

  if (!project) return null;

  const transform = `translate(${view.panX}px, ${view.panY}px) scale(${view.zoom * (view.flipped ? -1 : 1)}, ${view.zoom}) rotate(${view.rotation}deg)`;
  const backgroundGrid = view.showGrid
    ? {
        backgroundImage:
          "linear-gradient(rgba(184, 220, 255, .34) 1px, transparent 1px), linear-gradient(90deg, rgba(184, 220, 255, .34) 1px, transparent 1px)",
        backgroundSize: "48px 48px"
      }
    : undefined;

  return (
    <div
      className="canvas-stage"
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onDoubleClick={handleDoubleClick}
      onWheel={handleWheel}
      style={{ cursor }}
      aria-label="Canvas workspace"
      role="application"
    >
      {activeTool === "shape" && (
        <div
          className="shape-quickbar"
          aria-label="Shape choices"
          onPointerDown={(event) => event.stopPropagation()}
          onPointerMove={(event) => event.stopPropagation()}
          onPointerUp={(event) => event.stopPropagation()}
        >
          {shapeChoices.map((choice) => (
            <button
              key={choice.kind}
              className={shapeKind === choice.kind ? "active" : ""}
              onClick={() => store.setShapeKind(choice.kind)}
              type="button"
            >
              {choice.label}
            </button>
          ))}
        </div>
      )}
      {activeTool === "text" && (
        <div
          className="shape-quickbar text-quickbar"
          aria-label="Text mode"
          onPointerDown={(event) => event.stopPropagation()}
          onPointerMove={(event) => event.stopPropagation()}
          onPointerUp={(event) => event.stopPropagation()}
        >
          <button
            className={(selectedLayer?.text?.mode ?? textMode) === "point" ? "active" : ""}
            onClick={() => {
              store.setTextMode("point");
              applyTextPatch({}, { mode: "point" });
            }}
            type="button"
          >
            Normal
          </button>
          <button
            className={(selectedLayer?.text?.mode ?? textMode) === "paragraph" ? "active" : ""}
            onClick={() => {
              store.setTextMode("paragraph");
              applyTextPatch({}, { mode: "paragraph" });
            }}
            type="button"
          >
            Paragraph
          </button>
          <select
            value={selectedLayer?.text?.fontFamily ?? textFontFamily}
            onChange={(event) => applyTextPatch({ textFontFamily: event.target.value }, { fontFamily: event.target.value })}
            aria-label="Font family"
          >
            {fontChoices.map((font) => (
              <option key={font.value} value={font.value}>{font.label}</option>
            ))}
          </select>
          <input
            type="number"
            min={6}
            max={300}
            value={selectedLayer?.text?.size ?? textSize}
            onChange={(event) => applyTextPatch({ textSize: Number(event.target.value) }, { size: Number(event.target.value) })}
            aria-label="Font size"
          />
          <select
            value={selectedLayer?.text?.weight ?? textWeight}
            onChange={(event) => applyTextPatch({ textWeight: event.target.value }, { weight: event.target.value })}
            aria-label="Font weight"
          >
            {weightChoices.map((weight) => (
              <option key={weight.value} value={weight.value}>{weight.label}</option>
            ))}
          </select>
          <button
            className={(selectedLayer?.text?.fontStyle ?? textFontStyle) === "italic" ? "active" : ""}
            onClick={() => {
              const currentStyle = selectedLayer?.text?.fontStyle ?? textFontStyle;
              const fontStyle = currentStyle === "italic" ? "normal" : "italic";
              applyTextPatch({ textFontStyle: fontStyle }, { fontStyle });
            }}
            type="button"
            aria-label="Italic"
          >
            I
          </button>
          <button
            className={(selectedLayer?.text?.underline ?? textUnderline) ? "active" : ""}
            onClick={() => {
              const underline = !(selectedLayer?.text?.underline ?? textUnderline);
              applyTextPatch({ textUnderline: underline }, { underline });
            }}
            type="button"
            aria-label="Underline"
          >
            U
          </button>
          <input
            className="text-color-input"
            type="color"
            value={selectedLayer?.text?.color ?? foregroundColor}
            onChange={(event) => applyTextColor(event.target.value)}
            aria-label="Text color"
          />
          <input
            type="number"
            min={0.6}
            max={3}
            step={0.05}
            value={selectedLayer?.text?.lineHeight ?? textLineHeight}
            onChange={(event) => applyTextPatch({ textLineHeight: Number(event.target.value) }, { lineHeight: Number(event.target.value) })}
            aria-label="Line height"
          />
          <input
            type="number"
            min={-20}
            max={80}
            value={selectedLayer?.text?.letterSpacing ?? textLetterSpacing}
            onChange={(event) => applyTextPatch({ textLetterSpacing: Number(event.target.value) }, { letterSpacing: Number(event.target.value) })}
            aria-label="Letter spacing"
          />
          <select
            value={selectedLayer?.text?.align ?? textAlign}
            onChange={(event) => applyTextPatch({ textAlign: event.target.value as CanvasTextAlign }, { align: event.target.value as CanvasTextAlign })}
            aria-label="Text alignment"
          >
            {alignChoices.map((align) => (
              <option key={align.value} value={align.value}>{align.label}</option>
            ))}
          </select>
        </div>
      )}
      {activeTool === "gradient" && (
        <div
          className="shape-quickbar gradient-quickbar"
          aria-label="Gradient mode"
          onPointerDown={(event) => event.stopPropagation()}
          onPointerMove={(event) => event.stopPropagation()}
          onPointerUp={(event) => event.stopPropagation()}
        >
          <button className={gradientMode === "linear" ? "active" : ""} onClick={() => store.setGradientMode("linear")} type="button">
            Linear
          </button>
          <button className={gradientMode === "radial" ? "active" : ""} onClick={() => store.setGradientMode("radial")} type="button">
            Radial
          </button>
        </div>
      )}
      <div className="workspace-rulers" aria-hidden={!view.showRulers}>
        {view.showRulers && <><span className="ruler-horizontal" /><span className="ruler-vertical" /></>}
      </div>
      <div
        ref={artboardRef}
        className={`artboard${view.showGuides ? " show-guides" : ""}`}
        style={{
          width: project.width,
          height: project.height,
          transform,
          background: project.transparent ? "transparent" : project.background,
          ...backgroundGrid
        }}
      >
        {!project.transparent && <div className="artboard-background" style={{ background: project.background }} />}
        {project.layers.map((layer) => (
          <canvas
            key={layer.id}
            ref={(node) => {
              canvasRefs.current[layer.id] = node;
            }}
            className={`canvas-layer ${selectedLayerId === layer.id ? "selected-layer" : ""}`}
            width={project.width}
            height={project.height}
            style={{
              opacity: layer.visible && textDraft?.layerId !== layer.id ? layer.opacity : 0,
              mixBlendMode: layer.blendMode === "normal" ? "normal" : layer.blendMode,
              transform: layerTransformStyle(layer)
            }}
            aria-label={layer.name}
          />
        ))}
        {project.layers.map((layer) => (
          <canvas
            key={`${layer.id}-mask-buffer`}
            ref={(node) => {
              maskCanvasRefs.current[layer.id] = node;
            }}
            className="mask-buffer"
            width={project.width}
            height={project.height}
            aria-hidden="true"
          />
        ))}
        <canvas ref={previewRef} className="canvas-preview" width={project.width} height={project.height} aria-hidden="true" />
        {textDraft && (
          <div
            className="text-editor-layer"
            style={{
              left: textDraft.x,
              top: textDraft.y,
              width: textDraft.width,
              minHeight: textDraft.height
            }}
            onPointerDown={(event) => event.stopPropagation()}
            onPointerMove={(event) => event.stopPropagation()}
            onPointerUp={(event) => event.stopPropagation()}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) commitTextDraft();
            }}
          >
            <div className="text-editor-actions" onMouseDown={(event) => event.preventDefault()}>
              <button type="button" aria-label="Cancel text" onClick={cancelTextDraft}>
                <X size={15} />
              </button>
              <button type="button" aria-label="Apply text" onClick={() => commitTextDraft()}>
                <Check size={15} />
              </button>
            </div>
            <textarea
              ref={textDraftRef}
              value={textDraft.content}
              placeholder="Type"
              wrap={textDraft.mode === "point" ? "off" : "soft"}
              onChange={(event) => {
                const nextHeight = Math.max(96, event.currentTarget.scrollHeight);
                setTextDraft((current) => {
                  if (!current) return current;
                  const longestLine = event.target.value.split(/\r?\n/).reduce((longest, line) => Math.max(longest, line.length), 0);
                  return {
                    ...current,
                    content: event.target.value,
                    width: current.mode === "point" ? clamp(longestLine * ((current.baseText?.size ?? textSize) * 0.62) + 28, 180, 900) : current.width,
                    height: nextHeight
                  };
                });
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  cancelTextDraft();
                }
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                  event.preventDefault();
                  commitTextDraft();
                }
              }}
              style={{
                color: textDraft.baseText?.color ?? foregroundColor,
                fontFamily: textDraft.baseText?.fontFamily ?? textFontFamily,
                fontSize: `${textDraft.baseText?.size ?? textSize}px`,
                fontWeight: textDraft.baseText?.weight ?? textWeight,
                fontStyle: textDraft.baseText?.fontStyle ?? textFontStyle,
                lineHeight: textDraft.baseText?.lineHeight ?? textLineHeight,
                letterSpacing: `${textDraft.baseText?.letterSpacing ?? textLetterSpacing}px`,
                textDecoration: textDraft.baseText?.underline ?? textUnderline ? "underline" : "none",
                opacity: textDraft.baseText?.opacity ?? colorOpacity,
                textAlign: textDraft.baseText?.align ?? textAlign,
                whiteSpace: textDraft.mode === "point" ? "pre" : "pre-wrap",
                overflowWrap: textDraft.mode === "point" ? "normal" : "anywhere",
                wordBreak: textDraft.mode === "point" ? "normal" : "break-word"
              }}
            />
          </div>
        )}
        {selection && (
          <div
            className="selection-box"
            style={{
              left: selection.x,
              top: selection.y,
              width: selection.width,
              height: selection.height
            }}
          />
        )}
        {activeTool === "transform" && selectedLayer && selectedBounds && (
          <div
            ref={transformBoxRef}
            className="transform-box"
            data-transform-handle="move"
            style={{
              left: selectedBounds.x,
              top: selectedBounds.y,
              width: selectedBounds.width,
              height: selectedBounds.height,
              transform: layerTransformStyle(selectedLayer),
              transformOrigin: `${project.width / 2 - selectedBounds.x}px ${project.height / 2 - selectedBounds.y}px`
            }}
          >
            <span data-transform-handle="nw" />
            <span data-transform-handle="n" />
            <span data-transform-handle="ne" />
            <span data-transform-handle="e" />
            <span data-transform-handle="s" />
            <span data-transform-handle="sw" />
            <span data-transform-handle="w" />
            <span data-transform-handle="se" />
          </div>
        )}
      </div>
    </div>
  );
}
