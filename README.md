# CanvasFlow

CanvasFlow is a browser-based drawing and painting app built with React, TypeScript, Vite, HTML5 Canvas, Zustand, IndexedDB, and open-source icons.

## Run locally

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
```

## Publish with GitHub Pages

1. Create a new GitHub repository named something like `canvasflow`.
2. Upload this project to the repository. Do not upload `node_modules` or `dist`.
3. In the GitHub repository, open **Settings > Pages**.
4. Set **Build and deployment > Source** to **GitHub Actions**.
5. Push or upload the files to the `main` branch.
6. Open the **Actions** tab and wait for **Deploy CanvasFlow to GitHub Pages** to finish.
7. Use the Pages link GitHub shows, usually:

```text
https://your-username.github.io/canvasflow/
```

Each visitor's artwork is saved in their own browser storage. It does not sync between users.

## Tests

```bash
npm test
```

## Keyboard shortcuts

- `B`: Brush
- `E`: Eraser
- `V`: Move
- `T`: Text
- `I`: Eyedropper
- `G`: Fill
- `M`: Select
- `H`: Pan
- `Z`: Zoom
- `[` / `]`, `-` / `=`, or `,` / `.`: Decrease or increase brush size
- `Ctrl/Cmd + Z`: Undo
- `Ctrl/Cmd + Shift + Z`: Redo
- `Ctrl/Cmd + S`: Save
- `Ctrl/Cmd + Shift + S`: Save a copy
- `Ctrl/Cmd + E`: Export
- `Ctrl/Cmd + A`: Select all
- `Ctrl/Cmd + D`: Deselect
- `Ctrl/Cmd + J`: Duplicate layer
- `Delete` / `Backspace`: Delete the selected layer or object
- `Space`: Temporary pan while held

## Features

- Layer-based raster drawing with separate layer buffers
- Pressure-aware brush and eraser strokes with smoothing and stabilization
- Brush library, favorites, recent brushes, duplication, renaming, deletion, and brush studio controls
- Color panel with HEX/RGB/HSL editing, opacity, swatches, palettes, recent colors, and eyedropper
- Image import by file picker, drag-and-drop, and paste
- Shape, line, text, fill, crop, selection, transform, pan, and zoom tools
- IndexedDB autosave, manual save, recent artwork list, native `.canvasflow` project export/import
- PNG, JPEG, WebP, BMP, SVG, PDF, and project export
- History panel with undo/redo snapshots and action restore
- Responsive desktop/tablet UI with accessible controls and reduced-motion support
