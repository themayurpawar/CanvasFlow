import type { CanvasProject, CanvasTemplate, Layer, ProjectSnapshot } from "../types/app";
import { createId } from "./id";

export const APP_VERSION = "0.1.0";

export const createBlankLayer = (name = "Layer 1", type: Layer["type"] = "raster"): Layer => ({
  id: createId("layer"),
  name,
  type,
  visible: true,
  locked: false,
  opacity: 1,
  blendMode: "normal",
  offsetX: 0,
  offsetY: 0,
  rotation: 0,
  scaleX: 1,
  scaleY: 1
});

export const createProject = (
  template: Pick<CanvasTemplate, "width" | "height" | "dpi" | "name">,
  background = "#ffffff",
  transparent = false
): CanvasProject => {
  const layer = createBlankLayer("Sketch Layer");
  const now = Date.now();
  return {
    id: createId("art"),
    title: template.name || "Untitled Artwork",
    width: template.width,
    height: template.height,
    dpi: template.dpi,
    background,
    transparent,
    layers: [layer],
    selectedLayerIds: [layer.id],
    createdAt: now,
    updatedAt: now,
    appVersion: APP_VERSION
  };
};

export const snapshotProject = (project: CanvasProject): ProjectSnapshot => ({
  id: project.id,
  title: project.title,
  width: project.width,
  height: project.height,
  dpi: project.dpi,
  background: project.background,
  transparent: project.transparent,
  layers: project.layers.map((layer) => ({ ...layer })),
  selectedLayerIds: [...project.selectedLayerIds]
});

export const restoreSnapshot = (project: CanvasProject, snapshot: ProjectSnapshot): CanvasProject => ({
  ...project,
  ...snapshot,
  updatedAt: Date.now(),
  layers: snapshot.layers.map((layer) => ({ ...layer })),
  selectedLayerIds: [...snapshot.selectedLayerIds]
});

export const validateProjectFile = (data: unknown): CanvasProject | null => {
  if (!data || typeof data !== "object") return null;
  const candidate = data as Partial<CanvasProject>;
  if (!candidate.id || !candidate.title || !candidate.width || !candidate.height || !Array.isArray(candidate.layers)) {
    return null;
  }
  return {
    id: String(candidate.id),
    title: String(candidate.title),
    width: Number(candidate.width),
    height: Number(candidate.height),
    dpi: Number(candidate.dpi || 144),
    background: String(candidate.background || "#ffffff"),
    transparent: Boolean(candidate.transparent),
    layers: candidate.layers as Layer[],
    selectedLayerIds: Array.isArray(candidate.selectedLayerIds) ? candidate.selectedLayerIds.map(String) : [],
    createdAt: Number(candidate.createdAt || Date.now()),
    updatedAt: Number(candidate.updatedAt || Date.now()),
    appVersion: String(candidate.appVersion || APP_VERSION)
  };
};
