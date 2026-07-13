import { useRef } from "react";
import {
  Copy,
  Eye,
  EyeOff,
  FolderPlus,
  Group,
  Image,
  Layers,
  Lock,
  LockOpen,
  Plus,
  Rows3,
  Trash2,
  Type
} from "lucide-react";
import { useAppStore } from "../stores/appStore";
import type { BlendMode, Layer } from "../types/app";
import { SliderField } from "../components/Controls";

const blendModes: Array<{ value: BlendMode; label: string }> = [
  { value: "normal", label: "Normal" },
  { value: "multiply", label: "Multiply" },
  { value: "screen", label: "Screen" },
  { value: "overlay", label: "Overlay" },
  { value: "soft-light", label: "Soft Light" },
  { value: "hard-light", label: "Hard Light" },
  { value: "darken", label: "Darken" },
  { value: "lighten", label: "Lighten" },
  { value: "color-dodge", label: "Color Dodge" },
  { value: "color-burn", label: "Color Burn" },
  { value: "difference", label: "Difference" }
];

const typeIcon: Record<Layer["type"], typeof Layers> = {
  raster: Layers,
  image: Image,
  text: Type,
  shape: Rows3,
  group: Group
};

export function LayersPanel() {
  const store = useAppStore();
  const project = useAppStore((state) => state.project);
  const activeMaskLayerId = useAppStore((state) => state.activeMaskLayerId);
  const dragId = useRef<string | null>(null);
  if (!project) return null;

  const selectedId = project.selectedLayerIds[project.selectedLayerIds.length - 1];
  const selectedLayer = project.layers.find((layer) => layer.id === selectedId);
  const selectedLayers = project.layers.filter((layer) => project.selectedLayerIds.includes(layer.id));
  const displayed = [...project.layers].reverse();
  const clipBaseFor = (layer: Layer | undefined) => {
    if (!layer) return null;
    const index = project.layers.findIndex((item) => item.id === layer.id);
    for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
      const candidate = project.layers[cursor];
      if (candidate.clippingMask) continue;
      if (candidate.type === "group" || !candidate.visible) return null;
      return candidate;
    }
    return null;
  };
  const selectedClipBase = clipBaseFor(selectedLayer);
  const layerActsAsClipBase = (layer: Layer) => {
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
  const selectedClipBaseLayer = selectedLayers.find((layer) => layerActsAsClipBase(layer));
  const canMakeIllustratorClip = selectedLayers.length >= 2 && selectedLayers.some((layer) => layer.type !== "group");

  const makeClippingMask = () => {
    if (!selectedLayer) return;

    if (selectedLayers.length >= 2) {
      const usableSelection = project.layers.filter((layer) => project.selectedLayerIds.includes(layer.id) && layer.type !== "group");
      if (usableSelection.length < 2) return;
      const maskLayer = usableSelection[usableSelection.length - 1];
      const insertAt = project.layers.findIndex((layer) => usableSelection.some((selected) => selected.id === layer.id));
      const reordered = project.layers.filter((layer) => !usableSelection.some((selected) => selected.id === layer.id));
      reordered.splice(
        Math.max(0, insertAt),
        0,
        { ...maskLayer, clippingMask: false },
        ...usableSelection
          .filter((layer) => layer.id !== maskLayer.id)
          .map((layer) => ({ ...layer, clippingMask: true }))
      );
      store.replaceCanvas(project.width, project.height, reordered, "Clipping mask made");
      return;
    }

    if (selectedLayer.clippingMask) {
      store.updateLayer(selectedLayer.id, { clippingMask: false }, "Clipping mask released");
      return;
    }

    if (selectedClipBase) {
      store.updateLayer(selectedLayer.id, { clippingMask: true }, "Clipping mask made");
    }
  };

  const releaseClippingMask = () => {
    const selectedIds = new Set(project.selectedLayerIds);
    const releaseIds = new Set(selectedIds);
    if (selectedClipBaseLayer) {
      const baseIndex = project.layers.findIndex((layer) => layer.id === selectedClipBaseLayer.id);
      for (let cursor = baseIndex + 1; cursor < project.layers.length; cursor += 1) {
        const candidate = project.layers[cursor];
        if (!candidate.clippingMask) break;
        releaseIds.add(candidate.id);
      }
    }
    project.layers.forEach((layer) => {
      if (selectedIds.has(layer.id) && layer.clippingMask) releaseIds.add(layer.id);
    });
    const layers = project.layers.map((layer) => (releaseIds.has(layer.id) ? { ...layer, clippingMask: false } : layer));
    store.replaceCanvas(project.width, project.height, layers, "Clipping mask released");
  };
  const clipActionLabel = selectedLayers.length >= 2
    ? "Make clip with top layer"
    : selectedLayer?.clippingMask
      ? `Release from ${selectedClipBase?.name ?? "mask"}`
      : selectedClipBase
        ? `Clip to ${selectedClipBase.name}`
        : "Needs layer below";

  return (
    <section className="panel-stack">
      <header className="panel-heading">
        <div>
          <p className="eyebrow">Stack</p>
          <h2>Layers</h2>
        </div>
        <div className="compact-actions">
          <button className="icon-button" onClick={() => store.addLayer()} aria-label="Add raster layer"><Plus size={17} /></button>
          <button className="icon-button" onClick={store.addGroup} aria-label="Add group"><FolderPlus size={17} /></button>
        </div>
      </header>

      <div className="layer-actions">
        <button onClick={() => store.addLayer()}><Plus size={15} /> Raster</button>
        <button onClick={() => store.addTextLayer("Text")}><Type size={15} /> Text</button>
        <button onClick={() => store.duplicateLayer()}><Copy size={15} /> Duplicate</button>
        <button onClick={() => void store.mergeDown()}><Rows3 size={15} /> Merge down</button>
        <button onClick={() => void store.flattenImage()}><Layers size={15} /> Flatten</button>
        <button onClick={() => store.deleteLayer()}><Trash2 size={15} /> Delete</button>
      </div>

      {project.layers.length ? (
        <div className="layer-list">
          {displayed.map((layer) => {
            const Icon = typeIcon[layer.type];
            const actualIndex = project.layers.findIndex((item) => item.id === layer.id);
            return (
              <article
                key={layer.id}
                className={`layer-item${project.selectedLayerIds.includes(layer.id) ? " active" : ""}${layer.clippingMask ? " clipped" : ""}${layerActsAsClipBase(layer) ? " clip-base" : ""}`}
                draggable
                onDragStart={() => {
                  dragId.current = layer.id;
                }}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  if (dragId.current && dragId.current !== layer.id) store.moveLayerToIndex(dragId.current, actualIndex);
                  dragId.current = null;
                }}
                onClick={(event) => store.selectLayer(layer.id, event.metaKey || event.ctrlKey || event.shiftKey)}
              >
                <button className="icon-button ghost small" onClick={(event) => { event.stopPropagation(); store.toggleLayerVisibility(layer.id); }} aria-label={layer.visible ? "Hide layer" : "Show layer"}>
                  {layer.visible ? <Eye size={15} /> : <EyeOff size={15} />}
                </button>
                <div className="layer-thumbs">
                  <button
                    className={`layer-thumb ${activeMaskLayerId === layer.id ? "" : "active-thumb"}`}
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      store.selectLayer(layer.id);
                      store.setActiveMaskLayer(null);
                    }}
                    aria-label="Edit layer pixels"
                  >
                    {layer.thumbnail ? <img src={layer.thumbnail} alt="" /> : <Icon size={18} />}
                  </button>
                  {layer.mask ? (
                    <button
                      className={`layer-thumb mask-thumb ${activeMaskLayerId === layer.id ? "active-thumb" : ""}`}
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        store.selectLayer(layer.id);
                        store.setActiveMaskLayer(layer.id);
                      }}
                      aria-label="Edit layer mask"
                    >
                      {layer.mask.thumbnail ? <img src={layer.mask.thumbnail} alt="" /> : <span>Mask</span>}
                    </button>
                  ) : (
                    <span className="layer-thumb mask-placeholder" aria-hidden="true" />
                  )}
                </div>
                <input
                  value={layer.name}
                  aria-label="Layer name"
                  onClick={(event) => event.stopPropagation()}
                  onChange={(event) => store.renameLayer(layer.id, event.target.value)}
                />
                <span className="layer-type">{layer.clippingMask ? "clipped" : layerActsAsClipBase(layer) ? "mask" : layer.type}</span>
                <button className="icon-button ghost small" onClick={(event) => { event.stopPropagation(); store.toggleLayerLock(layer.id); }} aria-label={layer.locked ? "Unlock layer" : "Lock layer"}>
                  {layer.locked ? <Lock size={15} /> : <LockOpen size={15} />}
                </button>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty-state compact">
          <Layers size={28} />
          <strong>No layers</strong>
          <p>Create a layer to begin drawing.</p>
        </div>
      )}

      {selectedLayer && (
        <section className="layer-properties">
          <header className="subpanel-heading">
            <div>
              <p className="eyebrow">Selected layer</p>
              <h3>{selectedLayer.name}</h3>
            </div>
          </header>
          <SliderField label="Opacity" min={0} max={1} step={0.01} value={selectedLayer.opacity} onChange={(opacity) => store.setLayerOpacity(selectedLayer.id, opacity)} format={(value) => `${Math.round(value * 100)}%`} />
          <label className="inline-field">
            Blend mode
            <select value={selectedLayer.blendMode} onChange={(event) => store.setLayerBlendMode(selectedLayer.id, event.target.value as BlendMode)}>
              {blendModes.map((mode) => (
                <option key={mode.value} value={mode.value}>{mode.label}</option>
              ))}
            </select>
          </label>
          <div className="layer-actions two">
            <button onClick={() => store.updateLayer(selectedLayer.id, { alphaLock: !selectedLayer.alphaLock }, "Alpha lock changed")}>
              {selectedLayer.alphaLock ? "Alpha lock on" : "Alpha lock"}
            </button>
            <button
              disabled={!selectedLayer.clippingMask && !selectedClipBase && !canMakeIllustratorClip}
              title={
                selectedLayers.length >= 2
                  ? "Uses the top selected layer as the clipping shape, like Illustrator."
                  : selectedClipBase
                    ? `Clip to ${selectedClipBase.name}`
                    : "Move this layer above another visible layer first, or select artwork plus a top mask layer."
              }
              onClick={makeClippingMask}
            >
              {clipActionLabel}
            </button>
            {(selectedLayer.clippingMask || selectedClipBaseLayer) && (
              <button onClick={releaseClippingMask}>Release clipping mask</button>
            )}
            <button onClick={() => store.addLayerMask(selectedLayer.id, true)}>
              {selectedLayer.mask ? "Replace reveal mask" : "Add reveal mask"}
            </button>
            <button onClick={() => store.addLayerMask(selectedLayer.id, false)}>
              {selectedLayer.mask ? "Replace hide mask" : "Add hide mask"}
            </button>
            {selectedLayer.mask && (
              <>
                <button onClick={() => store.setActiveMaskLayer(activeMaskLayerId === selectedLayer.id ? null : selectedLayer.id)}>
                  {activeMaskLayerId === selectedLayer.id ? "Editing mask" : "Edit mask"}
                </button>
                <button onClick={() => store.toggleLayerMask(selectedLayer.id)}>
                  {selectedLayer.mask.enabled ? "Disable mask" : "Enable mask"}
                </button>
                <button onClick={() => store.invertLayerMask(selectedLayer.id)}>Invert mask</button>
                <button onClick={() => store.deleteLayerMask(selectedLayer.id)}>Delete mask</button>
              </>
            )}
            <button onClick={() => store.clearLayer(selectedLayer.id)}>Clear layer</button>
            <button onClick={() => store.copySelectedLayer()}>Copy layer</button>
            <button onClick={() => store.pasteLayer()}>Paste layer</button>
            <button onClick={() => store.duplicateLayer(selectedLayer.id)}>Duplicate group/layer</button>
          </div>
        </section>
      )}
    </section>
  );
}
