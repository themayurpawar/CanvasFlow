import { CanvasWorkspace } from "./CanvasWorkspace";
import { ContextControlBar } from "./ContextControlBar";
import { RightInspector } from "./RightInspector";
import { ToolRail } from "./ToolRail";
import { TopToolbar } from "./TopToolbar";
import { useAppStore } from "../stores/appStore";

export function ApplicationShell() {
  const settings = useAppStore((state) => state.settings);
  const rightPanelCollapsed = useAppStore((state) => state.rightPanelCollapsed);

  return (
    <div className={`app-shell theme-${settings.theme}${settings.leftHanded ? " left-handed" : ""}`} style={{ ["--ui-scale" as string]: settings.interfaceScale }}>
      <TopToolbar />
      <ContextControlBar />
      <main className={`studio-layout${rightPanelCollapsed ? " inspector-collapsed" : ""}`}>
        <ToolRail />
        <CanvasWorkspace />
        <RightInspector />
      </main>
    </div>
  );
}
