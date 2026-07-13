import { Keyboard } from "lucide-react";
import { Modal } from "./Modal";
import { useAppStore } from "../stores/appStore";

const shortcuts = [
  ["B", "Brush"],
  ["E", "Eraser"],
  ["V", "Move"],
  ["Shift + V", "Transform"],
  ["T", "Text"],
  ["I", "Eyedropper"],
  ["G", "Fill bucket"],
  ["Shift + G", "Gradient"],
  ["M", "Selection"],
  ["P", "Pen tool"],
  ["U", "Shape tool"],
  ["L", "Line tool"],
  ["H", "Hand tool"],
  ["Z", "Zoom"],
  ["Ctrl/Cmd + Z", "Undo"],
  ["Ctrl/Cmd + Shift + Z", "Redo"],
  ["Ctrl/Cmd + S", "Save"],
  ["Ctrl/Cmd + Shift + S", "Save as / export"],
  ["Ctrl/Cmd + E", "Export"],
  ["Ctrl/Cmd + A", "Select all"],
  ["Ctrl/Cmd + D", "Deselect"],
  ["Ctrl/Cmd + J", "Duplicate layer"],
  ["Delete / Backspace", "Delete selected layer"],
  ["Spacebar", "Temporary pan"],
  ["[ / ]", "Brush size down / up"],
  ["- / =", "Brush size down / up"],
  [", / .", "Brush size down / up"]
];

export function ShortcutModal() {
  const open = useAppStore((state) => state.shortcutsOpen);
  const close = useAppStore((state) => state.closeShortcuts);

  return (
    <Modal title="Keyboard shortcuts" description="Fast controls for macOS, Windows, tablets, and touch laptops." open={open} onClose={close}>
      <div className="shortcut-header">
        <Keyboard size={22} />
        <span>CanvasFlow shortcuts</span>
      </div>
      <dl className="shortcut-list">
        {shortcuts.map(([keys, action]) => (
          <div key={keys}>
            <dt>{keys}</dt>
            <dd>{action}</dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}
