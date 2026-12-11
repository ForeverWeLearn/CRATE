import { useMemo } from "react";

interface BoxIsoPreviewProps {
  l: number;
  w: number;
  h: number;
  maxDim: number;
  color: string;
  size?: number;
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace("#", "");
  const num = parseInt(clean, 16);
  const r = Math.max(
    0,
    Math.min(255, Math.round(((num >> 16) & 0xff) * factor)),
  );
  const g = Math.max(
    0,
    Math.min(255, Math.round(((num >> 8) & 0xff) * factor)),
  );
  const b = Math.max(0, Math.min(255, Math.round((num & 0xff) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

export function BoxIsoPreview({
  l,
  w,
  h,
  maxDim,
  color,
  size = 128,
}: BoxIsoPreviewProps) {
  const polygons = useMemo(() => {
    const safeMax = Math.max(100, maxDim);
    const cos30 = 0.8660254;
    const sin30 = 0.5;
    const half = size / 2;

    // Max possible projected height is 2*maxDim*scale; fill viewport comfortably
    const scale = ((26 / 56) * size) / safeMax;
    const sl = Math.max(4, l * scale);
    const sw = Math.max(4, w * scale);
    const sh = Math.max(4, h * scale);

    // Project 3D (x, y, z) -> 2D isometric
    const proj = (x: number, y: number, z: number): [number, number] => [
      (x - z) * cos30,
      (x + z) * sin30 - y,
    ];

    const rawVerts: Array<[number, number]> = [
      proj(0, 0, 0),
      proj(sl, 0, 0),
      proj(sl, 0, sw),
      proj(0, 0, sw),
      proj(0, sh, 0),
      proj(sl, sh, 0),
      proj(sl, sh, sw),
      proj(0, sh, sw),
    ];

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [vx, vy] of rawVerts) {
      if (vx < minX) minX = vx;
      if (vx > maxX) maxX = vx;
      if (vy < minY) minY = vy;
      if (vy > maxY) maxY = vy;
    }

    const cx = half - (minX + maxX) / 2;
    const cy = half - (minY + maxY) / 2;
    const pts = rawVerts.map(([vx, vy]) => [
      Number((vx + cx).toFixed(2)),
      Number((vy + cy).toFixed(2)),
    ]);

    const fmt = (indices: number[]) =>
      indices.map((i) => `${pts[i][0]},${pts[i][1]}`).join(" ");

    return {
      top: fmt([4, 5, 6, 7]),
      left: fmt([3, 2, 6, 7]),
      right: fmt([2, 1, 5, 6]),
    };
  }, [l, w, h, maxDim, size]);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="shrink-0"
      aria-hidden="true"
    >
      <polygon
        points={polygons.top}
        fill={shadeHex(color, 1.12)}
        className="stroke-fg"
        strokeWidth="1"
        strokeLinejoin="miter"
      />
      <polygon
        points={polygons.left}
        fill={shadeHex(color, 0.94)}
        className="stroke-fg"
        strokeWidth="1"
        strokeLinejoin="miter"
      />
      <polygon
        points={polygons.right}
        fill={shadeHex(color, 0.78)}
        className="stroke-fg"
        strokeWidth="1"
        strokeLinejoin="miter"
      />
    </svg>
  );
}
