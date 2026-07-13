import { RotateCcw, Settings } from "lucide-react";
import { Modal } from "./Modal";
import { SliderField, ToggleField } from "./Controls";
import { useAppStore } from "../stores/appStore";

export function SettingsModal() {
  const open = useAppStore((state) => state.settingsOpen);
  const close = useAppStore((state) => state.closeSettings);
  const settings = useAppStore((state) => state.settings);
  const setSettings = useAppStore((state) => state.setSettings);
  const resetSettings = useAppStore((state) => state.resetSettings);

  return (
    <Modal title="Settings" description="Tune the interface, drawing behavior, autosave, and performance." open={open} onClose={close} wide>
      <div className="settings-grid">
        <section className="property-card">
          <header className="subpanel-heading"><h3>Interface</h3></header>
          <SliderField label="Interface scale" min={0.85} max={1.25} step={0.05} value={settings.interfaceScale} onChange={(interfaceScale) => setSettings({ interfaceScale })} format={(value) => `${Math.round(value * 100)}%`} />
          <label className="inline-field">
            Theme
            <select value={settings.theme} onChange={(event) => setSettings({ theme: event.target.value as "light" | "dark" })}>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
          <label className="inline-field">
            Canvas background
            <input type="color" value={settings.canvasBackground} onChange={(event) => setSettings({ canvasBackground: event.target.value })} />
          </label>
          <ToggleField label="Left-handed interface" checked={settings.leftHanded} onChange={(leftHanded) => setSettings({ leftHanded })} />
          <label className="inline-field">
            Toolbar position
            <select value={settings.toolbarPosition} onChange={(event) => setSettings({ toolbarPosition: event.target.value as "left" | "right" | "bottom" })}>
              <option value="left">Left</option>
              <option value="right">Right</option>
              <option value="bottom">Bottom</option>
            </select>
          </label>
        </section>
        <section className="property-card">
          <header className="subpanel-heading"><h3>Drawing</h3></header>
          <label className="inline-field">
            Brush cursor
            <select value={settings.brushCursor} onChange={(event) => setSettings({ brushCursor: event.target.value as "ring" | "crosshair" | "dot" })}>
              <option value="ring">Ring</option>
              <option value="crosshair">Crosshair</option>
              <option value="dot">Dot</option>
            </select>
          </label>
          <ToggleField label="Touch gestures" checked={settings.touchGestures} onChange={(touchGestures) => setSettings({ touchGestures })} />
          <ToggleField label="Stylus pressure" checked={settings.stylusPressure} onChange={(stylusPressure) => setSettings({ stylusPressure })} />
          <ToggleField label="Performance mode" checked={settings.performanceMode} onChange={(performanceMode) => setSettings({ performanceMode })} />
        </section>
        <section className="property-card">
          <header className="subpanel-heading"><h3>Saving and history</h3></header>
          <SliderField label="Autosave frequency" min={3} max={120} value={settings.autosaveFrequency} onChange={(autosaveFrequency) => setSettings({ autosaveFrequency })} format={(value) => `${value}s`} />
          <SliderField label="History limit" min={10} max={120} value={settings.historyLimit} onChange={(historyLimit) => setSettings({ historyLimit })} format={(value) => `${value}`} />
          <button className="secondary-button" onClick={resetSettings}><RotateCcw size={16} /> Reset all settings</button>
        </section>
        <section className="property-card">
          <header className="subpanel-heading"><h3>Shortcuts</h3></header>
          <p className="muted-copy">Shortcut reference is available from Help and can stay open while you draw.</p>
          <button className="primary-button" onClick={useAppStore.getState().openShortcuts}><Settings size={16} /> Open shortcuts</button>
        </section>
      </div>
    </Modal>
  );
}
