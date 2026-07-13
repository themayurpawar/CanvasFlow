import { useEffect, useState } from "react";
import { Crop, FlipHorizontal2, Grid3X3, Maximize2, RotateCcw, RotateCw, Scan, SlidersHorizontal } from "lucide-react";
import { renderLayerToCanvas, createThumbnail } from "../canvas/renderLayer";
import { SliderField, ToggleField } from "../components/Controls";
import { useAppStore } from "../stores/appStore";
import type { Layer, ShapeKind } from "../types/app";
import { alignChoices, fontChoices, weightChoices } from "../data/fonts";

const shapeKinds: Array<{ value: ShapeKind; label: string }> = [
  { value: "rectangle", label: "Rectangle" },
  { value: "rounded-rectangle", label: "Rounded" },
  { value: "circle", label: "Circle" },
  { value: "ellipse", label: "Ellipse" },
  { value: "triangle", label: "Triangle" },
  { value: "polygon", label: "Hexagon" },
  { value: "star", label: "Star" },
  { value: "arrow", label: "Arrow" }
];

export function PropertiesPanel() {
  const store = useAppStore();
  const project = useAppStore((state) => state.project);
  const view = useAppStore((state) => state.view);
  const activeTool = useAppStore((state) => state.activeTool);
  const selection = useAppStore((state) => state.selection);
  const textMode = useAppStore((state) => state.textMode);
  const textFontFamily = useAppStore((state) => state.textFontFamily);
  const textSize = useAppStore((state) => state.textSize);
  const textWeight = useAppStore((state) => state.textWeight);
  const textFontStyle = useAppStore((state) => state.textFontStyle);
  const textLineHeight = useAppStore((state) => state.textLineHeight);
  const textLetterSpacing = useAppStore((state) => state.textLetterSpacing);
  const textUnderline = useAppStore((state) => state.textUnderline);
  const textAlign = useAppStore((state) => state.textAlign);
  const gradientMode = useAppStore((state) => state.gradientMode);
  const selectedLayer = project?.layers.find((layer) => layer.id === project.selectedLayerIds[project.selectedLayerIds.length - 1]);
  const [canvasWidth, setCanvasWidth] = useState(project?.width ?? 1080);
  const [canvasHeight, setCanvasHeight] = useState(project?.height ?? 1080);

  useEffect(() => {
    if (!project) return;
    setCanvasWidth(project.width);
    setCanvasHeight(project.height);
  }, [project?.id, project?.width, project?.height, project]);

  if (!project) return null;

  const rasterizeLayers = async (width: number, height: number, crop?: { x: number; y: number; width: number; height: number }) => {
    const layers: Layer[] = [];
    for (const layer of project.layers) {
      const source = document.createElement("canvas");
      await renderLayerToCanvas(source, project, layer);
      const target = document.createElement("canvas");
      target.width = width;
      target.height = height;
      const ctx = target.getContext("2d");
      if (ctx) {
        if (crop) ctx.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height);
        else ctx.drawImage(source, 0, 0);
      }
      layers.push({
        ...layer,
        type: layer.type === "group" ? "group" : "raster",
        dataUrl: layer.type === "group" ? layer.dataUrl : target.toDataURL("image/png"),
        thumbnail: layer.type === "group" ? layer.thumbnail : createThumbnail(target),
        text: undefined,
        shape: undefined,
        image: undefined,
        offsetX: 0,
        offsetY: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1
      });
    }
    return layers;
  };

  const applyCrop = async () => {
    if (!selection || selection.width < 2 || selection.height < 2) {
      store.addToast({ type: "warning", title: "No crop selection", body: "Use Select or Crop to draw an area first." });
      return;
    }
    const width = Math.round(selection.width);
    const height = Math.round(selection.height);
    const layers = await rasterizeLayers(width, height, selection);
    store.replaceCanvas(width, height, layers, "Canvas cropped");
    store.setSelection(null);
  };

  const applyCanvasSize = async () => {
    const width = Math.max(1, Math.round(canvasWidth));
    const height = Math.max(1, Math.round(canvasHeight));
    const layers = await rasterizeLayers(width, height);
    store.replaceCanvas(width, height, layers, "Canvas resized");
  };

  return (
    <section className="panel-stack">
      <header className="panel-heading">
        <div>
          <p className="eyebrow">Current</p>
          <h2>Properties</h2>
        </div>
        <SlidersHorizontal size={19} />
      </header>

      <section className="property-card">
        <header className="subpanel-heading">
          <h3>Tool</h3>
          <span className="tool-label">{activeTool}</span>
        </header>
        {activeTool === "shape" && (
          <div className="shape-picker">
            {shapeKinds.map((shape) => (
              <button
                key={shape.value}
                className={store.shapeKind === shape.value ? "active" : ""}
                onClick={() => store.setShapeKind(shape.value)}
              >
                {shape.label}
              </button>
            ))}
          </div>
        )}
        {activeTool === "text" && (
          <>
            <div className="shape-picker">
              <button className={textMode === "point" ? "active" : ""} onClick={() => store.setTextMode("point")}>
                Normal text
              </button>
              <button className={textMode === "paragraph" ? "active" : ""} onClick={() => store.setTextMode("paragraph")}>
                Paragraph text
              </button>
            </div>
            <div className="form-grid compact-grid">
              <label>
                Font
                <select value={textFontFamily} onChange={(event) => store.setTextDefaults({ textFontFamily: event.target.value })}>
                  {fontChoices.map((font) => <option key={font.value} value={font.value}>{font.label}</option>)}
                </select>
              </label>
              <label>
                Size
                <input type="number" min={6} max={300} value={textSize} onChange={(event) => store.setTextDefaults({ textSize: Number(event.target.value) })} />
              </label>
              <label>
                Weight
                <select value={textWeight} onChange={(event) => store.setTextDefaults({ textWeight: event.target.value })}>
                  {weightChoices.map((weight) => <option key={weight.value} value={weight.value}>{weight.label}</option>)}
                </select>
              </label>
              <label>
                Style
                <select value={textFontStyle} onChange={(event) => store.setTextDefaults({ textFontStyle: event.target.value as "normal" | "italic" })}>
                  <option value="normal">Normal</option>
                  <option value="italic">Italic</option>
                </select>
              </label>
              <label>
                Align
                <select value={textAlign} onChange={(event) => store.setTextDefaults({ textAlign: event.target.value as CanvasTextAlign })}>
                  {alignChoices.map((align) => <option key={align.value} value={align.value}>{align.label}</option>)}
                </select>
              </label>
              <label>
                Color
                <input type="color" value={store.foregroundColor} onChange={(event) => store.setForegroundColor(event.target.value)} />
              </label>
            </div>
            <SliderField label="Line height" min={0.6} max={3} step={0.05} value={textLineHeight} onChange={(value) => store.setTextDefaults({ textLineHeight: value })} format={(value) => `${value.toFixed(2)}x`} />
            <SliderField label="Tracking" min={-20} max={80} step={1} value={textLetterSpacing} onChange={(value) => store.setTextDefaults({ textLetterSpacing: value })} format={(value) => `${value}px`} />
            <ToggleField label="Underline" checked={textUnderline} onChange={() => store.setTextDefaults({ textUnderline: !textUnderline })} />
            <SliderField label="Text opacity" min={0.01} max={1} step={0.01} value={store.colorOpacity} onChange={store.setColorOpacity} format={(value) => `${Math.round(value * 100)}%`} />
          </>
        )}
        {activeTool === "gradient" && (
          <div className="shape-picker">
            <button className={gradientMode === "linear" ? "active" : ""} onClick={() => store.setGradientMode("linear")}>
              Linear
            </button>
            <button className={gradientMode === "radial" ? "active" : ""} onClick={() => store.setGradientMode("radial")}>
              Radial
            </button>
          </div>
        )}
        {(activeTool === "crop" || selection) && (
          <div className="selection-summary">
            <span>{selection ? `${Math.round(selection.width)} x ${Math.round(selection.height)}` : "No selection"}</span>
            <button className="secondary-button" onClick={() => void applyCrop()}><Crop size={16} /> Apply crop</button>
            <button className="text-button" onClick={() => store.setSelection(null)}>Deselect</button>
          </div>
        )}
      </section>

      <section className="property-card">
        <header className="subpanel-heading">
          <h3>Canvas view</h3>
        </header>
        <SliderField label="Zoom" min={0.05} max={4} step={0.01} value={view.zoom} onChange={(zoom) => store.setView({ zoom })} format={(value) => `${Math.round(value * 100)}%`} />
        <SliderField label="Rotation" min={-180} max={180} value={view.rotation} onChange={(rotation) => store.setView({ rotation })} format={(value) => `${value}°`} />
        <SliderField label="Workspace brightness" min={0.55} max={1} step={0.01} value={view.brightness} onChange={(brightness) => store.setView({ brightness })} format={(value) => `${Math.round(value * 100)}%`} />
        <div className="icon-row">
          <button className="icon-button" onClick={store.fitCanvas} aria-label="Fit canvas"><Maximize2 size={17} /></button>
          <button className="icon-button" onClick={store.actualSize} aria-label="Actual size"><Scan size={17} /></button>
          <button className="icon-button" onClick={() => store.rotateCanvas(-15)} aria-label="Rotate left"><RotateCcw size={17} /></button>
          <button className="icon-button" onClick={() => store.rotateCanvas(15)} aria-label="Rotate right"><RotateCw size={17} /></button>
          <button className="icon-button" onClick={store.toggleFlipPreview} aria-label="Flip preview"><FlipHorizontal2 size={17} /></button>
          <button className="icon-button" onClick={store.toggleGrid} aria-label="Toggle grid"><Grid3X3 size={17} /></button>
        </div>
        <ToggleField label="Rulers" checked={view.showRulers} onChange={store.toggleRulers} />
        <ToggleField label="Guides" checked={view.showGuides} onChange={store.toggleGuides} />
        <ToggleField label="Snap" checked={view.snap} onChange={store.toggleSnap} />
      </section>

      <section className="property-card">
        <header className="subpanel-heading">
          <h3>Canvas size</h3>
        </header>
        <div className="form-grid compact-grid">
          <label>
            Width
            <input type="number" min={1} value={canvasWidth} onChange={(event) => setCanvasWidth(Number(event.target.value))} />
          </label>
          <label>
            Height
            <input type="number" min={1} value={canvasHeight} onChange={(event) => setCanvasHeight(Number(event.target.value))} />
          </label>
        </div>
        <button className="secondary-button" onClick={() => void applyCanvasSize()}>Apply canvas size</button>
      </section>

      {selectedLayer && (
        <section className="property-card">
          <header className="subpanel-heading">
            <div>
              <p className="eyebrow">Layer transform</p>
              <h3>{selectedLayer.name}</h3>
            </div>
          </header>
          <div className="form-grid compact-grid">
            <label>
              X
              <input type="number" value={selectedLayer.offsetX} onChange={(event) => store.updateLayer(selectedLayer.id, { offsetX: Number(event.target.value) }, "Layer moved")} />
            </label>
            <label>
              Y
              <input type="number" value={selectedLayer.offsetY} onChange={(event) => store.updateLayer(selectedLayer.id, { offsetY: Number(event.target.value) }, "Layer moved")} />
            </label>
            <label>
              Scale X
              <input type="number" step={0.05} value={selectedLayer.scaleX} onChange={(event) => store.updateLayer(selectedLayer.id, { scaleX: Number(event.target.value) }, "Layer scaled")} />
            </label>
            <label>
              Scale Y
              <input type="number" step={0.05} value={selectedLayer.scaleY} onChange={(event) => store.updateLayer(selectedLayer.id, { scaleY: Number(event.target.value) }, "Layer scaled")} />
            </label>
            <label>
              Rotation
              <input type="number" value={selectedLayer.rotation} onChange={(event) => store.updateLayer(selectedLayer.id, { rotation: Number(event.target.value) }, "Layer rotated")} />
            </label>
          </div>
          {selectedLayer.text && (
            <>
              <div className="shape-picker">
                <button
                  className={(selectedLayer.text.mode ?? "paragraph") === "point" ? "active" : ""}
                  onClick={() => store.updateLayer(selectedLayer.id, { text: { ...selectedLayer.text!, mode: "point" } }, "Text mode changed")}
                >
                  Normal text
                </button>
                <button
                  className={(selectedLayer.text.mode ?? "paragraph") === "paragraph" ? "active" : ""}
                  onClick={() => store.updateLayer(selectedLayer.id, { text: { ...selectedLayer.text!, mode: "paragraph" } }, "Text mode changed")}
                >
                  Paragraph text
                </button>
              </div>
              <label className="inline-field">
                Text
                <textarea value={selectedLayer.text.content} onChange={(event) => store.updateLayer(selectedLayer.id, { text: { ...selectedLayer.text!, content: event.target.value } }, "Text edited")} />
              </label>
              <div className="form-grid compact-grid">
                <label>
                  Font
                  <select value={selectedLayer.text.fontFamily} onChange={(event) => store.updateLayer(selectedLayer.id, { text: { ...selectedLayer.text!, fontFamily: event.target.value } }, "Text font changed")}>
                    {fontChoices.map((font) => <option key={font.value} value={font.value}>{font.label}</option>)}
                  </select>
                </label>
                <label>
                  Size
                  <input type="number" min={6} max={300} value={selectedLayer.text.size} onChange={(event) => store.updateLayer(selectedLayer.id, { text: { ...selectedLayer.text!, size: Number(event.target.value) } }, "Text size changed")} />
                </label>
                <label>
                  Weight
                  <select value={selectedLayer.text.weight} onChange={(event) => store.updateLayer(selectedLayer.id, { text: { ...selectedLayer.text!, weight: event.target.value } }, "Text weight changed")}>
                    {weightChoices.map((weight) => <option key={weight.value} value={weight.value}>{weight.label}</option>)}
                  </select>
                </label>
                <label>
                  Style
                  <select value={selectedLayer.text.fontStyle ?? "normal"} onChange={(event) => store.updateLayer(selectedLayer.id, { text: { ...selectedLayer.text!, fontStyle: event.target.value as "normal" | "italic" } }, "Text style changed")}>
                    <option value="normal">Normal</option>
                    <option value="italic">Italic</option>
                  </select>
                </label>
                <label>
                  Align
                  <select value={selectedLayer.text.align} onChange={(event) => store.updateLayer(selectedLayer.id, { text: { ...selectedLayer.text!, align: event.target.value as CanvasTextAlign } }, "Text alignment changed")}>
                    {alignChoices.map((align) => <option key={align.value} value={align.value}>{align.label}</option>)}
                  </select>
                </label>
                <label>
                  Color
                  <input type="color" value={selectedLayer.text.color} onChange={(event) => store.updateLayer(selectedLayer.id, { text: { ...selectedLayer.text!, color: event.target.value } }, "Text color changed")} />
                </label>
                <label>
                  Box width
                  <input type="number" min={1} value={Math.round(selectedLayer.text.width)} onChange={(event) => store.updateLayer(selectedLayer.id, { text: { ...selectedLayer.text!, width: Number(event.target.value) } }, "Text box changed")} />
                </label>
                <label>
                  Box height
                  <input type="number" min={1} value={Math.round(selectedLayer.text.height)} onChange={(event) => store.updateLayer(selectedLayer.id, { text: { ...selectedLayer.text!, height: Number(event.target.value) } }, "Text box changed")} />
                </label>
              </div>
              <SliderField label="Line height" min={0.6} max={3} step={0.05} value={selectedLayer.text.lineHeight} onChange={(lineHeight) => store.updateLayer(selectedLayer.id, { text: { ...selectedLayer.text!, lineHeight } }, "Text leading changed")} format={(value) => `${value.toFixed(2)}x`} />
              <SliderField label="Tracking" min={-20} max={80} step={1} value={selectedLayer.text.letterSpacing} onChange={(letterSpacing) => store.updateLayer(selectedLayer.id, { text: { ...selectedLayer.text!, letterSpacing } }, "Text tracking changed")} format={(value) => `${value}px`} />
              <SliderField label="Text opacity" min={0.01} max={1} step={0.01} value={selectedLayer.text.opacity} onChange={(opacity) => store.updateLayer(selectedLayer.id, { text: { ...selectedLayer.text!, opacity } }, "Text opacity changed")} format={(value) => `${Math.round(value * 100)}%`} />
              <ToggleField label="Underline" checked={Boolean(selectedLayer.text.underline)} onChange={() => store.updateLayer(selectedLayer.id, { text: { ...selectedLayer.text!, underline: !selectedLayer.text!.underline } }, "Text underline changed")} />
            </>
          )}
        </section>
      )}
    </section>
  );
}
