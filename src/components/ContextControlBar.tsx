import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Brush,
  Circle,
  Combine,
  Droplet,
  Eraser,
  FlipHorizontal2,
  Hexagon,
  ImagePlus,
  Italic,
  Move,
  MousePointer2,
  PaintBucket,
  PenTool,
  Pipette,
  RotateCcw,
  Scan,
  Shapes,
  Slash,
  Square,
  SquareDashedMousePointer,
  Star,
  Triangle,
  Type,
  Underline,
  ZoomIn
} from "lucide-react";
import type { ReactNode } from "react";
import { createThumbnail, drawShapeObject } from "../canvas/renderLayer";
import { alignChoices, fontChoices, weightChoices } from "../data/fonts";
import { useAppStore } from "../stores/appStore";
import type { Layer, ShapeKind, TextMode, TextObject, ToolId } from "../types/app";

type TextDefaultsPatch = Parameters<ReturnType<typeof useAppStore.getState>["setTextDefaults"]>[0];

const toolLabels: Record<ToolId, string> = {
  select: "Select",
  transform: "Transform",
  move: "Move",
  brush: "Brush",
  pencil: "Pencil",
  eraser: "Eraser",
  smudge: "Smudge",
  fill: "Fill",
  gradient: "Gradient",
  eyedropper: "Eyedropper",
  shape: "Shape",
  line: "Line",
  pen: "Pen",
  text: "Type",
  crop: "Crop",
  hand: "Hand",
  zoom: "Zoom",
  import: "Import"
};

const toolIcons: Record<ToolId, typeof MousePointer2> = {
  select: SquareDashedMousePointer,
  transform: Scan,
  move: Move,
  brush: Brush,
  pencil: PenTool,
  eraser: Eraser,
  smudge: Droplet,
  fill: PaintBucket,
  gradient: FlipHorizontal2,
  eyedropper: Pipette,
  shape: Shapes,
  line: Slash,
  pen: PenTool,
  text: Type,
  crop: SquareDashedMousePointer,
  hand: MousePointer2,
  zoom: ZoomIn,
  import: ImagePlus
};

const shapeChoices: Array<{ value: ShapeKind; label: string; icon: typeof Square }> = [
  { value: "rectangle", label: "Rectangle", icon: Square },
  { value: "rounded-rectangle", label: "Rounded", icon: Square },
  { value: "circle", label: "Circle", icon: Circle },
  { value: "ellipse", label: "Ellipse", icon: Circle },
  { value: "triangle", label: "Triangle", icon: Triangle },
  { value: "polygon", label: "Hexagon", icon: Hexagon },
  { value: "star", label: "Star", icon: Star },
  { value: "arrow", label: "Arrow", icon: Slash }
];

const percent = (value: number) => `${Math.round(value * 100)}%`;

const displayNumber = (value: number) => {
  if (!Number.isFinite(value)) return 0;
  return Number.isInteger(value) ? value : Number(value.toFixed(2));
};

type LayerBounds = { x: number; y: number; width: number; height: number };
type AlignmentMode = "left" | "center" | "right" | "top" | "middle" | "bottom";
type PathfinderMode = "unite" | "subtract" | "intersect" | "exclude";

const layerContentBounds = (layer: Layer, projectWidth: number, projectHeight: number): LayerBounds => {
  if (layer.text) return { x: layer.text.x, y: layer.text.y, width: layer.text.width, height: layer.text.height };
  if (layer.shape) return { x: layer.shape.x, y: layer.shape.y, width: layer.shape.width, height: layer.shape.height };
  if (layer.image) return { x: layer.image.x, y: layer.image.y, width: layer.image.width, height: layer.image.height };
  return { x: 0, y: 0, width: projectWidth, height: projectHeight };
};

