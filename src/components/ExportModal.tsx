import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Modal } from "./Modal";
import { SliderField, ToggleField } from "./Controls";
import { defaultExportOptions, useAppStore } from "../stores/appStore";
import type { ExportOptions } from "../types/app";
import { exportProject } from "../utils/exporters";

export function ExportModal() {
  const project = useAppStore((state) => state.project);
  const open = useAppStore((state) => state.exportOpen);
  const close = useAppStore((state) => state.closeExport);
  const addToast = useAppStore((state) => state.addToast);
  const [options, setOptions] = useState<ExportOptions | null>(project ? defaultExportOptions(project) : null);

  useEffect(() => {
    if (project) setOptions(defaultExportOptions(project));
  }, [project?.id, project?.width, project?.height, project?.title, project]);

  if (!project || !options) return null;

  const update = <K extends keyof ExportOptions>(key: K, value: ExportOptions[K]) => setOptions((current) => (current ? { ...current, [key]: value } : current));

  const runExport = async () => {
    try {
      await exportProject(project, options);
      addToast({ type: "success", title: "Export complete", body: `${options.fileName}.${options.format}` });
      close();
    } catch (error) {
      addToast({ type: "error", title: "Export failed", body: error instanceof Error ? error.message : "The browser could not export this artwork." });
    }
  };

  return (
    <Modal title="Export artwork" description="Choose format, size, quality, and background options." open={open} onClose={close} wide>
      <div className="form-grid">
        <label>
          File name
          <input value={options.fileName} onChange={(event) => update("fileName", event.target.value)} />
        </label>
        <label>
          Format
          <select value={options.format} onChange={(event) => update("format", event.target.value as ExportOptions["format"])}>
            <option value="png">PNG</option>
            <option value="jpeg">JPEG</option>
            <option value="webp">WebP</option>
            <option value="bmp">BMP</option>
            <option value="svg">SVG</option>
            <option value="pdf">PDF</option>
            <option value="canvasflow">CanvasFlow project</option>
          </select>
        </label>
        <label>
          Width
          <input type="number" min={1} value={options.width} onChange={(event) => update("width", Number(event.target.value))} />
        </label>
        <label>
          Height
          <input type="number" min={1} value={options.height} onChange={(event) => update("height", Number(event.target.value))} />
        </label>
        <label>
          Scale
          <select value={options.scale} onChange={(event) => update("scale", Number(event.target.value) as ExportOptions["scale"])}>
            <option value={1}>1x</option>
            <option value={2}>2x</option>
            <option value={3}>3x</option>
          </select>
        </label>
        <label>
          PDF page size
          <select value={options.pdfPageSize} onChange={(event) => update("pdfPageSize", event.target.value as ExportOptions["pdfPageSize"])}>
            <option value="canvas">Canvas</option>
            <option value="a4">A4</option>
            <option value="letter">Letter</option>
          </select>
        </label>
        <label>
          PDF orientation
          <select value={options.pdfOrientation} onChange={(event) => update("pdfOrientation", event.target.value as ExportOptions["pdfOrientation"])}>
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </select>
        </label>
      </div>
      {(options.format === "jpeg" || options.format === "webp") && (
        <SliderField label="Quality" min={0.1} max={1} step={0.01} value={options.quality} onChange={(quality) => update("quality", quality)} format={(value) => `${Math.round(value * 100)}%`} />
      )}
      <div className="toggle-grid">
        <ToggleField label="Transparent background" checked={options.transparent} onChange={(value) => update("transparent", value)} />
        <ToggleField label="Include background" checked={options.includeBackground} onChange={(value) => update("includeBackground", value)} />
        <ToggleField label="Flatten layers" checked={options.flattenLayers} onChange={(value) => update("flattenLayers", value)} />
      </div>
      <footer className="modal-actions">
        <button className="secondary-button" onClick={close}>Cancel</button>
        <button className="primary-button" onClick={() => void runExport()}><Download size={17} /> Export</button>
      </footer>
    </Modal>
  );
}
