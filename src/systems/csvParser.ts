import { BOX_LIMITS, BOX_PALETTE } from "../constants/defaults";
import type { BoxType } from "../types/packing";

export interface CsvParseResult {
  rows: Array<Omit<BoxType, "id" | "color">>;
  errors: string[];
}

export function clampBoxDim(value: number): number {
  const clamped = Math.max(BOX_LIMITS.min, Math.min(BOX_LIMITS.max, value));
  return Math.round(clamped / BOX_LIMITS.step) * BOX_LIMITS.step;
}

export function parseBoxCsv(raw: string): CsvParseResult {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return { rows: [], errors: ["EMPTY INPUT"] };
  }

  const rows: Array<Omit<BoxType, "id" | "color">> = [];
  const errors: string[] = [];

  lines.forEach((line, index) => {
    const parts = line
      .replace(/^[^\p{L}\p{N}.-]+|[^\p{L}\p{N}.-]+$/gu, "")
      .split(/[^\p{L}\p{N}.-]+|\t/u)
      .filter((p) => p.length > 0);

    if (parts.length !== 5) {
      errors.push(
        `ROW ${index + 1}: EXPECTED 5 COLUMNS (BOX_TYPE, QTY, L, W, H)`,
      );
      return;
    }

    const [nameRaw, qtyRaw, lRaw, wRaw, hRaw] = parts;
    const name = nameRaw.toUpperCase();
    if (!name) {
      errors.push(`ROW ${index + 1}: MISSING BOX TYPE`);
      return;
    }

    const quantity = Number(qtyRaw);
    const l = Number(lRaw);
    const w = Number(wRaw);
    const h = Number(hRaw);

    if (
      !Number.isFinite(quantity) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 999
    ) {
      errors.push(`ROW ${index + 1}: INVALID QUANTITY (${qtyRaw})`);
      return;
    }

    if (
      ![l, w, h].every(
        (v) => Number.isFinite(v) && v >= BOX_LIMITS.min && v <= BOX_LIMITS.max,
      )
    ) {
      errors.push(
        `ROW ${index + 1}: DIMENSIONS MUST BE ${BOX_LIMITS.min}-${BOX_LIMITS.max} MM`,
      );
      return;
    }

    rows.push({
      name,
      quantity,
      l: clampBoxDim(l),
      w: clampBoxDim(w),
      h: clampBoxDim(h),
    });
  });

  return { rows, errors };
}

export function nextBoxColor(existingCount: number): string {
  return BOX_PALETTE[existingCount % BOX_PALETTE.length];
}