const layerDisplayBounds = (layer: Layer, projectWidth: number, projectHeight: number): LayerBounds => {
  const base = layerContentBounds(layer, projectWidth, projectHeight);
  const centerX = projectWidth / 2 + layer.offsetX;
  const centerY = projectHeight / 2 + layer.offsetY;
  return {
    x: centerX + (base.x - projectWidth / 2) * layer.scaleX,
    y: centerY + (base.y - projectHeight / 2) * layer.scaleY,
    width: base.width * layer.scaleX,
    height: base.height * layer.scaleY
  };
};

const unionBounds = (bounds: LayerBounds[]): LayerBounds => {
  const left = Math.min(...bounds.map((item) => item.x));
  const top = Math.min(...bounds.map((item) => item.y));
  const right = Math.max(...bounds.map((item) => item.x + item.width));
  const bottom = Math.max(...bounds.map((item) => item.y + item.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
};

interface ControlGroupProps {
  label?: string;
  className?: string;
  children: ReactNode;
}

function ControlGroup({ label, className = "", children }: ControlGroupProps) {
  return (
    <section className={`control-group${className ? ` ${className}` : ""}`}>
      {label && <span className="control-group-label">{label}</span>}
      {children}
    </section>
  );
}

interface NumberControlProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
}

function NumberControl({ label, value, min, max, step = 1, onChange }: NumberControlProps) {
  return (
    <label className="control-field number-field">
      <span>{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={displayNumber(value)}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

interface RangeControlProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format?: (value: number) => string;
  onChange: (value: number) => void;
}

function RangeControl({ label, value, min, max, step = 1, format = String, onChange }: RangeControlProps) {
  return (
    <label className="control-field control-range">
      <span>
        {label}
        <output>{format(value)}</output>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

interface SelectControlProps {
  label: string;
  value: string;
  options: Array<{ label: string; value: string }>;
  onChange: (value: string) => void;
  wide?: boolean;
}

function SelectControl({ label, value, options, onChange, wide = false }: SelectControlProps) {
  return (
    <label className={`control-field select-field${wide ? " wide" : ""}`}>
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

interface ColorControlProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

function ColorControl({ label, value, onChange }: ColorControlProps) {
  return (
    <label className="control-field color-field">
      <span>{label}</span>
      <input type="color" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

interface ControlButtonProps {
  label: string;
  active?: boolean;
  onClick: () => void;
  icon?: ReactNode;
  children?: ReactNode;
}

function ControlButton({ label, active, onClick, icon, children }: ControlButtonProps) {
  return (
    <button type="button" className={`control-button${active ? " active" : ""}${children ? " with-label" : ""}`} onClick={onClick} aria-label={label} title={label}>
      {icon}
      {children}
    </button>
  );
}

export function ContextControlBar() {
  const store = useAppStore();
  const project = useAppStore((state) => state.project);
  const activeTool = useAppStore((state) => state.activeTool);
  const activeBrushId = useAppStore((state) => state.activeBrushId);
  const brushes = useAppStore((state) => state.brushes);
  const selectedLayer = project?.layers.find((layer) => layer.id === project.selectedLayerIds[project.selectedLayerIds.length - 1]);
  const selectedLayers = project?.layers.filter((layer) => project.selectedLayerIds.includes(layer.id)) ?? [];
  const selectedShapeLayers = selectedLayers.filter((layer) => layer.shape);
  const activeBrush = brushes.find((brush) => brush.id === activeBrushId) ?? brushes[0];
  const ActiveToolIcon = toolIcons[activeTool];

  if (!project) return null;

  const updateSelectedText = (patch: Partial<TextObject>, label = "Text style changed") => {
    if (!selectedLayer?.text) return;
    store.updateLayer(selectedLayer.id, { text: { ...selectedLayer.text, ...patch } }, label);
  };

  const updateTextDefaults = (defaultsPatch: TextDefaultsPatch, textPatch: Partial<TextObject> = {}, label = "Text style changed") => {
    store.setTextDefaults(defaultsPatch);
    updateSelectedText(textPatch, label);
  };

  const updateSelectedShape = (patch: Partial<NonNullable<Layer["shape"]>>, label = "Shape changed") => {
    if (!selectedLayer?.shape) return;
    store.updateLayer(selectedLayer.id, { shape: { ...selectedLayer.shape, ...patch } }, label);
  };

  const updateLayerNumber = (patch: Partial<Layer>, label: string) => {
    if (!selectedLayer) return;
    store.updateLayer(selectedLayer.id, patch, label);
  };

  const alignLayers = (mode: AlignmentMode) => {
    const movableLayers = selectedLayers.filter((layer) => !layer.locked);
    if (!movableLayers.length) return;
    const currentBounds = movableLayers.map((layer) => ({ layer, bounds: layerDisplayBounds(layer, project.width, project.height) }));
    const reference = movableLayers.length > 1 ? unionBounds(currentBounds.map((item) => item.bounds)) : { x: 0, y: 0, width: project.width, height: project.height };

    currentBounds.forEach(({ layer, bounds }) => {
      let offsetX = layer.offsetX;
      let offsetY = layer.offsetY;
      if (mode === "left") offsetX += reference.x - bounds.x;
      if (mode === "center") offsetX += reference.x + reference.width / 2 - (bounds.x + bounds.width / 2);
      if (mode === "right") offsetX += reference.x + reference.width - (bounds.x + bounds.width);
      if (mode === "top") offsetY += reference.y - bounds.y;
      if (mode === "middle") offsetY += reference.y + reference.height / 2 - (bounds.y + bounds.height / 2);
      if (mode === "bottom") offsetY += reference.y + reference.height - (bounds.y + bounds.height);
      store.updateLayer(layer.id, { offsetX: Math.round(offsetX), offsetY: Math.round(offsetY) }, "Layer aligned");
    });
  };

  const drawShapeLayerForPathfinder = (ctx: CanvasRenderingContext2D, layer: Layer) => {
    if (!layer.shape) return;
    ctx.save();
    ctx.globalAlpha = layer.opacity;
    ctx.translate(layer.offsetX + project.width / 2, layer.offsetY + project.height / 2);
    ctx.rotate((layer.rotation * Math.PI) / 180);
    ctx.scale(layer.scaleX, layer.scaleY);
    ctx.translate(-project.width / 2, -project.height / 2);
    drawShapeObject(ctx, layer.shape);
    ctx.restore();
  };

  const applyPathfinder = (mode: PathfinderMode) => {
    if (selectedShapeLayers.length < 2) {
      store.addToast({ type: "warning", title: "Select shape layers", body: "Select two or more shape layers for pathfinder." });
      return;
    }
    const ordered = project.layers.filter((layer) => selectedShapeLayers.some((shapeLayer) => shapeLayer.id === layer.id));
    const [baseLayer, ...rest] = ordered;
    const canvas = document.createElement("canvas");
    canvas.width = project.width;
    canvas.height = project.height;
    const ctx = canvas.getContext("2d");
    if (!ctx || !baseLayer?.shape) return;

    if (mode === "exclude") {
      ordered.forEach((layer, index) => {
        ctx.globalCompositeOperation = index === 0 ? "source-over" : "xor";
        drawShapeLayerForPathfinder(ctx, layer);
      });
    } else {
      drawShapeLayerForPathfinder(ctx, baseLayer);
      rest.forEach((layer) => {
        ctx.globalCompositeOperation = mode === "unite" ? "source-over" : mode === "subtract" ? "destination-out" : "destination-in";
        drawShapeLayerForPathfinder(ctx, layer);
      });
    }

    ctx.globalCompositeOperation = "source-over";
    store.updateLayer(
      baseLayer.id,
      {
        type: "raster",
        name: `Pathfinder ${mode}`,
        dataUrl: canvas.toDataURL("image/png"),
        thumbnail: createThumbnail(canvas),
        shape: undefined,
        text: undefined,
        image: undefined,
        offsetX: 0,
        offsetY: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1
      },
      `Pathfinder ${mode}`
    );
    rest.forEach((layer) => store.deleteLayer(layer.id));
    store.selectLayer(baseLayer.id);
  };

  const setTextMode = (mode: TextMode) => {
    store.setTextMode(mode);
    updateSelectedText({ mode }, "Text mode changed");
  };

  const setTextColor = (color: string) => {
    store.setForegroundColor(color);
    updateSelectedText({ color }, "Text color changed");
  };

  const textColor = selectedLayer?.text?.color ?? store.foregroundColor;
  const textOpacity = selectedLayer?.text?.opacity ?? store.colorOpacity;
  const textMode = selectedLayer?.text?.mode ?? store.textMode;
  const textFontFamily = selectedLayer?.text?.fontFamily ?? store.textFontFamily;
  const textSize = selectedLayer?.text?.size ?? store.textSize;
  const textWeight = selectedLayer?.text?.weight ?? store.textWeight;
  const textFontStyle = selectedLayer?.text?.fontStyle ?? store.textFontStyle;
  const textLineHeight = selectedLayer?.text?.lineHeight ?? store.textLineHeight;
  const textLetterSpacing = selectedLayer?.text?.letterSpacing ?? store.textLetterSpacing;
  const textUnderline = selectedLayer?.text?.underline ?? store.textUnderline;
  const textAlign = selectedLayer?.text?.align ?? store.textAlign;

  const brushControls = activeBrush && (
    <>
      <ControlGroup label="Brush">
        <SelectControl
          label="Preset"
          value={activeBrushId}
          wide
          options={brushes.map((brush) => ({ label: brush.name, value: brush.id }))}
          onChange={store.setActiveBrush}
        />
        <RangeControl label="Size" min={1} max={320} value={activeBrush.settings.size} onChange={(size) => store.updateActiveBrushSettings({ size })} format={(value) => `${Math.round(value)}px`} />
        <RangeControl label="Opacity" min={0.01} max={1} step={0.01} value={activeBrush.settings.opacity} onChange={(opacity) => store.updateActiveBrushSettings({ opacity })} format={percent} />
        <RangeControl label="Flow" min={0.01} max={1} step={0.01} value={activeBrush.settings.flow} onChange={(flow) => store.updateActiveBrushSettings({ flow })} format={percent} />
        <RangeControl label="Hardness" min={0} max={1} step={0.01} value={activeBrush.settings.hardness} onChange={(hardness) => store.updateActiveBrushSettings({ hardness })} format={percent} />
      </ControlGroup>
      <ControlGroup label="Color">
        {activeTool !== "eraser" && <ColorControl label="Fill" value={store.foregroundColor} onChange={store.setForegroundColor} />}
        <RangeControl label="Global opacity" min={0.01} max={1} step={0.01} value={store.colorOpacity} onChange={store.setColorOpacity} format={percent} />
      </ControlGroup>
    </>
  );

  const textControls = (
    <>
      <ControlGroup label="Type">
        <ControlButton label="Normal text" active={textMode === "point"} onClick={() => setTextMode("point")} icon={<Type size={15} />}>
          Normal
        </ControlButton>
        <ControlButton label="Paragraph text" active={textMode === "paragraph"} onClick={() => setTextMode("paragraph")} icon={<SquareDashedMousePointer size={15} />}>
          Paragraph
        </ControlButton>
        <SelectControl label="Font" value={textFontFamily} wide options={fontChoices} onChange={(fontFamily) => updateTextDefaults({ textFontFamily: fontFamily }, { fontFamily }, "Text font changed")} />
        <NumberControl label="Size" min={6} max={300} value={textSize} onChange={(size) => updateTextDefaults({ textSize: size }, { size }, "Text size changed")} />
        <SelectControl label="Weight" value={textWeight} options={weightChoices} onChange={(weight) => updateTextDefaults({ textWeight: weight }, { weight }, "Text weight changed")} />
        <ControlButton
          label="Italic"
          active={textFontStyle === "italic"}
          onClick={() => {
            const fontStyle = textFontStyle === "italic" ? "normal" : "italic";
            updateTextDefaults({ textFontStyle: fontStyle }, { fontStyle }, "Text style changed");
          }}
          icon={<Italic size={15} />}
        />
        <ControlButton
          label="Underline"
          active={Boolean(textUnderline)}
          onClick={() => updateTextDefaults({ textUnderline: !textUnderline }, { underline: !textUnderline }, "Text underline changed")}
          icon={<Underline size={15} />}
        />
      </ControlGroup>
      <ControlGroup label="Character">
        <ColorControl label="Color" value={textColor} onChange={setTextColor} />
        <RangeControl label="Opacity" min={0.01} max={1} step={0.01} value={textOpacity} onChange={(opacity) => {
          store.setColorOpacity(opacity);
          updateSelectedText({ opacity }, "Text opacity changed");
        }} format={percent} />
        <RangeControl label="Leading" min={0.6} max={3} step={0.05} value={textLineHeight} onChange={(lineHeight) => updateTextDefaults({ textLineHeight: lineHeight }, { lineHeight }, "Text leading changed")} format={(value) => `${value.toFixed(2)}x`} />
        <RangeControl label="Tracking" min={-20} max={80} value={textLetterSpacing} onChange={(letterSpacing) => updateTextDefaults({ textLetterSpacing: letterSpacing }, { letterSpacing }, "Text tracking changed")} format={(value) => `${Math.round(value)}px`} />
        {alignChoices.map((align) => {
          const icons = { left: AlignLeft, center: AlignCenter, right: AlignRight };
          const AlignIcon = icons[align.value as keyof typeof icons];
          return (
            <ControlButton
              key={align.value}
              label={`Align ${align.label.toLowerCase()}`}
              active={textAlign === align.value}
              onClick={() => updateTextDefaults({ textAlign: align.value }, { align: align.value }, "Text alignment changed")}
              icon={<AlignIcon size={15} />}
            />
          );
        })}
      </ControlGroup>
      {selectedLayer?.text && (
        <ControlGroup label="Text Box">
          <NumberControl label="W" min={1} value={selectedLayer.text.width} onChange={(width) => updateSelectedText({ width }, "Text box changed")} />
          <NumberControl label="H" min={1} value={selectedLayer.text.height} onChange={(height) => updateSelectedText({ height }, "Text box changed")} />
        </ControlGroup>
      )}
    </>
  );

  const shapeControls = (
    <>
      <ControlGroup label={activeTool === "line" ? "Line" : activeTool === "pen" ? "Pen" : "Shape"}>
        {(activeTool === "shape" || Boolean(selectedLayer?.shape)) &&
          shapeChoices.map((shape) => {
            const ShapeIcon = shape.icon;
            return (
              <ControlButton
                key={shape.value}
                label={shape.label}
                active={(selectedLayer?.shape?.kind ?? store.shapeKind) === shape.value}
                onClick={() => {
                  store.setShapeKind(shape.value);
                  updateSelectedShape({ kind: shape.value }, "Shape kind changed");
                }}
                icon={<ShapeIcon size={15} />}
              >
                {shape.label}
              </ControlButton>
            );
          })}
        {activeTool === "pen" && <span className="control-note">Click for points, drag for curves, click first point to close.</span>}
        {activeTool === "line" && <span className="control-note">Hold Shift for a constrained angle.</span>}
      </ControlGroup>
      <ControlGroup label="Appearance">
        <ColorControl label="Fill" value={selectedLayer?.shape?.fill ?? store.foregroundColor} onChange={(fill) => {
          store.setForegroundColor(fill);
          updateSelectedShape({ fill });
        }} />
        <ColorControl label="Stroke" value={selectedLayer?.shape?.stroke ?? store.foregroundColor} onChange={(stroke) => {
          store.setForegroundColor(stroke);
          updateSelectedShape({ stroke });
        }} />
        <RangeControl
          label="Stroke"
          min={0}
          max={80}
          value={selectedLayer?.shape?.strokeWidth ?? Math.max(1, activeBrush?.settings.size ?? 1)}
          onChange={(strokeWidth) => {
            store.updateActiveBrushSettings({ size: Math.max(1, strokeWidth / 0.18) });
            updateSelectedShape({ strokeWidth }, "Shape stroke changed");
          }}
          format={(value) => `${Math.round(value)}px`}
        />
        {selectedLayer?.shape && !["circle", "ellipse", "line", "arrow", "freeform"].includes(selectedLayer.shape.kind) && (
          <RangeControl label="Corners" min={0} max={160} value={selectedLayer.shape.cornerRadius} onChange={(cornerRadius) => updateSelectedShape({ cornerRadius }, "Shape corners changed")} format={(value) => `${Math.round(value)}px`} />
        )}
      </ControlGroup>
    </>
  );

  const alignmentControls = selectedLayers.length > 0 && (
    <ControlGroup label="Align">
      <ControlButton label="Align left" onClick={() => alignLayers("left")} icon={<AlignLeft size={15} />} />
      <ControlButton label="Align horizontal center" onClick={() => alignLayers("center")} icon={<AlignCenter size={15} />} />
      <ControlButton label="Align right" onClick={() => alignLayers("right")} icon={<AlignRight size={15} />} />
      <ControlButton label="Align top" onClick={() => alignLayers("top")}>
        Top
      </ControlButton>
      <ControlButton label="Align vertical center" onClick={() => alignLayers("middle")}>
        Mid
      </ControlButton>
      <ControlButton label="Align bottom" onClick={() => alignLayers("bottom")}>
        Bot
      </ControlButton>
    </ControlGroup>
  );

  const pathfinderControls = selectedShapeLayers.length > 0 && (
    <ControlGroup label="Pathfinder" className="priority-control pathfinder-control">
      <ControlButton label="Unite selected shapes" onClick={() => applyPathfinder("unite")} icon={<Combine size={15} />}>
        Unite
      </ControlButton>
      <ControlButton label="Subtract front shapes" onClick={() => applyPathfinder("subtract")}>
        Minus
      </ControlButton>
      <ControlButton label="Intersect selected shapes" onClick={() => applyPathfinder("intersect")}>
        Intersect
      </ControlButton>
      <ControlButton label="Exclude overlap" onClick={() => applyPathfinder("exclude")}>
        Exclude
      </ControlButton>
      {selectedShapeLayers.length < 2 && <span className="control-note">select 2+ shapes</span>}
    </ControlGroup>
  );

  const gradientControls = (
    <>
      <ControlGroup label="Gradient">
        <ControlButton label="Linear gradient" active={store.gradientMode === "linear"} onClick={() => store.setGradientMode("linear")} icon={<Slash size={15} />}>
          Linear
        </ControlButton>
        <ControlButton label="Radial gradient" active={store.gradientMode === "radial"} onClick={() => store.setGradientMode("radial")} icon={<Circle size={15} />}>
          Radial
        </ControlButton>
      </ControlGroup>
      <ControlGroup label="Stops">
        <ColorControl label="Start" value={store.foregroundColor} onChange={store.setForegroundColor} />
        <ColorControl label="End" value={store.backgroundColor} onChange={store.setBackgroundColor} />
        <RangeControl label="Opacity" min={0.01} max={1} step={0.01} value={store.colorOpacity} onChange={store.setColorOpacity} format={percent} />
      </ControlGroup>
    </>
  );

  const selectedTransformControls = selectedLayer && (
    <ControlGroup label={activeTool === "move" || activeTool === "transform" ? "Transform" : "Layer"}>
      <NumberControl label="X" value={selectedLayer.offsetX} onChange={(offsetX) => updateLayerNumber({ offsetX }, "Layer moved")} />
      <NumberControl label="Y" value={selectedLayer.offsetY} onChange={(offsetY) => updateLayerNumber({ offsetY }, "Layer moved")} />
      {(activeTool === "move" || activeTool === "transform") && (
        <>
          <NumberControl label="W%" step={0.01} value={selectedLayer.scaleX * 100} onChange={(scaleX) => updateLayerNumber({ scaleX: scaleX / 100 }, "Layer scaled")} />
          <NumberControl label="H%" step={0.01} value={selectedLayer.scaleY * 100} onChange={(scaleY) => updateLayerNumber({ scaleY: scaleY / 100 }, "Layer scaled")} />
          <NumberControl label="Angle" value={selectedLayer.rotation} onChange={(rotation) => updateLayerNumber({ rotation }, "Layer rotated")} />
        </>
      )}
      <RangeControl label="Opacity" min={0.01} max={1} step={0.01} value={selectedLayer.opacity} onChange={(opacity) => store.setLayerOpacity(selectedLayer.id, opacity)} format={percent} />
    </ControlGroup>
  );

  return (
    <div className="context-control-bar" aria-label="Contextual tool controls">
      <ControlGroup>
        <span className="active-tool-chip">
          <ActiveToolIcon size={16} />
          {toolLabels[activeTool]}
        </span>
        <span className="selected-layer-chip">{selectedLayer ? selectedLayer.name : "No layer selected"}</span>
      </ControlGroup>

      {pathfinderControls}
      {(activeTool === "brush" || activeTool === "pencil" || activeTool === "eraser" || activeTool === "smudge") && brushControls}
      {(activeTool === "text" || Boolean(selectedLayer?.text)) && textControls}
      {(activeTool === "shape" || activeTool === "line" || activeTool === "pen" || Boolean(selectedLayer?.shape)) && shapeControls}
      {activeTool === "gradient" && gradientControls}
      {activeTool === "fill" && (
        <ControlGroup label="Fill">
          <ColorControl label="Color" value={store.foregroundColor} onChange={store.setForegroundColor} />
          <RangeControl label="Opacity" min={0.01} max={1} step={0.01} value={store.colorOpacity} onChange={store.setColorOpacity} format={percent} />
        </ControlGroup>
      )}
      {activeTool === "select" && (
        <ControlGroup label="Selection">
          <span className="control-note">
            {store.selection ? `${Math.round(store.selection.width)} x ${Math.round(store.selection.height)}` : "Drag on canvas to select."}
          </span>
          <ControlButton label="Deselect" onClick={() => store.setSelection(null)} icon={<RotateCcw size={15} />}>
            Clear
          </ControlButton>
        </ControlGroup>
      )}
      {activeTool === "crop" && (
        <ControlGroup label="Crop">
          <span className="control-note">
            {store.selection ? `${Math.round(store.selection.width)} x ${Math.round(store.selection.height)}` : "Drag crop area on canvas."}
          </span>
        </ControlGroup>
      )}
      {(activeTool === "eyedropper" || activeTool === "hand" || activeTool === "zoom" || activeTool === "import") && (
        <ControlGroup label="Tool">
          <span className="control-note">
            {activeTool === "eyedropper" && "Click artwork to sample color."}
            {activeTool === "hand" && "Drag to pan the canvas."}
            {activeTool === "zoom" && "Click to zoom, Option-click to zoom out."}
            {activeTool === "import" && "Choose File > Open or import."}
          </span>
        </ControlGroup>
      )}

      {selectedTransformControls}
      {alignmentControls}
    </div>
  );
}
