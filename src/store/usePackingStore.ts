import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  DEFAULT_CRATE,
  DEFAULT_PREFERENCES,
  SAMPLE_BOX_TYPES,
  SAMPLE_PLACED_BOXES,
} from "../constants/defaults";
import type {
  ActiveDragState,
  BoxType,
  CrateDimensions,
  PackingSnapshot,
  PlacedBox,
  ProjectionMode,
  SnapGridValue,
  ThemeMode,
  ViewPreset,
  WorkspacePreferences,
} from "../types/packing";
import {
  applyAddBoxType,
  applyAdjustQty,
  applyCrateResize,
  applyImportCsv,
  applyRotatePlaced,
  applySetQty,
  makeId,
} from "./packingActions";

const MAX_HISTORY = 100;
const WORKSPACE_STORAGE_KEY = "crate-workspace";

export interface PackingStoreState {
  crate: CrateDimensions;
  boxTypes: BoxType[];
  placedBoxes: PlacedBox[];
  undoStack: PackingSnapshot[];
  redoStack: PackingSnapshot[];
  preferences: WorkspacePreferences;
  selectedBoxId: string | null;
  activeDrag: ActiveDragState | null;
  sidebarOpen: boolean;
  cameraPresetTrigger: number;
  captureTrigger: number;
  layerCount: number;
  activeLayer: number;
  viewLayer: number | null;

  setSelectedBoxId: (id: string | null) => void;
  setActiveDrag: (drag: ActiveDragState | null) => void;
  rotateActiveDrag: () => void;
  toggleSidebar: () => void;
  addLayer: () => void;
  setActiveLayer: (layer: number) => void;
  toggleViewLayer: (layer: number) => void;
  setBoxLayer: (boxId: string, layer: number) => void;

  undo: () => void;
  redo: () => void;
  resetWorkspace: () => void;
  unpackAllBoxes: () => void;
  updateCrateDim: (axis: keyof CrateDimensions, value: number) => void;
  addBoxType: (input: Omit<BoxType, "id" | "color">) => void;
  importBoxTypesCsv: (rows: Array<Omit<BoxType, "id" | "color">>) => void;
  renameBoxType: (typeId: string, name: string) => void;
  adjustBoxQuantity: (typeId: string, delta: number) => void;
  setBoxQuantity: (typeId: string, quantity: number) => void;
  placeNewBox: (
    typeId: string,
    x: number,
    y: number,
    z: number,
    rotated: boolean,
  ) => string;
  commitPlacedBoxMove: (
    boxId: string,
    x: number,
    y: number,
    z: number,
    rotated?: boolean,
  ) => void;
  rotateSelectedBox: (boxId?: string) => boolean;
  unpackPlacedBox: (boxId: string) => void;

  setSnapGrid: (val: SnapGridValue) => void;
  toggleSnapSurface: () => void;
  setProjection: (mode: ProjectionMode) => void;
  triggerViewPreset: (preset: ViewPreset) => void;
  triggerCapture: () => void;
  toggleShowPlane: () => void;
  toggleShowCrate: () => void;
  toggleMonochrome: () => void;
  toggleWhiteBoxes: () => void;
  toggleFadeLowerLayers: () => void;
  setOutlineThickness: (val: number) => void;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
}

function getSnapshot(state: PackingStoreState): PackingSnapshot {
  return {
    crate: state.crate,
    boxTypes: state.boxTypes,
    placedBoxes: state.placedBoxes,
  };
}

function commit(
  state: PackingStoreState,
  updater: (snap: PackingSnapshot) => PackingSnapshot,
): Partial<PackingStoreState> {
  const prev = getSnapshot(state);
  const next = updater(prev);
  if (next === prev) return {};
  return {
    crate: next.crate,
    boxTypes: next.boxTypes,
    placedBoxes: next.placedBoxes,
    undoStack: [...state.undoStack.slice(-(MAX_HISTORY - 1)), prev],
    redoStack: [],
  };
}

function applyThemeClass(theme: ThemeMode) {
  if (typeof document !== "undefined") {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }
}

function createDefaultSnapshot(): PackingSnapshot {
  return {
    crate: { ...DEFAULT_CRATE },
    boxTypes: SAMPLE_BOX_TYPES.map((b) => ({ ...b })),
    placedBoxes: SAMPLE_PLACED_BOXES.map((p) => ({ ...p })),
  };
}

function getMaxBoxLayer(placedBoxes: PlacedBox[]): number {
  let max = 1;
  for (const b of placedBoxes) {
    if (b.layer > max) max = b.layer;
  }
  return max;
}

