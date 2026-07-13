import { useEffect, useRef, useState } from "react";
import {
  Brush,
  ChevronDown,
  Download,
  Expand,
  FilePlus2,
  FolderOpen,
  Grid3X3,
  HelpCircle,
  Layers,
  Maximize2,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  Settings,
  Undo2,
  UserCircle2,
  ZoomIn,
  ZoomOut
} from "lucide-react";
import { defaultTemplate } from "../data/templates";
import { useAppStore } from "../stores/appStore";
import { getRecentArtworks, saveProjectToDb } from "../utils/storage";

type MenuId = "file" | "edit" | "view" | "canvas" | "help" | null;

export function TopToolbar() {
  const store = useAppStore();
  const project = useAppStore((state) => state.project);
  const autosaveStatus = useAppStore((state) => state.autosaveStatus);
  const view = useAppStore((state) => state.view);
  const [openMenu, setOpenMenu] = useState<MenuId>(null);
  const toolbarRef = useRef<HTMLElement | null>(null);

  const saveNow = async () => {
    if (!project) return;
    store.markSaving();
    try {
      await saveProjectToDb(project);
      store.markSaved();
      store.setRecentArtworks(await getRecentArtworks());
      store.addToast({ type: "success", title: "Saved", body: project.title });
    } catch (error) {
      store.markSaveError();
      store.addToast({ type: "error", title: "Save failed", body: error instanceof Error ? error.message : "Browser storage could not save this file." });
    }
  };

  useEffect(() => {
    const onSave = () => {
      void saveNow();
    };
    window.addEventListener("canvasflow:save-now", onSave);
    return () => window.removeEventListener("canvasflow:save-now", onSave);
  });

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!toolbarRef.current?.contains(event.target as Node | null)) setOpenMenu(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenu]);

  if (!project) return null;

  const menuButton = (id: Exclude<MenuId, null>, label: string) => (
    <button className="menu-button" onClick={() => setOpenMenu(openMenu === id ? null : id)} aria-expanded={openMenu === id}>
      {label}
      <ChevronDown size={14} />
    </button>
  );

  const run = (action: () => void) => {
    action();
    setOpenMenu(null);
  };

  const fullscreen = () => {
    if (!document.fullscreenElement) void document.documentElement.requestFullscreen();
    else void document.exitFullscreen();
  };

  return (
    <header className="top-toolbar" ref={toolbarRef}>
      <div className="toolbar-left">
        <div className="brand-lockup">
          <span className="brand-mark"><Brush size={18} /></span>
          <span>CanvasFlow</span>
        </div>
        <nav className="menu-bar" aria-label="Application menus">
          <div className="menu-root">
            {menuButton("file", "File")}
            {openMenu === "file" && (
              <div className="menu-popover">
                <button onClick={() => run(() => store.createNewProject(defaultTemplate))}><FilePlus2 size={15} /> New artwork</button>
                <button onClick={() => run(() => window.dispatchEvent(new Event("canvasflow:open-import")))}><FolderOpen size={15} /> Open or import</button>
                <button onClick={() => run(() => void saveNow())}><Save size={15} /> Save</button>
                <button onClick={() => run(store.openExport)}><Download size={15} /> Export</button>
              </div>
            )}
          </div>
          <div className="menu-root">
            {menuButton("edit", "Edit")}
            {openMenu === "edit" && (
              <div className="menu-popover">
                <button onClick={() => run(store.undo)} disabled={store.historyIndex <= 0}><Undo2 size={15} /> Undo</button>
                <button onClick={() => run(store.redo)} disabled={store.historyIndex >= store.history.length - 1}><Redo2 size={15} /> Redo</button>
                <button onClick={() => run(() => store.duplicateLayer())}><Layers size={15} /> Duplicate layer</button>
                <button onClick={() => run(() => store.deleteLayer())}>Delete selected layer</button>
                <button onClick={() => run(() => store.setSelection(null))}>Deselect</button>
              </div>
            )}
          </div>
          <div className="menu-root">
            {menuButton("view", "View")}
            {openMenu === "view" && (
              <div className="menu-popover">
                <button onClick={() => run(() => store.zoomBy(0.15))}><ZoomIn size={15} /> Zoom in</button>
                <button onClick={() => run(() => store.zoomBy(-0.15))}><ZoomOut size={15} /> Zoom out</button>
                <button onClick={() => run(store.fitCanvas)}><Maximize2 size={15} /> Fit to screen</button>
                <button onClick={() => run(store.actualSize)}>100% view</button>
                <button onClick={() => run(store.toggleGrid)}><Grid3X3 size={15} /> {view.showGrid ? "Hide grid" : "Show grid"}</button>
                <button onClick={() => run(store.toggleRulers)}>Toggle rulers</button>
                <button onClick={() => run(store.toggleGuides)}>Toggle guides</button>
              </div>
            )}
          </div>
          <div className="menu-root">
            {menuButton("canvas", "Canvas")}
            {openMenu === "canvas" && (
              <div className="menu-popover">
                <button onClick={() => run(() => store.rotateCanvas(-15))}><RotateCcw size={15} /> Rotate left</button>
                <button onClick={() => run(() => store.rotateCanvas(15))}><RotateCw size={15} /> Rotate right</button>
                <button onClick={() => run(() => store.setView({ rotation: 0 }))}>Reset rotation</button>
                <button onClick={() => run(store.toggleFlipPreview)}>Flip preview</button>
                <button onClick={() => run(store.toggleSnap)}>Toggle snap</button>
              </div>
            )}
          </div>
          <div className="menu-root">
            {menuButton("help", "Help")}
            {openMenu === "help" && (
              <div className="menu-popover">
                <button onClick={() => run(store.openShortcuts)}><HelpCircle size={15} /> Keyboard shortcuts</button>
                <button onClick={() => run(() => store.addToast({ type: "info", title: "CanvasFlow", body: "Version 0.1.0" }))}>About CanvasFlow</button>
              </div>
            )}
          </div>
        </nav>
      </div>

      <div className="toolbar-center">
        <button className="icon-button" onClick={store.undo} disabled={store.historyIndex <= 0} aria-label="Undo">
          <Undo2 size={17} />
        </button>
        <button className="icon-button" onClick={store.redo} disabled={store.historyIndex >= store.history.length - 1} aria-label="Redo">
          <Redo2 size={17} />
        </button>
        <input
          className="title-input"
          value={project.title}
          aria-label="Artwork title"
          onChange={(event) => store.renameArtwork(event.target.value)}
        />
        <span className={`autosave-pill autosave-${autosaveStatus}`}>{autosaveStatus === "saved" ? "Saved" : autosaveStatus === "saving" ? "Saving" : autosaveStatus === "error" ? "Save issue" : "Unsaved changes"}</span>
        <span className="zoom-pill">{Math.round(view.zoom * 100)}%</span>
      </div>

      <div className="toolbar-right">
        <button className="secondary-button small-button" onClick={store.openExport}>
          <Download size={16} /> Export
        </button>
        <button className="icon-button" onClick={() => void saveNow()} aria-label="Save">
          <Save size={17} />
        </button>
        <button className="icon-button" onClick={fullscreen} aria-label="Fullscreen">
          <Expand size={17} />
        </button>
        <button className="icon-button" onClick={store.openSettings} aria-label="Settings">
          <Settings size={17} />
        </button>
        <button className="icon-button profile-button" onClick={store.openSettings} aria-label="Profile and settings">
          <UserCircle2 size={19} />
        </button>
      </div>
    </header>
  );
}
