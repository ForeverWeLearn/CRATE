import {
  BIN_COLOR_PALETTE,
  type BinInstance,
  type BoxDims,
  type BoxType,
  type CrateSpec,
  type GridPos,
  type PackingStats,
} from "../types/packing";

export function snapToGrid(value: number, step = 1): number {
  const safeStep = step >= 1 ? Math.round(step) : 1;
  return safeStep <= 1
    ? Math.round(value)
    : Math.round(value / safeStep) * safeStep;
}

export function clampXZToCrate(
  x: number,
  z: number,
  dims: BoxDims,
  crate: CrateSpec,
  snapStep = 1,
): { x: number; z: number; fitsXZ: boolean } {
  const fitsXZ = dims.l <= crate.length && dims.w <= crate.width;
  const maxX = Math.max(0, crate.length - dims.l);
  const maxZ = Math.max(0, crate.width - dims.w);
  const clampedX = Math.max(0, Math.min(maxX, snapToGrid(x, snapStep)));
  const clampedZ = Math.max(0, Math.min(maxZ, snapToGrid(z, snapStep)));
  return { x: clampedX, z: clampedZ, fitsXZ };
}

export function aabbOverlap2D(
  ax: number,
  az: number,
  al: number,
  aw: number,
  bx: number,
  bz: number,
  bl: number,
  bw: number,
): boolean {
  return ax < bx + bl && ax + al > bx && az < bz + bw && az + aw > bz;
}

export function aabbOverlap3D(
  aPos: GridPos,
  aDims: BoxDims,
  bPos: GridPos,
  bDims: BoxDims,
): boolean {
  return (
    aPos.x < bPos.x + bDims.l &&
    aPos.x + aDims.l > bPos.x &&
    aPos.y < bPos.y + bDims.h &&
    aPos.y + aDims.h > bPos.y &&
    aPos.z < bPos.z + bDims.w &&
    aPos.z + aDims.w > bPos.z
  );
}

export interface GravityResult {
  position: GridPos;
  isValid: boolean;
  reason?: "OUT_OF_BOUNDS" | "TOO_TALL";
}

/**
 * Snaps candidate (x, z) to 1-unit grid inside crate XZ bounds,
 * drops bin via gravity onto crate floor or highest overlapping bin below,
 * and checks crate ceiling height clearance.
 */
export function computeGravityPlacement(
  rawX: number,
  rawZ: number,
  dims: BoxDims,
  crate: CrateSpec,
  bins: BinInstance[],
  ignoreBinId?: string,
  snapStep = 1,
): GravityResult {
  const { x, z, fitsXZ } = clampXZToCrate(rawX, rawZ, dims, crate, snapStep);
  if (!fitsXZ) {
    return {
      position: { x, y: 0, z },
      isValid: false,
      reason: "OUT_OF_BOUNDS",
    };
  }

  let dropY = 0;
  for (const other of bins) {
    if (!other.placed || other.id === ignoreBinId) continue;
    if (
      aabbOverlap2D(
        x,
        z,
        dims.l,
        dims.w,
        other.position.x,
        other.position.z,
        other.dimensions.l,
        other.dimensions.w,
      )
    ) {
      const top = other.position.y + other.dimensions.h;
      if (top > dropY) {
        dropY = top;
      }
    }
  }

  const fitsY = dropY + dims.h <= crate.height;
  return {
    position: { x, y: dropY, z },
    isValid: fitsY,
    reason: fitsY ? undefined : "TOO_TALL",
  };
}

export function getOrientedDims(bt: BoxType, rotatedY: boolean): BoxDims {
  return rotatedY
    ? { l: bt.width, h: bt.height, w: bt.length }
    : { l: bt.length, h: bt.height, w: bt.width };
}

/**
 * Finds the lowest-Y, then lowest-Z, then lowest-X valid snapped spot in the crate.
 * Uses exact boundary coordinates rather than scanning every single unit.
 */
