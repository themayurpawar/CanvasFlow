import { ApplicationShell } from "./ApplicationShell";
import { ErrorBoundary } from "./ErrorBoundary";
import { ExportModal } from "./ExportModal";
import { SettingsModal } from "./SettingsModal";
import { ShortcutModal } from "./ShortcutModal";
import { ToastViewport } from "./ToastViewport";
import { WelcomeScreen } from "./WelcomeScreen";
import { useAutosave } from "../hooks/useAutosave";
import { useFileImport } from "../hooks/useFileImport";
import { useKeyboardShortcuts } from "../hooks/useKeyboardShortcuts";
import { useAppStore } from "../stores/appStore";

export function App() {
  const project = useAppStore((state) => state.project);
  const { input } = useFileImport();
  useAutosave();
  useKeyboardShortcuts();

  return (
    <ErrorBoundary>
      {input}
      {project ? <ApplicationShell /> : <WelcomeScreen />}
      <ExportModal />
      <SettingsModal />
      <ShortcutModal />
      <ToastViewport />
    </ErrorBoundary>
  );
}
