import type {
  BoxType,
  CrateDimensions,
  PlacedBox,
  SnapGridValue,
} from "../types/packing";

export const EPS = 0.01;

export interface AABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export function getEffectiveSize(
  boxType: Pick<BoxType, "l" | "w" | "h">,
  rotated: boolean,
): { l: number; w: number; h: number } {
  return rotated
    ? { l: boxType.w, w: boxType.l, h: boxType.h }
    : { l: boxType.l, w: boxType.w, h: boxType.h };
}

export function getBoxAABB(
  x: number,
  y: number,
  z: number,
  effL: number,
  effH: number,
  effW: number,
): AABB {
  return {
    minX: x,
    maxX: x + effL,
    minY: y,
    maxY: y + effH,
    minZ: z,
    maxZ: z + effW,
  };
}

export function aabbsOverlap(a: AABB, b: AABB): boolean {
  return (
    a.minX < b.maxX - EPS &&
    a.maxX > b.minX + EPS &&
    a.minY < b.maxY - EPS &&
    a.maxY > b.minY + EPS &&
    a.minZ < b.maxZ - EPS &&
    a.maxZ > b.minZ + EPS
  );
}

export function isAABBInsideCrate(aabb: AABB, crate: CrateDimensions): boolean {
  return (
    aabb.minX >= -EPS &&
    aabb.maxX <= crate.l + EPS &&
    aabb.minY >= -EPS &&
    aabb.maxY <= crate.h + EPS &&
    aabb.minZ >= -EPS &&
    aabb.maxZ <= crate.w + EPS
  );
}

export function getPlacedAABBs(
  placedBoxes: PlacedBox[],
  boxTypesMap: Map<string, BoxType>,
  ignoreBoxId?: string,
): Array<{ box: PlacedBox; aabb: AABB }> {
  const result: Array<{ box: PlacedBox; aabb: AABB }> = [];
  for (const box of placedBoxes) {
    if (box.id === ignoreBoxId) continue;
    const bt = boxTypesMap.get(box.typeId);
    if (!bt) continue;
    const eff = getEffectiveSize(bt, box.rotated);
    result.push({
      box,
      aabb: getBoxAABB(box.x, box.y, box.z, eff.l, eff.h, eff.w),
    });
  }
  return result;
}

export function canPlaceAABB(
  candidate: AABB,
  crate: CrateDimensions,
  others: Array<{ box: PlacedBox; aabb: AABB }>,
): boolean {
  if (!isAABBInsideCrate(candidate, crate)) return false;
  for (const other of others) {
    if (aabbsOverlap(candidate, other.aabb)) return false;
  }
  return true;
}

export function computeSupportY(
  x: number,
  z: number,
  effL: number,
  effW: number,
  others: Array<{ box: PlacedBox; aabb: AABB }>,
): number {
  let maxY = 0;
  const minX = x;
  const maxX = x + effL;
  const minZ = z;
  const maxZ = z + effW;

  for (const { aabb } of others) {
    const overlapXZ =
      minX < aabb.maxX - EPS &&
      maxX > aabb.minX + EPS &&
      minZ < aabb.maxZ - EPS &&
      maxZ > aabb.minZ + EPS;
    if (overlapXZ && aabb.maxY > maxY) {
      maxY = aabb.maxY;
    }
  }
  return maxY;
}

export function snapCoord(
  raw: number,
  maxCoord: number,
  snapGrid: SnapGridValue,
  snapValues: number[],
  snapSurface: boolean,
): number {
  const clamped = Math.max(0, Math.min(maxCoord, raw));
  if (snapSurface && snapValues.length > 0) {
    const threshold = Math.max(100, snapGrid * 0.65);
    let best = clamped;
    let bestDist = threshold;
    for (const target of snapValues) {
      if (target < -EPS || target > maxCoord + EPS) continue;
      const dist = Math.abs(clamped - target);
      if (dist <= bestDist) {
        bestDist = dist;
        best = Math.max(0, Math.min(maxCoord, target));
      }
    }
    if (bestDist < threshold) {
      return Math.round(best);
    }
  }
  const stepped = Math.round(clamped / snapGrid) * snapGrid;
  return Math.max(0, Math.min(maxCoord, stepped));
}
