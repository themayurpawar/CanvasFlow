import { Plus, Pipette, RefreshCcw, Repeat2, Save, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useAppStore } from "../stores/appStore";
import { hexToRgba, hslToRgb, rgbToHsl, rgbaToHex } from "../utils/colors";
import { SliderField } from "../components/Controls";

export function ColorPanel() {
  const store = useAppStore();
  const rgba = useMemo(() => hexToRgba(store.foregroundColor, store.colorOpacity), [store.foregroundColor, store.colorOpacity]);
  const hsl = useMemo(() => rgbToHsl(rgba), [rgba]);
  const activePalette = store.palettes.find((palette) => palette.id === store.activePaletteId) ?? store.palettes[0];
  const [paletteName, setPaletteName] = useState("Custom Palette");

  const setRgb = (channel: "r" | "g" | "b", value: number) => {
    store.setForegroundColor(rgbaToHex({ ...rgba, [channel]: value }));
  };

  const setHsl = (channel: "h" | "s" | "l", value: number) => {
    const next = { ...hsl, [channel]: channel === "h" ? value : value / 100 };
    store.setForegroundColor(rgbaToHex(hslToRgb(next.h, next.s, next.l, store.colorOpacity)));
  };

  return (
    <section className="panel-stack color-panel">
      <header className="panel-heading">
        <div>
          <p className="eyebrow">Color</p>
          <h2>Color system</h2>
        </div>
        <button className="icon-button" onClick={() => store.setActiveTool("eyedropper")} aria-label="Use eyedropper">
          <Pipette size={18} />
        </button>
      </header>

      <div className="color-hero">
        <label className="color-wheel">
          <input type="color" value={store.foregroundColor} onChange={(event) => store.setForegroundColor(event.target.value)} aria-label="Color wheel" />
          <span style={{ background: store.foregroundColor }} />
        </label>
        <div className="color-current">
          <button className="swatch-large foreground" style={{ background: store.foregroundColor }} onClick={() => store.addSwatch(store.foregroundColor)} aria-label="Save foreground swatch" />
          <button className="swatch-large background" style={{ background: store.backgroundColor }} onClick={store.switchForegroundBackground} aria-label="Switch foreground and background" />
          <div className="compact-actions">
            <button className="icon-button ghost" onClick={store.switchForegroundBackground} aria-label="Switch colors"><Repeat2 size={16} /></button>
            <button className="icon-button ghost" onClick={store.resetColors} aria-label="Reset colors"><RefreshCcw size={16} /></button>
          </div>
        </div>
      </div>

      <label className="saturation-square" style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hsl.h} 100% 50%))` }}>
        <span style={{ left: `${hsl.s * 100}%`, top: `${100 - hsl.l * 100}%` }} />
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(hsl.s * 100)}
          onChange={(event) => setHsl("s", Number(event.target.value))}
          aria-label="Saturation"
        />
      </label>

      <SliderField label="Hue" min={0} max={360} value={hsl.h} onChange={(value) => setHsl("h", value)} format={(value) => `${value}°`} />
      <SliderField label="Lightness" min={0} max={100} value={Math.round(hsl.l * 100)} onChange={(value) => setHsl("l", value)} format={(value) => `${value}%`} />
      <SliderField label="Opacity" min={0} max={1} step={0.01} value={store.colorOpacity} onChange={store.setColorOpacity} format={(value) => `${Math.round(value * 100)}%`} />

      <div className="form-grid compact-grid">
        <label>
          HEX
          <input value={store.foregroundColor} onChange={(event) => store.setForegroundColor(event.target.value.startsWith("#") ? event.target.value : `#${event.target.value}`)} />
        </label>
        <label>
          R
          <input type="number" min={0} max={255} value={rgba.r} onChange={(event) => setRgb("r", Number(event.target.value))} />
        </label>
        <label>
          G
          <input type="number" min={0} max={255} value={rgba.g} onChange={(event) => setRgb("g", Number(event.target.value))} />
        </label>
        <label>
          B
          <input type="number" min={0} max={255} value={rgba.b} onChange={(event) => setRgb("b", Number(event.target.value))} />
        </label>
        <label>
          H
          <input type="number" min={0} max={360} value={hsl.h} onChange={(event) => setHsl("h", Number(event.target.value))} />
        </label>
        <label>
          S
          <input type="number" min={0} max={100} value={Math.round(hsl.s * 100)} onChange={(event) => setHsl("s", Number(event.target.value))} />
        </label>
        <label>
          L
          <input type="number" min={0} max={100} value={Math.round(hsl.l * 100)} onChange={(event) => setHsl("l", Number(event.target.value))} />
        </label>
      </div>

      <section className="swatch-section">
        <header className="subpanel-heading">
          <h3>Recent colors</h3>
        </header>
        <div className="swatch-grid">
          {store.recentColors.map((color) => (
            <button key={color} className="swatch-button" style={{ background: color }} onClick={() => store.setForegroundColor(color)} aria-label={`Use ${color}`} />
          ))}
          <button className="swatch-button transparent" onClick={() => store.setColorOpacity(0)} aria-label="Use transparent color" />
        </div>
      </section>

      <section className="swatch-section">
        <header className="subpanel-heading">
          <div>
            <p className="eyebrow">Palettes</p>
            <h3>{activePalette?.name ?? "Palette"}</h3>
          </div>
          <button className="icon-button ghost" onClick={() => store.addSwatch(store.foregroundColor)} aria-label="Save swatch"><Save size={16} /></button>
        </header>
        <select value={store.activePaletteId} onChange={(event) => useAppStore.setState({ activePaletteId: event.target.value })}>
          {store.palettes.map((palette) => (
            <option value={palette.id} key={palette.id}>{palette.name}</option>
          ))}
        </select>
        <div className="swatch-grid">
          {activePalette?.colors.map((color) => (
            <button key={color} className="swatch-button" style={{ background: color }} onClick={() => store.setForegroundColor(color)} aria-label={`Use ${color}`} />
          ))}
        </div>
        <div className="inline-tools">
          <input value={paletteName} onChange={(event) => setPaletteName(event.target.value)} aria-label="New palette name" />
          <button className="icon-button" onClick={() => store.addPalette(paletteName, [store.foregroundColor])} aria-label="Create palette"><Plus size={16} /></button>
          <button className="icon-button" onClick={() => activePalette && store.renamePalette(activePalette.id, paletteName)} aria-label="Rename palette"><Save size={16} /></button>
          <button className="icon-button" onClick={() => activePalette && store.deletePalette(activePalette.id)} aria-label="Delete custom palette"><Trash2 size={16} /></button>
        </div>
      </section>
    </section>
  );
}
