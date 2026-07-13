import { Brush, ChevronRight, Clock, Layers, SlidersHorizontal, SwatchBook, Wrench } from "lucide-react";
import type { InspectorTab } from "../types/app";
import { useAppStore } from "../stores/appStore";
import { BrushPanel } from "../panels/BrushPanel";
import { ColorPanel } from "../panels/ColorPanel";
import { HistoryPanel } from "../panels/HistoryPanel";
import { LayersPanel } from "../panels/LayersPanel";
import { PropertiesPanel } from "../panels/PropertiesPanel";

const tabs: Array<{ id: InspectorTab; label: string; icon: typeof Brush }> = [
  { id: "brushes", label: "Brushes", icon: Brush },
  { id: "layers", label: "Layers", icon: Layers },
  { id: "color", label: "Color", icon: SwatchBook },
  { id: "properties", label: "Properties", icon: SlidersHorizontal },
  { id: "history", label: "History", icon: Clock }
];

export function RightInspector() {
  const active = useAppStore((state) => state.inspectorTab);
  const collapsed = useAppStore((state) => state.rightPanelCollapsed);
  const setInspectorTab = useAppStore((state) => state.setInspectorTab);
  const toggleRightPanel = useAppStore((state) => state.toggleRightPanel);

  return (
    <aside className={`right-inspector${collapsed ? " collapsed" : ""}`} aria-label="Inspector">
      <div className="inspector-tabs" role="tablist" aria-label="Inspector tabs">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button key={tab.id} role="tab" aria-selected={active === tab.id} className={active === tab.id ? "active" : ""} onClick={() => setInspectorTab(tab.id)} title={tab.label}>
              <Icon size={18} />
              <span>{tab.label}</span>
            </button>
          );
        })}
        <button className="collapse-button" onClick={toggleRightPanel} aria-label={collapsed ? "Expand inspector" : "Collapse inspector"}>
          {collapsed ? <Wrench size={18} /> : <ChevronRight size={18} />}
        </button>
      </div>
      {!collapsed && (
        <div className="inspector-body">
          {active === "brushes" && <BrushPanel />}
          {active === "layers" && <LayersPanel />}
          {active === "color" && <ColorPanel />}
          {active === "properties" && <PropertiesPanel />}
          {active === "history" && <HistoryPanel />}
        </div>
      )}
    </aside>
  );
}
