import { useMemo, useState } from "react";
import { Brush, FileImage, FolderOpen, ImagePlus, LayoutTemplate, Plus, Trash2 } from "lucide-react";
import { canvasTemplates } from "../data/templates";
import { useAppStore } from "../stores/appStore";
import type { Unit } from "../types/app";
import { unitToPixels } from "../utils/canvasMath";
import { getProjectFromDb, deleteProjectFromDb } from "../utils/storage";
import { Modal } from "./Modal";
import { ToggleField } from "./Controls";

export function WelcomeScreen() {
  const store = useAppStore();
  const recentArtworks = useAppStore((state) => state.recentArtworks);
  const customOpen = useAppStore((state) => state.customCanvasOpen);
  const templatesByCategory = useMemo(
    () =>
      canvasTemplates.reduce<Record<string, typeof canvasTemplates>>((groups, template) => {
        groups[template.category] = [...(groups[template.category] ?? []), template];
        return groups;
      }, {}),
    []
  );

  const openRecent = async (id: string) => {
    const project = await getProjectFromDb(id);
    if (project) store.openProject(project);
    else store.addToast({ type: "warning", title: "Artwork unavailable", body: "The recent file is no longer in browser storage." });
  };

  const deleteRecent = async (id: string) => {
    await deleteProjectFromDb(id);
    store.setRecentArtworks(recentArtworks.filter((artwork) => artwork.id !== id));
  };

  return (
    <main className="welcome-screen">
      <section className="welcome-hero">
        <div className="brand-lockup large">
          <span className="brand-mark"><Brush size={24} /></span>
          <span>CanvasFlow</span>
        </div>
        <h1>Start drawing with a clean, responsive studio.</h1>
        <p>Choose a template, reopen local artwork, or import an image as a layer.</p>
        <div className="welcome-actions">
          <button className="primary-button" onClick={() => store.createNewProject(canvasTemplates[0])}>
            <Plus size={18} /> New artwork
          </button>
          <button className="secondary-button" onClick={() => window.dispatchEvent(new Event("canvasflow:open-import"))}>
            <FolderOpen size={18} /> Open artwork
          </button>
          <button className="secondary-button" onClick={() => window.dispatchEvent(new Event("canvasflow:open-import"))}>
            <ImagePlus size={18} /> Import image
          </button>
        </div>
      </section>

      <section className="welcome-grid">
        <div className="welcome-column">
          <header className="section-heading">
            <div>
              <p className="eyebrow">Templates</p>
              <h2>New canvas</h2>
            </div>
            <button className="text-button" onClick={store.openCustomCanvas}>
              Custom size
            </button>
          </header>
          {Object.entries(templatesByCategory).map(([category, templates]) => (
            <div key={category} className="template-group">
              <h3>{category}</h3>
              <div className="template-grid">
                {templates.map((template) => (
                  <button key={template.id} className="template-card" onClick={() => store.createNewProject(template)}>
                    <span className="template-ratio" style={{ aspectRatio: `${template.width} / ${template.height}` }}>
                      <LayoutTemplate size={20} />
                    </span>
                    <strong>{template.name}</strong>
                    <small>
                      {template.width} x {template.height}
                    </small>
                  </button>
                ))}
              </div>
            </div>
          ))}
          <button className="template-card custom-template" onClick={store.openCustomCanvas}>
            <span className="template-ratio"><Plus size={20} /></span>
            <strong>Custom Size</strong>
            <small>Pixels, inches, centimetres, or millimetres</small>
          </button>
        </div>

        <aside className="welcome-column recent-column">
          <header className="section-heading">
            <div>
              <p className="eyebrow">Local files</p>
              <h2>Recent artworks</h2>
            </div>
          </header>
          {recentArtworks.length ? (
            <div className="recent-list">
              {recentArtworks.map((artwork) => (
                <article className="recent-card" key={artwork.id}>
                  <button className="recent-preview" onClick={() => void openRecent(artwork.id)} aria-label={`Open ${artwork.title}`}>
                    {artwork.thumbnail ? <img src={artwork.thumbnail} alt="" /> : <FileImage size={28} />}
                  </button>
                  <div>
                    <strong>{artwork.title}</strong>
                    <span>
                      {artwork.width} x {artwork.height}
                    </span>
                  </div>
                  <button className="icon-button ghost" aria-label={`Delete ${artwork.title}`} onClick={() => void deleteRecent(artwork.id)}>
                    <Trash2 size={16} />
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-state compact">
              <FileImage size={30} />
              <strong>No recent artworks</strong>
              <p>Saved CanvasFlow files will appear here automatically.</p>
            </div>
          )}
        </aside>
      </section>
      <CustomCanvasDialog open={customOpen} onClose={store.closeCustomCanvas} />
    </main>
  );
}

function CustomCanvasDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const createNewProject = useAppStore((state) => state.createNewProject);
  const [width, setWidth] = useState(2048);
  const [height, setHeight] = useState(2048);
  const [unit, setUnit] = useState<Unit>("px");
  const [dpi, setDpi] = useState(300);
  const [background, setBackground] = useState("#ffffff");
  const [transparent, setTransparent] = useState(false);
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");

  const create = () => {
    const pixelWidth = unitToPixels(width, unit, dpi);
    const pixelHeight = unitToPixels(height, unit, dpi);
    createNewProject(
      {
        id: "custom",
        name: "Custom Artwork",
        width: orientation === "landscape" ? Math.max(pixelWidth, pixelHeight) : Math.min(pixelWidth, pixelHeight),
        height: orientation === "landscape" ? Math.min(pixelWidth, pixelHeight) : Math.max(pixelWidth, pixelHeight),
        dpi,
        category: "Custom"
      },
      { background, transparent }
    );
  };

  return (
    <Modal title="Custom canvas" description="Choose canvas dimensions, DPI, and background." open={open} onClose={onClose}>
      <div className="form-grid">
        <label>
          Width
          <input type="number" min={1} value={width} onChange={(event) => setWidth(Number(event.target.value))} />
        </label>
        <label>
          Height
          <input type="number" min={1} value={height} onChange={(event) => setHeight(Number(event.target.value))} />
        </label>
        <label>
          Unit
          <select value={unit} onChange={(event) => setUnit(event.target.value as Unit)}>
            <option value="px">Pixels</option>
            <option value="in">Inches</option>
            <option value="cm">Centimetres</option>
            <option value="mm">Millimetres</option>
          </select>
        </label>
        <label>
          DPI
          <input type="number" min={72} value={dpi} onChange={(event) => setDpi(Number(event.target.value))} />
        </label>
        <label>
          Background
          <input type="color" value={background} onChange={(event) => setBackground(event.target.value)} />
        </label>
        <label>
          Orientation
          <select value={orientation} onChange={(event) => setOrientation(event.target.value as "portrait" | "landscape")}>
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </select>
        </label>
      </div>
      <ToggleField label="Transparent background" checked={transparent} onChange={setTransparent} />
      <footer className="modal-actions">
        <button className="secondary-button" onClick={onClose}>Cancel</button>
        <button className="primary-button" onClick={create}>Create canvas</button>
      </footer>
    </Modal>
  );
}
