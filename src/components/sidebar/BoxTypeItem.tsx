import type React from "react";
import { useEffect, useRef, useState } from "react";
import type { BoxType } from "../../types/packing";
import { NumberSlider } from "../ui/NumberSlider";
import { BoxIsoPreview } from "./BoxIsoPreview";

interface BoxTypeRowProps {
  boxType: BoxType;
  placedCount: number;
  maxDim: number;
  crateVol: number;
  onRename: (id: string, name: string) => void;
  onSetQty: (id: string, quantity: number) => void;
  onStartDrag: (typeId: string, clientX: number, clientY: number) => void;
}

export function BoxTypeItem({
  boxType,
  placedCount,
  maxDim,
  crateVol,
  onRename,
  onSetQty,
  onStartDrag,
}: BoxTypeRowProps) {
  const remaining = Math.max(0, boxType.quantity - placedCount);
  const boxVol = Math.max(1, boxType.l * boxType.w * boxType.h);
  const maxQty = Math.max(1, Math.floor(crateVol / boxVol));

  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(boxType.name);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftName(boxType.name);
  }, [boxType.name]);

  const commitName = () => {
    const clean = draftName.trim().toUpperCase();
    if (clean && clean !== boxType.name) {
      onRename(boxType.id, clean);
    } else {
      setDraftName(boxType.name);
    }
    setEditingName(false);
  };

  const handleCardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || remaining <= 0 || editingName) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, input, [data-no-drag="true"]')) return;
    e.preventDefault();
    onStartDrag(boxType.id, e.clientX, e.clientY);
  };

  return (
    <div
      onPointerDown={handleCardPointerDown}
      className={`p-sm flex h-fit flex-col items-center border ${
        remaining > 0
          ? "cursor-pointer"
          : "cursor-not-allowed border-transparent"
      }`}
      // style={{
      //   backgroundColor: remaining > 0 ? `${boxType.color}22` : "transparent",
      // }}
    >
      <BoxIsoPreview
        l={boxType.l}
        w={boxType.w}
        h={boxType.h}
        maxDim={maxDim}
        color={boxType.color}
      />

      <div className="gap-sm pt-md flex min-w-0 flex-1 flex-col items-center justify-center *:grow">
        <span className="text-muted truncate">
          {boxType.l}×{boxType.w}×{boxType.h}
        </span>

        <div className="gap-xs grid w-full">
          <input
            ref={nameInputRef}
            type="text"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitName();
              if (e.key === "Escape") {
                setDraftName(boxType.name);
                setEditingName(false);
              }
            }}
            className="h-unit text-fg focus:border-border-strong border-border w-full border px-1 text-center leading-none font-semibold outline-none"
            style={{
              color: remaining > 0 ? boxType.color : "",
              borderColor: remaining > 0 ? boxType.color : "transparent",
            }}
          />
          <NumberSlider
            prefix={`${placedCount}`}
            value={boxType.quantity}
            min={0}
            max={maxQty}
            step={1}
            tooltip={`QUANTITY [1-${maxQty}]`}
            tooltipSide="top"
            onChange={(val) => onSetQty(boxType.id, val)}
            className="w-full"
          />
        </div>
      </div>
    </div>
  );
}
