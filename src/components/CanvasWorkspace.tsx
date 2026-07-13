import { CanvasStage } from "../canvas/CanvasStage";
import { useAppStore } from "../stores/appStore";

export function CanvasWorkspace() {
  const project = useAppStore((state) => state.project);
  const view = useAppStore((state) => state.view);
  const activeTool = useAppStore((state) => state.activeTool);
  const selectedLayer = project?.layers.find((layer) => layer.id === project.selectedLayerIds[project.selectedLayerIds.length - 1]);

  if (!project) return null;

  return (
    <section className="canvas-workspace" style={{ backgroundColor: `color-mix(in srgb, #eef3f8 ${Math.round(view.brightness * 100)}%, #ffffff)` }}>
      <CanvasStage />
      <footer className="status-bar">
        <span>
          {project.width} x {project.height}
        </span>
        <span>{Math.round(view.zoom * 100)}%</span>
        <span>{selectedLayer?.name ?? "No layer"}</span>
        <span>{activeTool}</span>
        <span>
          X {view.coordinates.x}, Y {view.coordinates.y}
        </span>
      </footer>
    </section>
  );
}
