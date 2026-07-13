import { create } from "zustand";
import { brushPresets, defaultBrushSettings } from "../data/brushes";
import { palettePresets } from "../data/palettes";
import { defaultTemplate } from "../data/templates";
import type {
  AppSettings,
  AutosaveStatus,
  BrushPreset,
  BrushSettings,
  CanvasProject,
  CanvasTemplate,
  CanvasView,
  ExportOptions,
  GradientMode,
  HistoryEntry,
  InspectorTab,
  Layer,
  Palette,
  RecentArtwork,
  SelectionRect,
  ShapeKind,
  TextMode,
  TextObject,
  ToastMessage,
  ToolId
} from "../types/app";
import { clamp } from "../utils/canvasMath";
import { createId } from "../utils/id";
import { createBlankLayer, createProject, restoreSnapshot, snapshotProject, validateProjectFile } from "../utils/project";
import { preferenceStorage } from "../utils/storage";
import { createThumbnail, renderLayerToContext, renderProjectToCanvas } from "../canvas/renderLayer";

interface AppStore {
  project: CanvasProject | null;
  activeTool: ToolId;
  inspectorTab: InspectorTab;
  activeBrushId: string;
  brushes: BrushPreset[];
  brushQuery: string;
  brushCategory: string;
  foregroundColor: string;
  backgroundColor: string;
  colorOpacity: number;
  recentColors: string[];
  palettes: Palette[];
  activePaletteId: string;
  view: CanvasView;
  settings: AppSettings;
  autosaveStatus: AutosaveStatus;
  history: HistoryEntry[];
  historyIndex: number;
  recentArtworks: RecentArtwork[];
  selection: SelectionRect | null;
  shapeKind: ShapeKind;
  textMode: TextMode;
  textFontFamily: string;
  textSize: number;
  textWeight: string;
  textFontStyle: TextObject["fontStyle"];
  textLineHeight: number;
  textLetterSpacing: number;
  textUnderline: boolean;
  textAlign: CanvasTextAlign;
  gradientMode: GradientMode;
  activeMaskLayerId: string | null;
  rightPanelCollapsed: boolean;
  exportOpen: boolean;
  settingsOpen: boolean;
  shortcutsOpen: boolean;
  customCanvasOpen: boolean;
  toasts: ToastMessage[];
  clipboardLayer: Layer | null;
  createNewProject: (template: CanvasTemplate, options?: { title?: string; background?: string; transparent?: boolean }) => void;
  openProject: (project: CanvasProject) => void;
  importProjectFile: (data: unknown) => boolean;
  closeProject: () => void;
  renameArtwork: (title: string) => void;
  markSaved: () => void;
  markSaving: () => void;
  markUnsaved: () => void;
  markSaveError: () => void;
  setRecentArtworks: (records: RecentArtwork[]) => void;
  setActiveTool: (tool: ToolId) => void;
  setInspectorTab: (tab: InspectorTab) => void;
  setActiveBrush: (id: string) => void;
  updateActiveBrushSettings: (settings: Partial<BrushSettings>) => void;
  resetActiveBrushSettings: () => void;
  duplicateActiveBrush: () => void;
  renameActiveBrush: (name: string) => void;
  deleteActiveBrush: () => void;
  toggleFavoriteBrush: (id: string) => void;
  setBrushQuery: (query: string) => void;
  setBrushCategory: (category: string) => void;
  setForegroundColor: (color: string) => void;
  setBackgroundColor: (color: string) => void;
  setColorOpacity: (opacity: number) => void;
  switchForegroundBackground: () => void;
  resetColors: () => void;
  addPalette: (name: string, colors: string[]) => void;
  renamePalette: (id: string, name: string) => void;
  deletePalette: (id: string) => void;
  addSwatch: (color: string) => void;
  addLayer: (type?: Layer["type"], name?: string) => string | null;
  addGroup: () => void;
  addTextLayer: (text: string, x?: number, y?: number, options?: Partial<Omit<TextObject, "content" | "x" | "y">>) => string | null;
  addImageLayer: (dataUrl: string, imageName: string, imageType: string, width: number, height: number) => string | null;
  addShapeLayer: (dataUrl: string, shape: NonNullable<Layer["shape"]>) => string | null;
  updateLayerData: (layerId: string, dataUrl: string, thumbnail?: string, label?: string) => void;
  updateLayer: (layerId: string, patch: Partial<Layer>, label?: string) => void;
  replaceCanvas: (width: number, height: number, layers: Layer[], label: string) => void;
  selectLayer: (id: string, additive?: boolean) => void;
  clearLayerSelection: () => void;
  renameLayer: (id: string, name: string) => void;
  duplicateLayer: (id?: string) => void;
  deleteLayer: (id?: string) => void;
  clearLayer: (id?: string) => void;
  reorderLayer: (id: string, direction: "up" | "down") => void;
  moveLayerToIndex: (id: string, targetIndex: number) => void;
  mergeDown: (id?: string) => void;
  flattenImage: () => void;
  toggleLayerVisibility: (id: string) => void;
  toggleLayerLock: (id: string) => void;
  setLayerOpacity: (id: string, opacity: number) => void;
  setLayerBlendMode: (id: string, blendMode: Layer["blendMode"]) => void;
  copySelectedLayer: () => void;
  pasteLayer: () => void;
  setSelection: (selection: SelectionRect | null) => void;
  setShapeKind: (shape: ShapeKind) => void;
  setTextMode: (mode: TextMode) => void;
  setTextDefaults: (patch: Partial<Pick<AppStore, "textFontFamily" | "textSize" | "textWeight" | "textFontStyle" | "textLineHeight" | "textLetterSpacing" | "textUnderline" | "textAlign">>) => void;
  setGradientMode: (mode: GradientMode) => void;
  setActiveMaskLayer: (id: string | null) => void;
  addLayerMask: (layerId?: string, reveal?: boolean) => void;
  deleteLayerMask: (layerId?: string) => void;
  invertLayerMask: (layerId?: string) => void;
  toggleLayerMask: (layerId?: string) => void;
  updateLayerMaskData: (layerId: string, dataUrl: string, thumbnail?: string, label?: string) => void;
  setView: (view: Partial<CanvasView>) => void;
  zoomBy: (delta: number) => void;
  resetView: () => void;
  rotateCanvas: (degrees: number) => void;
  fitCanvas: () => void;
  actualSize: () => void;
  toggleGrid: () => void;
  toggleRulers: () => void;
  toggleGuides: () => void;
  toggleSnap: () => void;
  toggleFlipPreview: () => void;
  setSettings: (settings: Partial<AppSettings>) => void;
  resetSettings: () => void;
  openExport: () => void;
  closeExport: () => void;
  openSettings: () => void;
  closeSettings: () => void;
  openShortcuts: () => void;
  closeShortcuts: () => void;
  openCustomCanvas: () => void;
  closeCustomCanvas: () => void;
  toggleRightPanel: () => void;
  undo: () => void;
  redo: () => void;
  restoreHistory: (index: number) => void;
  pushHistory: (label: string) => void;
  addToast: (toast: Omit<ToastMessage, "id">) => void;
  removeToast: (id: string) => void;
}

