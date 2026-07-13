import { renderLayerToContext } from "../canvas/renderLayer";
import type { CanvasProject, ExportOptions } from "../types/app";
import { rgbaCss } from "./colors";

export const compositeProject = async (
  project: CanvasProject,
  options: Pick<ExportOptions, "width" | "height" | "scale" | "transparent" | "includeBackground">
): Promise<HTMLCanvasElement> => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(options.width * options.scale));
  canvas.height = Math.max(1, Math.round(options.height * options.scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas export is unavailable in this browser");

  const scaleX = canvas.width / project.width;
  const scaleY = canvas.height / project.height;
  ctx.save();
  ctx.scale(scaleX, scaleY);

  if (options.includeBackground && !options.transparent) {
    ctx.fillStyle = project.background || "#ffffff";
    ctx.fillRect(0, 0, project.width, project.height);
  }

  for (const layer of project.layers) await renderLayerToContext(ctx, project, layer);

  ctx.restore();
  return canvas;
};

export const downloadBlob = (blob: Blob, fileName: string): void => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
};

const canvasToBmpBlob = (canvas: HTMLCanvasElement): Blob => {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("BMP export is unavailable in this browser");
  const width = canvas.width;
  const height = canvas.height;
  const rowSize = Math.floor((24 * width + 31) / 32) * 4;
  const pixelArraySize = rowSize * height;
  const fileSize = 54 + pixelArraySize;
  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);
  const data = new Uint8Array(buffer);

  data[0] = 0x42;
  data[1] = 0x4d;
  view.setUint32(2, fileSize, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, pixelArraySize, true);

  const imageData = ctx.getImageData(0, 0, width, height).data;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const source = ((height - 1 - y) * width + x) * 4;
      const target = 54 + y * rowSize + x * 3;
      data[target] = imageData[source + 2];
      data[target + 1] = imageData[source + 1];
      data[target + 2] = imageData[source];
    }
  }

  return new Blob([buffer], { type: "image/bmp" });
};

export const exportProject = async (project: CanvasProject, options: ExportOptions): Promise<void> => {
  if (options.format === "canvasflow") {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: "application/json" });
    downloadBlob(blob, `${options.fileName}.canvasflow`);
    return;
  }

  if (options.format === "pdf") {
    const { jsPDF } = await import("jspdf");
    const canvas = await compositeProject(project, options);
    const orientation = options.pdfOrientation;
    const pdf = new jsPDF({
      orientation,
      unit: "px",
      format: options.pdfPageSize === "canvas" ? [canvas.width, canvas.height] : options.pdfPageSize
    });
    pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, canvas.width, canvas.height);
    pdf.save(`${options.fileName}.pdf`);
    return;
  }

  const canvas = await compositeProject(project, options);
  if (options.format === "svg") {
    const href = canvas.toDataURL("image/png");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${canvas.width} ${canvas.height}"><image href="${href}" width="${canvas.width}" height="${canvas.height}"/></svg>`;
    downloadBlob(new Blob([svg], { type: "image/svg+xml" }), `${options.fileName}.svg`);
    return;
  }
  if (options.format === "bmp") {
    downloadBlob(canvasToBmpBlob(canvas), `${options.fileName}.bmp`);
    return;
  }
  const mime = options.format === "jpeg" ? "image/jpeg" : options.format === "webp" ? "image/webp" : "image/png";
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error("The browser could not export this image"));
      },
      mime,
      options.quality
    );
  });
  downloadBlob(blob, `${options.fileName}.${options.format === "jpeg" ? "jpg" : options.format}`);
};

export const checkerboard = (size = 16): string => {
  const colorA = rgbaCss("#dbeafe", 0.42);
  const colorB = rgbaCss("#ffffff", 1);
  return `linear-gradient(45deg, ${colorA} 25%, transparent 25%), linear-gradient(-45deg, ${colorA} 25%, transparent 25%), linear-gradient(45deg, transparent 75%, ${colorA} 75%), linear-gradient(-45deg, transparent 75%, ${colorA} 75%), ${colorB}`;
};
