import type {
  AxisKey,
  BoxType,
  CrateDimensions,
  PlacedBox,
  PlacementResult,
  SnapGridValue,
} from "../types/packing";
import {
  canPlaceAABB,
  computeSupportY,
  EPS,
  getBoxAABB,
  getEffectiveSize,
  getPlacedAABBs,
  isAABBInsideCrate,
  snapCoord,
} from "./aabbMath";

export { getBoxAABB, getEffectiveSize, isAABBInsideCrate };

export function solveDragPlacement(
  rawX: number,
  rawZ: number,
  effL: number,
  effH: number,
  effW: number,
  crate: CrateDimensions,
  placedBoxes: PlacedBox[],
  boxTypesMap: Map<string, BoxType>,
  snapGrid: SnapGridValue,
  snapSurface: boolean,
  ignoreBoxId?: string,
  preferredY?: number,
): PlacementResult {
  const maxX = crate.l - effL;
  const maxZ = crate.w - effW;
  if (maxX < -EPS || maxZ < -EPS || effH > crate.h + EPS) {
    return { x: 0, y: 0, z: 0, valid: false };
  }

  const others = getPlacedAABBs(placedBoxes, boxTypesMap, ignoreBoxId);
  const snapXs: number[] = [0, maxX];
  const snapZs: number[] = [0, maxZ];
  if (snapSurface) {
    for (const { aabb } of others) {
      snapXs.push(aabb.maxX, aabb.minX - effL, aabb.minX, aabb.maxX - effL);
      snapZs.push(aabb.maxZ, aabb.minZ - effW, aabb.minZ, aabb.maxZ - effW);
    }
  }

  const sx = snapCoord(rawX, maxX, snapGrid, snapXs, snapSurface);
  const sz = snapCoord(rawZ, maxZ, snapGrid, snapZs, snapSurface);

  const tryAt = (cx: number, cz: number): PlacementResult | null => {
    const rx = Math.max(0, Math.min(maxX, Math.round(cx)));
    const rz = Math.max(0, Math.min(maxZ, Math.round(cz)));
    const supportY = computeSupportY(rx, rz, effL, effW, others);
    const ry =
      preferredY !== undefined ? Math.max(supportY, preferredY) : supportY;
    const candidate = getBoxAABB(rx, ry, rz, effL, effH, effW);
    if (canPlaceAABB(candidate, crate, others)) {
      return { x: rx, y: ry, z: rz, valid: true };
    }
    return null;
  };

  const direct = tryAt(sx, sz);
  if (direct) return direct;

  const candidates: Array<{ x: number; z: number; dist: number }> = [];
  const addCandidate = (cx: number, cz: number) => {
    const rx = Math.max(0, Math.min(maxX, Math.round(cx)));
    const rz = Math.max(0, Math.min(maxZ, Math.round(cz)));
    candidates.push({ x: rx, z: rz, dist: Math.hypot(rx - rawX, rz - rawZ) });
  };

  for (const { aabb } of others) {
    addCandidate(aabb.maxX, sz);
    addCandidate(aabb.minX - effL, sz);
    addCandidate(sx, aabb.maxZ);
    addCandidate(sx, aabb.minZ - effW);
    addCandidate(aabb.maxX, aabb.minZ);
    addCandidate(aabb.minX - effL, aabb.minZ);
    addCandidate(aabb.minX, aabb.maxZ);
    addCandidate(aabb.minX, aabb.minZ - effW);
  }

  const step = Math.max(10, Math.min(snapGrid, 50));
  for (let dx = -3; dx <= 3; dx++) {
    for (let dz = -3; dz <= 3; dz++) {
      if (dx === 0 && dz === 0) continue;
      addCandidate(sx + dx * step, sz + dz * step);
    }
  }

  candidates.sort((a, b) => a.dist - b.dist);
  for (const c of candidates) {
    const res = tryAt(c.x, c.z);
    if (res) return res;
  }

  const fallbackY = computeSupportY(sx, sz, effL, effW, others);
  return { x: sx, y: fallbackY, z: sz, valid: false };
}