const defaultSettings: AppSettings = {
  interfaceScale: 1,
  theme: "light",
  canvasBackground: "#f5f7fb",
  leftHanded: false,
  toolbarPosition: "left",
  performanceMode: false,
  brushCursor: "ring",
  autosaveFrequency: 18,
  historyLimit: 40,
  touchGestures: true,
  stylusPressure: true
};

const defaultView: CanvasView = {
  zoom: 0.48,
  panX: 0,
  panY: 0,
  rotation: 0,
  showGrid: false,
  showRulers: false,
  showGuides: false,
  snap: false,
  flipped: false,
  brightness: 0.92,
  coordinates: { x: 0, y: 0 }
};

export const defaultExportOptions = (project: CanvasProject): ExportOptions => ({
  fileName: project.title.replace(/[^\w.-]+/g, "-").replace(/-+/g, "-") || "canvasflow-artwork",
  format: "png",
  width: project.width,
  height: project.height,
  scale: 1,
  quality: 0.92,
  transparent: project.transparent,
  includeBackground: true,
  flattenLayers: true,
  pdfPageSize: "canvas",
  pdfOrientation: project.width >= project.height ? "landscape" : "portrait"
});

const saveSettingsPreference = (settings: AppSettings) => preferenceStorage.set("settings", settings);

const selectedLayerId = (project: CanvasProject | null): string | undefined => project?.selectedLayerIds[project.selectedLayerIds.length - 1];

const selectedLayer = (project: CanvasProject | null): Layer | undefined => {
  const id = selectedLayerId(project);
  return id ? project?.layers.find((layer) => layer.id === id) : undefined;
};

