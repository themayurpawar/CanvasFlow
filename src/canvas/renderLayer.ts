import type { CanvasProject, Layer, ShapeObject, TextObject } from "../types/app";
import { blendModeToComposite } from "../utils/blendModes";

const imageCache = new Map<string, Promise<HTMLImageElement>>();

export const loadCanvasImage = (src: string): Promise<HTMLImageElement> => {
  if (!imageCache.has(src)) {
    imageCache.set(
      src,
      new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error("Could not load image layer"));
        image.src = src;
      })
    );
  }
  return imageCache.get(src) as Promise<HTMLImageElement>;
};

const drawRoundedRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) => {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
};

const drawStar = (ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number) => {
  const points = starPoints(x, y, width, height);
  drawPolygon(ctx, points);
};

const starPoints = (x: number, y: number, width: number, height: number) => {
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  const outer = Math.min(width, height) / 2;
  const inner = outer * 0.45;
  const points: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 === 0 ? outer : inner;
    points.push({ x: centerX + Math.cos(angle) * radius, y: centerY + Math.sin(angle) * radius });
  }
  return points;
};

const regularPolygonPoints = (x: number, y: number, width: number, height: number, sides: number) => {
  const radius = Math.min(width, height) / 2;
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  return Array.from({ length: sides }, (_, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / sides;
    return { x: centerX + Math.cos(angle) * radius, y: centerY + Math.sin(angle) * radius };
  });
};

const drawPolygon = (ctx: CanvasRenderingContext2D, points: Array<{ x: number; y: number }>) => {
  if (!points.length) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let index = 1; index < points.length; index += 1) {
    ctx.lineTo(points[index].x, points[index].y);
  }
  ctx.closePath();
};

const drawRoundedPolygon = (ctx: CanvasRenderingContext2D, points: Array<{ x: number; y: number }>, radius: number) => {
  if (points.length < 3 || radius <= 0) {
    drawPolygon(ctx, points);
    return;
  }

  ctx.beginPath();
  for (let index = 0; index < points.length; index += 1) {
    const previous = points[(index - 1 + points.length) % points.length];
    const current = points[index];
    const next = points[(index + 1) % points.length];
    const previousLength = Math.hypot(previous.x - current.x, previous.y - current.y);
    const nextLength = Math.hypot(next.x - current.x, next.y - current.y);
    if (previousLength === 0 || nextLength === 0) continue;
    const corner = Math.min(radius, previousLength / 2, nextLength / 2);
    const start = {
      x: current.x + ((previous.x - current.x) / previousLength) * corner,
      y: current.y + ((previous.y - current.y) / previousLength) * corner
    };
    const end = {
      x: current.x + ((next.x - current.x) / nextLength) * corner,
      y: current.y + ((next.y - current.y) / nextLength) * corner
    };

    if (index === 0) ctx.moveTo(start.x, start.y);
    else ctx.lineTo(start.x, start.y);
    ctx.quadraticCurveTo(current.x, current.y, end.x, end.y);
  }
  ctx.closePath();
};

const drawFreeformSegment = (
  ctx: CanvasRenderingContext2D,
  previous: NonNullable<ShapeObject["points"]>[number],
  point: NonNullable<ShapeObject["points"]>[number]
) => {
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
    return;
  }
  ctx.lineTo(point.x, point.y);
};

const drawFreeform = (ctx: CanvasRenderingContext2D, points: NonNullable<ShapeObject["points"]>, closed = false) => {
  if (points.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let index = 1; index < points.length; index += 1) {
    drawFreeformSegment(ctx, points[index - 1], points[index]);
  }
  if (closed) {
    drawFreeformSegment(ctx, points[points.length - 1], points[0]);
    ctx.closePath();
  }
};

