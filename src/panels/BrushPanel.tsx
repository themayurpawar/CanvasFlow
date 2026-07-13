import { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Heart, RotateCcw, Save, Search, SlidersHorizontal, Trash2 } from "lucide-react";
import { brushCategories } from "../data/brushes";
import { useAppStore } from "../stores/appStore";
import type { BrushPreset } from "../types/app";
import { SliderField } from "../components/Controls";

function BrushPreview({ brush, color }: { brush: BrushPreset; color: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = color;
    ctx.lineCap = brush.settings.hardness > 0.85 ? "square" : "round";
    ctx.lineJoin = "round";
    ctx.globalAlpha = brush.settings.opacity;
    ctx.lineWidth = Math.max(2, Math.min(18, brush.settings.size * 0.42));
    ctx.beginPath();
    ctx.moveTo(10, 34);
    ctx.bezierCurveTo(34, 8, 64, 56, 112, 26);
    ctx.stroke();
    if (brush.settings.grainIntensity > 0.1 || brush.settings.scatter > 0.1) {
      ctx.globalAlpha = 0.3;
      for (let index = 0; index < 45; index += 1) {
        ctx.fillRect(Math.random() * canvas.width, Math.random() * canvas.height, 1.5, 1.5);
      }
    }
  }, [brush, color]);

  return <canvas ref={ref} width={128} height={52} className="brush-preview" aria-hidden="true" />;
}

