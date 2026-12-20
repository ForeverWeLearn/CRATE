export type SnapGridValue = 1 | 20 | 50 | 200;
export type ProjectionMode = "ortho" | "persp" | "oblique";
export type ViewPreset = "iso" | "x" | "y" | "z";
export type ThemeMode = "light" | "dark";
export type AxisKey = "x" | "y" | "z";

export interface CrateDimensions {
  l: number;
  w: number;
  h: number;
}

export interface BoxType {
  id: string;
  name: string;
  l: number;
  w: number;
  h: number;
  quantity: number;
  color: string;
}

export interface PlacedBox {
  id: string;
  typeId: string;
  x: number;
  y: number;
  z: number;
  rotated: boolean;
  layer: number;
}

export interface PackingSnapshot {
  crate: CrateDimensions;
  boxTypes: BoxType[];
  placedBoxes: PlacedBox[];
}

export interface WorkspacePreferences {
  snapGrid: SnapGridValue;
  snapSurface: boolean;
  projection: ProjectionMode;
  viewPreset: ViewPreset;
  showPlane: boolean;
  showCrate: boolean;
  monochrome: boolean;
  whiteBoxes: boolean;
  fadeLowerLayers: boolean;
  outlineThickness: number;
  theme: ThemeMode;
}

export interface ActiveDragState {
  mode: "new" | "move";
  typeId: string;
  placedBoxId?: string;
  rotated: boolean;
  clientX: number;
  clientY: number;
  overCanvas: boolean;
}

export interface PlacementResult {
  x: number;
  y: number;
  z: number;
  valid: boolean;
}

export interface WorkspaceData {
  crate: CrateDimensions;
  boxTypes: BoxType[];
  placedBoxes: PlacedBox[];
  preferences: WorkspacePreferences;
  sidebarOpen: boolean;
  layerCount: number;
  activeLayer: number;
  viewLayer: number | null;
}

export interface WorkspaceMeta {
  id: string;
  name: string;
  updatedAt: number;
  crate: CrateDimensions;
  placedCount: number;
  totalRequired: number;
}
