export interface CrateSpec {
  length: number; // X axis
  width: number; // Z axis
  height: number; // Y axis
}

export interface BoxDims {
  l: number; // X extent
  h: number; // Y extent
  w: number; // Z extent
}

export interface GridPos {
  x: number;
  y: number;
  z: number;
}

export interface BoxType {
  id: string;
  name: string;
  length: number;
  width: number;
  height: number;
  color: string;
}

export interface BinInstance {
  id: string;
  typeId: string;
  placed: boolean;
  position: GridPos;
  dimensions: BoxDims;
}

export type CameraProjection = "perspective" | "orthogonal";
export type CameraPreset = "iso" | "top" | "front" | "side" | "reset";
export type ThemeMode = "dark" | "light";

export interface PackingStats {
  crateVolume: number;
  packedVolume: number;
  freeVolume: number;
  utilizationPercent: number;
  packedCount: number;
  unpackedCount: number;
  totalCount: number;
}

export interface DragGhostState {
  binId: string;
  typeId: string;
  color: string;
  position: GridPos;
  dimensions: BoxDims;
  isValid: boolean;
}

export interface WorkspaceSnapshot {
  crate: CrateSpec;
  binTypes: BoxType[];
  bins: BinInstance[];
}

export const BIN_COLOR_PALETTE: string[] = [
  "#EA580C", // Safety Orange
  "#2563EB", // Signal Blue
  "#16A34A", // Industrial Green
  "#CA8A04", // Amber Yellow
  "#DC2626", // Crimson Red
  "#0891B2", // Cyan
  "#9333EA", // Violet
  "#DB2777", // Magenta
  "#65A30D", // Lime
  "#0D9488", // Teal
];

export const DEFAULT_CRATE: CrateSpec = {
  length: 1200,
  width: 800,
  height: 1000,
};

export const INITIAL_SNAPSHOT: WorkspaceSnapshot = {
  crate: { ...DEFAULT_CRATE },
  binTypes: [
    {
      id: "type-a",
      name: "BOX-A",
      length: 400,
      width: 400,
      height: 300,
      color: BIN_COLOR_PALETTE[0],
    },
    {
      id: "type-b",
      name: "BOX-B",
      length: 600,
      width: 400,
      height: 250,
      color: BIN_COLOR_PALETTE[1],
    },
    {
      id: "type-c",
      name: "BOX-C",
      length: 300,
      width: 200,
      height: 200,
      color: BIN_COLOR_PALETTE[2],
    },
  ],
  bins: [
    {
      id: "bin-1",
      typeId: "type-a",
      placed: true,
      position: { x: 0, y: 0, z: 0 },
      dimensions: { l: 400, h: 300, w: 400 },
    },
    {
      id: "bin-2",
      typeId: "type-a",
      placed: true,
      position: { x: 400, y: 0, z: 0 },
      dimensions: { l: 400, h: 300, w: 400 },
    },
    {
      id: "bin-3",
      typeId: "type-a",
      placed: false,
      position: { x: 0, y: 0, z: 0 },
      dimensions: { l: 400, h: 300, w: 400 },
    },
    {
      id: "bin-4",
      typeId: "type-a",
      placed: false,
      position: { x: 0, y: 0, z: 0 },
      dimensions: { l: 400, h: 300, w: 400 },
    },
    {
      id: "bin-5",
      typeId: "type-b",
      placed: true,
      position: { x: 0, y: 0, z: 400 },
      dimensions: { l: 600, h: 250, w: 400 },
    },
    {
      id: "bin-6",
      typeId: "type-b",
      placed: false,
      position: { x: 0, y: 0, z: 0 },
      dimensions: { l: 600, h: 250, w: 400 },
    },
    {
      id: "bin-7",
      typeId: "type-b",
      placed: false,
      position: { x: 0, y: 0, z: 0 },
      dimensions: { l: 600, h: 250, w: 400 },
    },
    {
      id: "bin-8",
      typeId: "type-c",
      placed: false,
      position: { x: 0, y: 0, z: 0 },
      dimensions: { l: 300, h: 200, w: 200 },
    },
    {
      id: "bin-9",
      typeId: "type-c",
      placed: false,
      position: { x: 0, y: 0, z: 0 },
      dimensions: { l: 300, h: 200, w: 200 },
    },
    {
      id: "bin-10",
      typeId: "type-c",
      placed: false,
      position: { x: 0, y: 0, z: 0 },
      dimensions: { l: 300, h: 200, w: 200 },
    },
  ],
};