export function BrushPanel() {
  const store = useAppStore();
  const activeBrush = store.brushes.find((brush) => brush.id === store.activeBrushId) ?? store.brushes[0];
  const [studioOpen, setStudioOpen] = useState(true);

  const filtered = useMemo(() => {
    const query = store.brushQuery.trim().toLowerCase();
    return store.brushes.filter((brush) => {
      const categoryOk =
        store.brushCategory === "All" ||
        brush.category === store.brushCategory ||
        (store.brushCategory === "Favorites" && brush.favorite) ||
        (store.brushCategory === "Recent" && brush.recent);
      const queryOk = !query || brush.name.toLowerCase().includes(query) || brush.category.toLowerCase().includes(query);
      return categoryOk && queryOk;
    });
  }, [store.brushCategory, store.brushQuery, store.brushes]);

  return (
    <section className="panel-stack">
      <header className="panel-heading">
        <div>
          <p className="eyebrow">Library</p>
          <h2>Brushes</h2>
        </div>
        <button className="icon-button" onClick={() => setStudioOpen((value) => !value)} aria-label="Toggle Brush Studio">
          <SlidersHorizontal size={18} />
        </button>
      </header>

      <label className="search-field">
        <Search size={16} />
        <input placeholder="Search brushes" value={store.brushQuery} onChange={(event) => store.setBrushQuery(event.target.value)} />
      </label>

      <div className="category-scroll" role="list" aria-label="Brush categories">
        {brushCategories.map((category) => (
          <button key={category} className={store.brushCategory === category ? "active" : ""} onClick={() => store.setBrushCategory(category)}>
            {category}
          </button>
        ))}
      </div>

      {filtered.length ? (
        <div className="brush-grid">
          {filtered.map((brush) => (
            <article key={brush.id} className={`brush-card${brush.id === activeBrush.id ? " active" : ""}`}>
              <button className="brush-main" onClick={() => store.setActiveBrush(brush.id)} aria-label={`Select ${brush.name}`}>
                <BrushPreview brush={brush} color={store.foregroundColor} />
                <span>
                  <strong>{brush.name}</strong>
                  <small>{brush.category}{brush.recent ? " · recent" : ""}</small>
                </span>
              </button>
              <button className={`icon-button ghost small${brush.favorite ? " active" : ""}`} onClick={() => store.toggleFavoriteBrush(brush.id)} aria-label={`Favorite ${brush.name}`}>
                <Heart size={15} />
              </button>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state compact">
          <Search size={28} />
          <strong>No brushes found</strong>
          <p>Try another search or category.</p>
        </div>
      )}

      {studioOpen && activeBrush && (
        <section className="brush-studio">
          <header className="subpanel-heading">
            <div>
              <p className="eyebrow">Brush Studio</p>
              <h3>{activeBrush.name}</h3>
            </div>
            <div className="compact-actions">
              <button className="icon-button ghost" onClick={store.duplicateActiveBrush} aria-label="Duplicate brush"><Copy size={16} /></button>
              <button className="icon-button ghost" onClick={store.resetActiveBrushSettings} aria-label="Reset brush"><RotateCcw size={16} /></button>
              <button className="icon-button ghost" onClick={store.deleteActiveBrush} aria-label="Delete custom brush"><Trash2 size={16} /></button>
            </div>
          </header>
          <BrushPreview brush={activeBrush} color={store.foregroundColor} />
          <label className="inline-field">
            Name
            <input value={activeBrush.name} onChange={(event) => store.renameActiveBrush(event.target.value)} />
          </label>
          <SliderField label="Size" min={1} max={220} value={activeBrush.settings.size} onChange={(size) => store.updateActiveBrushSettings({ size })} format={(value) => `${value}px`} />
          <SliderField label="Minimum size" min={1} max={120} value={activeBrush.settings.minSize} onChange={(minSize) => store.updateActiveBrushSettings({ minSize })} format={(value) => `${value}px`} />
          <SliderField label="Maximum size" min={8} max={320} value={activeBrush.settings.maxSize} onChange={(maxSize) => store.updateActiveBrushSettings({ maxSize })} format={(value) => `${value}px`} />
          <SliderField label="Opacity" min={0.01} max={1} step={0.01} value={activeBrush.settings.opacity} onChange={(opacity) => store.updateActiveBrushSettings({ opacity })} format={(value) => `${Math.round(value * 100)}%`} />
          <SliderField label="Flow" min={0.01} max={1} step={0.01} value={activeBrush.settings.flow} onChange={(flow) => store.updateActiveBrushSettings({ flow })} format={(value) => `${Math.round(value * 100)}%`} />
          <SliderField label="Spacing" min={0.01} max={1} step={0.01} value={activeBrush.settings.spacing} onChange={(spacing) => store.updateActiveBrushSettings({ spacing })} format={(value) => `${Math.round(value * 100)}%`} />
          <SliderField label="Stabilisation" min={0} max={1} step={0.01} value={activeBrush.settings.stabilisation} onChange={(stabilisation) => store.updateActiveBrushSettings({ stabilisation })} format={(value) => `${Math.round(value * 100)}%`} />
          <SliderField label="Streamline" min={0} max={1} step={0.01} value={activeBrush.settings.streamline} onChange={(streamline) => store.updateActiveBrushSettings({ streamline })} format={(value) => `${Math.round(value * 100)}%`} />
          <SliderField label="Taper start" min={0} max={1} step={0.01} value={activeBrush.settings.taperStart} onChange={(taperStart) => store.updateActiveBrushSettings({ taperStart })} format={(value) => `${Math.round(value * 100)}%`} />
          <SliderField label="Taper end" min={0} max={1} step={0.01} value={activeBrush.settings.taperEnd} onChange={(taperEnd) => store.updateActiveBrushSettings({ taperEnd })} format={(value) => `${Math.round(value * 100)}%`} />
          <SliderField label="Pressure size" min={0} max={1} step={0.01} value={activeBrush.settings.pressureSize} onChange={(pressureSize) => store.updateActiveBrushSettings({ pressureSize })} format={(value) => `${Math.round(value * 100)}%`} />
          <SliderField label="Pressure opacity" min={0} max={1} step={0.01} value={activeBrush.settings.pressureOpacity} onChange={(pressureOpacity) => store.updateActiveBrushSettings({ pressureOpacity })} format={(value) => `${Math.round(value * 100)}%`} />
          <SliderField label="Angle" min={-180} max={180} value={activeBrush.settings.angle} onChange={(angle) => store.updateActiveBrushSettings({ angle })} format={(value) => `${value}°`} />
          <SliderField label="Rotation" min={-180} max={180} value={activeBrush.settings.rotation} onChange={(rotation) => store.updateActiveBrushSettings({ rotation })} format={(value) => `${value}°`} />
          <SliderField label="Scatter" min={0} max={1} step={0.01} value={activeBrush.settings.scatter} onChange={(scatter) => store.updateActiveBrushSettings({ scatter })} format={(value) => `${Math.round(value * 100)}%`} />
          <SliderField label="Jitter" min={0} max={1} step={0.01} value={activeBrush.settings.jitter} onChange={(jitter) => store.updateActiveBrushSettings({ jitter })} format={(value) => `${Math.round(value * 100)}%`} />
          <SliderField label="Hardness" min={0} max={1} step={0.01} value={activeBrush.settings.hardness} onChange={(hardness) => store.updateActiveBrushSettings({ hardness })} format={(value) => `${Math.round(value * 100)}%`} />
          <SliderField label="Grain intensity" min={0} max={1} step={0.01} value={activeBrush.settings.grainIntensity} onChange={(grainIntensity) => store.updateActiveBrushSettings({ grainIntensity })} format={(value) => `${Math.round(value * 100)}%`} />
          <SliderField label="Texture scale" min={0.25} max={4} step={0.05} value={activeBrush.settings.textureScale} onChange={(textureScale) => store.updateActiveBrushSettings({ textureScale })} format={(value) => `${value.toFixed(2)}x`} />
          <SliderField label="Wetness" min={0} max={1} step={0.01} value={activeBrush.settings.wetness} onChange={(wetness) => store.updateActiveBrushSettings({ wetness })} format={(value) => `${Math.round(value * 100)}%`} />
          <SliderField label="Smudge strength" min={0} max={1} step={0.01} value={activeBrush.settings.smudgeStrength} onChange={(smudgeStrength) => store.updateActiveBrushSettings({ smudgeStrength })} format={(value) => `${Math.round(value * 100)}%`} />
          <SliderField label="Color variation" min={0} max={1} step={0.01} value={activeBrush.settings.colorVariation} onChange={(colorVariation) => store.updateActiveBrushSettings({ colorVariation })} format={(value) => `${Math.round(value * 100)}%`} />
          <footer className="panel-actions">
            <button className="secondary-button" onClick={store.duplicateActiveBrush}><Copy size={16} /> Save as new</button>
            <button className="primary-button" onClick={() => store.addToast({ type: "success", title: "Brush updated", body: activeBrush.name })}><Save size={16} /> Update current</button>
          </footer>
        </section>
      )}
    </section>
  );
}
