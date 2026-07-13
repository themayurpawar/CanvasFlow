import type { BlendMode } from "../types/app";

export const blendModeToComposite = (blendMode: BlendMode): GlobalCompositeOperation => {
  const map: Record<BlendMode, GlobalCompositeOperation> = {
    normal: "source-over",
    multiply: "multiply",
    screen: "screen",
    overlay: "overlay",
    "soft-light": "soft-light",
    "hard-light": "hard-light",
    darken: "darken",
    lighten: "lighten",
    "color-dodge": "color-dodge",
    "color-burn": "color-burn",
    difference: "difference"
  };
  return map[blendMode] ?? "source-over";
};