export function findFirstFitPosition(
  dims: BoxDims,
  crate: CrateSpec,
  bins: BinInstance[],
  ignoreBinId?: string,
): GridPos | null {
  if (dims.l > crate.length || dims.w > crate.width || dims.h > crate.height) {
    return null;
  }

  const xSet = new Set<number>([0]);
  const zSet = new Set<number>([0]);

  const maxX = crate.length - dims.l;
  const maxZ = crate.width - dims.w;
  if (maxX >= 0) xSet.add(maxX);
  if (maxZ >= 0) zSet.add(maxZ);

  for (const b of bins) {
    if (!b.placed || b.id === ignoreBinId) continue;
    const endX = b.position.x + b.dimensions.l;
    const endZ = b.position.z + b.dimensions.w;
    if (endX <= maxX) xSet.add(endX);
    if (endZ <= maxZ) zSet.add(endZ);
    if (b.position.x <= maxX) xSet.add(b.position.x);
    if (b.position.z <= maxZ) zSet.add(b.position.z);
  }

  const xs = Array.from(xSet).sort((a, b) => a - b);
  const zs = Array.from(zSet).sort((a, b) => a - b);

  let best: GridPos | null = null;

  for (const z of zs) {
    for (const x of xs) {
      const res = computeGravityPlacement(x, z, dims, crate, bins, ignoreBinId);
      if (!res.isValid) continue;
      if (
        !best ||
        res.position.y < best.y ||
        (res.position.y === best.y && res.position.z < best.z) ||
        (res.position.y === best.y &&
          res.position.z === best.z &&
          res.position.x < best.x)
      ) {
        best = res.position;
      }
    }
  }

  return best;
}

/**
 * Re-settles all placed bins from bottom to top after a bin removal, move, or crate resize.
 * Any bin that no longer fits inside the crate or collides is returned to the unpacked queue.
 */
export function settleAndValidateCrate(
  crate: CrateSpec,
  bins: BinInstance[],
): { bins: BinInstance[]; unpackedCount: number } {
  const placed = bins
    .filter((b) => b.placed)
    .sort(
      (a, b) =>
        a.position.y - b.position.y ||
        a.position.z - b.position.z ||
        a.position.x - b.position.x,
    );

  const settled: BinInstance[] = [];
  let unpackedCount = 0;

  const updatedById = new Map<string, BinInstance>();

  for (const b of placed) {
    const fitsXZ =
      b.position.x >= 0 &&
      b.position.z >= 0 &&
      b.position.x + b.dimensions.l <= crate.length &&
      b.position.z + b.dimensions.w <= crate.width;

    if (!fitsXZ) {
      unpackedCount++;
      updatedById.set(b.id, {
        ...b,
        placed: false,
        position: { x: 0, y: 0, z: 0 },
      });
      continue;
    }

    const res = computeGravityPlacement(
      b.position.x,
      b.position.z,
      b.dimensions,
      crate,
      settled,
    );

    if (!res.isValid) {
      unpackedCount++;
      updatedById.set(b.id, {
        ...b,
        placed: false,
        position: { x: 0, y: 0, z: 0 },
      });
      continue;
    }

    const nextBin: BinInstance = {
      ...b,
      placed: true,
      position: res.position,
    };
    settled.push(nextBin);
    updatedById.set(b.id, nextBin);
  }

  const nextBins = bins.map((b) => updatedById.get(b.id) ?? b);
  return { bins: nextBins, unpackedCount };
}

export function computePackingStats(
  crate: CrateSpec,
  bins: BinInstance[],
): PackingStats {
  const crateVolume = crate.length * crate.width * crate.height;
  let packedVolume = 0;
  let packedCount = 0;
  let unpackedCount = 0;

  for (const b of bins) {
    if (b.placed) {
      packedCount++;
      packedVolume += b.dimensions.l * b.dimensions.h * b.dimensions.w;
    } else {
      unpackedCount++;
    }
  }

  const freeVolume = Math.max(0, crateVolume - packedVolume);
  const utilizationPercent =
    crateVolume > 0 ? (packedVolume / crateVolume) * 100 : 0;

  return {
    crateVolume,
    packedVolume,
    freeVolume,
    utilizationPercent,
    packedCount,
    unpackedCount,
    totalCount: bins.length,
  };
}

export function pickNextAutoColor(existingTypes: BoxType[]): string {
  const used = new Set(existingTypes.map((t) => t.color));
  const unused = BIN_COLOR_PALETTE.find((c) => !used.has(c));
  if (unused) return unused;
  return BIN_COLOR_PALETTE[existingTypes.length % BIN_COLOR_PALETTE.length];
}