export const drawShapeObject = (ctx: CanvasRenderingContext2D, shape: ShapeObject) => {
  const x = shape.x;
  const y = shape.y;
  const width = shape.width;
  const height = shape.height;

  ctx.save();
  ctx.globalAlpha = shape.opacity;
  ctx.translate(x + width / 2, y + height / 2);
  ctx.rotate((shape.rotation * Math.PI) / 180);
  ctx.translate(-x - width / 2, -y - height / 2);
  ctx.fillStyle = shape.fill;
  ctx.strokeStyle = shape.stroke;
  ctx.lineWidth = shape.strokeWidth;
  ctx.lineJoin = "round";

  const cornerRadius = Math.max(0, shape.cornerRadius || 0);

  if (shape.kind === "circle") {
    const radius = Math.min(width, height) / 2;
    ctx.beginPath();
    ctx.arc(x + width / 2, y + height / 2, radius, 0, Math.PI * 2);
  } else if (shape.kind === "ellipse") {
    ctx.beginPath();
    ctx.ellipse(x + width / 2, y + height / 2, Math.abs(width / 2), Math.abs(height / 2), 0, 0, Math.PI * 2);
  } else if (shape.kind === "triangle") {
    drawRoundedPolygon(ctx, [
      { x: x + width / 2, y },
      { x: x + width, y: y + height },
      { x, y: y + height }
    ], cornerRadius);
  } else if (shape.kind === "polygon") {
    drawRoundedPolygon(ctx, regularPolygonPoints(x, y, width, height, 6), cornerRadius);
  } else if (shape.kind === "star") {
    drawRoundedPolygon(ctx, starPoints(x, y, width, height), cornerRadius);
  } else if (shape.kind === "freeform" && shape.points?.length) {
    drawFreeform(ctx, shape.points, shape.closed);
  } else if (shape.kind === "line" || shape.kind === "arrow") {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + width, y + height);
    if (shape.kind === "arrow") {
      const angle = Math.atan2(height, width);
      const size = Math.max(12, shape.strokeWidth * 4);
      ctx.moveTo(x + width, y + height);
      ctx.lineTo(x + width - Math.cos(angle - 0.45) * size, y + height - Math.sin(angle - 0.45) * size);
      ctx.moveTo(x + width, y + height);
      ctx.lineTo(x + width - Math.cos(angle + 0.45) * size, y + height - Math.sin(angle + 0.45) * size);
    }
  } else if (shape.kind === "rounded-rectangle" || (shape.kind === "rectangle" && cornerRadius > 0)) {
    drawRoundedRect(ctx, x, y, width, height, cornerRadius);
  } else {
    ctx.beginPath();
    ctx.rect(x, y, width, height);
  }

  if (shape.kind !== "line" && shape.kind !== "arrow" && (shape.kind !== "freeform" || shape.closed) && shape.fill !== "transparent") ctx.fill();
  if (shape.strokeWidth > 0 && shape.stroke !== "transparent") ctx.stroke();
  ctx.restore();
};

export const drawTextObject = (ctx: CanvasRenderingContext2D, text: TextObject) => {
  ctx.save();
  ctx.globalAlpha = text.opacity;
  ctx.fillStyle = text.color;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.font = `${text.fontStyle ?? "normal"} ${text.weight} ${text.size}px ${text.fontFamily}`;
  if (text.mode !== "point") {
    ctx.beginPath();
    ctx.rect(text.x, text.y, text.width, text.height);
    ctx.clip();
  }

  const letterSpacing = text.letterSpacing ?? 0;
  const measureLine = (value: string) =>
    ctx.measureText(value).width + Math.max(0, value.length - 1) * letterSpacing;
  const lineAnchorX = (lineText: string) => {
    if (text.align === "center") return text.x + (text.width - measureLine(lineText)) / 2;
    if (text.align === "right") return text.x + text.width - measureLine(lineText);
    return text.x;
  };
  const drawTextLine = (lineText: string, x: number, y: number) => {
    if (!letterSpacing) {
      ctx.fillText(lineText, x, y);
    } else {
      let cursor = x;
      for (const char of lineText) {
        ctx.fillText(char, cursor, y);
        cursor += ctx.measureText(char).width + letterSpacing;
      }
    }
    if (text.underline) {
      ctx.save();
      ctx.globalAlpha = text.opacity;
      ctx.strokeStyle = text.color;
      ctx.lineWidth = Math.max(1, text.size / 18);
      const underlineY = y + text.size * 1.04;
      ctx.beginPath();
      ctx.moveTo(x, underlineY);
      ctx.lineTo(x + measureLine(lineText), underlineY);
      ctx.stroke();
      ctx.restore();
    }
  };

  const lines: string[] = [];
  if (text.mode === "point") {
    lines.push(...text.content.split(/\r?\n/));
  } else {
    for (const paragraph of text.content.split(/\r?\n/)) {
      const words = paragraph.split(/\s+/).filter(Boolean);
      if (!words.length) {
        lines.push("");
        continue;
      }
      let line = "";
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (measureLine(test) > text.width && line) {
          lines.push(line);
          line = "";
        }
        if (measureLine(word) > text.width) {
          let fragment = "";
          for (const char of word) {
            const next = `${fragment}${char}`;
            if (measureLine(next) > text.width && fragment) {
              if (line) {
                lines.push(line);
                line = "";
              }
              lines.push(fragment);
              fragment = char;
            } else {
              fragment = next;
            }
          }
          line = fragment;
        } else {
          line = line ? `${line} ${word}` : word;
        }
      }
      if (line) lines.push(line);
    }
  }

  lines.forEach((lineText, index) => {
    drawTextLine(lineText, lineAnchorX(lineText), text.y + index * text.size * text.lineHeight);
  });
  ctx.restore();
};

