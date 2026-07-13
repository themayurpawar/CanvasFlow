import Konva from "konva";
import type { ShapeObject } from "../types/app";

export const renderShapeWithKonva = (shape: ShapeObject, width: number, height: number): string | null => {
  const host = document.createElement("div");
  host.style.position = "fixed";
  host.style.left = "-99999px";
  host.style.top = "-99999px";
  document.body.appendChild(host);

  try {
    const stage = new Konva.Stage({ container: host, width, height });
    const layer = new Konva.Layer();
    const base = {
      x: shape.x,
      y: shape.y,
      width: shape.width,
      height: shape.height,
      fill: shape.fill,
      stroke: shape.stroke,
      strokeWidth: shape.strokeWidth,
      opacity: shape.opacity,
      rotation: shape.rotation
    };

    if (shape.kind === "circle") {
      layer.add(new Konva.Circle({ x: shape.x + shape.width / 2, y: shape.y + shape.height / 2, radius: Math.min(shape.width, shape.height) / 2, fill: shape.fill, stroke: shape.stroke, strokeWidth: shape.strokeWidth, opacity: shape.opacity }));
    } else if (shape.kind === "ellipse") {
      layer.add(new Konva.Ellipse({ x: shape.x + shape.width / 2, y: shape.y + shape.height / 2, radiusX: shape.width / 2, radiusY: shape.height / 2, fill: shape.fill, stroke: shape.stroke, strokeWidth: shape.strokeWidth, opacity: shape.opacity }));
    } else if (shape.kind === "rounded-rectangle") {
      layer.add(new Konva.Rect({ ...base, cornerRadius: shape.cornerRadius }));
    } else {
      layer.add(new Konva.Rect(base));
    }

    stage.add(layer);
    layer.draw();
    return stage.toDataURL({ pixelRatio: 1 });
  } finally {
    host.remove();
  }
};
