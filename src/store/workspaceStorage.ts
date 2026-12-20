import {
  DEFAULT_CRATE,
  DEFAULT_PREFERENCES,
  SAMPLE_BOX_TYPES,
  SAMPLE_PLACED_BOXES,
} from "../constants/defaults";
import type {
  CrateDimensions,
  PlacedBox,
  ThemeMode,
  WorkspaceData,
  WorkspaceMeta,
} from "../types/packing";
import { makeId } from "./packingActions";

const WORKSPACES_INDEX_KEY = "crate-workspaces";
const WORKSPACE_KEY_PREFIX = "crate-workspace:";
const LEGACY_WORKSPACE_KEY = "crate-workspace";
const THEME_STORAGE_KEY = "crate-theme";

function readStorage(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore quota exceeded or restricted storage errors
  }
}

function removeStorage(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore restricted storage errors
  }
}

export function applyThemeClass(theme: ThemeMode): void {
  if (typeof document !== "undefined") {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }
}

export function loadGlobalTheme(): ThemeMode {
  const saved = readStorage(THEME_STORAGE_KEY);
  return saved === "dark" ? "dark" : "light";
}

export function saveGlobalTheme(theme: ThemeMode): void {
  applyThemeClass(theme);
  writeStorage(THEME_STORAGE_KEY, theme);
}

export function getMaxBoxLayer(placedBoxes: PlacedBox[]): number {
  let max = 1;
  for (const b of placedBoxes) {
    if (b.layer > max) max = b.layer;
  }
  return max;
}

export function normalizePlacedBoxes(boxes: PlacedBox[]): PlacedBox[] {
  return boxes.map((b) => ({
    ...b,
    layer:
      typeof b.layer === "number" && Number.isInteger(b.layer) && b.layer >= 1
        ? b.layer
        : 1,
  }));
}

export function isValidCrate(value: unknown): value is CrateDimensions {
  if (!value || typeof value !== "object") return false;
  const c = value as Record<string, unknown>;
  return (
    typeof c.l === "number" &&
    Number.isFinite(c.l) &&
    typeof c.w === "number" &&
    Number.isFinite(c.w) &&
    typeof c.h === "number" &&
    Number.isFinite(c.h)
  );
}

export function createSampleWorkspaceData(theme?: ThemeMode): WorkspaceData {
  return {
    crate: { ...DEFAULT_CRATE },
    boxTypes: SAMPLE_BOX_TYPES.map((b) => ({ ...b })),
    placedBoxes: SAMPLE_PLACED_BOXES.map((p) => ({ ...p })),
    preferences: {
      ...DEFAULT_PREFERENCES,
      theme: theme ?? loadGlobalTheme(),
    },
    sidebarOpen: true,
    layerCount: 1,
    activeLayer: 1,
    viewLayer: null,
  };
}

export function createBlankWorkspaceData(theme?: ThemeMode): WorkspaceData {
  return {
    crate: { ...DEFAULT_CRATE },
    boxTypes: [],
    placedBoxes: [],
    preferences: {
      ...DEFAULT_PREFERENCES,
      theme: theme ?? loadGlobalTheme(),
    },
    sidebarOpen: true,
    layerCount: 1,
    activeLayer: 1,
    viewLayer: null,
  };
}

export function normalizeWorkspaceData(
  raw: unknown,
  fallback?: WorkspaceData,
): WorkspaceData {
  const base = fallback ?? createBlankWorkspaceData();
  if (!raw || typeof raw !== "object") return base;

  const obj = raw as Partial<WorkspaceData>;
  const placedBoxes = Array.isArray(obj.placedBoxes)
    ? normalizePlacedBoxes(obj.placedBoxes)
    : base.placedBoxes;
  const boxTypes = Array.isArray(obj.boxTypes) ? obj.boxTypes : base.boxTypes;
  const layerCount = Math.max(
    1,
    typeof obj.layerCount === "number" && Number.isInteger(obj.layerCount)
      ? obj.layerCount
      : base.layerCount,
    getMaxBoxLayer(placedBoxes),
  );
  const activeLayer = Math.max(
    1,
    Math.min(
      layerCount,
      typeof obj.activeLayer === "number" && Number.isInteger(obj.activeLayer)
        ? obj.activeLayer
        : base.activeLayer,
    ),
  );
  const viewLayer =
    typeof obj.viewLayer === "number" &&
    Number.isInteger(obj.viewLayer) &&
    obj.viewLayer >= 1
      ? Math.min(layerCount, obj.viewLayer)
      : null;

  return {
    crate: isValidCrate(obj.crate) ? obj.crate : base.crate,
    boxTypes,
    placedBoxes,
    preferences:
      obj.preferences && typeof obj.preferences === "object"
        ? { ...DEFAULT_PREFERENCES, ...obj.preferences }
        : base.preferences,
    sidebarOpen:
      typeof obj.sidebarOpen === "boolean" ? obj.sidebarOpen : base.sidebarOpen,
    layerCount,
    activeLayer,
    viewLayer,
  };
}

