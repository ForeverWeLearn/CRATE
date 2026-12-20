import type {
  BoxType,
  CrateDimensions,
  PlacedBox,
  SnapGridValue,
  WorkspacePreferences,
} from "../types/packing";

export const CRATE_LIMITS = {
  min: 500,
  max: 3000,
  step: 10,
} as const;

export const BOX_LIMITS = {
  min: 10,
  max: 1500,
  step: 10,
} as const;

export const OUTLINE_LIMITS = {
  min: 0,
  max: 4,
  step: 1,
} as const;

export const SNAP_GRID_OPTIONS: SnapGridValue[] = [1, 20, 50, 200];

export const BOX_PALETTE: string[] = [
  "#D97706", // Amber
  "#2563EB", // Cobalt
  "#059669", // Emerald
  "#DC2626", // Crimson
  "#7C3AED", // Violet
  "#0891B2", // Cyan
  "#DB2777", // Rose
  "#65A30D", // Olive
  "#EA580C", // Rust
  "#4F46E5", // Indigo
  "#0D9488", // Teal
  "#9333EA", // Purple
  "#C026D3", // Fuchsia
  "#0284C7", // Sky
  "#475569", // Slate
];

export const MONOCHROME_SHADES: string[] = [
  "#E4E4E7",
  "#D4D4D8",
  "#A1A1AA",
  "#71717A",
  "#52525B",
  "#CBD5E1",
  "#94A3B8",
];

export const DEFAULT_CRATE: CrateDimensions = {
  l: 2200,
  w: 1200,
  h: 1100,
};

export const SAMPLE_BOX_TYPES: BoxType[] = [
  {
    id: "type-1",
    name: "HUGE",
    l: 1000,
    w: 600,
    h: 500,
    quantity: 1,
    color: BOX_PALETTE[0],
  },
  {
    id: "type-2",
    name: "CASE-A",
    l: 600,
    w: 400,
    h: 400,
    quantity: 2,
    color: BOX_PALETTE[1],
  },
  {
    id: "type-3",
    name: "CASE-B",
    l: 500,
    w: 400,
    h: 300,
    quantity: 10,
    color: BOX_PALETTE[2],
  },
  {
    id: "type-4",
    name: "UNIT",
    l: 400,
    w: 300,
    h: 250,
    quantity: 15,
    color: BOX_PALETTE[3],
  },
  {
    id: "type-5",
    name: "SLIM",
    l: 800,
    w: 200,
    h: 350,
    quantity: 10,
    color: BOX_PALETTE[4],
  },
  {
    id: "type-6",
    name: "TINY",
    l: 180,
    w: 150,
    h: 150,
    quantity: 50,
    color: BOX_PALETTE[5],
  },
];

export const SAMPLE_PLACED_BOXES: PlacedBox[] = [
  {
    id: "placed-init-1",
    typeId: "type-1",
    x: 0,
    y: 0,
    z: 0,
    rotated: false,
    layer: 1,
  },
];

export const DEFAULT_PREFERENCES: WorkspacePreferences = {
  snapGrid: 1,
  snapSurface: true,
  projection: "persp",
  viewPreset: "iso",
  showPlane: false,
  showCrate: true,
  monochrome: false,
  whiteBoxes: false,
  fadeLowerLayers: true,
  outlineThickness: 1,
  theme: "light",
};
