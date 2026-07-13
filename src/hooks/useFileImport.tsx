import { useCallback, useEffect, useRef } from "react";
import { useAppStore } from "../stores/appStore";

const supportedImageTypes = new Set(["image/png", "image/jpeg", "image/jpg", "image/webp", "image/svg+xml"]);

const readAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read file"));
    reader.readAsDataURL(file);
  });

const readAsText = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read file"));
    reader.readAsText(file);
  });

const loadImageSize = (src: string): Promise<{ width: number; height: number }> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth || image.width, height: image.naturalHeight || image.height });
    image.onerror = () => reject(new Error("Image could not be decoded"));
    image.src = src;
  });

const sanitizeSvg = async (file: File): Promise<string> => {
  const text = await readAsText(file);
  const lowered = text.toLowerCase();
  if (lowered.includes("<script") || lowered.includes("javascript:") || lowered.includes("<foreignobject")) {
    throw new Error("That SVG contains unsupported active content.");
  }
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
};

export const useFileImport = () => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const store = useAppStore();

  const importFile = useCallback(
    async (file: File) => {
      try {
        if (file.name.toLowerCase().endsWith(".canvasflow")) {
          const text = await readAsText(file);
          store.importProjectFile(JSON.parse(text));
          return;
        }

        if (!supportedImageTypes.has(file.type)) {
          store.addToast({ type: "warning", title: "Unsupported import", body: `${file.name} is not a PNG, JPEG, WebP, SVG, or CanvasFlow file.` });
          return;
        }

        const dataUrl = file.type === "image/svg+xml" ? await sanitizeSvg(file) : await readAsDataUrl(file);
        const size = await loadImageSize(dataUrl);
        if (!useAppStore.getState().project) {
          store.createNewProject({
            id: "imported-image",
            name: file.name.replace(/\.[^.]+$/, "") || "Imported Image",
            width: Math.max(1, size.width),
            height: Math.max(1, size.height),
            dpi: 144,
            category: "Imported"
          });
        }
        store.addImageLayer(dataUrl, file.name, file.type, size.width, size.height);
        store.addToast({ type: "success", title: "Image imported", body: file.name });
      } catch (error) {
        store.addToast({ type: "error", title: "Import failed", body: error instanceof Error ? error.message : "The file could not be imported." });
      }
    },
    [store]
  );

  const importFiles = useCallback(
    (files: FileList | File[]) => {
      Array.from(files).forEach((file) => {
        void importFile(file);
      });
    },
    [importFile]
  );

  const openImportDialog = useCallback(() => {
    inputRef.current?.click();
  }, []);

  useEffect(() => {
    const open = () => openImportDialog();
    const paste = (event: ClipboardEvent) => {
      if (event.clipboardData?.files.length) importFiles(event.clipboardData.files);
    };
    const drop = (event: DragEvent) => {
      if (!event.dataTransfer?.files.length) return;
      event.preventDefault();
      importFiles(event.dataTransfer.files);
    };
    const dragOver = (event: DragEvent) => {
      if (event.dataTransfer) event.preventDefault();
    };
    window.addEventListener("canvasflow:open-import", open);
    window.addEventListener("paste", paste);
    window.addEventListener("drop", drop);
    window.addEventListener("dragover", dragOver);
    return () => {
      window.removeEventListener("canvasflow:open-import", open);
      window.removeEventListener("paste", paste);
      window.removeEventListener("drop", drop);
      window.removeEventListener("dragover", dragOver);
    };
  }, [importFiles, openImportDialog]);

  const input = (
    <input
      ref={inputRef}
      type="file"
      className="visually-hidden"
      accept=".canvasflow,image/png,image/jpeg,image/jpg,image/webp,image/svg+xml"
      multiple
      onChange={(event) => {
        if (event.target.files) importFiles(event.target.files);
        event.currentTarget.value = "";
      }}
    />
  );

  return { input, openImportDialog, importFile };
};
