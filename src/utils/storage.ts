import type { CanvasProject, RecentArtwork } from "../types/app";

const DB_NAME = "canvasflow-db";
const DB_VERSION = 1;
const PROJECTS = "projects";
const RECENTS = "recents";

const openDb = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PROJECTS)) db.createObjectStore(PROJECTS, { keyPath: "id" });
      if (!db.objectStoreNames.contains(RECENTS)) db.createObjectStore(RECENTS, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open IndexedDB"));
  });

const requestToPromise = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
  });

export const storageAvailable = (): boolean => typeof indexedDB !== "undefined";

export const saveProjectToDb = async (project: CanvasProject): Promise<void> => {
  if (!storageAvailable()) throw new Error("Browser storage is unavailable");
  const db = await openDb();
  const tx = db.transaction([PROJECTS, RECENTS], "readwrite");
  tx.objectStore(PROJECTS).put(project);
  const recent: RecentArtwork = {
    id: project.id,
    title: project.title,
    width: project.width,
    height: project.height,
    updatedAt: project.updatedAt,
    thumbnail: project.layers.find((layer) => layer.thumbnail)?.thumbnail
  };
  tx.objectStore(RECENTS).put(recent);
  await requestToPromise(tx.objectStore(PROJECTS).get(project.id));
  db.close();
};

export const getProjectFromDb = async (id: string): Promise<CanvasProject | undefined> => {
  const db = await openDb();
  const tx = db.transaction(PROJECTS, "readonly");
  const result = await requestToPromise<CanvasProject | undefined>(tx.objectStore(PROJECTS).get(id));
  db.close();
  return result;
};

export const getRecentArtworks = async (): Promise<RecentArtwork[]> => {
  if (!storageAvailable()) return [];
  const db = await openDb();
  const tx = db.transaction(RECENTS, "readonly");
  const records = await requestToPromise<RecentArtwork[]>(tx.objectStore(RECENTS).getAll());
  db.close();
  return records.sort((a, b) => b.updatedAt - a.updatedAt);
};

export const deleteProjectFromDb = async (id: string): Promise<void> => {
  const db = await openDb();
  const tx = db.transaction([PROJECTS, RECENTS], "readwrite");
  tx.objectStore(PROJECTS).delete(id);
  tx.objectStore(RECENTS).delete(id);
  await requestToPromise(tx.objectStore(RECENTS).get(id));
  db.close();
};

export const preferenceStorage = {
  get<T>(key: string, fallback: T): T {
    try {
      const value = localStorage.getItem(`canvasflow:${key}`);
      return value ? (JSON.parse(value) as T) : fallback;
    } catch {
      return fallback;
    }
  },
  set<T>(key: string, value: T): void {
    localStorage.setItem(`canvasflow:${key}`, JSON.stringify(value));
  }
};