interface RenderLayerOptions {
  ignoreLayerTransform?: boolean;
  skipMask?: boolean;
  maskCanvas?: HTMLCanvasElement | null;
}

const normaliseRenderOptions = (options?: boolean | RenderLayerOptions): RenderLayerOptions => {
  if (typeof options === "boolean") return { ignoreLayerTransform: options };
  return options ?? {};
};

const applyLayerTransform = (ctx: CanvasRenderingContext2D, project: CanvasProject, layer: Layer) => {
  ctx.translate(layer.offsetX + project.width / 2, layer.offsetY + project.height / 2);
  ctx.rotate((layer.rotation * Math.PI) / 180);
  ctx.scale(layer.scaleX, layer.scaleY);
  ctx.translate(-project.width / 2, -project.height / 2);
};

const applyInverseLayerTransform = (ctx: CanvasRenderingContext2D, project: CanvasProject, layer: Layer) => {
  ctx.translate(project.width / 2, project.height / 2);
  ctx.scale(1 / Math.max(0.001, layer.scaleX), 1 / Math.max(0.001, layer.scaleY));
  ctx.rotate((-layer.rotation * Math.PI) / 180);
  ctx.translate(-layer.offsetX - project.width / 2, -layer.offsetY - project.height / 2);
};

const drawLayerPixels = async (
  ctx: CanvasRenderingContext2D,
  project: CanvasProject,
  layer: Layer,
  ignoreLayerTransform = false
) => {
  if (!layer.visible || layer.type === "group") return;

  ctx.save();
  if (!ignoreLayerTransform) applyLayerTransform(ctx, project, layer);

  if (layer.text) {
    drawTextObject(ctx, layer.text);
  } else if (layer.shape) {
    drawShapeObject(ctx, layer.shape);
  } else if (layer.image && layer.dataUrl) {
    const image = await loadCanvasImage(layer.dataUrl);
    ctx.drawImage(image, layer.image.x, layer.image.y, layer.image.width, layer.image.height);
  } else if (layer.dataUrl) {
    const image = await loadCanvasImage(layer.dataUrl);
    ctx.drawImage(image, 0, 0, project.width, project.height);
  }

  ctx.restore();
};

