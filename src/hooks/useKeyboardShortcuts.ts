import { useEffect } from "react";
import { useAppStore } from "../stores/appStore";

const isTypingTarget = (target: EventTarget | null): boolean => {
  const element = target as HTMLElement | null;
  if (!element) return false;
  return ["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName) || element.isContentEditable;
};

const isRangeTarget = (target: EventTarget | null): boolean => {
  const element = target as HTMLInputElement | null;
  return element?.tagName === "INPUT" && element.type === "range";
};

const isDecreaseSizeKey = (event: KeyboardEvent): boolean =>
  event.code === "BracketLeft" ||
  event.code === "Minus" ||
  event.code === "NumpadSubtract" ||
  event.code === "Comma" ||
  event.key === "[" ||
  event.key === "{" ||
  event.key === "-" ||
  event.key === "_" ||
  event.key === ",";

const isIncreaseSizeKey = (event: KeyboardEvent): boolean =>
  event.code === "BracketRight" ||
  event.code === "Equal" ||
  event.code === "NumpadAdd" ||
  event.code === "Period" ||
  event.key === "]" ||
  event.key === "}" ||
  event.key === "=" ||
  event.key === "+" ||
  event.key === ".";

export const useKeyboardShortcuts = () => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const decreaseSize = isDecreaseSizeKey(event);
      const increaseSize = isIncreaseSizeKey(event);
      if (isTypingTarget(event.target) && !(isRangeTarget(event.target) && (decreaseSize || increaseSize))) return;
      const store = useAppStore.getState();
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();

      if (mod && key === "z" && event.shiftKey) {
        event.preventDefault();
        store.redo();
        return;
      }
      if (mod && key === "z") {
        event.preventDefault();
        store.undo();
        return;
      }
      if (mod && key === "s" && event.shiftKey) {
        event.preventDefault();
        store.openExport();
        return;
      }
      if (mod && key === "s") {
        event.preventDefault();
        window.dispatchEvent(new Event("canvasflow:save-now"));
        return;
      }
      if (mod && key === "e") {
        event.preventDefault();
        store.openExport();
        return;
      }
      if (mod && key === "a") {
        event.preventDefault();
        const project = store.project;
        if (project) store.setSelection({ x: 0, y: 0, width: project.width, height: project.height, kind: "rectangle" });
        return;
      }
      if (mod && key === "d") {
        event.preventDefault();
        store.setSelection(null);
        return;
      }
      if (mod && key === "j") {
        event.preventDefault();
        store.duplicateLayer();
        return;
      }
      if (key === "delete" || key === "backspace") {
        event.preventDefault();
        store.deleteLayer();
        return;
      }
      if (decreaseSize) {
        event.preventDefault();
        const active = store.brushes.find((brush) => brush.id === store.activeBrushId);
        if (active) store.updateActiveBrushSettings({ size: Math.max(active.settings.minSize, Math.round(active.settings.size - 2)) });
        return;
      }
      if (increaseSize) {
        event.preventDefault();
        const active = store.brushes.find((brush) => brush.id === store.activeBrushId);
        if (active) store.updateActiveBrushSettings({ size: Math.min(active.settings.maxSize, Math.round(active.settings.size + 2)) });
        return;
      }
      if (key === "v" && event.shiftKey) {
        event.preventDefault();
        store.setActiveTool("transform");
        return;
      }
      if (key === "g" && event.shiftKey) {
        event.preventDefault();
        store.setActiveTool("gradient");
        return;
      }

      const toolMap: Record<string, Parameters<typeof store.setActiveTool>[0]> = {
        b: "brush",
        e: "eraser",
        v: "move",
        t: "text",
        i: "eyedropper",
        g: "fill",
        m: "select",
        p: "pen",
        u: "shape",
        l: "line",
        h: "hand",
        z: "zoom"
      };
      if (toolMap[key]) {
        event.preventDefault();
        store.setActiveTool(toolMap[key]);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
};