function buildMeta(
  id: string,
  name: string,
  data: WorkspaceData,
  updatedAt = Date.now(),
): WorkspaceMeta {
  const totalRequired = data.boxTypes.reduce((sum, bt) => sum + bt.quantity, 0);
  return {
    id,
    name,
    updatedAt,
    crate: { ...data.crate },
    placedCount: data.placedBoxes.length,
    totalRequired,
  };
}

function writeWorkspaceIndex(list: WorkspaceMeta[]): void {
  writeStorage(WORKSPACES_INDEX_KEY, JSON.stringify(list));
}

function initWorkspacesIfNeeded(): WorkspaceMeta[] {
  const rawIndex = readStorage(WORKSPACES_INDEX_KEY);
  if (rawIndex !== null) {
    try {
      const parsed = JSON.parse(rawIndex);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item): item is WorkspaceMeta =>
            Boolean(item) &&
            typeof item === "object" &&
            typeof item.id === "string" &&
            typeof item.name === "string",
        );
      }
    } catch {
      // Fall through to re-initialize
    }
  }

  // Migrate legacy single workspace if present
  const rawLegacy = readStorage(LEGACY_WORKSPACE_KEY);
  if (rawLegacy) {
    try {
      const parsed = JSON.parse(rawLegacy) as
        | { state?: unknown }
        | Record<string, unknown>;
      const legacyState =
        parsed && typeof parsed === "object" && "state" in parsed
          ? parsed.state
          : parsed;
      const data = normalizeWorkspaceData(
        legacyState,
        createSampleWorkspaceData(),
      );
      const id = makeId("ws");
      const meta = buildMeta(id, "DEFAULT CRATE", data);
      saveGlobalTheme(data.preferences.theme);
      writeStorage(`${WORKSPACE_KEY_PREFIX}${id}`, JSON.stringify(data));
      writeWorkspaceIndex([meta]);
      return [meta];
    } catch {
      // Ignore invalid legacy data and seed default
    }
  }

  const id = makeId("ws");
  const sample = createSampleWorkspaceData();
  const meta = buildMeta(id, "SAMPLE CRATE", sample);
  writeStorage(`${WORKSPACE_KEY_PREFIX}${id}`, JSON.stringify(sample));
  writeWorkspaceIndex([meta]);
  return [meta];
}

export function listWorkspaces(): WorkspaceMeta[] {
  return initWorkspacesIfNeeded().sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getWorkspaceMeta(id: string): WorkspaceMeta | null {
  return initWorkspacesIfNeeded().find((w) => w.id === id) ?? null;
}

export function loadWorkspaceData(id: string): WorkspaceData | null {
  const meta = getWorkspaceMeta(id);
  if (!meta) return null;

  const raw = readStorage(`${WORKSPACE_KEY_PREFIX}${id}`);
  if (!raw) {
    const fresh = createBlankWorkspaceData();
    writeStorage(`${WORKSPACE_KEY_PREFIX}${id}`, JSON.stringify(fresh));
    return fresh;
  }

  try {
    return normalizeWorkspaceData(JSON.parse(raw), createBlankWorkspaceData());
  } catch {
    return createBlankWorkspaceData();
  }
}

export function saveWorkspaceData(id: string, data: WorkspaceData): void {
  const list = initWorkspacesIfNeeded();
  const idx = list.findIndex((w) => w.id === id);
  if (idx === -1) return;

  writeStorage(`${WORKSPACE_KEY_PREFIX}${id}`, JSON.stringify(data));
  list[idx] = buildMeta(id, list[idx].name, data);
  writeWorkspaceIndex(list);
}

export function createWorkspace(name?: string): WorkspaceMeta {
  const list = initWorkspacesIfNeeded();
  const cleanName =
    name?.trim().toUpperCase() || `WORKSPACE ${list.length + 1}`;
  const id = makeId("ws");
  const data = createBlankWorkspaceData();
  const meta = buildMeta(id, cleanName, data);

  writeStorage(`${WORKSPACE_KEY_PREFIX}${id}`, JSON.stringify(data));
  writeWorkspaceIndex([meta, ...list]);
  return meta;
}

export function renameWorkspace(
  id: string,
  name: string,
): WorkspaceMeta | null {
  const clean = name.trim().toUpperCase();
  if (!clean) return null;
  const list = initWorkspacesIfNeeded();
  const idx = list.findIndex((w) => w.id === id);
  if (idx === -1) return null;

  const updated: WorkspaceMeta = {
    ...list[idx],
    name: clean,
    updatedAt: Date.now(),
  };
  list[idx] = updated;
  writeWorkspaceIndex(list);
  return updated;
}

export function deleteWorkspace(id: string): void {
  const list = initWorkspacesIfNeeded().filter((w) => w.id !== id);
  writeWorkspaceIndex(list);
  removeStorage(`${WORKSPACE_KEY_PREFIX}${id}`);
}