function normalizePlacedBoxes(boxes: PlacedBox[]): PlacedBox[] {
  return boxes.map((b) => ({
    ...b,
    layer:
      typeof b.layer === "number" && Number.isInteger(b.layer) && b.layer >= 1
        ? b.layer
        : 1,
  }));
}

function isValidCrate(value: unknown): value is CrateDimensions {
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

const safeLocalStorage = createJSONStorage(() => {
  if (typeof window === "undefined") {
    throw new Error("localStorage unavailable outside browser");
  }
  return {
    getItem: (name) => {
      try {
        return window.localStorage.getItem(name);
      } catch {
        return null;
      }
    },
    setItem: (name, value) => {
      try {
        window.localStorage.setItem(name, value);
      } catch {
        // Ignore quota exceeded or restricted storage errors
      }
    },
    removeItem: (name) => {
      try {
        window.localStorage.removeItem(name);
      } catch {
        // Ignore restricted storage errors
      }
    },
  };
});

export const usePackingStore = create<PackingStoreState>()(
  persist(
    (set, get) => ({
      ...createDefaultSnapshot(),
      undoStack: [],
      redoStack: [],
      preferences: { ...DEFAULT_PREFERENCES },
      selectedBoxId: null,
      activeDrag: null,
      sidebarOpen: true,
      cameraPresetTrigger: 0,
      captureTrigger: 0,
      layerCount: 1,
      activeLayer: 1,
      viewLayer: null,

      setSelectedBoxId: (id) => set({ selectedBoxId: id }),
      setActiveDrag: (drag) => set({ activeDrag: drag }),
      rotateActiveDrag: () =>
        set((s) =>
          s.activeDrag
            ? {
                activeDrag: { ...s.activeDrag, rotated: !s.activeDrag.rotated },
              }
            : {},
        ),
      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),

      addLayer: () =>
        set((s) => {
          if (!s.placedBoxes.some((b) => b.layer === s.layerCount)) return {};
          const nextLayer = s.layerCount + 1;
          return {
            layerCount: nextLayer,
            activeLayer: nextLayer,
            viewLayer: null,
          };
        }),

      setActiveLayer: (layer) =>
        set((s) => ({
          activeLayer: Math.max(1, Math.min(s.layerCount, Math.round(layer))),
          viewLayer: null,
        })),

      toggleViewLayer: (layer) =>
        set((s) => {
          const clamped = Math.max(
            1,
            Math.min(s.layerCount, Math.round(layer)),
          );
          const nextViewLayer = s.viewLayer === clamped ? null : clamped;
          const selected = s.selectedBoxId
            ? s.placedBoxes.find((b) => b.id === s.selectedBoxId)
            : undefined;
          const hideSelected =
            nextViewLayer !== null &&
            selected !== undefined &&
            selected.layer > nextViewLayer;
          return {
            viewLayer: nextViewLayer,
            activeLayer: nextViewLayer !== null ? clamped : s.activeLayer,
            selectedBoxId: hideSelected ? null : s.selectedBoxId,
          };
        }),

      setBoxLayer: (boxId, layer) =>
        set((s) => {
          const nextLayer = Math.max(
            1,
            Math.min(s.layerCount, Math.round(layer)),
          );
          const patch = commit(s, (prev) => {
            const target = prev.placedBoxes.find((b) => b.id === boxId);
            if (!target || target.layer === nextLayer) return prev;
            return {
              ...prev,
              placedBoxes: prev.placedBoxes.map((b) =>
                b.id === boxId ? { ...b, layer: nextLayer } : b,
              ),
            };
          });
          const hideSelected =
            s.selectedBoxId === boxId &&
            s.viewLayer !== null &&
            nextLayer > s.viewLayer;
          return hideSelected ? { ...patch, selectedBoxId: null } : patch;
        }),

      undo: () =>
        set((s) => {
          if (s.undoStack.length === 0) return {};
          const previous = s.undoStack[s.undoStack.length - 1];
          return {
            crate: previous.crate,
            boxTypes: previous.boxTypes,
            placedBoxes: previous.placedBoxes,
            layerCount: Math.max(
              s.layerCount,
              getMaxBoxLayer(previous.placedBoxes),
            ),
            undoStack: s.undoStack.slice(0, -1),
            redoStack: [...s.redoStack, getSnapshot(s)],
            selectedBoxId: null,
          };
        }),

      redo: () =>
        set((s) => {
          if (s.redoStack.length === 0) return {};
          const next = s.redoStack[s.redoStack.length - 1];
          return {
            crate: next.crate,
            boxTypes: next.boxTypes,
            placedBoxes: next.placedBoxes,
            layerCount: Math.max(
              s.layerCount,
              getMaxBoxLayer(next.placedBoxes),
            ),
            undoStack: [...s.undoStack, getSnapshot(s)],
            redoStack: s.redoStack.slice(0, -1),
            selectedBoxId: null,
          };
        }),

      resetWorkspace: () =>
        set((s) => {
          const next = createDefaultSnapshot();
          const prev = getSnapshot(s);
          if (JSON.stringify(prev) === JSON.stringify(next)) {
            return s.selectedBoxId ||
              s.activeDrag ||
              s.layerCount !== 1 ||
              s.activeLayer !== 1 ||
              s.viewLayer !== null
              ? {
                  selectedBoxId: null,
                  activeDrag: null,
                  layerCount: 1,
                  activeLayer: 1,
                  viewLayer: null,
                }
              : {};
          }
          return {
            ...next,
            undoStack: [...s.undoStack.slice(-(MAX_HISTORY - 1)), prev],
            redoStack: [],
            selectedBoxId: null,
            activeDrag: null,
            layerCount: 1,
            activeLayer: 1,
            viewLayer: null,
          };
        }),

      unpackAllBoxes: () =>
        set((s) => ({
          ...commit(s, (prev) => ({
            ...prev,
            placedBoxes: [],
          })),
          selectedBoxId: null,
        })),

      updateCrateDim: (axis, value) =>
        set((s) => commit(s, (prev) => applyCrateResize(prev, axis, value))),

      addBoxType: (input) =>
        set((s) => commit(s, (prev) => applyAddBoxType(prev, input))),

      importBoxTypesCsv: (rows) =>
        set((s) => commit(s, (prev) => applyImportCsv(prev, rows))),

      renameBoxType: (typeId, name) => {
        const clean = name.trim().toUpperCase();
        if (!clean) return;
        set((s) =>
          commit(s, (prev) => {
            const target = prev.boxTypes.find((b) => b.id === typeId);
            if (!target || target.name === clean) return prev;
            return {
              ...prev,
              boxTypes: prev.boxTypes.map((b) =>
                b.id === typeId ? { ...b, name: clean } : b,
              ),
            };
          }),
        );
      },

      adjustBoxQuantity: (typeId, delta) =>
        set((s) => {
          let cleared = false;
          const patch = commit(s, (prev) =>
            applyAdjustQty(prev, typeId, delta, (id) => {
              if (s.selectedBoxId === id) cleared = true;
            }),
          );
          return cleared ? { ...patch, selectedBoxId: null } : patch;
        }),

      setBoxQuantity: (typeId, quantity) =>
        set((s) => {
          let cleared = false;
          const patch = commit(s, (prev) =>
            applySetQty(prev, typeId, quantity, (id) => {
              if (s.selectedBoxId === id) cleared = true;
            }),
          );
          return cleared ? { ...patch, selectedBoxId: null } : patch;
        }),

      placeNewBox: (typeId, x, y, z, rotated) => {
        const id = makeId("placed");
        set((s) => {
          const layer = Math.max(1, Math.min(s.layerCount, s.activeLayer));
          const isVisible = s.viewLayer === null || layer <= s.viewLayer;
          return {
            ...commit(s, (prev) => ({
              ...prev,
              placedBoxes: [
                ...prev.placedBoxes,
                { id, typeId, x, y, z, rotated, layer },
              ],
            })),
            selectedBoxId: isVisible ? id : null,
          };
        });
        return id;
      },

      commitPlacedBoxMove: (boxId, x, y, z, rotated) =>
        set((s) =>
          commit(s, (prev) => {
            const target = prev.placedBoxes.find((b) => b.id === boxId);
            if (!target) return prev;
            const nextRot = rotated ?? target.rotated;
            if (
              target.x === x &&
              target.y === y &&
              target.z === z &&
              target.rotated === nextRot
            ) {
              return prev;
            }
            return {
              ...prev,
              placedBoxes: prev.placedBoxes.map((b) =>
                b.id === boxId ? { ...b, x, y, z, rotated: nextRot } : b,
              ),
            };
          }),
        ),

      rotateSelectedBox: (boxId) => {
        const state = get();
        const targetId = boxId ?? state.selectedBoxId;
        if (!targetId) return false;
        let ok = false;
        set((s) =>
          commit(s, (prev) => {
            const next = applyRotatePlaced(prev, targetId);
            ok = next !== prev;
            return next;
          }),
        );
        return ok;
      },

      unpackPlacedBox: (boxId) =>
        set((s) => ({
          ...commit(s, (prev) =>
            prev.placedBoxes.some((b) => b.id === boxId)
              ? {
                  ...prev,
                  placedBoxes: prev.placedBoxes.filter((b) => b.id !== boxId),
                }
              : prev,
          ),
          selectedBoxId: s.selectedBoxId === boxId ? null : s.selectedBoxId,
        })),

      setSnapGrid: (snapGrid) =>
        set((s) => ({ preferences: { ...s.preferences, snapGrid } })),
      toggleSnapSurface: () =>
        set((s) => ({
          preferences: {
            ...s.preferences,
            snapSurface: !s.preferences.snapSurface,
          },
        })),
      setProjection: (projection) =>
        set((s) => ({ preferences: { ...s.preferences, projection } })),
      triggerViewPreset: (viewPreset) =>
        set((s) => ({
          preferences: { ...s.preferences, viewPreset },
          cameraPresetTrigger: s.cameraPresetTrigger + 1,
        })),
      triggerCapture: () =>
        set((s) => ({ captureTrigger: s.captureTrigger + 1 })),
      toggleShowPlane: () =>
        set((s) => ({
          preferences: {
            ...s.preferences,
            showPlane: !s.preferences.showPlane,
          },
        })),
      toggleShowCrate: () =>
        set((s) => ({
          preferences: {
            ...s.preferences,
            showCrate: !s.preferences.showCrate,
          },
        })),
      toggleMonochrome: () =>
        set((s) => {
          const monochrome = !s.preferences.monochrome;
          return {
            preferences: {
              ...s.preferences,
              monochrome,
              whiteBoxes: monochrome ? false : s.preferences.whiteBoxes,
            },
          };
        }),
      toggleWhiteBoxes: () =>
        set((s) => {
          const whiteBoxes = !s.preferences.whiteBoxes;
          return {
            preferences: {
              ...s.preferences,
              whiteBoxes,
              monochrome: whiteBoxes ? false : s.preferences.monochrome,
            },
          };
        }),
      toggleFadeLowerLayers: () =>
        set((s) => ({
          preferences: {
            ...s.preferences,
            fadeLowerLayers: !s.preferences.fadeLowerLayers,
          },
        })),
      setOutlineThickness: (val) =>
        set((s) => ({
          preferences: {
            ...s.preferences,
            outlineThickness: Math.max(0, Math.min(8, Math.round(val))),
          },
        })),

      toggleTheme: () =>
        set((s) => {
          const nextTheme: ThemeMode =
            s.preferences.theme === "light" ? "dark" : "light";
          applyThemeClass(nextTheme);
          return { preferences: { ...s.preferences, theme: nextTheme } };
        }),

      setTheme: (theme) => {
        applyThemeClass(theme);
        set((s) => ({ preferences: { ...s.preferences, theme } }));
      },
    }),
    {
      name: WORKSPACE_STORAGE_KEY,
      version: 1,
      storage: safeLocalStorage,
      partialize: (state) => ({
        crate: state.crate,
        boxTypes: state.boxTypes,
        placedBoxes: state.placedBoxes,
        preferences: state.preferences,
        sidebarOpen: state.sidebarOpen,
        layerCount: state.layerCount,
        activeLayer: state.activeLayer,
        viewLayer: state.viewLayer,
      }),
      merge: (persistedState, currentState) => {
        if (!persistedState || typeof persistedState !== "object") {
          return currentState;
        }
        const saved = persistedState as Partial<PackingStoreState>;
        const placedBoxes = Array.isArray(saved.placedBoxes)
          ? normalizePlacedBoxes(saved.placedBoxes)
          : currentState.placedBoxes;
        const layerCount = Math.max(
          1,
          typeof saved.layerCount === "number" &&
            Number.isInteger(saved.layerCount)
            ? saved.layerCount
            : 1,
          getMaxBoxLayer(placedBoxes),
        );
        const activeLayer = Math.max(
          1,
          Math.min(
            layerCount,
            typeof saved.activeLayer === "number" &&
              Number.isInteger(saved.activeLayer)
              ? saved.activeLayer
              : 1,
          ),
        );
        const viewLayer =
          typeof saved.viewLayer === "number" &&
          Number.isInteger(saved.viewLayer) &&
          saved.viewLayer >= 1
            ? Math.min(layerCount, saved.viewLayer)
            : null;
        return {
          ...currentState,
          crate: isValidCrate(saved.crate) ? saved.crate : currentState.crate,
          boxTypes: Array.isArray(saved.boxTypes)
            ? saved.boxTypes
            : currentState.boxTypes,
          placedBoxes,
          preferences:
            saved.preferences && typeof saved.preferences === "object"
              ? { ...DEFAULT_PREFERENCES, ...saved.preferences }
              : currentState.preferences,
          sidebarOpen:
            typeof saved.sidebarOpen === "boolean"
              ? saved.sidebarOpen
              : currentState.sidebarOpen,
          layerCount,
          activeLayer,
          viewLayer,
        };
      },
      onRehydrateStorage: () => (state) => {
        if (state) {
          applyThemeClass(state.preferences.theme);
        }
      },
    },
  ),
);