export function solveAxisMove(
  box: PlacedBox,
  boxType: BoxType,
  axis: AxisKey,
  targetCoord: number,
  crate: CrateDimensions,
  placedBoxes: PlacedBox[],
  boxTypesMap: Map<string, BoxType>,
  snapGrid: SnapGridValue,
  snapSurface: boolean,
): { x: number; y: number; z: number } {
  const eff = getEffectiveSize(boxType, box.rotated);
  const others = getPlacedAABBs(placedBoxes, boxTypesMap, box.id);

  let minLimit = 0;
  let maxLimit = Math.max(
    0,
    axis === "x"
      ? crate.l - eff.l
      : axis === "y"
        ? crate.h - eff.h
        : crate.w - eff.w,
  );

  const cur = getBoxAABB(box.x, box.y, box.z, eff.l, eff.h, eff.w);
  const snapTargets: number[] = [0, maxLimit];

  for (const { aabb } of others) {
    if (axis === "x") {
      if (
        cur.minY < aabb.maxY - EPS &&
        cur.maxY > aabb.minY + EPS &&
        cur.minZ < aabb.maxZ - EPS &&
        cur.maxZ > aabb.minZ + EPS
      ) {
        if (aabb.maxX <= cur.minX + EPS)
          minLimit = Math.max(minLimit, aabb.maxX);
        if (aabb.minX >= cur.maxX - EPS)
          maxLimit = Math.min(maxLimit, aabb.minX - eff.l);
      }
      if (snapSurface)
        snapTargets.push(
          aabb.maxX,
          aabb.minX - eff.l,
          aabb.minX,
          aabb.maxX - eff.l,
        );
    } else if (axis === "y") {
      if (
        cur.minX < aabb.maxX - EPS &&
        cur.maxX > aabb.minX + EPS &&
        cur.minZ < aabb.maxZ - EPS &&
        cur.maxZ > aabb.minZ + EPS
      ) {
        if (aabb.maxY <= cur.minY + EPS)
          minLimit = Math.max(minLimit, aabb.maxY);
        if (aabb.minY >= cur.maxY - EPS)
          maxLimit = Math.min(maxLimit, aabb.minY - eff.h);
      }
      if (snapSurface) snapTargets.push(aabb.maxY, aabb.minY - eff.h);
    } else {
      if (
        cur.minX < aabb.maxX - EPS &&
        cur.maxX > aabb.minX + EPS &&
        cur.minY < aabb.maxY - EPS &&
        cur.maxY > aabb.minY + EPS
      ) {
        if (aabb.maxZ <= cur.minZ + EPS)
          minLimit = Math.max(minLimit, aabb.maxZ);
        if (aabb.minZ >= cur.maxZ - EPS)
          maxLimit = Math.min(maxLimit, aabb.minZ - eff.w);
      }
      if (snapSurface)
        snapTargets.push(
          aabb.maxZ,
          aabb.minZ - eff.w,
          aabb.minZ,
          aabb.maxZ - eff.w,
        );
    }
  }

  if (minLimit > maxLimit) return { x: box.x, y: box.y, z: box.z };

  const clamped = Math.max(minLimit, Math.min(maxLimit, targetCoord));
  let snapped = snapCoord(
    clamped,
    maxLimit,
    snapGrid,
    snapTargets,
    snapSurface,
  );
  snapped = Math.max(minLimit, Math.min(maxLimit, Math.round(snapped)));

  const next = { x: box.x, y: box.y, z: box.z };
  next[axis] = snapped;

  const candidate = getBoxAABB(next.x, next.y, next.z, eff.l, eff.h, eff.w);
  return canPlaceAABB(candidate, crate, others)
    ? next
    : { x: box.x, y: box.y, z: box.z };
}

export function tryRotatePlacedBox(
  box: PlacedBox,
  boxType: BoxType,
  crate: CrateDimensions,
  placedBoxes: PlacedBox[],
  boxTypesMap: Map<string, BoxType>,
): { x: number; y: number; z: number; rotated: boolean } | null {
  const nextRotated = !box.rotated;
  const eff = getEffectiveSize(boxType, nextRotated);
  const maxX = crate.l - eff.l;
  const maxZ = crate.w - eff.w;
  if (maxX < -EPS || maxZ < -EPS || box.y + eff.h > crate.h + EPS) return null;

  const others = getPlacedAABBs(placedBoxes, boxTypesMap, box.id);
  const cx = box.x + (box.rotated ? boxType.w : boxType.l) / 2 - eff.l / 2;
  const cz = box.z + (box.rotated ? boxType.l : boxType.w) / 2 - eff.w / 2;

  const candidates = [
    { x: box.x, z: box.z },
    { x: Math.min(box.x, maxX), z: Math.min(box.z, maxZ) },
    {
      x: Math.max(0, Math.min(maxX, Math.round(cx))),
      z: Math.max(0, Math.min(maxZ, Math.round(cz))),
    },
  ];

  for (const c of candidates) {
    const aabb = getBoxAABB(c.x, box.y, c.z, eff.l, eff.h, eff.w);
    if (canPlaceAABB(aabb, crate, others)) {
      return { x: c.x, y: box.y, z: c.z, rotated: nextRotated };
    }
  }
  return null;
}

export function filterValidBoxesAfterCrateResize(
  newCrate: CrateDimensions,
  placedBoxes: PlacedBox[],
  boxTypesMap: Map<string, BoxType>,
): PlacedBox[] {
  return placedBoxes.filter((box) => {
    const bt = boxTypesMap.get(box.typeId);
    if (!bt) return false;
    const eff = getEffectiveSize(bt, box.rotated);
    return isAABBInsideCrate(
      getBoxAABB(box.x, box.y, box.z, eff.l, eff.h, eff.w),
      newCrate,
    );
  });
}
