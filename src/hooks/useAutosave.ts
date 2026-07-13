import { useEffect, useRef } from "react";
import { useAppStore } from "../stores/appStore";
import { getRecentArtworks, saveProjectToDb } from "../utils/storage";

export const useAutosave = () => {
  const project = useAppStore((state) => state.project);
  const autosaveStatus = useAppStore((state) => state.autosaveStatus);
  const frequency = useAppStore((state) => state.settings.autosaveFrequency);
  const markSaving = useAppStore((state) => state.markSaving);
  const markSaved = useAppStore((state) => state.markSaved);
  const markSaveError = useAppStore((state) => state.markSaveError);
  const setRecentArtworks = useAppStore((state) => state.setRecentArtworks);
  const addToast = useAppStore((state) => state.addToast);
  const lastProjectId = useRef<string | null>(null);

  useEffect(() => {
    void getRecentArtworks().then(setRecentArtworks).catch(() => setRecentArtworks([]));
  }, [setRecentArtworks]);

  useEffect(() => {
    if (!project) return;
    lastProjectId.current = project.id;
    if (autosaveStatus !== "unsaved") return;

    const timer = window.setTimeout(() => {
      markSaving();
      saveProjectToDb(project)
        .then(async () => {
          markSaved();
          setRecentArtworks(await getRecentArtworks());
        })
        .catch((error: unknown) => {
          markSaveError();
          addToast({
            type: "error",
            title: "Autosave failed",
            body: error instanceof Error ? error.message : "Browser storage could not save this artwork."
          });
        });
    }, Math.max(3, frequency) * 1000);

    return () => window.clearTimeout(timer);
  }, [addToast, autosaveStatus, frequency, markSaveError, markSaved, markSaving, project, setRecentArtworks]);

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (autosaveStatus !== "unsaved") return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [autosaveStatus]);
};