const makeCanvas = (width: number, height: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

const maskSourceToAlphaCanvas = async (
  project: CanvasProject,
  layer: Layer,
  ignoreLayerTransform: boolean,
  maskCanvas?: HTMLCanvasElement | null
) => {
  if (!layer.mask?.enabled) return null;
  const raw = makeCanvas(project.width, project.height);
  const rawCtx = raw.getContext("2d");
  if (!rawCtx) return null;

  if (maskCanvas) {
    rawCtx.drawImage(maskCanvas, 0, 0, project.width, project.height);
  } else {
    const image = await loadCanvasImage(layer.mask.dataUrl);
    rawCtx.drawImage(image, 0, 0, project.width, project.height);
  }

  const imageData = rawCtx.getImageData(0, 0, project.width, project.height);
  for (let index = 0; index < imageData.data.length; index += 4) {
    const luminance = Math.round(imageData.data[index] * 0.2126 + imageData.data[index + 1] * 0.7152 + imageData.data[index + 2] * 0.0722);
    const alpha = Math.round((luminance * imageData.data[index + 3]) / 255);
    imageData.data[index] = 255;
    imageData.data[index + 1] = 255;
    imageData.data[index + 2] = 255;
    imageData.data[index + 3] = layer.mask.inverted ? 255 - alpha : alpha;
  }
  rawCtx.putImageData(imageData, 0, 0);

  if (ignoreLayerTransform) return raw;

  const transformed = makeCanvas(project.width, project.height);
  const transformedCtx = transformed.getContext("2d");
  if (!transformedCtx) return raw;
  transformedCtx.save();
  applyLayerTransform(transformedCtx, project, layer);
  transformedCtx.drawImage(raw, 0, 0);
  transformedCtx.restore();
  return transformed;
};

const renderLayerPixelsToCanvas = async (
  project: CanvasProject,
  layer: Layer,
  options: RenderLayerOptions = {}
) => {
  const canvas = makeCanvas(project.width, project.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const ignoreLayerTransform = Boolean(options.ignoreLayerTransform);
  await drawLayerPixels(ctx, project, layer, ignoreLayerTransform);

  if (!options.skipMask && layer.mask?.enabled) {
    const alphaCanvas = await maskSourceToAlphaCanvas(project, layer, ignoreLayerTransform, options.maskCanvas);
    if (alphaCanvas) {
      ctx.save();
      ctx.globalCompositeOperation = "destination-in";
      ctx.drawImage(alphaCanvas, 0, 0);
      ctx.restore();
    }
  }

  return canvas;
};

const findClipBaseLayer = (project: CanvasProject, layer: Layer) => {
  const index = project.layers.findIndex((item) => item.id === layer.id);
  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    const candidate = project.layers[cursor];
    if (candidate.clippingMask) continue;
    if (candidate.type === "group" || !candidate.visible) return null;
    return candidate;
  }
  return null;
};

const layerActsAsClipBase = (project: CanvasProject, layer: Layer) => {
  const index = project.layers.findIndex((item) => item.id === layer.id);
  if (index < 0 || layer.type === "group") return false;
  for (let cursor = index + 1; cursor < project.layers.length; cursor += 1) {
    const candidate = project.layers[cursor];
    if (candidate.type === "group") return false;
    if (candidate.clippingMask) return true;
    return false;
  }
  return false;
};

const applyClipBase = async (
  canvas: HTMLCanvasElement,
  project: CanvasProject,
  layer: Layer,
  ignoreLayerTransform = false
) => {
  if (!layer.clippingMask) return;
  const baseLayer = findClipBaseLayer(project, layer);
  if (!baseLayer) return;
  const baseCanvas = ignoreLayerTransform
    ? await (async () => {
        const worldBase = await renderLayerPixelsToCanvas(project, baseLayer, { ignoreLayerTransform: false });
        const localBase = makeCanvas(project.width, project.height);
        const localCtx = localBase.getContext("2d");
        if (!localCtx) return worldBase;
        localCtx.save();
        applyInverseLayerTransform(localCtx, project, layer);
        localCtx.drawImage(worldBase, 0, 0);
        localCtx.restore();
        return localBase;
      })()
    : await renderLayerPixelsToCanvas(project, baseLayer, { ignoreLayerTransform });
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.save();
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(baseCanvas, 0, 0);
  ctx.restore();
};

const drawCompositedLayer = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, layer: Layer) => {
  ctx.save();
  ctx.globalAlpha = layer.opacity;
  ctx.globalCompositeOperation = blendModeToComposite(layer.blendMode);
  ctx.drawImage(canvas, 0, 0);
  ctx.restore();
};

export const renderLayerToContext = async (
  ctx: CanvasRenderingContext2D,
  project: CanvasProject,
  layer: Layer,
  options?: boolean | RenderLayerOptions
) => {
  if (!layer.visible || layer.type === "group") return;
  if (layerActsAsClipBase(project, layer)) return;
  const renderOptions = normaliseRenderOptions(options);
  const canvas = await renderLayerPixelsToCanvas(project, layer, renderOptions);
  await applyClipBase(canvas, project, layer, Boolean(renderOptions.ignoreLayerTransform));
  drawCompositedLayer(ctx, canvas, layer);
};

export const renderLayerToCanvas = async (
  canvas: HTMLCanvasElement,
  project: CanvasProject,
  layer: Layer,
  options?: boolean | RenderLayerOptions
) => {
  canvas.width = project.width;
  canvas.height = project.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (layerActsAsClipBase(project, layer)) return;
  const renderOptions = { ignoreLayerTransform: true, ...normaliseRenderOptions(options) };
  const pixels = await renderLayerPixelsToCanvas(project, layer, renderOptions);
  await applyClipBase(pixels, project, layer, Boolean(renderOptions.ignoreLayerTransform));
  ctx.drawImage(pixels, 0, 0);
};

export const renderProjectToCanvas = async (canvas: HTMLCanvasElement, project: CanvasProject, includeBackground = true) => {
  canvas.width = project.width;
  canvas.height = project.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (includeBackground && !project.transparent) {
    ctx.fillStyle = project.background || "#ffffff";
    ctx.fillRect(0, 0, project.width, project.height);
  }
  for (const layer of project.layers) await renderLayerToContext(ctx, project, layer);
};

export const createThumbnail = (source: HTMLCanvasElement, size = 92): string => {
  const thumb = document.createElement("canvas");
  const scale = Math.min(size / source.width, size / source.height);
  thumb.width = Math.max(1, Math.round(source.width * scale));
  thumb.height = Math.max(1, Math.round(source.height * scale));
  const ctx = thumb.getContext("2d");
  if (!ctx) return "";
  ctx.drawImage(source, 0, 0, thumb.width, thumb.height);
  return thumb.toDataURL("image/png");
};
