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

export interface BoxInstance {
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
  boxId: string;
  typeId: string;
  color: string;
  position: GridPos;
  dimensions: BoxDims;
  isValid: boolean;
}

export interface WorkspaceSnapshot {
  crate: CrateSpec;
  boxTypes: BoxType[];
  boxes: BoxInstance[];
}

export const BOX_COLOR_PALETTE: string[] = [
  "#ff609c",
  "#d374fe",
  "#927efc",
  "#59aaf8",
  "#3ecce2",
  "#5bce58",
  "#96cc26",
  "#e8b631",
  "#eba941",
  "#e78b2e",
  "#fd704d",
  "#fb6254",
];

export const DEFAULT_CRATE: CrateSpec = {
  length: 1200,
  width: 800,
  height: 1000,
};

export const INITIAL_SNAPSHOT: WorkspaceSnapshot = {
  crate: { ...DEFAULT_CRATE },
  boxTypes: [
    {
      id: "type-a",
      name: "BOX-A",
      length: 400,
      width: 400,
      height: 300,
      color: BOX_COLOR_PALETTE[0],
    },
    {
      id: "type-b",
      name: "BOX-B",
      length: 600,
      width: 400,
      height: 250,
      color: BOX_COLOR_PALETTE[1],
    },
    {
      id: "type-c",
      name: "BOX-C",
      length: 300,
      width: 200,
      height: 200,
      color: BOX_COLOR_PALETTE[2],
    },
  ],
  boxes: [
    {
      id: "box-1",
      typeId: "type-a",
      placed: true,
      position: { x: 0, y: 0, z: 0 },
      dimensions: { l: 400, h: 300, w: 400 },
    },
    {
      id: "box-2",
      typeId: "type-a",
      placed: true,
      position: { x: 400, y: 0, z: 0 },
      dimensions: { l: 400, h: 300, w: 400 },
    },
    {
      id: "box-3",
      typeId: "type-a",
      placed: false,
      position: { x: 0, y: 0, z: 0 },
      dimensions: { l: 400, h: 300, w: 400 },
    },
    {
      id: "box-4",
      typeId: "type-a",
      placed: false,
      position: { x: 0, y: 0, z: 0 },
      dimensions: { l: 400, h: 300, w: 400 },
    },
    {
      id: "box-5",
      typeId: "type-b",
      placed: true,
      position: { x: 0, y: 0, z: 400 },
      dimensions: { l: 600, h: 250, w: 400 },
    },
    {
      id: "box-6",
      typeId: "type-b",
      placed: false,
      position: { x: 0, y: 0, z: 0 },
      dimensions: { l: 600, h: 250, w: 400 },
    },
    {
      id: "box-7",
      typeId: "type-b",
      placed: false,
      position: { x: 0, y: 0, z: 0 },
      dimensions: { l: 600, h: 250, w: 400 },
    },
    {
      id: "box-8",
      typeId: "type-c",
      placed: false,
      position: { x: 0, y: 0, z: 0 },
      dimensions: { l: 300, h: 200, w: 200 },
    },
    {
      id: "box-9",
      typeId: "type-c",
      placed: false,
      position: { x: 0, y: 0, z: 0 },
      dimensions: { l: 300, h: 200, w: 200 },
    },
    {
      id: "box-10",
      typeId: "type-c",
      placed: false,
      position: { x: 0, y: 0, z: 0 },
      dimensions: { l: 300, h: 200, w: 200 },
    },
  ],
};
