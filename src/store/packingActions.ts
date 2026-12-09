import { BOX_PALETTE, CRATE_LIMITS } from "../constants/defaults";
import { clampBoxDim } from "../systems/csvParser";
import {
  filterValidBoxesAfterCrateResize,
  tryRotatePlacedBox,
} from "../systems/spatialSolver";
import type {
  BoxType,
  CrateDimensions,
  PackingSnapshot,
} from "../types/packing";

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function applyCrateResize(
  prev: PackingSnapshot,
  axis: keyof CrateDimensions,
  value: number,
): PackingSnapshot {
  const clamped = Math.max(
    CRATE_LIMITS.min,
    Math.min(
      CRATE_LIMITS.max,
      Math.round(value / CRATE_LIMITS.step) * CRATE_LIMITS.step,
    ),
  );
  if (prev.crate[axis] === clamped) return prev;
  const nextCrate = { ...prev.crate, [axis]: clamped };
  const map = new Map(prev.boxTypes.map((b) => [b.id, b]));
  return {
    ...prev,
    crate: nextCrate,
    placedBoxes: filterValidBoxesAfterCrateResize(
      nextCrate,
      prev.placedBoxes,
      map,
    ),
  };
}

export function applyAddBoxType(
  prev: PackingSnapshot,
  input: Omit<BoxType, "id" | "color">,
): PackingSnapshot {
  const cleanName = input.name.trim().toUpperCase() || "BOX";
  return {
    ...prev,
    boxTypes: [
      ...prev.boxTypes,
      {
        id: makeId("type"),
        name: cleanName,
        l: clampBoxDim(input.l),
        w: clampBoxDim(input.w),
        h: clampBoxDim(input.h),
        quantity: Math.max(1, Math.min(999, Math.round(input.quantity))),
        color: BOX_PALETTE[prev.boxTypes.length % BOX_PALETTE.length],
      },
    ],
  };
}

export function applyImportCsv(
  prev: PackingSnapshot,
  rows: Array<Omit<BoxType, "id" | "color">>,
): PackingSnapshot {
  if (rows.length === 0) return prev;
  const added: BoxType[] = rows.map((row, idx) => ({
    id: makeId(`csv-${idx}`),
    name: row.name.trim().toUpperCase(),
    l: clampBoxDim(row.l),
    w: clampBoxDim(row.w),
    h: clampBoxDim(row.h),
    quantity: Math.max(1, Math.min(999, Math.round(row.quantity))),
    color: BOX_PALETTE[(prev.boxTypes.length + idx) % BOX_PALETTE.length],
  }));
  return { ...prev, boxTypes: [...prev.boxTypes, ...added] };
}

export function applySetQty(
  prev: PackingSnapshot,
  typeId: string,
  rawQty: number,
  onRemoveId?: (id: string) => void,
): PackingSnapshot {
  const target = prev.boxTypes.find((b) => b.id === typeId);
  if (!target) return prev;
  const nextQty = Math.max(0, Math.min(999, Math.round(rawQty)));
  if (nextQty === target.quantity) return prev;

  const nextBoxTypes =
    nextQty === 0
      ? prev.boxTypes.filter((b) => b.id !== typeId)
      : prev.boxTypes.map((b) =>
          b.id === typeId ? { ...b, quantity: nextQty } : b,
        );

  let nextPlaced = prev.placedBoxes;
  const placedForType = prev.placedBoxes.filter((p) => p.typeId === typeId);
  if (placedForType.length > nextQty) {
    const idsToRemove = new Set(
      placedForType.slice(-(placedForType.length - nextQty)).map((p) => p.id),
    );
    nextPlaced = prev.placedBoxes.filter((p) => !idsToRemove.has(p.id));
    idsToRemove.forEach((id) => onRemoveId?.(id));
  }

  return { ...prev, boxTypes: nextBoxTypes, placedBoxes: nextPlaced };
}

export function applyAdjustQty(
  prev: PackingSnapshot,
  typeId: string,
  delta: number,
  onRemoveId?: (id: string) => void,
): PackingSnapshot {
  const target = prev.boxTypes.find((b) => b.id === typeId);
  if (!target) return prev;
  return applySetQty(prev, typeId, target.quantity + delta, onRemoveId);
}

export function applyRotatePlaced(
  prev: PackingSnapshot,
  targetId: string,
): PackingSnapshot {
  const box = prev.placedBoxes.find((b) => b.id === targetId);
  if (!box) return prev;
  const map = new Map(prev.boxTypes.map((b) => [b.id, b]));
  const bt = map.get(box.typeId);
  if (!bt) return prev;
  const res = tryRotatePlacedBox(box, bt, prev.crate, prev.placedBoxes, map);
  if (!res) return prev;
  return {
    ...prev,
    placedBoxes: prev.placedBoxes.map((b) =>
      b.id === targetId ? { ...b, ...res } : b,
    ),
  };
}
