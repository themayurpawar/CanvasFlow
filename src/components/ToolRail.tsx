import {
  Brush,
  Crop,
  Droplet,
  Eraser,
  Eye,
  GripHorizontal,
  Hand,
  ImagePlus,
  Move,
  MousePointer2,
  PaintBucket,
  PenLine,
  PenTool,
  Pencil,
  Pipette,
  Repeat2,
  Scan,
  Shapes,
  Slash,
  SquareDashedMousePointer,
  Type,
  ZoomIn
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import type { ToolId } from "../types/app";
import { useAppStore } from "../stores/appStore";

const TOOLBAR_POSITION_KEY = "canvasflow-floating-toolbar-position";
const DEFAULT_TOOLBAR_POSITION = { x: 18, y: 18 };

const tools: Array<{ id: ToolId; name: string; shortcut: string; icon: typeof MousePointer2 }> = [
  { id: "move", name: "Move", shortcut: "V", icon: Move },
  { id: "select", name: "Select", shortcut: "M", icon: SquareDashedMousePointer },
  { id: "transform", name: "Transform", shortcut: "Shift+V", icon: Scan },
  { id: "brush", name: "Brush", shortcut: "B", icon: Brush },
  { id: "pencil", name: "Pencil", shortcut: "B twice", icon: Pencil },
  { id: "eraser", name: "Eraser", shortcut: "E", icon: Eraser },
  { id: "smudge", name: "Smudge", shortcut: "S", icon: Droplet },
  { id: "fill", name: "Fill bucket", shortcut: "G", icon: PaintBucket },
  { id: "gradient", name: "Gradient", shortcut: "Shift+G", icon: PaintBucket },
  { id: "eyedropper", name: "Eyedropper", shortcut: "I", icon: Pipette },
  { id: "shape", name: "Shape", shortcut: "U", icon: Shapes },
  { id: "line", name: "Line", shortcut: "L", icon: Slash },
  { id: "pen", name: "Pen", shortcut: "P", icon: PenTool },
  { id: "text", name: "Text", shortcut: "T", icon: Type },
  { id: "crop", name: "Crop", shortcut: "C", icon: Crop },
  { id: "hand", name: "Pan", shortcut: "H / Space", icon: Hand },
  { id: "zoom", name: "Zoom", shortcut: "Z", icon: ZoomIn },
  { id: "import", name: "Image import", shortcut: "I/O", icon: ImagePlus }
];

const readToolbarPosition = () => {
  try {
    const saved = localStorage.getItem(TOOLBAR_POSITION_KEY);
    if (!saved) return DEFAULT_TOOLBAR_POSITION;
    const parsed = JSON.parse(saved) as { x?: number; y?: number };
    if (Number.isFinite(parsed.x) && Number.isFinite(parsed.y)) return { x: Number(parsed.x), y: Number(parsed.y) };
  } catch {
    return DEFAULT_TOOLBAR_POSITION;
  }
  return DEFAULT_TOOLBAR_POSITION;
};

export function ToolRail() {
  const activeTool = useAppStore((state) => state.activeTool);
  const setActiveTool = useAppStore((state) => state.setActiveTool);
  const foregroundColor = useAppStore((state) => state.foregroundColor);
  const backgroundColor = useAppStore((state) => state.backgroundColor);
  const setForegroundColor = useAppStore((state) => state.setForegroundColor);
  const setBackgroundColor = useAppStore((state) => state.setBackgroundColor);
  const switchForegroundBackground = useAppStore((state) => state.switchForegroundBackground);
  const resetColors = useAppStore((state) => state.resetColors);
  const setInspectorTab = useAppStore((state) => state.setInspectorTab);
  const project = useAppStore((state) => state.project);
  const activeLayer = project?.layers.find((layer) => layer.id === project.selectedLayerIds[project.selectedLayerIds.length - 1]);
  const railRef = useRef<HTMLElement | null>(null);
  const positionRef = useRef(DEFAULT_TOOLBAR_POSITION);
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; originX: number; originY: number } | null>(null);
  const [position, setPosition] = useState(DEFAULT_TOOLBAR_POSITION);
  const [dragging, setDragging] = useState(false);

  const clampPosition = (next: { x: number; y: number }) => {
    const rail = railRef.current;
    const studio = rail?.closest(".studio-layout") as HTMLElement | null;
    if (!rail || !studio) {
      return { x: Math.max(8, next.x), y: Math.max(8, next.y) };
    }
    const railRect = rail.getBoundingClientRect();
    const studioRect = studio.getBoundingClientRect();
    const maxX = Math.max(8, studioRect.width - railRect.width - 8);
    const maxY = Math.max(8, studioRect.height - railRect.height - 8);
    return {
      x: Math.min(maxX, Math.max(8, next.x)),
      y: Math.min(maxY, Math.max(8, next.y))
    };
  };

  const applyPosition = (next: { x: number; y: number }, persist = false) => {
    const clamped = clampPosition(next);
    positionRef.current = clamped;
    setPosition(clamped);
    if (persist) localStorage.setItem(TOOLBAR_POSITION_KEY, JSON.stringify(clamped));
  };

  useEffect(() => {
    applyPosition(readToolbarPosition());
    const onResize = () => applyPosition(positionRef.current, true);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const startDragging = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType !== "touch" && event.button !== 0) return;
    event.preventDefault();
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: positionRef.current.x,
      originY: positionRef.current.y
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  };

  const dragToolbar = (event: PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    applyPosition({
      x: drag.originX + event.clientX - drag.startX,
      y: drag.originY + event.clientY - drag.startY
    });
  };

  const stopDragging = (event: PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.currentTarget.releasePointerCapture(event.pointerId);
    dragRef.current = null;
    setDragging(false);
    localStorage.setItem(TOOLBAR_POSITION_KEY, JSON.stringify(positionRef.current));
  };

  const resetToolbarPosition = () => applyPosition(DEFAULT_TOOLBAR_POSITION, true);

  return (
    <aside ref={railRef} className={`tool-rail${dragging ? " dragging" : ""}`} aria-label="Drawing tools" style={{ left: position.x, top: position.y }}>
      <button
        type="button"
        className="tool-rail-handle"
        onPointerDown={startDragging}
        onPointerMove={dragToolbar}
        onPointerUp={stopDragging}
        onPointerCancel={stopDragging}
        onDoubleClick={resetToolbarPosition}
        aria-label="Move toolbar"
        title="Drag toolbar. Double click to reset."
      >
        <GripHorizontal size={16} />
      </button>
      {tools.map((tool) => {
        const Icon = tool.icon;
        const disabled = tool.id === "transform" && !activeLayer;
        return (
          <button
            key={tool.id}
            className={`tool-button${activeTool === tool.id ? " active" : ""}`}
            disabled={disabled}
            onClick={() => {
              setActiveTool(tool.id);
              if (tool.id === "import") window.dispatchEvent(new Event("canvasflow:open-import"));
            }}
            aria-label={`${tool.name}, shortcut ${tool.shortcut}`}
            title={`${tool.name} (${tool.shortcut})`}
          >
            <Icon size={20} />
            <span className="tool-tip">
              {tool.name}
              <kbd>{tool.shortcut}</kbd>
            </span>
          </button>
        );
      })}

      <div className="toolbar-color-widget" aria-label="Foreground and background colors">
        <button className="color-widget-action color-widget-swap" onClick={switchForegroundBackground} aria-label="Swap foreground and background colors" title="Swap colors">
          <Repeat2 size={14} />
        </button>
        <label className="toolbar-color-swatch foreground" style={{ backgroundColor: foregroundColor }} title="Foreground color">
          <span className="visually-hidden">Foreground color</span>
          <input type="color" value={foregroundColor} onChange={(event) => setForegroundColor(event.target.value)} />
        </label>
        <label className="toolbar-color-swatch background" style={{ backgroundColor: backgroundColor }} title="Background color">
          <span className="visually-hidden">Background color</span>
          <input type="color" value={backgroundColor} onChange={(event) => setBackgroundColor(event.target.value)} />
        </label>
        <button className="color-widget-action color-widget-reset" onClick={resetColors} aria-label="Reset foreground and background colors" title="Reset black and white">
          <span className="default-color-icon" aria-hidden="true">
            <span />
            <span />
          </span>
        </button>
      </div>

      <button className="tool-button" onClick={() => setInspectorTab("color")} aria-label="Open color panel" title="Color panel">
        <Eye size={20} />
      </button>
      <button className="tool-button" onClick={() => setInspectorTab("layers")} aria-label="Open layers panel" title="Layers panel">
        <PenLine size={20} />
      </button>
    </aside>
  );
}