const withProject = (
  state: AppStore,
  producer: (project: CanvasProject) => CanvasProject,
  label?: string
): Partial<AppStore> => {
  if (!state.project) return {};
  const nextProject = { ...producer(state.project), updatedAt: Date.now() };
  const next: Partial<AppStore> = { project: nextProject, autosaveStatus: "unsaved" };
  if (label) {
    const snapshot = snapshotProject(nextProject);
    const trimmed = state.history.slice(0, state.historyIndex + 1);
    trimmed.push({ id: createId("history"), label, timestamp: Date.now(), snapshot });
    const historyLimit = state.settings.historyLimit;
    const limited = trimmed.slice(Math.max(0, trimmed.length - historyLimit));
    next.history = limited;
    next.historyIndex = limited.length - 1;
  }
  return next;
};

const createInitialProject = () => createProject(defaultTemplate);

const createSolidMask = (width: number, height: number, reveal = true) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = reveal ? "#ffffff" : "#000000";
    ctx.fillRect(0, 0, width, height);
  }
  return {
    dataUrl: canvas.toDataURL("image/png"),
    thumbnail: createThumbnail(canvas),
    enabled: true,
    inverted: false
  };
};

export const useAppStore = create<AppStore>((set, get) => {
  const settings = preferenceStorage.get("settings", defaultSettings);
  const initialProject = createInitialProject();
  const initialHistory: HistoryEntry[] = [
    { id: createId("history"), label: "New artwork", timestamp: Date.now(), snapshot: snapshotProject(initialProject) }
  ];

  return {
    project: null,
    activeTool: "brush",
    inspectorTab: "brushes",
    activeBrushId: "studio-pen",
    brushes: brushPresets,
    brushQuery: "",
    brushCategory: "All",
    foregroundColor: "#111827",
    backgroundColor: "#ffffff",
    colorOpacity: 1,
    recentColors: preferenceStorage.get("recent-colors", ["#111827", "#b8dcff", "#f8fafc", "#ff9f1c"]),
    palettes: preferenceStorage.get("palettes", palettePresets),
    activePaletteId: "pastel",
    view: defaultView,
    settings,
    autosaveStatus: "saved",
    history: initialHistory,
    historyIndex: 0,
    recentArtworks: [],
    selection: null,
    shapeKind: "rectangle",
    textMode: "point",
    textFontFamily: "Inter, Manrope, Arial, sans-serif",
    textSize: 56,
    textWeight: "600",
    textFontStyle: "normal",
    textLineHeight: 1.2,
    textLetterSpacing: 0,
    textUnderline: false,
    textAlign: "left",
    gradientMode: "linear",
    activeMaskLayerId: null,
    rightPanelCollapsed: false,
    exportOpen: false,
    settingsOpen: false,
    shortcutsOpen: false,
    customCanvasOpen: false,
    toasts: [],
    clipboardLayer: null,

    createNewProject: (template, options) => {
      const project = createProject(template, options?.background, Boolean(options?.transparent));
      if (options?.title) project.title = options.title;
      const entry = { id: createId("history"), label: "New artwork", timestamp: Date.now(), snapshot: snapshotProject(project) };
      set({
        project,
        history: [entry],
        historyIndex: 0,
        selection: null,
        activeMaskLayerId: null,
        activeTool: "brush",
        autosaveStatus: "unsaved",
        customCanvasOpen: false,
        view: { ...defaultView },
        inspectorTab: "brushes"
      });
    },
    openProject: (project) => {
      const entry = { id: createId("history"), label: "Opened artwork", timestamp: Date.now(), snapshot: snapshotProject(project) };
      set({ project, history: [entry], historyIndex: 0, autosaveStatus: "saved", selection: null, activeMaskLayerId: null, view: { ...defaultView } });
    },
    importProjectFile: (data) => {
      const project = validateProjectFile(data);
      if (!project) {
        get().addToast({ type: "error", title: "Invalid project file", body: "CanvasFlow could not read that project file." });
        return false;
      }
      get().openProject(project);
      get().addToast({ type: "success", title: "Project opened", body: project.title });
      return true;
    },
    closeProject: () => set({ project: null, selection: null, activeMaskLayerId: null }),
    renameArtwork: (title) =>
      set((state) =>
        withProject(state, (project) => ({ ...project, title: title.trim() || "Untitled Artwork" }), "Renamed artwork")
      ),
    markSaved: () => set({ autosaveStatus: "saved" }),
    markSaving: () => set({ autosaveStatus: "saving" }),
    markUnsaved: () => set({ autosaveStatus: "unsaved" }),
    markSaveError: () => set({ autosaveStatus: "error" }),
    setRecentArtworks: (records) => set({ recentArtworks: records }),
    setActiveTool: (tool) => {
      const usesProperties = tool === "shape" || tool === "line" || tool === "pen" || tool === "transform" || tool === "text" || tool === "move" || tool === "gradient";
      set({
        activeTool: tool,
        inspectorTab: usesProperties ? "properties" : get().inspectorTab,
        rightPanelCollapsed: usesProperties ? false : get().rightPanelCollapsed,
        selection: tool === "select" ? get().selection : null
      });
    },
    setInspectorTab: (tab) => set({ inspectorTab: tab, rightPanelCollapsed: false }),
    setActiveBrush: (id) =>
      set((state) => ({
        activeBrushId: id,
        brushes: state.brushes.map((brush) => (brush.id === id ? { ...brush, recent: true } : brush))
      })),
    updateActiveBrushSettings: (settingsPatch) =>
      set((state) => ({
        brushes: state.brushes.map((brush) =>
          brush.id === state.activeBrushId ? { ...brush, settings: { ...brush.settings, ...settingsPatch } } : brush
        )
      })),
    resetActiveBrushSettings: () =>
      set((state) => ({
        brushes: state.brushes.map((brush) =>
          brush.id === state.activeBrushId ? { ...brush, settings: { ...defaultBrushSettings } } : brush
        )
      })),
    duplicateActiveBrush: () =>
      set((state) => {
        const active = state.brushes.find((brush) => brush.id === state.activeBrushId);
        if (!active) return {};
        const copy = { ...active, id: createId("brush"), name: `${active.name} Copy`, custom: true, favorite: false };
        return { brushes: [copy, ...state.brushes], activeBrushId: copy.id };
      }),
    renameActiveBrush: (name) =>
      set((state) => ({
        brushes: state.brushes.map((brush) =>
          brush.id === state.activeBrushId ? { ...brush, name: name.trim() || brush.name, custom: true } : brush
        )
      })),
    deleteActiveBrush: () =>
      set((state) => {
        const active = state.brushes.find((brush) => brush.id === state.activeBrushId);
        if (!active?.custom) {
          get().addToast({ type: "warning", title: "Preset brush kept", body: "Duplicate a preset before deleting it." });
          return {};
        }
        const brushes = state.brushes.filter((brush) => brush.id !== active.id);
        return { brushes, activeBrushId: brushes[0]?.id ?? "studio-pen" };
      }),
    toggleFavoriteBrush: (id) =>
      set((state) => ({
        brushes: state.brushes.map((brush) => (brush.id === id ? { ...brush, favorite: !brush.favorite } : brush))
      })),
    setBrushQuery: (query) => set({ brushQuery: query }),
    setBrushCategory: (category) => set({ brushCategory: category }),
    setForegroundColor: (color) =>
      set((state) => {
        const recentColors = [color, ...state.recentColors.filter((value) => value.toLowerCase() !== color.toLowerCase())].slice(0, 14);
        preferenceStorage.set("recent-colors", recentColors);
        return { foregroundColor: color, recentColors };
      }),
    setBackgroundColor: (color) => set({ backgroundColor: color }),
    setColorOpacity: (opacity) => set({ colorOpacity: clamp(opacity, 0, 1) }),
    switchForegroundBackground: () => set((state) => ({ foregroundColor: state.backgroundColor, backgroundColor: state.foregroundColor })),
    resetColors: () => set({ foregroundColor: "#111827", backgroundColor: "#ffffff", colorOpacity: 1 }),
    addPalette: (name, colors) =>
      set((state) => {
        const palette = { id: createId("palette"), name: name.trim() || "Custom Palette", colors, custom: true };
        const palettes = [palette, ...state.palettes];
        preferenceStorage.set("palettes", palettes);
        return { palettes, activePaletteId: palette.id };
      }),
    renamePalette: (id, name) =>
      set((state) => {
        const palettes = state.palettes.map((palette) => (palette.id === id ? { ...palette, name: name.trim() || palette.name } : palette));
        preferenceStorage.set("palettes", palettes);
        return { palettes };
      }),
    deletePalette: (id) =>
      set((state) => {
        const palette = state.palettes.find((item) => item.id === id);
        if (!palette?.custom) {
          get().addToast({ type: "warning", title: "Preset palette kept", body: "Preset palettes stay available." });
          return {};
        }
        const palettes = state.palettes.filter((item) => item.id !== id);
        preferenceStorage.set("palettes", palettes);
        return { palettes, activePaletteId: palettes[0]?.id ?? "pastel" };
      }),
    addSwatch: (color) =>
      set((state) => {
        const palettes = state.palettes.map((palette) =>
          palette.id === state.activePaletteId ? { ...palette, colors: [color, ...palette.colors.filter((item) => item !== color)].slice(0, 18), custom: true } : palette
        );
        preferenceStorage.set("palettes", palettes);
        return { palettes };
      }),
    addLayer: (type = "raster", name) => {
      const id = createId("layer");
      set((state) =>
        withProject(
          state,
          (project) => ({
            ...project,
            selectedLayerIds: [id],
            layers: [...project.layers, { ...createBlankLayer(name || `Layer ${project.layers.length + 1}`, type), id }]
          }),
          "Layer created"
        )
      );
      return id;
    },
    addGroup: () => {
      get().addLayer("group", "Layer Group");
    },
    addTextLayer: (text, x = 120, y = 160, options = {}) => {
      const project = get().project;
      if (!project) return null;
      const id = createId("layer");
      const layer: Layer = {
        ...createBlankLayer("Text Layer", "text"),
        id,
        text: {
          content: text || "Double click to edit",
          mode: options.mode ?? get().textMode,
          x,
          y,
          width: options.width ?? 420,
          height: options.height ?? 120,
          fontFamily: options.fontFamily ?? get().textFontFamily,
          fontStyle: options.fontStyle ?? get().textFontStyle,
          weight: options.weight ?? get().textWeight,
          size: options.size ?? get().textSize,
          lineHeight: options.lineHeight ?? get().textLineHeight,
          letterSpacing: options.letterSpacing ?? get().textLetterSpacing,
          underline: options.underline ?? get().textUnderline,
          color: options.color ?? get().foregroundColor,
          opacity: options.opacity ?? get().colorOpacity,
          align: options.align ?? get().textAlign
        }
      };
      set((state) =>
        withProject(state, (current) => ({ ...current, layers: [...current.layers, layer], selectedLayerIds: [id] }), "Text layer created")
      );
      return id;
    },
    addImageLayer: (dataUrl, imageName, imageType, width, height) => {
      const project = get().project;
      if (!project) return null;
      const id = createId("layer");
      const scale = Math.min(project.width * 0.8 / width, project.height * 0.8 / height, 1);
      const layer: Layer = {
        ...createBlankLayer(imageName.replace(/\.[^.]+$/, "") || "Imported Image", "image"),
        id,
        dataUrl,
        image: {
          name: imageName,
          type: imageType,
          x: (project.width - width * scale) / 2,
          y: (project.height - height * scale) / 2,
          width: width * scale,
          height: height * scale,
          originalWidth: width,
          originalHeight: height
        }
      };
      set((state) =>
        withProject(state, (current) => ({ ...current, layers: [...current.layers, layer], selectedLayerIds: [id] }), "Image imported")
      );
      return id;
    },
    addShapeLayer: (dataUrl, shape) => {
      const id = createId("layer");
      const layer: Layer = { ...createBlankLayer(`${shape.kind} Shape`, "shape"), id, dataUrl, shape };
      set((state) =>
        withProject(state, (project) => ({ ...project, layers: [...project.layers, layer], selectedLayerIds: [id] }), "Shape created")
      );
      return id;
    },
    updateLayerData: (layerId, dataUrl, thumbnail, label = "Layer changed") =>
      set((state) =>
        withProject(
          state,
          (project) => ({
            ...project,
            layers: project.layers.map((layer) =>
              layer.id === layerId
                ? {
                    ...layer,
                    type: layer.type === "group" ? "group" : "raster",
                    dataUrl,
                    thumbnail,
                    image: undefined,
                    text: undefined,
                    shape: undefined,
                    offsetX: layer.offsetX,
                    offsetY: layer.offsetY,
                    rotation: layer.rotation,
                    scaleX: layer.scaleX,
                    scaleY: layer.scaleY
                  }
                : layer
            )
          }),
          label
        )
      ),
    updateLayer: (layerId, patch, label = "Layer changed") =>
      set((state) =>
        withProject(
          state,
          (project) => ({
            ...project,
            layers: project.layers.map((layer) => (layer.id === layerId ? { ...layer, ...patch } : layer))
          }),
          label
        )
      ),
    replaceCanvas: (width, height, layers, label) =>
      set((state) =>
        withProject(
          state,
          (project) => ({
            ...project,
            width,
            height,
            layers,
            selectedLayerIds: layers.some((layer) => project.selectedLayerIds.includes(layer.id))
              ? project.selectedLayerIds
              : layers.length
                ? [layers[layers.length - 1].id]
                : []
          }),
          label
        )
      ),
    selectLayer: (id, additive = false) =>
      set((state) => {
        if (!state.project) return {};
        const selectedLayerIds = additive
          ? state.project.selectedLayerIds.includes(id)
            ? state.project.selectedLayerIds.filter((item) => item !== id)
            : [...state.project.selectedLayerIds, id]
          : [id];
        return { project: { ...state.project, selectedLayerIds } };
      }),
    clearLayerSelection: () =>
      set((state) =>
        state.project
          ? { project: { ...state.project, selectedLayerIds: [] }, selection: null, activeMaskLayerId: null }
          : { selection: null, activeMaskLayerId: null }
      ),
    renameLayer: (id, name) => get().updateLayer(id, { name: name.trim() || "Layer" }, "Layer renamed"),
    duplicateLayer: (id) => {
      const project = get().project;
      const target = id ? project?.layers.find((layer) => layer.id === id) : selectedLayer(project);
      if (!project || !target) return;
      const copy = { ...target, id: createId("layer"), name: `${target.name} Copy`, locked: false };
      set((state) =>
        withProject(
          state,
          (current) => {
            const index = current.layers.findIndex((layer) => layer.id === target.id);
            const layers = [...current.layers];
            layers.splice(index + 1, 0, copy);
            return { ...current, layers, selectedLayerIds: [copy.id] };
          },
          "Layer duplicated"
        )
      );
    },
    deleteLayer: (id) => {
      const project = get().project;
      const targetId = id || selectedLayerId(project);
      if (!project || !targetId || project.layers.length <= 1) {
        get().addToast({ type: "warning", title: "Layer kept", body: "An artwork needs at least one layer." });
        return;
      }
      set((state) =>
        withProject(
          state,
          (current) => {
            const layers = current.layers.filter((layer) => layer.id !== targetId);
            return { ...current, layers, selectedLayerIds: [layers[layers.length - 1].id] };
          },
          "Layer deleted"
        )
      );
    },
    clearLayer: (id) => {
      const layerId = id || selectedLayerId(get().project);
      if (layerId) get().updateLayer(layerId, { dataUrl: undefined, thumbnail: undefined }, "Layer cleared");
    },
    reorderLayer: (id, direction) =>
      set((state) =>
        withProject(
          state,
          (project) => {
            const index = project.layers.findIndex((layer) => layer.id === id);
            const nextIndex = direction === "up" ? index + 1 : index - 1;
            if (index < 0 || nextIndex < 0 || nextIndex >= project.layers.length) return project;
            const layers = [...project.layers];
            [layers[index], layers[nextIndex]] = [layers[nextIndex], layers[index]];
            return { ...project, layers };
          },
          "Layer moved"
        )
      ),
    moveLayerToIndex: (id, targetIndex) =>
      set((state) =>
        withProject(
          state,
          (project) => {
            const index = project.layers.findIndex((layer) => layer.id === id);
            if (index < 0) return project;
            const layers = [...project.layers];
            const [layer] = layers.splice(index, 1);
            layers.splice(clamp(targetIndex, 0, layers.length), 0, layer);
            return { ...project, layers };
          },
          "Layer moved"
        )
      ),
    mergeDown: async (id) => {
      const project = get().project;
      const layerId = id || selectedLayerId(project);
      const index = project?.layers.findIndex((layer) => layer.id === layerId) ?? -1;
      if (!project || index <= 0) {
        get().addToast({ type: "warning", title: "Nothing below", body: "This layer cannot merge down." });
        return;
      }
      const bottom = project.layers[index - 1];
      const top = project.layers[index];
      const canvas = document.createElement("canvas");
      canvas.width = project.width;
      canvas.height = project.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      await renderLayerToContext(ctx, project, bottom);
      await renderLayerToContext(ctx, project, top);
      const mergedLayer: Layer = {
        ...bottom,
        type: "raster",
        name: `${bottom.name} + ${top.name}`,
        dataUrl: canvas.toDataURL("image/png"),
        thumbnail: createThumbnail(canvas),
        text: undefined,
        shape: undefined,
        image: undefined,
        offsetX: 0,
        offsetY: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1
      };
      set((state) =>
        withProject(
          state,
          (current) => {
            const layers = [...current.layers];
            layers.splice(index - 1, 2, mergedLayer);
            return { ...current, layers, selectedLayerIds: [mergedLayer.id] };
          },
          "Merged down"
        )
      );
    },
    flattenImage: async () => {
      const project = get().project;
      if (!project) return;
      const canvas = document.createElement("canvas");
      await renderProjectToCanvas(canvas, project, true);
      const base = {
        ...createBlankLayer("Flattened Artwork"),
        id: createId("layer"),
        dataUrl: canvas.toDataURL("image/png"),
        thumbnail: createThumbnail(canvas)
      };
      set((state) =>
        withProject(
          state,
          (current) => {
            return { ...current, layers: [base], selectedLayerIds: [base.id] };
          },
          "Image flattened"
        )
      );
      get().addToast({ type: "success", title: "Artwork flattened", body: "Visible layers were merged into one raster layer." });
    },
    toggleLayerVisibility: (id) => {
      const layer = get().project?.layers.find((item) => item.id === id);
      if (layer) get().updateLayer(id, { visible: !layer.visible }, layer.visible ? "Layer hidden" : "Layer shown");
    },
    toggleLayerLock: (id) => {
      const layer = get().project?.layers.find((item) => item.id === id);
      if (layer) get().updateLayer(id, { locked: !layer.locked }, layer.locked ? "Layer unlocked" : "Layer locked");
    },
    setLayerOpacity: (id, opacity) => get().updateLayer(id, { opacity: clamp(opacity, 0, 1) }, "Layer opacity changed"),
    setLayerBlendMode: (id, blendMode) => get().updateLayer(id, { blendMode }, "Blend mode changed"),
    copySelectedLayer: () => {
      const layer = selectedLayer(get().project);
      if (layer) set({ clipboardLayer: { ...layer } });
    },
    pasteLayer: () => {
      const layer = get().clipboardLayer;
      if (!layer) return;
      const copy = { ...layer, id: createId("layer"), name: `${layer.name} Paste`, offsetX: layer.offsetX + 24, offsetY: layer.offsetY + 24 };
      set((state) =>
        withProject(
          state,
          (project) => ({ ...project, layers: [...project.layers, copy], selectedLayerIds: [copy.id] }),
          "Layer pasted"
        )
      );
    },
    setSelection: (selection) => set({ selection }),
    setShapeKind: (shapeKind) => set({ shapeKind }),
    setTextMode: (textMode) => set({ textMode }),
    setTextDefaults: (patch) =>
      set((state) => ({
        ...patch,
        textSize: patch.textSize !== undefined ? Math.max(6, Math.round(patch.textSize)) : state.textSize,
        textLineHeight: patch.textLineHeight !== undefined ? clamp(patch.textLineHeight, 0.6, 3) : state.textLineHeight,
        textLetterSpacing: patch.textLetterSpacing !== undefined ? clamp(patch.textLetterSpacing, -20, 80) : state.textLetterSpacing
      })),
    setGradientMode: (gradientMode) => set({ gradientMode }),
    setActiveMaskLayer: (id) => set({ activeMaskLayerId: id }),
    addLayerMask: (id, reveal = true) => {
      const project = get().project;
      const layerId = id || selectedLayerId(project);
      if (!project || !layerId) return;
      const mask = createSolidMask(project.width, project.height, reveal);
      set((state) =>
        withProject(
          state,
          (current) => ({
            ...current,
            selectedLayerIds: [layerId],
            layers: current.layers.map((layer) => (layer.id === layerId ? { ...layer, mask } : layer))
          }),
          reveal ? "Layer mask added" : "Hide mask added"
        )
      );
      set({ activeMaskLayerId: layerId });
    },
    deleteLayerMask: (id) => {
      const layerId = id || selectedLayerId(get().project);
      if (!layerId) return;
      set((state) =>
        withProject(
          state,
          (project) => ({
            ...project,
            layers: project.layers.map((layer) => (layer.id === layerId ? { ...layer, mask: undefined } : layer))
          }),
          "Layer mask deleted"
        )
      );
      if (get().activeMaskLayerId === layerId) set({ activeMaskLayerId: null });
    },
    invertLayerMask: (id) => {
      const layerId = id || selectedLayerId(get().project);
      if (!layerId) return;
      const mask = get().project?.layers.find((layer) => layer.id === layerId)?.mask;
      if (!mask) return;
      get().updateLayer(layerId, { mask: { ...mask, inverted: !mask.inverted } }, "Layer mask inverted");
    },
    toggleLayerMask: (id) => {
      const layerId = id || selectedLayerId(get().project);
      const mask = get().project?.layers.find((layer) => layer.id === layerId)?.mask;
      if (!layerId || !mask) return;
      get().updateLayer(layerId, { mask: { ...mask, enabled: !mask.enabled } }, mask.enabled ? "Layer mask disabled" : "Layer mask enabled");
    },
    updateLayerMaskData: (layerId, dataUrl, thumbnail, label = "Layer mask changed") =>
      set((state) =>
        withProject(
          state,
          (project) => ({
            ...project,
            layers: project.layers.map((layer) =>
              layer.id === layerId && layer.mask
                ? { ...layer, mask: { ...layer.mask, dataUrl, thumbnail: thumbnail ?? layer.mask.thumbnail } }
                : layer
            )
          }),
          label
        )
      ),
    setView: (view) => set((state) => ({ view: { ...state.view, ...view } })),
    zoomBy: (delta) => set((state) => ({ view: { ...state.view, zoom: clamp(state.view.zoom + delta, 0.05, 6) } })),
    resetView: () => set({ view: { ...defaultView } }),
    rotateCanvas: (degrees) => set((state) => ({ view: { ...state.view, rotation: state.view.rotation + degrees } })),
    fitCanvas: () => set((state) => ({ view: { ...state.view, zoom: 0.48, panX: 0, panY: 0, rotation: 0 } })),
    actualSize: () => set((state) => ({ view: { ...state.view, zoom: 1, panX: 0, panY: 0 } })),
    toggleGrid: () => set((state) => ({ view: { ...state.view, showGrid: !state.view.showGrid } })),
    toggleRulers: () => set((state) => ({ view: { ...state.view, showRulers: !state.view.showRulers } })),
    toggleGuides: () => set((state) => ({ view: { ...state.view, showGuides: !state.view.showGuides } })),
    toggleSnap: () => set((state) => ({ view: { ...state.view, snap: !state.view.snap } })),
    toggleFlipPreview: () => set((state) => ({ view: { ...state.view, flipped: !state.view.flipped } })),
    setSettings: (patch) =>
      set((state) => {
        const settingsNext = { ...state.settings, ...patch };
        saveSettingsPreference(settingsNext);
        return { settings: settingsNext };
      }),
    resetSettings: () => {
      saveSettingsPreference(defaultSettings);
      set({ settings: defaultSettings });
    },
    openExport: () => set({ exportOpen: true }),
    closeExport: () => set({ exportOpen: false }),
    openSettings: () => set({ settingsOpen: true }),
    closeSettings: () => set({ settingsOpen: false }),
    openShortcuts: () => set({ shortcutsOpen: true }),
    closeShortcuts: () => set({ shortcutsOpen: false }),
    openCustomCanvas: () => set({ customCanvasOpen: true }),
    closeCustomCanvas: () => set({ customCanvasOpen: false }),
    toggleRightPanel: () => set((state) => ({ rightPanelCollapsed: !state.rightPanelCollapsed })),
    undo: () =>
      set((state) => {
        if (!state.project || state.historyIndex <= 0) return {};
        const index = state.historyIndex - 1;
        return {
          project: restoreSnapshot(state.project, state.history[index].snapshot),
          historyIndex: index,
          autosaveStatus: "unsaved"
        };
      }),
    redo: () =>
      set((state) => {
        if (!state.project || state.historyIndex >= state.history.length - 1) return {};
        const index = state.historyIndex + 1;
        return {
          project: restoreSnapshot(state.project, state.history[index].snapshot),
          historyIndex: index,
          autosaveStatus: "unsaved"
        };
      }),
    restoreHistory: (index) =>
      set((state) => {
        if (!state.project || index < 0 || index >= state.history.length) return {};
        return {
          project: restoreSnapshot(state.project, state.history[index].snapshot),
          historyIndex: index,
          autosaveStatus: "unsaved"
        };
      }),
    pushHistory: (label) => set((state) => withProject(state, (project) => project, label)),
    addToast: (toast) =>
      set((state) => ({ toasts: [...state.toasts, { ...toast, id: createId("toast") }].slice(-5) })),
    removeToast: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }))
  };
});
